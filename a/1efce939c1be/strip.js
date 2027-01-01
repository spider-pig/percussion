// 악보 밑 글자 줄: 인쇄된 음표 바로 아래에 무엇을(글자와 색), 어디에(높이 = 패드가 놓인 자리), 어느 손으로(뾰족한 쪽) 칠지 가사처럼 적는다.
import { h } from './dom.js';
import { ROLE_KEYS, restsOf, spotAt } from './timeline.js';
import { rolePads, rowsFor, placeOf, PLACES } from './pads.js';
import { sidesOf, splitRoles } from './hands.js';

const RELAY = 1.1, DIM = 0.5;                                          // 단이 바뀔 때 다음 단의 세로선이 미리 들어오는 시간, 지금 단의 세로선이 옅어지는 시간(초)

export class Strip {
  /** 이 곡에서 쓰는 자리만 줄로 만든다. 악보에 왼손과 오른손을 나눠 적은 소리는 두 줄로 나눈다. hands: 음마다 치는 손(Map). 주면 네모의 뾰족한 쪽으로 보여 준다. */
  constructor(tl, kit, hands = null) {
    const at = rolePads(kit), order = rowsFor(kit), side = sidesOf(tl.hits), place = tl.hits.map((x) => placeOf(at[ROLE_KEYS[x.role]]?.[0])), split = new Set([...splitRoles(tl.hits)].map((r) => placeOf(at[r]?.[0])));
    this.lines = PLACES.map((_, p) => p).filter((p) => place.includes(p)).flatMap((p) => (split.has(p) ? [[p, 'R', '오른손'], [p, 'L', '왼손']] : [[p, '', PLACES[p]]])); if (!this.lines.length) this.lines = [[4, '', PLACES[4]]];
    const line = (p, s) => this.lines.findIndex((l) => l[0] === p && (!l[1] || l[1] === s));
    this.tl = tl; this.names = kit.names; this.rests = restsOf(tl); this.rows = []; this.bars = tl.bars.map(() => []);
    tl.hits.forEach((x, j) => {
      const p = place[j], s = side[j] || hands?.get(x)?.by || '', r = order.indexOf(ROLE_KEYS[x.role]), add = (l, by) => this.bars[x.i].push({ x, l, r, by: hands ? by : '' });
      if (!split.has(p)) add(line(p), s); else if (s === 'B') { add(line(p, 'R'), 'R'); add(line(p, 'L'), 'L'); } else if (s) add(line(p, s), s); else add(line(p, 'R') + 0.5, '');
    });
  }

  /** 한 단의 글자 줄. r = rowsOf()의 단 */
  row(r) {
    const { tl, names, lines } = this, at = (v) => `${(v * 100).toFixed(3)}%`, rest = r.cells.every((c) => this.rests[c.i]), el = h('div', { class: `strip${rest ? ' rest' : ''}`, 'aria-hidden': 'true' }), all = r.cells.flatMap((c) => this.bars[c.i].map((q) => ({ ...q, c, at: spotAt(c, q.x.k) })));
    // 같은 자리에서 한꺼번에 치는 음이 있으면 그 줄만 두 줄로 넓힌다. D-BEAM 줄은 그 단에 칠 것이 있을 때만 둔다.
    const wide = lines.map((_, l) => { const seen = new Set(); return all.some((q) => q.l === l && (seen.has(q.x.g) || !seen.add(q.x.g))); }), off = lines.map(([p], l) => !p && !all.some((q) => q.l === l)), more = (l) => wide.slice(0, l).filter(Boolean).length - off.slice(0, l).filter(Boolean).length, top = lines.map((_, l) => l + more(l)), n = rest ? 1 : lines.length + more(lines.length);
    const y = (q) => { const l = Math.floor(q.l), pair = wide[l] ? all.filter((z) => z.l === q.l && z.x.g === q.x.g).sort((a, b) => a.r - b.r) : []; return top[l] + (q.l - l) + (pair.length > 1 ? pair.indexOf(q) : wide[l] ? 0.5 : 0) + 0.5; };
    const runs = []; for (const c of r.cells) { if (this.rests[c.i]) continue; const z = runs.at(-1); if (z && z.end === c.i) { z.x1 = c.x1; z.end++; } else runs.push({ x0: c.x0, x1: c.x1, end: c.i + 1 }); }      // 자리마다 옅은 가로줄(쉬는 마디에는 긋지 않는다)
    r.says = []; if (!rest) lines.forEach(([p, , say], l) => { if (off[l]) return; const v = top[l] + (wide[l] ? 1 : 0.5), t = p ? h('span', { class: 'pl', style: { '--y': v } }, say) : ''; if (p) r.says.push({ el: t, v, w: 8 + 12 * say.length }); el.append(t, ...runs.map((z) => h('u', { class: 'gl', style: { '--y': v, left: at(z.x0), right: at(1 - z.x1) } }))); });
    r.cells.forEach((c, j) => {
      const b = tl.bars[c.i], z = this.rests[c.i]; if (j) el.append(h('u', { class: 'bl', style: { left: at(c.x0) } }));
      if (z) { el.append(h('em', { style: { left: at(c.x0), width: at(c.x1 - c.x0) } }, z.n > 1 && z.k ? `쉼 ${z.k}/${z.n}` : '쉼')); return; }
      for (let k = (b.unit - (b.lead % b.unit)) % b.unit; k < b.ticks; k += b.unit) el.append(h('u', { class: 'bt', style: { left: at(spotAt(c, k)) } }));
      if (b.fill != null) { const x = spotAt(c, b.fill); el.append(h('u', { class: 'fl', style: { left: `calc(${at(x)} - var(--ln) * .6)`, width: `calc(${at(c.x1 - x)} + var(--ln) * .6)` } })); }
    });
    r.notes = all.map((q) => {
      const key = ROLE_KEYS[q.x.role], v = y(q); if (q.x.roll) el.append(h('u', { class: `rl r-${key}`, style: { '--y': v, left: at(q.at), width: at(Math.min(q.c.x1 - 0.004, spotAt(q.c, q.x.k + q.x.roll)) - q.at) } }));
      const i = h('i', { class: `r-${key} v${q.x.vel}`, 'data-by': q.by || null, style: { '--y': v, left: at(q.at) } }, names[key][0], q.x.flag.includes('g') && h('b')); el.append(i); if (!lines[Math.floor(q.l)][0]) el.append(h('span', { class: `pl bm${q.at > 0.88 ? ' lf' : ''}`, style: { '--y': v, left: at(q.at) } }, PLACES[0])); return { el: i, g: q.x.g, at: q.at, v, on: +(q.x.k % tl.bars[q.c.i].unit === 0), by: q.by };
    });
    r.now = h('u', { class: 'nw' }); el.append(r.now); el.style.setProperty('--n', n); r.done = 0; this.rows.push(r); return { el, n };
  }

  /** 촘촘한 곳은 글자 네모를 좁힌다. 둘 다 글자를 넣을 수 없을 만큼 붙어 있으면 박에 놓인 음에만 글자를 쓰고, 옆 음은 색 막대로 남긴다. width: 단의 너비(px), line: 줄 높이(px) */
  fit(width, line) {
    const full = line - 1, MIN = 11, GAP = 1.5;
    for (const r of this.rows) {
      const W = width(r), l = [...r.notes].sort((a, b) => a.at - b.at || a.v - b.v);
      // 이웃: 높이가 겹치는 앞뒤 음과, 네모 둘의 너비를 합친 절반이 넘으면 안 되는 거리
      const near = l.map((q, j) => { const out = []; for (const s of [-1, 1]) for (let k = j + s; l[k] && Math.abs(l[k].at - q.at) * W < full + GAP; k += s) if (l[k].g !== q.g && Math.abs(l[k].v - q.v) < 0.95) out.push([l[k], Math.abs(l[k].at - q.at) * W - GAP]); return out; });
      l.forEach((q, j) => { q.w = Math.max(4, Math.min(full, ...near[j].map((n) => n[1]))); q.set = false; });
      for (const j of l.map((_, j) => j).sort((a, b) => l[b].on - l[a].on || a - b)) {
        const q = l[j], hit = near[j].filter(([n, x]) => (MIN + n.w) / 2 > x); if (q.w >= MIN || q.set || hit.some(([n, x]) => 2 * x - MIN < 4 || (n.set && n.w >= MIN))) continue;
        q.w = MIN; q.set = true; for (const [n, x] of hit) { n.w = Math.min(n.w, 2 * x - MIN); n.set = true; }
      }
      for (const q of l) { q.el.style.width = `${q.w.toFixed(1)}px`; q.el.style.fontSize = `${Math.min(line * 0.62, q.w - (q.by ? 1.4 : 0.5)).toFixed(1)}px`; q.el.classList.toggle('no', q.w < MIN); }
      for (const t of r.says) t.el.hidden = l.some((q) => Math.abs(q.v - t.v) < 0.95 && q.at * W - q.w / 2 < t.w);      // 첫 음에 가려질 자리 말은 쓰지 않는다
    }
  }

  /** 지금 자리: 세로선을 옮기고, 지나간 음은 흐리게 */
  at(r, c, k, g) {
    if (r !== this.cur) { this.relay(null); this.cur?.now.classList.remove('on'); this.cur = r; r.now.classList.add('on'); }
    r.now.style.transform = `translateX(${(spotAt(c, k) * 100).toFixed(3)}%)`; if (g == null) return;
    const l = r.notes; while (r.done < l.length && l[r.done].g <= g) l[r.done++].el.classList.add('p');
  }
  /** 단이 바뀌기 조금 전부터 다음 단(r)의 왼쪽 끝에 세로선 하나가 서서히 나타나 다음에 볼 곳을 알려 주고, 때맞춰 움직이기 시작해 첫 박에서 이어받는다. left: 바뀔 때까지 몇 초, c: 다음 단에서 칠 첫 마디, v: 1초에 가는 거리(단 너비의 몇 배) */
  relay(r, left = 0, c, v) {
    const f = r ? 1 - left / RELAY : 0, was = this.pre; if (was && (was !== r || f <= 0)) { was.now.style.opacity = ''; if (this.cur) this.cur.now.style.opacity = ''; this.pre = null; } if (f <= 0) return;
    this.pre = r; r.now.style.opacity = (f * 0.85).toFixed(3); r.now.style.transform = `translateX(${(Math.max(c.x0, spotAt(c, 0) - v * left) * 100).toFixed(3)}%)`; if (this.cur) this.cur.now.style.opacity = (0.85 * (1 - Math.max(0, 1 - left / DIM) * 0.6)).toFixed(3);
  }
  clear() { this.relay(null); this.cur?.now.classList.remove('on'); this.cur = null; for (const r of this.rows) { if (r.done) for (const q of r.notes) q.el.classList.remove('p'); r.done = 0; } }
}
