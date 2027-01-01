// 처음 화면: 오늘 연습(하루 한 곡)과, 합창단별로 나눈 16곡이 어디까지 왔는지
import { h, icon, btn, ask, fill } from './dom.js';
import { makeDay, byDay, dayKey, dayNo, streak, daysTo, noon, LEVELS, LEARNED, levelSay } from './plan.js';
import { dotsOf } from './practice.js';
import { padMap } from './pads.js';
import { crest, badge, named, partOf } from './choir.js';
import { spans } from './cue.js';
import { pct, mins, dateK, dateS, weekday, josa } from './say.js';

export const LAST = 28;                                                // 공연 전 리허설 기간(일)
/** 지금이 어느 때인지: learn 배우기 → firm 다지기 → stage 리허설 → after 공연 뒤 */
export function phaseOf(store, now = Date.now()) { const left = daysTo(store.concert, now); return left < 0 ? 'after' : left <= LAST ? 'stage' : daysTo(store.goal, now) >= 0 ? 'learn' : 'firm'; }
export const rehearsal = (store, ids, lvl) => ids.map((song) => ({ kind: 'full', song, v: 1, lvl: lvl || store.next(song), show: true }));
/** 제목을 얼마나 칠할지(0~100). 익힌 곡(3단계)이면 다 칠한다. */
export const inkOf = (st) => Math.round(100 * (st.lvl >= LEARNED ? 1 : Math.max([0, 0.4, 0.7][st.lvl], Math.min(0.9, st.level * 0.5 + st.lvl * 0.1))));

/** 파트 연습 사이트에서 새로 가져온 것 { songs: '곡 몇 마디 · 곡 몇 마디', stuck: '아직 못 가져온 것', done: "확인"을 누르면 적어 둘 것 }. 알릴 것이 없으면 null. 확인하거나 두 주가 지나면 더 알리지 않는다 */
export function newsOf(store, now = Date.now()) {
  const seen = store.val('news', {}), by = new Map(), NAME = { 합창단: '합창단 목록', '그리는 코드': '악보 모양', 전체: '고친 악보' }; for (const x of store.news) if (x.t > (seen.t ?? 0) && x.t > now - 14 * 86400000) for (const [id, L] of Object.entries(x.got)) if (store.by[id]) by.set(id, [...new Set([...(by.get(id) ?? []), ...L])]);
  const bars = (L) => { const s = spans(L).split(', '); return s.length > 4 ? `${s.slice(0, 3).join(', ')}마디 등 모두 ${L.length}마디` : `${s.join(', ')}마디`; }, say = [...by].map(([id, L]) => `${store.by[id].title} ${bars(L)}`), key = store.stuck.join(), stuck = key && key !== seen.s ? store.stuck.map((k) => store.by[k]?.title ?? NAME[k] ?? k).join(', ') : '';
  return say.length || stuck ? { songs: say.length > 3 ? `${[...by.keys()].slice(0, 3).map((id) => store.by[id].title).join(', ')} 등 ${say.length}곡` : say.join(' · '), stuck, done: { t: Math.max(seen.t ?? 0, ...store.news.map((x) => x.t)), s: key } } : null;
}

/** 오늘 연습할 곡 바꾸기 */
async function pickSong(store, now) {
  const t = store.today(now), plan = store.picked(now) && store.today(now, true).id, close = (v) => (e) => e.currentTarget.closest('dialog').close(v);
  const v = await ask('오늘은 어떤 곡을 할까요?', h('div', { class: 'pickset' }, plan && plan !== t.id && h('ul', { class: 'picks' }, h('li', {}, h('button', { type: 'button', onclick: close('plan') }, h('b', {}, '계획대로'), named(store, plan)))),
    store.choirs.map((c) => h('section', {}, h('h3', {}, crest(c), c.name), h('ul', { class: 'picks' }, store.course.filter((id) => store.choirOf(id) === c).map((id) => h('li', {}, h('button', { type: 'button', 'aria-pressed': String(id === t.id), onclick: close(id) }, h('b', { class: 'bt' }, store.by[id].title), dotsOf(store.lvl(id))))))))), [['닫기', '']], 'pickdlg');
  if (v === 'plan') store.set('pick', null); else if (v && store.by[v]) store.set('pick', { day: dayKey(now), id: v });
}

export function homePage({ store, nav }) {
  let edit = false; const el = h('main', { class: 'home' });

  function todayCard(now) {
    const days = byDay(store.logs), today = days.get(dayKey(now)), run = streak(days, now), t = store.today(now), song = store.by[t.id], lvl = store.next(t.id), st = store.stats(t.id, lvl >= LEARNED), review = t.review && store.stats(t.review), phase = phaseOf(store, now), choir = store.choirOf(t.id);
    const auto = store.prefs.auto, plan = makeDay({ st, lvl, review, auto }), short = makeDay({ st, lvl, auto, short: true }), full = plan.filter((x) => x.kind === 'full' && !x.again), again = plan.find((x) => x.again), long = (x) => x.sec ?? store.by[x.song].sec / x.v, sum = (l) => l.reduce((a, x) => a + long(x), 0), kit = store.kitOf(t.id), use = store.useKit(t.id), dk = store.dailyKit(now), m = (l) => `${Math.max(1, Math.round(sum(l) / 60))}분`;
    const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + i); return d.getTime(); }), did = today?.sec >= 900;
    // 공연 직전에는 합창단별로 이어서 치는 날과, 약한 곡을 다듬는 날을 번갈아 권한다
    const side = phase === 'stage' ? store.choirs[dayNo(now) % (store.choirs.length + 1)] : null, ids = side && partOf(store, store.setlist, side.k), steps = side && rehearsal(store, ids);
    return h('section', { class: 'today' },
      h('div', { class: 't1' }, h('p', { class: 'date' }, dateK(now)),
        h('header', {}, h('a', { class: 'tpad', href: `#/kits/${kit.no}`, 'aria-label': `키트 ${kit.no} ${kit.name} 보기` }, padMap({ kit }).el), h('div', {}, h('p', { class: 'who' }, badge(choir), `오늘의 곡 · ${choir.short}`), h('h1', {}, song.title), h('p', { class: 'lvline' }, dotsOf(st.lvl, lvl), h('b', {}, `${lvl}단계 ${LEVELS[lvl].name}`)))),
        h('p', { class: 'lvsay' }, levelSay(lvl, store.song(t.id)), h('span', {}, `키트는 `, h('b', {}, `${use.no} ${use.name}`), '. ', !kit.made && h('a', { href: `#/kits/${kit.no}` }, `${kit.name} 키트 만들기`))),
        steps && h('div', { class: 'stagebox' }, h('b', {}, badge(side), `오늘은 ${side.short} ${ids.length}곡을 이어서 쳐요`), h('p', {}, `약 ${m(steps)}. 틀려도 멈추지 말고 끝까지 가요.`), btn([icon('play', 24), '이어서 치기'], () => nav.session(steps, 'stage'), { class: 'main' }))),
      h('div', { class: 't2' }, h('ol', { class: 'steps' },
        h('li', {}, h('time', {}, '3분'), h('div', {}, h('b', {}, '손 풀기'), h('span', {}, `오늘의 키트 ${dk.no} ${dk.name}: ${dk.say}`))),
        h('li', {}, h('time', {}, m(full)), h('div', {}, h('b', {}, `처음부터 끝까지 ${['', '한', '두', '세', '네'][full.length]} 번`), h('span', {}, `${full[0].v < 1 ? `${pct(full[0].v)} 속도로 시작해요.` : '악보 빠르기로 쳐요.'} 틀린 마디가 있으면 그 마디만 다시 치고 이어 가요.`))),
        again && h('li', {}, h('time', {}, m([again])), h('div', {}, h('b', {}, '전에 익힌 곡 한 번'), h('span', {}, named(store, again.song), `, ${again.lvl}단계 ${LEVELS[again.lvl].name}`)))),
        btn([icon('play', 26), `${did ? '한 번 더 하기' : '시작하기'}, 약 ${m(plan)}`], () => nav.session(plan), { class: 'main big' }),
        h('div', { class: 'alt' }, btn(`바쁜 날은 ${m(short)}만`, () => nav.session(short), { class: 'textb' }), btn('다른 곡 고르기', () => pickSong(store, now), { class: 'textb' }))),
      h('footer', {}, h('div', { class: 'week', role: 'img', 'aria-label': `이번 주에 ${week.filter((x) => days.has(dayKey(x))).length}일 연습했어요` }, week.map((x) => h('span', { class: `${days.has(dayKey(x)) ? 'on' : ''}${dayKey(x) === dayKey(now) ? ' now' : ''}` }, weekday(x)))), h('p', {}, today ? `오늘 ${today.sec < 60 ? '연습을 시작했어요' : `${mins(today.sec)} 연습했어요`}.${did ? ' 오늘 몫은 다 했어요!' : ''}` : '오늘은 아직 시작 전이에요.', run > 1 ? ` ${run}일째 이어서 하고 있어요.` : '')));
  }

  function phases(now) {
    const a = noon(store.start), g = noon(store.goal), z = noon(store.concert), r = Math.max(g, z - LAST * 86400000), all = Math.max(1, z - a), P = phaseOf(store, now), here = now >= a - 43200000 && now <= z + 43200000;
    return h('div', { class: 'phases', role: 'img', 'aria-label': `${dateS(a)}부터 배우기, ${dateS(g)}까지. 그다음 다지기, 마지막 ${LAST}일은 리허설, ${dateS(z)} 공연` }, [['learn', '곡 배우기', a, g], ['firm', '다지기', g, r], ['stage', '리허설', r, z]].map(([k, name, x, y]) => y > x && h('div', { class: k === P ? 'on' : '', style: { flex: `${(y - x) / all} 1 0`, '--f': `${Math.min(100, Math.max(0, ((now - x) / (y - x)) * 100))}%` } }, here && k === P && h('i'), h('b', {}, name), h('span', {}, `~ ${dateS(y)}`))));
  }

  function roadCard(now) {
    const road = store.road(), learned = road.filter((x) => store.lvl(x.id) >= LEARNED).length, due = road.filter((x) => x.to < now).length, n = road.length, today = store.today(now).id, before = now < noon(store.start) - 43200000, left = daysTo(store.concert, now);
    const pace = learned === n ? '이제 단계를 하나씩 더 올려요.' : before ? `${dateS(noon(store.start))}부터 시작하는 계획이에요. 먼저 해 봐도 좋아요.` : learned >= due + 1 ? '계획보다 앞서가고 있어요.' : learned >= due ? '계획대로 가고 있어요.' : `계획보다 ${due - learned}곡 늦었어요. 오늘 한 곡을 마저 해 봐요.`;
    const move = (i, d) => { const c = [...store.course], [x] = c.splice(i, 1); c.splice(i + d, 0, x); store.set('course', c); };
    const song = ({ id, to }) => {
      const s = store.by[id], st = store.stats(id), w = inkOf(st), say = st.lvl >= 5 ? '다섯 단계를 모두 마쳤어요' : st.lvl >= LEARNED ? `다음은 ${LEVELS[st.lvl + 1].name}` : `${dateS(to)}까지 · 키트 ${s.kitNo}`;
      return h('li', { class: id === today ? 'now' : '' }, h('a', { href: `#/song/${id}` }, h('span', { class: 'nm' }, h('b', { class: 'bt', 'data-w': w ? 'on' : '', style: { '--w': w } }, s.title), h('small', {}, id === today && h('em', {}, '오늘'), say)), dotsOf(st.lvl)));
    };
    const sets = () => h('div', { class: 'sets' }, store.choirs.map((c) => { const l = road.filter((x) => store.choirOf(x.id) === c), ok = l.filter((x) => store.lvl(x.id) >= LEARNED).length; return h('section', { class: 'set', 'aria-labelledby': `choir${c.k}` }, h('div', { class: 'lh' }, h('h2', { id: `choir${c.k}` }, crest(c), c.name), h('span', {}, `${l.length}곡 중 ${ok}곡`)), h('ul', { class: 'songs' }, l.map(song))); }));
    const row = ({ id, to }, i) => { const s = store.by[id]; return h('li', {}, h('span', { class: 'no' }, i + 1), h('div', { class: 'nm' }, h('b', { class: 'bt' }, named(store, id)), h('small', {}, store.lvl(id) >= LEARNED ? '익혔어요' : `${dateS(to)}까지`)), btn(icon('up'), () => move(i, -1), { class: 'mv', disabled: !i, 'aria-label': `${josa(s.title, '을', '를')} 위로` }), btn(icon('down'), () => move(i, 1), { class: 'mv', disabled: i === n - 1, 'aria-label': `${josa(s.title, '을', '를')} 아래로` })); };
    return h('section', { class: 'road' }, h('header', {}, h('h2', {}, left > 0 ? `무대까지 ${left}일` : left ? '공연을 마쳤어요' : '오늘이 공연이에요'), h('p', {}, h('b', {}, learned === n ? '16곡을 모두 익혔어요. ' : `${n}곡 중 ${josa(`${learned}곡`, '을', '를')} 익혔어요. `), pace)), phases(now),
      edit ? h('ol', { class: 'order' }, road.map(row)) : sets(),
      h('div', { class: 'roadbar' }, h('p', { class: 'legend' }, edit ? '화살표로 배우는 차례를 바꿔요. 공연 순서는 공연 화면에서 바꿔요.' : '익힌 만큼 제목이 칠해져요. 점은 마친 단계이고, 세 개면 익힌 곡이에요.'), btn(edit ? '다 바꿨어요' : '배우는 차례 바꾸기', () => { edit = !edit; draw(); }, { class: edit ? 'main sm' : 'textb' })));
  }

  function newsLine(now) {
    const x = newsOf(store, now); return x && h('aside', { class: 'news', 'aria-label': '파트 연습 사이트 소식' }, h('p', {}, x.songs && [h('b', {}, '파트 연습 사이트에서 고친 악보를 가져왔어요. '), h('span', {}, `${x.songs}. `)], x.stuck && h('span', {}, `아직 못 가져온 것은 전의 것으로 보여 드려요: ${x.stuck}`)), btn('확인', () => store.set('news', x.done), { class: 'textb' }));
  }

  function draw() { const now = Date.now(), y = scrollY; fill(el, newsLine(now), todayCard(now), roadCard(now)); scrollTo(0, y); }
  draw(); const off = store.on((w) => { if (w !== 'net') draw(); }); return { el, destroy: off };
}
