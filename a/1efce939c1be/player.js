// 소리 엔진. 메트로놈, 리듬 소리, 멜로디를 직접 만들어서, 소리 카드의 시계에 맞춰 미리 예약해 둔다.
// 화면은 pos()로 "지금 어디인지"를 물어 따라온다. 그래서 화면이 잠깐 느려져도 박자는 흔들리지 않는다.
import { beatsOf, countIn, locate } from './timeline.js';
import { SOUND, SWELL, TRIM, ONCE } from './voices.js';
import { hasPiano, pianoOf, toneOf } from './tone.js';

const AHEAD = 0.18, AHEAD_HIDDEN = 1.6;                              // 몇 초 앞까지 예약할지(화면이 가려지면 더 길게)
const VEL = [0, 0.45, 0.75, 1];
const LIM = 0.006;                                                   // 소리가 찢어지지 않게 누르는 장치(lim)가 늦추는 시간
const TUNE = 0.24;                                                   // 멜로디 크기(크기 조절 100%일 때). 처음 값 60%에서 북소리보다 조금 작게 들리도록 재서 정했다

export class Player {
  constructor() { this.ctx = null; this.playing = false; this.list = []; this.live = new Set(); this.vol = { click: 0.8, guide: 0.8, band: 0.8, tune: 0 }; this.offset = 0; this.sounds = []; this.track = null; this.out = null; }

  /** 손가락이 닿은 순간에 불러야 아이패드에서 소리가 난다. */
  async unlock() {
    if (!this.ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 없는 기기 */ }
      const c = (this.ctx = new (window.AudioContext ?? window.webkitAudioContext)({ latencyHint: 'interactive' }));
      const lim = c.createDynamicsCompressor(); Object.entries({ threshold: -9, knee: 6, ratio: 12, attack: 0.002, release: 0.12 }).forEach(([k, v]) => { lim[k].value = v; });
      lim.connect(c.destination); this.bus = {};
      for (const k of ['click', 'guide', 'band', 'tune']) { this.bus[k] = c.createGain(); this.bus[k].gain.value = this.vol[k]; this.bus[k].connect(k === 'tune' ? c.destination : lim); }      // 멜로디는 따로: 북을 칠 때마다 같이 눌려 울렁거리지 않게
      const b = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.buf = b;
    }
    if (this.ctx.state !== 'running') await Promise.race([this.ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
    return this.ctx.state === 'running';
  }

  setVol(k, v) { this.vol[k] = v; if (this.bus) this.bus[k].gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }

  // ── 소리 만들기 ───────────────────────────────────────────
  _go(node, env, t, dur, bus) { env.connect(this.bus[bus]); node.start(t); node.stop(t + dur + 0.03); this.live.add(node); node.onended = () => { this.live.delete(node); env.disconnect(); }; }
  _env(t, gain, dur, att) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(att + 0.005, dur)); return g; }
  osc(t, { type = 'sine', f0, f1 = f0, sweep = 0.08, gain = 1, dur = 0.2, att = 0.0015, bus = 'guide' }) { const o = this.ctx.createOscillator(), e = this._env(t, gain, dur, att); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + sweep); o.connect(e); this._go(o, e, t, dur, bus); }
  noise(t, { type = 'bandpass', f = 1800, q = 0.7, gain = 1, dur = 0.06, att = 0.001, bus = 'guide' }) { const n = this.ctx.createBufferSource(), fl = this.ctx.createBiquadFilter(), e = this._env(t, gain, dur, att); n.buffer = this.buf; n.loop = true; n.loopStart = Math.random(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; n.connect(fl).connect(e); this._go(n, e, t, dur, bus); }
  swell(t, dur, v) { const c = this.ctx, n = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.buf; n.loop = true; fl.type = 'highpass'; fl.frequency.value = 5600; g.gain.setValueAtTime(0.004, t); g.gain.exponentialRampToValueAtTime(0.12 * v, t + dur * 0.92); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.5); n.connect(fl).connect(g); this._go(n, g, t, dur + 0.5, 'guide'); }
  click(t, s) { this.osc(t, { f0: [1500, 1500, 2250][s], gain: [0.22, 0.5, 0.8][s], dur: s === 2 ? 0.045 : 0.032, bus: 'click' }); }
  drum(name, t, vel, dur = 0) {
    const f = SOUND[name], v = VEL[vel] * (TRIM[name] ?? 1); if (!f) return;
    if (!dur || ONCE.has(name)) return f(this, t, v);
    if (SWELL.has(name)) return this.swell(t, dur, VEL[vel]);
    const n = Math.max(3, Math.round(dur / 0.065)); for (let i = 0; i < n; i++) f(this, t + (dur * i) / n, v * (0.5 + (0.25 * i) / n));
  }

  /** 멜로디 한 음. 진짜 피아노(real)는 긴 음에서 여운의 끝을 되풀이해 끝까지 높이가 들린다. 끝에서 뚝 끊기지 않고 살짝 사라진다. stretch: 치는 도중 속도가 바뀌면 남은 길이도 같이 바꾼다. */
  tune(t, p, dur) {
    const c = this.ctx, n = c.createBufferSource(), g = c.createGain(), r = this.real ? pianoOf(p) : null, tail = r ? 0.06 : 0.04, x = { end: t + dur }, off = (at, tc) => { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, at, tc); n.stop(at + tc * 8); };
    if (r) { n.buffer = r.buf; n.playbackRate.value = r.rate; n.loop = true; n.loopStart = r.a; n.loopEnd = r.z; } else n.buffer = toneOf(c, p);
    g.gain.value = TUNE * (r?.vol ?? 1); n.connect(g).connect(this.bus.tune); n.start(t + LIM, r?.at ?? 0); off(x.end + LIM, tail);
    x.stop = () => off(c.currentTime, 0.012); x.stretch = (k) => { const a = Math.max(t, c.currentTime); if (x.end > a) { x.end = a + (x.end - a) * k; off(x.end + LIM, tail); } };
    this.live.add(x); n.onended = () => { this.live.delete(x); g.disconnect(); };
  }

  // ── 진행: [세기][한 번 치기][세기][한 번 치기]… 를 이어 붙인다 ─────────
  // track: 반주(band.js의 Band) · out: 리듬 소리를 이 기기 대신 HPD-20으로 낼 때 부르는 함수 · tail: 끝난 뒤 더 기다릴 시간(마지막으로 친 것까지 듣기 위해)
  start({ tl, i0, i1, speed = 1, loop = true, gap = true, level = 'beat', guide = 'on', track = null, out = null, tail = 0, onPass, onEnd, onStall }) {
    this.halt(); Object.assign(this, { tl, i0, i1, speed, loop, gap, level, guide, track, out, tail, onPass, onEnd, onStall }); this.n = 0; this.sync = null; this.seen = performance.now(); this.endAt = 0; this.real = hasPiano(); this.playing = true; this._clock();      // real: 진짜 피아노가 열렸는지. 치는 도중에는 소리를 바꾸지 않는다
    this.cur = this._count(this.ctx.currentTime + 0.12, speed); this.list = [this.cur]; this.tones = [...new Set(this._tune().map((e) => e.p))];
    this.timer = setInterval(() => this._tick(), 25); this._tick();
  }
  halt() { clearInterval(this.timer); this.playing = false; this.list = []; this.cur = null; this.want = this.band = null; for (const n of this.live) { try { n.stop(); } catch { /* 이미 끝남 */ } } this.live.clear(); }

  _end(s) { return s.t0 + (s.r1 - s.r0) / s.speed; }
  // i: 이번에 시작하는 마디(보통은 칠 범위의 첫 마디 i0). beat: jump()의 것
  _count(t0, speed, i = this.i0) { const c = countIn(this.tl.bars[i], speed); this._prep(speed, i); return { kind: 'count', t0, speed, i, r0: 0, r1: c.dur, c, p: 0, ev: c.ev.map((e) => ({ t: e.t, f: 'click', s: e.s })) }; }
  _pass(t0, speed, i = this.i0, beat = false) { const B = this.tl.bars, z = B[this.i1], s = { kind: 'pass', t0, speed, i, beat, r0: B[i].t, r1: z.t + z.dur, n: ++this.n, p: 0, ev: this._events(i, beat) }; if (this.track) this._band(s, s.r0); return s; }
  /** 이 속도의 반주를 미리 만들어 두게 한다 */
  _prep(speed, i = this.i0) { const B = this.tl.bars, z = B[this.i1]; this.track?.piece(B[i].t, z.t + z.dur, speed); }
  /** 반주: 곡의 rel초부터 끝까지를 미리 늘이거나 줄여 두었다가 통째로 튼다. 준비가 늦으면 중간부터 맞춰 들어간다. */
  _band(s, rel) {
    const key = (this.want = {}), v = s.speed, B = this.tl.bars[this.i1];
    this.track.piece(rel, B.t + B.dur, v).then(({ buf, off }) => {
      if (this.want !== key || !this.playing || s.speed !== v) return; const c = this.ctx, n = c.createBufferSource(), g = c.createGain(), t0 = s.t0 + (rel - s.r0) / v, at = Math.max(t0, c.currentTime + 0.01), end = t0 + (s.r1 - rel) / v; if (at >= end) return;
      n.buffer = buf; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + 0.008); g.gain.setValueAtTime(1, Math.max(at + 0.01, end)); g.gain.linearRampToValueAtTime(0, Math.max(at + 0.02, end + 0.35)); n.connect(g).connect(this.bus.band); n.start(at, off + at - t0); this.live.add(n); n.onended = () => { this.live.delete(n); g.disconnect(); }; this.band = { n, g };
    });
  }
  _bandOff() { const b = this.band; this.band = this.want = null; if (!b) return; const t = this.ctx.currentTime; try { b.g.gain.cancelScheduledValues(t); b.g.gain.setValueAtTime(1, t); b.g.gain.linearRampToValueAtTime(0, t + 0.03); b.n.stop(t + 0.04); } catch { /* 이미 끝남 */ } }
  _events(a = this.i0, beat = false) {
    const ev = [], { bars, hits } = this.tl;
    for (let i = a; i <= this.i1; i++) {
      const b = bars[i]; let lv = this.level === 'fade' ? ((i - this.i0) % 4 < 2 ? 'beat' : 'off') : this.level; if (beat && i === a && lv === 'off' && this.guide !== 'on') lv = 'beat'; if (lv !== 'off') for (const { k, s } of beatsOf(b, lv)) ev.push({ t: b.t + b.T[k], f: 'click', s });      // fade: 두 마디 들리고 두 마디 사라진다
      for (const x of b.holds) if (x.sec > x.spq * 1.1) ev.push({ t: b.t + x.from + x.sec - x.spq, f: 'click', s: 0 });       // 늘임표가 끝나기 한 박 전에 살짝 알려 준다
    }
    for (const x of hits) if (x.i >= a && x.i <= this.i1) ev.push({ t: x.t, f: 'hit', x });
    return ev.concat(this._tune(a)).sort((a, b) => a.t - b.t);
  }
  /** 칠 범위의 멜로디. 앞에서부터 이어지던 음은 범위의 첫머리에서 시작하고, 끝을 넘는 음은 거기서 끊는다. */
  _tune(i = this.i0) {
    const B = this.tl.bars, a = B[i].t, z = B[this.i1].t + B[this.i1].dur, r = [];
    for (const x of this.tl.tune ?? []) if (x.t < z - 0.01 && x.end > a + 0.03) { const t = Math.max(x.t, a); r.push({ t, f: 'tune', p: x.p, d: Math.min(x.end, z) - t }); } return r;
  }

  _tick() {
    const wall = performance.now(); if (this.playing && this.onStall && wall - this.seen > 5000) return this.onStall();      // 기기가 잠들었다 깨어났다: 안 친 것을 친 것으로 세지 않게 멈춘다
    this.seen = wall; if (this.vol.tune && !this.real && this.tones.length) toneOf(this.ctx, this.tones.pop());      // 만든 소리로 칠 때는 쓸 음을 세는 동안 하나씩 만들어 둔다
    const now = this.ctx.currentTime, till = now + (document.hidden ? AHEAD_HIDDEN : AHEAD);
    for (let guard = 0; this.playing && this.cur && guard < 50; guard++) {
      const s = this.cur;
      for (; s.p < s.ev.length; s.p++) {
        const e = s.ev[s.p], at = s.t0 + (e.t - s.r0) / s.speed; if (at > till) break;
        if (at < now - 0.08) continue;                               // 이미 지난 소리는 건너뛴다
        if (e.f === 'click') this.click(Math.max(at, now), e.s);
        else if (e.f === 'tune') { if (this.vol.tune) this.tune(Math.max(at, now), e.p, e.d / s.speed); }
        else if (this.guide === 'on' || (this.guide === 'alt' && s.n % 2)) { const t = Math.max(at, now), d = e.x.rollSec / s.speed; if (!this.out || this.out(e.x, (t + this.latency() - this.sync) * 1000 + performance.timeOrigin, d * 1000) === false) this.drum(this.sounds[e.x.role], t, e.x.vel, d); }
      }
      const end = this._end(s); if (s.p < s.ev.length || end > till) break;
      let nx = null;
      if (s.kind === 'count') { nx = this._pass(end, s.speed, s.i); nx.lead = (s.r1 - s.r0) / s.speed; } else {
        const r = this.onPass?.({ n: s.n, sec: (s.r1 - s.r0) / s.speed + (s.lead ?? 0), speed: s.speed }) ?? {};
        if (this.loop && !r.stop) { if (r.speed) this.speed = r.speed; nx = this.gap ? this._count(end, this.speed) : this._pass(end, this.speed); } else this.endAt = end;
      }
      this.cur = nx; if (nx) this.list.push(nx);
    }
    this.list = this.list.filter((s, i, a) => i === a.length - 1 || this._end(s) > now - 1);
    if (this.playing && !this.cur && now > this.endAt + 0.05 + this.tail) { this.halt(); this.onEnd?.(); }
  }

  /** 치는 도중 속도 바꾸기: 지금 자리를 붙잡고 앞으로의 시간만 다시 셈한다. */
  setSpeed(v) {
    this.speed = v; if (!this.playing || !this.cur) return;
    const now = this.ctx.currentTime, s = this.cur; for (const n of this.live) n.stretch?.(s.speed / v);
    if (now > s.t0) { const rel = s.r0 + (now - s.t0) * s.speed; s.t0 = now - (rel - s.r0) / v; } s.speed = v;
    if (this.track) { this._bandOff(); if (s.kind === 'pass') this._band(s, Math.max(s.r0, s.r0 + (now + 0.25 - s.t0) * v)); else this._prep(v); }
  }
  /** 세는 중에 처음부터 다시 세기 */
  recount(v) { if (!this.playing) return; this._hush(); this.speed = v; this.cur = this._count(this.ctx.currentTime + 0.25, v); this.list = [this.cur]; }
  /** 치거나 듣는 도중에 i번째 마디로 바로 옮겨 간다. count: 세고 나서 시작 · i0: 되풀이할 첫 마디도 바꿀 때 · beat: 메트로놈도 리듬 소리도 없는 단계라면 첫 마디에만 박자를 들려준다(세지 않고 들어가니까) */
  jump(i, { count = false, i0 = this.i0, beat = false } = {}) { if (!this.playing) return; this._hush(); this.i0 = i0; this.endAt = 0; const t = this.ctx.currentTime + 0.1; this.cur = count ? this._count(t, this.speed, i) : this._pass(t, this.speed, i, beat); this.list = [this.cur]; this._tick(); }
  /** 나고 있거나 예약해 둔 소리를 모두 끈다 */
  _hush() { const b = this.band?.n; this._bandOff(); for (const n of this.live) if (n !== b) { try { n.stop(); } catch { /* 이미 끝남 */ } } }
  setLevel(level) { this.level = level; const s = this.cur; if (s?.kind === 'pass') { const at = s.r0 + (this.ctx.currentTime + 0.02 - s.t0) * s.speed, seen = s.ev[s.p - 1]?.t ?? -1; s.ev = this._events(s.i, s.beat); s.p = s.ev.findIndex((e) => e.t > Math.max(at, seen)); if (s.p < 0) s.p = s.ev.length; } }

  // ── 지금 어디인지 ─────────────────────────────────────────
  latency() { const c = this.ctx; return Math.min(0.4, c.outputLatency || c.baseLatency || 0) + LIM + this.offset; }
  _clock() { const c = this.ctx.currentTime, p = performance.now() / 1000; if (this.sync == null || Math.abs(this.sync + p - c) > 0.05) this.sync = c - p; else this.sync += (c - p - this.sync) * 0.04; return this.sync + p; }
  /** 이 기기 시계로 at(ms)에 친 것이 곡의 어디인지. 첫 음을 살짝 일찍 친 것도 받아 준다. */
  where(at) {
    if (!this.playing || this.sync == null) return null; const t = this.sync + (at - performance.timeOrigin) / 1000 - this.latency(); let s = null;
    for (const x of this.list) if (x.kind === 'pass' && x.t0 - 0.16 <= t) s = x; return s && { n: s.n, rel: s.r0 + (t - s.t0) * s.speed, speed: s.speed };
  }
  pos() {
    if (!this.playing || !this.list.length) return null;
    const t = this._clock() - this.latency(); let s = this.list[0]; for (const x of this.list) if (x.t0 <= t) s = x;
    const rel = Math.min(s.r1, Math.max(s.r0, s.r0 + (t - s.t0) * s.speed)), left = (s.r1 - rel) / s.speed;
    if (s.kind === 'count') { const k = rel / s.c.spt, b = this.tl.bars[s.i]; let e = s.c.ev[0]; for (const x of s.c.ev) if (x.k <= k + 1e-6) e = x; return { kind: 'count', num: e.num, beat: Math.floor((k % b.full) / b.unit), key: `${s.t0}:${e.k}`, i: s.i, k: 0, g: b.g - (s.c.ticks - k), left, speed: s.speed }; }
    const p = locate(this.tl, Math.min(rel, s.r1 - 1e-6)); return { kind: 'pass', n: s.n, ...p, left, speed: s.speed, sec: rel };
  }
}
