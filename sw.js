// 아이패드용이 인터넷 없이도 열리게, 화면과 잠긴 곡을 모두 기기에 받아 둔다. VER와 FILES는 tools/pad.mjs가 채운다.
// 새로 올린 것이 늘 먼저다: 첫 화면은 인터넷에서 받고, 안 되거나 4초가 넘을 때만 받아 둔 것을 쓴다. 나머지는 이름이 내용에서 나온 것이라 받아 둔 것을 그대로 쓴다.
// 이것을 없애고 싶을 때는 파일을 지우지 말고(지우면 기기에 옛것이 남는다), 받아 둔 것을 지우고 self.registration.unregister()를 부르는 것으로 바꿔서 올린다.
const VER = '1efce939c1be', FILES = ["./","a/1efce939c1be/align.js","a/1efce939c1be/app.js","a/1efce939c1be/band.js","a/1efce939c1be/choir.js","a/1efce939c1be/choir/bom.png","a/1efce939c1be/choir/leaf.png","a/1efce939c1be/choir/mark.svg","a/1efce939c1be/cue.js","a/1efce939c1be/dom.js","a/1efce939c1be/editor.js","a/1efce939c1be/engrave.js","a/1efce939c1be/follow.js","a/1efce939c1be/font.css","a/1efce939c1be/font/batang.woff2","a/1efce939c1be/font/sans-bold.woff2","a/1efce939c1be/font/sans.woff2","a/1efce939c1be/gate.js","a/1efce939c1be/hands.js","a/1efce939c1be/home.js","a/1efce939c1be/hpd.js","a/1efce939c1be/judge.js","a/1efce939c1be/kits.js","a/1efce939c1be/lane.js","a/1efce939c1be/link.js","a/1efce939c1be/lock.json","a/1efce939c1be/pads.js","a/1efce939c1be/pages.js","a/1efce939c1be/panel.js","a/1efce939c1be/plan.js","a/1efce939c1be/player.js","a/1efce939c1be/practice.js","a/1efce939c1be/qr.js","a/1efce939c1be/record.js","a/1efce939c1be/say.js","a/1efce939c1be/sheets.js","a/1efce939c1be/source.js","a/1efce939c1be/stage.js","a/1efce939c1be/store.js","a/1efce939c1be/stretch.js","a/1efce939c1be/strip.js","a/1efce939c1be/style.css","a/1efce939c1be/timeline.js","a/1efce939c1be/tone.js","a/1efce939c1be/typed.js","a/1efce939c1be/voices.js","a/1efce939c1be/warm.js","icon.svg?v=f614defe","icon-180.png?v=82298d5e","icon.svg","app.webmanifest","d/cf24bc105d1a61e9b1213121.bin","d/2b38aeb6bb7a302e7da64564.bin","d/e5a9847076e5c448fe7d901c.bin","d/3973e09d70e5ac660766dafa.bin","d/bd7c37b97a2ec5528b023877.bin","d/9dddc66596aaf3f2f69387c4.bin"], HEAD = 'percussion-app-', NAME = HEAD + VER, WAIT = 4000, HERE = new URL('./', self.location).pathname;
const mine = async () => (await caches.keys()).filter((k) => k.startsWith(HEAD));      // 같은 주소에 있는 다른 사이트(파트 연습)의 것은 건드리지 않는다

/** 파일 하나를 이 판의 칸에 넣는다. 전에 받은 것과 이름이 같으면 옮겨 담고, 없으면 새로 받는다 */
async function bring(c, f) {
  if (await c.match(f)) return;
  if (f !== './') for (const k of await mine()) { const old = k !== NAME && (await (await caches.open(k)).match(f)); if (old) return c.put(f, old); }
  const r = await fetch(f, { cache: f === './' ? 'no-cache' : 'default' }); if (!r.ok) throw new Error(`${f} ${r.status}`);
  if (f === './' && !(await r.clone().text()).includes(`a/${VER}/`)) throw new Error('옛 첫 화면');      // 새로 올린 직후에는 옛것이 올 수 있다. 이번에는 그만두고 다음에 열 때 다시
  await c.put(f, r);
}
self.addEventListener('install', (e) => e.waitUntil((async () => { const c = await caches.open(NAME), L = [...FILES]; await Promise.all(Array.from({ length: 6 }, async () => { while (L.length) await bring(c, L.shift()); })); await self.skipWaiting(); })()));
self.addEventListener('activate', (e) => e.waitUntil((async () => { const old = (await mine()).filter((k) => k !== NAME); for (const k of old.slice(0, -1)) await caches.delete(k); await self.clients.claim(); })()));      // 바로 전 것은 남긴다: 아직 옛 화면이 열려 있을 수 있다

/** 첫 화면: 인터넷에서 먼저. 답이 없거나 깃허브가 아플 때만 받아 둔 것. 없는 주소라는 답(404)은 그대로 전한다: 사이트를 내렸으면 앱에서도 열리지 않게 */
async function first(q) {
  const old = await (await caches.open(NAME)).match('./'), net = fetch(q.url, { cache: 'no-cache', redirect: 'manual' }); if (!old) return net;
  let t; try { return await Promise.race([net.then((r) => (r.ok || r.type === 'opaqueredirect' || r.status === 404 || r.status === 410 ? r : old)), new Promise((ok) => { t = setTimeout(ok, WAIT, old); })]); } catch { return old; } finally { clearTimeout(t); }
}
const kept = async (q) => { for (const k of (await mine()).reverse()) { const r = await (await caches.open(k)).match(q); if (r) return r; } return fetch(q); };
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url); if (q.method !== 'GET' || u.origin !== self.location.origin || !u.pathname.startsWith(HERE)) return; const at = u.pathname.slice(HERE.length);
  if (q.mode === 'navigate') { if (at === '' || at === 'index.html') e.respondWith(first(q)); return; }
  if (/^(a|d)\//.test(at) || FILES.includes(at + u.search)) e.respondWith(kept(q));      // now.json(새로 올린 것이 있는지)은 늘 인터넷에 묻는다
});
