// HPD-20 연결. 맥에 USB로 꽂은 HPD-20의 신호를 맥의 서버가 전해 준다. 그래서 아이패드 화면에서도 똑같이 된다.
import { source } from './source.js';

export const epoch = () => performance.timeOrigin + performance.now();           // 이 기기의 시계(ms)

const PADS = ['M1', 'M2', 'M3', 'M4', 'M5', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'];

export const hpd = {
  dev: null, kit: 0, want: 0, votes: new Map(), off: 0, store: null, es: null, ears: new Set(), subs: new Set(),

  init(store) { this.store = store; this.open(); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.open(); }); },
  open() {
    if (source.alone || !this.store || (this.es && this.es.readyState !== 2)) return; const es = (this.es = source.midi());
    es.onmessage = (e) => { try { this.got(JSON.parse(e.data)); } catch { /* 모르는 말 */ } };
    es.onerror = () => { if (this.dev) this.got({ dev: null }); if (es.readyState === 2) setTimeout(() => { if (!document.hidden) this.open(); }, 5000); };
  },
  got(m) {
    if (m.on) { const [note, vel, t, pad] = m.on; if (pad != null) this.vote(note, PADS[pad]); const e = { note, vel, at: t - this.off, pad: this.padOf(note) }; for (const f of [...this.ears]) f(e); return; }
    if ('dev' in m && m.dev !== this.dev) { this.dev = m.dev; this.kit = 0; clearInterval(this.timer); if (m.dev) { this.sync(); this.timer = setInterval(() => this.sync(), 60000); } this.emit(); }
    if (m.kit) { this.kit = m.kit; this.emit(); }
  },
  /** 맥 시계와 이 기기 시계의 차이. 여러 번 물어 가장 빨리 돌아온 답을 쓴다. */
  async sync() {
    let best = 1e9, off = this.off;
    for (let i = 0; i < 9; i++) { const a = epoch(); try { const { t } = await this.store.api('/api/clock'), b = epoch(); if (b - a < best) { best = b - a; off = t + 0.5 - (a + b) / 2; } } catch { return; } await new Promise((r) => setTimeout(r, 40)); }
    this.off = off; this.rtt = best;
  },

  /** 지금 켜져 있을 키트. 기기가 알려 준 번호가 먼저고, 모르면 화면에서 쓰는 키트로 본다. */
  get now() { return this.kit || this.want; },
  /** 음 번호는 키트마다 다를 수 있다(공식 MIDI 문서). 빈 키트에서 만든 101번부터는 서로 같다고 보고 하나로 기억한다. */
  keyOf(no) { return `notes:${!no || no > 100 ? 'user' : no}`; },
  /** 음 번호 → 패드. 직접 알려 준 것이 먼저고, 그다음이 기기 신호로 알아낸 것. 모르면 null */
  get notes() { const k = this.keyOf(this.now), auto = {}; for (const [n, v] of this.votes.get(k) ?? []) if (v.c > 1) auto[n] = v.p; return { ...auto, ...(this.store?.val(k, {}) ?? {}) }; },
  /** 기기가 패드 번호를 같이 보낸 경우. 같은 답이 두 번 이어져야 믿는다. */
  vote(note, pad) { if (!pad) return; const k = this.keyOf(this.now); if (!this.votes.has(k)) this.votes.set(k, new Map()); const m = this.votes.get(k), v = m.get(note); m.set(note, v?.p === pad ? { p: pad, c: v.c + 1 } : { p: pad, c: 1 }); },
  padOf(note) { return this.notes[note] ?? null; },
  noteOf(pad) { const e = Object.entries(this.notes).find(([, p]) => p === pad); return e ? +e[0] : null; },
  get known() { return Object.keys(this.notes).length > 0; },

  hear(f) { this.ears.add(f); return () => this.ears.delete(f); },
  on(f) { this.subs.add(f); return () => this.subs.delete(f); },
  emit() { for (const f of [...this.subs]) f(); },
  send(body) { return this.store.api('/api/midi', body).catch(() => null); },
  use(no) { this.want = no; },
  toKit(no) { if (this.dev && no) { this.want = no; this.kit = 0; this.send({ kit: no }); } },
  /** 소리 하나를 HPD-20으로 울린다. at: 울릴 시각(이 기기의 시계) */
  play(note, vel, at, dur = 60) { (this.out ??= []).push([note, vel, at + this.off, dur]); if (this.out.length === 1) queueMicrotask(() => { const play = this.out; this.out = null; this.send({ play }); }); },
};
