// 연습 기록을 읽어 마디마다 어디까지 왔는지와 곡의 단계를 셈하고, 오늘 무엇을 할지 고른다. 곡을 구간으로 나누지 않는다: 늘 처음부터 끝까지가 기본이고, 틀린 마디만 따로 다시 친다.
import { playedNumbers, rangesOf } from './timeline.js';

const DAY = 86400000;
const RECENT = 30;                                   // 마디마다 최근 몇 번을 보고 판단하는지
const CLEAN = 5, MANY = 10;                          // 끝까지 쳐서 틀린 마디가 CLEAN 이하면 잘 친 것(3단계부터는 이래야 마친다), MANY를 넘으면 아직 빠른 것

/** 곡마다 밟는 다섯 단계 */
export const LEVELS = [null,
  { name: '뼈대', say: '꾸밈은 빼고 중심 리듬만 천천히 익혀요.', done: '80% 속도로 처음부터 끝까지 치기' },
  { name: '제 빠르기', say: '중심 리듬을 악보 빠르기까지 올려요.', done: '악보 빠르기로 처음부터 끝까지 치기' },
  { name: '꾸밈', say: '심벌, 차임, 트라이앵글까지 모두 넣어요.', done: `꾸밈을 넣어 악보 빠르기로 끝까지 치기 (틀린 곳 ${CLEAN}마디 이하)` },
  { name: '메트로놈 없이', say: '메트로놈은 처음 셀 때만 나고, 리듬 소리도 들려주지 않아요.', done: `메트로놈과 리듬 소리 없이 끝까지 치기 (틀린 곳 ${CLEAN}마디 이하)` },
  { name: '무대처럼', say: '악보와 리듬 줄 대신 큐시트만 보고 쳐요.', done: '서로 다른 날 두 번, 큐시트만 보고 끝까지 치기' },
];
export const LEARNED = 3;                            // 3단계를 마치면 "익힌 곡"


export const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** '2027-08-31' → 그날 낮 12시 */
export const noon = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };
export const daysTo = (key, now) => Math.round((noon(key) - noon(dayKey(now))) / DAY);
/** 날마다 하나씩 커지는 번호. 오늘의 키트와 손 풀기를 돌려 가며 고르는 데 쓴다. */
export const dayNo = (now) => Math.round(noon(dayKey(now)) / DAY);

const round5 = (v) => Math.round(v * 20) / 20;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const hasFills = (song) => Object.keys(song.fills ?? {}).length > 0;
export const hasDeco = (song) => Object.keys(song.deco ?? {}).length > 0 || hasFills(song);
/** 단계 설명 한 줄. 필인이 있는 곡은 3단계에서 필인도 나온다고 알려 준다. */
export const levelSay = (n, song) => (n === 3 && hasFills(song) ? '짧은 필인까지 모두 넣어요.' : LEVELS[n].say);
/** 그때의 연습 조건. d 꾸밈 · k 메트로놈 · f 사라지는 박자 · g 리듬 소리 · l 리듬 줄 · s 악보 · p 반주 · t 멜로디 · m 자동 확인 */
const how = (e) => e.w ?? 'kgls';

/** 이어서 치다가 도중에 멈춘 것. 다 지나간 마디만 친 것으로 센다(되풀이하다 멈춘 것은 ok도 miss도 없어서 여기 들지 않는다). */
const halfway = (e) => e.kind === 'part' && (e.ok || e.miss?.length > 0);

/** 마디마다의 상태와 곡의 단계. best = 그 마디를 최근에 깨끗하게 친 가장 빠른 속도(1 = 악보 빠르기), run = 마지막으로 이어서 친 것(고른 마디만 되풀이한 것은 빼고). deco: 꾸밈까지 친 것만 센다. 그때 any는 꾸밈 없이 친 것까지 */
export function songStats(song, logs, deco = false) {
  const played = playedNumbers(song), end = played.length - 1, dec = hasDeco(song), hits = (n) => song.patterns[song.bars[n]]?.hits ?? [], add = (x) => x[4]?.includes('d');
  const bars = [...new Set(played)].map((n) => { const bare = hits(n).every(add), more = !!(song.deco?.[n] || song.fills?.[n] || hits(n).some(add)); return { n, bare, more, rest: bare && !(deco && more), hist: [], base: [] }; }), of = new Map(bars.map((b) => [b.n, b]));
  let lastFull = 0, fullDone = false, fullBest = 0, lvl = 0, run = null, any = null; const up = (n) => { lvl = Math.max(lvl, n); }, solo = new Set();
  for (const e of logs) {
    if (e.song !== song.id || !(e.kind === 'pass' || e.kind === 'full' || halfway(e))) continue;
    let [i0, i1] = [e.i0, e.i1];
    if (played[i0] !== e.a || played[i1] !== e.b) { const r = rangesOf(played, e.a, e.b)[0]; if (!r) continue; [i0, i1] = r; }
    const miss = new Set(e.miss ?? []), w = how(e), d = !dec || w.includes('d'), all = e.kind === 'full';
    if (e.kind !== 'pass' || (i1 === end && i1 - i0 >= 8)) { const x = { t: e.t, v: e.v, miss: miss.size, done: all && !!e.done }; if (!any || x.t >= any.t) any = x; if ((!deco || d) && (!run || x.t >= run.t)) run = x; }
    if (e.kind === 'part') i1--;                     // 멈춘 마디는 끝까지 치지 않았다
    for (const n of new Set(played.slice(i0, i1 + 1))) {
      const b = of.get(n), here = miss.has(n); if (all && !e.done && !here) continue;      // 도중에 놓친 통주는 틀렸다고 표시한 마디만 센다
      const x = { t: e.t, v: e.v, ok: !here && (e.ok || miss.size > 0) }; b.base.push(x); if (!deco || d || !b.more) b.hist.push(x);
    }
    if (!all) continue; lastFull = Math.max(lastFull, e.t); if (!e.done) continue;
    fullBest = Math.max(fullBest, e.v); if (e.v >= 0.8) up(1); if (e.v < 0.95) continue; fullDone = true; up(2);
    if (!d || miss.size > CLEAN) continue; up(3); if (/[kfg]/.test(w)) continue; up(4); if (!w.includes('l')) { solo.add(dayKey(e.t)); if (solo.size > 1) up(5); }
  }
  const best = (h) => Math.min(1, Math.max(0, ...h.slice(-RECENT).filter((x) => x.ok).map((x) => x.v)));
  for (const b of bars) { b.hist.sort((x, y) => x.t - y.t); b.base.sort((x, y) => x.t - y.t); b.best = best(b.hist); b.from = best(b.base); b.last = b.hist.at(-1) ?? null; }
  if (bars.some((b) => !b.bare) && bars.every((b) => b.bare || b.from >= 0.8)) up(1);      // 나눠서 쳤어도 모든 마디를 80%로 깨끗하게 쳤으면 1단계는 마친 것
  if (!dec && fullDone) up(LEARNED);                 // 악보에 적힌 그대로 치는 곡은 꾸밈 단계가 따로 없다
  const on = bars.filter((b) => !b.rest);
  return { id: song.id, bars, lvl, dec, sec: song.sec, run, any, level: on.length ? on.reduce((a, b) => a + b.best, 0) / on.length : 0, lastFull, fullDone, fullBest };
}

/** 이 곡을 이어서 칠 때의 속도: 지난번에 이어서 친 속도 그대로. 끝까지 쳐서 틀린 마디가 적었으면 한 칸 빠르게, 많았으면 한 칸 느리게(auto). 꾸밈을 처음 넣을 때는 세 칸 느리게, 처음 치는 곡은 70% */
export function songSpeed({ run, any }, auto = true) {
  if (!run) return any ? clamp(round5(any.v - 0.15), 0.6, 1) : 0.7;
  return clamp(round5(run.v + (!auto || !run.done ? 0 : run.miss <= CLEAN ? 0.05 : run.miss > MANY ? -0.05 : 0)), 0.5, 1);
}

/** 마지막으로 쳤을 때 틀린 마디만 다시 칠 자리. 앞뒤로 한 마디씩 붙이고, 가까이 있는 것은 한데 묶고, 자주 틀린 곳부터 count군데 → [{ i0, i1(연주 차례), nums: 틀린 마디 }] */
export function wrongBits(song, st, count = 2) {
  const played = playedNumbers(song), end = played.length - 1, next = (i, j) => played[j] - played[i] === j - i, rate = (b) => { const l = b.hist.slice(-10); return l.filter((x) => !x.ok).length / l.length; }, out = [];
  for (const [i, b] of st.bars.filter((b) => !b.rest && b.last && !b.last.ok).map((b) => [played.indexOf(b.n), b]).sort((x, y) => x[0] - y[0])) { const z = out.at(-1); if (z && i - z.z <= 2 && i - z.a < 6 && next(z.a, i)) { z.z = i; z.nums.push(b.n); z.w += rate(b); } else out.push({ a: i, z: i, nums: [b.n], w: rate(b) }); }
  return out.sort((x, y) => y.w - x.w || x.a - y.a).slice(0, count).sort((x, y) => x.a - y.a).map(({ a, z, nums }) => ({ i0: a && next(a - 1, a) ? a - 1 : a, i1: z < end && next(z, z + 1) ? z + 1 : z, nums }));
}
/** 틀린 마디만 다시 치는 차례. 방금 친 속도보다 두 칸 느리게, 한 곳에 1분씩 */
export const wrongSteps = (song, st, s) => wrongBits(song, st).map((x) => ({ kind: 'bit', song: song.id, lvl: s.lvl, v: clamp(round5(s.v - 0.1), 0.5, 1), sec: 60, ...x }));

/** 하루 연습: 손 풀기 3분 → 오늘의 곡을 처음부터 끝까지 두 번에서 네 번(15분 안팎) → 전에 익힌 곡 한 번. 한 번 치고 나서 틀린 마디가 있으면(fix) 그 마디만 다시 치고 다음 번으로 간다.
 *  st: 오늘의 곡 상태, lvl: 이번에 밟을 단계, review: 다시 칠 익힌 곡의 상태, short: 바쁜 날 */
export function makeDay({ st, lvl, review = null, auto = true, short = false }) {
  const v = songSpeed(st, auto), n = short ? 1 : clamp(Math.round(1020 / ((st.sec ?? 200) / v + 45)), 2, 4), full = Array.from({ length: n }, (_, i) => ({ kind: 'full', song: st.id, v, lvl, fix: i < n - 1 })); if (short) return full;
  return [{ kind: 'warm', sec: 180 }, ...full, ...(review ? [{ kind: 'full', song: review.id, v: 1, lvl: Math.min(5, review.lvl + 1), again: true }] : [])];
}

/** 오늘의 곡: 직접 고른 곡 > 오늘 익히기를 막 마친 곡(held) > 배우는 차례에서 아직 못 익힌 첫 곡 > (다 익혔으면) 단계가 낮고 오래 쉰 곡 */
export function pickToday({ course, lv, lastFull, picked, held = null }) {
  if (picked && course.includes(picked)) return picked;
  if (held && course.includes(held)) return held;
  return course.find((id) => lv(id) < LEARNED) ?? [...course].sort((a, b) => lv(a) - lv(b) || lastFull(a) - lastFull(b))[0];
}
/** 다시 칠 곡: 익힌 곡 가운데 가장 오래 끝까지 안 친 곡 */
export const pickReview = ({ course, today, lv, lastFull, skip = new Set() }) => course.filter((id) => id !== today && lv(id) >= LEARNED && !skip.has(id)).sort((a, b) => lastFull(a) - lastFull(b))[0] ?? null;

/** 곡마다 언제까지 익히면 되는지: 시작일부터 목표일까지를 똑같이 나눈다 */
export function road({ course, start, goal }) {
  const a = noon(start), each = (Math.round((noon(goal) - a) / DAY) + 1) / course.length;
  return course.map((id, i) => ({ id, from: a + Math.round(each * i) * DAY, to: a + (Math.round(each * (i + 1)) - 1) * DAY }));
}

/** 날마다 몇 분 연습했는지 */
export function byDay(logs) {
  const m = new Map();
  for (const e of logs) {
    const k = dayKey(e.t), d = m.get(k) ?? { key: k, sec: 0, passes: 0, songs: new Map() };
    d.sec += e.sec || 0; if (e.kind !== 'warm') { if (e.kind !== 'part') d.passes++; d.songs.set(e.song, (d.songs.get(e.song) ?? 0) + (e.sec || 0)); }
    m.set(k, d);
  }
  return m;
}

/** 오늘(또는 어제)까지 며칠 이어서 연습했는지 */
export function streak(days, now) {
  let n = 0, t = now;
  if (!days.has(dayKey(t))) t -= DAY;
  while (days.has(dayKey(t))) { n++; t -= DAY; }
  return n;
}
