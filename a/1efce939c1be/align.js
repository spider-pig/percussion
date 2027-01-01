// 반주 맞추기: 녹음을 들으면서 마디 첫 박마다 한 번씩 눌러, 몇 초에 몇 마디인지 알려 준다.
import { h, icon, btn, toast, ask, fill } from './dom.js';
import * as T from './timeline.js';
import { loadBand, snap, fillTaps } from './band.js';
import { hpd, epoch } from './hpd.js';
import { barSay } from './cue.js';
import { sheetUrl, sheetSrc, keepSheets } from './sheets.js';

export async function alignBand({ store, player, id }) {
  if (!(await player.unlock())) { toast('소리가 켜지지 않았어요. 한 번 더 눌러 주세요.'); return false; } player.halt();
  const info = store.bandInfo(id), song = store.song(id), tl = T.buildTimeline(song), rows = T.rowsOf(song, tl.bars), ctx = player.ctx; let band; keepSheets(song, store.made);
  try { band = await loadBand(ctx, info); } catch { toast('이 녹음은 열 수 없어요. 다른 형식(m4a, mp3, wav)으로 넣어 주세요.', 5000); return false; }
  const n = tl.bars.length, old = store.bandMarks(id); let taps = Array(n + 1).fill(null), at = 0, node = null, t0 = 0, from = 0, raf = 0, saved = false, sync = 0;

  return new Promise((done) => {
    const where = h('b', {}, ''), small = h('span', {}, ''), sheet = h('div', { class: 'alsheet' }), clock = h('span', { class: 'time' }, '0:00'), line = h('i', {}), seek = h('div', { class: 'albar', onclick: (e) => { const b = seek.getBoundingClientRect(), t = ((e.clientX - b.left) / b.width) * band.sec; jump(t); } }, line);
    const tapB = btn([h('b', {}, '마디 첫 박'), h('span', {}, '여기를 누르거나 스페이스바, 또는 HPD-20 패드')], () => {}, { class: 'main altap', disabled: true }); tapB.addEventListener('pointerdown', (e) => { if (e.button) return; tap(epoch()); });
    const playB = btn('', () => (node ? pause() : play()), { class: 'plain' }), backB = btn('하나 지우기', undo, { class: 'plain' }), saveB = btn('저장', save, { class: 'main' });
    const d = h('dialog', { class: 'dlg align' }, h('h2', {}, `${song.title} 반주 맞추기`), h('p', { class: 'lead' }, '녹음을 틀고, 마디가 시작할 때마다 한 번씩 눌러 주세요. 조금 어긋나도 가까운 피아노 소리에 맞춰 드려요. 놓친 마디는 그냥 지나가지 말고, 멈춘 뒤 "하나 지우기"로 되돌아가면 돼요.'), sheet, h('div', { class: 'alnow' }, where, small, clock), seek, tapB, h('div', { class: 'dlg-act' }, h('span', { class: 'left act' }, playB, backB), btn('닫기', () => d.close(), { class: 'plain' }), saveB));

    const lag = () => player.latency();
    const now = () => (node ? from + (ctx.currentTime - t0) : from);
    /** t초부터 튼다 */
    function play(t = from) { pause(); node = ctx.createBufferSource(); const cut = Math.max(0, Math.min(band.sec - 0.05, t)), a = Math.floor(cut * band.rate), b = ctx.createBuffer(1, Math.max(1, band.mono.length - a), band.rate); b.copyToChannel(band.mono.subarray(a), 0); node.buffer = b; const g = ctx.createGain(); g.gain.value = 0.9; node.connect(g).connect(ctx.destination); t0 = ctx.currentTime + 0.06; sync = ctx.currentTime - performance.now() / 1000; from = cut; node.start(t0); const me = node; node.onended = () => { if (node === me) { from = band.sec; node = null; draw(); } }; tick(); draw(); }
    function pause() { if (!node) return; const t = now(); const x = node; node = null; x.onended = null; try { x.stop(); } catch { /* 이미 끝남 */ } from = Math.max(0, t); cancelAnimationFrame(raf); draw(); }
    function jump(t) { const on = !!node; pause(); from = Math.max(0, t); taps = taps.map((x) => (x != null && x >= t ? null : x)); at = taps.findLastIndex((x) => x != null) + 1; if (on) play(); else draw(); }
    /** 누른 때(이 기기의 시계) → 녹음의 몇 초 */
    function tap(ms) { if (!node || at > n) return; const t = from + (sync + (ms - performance.timeOrigin) / 1000 - lag() - t0), last = taps[at - 1]; if (t < 0 || (last != null && t - last < 0.25)) return; taps[at++] = t; tapB.animate([{ transform: 'scale(.98)' }, { transform: 'none' }], 120); if (at > n) pause(); draw(); }
    function undo() { if (!at) return; at--; const t = taps[at]; taps[at] = null; const on = !!node; pause(); from = Math.max(0, t - 2.5); if (on) play(); else draw(); }
    function tick() { raf = requestAnimationFrame(tick); const t = now(); line.style.width = `${(100 * t) / band.sec}%`; clock.textContent = `${T.mmss(Math.max(0, t))} / ${T.mmss(band.sec)}`; }

    function draw() {
      const b = tl.bars[at], count = taps.filter((x) => x != null).length; tapB.disabled = !node; fill(playB, icon(node ? 'stop' : 'play', 22), h('span', {}, node ? '멈추기' : from > 0.1 ? '이어서 듣기' : '녹음 틀기')); backB.disabled = !at; saveB.disabled = count < 2;
      where.textContent = at > n ? '다 됐어요' : at === n ? '곡이 끝나는 때' : barSay(b.n); small.textContent = at > n ? '저장을 눌러 주세요.' : at === n ? '마지막 소리가 끝날 때 한 번 더 눌러 주세요. 안 눌러도 돼요.' : at ? `다음에 누를 마디예요. ${count}마디까지 했어요.` : '이 마디가 시작할 때부터 눌러요.';
      line.style.width = `${(100 * now()) / band.sec}%`; clock.textContent = `${T.mmss(Math.max(0, now()))} / ${T.mmss(band.sec)}`; if (!b) return;
      const k = rows.findIndex((r) => r.cells.some((c) => c.i === at)), key = `${k}`; if (sheet.dataset.k !== key) { sheet.dataset.k = key; fill(sheet, ...[rows[k], rows[k + 1]].filter(Boolean).map((r) => { const s = song.systems[r.y]; return h('div', { class: 'alrow', style: { 'aspect-ratio': `${s.w} / ${s.h * s.mel}` } }, h('img', { alt: '', src: sheetSrc(song.id, sheetUrl(song, s, store.made)) }), r.cells.map((c) => h('i', { 'data-i': c.i, style: { left: `${c.x0 * 100}%`, width: `${(c.x1 - c.x0) * 100}%` } }))); })); }
      sheet.querySelectorAll('i').forEach((x) => { x.className = +x.dataset.i === at ? 'now' : +x.dataset.i < at ? 'done' : ''; });
    }
    function save() {
      pause(); const fine = snap(band.mono, band.rate, taps), m = fillTaps(fine.map((t, i) => (t != null && taps[i + 1] != null && fine[i + 1] <= t ? taps[i] : t)), tl.bars); if (!m) return toast('누른 차례가 어긋났어요. "하나 지우기"로 되돌려 주세요.', 4000);
      store.set(`band:${id}`, { t: info.t, marks: m }); saved = true; d.close();
    }
    const key = (e) => { if (e.code === 'Space') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) tap(epoch()); } }, off = hpd.hear((e) => tap(e.at));
    d.addEventListener('keydown', key, true); d.addEventListener('cancel', (e) => { if (taps.some((x) => x != null) && !saved) { e.preventDefault(); ask('맞추던 것을 그만둘까요?', h('p', {}, '지금까지 누른 것은 저장되지 않아요.'), [['계속 맞추기', 'no'], ['그만두기', 'yes', true]]).then((v) => v === 'yes' && d.close()); } });
    d.addEventListener('close', () => { pause(); cancelAnimationFrame(raf); off(); d.remove(); done(saved); }); if (old) small.textContent = '';
    document.body.append(d); d.showModal(); draw();
  });
}
