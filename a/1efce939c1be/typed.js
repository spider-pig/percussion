// 새로 친 악보를 화면 너비에 맞춰 그린다. 자료는 data/typed.json(멜로디만)과 data/full.json(악보 전체, 세 파트)이고 tools/typed.mjs가 만든다. 그리는 코드는 파트 연습 사이트의 것(engrave.js).
// rowsOf()와 같은 꼴의 단을 돌려주어서 칠 글자, 지금 자리, 마디 단추는 스캔한 악보와 똑같이 움직인다.
import { engrave } from './engrave.js';
import { hitsOf, joinCells } from './timeline.js';

const G = 20, STEP = 6, NUMS = 20, TALL = 10.9;      // 악보 눈금(오선 한 칸), 박자를 고르게 벌리는 간격(8분음표), 마디 번호 줄의 높이, 멜로디 한 줄은 음표 위부터 가사 밑까지가 보통 오선 몇 칸인지
const WHO = { S: '소프라노', M: '메조', A: '알토' }, nameOf = (by) => (by === 'SMA' ? '다 같이' : [...by].map((p) => WHO[p]).join('·'));
/** 마디 번호 옆 room(px)에 들어가는 파트 이름. 좁으면 한 글자씩(소 / 메·알), 그래도 안 되면 적지 않는다 */
const wideOf = (s) => [...s].reduce((w, c) => w + (c > '가' ? 11.8 : 4.2), 0), fitName = (s, room) => s && [s, s.replace('소프라노', '소').replace('메조', '메').replace('알토', '알')].find((x) => wideOf(x) <= room);

/** 악보 크기 { W: 단의 너비, unit: 오선 한 칸의 높이, line: 글자 줄 한 줄의 높이 }. 오선 한 칸은 화면 점에 딱 맞춰야 다섯 줄의 굵기가 고르다. H: 악보가 보이는 높이, n: 글자 줄 수, tall: 세 파트가 다 있는 악보면 한 단의 높이(오선 몇 칸). else: 단에서 악보 말고 다른 것의 높이, most: 그 악보에서 한 단이 가장 높아도 되는 높이 */
export function inkSize(W, H, line, n, tall = 0, dpr = window.devicePixelRatio || 1) {
  const strip = n ? n * line + 9 : 0, high = tall || TALL, want = tall ? Math.min(9, Math.max(7, 5.6 + W * 0.0026)) : Math.min(11.5, Math.max(8, 6.9 + W * 0.0033)), one = (H - 14 - NUMS - strip) / (high + 0.6), two = (H - 18 - NUMS * 2 - strip) / (high * 2), unit = two >= want * 0.9 ? Math.min(want, two) : Math.min(want, one);      // 조금만 줄여서 다음 단의 가사까지 보이면 그렇게, 낮은 화면에서는 한 단이 통째로 보이게
  return { W, H, line, unit: Math.max(Math.ceil(6 * dpr), Math.floor(unit * dpr)) / dpr, dpr, else: 10 + NUMS + strip, most: tall ? H - 10 - NUMS - strip : 0 };
}
/** 그려 둔 악보(ink)를 지금 크기(now)에 맞춰 다시 나눠야 하는지. 단추가 나오거나 숨어서 높이가 조금 달라진 것으로는, 가장 높은 단이 잘리지 않는 한 다시 나누지 않는다: 연습을 누를 때마다 악보가 바뀌면 안 되니까. real: 지금 정말로 보이는 높이 */
export function stale(ink, now, real) {
  if (now.W !== ink.W || now.line !== ink.line) return true; const less = ink.most && !ink.least;
  return !ink.guess && Math.abs(now.H - ink.H) <= 60 ? !!less && ink.high + ink.else > real + 1 : now.unit !== ink.unit || (!!less && ink.high > now.most) || (!!ink.less && now.most > ink.most);
}

/** 칠 글자가 들어갈 자리: 8분음표마다, 그리고 16분음표를 치는 자리마다 보이지 않는 칸(코드 이름과 같은 방식)을 넣은 악보. 박자가 고르게 벌어지고, 음표가 없는 박에도 글자가 나란히 들어간다. */
function roomy(t, song, { W, unit, line }) {
  const T = t.type, s = W < 560 ? 0.72 : 1, base = (line + 1.5) * s, tight = Math.min(base, 17 * s), glyphs = [...T.glyphs], known = new Map(), chord = {};      // 휴대폰은 한 줄에 두 마디가 들어가게 조금 좁힌다
  const blank = (w) => { const k = Math.round(w); if (!known.has(k)) known.set(k, glyphs.push([k, '', 1000, 0]) - 1); return known.get(k); };
  for (const n in T.bars) {
    const B = T.bars[n], back = (k) => { const p = k % 12; return !B.sw ? k : k - p + (p < 8 ? p * 0.75 : 6 + (p - 8) * 1.5); }, hit = new Set(hitsOf(song, +n).map((x) => back(x[0]))), own = new Map(T.chord?.[n] ?? []);
    const at = [...new Set([...own.keys(), ...[...hit].filter((k) => k % STEP && k < B.t && (hit.has(k - 3) || hit.has(k + 3))), ...Array.from({ length: Math.ceil(B.t / STEP) }, (_, i) => i * STEP)])].sort((a, b) => a - b);
    const need = at.map((k, i) => { const d = (at[i + 1] ?? B.t) - k; return d < STEP && hit.has(k) && (hit.has(k + d) || k + d === B.t) ? tight : (base * d) / STEP; }), names = at.filter((k) => own.has(k));
    names.forEach((k, j) => { const a = at.indexOf(k), z = names[j + 1] == null ? at.length : at.indexOf(names[j + 1]), have = need.slice(a, z).reduce((x, y) => x + y, 0), want = ((T.glyphs[own.get(k)][0] + 14) * unit) / G; if (have < want) for (let i = a; i < z; i++) need[i] *= want / have; });      // 코드 이름은 다음 코드 이름까지의 자리를 다 쓴다
    chord[n] = at.map((k, i) => { const w = (need[i] * G) / unit - (i < at.length - 1 ? 15 : 2); if (!own.has(k)) return [k, blank(w)]; const g = T.glyphs[own.get(k)]; return [k, glyphs.push([w, ...g.slice(1)]) - 1]; });
  }
  return { first: t.first, last: t.last, type: { ...T, glyphs, chord } };
}

/** 줄 나누기. 가락이 새로 시작하는 마디(곡의 lines)는 되도록 줄 첫머리에 두고, 네 마디나 두 마디씩, 벌어진 정도가 고르게. bars: 이어지는 마디들, one과 more: 가장 좁게 놓은 너비 → { c: 못난 정도, rows: 마디 묶음들 } */
function lines(bars, W, first, { one, more }, starts) {
  const best = [{ c: 0 }], off = []; bars.forEach((b, i) => off.push(!i || starts.has(b.n) ? 0 : off[i - 1] + 1));
  for (let j = 1; j <= bars.length; j++) {
    best.push({ c: Infinity }); let add = 0, inner = 0;
    for (let i = j - 1; i >= 0; i--) {
      const k = bars[i].n - first, w = one[k] + add; if (w > W + 0.5 && i < j - 1) break; const r = Math.min(3.5, Math.max(1, W / w)), c = best[i].c + 1 + 0.5 * (r - 1) ** 2 + inner + (off[i] % 2 ? 0.3 : off[i] % 4 ? 0.1 : 0) + (i === j - 1 && bars.length > 1 ? 0.5 : 0);
      if (c < best[j].c) best[j] = { c, i }; add += more[k]; if (i && starts.has(bars[i].n)) inner += 2.5;
    }
  }
  const rows = []; for (let j = bars.length; j > 0; j = best[j].i) rows.unshift(bars.slice(best[j].i, j)); return { c: best.at(-1).c, rows };
}

/** t: 곡 하나의 자료, bars: 타임라인의 마디(치는 차례), song: 줄을 바꾸기 좋은 마디와 칠 음 → 단들 { svg, top: 맨 위 오선의 높이, low: 맨 아래 오선과 그 위 음표가 시작하는 높이, nums, cells }. 가장 높은 단이 화면보다 높으면 조금 줄여서 다시 나눈다. ink에 적어 두는 것(stale이 본다): high 가장 높은 단, less 줄여서 그림, least 더는 못 줄임 */
export function typedRows(t, bars, ink, song) {
  for (let unit = ink.unit; ; ) { const { rows, u, high } = rowsAt(t, bars, { ...ink, unit }, song), low = Math.ceil(6 * ink.dpr) / ink.dpr; if (!ink.most || high <= ink.most || u <= low) { ink.high = high; ink.least = u <= low; ink.less = unit < ink.unit; return rows; } unit = Math.max(low, Math.min(u - 1 / ink.dpr, Math.floor(((u * ink.most) / high) * ink.dpr) / ink.dpr)); }
}
function rowsAt(t, bars, { W, unit, line, dpr }, song) {
  const many = (n) => t.type.bars[n].s.length, groups = [], starts = new Set(song.lines), alt = new Set(); for (const b of bars) { const z = groups.at(-1); if (z && z.at(-1).n === b.n - 1 && many(z.at(-1).n) === many(b.n)) z.push(b); else groups.push([b]); }      // 오선 수가 달라지는 곳에서는 단을 바꾼다
  // 오선 한 칸의 크기: 조금 줄여서 줄이 훨씬 고르게 나뉘면 줄인다
  let best = null; for (let u = unit; u >= Math.max(unit * 0.86, Math.min(unit, 8)) - 1e-6; u -= 1 / dpr) {
    const s = roomy(t, song, { W, unit: u, line }), all = Array.from({ length: t.last - t.first + 1 }, (_, i) => t.first + i), wide = (L) => engrave(s, 8, 'l', { unit: u, dpr, rows: L }).rows.map((r) => r.w);
    const one = wide(all.map((n) => [n, n])), pairs = all.slice(1).filter((n) => many(n - 1) === many(n)), two = new Map(wide(pairs.map((n) => [n - 1, n])).map((w, i) => [pairs[i], w])), more = all.map((n, i) => (two.has(n) ? two.get(n) - one[i - 1] : 0)), L = groups.map((g) => lines(g, (W / u) * G, t.first, { one, more }, starts)), c = L.reduce((a, x) => a + x.c, 0) * (1 + 0.8 * (unit / u - 1)); if (!best || c < best.c - 1e-9) best = { c, u, s, rows: L.flatMap((x) => x.rows) };
  }
  const who = t.who ? partsAt(t.who, best.rows, many) : movesOf(t);
  let high = 0; const rows = best.rows.map((L) => {
    const v = engrave(best.s, W, 'l', { unit: best.u, dpr, rows: [[L[0].n, L.at(-1).n]] }), r = v.rows[0], tall = (r.h * W) / r.w; high = Math.max(high, tall); const cells = L.map((b, j) => { const P = v.at[b.n].map(([q, x]) => [q, x / r.w]); return { i: b.i, n: b.n, x0: j ? r.x[j] / r.w : Math.max(r.x[0] / r.w, P[0][1] - 34 / r.w), x1: r.x[j + 1] / r.w, in: P[0][1], P }; });
    joinCells(cells, bars, (c) => c.P); return { svg: r.svg, top: NUMS + (r.y[0] * W) / r.w, low: Math.max(0, NUMS + (r.y.at(-1) * W) / r.w - 2.2 * best.u), nums: L.map((b, j) => [b.n, r.x[j] / r.w, fitName(who.get(b.n), ((r.x[j + 1] - r.x[j]) * W) / r.w - 16 - 9 * String(b.n).length)]), cells };
  });
  return { rows, u: best.u, high };
}

/** 멜로디만: 멜로디가 다른 파트의 줄로 옮겨 가는 마디에 파트 이름을 적는다. 한두 마디씩 번갈아 부르는 곳은 한 번만 적는다. */
function movesOf(t) {
  const way = t.way.map(([, , , by, n], j) => ({ n, by, len: (t.way[j + 1]?.[4] ?? t.last + 1) - n })), who = new Map(); way.forEach((x, j) => { let a = j, z = j; if (x.len <= 2) { while (way[a - 1]?.len <= 2) a--; while (way[z + 1]?.len <= 2) z++; } if (z - a >= 2) { if (j === a) who.set(x.n, '번갈아'); } else if (x.by && (j || !x.by.includes('S'))) who.set(x.n, nameOf(x.by)); }); return who;
}
/** 악보 전체: 단마다, 그리고 단 가운데서 바뀌는 마디마다 어느 줄을 누가 부르는지 맨 윗줄부터 적는다(소프라노 / 메조·알토). 오선이 하나면 바뀌는 곳에만 */
function partsAt(seg, rows, many) {
  const who = new Map(), at = (n) => seg.findLast((z) => z[0] <= n) ?? seg[0]; if (!seg.length) return who; for (const L of rows) for (const [j, { n }] of L.entries()) { const z = at(n); if (z[1].length === many(n) && (z[0] === n || (!j && many(n) > 1))) who.set(n, z[1].filter(Boolean).map(nameOf).join(' / ')); } return who;
}
