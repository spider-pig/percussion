// 멜로디를 들려주는 피아노 소리. 진짜 피아노 녹음(data/piano.json)으로 치고, 그것이 열릴 때까지는(또는 못 열면) 만든 소리가 대신한다.
// 만든 소리: 음높이마다 한 번만 만들어 두고 다시 쓴다.
import { source } from './source.js';

const LONG = 7, FADE = 2;                                             // 한 음의 길이(초)와, 그 끝에서 사라지는 시간
const store = new Map(); let rate = 0;

export const freq = (p) => 440 * 2 ** ((p - 69) / 12);
/** 높은 음은 같은 크기라도 더 크게 들려서 조금씩 줄인다. */
const level = (f) => Math.min(1.15, (261.6 / f) ** 0.4);

/** 줄이 떨리는 소리: 높은 배음일수록 작고 빨리 사라진다. 처음에는 빨리, 나중에는 천천히 줄어든다. */
export function wave(p, sr, sec = LONG) {
  const f = freq(p), n = Math.round(sec * sr), out = new Float32Array(n), long = (261.6 / f) ** 0.45;
  for (let k = 1; k <= 10; k++) {
    const fk = f * k * Math.sqrt(1 + 0.0003 * k * k); if (fk > sr * 0.42) break;
    const a = k ** -1.1 * Math.exp((1 - k) * 0.25 * (f / 261.6) ** 0.7), drop = 1 + 0.35 * (k - 1); if (a < 0.002) break;
    for (const [part, tau, off] of [[0.6, 1.8, 0], [0.4, 7, 0.1]]) {      // 살짝 어긋난 줄 두 개
      const w = (2 * Math.PI * (fk + off)) / sr, r = Math.exp(-drop / (tau * long * sr)), c = r * Math.cos(w), s = r * Math.sin(w); let x = a * part, y = 0;
      for (let i = 0; i < n; i++) { out[i] += y; const z = x * c - y * s; y = x * s + y * c; x = z; }
    }
  }
  const att = Math.round(sr * 0.004), end = Math.round(sr * FADE); let top = 0;
  for (let i = 0; i < att; i++) out[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / att); for (let i = 0; i < end; i++) out[n - 1 - i] *= i / end;
  for (const v of out) top = Math.max(top, Math.abs(v)); const g = level(f) / top; for (let i = 0; i < n; i++) out[i] *= g; return out;
}

/** 이 높이의 소리(AudioBuffer) */
export function toneOf(ctx, p) {
  const sr = Math.max(22050, Math.round(ctx.sampleRate / 2)); if (sr !== rate) { store.clear(); rate = sr; }
  let b = store.get(p); if (!b) { const d = wave(p, sr); b = ctx.createBuffer(1, d.length, sr); b.getChannelData(0).set(d); store.set(p, b); } return b;
}
export const hasTone = (p) => store.has(p);

// ── 진짜 피아노 ───────────────────────────────────────────
// 세 반음마다 하나씩 있는 녹음을 가까운 음에 나눠 쓴다. 파트 연습 사이트(parts/site/app/sound.js)와 같은 녹음, 같은 셈이라 소리도 같다.
let notes = null, opening = null;
const unpack = (rate, bytes) => new Promise((ok, no) => { const C = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext, r = new C(1, 1, rate).decodeAudioData(bytes, ok, no); r?.then?.(ok, no); });
const decode = async (bytes) => { try { return await unpack(32000, bytes.slice(0)); } catch { return unpack(44100, bytes); } };      // 32000을 못 하는 기기에서는 44100으로
/** 압축을 풀 때 앞에 붙는 빈틈은 기기마다 달라서, 치는 순간을 직접 찾는다: 가장 큰 값의 5%를 넘는 첫 자리 */
export function onset(x) { let top = 0, i = 0; for (const v of x) { const a = v < 0 ? -v : v; if (a > top) top = a; } while (i < x.length && Math.abs(x[i]) < top * 0.05) i++; return i; }
/** 녹음을 가져와서 푼다. 한 번만 하고, 못 열면 다음에 다시 해 본다. 열렸으면 true */
export function openPiano() {
  return (opening ??= (async () => {
    const { notes: L } = await source.data('piano'), out = [];
    for (const [p, tune, vol, from, loop, b64] of L) { const buf = await decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer), at = Math.max(0, onset(buf.getChannelData(0)) / buf.sampleRate - 0.003); out.push({ p, tune, vol, buf, at, a: at + from, z: at + from + loop }); }      // at: 치는 순간, a~z: 긴 음에서 되풀이할 여운
    notes = out; return true;
  })().catch(() => { opening = null; return false; }));
}
export const hasPiano = () => !!notes;
/** 이 높이에 쓸 녹음과 빠르기 */
export function pianoOf(p, all = notes) { let r = all[0]; for (const n of all) if (Math.abs(n.p - p) < Math.abs(r.p - p)) r = n; return { ...r, rate: r.tune * 2 ** ((p - r.p) / 12) }; }
