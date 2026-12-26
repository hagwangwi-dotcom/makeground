// 녹화한 사람 동작: 실제 사람을 측정한 자료를 관절마다 세계 회전으로 담아 두고 읽어 쓴다.
// 원본은 Microsoft Rocketbox 동작 모음(MIT 허가)이며 people/LICENSE.txt 에 고지문이 있다.
import { Quaternion, Vector3 } from 'three';
export const J = ['pel', 'sp1', 'chest', 'neck', 'head', ...['clav', 'arm', 'fore', 'hand', 'fin', 'fi2', 'th', 'leg', 'shin', 'foot', 'toe'].flatMap(a => [a + 'L', a + 'R'])];
const N = J.length, W = 3 + N * 3, SETS = {}, OUT = new Float32Array(N * 4), P = new Vector3();
export const waitMoves = new Set();
export function moves(sex) {
  const S = SETS[sex] ||= { at: 0 }; if (S.c || S.busy || S.at > performance.now()) return S.c; S.busy = true;
  const j = fetch(new URL(`./people/moves-${sex}.bin`, import.meta.url).href).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => { const n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), a = new Int16Array(b, 4 + n); S.c = Object.fromEntries(h.map(([k, n, d, v, at]) => [k, { n, d, v, a: a.subarray(at, at + n * W) }])); }).catch(() => { S.at = performance.now() + 8000; }).finally(() => { S.busy = false; waitMoves.delete(j); }); waitMoves.add(j); return S.c;
}
// u(0~1) 때의 자세를 두 장면 사이에서 매끄럽게 섞어 낸다
export function sample(c, u) {
  const f = (((u % 1) + 1) % 1) * c.n, i = Math.floor(f) % c.n, t = f - Math.floor(f), A = i * W, B = (i + 1) % c.n * W, a = c.a; P.set((a[A] + (a[B] - a[A]) * t) / 16000, (a[A + 1] + (a[B + 1] - a[A + 1]) * t) / 16000, (a[A + 2] + (a[B + 2] - a[A + 2]) * t) / 16000);
  for (let j = 0; j < N; j++) { const p = A + 3 + j * 3, q = B + 3 + j * 3, x = a[p] / 32767, y = a[p + 1] / 32767, z = a[p + 2] / 32767, w = Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)); let X = a[q] / 32767, Y = a[q + 1] / 32767, Z = a[q + 2] / 32767, V = Math.sqrt(Math.max(0, 1 - X * X - Y * Y - Z * Z)); if (x * X + y * Y + z * Z + w * V < 0) { X = -X; Y = -Y; Z = -Z; V = -V; } const k = j * 4; OUT[k] = x + (X - x) * t; OUT[k + 1] = y + (Y - y) * t; OUT[k + 2] = z + (Z - z) * t; OUT[k + 3] = w + (V - w) * t; }
  return P;
}
export const world = (j, q) => q.fromArray(OUT, j * 4).normalize();
export { Quaternion };
