// HPD-20으로 친 것이 악보와 맞는지 가린다. 화면 없이 계산만 한다.
import { ROLE_KEYS } from './timeline.js';

export const GOOD = 0.045;                                             // 이만큼(초) 안이면 딱 맞은 것
const WIDE = 0.13, SAME = 0.025, FLAM = 0.06, GRACE = 0.16;             // 받아 주는 범위 · 한 번에 두 번 잡힌 것 · 두 손이 살짝 어긋난 것 · 꾸밈음

/** 같은 소리인지. D-BEAM의 '샤'(A)와 S7의 '샤'(J)는 어느 쪽으로 쳐도 맞은 것으로 본다. */
const sound = (k) => (k === 'A' ? 'J' : k), twin = (a, b) => sound(a) === sound(b);

/** 한 번 도는 동안의 채점. hits: 칠 음(시간 순서), t는 곡의 시각(초, 악보 빠르기), speed: 지금 속도 */
export class Judge {
  /** easy: 안 쳐도 틀린 것으로 세지 않는 소리. D-BEAM이 어떤 번호를 보내는지 아직 모를 때 쓴다. */
  constructor(hits, speed = 1, easy = '') {
    this.speed = speed; this.easy = easy; this.strikes = 0; this.last = new Map();
    this.list = hits.map((x) => ({ x, key: ROLE_KEYS[x.role], got: null, kind: '' })); this.extra = [];
    this.list.forEach((e, j) => { let gap = 9; for (let q = j - 1; q >= 0 && j - q < 12; q--) if (twin(this.list[q].key, e.key)) { gap = Math.min(gap, e.x.t - this.list[q].x.t); break; } for (let q = j + 1; q < this.list.length && q - j < 12; q++) if (twin(this.list[q].key, e.key)) { gap = Math.min(gap, this.list[q].x.t - e.x.t); break; } e.gap = gap; });
  }
  win(e) { return Math.min(WIDE, Math.max(0.05, (e.gap / this.speed) * 0.55)); }

  /** 친 것 하나. rel: 곡의 시각(초), role: 소리 자리(null = 어느 패드인지 모름, '' = 악보에 안 쓰는 패드), note: 기기가 보낸 음 번호.
   *  돌려주는 값 kind: ok(딱 맞음) · off(조금 빠르거나 늦음) · pad(다른 패드) · bad(없는 음) · skip(셈하지 않음) */
  strike(rel, role, note = -1) {
    this.strikes++; const p = this.last.get(note); this.last.set(note, rel); if (p != null && Math.abs(rel - p) / this.speed < SAME) return { kind: 'skip' };
    if (role === '') return { kind: 'skip' };
    const d = (e) => (rel - e.x.t) / this.speed, near = this.list.filter((e) => Math.abs(d(e)) <= WIDE + 0.02 || (e.x.roll && rel > e.x.t && rel < e.x.t + e.x.rollSec + WIDE * this.speed));
    const best = (l) => l.sort((a, b) => Math.abs(d(a)) - Math.abs(d(b)))[0], open = near.filter((e) => !e.got && Math.abs(d(e)) <= this.win(e));
    const same = role == null ? best(open) : best(open.filter((e) => twin(e.key, role)));
    if (same) { const dt = d(same); if (same.x.flag?.includes('g') && dt < -GOOD && !same.early) { same.early = true; return { kind: 'skip' }; } same.got = { dt, note }; same.kind = Math.abs(dt) <= GOOD ? 'ok' : 'off'; return { kind: same.kind, dt, e: same }; }
    // 굴리기, 꾸밈음, 두 손으로 같이 친 것은 틀린 것이 아니다
    if (near.some((e) => (role == null || twin(e.key, role)) && ((e.x.roll && rel >= e.x.t - WIDE * this.speed) || (e.got && Math.abs(d(e) - e.got.dt) < FLAM) || (e.x.flag?.includes('g') && d(e) < 0 && d(e) > -GRACE)))) return { kind: 'skip' };
    const other = role == null ? null : best(open); if (other && Math.abs(d(other)) < 0.09) { other.got = { dt: d(other), note }; other.kind = 'pad'; return { kind: 'pad', dt: d(other), e: other }; }
    this.extra.push({ rel }); return { kind: 'bad' };
  }

  /** until(곡의 시각)까지의 결과. 아직 칠 시간이 남은 음은 빼고 센다. */
  result(bars, until = Infinity) {
    const due = this.list.filter((e) => e.got || (!this.easy.includes(e.key) && e.x.t + this.win(e) * this.speed < until)), per = new Map(), at = (i) => per.get(i) ?? per.set(i, { all: 0, bad: 0 }).get(i); let hit = 0, bad = 0; const dts = [];
    for (const e of due) { const b = at(e.x.i); b.all++; if (e.got && e.kind !== 'pad') { hit++; dts.push(e.got.dt); } else { b.bad++; bad++; } }
    for (const q of this.extra) { const i = bars.findIndex((b) => q.rel < b.t + b.dur); if (i >= 0) { at(i).bad++; bad++; } }
    const miss = [...per].filter(([, b]) => b.bad >= Math.max(1, b.all * 0.25)).map(([i]) => bars[i].n), ms = dts.length ? dts.reduce((a, x) => a + x, 0) / dts.length : 0;
    dts.sort((a, b) => a - b); const mid = dts.length ? dts[dts.length >> 1] : 0, sd = dts.length > 1 ? Math.sqrt(dts.reduce((a, x) => a + (x - ms) ** 2, 0) / dts.length) : 0;
    return { on: this.strikes > 0, all: due.length, hit, bad, hr: due.length ? hit / due.length : 1, ms: mid * 1000, sd: sd * 1000, ok: bad <= Math.max(1, due.length * 0.06), miss: [...new Set(miss)] };
  }
}
/** 평균이 얼마나 빠르고 늦은지를 말로 */
export const lean = (ms) => (Math.abs(ms) <= 15 ? '박자에 딱 맞아요' : `${Math.abs(ms) <= 35 ? '조금 ' : '많이 '}${ms < 0 ? '빨라요' : '늦어요'}`);
