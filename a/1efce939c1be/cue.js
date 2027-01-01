// 큐시트: 어디서 무엇을 치는지 한 장으로 정리한 표. 치는 리듬이 바뀌는 곳마다 한 줄이다. 연습의 마지막 단계, 공연 화면, 인쇄에 같이 쓴다.
import { h, svg } from './dom.js';
import * as T from './timeline.js';
import { padMap, rowsFor, roleSay } from './pads.js';
import { badge } from './choir.js';

/** [1,2,3,5] → "1~3, 5" */
export function spans(list) { const r = []; for (const n of [...list].sort((a, b) => a - b)) { const l = r.at(-1); if (l && n === l[1] + 1) l[1] = n; else r.push([n, n]); } return r.map(([a, b]) => (a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a}~${b}`)).join(', '); }
const UNIT = { q: '♩', h: '2분음표', qd: '점4분음표' };
const tempoSay = (t) => `${UNIT[t.u]}=${Math.round(t.v)}`;
/** 마디 범위를 말로. 못갖춘마디(0)는 "첫머리"라고 부른다. */
export const barSay = (a, b = a) => (a === b ? `${a || '첫머리 '}마디` : `${a || '첫머리'}~${b}마디`);

/** 심벌 앞에서 마지막 음 하나만 비운 리듬("기본, 끝 쉼")은 원래 리듬과 하나로 본다 */
const core = (song, p) => { const q = p?.replace(/, 끝 쉼$/, ''); return song.patterns[q] ? q : p; };
/** 줄 나누기: 같은 리듬이 이어지거나 두 리듬이 번갈아 나오는 동안은 한 줄. 네 마디 넘게 쉬면 따로 한 줄. 마디마다 다르게 치는 곳은 리듬 네 가지쯤까지 묶고, 가락이 새로 시작하는 마디(lines)에서 되도록 바꾼다 → [[첫 마디, 끝 마디], …] */
export function stretches(song) {
  const N = song.last - song.first + 1, is = Array.from({ length: N }, (_, i) => { const n = song.first + i, p = core(song, song.bars[n]); return T.fillOf(song, n) ? `필인 ${n}` : song.patterns[p]?.hits.length ? p : ''; }), starts = new Set(song.lines), runs = [];
  for (let i = 0; i < N; ) { let j = i + 1; while (j < N && is[j] === is[i]) j++; if (j === i + 1 && j < N && is[i] && is[j]) { let k = i + 2; while (k < N && is[k] === is[k - 2]) k++; if (k - i >= 4) j = k; } runs.push({ i, j, n: j - i, rest: !is[i] }); i = j; }
  // 줄 하나의 못난 정도: 1 + 가장 긴 것에 덧붙은 것마다 조금씩(길수록 많이) + 긴 것에 다른 것이 네 마디 이상 붙으면 + 리듬이 네 가지를 넘으면. 필인은 앞줄의 끝에, 새 가락은 줄의 처음에
  const cost = (r) => (r.rest ? 0.2 + 0.1 * r.n : [0, 0.4, 0.55, 0.8][r.n] ?? 1.3), best = [{ c: 0 }];
  for (let b = 1; b <= runs.length; b++) {
    best.push({ c: Infinity }); let sum = 0, top = 0, all = 0, most = 0; const kinds = new Set();
    for (let a = b - 1; a >= 0; a--) {
      const r = runs[a]; if (b - a > 1 && [r, runs[b - 1]].some((x) => x.rest && x.n >= 4)) break; for (let q = r.i; q < r.j; q++) if (is[q]) kinds.add(is[q]); sum += cost(r); top = Math.max(top, cost(r)); all += r.n; most = Math.max(most, r.n);
      const c = best[a].c + 1 + sum - top + (most < 6 ? 0 : (all - most) * 0.02 + (all - most > 3 ? 1 : 0)) + Math.max(0, kinds.size - 4) * 1.5 + (is[r.i].startsWith('필인') ? 0.5 : 0) - (starts.has(song.first + r.i) ? 0.3 : 0); if (c < best[b].c) best[b] = { c, a };
    }
  }
  const out = []; for (let b = runs.length; b > 0; b = best[b].a) out.unshift([song.first + runs[best[b].a].i, song.first + runs[b - 1].j - 1]); return out;
}
/** 줄마다: 뼈대 리듬(이름과 마디), 필인(마디), 꾸밈(소리와 마디), 조심할 곳 */
export function cueOf(song) {
  const jump = song.order.slice(0, -1).map(([, b], i) => ({ from: b, to: song.order[i + 1][0] }));
  return stretches(song).map(([a, b], k) => {
    const nums = []; for (let n = a; n <= b; n++) nums.push(n); const inside = (n) => n >= a && n <= b, pats = new Map(), adds = new Map(), warn = [], fills = [];
    for (const n of nums) { const p = core(song, song.bars[n]), f = T.fillOf(song, n); if (f) fills.push(n); else if (p && song.patterns[p]?.hits.length) pats.set(p, [...(pats.get(p) ?? []), n]); for (const [, r, , roll] of song.own?.has(n) ? [] : song.deco?.[n] ?? []) { const key = T.ROLE_KEYS[r] + (roll ? '~' : ''), l = adds.get(key) ?? []; if (l.at(-1) !== n) l.push(n); adds.set(key, l); } }
    song.tempo.forEach((t, i) => { const p = song.tempo[i - 1]; if (inside(t.n) && i && (p.u !== t.u || p.v !== t.v)) warn.push({ n: t.n, say: `${t.n}마디${t.b ? ` ${t.b + 1}박` : ''}부터 ${tempoSay(t)}` }); });
    song.meter.forEach((m, i) => { if (inside(m[0]) && i) warn.push({ n: m[0], say: `${m[0]}마디 ${m[2]}분의 ${m[1]}박자` }); });
    for (const [n0, , n1, b1, f0, f1] of song.flex) if (inside(n0)) { const z = b1 ? n1 : n1 - 1, w = z > n0 ? `${n0}~${z}마디` : `${n0}마디`; warn.push({ n: n0, say: f1 < f0 ? `${w} 점점 느리게` : f1 > f0 ? `${w} 점점 빠르게` : `${w} 느린 채로` }); }
    for (const n of new Set(song.fermata.map((f) => f[0]))) if (inside(n)) warn.push({ n, say: `${n}마디 늘임표` });
    for (const j of jump) if (inside(j.from)) warn.push({ n: j.from, say: `${j.from}마디 뒤 ${j.to}마디로` });
    return { k, a, b, bars: nums.length, pats: [...pats], adds: [...adds], fills, warn: warn.sort((a, b) => a.n - b.n), rest: !pats.size && !adds.size && !fills.length };
  });
}

/** 두 리듬이 한 마디씩 번갈아 나오는지 */
const turn = (pats) => pats.length === 2 && pats.every(([, ns]) => ns.length > 1 && ns.every((n, i) => !i || n === ns[i - 1] + 2));
const patName = (p) => (/^\d+마디$/.test(p) ? `${p} 리듬` : p);
/** 필인이 들어간 한 마디(심벌과 차임은 빼고) */
export const fillBar = (song, n) => ({ ticks: T.barTicks(song, n), hits: T.hitsOf({ ...song, deco: {} }, n) });
/** 리듬 한 마디를 작게 그린 그림. 리듬 이름이나 { ticks, hits }를 준다. */
export function mini(song, name, kit, W = 112, H = 34) {
  const p = song.patterns[name] ?? name, used = (kit ? rowsFor(kit) : T.ROWS).filter((k) => p.hits.some((x) => T.ROLE_KEYS[x[1]] === k)), y = (k) => ((used.indexOf(k) + 0.5) * H) / Math.max(1, used.length), bh = Math.min(7, (H / Math.max(1, used.length)) * 0.8);
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 'mini', 'aria-hidden': 'true' }, [0, 1, 2, 3].map((q) => q * 12 < p.ticks && svg('path', { d: `M${3 + (q * 12 * (W - 6)) / p.ticks} 0V${H}`, class: 'ln' })), p.hits.map(([k, r, v, roll]) => { const key = T.ROLE_KEYS[r], x = 4 + (k * (W - 6)) / p.ticks, hh = bh * (v === 3 ? 1.35 : 1); return svg('rect', { x, y: y(key) - hh / 2, width: roll ? (roll * (W - 6)) / p.ticks - 2 : 4, height: hh, rx: 1.5, class: `r-${key}`, style: { fill: 'var(--c)' }, opacity: v === 1 ? 0.5 : 1 }); }));
}

/** 큐시트 표. onPick(k)를 주면 줄을 눌러 거기서부터 시작할 수 있다. */
export function cueTable(song, kit, { onPick } = {}) {
  const list = cueOf(song), say = (key) => { const r = key[0], n = kit.names[r]; return `${n[0] === n[1] || r === 'A' ? roleSay(kit.names, r) : n.join(' ')}${key.length > 1 ? ' 굴리기' : ''}`; };
  const rows = list.map((c) => h('li', { class: `cue${c.rest ? ' rest' : ''}`, 'data-k': c.k, ...(onPick ? { onclick: () => onPick(c.k) } : {}) },
    h('div', { class: 'cn' }, h('b', {}, barSay(c.a, c.b)), c.bars > 1 && h('span', {}, `${c.bars - (c.a ? 0 : 1)}마디`)),
    h('div', { class: 'cp' }, !c.pats.length && !c.fills.length ? h('em', {}, c.rest ? '쉼' : '리듬은 쉼') : [turn(c.pats) ? [c.pats.map(([p]) => h('span', {}, mini(song, p, kit, 104, 32))), h('small', {}, `${patName(c.pats[0][0]).replace(/\d$/, '')} 두 마디씩`)] : [...c.pats.map(([p, ns]) => [ns[0], h('span', {}, mini(song, p, kit, 104, 32), h('small', {}, c.pats.length + c.fills.length > 1 ? spans(ns) : patName(p)))]), ...c.fills.map((n) => [n, h('span', { class: 'fl' }, mini(song, fillBar(song, n), kit, 104, 32), h('small', {}, `필인 ${n}`))])].sort((a, b) => a[0] - b[0]).map((x) => x[1])]),
    h('div', { class: 'cd' }, c.adds.map(([key, ns]) => h('span', {}, h('i', { class: `sw r-${key[0]}` }), `${say(key)} `, h('b', {}, ns.length === c.bars && c.bars > 2 ? '마디마다' : spans(ns))))),
    h('div', { class: 'cw' }, c.warn.map((w) => h('span', {}, w.say)))));
  const el = h('ol', { class: 'cues' }, rows); return { el, rows, list };
}

/** 인쇄용 한 장: 곡 이름, 키트, 시작 빠르기, 패드 그림, 표 */
export function cuePage(song, kit, no, choir) {
  const t = song.tempo[0], m = T.meterAt(song, song.first), used = new Set(T.buildTimeline(song).hits.map((x) => T.ROLE_KEYS[x.role]));
  return h('article', { class: 'cuepage' }, h('header', {}, h('div', {}, h('p', {}, badge(choir), [choir?.name, no ? `${no}번째 곡` : '큐시트'].filter(Boolean).join(' · ')), h('h2', {}, song.title), h('p', {}, h('b', {}, `키트 ${kit.no} ${kit.name}`), ` · ${m[2]}분의 ${m[1]}박자 · ${tempoSay(t)}${t.guess ? ' (임시)' : ''} · ${T.mmss(song.sec)}`)), h('div', { class: 'cuepad' }, padMap({ kit, roles: [...used] }).el)),
    cueTable(song, kit).el, song.notes.length > 0 && h('ul', { class: 'notes' }, song.notes.map((x) => h('li', {}, x))));
}
