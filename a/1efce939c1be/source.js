// 맥 없이 쓰는 아이패드용의 자료 창고. 올릴 폴더를 만들 때(tools/pad.mjs) web/source.js 자리에 들어간다.
// 곡, 악보, 키트, 반주는 잠긴 채로 올라가 있어서, 비밀번호로 꺼낸 열쇠로 이 기기 안에서 푼다. 비밀번호는 어디에도 보내지 않고, 기기에는 풀고 난 열쇠만 남긴다.
// 연습 기록과 설정은 이 기기 안에만 둔다(IndexedDB). 맥의 기록과는 따로다.
import { cleanLog, mergeSettings } from './record.js';
import { askPassword, aboutPad, keepAll } from './gate.js';

const KEEP = 'pp.key', HERE = new URL('./', import.meta.url), ROOT = new URL('../../', HERE), VER = HERE.pathname.split('/').at(-2);      // 화면 파일은 a/<판>/에 있다. 판이 다르면 폴더도 달라서 옛것과 새것이 섞이지 않는다
const text = new TextEncoder(), read = (b) => JSON.parse(new TextDecoder().decode(b)), raw = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const get = async (at, base, how) => { const r = await fetch(new URL(at, base), how); if (!r.ok) throw Object.assign(new Error(`없음 ${r.status}`), { status: r.status }); return new Uint8Array(await r.arrayBuffer()); };

// ── 잠긴 것 풀기 ── 잠그는 쪽은 tools/pad.mjs. 묶음마다 앞 12바이트가 iv, 이름을 함께 확인한다
const norm = (s) => s.normalize('NFKC').toLowerCase().replace(/[\s\u200b-\u200d\ufeff]+/g, '');                                              // 띄어쓰기와 대소문자는 따지지 않는다(tools/pad.mjs와 같아야 한다)
const aes = (b) => crypto.subtle.importKey('raw', b, 'AES-GCM', false, ['decrypt']);
const unseal = async (k, name, b) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: text.encode(name) }, k, b.subarray(12)));
/** 비밀번호 → 열쇠(틀리면 null) */
async function turn(lock, pw) {
  const base = await crypto.subtle.importKey('raw', text.encode(norm(pw)), 'PBKDF2', false, ['deriveBits']), bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: raw(lock.salt), iterations: lock.iter }, base, 256), k = await aes(bits);
  try { return await unseal(k, `key:${lock.id}`, raw(lock.key)); } catch { return null; }
}
// 열쇠는 둘까지 둔다: 비밀번호를 바꿔 올린 뒤 새것을 다 받기 전에 인터넷이 끊기면, 받아 둔 옛것으로라도 열려야 한다
const keys = () => { try { const o = JSON.parse(localStorage.getItem(KEEP)); return Array.isArray(o) ? o : []; } catch { return []; } };
const recall = (lock) => { const L = keys(), o = L.find((x) => x.id === lock.id); try { return o ? raw(o.key) : L.length ? 'old' : null; } catch { return null; } };
const remember = (lock, b) => { try { localStorage.setItem(KEEP, JSON.stringify([{ id: lock.id, key: btoa(String.fromCharCode(...b)) }, ...keys().filter((x) => x.id !== lock.id)].slice(0, 2))); } catch { /* 저장이 막힌 기기에서는 열 때마다 묻는다 */ } };
const forget = () => { try { localStorage.removeItem(KEEP); } catch { /* 없어도 됨 */ } };
let key = null, index = null;
const sealed = async (name, file, how) => unseal(key, name, await get(`d/${file}`, ROOT, how));

// ── 이 기기의 기록과 설정 ──
let db = null, had = null; const logs = [], ids = new Set(), mine = {};
const openDB = () => (db ??= new Promise((ok, no) => {
  const r = indexedDB.open('percussion-practice', 1); r.onupgradeneeded = () => { r.result.createObjectStore('logs', { keyPath: 'id' }); r.result.createObjectStore('settings'); };
  r.onsuccess = () => { const d = r.result; d.onclose = () => { db = null; }; d.onversionchange = () => { d.close(); db = null; }; ok(d); }; r.onerror = () => no(r.error);
}).catch((e) => { db = null; throw e; }));
/** 창고에서 할 일 하나. 아이패드가 앱을 재웠다 깨우면 연결이 끊겨 있을 때가 있어서, 안 되면 새로 열어 한 번 더 한다 */
async function job(mode, f, again = true) {
  try {
    const d = await openDB(); return await new Promise((ok, no) => { const t = d.transaction(['logs', 'settings'], mode), out = f(t.objectStore('logs'), t.objectStore('settings')); t.oncomplete = () => ok(out?.map((r) => r.result)); t.onerror = t.onabort = () => no(t.error ?? new Error('저장하지 못했어요')); });
  } catch (e) { db = null; if (!again) throw e; return job(mode, f, false); }
}
/** 처음 한 번만 모두 읽는다 */
const ready = () => (had ??= job('readonly', (L, S) => [L.getAll(), S.getAll(), S.getAllKeys()]).then(([l, v, k]) => { for (const e of l) if (!ids.has(e.id)) { ids.add(e.id); logs.push(e); } k.forEach((name, i) => { mine[name] = v[i]; }); }).catch((e) => { had = null; throw e; }));
/** 맥에서 올릴 때 들어 있던 설정(키트, 편곡, 고친 리듬, 날짜)에 이 기기에서 바꾼 것을 얹는다. 더 나중에 바꾼 쪽이 남는다 */
const settings = () => { const s = {}; mergeSettings(s, index.given); mergeSettings(s, mine); return s; };

/** 새로 올린 것이 있는지. 모르면 지금 것으로 본다 */
async function newest() { if (navigator.onLine === false) return VER; try { return read(await get('now.json', ROOT, { cache: 'no-store', signal: AbortSignal.timeout(4000) })).v || VER; } catch { return VER; } }

const API = {
  async state(q) { await ready(); return { logs, settings: settings(), here: false, trial: false, web: q === 'new' ? await newest() : VER, news: index.news ?? [], stuck: [] }; },
  async log(_, body) {
    await ready(); const fresh = [], seen = new Set(); let bad = 0; for (const x of Array.isArray(body) ? body.slice(0, 20000) : []) { const e = cleanLog(x); if (!e) bad++; else if (!ids.has(e.id) && !seen.has(e.id)) { seen.add(e.id); fresh.push(e); } }
    if (fresh.length) { await job('readwrite', (L) => { for (const e of fresh) L.put(e); }); for (const e of fresh) { ids.add(e.id); logs.push(e); } } return { saved: fresh.length, bad };
  },
  async settings(_, body) { await ready(); const next = { ...mine }, names = mergeSettings(next, body); if (names.length) { await job('readwrite', (_, S) => { for (const k of names) S.put(next[k], k); }); Object.assign(mine, next); } return { saved: names.length, settings: settings() }; },
  async band() { return index.bands ?? []; },
};

export const source = {
  alone: true,
  off: '기록을 아직 저장하지 못했어요. 다시 해 보고 있어요',
  sorry: '인터넷 연결을 확인하고 다시 열어 주세요. 한 번 열고 나면 인터넷 없이도 열려요.',
  /** 열쇠를 꺼내고 목록을 푼다. 기억해 둔 열쇠가 없으면 비밀번호를 묻는다 */
  async open(app) {
    if (!globalThis.crypto?.subtle) { this.sorry = '주소가 https로 시작하는지 확인해 주세요. 그래도 안 되면 아이패드를 새 버전으로 업데이트해 주세요.'; throw new Error('subtle'); }
    const lock = read(await get('lock.json', HERE)); let b = recall(lock);
    for (;;) {
      if (!(b instanceof Uint8Array)) { b = await askPassword(app, { changed: b === 'old', turn: (pw) => turn(lock, pw) }); remember(lock, b); } key = await aes(b);
      try { index = read(await sealed('index', lock.index)); break; } catch (e) { if (e.status || e instanceof TypeError) throw e; forget(); b = null; }      // 기억해 둔 열쇠가 맞지 않으면 다시 묻는다
    }
    keepAll(new URL('sw.js', ROOT));
  },
  async api(path, body) { const [, name, q] = /^\/api\/(\w+)(?:\?(\w+))?$/.exec(path) ?? [], f = Object.hasOwn(API, name ?? '') && API[name]; if (!f) throw new Error('아이패드용에는 없어요'); return f(q, body); },
  data: async (name, how) => read(await sealed(name, index.files[name], how)),
  band: async (info) => (await sealed(`b:${info.song}`, index.files[`b:${info.song}`])).buffer,
  putBand() { throw new Error('반주 녹음은 맥에서 넣어 주세요.'); },
  scan: () => '',
  midi: () => null,
  /** 설정 화면의 "이 아이패드" 칸 */
  box: () => aboutPad({ lock() { forget(); location.reload(); } }),
};
