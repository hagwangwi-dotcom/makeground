// 매끈하게 이어진 몸: 뼈대를 따라 단면을 이어 붙여 사람·동물·탈것의 몸을 만든다.
import * as THREE from 'three';
import { FACES, cards, rng } from './portrait.js';
const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const sides = f => [-1, 1].flatMap(f);
let id = 0; const ONE = [1, 1, 1], O = [0, 0, 0];
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export const nz = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = v => v * v * (3 - 2 * v), a = f(x - i), b = f(y - j), c = f(z - k), L = (p, q, t) => p + (q - p) * t; return L(L(L(h3(i, j, k), h3(i + 1, j, k), a), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), a), b), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), a), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), a), b), c); };
// 단면 [x, y, z, 반너비, 앞쪽 반두께, 뒤쪽 반두께]. 위로 이으면 b가 앞, 아래로 이으면 b가 뒤, +z로 이으면 b가 아래, -z로 이으면 b가 위.
// n 둘레 면, m 사이 고리, e 모서리(2 타원, 클수록 네모), end 끝의 둥근 정도, tp 위로 갈수록 좁게, bump 솟은 곳, wob 울퉁불퉁, col 정점 색, keep 남길 면
export function loftGeo(S, { n = 14, m = 3, e = 2, end = [1, 1], tp = 0, bump, wob, col, keep, angs, snap, fld } = {}) {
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
  if (bump || wob || fld) { const p = g.attributes.position, q = g.attributes.normal, c = p.count; for (let i = 0; i < c; i++) { let k = 0; const x = p.getX(i), y = p.getY(i), z = p.getZ(i); for (const [a, b, d, r, h] of bump || []) k += h * Math.exp(-((x - a) ** 2 + (y - b) ** 2 + (z - d) ** 2) / (r * r)); if (fld) for (const [y0, w, h, fq, ph = 0] of fld) { const e = Math.exp(-(((y - y0) / w) ** 2)); if (e > .02) k += h * e * (Math.sin(fq * y + 30 * z + 17 * x + ph) + .5 * Math.sin(fq * 1.7 * y - 24 * z + ph * 2)); } if (wob) k += (nz(x * wob[1] + 9, y * wob[1] + 9, z * wob[1] + 9) - .5) * wob[0]; p.setXYZ(i, x + q.getX(i) * k, y + q.getY(i) * k, z + q.getZ(i) * k); } smooth(g, w); }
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
const skull = (a, f, jaw, o = 0) => { let x = Math.sin(a) * Math.sin(f), y = Math.cos(f), z = Math.cos(a) * Math.sin(f); const dn = Math.max(0, -y); x *= (.385 + o) * (1 - jaw * dn ** 2.1) * (1 + .04 * G(y - .25, .4)); y *= .53 + o; z *= z > 0 ? .455 + o - .03 * G(y, .3) : (.475 + o) * (1 - .28 * dn); return [x, y, z, dn]; };
// 머리카락: 이마선 위로만 두께가 생기는 껍질에 가는 결을 넣는다. line: 둘레 각마다 이마선 높이
export function hairGeo({ line, vol = .07, jaw = .25, lift = 0, part = 0 }) {
  const U = 56, W = 30, P = [], uv = [], K = [], I = [], L = t => { const q = Math.abs(t) / Math.PI * (line.length - 1), i = Math.min(line.length - 2, Math.floor(q)), u = q - i; return line[i] + (line[i + 1] - line[i]) * (u * u * (3 - 2 * u)); };
  for (let i = 0; i <= W; i++) for (let j = 0; j <= U; j++) {
    const a = j / U * TAU - Math.PI, f = Math.PI * i / W * .86, b = skull(a, f, jaw), ln = L(a) + .018 * Math.sin(a * 23) + .012 * Math.sin(a * 41 + 2), t = clamp((b[1] - ln) / .15, -1, 1), sw = a * 1 + (1 - b[1]) * .9 * Math.sin(a - part), gr = Math.sin(sw * 46 + nz(b[0] * 5 + 9, b[1] * 5 + 9, b[2] * 5 + 9) * 9) * .5 + Math.sin(sw * 19 + b[1] * 6) * .5, o = t <= 0 ? t * .05 : Math.sqrt(1 - (1 - t) ** 2) * vol * (1 + gr * .12 + (nz(b[0] * 6 + 2, b[1] * 6 + 2, b[2] * 6 + 2) - .5) * .5) + lift * Math.max(0, b[1] - .2) * t - (part ? .03 * G(a - part, .12) * t * (b[1] > .2 ? 1 : 0) : 0);
    const l = Math.hypot(b[0], b[1], b[2]), k = 1 + o / l; P.push(b[0] * k, b[1] * k, b[2] * k); uv.push(j / U * 7, i / W * 1.2); const c = .6 + gr * .1; K.push(c, c, c);
  }
  for (let i = 0; i < W; i++) for (let j = 0; j < U; j++) { const a = i * (U + 1) + j, b = a + U + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); smooth(g, U + 1); return g;
}
// 두피의 한 점: a 둘레 각(0 앞), f 위에서 아래, o 띄우는 높이
const on = (a, f, o, jaw) => { const b = skull(a, f, jaw), l = Math.hypot(b[0], b[1], b[2]); return V(b[0], b[1], b[2]).multiplyScalar(1 + o / l); };
// tip(a): 끝나는 높이 각, long: 아래로 늘어지는 길이, sweep(a): 옆으로 흐르는 정도
export function hairDo({ seed = 1, jaw = .25, n = 30, rows = 5, from = .05, tip, long, sweep = () => 0, vol = .06, w = .15, puff = .04, back }) {
  const r = rng(seed), L = [];
  if (back) { const B = V(...back); for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) { const a = (i + r() * .8) / n * TAU - Math.PI, f = tip(a) - k * .24 - r() * .06; if (f < .1) continue; const p0 = on(a, f, .004, jaw), p = []; for (let t = 0; t < 8; t++) { const u = t / 7, q = p0.clone().lerp(B, u), m = Math.sqrt((q.x / .385) ** 2 + (q.y / .53) ** 2 + (q.z / (q.z > 0 ? .455 : .475)) ** 2); q.multiplyScalar((1 + (vol * Math.sin(Math.min(1, u * 1.6) * Math.PI / 2) + .008 * k + r() * .006) / .45) / Math.max(m, .2)); p.push(q); } L.push({ p, w: w * (.8 + r() * .5), u: .2 + r() * .6, uw: .4, k: .82 + r() * .36, taper: .5 }); } return cards(L); }
  for (let k = 0; k < rows; k++) for (let i = 0; i < n; i++) {
    const a0 = (i + (k & 1) * .5 + r() * .5) / n * TAU - Math.PI, f1 = tip(a0) - k * .16 * (long?.(a0) ? .3 : 1) - r() * .1, f0 = Math.max(.04, Math.min(from + k * .02, f1 - .45)), dr = sweep(a0), D = (long?.(a0) || 0) * (1 - k * .05 - r() * .06), p = [], of = vol + k * .011 + r() * .012, NP = D ? 12 : 8;
    for (let t = 0; t < NP; t++) { const u = t / (NP - 1), h = D ? Math.min(1, u * 2.1) : u, f = f0 + (f1 - f0) * h, a = a0 + dr * (h - 1) * .9 + (D ? 0 : (r() - .5) * .02), q = on(a, f, of * Math.sin(Math.min(1, .25 + h * 1.5) * Math.PI / 2) + puff * Math.max(0, Math.cos(f)) * (.55 + .45 * Math.sin(h * Math.PI)) + (D ? 0 : (r() < .25 ? .02 : 0) * u ** 3), jaw); if (D && u > .476) { const e = (u - .476) / .524; q.y -= D * e; const s = 1 + .05 * Math.sin(e * 2.6) - .1 * e * e; q.x *= s - .05 * e * e; q.z = (q.z + .05) * s - .05 - .015 * e; } p.push(q); }
    L.push({ p, root: .1, w: w * (.75 + r() * .5), u: .22 + r() * .56, uw: .44, k: .78 + r() * .4 + k * .03, taper: D ? .25 : .45 });
  }
  return cards(L);
}
export const strand = (c, rows, joint = 'head', n = 8) => loft(c, rows, { n, m: 3, end: [.6, .4], col: (x, y, z) => .72 + .4 * nz(x * 160, y * 16, z * 160) }, joint);
function headGeo({ jaw = .3, nose = 1, soft = 0 }) {
  const U = 52, W = 50, P = [], K = [], uv = [], I = [];
  for (let i = 0; i <= W; i++) for (let j = 0; j <= U; j++) {
    const u = j / U * TAU, a = u + Math.sin(u) * .52 + Math.PI, v = i / W, f = Math.PI * clamp(v - .088 * Math.sin((v - .6) * TAU) - .088 * .588 * (1 - 2 * 0), 0, 1); // 앞쪽을 촘촘하게
    let [x, y, z, dn] = skull(a, f, jaw); const fr = clamp(Math.cos(a) * Math.sin(f) * 1.6, 0, 1); if (z > 0) z += .04 * dn; // 뒤통수, 턱
    const ax = Math.abs(x); let d = 0;
    d += .1 * nose * G(x, .03 + .016 * clamp((.02 - y) * 5, 0, 1)) * clamp((.1 - y) / .2, 0, 1) * (y > -.125 ? 1 : G(y + .125, .022)); // 콧대
    d += .022 * nose * G(x, .036) * G(y + .104, .034) + .024 * nose * G(ax - .045, .02) * G(y + .112, .026); d -= .012 * G(ax - .022, .012) * G(y + .142, .01);
    d -= .042 * G(ax - .165, .085) * G(y - .035, .052); d += .017 * G(ax - .15, .1) * G(y - .125, .03) * (1 - soft); d += .016 * G(ax - .22, .08) * G(y + .1, .08);
    const mx = clamp(1 - (x / .112) ** 2, 0, 1), up = -.226 + .006 * G(x, .02) - .3 * x * x, md = -.246 + .25 * x * x; d += .017 * mx * G(y - up, .018) + .02 * mx * G(y + .27, .02) - .014 * G(x, .11) * G(y - md, .008) - .01 * G(y + .32, .025) * G(x, .1) + .022 * G(x, .09) * G(y + .4, .055) - .008 * G(x, .018) * G(y + .185, .025);
    z += d * fr; P.push(x, y, z); { const back = z < .04, u0 = back ? Math.sign(x || 1) * .43 : clamp(x, -.43, .43); uv.push((u0 + .45) / .9, (clamp(y, -.53, .53) + .55) / 1.1); }
    const s = 1 - .14 * fr * G(ax - .165, .08) * G(y - .05, .05) - .22 * G(ax - .024, .012) * G(y + .14, .009) * fr - .28 * clamp(-y * 2 - .78, 0, 1) - .08 * G(ax - .075, .015) * G(y + .13, .05) * fr; K.push(s, s * .995, s * .985);
  }
  for (let i = 0; i < W; i++) for (let j = 0; j < U; j++) { const a = i * (U + 1) + j, b = a + U + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); smooth(g, U + 1); return g;
}
const lidGeo = () => new THREE.SphereGeometry(.5, 18, 8, 0, TAU, 0, Math.PI / 2);
const HEADS = {}, shade = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).lerp(new THREE.Color('#8a2f20'), .12).getHexString();
// ---------- 사람: 골반, 허리, 목, 어깨·팔꿈치·손목, 고관절·무릎·발목이 따로 움직인다 ----------
export function person({ who = 'me', k = 1.18, skin = '#dfae8c', hair = '#2a1f19', top = 'cloth|*', inner = 'cloth|#e9e7e2', pants = 'cloth|#3d4658', shoe = 'gloss|#3a2f29', sole = 'matte|#24211f', hd = .215, iris = '#4a3322', wide = 1, fem = 0, short, bare, suit, style, extra, face = {}, stride = 1, skirt, neck, cuff, dress }) {
  FACES[who] = { lip: '#b5695f', ...face, skin, hair }; const S = 'skin|' + skin, HR = 'fur|' + hair, hy = .7, sy = 1.18, H = sy + .05 + hd * .52, r = hd / 2, w = .172 * wide * (1 - fem * .1), W = wide, b = suit ? 1.25 : 1, ey = H + hd * .035, ez = hd * .335, ex = hd * .165, lid = face.old ? -20 : -27;
  const j = { ...(skirt ? { skt: [0, .72, 0, 'pel'] } : {}), pel: [0, hy, 0], chest: [0, .86, 0, 'pel'], head: [0, sy + .045, -.005, 'chest'], lid: [0, ey, ez, 'head'] };
  for (const [d, q] of [[-1, 'L'], [1, 'R']]) Object.assign(j, { ['arm' + q]: [d * w, 1.115, 0, 'chest'], ['fore' + q]: [d * (w + .02), .87, 0, 'arm' + q], ['hand' + q]: [d * (w + .024), .655, 0, 'fore' + q], ['leg' + q]: [d * .084, .7, 0, 'pel'], ['shin' + q]: [d * .084, .385, 0, 'leg' + q], ['foot' + q]: [d * .084, .075, -.005, 'shin' + q] });
  const fold = (x, y, z) => .93 + .1 * nz(x * 26, y * 12, z * 26), cl = m => m.replace('cloth|', 'fold|'), M = { col: fold };
  const F = fem, sl = skirt ? .84 : 1, p = [
    loft(cl(pants), [[0, .605, -.004, .1 * W * sl, .066, .082], [0, .65, -.006, .146 * W * sl, .09, .112], [0, .7, -.005, .15 * W * sl, .094, .106], [0, .74, 0, .125 * W * sl, .076, .08], [0, .8, 0, .1 * W * sl, .06, .06]], { n: 22, e: 2.2, end: [.5, 0], ...M }, 'pel'),
    // 어깨가 넓고 허리가 들어간 몸통: 허리와 겨드랑이에 주름
    loft(cl(top), [...(dress ? [] : [[0, .688, -.003, .164 * W, .106, .122], [0, .735, -.002, .16 * W, .105, .115]]), [0, .8, 0, .15 * W * (1 - F * .06), .102, .102], [0, .875, .002, .142 * W * (1 - F * .12), .099, .092], [0, .95, .004, .151 * W * (1 - F * .08), .108, .096], [0, 1.03, .005, .166 * W * (1 - F * .07), .118 + F * .012, .104], [0, 1.085, .002, .167 * W * (1 - F * .07), .106, .104], [0, 1.125, -.003, .158 * W * (1 - F * .06), .088, .096], [0, 1.155, -.008, .118 * W, .072, .084], [0, 1.18, -.01, .08, .06, .068], [0, 1.198, -.012, .059, .051, .055]], { n: 28, e: 2.2, m: 3, end: [0, 0], ...M, fld: [[.72, .05, .0032, 95], [.87, .06, .0028, 75, 2]], wob: [.006, 14] }, 'chest'),
    loft(S, [[0, 1.12, -.016, .062, .05, .056], [0, 1.165, -.013, .047 - F * .007, .044, .05], [0, 1.21, -.007, .041 - F * .006, .041, .045], [0, 1.265, 0, .043 - F * .006, .046, .047]], { n: 18 }, 'chest'),
    ...(suit ? [['tor', top, [0, sy + .006, -.008], [.158, .15, .28], [78, 0, 0], 'chest']] : [loft(cl(neck || top), [[0, 1.186, -.0115, .066, .057, .061], [0, 1.198, -.012, .064, .056, .06], [0, 1.206, -.012, .058, .05, .054]], { n: 26, end: [0, 0], ...M }, 'chest')]),
    ...sides(d => {
      const q = d < 0 ? 'L' : 'R', x = d * .084, a = d * w, sk = suit ? 'cloth|#8f959c' : S, arm = [[a - d * .046, 1.118, -.003, .03 * b, .046 * b], [a - d * .018, 1.095, 0, .045 * b, .051 * b], [a + d * .006, 1.04, 0, .0465 * b, .051 * b], [a + d * .014, .97, 0, .0415 * b, .046 * b], [a + d * .019, .905, 0, .0385 * b, .0415 * b], [a + d * .02, .87, 0, .0375 * b, .04 * b]], thin = L => L.map(v => [...v.slice(0, 3), ...v.slice(3).map(t => t * (.8 - F * .08))]), fore = [[a + d * .02, .87, 0, .0375 * b, .04 * b], [a + d * .021, .835, .001, .0385 * b, .042 * b], [a + d * .023, .77, .001, .0355 * b, .038 * b], [a + d * .024, .71, .001, .0305 * b, .034 * b], [a + d * .024, .67, 0, .0295 * b, .033 * b]], hx = a + d * .024;
      const leg = [[x, .705, 0, .068 * sl, .08], [x, .63, 0, .0735 * sl, .088, .084], [x, .53, .003, .068 * sl, .08, .075], [x, .44, .004, .0585, .064, .064], [x, .385, .003, .0545, .057, .06]], shin = [[x, .385, .003, .0545, .057, .06], [x, .335, 0, .0535, .062, .054], [x, .27, -.004, .053, .066, .05], [x, .17, -.004, .049, .056, .049], [x, .1, -.001, .0505, .056, .055], [x, .06, .003, .0545, .06, .06]];
      const lg = L => bare ? L.map(v => [...v.slice(0, 3), ...v.slice(3).map(t => t * .76)]) : L, lm = bare ? S : cl(pants);
      return [
        loft(lm, lg(leg), { n: 18, m: 3, end: [.6, .9], ...(bare ? {} : { ...M, fld: [[.41, .05, .0016, 70], [.66, .05, .0022, 60, 1]] }) }, 'leg' + q), loft(lm, lg(shin), { n: 18, m: 4, end: [.9, 0], ...(bare ? {} : { ...M, fld: [[.35, .05, .0016, 75, 2], [.11, .05, .0036, 85]] }) }, 'shin' + q), ...(bare ? [] : [loft(cl(pants), [[x, .058, .003, .057, .0625, .0625], [x, .076, .002, .0565, .0615, .0615]], { n: 20, end: [0, 0], ...M }, 'shin' + q), loft(cl(pants), [[x + d * .066 * sl, .69, 0, .003, .004], [x + d * .0735 * sl, .62, 0, .003, .004], [x + d * .068 * sl, .53, 0, .003, .004], [x + d * .0585, .44, 0, .003, .004]], { n: 6, m: 3, ...M }, 'leg' + q)]),
        ...(bare ? [loft('cloth|#f2f1ee', [[x, .17, -.003, .041, .045, .04], [x, .09, 0, .036, .042, .042], [x, .06, .004, .037, .044, .05]], { n: 12, end: [0, 0] }, 'shin' + q)] : []),
        loft(shoe, [[x, .048, -.066, .031, .034, .04], [x, .05, -.036, .04, .036, .058], [x, .052, .008, .042, .038, .054], [x, .046, .052, .044, .032, .036], [x, .038, .1, .046, .024, .024], [x, .034, .132, .036, .02, .015]], { n: 16, e: 2.3, end: [.5, .6] }, 'foot' + q),
        loft(sole, [[x, .012, -.075, .032, .012], [x, .012, -.03, .04, .012], [x, .011, .03, .042, .011], [x, .012, .09, .048, .011], [x, .014, .138, .034, .01]], { n: 16, e: 2.2, end: [.5, .6] }, 'foot' + q),
        ...sides(t => [0, 1, 2].map(i => ['cap', 'matte|#ddd9d2', [x + t * .003, .1 - i * .012, .038 + i * .017], [.005, .034, .005], [0, 0, 90 + t * 14], 'foot' + q])),
        ...(short ? [loft(S, thin(arm), { n: 16, m: 4 }, 'arm' + q), loft(cl(top), [arm[0], arm[1], [a + d * .009, 1.04, 0, .05, .054], [a + d * .013, .955, 0, .053, .056]], { n: 20, m: 5, end: [.7, 0], ...M, fld: [[1.0, .05, .0026, 90]] }, 'arm' + q), loft(cl(top), [[a + d * .013, .952, 0, .0545, .0575], [a + d * .0125, .966, 0, .0545, .0575]], { n: 20, end: [0, 0], ...M }, 'arm' + q), loft(S, thin(fore), { n: 16, m: 4, end: [1, .5] }, 'fore' + q)] : [loft(cl(top), arm, { n: 20, m: 5, end: [.7, .9], ...M, fld: [[1.06, .035, .0022, 85], [.9, .04, .003, 120, 1]] }, 'arm' + q), loft(cl(top), fore, { n: 20, m: 5, end: [.9, 0], ...M, fld: [[.835, .035, .003, 120, 2], [.72, .035, .0022, 130]] }, 'fore' + q), loft(cl(suit ? sk : cuff || top), [[hx, .662, 0, .0325 * b, .036 * b], [hx, .675, 0, .034 * b, .0375 * b], [hx, .702, .001, .0345 * b, .0378 * b]], { n: 20, end: [0, 0], ...M }, 'fore' + q)]),
        ...(suit ? [] : [0, 1, 2, 3].map(i => ['cap', 'gloss|' + shade(skin, 1.12), [hx + d * (-.0085 - .001), .585 - [.052, .066, .071, .064][i] * .9, -.022 + i * .0172], [.004, .013, .0082], [0, 0, d * -30], 'hand' + q])),
        // 손바닥, 마디가 살짝 굽은 손가락 넷, 엄지
        loft(sk, [[hx, .682, 0, .0205 * b, .0235 * b], [hx, .645, .001, .018 * b, .028 * b], [hx - d * .002, .605, .003, .0165 * b, .035 * b], [hx - d * .004, .58, .004, .013 * b, .034 * b]], { n: 12, end: [.5, .7] }, 'hand' + q),
        ...[0, 1, 2, 3].map(i => { const z = -.022 + i * .0172, l = [.052, .066, .071, .064][i]; const f = suit ? b : .92 - F * .1; return loft(sk, [[hx - d * .004, .588, z, .0088 * f, .0086 * f], [hx - d * .005, .585 - l * .3, z, .0078 * f, .0076 * f], [hx - d * .007, .585 - l * .5, z, .0084 * f, .0082 * f], [hx - d * .012, .585 - l * .78, z, .0072 * f, .0072 * f], [hx - d * .018, .585 - l, z, .0056 * f, .006 * f]], { n: 8, m: 2 }, 'hand' + q); }),
        loft(sk, [[hx, .635, .022, .011 * b, .012 * b], [hx - d * .006, .605, .042, .0095 * b, .0095 * b], [hx - d * .012, .572, .048, .0075 * b, .0075 * b]], { n: 6, m: 2 }, 'hand' + q),
      ];
    }),
    ...(suit ? [] : [[HEADS[JSON.stringify([face.jaw, face.nose, face.soft])] ||= geo(() => headGeo(face)), 'face@' + who + '|*', [0, H, 0], [hd, hd, hd]],
      ...sides(d => [
        ['sph', 'eye|#ece7e1', [d * ex, ey, ez], [hd * .135, hd * .125, hd * .125]], ['sph', 'eye|#1c120c', [d * ex, ey, ez + hd * .0395], [hd * .07, hd * .072, hd * .052]], ['sph', 'eye|' + iris, [d * ex, ey, ez + hd * .043], [hd * .059, hd * .061, hd * .05]], ['sph', 'eye|#0b0908', [d * ex, ey, ez + hd * .057], [hd * .03, hd * .031, hd * .026]], ['sph', 'glow|#ffffff', [d * ex + hd * .013, ey + hd * .016, ez + hd * .066], [hd * .012, hd * .012, hd * .008]],
        [geo(lidGeo), S, [d * ex, ey, ez], [hd * .149, hd * .14, hd * .146], [lid, 0, 0], 'lid'], [geo(lidGeo), S, [d * ex, ey, ez], [hd * .146, hd * .136, hd * .138], [207, 0, 0], 'head'],
        [geo(() => new THREE.TorusGeometry(.5, fem ? .036 : .024, 5, 18, Math.PI).rotateX(Math.PI / 2)), 'matte|#2a1c17', [d * ex, ey, ez], [hd * .15, hd * .14, hd * .147], [lid, 0, 0], 'lid'],
        ...(fem && !face.old ? [0, 1, 2].map(i => ['con', 'matte|#1d1310', [d * (ex + hd * (.05 + i * .011)), ey + hd * (.034 - i * .009), ez + hd * (.054 - i * .008)], [hd * .009, hd * .034, hd * .007], [38, 0, d * -(38 + i * 14)], 'lid']) : []),
        loft(S, [[d * hd * .372, H - hd * .125, hd * .0, hd * .018, hd * .026], [d * hd * .392, H - hd * .07, -hd * .015, hd * .021, hd * .042], [d * hd * .405, H + hd * .01, -hd * .035, hd * .019, hd * .062], [d * hd * .42, H + hd * .075, -hd * .045, hd * .019, hd * .064], [d * hd * .405, H + hd * .118, -hd * .035, hd * .013, hd * .036]], { n: 10 }, 'head'),
        loft('skin|' + shade(skin, .72), [[d * hd * .404, H - hd * .055, -hd * .008, hd * .012, hd * .02], [d * hd * .417, H + hd * .012, -hd * .02, hd * .012, hd * .034], [d * hd * .43, H + hd * .07, -hd * .036, hd * .011, hd * .036]], { n: 8 }, 'head'), ['tor', S, [d * hd * .424, H + hd * .03, -hd * .036], [hd * .115, hd * .175, hd * .07], [0, d * 80, 0], 'head'],
      ])]),
    ...(style ? style(H, r, hd, HR) : []), ...(extra ? extra(H, sy, hy, S, hd) : [])];
  for (const q of p) q[5] ||= q[2][1] > sy + .03 ? 'head' : q[2][1] > .84 ? 'chest' : 'pel';
  const up = v => v.map(x => typeof x === 'number' ? x * k : x); for (const n in j) j[n] = up(j[n]);
  return { rig: 'man', ks: k, stride, skirt, j, p: p.map(([s, c, a, z, q, n]) => [s, c, up(a), up(z), q, n]) };
}

// 옷에 붙는 띠: 몸통 단면을 그대로 따라간다
export const belt = (c, y, W = 1, t = .006, h = .03, a = .158, b = .106) => loft(c, [[0, y - h / 2, 0, a * W + t, b + t, b + t], [0, y + h / 2, 0, a * W + t - .001, b + t - .001, b + t - .002]], { n: 30, e: 2.25, end: [0, 0] }, 'chest');
export const strap = (c, d, x = .1, w = .016) => loft(c, [[d * x * 1.25, .93, -.07, w, .006], [d * x * 1.55, .95, .04, w, .006], [d * x * 1.2, 1.0, .112, w, .006], [d * x, 1.1, .118, w, .006], [d * x * .92, 1.165, .06, w, .006], [d * x * .9, 1.175, -.02, w, .006], [d * x, 1.12, -.105, w, .006]], { n: 8, m: 5 }, 'chest');

// 셔츠 깃: 목을 두르는 띠에서 접혀 내려와 앞에서 뾰족해진다
const COLLAR = geo(() => { const P = [], K = [], UV = [], I = [], n = 34, m = 6; for (const s of [0, 1]) for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n * 2 - 1, a = u * 2.86 + Math.PI, t = j / m, e = Math.abs(u), pt = Math.max(0, (e - .72) / .28) ** 1.5, r0 = .055, rr = r0 + .03 * t + (t > .08 ? .004 : 0) + pt * .012 * t, y = 1.215 - t * (.034 + pt * .046) + Math.sin(Math.min(1, t * 6) * Math.PI) * .003 - (1 - Math.cos(a)) * 0 - Math.cos(a) * .008, o = s ? -.0035 : 0; P.push(Math.sin(a) * (rr + o) * 1.1 - Math.sign(u) * pt * .012 * t, y + o * .5, Math.cos(a) * (rr + o) * .98 - .012 + pt * t * .012); const k = .97 - (t > .86 ? .1 : 0); K.push(k, k, k); UV.push(u * .2, t * .06); } const w = m + 1, N = (n + 1) * w; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * w + j, b = a + w; I.push(a, a + 1, b, b, a + 1, b + 1, N + a, N + b, N + a + 1, N + b, N + b + 1, N + a + 1); } for (let i = 0; i < n; i++) { const a = i * w + m, b = a + w; I.push(a, N + a, b, b, N + a, N + b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); return g; });
export const collar = c => [COLLAR, c, O, ONE, 0, 'chest'];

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
