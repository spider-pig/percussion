// 악보 정보를 "몇 초에 무엇이 나오는지"로 바꾸는 계산. 화면과 소리가 모두 이 시간표 하나를 따른다.
// 틱: 4분음표 하나를 12로 나눈 단위. 16분음표 3틱, 셋잇단 8분음표 4틱.

export const TPQ = 12;
export const UNIT = { q: 12, h: 24, qd: 18 };
export const ROLE_KEYS = [...'LMHSCTJWA'];                             // 소리 자리 아홉 개. 곡마다 어떤 악기인지는 키트가 정한다. 고친 리듬에는 차례(숫자)로 적혀 있으니 새 자리는 끝에만 더한다
export const ROLE_NAMES = { L: ['쿵', '낮은 북'], M: ['둥', '가운데 북'], H: ['딱', '높은 소리'], S: ['칙', '셰이커'], C: ['챙', '심벌'], T: ['띵', '맑은 쇳소리'], J: ['샤', '트리 차임'], W: ['톡', '나무'], A: ['샤', 'D-BEAM'] };
export const ROWS = [...'AJCTSWHML'];                                  // 리듬 줄에서 위에서 아래로 놓는 차례

const lastWhere = (list, ok) => { let r = list[0]; for (const x of list) if (ok(x)) r = x; return r; };

export const meterAt = (s, n) => lastWhere(s.meter, (m) => m[0] <= n);
export const fullTicks = (s, n) => { const [, a, b] = meterAt(s, n); return (a * 48) / b; };
export const barTicks = (s, n) => (s.pickup?.n === n ? s.pickup.ticks : s.short?.[n] ?? fullTicks(s, n));
export const tempoAt = (s, n, k = 0) => lastWhere(s.tempo, (t) => t.n < n || (t.n === n && t.b * TPQ <= k));
export const tempoKey = (t) => `${t.n}:${t.b}`;
export const toQuarter = (u, v) => (v * UNIT[u]) / TPQ;

/** 곡을 어떻게 칠지. plain: 악보에 적힌 그대로(한 가지 소리로, 꾸밈과 필인 없이) · fill: false면 필인만 뺀다 */
export function variant(song, { plain = false, fill = true } = {}) {
  if (plain && song.plain) return { ...song, ...song.plain, deco: {}, fills: {}, asWritten: true };
  return fill ? song : { ...song, fills: {} };
}

/** 사용자가 고친 빠르기와 리듬을 원래 곡 위에 얹는다. */
export function withEdits(song, tempo = {}, rhythm = {}) {
  return {
    ...song,
    tempo: song.tempo.map((t) => { const v = tempo[tempoKey(t)]; return v ? { ...t, v, q: toQuarter(t.u, v), edited: true } : t; }),
    patterns: { ...song.patterns, ...rhythm.patterns },
    bars: { ...song.bars, ...rhythm.bars },
    own: new Set(Object.keys(rhythm.bars ?? {}).map(Number)),          // 직접 고친 마디에는 꾸밈을 따로 얹지 않는다(고친 리듬에 이미 들어 있다)
  };
}

/** D-BEAM으로 내는 소리가 있는 곡인지 */
const BEAM = ROLE_KEYS.indexOf('A'), PAD7 = ROLE_KEYS.indexOf('J');
export const hasBeam = (s) => [...Object.values(s.deco ?? {}), ...Object.values(s.fills ?? {}).map((f) => f.hits), ...Object.values(s.patterns).map((p) => p.hits)].some((l) => l.some((x) => x[1] === BEAM));
/** D-BEAM을 안 쓸 때: D-BEAM의 '샤'(A)를 모두 S7의 '샤'(J)로 바꾼다. 때와 세기는 그대로다. */
export function withoutBeam(s) {
  const pad = (l) => (l.some((x) => x[1] === BEAM) ? l.map((x) => (x[1] === BEAM ? [x[0], PAD7, ...x.slice(2)] : x)).filter((x, i, a) => a.findIndex((y) => y[0] === x[0] && y[1] === x[1]) === i) : l), each = (o, f) => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k, f(v)]));
  return { ...s, patterns: each(s.patterns, (p) => ({ ...p, hits: pad(p.hits) })), deco: each(s.deco, pad), fills: each(s.fills, (f) => ({ ...f, hits: pad(f.hits) })) };
}

/** 뼈대 위에 꾸밈을 얹는다. 손이 둘이라 한 순간에 두 개까지만 칠 수 있어서, 셋이 겹치면 셰이커, 나무, 딱 차례로 뺀다. */
export function mergeDeco(base, deco) {
  const out = base.filter((x) => !deco.some((d) => d[0] === x[0] && d[1] === x[1])).concat(deco);
  for (const k of new Set(deco.map((d) => d[0]))) for (const r of [3, 7, 2]) {
    if (out.filter((x) => x[0] === k).length <= 2) break;
    const i = out.findIndex((x) => x[0] === k && x[1] === r); if (i >= 0) out.splice(i, 1);
  }
  return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}
/** 이 마디의 필인 { k: 몇 틱부터, hits, why }. 직접 고친 마디에는 없다. */
export const fillOf = (s, n) => (s.own?.has(n) ? null : s.fills?.[n] ?? null);
/** 이어지는 마디의 필인을 하나로 묶는다 [{ a, b, k, why }] */
export function fillRuns(s) {
  const r = [];
  for (const n of Object.keys(s.fills ?? {}).map(Number).sort((a, b) => a - b)) { const f = fillOf(s, n), l = r.at(-1); if (!f) continue; if (l && l.b === n - 1 && !f.why) l.b = n; else r.push({ a: n, b: n, k: f.k, why: f.why }); }
  return r;
}
/** k틱부터 뒤를 필인으로 바꾼다. 그때까지 굴리던 음은 거기서 끊는다. */
const withFill = (base, { k, hits }) => base.filter((x) => x[0] < k).map((x) => (x[3] && x[0] + x[3] > k ? [x[0], x[1], x[2], k - x[0], x[4]] : x)).concat(hits);

/** 한 마디에서 칠 음. deco가 꺼져 있으면 꾸밈과 필인을 뺀 뼈대만. */
export function hitsOf(s, n, deco = true) {
  const p = s.patterns[s.bars[n]]?.hits ?? []; if (!deco) return p.some((x) => x[4]?.includes('d')) ? p.filter((x) => !x[4].includes('d')) : p;
  const f = fillOf(s, n), d = s.own?.has(n) ? null : s.deco?.[n], q = f ? withFill(p, f) : p; return d ? mergeDeco(q, d) : q;
}

/** 도돌이표를 펼친 마디 번호 목록 */
export function playedNumbers(s) {
  const r = [];
  for (const [a, b] of s.order) for (let n = a; n <= b; n++) r.push(n);
  return r;
}

/** 인쇄된 마디 a~b가 연주 순서에서 어디인지. 도돌이표를 건너면 실제로 이어지는 쪽(가장 짧은 쪽)을 고른다. */
export function rangesOf(played, a, b) {
  const all = [];
  played.forEach((n, i) => { if (n === a) { const j = played.indexOf(b, i); if (j >= 0) all.push([i, j]); } });
  const len = Math.min(...all.map(([i, j]) => j - i));
  return all.filter(([i, j]) => j - i === len);
}

/** marks: 반주 녹음에서 마디마다 시작하는 때(초, 마디 수 + 1개). 있으면 마디 길이가 녹음을 그대로 따른다. */
export function buildTimeline(s, { flex: flexOn = true, deco = true, marks = null } = {}) {
  const P = new Map(); let sum = 0;                                   // 인쇄 순서로 쌓은 틱
  for (let n = s.first; n <= s.last + 1; n++) { P.set(n, sum); if (n <= s.last) sum += barTicks(s, n); }
  const flex = flexOn ? s.flex.map(([n0, b0, n1, b1, f0, f1]) => ({ a: P.get(n0) + b0 * TPQ, b: P.get(n1) + b1 * TPQ, f0, f1 })) : [];
  const factor = (n, k) => { const x = P.get(n) + k; for (const f of flex) if (x >= f.a && x < f.b) return f.f0 + ((f.f1 - f.f0) * (x - f.a)) / (f.b - f.a); return 1; };

  const bars = [], hits = []; let t = 0, g = 0;
  for (const n of playedNumbers(s)) {
    const ticks = barTicks(s, n), full = fullTicks(s, n), T = new Float64Array(ticks + 1), holds = [];
    const ferm = flexOn ? s.fermata.filter((f) => f[0] === n) : [];
    let x = 0, spq = 60 / (tempoAt(s, n, 0).q * factor(n, 0));
    for (let k = 0; k <= ticks; k++) {
      for (const [, beat, extra] of ferm) if (Math.round(beat * TPQ) === k) { holds.push({ k, from: x, sec: extra * spq, spq }); x += extra * spq; }
      T[k] = x;
      if (k < ticks) { spq = 60 / (tempoAt(s, n, k).q * factor(n, k)); x += spq / TPQ; }
    }
    const mark = tempoAt(s, n, 0), [, a, b] = meterAt(s, n), i = bars.length;
    if (marks) { const r = (marks[i + 1] - marks[i]) / x; for (let k = 0; k <= ticks; k++) T[k] *= r; for (const z of holds) { z.from *= r; z.sec *= r; z.spq *= r; } x *= r; }
    const bar = { i, n, ticks, full, lead: s.pickup?.n === n ? full - ticks : 0, t, g, T, dur: x, meter: [a, b], unit: UNIT[mark.u], mark, swing: !!mark.swing, holds, pat: s.bars[n] ?? null, fill: deco ? fillOf(s, n)?.k ?? null : null };
    bars.push(bar);
    for (const [k, role, vel, roll, flag] of hitsOf(s, n, deco)) if (k < ticks) {
      const end = Math.min(ticks, k + (roll || 0));
      hits.push({ i, k, g: g + k, t: t + T[k], role, vel, roll: roll ? end - k : 0, rollSec: roll ? T[end] - T[k] : 0, flag: flag || '' });
    }
    t += x; g += ticks;
  }
  return { bars, hits, tune: tuneOf(s, bars), total: t, ticks: g };
}

/** 멜로디를 연주 순서대로 편 것 [{ i: 몇 번째 마디, t: 시작, end: 끝(초), p: 음높이 }]. 붙임줄로 이어진 음은 하나로 묶는다. */
function tuneOf(s, bars) {
  const out = []; let l = null;
  for (const b of bars) {
    const at = (k) => { const a = Math.floor(k); return b.t + b.T[a] + (k > a ? (b.T[a + 1] - b.T[a]) * (k - a) : 0); };
    for (const [k, d, p, tie] of s.tune?.[b.n] ?? []) {
      const end = at(Math.min(b.ticks, k + d)), g = b.g + k; if (tie && l?.p === p && Math.abs(l.g - g) < 0.01) l.end = end; else out.push((l = { i: b.i, t: at(k), end, p })); l.g = g + d;
    }
  }
  return out;
}

/** 치는 음이 하나도 없는 마디. 마디마다 { k: 몇 번째, n: 이어서 몇 마디, to: 다시 치는 마디의 차례(끝까지 쉬면 null) }, 치는 마디는 null. 못갖춘마디는 세지 않는다. */
export function restsOf({ bars: B, hits }) {
  const busy = B.map(() => false), out = B.map(() => null);
  for (const q of hits) for (let i = q.i; i < B.length && (i === q.i || B[i].g < q.g + q.roll); i++) busy[i] = true;
  for (let a = 0, b; a < B.length; a = b + 1) {
    b = a; if (busy[a]) continue; while (b + 1 < B.length && !busy[b + 1]) b++;
    const n = B.slice(a, b + 1).filter((x) => !x.lead).length; let k = 0;
    for (let i = a; i <= b; i++) out[i] = { k: B[i].lead ? 0 : ++k, n, to: b + 1 < B.length ? b + 1 : null };
  }
  return out;
}

/** 초 → 마디와 틱 */
export function locate(tl, sec) {
  const B = tl.bars; let lo = 0, hi = B.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (B[m].t <= sec) lo = m; else hi = m - 1; }
  const b = B[lo], x = Math.max(0, sec - b.t); let a = 0, c = b.ticks;
  while (a < c) { const m = (a + c + 1) >> 1; if (b.T[m] <= x) a = m; else c = m - 1; }
  const k = a >= b.ticks ? b.ticks : a + Math.min(1, (x - b.T[a]) / (b.T[a + 1] - b.T[a]));
  return { i: lo, k, g: b.g + k };
}

/** 메트로놈이 울릴 자리. level: big(큰 박) · beat(박마다) · sub(잘게). s: 2 마디 첫 박, 1 박, 0 사이 */
export function beatsOf(bar, level = 'beat') {
  const { unit, full, lead, ticks, swing } = bar, r = [];
  const step = level === 'big' ? (full % (unit * 2) === 0 ? unit * 2 : full) : unit;
  const inner = level !== 'sub' ? [] : unit === 24 ? [12] : unit === 18 ? [6, 12] : swing ? [8] : [6];
  for (let p = 0; p < full; p += step) for (const d of [0, ...inner]) {
    const k = p + d - lead;
    if (k >= 0 && k < ticks) r.push({ k, s: d ? 0 : p === 0 ? 2 : 1 });
  }
  return r;
}

/** 시작 전에 세어 주는 박. 적어도 세 번, 1.6초 넘게 센다. 못갖춘마디로 시작하면 그 앞 박까지 세고, 아주 느리면 한 박을 쪼개서 센다. */
export function countIn(bar, speed = 1) {
  const spt = (bar.T[1] - bar.T[0]), { full, lead } = bar, sec = (k) => (k * spt) / speed;
  const unit = sec(bar.unit) > 1.3 ? { 18: 6, 24: 12 }[bar.unit] ?? bar.unit : bar.unit;
  let n = lead ? 0 : 1;
  while ((n * full + lead) / unit < 3 || sec(n * full + lead) < 1.6) n++;
  if (!n && sec(full + lead) <= 6) n = 1;
  const ticks = n * full + lead, ev = [];
  for (let k = 0; k < ticks; k += unit) ev.push({ t: k * spt, k, s: k % full === 0 ? 2 : k % bar.unit === 0 ? 1 : 0, num: (k % full) / unit + 1 });
  return { ticks, dur: ticks * spt, ev, spt };
}

/** 단(악보 한 줄)을 연주 순서대로 늘어놓는다. 칸마다 at = [[틱, 가로 자리 0~1], …]: 그 때의 음이 악보 그림에서 어디쯤인지. */
export function rowsOf(s, bars) {
  const rows = [];
  for (const b of bars) {
    const y = s.systems.findIndex((v, i) => b.n >= v.first && (i + 1 >= s.systems.length || b.n < s.systems[i + 1].first));
    if (y < 0) continue;
    const { first, x: X, gap = 0.02 } = s.systems[y], c = b.n - first, r = rows.at(-1), P = s.spots?.[b.n];
    const cell = { i: b.i, n: b.n, x0: X[c], x1: X[c + 1], in: P ? (P[0][0] ? X[c] + (P[0][1] - X[c]) * 0.4 : P[0][1]) : X[c] + (c ? gap : 0.008) };
    if (r && r.y === y && r.cells.at(-1).n === b.n - 1) r.cells.push(cell); else rows.push({ y, cells: [cell] });
  }
  // 타악기 줄이 있으면 인쇄된 음표 자리를 그대로 따르고, 없으면 마디를 고르게 나눈다. 마디 끝은 다음 마디의 첫 음까지 이어진다.
  for (const { cells } of rows) joinCells(cells, bars, (c) => s.spots?.[c.n]);
  return rows;
}
/** 단 하나의 칸마다 틱 → 가로 자리(at)를 만든다. spots(칸): 그 마디에서 자리를 아는 틱들 [[틱, 가로], …] */
export function joinCells(cells, bars, spots) {
  cells.forEach((c, j) => {
    const { ticks } = bars[c.i], P = spots(c); c.at = P ? (P[0][0] ? [[0, c.in], ...P] : [...P]) : Array.from({ length: Math.ceil(ticks / 6) }, (_, q) => [q * 6, c.in + ((c.x1 - c.in) * q * 6) / ticks]);
    const end = cells[j + 1]?.in ?? c.x1, [k, x] = c.at.at(-1), z = ticks - 2; if (k < z) c.at.push([z, Math.max(x, Math.min(x + ((end - x) * (z - k)) / (ticks - k), c.x1 - 0.004))]);      // 마지막 음이 마디 줄을 넘어가지 않게
    c.at.push([ticks, end]);
  });
}
/** 칸 안에서 k틱의 가로 자리 */
export function spotAt({ at }, k) { let j = 1; while (j < at.length - 1 && at[j][0] < k) j++; const [a, x] = at[j - 1], [b, y] = at[j]; return x + ((y - x) * Math.min(1, Math.max(0, k - a) / (b - a))); }

export const mmss = (sec) => { const s = Math.round(sec); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
