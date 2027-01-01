// 키트 화면: 공연용 키트 8개를 HPD-20에 만드는 순서와, 원래 들어 있는 키트 100개 둘러보기
import { h, icon, btn, seg, toggle, toast, ask, fill } from './dom.js';
import { padMap, PAD_IDS, padName } from './pads.js';
import { ROLE_KEYS } from './timeline.js';
import { hpd } from './hpd.js';
import { josa } from './say.js';
import { named } from './choir.js';

const KIND = [['', '전체'], ['k', '우리 소리'], ['l', '라틴'], ['p', '팝'], ['b', '발라드'], ['j', '재즈'], ['a', '아프리카'], ['m', '가락'], ['f', '특이한 소리']];
const keys = (...k) => k.map((x) => h('kbd', {}, x));

export function kitsPage({ store, arg }) { return arg ? kitPage({ store, no: +arg }) : listPage({ store }); }

// ── 목록 ────────────────────────────────────────────────────
function listPage({ store }) {
  const el = h('main', { class: 'kits' }); let kind = '';
  function draw() {
    const kits = store.hs.kits.map((k) => store.kit(k.no)), made = kits.filter((k) => k.made).length, day = store.dailyKit(), seen = new Set(store.val('kitseen', [])), like = new Set(store.val('kitlike', [])), flip = (key, set, no) => { set.has(no) ? set.delete(no) : set.add(no); store.set(key, [...set].sort((a, b) => a - b)); };
    const card = (k) => h('li', {}, h('a', { href: `#/kits/${k.no}` }, h('div', { class: 'km' }, padMap({ kit: k, label: `${k.name} 패드` }).el), h('div', {}, h('p', { class: 'kn' }, h('b', {}, k.no), ` ${k.name}`), h('p', {}, k.ko), h('small', { class: 'sgs' }, store.songsOf(k.no).map((s) => named(store, s.id))), h('span', { class: `st${k.made ? ' ok' : ''}` }, k.made ? [icon('check', 16), '만들었어요'] : '아직이에요'))));
    const row = ([name, say, tags], i) => { const no = i + 1; if (kind && !tags.includes(kind)) return null; return h('li', { class: no === day.no ? 'day' : '' }, h('b', { class: 'no' }, no), h('div', {}, h('b', {}, name), h('span', {}, say)), hpd.dev && btn('켜기', () => hpd.toKit(no), { class: 'plain sm' }), btn(icon('heart', 22), () => flip('kitlike', like, no), { class: 'mark heart', 'aria-pressed': String(like.has(no)), 'aria-label': `${no}번 마음에 들어요` }), btn(icon('check', 22), () => flip('kitseen', seen, no), { class: 'mark', 'aria-pressed': String(seen.has(no)), 'aria-label': `${no}번 쳐 봤어요` })); };
    fill(el, h('h1', {}, '키트'),
      h('section', {}, h('header', {}, h('h2', {}, '공연용 키트 8개'), h('p', {}, `16곡에 맞춰 골라 둔 키트예요. HPD-20에 한 번 만들어 두면 곡마다 번호만 바꾸면 돼요. `, h('b', {}, made === 8 ? '모두 만들었어요.' : `${kits.length}개 중 ${made}개 만들었어요.`))), h('ul', { class: 'kcards' }, kits.map(card))),
      h('section', { class: 'presets' }, h('header', {}, h('h2', {}, '원래 들어 있는 키트 100개'), h('p', {}, `손 풀기 때마다 하나씩 켜 보면 석 달이면 다 만나요. 오늘은 `, h('b', {}, `${day.no}번 ${day.name}`), `. 지금까지 ${seen.size}개를 쳐 봤어요.`)), h('div', { class: 'segrow' }, seg(KIND, kind, (v) => { kind = v; list(); }, '키트 갈래')), h('ul', { class: 'plist' })));
    const ul = el.querySelector('.plist'), list = () => fill(ul, ...store.hs.presets.map(row).filter(Boolean)); list();
  }
  draw(); const redraw = () => { const y = scrollY; draw(); scrollTo(0, y); }, offs = [store.on((w) => w !== 'net' && redraw()), hpd.on(redraw)]; return { el, destroy: () => offs.forEach((f) => f()) };
}

// ── 키트 하나: 만드는 순서 ──────────────────────────────────
/** 악기 850개에서 고르기. 고른 번호를 돌려준다. */
function pickInst(store, title, now) {
  const { groups, insts } = store.hs, inp = h('input', { type: 'search', placeholder: '이름으로 찾기 (영어)', 'aria-label': '악기 이름으로 찾기' }), sel = h('select', { 'aria-label': '악기 묶음' }, h('option', { value: '' }, '모든 묶음'), groups.map(([g], i) => h('option', { value: i }, g))), ul = h('ul', { class: 'insts' }); let d;
  const range = (i) => [groups[i][1], (groups[i + 1]?.[1] ?? insts.length + 1) - 1], gi = Math.max(0, groups.findLastIndex((g) => g[1] <= (now || 1))); if (now) sel.value = String(gi);
  const draw = () => { const q = inp.value.trim().toLowerCase(), [a, b] = q || sel.value === '' ? [1, insts.length] : range(+sel.value), list = []; for (let n = a; n <= b && list.length < 200; n++) if (!q || insts[n - 1].toLowerCase().includes(q)) list.push(n); fill(ul, ...(list.length ? list.map((n) => h('li', {}, h('button', { type: 'button', 'aria-pressed': String(n === now), onclick: (e) => { d = e.currentTarget.closest('dialog'); d.close(String(n)); } }, h('b', {}, insts[n - 1]), h('span', {}, `${store.group(n)} · ${n}`)))) : [h('li', { class: 'empty' }, '찾는 이름이 없어요. 영어로 적어 보세요. 예: bell, wood, clap')])); };
  inp.oninput = draw; sel.onchange = () => { inp.value = ''; draw(); }; draw(); setTimeout(() => ul.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' }), 60);
  return ask(title, h('div', {}, h('div', { class: 'instbar' }, inp, sel), ul), [['닫기', '']], 'instdlg').then((v) => +v || 0);
}

function kitPage({ store, no }) {
  const el = h('main', { class: 'kitp' }), key = `kit:${no}`; let sel = null; if (!store.kit(no)) { el.append(h('p', {}, '없는 키트예요. '), h('a', { href: '#/kits' }, '키트 목록으로')); return { el, destroy() {} }; }
  const val = () => store.val(key, {}), put = (x) => store.set(key, { ...val(), ...x });
  function setPad(p, inst, role) { const base = store.hs.kits.find((x) => x.no === no).pads[p], pads = { ...val().pads }; if (base && base[0] === inst && base[1] === role) delete pads[p]; else pads[p] = [inst, role]; const check = { ...val().check }; delete check[p]; put({ pads, check }); }
  async function change(p) { const k = store.kit(no), n = await pickInst(store, p === 'DB' ? 'D-BEAM의 악기' : `${p} 패드의 악기`, k.pads[p]?.[0]); if (n) setPad(p, n, k.pads[p]?.[1] ?? ''); }

  function draw() {
    const k = store.kit(no), songs = store.songsOf(no), ids = PAD_IDS.filter((p) => k.pads[p]), need = ids.filter((p) => k.pads[p][1]), map = padMap({ kit: k, ids: true, onPad: (p) => { sel = sel === p ? null : p; draw(); el.querySelector(`[data-row="${sel}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } }); map.set(k, sel);
    const row = (p) => {
      const [inst, r, ko, why] = k.pads[p], open = sel === p, role = h('select', { 'aria-label': `${p} 패드로 낼 소리`, onchange: () => setPad(p, inst, role.value) }, h('option', { value: '' }, '덤 (악보에 안 나옴)'), Object.entries(k.names).filter(([q]) => q !== 'A').map(([q, [say]]) => h('option', { value: q }, say))); role.value = r || '';
      return h('li', { 'data-row': p, class: `${r ? `r-${r}` : ''}${open ? ' open' : ''}` }, h('label', { class: 'ck' }, h('input', { type: 'checkbox', checked: !!k.check[p], 'aria-label': `${padName(p)} 넣었어요`, onchange: (e) => put({ check: { ...val().check, [p]: e.target.checked } }) }), h('i', { 'aria-hidden': 'true' }, icon('check', 18))), h('b', { class: 'pid' }, padName(p)),
        h('div', { class: 'in' }, h('b', {}, store.inst(inst)), h('span', {}, `${store.group(inst)} 묶음 · ${inst}번`)), h('div', { class: 'ro' }, r ? [h('i', { class: 'sw' }), ` ${k.names[r][0]}`] : '덤', h('small', {}, k.pads[p][4] ? '내가 고른 악기' : ko)), btn(open ? '닫기' : '바꾸기', () => { sel = open ? null : p; draw(); }, { class: 'plain sm', 'aria-expanded': String(open) }),
        open && h('div', { class: 'more' }, !r && why && h('p', {}, why), h('div', {}, btn('다른 악기 고르기', () => change(p), { class: 'main sm' }), p !== 'DB' && h('label', {}, '이 패드로 낼 소리 ', role), val().pads?.[p] && btn('처음대로', () => { const pads = { ...val().pads }; delete pads[p]; put({ pads }); }, { class: 'plain sm' }))));
    };
    let no1 = 0; const step = (t, ...body) => h('li', {}, h('h3', {}, h('i', {}, ++no1), t), ...body), rolled = new Set(songs.flatMap((s) => [...Object.values(s.patterns).flatMap((p) => p.hits), ...Object.values(s.deco).flat(), ...Object.values(s.fills).flatMap((f) => f.hits)]).filter((x) => x[3]).map((x) => ROLE_KEYS[x[1]])), rolls = ids.filter((p) => rolled.has(k.pads[p][1]) && k.voice[k.pads[p][1]] !== 'chime');
    fill(el, h('header', { class: 'kh' }, h('a', { href: '#/kits', class: 'iconb', 'aria-label': '키트 목록으로' }, icon('back', 26)), h('div', {}, h('h1', {}, h('span', {}, no), ` ${k.name}`), h('p', { class: 'sgs' }, songs.map((s) => named(store, s.id))))),
      h('div', { class: 'kbody' }, h('aside', {}, h('div', { class: 'bigpad' }, map.el), h('p', {}, k.why), hpd.dev && btn('HPD-20에서 이 키트 켜기', () => { hpd.toKit(no); }, { class: 'plain' })),
        h('ol', { class: 'make' },
          step('빈 키트를 준비해요', h('p', {}, keys('MENU'), ' → TOOLS → KIT COPY로 들어가요. 윗줄을 EMPTY로, 아랫줄을 ', h('b', {}, `USER ${no}`), '로 맞추고 ', keys('F3'), '(COPY)를 눌러요. 확인 화면에서 YES를 고르고 ', keys('ENTER'), '.'), h('p', { class: 'say' }, `${no}번에 전에 만든 키트가 있으면 지워져요. 비어 있는지 먼저 봐 주세요.`)),
          step('패드마다 악기를 골라요', h('p', {}, '패드를 한 번 치고 ', keys('MENU'), ' → INST → ', keys('ENTER'), ' → ', keys('F1'), '(INST). ', keys('ENTER'), '를 누르면 악기 목록이 나와요. ', keys('F2', 'F3'), '로 묶음을 옮기고, 다이얼로 악기를 골라요. 다음 패드를 치면 이어서 고를 수 있고, 따로 저장하지 않아도 돼요.'), h('p', { class: 'say' }, '번호가 다르면 이름을 보고 맞춰 주세요. 하나 넣을 때마다 왼쪽 칸을 눌러 표시해요.'), h('p', { class: 'cnt' }, `악보에 나오는 ${need.length}개 중 ${need.filter((p) => k.check[p]).length}개 넣었어요.${need.length < ids.length ? ` "덤" ${ids.length - need.length}개는 나중에 넣어도 돼요.` : ''}`), h('ul', { class: 'padrows' }, ids.map(row))),
          store.hs.kits.find((x) => x.no === no).pads.DB && step('D-BEAM에도 차임을 넣어요', h('p', {}, '"샤" 가운데 손이 비는 몇 곳은 D-BEAM으로 쳐요. 화면 바로 위 가운데에 있는 센서에 손바닥을 가까이 대면 소리가 나요. 가까울수록 크게 나고, 다시 내려면 손을 뗐다가 대요.'), toggle('"샤" 몇 곳을 D-BEAM으로 치기', store.beam, (v) => store.set('beam', v), '끄면 모두 S7로 쳐요. 모든 곡에 같이 적용돼요.'),
            k.pads.DB && [h('p', {}, keys('D-BEAM'), ' 단추를 눌러 불을 켜요. 앞에서처럼 ', keys('MENU'), ' → INST → ', keys('ENTER'), ' → ', keys('F1'), '(INST)로 들어가서 센서에 손을 대 소리를 내면 D-BEAM이 골라져요. 그다음은 패드와 똑같이 골라요.'), h('ul', { class: 'padrows beam' }, row('DB')), h('p', { class: 'say' }, '단추에 불이 켜져 있어야 소리가 나요. 조명에 따라 반응이 달라지면 ', keys('SHIFT'), '를 누른 채 ', keys('D-BEAM'), '을 눌러 맞춰요.')]),
          step('이름을 붙여요', h('p', {}, keys('MENU'), ' → KIT → KIT PRM → NAME에서 ', h('b', {}, k.name), '. 작은 이름은 ', h('b', {}, k.sub), '로 적어 두면 무대에서 알아보기 쉬워요.')),
          step('맞게 들어갔는지 확인해요', h('p', {}, keys('KIT'), '을 눌러 첫 화면으로 돌아와요. ', keys('SHIFT'), '를 누른 채 패드를 치면 악기 이름이 보여요.')),
          rolls.length > 0 && step('굴리는 소리를 쉽게 내요', h('p', {}, keys('ROLL'), ' 단추를 눌러 불을 켜면, 패드를 꾹 누르는 동안 소리가 저절로 되풀이돼요. 누르는 힘에 따라 크기나 음색이 달라져요. 이 키트에서는 ', h('b', {}, rolls.join(', ')), '를 굴려요.'), h('p', { class: 'say' }, '다른 패드가 같이 굴러가지 않게 하려면 ', keys('MENU'), ' → KIT → PAD CTRL → ROLL에서 그 패드를 치고 Roll Speed를 OFF로 바꿔요. 굴릴 패드의 빠르기도 여기서 정해요. 두 손으로 빠르게 번갈아 쳐도 괜찮아요.')),
          step('소리 크기를 맞춰요', h('p', {}, '이 키트로 한 곡을 쳐 보면서, 너무 큰 패드는 ', keys('MENU'), ' → INST → INST EDIT의 Volume을 내려요. 심벌, 트라이앵글, 차임은 북보다 작게 두면 합창을 덮지 않아요. 심벌이 너무 길게 울리면 같은 곳의 Muffling을 올려요.')),
          h('li', { class: 'fin' }, btn(k.made ? [icon('check', 22), '만들었어요 (다시 누르면 취소)'] : '다 만들었어요', () => { put({ made: !k.made }); if (!k.made) toast(`${josa(`${no}번 ${k.ko} 키트`, '을', '를')} 다 만들었어요. 이제 곡 화면에 이 키트가 나와요.`, 4200); }, { class: k.made ? 'plain' : 'main big' }), k.changed && btn('악기를 모두 처음 추천대로', async () => { if ((await ask('악기를 모두 처음 추천대로 돌릴까요?', h('p', {}, '이 키트에서 바꾼 악기와 소리 자리가 처음으로 돌아가요.'), [['그대로 두기', 'no'], ['돌리기', 'yes', true]])) === 'yes') put({ pads: {} }); }, { class: 'plain' })))));
  }
  hpd.use(no); draw(); const redraw = () => { const y = scrollY; draw(); scrollTo(0, y); }, offs = [store.on((w) => w !== 'net' && redraw()), hpd.on(redraw), hpd.hear((e) => { if (e.pad && store.kit(no).pads[e.pad] && e.pad !== sel) { sel = e.pad; redraw(); el.querySelector(`[data-row="${sel}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } })]; return { el, destroy: () => offs.forEach((f) => f()) };
}
