// 놀이기구 물리: 힘에서 속도와 위치를 구한다. 단위는 m, 초, m/s². 같은 시각에는 누구에게나 같은 모습이 되도록 미리 계산해 표로 둔다.
import { Vector3 } from 'three';
export const GRAV = { earth: ['지구', 9.8], moon: ['달', 1.62], mars: ['화성', 3.71], jupiter: ['목성', 24.8] };
export const FRIC = [['mid', '보통'], ['none', '없음'], ['high', '큼']];
export const W = { g: 9.8 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), { sin, cos, PI } = Math, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const M = {}, memo = (k, f) => M[k] ||= f();
// 일정한 간격으로 적어 둔 표를 매끄럽게 읽는다
const table = (dt, a) => ({ T: a.length * dt, at(t) { const f = (((t % this.T) + this.T) % this.T) / dt, i = Math.floor(f) % a.length, u = f - Math.floor(f), p = a[i], q = a[(i + 1) % a.length]; return typeof p === 'number' ? p + (q - p) * u : p.map((v, j) => v + (q[j] - v) * u); } });

// ---------- 코스를 달리는 탈것 ----------
// 한 걸음(ds)마다 일과 에너지로 속도를 구한다: v² = v₀² + 2(중력 − 마찰 − 공기 저항)·ds
const KIND = { coaster: { v0: 2.4, mu: .014, air: .0009, chain: 2.6 }, slide: { v0: 1.5, mu: .055, air: .012, chain: 1.1 }, train: { v0: 1.2, mu: .02, air: 0, chain: .7 } };
export function run(kind, { P, D, ds, n, closed }, { k = 1, fr = 'mid', lift = true } = {}) {
  const C = KIND[kind], g = W.g / k, F = { none: 0, mid: 1, high: 3 }[fr] ?? 1, mu = C.mu * F, air = C.air * k * F, v0 = C.v0 / k, chain = C.chain / k, S = new Float64Array(n + 1), pull = new Uint8Array(n + 1);
  const at = i => closed ? ((i % n) + n) % n : clamp(i, 0, n), off = kind === 'coaster' ? [0, 1, 2, 3].map(q => Math.round(q * 1.45 / ds)) : [0]; // 열차는 여러 칸의 평균 기울기로 끌린다
  const grade = Float64Array.from({ length: n + 1 }, (_, i) => off.reduce((s, q) => s + D[at(i - q)].y, 0) / off.length), curve = (i, v) => { const a = D[at(i - 1)], b = D[at(i + 1)], c = v * v / (2 * ds), x = (b.x - a.x) * c, y = (b.y - a.y) * c + g * (1 - D[i].y * D[i].y), z = (b.z - a.z) * c; return Math.hypot(x, y, z); };
  // 첫 오르막의 꼭대기까지는 언제나 체인이 끈다
  let crest = 0; { let i = 0, y0 = P[0].y; while (i < n && P[i].y < y0 + .4 && P[i].y > y0 - .6) i++; if (i < n && P[i].y >= y0 + .4) { while (i < n && P[i + 1]?.y >= P[i].y - 1e-4) i++; crest = Math.min(n, i + 2 + (off[3] || 0)); } }
  S[0] = v0; let stall = -1; for (let i = 1; i <= n; i++) {
    const v = S[i - 1], roll = mu * curve(i - 1, v); let q;
    if (kind === 'train') { const want = 3.4 / k, pow = clamp((want - v) * 2, -1.2, .75) / k; q = v * v + 2 * ds * (pow - g * grade[i] - roll); }
    else q = v * v + 2 * ds * (-g * grade[i] - roll - air * v * v);
    const near = i * ds < (kind === 'coaster' ? 4 / k : 0), help = lift || i <= crest || near || kind !== 'coaster', lo = near ? v0 : chain;
    if (q < lo * lo) { if (!help) { if (q < .01) { stall = i; break; } } else { q = lo * lo; if (grade[i] > .02 && !near) pull[i] = 1; } } S[i] = Math.sqrt(q);
  }
  const end = stall < 0 ? n : stall - 1; // 승강장 앞에서는 브레이크로 줄인다
  if (stall < 0 && kind === 'coaster') { let q = (closed ? v0 : 2.2 / k) ** 2; for (let i = n; i >= 0 && S[i] * S[i] > q; i--) { S[i] = Math.sqrt(q); q += 2 * ds * 5.5 / k; } }
  const t = new Float64Array(n + 1); for (let i = 1; i <= end; i++) t[i] = t[i - 1] + ds * 2 / (S[i] + S[i - 1]);
  let roll = null, dur = t[end]; if (stall >= 0) { // 언덕을 넘지 못하면 뒤로 굴러 골짜기에서 멈출 때까지 흔들린다
    for (let i = stall; i <= n; i++) S[i] = 0; const h = 1 / 240, L = []; let s = end * ds, v = 0; const lo = Math.max(0, crest) * ds; for (let c = 0, still = 0; c < 240 * 240 && still < 240; c++) { if (c % 8 === 0) L.push(s); const f = s / ds, i = clamp(Math.floor(f), 0, n - 1), G = grade[i] + (grade[i + 1] - grade[i]) * (f - i), a = -g * G - air * v * Math.abs(v), m = (mu + (c > 5400 ? .06 : 0)) * curve(i, v) + (F ? 0 : .0001); if (Math.abs(v) < .03 && Math.abs(g * G) <= m + .02 * g) { v = 0; still++; } else { still = 0; const w = v + a * h; v = Math.sign(w) * Math.max(0, Math.abs(w) - m * h); } s += v * h; if (s < lo) { s = lo; v = 0; } }
    roll = L; dur += L.length / 30 + 3; }
  return { S, t, end, dur, stall, roll, pull, crest, dist(u) { u = closed || roll ? ((u % dur) + dur) % dur : clamp(((u % dur) + dur) % dur, 0, dur); if (roll && u >= t[end]) { const f = Math.min((u - t[end]) * 30, roll.length - 1), i = Math.floor(f); return roll[i] + ((roll[i + 1] ?? roll[i]) - roll[i]) * (f - i); } let a = 0, b = end; while (b - a > 1) { const m = a + b >> 1; t[m] <= u ? a = m : b = m; } return (a + (u - t[a]) / Math.max(1e-9, t[a + 1] - t[a])) * ds; } };
}
// 앉은 사람이 느끼는 힘: 1G는 지구에서 가만히 앉아 있을 때
export function forces(K, r, k = 1) {
  const { D, U, ds, n, closed } = K, g = W.g / k, at = i => closed ? ((i % n) + n) % n : clamp(i, 0, n), up = new Float32Array(n + 1), side = new Float32Array(n + 1), a = V(), x = V(), w = Math.max(1, Math.round(.5 / ds));
  for (let i = 0; i <= n; i++) { const v = r.S[i], p = D[at(i - w)], q = D[at(i + w)]; a.copy(q).sub(p).multiplyScalar(v * v / (2 * w * ds)); a.y += g; x.crossVectors(U[i], D[i]).normalize(); up[i] = a.dot(U[i]) * k / 9.8; side[i] = a.dot(x) * k / 9.8; }
  return { up, side };
}

// ---------- 바이킹: 바닥의 바퀴가 밀어 주는 진자 ----------
export const swing = (k = 1) => memo('swing' + W.g + '/' + k, () => {
  const g = W.g / k, L = 3.5, h = 1 / 240, a = []; let th = 0, w = 0, mode = 0, turns = 0, last = 0, c = 0; const E = 1.22, need = g / L * (1 - cos(E));
  for (; c < 240 * 400; c++) { if (c % 8 === 0) a.push(th); const e = w * w / 2 + g / L * (1 - cos(th)), low = Math.abs(th) < .4; let f = -g / L * sin(th) - .012 * w; if (mode === 0 || mode === 1) { if (low && e < need) f += (w >= 0 ? 1 : -1) * .83 / k; } if (mode === 0 && e > need * .97) mode = 1; if (mode === 1 && th * last < 0 && ++turns > 13) mode = 2; if (mode === 2) { if (low) f -= w * 1.3 + Math.sign(w) * .006 * g; if (Math.abs(th) < .05 && Math.abs(w) < .12) break; } last = th || last; w += f * h; th += w * h; }
  for (let i = 0; i < 100; i++) a.push(th * Math.exp(-i / 12) * cos(i / 30 * Math.sqrt(g / L))); return table(1 / 30, a); });

// ---------- 자유낙하 탑: 중력으로 떨어지고, 아래쪽 자석이 빠르기에 비례해 막는다 ----------
export const drop = (H, k = 1) => memo('drop' + H + W.g + '/' + k, () => {
  const g = W.g / k, h = 1 / 240, a = [], up = 8 * k ** .5; for (let i = 0; i < up * 30; i++) { const u = i / (up * 30); a.push(H * u * u * (3 - 2 * u)); } for (let i = 0; i < 60; i++) a.push(H);
  let y = H, v = 0; const yb = H * .42; for (let c = 0; c < 240 * 60; c++) { if (c % 8 === 0) a.push(y); const d = clamp((yb - y) / yb, 0, 1); let f = -g; if (y < yb) f -= v * (1.6 + 9 * d * d) * Math.sqrt(g * k / 9.8) / Math.sqrt(k); if (y < .3) f += (.3 - y) * 6 * g - v * 6; v += f * h; y = Math.max(0, y + v * h); if (y < .3 && Math.abs(v) < .004) break; }
  const y1 = y; for (let i = 0; i < 90; i++) { const u = i / 89; a.push(y1 * (1 - u * u * (3 - 2 * u))); } return table(1 / 30, a); });

// ---------- 관람차: 섰다 갔다 하는 바퀴에 매달린 객차 ----------
export const ferris = (N, R, k = 1) => memo('ferris' + N + W.g + '/' + k, () => {
  const g = W.g / k, w1 = .3, r = 1.6, tc = TAU / 3 / w1 - r, seg = tc + 2 * r + 4.5, T = seg * 3, om = t => { t = ((t % seg) + seg) % seg; return t < r ? [w1 * t / r, w1 / r] : t < r + tc ? [w1, 0] : t < tc + 2 * r ? [w1 * (tc + 2 * r - t) / r, -w1 / r] : [0, 0]; };
  const n = Math.round(T * 30), h = T / n / 6, l = .82, ph = new Float64Array(N), vv = new Float64Array(N), rows = []; let ang = 0; for (let c = 0; c < n * 6 * 3; c++) { if (c === n * 12) ang = 0; if (c >= n * 12 && c % 6 === 0) rows.push([ang, ...ph]); const [w, al] = om(c * h); for (let i = 0; i < N; i++) { const q = i / N * TAU - ang, ax = R * (-al * cos(q) - w * w * sin(q)), ay = R * (al * sin(q) - w * w * cos(q)); vv[i] += (-(g + ay) / l * sin(ph[i]) - ax / l * cos(ph[i]) - .22 * vv[i] + .05 * (w - vv[i])) * h; ph[i] += vv[i] * h; } ang += w * h; }
  const tb = table(T / n, rows.map(q => q.slice(1))); return { T, wheel: t => { const c = Math.floor(t / T), f = (t / T - c) * n, i = Math.floor(f); return c * TAU + rows[i % n][0] + ((i + 1 >= n ? TAU : rows[i + 1][0]) - rows[i % n][0]) * (f - i); }, cab: t => tb.at(t) }; });

// ---------- 회전컵: 손잡이를 돌리면 빨라지고, 놓으면 마찰로 느려진다 ----------
export const cups = () => memo('cups', () => { const T = 12, a = []; let w = 0, s = 0; for (let r = 0; r < 4; r++) for (let i = 0; i < T * 60; i++) { if (r === 3) a.push(s); if (r === 3 && !i) s = a[0] = 0; const t = i / 60; w += ((t > 1 && t < 5.5 ? 1.7 : 0) - w * .38) / 60; s += w / 60; } const turn = s; return t => { const c = Math.floor(t / T), f = (t / T - c) * a.length, i = Math.floor(f); return c * turn + a[i] + ((a[i + 1] ?? turn) - a[i]) * (f - i); }; });

// ---------- 범퍼카: 모터로 달리고, 부딪치면 운동량을 주고받는다 ----------
export const bumpers = () => memo('bumpers', () => {
  let seed = 20261227; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, X = 3.12, Z = 2.12, r = .82, h = 1 / 240, st = [[-2, 1.2, 1.57], [2, 1.2, -1.57], [-2, -1.2, 1.2], [2, -1.2, -1.2]], C = st.map(([x, z, a], i) => ({ x, z, a, vx: 0, vz: 0, w: 0, m: [210, 235, 190, 250][i], goal: (i + 1) % 4, next: 0, back: 0 })), out = [], hit = [];
  for (let c = 0; c < 240 * 62; c++) { const t = c * h; if (c % 8 === 0) out.push(C.flatMap(q => [q.x, q.z, q.a]));
    for (let i = 0; i < 4; i++) { const q = C[i], home = t > 48; if (t > q.next) { q.next = t + 1.6 + rnd() * 2.2; q.goal = rnd() < .72 ? (i + 1 + Math.floor(rnd() * 3)) % 4 : [(rnd() - .5) * 5.6, (rnd() - .5) * 3.6]; } const G = home ? st[i] : typeof q.goal === 'number' ? [C[q.goal].x, C[q.goal].z] : q.goal, dx = G[0] - q.x, dz = G[1] - q.z, d = Math.hypot(dx, dz), sp = Math.hypot(q.vx, q.vz), arrive = home && d < .06; let want = Math.atan2(dx, dz); if (home && d < .35) want = st[i][2]; let da = want - q.a; da = Math.atan2(sin(da), cos(da));
      q.w += (clamp(da * 3, -2.4, 2.4) - q.w) * h * 5; q.a += q.w * h; const fx = sin(q.a), fz = cos(q.a), on = t > 1.5 && t > q.back && !arrive, lim = home ? Math.min(1.1, d * 1.2) : 2.3, along = q.vx * fx + q.vz * fz, th = on ? clamp((lim * Math.max(.15, cos(da)) - along) * 3, -2.5, 2.1) : clamp(-along * 2, -2, 2), sx = q.vx - along * fx, sz = q.vz - along * fz, grip = home ? 7 : 2.6;
      q.vx += (fx * th - sx * grip) * h; q.vz += (fz * th - sz * grip) * h; if (home) { q.vx += dx * h * (d < .5 ? 3 : 0); q.vz += dz * h * (d < .5 ? 3 : 0); if (d < .5) { q.vx *= 1 - 2.5 * h; q.vz *= 1 - 2.5 * h; } }
      for (const [p, v, L] of [['x', 'vx', X], ['z', 'vz', Z]]) { const o = Math.abs(q[p]) - L; if (o > 0) { const s = Math.sign(q[p]); q[v] += (-s * o * 900 - q[v] * 9) * h; if (!q['b' + p]) { q['b' + p] = 1; if (Math.abs(q[v]) > .8) { q.back = t + .35; q.goal = [-q.x * .5 + (rnd() - .5) * 3, -q.z * .5 + (rnd() - .5) * 2]; q.next = t + 1.5; } } } else q['b' + p] = 0; } }
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const a = C[i], b = C[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), o = 2 * r - d; if (o > 0) { const nx = dx / d, nz = dz / d, rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz, J = Math.max(0, (o * 60000 - rv * 900)) * h; a.vx -= nx * J / a.m; a.vz -= nz * J / a.m; b.vx += nx * J / b.m; b.vz += nz * J / b.m; const ca = sin(a.a) * nz - cos(a.a) * nx, cb = sin(b.a) * nz - cos(b.a) * nx; a.w += ca * J / a.m * .8; b.w -= cb * J / b.m * .8; if (rv < -.7 && t > a.back && t > b.back) { a.back = b.back = t + .5; a.next = Math.min(a.next, t + .6); b.next = Math.min(b.next, t + .6); hit.push([+t.toFixed(2), i, j, +(-rv).toFixed(2)]); } } }
    for (const q of C) { q.x += q.vx * h; q.z += q.vz * h; } }
  const f = out[0], n = out.length; for (let i = 0; i < 30; i++) { const u = (i + 1) / 30, q = out[n - 30 + i]; out[n - 30 + i] = q.map((v, j) => { let d = f[j] - v; if (j % 3 === 2) d = Math.atan2(sin(d), cos(d)); return v + d * u * u * (3 - 2 * u); }); }
  for (let j = 2; j < 12; j += 3) for (let i = 1; i < n; i++) { const d = out[i][j] - out[i - 1][j]; out[i][j] = out[i - 1][j] + Math.atan2(sin(d), cos(d)); } const T = n / 30; return { T, hit, at(t) { const c = (((t % T) + T) % T) * 30, i = Math.floor(c) % n, u = c - Math.floor(c), p = out[i], q = i + 1 < n ? out[i + 1] : p; return p.map((v, j) => v + (q[j] - v) * u); } }; });
