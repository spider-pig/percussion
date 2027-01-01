// 연습 기록과 설정을 받아 둘 때의 규칙. 맥의 서버(server.mjs)와, 맥 없이 쓰는 아이패드용(tools/pad/source.js)이 같이 쓴다.
const str = (v, n) => typeof v === 'string' && v.length <= n;
export const num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;

/** 기록 한 줄이 쓸 만한지 보고 아는 것만 남긴다. 못 쓰는 것이면 null */
export function cleanLog(e) {
  if (!e || typeof e !== 'object' || !str(e.id, 40) || !/^[\w-]{6,40}$/.test(e.id) || !['pass', 'full', 'part', 'warm'].includes(e.kind)) return null;
  if (!str(e.song, 40) || !num(e.t, 1.5e12, 4e12) || !num(e.sec, 0, 7200) || !num(e.v, 0.1, 2)) return null;
  const r = { id: e.id, t: Math.round(e.t), kind: e.kind, song: e.song, sec: Math.round(e.sec * 10) / 10, v: Math.round(e.v * 1000) / 1000, ok: !!e.ok };
  for (const k of ['a', 'b', 'i0', 'i1']) if (num(e[k], 0, 2000)) r[k] = Math.round(e[k]);
  if (e.kind !== 'warm' && !['a', 'b', 'i0', 'i1'].every((k) => k in r)) return null;
  if (Array.isArray(e.miss)) r.miss = e.miss.filter((n) => num(n, 0, 2000)).slice(0, 200);
  if (e.kind === 'full') r.done = !!e.done;
  if (typeof e.w === 'string' && /^[a-z]{0,10}$/.test(e.w)) r.w = e.w;                                        // 연습 조건(plan.js의 how)
  if (num(e.hr, 0, 1)) r.hr = Math.round(e.hr * 1000) / 1000; for (const k of ['ms', 'sd']) if (num(e[k], -500, 500)) r[k] = Math.round(e[k]);   // HPD-20으로 확인한 결과
  return r;
}

/** 설정을 합친다: 항목마다 더 나중에 바꾼 쪽이 남는다. have를 고치고, 바뀐 항목의 이름들을 돌려준다 */
export function mergeSettings(have, more) {
  const changed = [];
  for (const [k, x] of Object.entries(more && typeof more === 'object' && !Array.isArray(more) ? more : {})) {
    if (!/^[\w:.-]{1,60}$/.test(k) || k === '__proto__' || !x || !num(x.t, 1.5e12, 4e12) || JSON.stringify(x.v ?? null).length > 300000) continue;
    if (!(k in have) || have[k].t <= x.t) { have[k] = { v: x.v ?? null, t: x.t }; changed.push(k); }
  }
  return changed;
}
