// 치는 동안 악보가 언제 얼마나 내려갈지를 셈한다. 화면 없이 셈만 하고, 옮기는 것은 연습 화면(practice.js의 chase)이 한다.
// 단의 가운데쯤 오면, 지금 치는 단의 노래와 칠 글자는 남긴 채 다음 단이 다 보일 만큼 미리 내려간다. 둘이 한 화면에 안 들어가면 단이 끝나기 바로 앞에 한 번 더 내려가되, 지금 칠 글자는 끝까지 남긴다.
// 줄이 바뀌는 순간에는 화면이 가만히 있어야 눈이 다음 줄을 찾기 쉽다.
const LATE = 0.6, SOON = 3, TURN = 1.3;      // 단이 이만큼(그 단의 시간에서 차지하는 몫) 남으면, 짧은 단은 이만큼(초) 남으면 내려간다 · 둘 다 보일 수 없을 때 한 번 더 내려가는 때(끝나기 몇 초 전)
export const EDGE = 6;                       // 단 위에 남기는 틈
const SLACK = 12;                            // 모자라는 것이 이만큼 안이면 오선 위의 빈 곳을 조금 가리고 한 번에 간다

/** 지금이 내려갈 때인지. all: 이 단을 치는 시간, left: 남은 시간(초), stage: 0 단에 막 들어옴, 1 한 번 내려갔지만 다음 단이 아직 덜 보임 → 0 아직, 1 미리 내려갈 때, 2 끝나기 바로 앞 */
export function due(all, left, stage) { return left <= Math.min(TURN, all * 0.4) ? 2 : !stage && left <= Math.max(all * LATE, Math.min(SOON, all * 0.8)) ? 1 : 0; }

/** 어디까지 내려갈지. y: 지금 보이는 맨 위, H: 보이는 높이, now: 지금 단 { top, low: 맨 아래 오선이 시작하는 곳, strip: 칠 글자가 시작하는 곳(단 안에서의 높이) }, next: 다음 단 { top, h }, last: 끝나기 바로 앞인지
 *  → { y: 내려갈 자리, done: 다음 단이 다 보이거나 더 할 일이 없는지 } */
export function ahead({ y, H, now, next, last }) {
  const need = next.top + next.h - H + 2; if (need <= y + 2) return { y, done: true };
  const cap = now.top + (last ? now.strip - 4 : now.low), once = !last && need > cap && need <= cap + SLACK;      // need: 다음 단이 다 보이는 자리, cap: 지금 단에서 남길 것이 가려지지 않는 데까지
  return { y: Math.max(y, once ? need : Math.min(cap, next.top - EDGE, last ? need : Math.max(need, now.top - EDGE))), done: last || once || need <= cap };
}
