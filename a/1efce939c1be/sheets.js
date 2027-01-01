// 악보 그림을 미리 받아 기억해 둔다. 연습 도중 맥이 잠들거나 와이파이가 끊겨도 악보가 계속 보인다.
import { source } from './source.js';

const kept = new Map(), MAX = 6;                                       // 곡 → Map(주소 → 받아 둔 그림). 한 곡에 5MB쯤

export const sheetUrl = (song, system, made) => source.scan(song.id, system.f, made);
export const sheetSrc = (id, url) => kept.get(id)?.get(url) ?? url;

export async function keepSheets(song, made) {
  if (source.alone || !song?.systems?.length) return;                  // 아이패드용에는 스캔한 악보가 없다
  const m = kept.get(song.id) ?? new Map(); kept.delete(song.id); kept.set(song.id, m);      // 가장 최근 곡을 맨 뒤로
  while (kept.size > MAX) { const [id, old] = kept.entries().next().value; for (const u of old.values()) URL.revokeObjectURL(u); kept.delete(id); }
  for (const s of song.systems) {
    const url = sheetUrl(song, s, made); if (m.has(url)) continue; if (kept.get(song.id) !== m) return;
    try { const r = await fetch(url, { credentials: 'same-origin' }); if (r.ok) m.set(url, URL.createObjectURL(await r.blob())); } catch { return; }
  }
}
