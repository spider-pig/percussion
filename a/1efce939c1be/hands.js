// 음마다 어느 손으로 어느 패드를 칠지 정한다. 두 손이 편하게 번갈아 움직이고, 같은 리듬은 늘 같은 손으로 치게 고른다.
//   셰이커가 이어지면 오른손이 셰이커를 맡고 왼손이 나머지를 친다. 셰이커가 없으면 왼손이 쿵, 오른손이 딱.
//   16분음표는 박과 그 가운데가 오른손, 사이가 왼손. 다르게 치는 편이 나은 곳은 tools/songs.mjs의 hands에 적혀 있다.
import { ROLE_KEYS, buildTimeline } from './timeline.js';
import { SPOT } from './pads.js';

/** 악보에서 기둥을 위아래로 나눠 적은 마디면 이 음을 치는 손: 위 = 오른손 R, 아래 = 왼손 L, 둘 다 B. 나누지 않은 마디는 '' */
export function sidesOf(hits) { const two = new Set(hits.filter((x) => /[UB]/.test(x.flag)).map((x) => x.i)); return hits.map((x) => (!two.has(x.i) ? '' : x.flag.includes('B') ? 'B' : x.flag.includes('U') ? 'R' : 'L')); }

/** 왼손과 오른손을 나눠 적은 소리(그런 음이 곡의 3할을 넘을 때만). 화면에서 두 줄로 나눠 보여 준다. */
export function splitRoles(hits) { const side = sidesOf(hits), n = {}; hits.forEach((x, j) => { if (side[j]) n[x.role] = (n[x.role] ?? 0) + 1; }); return new Set(Object.keys(n).filter((r) => n[r] > hits.length * 0.3).map((r) => ROLE_KEYS[r])); }

const other = { L: 'R', R: 'L' }, HOME = { L: [-45, 20], R: [45, 20] }, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) / 92;
/** 손이 닿는 자리. 반대쪽 큰 패드로 건너갈 때는 가운데 가까운 쪽을 친다. */
const reach = (id, hand) => (id === 'M2' && hand === 'L' ? [12, 45] : id === 'M1' && hand === 'R' ? [-12, 45] : SPOT[id]);
/** 한 손으로 dt초 만에 또 치는 게 얼마나 힘든지. 북을 굴리듯 이어 칠 때(drum)는 두 손을 번갈아 쓰는 쪽으로 더 기운다. */
const again = (dt, drum) => (dt < 0.11 ? 40 : (dt < 0.2 ? (0.2 - dt) * 25 : 0) + (dt < 0.45 ? (0.45 - dt) * (drum ? 3 : 1.5) : 0));

/** 이 손(me = 그 손이 마지막으로 친 것, you = 다른 손)이 t초에 이 패드를 치는 게 얼마나 힘든지 */
function effort(hand, me, you, id, t, { roll, alone, drum }) {
  const p = SPOT[id], q = reach(id, hand), dt = me ? t - me.t : 9, d = far(me ? reach(me.id, hand) : HOME[hand], q), over = hand === 'L' ? p[0] : -p[0];      // over > 0: 반대쪽으로 넘어간 만큼
  const move = (me?.roll && roll && me.id === id ? 0 : again(dt, drum)) + d * Math.max(0, 1 - dt / 0.6) * 1.2 + Math.max(0, d / dt - 3) * 0.4;
  const cross = over <= 5 ? 0 : p[1] <= 5 ? (over / 60) * 1.1 : alone && you && you.id === id && t - you.t < 0.35 ? 0.35 : 1.4;      // 큰 패드 하나를 두 손이 번갈아 치는 것은 넘어가도 편하다
  return move * (hand === 'L' ? 1.25 : 1) + cross + far(HOME[hand], q) * 0.15;
}

/** 음마다 따로 볼 것: 같은 리듬인지 견줄 이름(same = 앞뒤 간격까지, place = 마디 안의 자리만), 16분음표 자리의 손(grid), 박에 놓였는지, 셰이커 사이에 낀 음인지(stay) */
function look({ hits, bars }) {
  const gs = [...new Set(hits.map((x) => x.g))], at = new Map(gs.map((g, i) => [g, i])), S = ROLE_KEYS.indexOf('S'), sh = hits.filter((x) => x.role === S).map((x) => x.g), by = new Map(); let q = 0; for (const x of hits) by.set(x.g, `${by.get(x.g) ?? ''}+${x.role}`);
  return hits.map((x) => {
    const i = at.get(x.g), before = i ? x.g - gs[i - 1] : 99, after = i + 1 < gs.length ? gs[i + 1] - x.g : 99, k = x.k + bars[x.i].lead, name = `${x.k}:${x.role}${by.get(x.g)}`; while (q < sh.length && sh[q] < x.g) q++;
    const prev = sh[q - 1], next = sh[q] === x.g ? sh[q + 1] : sh[q];
    return { same: `${name}:${x.roll ? 1 : 0}:${Math.min(24, before)}:${Math.min(24, after)}`, place: name, grid: before !== 3 && after !== 3 ? '' : k % 6 === 0 ? 'R' : k % 3 === 0 ? 'L' : '', beat: k % bars[x.i].unit === 0, stay: x.role !== S && prev != null && next != null && x.g - prev <= 14 && next - x.g <= 14 };
  });
}

/** 음마다 { pads: 칠 패드, by: 'L' 왼손 | 'R' 오른손 | 'B' 두 손 }. at: 소리마다 어느 패드인지(rolePads), hints: 곡에 적어 둔 손('*'는 모든 리듬), like: 되도록 따를 손(음마다)
 *  처음에는 편한 대로 고르고, 같은 리듬에서 가장 많이 나온 손을 세어 두 번 더 고른다. */
export function handsOf(tl, at, { hints = {}, like = null } = {}) {
  const info = look(tl), told = tl.hits.map((x) => { const r = ROLE_KEYS[x.role]; for (const z of [hints?.[tl.bars[x.i].pat], hints?.['*']]) if (z?.[r + x.k] ?? z?.[r]) return z[r + x.k] ?? z[r]; return ''; });
  const base = (j, by) => (like?.[j] && like[j] !== by ? 3 : 0) + (told[j] && told[j] !== by ? 6 : 0); let out = best(tl, at, info, base);
  const usual = (key) => { const n = new Map(); out.forEach((o, j) => { const k = info[j][key], m = n.get(k) ?? n.set(k, {}).get(k); m[o.by] = (m[o.by] ?? 0) + 1; }); return new Map([...n].map(([k, m]) => [k, Object.entries(m).sort((a, b) => b[1] - a[1])[0][0]])); };
  for (let n = 0; n < 2; n++) { const a = usual('same'), b = usual('place'); out = best(tl, at, info, (j, by) => base(j, by) + (like?.[j] ? 0 : (a.get(info[j].same) === by ? 0 : 0.9) + (b.get(info[j].place) === by ? 0 : 0.3))); }
  return out;
}

/** 처음부터 끝까지 가장 덜 힘든 길을 찾는다. odd(j, by): j번째 음을 그 손으로 칠 때 더할 값 */
function best({ hits }, at, info, odd) {
  const side = sidesOf(hits), out = hits.map(() => ({ pads: [], by: '' })), pads = ROLE_KEYS.map((r) => { const ids = at[r] ?? [], L = ids.filter((id) => SPOT[id][0] < -5), R = ids.filter((id) => SPOT[id][0] > 5); return { ids, L, R, both: L.length > 0 && R.length > 0, any: !L.length === !R.length }; });
  let beam = [{ c: 0, L: null, R: null, on: '', up: null, pick: null }];      // on: 소리마다 바로 앞 박에서 친 손
  for (let a = 0, b; a < hits.length; a = b) {
    b = a + 1; while (b < hits.length && hits[b].g === hits[a].g) b++;
    const t = hits[a].t, alone = b === a + 1, ways = [], opts = [];
    for (let j = a; j < b; j++) {
      const x = hits[j], P = pads[x.role], s = side[j], key = ROLE_KEYS[x.role], z = info[j], o = [];
      if (P.both && (s === 'B' || x.roll)) for (const L of P.L) for (const R of P.R) o.push({ L, R, by: 'B', c: odd(j, 'B') });
      if (s !== 'B' || !P.both) for (const h of 'LR') {
        if ((s === 'L' || s === 'R') && s !== h) continue;
        const c = odd(j, h) + (z.grid && z.grid !== h ? 0.2 : 0) + (z.beat && h === 'L' ? 0.12 : 0) + (z.stay && h === 'R' ? 0.6 : 0) + (key === 'S' && h === 'L' && P.R.length ? 0.8 : 0) + (key === 'L' && h === 'R' && P.L.length ? 1 : 0) + (x.roll && P.both ? 1.5 : 0);
        for (const id of P.ids) if (!P.both || !P[other[h]].includes(id)) o.push({ [h]: id, by: h, c });
      }
      opts.push(o);
    }
    for (const p of opts[0]) { if (alone) { ways.push([p]); continue; } for (const q of opts[1]) if (!(p.L && q.L) && !(p.R && q.R)) ways.push([p, q]); }
    if (!ways.length) continue;
    const next = new Map();
    for (const st of beam) for (const w of ways) {
      let { c, on } = st; const now = {};
      w.forEach((o, j) => {
        const x = hits[a + j]; c += o.c; for (const h of 'LR') if (o[h]) { c += effort(h, st[h], st[other[h]], o[h], t, { roll: x.roll, alone, drum: ROLE_KEYS[x.role] === 'M' }); now[h] = { id: o[h], t: t + Math.max(0, x.rollSec - 0.2), roll: x.roll }; }
        if (info[a + j].beat && o.by !== 'B' && pads[x.role].any) { const r = String(x.role), i = on.indexOf(r); if (i >= 0) { if (on[i + 1] !== o.by) c += 0.4; on = on.slice(0, i) + on.slice(i + 2); } on = r + o.by + on; }
      });
      if (now.L && now.R) { const l = SPOT[now.L.id], r = SPOT[now.R.id]; if (l[0] > r[0] + 5) c += (l[0] < 0 ? l[1] > r[1] + 20 : r[1] > l[1] + 20) ? 0.1 : 2; }      // 팔이 엇갈릴 때: 건너간 손이 더 먼 패드를 치면 괜찮다
      const L = now.L ?? st.L, R = now.R ?? st.R, key = `${L?.id}${L?.t}${R?.id}${R?.t}${on}`, was = next.get(key); if (!was || was.c > c) next.set(key, { c, L, R, on, up: st, pick: { a, w } });
    }
    beam = [...next.values()].sort((p, q) => p.c - q.c).slice(0, 80);
  }
  for (let s = beam[0]; s?.pick; s = s.up) s.pick.w.forEach((o, j) => { out[s.pick.a + j] = { pads: [o.L, o.R].filter(Boolean), by: o.by }; });
  return out;
}

/** 이 곡을 칠 손(buildTimeline(song, { deco })의 음 차례대로). 연습 속도나 반주 녹음에 따라 바뀌지 않게 악보의 빠르기로 고르고, 꾸밈이 빠진 1, 2단계에서도 나중에 칠 손을 미리 쓴다. */
export function songHands(song, at, deco = true) {
  const of = (deco) => buildTimeline(song, { flex: false, deco }), full = of(true), out = handsOf(full, at, { hints: song.hands }); if (deco) return out;
  const key = (x) => `${x.i}:${x.k}:${x.role}`, by = new Map(full.hits.map((x, j) => [key(x), out[j].by])), tl = of(false); return handsOf(tl, at, { hints: song.hands, like: tl.hits.map((x) => by.get(key(x))) });
}
