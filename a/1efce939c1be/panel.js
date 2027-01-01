// 연습 화면의 설정 창: 소리 · 반주 · 이 곡 · 키트 · 리듬
import { h, icon, btn, seg, toggle, slider, toast, ask, fill } from './dom.js';
import * as T from './timeline.js';
import { padMap, ALL_IDS, padName } from './pads.js';
import { hpd } from './hpd.js';
import { source } from './source.js';
import { mini, fillBar, spans, barSay } from './cue.js';
import { hasDeco, hasFills } from './plan.js';
import { tempoMark } from './practice.js';
import { alignBand } from './align.js';
import { learnPads } from './link.js';

export function panelOf(c) {
  const { store, player, panel, el, id, warm } = c, P = store.prefs; let tab = 'sound';
  const live = () => { if (c.mode) { const q = c.cond(); player.setLevel(q.level); if (c.mode === 'play') player.guide = q.guide; c.note(); } };      // 치는 도중에 바꾼 것을 바로 들려준다

  function open(on = panel.hidden, go) {
    if (go) tab = go; panel.hidden = !on; el.classList.toggle('open', on); if (!on) return; const tabs = [['sound', '소리'], ...(warm ? [] : [['band', '반주'], ['song', '이 곡'], ['kit', '키트'], ['rhythm', '리듬']])];
    const body = h('div', { class: 'pbody' }), show = () => fill(body, ...{ sound, band, song: about, kit: kitTab, rhythm: rhythmTab }[tab]().flat(3).filter(Boolean)); if (!tabs.some(([k]) => k === tab)) tab = 'sound';
    fill(panel, h('header', {}, warm ? h('b', {}, '소리') : seg(tabs, tab, (k) => { tab = k; show(); body.scrollTop = 0; }, '설정 종류'), btn(icon('close'), () => open(false), { class: 'iconb', 'aria-label': '닫기' })), body); show();

    function sound() {
      return [!warm && !c.viewShown() && [h('h3', {}, '악보 보기'), seg(c.views, c.viewMode(), c.setView, '악보 보기')],
        c.lvl >= 4 && h('p', { class: 'hint' }, `지금은 ${c.lvl}단계라서 메트로놈과 리듬 소리가 꺼져요. 두 가지는 1~3단계와 "듣기"에서 나요.`),
        h('h3', {}, '메트로놈'), seg([['off', '끔'], ['big', '큰 박만'], ['beat', '박마다'], ['sub', '잘게']], P.level, (v) => { store.pref('level', v); live(); }, '메트로놈 간격'), slider('크기', P.click, (v) => { store.pref('click', v); player.setVol('click', (v / 100) ** 1.5); }),
        h('h3', {}, '리듬 소리'), h('p', {}, '칠 리듬을 미리 만든 소리로 들려줘요. "번갈아"는 한 번은 들려주고 한 번은 꺼요.'), seg([['on', '켬'], ['alt', '번갈아'], ['off', '끔']], P.guide, (v) => { store.pref('guide', v); live(); }, '리듬 소리'), slider('크기', P.guideVol, (v) => { store.pref('guideVol', v); player.setVol('guide', (v / 100) ** 1.5); }),
        c.song.tune && [h('h3', {}, '멜로디'), h('p', {}, '노래 가락을 피아노 소리로 들려줘요. 합창이 쉬는 곳에서는 피아노 가락이 나와요.'), h('div', { class: 'tunesw' }, toggle(c.useBand() ? '반주 녹음과 같이 듣기' : '멜로디 같이 듣기', c.tuneOn(), c.setTune)), slider('크기', P.tuneVol, (v) => { store.pref('tuneVol', v); c.tuneVol(); }), btn([icon('note', 22), '멜로디만 들어 보기'], c.solo, { class: 'plain' })],
        h('h3', {}, '연습 방식'), !warm && toggle('속도 자동 조절', P.auto, (v) => store.pref('auto', v), '끝까지 쳐서 틀린 곳이 5마디 이하면 다음 번은 5% 올리고, 10마디가 넘으면 5% 내려요. 마디를 되풀이할 때는 3번 연속 깨끗하면 올리고, 2번 연속 틀리면 내려요.'), !warm && toggle('느려지는 곳과 늘임표 살리기', P.flex, (v) => { store.pref('flex', v); c.halt(); c.rebuild(); }, '끄면 처음부터 끝까지 일정한 박자로 가요.'), !warm && toggle('악보 밑에 칠 소리 적기', P.names, (v) => { store.pref('names', v); c.halt(); c.rebuild(); }, `음표 바로 밑에 ${c.roles.slice(-3).map((r) => c.kit.names[r][0]).join(', ')}처럼 적어요. 글자의 높이가 패드 자리예요.`), toggle('오른손 왼손 보이기', P.hands, (v) => { store.pref('hands', v); c.halt(); c.rebuild(); }, '글자 네모의 왼쪽이 뾰족하면 왼손, 오른쪽이 뾰족하면 오른손이에요. 편한 손을 골라 둔 거라, 다른 손으로 쳐도 틀린 게 아니에요.'), toggle('리듬 줄 보이기', c.laneOn(), c.setLane, c.lvl === 5 ? '5단계는 리듬 줄을 끄고 치는 단계예요.' : null),
        hpd.dev && [h('h3', {}, 'HPD-20'), toggle('친 것 확인하기', P.judge, (v) => store.pref('judge', v), '맞게 쳤는지, 빠르거나 늦은지 알려 줘요.'), toggle('곡에 맞는 키트로 바꾸기', P.autoKit, (v) => store.pref('autoKit', v), '곡을 열면 HPD-20의 키트가 저절로 바뀌어요.'), !warm && toggle('리듬 소리를 HPD-20으로 내기', P.hpdOut, (v) => { if (v && !hpd.known) toast('이 키트의 패드 자리를 먼저 알려 주세요. 그때까지는 사이트 소리로 나요.', 3600); store.pref('hpdOut', v); }, '"듣기"와 리듬 소리가 진짜 악기 소리로 나요.'), h('p', {}, hpd.known ? `${store.useKit(id).no}번 키트의 패드 자리를 알고 있어요.` : `${store.useKit(id).no}번 키트는 패드 자리를 몰라서 박자만 확인해요.`), btn(hpd.known ? '패드 자리 다시 알려 주기' : '패드 자리 알려 주기', async () => { c.halt(); await learnPads(store, store.useKit(id)); if (!panel.hidden) open(true); }, { class: 'plain' })],
        h('h3', {}, '화면과 소리 맞추기'), h('p', {}, '노란 선이 소리보다 먼저 가면 올리고, 늦게 가면 내려 주세요. 블루투스로 들으면 소리가 0.2초쯤 늦을 수 있어요.'), slider('화면 늦추기', P.offset, (v) => { store.pref('offset', v); player.offset = v / 1000; }, { min: -200, max: 400, step: 10, fmt: (v) => (v ? `${(v / 1000).toFixed(2)}초` : '맞춤 안 함') })];
    }

    function band() {
      const info = store.bandInfo(id), ok = !!store.bandMarks(id), pick = (label, cls = 'main') => h('label', { class: `${cls} filein` }, label, h('input', { type: 'file', accept: 'audio/*,video/mp4,video/quicktime,.m4a,.mp3,.wav,.aac', onchange: put }));
      async function put(e) {
        const f = e.target.files[0]; e.target.value = ''; if (!f) return; c.halt(); toast('녹음을 넣고 있어요.', 60000);
        try { await store.putBand(id, f); toast('녹음을 넣었어요. 이제 마디를 맞춰 주세요.'); c.rebuild(); show(); } catch (x) { toast(x.message, 5000); }
      }
      const fix = async () => { c.halt(); if (await alignBand({ store, player, id })) { store.pref('band', true); c.rebuild(); toast('맞췄어요. 이제 반주와 같이 칠 수 있어요.', 3600); } show(); };
      const follow = () => [toggle('반주에 맞춰 하기', P.band, (v) => { store.pref('band', v); c.halt(); c.rebuild(); }), slider('반주 크기', P.bandVol, (v) => { store.pref('bandVol', v); player.setVol('band', (v / 100) ** 1.5); }), h('p', {}, '메트로놈을 끄면 실제 공연과 더 비슷해요.')];
      if (source.alone) return [h('h3', {}, '피아노 반주'), ok ? follow() : h('p', {}, '반주 녹음은 맥에서 넣고 마디를 맞춰요. 그다음 맥에서 아이패드용을 다시 올리면, 여기서도 반주에 맞춰 연습할 수 있어요.')];
      if (!info) return [h('h3', {}, '피아노 반주'), h('p', {}, '반주자님께 받은 피아노 녹음을 넣으면, 반주에 맞춰 연습할 수 있어요. 반주가 느려지면 리듬 줄도 같이 느려져요.'), h('p', {}, '휴대폰으로 녹음한 파일이면 돼요. 녹음은 맥의 이 사이트 폴더에 저장되고, "아이패드용 올리기"를 하면 비밀번호로 잠긴 채 함께 올라가요.'), pick('녹음 파일 넣기')];
      return [h('h3', {}, '피아노 반주'), ok ? follow() : h('p', {}, '녹음은 넣었어요. 녹음을 들으면서 마디 첫 박마다 한 번씩 눌러 주면 끝나요. 한 곡에 한 번만 하면 돼요.'),
        btn(ok ? '마디 다시 맞추기' : '마디 맞추기', fix, { class: ok ? 'plain' : 'main' }), pick('다른 녹음으로 바꾸기', 'plain'), btn('녹음 빼기', async () => { if ((await ask('이 곡의 반주 녹음을 뺄까요?', h('p', {}, '뺀 파일은 records 폴더의 "반주 / 지운 반주"에 남아 있어요.'), [['그대로 두기', 'no'], ['빼기', 'yes', true]])) !== 'yes') return; c.halt(); await store.dropBand(id); c.rebuild(); show(); }, { class: 'plain' })];
    }

    /** 편곡 고르기: 소리를 나눠 칠지 악보 그대로 칠지, 필인을 넣을지 */
    function arrange() {
      const { song } = c, raw = store.by[id], a = store.arr(id); if (!raw.plain && !hasFills(raw)) return [];
      const put = (x) => { c.halt(); store.set(`arr:${id}`, { ...store.arr(id), ...x }); c.rebuild(); show(); };
      const row = ({ a: p, b: q, k, why }) => h('li', {}, btn([h('span', {}, Array.from({ length: q - p + 1 }, (_, i) => mini(song, fillBar(song, p + i), c.kit))), h('span', {}, h('b', {}, `${barSay(p, q)}${k ? ` ${k / T.TPQ + 1}박부터` : ''}`), h('small', {}, why)), icon('sound', 22)], () => c.demo(Math.max(song.first, p - 1), Math.min(song.last, q + 1)), { 'aria-label': `${barSay(p, q)} 필인 들어 보기` }));
      return [h('h3', {}, '편곡'), raw.plain && seg([['arr', '소리 나눠 치기'], ['plain', '악보 그대로']], a.plain ? 'plain' : 'arr', (v) => put({ plain: v === 'plain' }), '편곡 고르기'),
        h('p', {}, a.plain ? '악보에 적힌 한 줄을 봉고 하나로 쳐요. 심벌과 필인은 나오지 않아요.' : '중심 리듬은 악보와 같은 때에 치고, 소리만 여러 악기로 나눠요.'),
        !a.plain && [btn([icon('sound', 22), '완성된 편곡 들어 보기'], () => c.demo(), { class: 'main' }), toggle('필인 넣기', a.fill, (v) => put({ fill: v }), `노래가 쉬는 곳에서 한 박씩만 쳐요.${c.lvl < 3 ? ' 연습할 때는 3단계부터 나와요.' : ''}`), a.fill && h('ul', { class: 'pats fills' }, T.fillRuns(song).map(row))]];
    }

    function about() {
      const { song } = c, raw = store.by[id], edits = store.val(`tempo:${id}`, {}), put = (k, v) => { const e = { ...store.val(`tempo:${id}`, {}) }; if (v == null) delete e[k]; else e[k] = v; store.set(`tempo:${id}`, e); c.halt(); c.rebuild(); show(); };
      return [arrange(), h('h3', {}, '이 곡에서 알아 둘 것'), h('ul', { class: 'notes' }, raw.plain && !song.asWritten ? '' : h('li', {}, song.written ? `악보에 적힌 ${song.written} 리듬을 그대로 옮겼어요.` : song.instructed ? `악보에는 "${song.instructed}"라는 말만 있어서, 리듬은 제가 제안한 거예요.` : '악보에 타악기 리듬이 없어서, 리듬은 제가 제안한 거예요. 지휘자님, 반주자님과 맞춰 보고 고치면 돼요.'), song.notes.map((x) => h('li', {}, x))),
        h('h3', {}, '빠르기'), h('div', { class: 'tempos' }, raw.tempo.map((t) => { const k = T.tempoKey(t), v = edits[k] ?? t.v; return h('div', {}, h('span', {}, `${barSay(t.n)}${t.b ? ` ${t.b + 1}박` : ''}부터`, h('small', {}, edits[k] ? `내가 고침 (원래 ${t.v})` : t.guess ? '악보에 숫자가 없어 임시로 정함' : t.text ?? '악보대로')), btn(icon('minus', 20), () => put(k, Math.max(30, v - 2)), { 'aria-label': '느리게' }), tempoMark(t.u, v), btn(icon('plus', 20), () => put(k, Math.min(240, v + 2)), { 'aria-label': '빠르게' })); })), Object.keys(edits).length > 0 && btn('빠르기 처음대로', () => { store.set(`tempo:${id}`, {}); c.halt(); c.rebuild(); show(); }, { class: 'plain' })];
    }

    function kitTab() {
      const { kit, roles } = c, [no, name] = c.song.preset, rows = ALL_IDS.filter((p) => kit.pads[p]).map((p) => { const [, r, ko, why] = kit.pads[p], on = r && roles.includes(r); return h('li', { class: on ? `r-${r}` : 'off' }, h('b', {}, padName(p)), h('span', {}, on ? h('i', { class: 'sw' }) : '', on ? `${kit.names[r][0]} · ${ko}` : ko), !on && h('small', {}, r ? '이 곡에서는 안 써요' : why || '덤')); });
      return [h('h3', {}, `키트 ${kit.no} ${kit.name}`), h('p', {}, kit.why), !kit.made && h('p', { class: 'hint' }, `아직 이 키트를 안 만들었으면, 원래 들어 있는 ${no}번 ${name}로 연습해도 돼요. 소리는 조금 달라도 패드 자리는 그림대로 치면 돼요.`),
        h('div', { class: 'padedit' }, padMap({ kit, roles, ids: true }).el), T.hasBeam(store.by[id]) && toggle('"샤" 몇 곳을 D-BEAM으로 치기', store.beam, (v) => { c.halt(); store.set('beam', v); c.rebuild(); show(); }, '끄면 모두 S7로 쳐요. 모든 곡에 같이 적용돼요.'), h('ul', { class: `padlist${kit.pads.DB ? ' beam' : ''}` }, rows), h('a', { class: 'plain', href: `#/kits/${kit.no}` }, kit.made ? '키트 보기, 고치기' : 'HPD-20에 이 키트 만들기'), hpd.dev && btn('HPD-20을 이 키트로 바꾸기', () => { hpd.toKit(kit.made ? kit.no : no); toast('키트를 바꾸라고 보냈어요. 안 바뀌면 설정 화면의 HPD-20 연결을 봐 주세요.', 4200); }, { class: 'plain' })];
    }

    function rhythmTab() {
      const { song, lvl } = c, where = new Map(); for (let n = song.first; n <= song.last; n++) { const p = song.bars[n]; if (p && song.patterns[p]) where.set(p, [...(where.get(p) ?? []), n]); } const key = store.rhythmKey(id), ed = store.val(key, {}), any = Object.keys(ed.bars ?? {}).length + Object.keys(ed.patterns ?? {}).length > 0;
      return [h('p', {}, song.plain && !song.asWritten ? '악보와 같은 때에 치고 소리만 여러 악기로 나눈 리듬이에요. 다르게 치고 싶으면 고쳐 주세요.' : song.written ? '악보에서 옮긴 리듬이에요. 다르게 치면 고쳐 주세요.' : '제안 리듬이에요. 직접 치는 대로 고쳐 주세요.', ' 악보에서 마디를 눌러 "리듬 고치기"를 해도 돼요.'), lvl < 3 && hasDeco(song) && h('p', { class: 'hint' }, hasFills(song) ? '심벌, 차임, 필인은 3단계부터 나와요.' : '심벌과 차임 같은 꾸밈은 3단계부터 나와요.'),
        h('div', { class: 'pats' }, [...where].map(([p, ns]) => btn([mini(song, p, c.kit), h('span', {}, h('b', {}, /^\d+마디$/.test(p) ? `${p} 리듬` : p), h('small', {}, `${spans(ns)}마디${ed.patterns?.[p] ? ' · 내가 고침' : ''}`))], () => c.rhythm(ns.find((n) => !T.fillOf(song, n)) ?? ns[0])))), any && btn('리듬 모두 처음대로', async () => { if ((await ask('리듬을 모두 처음대로 돌릴까요?', h('p', {}, `${song.title}에서 고친 리듬이 지워져요.`), [['그대로 두기', 'no'], ['처음대로 돌리기', 'yes', true]])) === 'yes') { store.set(key, {}); c.rebuild(); open(true); } }, { class: 'plain' })];
    }
  }
  return open;
}
