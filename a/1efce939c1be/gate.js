// 맥 없이 쓰는 아이패드용에만 있는 화면: 비밀번호 묻기, 홈 화면에 앱처럼 넣는 법, 설정 화면의 "이 아이패드" 칸
import { h, svg, btn, ask, fill, toast } from './dom.js';

const ua = navigator.userAgent, phone = /iPhone|iPod/.test(ua), pad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), ver = +(/Version\/(\d+)/.exec(ua)?.[1] ?? 0);      // 아이패드의 사파리는 맥이라고 말한다
const safari = (pad || phone) && ver > 0 && !/CriOS|FxiOS|EdgiOS|OPT\/|Whale/.test(ua), DEVICE = pad ? '아이패드' : phone ? '아이폰' : '기기';
/** 홈 화면에 넣은 앱으로 열었는지 */
export const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

const PIC = {
  share: 'M12 14.5V3.500M8.300 7 12 3.300 15.700 7M8.200 9.800H6.800A1.800 1.800 0 0 0 5 11.600v7.100a1.800 1.800 0 0 0 1.800 1.800h10.400a1.800 1.800 0 0 0 1.800-1.800v-7.100a1.800 1.800 0 0 0-1.800-1.800h-1.400',
  add: 'M8.200 4h7.600A4.200 4.200 0 0 1 20 8.200v7.600a4.200 4.200 0 0 1-4.200 4.200H8.200A4.200 4.200 0 0 1 4 15.800V8.200A4.200 4.200 0 0 1 8.200 4zM12 8.300v7.400M8.300 12h7.400', lines: 'M4 7h16M4 12h16M4 17h10.500', dots: 'M6 12h.01M12 12h.01M18 12h.01',
};
const pic = (k) => (k === 'app' ? h('img', { src: 'icon.svg', alt: '', width: 30, height: 30 }) : svg('svg', { viewBox: '0 0 24 24', width: 28, height: 28, 'aria-hidden': 'true' }, svg('path', { d: PIC[k], fill: 'none', stroke: 'currentColor', 'stroke-width': k === 'dots' ? 3 : 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })));
/** 홈 화면에 넣는 차례. 단추 자리는 애플 안내서대로다(아이폰: 27은 줄 세 개, 26은 점 세 개를 누르고 공유, 그전에는 바로 공유) */
function steps() {
  const L = [['share', '공유 단추를 눌러요', phone ? (ver > 25 ? '' : '화면 맨 아래 가운데에 있어요') : '화면 위쪽에 있어요'], ['add', '홈 화면에 추가를 눌러요', '안 보이면 아래로 내리거나 "더 보기"를 눌러요'], ['app', '추가를 눌러요', ver > 25 ? '"웹 앱으로 열기"는 켜 둔 채로요' : '']];
  if (phone && ver > 25) L.unshift([ver > 26 ? 'lines' : 'dots', ver > 26 ? '줄 세 개 단추를 눌러요' : '점 세 개 단추를 눌러요', '주소창 옆에 있어요']);
  return h('ol', { class: 'howadd' }, L.map(([p, t, more]) => h('li', {}, h('i', {}, pic(p)), h('span', {}, h('b', {}, t), more && h('small', {}, more)))));
}

/** 비밀번호를 묻는다. 맞을 때까지 기다렸다가 열쇠를 준다. 사파리로 처음 열었으면 먼저 홈 화면에 넣는 법을 보여 준다: 앱은 사파리와 기록을 따로 두어서, 나중에 넣으면 하던 기록이 안 따라간다 */
export const askPassword = (app, { changed, turn }) => new Promise((ok) => {
  const logo = () => [h('img', { src: 'icon.svg', width: 72, height: 72, alt: '' }), h('h1', {}, '퍼커션 연습')];
  function form() {
    const inp = h('input', { id: 'pw', type: 'text', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go', 'aria-describedby': 'pwsay' }), say = h('p', { id: 'pwsay', role: 'status' }, changed ? '비밀번호가 바뀌었어요. 새 비밀번호를 넣어 주세요.' : `한 번 넣으면 이 ${DEVICE}가 기억해요.`.replace('아이폰가', '아이폰이')), go = h('button', { class: 'main big' }, '열기'); let busy = false;
    const no = (t) => { say.className = 'warn'; say.textContent = t; inp.focus(); inp.select(); };
    fill(app, h('form', { class: 'gate pw', onsubmit: async (e) => {
      e.preventDefault(); if (busy) return; if (!inp.value.trim()) return no('비밀번호를 적어 주세요.'); busy = true; go.textContent = '여는 중이에요'; say.className = ''; say.textContent = '몇 초 걸릴 수 있어요.'; await new Promise((r) => setTimeout(r, 30));
      let b = null, broke = false; try { b = await turn(inp.value); } catch { broke = true; } busy = false; go.textContent = '열기'; if (!b) return no(broke ? `이 ${DEVICE}에서는 열 수 없어요. 새 버전으로 업데이트하고 다시 해 주세요.` : '비밀번호가 맞지 않아요. 띄어쓰기와 대문자는 상관없어요.');
      inp.blur(); fill(app, h('p', { class: 'boot' }, '여는 중이에요')); ok(b);
    } }, logo(), h('label', { for: 'pw' }, '비밀번호'), inp, go, say, (pad || phone) && !safari && !installed && h('p', {}, '사파리에서 이 주소를 열면 홈 화면에 앱처럼 넣을 수 있어요.'))); inp.focus({ preventScroll: true });
  }
  if (!safari || installed || changed) return form();
  fill(app, h('div', { class: 'gate pw' }, logo(), h('p', {}, `먼저 ${DEVICE} 홈 화면에 넣어 주세요. 그러면 앱처럼 열리고, 인터넷 없이도 연습할 수 있어요.`), steps(), h('p', {}, '그다음 홈 화면에 생긴 ', h('b', {}, '퍼커션 연습'), '을 누르고, 거기서 비밀번호를 넣으면 돼요.'), btn('넣지 않고 여기서 열기', form, { class: 'textb' })));
});

// ── 인터넷 없이도 열리게 받아 두기(sw.js) ──
let kept = null; const subs = new Set(), tell = (v) => { kept = v; for (const f of subs) f(); };
/** 화면과 곡을 모두 이 기기에 받아 둔다. 처음 다 받았을 때 한 번 알려 준다 */
export function keepAll(at) {
  if (!navigator.serviceWorker) return tell('no'); if (!/Firefox/.test(ua)) navigator.storage?.persist?.().catch(() => {});      // 기기가 마음대로 치우지 않게(파이어폭스는 사람에게 물어서 뺀다)
  tell('busy'); navigator.serviceWorker.register(at).then(() => navigator.serviceWorker.ready).then(() => { tell('yes'); try { if (!localStorage.getItem('pp.kept')) { localStorage.setItem('pp.kept', '1'); toast('모두 받아 뒀어요. 이제 인터넷 없이도 열려요.', 5000); } } catch { /* 알림만 못 한다 */ } }).catch(() => tell('no'));
}

/** 설정 화면의 한 칸 → { el, destroy }. lock: 이 기기에 남긴 열쇠를 지운다 */
export function aboutPad({ lock }) {
  const el = h('section', { class: 'link' });
  const draw = () => fill(el, h('h2', {}, `이 ${DEVICE}`), h('p', {}, `맥 없이 쓰는 퍼커션 연습이에요. 연습 기록과 설정은 이 ${DEVICE}에만 저장돼요.`), h('p', { class: 'kept' }, { yes: '곡을 모두 받아 뒀어요. 인터넷 없이도 열려요.', busy: '인터넷 없이도 열리게 곡을 받는 중이에요.', no: '인터넷이 될 때만 열려요.' }[kept]),
    h('ul', { class: 'notes' }, h('li', {}, 'HPD-20이 맞게 쳤는지 알려 주는 것은 맥에서 쓸 때만 돼요. 여기서는 틀린 곳에서 "틀렸어요"를 누르고, 키트는 HPD-20에서 직접 바꿔 주세요.'), h('li', {}, `연습하는 동안에는 화면이 꺼지지 않아요. 그래도 꺼지면, ${DEVICE}의 설정 > 디스플레이 및 밝기 > 자동 잠금을 길게 바꿔 주세요.`), h('li', {}, `${DEVICE} 이어폰 단자나 USB-C 어댑터에서 나온 선을 HPD-20 뒤쪽 MIX IN에 꽂으면, 메트로놈과 내 연주를 헤드폰 하나로 같이 들을 수 있어요.`)),
    h('div', { class: 'act' }, safari && !installed && btn('홈 화면에 앱처럼 넣기', () => ask('홈 화면에 앱처럼 넣기', h('div', {}, steps(), h('p', {}, '앱은 기록을 따로 저장해요. 여기서 연습한 기록이 있으면, 기록 화면에서 파일로 받아 앱에서 불러와 주세요.')), [['닫기', '', true]]), { class: 'plain' }),
      btn('이 기기에서 잠그기', async () => { if ((await ask('이 기기에서 잠글까요?', h('p', {}, '다시 열 때 비밀번호를 넣어야 해요. 연습 기록은 그대로 남아요.'), [['그대로 두기', 'no'], ['잠그기', 'yes', true]])) === 'yes') lock(); }, { class: 'plain' })));
  draw(); subs.add(draw); return { el, destroy: () => subs.delete(draw) };
}
