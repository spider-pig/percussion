// tools/typed.mjs가 parts/site/app/engrave.js를 그대로 옮긴 것. 고칠 때는 그 파일을 고친다. 사이트를 켤 때 따라온다(tools/sync.mjs).
const window = { CH: {} };
// 새로 친 악보를 화면 너비에 맞춰 그린다. 곡 자료에 type이 있으면(tools/type.mjs가 만든 것) score.js가 단 그림 대신 이것을 쓴다.
// 줄마다 SVG 하나와 마디선, 오선, 음표, 가사의 자리를 돌려준다. 눈금은 스캔한 단 그림과 같아서(오선 한 칸이 20) 형광펜, 세로줄, 화면 내리기가 둘을 똑같이 다룬다.
// type: { key: [[마디, 올림표 수(내림표는 음수), 지우는 제자리표 수]], time: [[마디, 'C' | 'C|' | [위 숫자, 아래 숫자](글자 번호)]], end: [[마디, 2 겹줄 | 3 끝줄]], pref: [종이 악보에서 단이 시작하는 마디],
//   bars: { 마디: { t: 틱 수, sw: 스윙으로 부르면 1, s: [오선마다 { v: 음표들, say, say2, over: [[틱, 글자 번호, 뒤에 붙임표]](밑의 가사, 2절, 오선 위의 가사), art: [[틱(-1은 마디 가운데), 표 번호(MARKS), 위 1 | 아래 -1]], tup: [[처음 틱, 끝 틱, 쪽, 괄호, 성부]], grace: [[틱, 음 자리]] }] } },
//   arcs: [마디, 틱, 마디, 틱, 오선, 위 1 | 아래 -1, 붙임줄이면 음 자리](틱이 -1이면 줄 머리나 줄 끝까지만), hair: [마디, 틱, 마디, 틱, 오선, 점점 세게 1 | 여리게 -1], dyn: [마디, 오선, 틱, 말 0 | 셈여림 1 | 기울인 말 2, 글자 번호, 오선 밑이면 1], top: [마디, 오른쪽 끝 1 | 마디 위 0, 글자 번호, 틱],
//   rep: [[도돌이 처음, 끝]], volta: [[처음, 끝, 글자 번호, 닫혔으면 1]], sign: [[마디, 'segno' | 'coda']], foot: [[마디, 글자 번호]], breath: [[마디, 오선, 틱(-1은 마디 끝), 숨표 0 | 끊기 1, 밑이면 1]], slide: [[마디, 틱, 마디, 틱, 오선, 앞 음 자리, 뒤 음 자리]](미끄러지는 줄), chord: { 마디: [[틱, 글자 번호]] }, three: 셋잇단음표의 3, glyphs: [[너비, 그림, 위, 아래]](가사는 셋째가 앞에 붙은 번호의 너비), ly: 가사 한 줄의 [위, 아래] }
//   음표: [틱, 길이, 모양(48 온음표, 24 2분, 12 4분, 6 8분, 3 16분), 점, 기둥(위 1, 아래 -1, 없으면 0), 묶음, [[음 자리(맨 아랫줄이 0), 임시표, 기둥 반대쪽이면 ±1, 임시표의 가로 자리, 괄호]](비면 쉼표), 옆으로 비낀 만큼, 쉼표가 비낀 높이]
(function (CH) {
  'use strict';
  const SIGN = {clef:'m23 70l-.8 .8-1.6-1.3-1.8-1.3-1.6-1.8c-.4-.7-.8-1.5-1-2.4l-.6-2.7-.1-3c.2-1 .4-2.3 .9-3.5 .4-1.2 .9-2.5 1.6-3.6 .6-1.1 1.4-2.2 2.4-3.2 .9-1 2.1-1.9 3.3-2.6 1.2-.7 2.5-1.4 3.9-1.9 1.4-.5 2.8-.8 4.3-.9 1.5-.1 3.1 .1 4.6 .4 1.6 .3 3.1 .9 4.5 1.5 1.5 .7 2.8 1.5 4 2.4 1.2 1 2.3 2.1 3.3 3.4 1 1.2 1.9 2.6 2.5 4.1 .7 1.5 1.2 3 1.4 4.6 .3 1.6 .1 3.2-.1 4.8-.3 1.6-.8 3.1-1.4 4.6-.6 1.4-1.3 2.8-2.2 4-.9 1.3-1.9 2.4-3.1 3.4-1.1 1.1-2.4 2-3.7 2.8l-3.8 2.1-3.9 1.4-4.1 .7c-1.4 .2-2.7 .3-4.2 .2l-4.8-.6c-1.6-.3-3.3-.7-5-1.3-1.6-.7-3.2-1.4-4.7-2.4-1.5-1.1-3.1-2.4-4.5-3.8-1.4-1.5-2.8-3.2-3.9-4.9-1.1-1.8-2.1-3.7-2.7-5.6-.6-2-.9-4-1-6-.1-2 0-4.1 .3-6 .3-2 .7-3.9 1.3-5.8l2.5-5.7c1-1.8 2.3-3.5 3.4-5.1l3.7-4.8 3.9-4.4 4.2-4.1 3.8-4 3.7-4 3.4-4.1 2.7-4 2.1-4.3 1.6-4.5 1-4.4 .5-3.9 .1-3.8-.3-3.6-.6-2.9-.9-2.8-1.2-2.1-.7-.9-.8-.7-.6-.1c-.2 .1-.6 .3-.9 .8l-1 1.8-1 2.1-1.4 3.3-1.2 3.8-1.1 3.9-.8 4-.7 4.1-.3 4.2 .2 4.5 .6 4.6 .7 5.3 1.3 8.3 1.6 9.2 1.6 9.5 1.8 10.1 1.8 10.3 1.6 9.5 1.3 6.9 1.2 6.4 .6 5.9 .1 4.3c-.1 1.4-.1 2.8-.4 4.1-.2 1.3-.6 2.6-1.2 3.8-.5 1.1-1.3 2.2-2.1 3.2-.8 .9-1.8 1.9-2.8 2.6-1 .7-2.1 1.4-3.2 1.7-1.1 .4-2.3 .4-3.4 .4-1.2 0-2.4-.2-3.5-.5l-3.1-1.3c-.9-.5-1.6-1.2-2.2-1.9-.7-.7-1.2-1.6-1.7-2.4l-1.6-2.2 2-1.4 1.6 2.1 1.6 2 1.7 1.4 2.4 .9 2.8 .4 2.4-.3c.8-.3 1.6-.8 2.3-1.4 .8-.5 1.6-1.4 2.3-2.2l1.7-2.5 .9-3 .4-3.6v-4l-.5-5.7-1.2-6.3-1.2-6.8-1.6-9.6-1.9-10.3-1.7-10.2-1.7-9.4-1.6-9.2-1.4-8.4-.9-5.2-.8-4.8-.4-4.8 .1-4.5 .4-4.5 .9-4.3 1.3-4.2 1.8-3.9 2-3.3 1.5-2.1 1.8-1.8 1.8-1c.5-.1 1.1 0 1.6 .2l1.4 .7 1.3 1 1.8 2.1 1.8 2.9 1.3 3.2 1.1 4 .5 4.5-.1 4.6-.8 5.2-1.5 5.3c-.7 1.7-1.3 3.4-2.2 5.1l-3.1 5-3.5 4.5-3.6 4.4-3.8 4.3-3.8 4.2-3.3 4.2-3 4.4-2.5 4.5c-.8 1.5-1.3 2.9-1.7 4.3l-.9 4.2-.2 4.3 .5 3.7c.3 1.3 .8 2.5 1.5 3.8l2.5 3.9 2.9 3.2 3 2.3 3.6 1.9c1.2 .5 2.5 .9 3.7 1.1 1.2 .3 2.2 .4 3.3 .4l3.4-.3c1.1-.2 2.1-.5 3.1-1l3.1-1.9 2.8-2.6c.8-.9 1.4-1.8 1.9-2.8l1.2-3.2c.3-1.1 .5-2.3 .5-3.4l-.2-2.8-1.1-2.5-1.9-2.6-2.2-2-2.5-1.6-2.9-1.2-2.7-.5-2.5 .3-2.8 .9-2.4 1.4c-.7 .5-1.2 1.1-1.8 1.9l-1.5 2.5-1 2.5-.4 1.9v2.1l.3 1.9 .6 1.5 1.1 1.6 1.3 1.7zm3.2 29.6c0 4.1-3.3 7.4-7.4 7.4-4.1 0-7.4-3.3-7.4-7.4 0-4.1 3.3-7.4 7.4-7.4 4.1 0 7.4 3.3 7.4 7.4z',C:'m31.3 29.6l-1.8 .8-1.4-2.6c-.4-.8-.8-1.8-1.3-2.4l-1.4-1.7-1.6-.9-2-.5c-.7-.1-1.3-.2-2.1 0l-2.8 .9-2.7 1.7c-.7 .6-1.2 1-1.8 2-.6 .9-1.2 2.3-1.6 3.7-.5 1.5-.9 3.3-1.1 4.9-.3 1.5-.4 3-.4 4.5 0 1.5 .1 3 .4 4.5 .2 1.6 .6 3.4 1.1 4.9 .4 1.4 1.1 2.8 1.6 3.7 .6 1 1.1 1.4 1.8 2l2.7 1.7c.9 .5 1.9 .8 2.7 .9 .8 .1 1.5 0 2.2-.2l2.4-1 2.1-1.4 1.8-2 1.6-2.7 1.7-2.7 1.2 .6-1.3 3-1.3 3c-.6 .9-1.2 1.9-1.9 2.6-.7 .8-1.6 1.4-2.5 2-.8 .6-1.8 1.1-2.8 1.4-1 .4-2 .7-3.2 .8-1.2 .1-2.5 .1-3.9-.2-1.3-.2-2.8-.5-4.2-1.1-1.3-.6-2.7-1.3-3.9-2.5-1.3-1.2-2.6-3-3.7-4.8-1-1.8-2-4-2.6-6.1-.6-2-1-4.3-1-6.4 0-2.1 .4-4.4 1-6.4 .6-2.1 1.6-4.3 2.6-6.1 1.1-1.8 2.4-3.6 3.7-4.8 1.3-1.2 2.6-1.8 4-2.4 1.3-.6 2.8-.9 4.1-1.1 1.3-.3 2.7-.3 3.8-.3l2.8 .3c.9 .2 1.9 .4 2.7 .8 .9 .4 1.7 .8 2.4 1.5 .7 .7 1.3 1.6 1.8 2.5l1.1 2.8 1 2.8zm.9-1c0 3-2.2 5.4-5 5.4-2.8 0-5-2.4-5-5.4 0-3 2.2-5.4 5-5.4 2.8 0 5 2.4 5 5.4z','C|':'m31.3 29.6l-1.8 .8-1.4-2.6c-.4-.8-.8-1.8-1.3-2.4l-1.4-1.7-1.6-.9-2-.5c-.7-.1-1.3-.2-2.1 0l-2.8 .9-2.7 1.7c-.7 .6-1.2 1-1.8 2-.6 .9-1.2 2.3-1.6 3.7-.5 1.5-.9 3.3-1.1 4.9-.3 1.5-.4 3-.4 4.5 0 1.5 .1 3 .4 4.5 .2 1.6 .6 3.4 1.1 4.9 .4 1.4 1.1 2.8 1.6 3.7 .6 1 1.1 1.4 1.8 2l2.7 1.7c.9 .5 1.9 .8 2.7 .9 .8 .1 1.5 0 2.2-.2l2.4-1 2.1-1.4 1.8-2 1.6-2.7 1.7-2.7 1.2 .6-1.3 3-1.3 3c-.6 .9-1.2 1.9-1.9 2.6-.7 .8-1.6 1.4-2.5 2-.8 .6-1.8 1.1-2.8 1.4-1 .4-2 .7-3.2 .8-1.2 .1-2.5 .1-3.9-.2-1.3-.2-2.8-.5-4.2-1.1-1.3-.6-2.7-1.3-3.9-2.5-1.3-1.2-2.6-3-3.7-4.8-1-1.8-2-4-2.6-6.1-.6-2-1-4.3-1-6.4 0-2.1 .4-4.4 1-6.4 .6-2.1 1.6-4.3 2.6-6.1 1.1-1.8 2.4-3.6 3.7-4.8 1.3-1.2 2.6-1.8 4-2.4 1.3-.6 2.8-.9 4.1-1.1 1.3-.3 2.7-.3 3.8-.3l2.8 .3c.9 .2 1.9 .4 2.7 .8 .9 .4 1.7 .8 2.4 1.5 .7 .7 1.3 1.6 1.8 2.5l1.1 2.8 1 2.8zm.9-1c0 3-2.2 5.4-5 5.4-2.8 0-5-2.4-5-5.4 0-3 2.2-5.4 5-5.4 2.8 0 5 2.4 5 5.4zm-13.6-19.6h2.4v62h-2.4v-62z',r4:'m-6.4-30c6.8 8 13.2 14.8 14 18.4-5.2 6-6 11.2 2 24.8-7.6-3.2-13.6-2-13.6 3.4 .2 4.6 3.2 8.2 7 12.4-9.6-2.6-16.2-9.8-14.4-17 1.6-5.2 7.8-7.2 13.8-5.4l-10.8-13.8c5.8-6.8 6.6-12.8 2-22.8z','#':'m-5-24.8h2.4v52.8h-2.4v-52.8zm7.6-3.2h2.4v52.8h-2.4v-52.8zm-12.6 21l20-6.4v6.4l-20 6.4v-6.4zm0 17.6l20-6.4v6.4l-20 6.4v-6.4z',b:'m-8.4-35.6h2.4v29.2c3.4-4 7.6-5.2 10.4-3.8 5.2 2.6 4 10.6-1 16-3.4 3.4-7.4 5.8-11.8 9.4v-50.8zm2.4 34v10.8c3.6-3.2 7.4-7.6 7.6-12.2 0-3.6-2.8-4.4-5.4-2.4-1 1-1.8 2-2.2 3.8z',bb:'m-13.7-35.6h2.2v29.2c3.1-4 7-5.2 9.5-3.8 4.8 2.6 3.7 10.6-.9 16-3.1 3.4-6.8 5.8-10.8 9.4v-50.8zm2.2 34v10.8c3.3-3.2 6.8-7.6 7-12.2 0-3.6-2.6-4.4-5-2.4-.9 1-1.7 2-2 3.8zm11.4-34h2.2v29.2c3.1-4 7-5.2 9.5-3.8 4.8 2.6 3.7 10.6-.9 16-3.1 3.4-6.8 5.8-10.8 9.4v-50.8zm2.2 34v10.8c3.3-3.2 6.8-7.6 7-12.2 0-3.6-2.6-4.4-5-2.4-.9 1-1.7 2-2 3.8z',x:'m-10-10h6l4 7.2 4-7.2h6v6l-7.2 4 7.2 4v6h-6l-4-7.2-4 7.2h-6v-6l7.2-4-7.2-4v-6z',n:'m-6.8-27.6h2.4v17l11.2-3.6v41.8h-2.4v-17.4l-11.2 3.6v-41.4zm2.4 23.8v9.6l8.8-2.8v-9.6l-8.8 2.8z',black:'m12.2-5.2c2 4.8-1.9 10.9-8.6 13.8-6.7 2.8-13.7 1.3-15.8-3.4-2-4.8 1.9-10.9 8.6-13.8 6.7-2.8 13.7-1.3 15.8 3.4z',half:'m12.3-5.2c2.1 4.8-1.8 11.1-8.6 13.9-6.8 2.9-14 1.4-16-3.5-2.1-4.8 1.8-11.1 8.6-13.9 6.8-2.9 14-1.4 16 3.5zm-2.7-.3c-1.1-2-6.3-1.1-11.6 1.9-5.4 3.1-8.7 7.2-7.6 9.1 1.1 2 6.3 1.1 11.7-1.9 5.3-3.1 8.6-7.2 7.5-9.1z',whole:'m18.4 0c0 5.6-8.2 10.2-18.4 10.2-10.2 0-18.4-4.6-18.4-10.2 0-5.6 8.2-10.2 18.4-10.2 10.2 0 18.4 4.6 18.4 10.2zm-14.2 7.3c3-1.7 3.5-6.4 1.2-10.4-2.4-4-6.6-5.9-9.6-4.2-3 1.7-3.5 6.4-1.2 10.4 2.4 4 6.6 5.9 9.6 4.2z',up:'m0 0c1 12.3 6.5 17.6 12.9 24.3 7.2 8.1 8 18.6 1.9 31.7-.7 1-2.3 .3-1.7-1.1 4-10.9 2.5-19-3.6-25.7-3.4-3.9-6.8-6.3-9.5-7.7v-21.5z',down:'m0 0v-21.5c2.7-1.4 6.1-3.8 9.5-7.7 6.1-6.7 7.6-14.8 3.6-25.7-.6-1.4 1-2.1 1.7-1.1 6.1 13.1 5.3 23.6-1.9 31.7-6.4 6.7-11.9 12-12.9 24.3z',up2:'m0 0c1 10.4 6.5 14.8 12.9 20.4 7.2 6.8 8 15.7 1.9 26.7-.7 .9-2.3 .3-1.7-.9 4-9.2 2.5-16-3.6-21.6-3.4-3.3-6.8-5.4-9.5-6.5v-18.1zm0 16.4c1 10.4 6.5 14.8 12.9 20.4 7.2 6.8 8 15.7 1.9 26.7-.7 .9-2.3 .3-1.7-.9 4-9.2 2.5-16-3.6-21.6-3.4-3.3-6.8-5.4-9.5-6.5v-18.1z',down2:'m0 0v-18.1c2.7-1.1 6.1-3.2 9.5-6.5 6.1-5.6 7.6-12.4 3.6-21.6-.6-1.2 1-1.8 1.7-.9 6.1 11 5.3 19.9-1.9 26.7-6.4 5.6-11.9 10-12.9 20.4zm0-16.4v-18.1c2.7-1.1 6.1-3.2 9.5-6.5 6.1-5.6 7.6-12.4 3.6-21.6-.6-1.2 1-1.8 1.7-.9 6.1 11 5.3 19.9-1.9 26.7-6.4 5.6-11.9 10-12.9 20.4z',dot:'m4.2 0c0 2.3-1.9 4.2-4.2 4.2-2.3 0-4.2-1.9-4.2-4.2 0-2.3 1.9-4.2 4.2-4.2 2.3 0 4.2 1.9 4.2 4.2z',r8:'m1.5-10.4c0 2.6-2.1 4.7-4.7 4.7-2.6 0-4.7-2.1-4.7-4.7 0-2.6 2.1-4.7 4.7-4.7 2.6 0 4.7 2.1 4.7 4.7zm-7.4 3.7l.6-1.8 2.1 .6 1.9 .5 1.5 .1 1.5-.5 1.6-.9 1.6-1.2 1.4-1.4 1.3-1.7 1.4-1.7 .8 .6-1 1.9-1.1 1.9-1.4 1.8-1.6 1.6-1.9 1.4-2.2 .8c-.8 .1-1.7-.1-2.4-.3-.8-.1-1.5-.5-2.1-.8l-2-.9zm13.9-8.5l2.4 .8-9.2 34h-3.6l10.4-34.8z',r16:'m3.9-10.4c0 2.6-2.1 4.7-4.7 4.7-2.6 0-4.7-2.1-4.7-4.7 0-2.6 2.1-4.7 4.7-4.7 2.6 0 4.7 2.1 4.7 4.7zm-7.4 3.7l.6-1.8 2.1 .6 1.9 .5 1.5 .1 1.5-.5 1.6-.9 1.6-1.2 1.4-1.4 1.3-1.7 1.4-1.7 .8 .6-1 1.9-1.1 1.9-1.4 1.8-1.6 1.6-1.9 1.4-2.2 .8c-.8 .1-1.7-.1-2.4-.3-.8-.1-1.5-.5-2.1-.8l-2-.9zm2.2 16.3c0 2.6-2.1 4.7-4.7 4.7-2.6 0-4.7-2.1-4.7-4.7 0-2.6 2.1-4.7 4.7-4.7 2.6 0 4.7 2.1 4.7 4.7zm-7.4 3.7l.6-1.8 2.1 .6 1.9 .5 1.5 .1 1.5-.5 1.6-.9 1.6-1.2 1.4-1.4 1.3-1.7 1.4-1.7 .8 .6-1 1.9-1.1 1.9-1.4 1.8-1.6 1.6-1.9 1.4-2.2 .8c-.8 .1-1.7-.1-2.4-.3-.8-.1-1.5-.5-2.1-.8l-2-.9zm19.1-28.5l2.4 .8-12.8 53.6h-3.6l14-54.4z',stac:'m3.6 0c0 2-1.6 3.6-3.6 3.6-2 0-3.6-1.6-3.6-3.6 0-2 1.6-3.6 3.6-3.6 2 0 3.6 1.6 3.6 3.6z',ten:'m-12-1.5h24v3h-24v-3z',acc:'m-13.2-8.4l26.4 7v2.8l-26.4 7v-3l18-5.4-18-5.4v-3z',marc:'m-9.2 9.6l8.2-19.6h3l8 19.6h-5.2l-5.8-13.6-5.6 13.6h-2.6z',ferm:'m-26 0c0-16.8 11.6-27.2 26-27.2 14.4 0 26 10.4 26 27.2h-2.2c-1.8-12.4-11-20-23.8-20-12.8 0-22 7.6-23.8 20h-2.2zm30.2-4.2c0 2.3-1.9 4.2-4.2 4.2-2.3 0-4.2-1.9-4.2-4.2 0-2.3 1.9-4.2 4.2-4.2 2.3 0 4.2 1.9 4.2 4.2z',breath:'m-4-4c2-3.6 7.6-3.2 8.8 2 1.6 7.6-3.2 15.2-9.6 18.8l-1-1.6c4.2-3.6 6.4-7.2 6.6-11.4-2.8 .6-6.4-3.4-4.8-7.8z',cut:'m-10 19l10.4-38h2.6l-10.4 38h-2.6zm10 0l10.4-38h2.6l-10.4 38h-2.6z',segno:'m11.4-15.1l-2.8 1.4-1.3-2.6c-.5-.8-.8-1.8-1.3-2.4-.4-.7-.8-1.2-1.4-1.6-.5-.4-1.3-.7-2-.9l-2.5-.4c-.7 0-1.3 0-1.9 .3l-1.7 1.4-1.5 2.1-.4 1.5 .4 1.2 1.4 2.2 1.7 2.3 2.1 2.3 2.8 2.6 2.9 2.9 2.5 3.1 2.3 3.3c.6 1.2 1.3 2.6 1.6 3.8 .3 1.3 .3 2.7 .3 3.9 0 1.3-.2 2.6-.5 3.8-.3 1.2-.8 2.3-1.4 3.4-.6 1-1.3 2-2.1 2.8l-2.8 2.4c-1 .6-2.1 1.2-3.2 1.4-1.1 .3-2.3 .2-3.4 .1-1.1-.1-2.2-.4-3.3-.8l-2.9-1.5-2.1-2.4-1.4-2.8-1.3-2.6 2.8-1.4 1.3 2.6c.5 .8 .8 1.8 1.3 2.4 .4 .7 .8 1.2 1.4 1.6 .5 .4 1.3 .7 2 .9l2.5 .4 1.9-.3 1.5-1.2 1.5-2.1 .9-2.1 .4-2.1v-2.4c-.1-.7-.1-1.3-.4-2l-1-2.3-1.7-2.5-2.1-2.6-2.5-2.5-2.9-2.6-2.8-3.1-1.9-3.3c-.6-1.1-1.3-2.3-1.6-3.6-.2-1.3-.5-2.9-.2-4.2 .3-1.3 1.2-2.6 2-3.6 .9-1.1 2-1.9 3-2.6 1.1-.7 2.3-1.3 3.4-1.6 1.1-.3 2.3-.3 3.4-.1 1.1 .1 2.2 .4 3.3 .8l2.9 1.5 2.1 2.4 1.4 2.8 1.3 2.6zm4.2-10.9h2.8l-34 52h-2.8l34-52zm-27 24.4c0 1.7-1.3 3-3 3-1.7 0-3-1.3-3-3 0-1.7 1.3-3 3-3 1.7 0 3 1.3 3 3zm28.8 3.2c0 1.7-1.3 3-3 3-1.7 0-3-1.3-3-3 0-1.7 1.3-3 3-3 1.7 0 3 1.3 3 3z',coda:'m15.6 0c0 10.8-7 19.6-15.6 19.6-8.6 0-15.6-8.8-15.6-19.6 0-10.8 7-19.6 15.6-19.6 8.6 0 15.6 8.8 15.6 19.6zm-6.8 0c0-9.3-3.9-16.8-8.8-16.8-4.9 0-8.8 7.5-8.8 16.8 0 9.3 3.9 16.8 8.8 16.8 4.9 0 8.8-7.5 8.8-16.8zm-10-28.4h2.4v56.8h-2.4v-56.8zm-22.8 27.2h48v2.4h-48v-2.4z',lp:'m3.6-15.9l.8 .6-1.5 2.5-1.4 2.5-1.1 2.4-.7 2.6-.4 2.6-.1 2.7 .1 2.7 .4 2.6 .7 2.6 1.1 2.4 1.4 2.5 1.5 2.5-.8 .6-2-2.2-1.9-2.2-1.7-2.6-1.1-2.8-.7-3.1-.2-3 .2-3 .7-3.1 1.1-2.8 1.7-2.6 1.9-2.2 2-2.2z',rp:'m-4.4-15.3l.8-.6 2 2.2 1.9 2.2 1.7 2.6 1.1 2.8 .7 3.1 .2 3-.2 3-.7 3.1-1.1 2.8-1.7 2.6-1.9 2.2-2 2.2-.8-.6 1.5-2.5 1.4-2.5 1.1-2.4 .7-2.6 .4-2.6 .1-2.7-.1-2.7-.4-2.6-.7-2.6-1.1-2.4-1.4-2.5-1.5-2.5z',grace:'m7.7-3.3c1.3 3.1-1.1 7-5.4 8.8-4.2 1.8-8.7 .8-10-2.2-1.3-3.1 1.1-7 5.4-8.8 4.2-1.8 8.7-.8 10 2.2zm-16.1 3.3h1.8v42h-1.8v-42zm.4 42v-11.2c1.5-.8 3.5-2 5.5-4.1 3.5-3.5 4.4-7.7 2.1-13.4-.3-.7 .5-1.1 1-.6 3.5 6.9 3.1 12.4-1.1 16.6-3.8 3.5-6.9 6.3-7.5 12.7zm0-9.6v-11.2c1.5-.8 3.5-2 5.5-4.1 3.5-3.5 4.4-7.7 2.1-13.4-.3-.7 .5-1.1 1-.6 3.5 6.9 3.1 12.4-1.1 16.6-3.8 3.5-6.9 6.3-7.5 12.7z'};      // 악보 기호. tools/type/signs.mjs가 그려서 넣는다
  const G = 20, SIZE = { s: [5.6, 6.7, 1.05, 0.1], m: [7.2, 9, 1.12, 0.3], l: [9.2, 11.8, 0.8, 0.5] };      // 악보 크기마다: 오선 한 칸의 가장 작은 높이와 가장 큰 높이(화면 점), 음표 사이를 벌리고 싶은 만큼, 크게 그리기를 더 좋아하는 정도
  const LEFT = 16, CLEF = 60, KEY = 19, HEAD = 12.7, WHOLE = 18.4, STEM = 68, WIDE = { '#': 20, b: 17, n: 14, bb: 29, x: 20 }, TALL = { '#': [28, 28], b: [36, 16], n: [28, 28], bb: [36, 16], x: [10, 10] }, TAP = 44;      // 왼쪽 여백, 음자리표와 조표 한 개의 자리, 머리의 반 너비(온음표는 더 넓다), 기둥 길이, 임시표의 너비와 위아래 높이, 마디의 가장 좁은 너비(화면 점. 마디는 손가락으로 누르는 단추이기도 하다)
  const SHARPS = [8, 5, 9, 6, 3, 7, 4], FLATS = [4, 7, 3, 6, 2, 5, 1], GRID = [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.7, 2, 2.4, 3, 4, 6, 9], MARKS = ['stac', 'ten', 'acc', 'marc', 'ferm'];      // 조표가 놓이는 음 자리, 마디 너비를 미리 재 두는 벌림들, 음에 붙는 표
  const r1 = (v) => Math.round(v * 10) / 10, end = (L) => L[L.length - 1], yOf = (sp) => 4 * G - (sp * G) / 2, put = (d, x, y) => `M${r1(x)} ${r1(y)}${d}`, half = (e) => (e[2] === 48 ? WHOLE : HEAD), aside = (e, z) => (z[2] || 0) * (2 * half(e) - 2.4), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ── 가로: 음 사이의 거리와 줄 나누기 ─────────────────────────
  const swung = (k) => { const p = k % 12; return p % 1.5 ? k : k - p + (p < 6 ? (p * 8) / 6 : 8 + ((p - 6) * 4) / 6); };      // 스윙으로 부르는 마디(sw)에서는 적힌 때가 아니라 소리 나는 때에 세로줄이 지나게(tools/build.mjs와 같음)
  const ideal = (d) => 82 * Math.pow(d / 12, 0.6);      // 길이가 d틱인 음 다음까지의 알맞은 거리
  const keyWide = (k, wipe) => (k || wipe ? 8 + (Math.abs(k) + (wipe || 0)) * KEY : 0), timeWide = (t) => (t ? 44 : 0), lead = (b) => LEFT + CLEF + keyWide(b.key) + timeWide(b.time) + (b.open ? 38 : 0), inside = (b) => (b.turn ? keyWide(b.key, b.wipe) + 4 : 0) + timeWide(b.time) + (b.open ? 24 : 0);      // 줄 첫머리의 너비, 줄 가운데에서 조나 박자가 바뀌거나 도돌이가 시작할 때 드는 너비
  const tail = (P, j) => 4 + (P[j + 1] && P[j + 1].turn ? keyWide(P[j + 1].key, P[j + 1].wipe) + 6 : 0) + (P[j + 1] ? timeWide(P[j + 1].time) : 0);      // 줄 끝에 미리 적는 다음 조표와 박자표
  /** 화면 너비와 상관없는 것을 한 번만 잰다. 마디마다 음이 놓일 칸(cols: 틱)과, 오선마다 음표끼리, 가사끼리 닿지 않게 지킬 양옆 너비(chain) */
  function prep(s) {
    const T = s.type, P = [], key = (n) => { let k = 0; for (const q of T.key) if (q[0] <= n) k = q[1]; return k; }, row = (L, n) => (L || []).filter((z) => z[0] === n)[0], of = (L, n) => { const q = row(L, n); return q && q[1]; };
    /** 음표나 쉼표 하나가 칸의 왼쪽(임시표)과 오른쪽(점, 꼬리)으로 차지하는 너비 */
    const room = (e) => {
      const h = half(e), dx = e[7] || 0; if (!e[6].length) return e[2] === 48 ? null : [12, 12 + (e[3] ? 14 : 0)]; let l = 0, r = 0; for (const z of e[6]) { const x = dx + aside(e, z), p = z[4] ? 12 : 0; l = Math.max(l, h - x + p, z[1] ? WIDE[z[1]] / 2 - (z[3] || -(h + 5 + WIDE[z[1]] / 2)) : 0); r = Math.max(r, h + x + p); }
      return [l, r + (e[4] > 0 && e[2] < 12 && !e[5] ? 21 : e[3] ? 4 + 8 * e[3] : 0)];
    };
    for (let n = s.first; n <= s.last; n++) {
      const B = T.bars[n], C = (T.chord || {})[n] || [], chain = [], key1 = key(n), last = of(T.end, n) || 1, shut = (T.rep || []).some((q) => q[1] === n); let cols = [].concat(...B.s.map((q) => q.v.filter((e) => e[6].length || e[2] !== 48).map((e) => e[0]))); if (cols.length) cols = cols.concat(C.map((q) => q[0])); cols = [...new Set(cols)].sort((a, b) => a - b);
      B.s.forEach((q, v) => {
        chain.push({ a: 18, z: 12, at: cols.map((k) => { const E = q.v.filter((e) => e[0] === k).map(room).filter(Boolean), cut = (T.breath || []).some((z) => z[0] === n && z[1] === v && z[2] === k && z[3]); const w = (q.art || []).some((z) => z[0] === k && z[1] === 4) ? 24 : 0; return E.length ? [Math.max(w, ...E.map((r) => r[0])) + (row(q.grace, k) ? 26 : 0) + (cut ? 26 : 0), Math.max(w, ...E.map((r) => r[1]))] : null; }) });
        for (const L of [q.say, q.say2, q.over]) if (L) chain.push({ a: 3, z: 3, at: cols.map((k) => { const z = row(L, k); if (!z) return null; const [w, , pre = 0] = T.glyphs[z[1]]; return [(w + pre) / 2, (w - pre) / 2 + (z[2] ? 17 : 0)]; }) });
      });
      if (C.length) chain.push({ a: 0, z: 8, at: cols.map((k) => { const z = row(C, k); return z ? [HEAD, T.glyphs[z[1]][0] - HEAD + 8] : null; }) });
      P.push({ n, ticks: B.t, S: B.s.length, B, cols, chain, key: key1, turn: n > s.first && key(n - 1) !== key1, wipe: (row(T.key, n) || [])[2] || 0, time: of(T.time, n), end: last, shut, open: (T.rep || []).some((q) => q[0] === n), need: C.reduce((w, q, i) => Math.max(w, 28 + (i + 1 < C.length ? T.glyphs[q[1]][0] + 10 : Math.max(0, T.glyphs[q[1]][0] - 8)) * B.t / ((i + 1 < C.length ? C[i + 1][0] : B.t) - q[0])), !cols.length && (T.breath || []).some((z) => z[0] === n && z[3]) ? 140 : 0), more: shut ? 24 : [0, 0, 8, 14][last], good: T.pref.includes(n) });
    }
    P.raw = GRID.map((f) => P.map((b) => place(b, f, 0).w)); P.add = [0]; for (const b of P) P.add.push(end(P.add) + inside(b)); return P;
  }
  /** 오선 한 칸이 u점일 때의 가장 좁은 너비를 넣어 마디 너비를 앞에서부터 더해 둔다 */
  function sized(P, u) { const m = (TAP * G) / u; for (const b of P) b.min = m; P.sum = P.raw.map((R) => { let t = 0; return [0, ...R.map((w) => (t += Math.max(w, m)))]; }); return P; }
  /** 마디 하나를 f만큼 벌려 놓는다 → { x: 칸마다 가로 자리, w: 너비 }. pre: 마디 첫머리에 새로 적는 조표와 박자표의 너비 */
  function place(b, f, pre) {
    if (!b.cols.length) return { x: [], w: pre + Math.max(92 + b.more, 112 * f + b.more, b.need, b.min || 0) }; const x = [], was = b.chain.map(() => null);
    b.cols.forEach((k, i) => { let v = i ? x[i - 1] + ideal(k - b.cols[i - 1]) * f : pre + 24 + 9 * Math.min(f, 1.6); b.chain.forEach((c, q) => { const r = c.at[i]; if (r) v = Math.max(v, r[0] + (was[q] === null ? pre + c.a : x[was[q]] + c.at[was[q]][1] + 7)); }); x.push(v); b.chain.forEach((c, q) => { if (c.at[i]) was[q] = i; }); });
    let w = end(x) + ideal(b.ticks - end(b.cols)) * f * 0.86; b.chain.forEach((c, q) => { if (was[q] !== null) w = Math.max(w, x[was[q]] + c.at[was[q]][1] + c.z); }); return { x, w: pre + Math.max(w - pre + b.more, b.min || 0) };
  }
  /** i~j째 마디가 너비 W에 맞게 벌어지는 정도(미리 재 둔 너비로 어림한 것). 다 붙여도 넘치면 null */
  function fit(P, i, j, W) { const left = W - lead(P[i]) - tail(P, j) - P.add[j + 1] + P.add[i + 1], w = (k) => P.sum[k][j + 1] - P.sum[k][i]; if (w(0) > left) return null; let k = 1; while (k < GRID.length && w(k) <= left) k++; return k === GRID.length ? end(GRID) : GRID[k - 1] + ((GRID[k] - GRID[k - 1]) * (left - w(k - 1))) / (w(k) - w(k - 1)); }
  /** 어림한 벌림을 줄 끝이 딱 맞게 다듬는다 */
  function exact(P, i, j, f, W) { let a = Math.max(0, f - 0.4), b = f + 0.4; for (let t = 0; t < 18; t++) { const m = (a + b) / 2; let w = lead(P[i]) + tail(P, j) + P.add[j + 1] - P.add[i + 1]; for (let k = i; k <= j; k++) w += place(P[k], m, 0).w; if (w > W) b = m; else a = m; } return a; }
  /** 줄 나누기: 줄마다 벌어진 정도(aim에 가깝게)가 고르고, 되도록 종이 악보의 단이 시작하는 마디에서 바뀌고, 한 마디만 남는 줄이 없게 → { c: 줄마다 못난 정도, rows: [[처음, 끝, 벌림, 꽉 채울지]] } */
  function lines(P, W, aim) {
    const N = P.length, best = [{ c: 0 }], rows = [];
    for (let j = 1; j <= N; j++) {
      let B = null; for (let i = j - 1; i >= 0 && P[i].S === P[j - 1].S; i--) {
        let f = fit(P, i, j - 1, W), full = f !== null, c = 4; if (!full && i < j - 1) break; const loose = full && (j === N || P[j].S !== P[j - 1].S) && f > aim * 2.4;      // 마지막 줄과 오선 수가 바뀌기 앞줄은 너무 벌어지면 오른쪽을 비운다
        if (loose) { f = aim * 1.5; full = false; c = 0.08; } else if (full) c = Math.pow(Math.log(Math.max(f, 0.05) / aim), 2) * (f < aim ? 2 : 1); else f = 0;
        if (j < N && !P[j].good) c += 0.1; if (i === j - 1 && N > 1) c += 0.3; if (best[i] && (!B || best[i].c + c < B.c)) B = { c: best[i].c + c, i, f, full };
      } best.push(B);
    }
    for (let j = N; j > 0; j = best[j].i) rows.unshift([best[j].i, j - 1, best[j].f, best[j].full]); return { c: best[N].c / rows.length, rows };
  }

  // ── 그리기 ──────────────────────────────────────────────────
  /** 조표. was와 wipe가 있으면 앞 조표에서 없어지는 것을 제자리표로 먼저 지운다 */
  const keySigns = (k, x, was, wipe) => (wipe ? (was > 0 ? SHARPS : FLATS).slice(Math.abs(was) - wipe, Math.abs(was)).map((sp, i) => put(SIGN.n, x + 10 + i * KEY, yOf(sp))).join('') : '') + (k > 0 ? SHARPS : FLATS).slice(0, Math.abs(k)).map((sp, i) => put(SIGN[k > 0 ? '#' : 'b'], x + 10 + (i + (wipe || 0)) * KEY, yOf(sp))).join('');
  const timeSign = (T, t, x) => (typeof t === 'string' ? put(SIGN[t], x, 0) : t.map((g, i) => { const [w, d, , b] = T.glyphs[g]; return put(d, x + 17 - w / 2, 40 * (i + 1) - b); }).join(''));
  /** 활의 가로 자리(0~1)에서 솟는 정도. 그 자리의 높이는 안쪽 선이 4h - 15.6배, 바깥쪽 선이 4h배 */
  const swell = (x) => { let a = 0, b = 1; for (let i = 0; i < 12; i++) { const t = (a + b) / 2; if (t * (1 - t) * (0.81 * (1 - t) + 2.19 * t) + t * t * t < x) a = t; else b = t; } return a * (1 - a); };
  /** 이음줄과 붙임줄: 가운데가 도톰한 활. h: 솟는 높이 */
  function bow([x1, y1], [x2, y2], side, h) { const u = -side, a = (x2 - x1) * 0.27, b = (y2 - y1) * 0.27, c = (u * h * 4) / 3, t = u * 5.2, p = (x, y) => `${r1(x)} ${r1(y)}`; return `M${p(x1, y1)}C${p(x1 + a, y1 + b + c)} ${p(x2 - a, y2 - b + c)} ${p(x2, y2)}C${p(x2 - a, y2 - b + c - t)} ${p(x1 + a, y1 + b + c - t)} ${p(x1, y1)}Z`; }

  /** 줄 하나(i0~i1째 마디). 오선마다 그릴 것을 모으고(o), 위(sky)와 아래(floor)로 나간 자리 [왼쪽, 오른쪽, 높이]를 적어 둔다. 세로 자리는 줄이 다 모인 뒤에 정한다 */
  function draw(T, P, i0, i1, f, W) {
    const first = P[i0].n, last = P[i1].n, next = P[i1 + 1], X0 = lead(P[i0]), bars = [], at = {}, pos = new Map(), of = new Map(); let x = X0;
    for (let i = i0; i <= i1; i++) { const b = P[i], pre = i > i0 ? inside(b) : 0, z = place(b, f, pre), q = { b, pre, was: i ? P[i - 1].key : 0, x: z.x.map((v) => v + x), left: i > i0 ? x : LEFT - 2, from: x, to: x + z.w }; bars.push(q); of.set(b.n, q); at[b.n] = q.x.length ? q.x.map((v, k) => [b.B.sw ? swung(b.cols[k]) : b.cols[k], Math.round(v)]) : [[0, Math.round(x + pre + 26)]]; x = q.to; }
    const c = { T, bars, of, first, last, X0, R: x, W, pos }, st = [], key = next && next.turn ? keyWide(next.key, next.wipe) + 6 : 0;
    /** n마디 k틱의 가로 자리. 음이 없는 틱은 앞뒤 사이 */
    c.x = (n, k) => { const q = of.get(n), C = q.b.cols; let i = 0; while (i < C.length && C[i] <= k + 0.01) i++; const a = i ? [C[i - 1], q.x[i - 1]] : [0, q.from + q.pre + 20], b = i < C.length ? [C[i], q.x[i]] : [q.b.ticks, q.to - 8]; return k - a[0] < 0.02 || b[0] <= a[0] ? a[1] : a[1] + ((b[1] - a[1]) * (k - a[0])) / (b[0] - a[0]); };
    for (let v = 0; v < P[i0].S; v++) {
      const o = { sign: '', stem: '', thin: '', head: '', say: '', say2: '', word: '', hair: '', sky: [[LEFT + 20, LEFT + 60, -30]], floor: [[0, W, 84]], notes: new Map(), bits: [], bows: [], top: {} }, b0 = P[i0];
      o.sign += put(SIGN.clef, LEFT + 6, 0) + keySigns(b0.key, LEFT + CLEF + 4); if (b0.time) o.sign += timeSign(T, b0.time, LEFT + CLEF + keyWide(b0.key) + 9); if (b0.open) again(o, X0 - 30); if (key) o.sign += keySigns(next.key, x + 4, P[i1].key, next.wipe); if (next && next.time) o.sign += timeSign(T, next.time, x + key + 9);
      for (const q of bars) { const { b } = q, k = b.turn ? keyWide(b.key, b.wipe) : 0; if (q.pre) { if (b.turn) o.sign += keySigns(b.key, q.from + 4, q.was, b.wipe); if (b.time) o.sign += timeSign(T, b.time, q.from + k + 9); if (b.open) again(o, q.from + k + timeWide(b.time) - 1); } notes(c, o, v, q); }
      words(c, o, v, 'say'); words(c, o, v, 'say2'); for (const q of bars) signs(c, o, v, q); arcs(c, o, v); slides(c, o, v); for (const q of bars) crown(c, o, v, q); over(c, o, v); if (!v) chords(c, o); marks(c, o, v); if (!v) { volta(c, o); tops(c, o); } o.low = Math.max(...o.floor.map((z) => z[2])); st.push(o);
    }
    return { n: first, bars, at, pos, st, R: x, R2: x + key + (next ? timeWide(next.time) : 0) };
  }
  /** 도돌이가 시작하는 줄: 굵은 줄, 가는 줄, 점 둘 */
  function again(o, x) { o.sign += `M${r1(x)} -1.3h8v82.6h-8z${put(SIGN.dot, x + 21, 30)}${put(SIGN.dot, x + 21, 50)}`; o.lines = (o.lines || '') + `M${r1(x + 13)} 0v80`; }
  /** 마디 q의 음표, 쉼표, 임시표, 덧줄, 기둥, 꼬리, 묶음, 셋잇단음표 */
  function notes(c, o, v, q) {
    const { b } = q, B = b.B.s[v], V = B.v, beams = {}, own = [], rest = (x, y) => { o.sign += `M${r1(x - 12)} ${y}h24v10h-24z`; }, stem = (r) => { o.stem += `M${r1(r.sx)} ${r1(r.dir > 0 ? r.lo - 3 : r.hi + 3)}V${r1(r.tip)}`; }, reach = (r, x1, x2, y) => (r.dir > 0 ? o.sky : o.floor).push([x1, x2, y]), mid = (q.from + q.pre + q.to - b.more) / 2;
    if (!V.length) rest(mid, 20);      // 온 마디 쉼표는 마디 가운데
    for (const e of V) {
      const [k, d, base, dots, dir, beam, H, dx = 0, dy = 0] = e, col = base === 48 && !H.length ? mid : q.x[b.cols.indexOf(k)], x = col + dx, h = half(e);
      if (!H.length) {
        const y0 = (base === 48 ? 20 : base === 24 ? 30 : 40) + dy, [t, u] = { 48: [0, 10], 24: [0, 10], 12: [-30, 29], 6: [-17, 21], 3: [-17, 41] }[base]; if (base >= 24) { rest(x, y0); const l = base === 48 ? y0 : y0 + 10; if (l < 0 || l > 80) o.thin += `M${r1(x - 18)} ${l}H${r1(x + 18)}`; } else o.sign += put(SIGN[{ 12: 'r4', 6: 'r8', 3: 'r16' }[base]], x, y0);
        for (let j = 0; j < dots; j++) o.sign += put(SIGN.dot, x + 20 + j * 8, 30 + dy); if (dy) { o.sky.push([x - 12, x + 12, y0 + t]); o.floor.push([x - 12, x + 12, y0 + u]); o.bits.push([x, y0 + t, y0 + u]); if (dy < 0) o.top[b.n] = Math.min(y0 + t, o.top[b.n] || 0); } own.push({ k, x, dir: 0, side: dir }); continue;
      }
      const Y = H.map((z) => yOf(z[0])), X = H.map((z) => x + aside(e, z)), A = H.map((z) => (z[1] ? col + (z[3] || dx - (h + 5 + WIDE[z[1]] / 2)) : null)), hi = Math.min(...Y), lo = Math.max(...Y), id = b.n + '|' + k, long = STEM + (base === 3 && !beam ? 10 : 0), used = [];
      const r = { k, x, h, hi, lo, dir, base, dots, H, X, beam, sx: x + dir * (HEAD - 1.2), tip: dir > 0 ? Math.min(hi - long, 40) : Math.max(lo + long, 40), up: hi - 10, dn: lo + 10, acc: Math.min(...A.map((a) => (a === null ? 1e9 : a))), marks: A.map((a, i) => [a, Y[i], H[i][1]]).filter((m) => m[0] !== null), P: [] };      // 기둥은 적어도 가운뎃줄까지
      const l = Math.min(...X) - h, R = Math.max(...X) + h; o.sky.push([l, R, hi - 10]); o.floor.push([l, R, lo + 10]); A.forEach((a, i) => { if (a !== null) { const [t, b] = TALL[H[i][1]]; o.sky.push([a - 8, a + 8, Y[i] - t]); o.floor.push([a - 8, a + 8, Y[i] + b]); } }); o.top[b.n] = Math.min(hi - 10, o.top[b.n] || 0); if (!o.notes.has(id)) o.notes.set(id, []); o.notes.get(id).push(r); own.push(r);
      H.forEach(([sp, acc, , , paren], i) => {
        const y = Y[i], xx = X[i], name = `${b.n}|${v}|${Math.round(k * 1000 + d * 10)}|${sp}`, line = (yy) => { o.thin += `M${r1(xx - h - 7)} ${yy}H${r1(xx + h + 7)}`; }; c.pos.set(name, xx); o.head += `<path class="e-head" data-i="${name}" d="${put(SIGN[base === 48 ? 'whole' : base === 24 ? 'half' : 'black'], xx, y)}"/>`;
        if (acc) o.sign += put(SIGN[acc], A[i], y); if (paren) o.sign += put(SIGN.lp, xx - h - 5, y) + put(SIGN.rp, xx + h + 5, y); for (let yy = 100; yy <= y; yy += G) line(yy); for (let yy = -G; yy >= y; yy -= G) line(yy);
        if (dots) { let p = sp % 2 ? sp : sp + (e[4] < 0 && V.some((z) => z[0] === k && z[4] > 0) ? -1 : 1); if (used.includes(p)) p = sp - 1; used.push(p); r.P[i] = p; r.D = R + (H.some((z) => z[4]) ? 18 : 8); for (let j = 0; j < dots; j++) o.sign += put(SIGN.dot, r.D + j * 8, yOf(p)); }      // 줄에 놓인 음의 점은 위 칸에, 그 칸이 찼거나 아래 성부면 아래 칸에
      });
      if (dir && beam) (beams[beam] = beams[beam] || []).push(r); else if (dir) { stem(r); if (base < 12) o.sign += put(SIGN[(dir > 0 ? 'up' : 'down') + (base === 3 ? 2 : '')], r.sx - 1.2, r.tip); reach(r, r.sx - 2, r.sx + (base < 12 ? 18 : 2), r.tip); }
    }
    for (const i in beams) {      // 묶음: 기울기는 반 칸까지, 기둥은 모두 충분히 길게. 16분음표는 둘째 줄을, 홀로 있으면 짧은 토막을
      const B = beams[i], a = B[0], z = end(B), u = a.dir, two = B.some((r) => r.base === 3), dy = clamp((z.tip - a.tip) * 0.6, -10, 10), line = (x) => a.tip + (dy * (x - a.sx)) / (z.sx - a.sx), y0 = a.tip, short = two ? 66 : 58, more = B.reduce((m, r) => (u > 0 ? Math.min(m, r.hi - short - line(r.sx)) : Math.max(m, r.lo + short - line(r.sx))), 0), slab = (x1, x2, j) => { const y = (x) => y0 + (dy * (x - a.sx)) / (z.sx - a.sx) + more + j * 15 * u; o.sign += `M${r1(x1 - 1.2)} ${r1(y(x1))}L${r1(x2 + 1.2)} ${r1(y(x2))}v${10 * u}L${r1(x1 - 1.2)} ${r1(y(x1) + 10 * u)}z`; };
      for (const r of B) { r.tip = y0 + (dy * (r.sx - a.sx)) / (z.sx - a.sx) + more; stem(r); } slab(a.sx, z.sx, 0); reach(a, a.sx, z.sx, u > 0 ? Math.min(a.tip, z.tip) : Math.max(a.tip, z.tip));
      B.forEach((r, j) => { if (r.base !== 3) return; const p = B[j - 1], n = B[j + 1]; if (n && n.base === 3) slab(r.sx, n.sx, 1); else if (!(p && p.base === 3)) { if (n && (!p || (n.dots && !p.dots))) slab(r.sx, r.sx + 14, 1); else slab(r.sx - 14, r.sx, 1); } });
    }
    for (const [k1, k2, side, wide, voice] of B.tup || []) {      // 셋잇단음표: 묶음이 있으면 그 바깥에 3만, 없으면 꺾은 괄호와 함께
      const E = own.filter((r) => r.k >= k1 - 0.01 && r.k <= k2 + 0.01 && (!voice || (r.dir || r.side) === voice)), a = E[0], z = end(E), N = E.filter((r) => r.dir !== 0 || r.H), [w, d, t, u] = c.T.glyphs[c.T.three], h = u - t;
      if (!wide) { const x = (a.sx + z.sx) / 2, y = (side > 0 ? Math.min(a.tip, z.tip) : Math.max(a.tip, z.tip)) - side * (5 + h / 2); o.sign += put(d, x - w / 2, y + h / 2 - u); (side > 0 ? o.sky : o.floor).push([x - w / 2, x + w / 2, y - (side * h) / 2]); o.bits.push([x, y - h / 2, y + h / 2, w]); } else (o.later = o.later || []).push({ n: b.n, x1: a.x - 11, x2: z.x + 11, side, w, d, t, u, h, N });
    }
    for (const [k, sp] of B.grace || []) { const r = own.filter((e) => e.k === k)[0], l = Math.min(r.x - r.h, r.acc - 12) - 17, y = yOf(sp); o.sign += put(SIGN.grace, l, y); o.floor.push([l - 9, l + 9, y + 42]); }
  }
  /** 음에 붙는 표: 점과 줄은 머리에 가까운 칸에, 강세는 오선 밖에. 기둥 쪽이면 기둥 끝 바깥에 */
  function signs(c, o, v, q) {
    for (const [k, kind, side] of q.b.B.s[v].art || []) {
      if (kind === 4) continue; const L = o.notes.get(q.b.n + '|' + k), r = L.reduce((a, z) => ((side > 0 ? z.hi < a.hi : z.lo > a.lo) ? z : a)), key = side > 0 ? 'up' : 'dn', stem = r.dir === side, first = r[key] === (side > 0 ? r.hi - 10 : r.lo + 10); let y;
      if (kind < 2 && first && !stem) { const Y = side > 0 ? r.hi : r.lo; y = Y - side * 20; if (y > 0 && y < 80 && !(Y % 20)) y -= side * 10; } else y = (first && stem ? r.tip : r[key]) - side * (kind < 2 ? 9 : 14); if (kind > 1) y = side > 0 ? Math.min(y, -14) : Math.max(y, 94);
      const g = kind === 0 ? 4 : kind === 1 ? 2 : kind === 2 ? 9 : 10, x = stem && kind < 4 && r.dir ? (r.x + r.sx) / 2 : r.x; o.sign += put(SIGN[MARKS[kind]], x, y); r[key] = y - side * g; (side > 0 ? o.sky : o.floor).push([x - 13, x + 13, y - side * g]);
    }
  }
  /** 이음줄과 붙임줄. 줄이 나뉘면 두 줄에 나누어 긋는다 */
  function arcs(c, o, v) {
    for (const [n1, k1, n2, k2, w, side, sp] of c.T.arcs) {
      if (w !== v || n2 < c.first || n1 > c.last || (k1 < 0 && n2 < c.first) || (k2 < 0 && n1 < c.first)) continue; const u = -side, tie = sp !== undefined, far = (p, q) => (side > 0 ? Math.min(p, q) : Math.max(p, q));      // u: 바깥쪽이 위면 -1. far는 둘 가운데 더 바깥
      const pick = (n, k) => { const L = o.notes.get(n + '|' + k); if (!L) return null; const F = tie ? L.filter((r) => r.H.some((z) => z[0] === sp)) : L; return (F.length ? F : L).reduce((a, r) => { const d = side > 0 ? a.hi - r.hi : r.lo - a.lo; return d > 0 || (!d && r.dir === side) ? r : a; }); }, a = n1 >= c.first && k1 >= 0 ? pick(n1, k1) : null, z = n2 <= c.last && k2 >= 0 ? pick(n2, k2) : null;
      const outer = (r) => far((side > 0 ? r.hi : r.lo) + u * 15, (side > 0 ? r.up : r.dn) + u * 5), top = (r) => far(r.tip, side > 0 ? r.up : r.dn), edge = (m) => m[1] + u * TALL[m[2]][side > 0 ? 0 : 1];      // 머리 쪽 끝, 기둥 쪽 끝(강세가 붙었으면 그 바깥), 임시표의 끝
      let A, Z, flat = false;
      if (tie) {      // 붙임줄은 머리 옆에서 옆으로. 점이나 임시표가 길을 막으면 그 바깥에서 시작하고 끝난다
        const y = yOf(sp), at = (r) => Math.max(0, r.H.findIndex((q) => q[0] === sp)), out = (r) => (r.H[at(r)][4] ? 11 : 0), dotted = a && a.dots && a.P[at(a)] === sp + side; flat = !!a && side > 0 && a.dir > 0 && !a.beam && a.base < 12;
        if (a) A = [Math.max(...a.X) + a.h + 3 + out(a) + (dotted ? 3 + 8 * a.dots : 0), y + u * (flat ? 4 : 6)];
        if (z) { Z = [Math.min(...z.X) - z.h - 3 - out(z), y + u * 6]; for (const r of o.notes.get(n2 + '|' + k2)) for (const m of r.marks) if (m[1] - TALL[m[2]][0] < Z[1] + 5 && m[1] + TALL[m[2]][1] > Z[1] - 5) Z[0] = Math.min(Z[0], m[0] - WIDE[m[2]] / 2 - 3); }
        if (A && Z && dotted && Z[0] - A[0] < 18) { A = [a.X[at(a)] + 4, y + u * 17]; Z = [z.X[at(z)] - 4, y + u * 17]; }      // 바싹 붙은 점음표는 점 위로 넘어가게
      } else {      // 이음줄은 머리 위나 아래에서, 기둥이 있는 쪽이면 기둥 끝에서
        const spot = (r, go) => { if (r.dir === side) return [r.sx + go * 2, top(r) + u * 9]; let y = outer(r); if (go < 0) for (const m of r.marks) y = far(y, edge(m)); return [r.x + go, y]; };
        A = a && spot(a, 1); Z = z && spot(z, -1);
        if (A && Z && (a.dir === side) !== (z.dir === side)) {      // 한쪽 끝만 기둥 끝에 있어 너무 기울면 기둥 옆으로 내려온다(사이에 더 높은 기둥이 있으면 그대로)
          const r = a.dir === side ? a : z, go = r === a ? 1 : -1, P = r === a ? A : Z, y = P[1] - u * Math.max(0, u * (P[1] - (r === a ? Z : A)[1]) - 30); let mid = false; o.notes.forEach((L) => L.forEach((q) => { if (q.x > A[0] + 14 && q.x < Z[0] - 14 && q.dir === side && u * (q.tip - y) > -4) mid = true; }));
          if (y !== P[1] && !mid && !r.beam && !(r.base < 12 && go > 0)) { P[0] = r.sx + go * 7; P[1] = far(outer(r), y); }
        }
      }
      if (!A || !Z) {      // 줄이 나뉘면 줄 끝과 줄 머리에서 그 언저리 음들의 바깥으로
        const left = k1 < 0 && n1 >= c.first ? c.of.get(n1) : null, x0 = left && left.from > c.X0 ? left.from + left.pre + 3 : c.X0 - 1, x1 = c.R - 5, out = (p, q, y) => { const m = p > c.X0 ? Math.min(p, Math.max(...[].concat(...o.notes.values()).map((r) => r.x))) : p; if (!tie) o.notes.forEach((L) => L.forEach((r) => { if (r.x < m || r.x > q) return; const t = r.dir === side ? top(r) + u * 6 : outer(r) + u * 4; y = y === null ? t : far(y, t); })); return y === null ? (side > 0 ? -6 : 86) : y; }, a1 = A && A[1], z1 = Z && Z[1]; if (!A) A = [x0, out(x0, x0 + 95, z1)]; if (!Z) Z = [x1, out(x1 - 95, x1, a1)];
      }
      if (!tie) for (const [x, t, b, w] of o.bits) if (w) { const m = w / 2 + 4, by = (p) => p[1] > t - 5 && p[1] < b + 5; if (z && x > Z[0] - 3 && x - m < Z[0] && by(Z)) Z[0] = Math.max(A[0] + 14, x - m); else if (a && x < A[0] + 3 && x + m > A[0] && by(A)) A[0] = Math.min(Z[0] - 14, x + m); }      // 셋잇단음표의 3 바로 옆에서 끝나거나 시작하면 3을 비켜서
      const len = Math.max(6, Z[0] - A[0]); let h = tie ? (flat ? 5 : clamp(6 + len * 0.05, 9, 17)) : clamp(7 + len * 0.11, 11, 24);
      const over = (x, y) => { const t = (x - A[0]) / len; if (t > 0.03 && t < 0.97) h = Math.max(h, Math.min(60, (u * (y - A[1] - (Z[1] - A[1]) * t)) / (4 * swell(t)) + 3.9)); };      // 사이에 있는 음표, 기둥, 임시표를 넘어가게
      if (!tie) { o.notes.forEach((L) => L.forEach((r) => { for (const m of r.marks) over(m[0], edge(m) + u * 3); for (const p of r.P) if (p !== undefined && r.x > A[0] - 9) over(r.D, yOf(p) + u * 6); if (r.x > A[0] + 14 && r.x < Z[0] - 14) { over(r.x, outer(r)); if (r.dir === side) over(r.sx, r.tip + u * 6); } })); for (const [x, t, b] of o.bits) over(x, side > 0 ? t - 5 : b + 5); for (const [x, y, w] of o.bows) if (w === side) over(x, y + u * 5); }
      o.sign += bow(A, Z, side, h); const at = (t) => A[1] + (Z[1] - A[1]) * t + u * 4 * h * swell(t); for (let i = 0; i < 8; i++) (side > 0 ? o.sky : o.floor).push([A[0] + (len * i) / 8, A[0] + (len * (i + 1)) / 8, i === 3 || i === 4 ? at(0.5) : far(at(i / 8), at((i + 1) / 8))]); for (const t of [0.25, 0.5, 0.75]) o.bows.push([A[0] + len * t, at(t), side]);
    }
  }
  /** 미끄러지는 줄(글리산도): 앞 음의 오른쪽에서 뒤 음의 왼쪽까지 곧게. 줄이 나뉘면 두 줄에 반씩 */
  function slides(c, o, v) {
    for (const [n1, k1, n2, k2, w, sp1, sp2] of c.T.slide || []) {
      if (w !== v || n2 < c.first || n1 > c.last) continue; const pick = (n, k, sp) => o.notes.get(n + '|' + k).filter((r) => r.H.some((z) => z[0] === sp))[0], a = n1 >= c.first && pick(n1, k1, sp1), z = n2 <= c.last && pick(n2, k2, sp2), y1 = yOf(sp1), y2 = yOf(sp2), my = (y1 + y2) / 2, s = Math.sign(y2 - y1);
      const [p, q] = a ? [Math.max(...a.X) + a.h + (a.dots ? 4 + 8 * a.dots : 0) + 6, y1 + s * 2] : [c.X0 - 2, my], [e, f] = z ? [Math.min(...z.X.map((x) => x - z.h), ...z.marks.map((m) => m[0] - WIDE[m[2]] / 2)) - 6, y2 - s * 2] : [c.R - 5, my]; const t = (1.4 * Math.hypot(e - p, f - q)) / (e - p); o.sign += `M${r1(p)} ${r1(q - t)}L${r1(e)} ${r1(f - t)}v${r1(2 * t)}L${r1(p)} ${r1(q + t)}z`; o.sky.push([p, e, Math.min(q, f) - 3]); o.floor.push([p, e, Math.max(q, f) + 3]);
    }
  }
  const above = (o, a, b) => Math.min(...o.sky.filter((z) => z[1] > a && z[0] < b).map((z) => z[2]), 0), below = (o, a, b) => Math.max(...o.floor.filter((z) => z[1] > a && z[0] < b).map((z) => z[2]), 80);      // 그 사이에서 가장 높은 곳과 낮은 곳
  /** 늘임표, 셋잇단음표의 괄호, 숨표 */
  function crown(c, o, v, q) {
    for (const [k, kind] of q.b.B.s[v].art || []) if (kind === 4) { const L = k < 0 ? null : o.notes.get(q.b.n + '|' + k), x = L ? L[0].x : k < 0 ? (q.from + q.pre + q.to - q.b.more) / 2 : c.x(q.b.n, k), y = Math.min(-8, above(o, x - 24, x + 24) - 7); o.sign += put(SIGN.ferm, x, y); o.sky.push([x - 26, x + 26, y - 27]); o.top[q.b.n] = Math.min(y - 27, o.top[q.b.n] || 0); }
    for (const { x1, x2, side, w, d, t, u, h } of (o.later || []).filter((z) => z.n === q.b.n)) { const y = side > 0 ? Math.min(-12, above(o, x1, x2) - 16) : Math.max(92, below(o, x1, x2) + 16), m = (x1 + x2) / 2; o.sign += put(d, m - w / 2, y + h / 2 - u); o.hair += `M${r1(x1)} ${r1(y + side * 9)}V${r1(y)}H${r1(m - w / 2 - 6)}M${r1(m + w / 2 + 6)} ${r1(y)}H${r1(x2)}V${r1(y + side * 9)}`; (side > 0 ? o.sky : o.floor).push([x1, x2, y - side * (h / 2 + 2)]); }
    for (const [n, w, k, kind, low] of c.T.breath || []) {
      if (n !== q.b.n || w !== v) continue; const x = k < 0 ? q.to - (kind ? 22 : 13) - q.b.more : c.x(n, k) - (q.b.cols.includes(k) ? (kind ? 44 : 25) : 0), y = kind ? 0 : low ? Math.max(92, below(o, x - 7, x + 7) + 9) : Math.min(-2, above(o, x - 7, x + 7) - 20); o.sign += put(SIGN[kind ? 'cut' : 'breath'], x, y); (low ? o.floor : o.sky).push([x - 8, x + 8, low ? y + 18 : y - (kind ? 20 : 8)]);
    }
  }
  /** 가사 한 줄: 글자는 제 음 밑에(번호가 앞에 붙었으면 번호를 빼고 가운데), 낱말이 이어지는 붙임표는 다음 글자와의 사이에 → 글자들의 가로 끝 */
  function lay(c, v, kind) {
    const L = []; let d = ''; for (const q of c.bars) for (const [k, g, hy] of q.b.B.s[v][kind] || []) { const [w, , pre = 0] = c.T.glyphs[g], a = q.x[q.b.cols.indexOf(k)] - (w + pre) / 2; L.push({ a, z: a + w, g, hy, n: q.b.n }); d += put(c.T.glyphs[g][1], a, 0); }
    L.forEach((m, i) => { if (!m.hy) return; const n = L[i + 1], x = n ? (m.z + n.a) / 2 : Math.min(m.z + 14, c.R - 7); d += `M${r1(x - 5.5)} -18.4h11v3.4h-11z`; }); return { d, L };
  }
  function words(c, o, v, kind) { const { d, L } = lay(c, v, kind); o[kind] += d; if (L.length) o[kind + 'On'] = true; }
  /** 오선 위의 가사(위 성부) */
  function over(c, o, v) { const { d, L } = lay(c, v, 'over'); if (!d) return; const [t, b] = c.T.ly, y = Math.min(-12, ...L.map((m) => above(o, m.a - 3, m.z + 3))) - 5 - b; o.over = [d, y]; for (const m of L) { o.sky.push([m.a, m.z, y + t]); o.top[m.n] = Math.min(o.top[m.n] || 0, y + t - 2); } }
  /** 코드 이름은 맨 위 오선 위에 한 줄로 */
  function chords(c, o) { if (!c.T.chord) return; const L = []; for (const q of c.bars) for (const [k, g] of c.T.chord[q.b.n] || []) L.push([c.x(q.b.n, k) - (q.b.cols.length ? HEAD : 4), c.T.glyphs[g]]); if (!L.length) return; const y = Math.min(-14, ...L.map(([x, [w]]) => above(o, x - 2, x + w + 2))) - 8 - Math.max(...L.map(([, g]) => g[3])); for (const [x, [w, d, t]] of L) { o.word += put(d, x, y); o.sky.push([x, x + w, y + t]); } }
  /** 오선 위의 말, 셈여림, 점점 세게와 여리게. 한 줄에 나란히, 밑에 있는 음표보다 위로. o.up: 이 오선에서 가장 높이 올라간 자리 */
  function marks(c, o, v) {
    const { T, first, last, R } = c, M = [], on = (n, k) => c.of.get(n).b.cols.includes(k), low = (a, b) => Math.min(-4, ...o.sky.filter((z) => z[1] > a - 6 && z[0] < b + 6).map((z) => z[2])); o.up = Math.min(...o.sky.map((z) => z[2]));
    for (const [n, w, k, kind, g, under] of T.dyn) if (w === v && n >= first && n <= last) {
      const [gw, d, t, b] = T.glyphs[g], mid = kind === 1, a = Math.min(R - (mid ? 15 : 4) - gw, Math.max(LEFT, c.x(n, k) - (mid ? gw / 2 + 3 : HEAD))); if (!under) { M.push({ a, w: gw, t, b, d, word: !mid, n, k, min: c.of.get(n).from + 7 }); continue; }
      const y = below(o, a - 4, a + gw + 4) + 7 - t; o.word += put(d, a, y); o.floor.push([a, a + gw, y + b]);      // 아래 성부의 셈여림은 오선 밑
    }
    for (const [n1, k1, n2, k2, w, dir] of T.hair) {
      if (w !== v || n2 < first || n1 > last || (n1 < first && n2 === first && k2 < 3)) continue; const q = c.of.get(n2), a = n1 >= first ? c.x(n1, k1) - (on(n1, k1) ? 12 : 0) : c.X0, z = !q ? R - 6 : k2 >= q.b.ticks ? q.to - 10 : c.x(n2, k2) - (on(n2, k2) ? 24 : 0), was = n1 < first ? 4 : 0, more = n2 > last ? 4 : 0, [p1, p2] = dir > 0 ? [was, 9 - more * 0.6] : [9 - was * 0.6, more];      // 줄이 나뉘면 벌어진 채로 이어지게
      const m = { a, w: Math.max(24, z - a), t: -20, b: -2, hair: true }; m.draw = (y) => `M${r1(m.a)} ${r1(y - p1)}L${r1(m.a + m.w)} ${r1(y - p2)}M${r1(m.a)} ${r1(y + p1)}L${r1(m.a + m.w)} ${r1(y + p2)}`; M.push(m);
    }
    const hit = (p, q, g) => p.a < q.a + q.w + g && q.a < p.a + p.w + g; for (const h of M) if (h.hair) for (const m of M) if (!m.hair && !m.word && hit(h, m, 7)) { const z = h.a + h.w; if (m.a + m.w / 2 > h.a + h.w / 2) h.w = Math.max(20, m.a - 7 - h.a); else { h.a = Math.min(z - 20, m.a + m.w + 7); h.w = z - h.a; } }      // 셈여림과 닿는 만큼 짧게
    for (const m of M) if (m.word) for (const d of M) if (!d.word && !d.hair && d.n === m.n && d.k === m.k && hit(m, d, 8)) m.a = Math.min(R - 4 - m.w, d.a + d.w + 13);      // 같은 자리의 말은 셈여림 바로 뒤에
    M.sort((p, q) => p.a - q.a); const lift = (m) => Math.max(36, ...M.filter((q) => q !== m && !q.up && hit(m, q, 6)).map((q) => m.b - q.t + 5));
    for (let i = M.length - 2; i >= 0; i--) { const m = M[i], z = M[i + 1]; if (!m.word || m.a + m.w + 8 <= z.a) continue; const was = m.a; m.a = Math.max(m.min, Math.min(m.a, z.a - 8 - m.w)); if (i && !M[i - 1].word && m.a < M[i - 1].a + M[i - 1].w + 8) m.a = was; const go = m.a + m.w + 8 - z.a; if (go > 0 && go < 24 && !z.hair && z.a + z.w + go < R - 4) z.a += go; else if (go > 0) m.up = lift(m); }      // 말이 셈여림에 닿으면 마디 안에서 왼쪽으로, 그래도 닿으면 셈여림을 조금 밀거나 말을 한 층 위로
    for (const m of M) if (m.word && !m.up && M.some((q) => q !== m && !q.up && !(q.word && q.a > m.a) && hit(m, q, 6))) m.up = lift(m); for (const m of M) if (m.up) for (const q of M) if (q !== m && q.up === m.up && q.a <= m.a && hit(m, q, 8)) m.up += 34;
    const y = Math.min(0, ...M.map((m) => low(m.a, m.a + m.w) - 7 - m.b)); for (const m of M) { const yy = y - (m.up || 0); if (m.draw) o.hair += m.draw(y - 11); else o.word += put(m.d, m.a, yy); o.up = Math.min(o.up, yy + m.t); o.sky.push([m.a, m.a + m.w, yy + m.t]); }
  }
  /** 1번, 2번 괄호 */
  function volta(c, o) {
    const L = (c.T.volta || []).filter((q) => q[1] >= c.first && q[0] <= c.last).map(([a, b, g, shut]) => { const p = c.of.get(a), q = c.of.get(b); return { x1: p ? Math.max(p.from + 3, LEFT) : c.X0 - 6, x2: q ? q.to - (shut ? 2 : 0) : c.R, start: !!p, shut: q && shut, g }; }); if (!L.length) return; const y = Math.min(...L.map((q) => above(o, q.x1, q.x2))) - 36;
    for (const q of L) { const [, d, t] = c.T.glyphs[q.g]; o.hair += `M${r1(q.x1)} ${r1(y + (q.start ? 26 : 0))}V${r1(y)}H${r1(q.x2)}${q.shut ? `V${r1(y + 26)}` : ''}`; if (q.start) o.word += put(d, q.x1 + 9, y + 6 - t); o.sky.push([q.x1, q.x2, y - 2]); } o.up = Math.min(o.up, y - 2);
  }
  /** 맨 위에 적는 빠르기말과 만든 사람, 세뇨와 코다. 좁아서 겹치면 한 층 위로 */
  function tops(c, o) {
    const Q = c.T.top.filter((z) => z[0] >= c.first && z[0] <= c.last).map(([n, right, g, k = 0]) => { const [w, d, t, b] = c.T.glyphs[g]; return { a: right ? c.R - w : Math.min(c.R - w, n === c.first && !k ? LEFT : c.x(n, k) - HEAD), w, d, t, b }; }); for (const [n, kind] of c.T.sign || []) if (n >= c.first && n <= c.last) { const q = c.of.get(n), h = kind === 'segno' ? 26 : 29; Q.push({ a: Math.max(LEFT - 8, q.left - 4), w: 48, d: SIGN[kind], in: 24, t: -h * 2, b: 0, lift: h }); }
    if (!Q.length) return; Q.sort((p, q) => p.a - q.a); let y = o.up - 11 - Math.max(...Q.map((q) => q.b)), z = -1e9; for (const q of Q) { if (q.a < z + 14) y = o.up - 7 - q.b; o.word += put(q.d, q.a + (q.in || 0), y - (q.lift || 0)); z = Math.max(z, q.a + q.w); o.up = Math.min(o.up, y + q.t); }
  }

  /** 곡을 너비 W(화면 점)에 그린다 → { unit: 오선 한 칸의 화면 점, rows: 줄마다 단 그림과 같은 꼴 { n, w, h, g, x, y, z }와 svg, at: 마디마다 [틱, 가로], x(id): 음표의 가로 자리 }
   *  how: { rows: [[처음 마디, 끝 마디]], unit, dpr }. 종이 악보와 견주는 그림을 만들 때 줄과 크기를 정해 준다 */
  CH.engrave = function (s, W, size, how) {
    const o = how || {}, T = s.type, P = T.prep || (Object.defineProperty(T, 'prep', { value: prep(s) }), T.prep), dpr = o.dpr || window.devicePixelRatio || 1, [g0, g1, aim, big] = SIZE[size] || SIZE.m, tall = P.some((b) => b.S > 2) ? 0.15 / P.length : 0; let unit = o.unit, L = null; if (unit) sized(P, unit);
    if (o.rows) L = { rows: o.rows.map(([a, b]) => { const i = P.findIndex((p) => p.n === a), j = P.findIndex((p) => p.n === b), f = fit(P, i, j, (W / unit) * G); return [i, j, f || 0, f !== null && f < end(GRID)]; }) };
    else for (let u = Math.ceil(g0 * dpr) / dpr; u <= g1 + 0.01; u += 1 / dpr) { const q = lines(sized(P, u), (W / u) * G, aim); q.c += tall * q.rows.length * u - big * (u / g0 - 1); if (!L || q.c < L.c - 1e-9) { L = q; unit = u; } }      // 오선 한 칸은 화면 점에 딱 맞는 크기로(다섯 줄의 굵기가 고르게). 오선이 셋인 곡은 너무 길어지지 않는 쪽으로
    sized(P, unit); const w0 = (W / unit) * G, px = G / (unit * dpr), snap = (v) => Math.ceil(v / px) * px, thick = Math.max(1, Math.round(0.13 * unit * dpr)), odd = (thick % 2) * 0.5 * px, at = {}, pos = new Map(), line = (cls, d, more) => (d ? `<path class="${cls}"${more || ''} d="${d}"/>` : ''), down = (y) => ` transform="translate(0 ${r1(y)})"`;
    const rows = L.rows.map(([i, j, f, full]) => {
      const r = draw(T, P, i, j, full ? exact(P, i, j, f, w0) : f, w0), w = Math.max(w0, r.R2 + 4), y = [], z = []; let h = 0, svg = ''; Object.assign(at, r.at); r.pos.forEach((v, k) => pos.set(k, v));
      r.st.forEach((o, v) => {
        const Y = snap(Math.max(h + (v ? 14 : 11) - o.up, v ? h + 46 : 0)) + odd, say = Math.max(148, o.low + 8 - T.ly[0]), say2 = say + T.ly[1] - T.ly[0] + 5; let low = (o.say2On ? say2 : say) + T.ly[1], bar = o.lines || '', foot = ''; y.push(Y);
        r.bars.forEach(({ b, to }, k) => { const n = r.bars[k + 1]; if (n && n.b.open) return; if (b.end === 3 || b.shut) { bar += `M${r1(to - 14)} 0v80`; o.sign += `M${r1(to - 8)} -1.3h9v82.6h-9z`; if (b.shut) o.sign += put(SIGN.dot, to - 22, 30) + put(SIGN.dot, to - 22, 50); } else bar += (b.end === 2 ? `M${r1(to - 9)} 0v80` : '') + `M${r1(to)} 0v80`; });      // 끝줄은 가는 줄과 굵은 줄, 도돌이가 끝나는 줄은 거기에 점 둘
        const z1 = Math.round(Y + low + 3); if (v === r.st.length - 1) for (const [n, g] of T.foot || []) { const q = r.bars.filter((p) => p.b.n === n)[0]; if (!q) continue; const [gw, d, t, b] = T.glyphs[g]; foot += put(d, Math.max(LEFT, q.to - gw), low + 9 - t); low += 9 - t + b; } h = Y - odd + low;
        svg += `<g transform="translate(0 ${Y.toFixed(3)})">${line('e-staff', [0, 1, 2, 3, 4].map((k) => `M${LEFT - 2} ${k * G}H${r1(r.R2)}`).join(''), ` stroke-width="${(thick * px).toFixed(2)}"`)}${line('e-bar', bar)}${line('e-thin', o.thin)}${line('e-stem', o.stem)}${line('e-sign', o.sign)}${o.head}${line('e-hair', o.hair)}${line('e-word', o.word + foot)}${line('e-say', o.say, down(say))}${line('e-say', o.say2, down(say2))}${o.over ? line('e-say', o.over[0], down(o.over[1])) : ''}</g>`;
        z.push([].concat(...r.bars.map(({ b }) => [Math.max(0, Math.round(Y + Math.min(-24, o.top[b.n] || 0))), z1])));      // 화면에 있어야 할 높이: 음표 위부터 가사 밑까지
      });
      h = snap(h + 10); if (y.length > 1) { const a = y[0], b = end(y) + 80; svg += line('e-bar', `M${LEFT - 2} ${r1(a)}V${r1(b)}`) + line('e-sign', `M4 ${r1(a - 6)}h5V${r1(b + 6)}h-5zM4 ${r1(a - 6)}C8 ${r1(a - 7)} 13 ${r1(a - 10)} 16 ${r1(a - 15)}C15 ${r1(a - 8)} 11 ${r1(a - 3)} 7 ${r1(a - 2)}zM7 ${r1(b + 2)}C11 ${r1(b + 3)} 15 ${r1(b + 8)} 16 ${r1(b + 15)}C13 ${r1(b + 10)} 8 ${r1(b + 7)} 4 ${r1(b + 6)}z`); }      // 오선들을 묶는 괄호
      return { n: r.n, w, h, g: G, x: r.bars.map((q) => Math.round(q.left)).concat(Math.round(r.R)), y, z, svg: `<svg viewBox="0 0 ${w.toFixed(2)} ${h.toFixed(3)}" aria-hidden="true">${svg}</svg>` };
    });
    return { rows, at, unit, x: (id) => pos.get(id) };
  };
})(window.CH);

export const engrave = window.CH.engrave;
