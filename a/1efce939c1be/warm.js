// 손 풀기. 날마다 하나씩 돌아가며 나온다. 악보 없이 치는 16마디라 곡과 같은 모양의 자료로 적어 둔다.
import { dayNo } from './plan.js';

const [L, M, H, S, C, T, J, W] = [0, 1, 2, 3, 4, 5, 6, 7];
const run = (step, seq, vel = () => 2) => Array.from({ length: 48 / step }, (_, i) => [i * step, seq[i % seq.length], vel(i), 0, '']);
const mix = (...lists) => lists.flat().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const at = (role, ...ticks) => ticks.map((t) => [t, role, 2, 0, '']);
const NAMES = { L: ['쿵', 'M1'], M: ['둥', 'M2'], H: ['딱', 'M3, M4'], S: ['칙', 'S3, S6'], C: ['챙', 'S1, S8'], T: ['띵', 'S2'], J: ['샤', 'S7'], W: ['톡', 'S4'] };
const PADS = { M1: [0, 'L'], M2: [0, 'M'], M3: [0, 'H'], M4: [0, 'H'], S1: [0, 'C'], S2: [0, 'T'], S3: [0, 'S'], S4: [0, 'W'], S6: [0, 'S'], S7: [0, 'J'], S8: [0, 'C'] };
const VOICE = { L: 'low', M: 'mid', H: 'high', S: 'shaker', C: 'crash', T: 'triangle', J: 'chime', W: 'wood' };
const BOTH = { '*': { L: 'L', M: 'R' } };      // "왼"은 왼손, "오"는 오른손
const HANDS = { names: { ...NAMES, L: ['왼', '왼손'], M: ['오', '오른손'] } };

const LIST = [
  { say: '두 손을 번갈아 치면서 메트로놈과 맞춰 보세요.', kit: HANDS, q: 80, drills: ['8분음표 번갈아', '16분음표 번갈아', '셋잇단음표 번갈아', '첫 음만 세게'], hands: BOTH,
    pats: [run(6, [L, M]), run(3, [L, M]), run(4, [L, M]), run(3, [L, M], (i) => (i % 4 ? 1 : 3))] },
  { say: '오른손은 셰이커, 왼손은 쿵과 딱을 오가요. 거의 모든 노래에 나오는 움직임이에요.', q: 84, drills: ['쿵짝', '셰이커를 네 번씩', '셰이커를 여덟 번씩', '쿵을 하나 더'], hands: { '*': { L: 'L', H: 'L', S: 'R' } },
    pats: [mix(at(L, 0, 24), at(H, 12, 36)), mix(at(L, 0, 24), at(H, 12, 36), at(S, 0, 12, 24, 36)), mix(at(L, 0, 24), at(H, 12, 36), run(6, [S])), mix(at(L, 0, 18, 24), at(H, 12, 36), run(6, [S]))] },
  { say: '손이 겹치지 않게 "왼오왼왼 오왼오오"를 익혀요. 빠른 채우기가 쉬워져요.', kit: HANDS, q: 76, drills: ['두 번씩', '왼오왼왼 오왼오오', '두 번씩 빠르게', '빠르게 왼오왼왼'], hands: BOTH,
    pats: [run(6, [L, L, M, M]), run(6, [L, M, L, L, M, L, M, M]), run(3, [L, L, M, M]), run(3, [L, M, L, L, M, L, M, M], (i) => (i % 4 ? 1 : 3))] },
  { say: '패드 자리를 몸에 익혀요. 눈으로 보지 않고도 손이 가면 좋아요.', q: 72, drills: ['큰 패드 돌기', '바깥 패드 돌기', '안에서 밖으로', '한 바퀴'], hands: { w2: { S: 'L' } },
    pats: [run(12, [L, M, H, M]), run(12, [C, T, S, W]), run(12, [L, S, M, J]), run(6, [L, M, H, S, W, S, H, M])] },
];

export function warmOf(now = Date.now()) {
  const w = LIST[dayNo(now) % LIST.length];
  return {
    id: 'warm', title: '손 풀기', say: w.say, first: 1, last: 16, order: [[1, 16]], meter: [[1, 4, 4]], tempo: [{ n: 1, b: 0, q: w.q, u: 'q', v: w.q }], flex: [], fermata: [], pickup: null, short: {}, systems: [], notes: [], deco: {}, hands: w.hands, sec: 3840 / w.q,
    kit: { no: 0, name: '', ko: '', names: NAMES, voice: VOICE, pads: PADS, ...w.kit }, lines: [1, 5, 9, 13], drills: w.drills.map((name, i) => ({ a: i * 4 + 1, b: i * 4 + 4, name })),
    patterns: Object.fromEntries(w.pats.map((hits, i) => [`w${i}`, { ticks: 48, hits }])), bars: Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i + 1, `w${i >> 2}`])),
  };
}
export const WARMS = LIST.length;
