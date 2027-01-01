// 숫자와 날짜를 말로
export const pct = (v) => `${Math.round(v * 100)}%`;
export const mins = (sec) => { const m = Math.round(sec / 60); return m < 1 ? (sec ? '1분 안 됨' : '0분') : m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`; };
const WD = ['일', '월', '화', '수', '목', '금', '토'];
export const weekday = (t) => WD[new Date(t).getDay()];
export const dateS = (t) => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
export const dateK = (t) => `${dateS(t)} ${weekday(t)}요일`;
export const dateY = (t) => `${new Date(t).getFullYear()}년 ${dateS(t)}`;
/** 받침이 있으면 앞의 것, 없으면 뒤의 것: josa('곡', '을', '를') → '곡을' */
export function josa(w, a, b) { const c = w.trim().charCodeAt(w.trim().length - 1), n = '0123456789'.indexOf(w.trim().at(-1)); return w + (c >= 0xac00 && c <= 0xd7a3 ? ((c - 0xac00) % 28 ? a : b) : n >= 0 ? ('013678'.includes(String(n)) ? a : b) : b); }
