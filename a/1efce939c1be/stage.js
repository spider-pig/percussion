// 공연 화면: 연주 순서, 이어서 치는 리허설, 큐시트, 키트 차례, 준비물
import { h, icon, btn, seg, fill } from './dom.js';
import { daysTo, noon, LEARNED } from './plan.js';
import { dotsOf } from './practice.js';
import { rehearsal } from './home.js';
import { cuePage } from './cue.js';
import { crest, badge, named, partOf, runsOf } from './choir.js';
import { mins, dateY, josa } from './say.js';

const keys = (...k) => k.map((x) => h('kbd', {}, x));
const READY = [
  ['한 달 전', [['order', '지휘자님께 연주 순서를 받아 위 순서와 맞추기'], ['rhythm', '제안 리듬, 꾸밈, 필인을 지휘자님, 반주자님께 들려드리고 고치기'], ['place', '공연장에서 HPD-20 소리가 나갈 스피커와 선, 놓을 자리 물어보기'], ['backup1', 'HPD-20의 키트를 USB 메모리에 저장해 두기 (아래 방법)']]],
  ['일주일 전', [['chain', '키트 차례(KIT CHAIN)를 넣고 처음부터 끝까지 넘겨 보기'], ['cue', '큐시트를 인쇄해서 악보대에 올려 보기'], ['full', '16곡을 순서대로 한 번에 쳐 보기'], ['stand', '실제로 입을 옷과 신발, 스탠드 높이로 쳐 보기']]],
  ['공연 날', [['power', '전원 어댑터와 멀티탭'], ['cable', '스피커로 가는 선 2개(왼쪽, 오른쪽)와 여분 1개'], ['stick', '스탠드, 발 페달을 쓰면 페달과 선'], ['phones', '헤드폰: 무대 뒤에서 손 풀기와 소리 확인'], ['paper', '인쇄한 큐시트와 악보, 집게'], ['usb', '키트를 저장한 USB 메모리'], ['autooff', '저절로 꺼지는 시간(Auto Off)을 끄거나 길게 두기'], ['level', '리허설 때 가장 큰 곡으로 소리 크기 맞추기']]],
];

export function stagePage({ store, nav }) {
  const el = h('main', { class: 'stagep' }); let part = 'all', how = '5';
  function draw() {
    const now = Date.now(), left = daysTo(store.concert, now), list = store.setlist, long = (ids) => ids.reduce((a, id) => a + store.by[id].sec, 0), kits = list.map((id) => store.kitOf(id)), turns = kits.filter((k, i) => i && k.no !== kits[i - 1].no).length, ready = new Set(store.val('ready', [])), learned = list.filter((id) => store.lvl(id) >= LEARNED).length, runs = runsOf(store, list);
    const move = (i, d) => { const c = [...store.setlist], [x] = c.splice(i, 1); c.splice(i + d, 0, x); store.set('setlist', c); }, moveRun = (k, d) => { const r = runs.map((x) => x.ids), [x] = r.splice(k, 1); r.splice(k + d, 0, x); store.set('setlist', r.flat()); };
    const mv = (k, on, off, say) => btn(icon(k), on, { class: 'mv', disabled: off, 'aria-label': say });
    const row = (id, i) => { const s = store.by[id], k = kits[i], same = i && kits[i - 1].no === k.no; return h('li', {}, h('span', { class: 'no' }, i + 1), h('a', { href: `#/song/${id}` }, h('b', { class: 'bt' }, s.title), h('small', {}, `${mins(s.sec)} · `, same ? `키트 ${k.no} 그대로` : h('b', {}, `키트 ${k.no} ${k.name}`))), dotsOf(store.lvl(id)), h('a', { class: 'textb', href: `#/cue/${id}`, 'aria-label': `${s.title} 큐시트` }, '큐시트'), mv('up', () => move(i, -1), !i, `${josa(s.title, '을', '를')} 앞으로`), mv('down', () => move(i, 1), i === list.length - 1, `${josa(s.title, '을', '를')} 뒤로`)); };
    /** 이어지는 같은 합창단끼리 묶어서. 머리글의 화살표는 그 묶음을 통째로 옮긴다 */
    const block = (r, k) => h('section', { class: 'set' }, h('div', { class: 'lh' }, h('h3', {}, crest(r.c), r.c?.name), h('span', {}, `${r.ids.length}곡, ${mins(long(r.ids))}`), runs.length > 1 && [mv('up', () => moveRun(k, -1), !k, `${r.c?.name} ${r.ids.length}곡을 통째로 앞으로`), mv('down', () => moveRun(k, 1), k === runs.length - 1, `${r.c?.name} ${r.ids.length}곡을 통째로 뒤로`)]), h('ol', { class: 'setlist' }, r.ids.map((id, i) => row(id, r.at + i))));
    const run = partOf(store, list, part), steps = rehearsal(store, run, +how), rest = run.filter((id) => store.lvl(id) < LEARNED).length;
    fill(el, h('header', {}, h('h1', {}, '공연'), h('p', {}, `${dateY(noon(store.concert))}, `, h('b', {}, left > 0 ? `${left}일 남았어요.` : left ? '공연을 마쳤어요. 수고했어요!' : '오늘이에요!'), ' ', h('a', { href: '#/setup', class: 'ln' }, '날짜 바꾸기'))),
      h('div', { class: 'two' }, h('section', { class: 'program' }, h('h2', {}, '연주 순서'), h('p', {}, `순서가 정해지면 화살표로 맞춰 주세요. 노래만 ${mins(long(list))}이고, 지금 순서로는 키트를 ${turns}번 바꿔요.`), runs.map(block)),
        h('div', { class: 'side' }, h('section', { class: 'rehearse' }, h('h2', {}, '이어서 리허설'), h('p', {}, '공연 순서대로 멈추지 않고 이어서 쳐요. 곡 사이에는 바꿀 키트를 알려 줘요.'), seg([['all', '전체'], ...store.choirs.map((c) => [c.k, [badge(c), c.short]])], part, (v) => { part = v; draw(); }, '칠 곡'), seg([['5', '큐시트만 보고'], ['0', '곡마다 지금 단계로']], how, (v) => { how = v; draw(); }, '치는 방법'), btn([icon('play', 24), `${run.length}곡 이어서 치기, 약 ${mins(steps.reduce((a, x) => a + store.by[x.song].sec + 12, 0))}`], () => nav.session(steps, 'stage'), { class: 'main big' }), rest > 0 && learned > 0 && h('p', { class: 'say' }, `아직 익히는 중인 곡이 ${rest}곡 있어요. 그 곡은 빼고 싶으면 "건너뛰기"를 눌러요.`)),
          h('section', {}, h('h2', {}, '큐시트'), h('p', {}, '어디서 무엇을 치는지 곡마다 한 장으로 정리했어요. 치는 리듬이 바뀌는 곳마다 한 줄이에요. 고친 리듬과 빠르기도 그대로 들어가요.'), h('ul', { class: 'papers' }, [['all', null, list], ...store.choirs.map((c) => [`choir${c.k}`, c, c.songs])].map(([k, c, ids]) => h('li', {}, h('a', { href: `#/cue/${k}` }, icon('print', 22), h('span', {}, c ? [badge(c), c.name] : '모든 곡'), h('small', {}, `${ids.length}장`)))))))),
      h('section', {}, h('h2', {}, '키트 차례 넣기'), h('p', {}, 'HPD-20의 KIT CHAIN에 순서를 넣어 두면, 곡이 끝날 때마다 ', keys('+'), '나 발 페달을 한 번만 누르면 돼요.'), h('ol', { class: 'howto' }, h('li', {}, keys('MENU'), ' → TOOLS → CHAIN → ', keys('F3'), '(EDIT)'), h('li', {}, '첫 칸부터 아래 번호를 차례로 넣어요. 같은 키트가 이어져도 곡마다 한 칸씩 넣으면 헷갈리지 않아요.'), h('li', {}, '첫 화면에서 ', keys('F1'), '(CHAIN)을 켜고 ', keys('-', '+'), '로 넘겨요. 발 페달은 ', keys('MENU'), ' → SYS → FootSw Control에서 KIT+로 정해요.')), h('ol', { class: 'chain' }, list.map((id, i) => h('li', {}, h('b', {}, kits[i].no), h('small', {}, named(store, id)))))),
      h('section', {}, h('h2', {}, '준비물'), h('div', { class: 'ready3' }, READY.map(([when, items]) => h('div', {}, h('h3', {}, when), h('ul', {}, items.map(([k, t]) => h('li', {}, h('label', { class: 'ck' }, h('input', { type: 'checkbox', checked: ready.has(k), onchange: (e) => { const s = new Set(store.val('ready', [])); e.target.checked ? s.add(k) : s.delete(k); store.set('ready', [...s]); } }), h('i', { 'aria-hidden': 'true' }, icon('check', 18)), h('span', {}, t)))))))),
        h('h3', {}, 'USB 메모리에 키트 저장하기'), h('ol', { class: 'howto' }, h('li', {}, 'HPD-20을 끈 채로 USB 메모리를 뒤쪽 USB MEMORY 단자에 꽂아요. 켜져 있을 때 꽂거나 빼면 안 돼요.'), h('li', {}, 'HPD-20을 켜고 ', keys('MENU'), ' → SYS → USB Memory → Save Backup.'), h('li', {}, keys('F3'), '(SAVE)를 눌러요. 저장이 끝날 때까지 패드를 치지 않아요.'))));
  }
  const redraw = () => { const y = scrollY; draw(); scrollTo(0, y); }; draw(); const off = store.on((w) => w !== 'net' && redraw()); return { el, destroy: off };
}

/** 큐시트 보기와 인쇄. arg: 곡 이름표, all 모든 곡, choir0·choir1 그 합창단의 곡 */
export function cuesPage({ store, arg }) {
  const list = store.setlist, choir = store.choirs[/^choir(\d)$/.exec(arg ?? '')?.[1]], ids = store.by[arg] ? [arg] : choir ? partOf(store, list, choir.k) : list, el = h('main', { class: 'cuesp' }, h('header', { class: 'noprint' }, h('a', { href: ids.length > 1 ? '#/stage' : `#/song/${ids[0]}`, class: 'iconb', 'aria-label': '뒤로' }, icon('back', 26)), h('h1', {}, choir && crest(choir), choir ? `${choir.name} 큐시트` : '큐시트'), btn([icon('print', 22), '인쇄하기'], () => print(), { class: 'main' })), h('p', { class: 'noprint lead' }, '한 곡이 A4 한 장에 들어가요. 인쇄 창에서 PDF로 저장해도 돼요.'), ids.map((id) => cuePage(store.song(id), store.kitOf(id), partOf(store, list, store.choirOf(id).k).indexOf(id) + 1, store.choirOf(id))));
  // 인쇄할 때 곡마다 A4 한 장에 들어가게 줄인다. 화면에 안 보이는 A4 너비의 자리에서 높이를 재어 본다.
  const fit = () => { el.classList.add('a4'); for (const p of el.querySelectorAll('.cuepage')) { let z = 1; p.style.zoom = ''; for (let k = 0; k < 6; k++) { const need = p.scrollHeight * z; if (need <= 1010) break; z *= Math.max(0.8, 1010 / need); p.style.zoom = z.toFixed(3); } } el.classList.remove('a4'); }, back = () => el.querySelectorAll('.cuepage').forEach((p) => { p.style.zoom = ''; });
  addEventListener('beforeprint', fit); addEventListener('afterprint', back); return { el, destroy() { removeEventListener('beforeprint', fit); removeEventListener('afterprint', back); } };
}
