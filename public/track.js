// 직접 만드는 코스: 점 목록 → 부드러운 곡선 → 레일·받침대·탈것. 롤러코스터, 워터슬라이드, 꼬마기차가 함께 쓴다.
import * as THREE from 'three';
import { W, run, forces } from './physics.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), r2 = v => Math.round(v * 100) / 100;
export const LIMIT = { n: 10000, r: 2400, lo: { coaster: .8, slide: .35, train: .15, route: .05 }, hi: { coaster: 200, slide: 100, train: 30, route: 5000 } };
export const DEF = {
  coaster: { closed: true, pts: [[-13,1,7],[-7.5,1,7],[-2,1.1,7],[3.74,3.06,7.28],[7.22,5.88,6.26],[13.24,8.83,6.35],[16.43,9.46,4.13],[18.02,9.12,-0.12],[16.14,9.32,-3.71],[12.95,8.44,-6.49],[7.49,4.73,-7.44],[2.49,2.22,-7.44],[-1.84,2.39,-8.21],[-6.8,3.9,-7.8],[-11.2,4.6,-7.6],[-15.86,3.6,-6.21],[-19.24,2.34,-3.3],[-20.32,1.76,0.06],[-18.66,1.51,4.37],[-16.03,1.04,6.48]] }, // 실제로 탈 수 있는 힘(0~3.3 G) 안에 들도록 다듬은 코스
  slide: { closed: false, pts: [[0, 5.4, -2.6], [2, 4.9, -1.6], [2.6, 4.2, .6], [.6, 3.5, 2], [-1.8, 2.8, .8], [-1.4, 2.1, -1.2], [1, 1.5, -1], [1.8, 1, 1.4], [1, .55, 4], [.6, .45, 6]] },
  train: { closed: true, pts: Array.from({ length: 10 }, (_, i) => [r2(Math.sin(i / 10 * TAU) * 4.12), .15, r2(Math.cos(i / 10 * TAU) * 4.12)]) },
};
DEF.route = { closed: false, pts: [[-4, .1, 2], [-1.5, .1, -1], [1.5, .1, 1], [4, .1, -2]] };
export const START = { route: { closed: false, pts: [[-4, .1, 2], [0, .1, 2], [4, .1, 2]] }, coaster: { closed: false, pts: [[-6, 1, 6], [-2, 1, 6], [2, 1, 6]] }, slide: { closed: false, pts: [[0, 7, -6], [0, 6.6, -4], [0, 5.8, -2]] }, train: { closed: false, pts: [[-4, .15, 4], [0, .15, 4], [4, .15, 4]] } };
// 점이 많은 코스는 1cm 단위 차이값으로 줄여 저장한다 (1만 점이 약 90KB)
const packed = t => { let q = '', a = [0, 0, 0]; for (const p of t.pts) for (let i = 0; i < 3; i++) { const v = Math.round(p[i] * 100); q += (v - a[i]).toString(36) + ' '; a[i] = v; } return { closed: t.closed, q: q.trim() }; };
export function unpack(t) { if (!t || typeof t.q !== 'string' || t.q.length > 600000) return t; const n = t.q.split(' ', LIMIT.n * 3).map(v => parseInt(v, 36)), pts = [], a = [0, 0, 0]; for (let i = 0; i + 2 < n.length; i += 3) { for (let j = 0; j < 3; j++) a[j] += n[i + j]; if (!a.every(Number.isFinite)) break; pts.push(a.map(v => v / 100)); } return light({ closed: !!t.closed, pts }); }
const light = t => { if (t.pts.length > 200) Object.defineProperty(t, 'toJSON', { value() { return packed(this); } }); return t; };
export function fixTrack(kind, t) { t = unpack(t); // 저장본이나 다른 사람이 보낸 코스를 안전한 값으로
  if (!DEF[kind] || !Array.isArray(t?.pts)) return null; const pts = [];
  for (const p of t.pts.slice(0, LIMIT.n)) { if (!Array.isArray(p) || p.length < 3 || !p.slice(0, 3).every(Number.isFinite)) continue; const q = [r2(clamp(p[0], -LIMIT.r, LIMIT.r)), r2(clamp(p[1], LIMIT.lo[kind], LIMIT.hi[kind])), r2(clamp(p[2], -LIMIT.r, LIMIT.r))], l = pts.at(-1); if (l && Math.hypot(q[0] - l[0], q[1] - l[1], q[2] - l[2]) < .4) continue; pts.push(q); }
  return pts.length < 2 ? null : light({ closed: !!t.closed && pts.length > 2, pts });
}
export const trackOf = o => o.track || DEF[o.kind];
// 곡선을 잘게 나눠 위치·방향·속도를 미리 구한다. 거꾸로 도는 고리에서도 바닥 방향이 이어지게 한다.
export function layout(kind, T, opt) {
  const c = new THREE.CatmullRomCurve3(T.pts.map(p => V(...p)), T.closed, 'centripetal'); c.arcLengthDivisions = T.pts.length > 300 ? T.pts.length * 6 : T.pts.length * 24;
  const L = c.getLength(), n = clamp(Math.ceil(L / .35), 12, 24000), P = c.getSpacedPoints(n), D = [], U = [], up = V(0, 1, 0), ds = L / n;
  for (let i = 0; i <= n; i++) { const a = P[T.closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = P[T.closed ? (i + 1) % n : Math.min(n, i + 1)]; D.push(b.clone().sub(a).normalize()); }
  let u = up.clone().addScaledVector(D[0], -D[0].y).normalize(); if (!u.lengthSq()) u = V(1, 0, 0);
  for (let i = 0; i <= n; i++) { u.addScaledVector(D[i], -u.dot(D[i])).normalize(); const w = up.clone().addScaledVector(D[i], -D[i].y), l = w.length(); if (l > .25 && (w.divideScalar(l).dot(u) > .2 || kind !== 'coaster')) u.lerp(w, kind === 'coaster' ? .16 : .6).normalize(); U.push(u.clone()); }
  const top = P.reduce((a, p) => Math.max(a, p.y), 0), k = opt?.k || 1, phy = kind === 'route' ? null : run(kind, { P, D, ds, n, closed: T.closed }, opt), S = phy ? phy.S : P.map(() => 3);
  // 굽은 길에서는 안쪽으로 기울인다
  if (kind === 'coaster' || kind === 'slide') { const bank = P.map((_, i) => { const a = D[Math.max(0, i - 1)], b = D[Math.min(n, i + 1)], q = b.clone().sub(a).divideScalar(2 * ds), x = V().crossVectors(U[i], D[i]); return (kind === 'coaster' ? clamp(Math.atan(q.dot(x) * S[i] * S[i] * k / W.g) * .88, -1.15, 1.15) : clamp(q.dot(x) * S[i] * S[i] * k / W.g * .55, -.75, .75)) * clamp(U[i].y * 1.5 - .3, 0, 1); }); for (let i = 0; i <= n; i++) { let s = 0; for (let j = -7; j <= 7; j++) s += bank[T.closed ? (i + j + n) % n : clamp(i + j, 0, n)]; U[i].applyAxisAngle(D[i], -s / 15); } }
  if (T.closed) { D[n].copy(D[0]); U[n].copy(U[0]); }
  const Q = P.map((_, i) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(U[i], D[i]).normalize(), U[i], D[i]))), t = [0]; if (!phy) for (let i = 1; i <= n; i++) t.push(t[i - 1] + ds * 2 / (S[i] + S[i - 1]));
  const dur = phy ? phy.dur : t[n], feel = phy && forces({ D, U, ds, n, closed: T.closed }, phy, k); let drop = 0, hi = P[0].y; for (const p of P) { hi = Math.max(hi, p.y); drop = Math.max(drop, hi - p.y); }
  return { P, D, U, Q, L, n, ds, dur, closed: T.closed, phy, S, feel, k, stats: { len: L * k, top: top * k, drop: drop * k, fast: S.reduce((a, b) => Math.max(a, b), 0) * k, dur, ...(phy && { gmax: feel.up.reduce((a, b) => Math.max(a, b), -9), gmin: feel.up.reduce((a, b) => Math.min(a, b), 9), gside: feel.side.reduce((a, b) => Math.max(a, Math.abs(b)), 0), lift: phy.pull.reduce((a, b) => a + b, 0) * ds * k, stall: phy.stall < 0 ? null : P[phy.stall].y * k, weak: phy.pull.some((q, i) => q && U[i].y < .3) }), turns: U.some((u, i) => u.y < -.5) },
    dist(s) { if (phy) return phy.dist(s); s = T.closed ? ((s % dur) + dur) % dur : clamp(s % dur + (s % dur < 0 ? dur : 0), 0, dur); let a = 0, b = n; while (b - a > 1) { const m = a + b >> 1; t[m] <= s ? a = m : b = m; } return (a + (s - t[a]) / (t[a + 1] - t[a])) * ds; },
    put(g, s) { s = T.closed ? ((s % L) + L) % L : clamp(s, 0, L - .001); const f = s / ds, i = Math.min(n - 1, f | 0); g.position.lerpVectors(P[i], P[i + 1], f - i); g.quaternion.slerpQuaternions(Q[i], Q[i + 1], f - i); } };
}
// 단면을 길 따라 밀어 관이나 물길을 만든다
function sweep(K, prof, ring, i0 = 0, i1 = K.n) { const m = prof.length, P = [], I = [], X = V(), q = V(); for (let i = i0; i <= i1; i++) { X.crossVectors(K.U[i], K.D[i]).normalize(); for (const [x, y] of prof) { q.copy(K.P[i]).addScaledVector(X, x).addScaledVector(K.U[i], y); P.push(q.x, q.y, q.z); } } const w = ring ? m : m - 1; for (let i = 0; i < i1 - i0; i++) for (let j = 0; j < w; j++) { const a = i * m + j, b = i * m + (j + 1) % m; I.push(a, a + m, b, b, a + m, b + m); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
const pipe = (K, x, y, r) => { const s = K.n > 3000 ? 5 : 8; return [Array.from({ length: s }, (_, j) => [x + Math.cos(j / s * TAU) * r, y + Math.sin(j / s * TAU) * r]), true]; };
// 같은 도형을 여러 자리에 놓아 한 덩어리로
function many(base, list) { const b = base.toNonIndexed(), p = b.attributes.position, m = b.attributes.normal, P = new Float32Array(list.length * p.count * 3), N = new Float32Array(P.length), v = V(), nm = new THREE.Matrix3(); let k = 0; for (const M of list) { nm.getNormalMatrix(M); for (let i = 0; i < p.count; i++, k += 3) { v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, k); v.fromBufferAttribute(m, i).applyMatrix3(nm).normalize().toArray(N, k); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g; }
const M4 = (p, q, s) => new THREE.Matrix4().compose(p, q, s), BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(.5, .5, 1, 10), CONE = new THREE.CylinderGeometry(.3, .5, 1, 12), yaw = d => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(d.x, d.z));
const beam = (a, b, w) => { const d = b.clone().sub(a), l = d.length(); return M4(a.clone().add(b).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.divideScalar(l)), V(w, l, w)); };
// 긴 코스는 토막으로 나눠, 화면에 보이는 토막만 그린다
export function rails(kind, K, raw) {
  const CH = 900, out = [], run = ([prof, ring], tok, side) => { for (let i = 0; i < K.n; i += CH) add(sweep(K, prof, ring, i, Math.min(K.n, i + CH)), tok, side); }, lots = (base, L, tok) => { for (let i = 0; i < L.length; i += 1500) add(many(base, L.slice(i, i + 1500)), tok); }, add = (g, tok, side) => { const m = raw(g, tok, side); m.userData.keep = 1; m.userData.tmp = 1; out.push(m); };
  const step = (d, f) => { const c = clamp(Math.round(K.L / d), 1, 9000); for (let i = 0; i < c + (K.closed ? 0 : 1); i++) f(Math.min(K.n, Math.round(i / c * K.n)), i); }, X = i => V().crossVectors(K.U[i], K.D[i]).normalize();
  if (kind === 'route') { run(pipe(K, 0, 0, .05), 'glow|*'); const A = []; step(2.5, i => { if (i < K.n) A.push(M4(K.P[i], K.Q[i].clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2)), V(.42, .5, .14))); }); lots(new THREE.ConeGeometry(.5, 1, 14), A, 'glow|*'); return out; }
  if (kind === 'slide') { run([Array.from({ length: 13 }, (_, j) => { const a = Math.PI + j / 12 * Math.PI; return [Math.cos(a) * .62, Math.sin(a) * .5 + .32]; })], '*', 2); run([[[.33, -.06], [.12, -.115], [-.12, -.115], [-.33, -.06]].reverse()], 'gloss|#9bdcf5', 2); for (const x of [-.62, .62]) run(pipe(K, x, .32, .06), 'gloss|#ffffff'); }
  else { const w = kind === 'train' ? .33 : .36, r = kind === 'train' ? .045 : .07; for (const x of [-w, w]) run(pipe(K, x, 0, r), kind === 'train' ? 'metal|#aab3bf' : '*'); if (kind === 'coaster') run(pipe(K, 0, -.3, .11), '*'); const T = [], B = []; step(kind === 'train' ? .5 : .75, i => { const c = K.P[i].clone().addScaledVector(K.U[i], kind === 'train' ? -.07 : -.05); T.push(M4(c, K.Q[i], V(kind === 'train' ? 1.15 : .84, .06, kind === 'train' ? .2 : .1))); if (kind === 'coaster') for (const x of [-.34, .34]) B.push(beam(K.P[i].clone().addScaledVector(X(i), x), K.P[i].clone().addScaledVector(K.U[i], -.3), .05)); }); lots(BOX, T, kind === 'train' ? 'matte|#7a5230' : 'gloss|#ffffff'); if (B.length) lots(BOX, B, 'gloss|#ffffff'); }
  // 받침대: 거꾸로 선 구간과 다른 레일 위를 지나는 자리는 비운다
  const A = [], F = [], gap = kind === 'slide' ? 3 : 2.6, cell = new Map(), ck = (x, z) => Math.floor(x / 2) * 100003 + Math.floor(z / 2); for (let j = 0; j <= K.n; j += 2) { const q = K.P[j], k = ck(q.x, q.z); (cell.get(k) || cell.set(k, []).get(k)).push(j); }
  const free = (x, z, y, i) => { for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const j of cell.get(ck(x + a * 2, z + b * 2)) || []) { const q = K.P[j], far = Math.min(Math.abs(j - i), K.closed ? K.n - Math.abs(j - i) : 1e9) * K.ds; if (far > 2 && q.y < y - .4 && (q.x - x) ** 2 + (q.z - z) ** 2 < 1.1) return false; } return true; };
  step(gap, i => { const p = K.P[i], h = p.y - (kind === 'slide' ? .15 : .3); if (h < .4 || K.U[i].y < .35) return; const d = V(K.D[i].x, 0, K.D[i].z); if (d.length() < .3) return; d.normalize(); const x = V(d.z, 0, -d.x);
    if (kind === 'slide') { if (!free(p.x, p.z, p.y, i)) return; A.push(beam(V(p.x, 0, p.z), V(p.x, h, p.z), .16)); F.push(M4(V(p.x, .05, p.z), new THREE.Quaternion(), V(.5, .1, .5))); return; }
    const sp = .3 + Math.min(.9, h * .09), f = [-1, 1].map(s => p.clone().setY(0).addScaledVector(x, s * sp)), t = [-1, 1].map(s => p.clone().setY(h).addScaledVector(x, s * .22)); if (!f.every(q => free(q.x, q.z, p.y, i))) return;
    f.forEach((q, k) => { A.push(beam(q, t[k], .1)); F.push(M4(q.clone().setY(.05), new THREE.Quaternion(), V(.32, .1, .32))); }); const ys = Math.max(1.5, h / 14); for (let y = 1.1, k = 0; y < h; y += ys, k++) { const e = [0, 1].map(s => f[s].clone().lerp(t[s], y / h)); A.push(beam(e[0], e[1], .06)); const y2 = Math.min(h, y + ys), g = [0, 1].map(s => f[s].clone().lerp(t[s], y2 / h)); if (y2 - y > .5) A.push(beam(e[k % 2], g[1 - k % 2], .045)); } });
  if (A.length) { lots(CYL, A, 'gloss|#ffffff'); lots(CONE, F, 'stone|#b9bcc2'); }
  return out;
}
// ---------- 코스 조각: 끝점과 나아가는 방향에서 이어 붙인다 ----------
export const PIECES = [['straight', '직선'], ['left', '왼쪽 커브'], ['right', '오른쪽 커브'], ['up', '오르막'], ['down', '내리막'], ['hill', '언덕'], ['loop', '360도 고리'], ['spiral', '나선']];
export function piece(kind, T, name) {
  const p = T.pts, e = p.at(-1), q = p.at(-2), l = Math.hypot(e[0] - q[0], e[2] - q[2]) || 1, f = [(e[0] - q[0]) / l, (e[2] - q[2]) / l], x = [f[1], -f[0]], k = kind === 'train' ? .8 : 1, lo = LIMIT.lo[kind], at = (a, y, s = 0) => [e[0] + f[0] * a + x[0] * s, y, e[2] + f[1] * a + x[1] * s], y = e[1], h = kind === 'train' ? .8 : kind === 'slide' ? 1.6 : 3, sl = kind === 'slide' ? .12 : 0;
  const arc = (dir, deg, r, dy) => Array.from({ length: Math.round(deg / 30) }, (_, i) => { const a = (i + 1) * Math.PI / 6; return at(Math.sin(a) * r, y + dy * (i + 1) / (deg / 30), dir * (1 - Math.cos(a)) * r); });
  const N = { straight: () => [at(4 * k, y - sl * 3)], left: () => arc(1, 90, 4 * k, -sl * 5), right: () => arc(-1, 90, 4 * k, -sl * 5), up: () => [at(1.6, y + h * .12), at(4, y + h * .62), at(5.6, y + h * .95), at(7, y + h)], down: () => [at(1.6, y - h * .12), at(4, y - h * .62), at(5.6, y - h * .95), at(7, y - h)], hill: () => [at(1.5, y + h * .15), at(3.5, y + h * .75), at(5, y + h), at(6.5, y + h * .75), at(8.5, y + h * .15), at(10, y)],
    loop: () => { const r = 2.7, s = 1.9; return [at(3, y), ...Array.from({ length: 11 }, (_, i) => { const a = (i + 1) / 12 * TAU; return at(3 + Math.sin(a) * r, y + (1 - Math.cos(a)) * r, s * (i + 1) / 12); }), at(3, y, s), at(6, y, s)].map((v, i, L) => i === L.length - 2 ? at(3.4, y, s) : v); },
    spiral: () => arc(1, 360, 3.6, y - lo > 3.4 ? -3.2 : kind === 'train' ? 1.4 : 3.2) }[name]();
  const run = (name === 'up' || name === 'down') && slope(kind, p, name === 'up' ? 1 : -1, h); if (run) return p.length + run.length - 2 > LIMIT.n ? null : fixTrack(kind, { closed: false, pts: [...p.slice(0, -2), ...run] });
  if (p.length + N.length > LIMIT.n) return null; return fixTrack(kind, { closed: false, pts: [...p, ...N] });
}
// 바로 앞이 같은 오르막(내리막)이면 꼭대기를 펴서 한 줄의 곧은 비탈로 늘인다
function slope(kind, p, d, h) {
  if (p.length < 5) return null; const [a, b, c, e] = p.slice(-4), seg = (m, n) => [Math.hypot(n[0] - m[0], n[2] - m[2]), n[1] - m[1]], is = ([l, y], L, Y) => Math.abs(l - L) < .06 && Math.abs(y - Y * d * h) < .06; if (!is(seg(a, b), 2.4, .5) || !is(seg(b, c), 1.6, .33) || !is(seg(c, e), 1.4, .05)) return null;
  const H = Math.min(h, d > 0 ? LIMIT.hi[kind] - e[1] : e[1] - LIMIT.lo[kind]); if (H < h * .2) return null;
  const u = [(b[0] - a[0]) / 2.4, (b[2] - a[2]) / 2.4], at = (l, y) => [b[0] + u[0] * l, b[1] + y * d, b[2] + u[1] * l], L = 4.8 * H / h, two = H > h * .75; // 비탈 4.8m마다 h만큼 오른다
  return [...(two ? [at(L / 2, H / 2)] : []), at(L, H), at(L + 1.6, H + h * .33), at(L + 3, H + h * .38)];
}
export function dense(kind, T) { // 모양은 그대로 두고 점 사이마다 점을 하나씩 더한다
  const n = T.pts.length, s = T.closed ? n : n - 1; if (n + s > LIMIT.n) return null; const c = new THREE.CatmullRomCurve3(T.pts.map(p => V(...p)), T.closed, 'centripetal'), pts = []; for (let i = 0; i < n; i++) { pts.push(T.pts[i]); if (i < s) pts.push(c.getPoint((i + .5) / s).toArray()); } return fixTrack(kind, { closed: T.closed, pts });
}
export function again(kind, T) { // 지금까지 만든 모양을 끝에 한 번 더 이어 붙인다
  const p = T.pts, n = p.length; if (T.closed || n * 2 - 1 > LIMIT.n) return null; const a = p[0], b = p[1], y = p[n - 2], z = p[n - 1], r = Math.atan2(z[0] - y[0], z[2] - y[2]) - Math.atan2(b[0] - a[0], b[2] - a[2]), c = Math.cos(r), s = Math.sin(r); return fixTrack(kind, { closed: false, pts: [...p, ...p.slice(1).map(q => { const x = q[0] - a[0], w = q[2] - a[2]; return [z[0] + x * c + w * s, z[1] + q[1] - a[1], z[2] - x * s + w * c]; })] });
}
export function close(kind, T) { // 끝과 처음을 부드럽게 잇는다
  const p = T.pts, a = V(...p.at(-1)), b = V(...p[0]), d = a.distanceTo(b), da = a.clone().sub(V(...p.at(-2))).setY(0).normalize(), db = V(...p[1]).sub(b).setY(0).normalize(), m = clamp(d * .9, 6, 26), n = clamp(Math.round(d / 3), 2, 10), N = [];
  if (d > 1.2) for (let i = 1; i <= n; i++) { const t = i / (n + 1), t2 = t * t, t3 = t2 * t; N.push(V().addScaledVector(a, 2 * t3 - 3 * t2 + 1).addScaledVector(da, (t3 - 2 * t2 + t) * m).addScaledVector(b, 3 * t2 - 2 * t3).addScaledVector(db, (t3 - t2) * m).toArray()); }
  if (p.length + N.length > LIMIT.n) return null; const pts = [...p]; if (d <= 1.2 && pts.length > 3) pts.pop(); return fixTrack(kind, { closed: true, pts: [...pts, ...N] });
}
export function drawn(kind, line) { // 땅에 그린 선을 3m 간격의 점으로
  let L = 0; const s = [0]; for (let i = 1; i < line.length; i++) s.push(L += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); if (L < 8) return null;
  const [a, b] = [line[0], line.at(-1)], shut = kind !== 'slide' && Math.hypot(a[0] - b[0], a[1] - b[1]) < Math.max(4, L * .15), n = clamp(Math.round(L / 3), 4, 3000), pts = []; let j = 0;
  for (let i = 0; i <= n - (shut ? 1 : 0); i++) { const d = L * i / n; while (j < line.length - 2 && s[j + 1] < d) j++; const t = (d - s[j]) / (s[j + 1] - s[j] || 1); pts.push([line[j][0] + (line[j + 1][0] - line[j][0]) * t, kind === 'slide' ? 8 - 7.6 * i / n : kind === 'train' ? .15 : kind === 'route' ? .1 : 1, line[j][1] + (line[j + 1][1] - line[j][1]) * t]); }
  if (shut) { const m = pts.length, turn = i => { const [a, b, c] = [0, 1, 2].map(k => pts[(i + k) % m]), t = Math.atan2(b[0] - a[0], b[2] - a[2]) - Math.atan2(c[0] - b[0], c[2] - b[2]); return Math.abs(Math.atan2(Math.sin(t), Math.cos(t))); }; let k = 0; for (let i = 1; i < m; i++) if (turn(i) < turn(k)) k = i; pts.push(...pts.splice(0, k)); } // 가장 곧은 곳에 승강장
  return fixTrack(kind, { closed: shut, pts: pts.map((p, i) => { const g = k => pts[shut ? (k + pts.length) % pts.length : clamp(k, 0, pts.length - 1)]; return i && i < pts.length - 1 || shut ? [(g(i - 1)[0] + p[0] * 2 + g(i + 1)[0]) / 4, p[1], (g(i - 1)[2] + p[2] * 2 + g(i + 1)[2]) / 4] : p; }) });
}
export function hills(kind, T) { // 첫 언덕을 가장 높게, 뒤로 갈수록 낮게
  const n = T.pts.length, m = Math.max(1, Math.round(n / 7)), H = kind === 'train' ? 1.2 : kind === 'slide' ? 0 : kind === 'route' ? 3 : clamp(n * .55, 4, 13), lo = LIMIT.lo[kind];
  return fixTrack(kind, { closed: T.closed, pts: T.pts.map((p, i) => { if (kind === 'slide') return [p[0], .4 + (clamp(n * .8, 4, 14)) * (1 - i / (n - 1)) ** 1.05, p[2]]; const u = clamp((i - 1.5) / (n - 3), 0, 1), w = Math.sin(u * Math.PI * m) ** 2; return [p[0], Math.max(lo, 1 * (kind === 'coaster') + H * w * (1 - .55 * u)), p[2]]; }) });
}
