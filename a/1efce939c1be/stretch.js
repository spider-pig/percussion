// 반주를 음 높이는 그대로 두고 느리게 또는 빠르게 바꾼다. 화면이 멈추지 않게 따로 돈다(Worker).
// 방식: 소리를 0.06초 조각으로 잘라 간격을 바꿔 겹쳐 붙인다. 붙일 때마다 앞 조각과 물결이 가장 잘 이어지는 자리를 찾는다.
export function stretch(x, speed, rate) {
  if (Math.abs(speed - 1) < 1e-3) return x.slice();
  const N = Math.round(rate * 0.03) * 2, H = N / 2, D = Math.round(rate * 0.01), Q = Math.max(1, Math.round(rate / 8000)), len = Math.ceil(x.length / speed), y = new Float32Array(len + N), w = new Float32Array(N);
  for (let i = 0; i < N; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
  const get = (i) => (i >= 0 && i < x.length ? x[i] : 0);
  const like = (a, b, step) => { let s = 0; if (a >= 0 && b >= 0 && a + H < x.length && b + H < x.length) for (let i = 0; i < H; i += step) s += x[a + i] * x[b + i]; else for (let i = 0; i < H; i += step) s += get(a + i) * get(b + i); return s; };
  let prev = -H;
  for (let k = 0; k * H < len; k++) {
    const aim = Math.round((k - 1) * H * speed + H * speed - H), next = prev + H; let at = aim;
    if (k) { let top = -Infinity; for (let d = -D; d <= D; d += Q) { const s = like(next, aim + d, Q * 2); if (s > top) { top = s; at = aim + d; } } const mid = at; top = -Infinity; for (let d = -Q; d <= Q; d++) { const s = like(next, mid + d, 2); if (s > top) { top = s; at = mid + d; } } }
    for (let i = 0; i < N; i++) { const o = k * H - H + i; if (o >= 0) y[o] += get(at + i) * w[i]; }
    prev = at;
  }
  return y.subarray(0, len);
}

let mono = null, rate = 48000;
if (typeof WorkerGlobalScope !== 'undefined' && globalThis instanceof WorkerGlobalScope) onmessage = ({ data: m }) => {
  if (m.mono) { mono = m.mono; rate = m.rate; return; }
  const a = Math.max(0, Math.round(m.from * rate)), b = Math.min(mono.length, Math.round(m.to * rate)), pad = Math.max(0, -Math.round(m.from * rate)), cut = new Float32Array(pad + Math.max(0, b - a)); if (b > a) cut.set(mono.subarray(a, b), pad);
  const out = stretch(cut, m.speed, rate).slice(); postMessage({ id: m.id, out }, [out.buffer]);
};
