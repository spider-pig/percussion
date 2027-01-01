// 기록 · 설정 화면, 연습이 끝났을 때의 정리
import { h, svg, btn, seg, toast, ask, fill } from './dom.js';
import { byDay, dayKey, streak, LEVELS, LEARNED } from './plan.js';
import { linkBox } from './link.js';
import { lean } from './judge.js';
import { pct, mins, dateK } from './say.js';
import { qrMatrix, qrPath } from './qr.js';
import { badge, named } from './choir.js';
import { spans } from './cue.js';
import { source } from './source.js';

// ── 기록 ────────────────────────────────────────────────────
export function logPage({ store }) {
  const el = h('main', { class: 'log' });
  function draw() {
    const now = Date.now(), days = byDay(store.logs), N = 14, list = Array.from({ length: N }, (_, i) => { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (N - 1 - i)); return { t: d.getTime(), sec: days.get(dayKey(d))?.sec ?? 0 }; });
    const week = list.slice(-7).reduce((a, x) => a + x.sec, 0), top = Math.max(10, Math.ceil(Math.max(...list.map((x) => x.sec)) / 60 / 10) * 10);
    const tip = h('div', { class: 'tip', hidden: true }), show = (x, e) => { fill(tip, h('b', {}, mins(x.sec)), h('span', {}, dateK(x.t))); tip.hidden = false; tip.style.left = `${e.currentTarget.offsetLeft + e.currentTarget.offsetWidth / 2}px`; }, hide = () => { tip.hidden = true; };
    const best = list.reduce((a, x) => (x.sec > a.sec ? x : a), list[0]);
    const chart = h('div', { class: 'cols', role: 'group', 'aria-label': '최근 14일 연습 시간' }, h('div', { class: 'ax', 'aria-hidden': 'true' }, [top, top / 2, 0].map((v) => h('span', {}, v ? `${v}분` : '0'))), h('div', { class: 'plot' }, list.map((x) => h('button', { type: 'button', class: 'col', 'aria-label': `${dateK(x.t)} ${mins(x.sec)}`, onpointerenter: (e) => show(x, e), onpointerleave: hide, onfocus: (e) => show(x, e), onblur: hide }, h('i', { style: { height: `${(x.sec / 60 / top) * 100}%` } }, x === best && x.sec > 0 && h('em', {}, String(Math.max(1, Math.round(x.sec / 60))))), h('span', {}, String(new Date(x.t).getDate())))), tip));
    const rows = [...days.values()].sort((a, b) => (a.key < b.key ? 1 : -1)).slice(0, 60), heard = store.logs.filter((e) => e.hr != null && e.kind !== 'part').slice(-60), hr = heard.length ? heard.reduce((a, e) => a + e.hr, 0) / heard.length : null, ms = heard.length ? heard.reduce((a, e) => a + (e.ms ?? 0), 0) / heard.length : 0;
    fill(el, h('h1', {}, '연습 기록'), h('div', { class: 'stats' }, [['최근 7일', mins(week)], ['이어서 연습한 날', `${streak(days, now)}일`], ...store.choirs.map((c) => [[badge(c), `${c.short} 익힌 곡`], `${c.songs.filter((id) => store.lvl(id) >= LEARNED).length} / ${c.songs.length}`]), ...(hr == null ? [] : [['최근에 맞은 음', pct(hr), lean(ms)]])].map(([k, v, s]) => h('div', {}, h('span', {}, k), h('b', {}, v), s && h('span', {}, s)))),
      h('section', {}, h('h2', {}, '날마다 연습한 시간'), chart),
      h('section', {}, h('h2', {}, '날짜별'), rows.length ? h('table', {}, h('thead', {}, h('tr', {}, ['날짜', '시간', '반복', '곡'].map((x) => h('th', {}, x)))), h('tbody', {}, rows.map((d) => h('tr', {}, h('td', {}, dateK(`${d.key}T12:00:00`)), h('td', {}, mins(d.sec)), h('td', {}, `${d.passes}번`), h('td', {}, d.songs.size ? h('div', { class: 'sgs' }, [...d.songs].sort((a, b) => b[1] - a[1]).map(([s]) => named(store, s))) : '손 풀기'))))) : h('p', { class: 'empty' }, '아직 기록이 없어요. 연습하면 여기에 쌓여요.')),
      h('section', { class: 'backup' }, h('h2', {}, '기록 보관'), h('p', {}, source.alone ? '기록은 이 기기에만 저장돼요. 앱을 지우면 기록도 지워지니, 가끔 파일로 받아 두세요. 맥에서 연습하던 기록도 맥의 기록 화면에서 파일로 받아 여기서 불러오면 이어져요.' : '기록은 이 사이트 폴더 안 records 폴더에 저장돼요. 파일로 따로 받아 두면 맥을 바꿔도 이어서 쓸 수 있어요.'), h('div', { class: 'act' }, btn('파일로 받기', save, { class: 'plain' }), h('label', { class: 'plain' }, '파일에서 불러오기', h('input', { type: 'file', accept: '.json,application/json', onchange: restore })))));
  }
  async function save() {
    const b = new File([JSON.stringify({ app: 'percussion-practice', saved: new Date().toISOString(), logs: store.logs, settings: store.settings })], `퍼커션-연습기록-${dayKey(Date.now())}.json`, { type: 'application/json' });
    if (source.alone && navigator.maxTouchPoints > 1 && navigator.canShare?.({ files: [b] })) try { return await navigator.share({ files: [b] }); } catch (e) { if (e.name === 'AbortError') return; }      // 아이패드에서는 "파일에 저장"이나 에어드롭을 고르는 창
    const a = h('a', { href: URL.createObjectURL(b), download: b.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function restore(e) {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const j = JSON.parse(await f.text()); if (j.app !== 'percussion-practice' || !Array.isArray(j.logs)) throw 0; const have = new Set(store.logs.map((x) => x.id)), add = j.logs.filter((x) => !have.has(x.id));
      const a = await ask('이 파일의 기록을 합칠까요?', h('p', {}, `지금 없는 기록 ${add.length}개를 더해요. 지금 있는 기록은 그대로 남아요. 설정은 더 나중에 바꾼 쪽이 남아요.`), [['취소', 'no'], ['합치기', 'yes', true]]); if (a !== 'yes') return;
      let saved = 0; for (let i = 0; i < add.length; i += 2000) saved += (await store.api('/api/log', add.slice(i, i + 2000))).saved; if (j.settings && Object.keys(j.settings).length) await store.api('/api/settings', j.settings); await store.refresh(true); toast(`기록 ${saved}개를 합쳤어요.`);
    } catch { toast('이 파일은 읽을 수 없어요. 이 사이트에서 받은 기록 파일인지 확인해 주세요.', 4000); }
  }
  draw(); const off = store.on(draw); return { el, destroy: off };
}

// ── 설정 ────────────────────────────────────────────────────
export function setupPage({ store, player, setTheme }) {
  const el = h('main', { class: 'setup' }), P = store.prefs, link = source.alone ? null : h('section', { class: 'link' }), hp = source.alone ? source.box() : linkBox({ store, player });
  const qr = (url) => { const m = qrMatrix(url), n = m.length + 8; return svg('svg', { viewBox: `0 0 ${n} ${n}`, class: 'qr', role: 'img', 'aria-label': '아이패드 연결 QR 코드', 'shape-rendering': 'crispEdges' }, svg('rect', { width: n, height: n, fill: '#fff' }), svg('path', { d: qrPath(m), fill: '#000' })); };
  async function drawLink() {
    if (!link) return;
    if (!store.here) { fill(link, h('h2', {}, '이 기기'), h('p', {}, store.online ? '맥과 연결돼 있어요. 연습 기록이 맥에 저장돼요.' : '지금은 맥과 연결이 끊겼어요. 기록은 이 기기에 모아 두었다가 다시 연결되면 보내요.'), store.queue.length > 0 && h('p', {}, `보내기를 기다리는 기록 ${store.queue.length}개`), tips()); return; }
    try {
      const i = await store.api('/api/info'), [name, ...ips] = i.urls, go = (u) => `${u}?k=${i.code}`; const box = h('div', { class: 'qrbox' }, qr(go(name))); let at = 0; const all = [name, ...ips];
      fill(link, h('h2', {}, '아이패드 연결'), h('div', { class: 'linkrow' }, box, h('div', {}, h('ol', {}, h('li', {}, '아이패드를 이 맥과 같은 와이파이에 연결해요.'), h('li', {}, '아이패드 카메라로 QR 코드를 비추고, 뜨는 주소를 눌러요.'), h('li', {}, 'Safari에서 공유 버튼을 누르고 "홈 화면에 추가"를 하면 앱처럼 열려요.')),
        h('dl', {}, h('dt', {}, '주소'), h('dd', {}, name), h('dt', {}, '접속번호'), h('dd', {}, i.code)), ips.length > 0 && btn('안 열리면 다른 주소로', (e) => { at = (at + 1) % all.length; fill(box, qr(go(all[at]))); link.querySelector('dd').textContent = all[at]; e.currentTarget.textContent = at ? '처음 주소로' : '안 열리면 다른 주소로'; }, { class: 'plain' }))), i.pad && h('div', { class: 'linkrow' }, h('div', { class: 'qrbox' }, qr(i.pad)), h('div', {}, h('h3', {}, '맥 없이 아이패드만으로'), h('p', {}, '아이패드 카메라로 이 QR 코드를 비추면, 맥을 켜지 않아도 되는 퍼커션 연습이 열려요. 비밀번호는 올릴 때 정한 거예요. 키트나 빠르기를 바꿨거나 반주를 넣었으면 "아이패드용 올리기" 파일을 다시 눌러 주세요.'), h('dl', {}, h('dt', {}, '주소'), h('dd', {}, i.pad)))), !i.lan && h('p', { class: 'warn' }, '지금은 이 맥에서만 열리게 켜져 있어요. "연습 시작" 파일로 켜면 아이패드에서도 열려요.'), tips());
    } catch { fill(link, h('h2', {}, '아이패드 연결'), h('p', {}, '연결 정보를 가져오지 못했어요. "연습 시작" 파일로 다시 켜 주세요.')); }
  }
  const tips = () => h('ul', { class: 'notes' }, h('li', {}, '연습하는 동안 맥이 켜져 있어야 해요. 곡을 한 번 연 뒤에는 맥이 잠들어도 그 곡은 계속 칠 수 있어요.'), h('li', {}, '연습 중에 화면이 꺼지면, 아이패드의 설정 > 디스플레이 및 밝기 > 자동 잠금을 15분으로 바꿔 주세요.'), h('li', {}, '아이패드 이어폰 단자나 USB-C 어댑터에서 나온 선을 HPD-20 뒤쪽 MIX IN에 꽂으면, 메트로놈과 내 연주를 헤드폰 하나로 같이 들을 수 있어요.'));
  const day = (key, label, say) => h('label', { class: 'dayrow' }, h('span', {}, h('b', {}, label), h('small', {}, say)), h('input', { type: 'date', value: store[key], onchange: (e) => { const v = e.target.value; if (!/^\d{4}-\d\d-\d\d$/.test(v)) return; const n = { start: store.start, goal: store.goal, concert: store.concert, [key]: v }; if (n.start >= n.goal || n.goal > n.concert) { toast('시작하는 날, 모두 익히는 날, 공연 날이 차례대로여야 해요.', 4000); e.target.value = store[key]; return; } store.set(key, v); toast('날짜를 바꿨어요. 곡마다 목표 날짜도 다시 나눴어요.'); } }));
  function draw() {
    fill(el, h('h1', {}, '설정'), hp.el, link,
      h('section', {}, h('h2', {}, '날짜'), day('concert', '공연하는 날', '정확한 날짜가 정해지면 바꿔 주세요.'), day('goal', '16곡을 모두 익히는 날', '이날까지 곡마다 똑같이 나눠서 목표 날짜를 정해요.'), day('start', '시작하는 날', '')),
      h('section', {}, h('h2', {}, '쓰는 법'), h('ul', { class: 'notes' }, ['처음 화면에서 "시작하기"를 누르면 손 풀기, 오늘의 곡을 처음부터 끝까지 몇 번, 전에 익힌 곡 한 번이 차례로 나와요. 한 번 치고 나서 틀린 마디가 있으면 그 마디만 다시 쳐요.', `곡마다 다섯 단계예요: ${LEVELS.slice(1).map((l) => l.name).join(' → ')}. 3단계까지 마치면 익힌 곡이고, 다음 곡으로 넘어가요.`, ['곡 이름 앞의 그림은 어느 합창단 노래인지 알려 줘요: ', store.choirs.map((c, i) => [i > 0 && ', ', h('span', { class: 'sg' }, badge(c), c.name)]), '. 익힌 만큼 제목에 형광펜이 칠해져요.'], '오른쪽에서 다가오는 글자가 노란 선에 닿을 때 치면 돼요. 다음에 칠 패드는 왼쪽 패드 그림에서 테두리가 미리 굵어져요.', '악보 밑에도 칠 소리가 글자로 있어요. 높이가 패드 자리예요: 맨 위는 바깥 테두리, 맨 밑은 아래쪽 큰 패드. D-BEAM으로 치는 "샤"는 그 위에 "D-BEAM"이라고 적혀 있어요. 연한 글자는 여리게, 굵은 테두리는 세게, 빗금은 굴리기예요.', '글자 네모의 왼쪽이 뾰족하면 왼손, 오른쪽이 뾰족하면 오른손, 양쪽이 뾰족하면 두 손이에요. 편한 손을 골라 둔 거라, 다른 손으로 쳐도 틀린 게 아니에요.', '치는 동안 악보가 저절로 내려가서 다음 줄의 노래와 칠 글자가 미리 보여요. 손으로 다른 곳을 넘겨 보던 중이면, "연주 위치로 돌아가기"를 눌러 치던 곳으로 돌아와요.', '방금 친 곳을 다시 치고 싶으면 "한 마디 뒤로"를 눌러요. 멈추지 않고 바로 이어지고, 두 번 누르면 두 마디 앞이에요. 그 번은 연속 횟수에 세지 않아요.', '마디를 골라 되풀이하던 것을 풀려면 "처음으로"를 누르거나, 그 마디를 한 번 더 눌러요.', '틀리면 "틀렸어요"를 눌러 주세요. 막 끝난 직후에 눌러도 돼요.' + (source.alone ? '' : ' HPD-20을 맥에 꽂으면 안 눌러도 저절로 확인해요.'), '끝까지 쳐서 틀린 곳이 5마디 이하면 다음 번은 5% 빨라져요. 마디를 되풀이할 때는 3번 연속 깨끗하면 5% 빨라지고, 2번 연속 틀리면 5% 느려져요.', source.alone ? '악보와 멜로디는 파트 연습 사이트와 같아요. 거기서 고친 것은 맥에서 아이패드용을 다시 올리면 여기에도 들어와요.' : '악보와 멜로디는 파트 연습 사이트를 따라가요. 거기서 고치면 여기도 다음에 열 때 저절로 바뀌고, 어느 곡 몇 마디인지 처음 화면에 나와요.', '아래쪽 "멜로디"를 누르면 노래 가락을 피아노 소리로 같이 들려줘요. 한 번 더 누르면 꺼져요. 크기는 설정 → 소리에서 바꾸고, 거기서 멜로디만 들어 볼 수도 있어요.', '곡 중간부터 치려면 악보에서 그 마디를 누르고 "여기서부터 시작"을 눌러요. 처음으로 돌아가려면 아래쪽의 "처음으로"를 눌러요. 마디를 골라 되풀이하거나 리듬을 고치는 것도 마디를 눌러서 해요.', '키보드가 있으면 스페이스바로 시작과 멈춤, 엔터로 "틀렸어요", 위아래 화살표로 속도를 바꿔요.'].map((x) => h('li', {}, x))), h('p', { class: 'by' }, '피아노 소리: Salamander Grand Piano, Alexander Holm, CC BY 3.0 (연습용으로 다듬었어요)')),
      h('section', {}, h('h2', {}, '화면'), seg([['auto', '기기 설정대로'], ['light', '밝게'], ['dark', '어둡게']], P.theme, (v) => { store.pref('theme', v); setTheme(); }, '화면 밝기')));
    drawLink();
  }
  draw(); const off = store.on((w) => { if (w === 'net' || w === 'state') drawLink(); }); return { el, destroy: () => { off(); hp.destroy(); } };
}

/** 연습이 끝났을 때 보여 주는 정리. before: 시작할 때의 곡 단계와, 그때까지 끝까지 친 가장 빠른 속도 */
export function summary({ store, since, before, stage }) {
  const logs = store.logs.filter((e) => e.t >= since), sec = logs.reduce((a, e) => a + (e.sec || 0), 0), up = [], songs = [...new Set(logs.map((e) => e.song))].filter((id) => store.by[id]), of = (id) => (songs.length > 1 ? `${store.by[id].title} ` : '');
  for (const id of songs) { const l = store.lvl(id), was = before.lvl.get(id) ?? 0; if (l > was) up.push(h('b', {}, `${store.by[id].title}: ${l}단계 "${LEVELS[l].name}"까지 마쳤어요!`)); }
  for (const id of songs) {
    const st = store.stats(id), was = before.best.get(id) ?? 0, bad = new Set(logs.filter((e) => e.song === id).flatMap((e) => e.miss ?? [])), good = st.bars.filter((b) => bad.has(b.n) && b.base.at(-1)?.ok).map((b) => b.n);
    if (st.fullBest > was + 0.001) up.push(`${of(id)}끝까지 친 가장 빠른 속도: ${was ? `${pct(was)} → ` : '처음으로 '}${pct(st.fullBest)}`); if (good.length) up.push(`${of(id)}틀렸다가 고친 곳: ${spans(good)}마디`);
  }
  const fulls = logs.filter((e) => e.kind === 'full'), how = (e) => (e.done ? (e.miss?.length ? `틀린 곳 ${e.miss.length}마디` : '깨끗하게 끝까지') : '중간에 놓침');
  return h('div', {}, h('p', {}, stage ? `${fulls.length}곡을 ${mins(sec)} 동안 이어서 쳤어요.` : `${mins(sec)} 동안 ${logs.filter((e) => e.kind === 'pass' || e.kind === 'full').length}번 쳤어요.`),
    stage && fulls.length > 0 && h('ul', { class: 'result' }, fulls.map((e) => h('li', {}, h('b', {}, store.by[e.song]?.title), h('span', {}, `${how(e)}${e.hr != null ? `, 맞은 음 ${pct(e.hr)}` : ''}`)))),
    !stage && fulls.length > 0 && h('ul', { class: 'result' }, fulls.map((e) => h('li', {}, h('b', {}, `${of(e.song)}처음부터 끝까지`), h('span', {}, `${pct(e.v)} 속도, ${how(e)}`)))),
    !stage && up.length > 0 && [h('h3', {}, '좋아진 곳'), h('ul', { class: 'notes' }, up.slice(0, 8).map((x) => h('li', {}, x)))]);
}
