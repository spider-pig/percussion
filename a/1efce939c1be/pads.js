// HPD-20 패드 그림과 키트. 큰 패드 M1~M5, 바깥 테두리 패드 S1~S8(왼쪽부터), 맨 위의 D-BEAM(DB. 손을 위에 대면 소리가 난다).
import { svg } from './dom.js';
import { ROLE_KEYS, ROWS } from './timeline.js';

const R = 92, RING = 69, CORE = 21, CUT = [180, 155, 127, 108, 90, 72, 53, 25, 0];
const PADS = [
  { id: 'M1', a0: 180, a1: 270, r0: CORE, r1: R }, { id: 'M2', a0: 270, a1: 360, r0: CORE, r1: R }, { id: 'M3', a0: 90, a1: 180, r0: CORE, r1: RING }, { id: 'M4', a0: 0, a1: 90, r0: CORE, r1: RING },
  ...CUT.slice(0, 8).map((a1, i) => ({ id: `S${i + 1}`, a0: CUT[i + 1], a1, r0: RING, r1: R })),
];
export const PAD_IDS = ['M1', 'M2', 'M3', 'M4', 'M5', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'];
/** D-BEAM까지 넣은 목록. DB는 그것을 쓰는 키트에만 있다. */
export const ALL_IDS = [...PAD_IDS, 'DB'];
export const padName = (id) => (id === 'DB' ? 'D-BEAM' : id);
/** 소리 이름. D-BEAM의 '샤'는 S7의 '샤'와 헷갈리지 않게 자리까지 말한다. */
export const roleSay = (names, r) => (r === 'A' ? `${names[r][0]} D-BEAM` : names[r][0]);

/** 키트에 사용자가 바꾼 악기를 얹는다. edit.pads = { S5: [329, 'T'] }. 소리 이름은 그 소리를 내는 첫 패드의 악기를 따른다. */
export function kitWith(kit, edit, insts, beam = true) {      // beam이 false면 D-BEAM을 뺀다
  const pads = {}; for (const id of ALL_IDS) { const base = kit.pads[id], e = edit.pads?.[id]; if (id === 'DB' && !(beam && base)) continue; if (e) pads[id] = e[0] === base?.[0] ? [base[0], e[1], base[2], base[3]] : [e[0], e[1], insts[e[0] - 1], '', true]; else if (base) pads[id] = base; }
  const names = {}; for (const [r, [say]] of Object.entries(kit.names)) { if (r === 'A' && !pads.DB) continue; const p = ALL_IDS.map((id) => pads[id]).find((x) => x?.[1] === r); names[r] = [say, p ? (p[4] ? p[2] : kit.names[r][1]) : '없음']; }
  return { ...kit, pads, names, made: !!edit.made, changed: Object.keys(edit.pads ?? {}).length > 0, check: edit.check ?? {} };
}
/** 소리마다 어느 패드인지 */
export function rolePads(kit) { const m = {}; for (const id of ALL_IDS) { const r = kit.pads[id]?.[1]; if (r) (m[r] ??= []).push(id); } return m; }

const at = (r, deg) => { const a = (deg * Math.PI) / 180; return `${(r * Math.cos(a)).toFixed(2)} ${(-r * Math.sin(a)).toFixed(2)}`; };
function shape({ a0, a1, r0, r1 }, gap = 2.6) {                       // 이웃 패드와의 틈이 어디서나 같게
  const g = gap / 2, i = r0 + g, o = r1 - (r1 === R ? 0 : g), d = (r) => (Math.asin(g / r) * 180) / Math.PI;
  return `M${at(o, a0 + d(o))}A${o} ${o} 0 0 0 ${at(o, a1 - d(o))}L${at(i, a1 - d(i))}A${i} ${i} 0 0 1 ${at(i, a0 + d(i))}Z`;
}
const mid = (p) => { const r = p.r1 === R && p.r0 === CORE ? 55 : (p.r0 + p.r1) / 2, a = ((p.a0 + p.a1) / 2) * (Math.PI / 180); return [r * Math.cos(a), -r * Math.sin(a)]; };

/** 패드 가운데 자리 [가로, 세로]. 왼쪽과 위가 음수 */
export const SPOT = { ...Object.fromEntries(PADS.map((p) => [p.id, mid(p)])), M5: [0, 0], DB: [0, -105] };
/** 패드가 놓인 높이: 0 D-BEAM, 1 테두리, 2 위, 3 가운데, 4 아래 */
export const PLACES = ['D-BEAM', '테두리', '위', '가운데', '아래'];
export const placeOf = (id) => (id === 'DB' ? 0 : id?.[0] === 'S' ? 1 : id === 'M3' || id === 'M4' ? 2 : id === 'M5' ? 3 : 4);
/** 어디를 치는지 짧은 말로: "왼쪽 아래", "위", "가운데" */
export function placeSay(ids = []) { const p = placeOf(ids[0]), xs = ids.map((id) => SPOT[id][0]), side = p === 3 || !xs.length ? 0 : xs.every((x) => x < -5) ? -1 : xs.every((x) => x > 5) ? 1 : 0; return `${side ? (side < 0 ? '왼쪽 ' : '오른쪽 ') : ''}${PLACES[p]}`; }
/** 소리를 위에서 아래로 놓는 차례: 패드가 놓인 높이대로 */
export function rowsFor(kit) { const at = rolePads(kit), p = (r) => (at[r] ? placeOf(at[r][0]) : 0); return [...ROWS].sort((a, b) => p(a) - p(b)); }

/** 글자 음표의 모서리 [가로, 세로, 둥글기]. 왼손(L)은 왼쪽이, 오른손(R)은 오른쪽이, 두 손(B)은 양쪽이 뾰족하다. by가 비었으면 둥근 네모. d: 테두리만큼 키운다 */
export function corners(w, h, by = '', d = 0) {
  const a = w / 2 + d, b = h / 2 + d, t = Math.min(7, w * 0.34), r = Math.min(5, w / 4) + d, tip = (s) => [[s * (a - t), -s * b, 3], [s * a, 0, 2], [s * (a - t), s * b, 3]], flat = (s) => [[s * a, -s * b, r], [s * a, s * b, r]];
  return [...(by === 'L' || by === 'B' ? tip : flat)(-1), ...(by === 'R' || by === 'B' ? tip : flat)(1)];
}
const smooth = (P) => `${P.map(([x, y, r], i) => { const to = ([u, v]) => { const n = Math.hypot(u - x, v - y); return `${(x + ((u - x) * r) / n).toFixed(2)} ${(y + ((v - y) * r) / n).toFixed(2)}`; }; return `${i ? 'L' : 'M'}${to(P.at(i - 1))}Q${x} ${y} ${to(P[(i + 1) % P.length])}`; }).join('')}Z`;

/** 패드 그림. roles에 있는 소리만 색이 들어간다. D-BEAM은 그 소리를 쓸 때만 맨 위에 그린다(beam으로 직접 정할 수도 있다). onPad를 주면 눌러서 고를 수 있다. ids: 소리 이름 대신 패드 번호를 적는다. big: 글자를 크게, 안 쓰는 패드는 비워 둔다(연습 화면). hands: 아래 두 구석에 왼손과 오른손을 적는다. */
export function padMap({ kit, roles = ROLE_KEYS, onPad, ids = false, big = false, hands = false, beam = roles.includes(kit?.pads.DB?.[1]), label = 'HPD-20 패드 그림' }) {
  const el = svg('svg', { viewBox: beam ? '-97 -115 194 212' : '-97 -97 194 194', class: `pads${onPad ? ' tap' : ''}`, role: onPad ? 'group' : 'img', 'aria-label': label }), part = {};
  const add = (id, path, [x, y], size) => {
    const hit = path.cloneNode(); hit.setAttribute('class', 'hit'); path.setAttribute('class', 'base');
    const name = svg('text', { x, y: y + size * 0.36, 'font-size': size, class: 'nm' }), g = svg('g', { class: 'pad', 'data-pad': id, ...(onPad ? { tabindex: 0, role: 'button', onclick: () => onPad(id), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPad(id); } } } : {}) }, path, hit, name);
    part[id] = { g, path, hit, name }; el.append(g);
  };
  for (const p of PADS) add(p.id, svg('path', { d: shape(p) }), mid(p), p.r0 === RING ? (big ? 13 : 8.5) : big ? 21 : 14);
  add('M5', svg('circle', { r: CORE - 1.3 }), [0, 0], big ? 18 : 12);
  if (beam) add('DB', svg('rect', { x: -37, y: -113, width: 74, height: 16, rx: 8 }), SPOT.DB, big ? 13 : 9.5);
  const hand = {}; if (hands) for (const [by, say, s] of [['L', '왼', -1], ['R', '오', 1]]) { hand[by] = svg('g', { class: 'hand', transform: `translate(${s * 79} 84)` }, svg('path', { d: smooth(corners(34, 25, by)) }), svg('text', { x: -s * 1.5, y: 6 }, say)); el.append(hand[by]); }
  let nx = '', list0 = []; const api = {
    el,
    set(k, active) {
      for (const id of ALL_IDS) {
        const p = k?.pads[id], r = p?.[1] && roles.includes(p[1]) ? p[1] : '', q = part[id]; if (!q) continue;
        q.g.setAttribute('class', `pad${r ? ` on r-${r}` : ''}${active === id ? ' sel' : ''}`); q.name.textContent = r && !ids ? k.names[r][0] : big ? '' : padName(id);
        if (onPad) { q.g.setAttribute('aria-label', `${padName(id)} ${p ? p[2] : '비어 있음'}`); q.g.setAttribute('aria-pressed', String(active === id)); }
      }
    },
    flash(id, role, vel = 2, ms = 170) { const q = part[id]; if (!q) return; q.hit.style.fill = role ? `var(--${role})` : 'var(--ink2)'; q.hit.animate([{ opacity: vel === 3 ? 1 : vel === 1 ? 0.55 : 0.85 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' }); },
    /** 다음에 칠 패드: 테두리가 굵어지고 색이 진해진다. by: 그때 칠 손과 소리 { L: 'M', R: 'S' } */
    next(list, by = {}) {
      const key = `${list}|${by.L ?? ''}|${by.R ?? ''}`; if (key === nx) return; nx = key; for (const id of list0) part[id]?.g.classList.remove('nx'); for (const id of list) part[id]?.g.classList.add('nx'); list0 = list;
      for (const s in hand) hand[s].setAttribute('class', `hand${by[s] ? ` nx r-${by[s]}` : ''}`);
    },
    /** 내가 방금 친 패드: 테두리가 잠깐 굵어진다 */
    tap(id) { const q = part[id]; if (!q) return; q.path.animate([{ stroke: 'var(--ink)', strokeWidth: '6px' }, { stroke: 'var(--ink)', strokeWidth: '6px', offset: 0.5 }, {}], { duration: 260 }); },
  };
  api.set(kit); return api;
}
