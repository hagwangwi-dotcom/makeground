// 코딩 블록 정의와 실행기
export const BCATS = { motion: ['움직임', '#33588f'], looks: ['모양', '#654d87'], control: ['흐름', '#8a5226'], game: ['놀이', '#2f6a57'] };
export const EVENTS = {
  start: { l: '시작하면' }, click: { l: '이 물체를 누르면' }, touch: { l: '{who} 에 닿으면', f: { who: ['obj', 'player'] } },
  board: { l: '이 놀이기구에 타면' },
  key: { l: '{key} 키를 누르면', f: { key: ['key', '1'] } }, signal: { l: '{name} 신호를 받으면', f: { name: ['text', '출발'] } },
};
const T = ['obj', 'self'], DIR = [['f', '앞으로'], ['b', '뒤로'], ['l', '왼쪽으로'], ['r', '오른쪽으로'], ['u', '위로'], ['d', '아래로']];
export const ANIMS = [['none', '가만히'], ['walk', '걷기'], ['run', '달리기'], ['sit', '앉기'], ['talk', '이야기하기'], ['clap', '박수 치기'], ['cheer', '환호하기', 1], ['laugh', '웃기', 1], ['think', '생각하기', 1], ['phone', '휴대폰 쓰기', 1], ['wave', '손 흔들기'], ['dance', '춤추기'], ['float', '둥둥 뜨기'], ['spin', '빙글빙글'], ['hop', '통통 뛰기']];
export const BLOCKS = {
  move: { c: 'motion', l: '{o} {dir} {n} m 이동, {s} 초', f: { o: T, dir: [DIR, 'f'], n: ['num', 2], s: ['num', 1] } },
  turn: { c: 'motion', l: '{o} {dir} {n} 도 돌기, {s} 초', f: { o: T, dir: [[['l', '왼쪽으로'], ['r', '오른쪽으로']], 'l'], n: ['num', 90], s: ['num', 1] } },
  goto: { c: 'motion', l: '{o} 를 {to} 쪽으로 {s} 초 동안 보내기', f: { o: T, to: ['obj', 'player'], s: ['num', 2] } },
  follow: { c: 'motion', l: '{o} 를 {to} 따라 {s} 초 동안 이동', f: { o: T, to: ['path', ''], s: ['num', 8] } },
  look: { c: 'motion', l: '{o} 가 {to} 바라보기', f: { o: T, to: ['obj', 'player'] } },
  jump: { c: 'motion', l: '{o} {n} m 높이로 점프', f: { o: T, n: ['num', 1] } },
  home: { c: 'motion', l: '{o} 처음 자리로', f: { o: T } },
  say: { c: 'looks', l: '{o} {t} 말하기, {s} 초', f: { o: T, t: ['text', '안녕!'], s: ['num', 2] } },
  anim: { c: 'looks', l: '{o} 동작 {a}', f: { o: T, a: [ANIMS, 'dance'] } },
  color: { c: 'looks', l: '{o} 색을 {v} 로', f: { o: T, v: ['color', '#ff5a3c'] } },
  size: { c: 'looks', l: '{o} 크기 {n} 배로, {s} 초', f: { o: T, n: ['num', 1.5], s: ['num', 1] } },
  hide: { c: 'looks', l: '{o} 숨기기', f: { o: T } },
  show: { c: 'looks', l: '{o} 보이기', f: { o: T } },
  text: { c: 'looks', l: '{o} 글자를 {t} 로', f: { o: T, t: ['text', '반가워'] } },
  wait: { c: 'control', l: '{s} 초 기다리기', f: { s: ['num', 1] } },
  repeat: { c: 'control', l: '{n} 번 반복', f: { n: ['num', 3] }, b: 1 },
  forever: { c: 'control', l: '계속 반복', b: 1 },
  ifscore: { c: 'control', l: '만약 점수가 {n} 이상이면', f: { n: ['num', 3] }, b: 1, e: 1 },
  ifnear: { c: 'control', l: '만약 {o} 와 {to} 거리가 {n} m 이내면', f: { o: T, to: ['obj', 'player'], n: ['num', 3] }, b: 1, e: 1 },
  chance: { c: 'control', l: '{n} % 확률로', f: { n: ['num', 50] }, b: 1, e: 1 },
  send: { c: 'control', l: '{name} 신호 보내기', f: { name: ['text', '출발'] } },
  score: { c: 'game', l: '점수 {n} 더하기', f: { n: ['num', 1] } },
  setscore: { c: 'game', l: '점수를 {n} 으로', f: { n: ['num', 0] } },
  quiz: { c: 'game', l: '퀴즈 {q} 보기 {o1} {o2} {o3} 정답 {a}', f: { q: ['text', '1 + 1 은?'], o1: ['text', '2'], o2: ['text', '3'], o3: ['text', '4'], a: [[['1', '첫째'], ['2', '둘째'], ['3', '셋째']], '1'] }, b: 1, e: 1, bl: '맞히면', el: '틀리면' },
  notice: { c: 'game', l: '화면에 {t} 알림', f: { t: ['text', '성공!'] } },
  board: { c: 'game', l: '체험자를 {o} 에 태우기', f: { o: T } },
  alight: { c: 'game', l: '체험자를 내리기' },
  speed: { c: 'motion', l: '{o} 놀이기구 빠르기 {n} 배로', f: { o: T, n: ['num', 2] } },
  sound: { c: 'game', l: '{s} 소리 내기', f: { s: [[['ding', '딩동'], ['pop', '뿅'], ['win', '성공'], ['no', '땡'], ['boing', '통통']], 'ding'] } },
  scene: { c: 'game', l: '{s} 장면으로 가기', f: { s: ['scene', 'next'] } },
};
export const defaults = d => Object.fromEntries(Object.entries(d.f || {}).map(([k, f]) => [k, f[1]]));
export const newBlock = t => ({ t, a: defaults(BLOCKS[t]), ...(BLOCKS[t].b && { b: [] }), ...(BLOCKS[t].e && { e: [] }) });

// api: 화면 쪽 기능 묶음 (app.js가 넘겨 준다)
export class Runner {
  constructor(objects, api) { this.o = objects; this.api = api; this.jobs = new Set(); this.busy = new Set(); this.dead = false; this.touching = new Set(); }
  tween(s, f) { return new Promise(ok => { const j = { t: 0, s: Math.max(0, +s || 0), f, ok }; this.jobs.add(j); }); }
  tick(dt) {
    for (const j of [...this.jobs]) { j.t += dt; const k = j.s ? Math.min(1, j.t / j.s) : 1; j.f?.(k); if (k >= 1) { this.jobs.delete(j); j.ok(); } if (this.dead) return; }
    for (const o of this.o) for (const s of o.scripts) if (s.ev === 'touch') {
      const k = o.id + s.a.who, hit = this.api.touch(o.id, s.a.who); if (hit && !this.touching.has(s)) { this.touching.add(s); this.fire(o, s); } else if (!hit) this.touching.delete(s);
    }
  }
  stop() { this.dead = true; this.jobs.clear(); }
  fire(o, s) { if (this.dead || this.busy.has(s)) return; this.busy.add(s); this.run(s.body, o.id).then(() => this.busy.delete(s)); }
  emit(ev, test = () => true) { for (const o of this.o) for (const s of o.scripts) if (s.ev === ev && test(o, s)) this.fire(o, s); }
  async run(list, self) {
    for (const b of list || []) {
      if (this.dead) return; const A = this.api, a = b.a, id = a.o === 'self' ? self : a.o, n = +a.n || 0, to = a.to === 'self' ? self : a.to;
      switch (b.t) {
        case 'wait': await this.tween(a.s); break;
        case 'repeat': for (let i = 0; i < Math.min(9999, n) && !this.dead; i++) { await this.run(b.b, self); await this.tween(0); } break;
        case 'forever': while (!this.dead) { await this.run(b.b, self); await this.tween(0); } break;
        case 'ifscore': await this.run(A.score() >= n ? b.b : b.e, self); break;
        case 'ifnear': await this.run(A.dist(id, to) <= n ? b.b : b.e, self); break;
        case 'chance': await this.run(Math.random() * 100 < n ? b.b : b.e, self); break;
        case 'send': this.emit('signal', (o, s) => s.a.name === a.name); break;
        case 'score': A.addScore(n); break;
        case 'setscore': A.setScore(n); break;
        case 'quiz': await this.run(await A.quiz(a) ? b.b : b.e, self); break;
        case 'notice': A.notice(a.t); break;
        case 'sound': A.sound(a.s); break;
        case 'scene': A.scene(a.s); return;
        case 'say': A.say(id, a.t, +a.s || 0); await this.tween(a.s); break;
        default: { const f = A[b.t](id, a, to); if (f) await this.tween(b.t === 'jump' ? .7 : a.s, f); }
      }
    }
  }
}
