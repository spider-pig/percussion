// 연습 화면: 악보(또는 큐시트)와 리듬 줄을 보며 처음부터 끝까지, 또는 누른 마디부터 끝까지 이어서 친다. 마디를 골라 되풀이할 수도 있다.
import { h, svg, icon, btn, seg, toast, ask, fill } from './dom.js';
import * as T from './timeline.js';
import { songSpeed, hasDeco, levelSay, LEVELS } from './plan.js';
import { padMap, rolePads, rowsFor } from './pads.js';
import { songHands, splitRoles } from './hands.js';
import { Lane } from './lane.js';
import { Strip } from './strip.js';
import { Judge, lean } from './judge.js';
import { hpd, epoch } from './hpd.js';
import { source } from './source.js';
import { loadBand } from './band.js';
import { cueTable, barSay, spans } from './cue.js';
import { editRhythm } from './editor.js';
import { panelOf } from './panel.js';
import { sheetUrl, sheetSrc, keepSheets } from './sheets.js';
import { inkSize, stale, typedRows } from './typed.js';
import { ahead, due, EDGE } from './follow.js';
import { openPiano } from './tone.js';
import { badge } from './choir.js';

const pct = (v) => `${Math.round(v * 100)}%`;
const clampV = (v) => Math.min(1.2, Math.max(0.4, Math.round(v * 20) / 20));

/** 음표 그림 = 숫자 */
export function tempoMark(u, v) {
  const hollow = u === 'h';
  return h('span', { class: 'tm' }, svg('svg', { viewBox: '0 0 14 20', width: 11, height: 16, 'aria-hidden': 'true' }, svg('ellipse', { cx: 5, cy: 15.6, rx: 3.9, ry: 2.9, transform: 'rotate(-20 5 15.6)', fill: hollow ? 'none' : 'currentColor', stroke: 'currentColor', 'stroke-width': 1.5 }), svg('path', { d: 'M8.6 14.500V2', stroke: 'currentColor', 'stroke-width': 1.5 }), u === 'qd' && svg('circle', { cx: 12.300, cy: 15.500, r: 1.300, fill: 'currentColor' })), ` = ${Math.round(v)}`);
}
/** 오늘 연습의 한 차례를 말로 */
export const stepSay = (s) => (s.kind === 'warm' ? '손 풀기' : s.kind === 'bit' ? `틀린 ${spans(s.nums)}마디만 다시` : '처음부터 끝까지');
/** 단계를 점 다섯 개로 */
export const dotsOf = (done, now = 0) => h('span', { class: 'lvdots', role: 'img', 'aria-label': `다섯 단계 중 ${done}단계까지 마침` }, [1, 2, 3, 4, 5].map((n) => h('i', { class: n <= done ? 'on' : n === now ? 'now' : '' })));

/** 단계 고르는 창. 고른 번호를 돌려준다. */
export function pickLevel(store, id, now) {
  const st = store.stats(id); let d;
  return ask('어느 단계로 연습할까요?', h('ol', { class: 'levels' }, LEVELS.slice(1).map((l, i) => { const n = i + 1; return h('li', {}, h('button', { type: 'button', 'aria-pressed': String(n === now), onclick: (e) => { d = e.currentTarget.closest('dialog'); d.close(String(n)); } }, h('b', { class: 'n' }, n <= st.lvl ? icon('check', 22) : n), h('span', {}, h('b', {}, l.name), h('span', {}, n === 3 && !st.dec ? '이 곡은 악보대로 치는 곡이라 꾸밈이 따로 없어요. 2단계를 마치면 같이 끝나요.' : levelSay(n, store.song(id))), n > st.lvl && h('small', {}, `마치려면: ${l.done}`)))); })), [['닫기', '']], 'lvdlg').then((v) => +v || 0);
}

export function practicePage({ store, player, id, step, nav }) {
  const warm = id === 'warm', P = store.prefs, over = { view: null, lane: false }; let song = store.song(id), tl, rows = [], cells = [], cue = null, played = T.playedNumbers(song), lvl = warm ? 0 : step?.lvl ?? store.next(id), deco = true;
  let sel, range = [0, 0], speed = 0.7, mode = null, streak = 0, bad = 0, cur = null, pend = null, raf = 0, hp = 0, lastKey = '', nowRow = -1, nowBar = -1, dead = false, io = null, ink = null, typed = null, popEl = null, stepLeft = step?.sec ?? 0, stepAt = 0;
  let judges = new Map(), graded = null, used = new Set(), useBand = false, marks = null, first = null, prior = null, born = 0, hop = null, follow = true, touched = 0, stage = -1;

  // ── 뼈대 ──────────────────────────────────────────────────
  const title = h('h1', {}, badge(store.choirOf(id)), song.title), sub = h('p', {}), score = h('div', { class: 'score' }), count = h('div', { class: 'count', 'aria-hidden': 'true' });
  const cv = h('canvas', { 'aria-label': '칠 음이 다가오는 리듬 줄' }), lane = new Lane(cv), padBox = h('div', { class: 'padbox' }), dock = h('div', { class: 'dock' }, padBox, h('div', { class: 'lane' }, cv));
  const VIEWS = [['full', '악보 전체'], ['mel', '멜로디만'], ...(source.alone ? [] : [['paper', '종이 악보']]), ['cue', '큐시트']], setView = (v) => { if (lvl === 5) over.view = v; else store.pref('view', v); renderRows(); note(); showRow(rowOf(range[0]), false); }, view = seg(VIEWS, viewMode(), setView, '악보 보기');
  const levelB = btn('', () => pickLevel(store, id, lvl).then((n) => n && !dead && setLevel(n)), { class: 'lvb', title: '연습 단계 고르기' });
  const playB = btn([icon('play', 30), h('span', {}, '연습')], () => (mode ? stop() : start()), { class: 'play' }), hearB = btn([icon('sound', 24), h('span', {}, '듣기')], () => (mode === 'listen' ? stop() : start(true)), { class: 'hear' }), bandB = btn([icon('piano', 24), h('span', {}, '반주')], () => { store.pref('band', !P.band); if (mode) stop(); rebuild(); toast(useBand ? '반주에 맞춰서 해요.' : '반주를 껐어요.'); }, { class: 'hear', hidden: true });
  const topB = btn([icon('first', 24), h('span', {}, '처음으로')], () => select({ type: 'full' }), { class: 'hear first', hidden: true }), redoB = btn([icon('redo', 24), h('span', {}, '한 마디 뒤로')], () => skip(-1), { class: 'hear redo', hidden: true }), here = btn('연주 위치로 돌아가기', () => { follow = true; stage = -1; here.hidden = true; }, { class: 'here', hidden: true });
  const tuneB = btn([icon('note', 24), h('span', {}, '멜로디')], () => { setTune(!tuneOn()); toast(tuneOn() ? '멜로디도 같이 들려줘요.' : '멜로디를 껐어요.'); }, { class: 'hear', 'aria-label': '멜로디 소리' });
  const vNum = h('b', {}), vTempo = h('span', {}), dots = h('div', { class: 'beats', 'aria-hidden': 'true' }), pass = h('div', { class: 'pass', role: 'status' });
  const missB = btn('틀렸어요', miss, { class: 'miss', disabled: true });
  const strip = step && h('div', { class: 'step' }, h('b', {}, `${nav.at}/${nav.total}`), h('span', {}, stepSay(step)), h('time', {}, ''), btn('건너뛰기', () => { finishStep(true); }, { class: 'plain' }), btn('그만하기', () => { stop(); nav.quit(); }, { class: 'plain' }));
  const panel = h('aside', { class: 'panel', 'aria-label': '설정', hidden: true });
  const el = h('main', { class: `prac${warm ? ' warm' : ''}` },
    h('header', { class: 'pbar' }, btn(icon('back', 26), () => { stop(); nav.home(); }, { class: 'iconb', 'aria-label': '뒤로' }), h('div', { class: 'ttl' }, title, sub), !warm && levelB, !warm && view, btn([icon('gear', 24), h('span', {}, '설정')], () => openPanel(), { class: 'iconb wide', 'aria-label': '설정' })),
    strip, h('div', { class: 'stage' }, score, count, here), dock,
    h('footer', { class: 'trans' }, h('div', { class: 'go' }, playB, hearB, redoB, bandB, tuneB), h('div', { class: 'spd', role: 'group', 'aria-label': '속도' }, btn(icon('minus'), () => nudge(-0.05), { 'aria-label': '느리게' }), h('div', { class: 'v' }, vNum, vTempo), btn(icon('plus'), () => nudge(0.05), { 'aria-label': '빠르게' })), dots, pass, topB, missB), panel);
  if (step) { const back = el.querySelector('.pbar .iconb'); back.replaceWith(h('span', { class: 'gap' })); }

  function viewMode() { const v = lvl === 5 ? over.view ?? 'cue' : P.view; if (v !== 'auto') return v; if (store.full[id]) return innerWidth >= 700 && innerHeight > innerWidth ? 'full' : 'mel'; const H = innerHeight - 330, W = Math.max(innerWidth <= 760 ? 700 : 0, Math.min(innerWidth, 1400) - 24), a = song.systems.reduce((x, s) => x + s.h / s.w, 0) / Math.max(1, song.systems.length); return H >= (W * a + (P.names ? 100 : 0)) * 1.15 ? 'full' : 'mel'; }      // 세로로 든 아이패드는 악보 전체, 나머지는 멜로디만. 새 악보가 없으면 스캔한 단이 통째로 들어가고도 조금 남을 때만 악보 전체
  const laneOn = () => (lvl === 5 ? over.lane : P.lane);
  /** 되풀이하지 않고 한 번에 이어서 치는 것: 처음부터 끝까지(full), 고른 마디부터 끝까지(from) */
  const run = () => !warm && (sel?.type === 'full' || sel?.type === 'from');
  /** 지금 단계에서 켜지는 도움 소리. 4단계는 세는 소리만 나고, 마디를 되풀이할 때는 메트로놈이 두 마디씩 사라진다. */
  const cond = () => (mode === 'listen' ? { level: P.level, guide: 'on' } : lvl === 5 ? { level: 'off', guide: 'off' } : lvl === 4 ? { level: run() ? 'off' : 'fade', guide: 'off' } : { level: P.level, guide: P.guide });
  /** 멜로디 소리. 반주 녹음에 맞춰 할 때는 켜고 끈 것을 따로 기억한다(처음에는 꺼 둔다). solo: 멜로디만 듣는 중 */
  let solo = false; const tuneKey = () => (useBand ? 'tuneBand' : 'tune'), tuneOn = () => !!song.tune && P[tuneKey()], tuneVol = () => player.setVol('tune', solo || tuneOn() ? (P.tuneVol / 100) ** 1.5 * (solo ? 1.6 : 1) : 0);
  function setTune(v) { store.pref(tuneKey(), v); tuneB.setAttribute('aria-pressed', String(v)); tuneVol(); note(); const sw = panel.querySelector('.tunesw input'); if (sw) sw.checked = v; }
  /** 이번 번에 한 번이라도 켜져 있던 도움을 적어 둔다(web/plan.js의 how) */
  function note(fresh) { if (fresh) used = new Set(); if (mode !== 'play') return; const c = cond(); for (const [k, on] of [['d', deco && hasDeco(song)], ['k', c.level !== 'off' && c.level !== 'fade'], ['f', c.level === 'fade'], ['g', c.guide !== 'off'], ['l', laneOn()], ['s', viewMode() !== 'cue'], ['p', useBand], ['t', tuneOn()]]) if (on) used.add(k); }

  // ── 곡 준비 ───────────────────────────────────────────────
  let kit, names, pads, roles, at, hands = new Map(), words = null;
  function build() {
    song = store.song(id); deco = warm || lvl >= 3 || !hasDeco(song); kit = store.kitOf(id); names = kit.names; marks = warm ? null : store.bandMarks(id); useBand = !!marks && P.band; bandB.hidden = !marks; el.classList.toggle('hasband', !!marks); bandB.setAttribute('aria-pressed', String(useBand)); tuneB.hidden = !song.tune; tuneB.setAttribute('aria-pressed', String(tuneOn()));
    tl = T.buildTimeline(song, { flex: P.flex, deco, marks: useBand ? marks : null }); played = T.playedNumbers(song); at = rolePads(kit);
    const have = new Set(tl.hits.map((x) => T.ROLE_KEYS[x.role])); roles = rowsFor(kit).filter((k) => have.has(k)); if (!roles.length) roles = ['L'];
    { const p = songHands(song, at, deco); hands = new Map(tl.hits.map((x, j) => [x, p[j]])); } pads = padMap({ kit, roles, big: true, hands: P.hands }); fill(padBox, pads.el); player.sounds = T.ROLE_KEYS.map((k) => kit.voice[k]); dock.style.setProperty('--rows', roles.length + splitRoles(tl.hits).size);
    el.classList.toggle('nolane', !laneOn()); if (!warm) fill(levelB, h('small', {}, `${lvl}단계`), h('b', {}, LEVELS[lvl].name));
  }
  const loadLane = () => lane.set({ tl, roles, names, at, hands: P.hands ? hands : null, i0: range[0], i1: range[1] });
  function setLevel(n) { if (mode) stop(); if (n === lvl) return; const s = sel, turn = (n >= 3) !== (lvl >= 3) && hasDeco(song); lvl = n; build(); renderRows(); select(s, true, turn ? songV() : speed); fit(); toast(`${n}단계 ${LEVELS[n].name}: ${levelSay(n, song)}`, 4200); }

  // ── 악보 ──────────────────────────────────────────────────
  function renderRows() {
    io?.disconnect(); score.replaceChildren(); cells = []; rows = []; cue = null; words = null; ink = null; nowRow = -1; spot = null; closePop();
    if (warm) { score.append(h('ol', { class: 'warmlist' }, song.drills.map((s) => h('li', { 'data-a': s.a }, h('b', {}, s.name), h('span', {}, `${s.a}~${s.b}마디`))), h('li', { class: 'tip' }, song.say))); return; }
    const v = viewMode(), mel = v === 'mel'; el.classList.toggle('mel', mel); el.classList.toggle('cuev', v === 'cue'); view.set(v);
    if (v === 'cue') { cue = cueTable(song, kit, { onPick: (k) => pop(cue.rows[k], barSay(cue.list[k].a), played.indexOf(cue.list[k].a)) }); score.append(cue.el, h('div', { class: 'tail' })); paintRange(); return; }
    if (P.names) words = new Strip(tl, kit, P.hands ? hands : null); typed = mel ? store.typed[id] : v === 'full' ? store.full[id] : null; if (typed) ink = inkNow(); rows = typed ? typedRows(typed, tl.bars, ink, song) : T.rowsOf(song, tl.bars);      // 새로 친 악보가 있으면 그것으로. 종이 악보는 스캔한 것 그대로
    io = new IntersectionObserver((list) => { for (const e of list) for (const im of e.target.querySelectorAll('img')) { if (e.isIntersecting) { if (!im.src) im.src = sheetSrc(song.id, im.dataset.src); } else if (im.src) im.removeAttribute('src'); } }, { root: score, rootMargin: '120% 0px' });
    const scan = (r) => { const s = song.systems[r.y], src = sheetUrl(song, s, store.made), parts = mel ? [[s.top, s.mel], ...(s.perc && s.perc[0] > s.mel ? [s.perc] : [])] : [[s.top, s.bot]], tall = parts.reduce((a, [y0, y1]) => a + y1 - y0, 0) * s.h; return h('div', { class: 'row', style: { '--ar': s.w / tall } }, parts.map(([y0, y1]) => h('div', { class: 'sheet', style: { 'aspect-ratio': `${s.w} / ${s.h * (y1 - y0)}` } }, h('img', { alt: '', 'data-src': src, draggable: 'false', style: { top: `${(-100 * y0) / (y1 - y0)}%` } })))); };
    const inked = (r) => { const face = h('div', { class: 'sheet' }); face.innerHTML = r.svg; return h('div', { class: 'row typed', style: { '--edge': `${Math.round(r.top) - 9}px` } }, h('div', { class: 'nums', 'aria-hidden': 'true' }, r.nums.map(([n, x, who]) => n > 0 && h('span', { style: { left: `${x * 100}%` } }, n, who && h('small', {}, who)))), face); };
    rows.forEach((r, k) => {
      r.el = r.svg ? inked(r) : scan(r); r.hl = h('div', { class: 'hl' }, h('i')); r.el.append(r.hl);
      if (words) { const w = words.row(r); r.strip = w.el; r.el.append(w.el); r.el.style.setProperty('--n', w.n); r.el.classList.add('names'); }
      for (const c of r.cells) {
        const b = h('button', { type: 'button', class: 'cell', 'aria-label': `${c.n}마디`, style: { left: `${c.x0 * 100}%`, width: `${(c.x1 - c.x0) * 100}%` }, onclick: () => popBar(c, k) });
        cells[c.i] = { ...c, row: k, el: b }; r.el.append(b); const q = tl.bars[c.i];
        if (q.fill != null) r.el.append(h('span', { class: 'fi', style: { left: `${T.spotAt(c, q.fill) * 100}%` } }, '필인'));
      }
      r.dims = [h('div', { class: 'dim' }), h('div', { class: 'dim' })]; r.el.append(...r.dims); score.append(r.el); io.observe(r.el);
    });
    score.append(h('div', { class: 'tail' })); fitWords(); paintRange();
  }
  const cueAt = (n) => cue.list.findIndex((s) => n >= s.a && n <= s.b), rowOf = (i) => (cue ? cueAt(played[i]) : cells[i]?.row ?? 0);
  function paintRange() {
    if (cue) { cue.rows.forEach((r, k) => { const s = cue.list[k]; r.classList.toggle('off', !!sel && sel.type !== 'full' && !played.slice(range[0], range[1] + 1).some((n) => n >= s.a && n <= s.b)); }); return; }
    rows.forEach((r) => {
      const inn = r.cells.filter((c) => c.i >= range[0] && c.i <= range[1]), a = inn[0], z = inn.at(-1); r.el.classList.toggle('off', !inn.length); r.el.querySelectorAll('.edge').forEach((x) => x.remove());
      r.dims[0].style.cssText = a ? `left:0;width:${(a === r.cells[0] ? 0 : a.x0) * 100}%` : 'left:0;width:100%'; r.dims[1].style.cssText = z ? `left:${(z === r.cells.at(-1) && z.x1 > 0.93 ? 1 : z.x1) * 100}%;right:0` : 'width:0';
      if (sel?.type === 'full') return;
      if (a?.i === range[0]) r.el.append(h('div', { class: 'edge a', style: { left: `${a.x0 * 100}%` } })); if (z?.i === range[1] && sel?.type !== 'from') r.el.append(h('div', { class: 'edge z', style: { left: `${z.x1 * 100}%` } }));
    });
  }
  /** k번째 단을 맨 위로. 멀리 건너뛸 때는 미끄러지지 않고 바로 간다. */
  function showRow(k, smooth = true) { const r = cue ? cue.rows[k] : rows[k]?.el; if (r) slide(r.offsetTop - (cue ? score.clientHeight * 0.3 : Math.min(EDGE, score.clientHeight - r.offsetHeight)), smooth); }
  /** 좁은 화면에서는 종이 악보가 옆으로도 움직인다. 브라우저의 미끄러지기는 그때 끊기므로, 치는 동안에는 세로로도 직접 조금씩 옮긴다(glide = 갈 곳). 브라우저가 옮기는 중이면 goal = { y: 다 갔을 때의 자리, end }. */
  let glide = null, goal = null; const wide = () => score.scrollWidth > score.clientWidth + 4, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const spotY = () => glide ?? (goal && performance.now() < goal.end ? goal.y : score.scrollTop);      // 옮겨 가는 중에도 다 간 뒤의 자리로 셈한다
  function slide(to, smooth = true) {
    const top = Math.round(Math.max(0, Math.min(score.scrollHeight - score.clientHeight, to))), near = smooth && !calm.matches && Math.abs(top - score.scrollTop) < score.clientHeight * 1.6; if (near && Math.abs(top - spotY()) < 2) return;
    goal = null; glide = near && mode && wide() ? top : null; if (glide != null) return; if (near) goal = { y: top, end: performance.now() + 900 }; score.scrollTo({ top, behavior: near ? 'smooth' : 'auto' });
  }
  /** 지금 맨 위에 보이는 단과 그 안에서의 자리 */
  function topAt() { if (cue || warm) return null; const t = score.scrollTop, k = rows.findIndex((r) => r.el.offsetTop + r.el.offsetHeight > t + 20), r = rows[k]?.el; return r ? { k, i: rows[k].cells[0].i, d: (t - r.offsetTop) / r.offsetHeight } : null; }

  // ── 누른 곳에서부터 시작하기 ──────────────────────────────
  /** 도돌이표로 한 번 더 치는 마디는 몇 번째인지도 말해 준다 */
  const barAt = (i) => { const k = played.slice(0, i).filter((n) => n === played[i]).length; return `${barSay(played[i])}${k ? `(${['두', '세', '네'][k - 1]} 번째)` : ''}`; };
  let popAt = null, shut = null; function closePop() { if (popEl) stage = -1; popEl?.remove(); popAt?.classList.remove('at'); popEl = popAt = null; }
  /** i번째 마디부터 곡 끝까지 이어서 치거나 들려준다. 치거나 듣던 중이면 그 자리로 옮겨 간다. */
  function go(i, listen) {
    closePop(); const keep = listen ? back : null, only = listen && solo, v = back && !listen ? back.speed : speed; if (keep) back = null;      // 완성된 편곡을 듣던 중이면 그 소리 그대로 이어서 들려준다
    select(i ? { type: 'from', i0: i } : { type: 'full' }, false, v); if (keep) back = keep; start(listen, only);
  }
  /** 마디나 큐시트의 줄을 누르면 나오는 메뉴. at: 누른 것, i: 거기서 시작하는 마디, more: 더 넣을 것 */
  function pop(at, title, i, ...more) {
    const again = shut?.at === at && performance.now() - shut.t < 600; shut = null; closePop(); if (again) return; popAt = at; at.classList.add('at');
    popEl = h('div', { class: 'pop', role: 'dialog', 'aria-label': '여기서부터 시작하기' }, h('header', {}, h('b', {}, title), btn(icon('close', 20), closePop, { 'aria-label': '닫기' })),
      btn([icon('play', 24), '여기서부터 시작'], () => go(i, false), { class: 'main' }), btn([icon('sound', 22), '여기서부터 듣기'], () => go(i, true), { class: 'plain' }), more);
    el.append(popEl); const E = el.getBoundingClientRect(), R = at.getBoundingClientRect(), W = popEl.offsetWidth, H = popEl.offsetHeight, x = R.left - E.left + R.width / 2 - W / 2, y0 = R.top - E.top, y1 = y0 + R.height + 6;
    popEl.style.left = `${Math.max(8, Math.min(E.width - W - 8, x))}px`; popEl.style.top = `${Math.max(8, y1 + H < E.height - 8 ? y1 : y0 - H - 6 > 8 ? y0 - H - 6 : Math.min(E.height - H - 8, y0 + 60))}px`;
  }
  function popBar(c, k) {
    const inn = sel.type === 'free' && c.i >= range[0] && c.i <= range[1]; if (inn && range[0] === range[1]) { if (performance.now() - born > 400) release(); return; }      // 한 마디 되풀이는 그 마디를 다시 누르면 풀린다(막 고른 것은 두 번 누른 것으로 보고 둔다)
    const free = (i0, i1) => { const was = sel.type === 'free' ? prior : sel, say = barSay(played[i0], played[i1]); closePop(); select({ type: 'free', i0, i1 }, false); prior = was; born = performance.now(); toast(i0 === i1 ? `${say}만 되풀이해요. 그 마디를 다시 누르면 풀려요.` : `${say}를 되풀이해요. 그 안의 마디를 누르면 바꾸거나 풀 수 있어요.`, 4200); }, z = range[1] >= c.i && !run() ? range[1] : rows[k].cells.at(-1).i, a = range[0] <= c.i && sel.type !== 'full' ? range[0] : rows[k].cells[0].i;
    pop(cells[c.i].el, barAt(c.i), c.i, h('p', {}, '되풀이할 마디'), h('div', {}, btn('여기부터', () => free(c.i, z)), btn('여기까지', () => free(a, c.i)), btn('이 마디만', () => free(c.i, c.i))), inn && btn('되풀이 풀기', release, { class: 'ed' }), btn('리듬 고치기', () => { closePop(); rhythm(c.n); }, { class: 'ed' }));
  }

  /** 직접 고른 되풀이를 풀고, 그 전에 하던 것으로 돌아간다 */
  function release() { const s = prior ?? { type: 'full' }, say = barSay(...range.map((i) => played[i])); closePop(); select(s, false); toast(`${say} 되풀이를 풀었어요. 이제 ${s.type === 'from' ? `${barAt(s.i0)}부터 끝까지` : '처음부터 끝까지'} 쳐요.`, 4200); }

  // ── 칠 곳 정하기 ──────────────────────────────────────────
  /** sel: 처음부터 끝까지(full), 누른 마디부터 끝까지(from), 고른 마디만 되풀이(free) */
  const songV = () => songSpeed(store.stats(id, lvl >= 3), P.auto);
  function label() {
    const u = store.useKit(id), k = warm ? `오늘의 키트 ${u.no} ${u.name}` : `키트 ${u.no} ${u.name}`; if (warm) return k; const [a, b] = range.map((i) => played[i]);
    return `${k} · ${sel.type === 'full' ? `처음부터 끝까지 ${T.mmss(tl.total)}` : sel.type === 'from' ? `${barAt(range[0])}부터 끝까지 ${T.mmss(tl.total - tl.bars[range[0]].t)}` : `${barSay(a, b)}만 되풀이`}`;
  }
  /** v를 안 주면 속도는 그대로 둔다 */
  function select(s, scroll = true, v) {
    if (mode) stop(); sel = s; if (s.type !== 'free') prior = null; graded = null; range = warm || s.type === 'full' ? [0, tl.bars.length - 1] : [s.i0, s.i1 ?? tl.bars.length - 1];
    speed = clampV(v ?? speed); streak = bad = 0; pend = null; sub.textContent = label(); tops(); if (!warm) { paintRange(); if (scroll) showRow(rowOf(range[0])); }
    loadLane(); drawSpeed(); drawPass(); idle();
  }
  /** "처음으로"는 멈춰 있고 처음이 아닌 곳을 골라 두었을 때만 나온다 */
  function tops() { const mid = !mode && !warm && step?.kind !== 'bit' && !!sel && sel.type !== 'full'; el.classList.toggle('mid', mid); topB.hidden = !mid; }      // 도중부터거나 몇 마디만 고른 채 멈춰 있을 때만 "처음으로"가 나온다

  // ── 아래쪽 줄 ─────────────────────────────────────────────
  function drawSpeed(i = range[0]) { const b = tl.bars[i], m = T.tempoAt(song, b.n, 0), v = useBand ? (60 * b.ticks) / T.UNIT[m.u] / b.dur : m.v; vNum.textContent = pct(speed); fill(vTempo, tempoMark(m.u, v * speed)); }      // 반주가 있으면 녹음의 실제 빠르기
  function nudge(d) { const v = clampV(speed + d); if (v === speed) return; speed = v; streak = bad = 0; if (mode) player.setSpeed(v); drawSpeed(); drawPass(); }
  function drawPass() {
    missB.disabled = mode !== 'play'; missB.textContent = pend && !pend.done ? '방금 틀렸어요' : '틀렸어요'; const g = graded && h('span', {}, `맞은 음 ${pct(graded.hr)}, ${lean(graded.ms)}`);
    if (warm) return fill(pass, g || '');
    if (run()) { const n = (cur?.miss.length ?? 0) + (cur?.old ?? 0); return fill(pass, h('b', {}, mode === 'play' ? `틀린 곳 ${n}` : ''), g || h('span', {}, mode === 'play' ? (cur.i > range[0] ? '이어서 끝까지' : '멈추지 말고 끝까지') : mode ? '' : sel.type === 'from' ? `${barAt(range[0])}부터 시작해요` : cue ? '줄을 누르면 거기서부터 시작해요' : '마디를 누르면 거기서부터 시작해요')); }
    fill(pass, h('div', { class: 'three' }, [0, 1, 2].map((k) => h('i', { class: k < streak ? 'ok' : '' }))), mode === 'play' && cur?.cut ? h('span', {}, '이번 번은 세지 않아요') : mode === 'play' && cur?.miss.length ? h('span', {}, '이번엔 틀렸어요') : g || h('span', {}, `연속 ${streak}/3`));
  }
  function drawBeats(b, k) { const n = b.full / b.unit; if (dots.childElementCount !== n) fill(dots, ...Array.from({ length: n }, () => h('i'))); [...dots.children].forEach((x, j) => x.classList.toggle('on', j === k)); }

  // ── 시작과 멈춤 ───────────────────────────────────────────
  let awake = null;                                                    // 치는 동안 화면이 꺼지지 않게(맥과 아이패드용에서만 된다: 주소가 https이거나 localhost일 때)
  const keepOn = async (on) => { try { if (on) { awake ??= await navigator.wakeLock?.request('screen'); if (!mode) keepOn(false); } else { const w = awake; awake = null; await w?.release(); } } catch { awake = null; } };
  /** 리듬 소리를 HPD-20의 진짜 소리로 낸다 */
  function toDevice(x, t, dur) {
    const note = hpd.noteOf(at[T.ROLE_KEYS[x.role]]?.[0]); if (note == null) return false; const v = [0, 48, 82, 112][x.vel]; if (!dur) return hpd.play(note, v, t, 60);
    const n = Math.max(3, Math.round(dur / 75)); for (let k = 0; k < n; k++) hpd.play(note, Math.round(v * (0.4 + (0.6 * k) / n)), t + (dur * k) / n, 50);
  }
  /** listen: 치지 않고 듣기만, only: 멜로디만 듣기 */
  async function start(listen = false, only = false) {
    if (mode) stop(); closePop(); if (!(await player.unlock())) return toast('소리가 켜지지 않았어요. 한 번 더 눌러 주세요.'); if (dead) return; let track = null;
    if (song.tune && (only || tuneOn())) { await Promise.race([openPiano(), new Promise((r) => setTimeout(r, 1500))]); if (dead || mode) return; }      // 피아노가 아직 덜 열렸으면 잠깐만 기다린다
    if (useBand && !only) { const slow = setTimeout(() => toast('반주를 여는 중이에요.'), 500); try { track = await loadBand(player.ctx, store.bandInfo(id)); track.zero = marks[0]; } catch { toast('반주를 열지 못했어요. 반주 없이 시작해요.', 4000); } clearTimeout(slow); if (dead || mode) return; }
    mode = listen ? 'listen' : 'play'; cur = { miss: [], i: range[0], sec: 0 }; hop = null; follow = true; stage = -1; pend = null; hp = 0; lastKey = ''; nowBar = -1; judges = new Map(); graded = null; el.dataset.mode = mode; clearMarks(); lane.marks = []; lane.back = !!hpd.dev && P.judge; if (!panel.hidden) openPanel(false); note(true); const c = only ? { level: 'off', guide: 'off' } : cond(), full = run(); solo = only;
    player.offset = P.offset / 1000; for (const [k, v] of [['click', P.click], ['guide', P.guideVol], ['band', P.bandVol]]) player.setVol(k, (v / 100) ** 1.5); tuneVol();
    player.start({ tl, i0: range[0], i1: range[1], speed, loop: !listen && !full, ...c, track, out: P.hpdOut && hpd.dev && hpd.known && !warm ? toDevice : null, tail: hpd.dev && full ? 0.5 : 0, onPass, onEnd, onStall: () => { stop(); toast('기기가 잠들어서 멈췄어요. 다시 시작해 주세요.', 4000); } });
    fill(playB, icon('stop', 30), h('span', {}, '멈춤')); hearB.hidden = true; bandB.hidden = true; redoB.hidden = warm; tops(); stepAt = performance.now(); if (!warm) showRow(rowOf(range[0])); drawPass(); cancelAnimationFrame(raf); frame(); keepOn(true);
  }
  /** 꾸밈과 필인까지 다 넣은 소리를 악보 빠르기로 들려준다(a~b마디, 없으면 끝까지). 끝나면 하던 단계와 자리로 돌아온다. */
  let back = null;
  function demo(a, b) {
    if (mode) stop(); const was = { lvl, sel, speed }; if (!panel.hidden) openPanel(false); if (lvl < 3) { lvl = 3; build(); renderRows(); fit(); }
    select(a == null ? { type: 'full' } : { type: 'free', i0: played.indexOf(a), i1: played.indexOf(b) }, true, 1); back = was; start(true);
  }
  function goBack() { if (!back) return; const b = back; back = null; if (b.lvl !== lvl) { lvl = b.lvl; build(); renderRows(); fit(); } select(b.sel, true, b.speed); }
  function rest() { mode = null; solo = false; keepOn(false); delete el.dataset.mode; cancelAnimationFrame(raf); raf = 0; fill(playB, icon('play', 30), h('span', {}, '연습')); hearB.hidden = false; bandB.hidden = !marks; redoB.hidden = here.hidden = true; tops(); goal = glide = null; count.className = 'count'; rows.forEach((r) => r.hl.classList.remove('on')); words?.clear(); pads.next([]); cue?.rows.forEach((r) => r.classList.remove('on')); nowRow = -1; dots.replaceChildren(); pend = cur = null; drawPass(); if (!dead) { goBack(); idle(); } }
  function stop() {
    if (!mode) return; const p = player.pos(); if (step) stepLeft -= (performance.now() - stepAt) / 1000;
    if (mode === 'play') keepPart(p); player.halt(); if (player.out) hpd.send({ stop: 1 }); rest();
  }
  /** 치다 만 데까지를 적어 둔다: 멈출 때와 한 마디 뒤로 갈 때. 8초가 안 되면 적지 않고 그 시간을 돌려준다(이어서 치는 것에 보탠다). to: 이 마디 앞까지만 친 것으로 센다 */
  function keepPart(p, to = Infinity) {
    const told = pend && pend.n === p?.n; commit(); if (p?.kind !== 'pass' || told) return cur.sec;      // told: 한 번이 끝나기 바로 앞이라 벌써 다 적었다
    const i0 = run() ? cur.i : range[0], i1 = Math.max(i0, Math.min(p.i, to)), sec = cur.sec + Math.max(0, p.sec - tl.bars[cur.i].t) / speed; if (sec < 8) return sec;
    const r = run() ? grade(player.n, p.sec) : null, bars = [...new Set([...(run() ? cur.miss : []), ...(r?.miss ?? [])])]; if (r) { graded = r; r.miss.forEach((n) => markBar(n)); } save(warm ? 'warm' : 'part', { sec, ok: run() && !bars.length, miss: bars, i0, i1, r }); return 0;
  }
  /** r: HPD-20으로 확인한 결과(없으면 null) */
  function save(kind, { sec, ok, miss: m, done, v = speed, i0 = range[0], i1 = range[1], w = used, r }) { store.add({ kind, song: id, a: played[i0], b: played[i1], i0, i1, v, ok, sec: Math.min(7200, sec), w: [...w].join('') + (r ? 'm' : ''), ...(m?.length ? { miss: [...new Set(m)] } : {}), ...(done != null ? { done } : {}), ...(r ? { hr: r.hr, ms: r.ms, sd: r.sd } : {}) }); }
  function commit() { if (!pend || pend.done) return; settle(); pend.done = true; save(warm ? 'warm' : 'pass', pend.log); }

  // ── HPD-20으로 친 것 확인하기 ─────────────────────────────
  const grade = (n, until) => { const r = judges.get(n)?.result(tl.bars, until); return r?.on ? r : null; };
  function strike(e) {
    const role = e.pad == null ? null : kit.pads[e.pad]?.[1] || ''; if (e.pad) pads.tap(e.pad);
    if (mode !== 'play' || !P.judge) return; const w = player.where(e.at - P.tapLag); if (!w) return;
    let j = judges.get(w.n); if (!j) { j = new Judge(tl.hits.filter((x) => x.i >= (w.n === player.n ? cur.i : range[0]) && x.i <= range[1]), w.speed, hpd.noteOf('DB') == null ? 'A' : ''); judges.set(w.n, j); judges.delete(w.n - 3); } j.speed = w.speed;
    const r = j.strike(w.rel, role, e.note); if (r.kind === 'skip') return; const b = tl.bars[range[0]], p = T.locate(tl, Math.max(b.t, w.rel)); lane.mark(p.g, r.kind === 'ok' || r.kind === 'off' ? r.e.key : role || r.e?.key || roles.at(-1), r.kind === 'pad' ? 'bad' : r.kind, e.pad);
  }
  /** 마지막 음까지 다 들은 뒤 한 번 더 센다. 처음 셈과 달라졌으면 연속 횟수와 속도를 되돌린다. */
  function settle() {
    if (!pend || pend.done || pend.settled || !pend.log.r) return; pend.settled = true; const r = grade(pend.n); if (!r) return; pend.log.r = graded = r; pend.log.miss = [...new Set([...pend.log.miss, ...(r.ok ? [] : r.miss)])]; for (const n of pend.log.miss) markBar(n); if (pend.log.ok && !r.ok) spoil(); drawPass();
  }
  /** 방금 깨끗하다고 센 것을 틀린 것으로 바꾼다 */
  function spoil() { const b = pend.before; pend.log.ok = false; streak = 0; bad = b.bad + 1; let v = b.speed; if (P.auto && bad >= 2 && v > 0.4) { bad = 0; v = clampV(v - 0.05); } if (v !== speed) { speed = v; if (!pend.done && player.pos()?.kind === 'count') { player.recount(v); toast(`${pct(v)}로 다시 셀게요`); } } drawSpeed(); drawPass(); }

  /** 한 번 다 쳤을 때(끝나기 0.2초 전에 불린다). 다음 번 속도를 정해 돌려준다. */
  function onPass({ n, sec }) {
    if (mode === 'listen' || run()) return {};
    commit(); const ends = () => step && stepLeft - (performance.now() - stepAt) / 1000 <= 8;
    if (cur.cut) {      // 한 마디 뒤로 갔던 번은 깨끗하게 친 것으로도 틀린 것으로도 세지 않고 시간만 적는다
      const all = sec + cur.sec, few = all < 8; if (!few) save('part', { sec: all, ok: false }); pend = { n, done: true, log: {} }; graded = null; cur = { miss: [], i: range[0], sec: few ? all : 0 }; note(true); queueMicrotask(drawPass); return { speed, stop: ends() };
    }
    const r = grade(n, player.where(epoch())?.rel), ok = !cur.miss.length && (!r || r.ok), before = { speed, streak, bad }; let say = '';
    if (!warm) {
      if (ok) { streak++; bad = 0; if (streak >= 3) { streak = 0; if (P.auto && speed < 1) { speed = clampV(speed + 0.05); say = `3번 연속 깨끗해서 ${pct(speed)}로 올렸어요`; } else if (speed >= 1) say = '악보 빠르기로 3번 연속 깨끗해요!'; } }
      else { streak = 0; bad++; if (P.auto && bad >= 2 && speed > 0.4) { bad = 0; speed = clampV(speed - 0.05); say = `조금 어려워 보여서 ${pct(speed)}로 내렸어요`; } }
    }
    pend = { n, done: false, before, log: { sec: sec + cur.sec, ok, miss: [...cur.miss, ...(r && !r.ok ? r.miss : [])], v: before.speed, w: used, r } }; graded = r; cur = { miss: [], i: range[0], sec: 0 }; note(true); const over = ends();
    queueMicrotask(() => { if (say && !over) toast(say); drawSpeed(); drawPass(); }); return { speed, stop: over };
  }
  async function onEnd() {
    const was = mode, c = cur, v = speed, w = used, r = was === 'play' && run() ? grade(player.n) : null; if (was === 'listen') return rest(); if (step && run()) stepLeft -= (performance.now() - stepAt) / 1000; commit(); rest(); graded = r;
    if (run()) {
      const bars = [...new Set([...c.miss, ...(r?.miss ?? [])])], where = bars.length ? `${spans(bars)}마디` : ''; for (const n of bars) markBar(n);
      if (c.i) { const more = sel.type === 'full' ? ' 뒤로 갔던 번이라 "처음부터 끝까지"로는 세지 않아요.' : ''; save('pass', { sec: c.sec + (tl.total - tl.bars[c.i].t) / v, ok: !bars.length, miss: bars, v, i0: c.i, w, r }); toast(`${where ? `끝까지 갔어요. 틀린 곳: ${where}.` : '끝까지 쳤어요!'}${more}`, more ? 6000 : 4000);      // 중간부터 쳤거나 한 마디 뒤로 갔던 것
        if (step && stepLeft > 8) return select(first, true, speed); }
      else { const a = await ask('끝까지 쳤나요?', h('div', {}, r && h('p', { class: 'grade' }, h('b', {}, `맞은 음 ${pct(r.hr)}`), ` · ${lean(r.ms)}`), h('p', {}, where ? `${r ? '틀린' : '틀렸다고 표시한'} 곳: ${where}` : r ? '틀린 곳이 없어요.' : '틀렸다고 표시한 곳은 없어요.')), [['중간에 놓쳤어요', 'no'], ['끝까지 쳤어요', 'yes', true]]); const done = a === 'yes', from = store.lvl(id);
      save('full', { sec: c.sec + tl.total / v, ok: done && !bars.length, miss: bars, done, v, w, r }); const now = store.lvl(id), next = !step && done && P.auto && v <= 1 ? clampV(songV()) : v, more = next === v ? '' : ` 다음 번은 ${pct(next)}로 ${next > v ? '올려' : '내려'} 둘게요.`; speed = next; drawSpeed();
      if (now > from) toast(`${now}단계 "${LEVELS[now].name}"까지 마쳤어요!${now < 5 ? ` 다음은 "${LEVELS[now + 1].name}"예요.` : ' 무대에 설 준비가 됐어요.'}${more}`, 5000); else if (done) toast(`${v < 0.95 ? '끝까지 쳤어요!' : bars.length > 5 && lvl >= 3 ? '악보 빠르기로 끝까지 쳤어요. 틀린 곳을 5마디 아래로 줄이면 이 단계를 마쳐요.' : '악보 빠르기로 끝까지 쳤어요!'}${more}`, 4000); }
    }
    if (step) return finishStep(false); drawPass();
  }
  let left = false; function finishStep(skip) { if (left) return; left = true; if (skip) stop(); nav.next(skip); }

  /** 틀렸다고 누르기. 치는 중이면 지금 마디, 다음 번을 세는 중이면 방금 친 것. */
  function miss() {
    if (mode !== 'play') return; const p = player.pos(); if (!p) return;
    if (p.kind === 'count' || (pend && !pend.done)) { if (pend && !pend.done && pend.log.ok) spoil(); return; }
    const q = T.locate(tl, Math.max(tl.bars[cur.i].t, p.sec - 0.7 * speed)), n = tl.bars[q.i].n; if (!cur.miss.includes(n) || run()) cur.miss.push(n);
    markBar(n, q.i); missB.animate([{ transform: 'scale(.94)' }, { transform: 'none' }], 140); drawPass();
  }
  function markBar(n, i = tl.bars.findIndex((b) => b.n === n && b.i >= range[0] && b.i <= range[1])) { if (cue) { cue.rows[cueAt(n)]?.classList.add('wrong'); return; } const c = cells[i]; if (c) rows[c.row].el.append(h('div', { class: 'bad', style: { left: `${c.x0 * 100}%`, width: `${(c.x1 - c.x0) * 100}%` } })); }
  const clearMarks = () => { score.querySelectorAll('.bad').forEach((x) => x.remove()); cue?.rows.forEach((r) => r.classList.remove('wrong')); };

  // ── 화면 움직이기 ─────────────────────────────────────────
  function idle() { if (!lane.W || dead) return; lane.draw(tl.bars[range[0]].g, false); }
  function light(p, count = false) {
    const { i } = p, k = count ? 0 : p.k, b = tl.bars[i]; if (warm) { score.querySelectorAll('li[data-a]').forEach((x) => { const a = +x.dataset.a; x.classList.toggle('on', b.n >= a && b.n < a + 4); }); return; }
    if (cue) { const q = cueAt(b.n), s = cue.list[q], r = cue.rows[q], came = q !== nowRow; if (came) { cue.rows[nowRow]?.classList.remove('on'); nowRow = q; r?.classList.add('on'); } if (!follow) wander(r); else if (!popEl && (came || stage < 0)) { stage = 0; showRow(q); } if (r) r.style.setProperty('--p', Math.min(1, (b.n - s.a + k / b.ticks) / (s.b - s.a + 1)).toFixed(3)); return; }
    const c = cells[i]; if (!c) return; const r = rows[c.row], came = c.row !== nowRow; if (came) { rows[nowRow]?.hl.classList.remove('on'); nowRow = c.row; r.hl.classList.add('on'); }
    r.hl.style.left = `${c.x0 * 100}%`; r.hl.style.width = `${(c.x1 - c.x0) * 100}%`; r.hl.firstChild.style.transform = `scaleX(${Math.min(1, k / b.ticks)})`; words?.at(r, c, k, count ? null : b.g + k);
    const z = Math.min(r.cells.at(-1).i, range[1]), end = tl.bars[z].t + tl.bars[z].dur, nx = count || z >= range[1] ? null : rows[c.row + 1], left = count ? Infinity : (end - p.sec) / p.speed; if (words) relay(nx, left, p.speed);      // nx: 이어서 갈 다음 단, left: 그때까지 몇 초
    if (!follow) wander(r.el, r.low ?? r.strip?.offsetTop); else if (!popEl) chase(r, came, nx, left, end, p.speed);
    if (follow && wide()) { const x = r.el.offsetLeft + ((c.x0 + c.x1) / 2) * r.el.offsetWidth - score.clientWidth / 2; if (Math.abs(score.scrollLeft - x) > 40) score.scrollLeft += (x - score.scrollLeft) * 0.12; }
    if (glide != null) { const d = glide - score.scrollTop; if (Math.abs(d) < 2) { score.scrollTop = glide; glide = null; } else score.scrollTop += Math.sign(d) * Math.max(1, Math.abs(d) * 0.18); }
  }
  /** 치는 동안 화면이 바뀔 때마다 악보를 따라 내린다(언제 어디까지인지는 follow.js). came: 이 단에 막 들어왔는지, nx: 이어서 갈 다음 단, left: 그때까지 몇 초, end: 이 단이 끝나는 때(곡의 초). stage: -1 처음부터 다시 봄, 0 단에 막 들어옴, 1 다음 단이 아직 덜 보임, 2 할 일이 끝남 */
  function chase(r, came, nx, left, end, v) {
    if (came || stage < 0) { stage = 0; const y = spotY(), t = r.el.offsetTop; if (t < y - 2 || t + r.el.offsetHeight > y + score.clientHeight + 2) showRow(nowRow); }
    if (!nx || stage === 2) return; const now = due((end - tl.bars[Math.max(r.cells[0].i, range[0])].t) / v, left, stage); if (!now) return;
    const y = spotY(), to = ahead({ y, H: score.clientHeight, now: { top: r.el.offsetTop, low: r.low ?? 0, strip: r.strip?.offsetTop ?? r.el.offsetHeight }, next: { top: nx.el.offsetTop, h: nx.el.offsetHeight }, last: now === 2 }); stage = to.done ? 2 : 1; if (to.y > y) slide(to.y);
  }
  /** 단이 바뀌기 조금 전부터 다음 단의 세로선이 미리 들어온다 */
  function relay(nx, left, v) { if (!nx || left > 1.1) return words.relay(null); const c = nx.cells[0], b = tl.bars[c.i], u = Math.min(b.unit, b.ticks - 1); words.relay(nx, left, c, ((T.spotAt(c, u) - T.spotAt(c, 0)) * v) / Math.max(0.05, b.T[u])); }
  /** 악보를 손으로 넘겨 본 동안: 치는 단(e)이 안 보이면 돌아가는 단추를 보여 주고, 다시 보인 채로 잠깐 지나면 저절로 따라간다. from: 그 단에서 꼭 보여야 하는 것(맨 아래 오선과 칠 글자)이 시작하는 높이 */
  function wander(e, from = 0) { if (!e) return; const y = score.scrollTop, H = score.clientHeight, t = e.offsetTop + from, h = e.offsetHeight - from, ok = Math.min(y + H, t + h) - Math.max(y, t) >= Math.min(h, H) * 0.9; here.hidden = ok; if (ok && performance.now() - touched > 1500) { follow = true; stage = -1; } }
  const astray = () => { if (!mode || warm) return; follow = false; goal = glide = null; touched = performance.now(); };

  // ── 한 마디 뒤로 ──────────────────────────────────────────
  /** 치거나 듣는 중에 한 마디 뒤로(-1)나 앞으로(1). 멈추거나 세지 않고 바로 그 마디부터 이어진다. 잇달아 누르면 그만큼 더 간다(hop: 방금 간 마디).
   *  되풀이 중에는 고른 마디 안에서만 움직이고, 다음 번을 세는 중이면 방금 친 것은 그중 마지막 마디다. 맨 처음 세는 중이면 그 마디부터 다시 센다.
   *  고른 범위는 그대로 두되, 끝까지 이어서 치던 중에 그 앞으로 가면 범위도 거기까지 넓어진다. */
  function skip(by) {
    const p = mode && !warm && player.pos(); if (!p) return; const now = performance.now(), on = run(), lo = on ? 0 : range[0], hi = range[1], wait = p.kind === 'count', first = wait && !player.n;
    let i = (hop && now - hop.t < 1200 ? hop.i : wait && !first ? (by < 0 ? hi + 1 : lo - 1) : p.i) + by; if (i > hi) return; i = Math.max(lo, i); closePop(); hop = { i, t: now };
    if (mode === 'play') { const old = on ? (cur.old ?? 0) + cur.miss.length : 0, sec = keepPart(p, i); cur = { miss: [], i, sec, old, cut: !on && i > lo }; if (!on && !first) streak = 0; }      // cut: 되풀이의 처음부터가 아니라서 세지 않을 번
    if (i < range[0]) { sel = i ? { type: 'from', i0: i } : { type: 'full' }; range = [i, hi]; sub.textContent = label(); tops(); paintRange(); loadLane(); }
    lane.marks = lane.marks.filter((m) => m.g < tl.bars[i].g); if (player.out) hpd.send({ stop: 1 }); player.jump(i, { count: first, i0: range[0], beat: mode === 'play' }); words?.clear(); hp = hitAt(i); nowBar = -1; follow = true; stage = -1; here.hidden = true; drawSpeed(i); drawPass();
  }
  /** i번째 마디부터 칠 첫 음이 몇 번째인지 */
  const hitAt = (i) => { const k = lane.hits.findIndex((x) => x.i >= i); return k < 0 ? lane.hits.length : k; };
  function frame() {
    if (dead) return; raf = requestAnimationFrame(frame); const p = player.pos(); if (!p) return;
    const key = `${p.kind}${p.kind === 'count' ? p.key : p.n}`;
    if (p.kind === 'count') { if (key !== lastKey) { if (lastKey.startsWith('pass')) { clearMarks(); words?.clear(); if (!warm && !run() && follow && !popEl) showRow(rowOf(range[0])); countAt = performance.now(); } count.textContent = p.num; count.className = 'count on'; count.animate([{ transform: 'translate(-50%,-50%) scale(1.12)' }, { transform: 'translate(-50%,-50%) scale(1)' }], 160); hp = hitAt(p.i); } if (pend?.log.r && performance.now() - countAt > 300) settle(); light(p, true); drawBeats(tl.bars[p.i], p.beat); }
    else { if (!lastKey.startsWith('pass')) { count.className = 'count'; commit(); pend = null; if (!run()) lane.marks = lane.marks.slice(-3); drawPass(); drawSpeed(); } light(p); const b = tl.bars[p.i]; if (p.i !== nowBar) { if (b.mark !== tl.bars[nowBar]?.mark) drawSpeed(p.i); nowBar = p.i; } drawBeats(b, Math.floor((p.k + b.lead) / b.unit)); }
    lastKey = key; if (laneOn()) lane.draw(p.g, true);
    if (p.kind === 'pass') while (hp < lane.hits.length && lane.hits[hp].g <= p.g) hit(lane.hits[hp++], p.speed); ready(p);
    if (strip) { const s = Math.max(0, stepLeft - (performance.now() - stepAt) / 1000); const last = step.sec && s <= 8, el = strip.querySelector('time'); el.classList.toggle('left', !last); el.textContent = last ? '이번까지만' : T.mmss(step.sec ? s : p.kind === 'pass' ? p.left : tl.total / speed); }
  }
  let countAt = 0;
  /** 음 하나를 칠 때 그 패드에 불 켜기 */
  function hit(x, v) { for (const id of hands.get(x)?.pads ?? []) pads.flash(id, T.ROLE_KEYS[x.role], x.vel, x.rollSec ? (x.rollSec / v) * 1000 : 170); }
  /** 다음에 칠 패드와 손을 미리 보여 준다. 오래 쉴 때는 치기 1.6초 전부터. */
  function ready(p) {
    const l = lane.hits, x = l[hp]; if (!x) return pads.next([]); const wait = p.kind === 'count' ? p.left + (x.t - tl.bars[p.i].t) / p.speed : (x.t - p.sec) / p.speed; if (wait > 1.6) return pads.next([]);
    const ids = [], by = {}; for (let j = hp; j < l.length && l[j].g === x.g; j++) { const z = hands.get(l[j]); if (!z?.by) continue; ids.push(...z.pads); for (const s of z.by === 'B' ? 'LR' : z.by) by[s] = T.ROLE_KEYS[l[j].role]; } pads.next(ids, by);
  }

  // ── 설정 창 ───────────────────────────────────────────────
  function rebuild() { const was = [...range], seen = topAt(); build(); if (!warm) renderRows(); range = [Math.min(was[0], tl.bars.length - 1), Math.min(was[1], tl.bars.length - 1)]; loadLane(); if (!warm) paintRange(); sub.textContent = label(); drawSpeed(); fit(); if (seen) showRow(rowOf(seen.i), false); idle(); }
  async function rhythm(n) { if (mode) stop(); const changed = await editRhythm({ store, player, song, raw: store.base(id), n, kit }); if (changed) { rebuild(); if (!panel.hidden) openPanel(true); } }
  const openPanel = panelOf({
    store, player, panel, el, id, warm, views: VIEWS, viewMode, setView, viewShown: () => view.offsetParent !== null, rhythm, rebuild, note, fit, demo, tuneOn, setTune, tuneVol, useBand: () => useBand, solo: () => start(true, true), get song() { return song; }, get kit() { return kit; }, get roles() { return roles; }, get mode() { return mode; }, get lvl() { return lvl; }, get tl() { return tl; }, laneOn,
    halt: () => { if (mode) stop(); }, setLane: (v) => { if (lvl === 5) over.lane = v; else store.pref('lane', v); el.classList.toggle('nolane', !laneOn()); note(); fit(); }, cond,
  });

  // ── 크기, 열고 닫기 ───────────────────────────────────────
  /** 악보가 보이는 너비와 글자 줄 한 줄의 높이. 화면에 붙기 전에는 창 크기로 어림하고, 붙은 뒤에 다르면 fit()이 다시 그린다. */
  const wideOf = () => Math.min(score.clientWidth || innerWidth, 1424), lineOf = () => Math.max(20, Math.min(28, Math.round(Math.min(wideOf(), 1400) / 50))), tallOf = () => score.clientHeight || innerHeight - 374, inkNow = () => ({ ...inkSize(wideOf() - 24, tallOf(), lineOf(), words?.lines.filter(([p]) => p).length ?? 0, typed?.tall), guess: !score.clientHeight });      // D-BEAM 줄은 칠 것이 있는 단에만 생기므로 빼고 센다
  const fitWords = (line = parseFloat(score.style.getPropertyValue('--ln')) || 24) => { if (score.clientWidth) words?.fit((r) => r.el.offsetWidth, line); };
  let spot = null; score.addEventListener('scroll', () => { spot = topAt(); }, { passive: true });      // 마지막으로 보던 곳. 기기를 돌리면 단 높이가 먼저 바뀌므로 미리 적어 둔다.
  function fit() {
    if (dead) return; const line = lineOf(); el.style.setProperty('--sh', `${Math.max(120, score.clientHeight - 14)}px`); score.style.setProperty('--ln', `${line}px`);
    if (ink) { if (stale(ink, inkNow(), score.clientHeight)) { const was = spot, i = nowRow < 0 ? -1 : nowBar; renderRows(); if (was) spot = { ...was, k: rowOf(was.i) }; if (mode && i >= 0) { nowRow = rowOf(i); rows[nowRow]?.hl.classList.add('on'); } } }      // 새로 친 악보는 너비가 바뀌면 줄을 다시 나눈다
    fitWords(line); lane.size(); if (!mode) idle();
    if (mode && !popEl && follow) { showRow(nowRow < 0 ? rowOf(range[0]) : nowRow, false); stage = -1; } else if (spot && rows[spot.k]) { const r = rows[spot.k].el; score.scrollTop = r.offsetTop + spot.d * r.offsetHeight; }      // 단 높이가 달라져도 보던 곳 그대로
  }
  let oldMode = viewMode(); const ro = new ResizeObserver(() => { fit(); const m = viewMode(); if (!warm && m !== oldMode) { oldMode = m; if (!mode) { const i = spot?.i; renderRows(); showRow(rowOf(i ?? range[0]), false); } } });
  function key(e) {
    if (e.target.closest?.('input,select,textarea,dialog,.panel') || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (popEl && (e.code === 'Space' || (e.key === 'Enter' && !popEl.contains(e.target)))) { e.preventDefault(); if (!e.repeat) popEl.querySelector('.main').click(); return; }
    if (e.code === 'Space') { e.preventDefault(); if (e.repeat) return; mode ? stop() : start(); } else if (e.key === 'x' || e.key === 'X' || e.key === 'ㅌ' || e.key === 'Enter') { if (mode === 'play') { e.preventDefault(); miss(); } } else if (e.key === 'ArrowUp') { e.preventDefault(); nudge(0.05); } else if (e.key === 'ArrowDown') { e.preventDefault(); nudge(-0.05); } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && mode && !warm) { e.preventDefault(); skip(e.key === 'ArrowLeft' ? -1 : 1); } else if (e.key === 'Escape') { closePop(); if (!panel.hidden) openPanel(false); }
  }
  const theme = () => { lane.theme(); idle(); }, offs = []; let linked = null; const toKit = () => { hpd.use(store.useKit(id).no); lane.back = !!hpd.dev && P.judge; if (!mode) idle(); if (P.autoKit && hpd.dev && hpd.dev !== linked) hpd.toKit(store.useKit(id).no); linked = hpd.dev; };      // 새로 이어졌을 때만 바꾼다(그 뒤에 손으로 바꾼 키트는 그대로 둔다)
  build(); renderRows(); select(step?.kind === 'bit' ? { type: 'free', i0: step.i0, i1: step.i1 } : { type: 'full' }, false, step?.v ?? (warm ? 1 : songV())); first = sel;

  return {
    el, start, stop, get mode() { return mode; },
    mounted() { el.addEventListener('pointerdown', (e) => { shut = null; if (popEl && !popEl.contains(e.target)) { shut = { at: popAt, t: performance.now() }; closePop(); } }, true); score.addEventListener('wheel', closePop, { passive: true }); for (const ev of ['wheel', 'touchmove', 'pointercancel']) score.addEventListener(ev, astray, { passive: true }); ro.observe(score); ro.observe(cv); addEventListener('keydown', key); document.addEventListener('pp-theme', theme); offs.push(hpd.hear(strike), hpd.on(toKit)); toKit(); fit(); if (!warm) showRow(rowOf(range[0]), false); if (song.tune) openPiano(); keepSheets(song, store.made); },
    destroy() { back = null; stop(); dead = true; left = true; offs.forEach((f) => f()); cancelAnimationFrame(raf); io?.disconnect(); ro.disconnect(); removeEventListener('keydown', key); document.removeEventListener('pp-theme', theme); },
  };
}
