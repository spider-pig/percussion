// 피아노 반주 녹음. 마디마다 첫 박이 몇 초인지 알려 주면, 리듬 줄과 메트로놈이 녹음을 그대로 따라간다.
import { source } from './source.js';

/** 눌러서 표시한 때(taps)를 가까운 피아노 소리의 시작에 맞춘다. 근처에 뚜렷한 소리가 없으면 누른 그대로 둔다. */
export function snap(x, rate, taps, reach = 0.09) {
  const hop = Math.round(rate * 0.005), n = Math.floor(x.length / hop), e = new Float32Array(n), nov = new Float32Array(n);
  for (let k = 0; k < n; k++) { let s = 0; for (let i = k * hop + 1; i < (k + 1) * hop; i++) { const d = x[i] - x[i - 1]; s += d * d; } e[k] = Math.log10(1e-9 + s / hop); }
  for (let k = 6; k < n; k++) { let m = 0; for (let j = 2; j <= 6; j++) m += e[k - j]; nov[k] = Math.max(0, e[k] - m / 5); }
  const list = [...nov].filter((v) => v > 0.05).sort((a, b) => a - b), strong = Math.max(0.25, (list[Math.floor(list.length * 0.9)] ?? 1) * 0.5);
  return taps.map((t) => {
    if (t == null) return t; const c = Math.round((t * rate) / hop), R = Math.round((reach * rate) / hop); let top = 0, at = -1;
    for (let k = Math.max(0, c - R); k <= Math.min(n - 1, c + R); k++) { const v = nov[k] * (1 - (0.55 * Math.abs(k - c)) / R); if (nov[k] >= strong && v > top) { top = v; at = k; } }
    return at < 0 ? t : (at * hop) / rate;
  });
}

/** 누른 때(마디마다 하나, 빠진 곳은 null)를 마디 수 + 1개의 시각으로 채운다. 빠진 곳은 원래 악보 빠르기의 비율로 나눈다. */
export function fillTaps(taps, bars) {
  const n = bars.length, m = Array.from({ length: n + 1 }, (_, i) => taps[i] ?? null), on = m.flatMap((t, i) => (t == null ? [] : [i])); if (on.length < 2) return null;
  const len = (a, b) => bars.slice(a, b).reduce((s, x) => s + x.dur, 0);
  for (let q = 1; q < on.length; q++) { const a = on[q - 1], b = on[q]; if (m[b] <= m[a]) return null; for (let i = a + 1; i < b; i++) m[i] = m[a] + ((m[b] - m[a]) * len(a, i)) / len(a, b); }
  const a = on[0], z = on.at(-1), k = Math.max(0, z - 4), r = (m[z] - m[Math.max(a, k)]) / len(Math.max(a, k), z), r0 = (m[on[1]] - m[a]) / len(a, on[1]);
  for (let i = a - 1; i >= 0; i--) m[i] = m[i + 1] - bars[i].dur * r0; for (let i = z + 1; i <= n; i++) m[i] = m[i - 1] + bars[i - 1].dur * r; return m.map((t) => Math.round(t * 1000) / 1000);
}

let kept = null;
/** 반주 하나를 연다. 방금 쓴 것은 기억해 두었다가 바로 준다. info: { song, t } */
export async function loadBand(ctx, info) {
  const key = `${info.song}:${info.t}`; if (kept?.key === key) return kept.band; kept?.band.close(); kept = null;
  const band = await Band.open(ctx, await source.band(info)); kept = { key, band }; return band;
}

export class Band {
  /** 녹음(파일의 내용)을 푼다. 느리게 해도 음 높이가 그대로이도록 따로 도는 계산(stretch.js)에 맡긴다. */
  static async open(ctx, bytes) {
    const raw = await ctx.decodeAudioData(bytes);
    const n = raw.length, mono = new Float32Array(n), C = raw.numberOfChannels; let top = 0; for (let c = 0; c < C; c++) { const d = raw.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / C; }
    for (let i = 0; i < n; i += 3) top = Math.max(top, Math.abs(mono[i])); if (top > 0.01) { const g = Math.min(8, 0.8 / top); for (let i = 0; i < n; i++) mono[i] *= g; }      // 작게 녹음된 것은 키운다
    return new Band(ctx, mono, raw.sampleRate);
  }
  constructor(ctx, mono, rate) {
    Object.assign(this, { ctx, mono, rate, zero: 0, sec: mono.length / rate, jobs: new Map(), kept: new Map(), id: 0 });
    this.w = new Worker(new URL('./stretch.js', import.meta.url), { type: 'module' }); this.w.postMessage({ mono, rate }); this.w.onmessage = ({ data }) => { this.jobs.get(data.id)?.(data.out); this.jobs.delete(data.id); };
  }
  /** 곡의 from초~to초(+끝소리 0.5초)를 speed로 늘이거나 줄인 소리 → { buf, off: 그 안에서 from이 몇 초째인지 }. 더 앞에서부터 만들어 둔 것이 있으면 그것을 쓴다(한 마디 뒤로 갈 때 바로 이어지게). */
  piece(from, to, speed) {
    const tail = ` ${to.toFixed(3)} ${speed}`, had = [...this.kept].filter(([k]) => k.endsWith(tail) && parseFloat(k) <= from + 0.001).sort((a, b) => parseFloat(b[0]) - parseFloat(a[0]))[0]; if (had) { const off = Math.max(0, from - parseFloat(had[0])) / speed; return had[1].then((buf) => ({ buf, off })); }
    const key = from.toFixed(3) + tail, p = new Promise((ok) => { const id = ++this.id; this.jobs.set(id, (out) => { const b = this.ctx.createBuffer(1, Math.max(1, out.length), this.rate); b.copyToChannel(out, 0); ok(b); }); this.w.postMessage({ id, from: this.zero + from, to: this.zero + to + 0.5, speed }); });
    this.kept.set(key, p); while (this.kept.size > 4) this.kept.delete(this.kept.keys().next().value); return p.then((buf) => ({ buf, off: 0 }));
  }
  close() { this.w.terminate(); this.jobs.clear(); this.kept.clear(); }
}
