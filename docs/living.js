// 매끈하게 이어진 몸: 뼈대를 따라 단면을 이어 붙여 사람·동물·탈것의 몸을 만든다.
import * as THREE from 'three';
const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const sides = f => [-1, 1].flatMap(f);
let id = 0; const ONE = [1, 1, 1], O = [0, 0, 0];
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export const nz = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = v => v * v * (3 - 2 * v), a = f(x - i), b = f(y - j), c = f(z - k), L = (p, q, t) => p + (q - p) * t; return L(L(L(h3(i, j, k), h3(i + 1, j, k), a), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), a), b), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), a), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), a), b), c); };
// 단면 [x, y, z, 반너비, 앞쪽 반두께, 뒤쪽 반두께]. 위로 이으면 b가 앞, 아래로 이으면 b가 뒤, +z로 이으면 b가 아래, -z로 이으면 b가 위.
// n 둘레 면, m 사이 고리, e 모서리(2 타원, 클수록 네모), end 끝의 둥근 정도, tp 위로 갈수록 좁게, bump 솟은 곳, wob 울퉁불퉁, col 정점 색, keep 남길 면
export function loftGeo(S, { n = 14, m = 3, e = 2, end = [1, 1], tp = 0, bump, wob, col, keep, angs, snap } = {}) {
  if (angs) n = angs.length - 1;
  const R = [], row = r => [...r.slice(0, 5), r[5] ?? r[4]], A = S.map(row), N = A.length;
  const at = (i, t) => { const p = A[Math.max(0, i - 1)], a = A[i], b = A[i + 1], q = A[Math.min(N - 1, i + 2)]; return a.map((_, k) => .5 * (2 * a[k] + (b[k] - p[k]) * t + (2 * p[k] - 5 * a[k] + 4 * b[k] - q[k]) * t * t + (3 * a[k] - p[k] - 3 * b[k] + q[k]) * t * t * t)); };
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < m; j++) R.push(at(i, j / m)); R.push(A[N - 1]);
  const T = R.map((r, i) => { const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)]; return V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); });
  const rings = [], add = (r, t, k, o) => rings.push([V(r[0], r[1], r[2]).addScaledVector(t, o), t, Math.max(1e-4, r[3] * k), Math.max(1e-4, r[4] * k), Math.max(1e-4, r[5] * k)]);
  const cap = (r, t, s, q) => { const d = Math.min(r[3], (r[4] + r[5]) / 2) * q, L = q ? [0, .3, .6, .85] : [0, .97]; (s < 0 ? L : [...L].reverse()).forEach(a => add(r, t, q ? Math.sin(a * Math.PI / 2) : a, s * d * (q ? Math.cos(a * Math.PI / 2) : 1))); };
  cap(R[0], T[0], -1, end[0]); R.forEach((r, i) => add(r, T[i], 1, 0)); cap(R.at(-1), T.at(-1), 1, end[1]);
  const P = [], UV = [], w = n + 1, X = V(), U = V(), p2 = 2 / e, pw = v => Math.sign(v) * Math.abs(v) ** p2; let len = 0; const avg = R.reduce((a, r) => a + r[3] + r[4], 0) / R.length / 2;
  rings.forEach(([c, t, a, b, d], i) => { if (i) len += c.distanceTo(rings[i - 1][0]); X.set(1, 0, 0).addScaledVector(t, -t.x).normalize(); U.crossVectors(X, t); for (let j = 0; j <= n; j++) { const q = angs ? angs[j] : j / n * TAU, s = pw(Math.sin(q)), x = pw(Math.cos(q)) * a * (1 - tp * Math.max(0, -s)), y = s * (s > 0 ? b : d); P.push(c.x + X.x * x + U.x * y, c.y + X.y * x + U.y * y, c.z + X.z * x + U.z * y); UV.push(j / n * TAU * avg, len); } });
  let I = []; for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * w + j, b = a + w; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); smooth(g, w);
  if (bump || wob) { const p = g.attributes.position, q = g.attributes.normal, c = p.count; for (let i = 0; i < c; i++) { let k = 0; const x = p.getX(i), y = p.getY(i), z = p.getZ(i); for (const [a, b, d, r, h] of bump || []) k += h * Math.exp(-((x - a) ** 2 + (y - b) ** 2 + (z - d) ** 2) / (r * r)); if (wob) k += (nz(x * wob[1] + 9, y * wob[1] + 9, z * wob[1] + 9) - .5) * wob[0]; p.setXYZ(i, x + q.getX(i) * k, y + q.getY(i) * k, z + q.getZ(i) * k); } smooth(g, w); }
  if (snap) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = snap(p.getX(i), p.getY(i), p.getZ(i)); if (v) p.setXYZ(i, ...v); } }
  return finish(g, col, keep);
}
function smooth(g, w) { g.computeVertexNormals(); const q = g.attributes.normal; for (let i = 0; i < q.count; i += w) { const v = V(q.getX(i) + q.getX(i + w - 1), q.getY(i) + q.getY(i + w - 1), q.getZ(i) + q.getZ(i + w - 1)).normalize(); q.setXYZ(i, v.x, v.y, v.z); q.setXYZ(i + w - 1, v.x, v.y, v.z); } }
function finish(g, col, keep) {
  const p = g.attributes.position; if (col) { const K = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const c = col(p.getX(i), p.getY(i), p.getZ(i)); K.set(typeof c === 'number' ? [c, c, c] : c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(K, 3)); }
  if (keep) { const I = g.index.array, L = []; for (let i = 0; i < I.length; i += 3) { const c = k => (p.getComponent(I[i], k) + p.getComponent(I[i + 1], k) + p.getComponent(I[i + 2], k)) / 3; if (keep(c(0), c(1), c(2))) L.push(I[i], I[i + 1], I[i + 2]); } g.setIndex(L); } return g;
}
// 앞뒤로 이은 몸체 표면에서 높이와 위치로 점을 찾아, 창문처럼 가장자리가 곧은 조각을 만든다
export function surf(S, e, tp) {
  const N = S.length, at = z => { let i = 0; while (i < N - 2 && S[i + 1][2] < z) i++; const p = S[Math.max(0, i - 1)], a = S[i], b = S[i + 1], q = S[Math.min(N - 1, i + 2)], f = (k, t) => .5 * (2 * a[k] + (b[k] - p[k]) * t + (2 * p[k] - 5 * a[k] + 4 * b[k] - q[k]) * t * t + (3 * a[k] - p[k] - 3 * b[k] + q[k]) * t * t * t); let l = 0, h = 1; for (let n = 0; n < 24; n++) { const m = (l + h) / 2; f(2, m) < z ? l = m : h = m; } return [f(1, l), f(3, l), f(5, l)]; };
  const ang = (z, y) => { const [c, , h] = at(z), s = clamp((y - c) / h, 0, 1); return Math.asin(s ** (e / 2)); }, pt = (z, q) => { const [c, a, h] = at(z), s = Math.abs(Math.sin(q)) ** (2 / e), k = Math.cos(q); return V(Math.sign(k) * Math.abs(k) ** (2 / e) * a * (1 - tp * s), c + h * s, z); };
  return { ang, pt, patch: (f, nu, nv, off, flip) => geo(() => { const P = [], UV = [], I = [], w = nv + 1; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = pt(...f(i / nu, j / nv)); P.push(p.x, p.y, p.z); UV.push(j / nv, i / nu); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = a + w; flip ? I.push(a, b, a + 1, b, b + 1, a + 1) : I.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); const p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + q.getX(i) * off, p.getY(i) + q.getY(i) * off, p.getZ(i) + q.getZ(i) * off); return g; }) };
}
export const geo = f => ({ id: ++id, f });
export const loft = (mat, rows, o, joint, at = O, rot = 0) => [geo(() => loftGeo(rows, o)), mat, at, ONE, rot, joint];
// 한 몸을 두 재질로 나눈다 (얼룩, 흰 배)
export const two = (A, B, rows, o, mask, joint) => [loft(A, rows, { ...o, keep: (x, y, z) => !mask(x, y, z) }, joint), loft(B, rows, { ...o, keep: mask }, joint)];

// ---------- 얼굴 ----------
const st = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const G = (v, s) => Math.exp(-(v * v) / (s * s));
// 머리뼈 바탕: a 둘레 각(0 앞), f 위에서 아래
const skull = (a, f, jaw, o = 0) => { let x = Math.sin(a) * Math.sin(f), y = Math.cos(f), z = Math.cos(a) * Math.sin(f); const dn = Math.max(0, -y); x *= (.385 + o) * (1 - jaw * dn ** 1.7) * (1 + .04 * G(y - .25, .4)); y *= .53 + o; z *= z > 0 ? .455 + o - .03 * G(y, .3) : (.475 + o) * (1 - .28 * dn); return [x, y, z, dn]; };
// 머리카락: 이마선 위로만 두께가 생기는 껍질에 가는 결을 넣는다. line: 둘레 각마다 이마선 높이
export function hairGeo({ line, vol = .07, jaw = .25, lift = 0, part = 0 }) {
  const U = 72, W = 38, P = [], uv = [], K = [], I = [], L = t => { const q = Math.abs(t) / Math.PI * (line.length - 1), i = Math.min(line.length - 2, Math.floor(q)), u = q - i; return line[i] + (line[i + 1] - line[i]) * (u * u * (3 - 2 * u)); };
  for (let i = 0; i <= W; i++) for (let j = 0; j <= U; j++) {
    const a = j / U * TAU - Math.PI, f = Math.PI * i / W * .86, b = skull(a, f, jaw), ln = L(a) + .018 * Math.sin(a * 23) + .012 * Math.sin(a * 41 + 2), t = clamp((b[1] - ln) / .15, -1, 1), sw = a * 1 + (1 - b[1]) * .9 * Math.sin(a - part), gr = Math.sin(sw * 46 + nz(b[0] * 5 + 9, b[1] * 5 + 9, b[2] * 5 + 9) * 9) * .5 + Math.sin(sw * 19 + b[1] * 6) * .5, o = t <= 0 ? t * .05 : Math.sqrt(1 - (1 - t) ** 2) * vol * (1 + gr * .12 + (nz(b[0] * 6 + 2, b[1] * 6 + 2, b[2] * 6 + 2) - .5) * .5) + lift * Math.max(0, b[1] - .2) * t - (part ? .03 * G(a - part, .12) * t * (b[1] > .2 ? 1 : 0) : 0);
    const l = Math.hypot(b[0], b[1], b[2]), k = 1 + o / l; P.push(b[0] * k, b[1] * k, b[2] * k); uv.push(j / U * 2, i / W); const c = .82 + gr * .2 - (1 - Math.max(0, t)) * .12; K.push(c, c, c);
  }
  for (let i = 0; i < W; i++) for (let j = 0; j < U; j++) { const a = i * (U + 1) + j, b = a + U + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); smooth(g, U + 1); return g;
}
export const strand = (c, rows, joint = 'head', n = 8) => loft(c, rows, { n, m: 3, end: [.6, .4], col: (x, y, z) => .72 + .4 * nz(x * 160, y * 16, z * 160) }, joint);
function headGeo({ jaw = .3, nose = 1, lip = '#b5796b', soft = 0, wide = 1 }, skin) {
  const U = 60, W = 60, sc = new THREE.Color(skin), P = [], K = [], uv = [], lc = new THREE.Color(lip), I = [];
  for (let i = 0; i <= W; i++) for (let j = 0; j <= U; j++) {
    const u = j / U * TAU, a = u + Math.sin(u) * .52 + Math.PI, v = i / W, f = Math.PI * clamp(v - .088 * Math.sin((v - .6) * TAU) - .088 * .588 * (1 - 2 * 0), 0, 1); // 앞쪽을 촘촘하게
    let [x, y, z, dn] = skull(a, f, jaw); const fr = clamp(Math.cos(a) * Math.sin(f) * 1.6, 0, 1); if (z > 0) z += .04 * dn; // 뒤통수, 턱
    const ax = Math.abs(x); let d = 0;
    d += .1 * nose * G(x, .038 + .02 * clamp((.02 - y) * 5, 0, 1)) * clamp((.1 - y) / .2, 0, 1) * (y > -.125 ? 1 : G(y + .125, .022)); // 콧대
    d += .03 * nose * G(ax - .047, .024) * G(y + .112, .026); d -= .012 * G(ax - .022, .012) * G(y + .142, .01);
    d -= .042 * G(ax - .165, .085) * G(y - .035, .052); d += .017 * G(ax - .15, .1) * G(y - .125, .03) * (1 - soft); d += .016 * G(ax - .22, .08) * G(y + .1, .08);
    const mx = clamp(1 - (x / .112) ** 2, 0, 1), up = -.226 + .006 * G(x, .02) - .3 * x * x, md = -.246 + .25 * x * x; d += .017 * mx * G(y - up, .018) + .02 * mx * G(y + .27, .02) - .014 * G(x, .11) * G(y - md, .008) - .01 * G(y + .32, .025) * G(x, .1) + .022 * G(x, .09) * G(y + .4, .055) - .008 * G(x, .018) * G(y + .185, .025);
    z += d * fr; P.push(x, y, z); uv.push(j / U, i / W);
    const l = st(mx, .02, .3) * (y > md ? st(y - up, .02, .004) : st(-y - .27, .024 * mx + .001, .002)) * (z > .25 ? 1 : 0) * .55, b = fr * G(ax - .22, .09) * G(y + .1, .09), s = 1 - .2 * fr * G(ax - .165, .08) * G(y - .05, .05) - .32 * G(ax - .022, .011) * G(y + .14, .009) * fr - .5 * G(x, .115) * G(y - md, .005) * fr - .3 * clamp(-y * 2 - .72, 0, 1) - .1 * G(ax - .075, .015) * G(y + .13, .05) * fr;
    K.push([1, 1, 1].map((_, k) => (s + b * [.07, -.07, -.07][k]) * (1 - l) + l * [lc.r / sc.r, lc.g / sc.g, lc.b / sc.b][k]));
  }
  for (let i = 0; i < W; i++) for (let j = 0; j < U; j++) { const a = i * (U + 1) + j, b = a + U + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K.flat(), 3)); g.setIndex(I); smooth(g, U + 1); return g;
}
const lidGeo = () => new THREE.SphereGeometry(.5, 18, 8, 0, TAU, 0, Math.PI / 2);
const HEADS = {};
// ---------- 사람: 골반, 허리, 목, 어깨·팔꿈치·손목, 고관절·무릎·발목이 따로 움직인다 ----------
export function person({ k = 1.18, skin = '#dfae8c', hair = '#2a1f19', top = 'cloth|*', inner = 'cloth|#e9e7e2', pants = 'cloth|#3d4658', shoe = 'gloss|#3a2f29', sole = 'matte|#24211f', hd = .215, iris = '#4a3322', wide = 1, fem = 0, short, bare, suit, style, extra, face = {}, stride = 1, skirt }) {
  const S = 'skin|' + skin, HR = 'fur|' + hair, hy = .7, sy = 1.18, H = sy + .05 + hd * .52, r = hd / 2, w = .172 * wide * (1 - fem * .1), W = wide, b = suit ? 1.25 : 1, ey = H + hd * .035, ez = hd * .335, ex = hd * .165;
  const j = { pel: [0, hy, 0], chest: [0, .86, 0, 'pel'], head: [0, sy + .045, -.005, 'chest'], lid: [0, ey, ez, 'head'] };
  for (const [d, q] of [[-1, 'L'], [1, 'R']]) Object.assign(j, { ['arm' + q]: [d * w, 1.115, 0, 'chest'], ['fore' + q]: [d * (w + .02), .87, 0, 'arm' + q], ['hand' + q]: [d * (w + .024), .655, 0, 'fore' + q], ['leg' + q]: [d * .084, .7, 0, 'pel'], ['shin' + q]: [d * .084, .385, 0, 'leg' + q], ['foot' + q]: [d * .084, .075, -.005, 'shin' + q] });
  const fold = (x, y, z) => .93 + .1 * nz(x * 26, y * 12, z * 26), cl = m => m.replace('cloth|', 'fold|'), M = { col: fold };
  const p = [
    loft(cl(pants), [[0, .61, -.004, .1 * W, .07, .085], [0, .655, -.004, .15 * W, .094, .112], [0, .7, -.003, .156 * W, .098, .11], [0, .74, 0, .128 * W, .076, .08], [0, .8, 0, .1 * W, .06, .06]], { n: 22, e: 2.3, end: [.5, 0], ...M }, 'pel'),
    loft(cl(top), [[0, .69, -.002, .17 * W, .112, .126], [0, .78, 0, .161 * W, .108, .112], [0, .88, .002, (.153 - fem * .014) * W, .103, .094], [0, .98, .003, (.165 - fem * .008) * W, .112 + fem * .008, .1], [0, 1.06, .003, .18 * W * (1 - fem * .06), .115 + fem * .006, .108], [0, 1.115, 0, .176 * W * (1 - fem * .08), .1, .104], [0, 1.155, -.004, .135 * W, .078, .088], [0, 1.18, -.008, .088, .062, .072], [0, 1.2, -.01, .062, .054, .058]], { n: 24, e: 2.25, m: 3, end: [0, 0], ...M, wob: [.008, 14] }, 'chest'),
    loft(S, [[0, 1.13, -.01, .054, .05, .054], [0, 1.195, -.006, .043, .042, .046], [0, 1.26, .002, .044, .046, .048]], { n: 14 }, 'chest'),
    ['tor', suit ? top : inner, [0, sy + .006, -.008], suit ? [.158, .15, .28] : [.128, .126, .14], [78, 0, 0], 'chest'],
    ...sides(d => {
      const q = d < 0 ? 'L' : 'R', x = d * .084, a = d * w, sk = suit ? 'cloth|#8f959c' : S, arm = [[a - d * .022, 1.118, -.002, .042 * b, .05 * b], [a - d * .002, 1.085, 0, .049 * b, .054 * b], [a + d * .012, 1, 0, .044 * b, .049 * b], [a + d * .019, .91, 0, .04 * b, .043 * b], [a + d * .02, .87, 0, .038 * b, .041 * b]], thin = L => L.map(v => [...v.slice(0, 3), ...v.slice(3).map(t => t * .8)]), fore = [[a + d * .02, .87, 0, .038 * b, .04 * b], [a + d * .022, .81, .001, .04 * b, .042 * b], [a + d * .024, .73, .001, .034 * b, .036 * b], [a + d * .024, .672, 0, .031 * b, .034 * b]], hx = a + d * .024;
      const leg = [[x, .71, 0, .076, .084], [x, .62, 0, .08, .09, .084], [x, .5, .002, .069, .077, .073], [x, .42, .003, .06, .063, .065], [x, .385, .003, .057, .058, .062]], shin = [[x, .385, .003, .056, .057, .061], [x, .31, -.004, .055, .068, .052], [x, .2, -.004, .05, .058, .049], [x, .1, -.002, .052, .057, .055], [x, .062, 0, .055, .06, .058]];
      const lg = L => bare ? L.map(v => [...v.slice(0, 3), ...v.slice(3).map(t => t * .76)]) : L, lm = bare ? S : cl(pants);
      return [
        loft(lm, lg(leg), { n: 14, m: 3, end: [.6, .9], ...(bare ? {} : M) }, 'leg' + q), loft(lm, lg(shin), { n: 14, m: 3, end: [.9, 0], ...(bare ? {} : { ...M, wob: [.006, 22] }) }, 'shin' + q),
        ...(bare ? [loft('cloth|#f2f1ee', [[x, .17, -.003, .041, .045, .04], [x, .09, 0, .036, .042, .042], [x, .06, .004, .037, .044, .05]], { n: 12, end: [0, 0] }, 'shin' + q)] : []),
        loft(shoe, [[x, .048, -.066, .031, .034, .04], [x, .05, -.036, .04, .036, .058], [x, .052, .008, .042, .038, .054], [x, .046, .052, .044, .032, .036], [x, .038, .1, .046, .024, .024], [x, .034, .132, .036, .02, .015]], { n: 16, e: 2.3, end: [.5, .6] }, 'foot' + q),
        loft(sole, [[x, .012, -.075, .032, .012], [x, .012, -.03, .04, .012], [x, .011, .03, .042, .011], [x, .012, .09, .048, .011], [x, .014, .138, .034, .01]], { n: 16, e: 2.2, end: [.5, .6] }, 'foot' + q),
        ...sides(t => [0, 1, 2].map(i => ['cap', 'matte|#ddd9d2', [x + t * .003, .1 - i * .012, .038 + i * .017], [.005, .034, .005], [0, 0, 90 + t * 14], 'foot' + q])),
        ...(short ? [loft(S, thin(arm), { n: 12 }, 'arm' + q), loft(cl(top), [arm[0], arm[1], [a + d * .014, 1.02, 0, .055, .058], [a + d * .016, .965, 0, .056, .058]], { n: 14, end: [.7, 0], ...M }, 'arm' + q), loft(S, thin(fore), { n: 12, end: [1, .5] }, 'fore' + q)] : [loft(cl(top), arm, { n: 12, m: 3, end: [.7, .9], ...M, wob: [.006, 20] }, 'arm' + q), loft(cl(top), fore, { n: 12, m: 3, end: [.9, 0], ...M, wob: [.007, 24] }, 'fore' + q), ['cyl', suit ? sk : inner, [hx, .667, 0], [.057 * b, .02, .062 * b], 0, 'fore' + q]]),
        // 손바닥, 마디가 살짝 굽은 손가락 넷, 엄지
        loft(sk, [[hx, .68, 0, .017 * b, .02 * b], [hx, .645, .001, .018 * b, .028 * b], [hx - d * .002, .605, .003, .0165 * b, .035 * b], [hx - d * .004, .58, .004, .013 * b, .034 * b]], { n: 12, end: [.5, .7] }, 'hand' + q),
        ...[0, 1, 2, 3].map(i => { const z = -.022 + i * .0172, l = [.052, .066, .071, .064][i]; return loft(sk, [[hx - d * .004, .585, z, .0088 * b, .0084 * b], [hx - d * .007, .585 - l * .5, z, .0082 * b, .008 * b], [hx - d * .017, .585 - l, z, .0065 * b, .0066 * b]], { n: 6, m: 2 }, 'hand' + q); }),
        loft(sk, [[hx, .635, .022, .011 * b, .012 * b], [hx - d * .006, .605, .042, .0095 * b, .0095 * b], [hx - d * .012, .572, .048, .0075 * b, .0075 * b]], { n: 6, m: 2 }, 'hand' + q),
      ];
    }),
    ...(suit ? [] : [[HEADS[skin + JSON.stringify(face)] ||= geo(() => headGeo(face, skin)), 'face|' + skin, [0, H, 0], [hd, hd, hd]],
      ...sides(d => [
        ['sph', 'eye|#ece7e1', [d * ex, ey, ez], [hd * .135, hd * .125, hd * .125]], ['sph', 'eye|' + iris, [d * ex, ey, ez + hd * .042], [hd * .062, hd * .064, hd * .05]], ['sph', 'eye|#0b0908', [d * ex, ey, ez + hd * .057], [hd * .03, hd * .031, hd * .026]], ['sph', 'glow|#ffffff', [d * ex + hd * .013, ey + hd * .016, ez + hd * .066], [hd * .012, hd * .012, hd * .008]],
        [geo(lidGeo), S, [d * ex, ey, ez], [hd * .149, hd * .14, hd * .146], [-20, 0, 0], 'lid'], [geo(lidGeo), S, [d * ex, ey, ez], [hd * .146, hd * .136, hd * .138], [207, 0, 0], 'head'],
        [geo(() => new THREE.TorusGeometry(.5, .022, 5, 18, Math.PI).rotateX(Math.PI / 2)), 'matte|#2a1c17', [d * ex, ey, ez], [hd * .15, hd * .14, hd * .147], [-20, 0, 0], 'lid'],
        loft(HR, [[d * hd * .075, ey + hd * .1, hd * .432, hd * .012, hd * .014], [d * hd * .165, ey + hd * .128, hd * .42, hd * .014, hd * .015], [d * hd * .26, ey + hd * .1, hd * .345, hd * .007, hd * .008]].map(v => fem ? [v[0], v[1] + hd * .01, v[2], v[3] * .7, v[4] * .6] : v), { n: 6, end: [.4, .4] }, 'head'),
        loft(S, [[d * hd * .375, H - hd * .1, -hd * .01, hd * .02, hd * .03], [d * hd * .4, H - hd * .02, -hd * .035, hd * .024, hd * .055], [d * hd * .415, H + hd * .055, -hd * .05, hd * .02, hd * .06], [d * hd * .395, H + hd * .1, -hd * .035, hd * .014, hd * .035]], { n: 9 }, 'head')]),
    ]),
    ...(style ? style(H, r, hd, HR) : []), ...(extra ? extra(H, sy, hy, S, hd) : [])];
  for (const q of p) q[5] ||= q[2][1] > sy + .03 ? 'head' : q[2][1] > .84 ? 'chest' : 'pel';
  const up = v => v.map(x => typeof x === 'number' ? x * k : x); for (const n in j) j[n] = up(j[n]);
  return { rig: 'man', ks: k, stride, skirt, j, p: p.map(([s, c, a, z, q, n]) => [s, c, up(a), up(z), q, n]) };
}

// 옷에 붙는 띠: 몸통 단면을 그대로 따라간다
export const belt = (c, y, W = 1, t = .006, h = .03, a = .158, b = .106) => loft(c, [[0, y - h / 2, 0, a * W + t, b + t, b + t], [0, y + h / 2, 0, a * W + t - .001, b + t - .001, b + t - .002]], { n: 30, e: 2.25, end: [0, 0] }, 'chest');
export const strap = (c, d, x = .1, w = .016) => loft(c, [[d * x * 1.25, .93, -.07, w, .006], [d * x * 1.55, .95, .04, w, .006], [d * x * 1.2, 1.0, .112, w, .006], [d * x, 1.1, .118, w, .006], [d * x * .92, 1.165, .06, w, .006], [d * x * .9, 1.175, -.02, w, .006], [d * x, 1.12, -.105, w, .006]], { n: 8, m: 5 }, 'chest');

// ---------- 네발짐승 ----------
// legs: [이름, x, z, [단면 마디들], 발]. 앞다리는 어깨-앞무릎-발목, 뒷다리는 엉덩이-무릎-뒤꿈치
export function beast({ body, joints, parts, rig = 'quad', k = 1, ...x }) { const up = v => v.map(q => typeof q === 'number' ? q * k : q), j = {}; for (const n in joints) j[n] = up(joints[n]); return { rig, ks: k, j, p: [...body, ...parts].map(([s, c, a, z, q, n]) => [s, c, up(a), up(z), q, n]), ...x }; }
export function legs({ x, f, h, fy, hy, c, foot, s = 1, hoof, n = 12, sock }) { // f, h: 앞/뒤 다리의 z, fy/hy: 붙는 높이, s: 굵기
  const J = {}, P = [], part = (rows, o, name) => P.push(...(sock ? two(c, sock[0], rows, o, (a, b) => b < sock[1], name) : [loft(c, rows, o, name)]));
  for (const [d, q] of [[-1, 'l'], [1, 'r']]) {
    const a = d * x, k1 = fy * .47, w1 = 'f' + q, w2 = 'h' + q; // 앞무릎 높이
    J[w1] = [a, fy, f]; J[w1 + '2'] = [a, k1, f + .01 * s, w1]; J[w1 + '3'] = [a, fy * .13, f, w1 + '2'];
    part([[a * .93, fy * 1.14, f - .02 * s, .06 * s, .11 * s, .1 * s], [a, fy * .9, f, .062 * s, .085 * s, .075 * s], [a, fy * .66, f, .042 * s, .052 * s, .048 * s], [a, k1, f + .01 * s, .033 * s, .035 * s, .036 * s]], { n, m: 4 }, w1);
    part([[a, k1, f + .01 * s, .033 * s, .035 * s, .037 * s], [a, fy * .3, f + .004 * s, .025 * s, .028 * s, .027 * s], [a, fy * .13, f, .028 * s, .032 * s, .03 * s]], { n, m: 3 }, w1 + '2');
    const st = hy * .56, hk = hy * .3; // 무릎, 뒤꿈치
    J[w2] = [a, hy, h]; J[w2 + '2'] = [a, st, h + .06 * s, w2]; J[w2 + '3'] = [a, hk, h - .07 * s, w2 + '2']; J[w2 + '4'] = [a, hy * .12, h - .035 * s, w2 + '3'];
    part([[a * .9, hy * 1.12, h - .02 * s, .07 * s, .13 * s, .12 * s], [a, hy * .86, h, .072 * s, .125 * s, .1 * s], [a, hy * .68, h + .035 * s, .054 * s, .085 * s, .06 * s], [a, st, h + .06 * s, .042 * s, .052 * s, .042 * s]], { n, m: 4 }, w2);
    part([[a, st, h + .06 * s, .042 * s, .052 * s, .043 * s], [a, hy * .43, h - .01 * s, .031 * s, .042 * s, .034 * s], [a, hk, h - .07 * s, .025 * s, .032 * s, .028 * s]], { n, m: 3 }, w2 + '2');
    part([[a, hk, h - .07 * s, .026 * s, .034 * s, .028 * s], [a, hy * .2, h - .05 * s, .023 * s, .027 * s, .026 * s], [a, hy * .12, h - .035 * s, .027 * s, .031 * s, .03 * s]], { n, m: 3 }, w2 + '3');
    for (const [z, y, n1, n2] of [[f, fy * .13, w1 + '2', w1 + '3'], [h - .035 * s, hy * .12, w2 + '3', w2 + '4']]) {
      if (hoof) P.push(loft(c, [[a, y * 1.05, z, .028 * s, .032 * s], [a, y * .8, z + .012 * s, .035 * s, .036 * s]], { n: 10 }, n2), loft(hoof, [[a, y * .74, z + .012 * s, .037 * s, .036 * s, .038 * s], [a, .004, z + .028 * s, .046 * s, .044 * s, .056 * s]], { n: 14, end: [0, 0] }, n2));
      else P.push(loft(foot, [[a, y * .95, z - .018 * s, .03 * s, .03 * s, .03 * s], [a, .032 * s, z + .008 * s, .042 * s, .032 * s, .036 * s], [a, .027 * s, z + .05 * s, .043 * s, .027 * s, .026 * s]], { n: 12, end: [.6, .7] }, n2), ...[-1.5, -.5, .5, 1.5].map(t => loft(foot, [[a + t * .021 * s, .025 * s, z + .04 * s, .013 * s, .02 * s], [a + t * .023 * s, .017 * s, z + (.082 - Math.abs(t) * .009) * s, .0125 * s, .014 * s]], { n: 6, m: 2 }, n2)));
    }
  }
  return { J, P };
}
// 옆으로 눈이 난 동물의 눈: 흰자 대신 어두운 눈동자와 눈꺼풀
export const eye = (x, y, z, s, c, lid, yaw = 40, j = 'head', slit) => sides(d => { const a = yaw / 57.3, q = t => [d * (x + Math.sin(a) * t), y, z + Math.cos(a) * t]; return [['sph', 'matte|#1b1411', q(-.1 * s), [s * 1.12, s * 1.02, s * 1.06], [0, d * yaw, 0], j], ['sph', 'eye|' + c, q(.05 * s), [s * .92, s * .9, s], [0, d * yaw, 0], j], ['sph', 'eye|#070505', q(.4 * s), [s * (slit ? .16 : .44), s * (slit ? .6 : .46), s * .34], [0, d * yaw, 0], j], ['sph', 'glow|#ffffff', [q(.56 * s)[0] - d * .08 * s, y + s * .2, q(.54 * s)[2]], [s * .15, s * .15, s * .08], [0, d * yaw, 0], j], [geo(lidGeo), lid, q(0), [s * 1.3, s * 1.22, s * 1.24], [-52, d * yaw, 0], j]]; });
