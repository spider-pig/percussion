// HPD-20 연결: 상태 보기, 패드 자리 알려 주기, 타이밍 맞추기
import { h, btn, toast, ask, fill } from './dom.js';
import * as T from './timeline.js';
import { padMap, PAD_IDS, ALL_IDS, padName } from './pads.js';
import { warmOf } from './warm.js';
import { hpd } from './hpd.js';

const keys = (...k) => k.map((x) => h('kbd', {}, x));

/** 패드를 하나씩 쳐서 어느 음 번호인지 알려 준다 */
export function learnPads(store, kit) {
  const no = kit?.no ?? (hpd.kit > 0 && hpd.kit <= 100 ? hpd.kit : 0), key = hpd.keyOf(no);
  const beam = store.beam && (no ? !!store.hs.kits.find((x) => x.no === no)?.pads.DB : true), ids = beam ? ALL_IDS : PAD_IDS;      // D-BEAM은 쓰는 키트에서만, 맨 끝에 물어본다
  return new Promise((done) => {
    let k = 0, got = {}, again = null; const map = padMap({ ids: true, beam, label: '칠 패드' }), say = h('b', {}), note = h('p', { class: 'hint', role: 'status' }), back = btn('하나 뒤로', () => { if (k) { k--; for (const [n, p] of Object.entries(got)) if (p === ids[k]) delete got[n]; again = null; draw(); } }, { class: 'plain left' });
    const d = h('dialog', { class: 'dlg learn' }, h('h2', {}, '패드 자리 알려 주기'), h('p', {}, no && no <= 100 ? `HPD-20에서 ${no}번 키트를 켜고, 노란 패드를 한 번씩 쳐 주세요.` : 'HPD-20에서 공연용 키트(101~108번) 하나를 켜고, 노란 패드를 한 번씩 쳐 주세요. 여덟 개에 똑같이 써요.'), h('div', { class: 'padedit' }, map.el), h('p', { class: 'ask' }, say), note, h('div', { class: 'dlg-act' }, back, btn('이 패드 건너뛰기', () => next(), { class: 'plain' }), btn('닫기', () => d.close(), { class: 'plain' })));
    const draw = () => { say.textContent = `${padName(ids[k])} (${k + 1} / ${ids.length})`; map.set(undefined, ids[k]); back.disabled = !k; if (ids[k] === 'DB') note.textContent = 'D-BEAM 단추를 켜고 센서에 손을 대 주세요. 안 쓰거나 아무 반응이 없으면 건너뛰어도 돼요.'; };
    function next() { again = null; if (++k < ids.length) return draw(); d.close('ok'); }
    const off = hpd.hear(({ note: n }) => { const p = got[n]; if (p && again !== n) { again = n; note.textContent = `방금 친 것은 ${padName(p)}와 같은 번호예요. ${ids[k] === 'DB' ? 'D-BEAM이' : `${ids[k]}가`} 맞으면 한 번 더 쳐 주세요.`; return; } note.textContent = ''; map.flash(ids[k], '', 3, 260); if (!p) got[n] = ids[k]; next(); });
    d.addEventListener('close', () => { const ok = d.returnValue === 'ok' || ids[k] === 'DB'; off(); d.remove(); if (ok) { store.set(key, got); toast(`패드 ${Object.keys(got).length}개를 기억했어요.`); } done(ok); }); document.body.append(d); draw(); d.showModal();      // D-BEAM 차례에서 닫아도 앞의 패드 13개는 남긴다
  });
}

/** 메트로놈에 맞춰 16번 친 것으로, 소리가 얼마나 늦게 들리는지 잰다 */
export async function calibrate(store, player) {
  if (!(await player.unlock())) return toast('소리가 켜지지 않았어요. 한 번 더 눌러 주세요.'); player.halt();
  return new Promise((done) => {
    const w = warmOf(), song = { ...w, last: 5, order: [[1, 5]], tempo: [{ n: 1, b: 0, q: 90, u: 'q', v: 90 }], patterns: {}, bars: {} }, tl = T.buildTimeline(song), beat = 60 / 90, list = [], n = h('b', {}, '0'), note = h('p', {}, '메트로놈에 딱 맞춰 아무 패드나 계속 쳐 주세요.');
    const d = h('dialog', { class: 'dlg' }, h('h2', {}, '타이밍 맞추기'), note, h('p', { class: 'ask' }, n, ' / 16'), h('div', { class: 'dlg-act' }, btn('그만하기', () => d.close(), { class: 'plain' })));
    const off = hpd.hear((e) => { const p = player.where(e.at); if (!p) return; const x = p.rel - Math.round(p.rel / beat) * beat; list.push(x * 1000); n.textContent = Math.min(16, list.length); if (list.length >= 18) finish(); });
    let over = false; function finish() {
      if (over) return; over = true; player.halt(); const s = list.slice(2).sort((a, b) => a - b); if (s.length < 8) { toast('친 것이 너무 적어요. 한 번 더 해 주세요.', 4000); return d.close(); }
      const mid = s[s.length >> 1], spread = s[Math.floor(s.length * 0.8)] - s[Math.floor(s.length * 0.2)]; if (spread > 90) toast('친 간격이 고르지 않아서 맞추지 못했어요. 한 번 더 해 주세요.', 4500); else { store.pref('tapLag', Math.round(mid)); toast(Math.abs(mid) < 12 ? '거의 딱 맞아서 그대로 두었어요.' : `소리가 0.${String(Math.abs(Math.round(mid))).padStart(3, '0').slice(0, 2)}초 ${mid > 0 ? '늦게' : '빨리'} 들려서, 그만큼 맞춰 두었어요.`, 4500); } d.close('ok');
    }
    d.addEventListener('close', () => { over = true; player.halt(); off(); d.remove(); done(d.returnValue === 'ok'); }); document.body.append(d); d.showModal();
    player.offset = store.prefs.offset / 1000; player.setVol('click', 0.8); player.start({ tl, i0: 0, i1: 4, speed: 1, loop: false, level: 'beat', guide: 'off', tail: 0.4, onEnd: finish, onStall: () => d.close() });
  });
}

/** 설정 화면의 HPD-20 칸 */
export function linkBox({ store, player }) {
  const el = h('section', { class: 'hpd' });
  function draw() {
    const on = !!hpd.dev, known = Object.keys(hpd.notes).length, P = store.prefs, redo = async (f) => { await f(); draw(); };
    fill(el, h('h2', {}, 'HPD-20 연결'), h('p', { class: `state${on ? ' ok' : ''}` }, h('i', {}), on ? `${hpd.dev}와 연결됐어요.` : '아직 연결되지 않았어요. 연결하지 않아도 연습은 똑같이 할 수 있어요.'),
      h('p', {}, 'HPD-20을 맥에 USB로 꽂으면 맞게 쳤는지, 빠르거나 늦은지 알려 주고, 곡마다 키트를 저절로 바꿔 줘요. 화면은 아이패드로 봐도 돼요.'),
      on ? h('ul', { class: 'todo' },
        h('li', {}, h('div', {}, h('b', {}, '패드 자리'), h('span', {}, known ? `패드 ${known}개를 알고 있어요.` : '패드를 한 번씩 쳐서 알려 주세요. 그래야 다른 패드를 친 것도 알 수 있어요. 모를 때는 박자만 확인해요.')), btn(known ? '다시 하기' : '알려 주기', () => redo(() => learnPads(store)), { class: known ? 'plain' : 'main' })),
        h('li', {}, h('div', {}, h('b', {}, '타이밍'), h('span', {}, P.tapLag ? `이 기기는 ${Math.abs(P.tapLag) / 1000}초 ${P.tapLag > 0 ? '늦게' : '빨리'} 들리는 것으로 맞춰 두었어요.` : '블루투스 이어폰이나 스피커를 쓰면 한 번 맞춰 주세요.')), btn('맞추기', () => redo(() => calibrate(store, player)), { class: 'plain' })),
        h('li', {}, h('div', {}, h('b', {}, '키트 바꾸기'), h('span', {}, '눌렀을 때 HPD-20의 키트가 1번으로 바뀌면 잘 된 거예요. 안 바뀌면 아래 3번을 해 주세요.')), btn('해 보기', () => hpd.toKit(1), { class: 'plain' }))) : null,
      h('details', { open: !on }, h('summary', {}, '연결하는 방법'), h('ol', { class: 'howto' }, h('li', {}, 'USB 선(프린터에 쓰는 네모난 단자)으로 HPD-20 뒤쪽 USB COMPUTER와 맥을 이어요.'), h('li', {}, 'HPD-20을 켜고 10초쯤 기다려요. 이 칸이 "연결됐어요"로 바뀌면 끝이에요. 안 바뀌면 Roland 홈페이지의 HPD-20 드라이버가 필요할 수 있어요.'),
        h('li', {}, '키트가 저절로 바뀌게 하려면 HPD-20에서 한 번만 정해 둬요: ', keys('MENU'), ' → SYS → MIDI → MIDI에서 Program Change의 Rx(받기)와 Tx(보내기)를 ON.'), h('li', {}, '한 화면에서만 확인해도 돼요. 맥에 꽂아 두면 아이패드 화면에도 똑같이 나와요.'))));
  }
  draw(); const off = hpd.on(draw); return { el, destroy: off };
}
