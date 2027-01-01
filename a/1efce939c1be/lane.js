// 리듬 줄: 칠 음이 오른쪽에서 다가와 노란 선에 닿는 순간이 치는 순간이다.
import { ROLE_KEYS, restsOf } from './timeline.js';
import { placeSay, SPOT, corners } from './pads.js';
import { sidesOf, splitRoles } from './hands.js';

const FONT = '"PP Sans", -apple-system, "Apple SD Gothic Neo", sans-serif';

/** 글자 음표: 둥근 네모 안에 소리 이름. 여리게 = 연한 색, 세게 = 굵은 테두리, 뾰족한 쪽 = 치는 손(by). bg 네모 색, fg 글자 색 */
export function drawChip(c, say, x, y, w, h, vel, { bg, fg, ink, paper }, by = '') {
  const box = (d) => { const P = corners(w, h, by, d), z = P.at(-1); c.beginPath(); c.moveTo(x + (P[0][0] + z[0]) / 2, y + z[1]); P.forEach(([u, v, r], i) => { const [p, q] = P[(i + 1) % P.length]; c.arcTo(x + u, y + v, x + p, y + q, r); }); c.closePath(); };
  if (vel === 3) { box(2); c.fillStyle = ink; c.fill(); }
  if (vel === 1) { box(0); c.fillStyle = paper; c.fill(); box(-0.75); c.save(); c.globalAlpha *= 0.16; c.fillStyle = bg; c.fill(); c.restore(); c.strokeStyle = bg; c.lineWidth = 1.5; c.stroke(); } else { box(0); c.fillStyle = bg; c.fill(); }
  if (w < 11) return; c.save(); c.font = `700 ${Math.min(h * 0.64, w - (by === 'B' ? 5 : by ? 3.2 : 1.5))}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = vel === 1 ? ink : fg; c.fillText(say, x + (by === 'L' ? 1.4 : by === 'R' ? -1.4 : 0), y + 0.5); c.restore();
}

export class Lane {
  constructor(canvas) { this.cv = canvas; this.c = canvas.getContext('2d'); this.W = 0; }
  theme() { const s = getComputedStyle(document.documentElement), v = (k) => s.getPropertyValue(`--${k}`).trim(); this.col = Object.fromEntries(['ink', 'ink2', 'line', 'soft', 'paper', 'now', 'miss'].map((k) => [k, v(k)])); this.chip = Object.fromEntries(ROLE_KEYS.map((k) => [k, { bg: v(`${k}b`) || v(k), fg: v('chip'), ink: this.col.ink, paper: this.col.paper }])); }
  size() { const b = this.cv.getBoundingClientRect(), d = Math.min(3, window.devicePixelRatio || 1); this.W = b.width; this.H = b.height; this.cv.width = Math.round(b.width * d); this.cv.height = Math.round(b.height * d); this.c.setTransform(d, 0, 0, d, 0, 0); this.theme(); }
  /** hands: 음마다 치는 손(Map). 주면 글자 음표의 모양으로 보여 준다. */
  set({ tl, roles, names, at = {}, hands = null, i0, i1 }) {
    const split = splitRoles(tl.hits), side = sidesOf(tl.hits); this.hands = !!hands; this.side = new Map(tl.hits.map((x, j) => [x, side[j] || hands?.get(x)?.by || ''])); this.at = at;
    this.rows = roles.flatMap((r) => (split.has(r) ? [[r, 'R', '오른손'], [r, 'L', '왼손']] : [[r, '', at[r] ? placeSay(at[r]) : '']]));      // 악보에 왼손과 오른손을 나눠 적은 소리는 두 줄로
    this.tl = tl; this.roles = roles; this.names = names; this.i0 = i0; this.i1 = i1; const B = tl.bars; this.g0 = B[i0].g; this.g1 = B[i1].g + B[i1].ticks;
    this.hits = tl.hits.filter((x) => x.i >= i0 && x.i <= i1); this.rests = restsOf(tl); this.marks = [];
  }
  /** 내가 친 자리. kind: ok(잘 맞음) · off(빠르거나 늦음) · bad(없는 음) */
  mark(g, role, kind, pad) { const l = this.lines(role, pad ? (SPOT[pad][0] < 0 ? 'L' : 'R') : ''); if (l.length) this.marks.push({ g, y: l[0], kind }); if (this.marks.length > 400) this.marks.splice(0, 200); }
  /** 이 소리를 놓는 줄(0부터). 어느 손인지 안 적힌 음은 두 줄 사이에 놓는다. */
  lines(role, side) { const l = this.rows.flatMap((r, k) => (r[0] === role ? [k] : [])); return l.length < 2 || side === 'B' ? l : side === 'R' ? [l[0]] : side === 'L' ? [l[1]] : [l[0] + 0.5]; }
  /** 왼쪽 이름 칸 너비. 좁은 화면에서는 글자만 */
  get gut() { return this.W < 620 ? 40 : 122; }
  /** 노란 선 자리. HPD-20으로 확인할 때(back)는 방금 친 자리가 보이도록 조금 오른쪽에 둔다. */
  get nowX() { return this.gut + Math.max(34, (this.W - this.gut) * (this.back ? 0.27 : 0.12)); }

  /** 쉬는 마디: 몇 번째인지 세어 주고 다시 들어갈 마디를 알려 준다. 지금 마디의 글은 노란 선 옆에 머물다가 마디와 함께 지나가서, 다가오는 음을 가리지 않는다. */
  rest(b, g, ppt, X0, top) {
    const z = this.rests[b.i]; if (!z) return; const { c, col } = this, x0 = X0 + (b.g - g) * ppt, room = b.ticks * ppt - 32, many = z.n > 1, no = many && z.k ? ` ${z.k}/${z.n}` : '';
    const font = (w, px) => { c.font = `${w} ${px}px ${FONT}`; }, sub = !many ? '' : z.to == null ? '끝까지 쉬어요' : z.to <= this.i1 ? `${this.tl.bars[z.to].n}마디부터 쳐요` : ''; c.save();
    font(600, 13); const w2 = sub ? c.measureText(sub).width : 0, two = w2 > 0 && w2 <= room; font(700, 17); const big = [`쉬는 마디${no}`, `쉼${no}`].find((s) => c.measureText(s).width <= room);
    if (big) {
      const w = Math.max(c.measureText(big).width, two ? w2 : 0), px = Math.min(Math.max(x0 + 8, X0 + 20), x0 + 8 + room - w), y = top + (this.H - top) / 2, past = g >= b.g + b.ticks;
      c.globalAlpha = past ? 0.22 : 1; c.fillStyle = col.paper; c.fillRect(px - 5, y - (two ? 21 : 12), w + 10, two ? 42 : 24);
      c.textAlign = 'left'; c.fillStyle = g >= b.g && !past ? col.ink : col.ink2; c.fillText(big, px, y - (two ? 9 : 0)); if (two) { font(600, 13); c.fillStyle = col.ink2; c.fillText(sub, px, y + 12); }
    }
    c.restore();
  }

  draw(g, playing) {
    if (!this.W || !this.tl) return;
    const { c, W, H, col, rows, tl } = this, GUT = this.gut, X0 = this.nowX, ppt = Math.max(W < 400 ? 5 : 6.2, Math.min(9, (W - X0) / 92)), x = (q) => X0 + (q - g) * ppt;
    const top = 20, n = Math.max(1, rows.length), rh = (H - top - 4) / n, y = (k) => top + rh * (k + 0.5), from = g - (X0 - GUT) / ppt - 4, to = g + (W - X0) / ppt + 4, bw = Math.min(26, ppt * 3 - 2), bh = Math.min(24, rh - 5, bw * 1.4);
    c.clearRect(0, 0, W, H); c.font = `600 12px ${FONT}`; c.textBaseline = 'middle';
    c.save(); c.beginPath(); c.rect(GUT, 0, W - GUT, H); c.clip();
    // 줄과 박
    c.fillStyle = col.line; for (let k = 0; k < n; k++) c.fillRect(GUT, Math.round(y(k)), W, 1);
    for (let i = this.i0; i <= this.i1; i++) {
      const b = tl.bars[i]; if (b.g + b.ticks < from) continue; if (b.g > to) break;
      if (b.fill != null) { const fx = x(b.g + b.fill); c.globalAlpha = 0.55; c.fillStyle = col.soft; c.fillRect(fx, top, (b.ticks - b.fill) * ppt, H - top); c.globalAlpha = 1; c.textAlign = 'left'; c.fillStyle = col.ink; c.fillText('필인', fx + (b.fill ? 5 : 30), 9); }
      for (let k = (b.unit - (b.lead % b.unit)) % b.unit; k < b.ticks; k += b.unit) if (k) { c.fillStyle = b.fill != null && k >= b.fill ? col.line : col.soft; c.fillRect(Math.round(x(b.g + k)), top, 1, H - top); }
      c.fillStyle = col.ink2; c.fillRect(Math.round(x(b.g)), top - 4, 1.5, H - top + 4); c.textAlign = 'left'; c.fillText(String(b.n), x(b.g) + 5, 9);
      for (const f of b.holds) { const fx = x(b.g + f.k) - 7; c.strokeStyle = col.ink; c.lineWidth = 2; c.beginPath(); c.arc(fx, 14, 7, Math.PI, 0); c.stroke(); c.beginPath(); c.arc(fx, 12, 1.6, 0, 7); c.fillStyle = col.ink; c.fill(); }
      this.rest(b, g, ppt, X0, top);
    }
    // 칠 범위의 끝
    if (this.g1 <= to) { c.fillStyle = col.miss; c.fillRect(Math.round(x(this.g1)), top - 4, 3, H); }
    // 지금
    c.globalAlpha = 0.35; c.fillStyle = col.now; c.fillRect(X0 - 13, 0, 26, H); c.globalAlpha = 1; c.fillRect(X0 - 1.5, 0, 3, H);
    // 칠 음
    let lo = 0, hi = this.hits.length; while (lo < hi) { const m = (lo + hi) >> 1; this.hits[m].g + this.hits[m].roll < from ? (lo = m + 1) : (hi = m); }
    for (let j = lo; j < this.hits.length && this.hits[j].g <= to; j++) {
      const q = this.hits[j], key = ROLE_KEYS[q.role], px = x(q.g), past = playing && q.g + q.roll < g - 0.5, z = this.chip[key];
      const by = this.side.get(q); for (const k of this.lines(key, by)) {
        const py = y(k); c.globalAlpha = past ? 0.22 : 1;
        if (q.roll) { const e = x(q.g + q.roll) - 3; c.save(); c.globalAlpha *= 0.28; c.fillStyle = z.bg; c.fillRect(px, py - bh * 0.3, e - px, bh * 0.6); c.restore(); c.strokeStyle = z.bg; c.lineWidth = 2; c.beginPath(); for (let v = px + bw * 0.7; v < e - 4; v += 7) { c.moveTo(v, py + bh * 0.22); c.lineTo(v + 4, py - bh * 0.22); } c.stroke(); }
        if (q.flag.includes('g')) { c.fillStyle = z.bg; c.beginPath(); c.arc(px - bw / 2 - 5, py, 3.2, 0, 7); c.fill(); }
        drawChip(c, this.names[key][0], px, py, bw, bh, q.vel, z, this.hands ? rows[k]?.[1] || by : '');
      }
    }
    c.globalAlpha = 1;
    for (const m of this.marks) {
      if (m.g < from || m.g > to) continue; const px = x(m.g), py = y(m.y), L = Math.min(rh * 0.46, 15);
      if (m.kind === 'bad') { c.strokeStyle = col.miss; c.lineWidth = 2.5; c.beginPath(); c.moveTo(px - 5, py - 5); c.lineTo(px + 5, py + 5); c.moveTo(px + 5, py - 5); c.lineTo(px - 5, py + 5); c.stroke(); }
      else { c.fillStyle = m.kind === 'ok' ? col.ink : col.miss; c.fillRect(px - 1.5, py - L, 3, L * 2); }
    }
    c.restore();
    // 이름과 치는 자리
    rows.forEach(([key, , say], k) => { drawChip(c, this.names[key][0], 8 + bh / 2 + 1, y(k), bh + 2, bh, 2, this.chip[key]); if (GUT > 60) { c.textAlign = 'left'; c.fillStyle = col.ink2; c.font = `600 13px ${FONT}`; c.fillText(say, bh + 17, y(k) + 0.5); } else if (key === 'A') { c.textAlign = 'left'; c.fillStyle = col.ink; c.font = `700 10px ${FONT}`; c.fillText('D', bh + 13, y(k) + 0.5); } });      // 좁은 화면에서는 D-BEAM만 D로 알려 준다
  }
}
