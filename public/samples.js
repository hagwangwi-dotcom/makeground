import { THEMES, makePark } from './rides.js';
// 예시 작품
let q = 0;
const O = (kind, x, z, x2 = {}) => ({ id: 's' + ++q, kind, p: [x, x2.y || 0, z], r: [0, x2.ry || 0, 0], s: Array(3).fill(x2.k || 1), ...x2 });
const S = (ev, body, a = {}) => ({ ev, a, body });
const B = (t, a = {}, b, e) => ({ t, a, ...(b && { b }), ...(e && { e }) });
const trees = (kind, pts) => pts.map(([x, z, k = 1]) => O(kind, x, z, { k }));
export const SAMPLES = [
  { id: 'park', n: '클래식 놀이공원', d: '놀이기구를 타 볼 수 있는 공원', make: () => ({ title: '클래식 놀이공원', scenes: [makePark('star', THEMES.star.rides)] }) },
  { id: 'farm', n: '별을 찾는 농장', d: '별 3개를 모으면 보물상자가 열려요', make: () => {
    const star = (x, z) => O('star', x, z, { y: .4, name: '별', anim: 'spin', scripts: [S('touch', [B('sound', { s: 'pop' }), B('hide'), B('score', { n: 1 }), B('send', { name: '별 획득' })], { who: 'player' })] });
    return { title: '별을 찾는 농장', scenes: [{ name: '농장', sky: 'day', ground: '#71875a', cam: 'third', spawn: [0, 9, 180], objects: [
      O('barn', -6, -5, { ry: 25 }), O('house', 6.5, -6, { ry: -20 }), O('pond', 5, 1.5),
      O('kid', 0, 3, { name: '민들레', anim: 'wave', scripts: [S('start', [B('say', { t: '별 3개를 찾아 줘!', s: 4 })]), S('click', [B('look', { to: 'player' }), B('say', { t: '별은 헛간 옆, 집 앞, 연못 뒤에 있어', s: 4 })])] }),
      O('cow', -3.2, 0, { ry: 60, name: '젖소', scripts: [S('click', [B('say', { t: '음매~', s: 2 }), B('jump', { n: .6 })])] }),
      O('hen', -1.6, 1.6, { ry: 100, name: '닭', scripts: [S('start', [B('anim', { a: 'walk' }), B('forever', {}, [B('move', { dir: 'f', n: 2, s: 2 }), B('turn', { dir: 'l', n: 90, s: .5 })])])] }),
      O('dog', 2.2, 4, { ry: -30, name: '강아지', scripts: [S('click', [B('anim', { a: 'hop' }), B('say', { t: '멍멍!', s: 2 }), B('anim', { a: 'none' })])] }),
      star(-8.5, 0), star(3, -4), star(7.6, 4.2),
      O('chest', 0, -4.5, { name: '보물상자', scripts: [S('signal', [B('ifscore', { n: 3 }, [B('size', { n: 1.6, s: 1 }), B('sound', { s: 'win' }), B('notice', { t: '보물상자를 열었어요!' }), B('anim', { a: 'dance' })], [])], { name: '별 획득' })] }),
      ...[-4, -2, 0, 2, 4].map(x => O('fence', x, -8)), ...trees('tree', [[-10, 3], [-9, -9, 1.2], [10, -1, 1.1], [11, 6], [-7, 7, .9], [2, -11, 1.3]]), O('flower', 2.6, 6), O('flower', -3, 5, { color: '#ffd23f' }), O('cloud', -5, -6, { y: 7 }), O('cloud', 6, -9, { y: 8.5, k: 1.3 })] }] };
  } },
  { id: 'route', n: '경로 코딩 연습', d: '블록으로 자동차를 경로 따라 움직이고 타 봐요', make: () => { const road = O('route', 0, 0, { name: '도로 경로', track: { closed: true, pts: [[-9, .1, 5], [-2, .1, 6], [6, .1, 5], [10, .1, 0], [6, .1, -6], [0, .1, -4], [-6, .1, -7], [-11, .1, -2]] } }); return { title: '경로 코딩 연습', scenes: [{ name: '연습장', sky: 'day', ground: '#71875a', cam: 'third', spawn: [0, 11, 180], objects: [road, O('car', -9, 5, { name: '자동차', color: '#8a3b33', scripts: [S('start', [B('forever', {}, [B('follow', { to: road.id, s: 12 })])]), S('click', [B('board', {})])] }), O('sign', -3, 9, { ry: 15, text: '자동차를 누르면\n탈 수 있어요' }), ...trees('tree', [[-14, 4], [14, 5, 1.1], [0, -12, 1.2], [13, -8], [2, 1, .9]]), O('house', -1, 0.5, { k: .8 }), O('lamp', 4, 8.5), O('lamp', -12, 6), O('bench', 6, 9, { ry: 180 })] }] }; } },
  { id: 'space', n: '우주 정거장', d: '로켓을 타고 다른 행성으로 이동해요', make: () => ({ title: '우주 정거장', scenes: [
    { name: '달 기지', sky: 'space', ground: '#7e8088', cam: 'third', spawn: [0, 8, 180], objects: [
      O('rocket', 0, -3, { k: 1.3, name: '로켓', scripts: [S('click', [B('say', { t: '3, 2, 1, 발사!', s: 2 }), B('sound', { s: 'win' }), B('move', { dir: 'u', n: 14, s: 2.5 }), B('scene', { s: 'next' })])] }),
      O('astro', -2.4, 1, { ry: 30, name: '우주인', anim: 'wave', scripts: [S('start', [B('say', { t: '로켓을 눌러 출발해요', s: 5 })])] }),
      O('robot', 2.6, .5, { ry: -40, name: '로봇', scripts: [S('click', [B('anim', { a: 'dance' }), B('sound', { s: 'ding' }), B('wait', { s: 3 }), B('anim', { a: 'none' })])] }),
      O('planet', -9, -14, { y: 5, k: 2 }), O('planet', 11, -12, { y: 7, color: '#5aa9e0' }), O('ufo', 6, -4, { y: 3.5, anim: 'float' }), O('rock', -5, -2), O('rock', 5, 4, { k: 1.4 }), O('rock', -7, 5, { k: .8 }), O('lamp', -3.6, -3), O('lamp', 3.6, -3)] },
    { name: '붉은 행성', sky: 'sunset', ground: '#9a6249', cam: 'third', spawn: [0, 8, 180], objects: [
      O('dino', 0, -1, { name: '초록이', scripts: [S('click', [B('quiz', { q: '태양에서 가장 가까운 행성은?', o1: '금성', o2: '수성', o3: '화성', a: '2' }, [B('sound', { s: 'win' }), B('say', { t: '정답이야!', s: 3 }), B('anim', { a: 'dance' })], [B('sound', { s: 'no' }), B('say', { t: '다시 생각해 봐', s: 2 })])])] }),
      O('sign', -2.6, 1.5, { ry: 20, text: '공룡을 눌러\n퀴즈를 풀어요' }), O('rocket', 5, -4), ...trees('rock', [[-5, -4, 1.8], [7, 2, 1.2], [-8, 3, 2.2]]), ...trees('mush', [[3, 3], [4, 3.6, .6], [-4, 5, 1.3]])] }] }) },
  { id: 'museum', n: '우리 반 전시관', d: '액자 글자를 바꿔 발표 공간으로 써요', make: () => ({ title: '우리 반 전시관', scenes: [{ name: '전시실', sky: 'day', ground: '#a99a83', cam: 'walk', spawn: [0, 7, 180], objects: [
    O('wall', -4, -5), O('wall', 0, -5), O('wall', 4, -5), O('wall', -6, -3, { ry: 90 }), O('wall', -6, 1, { ry: 90 }), O('wall', 6, -3, { ry: 90 }), O('wall', 6, 1, { ry: 90 }),
    O('frame', -3.4, -4.8, { text: '우리 동네', color: '#cfeaff' }), O('frame', 0, -4.8, { text: '내가 만든\n발명품', color: '#ffe59a' }), O('frame', 3.4, -4.8, { text: '환경 지킴이', color: '#cdeec2' }),
    O('frame', -5.8, 0, { ry: 90, text: '여름 방학', color: '#ffd2c4' }), O('frame', 5.8, 0, { ry: -90, text: '미래의 나', color: '#e4d4ff' }),
    O('adult', 2.2, 1.5, { ry: -15, name: '안내원', anim: 'wave', scripts: [S('start', [B('say', { t: '어서 오세요! 작품을 둘러보세요', s: 4 })]), S('click', [B('quiz', { q: '가장 마음에 든 곳을 다 봤나요?', o1: '네', o2: '아직요', o3: '한 번 더 볼래요', a: '1' }, [B('sound', { s: 'win' }), B('notice', { t: '관람해 주셔서 고마워요' })], [B('say', { t: '천천히 둘러보세요', s: 2 })])])] }),
    O('text', 0, 3.5, { y: 3.2, text: '우리 반 전시관', color: '#d9543f' }), O('chair', -2, 0), O('palm', -5, -4, { k: .8 }), O('palm', 5, -4, { k: .8 }), O('table', -2, 1.2)] }] }) },
];
