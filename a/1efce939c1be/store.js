// 곡 정보, 연습 기록, 설정. 기록과 설정은 맥의 서버에 저장하고(source.js), 맥이 잠들었거나 와이파이가 끊기면 이 기기에 모아 두었다가 다시 보낸다.
import { source } from './source.js';
import { withEdits, variant, withoutBeam } from './timeline.js';
import { songStats, pickToday, pickReview, road, dayKey, dayNo, LEARNED } from './plan.js';
import { kitWith } from './pads.js';
import { warmOf } from './warm.js';
import { dress } from './choir.js';

const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

// 기기마다 따로 두는 설정(소리 크기, 화면)
const PREFS = { view: 'auto', names: true, hands: true, click: 75, guideVol: 75, bandVol: 85, tune: true, tuneBand: false, tuneVol: 60, level: 'beat', guide: 'on', flex: true, auto: true, offset: 0, theme: 'auto', lane: true, band: true, judge: true, autoKit: true, hpdOut: false, tapLag: 0 };

const api = (path, body) => source.api(path, body);

export const store = {
  raw: [], by: {}, order: [], choirs: [], typed: {}, full: {}, inked: false, ink: Promise.resolve(), hs: null, bands: [], made: '', news: [], stuck: [], stale: false, logs: [], settings: {}, here: false, online: true, ver: 0, cache: new Map(), subs: new Set(),
  prefs: { ...PREFS, ...get('pp.prefs', {}) }, queue: get('pp.queue', []), dirty: get('pp.dirty', {}), at: 0,

  on(f) { this.subs.add(f); return () => this.subs.delete(f); },
  emit(what) { this.ver++; for (const f of this.subs) f(what); },
  api,

  async load() {
    const [st, d, hs, bands] = await Promise.all([api('/api/state'), source.data('songs'), source.data('kits'), api('/api/band').catch(() => [])]);
    this.getInk(); this.hs = hs; this.bands = bands; this.raw = d.songs; this.by = Object.fromEntries(d.songs.map((s) => [s.id, s])); this.order = d.course ?? []; this.choirs = (d.choirs ?? [{ name: '곡', songs: d.songs.map((s) => s.id) }]).map(dress); this.made = d.stamp; this.take(st); this.flush();
  },
  /** 새로 친 악보는 커서, 첫 화면이 뜬 뒤에 받는다. 곡을 여는 쪽이 ink를 기다린다. 못 받으면 종이 악보로 보여 준다. */
  getInk() { this.inked = false; this.ink = Promise.all(['typed', 'full'].map((f) => source.data(f, { signal: AbortSignal.timeout(15000) }).catch(() => ({})))).then(([a, b]) => { this.typed = a; this.full = b; this.inked = true; }); },
  take(st) {
    const have = new Set(st.logs.map((e) => e.id)); this.queue = this.queue.filter((e) => !have.has(e.id)); put('pp.queue', this.queue);
    this.logs = [...st.logs, ...this.queue].sort((a, b) => a.t - b.t); this.settings = { ...st.settings }; this.here = st.here; this.trial = st.trial; this.web ??= st.web; this.stale = st.web !== this.web; this.news = st.news ?? []; this.stuck = st.stuck ?? []; this.at = Date.now(); this.online = true;
    for (const [k, x] of Object.entries(this.dirty)) if (!this.settings[k] || this.settings[k].t <= x.t) this.settings[k] = x;
    this.emit('state');
  },
  /** 다른 기기에서 연습한 기록을 가져온다. 그사이 파트 연습 사이트에서 고친 것이 있으면 맥이 그것도 가져온다 */
  async refresh(force) { if (!force && Date.now() - this.at < 20000) return; try { const [st, bands] = await Promise.all([api('/api/state?new'), api('/api/band')]); this.bands = bands; this.take(st); } catch { this.online = false; this.emit('net'); } },

  val(k, d) { return this.settings[k]?.v ?? d; },
  set(k, v) { const x = { v, t: Math.max(Date.now(), (this.settings[k]?.t ?? 0) + 1) }; this.settings[k] = x; this.dirty[k] = x; put('pp.dirty', this.dirty); this.emit('settings'); this.flush(); },
  pref(k, v) { this.prefs[k] = v; put('pp.prefs', this.prefs); },

  add(e) {
    const id = `${Date.now().toString(36)}-${[...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(36).padStart(2, '0')).join('')}`;
    const x = { id, t: Date.now(), ...e }; this.logs.push(x); this.queue.push(x); put('pp.queue', this.queue); this.emit('log'); this.flush();
  },
  async flush() {
    if (this.busy || (!this.queue.length && !Object.keys(this.dirty).length)) return; this.busy = true; let again = false;
    try {
      if (this.queue.length) { const part = this.queue.slice(0, 400); await api('/api/log', part); const sent = new Set(part.map((e) => e.id)); this.queue = this.queue.filter((e) => !sent.has(e.id)); put('pp.queue', this.queue); }
      const d = { ...this.dirty }; if (Object.keys(d).length) { await api('/api/settings', d); for (const k in d) if (this.dirty[k] === d[k]) delete this.dirty[k]; put('pp.dirty', this.dirty); }
      again = this.queue.length > 0 || Object.keys(this.dirty).length > 0; if (!this.online) { this.online = true; this.emit('net'); }
    } catch { if (this.online) { this.online = false; this.emit('net'); } clearTimeout(this.retry); this.retry = setTimeout(() => this.flush(), 15000); }
    this.busy = false; if (again && this.online) this.flush();
  },

  /** 편곡 고르기 { plain: 악보 그대로, fill: 필인 넣기 }. 악보 그대로 칠 때 고친 리듬은 따로 둔다. */
  arr(id) { return { plain: false, fill: true, ...this.val(`arr:${id}`, {}) }; },
  rhythmKey(id) { return `rhythm:${id}${this.arr(id).plain ? ':plain' : ''}`; },
  /** 고른 편곡의 처음 모습(고친 것은 빼고) */
  base(id) { const raw = this.by[id], s = raw && variant(raw, this.arr(id)); return s && !this.beam ? withoutBeam(s) : s; },
  /** '샤' 몇 곳을 D-BEAM으로 칠지. 끄면 모두 S7로 친다. */
  get beam() { return this.val('beam', true); },
  /** 고친 빠르기와 리듬이 들어간 곡 */
  song(id) { if (id === 'warm') return warmOf(); const base = this.base(id), s = base && withEdits(base, this.val(`tempo:${id}`, {}), this.val(this.rhythmKey(id), {})); return s && !this.beam ? withoutBeam(s) : s; },
  get songs() { return this.raw.map((s) => this.song(s.id)); },
  stats(id, deco = false) { const k = `${id}${deco ? '+' : ''}`, c = this.cache.get(k); if (c?.ver === this.ver) return c.st; const st = songStats(this.song(id), this.logs, deco); this.cache.set(k, { ver: this.ver, st }); return st; },
  lvl(id) { return this.stats(id).lvl; },
  /** 이번에 밟을 단계 */
  next(id) { return Math.min(5, this.lvl(id) + 1); },

  // ── 키트 ──────────────────────────────────────────────────
  /** 공연용 키트. 사용자가 바꾼 악기까지 넣어서 준다. */
  kit(no) { const k = this.hs?.kits.find((x) => x.no === no); return k && kitWith(k, this.val(`kit:${no}`, {}), this.hs.insts, this.beam); },
  kitOf(id) { return id === 'warm' ? warmOf().kit : this.kit(this.by[id].kitNo); },
  /** 지금 HPD-20에서 켤 키트: 만들어 둔 공연용 키트, 아직이면 원래 들어 있는 비슷한 키트. 손 풀기는 오늘의 키트 */
  useKit(id) { if (id === 'warm') return this.dailyKit(); const k = this.kitOf(id); if (k.made) return { no: k.no, name: k.name, made: true }; const [no, name] = this.by[id].preset; return { no, name, made: false }; },
  /** 이 키트를 쓰는 곡 */
  songsOf(no) { return this.choirs.flatMap((c) => c.songs).map((id) => this.by[id]).filter((s) => s?.kitNo === no); },      // 합창단별로 모아서
  inst(no) { return this.hs.insts[no - 1]; },
  group(no) { return this.hs.groups.filter((g) => g[1] <= no).at(-1)[0]; },
  /** 오늘 손 풀기에 켜 볼 원래 키트 */
  dailyKit(now = Date.now()) { const d = this.hs.daily, no = d[dayNo(now) % d.length], [name, say, kind] = this.hs.presets[no - 1]; return { no, name, say, kind }; },

  // ── 피아노 반주 ───────────────────────────────────────────
  bandInfo(id) { return this.bands.find((b) => b.song === id) ?? null; },
  /** 마디마다 시작하는 때. 녹음을 바꾸면 다시 맞춰야 한다. */
  bandMarks(id) { const b = this.bandInfo(id), m = this.val(`band:${id}`, null); return b && m && m.t === b.t && m.marks?.length === this.by[id].played + 1 ? m.marks : null; },
  async putBand(id, file) {
    this.bands = await source.putBand(id, file); this.emit('band');
  },
  async dropBand(id) { this.bands = await api(`/api/band?remove=${id}`, {}); this.emit('band'); },

  // ── 공연까지의 길 ─────────────────────────────────────────
  get start() { return this.val('start', '2027-01-01'); },
  get goal() { return this.val('goal', '2027-08-31'); },
  get concert() { return this.val('concert', '2027-11-01'); },
  list(key, base) { const v = this.val(key, base).filter((id) => this.by[id]); return [...v, ...base.filter((id) => !v.includes(id) && this.by[id])]; },
  /** 배우는 차례 */
  get course() { return this.list('course', this.order); },
  /** 공연 차례(정해지면 공연 화면에서 바꾼다). 처음에는 합창단별로 */
  get setlist() { return this.list('setlist', [...this.choirs.flatMap((c) => c.songs), ...this.raw.map((s) => s.id)].filter((id, i, l) => l.indexOf(id) === i)); },
  /** 이 곡을 부르는 합창단 */
  choirOf(id) { return this.choirs.find((c) => c.songs.includes(id)) ?? null; },
  road() { return road({ course: this.course, start: this.start, goal: this.goal }); },
  /** 오늘 직접 고른 곡(없으면 null) */
  picked(now = Date.now()) { const p = this.val('pick', null); return p?.day === dayKey(now) && this.by[p.id] ? p.id : null; },
  /** 오늘의 곡과 다시 칠 곡. plan이면 직접 고른 것은 무시하고 계획만 본다. */
  today(now = Date.now(), plan = false) {
    const course = this.course, lv = (id) => this.lvl(id), lastFull = (id) => this.stats(id).lastFull, start = dayKey(now), done = new Set(this.logs.filter((e) => dayKey(e.t) === start && e.kind === 'full' && e.done).map((e) => e.song));
    const id = pickToday({ course, lv, lastFull, picked: plan ? null : this.picked(now), held: this.held(now) }); return { id, review: pickReview({ course, today: id, lv, lastFull, skip: done }) };
  },
  /** 오늘 익히기를 마친 곡. 도중에 "익힌 곡"이 되어도 그날은 그 곡을 계속한다. */
  held(now) {
    const k = dayKey(now), full = new Set(this.logs.filter((e) => e.kind === 'full' && e.done && this.by[e.song] && dayKey(e.t) === k).map((e) => e.song)); if (!full.size) return null;
    const before = this.logs.filter((e) => dayKey(e.t) !== k); return [...full].find((id) => this.lvl(id) >= LEARNED && songStats(this.song(id), before).lvl < LEARNED) ?? null;
  },
};
addEventListener('online', () => setTimeout(() => store.flush(), 800));      // 연결된 직후 첫 요청은 자주 실패해서 조금 기다린다
