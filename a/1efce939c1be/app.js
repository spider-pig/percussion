// 시작점: 화면 바꾸기, 이어서 하는 연습(오늘 연습, 리허설) 진행, 밝기
import { h, btn, toast, ask, fill } from './dom.js';
import { store } from './store.js';
import { source } from './source.js';
import { Player } from './player.js';
import { hpd } from './hpd.js';
import { LEVELS, LEARNED, songSpeed, wrongSteps } from './plan.js';
import { practicePage, stepSay } from './practice.js';
import { barSay } from './cue.js';
import { playedNumbers } from './timeline.js';
import { homePage } from './home.js';
import { kitsPage } from './kits.js';
import { stagePage, cuesPage } from './stage.js';
import { logPage, setupPage, summary } from './pages.js';
import { padMap } from './pads.js';
import { keepSheets } from './sheets.js';
import { badge } from './choir.js';

const app = document.getElementById('app'), player = new Player(), dark = matchMedia('(prefers-color-scheme: dark)');
let page = null, session = null; const NOINK = '악보를 아직 받지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.';

function setTheme() { const t = store.prefs.theme, d = t === 'dark' || (t === 'auto' && dark.matches); document.documentElement.dataset.theme = d ? 'dark' : 'light'; document.querySelector('meta[name=theme-color]').content = d ? '#1B1A1E' : '#FFFFFF'; document.dispatchEvent(new Event('pp-theme')); }
dark.addEventListener('change', setTheme); setTheme();

const logo = () => h('a', { href: '#/', class: 'logo', 'aria-label': '퍼커션 연습, 처음 화면' }, '퍼커션 연습');
const MENU = [['', '오늘'], ['kits', '키트'], ['stage', '공연'], ['log', '기록'], ['setup', '설정']];
function frameOf(name, body) {
  return h('div', { class: 'shell' }, h('header', { class: 'top' }, logo(), store.trial && h('span', { class: 'trial' }, '시험용 화면, 기록은 따로 저장돼요'), h('span', { class: 'net', hidden: store.online }, source.off), h('span', { class: 'dev', hidden: !hpd.dev }, 'HPD-20 연결됨'), h('nav', { 'aria-label': '메뉴' }, MENU.map(([k, t]) => h('a', { href: `#/${k}`, 'aria-current': k === name ? 'page' : null }, t)))), body);
}
store.on((w) => { if (w === 'net' || w === 'state') { const n = document.querySelector('.net'); if (n) n.hidden = store.online; } });
hpd.on(() => { const n = document.querySelector('.dev'); if (n) n.hidden = !hpd.dev; });

/** 맥에 있는 악보나 화면이 새것으로 바뀌었으면 새로 연다. 처음 화면에 있을 때나 다른 화면으로 옮겨 갈 때(moving)만 하고, 연습 중에는 하지 않는다 */
function renew(moving) {
  if (!store.stale || session || player.playing || (!moving && (location.hash.length > 2 || document.querySelector('dialog[open]')))) return false;
  try { if (Date.now() - +sessionStorage.getItem('pp.renew') < 30000) return false; sessionStorage.setItem('pp.renew', Date.now()); } catch { return false; } page?.destroy?.(); page = null; location.reload(); return true;
}
store.on((w) => { if (w === 'state') renew(); });

function show(next) { page?.destroy?.(); page = next; fill(app, next.wrap ?? next.el); next.mounted?.(); }
let hold = null;
function route() {
  if (session || !Object.keys(store.by).length) return; const [name = '', arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (name === 'song' && store.by[arg] && !store.inked) { hold ??= store.ink.then(() => { hold = null; if (location.hash.startsWith('#/song/')) route(); }); return; }      // 새 악보를 받는 중
  if (name === 'song' && store.by[arg] && source.alone && !store.full[arg]) { location.hash = '#/'; store.getInk(); return toast(NOINK, 5000); }      // 아이패드용에는 대신 보여 줄 스캔한 악보가 없다
  if (name === 'song' && store.by[arg]) return show(practicePage({ store, player, id: arg, nav: { home: () => { location.hash = '#/'; } } }));
  const make = { kits: kitsPage, stage: stagePage, cue: cuesPage, log: logPage, setup: setupPage }[name] ?? homePage, p = make({ store, player, setTheme, arg, nav: { session: startSession } });
  show({ ...p, wrap: frameOf(name === 'cue' ? 'stage' : MENU.some(([k]) => k === name) ? name : '', p.el) }); scrollTo(0, 0); store.refresh();
}
addEventListener('hashchange', () => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); session = null; if (!renew(true)) route(); });      // 뒤로 가기로 화면이 바뀌면 열려 있던 창도 닫는다

// ── 이어서 하는 연습: 오늘 연습(kind 'day')과 공연 리허설(kind 'stage') ─────
async function startSession(steps, kind = 'day') {
  if (!steps.length) return; if (!(await player.unlock())) return toast('소리가 켜지지 않았어요. 한 번 더 눌러 주세요.'); await store.ink; if (source.alone && steps.some((s) => s.song && !store.full[s.song])) { store.getInk(); return toast(NOINK, 5000); }
  const ids = [...new Set(steps.map((s) => s.song).filter(Boolean))], before = { best: new Map(ids.map((id) => [id, store.stats(id).fullBest])), lvl: new Map(ids.map((id) => [id, store.lvl(id)])) };
  const mine = (session = { steps: steps.map((s, i) => ({ ...s, no: i + 1 })), total: steps.length, kind, at: 0, since: Date.now(), before }); openStep(); for (const id of ids) { if (session !== mine) return; await keepSheets(store.song(id), store.made); }
}
function openStep() {
  const s = session.steps[session.at], id = s.kind === 'warm' ? 'warm' : s.song; if (session.kind === 'day' && s.kind === 'full' && !s.again) { s.lvl = store.next(id); s.v = songSpeed(store.stats(id, s.lvl >= LEARNED), store.prefs.auto); }      // 방금 친 것까지 보고 단계와 속도를 정한다
  /** 처음부터 끝까지 한 번 치고 나서 틀린 마디가 있으면, 그 마디만 다시 치는 차례를 끼워 넣는다 */
  const next = (skip) => { if (s.fix && !skip) session.steps.splice(session.at + 1, 0, ...wrongSteps(store.song(id), store.stats(id, s.lvl >= LEARNED), s).map((x) => ({ ...x, no: s.no }))); if (++session.at < session.steps.length) openStep(); else finish(); };
  const p = practicePage({ store, player, id, step: s, nav: { at: s.no, total: session.total, next, quit: () => finish(true), home: () => finish(true) } }); show(p); ready(p, s);
}
/** 다음에 할 것을 알려 주는 카드. 바꿀 키트도 여기서 보여 준다. */
function ready(p, s) {
  const warm = s.kind === 'warm', id = warm ? 'warm' : s.song, song = store.song(id), use = store.useKit(id), prev = session.steps[session.at - 1], was = prev && store.useKit(prev.kind === 'warm' ? 'warm' : prev.song).no, turn = use.no !== was, kit = store.kitOf(id);
  const hint = warm ? song.say : s.kind === 'full' ? `${s.lvl >= 4 ? '메트로놈은 처음 셀 때만 나요. ' : ''}틀려도 멈추지 말고 끝까지 가요.${s.fix ? (hpd.dev ? ' 틀린 마디가 있으면 그 마디만 다시 쳐요.' : ' 틀린 곳에서 "틀렸어요"를 누르면, 다 치고 나서 그 마디만 다시 쳐요.') : ''}` : hpd.dev ? '3번 연속 깨끗하면 속도가 올라가요. 맞게 쳤는지는 저절로 확인해요.' : '틀리면 버튼을 눌러 주세요. 3번 연속 깨끗하면 속도가 올라가요.';
  let left = turn ? 15 : 10, timer = 0; const go = btn(`시작 (${left})`, start, { class: 'main big' });
  const card = h('div', { class: 'ready' }, h('div', { role: 'dialog', 'aria-label': '다음 연습' }, h('p', { class: 'k' }, `${s.no} / ${session.total}`), h('h2', {}, badge(store.choirOf(id)), song.title), h('p', { class: 't' }, warm ? '3분' : s.kind === 'full' ? `${stepSay(s)}, ${Math.round(s.v * 100)}% 속도` : stepSay(s), !warm && h('small', {}, s.kind === 'bit' ? `${barSay(...[s.i0, s.i1].map((i) => playedNumbers(song)[i]))}를 ${Math.round(s.v * 100)}% 속도로 되풀이` : `${s.lvl}단계 ${LEVELS[s.lvl].name}`)),
    h('div', { class: `rkit${turn ? ' turn' : ''}` }, !warm && h('div', { class: 'rk' }, padMap({ kit }).el), h('p', {}, h('span', {}, warm ? '오늘의 키트' : turn ? '키트를 바꿔요' : '키트 그대로'), h('b', {}, `${use.no} ${use.name}`), warm ? h('small', {}, use.say) : !use.made && h('small', {}, `${kit.no}번 ${kit.name}를 만들면 그 키트로 해요.`))),
    h('p', {}, hint), h('div', { class: 'act' }, go, btn('잠깐만요', (e) => { clearInterval(timer); go.textContent = '시작'; e.currentTarget.remove(); }, { class: 'plain' }), session.kind === 'stage' && btn('이 곡 건너뛰기', () => { off(); session.at++ < session.steps.length - 1 ? openStep() : finish(); }, { class: 'plain' }), btn('그만하기', () => { off(); finish(true); }, { class: 'plain' }))));
  function off() { clearInterval(timer); card.remove(); removeEventListener('keydown', key, true); }
  function start() { off(); p.start(); }
  const key = (e) => { if (e.code === 'Space' || (e.key === 'Enter' && !e.target.closest?.('.ready button'))) { e.preventDefault(); e.stopPropagation(); start(); } };
  addEventListener('keydown', key, true); p.el.append(card); go.focus({ preventScroll: true });
  timer = setInterval(() => { if (!card.isConnected) return off(); if (document.hidden) return; left--; go.textContent = `시작 (${left})`; if (left <= 0) start(); }, 1000);
}
async function finish(early) {
  const s = session; session = null; page?.destroy?.(); page = null; if (s.kind === 'day' && location.hash.length > 2) history.replaceState(null, '', '#/'); route();
  if (store.logs.some((e) => e.t >= s.since)) await ask(early ? '여기까지 했어요' : s.kind === 'stage' ? '리허설을 마쳤어요' : '오늘 연습을 마쳤어요', summary({ store, since: s.since, before: s.before, stage: s.kind === 'stage' }), [['확인', 'ok', true]]); renew();
}

document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (player.playing && player.ctx.state !== 'running') { page?.stop?.(); toast('화면이 꺼져서 멈췄어요.'); } if (!player.playing) store.refresh(); });

// ── 처음 열기 ───────────────────────────────────────────────
function askCode(msg = '') {
  const inp = h('input', { inputmode: 'numeric', autocomplete: 'off', maxlength: 6, pattern: '[0-9]{6}', 'aria-label': '접속번호 6자리' }), note = h('p', { class: 'warn', role: 'alert' }, msg);
  const go = async (e) => { e.preventDefault(); try { await store.api('/api/login', { k: inp.value.trim() }); boot(); } catch (x) { note.textContent = x.message; inp.select(); } };
  fill(app, h('form', { class: 'gate', onsubmit: go }, h('img', { src: 'icon.svg', width: 72, height: 72, alt: '' }), h('h1', {}, '퍼커션 연습'), h('p', {}, '맥에서 켠 연습 사이트의 설정 화면에 있는 접속번호를 넣어 주세요.'), inp, h('button', { class: 'main big' }, '열기'), note)); inp.focus();
}
async function boot() {
  try { await source.open(app); await store.load(); route(); hpd.init(store); } catch (e) {
    if (e.code === 401) return askCode(); console.error(e);
    fill(app, h('div', { class: 'gate' }, h('h1', {}, '열지 못했어요'), h('p', {}, source.sorry), btn('다시 열기', () => location.reload(), { class: 'main big' })));
  }
}
boot();
