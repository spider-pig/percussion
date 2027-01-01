// 두 합창단. 이름과 곡은 songs.json에서 오고(파트 연습 사이트의 표 parts/notes/합창단.txt), 로고 그림은 web/choir에 있다.
import { h } from './dom.js';

const LOOK = [[/다시봄/, '다시봄', 'bom', 'leaf'], [/판교여성/, '판교', 'mark', 'mark']];
if (typeof Image === 'function') for (const f of ['mark.svg', 'bom.png', 'leaf.png']) new Image().src = new URL(`./choir/${f}`, import.meta.url);      // 악보 그림들보다 먼저 받아 둔다
/** 이름에 맞는 짧은 이름과 로고를 붙인다. k: 몇 번째 합창단인지 */
export const dress = (c, k) => { const [, short, logo, tag] = LOOK.find(([re]) => re.test(c.name)) ?? [0, c.name]; return { ...c, k, short, logo, tag }; };
/** 합창단 이름 옆에 놓는 로고 */
export const crest = (c) => c?.logo && h('i', { class: `lg lg-${c.logo}`, 'aria-hidden': 'true' });
/** 곡 제목 앞에 놓는 작은 표시. 판교여성합창단은 음자리표, 판교다시봄여성합창단은 새싹 */
export const badge = (c) => c?.tag && h('i', { class: `cb cb-${c.tag}`, role: 'img', 'aria-label': c.name, title: c.name });
/** 여러 합창단의 곡이 섞여 나오는 곳에서 쓰는 곡 이름 */
export const named = (store, id) => h('span', { class: 'sg' }, badge(store.choirOf(id)), store.by[id]?.title ?? id);
/** 차례에서 한 합창단의 곡만. all이면 전체, 아니면 몇 번째 합창단인지 */
export const partOf = (store, list, part) => (part === 'all' ? list : list.filter((id) => store.choirOf(id)?.k === +part));
/** 이어지는 같은 합창단끼리 묶는다: [{ c 합창단, at 첫 곡이 몇 번째인지, ids }] */
export function runsOf(store, list) { const r = []; list.forEach((id, i) => { const c = store.choirOf(id), l = r.at(-1); if (l && l.c === c) l.ids.push(id); else r.push({ c, at: i, ids: [id] }); }); return r; }
