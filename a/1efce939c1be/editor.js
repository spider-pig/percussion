// 리듬 고치기 창: 칸을 눌러 음을 넣고 뺀다. 한 마디만, 같은 리듬 모두, 또는 여러 마디에 한꺼번에 적용한다.
import { h, icon, btn, seg, toast, fill } from './dom.js';
import * as T from './timeline.js';
import { rowsFor, roleSay } from './pads.js';

export function editRhythm({ store, player, song, raw, n, kit }) {
  return new Promise((done) => {
    const id = song.id, ticks = T.barTicks(song, n), pat = song.bars[n], [, , den] = T.meterAt(song, n), size = den === 8 ? 18 : 12, key = store.rhythmKey(id), filled = !!T.fillOf(song, n);
    const same = pat && !filled ? Object.keys(song.bars).filter((k) => song.bars[k] === pat).map(Number) : [];
    const names = kit.names, has = new Set([...Object.values(song.patterns).flatMap((p) => p.hits), ...Object.values(song.deco ?? {}).flat(), ...Object.values(song.fills ?? {}).flatMap((f) => f.hits)].map((x) => T.ROLE_KEYS[x[1]])), extra = (r) => 'CTJA'.includes(r) && Object.keys(song.deco ?? {}).length > 0;      // 이 곡에 나오는 소리만 줄로 보여 준다
    const ALL = rowsFor(kit); let ROWS = ALL.filter((r) => has.has(r)), grid = new Map(), step = [], tool = 2, scope = 'one', upto = n, changed = false; if (!ROWS.length) ROWS = ALL.filter((r) => names[r]);

    const load = (hits) => {
      grid = new Map(hits.map(([k, r, vel, roll, flag]) => [`${T.ROLE_KEYS[r]}:${k}`, { vel, roll: roll || 0, flag: (flag || '').replace('fd', '') }])); step = [];      // 필인 마디를 직접 고치면 그 마디는 모든 단계에서 고친 대로 친다
      for (let a = 0; a < ticks; a += size) { const off = hits.map((x) => x[0]).filter((k) => k >= a && k < a + size).map((k) => k - a), fits = (s) => off.every((k) => k % s === 0); step.push(size === 18 ? (fits(3) ? 3 : 1) : fits(song.tempo[0].swing || T.tempoAt(song, n).swing ? 4 : 3) ? (T.tempoAt(song, n).swing ? 4 : 3) : fits(4) ? 4 : fits(3) ? 3 : 1); }
    };
    load(T.hitsOf(song, n));
    const hits = () => [...grid].map(([q, x]) => { const [r, k] = q.split(':'); return [+k, T.ROLE_KEYS.indexOf(r), x.vel, x.roll, x.flag]; }).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const covering = (r, k) => { for (const [q, x] of grid) { const [rr, kk] = q.split(':'); if (rr === r && x.roll && +kk < k && +kk + x.roll > k) return q; } return null; };

    function tap(r, k, end) {
      const q = `${r}:${k}`, has = grid.get(q), over = covering(r, k);
      if (over) { const x = grid.get(over); x.roll = k - +over.split(':')[1]; if (x.roll < 3) grid.delete(over); }
      else if (tool === 'r') {
        if (has?.roll) grid.delete(q); else { const before = [...grid].find(([z, x]) => z.startsWith(`${r}:`) && x.roll && +z.slice(2) + x.roll === k); if (before && !has) before[1].roll += end - k; else grid.set(q, { vel: 2, roll: end - k, flag: extra(r) ? 'd' : '' }); for (const z of [...grid.keys()]) if (z.startsWith(`${r}:`) && +z.slice(2) > k && +z.slice(2) < end) grid.delete(z); }
      } else if (has && !has.roll && has.vel === tool) grid.delete(q); else grid.set(q, { vel: tool, roll: 0, flag: has?.flag ?? (extra(r) ? 'd' : '') });
      draw(); feed();
    }

    const more = h('select', { 'aria-label': '소리 더하기', onchange: () => { ROWS = ALL.filter((r) => ROWS.includes(r) || r === more.value); draw(); } }), board = h('div', { class: 'grid' }), scopeBox = h('div', { class: 'scope' });
    function draw() {
      board.style.setProperty('--n', ROWS.length); const rest = ALL.filter((r) => names[r] && !ROWS.includes(r)); fill(more, h('option', { value: '' }, '소리 더하기'), ...rest.map((r) => h('option', { value: r }, r === 'A' ? roleSay(names, r) : names[r].join(' ')))); more.hidden = !rest.length;
      const cols = step.map((s, g) => Math.ceil(Math.min(size, ticks - g * size) / s));
      fill(board, h('div', { class: 'gn' }, h('span', {}), ROWS.map((r) => h('span', {}, h('i', { class: `sw r-${r}` }), roleSay(names, r)))), ...step.map((s, g) => {
        const a = g * size, end = Math.min(ticks, a + size);
        return h('div', { class: 'gg', style: { flex: `${cols[g]} 1 0` } }, size === 12 && end - a === 12 ? btn(s === 4 ? '넷으로 나누기' : '셋으로 나누기', () => { const nx = s === 4 ? 3 : 4; for (const z of [...grid.keys()]) { const k = +z.slice(2); if (k >= a && k < end && (k - a) % nx) grid.delete(z); } step[g] = nx; draw(); feed(); }, { class: 'gh', 'aria-label': `${g + 1}박을 ${s === 4 ? '넷' : '셋'}으로 나누기` }) : h('span', { class: 'gh' }, `${g + 1}박`),
          ROWS.map((r) => h('div', { class: 'gr' }, Array.from({ length: cols[g] }, (_, c) => {
            const k = a + c * s, x = grid.get(`${r}:${k}`), cov = !x && covering(r, k), state = x ? (x.roll ? '굴리기' : ['', '여리게', '보통', '세게'][x.vel]) : cov ? '굴리는 중' : '비어 있음';
            return h('button', { type: 'button', class: `gc r-${r}${x ? ` v${x.vel}${x.roll ? ' roll' : ''}` : cov ? ' roll cov' : ''}`, 'aria-label': `${roleSay(names, r)} ${g + 1}박 ${c + 1}번째 칸, ${state}`, onclick: () => tap(r, k, end) });
          }))));
      }));
    }

    // 들어 보기: 이 한 마디만 이어서 되풀이한다
    const tl = () => T.buildTimeline({ ...song, tune: null, first: n, last: n, order: [[n, n]], flex: [], fermata: [], systems: [], patterns: { e: { ticks, hits: hits() } }, bars: { [n]: 'e' } });
    const feed = () => { if (player.playing) player.tl = tl(); };
    const hear = btn([icon('sound', 22), h('span', {}, '들어보기')], async () => {
      if (player.playing) { player.halt(); hear.lastChild.textContent = '들어보기'; return; } if (!(await player.unlock())) return;
      player.sounds = T.ROLE_KEYS.map((k) => kit.voice[k]); player.setVol('guide', 0.8); player.start({ tl: tl(), i0: 0, i1: 0, gap: false, level: 'beat', guide: 'on' }); hear.lastChild.textContent = '멈추기';
    }, { class: 'plain' });

    function drawScope() {
      const opts = [['one', '이 마디만'], ...(same.length > 1 ? [['same', `같은 리듬 ${same.length}마디 모두`]] : []), ['to', '여러 마디에']], step1 = (d) => { upto = Math.min(song.last, Math.max(n + 1, upto + d)); drawScope(); };
      fill(scopeBox, h('b', {}, '어디에 적용할까요?'), seg(opts, scope, (v) => { scope = v; if (v === 'to' && upto <= n) upto = Math.min(song.last, n + 7); drawScope(); }, '적용할 곳'), scope === 'same' && Object.keys(song.deco ?? {}).length ? h('p', { class: 'hint' }, Object.keys(song.fills ?? {}).length ? '심벌, 차임, 필인은 그대로 두고 중심 리듬만 바꿔요.' : '심벌, 차임 같은 꾸밈은 그대로 두고 중심 리듬만 바꿔요.') : scope === 'to' ? h('div', { class: 'upto' }, `${n}마디부터`, btn(icon('minus', 20), () => step1(-1), { 'aria-label': '줄이기' }), h('b', {}, `${upto}마디`), btn(icon('plus', 20), () => step1(1), { 'aria-label': '늘리기' }), '까지') : '');
    }

    function save() {
      const e = store.val(key, {}), out = { patterns: { ...e.patterns }, bars: { ...e.bars } }, body = { ticks, hits: hits() }; let skipped = 0;
      if (scope === 'same' && pat) out.patterns[pat] = { ticks, hits: body.hits.filter((x) => !x[4].includes('d')) };      // 꾸밈은 마디마다 다르니 뼈대만 바꾼다
      else {
        const list = scope === 'to' ? Array.from({ length: upto - n + 1 }, (_, i) => n + i) : [n]; let name = null;
        if (body.hits.length) { let k = 1; const all = { ...raw.patterns, ...out.patterns }; while (all[`내 리듬 ${k}`]) k++; name = `내 리듬 ${k}`; out.patterns[name] = body; }
        for (const m of list) { if (T.barTicks(song, m) === ticks) out.bars[m] = name; else skipped++; }
        const used = new Set(Object.values(out.bars)); for (const p of Object.keys(out.patterns)) if (p.startsWith('내 리듬 ') && !used.has(p)) delete out.patterns[p];     // 안 쓰게 된 것은 정리
      }
      store.set(key, out); changed = true; toast(skipped ? `저장했어요. 박자가 다른 ${skipped}마디는 그대로 두었어요.` : '리듬을 저장했어요.'); d.close();
    }
    function original() {
      const e = store.val(key, {}), out = { patterns: { ...e.patterns }, bars: { ...e.bars } }; delete out.bars[n]; const p = raw.bars[n]; if (p) delete out.patterns[p];
      const used = new Set(Object.values(out.bars)); for (const q of Object.keys(out.patterns)) if (q.startsWith('내 리듬 ') && !used.has(q)) delete out.patterns[q];
      store.set(key, out); changed = true; toast('처음 리듬으로 돌렸어요.'); d.close();
    }

    const e0 = store.val(key, {}), edited = (e0.bars && n in e0.bars) || (raw.bars[n] && e0.patterns?.[raw.bars[n]]);
    const from = h('select', { 'aria-label': '다른 리듬 가져오기', onchange: () => { const p = song.patterns[from.value]; if (p) { load(p.hits); draw(); feed(); } from.value = ''; } }, h('option', { value: '' }, '다른 리듬 가져오기'), Object.entries(song.patterns).filter(([k, p]) => p.ticks === ticks && k !== pat).map(([k]) => h('option', { value: k }, /^\d+마디$/.test(k) ? `${k} 리듬` : k)));
    const d = h('dialog', { class: 'dlg edit' }, h('header', {}, h('h2', {}, `${n}마디 리듬`), h('p', {}, '칸을 누르면 들어가고, 다시 누르면 빠져요.'), btn(icon('close'), () => d.close(), { class: 'iconb', 'aria-label': '닫기' })),
      h('div', { class: 'tools' }, seg([[2, '보통'], [3, '세게'], [1, '여리게'], ['r', '굴리기']], tool, (v) => { tool = v; }, '넣을 음'), from, more, btn('비우기', () => { grid.clear(); draw(); feed(); }, { class: 'plain' }), hear),
      board, scopeBox, h('div', { class: 'dlg-act' }, edited ? btn('처음 리듬으로', original, { class: 'plain left' }) : '', btn('취소', () => d.close(), { class: 'plain' }), btn('저장', save, { class: 'main' })));
    d.addEventListener('close', () => { player.halt(); d.remove(); done(changed); });
    draw(); drawScope(); document.body.append(d); d.showModal();
  });
}
