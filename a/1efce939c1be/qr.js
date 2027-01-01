// QR 코드 만들기 (바이트 모드, 오류 정정 M, 버전 1~6 = 106글자까지). 인터넷 없이 아이패드 연결 주소를 보여 주는 데 쓴다.
const SPEC = [null, [10, [16]], [16, [28]], [26, [44]], [18, [32, 32]], [24, [43, 43]], [16, [27, 27, 27, 27]]];   // [블록당 정정 바이트, 블록별 데이터 바이트]

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function ecc(data, n) {
  let gen = [1];
  for (let i = 0; i < n; i++) { const g = new Array(gen.length + 1).fill(0); gen.forEach((c, j) => { g[j] ^= c; g[j + 1] ^= mul(c, EXP[i]); }); gen = g; }
  const r = [...data, ...new Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) gen.forEach((c, j) => { r[i + j] ^= mul(c, f); }); }
  return r.slice(data.length);
}

const MASK = [(r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2,
  (r, c) => ((r * c) % 2) + ((r * c) % 3), (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2];

function penalty(m) {
  const n = m.length; let p = 0, dark = 0;
  const line = (get) => { for (let i = 0; i < n; i++) { let run = 0, prev = -1, s = ''; for (let j = 0; j < n; j++) { const v = get(i, j); s += v; if (v === prev) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { run = 1; prev = v; } } for (const q of ['10111010000', '00001011101']) for (let k = s.indexOf(q); k >= 0; k = s.indexOf(q, k + 1)) p += 40; } };
  line((i, j) => m[i][j]); line((i, j) => m[j][i]);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { dark += m[r][c]; if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) p += 3; }
  return p + Math.floor(Math.abs((dark * 20) / (n * n) - 10)) * 10;
}

/** 글자 → 0/1 격자(테두리 여백 없음) */
export function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const ver = SPEC.findIndex((s, v) => v && bytes.length + 2 <= s[1].reduce((a, b) => a + b, 0));
  if (ver < 1) throw new Error('QR로 만들기에는 주소가 너무 길어요');
  const [ne, blocks] = SPEC[ver], cap = blocks.reduce((a, b) => a + b, 0), n = 17 + 4 * ver;
  let bits = '0100' + bytes.length.toString(2).padStart(8, '0') + bytes.map((b) => b.toString(2).padStart(8, '0')).join('');
  bits += '0'.repeat(Math.min(4, cap * 8 - bits.length)); bits += '0'.repeat((8 - (bits.length % 8)) % 8);
  const data = bits.match(/.{8}/g).map((b) => parseInt(b, 2)); for (let i = 0; data.length < cap; i++) data.push(i % 2 ? 0x11 : 0xec);
  let at = 0; const D = blocks.map((k) => data.slice(at, (at += k))), E = D.map((d) => ecc(d, ne)), out = [];
  for (let i = 0; i < Math.max(...blocks); i++) for (const d of D) if (i < d.length) out.push(d[i]);
  for (let i = 0; i < ne; i++) for (const e of E) out.push(e[i]);

  const m = Array.from({ length: n }, () => new Array(n).fill(0)), fix = m.map((r) => r.map(() => false));
  const set = (r, c, v) => { if (r >= 0 && c >= 0 && r < n && c < n) { m[r][c] = v ? 1 : 0; fix[r][c] = true; } };
  for (const [R, C] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) { const d = Math.max(Math.abs(r - 3), Math.abs(c - 3)); set(R + r, C + c, d !== 2 && d < 4); }
  for (let i = 8; i < n - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  if (ver > 1) for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) set(n - 7 + r, n - 7 + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
  for (let i = 0; i < 9; i++) { if (i !== 6) { fix[8][i] = true; fix[i][8] = true; } if (i < 8) { fix[8][n - 1 - i] = true; fix[n - 1 - i][8] = true; } }
  set(n - 8, 8, 1);

  const stream = out.map((b) => b.toString(2).padStart(8, '0')).join(''); let k = 0;
  for (let c = n - 1, up = true; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let i = 0; i < n; i++) { const r = up ? n - 1 - i : i; for (const cc of [c, c - 1]) if (!fix[r][cc]) m[r][cc] = +(stream[k++] ?? 0); } }

  let best = null;
  MASK.forEach((f, id) => {
    const q = m.map((row, r) => row.map((v, c) => (fix[r][c] ? v : v ^ (f(r, c) === 0 ? 1 : 0))));
    let rem = id << 10; for (let i = 14; i >= 10; i--) if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
    const fmt = ((id << 10) | rem) ^ 0x5412;                       // 오류 정정 M = 00
    for (let i = 0; i < 15; i++) {
      const v = (fmt >> i) & 1;
      const [r1, c1] = i < 6 ? [i, 8] : i < 8 ? [i + 1, 8] : i === 8 ? [8, 7] : [8, 14 - i];
      const [r2, c2] = i < 8 ? [8, n - 1 - i] : [n - 15 + i, 8];
      q[r1][c1] = v; q[r2][c2] = v;
    }
    const p = penalty(q); if (!best || p < best.p) best = { p, q };
  });
  return best.q;
}

export const qrPath = (m, pad = 4) => m.map((row, r) => row.map((v, c) => (v ? `M${c + pad} ${r + pad}h1v1h-1z` : '')).join('')).join('');
