// 관절 움직임. 각도는 도(°), 앞으로 굽힘·들어 올림이 +. 발이 땅에 닿도록 골반 높이를 관절에서 거꾸로 계산한다.
const TAU = Math.PI * 2, D = Math.PI / 180, sin = Math.sin, cos = Math.cos, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const bell = (p, c, w) => { let d = Math.abs(((p % 1) + 1) % 1 - c); d = Math.min(d, 1 - d); return Math.exp(-(d * d) / (w * w)); }, ease = t => t * t * (3 - 2 * t);
// 한쪽 다리의 걷기/달리기 곡선. p=0 발뒤꿈치 닿기, .6 발끝 떼기
const leg = (p, r) => ({ hip: mix(9 + 23 * cos(p * TAU) - 4 * bell(p, .6, .1), 20 + 40 * cos((p + .06) * TAU), r), knee: mix(4 + 15 * bell(p, .13, .08) + 59 * bell(p, .73, .125), 14 + 30 * bell(p, .13, .1) + 92 * bell(p, .68, .15), r), foot: mix(-7 * bell(p, .06, .045) + 11 * bell(p, .43, .13) - 21 * bell(p, .62, .07) + 4 * bell(p, .9, .1), 12 * bell(p, .16, .12) - 30 * bell(p, .42, .1) - 10 * bell(p, .65, .12), r) });
function man(u, a, t, v, dt) {
  const A = {}, S = u.seed, set = (n, x = 0, y = 0, z = 0) => { A[n] = [x * D, y * D, z * D]; }, br = sin(t * 1.7 + S), sw = sin(t * .55 + S * 2), k = u.k; let y = 0, ry = 0, x0 = 0, air = 0, fast = 14;
  // 바탕: 숨쉬기, 무게 옮기기, 가끔 두리번거리기
  const look = clamp(sin(t * .31 + S * 5) * 2.4 - 1.5, 0, 1) * 24 - clamp(sin(t * .23 + S * 3) * 2.6 - 1.7, 0, 1) * 22;
  const arm = (q, f, out, elbow, tw = 0, w = 0) => { const s = q === 'L' ? -1 : 1; set('arm' + q, -f, s * tw, s * out); set('fore' + q, -elbow, 0, 0); set('hand' + q, w, 0, 0); };
  const legs = (q, h, kn, f = 0, out = 1.5) => { const s = q === 'L' ? -1 : 1; set('leg' + q, -h, 0, s * out); set('shin' + q, kn); set('foot' + q, -f, s * 5, -s * out); };
  set('pel', 0, 0, sw * 1.4); x0 = sw * .012; set('chest', br * .7, 0, -sw * 1.8); set('head', -br * .5 + 1, look, sw * .8);
  legs('L', 1 + sw * 1.2, 3 + Math.max(0, sw) * 5, 2, 2); legs('R', 1 - sw * 1.2, 3 + Math.max(0, -sw) * 5, 2, 2); arm('L', 1 + br * .8, 6 + br * .6, 13); arm('R', 1 + br * .8, 6 + br * .6, 14);
  if (a === 'walk' || a === 'run') {
    const run = a === 'run' ? 1 : clamp((v - 2) / 1.6, 0, 1), am = (v ? clamp(mix(v / 1.35, .8 + v / 12, run), .35, 1.25) : 1) * u.stride, sp = v || (run ? 3.4 : 1.3), len = mix(1.32 * clamp(am, .6, 1.2), 1.5 + sp * .26, run) * k / 1.18;
    u.gp = (u.gp + dt * clamp(sp / len, .3, 3)) % 1; const p = u.gp, L = leg(p, run), R = leg(p + .5, run), c = cos(p * TAU), c2 = cos(p * TAU * 2); fast = 30;
    legs('L', L.hip * am, L.knee * (.4 + .6 * am), L.foot * am, 1); legs('R', R.hip * am, R.knee * (.4 + .6 * am), R.foot * am, 1);
    const hang = sin(p * TAU); x0 = -hang * mix(.022, .01, run); set('pel', mix(2, 9, run), -c * mix(5, 8, run) * am, hang * mix(-3.4, -3, run) * am); set('chest', mix(1.5, 5, run) + c2 * mix(.8, 2, run), c * mix(9, 15, run) * am, hang * 2.4 * am); set('head', -mix(3, 11, run) - c2 * mix(.6, 1.6, run), -c * mix(3.5, 6, run) * am + look * .4 * (1 - run), hang * 1);
    const s1 = cos((p + .47) * TAU), s2 = cos((p - .03) * TAU); // 팔은 반대쪽 다리와 함께, 조금 늦게
    arm('L', mix(1 + 21 * s1, 2 + 40 * s1, run) * am, mix(5, 10, run), mix(17 + 13 * Math.max(0, s1), 88 + 14 * s1, run), run * -14, 4 * s1); arm('R', mix(1 + 21 * s2, 2 + 40 * s2, run) * am, mix(5, 10, run), mix(17 + 13 * Math.max(0, s2), 88 + 14 * s2, run), run * -14, 4 * s2);
    air = run * .055 * Math.max(0, -cos((p - .05) * TAU * 2)) * k;
  } else if (a === 'wave') {
    const w = sin(t * 8.5 + S), up = clamp(sin(t * .7 + S) * 3 + 2.4, .82, 1); A.armR = [-24 * D, 0, 78 * up * D]; A.foreR = [-14 * D, 0, (98 + w * 22) * up * D]; A.handR = [0, 0, sin(t * 8.5 + S - .9) * 16 * D]; set('chest', br * .7 - 1, 4, -4 - w * .8); set('head', -3, 8, 5 + w * 1.4); arm('L', 3, 7, 18);
  } else if (a === 'dance') {
    const b = t * 1.05, q = b * TAU, s = sin(q), dn = .5 - .5 * cos(q * 2), bar = (b / 4) % 2 < 1; x0 = s * .055; ry = sin(q / 4) * 22 * D; fast = 20;
    set('pel', 3, s * 9, s * 7); set('chest', 3 + dn * 3, -s * 13, -s * 9); set('head', dn * 7 - 3, s * 7, s * 5);
    legs('L', 14 + dn * 14 + Math.max(0, s) * 14, 26 + dn * 20 + Math.max(0, s) * 26, 12 + dn * 6 - Math.max(0, s) * 24, 6); legs('R', 14 + dn * 14 + Math.max(0, -s) * 14, 26 + dn * 20 + Math.max(0, -s) * 26, 12 + dn * 6 - Math.max(0, -s) * 24, 6);
    if (bar) { arm('L', 38 + s * 26, 26, 96 - s * 22, 0, dn * 14); arm('R', 38 - s * 26, 26, 96 + s * 22, 0, dn * 14); } else { A.armL = [-10 * D, 0, (-104 - s * 20) * D]; A.foreL = [-10 * D, 0, (-62 + s * 26) * D]; A.armR = [-10 * D, 0, (104 - s * 20) * D]; A.foreR = [-10 * D, 0, (62 + s * 26) * D]; }
  } else if (a === 'hop') {
    const c = (t / 1.05 + S) % 1, cr = c < .3 ? ease(c / .3) : c < .4 ? 1 - ease((c - .3) / .1) : c < .8 ? 0 : c < .9 ? ease((c - .8) / .1) * .8 : .8 * (1 - ease((c - .9) / .1)), f = c > .37 && c < .83 ? (c - .37) / .46 : 0; air = 4 * f * (1 - f) * .42 * k; const tuck = sin(f * Math.PI); fast = 40;
    for (const q of 'LR') { legs(q, 2 + cr * 62 + tuck * 24, 4 + cr * 84 + tuck * 42, cr * 24 - tuck * 34, 3); arm(q, c < .3 ? -cr * 48 : f ? 118 - 70 * f : cr * 30, 12 + tuck * 16, 18 + cr * 22 + tuck * 14); } set('pel', cr * 24); set('chest', cr * 12); set('head', -cr * 24 - tuck * 6);
  } else if (a === 'float') {
    const f = sin(t * 1.1 + S), g = sin(t * .83 + S * 2); y = (sin(t * 1.3 + S) * .5 + .5) * .3 + .12; set('pel', 9 + f * 4, 0, g * 5); set('chest', 3 - f * 3, g * 5, -g * 3); set('head', -10 + f * 3, g * 9, 0); legs('L', 12 + f * 9, 30 + g * 11, -24, 7); legs('R', -3 - f * 8, 20 - g * 9, -28, 7); arm('L', 12 + g * 9, 48 + f * 7, 26 + g * 8, 0, 8 * f); arm('R', 12 - g * 9, 48 + g * 7, 26 - f * 8, 0, 8 * g); return out(null);
  } else if (a === 'jump') {
    set('pel', 6); set('chest', 4); legs('L', 34, 48, -18, 3); legs('R', 6, 34, -24, 3); arm('L', 30, 24, 40); arm('R', -12, 26, 36); return out(null);
  } else if (a === 'spin') {
    ry = t * 1.9; const p = t * 1.9 / TAU * 4, l = q => bell(p + q, .25, .17); legs('L', 5 + l(0) * 22, 8 + l(0) * 40, 3 - l(0) * 16, 4); legs('R', 5 + l(.5) * 22, 8 + l(.5) * 40, 3 - l(.5) * 16, 4); set('chest', -2, 8, 3); set('head', -5, 14, 4); arm('L', 6, 72 + br * 4, 16, 0, -8); arm('R', 6, 78 - br * 4, 16, 0, -8);
  } else if (a === 'sit') {
    set('pel', -5); set('chest', 7 + br); set('head', br * -.5 - 1, look * 1.2); legs('L', 85, 82, 0, 5); legs('R', 84 + sw, 78 + sw * 3, 0, 5); if (u.J.skt) A.skt = [-83 * D, 0, 0]; arm('L', 27, 3, 46, 0, 14); arm('R', 26, 3, 45, 0, 14);
  } else if (a === 'clap') {
    const h = Math.abs(sin(t * 7.5 + S)); set('chest', 1 + h); set('head', -3 + h * 2, 0, sw * 3); for (const q of 'LR') { const s = q === 'L' ? -1 : 1; A['arm' + q] = [-40 * D, 0, s * (10 + h * 13) * D]; A['fore' + q] = [-62 * D, 0, -s * (50 - h * 17) * D]; A['hand' + q] = [-8 * D, 0, 0]; }
  } else if (a === 'talk') {
    const g = sin(t * 2.1 + S) * .6 + sin(t * 3.7 + S) * .4, h = sin(t * 1.6 + S * 2) * .6 + sin(t * 2.9) * .4; set('chest', 2 + g, h * 4, 0); set('head', g * 4 - 2, h * 9, h * 3); arm('L', 18 + g * 12, 9 + h * 4, 72 + h * 24, 0, g * 12); arm('R', 22 + h * 13, 9 - g * 4, 80 + g * 26, 0, h * 12);
  }
  return out(1);
  function f0() { return u.fresh ? 1 : 1 - Math.exp(-fast * dt); }
  function out(ground) {
    const bl = (t * .27 + S) % 1, b2 = bl < .035 ? sin(bl / .035 * Math.PI) : 0; A.lid = [b2 * 46 * D, 0, 0]; if (u.face) { u.face.set('blink', b2); const k = a === 'talk' ? 1 : 0, q = Math.max(0, sin(t * 11 + S) * .55 + sin(t * 6.3 + S * 2) * .45); u.face.set('aa', k * q * .8); u.face.set('oo', k * Math.max(0, sin(t * 4.7 + S)) * .5); u.face.set('smile', a === 'wave' || a === 'dance' || a === 'clap' || a === 'hop' ? .75 : a === 'none' || a === 'sit' ? .18 : 0); } if (u.J.skt) { const z = A.skt ? 1 : 0, c = u.J.skt.scale; A.skt ||= [0, 0, 0]; c.set(mix(c.x, 1 - .22 * z, f0()), 1, mix(c.z, 1 - .42 * z, f0())); } const f = u.fresh ? 1 : 1 - Math.exp(-fast * dt);
    if (u.skirt && a !== 'sit') for (const q of 'LR') { const l = A['leg' + q], m = u.skirt * D; if (-l[0] > m) { const c = -l[0] - m; l[0] = -m; A['shin' + q][0] = Math.max(0, A['shin' + q][0] - c * 1.4); } } // 치마는 보폭을 줄인다
    for (const q of 'LR') if (A['leg' + q]) { A['leg' + q][0] -= A.pel[0]; A['leg' + q][2] -= A.pel[2]; } // 다리는 골반이 기울어도 땅을 기준으로
    for (const n in A) { const p = u.J[n]; if (!p) continue; const r = p.rotation, q = n === 'lid' ? 1 : f; r.set(mix(r.x, A[n][0], q), mix(r.y, A[n][1], q), mix(r.z, A[n][2], q)); }
    const P = u.J.pel; if (P) { const g = ground ? low(u) : 0; P.position.x = mix(P.position.x, x0 * k, f); P.position.y = u.base - g + air; } return [y, ry];
  }
}
// 두 발 가운데 가장 낮은 곳의 높이 (골반이 제자리일 때 바닥 기준)
function low(u) {
  let m = 9; const J = u.J, pr = J.pel.rotation, k = u.k; for (const q of 'LR') { const a = J['leg' + q], s = J['shin' + q], f = J['foot' + q]; if (!s) return 0; const r1 = pr.x + a.rotation.x, r2 = r1 + s.rotation.x, r3 = r2 + (f?.rotation.x || 0), sd = q === 'L' ? -1 : 1, l1 = -s.position.y, l2 = f ? -f.position.y : 0, h = u.base + a.position.y * cos(pr.x) + sd * Math.abs(a.position.x) * sin(pr.z) - l1 * cos(r1) * cos(a.rotation.z) - l2 * cos(r2); if (!f) { m = Math.min(m, h - u.sole * cos(r2)); continue; } for (const z of [-.075, .15]) m = Math.min(m, h - (f.userData.h ?? .075 * k) * cos(r3) - z * k * sin(r3)); }
  return m;
}
// 네발짐승: 뒷발-앞발-뒷발-앞발 순서의 네 박자 걸음, 빠르면 두 박자 달음질
function quad(u, a, t, v, dt) {
  if (u.hopper && (a === 'walk' || a === 'run')) a = 'hop'; const J = u.J, S = u.seed, br = sin(t * 2 + S), f = u.fresh ? 1 : 1 - Math.exp(-16 * dt), R = (n, x = 0, y = 0, z = 0) => { const p = J[n]; if (p) p.rotation.set(mix(p.rotation.x, x * D, f), mix(p.rotation.y, y * D, f), mix(p.rotation.z, z * D, f)); }; let y = 0, ry = 0, pitch = 0;
  const go = a === 'walk' || a === 'run', fast = a === 'run' ? 1 : clamp((v - 1.8 * u.size) / (1.5 * u.size), 0, 1), dance = a === 'dance', sp = v || (fast ? 3 : 1) * u.size; if (go || dance) u.gp = (u.gp + dt * clamp(sp / (mix(1, 2, fast) * u.size), .4, 3.2)) % 1;
  for (const [n, o, o2] of [['hl', 0, 0], ['fl', .25, .5], ['hr', .5, .5], ['fr', .75, 0]]) {
    const p = u.gp + mix(o, o2, fast), on = go ? 1 : dance ? .7 : 0, sw = cos(p * TAU) * mix(17, 28, fast) * on, up = bell(p, .75, .15) * on;
    if (n[0] === 'f') { R(n, -sw - up * 8); R(n + '2', up * mix(52, 78, fast)); R(n + '3', up * 26 - (go ? sw * .25 : 0)); } else { R(n, -sw - up * 10); R(n + '2', up * mix(26, 44, fast)); R(n + '3', -up * mix(30, 48, fast)); R(n + '4', up * 24); }
  }
  const c2 = cos(u.gp * TAU * 2), gz = clamp(sin(t * .37 + S) * 3 - 1.4, 0, 1) * (a === 'none' && u.graze ? 1 : 0), lk = sin(t * .43 + S * 3) * sin(t * .19 + S);
  if (go) { R('neck', 3 + c2 * mix(3.5, 6, fast), 0, 0); R('head', -2 - c2 * 3, sin(u.gp * TAU) * 2); pitch = c2 * 1.2 * fast; y = fast * .05 * u.size * Math.max(0, c2); } else { R('neck', gz * u.graze + br * .8, lk * 12, 0); R('head', gz * 10 - br, lk * 14, sin(t * .3 + S) * 3); }
  const w = u.wag * (dance || a === 'wave' ? 2.2 : 1), q = t * (u.wag > 20 ? 9 : 1.6) + S; R('tail', sin(t * .7 + S) * 4, sin(q) * w, 0); R('tail2', sin(t * .9 + S) * 6, sin(q - .7) * w * 1.2, 0); R('tail3', 0, sin(q - 1.4) * w * 1.3, 0);
  const ear = bell(t * .21 + S, .3, .02) * 18; R('earL', 0, 0, ear); R('earR', 0, 0, -bell(t * .17 + S, .6, .02) * 18);
  if (a === 'wave' && J.fr) { R('fr', -62 - sin(t * 7) * 9); R('fr2', 40 + sin(t * 7) * 24); R('fr3', 20); R('head', -6, 8, 8); }
  if (a === 'hop' || dance) { const c = a === 'hop' ? (t * 1.3 + S) % 1 : 0, h = c > .25 && c < .8 ? (c - .25) / .55 : 0, cr = c < .25 ? sin(c / .25 * Math.PI) : 0; y = 4 * h * (1 - h) * .4 * Math.max(.6, u.size); if (a === 'hop') { for (const s of 'lr') { R('f' + s, -h * 26 + cr * 22); R('f' + s + '2', h ? 46 : 0); R('h' + s, h ? 30 - h * 50 : -cr * 20); R('h' + s + '2', cr * 26); R('h' + s + '3', -cr * 26); } y -= cr * .05 * u.size; } else { ry = sin(t * 3.2) * 14 * D; y = Math.abs(sin(t * 6.4)) * .05 * u.size; } }
  if (a === 'float') y = sin(t * 1.4 + S) * .16 + .2; if (a === 'spin') ry = t * 1.6; if (J.body) J.body.rotation.x = pitch * D; return [y, ry];
}
// 새와 두 발 공룡, 물고기
function bird(u, a, t, v, dt) {
  const J = u.J, S = u.seed, go = a === 'walk' || a === 'run', f = u.fresh ? 1 : 1 - Math.exp(-18 * dt), R = (n, x = 0, y = 0, z = 0) => { const p = J[n]; if (p) p.rotation.set(mix(p.rotation.x, x * D, f), mix(p.rotation.y, y * D, f), mix(p.rotation.z, z * D, f)); }, big = u.rig === 'rex'; let y = 0, ry = 0;
  if (go || a === 'dance') u.gp = (u.gp + dt * clamp((v || (big ? 1.7 : .5)) / (big ? 2.1 : .34), .5, 4)) % 1; const p = u.gp, on = go || a === 'dance' ? 1 : 0;
  for (const [q, o] of [['L', 0], ['R', .5]]) { const s = cos((p + o) * TAU) * 24 * on, up = bell(p + o, .74, .15) * on; R('leg' + q, -s - up * 14); R('shin' + q, up * 46); R('foot' + q, big ? -up * 40 : 0); R('toe' + q, big ? up * 30 + s * .4 : up * 30); R('wing' + q, 0, 0, (q === 'L' ? -1 : 1) * (a === 'wave' || a === 'dance' || a === 'hop' || a === 'float' ? 34 + 34 * sin(t * 17) : bell(t * .13 + S, .5, .02) * 40)); R('arm' + q, big ? sin(t * 2 + o * 6) * 8 : 0); }
  const c2 = cos(p * TAU * 2), pk = !go && a === 'none' && !big ? bell(t * .22 + S, .4, .05) * (1 + .25 * sin(t * 20)) : 0, lk = sin(t * .5 + S) * sin(t * .23 + S * 2);
  R('neck', pk * 62 + (go ? c2 * (big ? 3 : 13) : sin(t * 1.6 + S) * 1.5), lk * 16); R('head', pk * 18 - (go ? c2 * (big ? 2 : 11) : 0), big ? lk * 14 : Math.round(lk * 2) * 22); R('jaw', big ? clamp(sin(t * .8 + S) * 3 - 1.6, 0, 1) * 22 + 3 : 0);
  R('tail', sin(t + S) * 3, sin(p * TAU + t * (go ? 0 : .8)) * (big ? 7 : 3)); R('tail2', 0, sin(p * TAU + t * (go ? 0 : .8) - .8) * 10); if (J.body) R('body', go ? c2 * 1.5 : 0, 0, go ? sin(p * TAU) * (big ? 2 : 5) : 0);
  if (a === 'hop') y = Math.abs(sin(t * 5)) * .3 * u.size; if (a === 'dance') ry = sin(t * 3) * .4; if (a === 'float') y = sin(t * 2) * .16 + .2; if (a === 'spin') ry = t * 1.6; return [y, ry];
}
function fish(u, a, t) { const w = (a === 'walk' || a === 'run' ? 9 : 4.5) * t + u.seed, J = u.J, m = a === 'walk' || a === 'run' || a === 'dance' ? 1.5 : 1; for (const [n, o, k] of [['body', 1.2, 5], ['mid', .3, 10], ['tail', -.6, 20], ['fin', -1.4, 16]]) if (J[n]) J[n].rotation.y = sin(w + o) * k * m * D; for (const [q, s] of [['L', -1], ['R', 1]]) if (J['wing' + q]) J['wing' + q].rotation.z = s * (18 + 16 * sin(w * .7)) * D; return [a === 'float' || a === 'hop' ? sin(t * 2) * .14 + .16 : 0, a === 'spin' ? t * 1.6 : 0]; }
const plain = (u, a, t) => [a === 'float' ? sin(t * 2) * .18 + .18 : a === 'hop' ? Math.abs(sin(t * 4)) * .35 : a === 'dance' ? Math.abs(sin(t * 8)) * .08 : 0, a === 'spin' ? t * 1.6 : a === 'dance' ? sin(t * 4) * .3 : 0];
const RIG = { man, quad, bird, rex: bird, fish };
// v: 실제로 움직이는 빠르기(m/s, 0이면 제자리), idle: 가만히 있을 때 숨쉬기
export function pose(g, anim, t, v = 0, idle) {
  const u = g.userData.rig; if (!u) return plain(0, anim, t); const dt = u.t == null ? 0 : clamp(t - u.t, 0, .1); u.fresh = u.t == null; u.t = t; if (anim === 'none' && !idle) { u.t = null; for (const n in u.J) { u.J[n].rotation.set(0, 0, 0); u.J[n].position.copy(u.J[n].userData.at); } return [0, 0]; }
  return RIG[u.type](u, anim, t, v, dt);
}
export const rigged = g => !!g.userData.rig;
