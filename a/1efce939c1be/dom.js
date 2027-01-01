// 화면 부품을 만드는 작은 도구들
const NS = 'http://www.w3.org/2000/svg';
const DIRECT = new Set(['value', 'checked', 'disabled', 'selected']);

function make(el, props, kids) {
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) el.style.setProperty(p, x);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (DIRECT.has(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter((x) => x != null && x !== false && x !== '').map((x) => (x instanceof Node ? x : document.createTextNode(String(x)))));
  return el;
}
export const h = (tag, props, ...kids) => make(document.createElement(tag), props, kids);
export const svg = (tag, props, ...kids) => make(document.createElementNS(NS, tag), props, kids);

const ICON = {
  play: ['M8 5.2v13.6L19 12z', 1], first: ['M6 6v12M18 6.700 10.200 12l7.800 5.300z'], redo: ['M2.9 5.3v5.3h5.3M5 14.9a7.75 7.75 0 1 0 1.85-8.05L2.9 10.6'], stop: ['M7 7h10v10H7z', 1], back: ['M14.5 5.5 8 12l6.5 6.5'], next: ['M9.5 5.5 16 12l-6.5 6.5'], close: ['M6.5 6.5l11 11M17.5 6.5l-11 11'],
  minus: ['M6 12h12'], plus: ['M6 12h12M12 6v12'], sound: ['M5 10v4h3l4 3.5v-11L8 10zM15 9.5a3.6 3.6 0 0 1 0 5M17.3 7.2a7 7 0 0 1 0 9.6'], gear: ['M4.5 8h8M17 8h2.5M4.5 16H7M11.500 16h8M14.700 5.800v4.400M9.300 13.800v4.400'], check: ['M5.500 12.500l4.300 4.300L18.500 8'],
  up: ['M6 14.500 12 8.500l6 6'], down: ['M6 9.500l6 6 6-6'], heart: ['M12 19.200 5.600 12.900a4.100 4.100 0 0 1 5.800-5.800l.6.6.6-.6a4.100 4.100 0 0 1 5.800 5.800z'], print: ['M8 9V4.500h8V9M8 17H5.500V9.500h13V17H16M8 14.500h8v5H8z'], piano: ['M4.500 5.500h15v13h-15zM9.500 5.500v8M14.500 5.500v8M9.500 18.500v-5M14.500 18.500v-5'], link: ['M9.500 14.500l5-5M8 11l-2 2a3.500 3.500 0 0 0 5 5l2-2M16 13l2-2a3.500 3.500 0 0 0-5-5l-2 2'],
  note: ['M9.500 17.300V6.800l9-2v10.500M9.500 17.300a2.500 2.200 0 1 1-5 0 2.500 2.200 0 0 1 5 0zM18.500 15.300a2.500 2.200 0 1 1-5 0 2.500 2.200 0 0 1 5 0z'],
  star: ['M12 4.300l2.350 4.850 5.300.72-3.870 3.700.950 5.280L12 16.300l-4.730 2.550.950-5.280-3.870-3.700 5.300-.72z'], repeat: ['M6 11V9.500A2.500 2.500 0 0 1 8.500 7H18M15.500 4.500 18 7l-2.500 2.500M18 13v1.500a2.500 2.500 0 0 1-2.500 2.500H6M8.500 19.500 6 17l2.500-2.500'],
};
export function icon(name, size = 24) {
  const [d, fill] = ICON[name];
  return svg('svg', { viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', class: `ic ic-${name}` }, svg('path', { d, ...(fill ? { fill: 'currentColor', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linejoin': 'round' } : { fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) }));
}

/** 안을 비우고 다시 채운다. false나 null은 건너뛴다(그냥 replaceChildren에 넣으면 "false"라는 글자가 나온다). */
export const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((x) => x != null && x !== false && x !== true));
export const btn = (label, on, props = {}) => h('button', { type: 'button', ...props, onclick: on }, label);

/** 여러 개 중 하나 고르기 */
export function seg(items, value, on, label) {
  const el = h('div', { class: 'seg', role: 'group', 'aria-label': label });
  const draw = (v) => el.replaceChildren(...items.map(([k, name]) => h('button', { type: 'button', 'aria-pressed': String(k === v), onclick: () => { draw(k); on(k); } }, name)));
  draw(value); el.set = draw; return el;
}

export const toggle = (label, value, on, hint) => h('label', { class: 'tog' }, h('span', {}, label, hint && h('small', {}, hint)), h('input', { type: 'checkbox', role: 'switch', checked: value, onchange: (e) => on(e.target.checked) }), h('i', { 'aria-hidden': 'true' }));

export function slider(label, value, on, { min = 0, max = 100, step = 5, fmt = (v) => `${v}%` } = {}) {
  const out = h('output', {}, fmt(value));
  return h('label', { class: 'sld' }, h('span', {}, label), out, h('input', { type: 'range', min, max, step, value, oninput: (e) => { out.textContent = fmt(+e.target.value); on(+e.target.value); } }));
}

let toastEl, toastT;
export function toast(text, ms = 2600) {
  if (!toastEl) { toastEl = h('div', { class: 'toast', role: 'status' }); document.body.append(toastEl); }
  toastEl.textContent = text; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), ms);
}

/** 화면 가운데 창. 고른 값을 돌려준다(그냥 닫으면 null). */
export function ask(title, body, actions, cls = '') {
  return new Promise((ok) => {
    const d = h('dialog', { class: `dlg ${cls}` }, h('h2', {}, title), h('div', { class: 'dlg-body' }, body), actions && h('div', { class: 'dlg-act' }, actions.map(([label, val, main]) => btn(label, () => d.close(val), { class: main ? 'main' : 'plain' }))));
    d.addEventListener('close', () => { d.remove(); ok(d.returnValue || null); });
    document.body.append(d); d.showModal(); d.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });      // 고르는 창이면 지금 고른 것부터
  });
}
