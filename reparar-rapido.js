// Reparación rápida de mallas (v215). Código propio, sin DOM ni Three.js: corre en un trabajador que se puede cancelar.
// 1) une vértices y quita caras repetidas; 2) cose las grietas del par más cercano al más lejano, con una tolerancia
// que depende del tamaño de las caras vecinas; 3) parte las caras con un vértice a mitad de su borde; 4) orienta;
// 5) tapa cada agujero por separado (si uno falla, los demás siguen) y curva las tapas grandes para que sigan la forma;
// 6) si queda algo mal, quita el anillo de caras que estorba y lo vuelve a tapar.
import { soldar, topologia, componentes, volumenCaras } from './nucleo-malla.js?v=2.12';
import { analyzeMeshGeometry } from './mesh-quality.js';
const sig = h => h % 3 === 2 ? h - 2 : h + 1;
const mezcla = (x, y, z, m) => (Math.imul(x, 0x9E3779B1) ^ Math.imul(y, 0x85EBCA77) ^ Math.imul(z, 0xC2B2AE3D)) & m;

// Rejilla con arreglos tipados: qué puntos hay en cada celda (por tabla hash y conteo).
function rejilla(P, ids, c) {
  let s = 1; while (s < ids.length * 2) s <<= 1;
  const m = s - 1, ini = new Uint32Array(s + 1), k = new Uint32Array(ids.length), it = new Uint32Array(ids.length);
  for (let i = 0; i < ids.length; i++) { const v = ids[i]; k[i] = mezcla(Math.floor(P[3 * v] / c), Math.floor(P[3 * v + 1] / c), Math.floor(P[3 * v + 2] / c), m); ini[k[i] + 1]++; }
  for (let i = 0; i < s; i++) ini[i + 1] += ini[i];
  const w = ini.slice(); for (let i = 0; i < ids.length; i++) it[w[k[i]]++] = ids[i];
  return { m, ini, it };
}
const copiaSin = (T, M, quitar) => { let n = 0; for (let f = 0; f < M.length; f++) if (!quitar[f]) n++; if (n === M.length) return { T, M };
  const T2 = new Uint32Array(3 * n), M2 = new Int16Array(n); let k = 0; for (let f = 0; f < M.length; f++) if (!quitar[f]) { T2[3 * k] = T[3 * f]; T2[3 * k + 1] = T[3 * f + 1]; T2[3 * k + 2] = T[3 * f + 2]; M2[k++] = M[f]; } return { T: T2, M: M2 }; };

// Caras colapsadas y repetidas (dos iguales: queda una; dos opuestas: se anulan).
function limpiar(T, M, inf) {
  const nf = M.length; let s = 1; while (s < nf * 2) s <<= 1;
  const m = s - 1, tab = new Int32Array(s).fill(-1), sigue = new Int32Array(nf).fill(-1), quitar = new Uint8Array(nf), O = new Uint32Array(3 * nf); let hay = false;
  const cabezas = [];
  for (let f = 0; f < nf; f++) {
    let a = T[3 * f], b = T[3 * f + 1], c = T[3 * f + 2]; if (a === b || b === c || a === c) { quitar[f] = 1; inf.degenerados++; hay = true; continue; }
    if (a > b) { const t = a; a = b; b = t; } if (b > c) { const t = b; b = c; c = t; } if (a > b) { const t = a; a = b; b = t; }
    O[3 * f] = a; O[3 * f + 1] = b; O[3 * f + 2] = c; let i = mezcla(a, b, c, m);
    for (;;) { const g = tab[i]; if (g < 0) { tab[i] = f; break; } if (O[3 * g] === a && O[3 * g + 1] === b && O[3 * g + 2] === c) { if (sigue[g] < 0) cabezas.push(g); sigue[f] = sigue[g]; sigue[g] = f; break; } i = (i + 1) & m; }
  }
  const sentido = f => (T[3 * f] < T[3 * f + 1]) + (T[3 * f + 1] < T[3 * f + 2]) + (T[3 * f + 2] < T[3 * f]) === 2 ? 1 : -1;
  for (const g of cabezas) { let suma = 0; for (let f = g; f >= 0; f = sigue[f]) suma += sentido(f); let queda = suma !== 0; const signo = Math.sign(suma);
    for (let f = g; f >= 0; f = sigue[f]) { if (queda && sentido(f) === signo) { queda = false; continue; } quitar[f] = 1; inf.repetidos++; hay = true; } }
  return hay ? copiaSin(T, M, quitar) : { T, M };
}

// Une vértices de borde casi pegados. frac: parte de la arista vecina más corta; tolMax: tope en mm.
function fusionar(P, T, { tolMax, piso = 0, frac = .35 }) {
  const topo = topologia({ pos: P, tri: T }); if (!topo.abiertas && !topo.noVariedad) return { T, n: 0 };
  const nv = P.length / 3, tol = new Float32Array(nv), val = new Uint32Array(nv), G = topo.gemela;
  for (let h = 0; h < T.length; h++) { val[T[h]]++; if (G[h] < 0) tol[T[h]] = tol[T[sig(h)]] = tolMax; }
  for (let h = 0; h < T.length; h++) { const a = T[h], b = T[sig(h)]; if (!tol[a] && !tol[b]) continue; const d = Math.max(piso, frac * Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2])); if (tol[a] > d) tol[a] = d; if (tol[b] > d) tol[b] = d; }
  const ids = []; for (let v = 0; v < nv; v++) if (tol[v] > 0) ids.push(v);
  const c = tolMax, g = rejilla(P, ids, c), pa = [], pb = [], pd = [], vis = new Int32Array(27);
  for (const v of ids) { const X = Math.floor(P[3 * v] / c), Y = Math.floor(P[3 * v + 1] / c), Z = Math.floor(P[3 * v + 2] / c); let nq = 0;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const q = mezcla(X + i, Y + j, Z + k, g.m); let ya = false; for (let e = 0; e < nq; e++) if (vis[e] === q) { ya = true; break; } if (ya) continue; vis[nq++] = q;
      for (let s = g.ini[q]; s < g.ini[q + 1]; s++) { const w = g.it[s]; if (w <= v) continue; const d = Math.hypot(P[3 * v] - P[3 * w], P[3 * v + 1] - P[3 * w + 1], P[3 * v + 2] - P[3 * w + 2]); if (d <= Math.min(tol[v], tol[w])) { pa.push(v); pb.push(w); pd.push(d); } } } }
  // del más cercano al más lejano; manda el vértice con más caras (el que no se movió)
  const o = Uint32Array.from(pd.keys()).sort((x, y) => pd[x] - pd[y]), par = new Int32Array(nv); for (let i = 0; i < nv; i++) par[i] = i;
  const raiz = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }; let n = 0;
  for (const i of o) { let a = raiz(pa[i]), b = raiz(pb[i]); if (a === b) continue; if (val[b] > val[a]) { const t = a; a = b; b = t; } if (Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2]) > 1.5 * Math.min(tol[a], tol[b])) continue; par[b] = a; val[a] += val[b]; n++; }
  if (n) { T = T.slice(); for (let i = 0; i < T.length; i++) T[i] = raiz(T[i]); }
  return { T, n };
}

// Uniones en T: un vértice de borde a mitad de una arista de borde ajena → se parte la cara.
function partirEnT(P, T, M, eps) {
  const G = topologia({ pos: P, tri: T }).gemela, nv = P.length / 3, enB = new Uint8Array(nv), borde = []; let suma = 0;
  for (let h = 0; h < T.length; h++) if (G[h] === -1) { const a = T[h], b = T[sig(h)]; enB[a] = enB[b] = 1; borde.push(h); suma += Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2]); }
  if (!borde.length) return { T, M, n: 0 };
  const ids = []; for (let v = 0; v < nv; v++) if (enB[v]) ids.push(v);
  const c = Math.max(4 * eps, suma / borde.length), g = rejilla(P, ids, c), partir = new Uint8Array(M.length), nt = [], nm = []; let n = 0; const vistas = new Set();
  for (const h of borde) { const f = (h / 3) | 0; if (partir[f]) continue; const a = T[h], b = T[sig(h)], o = T[sig(sig(h))], ax = P[3 * a], ay = P[3 * a + 1], az = P[3 * a + 2], dx = P[3 * b] - ax, dy = P[3 * b + 1] - ay, dz = P[3 * b + 2] - az, L2 = dx * dx + dy * dy + dz * dz; if (L2 < 9 * eps * eps) continue;
    const lo = [0, 1, 2].map(k => Math.floor((Math.min(P[3 * a + k], P[3 * b + k]) - eps) / c)), hi = [0, 1, 2].map(k => Math.floor((Math.max(P[3 * a + k], P[3 * b + k]) + eps) / c)); if ((hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1) > 20000) continue;
    const medio = []; vistas.clear(); const L = Math.sqrt(L2), t0 = eps / L;
    for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) { const q = mezcla(i, j, k, g.m); if (vistas.has(q)) continue; vistas.add(q);
      for (let s = g.ini[q]; s < g.ini[q + 1]; s++) { const w = g.it[s]; if (w === a || w === b || w === o) continue; const x = P[3 * w] - ax, y = P[3 * w + 1] - ay, z = P[3 * w + 2] - az, t = (x * dx + y * dy + z * dz) / L2; if (t <= t0 || t >= 1 - t0) continue; const ex = x - t * dx, ey = y - t * dy, ez = z - t * dz; if (ex * ex + ey * ey + ez * ez <= eps * eps) medio.push([t, w]); } }
    if (!medio.length) continue; medio.sort((p, q) => p[0] - q[0]); const cad = [a, ...medio.map(x => x[1]), b];
    for (let q = 0; q + 1 < cad.length; q++) { nt.push(cad[q], cad[q + 1], o); nm.push(M[f]); } partir[f] = 1; n++; }
  if (!n) return { T, M, n };
  const r = copiaSin(T, M, partir), T2 = new Uint32Array(r.T.length + nt.length), M2 = new Int16Array(r.M.length + nm.length); T2.set(r.T); T2.set(nt, r.T.length); M2.set(r.M); M2.set(nm, r.M.length);
  return { T: T2, M: M2, n };
}

// Orientación coherente, hacia fuera. Una cavidad cerrada y bien orientada dentro de otra pieza (figura hueca) se respeta.
function orientarTodo(P, T, inf) {
  const topo = topologia({ pos: P, tri: T }), G = topo.gemela, nf = T.length / 3, giro = new Int8Array(nf).fill(-1), grupos = []; T = T.slice();
  for (let s = 0; s < nf; s++) { if (giro[s] >= 0) continue; giro[s] = 0; const q = [s]; let abierto = false, tocado = false;
    for (let i = 0; i < q.length; i++) { const f = q[i]; for (let k = 0; k < 3; k++) { const h = 3 * f + k, g = G[h]; if (g < 0) { abierto = true; continue; } const F = (g / 3) | 0, w = giro[f] ^ (T[h] === T[g] ? 1 : 0); if (giro[F] < 0) { giro[F] = w; if (w) tocado = true; q.push(F); } } }
    grupos.push({ q, abierto, tocado }); }
  const voltear = f => { const b = T[3 * f + 1]; T[3 * f + 1] = T[3 * f + 2]; T[3 * f + 2] = b; };
  for (let f = 0; f < nf; f++) if (giro[f] === 1) { voltear(f); inf.volteadas++; }
  const caja = g => { const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]; for (const f of g.q) for (let e = 3 * f; e < 3 * f + 3; e++) for (let k = 0; k < 3; k++) { const x = P[3 * T[e] + k]; if (x < a[k]) a[k] = x; if (x > b[k]) b[k] = x; } return [a, b]; };
  for (const g of grupos) g.v = volumenCaras({ pos: P, tri: T }, g.q);
  let cajas = null;
  for (const g of grupos) { if (g.v >= 0) continue;
    if (!g.abierto && !g.tocado && grupos.length > 1) { cajas ??= new Map(); const c = x => { let r = cajas.get(x); if (!r) cajas.set(x, r = caja(x)); return r; }, [a, b] = c(g);
      if (grupos.some(o => o !== g && o.v > -g.v && c(o)[0].every((x, k) => x <= a[k]) && c(o)[1].every((x, k) => x >= b[k]))) continue; }
    for (const f of g.q) voltear(f); inf.volteadas += g.q.length; }
  return T;
}

const nor = (P, a, b, c) => { const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2], vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1e-30; return [x / l, y / l, z / l, l / 2]; };

// Tapa de cada bucle: la triangulación con menos doblez (y, a igualdad, menos área) que no repite aristas existentes.
function tapar(P, T, M, { curvar = true, nMax = 260 } = {}) {
  const G = topologia({ pos: P, tri: T }).gemela, visto = new Uint8Array(T.length), bucles = [];
  // un bucle que pasa dos veces por un vértice se separa en bucles simples
  const partir = (b, hs) => { const en = new Map(), v = [], e = []; for (let i = 0; i < b.length; i++) { const j = en.get(b[i]); if (j !== undefined) { const bb = v.splice(j), ee = e.splice(j); for (const x of bb) en.delete(x); if (bb.length > 2) bucles.push([bb, ee]); } en.set(b[i], v.length); v.push(b[i]); e.push(hs[i]); } if (v.length > 2) bucles.push([v, e]); };
  for (let h0 = 0; h0 < T.length; h0++) { if (G[h0] !== -1 || visto[h0]) continue; let h = h0; const b = [], hs = []; let ok = true; do { visto[h] = 1; b.push(T[h]); hs.push(h); let x = sig(h), t = 0; while (G[x] >= 0 && t++ < 500) x = sig(G[x]); if (G[x] !== -1 || visto[x] && x !== h0) { ok = false; break; } h = x; } while (h !== h0); if (ok) partir(b, hs); }
  if (!bucles.length) return { P, T, M, hechos: 0, fallos: 0 };
  const N = P.length / 3, enB = new Uint8Array(N), ar = new Set(), ka = (a, b) => a < b ? a * N + b : b * N + a; for (const [b] of bucles) for (const v of b) enB[v] = 1;
  for (let h = 0; h < T.length; h++) { const a = T[h], b = T[sig(h)]; if (enB[a] && enB[b]) ar.add(ka(a, b)); }
  const nt = [], nm = [], tapas = []; let hechos = 0, fallos = 0; const dist = (a, b) => Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2]);
  for (const [b0, hs0] of bucles) {
    const n0 = b0.length, b = b0.slice().reverse(), hs = hs0.slice().reverse(), mat = M[(hs[0] / 3) | 0]; // la tapa va en sentido contrario al borde
    const NB = b.map((_, i) => { const h = hs[(i + 1) % n0], k = h - h % 3; return nor(P, T[k], T[k + 1], T[k + 2]); }); // cara vecina de la arista i → i+1
    // los bucles muy largos se parten antes por la cuerda más corta respecto a su contorno
    const cola = [[b, NB]], trozos = [], cuerdas = []; let mal = false;
    while (cola.length) { const [q, nq] = cola.pop(), n = q.length; if (n <= nMax) { trozos.push([q, nq]); continue; }
      const ac = new Float64Array(n + 1); for (let i = 0; i < n; i++) ac[i + 1] = ac[i] + dist(q[i], q[(i + 1) % n]); let mejor = Infinity, I = -1, J = -1; const min = n >> 3;
      for (let i = 0; i < n; i++) for (let j = i + min; j < n && n - j + i >= min; j++) { const a = ac[j] - ac[i], r = dist(q[i], q[j]) / Math.min(a, ac[n] - a); if (r < mejor && !ar.has(ka(q[i], q[j]))) { mejor = r; I = i; J = j; } }
      if (I < 0) { mal = true; break; } ar.add(ka(q[I], q[J])); cuerdas.push(ka(q[I], q[J])); const med = nq[(I + J) >> 1];
      cola.push([q.slice(I, J + 1), [...nq.slice(I, J), med]], [[...q.slice(J), ...q.slice(0, I + 1)], [...nq.slice(J), ...nq.slice(0, I), med]]); }
    const caras = [], nuevas = [];
    for (const [q, nq] of mal ? [] : trozos) { const n = q.length, A = new Float64Array(n * n), D = new Float64Array(n * n), L = new Int16Array(n * n).fill(-1), X = new Float32Array(3 * n * n);
      const e = (t, k) => 1 - (t[0] * X[3 * k] + t[1] * X[3 * k + 1] + t[2] * X[3 * k + 2]); for (let i = 0; i < n - 1; i++) { const k = 3 * (i * n + i + 1); X[k] = nq[i][0]; X[k + 1] = nq[i][1]; X[k + 2] = nq[i][2]; }
      const U = nq[n - 1];
      for (let d = 2; d < n; d++) for (let i = 0; i + d < n; i++) { const k = i + d, w = i * n + k; let bd = Infinity, ba = Infinity, bn = null; if (q[i] === q[k] || (d < n - 1 && ar.has(ka(q[i], q[k])))) { A[w] = D[w] = Infinity; continue; }
        for (let m = i + 1; m < k; m++) { const p = i * n + m, r = m * n + k; if (D[p] === Infinity || D[r] === Infinity || D[p] > bd + 1e-9 || D[r] > bd + 1e-9) continue; const t = nor(P, q[i], q[m], q[k]); let z = Math.max(D[p], D[r], e(t, p), e(t, r)); if (d === n - 1) z = Math.max(z, 1 - (t[0] * U[0] + t[1] * U[1] + t[2] * U[2])); const a = A[p] + A[r] + t[3];
          if (z < bd - 1e-9 || (z < bd + 1e-9 && a < ba)) { bd = z; ba = a; bn = t; L[w] = m; } }
        A[w] = ba; D[w] = bd; if (bn) { X[3 * w] = bn[0]; X[3 * w + 1] = bn[1]; X[3 * w + 2] = bn[2]; } }
      if (D[n - 1] === Infinity) { mal = true; break; }
      const pila = [[0, n - 1]]; while (pila.length) { const [i, k] = pila.pop(); if (k - i < 2) continue; const m = L[i * n + k]; caras.push(q[i], q[m], q[k]); if (m - i > 1) nuevas.push(ka(q[i], q[m])); if (k - m > 1) nuevas.push(ka(q[m], q[k])); pila.push([i, m], [m, k]); } }
    if (mal) { fallos++; for (const c of cuerdas) ar.delete(c); continue; }
    for (const x of nuevas) ar.add(x); tapas.push({ b, caras, mat }); hechos++;
  }
  let extra = []; if (curvar) { const c = curvarTapas(P, T, tapas); extra = c; }
  for (const t of tapas) { for (const v of t.caras) nt.push(v); for (let i = 0; i < t.caras.length / 3; i++) nm.push(t.mat); }
  const T2 = new Uint32Array(T.length + nt.length), M2 = new Int16Array(M.length + nm.length); T2.set(T); T2.set(nt, T.length); M2.set(M); M2.set(nm, M.length);
  if (extra.length) { const P2 = new Float32Array(P.length + extra.length); P2.set(P); P2.set(extra, P.length); P = P2; }
  return { P, T: T2, M: M2, hechos, fallos, curvas: tapas.filter(t => t.curva).length };
}

// ---------- Tapas curvas ----------
// Una tapa grande copia la curva de la piel que rodea el agujero: se ajusta una superficie suave (polinomio de grado 2 o 3
// sobre el plano del agujero) a los puntos de alrededor, sin pasar por pliegues marcados, y la diferencia que quede en
// el contorno se reparte hacia dentro. Si la zona no se parece a una superficie suave, o la tapa chocaría con la
// figura, se queda la tapa plana.
function curvarTapas(P, T, tapas) {
  const grandes = tapas.filter(t => t.b.length >= 14).sort((a, b) => b.b.length - a.b.length).slice(0, 60), N = P.length / 3, extra = [];
  for (const t of grandes) {
    const n = t.b.length, pos = [], loc = new Map(); t.b.forEach((v, i) => { loc.set(v, i); pos.push(P[3 * v], P[3 * v + 1], P[3 * v + 2]); }); let F = t.caras.map(v => loc.get(v));
    const c = [0, 0, 0], w = [0, 0, 0]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) c[k] += pos[3 * i + k] / n;
    let area = 0; for (let f = 0; f < F.length; f += 3) { const m = nor(pos, F[f], F[f + 1], F[f + 2]); area += m[3]; for (let k = 0; k < 3; k++) w[k] += m[k] * m[3]; } const wl = Math.hypot(...w); if (!(wl > .8 * area)) continue; // agujero muy alabeado
    for (let k = 0; k < 3; k++) w[k] /= wl; const u = Math.abs(w[0]) < .8 ? [0, w[2], -w[1]] : [-w[2], 0, w[0]], ul = Math.hypot(...u); for (let k = 0; k < 3; k++) u[k] /= ul; const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const R = Math.sqrt(area / Math.PI), en = (x, y, z) => { const a = x - c[0], b = y - c[1], d = z - c[2]; return [(a * u[0] + b * u[1] + d * u[2]) / R, (a * v[0] + b * v[1] + d * v[2]) / R, (a * w[0] + b * w[1] + d * w[2]) / R]; };
    let per = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; per += Math.hypot(pos[3 * i] - pos[3 * j], pos[3 * i + 1] - pos[3 * j + 1], pos[3 * i + 2] - pos[3 * j + 2]); }
    // piel de alrededor: caras a menos de 1,9 radios, unidas al contorno sin cruzar pliegues de más de 35°
    const lim = (1.9 * R) ** 2, cer = v => (P[3 * v] - c[0]) ** 2 + (P[3 * v + 1] - c[1]) ** 2 + (P[3 * v + 2] - c[2]) ** 2, caras = [], ari = new Map(); for (let f = 0; f < T.length; f += 3) if (cer(T[f]) < lim && cer(T[f + 1]) < lim && cer(T[f + 2]) < lim) caras.push(f);
    const nn = caras.map(f => nor(P, T[f], T[f + 1], T[f + 2])); caras.forEach((f, i) => { for (let k = 0; k < 3; k++) { const a = T[f + k], b = T[f + (k + 1) % 3], q = Math.min(a, b) * N + Math.max(a, b), l = ari.get(q); if (l) l.push(i); else ari.set(q, [i]); } });
    const vis = new Uint8Array(caras.length), cola = [], pts = new Map(), dw = i => nn[i][0] * w[0] + nn[i][1] * w[1] + nn[i][2] * w[2]; caras.forEach((f, i) => { if (dw(i) > .35 && (loc.has(T[f]) || loc.has(T[f + 1]) || loc.has(T[f + 2]))) { vis[i] = 1; cola.push(i); } });
    for (let q = 0; q < cola.length; q++) { const i = cola[q], f = caras[i]; for (let k = 0; k < 3; k++) { const a = T[f + k], b = T[f + (k + 1) % 3]; if (!pts.has(a)) pts.set(a, 0); pts.set(a, pts.get(a) + nn[i][3] / 3); pts.has(b) || pts.set(b, 0); for (const j of ari.get(Math.min(a, b) * N + Math.max(a, b))) if (!vis[j] && dw(j) > .35 && nn[i][0] * nn[j][0] + nn[i][1] * nn[j][1] + nn[i][2] * nn[j][2] > .82) { vis[j] = 1; cola.push(j); } } }
    if (pts.size < 30) continue; const Q = []; for (const [k, a] of pts) { const p = en(P[3 * k], P[3 * k + 1], P[3 * k + 2]); p.push((a + 1e-9) * Math.exp(-((Math.hypot(p[0], p[1]) - 1) ** 2) * 3)); Q.push(p); }
    const base = g => (x, y) => { const o = [1, x, y, x * x, x * y, y * y]; if (g > 2) o.push(x * x * x, x * x * y, x * y * y, y * y * y); return o; };
    const ajustar = g => { const B = base(g), m = B(0, 0).length, A = Array.from({ length: m }, () => new Float64Array(m + 1)); let sw = 0; for (const [x, y, z, p] of Q) { const o = B(x, y); sw += p; for (let i = 0; i < m; i++) { for (let j = 0; j < m; j++) A[i][j] += p * o[i] * o[j]; A[i][m] += p * o[i] * z; } }
      for (let i = 0; i < m; i++) A[i][i] += sw * (i > 5 ? 3e-3 : 1e-6); for (let i = 0; i < m; i++) { let q = i; for (let r = i + 1; r < m; r++) if (Math.abs(A[r][i]) > Math.abs(A[q][i])) q = r; [A[i], A[q]] = [A[q], A[i]]; if (Math.abs(A[i][i]) < 1e-14) return null; for (let r = 0; r < m; r++) if (r !== i) { const e = A[r][i] / A[i][i]; for (let j = i; j <= m; j++) A[r][j] -= e * A[i][j]; } }
      const k = A.map((a, i) => a[m] / a[i]), h = (x, y) => { const o = B(x, y); let z = 0; for (let i = 0; i < m; i++) z += k[i] * o[i]; return z; }; let e = 0; for (const [x, y, z, p] of Q) e += p * (z - h(x, y)) ** 2; return { h, e: Math.sqrt(e / sw) }; };
    const g2 = ajustar(2), g3 = Q.length > 120 ? ajustar(3) : null, S = g3 && g3.e < .7 * g2?.e ? g3 : g2; if (!S || S.e > .06) continue;
    const lado = Math.max(per / n, Math.sqrt(area / 1600)); if (area < 3 * lado * lado) continue; F = refinar(pos, F.slice(), lado * 1.35, n); const ni = pos.length / 3; if (ni === n) continue;
    // diferencia en el contorno, repartida hacia dentro (membrana)
    const ve = Array.from({ length: ni }, () => new Set()); for (let e = 0; e < F.length; e++) { const a = F[e], b = F[sig(e)]; ve[a].add(b); ve[b].add(a); } const ll = ve.map(s => [...s]), L = []; for (let i = 0; i < ni; i++) L.push(en(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]));
    // reparte también los puntos dentro del plano, para que los triángulos queden parejos
    for (let it = 0; it < 60; it++) for (let i = n; i < ni; i++) { let x = 0, y = 0; for (const j of ll[i]) { x += L[j][0]; y += L[j][1]; } L[i][0] = x / ll[i].length; L[i][1] = y / ll[i].length; }
    const d = new Float64Array(ni); for (let i = 0; i < n; i++) d[i] = L[i][2] - S.h(L[i][0], L[i][1]); for (let it = 0; it < 800; it++) { let mx = 0; for (let i = n; i < ni; i++) { let q = 0; for (const j of ll[i]) q += d[j]; q /= ll[i].length; const z = d[i] + 1.7 * (q - d[i]); mx = Math.max(mx, Math.abs(z - d[i])); d[i] = z; } if (mx < 1e-6) break; }
    const y = Float64Array.from(pos); let bien = true; for (let i = n; i < ni; i++) { const z = (S.h(L[i][0], L[i][1]) + d[i]) * R, a = L[i][0] * R, b = L[i][1] * R; if (!Number.isFinite(z) || Math.abs(z) > 1.2 * R) { bien = false; break; } for (let k = 0; k < 3; k++) y[3 * i + k] = c[k] + a * u[k] + b * v[k] + z * w[k]; }
    if (!bien) continue; let malas = 0; for (let f = 0; f < F.length; f += 3) { const m = nor(y, F[f], F[f + 1], F[f + 2]); if (m[0] * w[0] + m[1] * w[1] + m[2] * w[2] < .05) malas++; } if (malas > .01 * F.length / 3 || choca(P, T, t.b, y, F)) continue;
    const b0 = N + extra.length / 3; for (let i = 3 * n; i < 3 * ni; i++) extra.push(y[i]); t.caras = F.map(i => i < n ? t.b[i] : b0 + i - n); t.curva = true;
  }
  return extra;
}
// Parte las aristas largas de dentro y gira las que mejoran los triángulos (Delaunay). Los primeros n puntos son el contorno.
function refinar(pos, F, lim, n) {
  const d = (a, b) => Math.hypot(pos[3 * a] - pos[3 * b], pos[3 * a + 1] - pos[3 * b + 1], pos[3 * a + 2] - pos[3 * b + 2]);
  const mapa = () => { const m = new Map(); for (let e = 0; e < F.length; e++) { const a = F[e], b = F[sig(e)], k = Math.min(a, b) * 1e6 + Math.max(a, b); const l = m.get(k); if (l) l.push(e); else m.set(k, [e]); } return m; };
  const cosA = (a, b, c) => { const x = d(c, a), y = d(c, b), z = d(a, b); return (x * x + y * y - z * z) / (2 * x * y || 1e-30); }; // ángulo en c
  const girar = () => { for (let v = 0; v < 12; v++) { let g = 0; const m = mapa(), tocada = new Set(); for (const [, l] of m) { if (l.length !== 2) continue; const [e, h] = l, f = (e / 3) | 0, q = (h / 3) | 0; if (tocada.has(f) || tocada.has(q)) continue; const a = F[e], b = F[sig(e)], c = F[sig(sig(e))], o = F[sig(sig(h))]; if (c === o || F[h] === a) continue;
      if (Math.acos(Math.max(-1, Math.min(1, cosA(a, b, c)))) + Math.acos(Math.max(-1, Math.min(1, cosA(a, b, o)))) <= Math.PI + 1e-3) continue; if (m.has(Math.min(c, o) * 1e6 + Math.max(c, o))) continue;
      const n1 = nor(pos, a, b, c), n2 = nor(pos, b, a, o), m1 = nor(pos, a, o, c), m2 = nor(pos, o, b, c), s = (p, r) => p[0] * r[0] + p[1] * r[1] + p[2] * r[2]; if (s(n1, n2) > 0 && (s(m1, n1) <= 0 || s(m2, n1) <= 0)) continue;
      F[3 * f] = a; F[3 * f + 1] = o; F[3 * f + 2] = c; F[3 * q] = o; F[3 * q + 1] = b; F[3 * q + 2] = c; tocada.add(f); tocada.add(q); g++; } if (!g) break; } };
  girar();
  for (let vuelta = 0; vuelta < 30 && pos.length / 3 < 6000; vuelta++) { const l = []; for (const [, x] of mapa()) if (x.length === 2) { const L = d(F[x[0]], F[sig(x[0])]); if (L > lim) l.push([L, x]); } if (!l.length) break; l.sort((a, b) => b[0] - a[0]); const usada = new Set(), mas = [];
    for (const [, [e, h]] of l) { const f = (e / 3) | 0, q = (h / 3) | 0; if (usada.has(f) || usada.has(q)) continue; usada.add(f); usada.add(q); const a = F[e], b = F[sig(e)], c = F[sig(sig(e))], o = F[sig(sig(h))], m = pos.length / 3; pos.push((pos[3 * a] + pos[3 * b]) / 2, (pos[3 * a + 1] + pos[3 * b + 1]) / 2, (pos[3 * a + 2] + pos[3 * b + 2]) / 2);
      F[3 * f] = a; F[3 * f + 1] = m; F[3 * f + 2] = c; F[3 * q] = b; F[3 * q + 1] = m; F[3 * q + 2] = o; mas.push(m, b, c, m, a, o); }
    for (const v of mas) F.push(v); girar(); }
  return F;
}
// ¿La tapa cruza la figura? Aristas de la tapa contra caras cercanas y al revés (sin contar las que tocan el contorno).
function choca(P, T, b, y, F) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < y.length; i++) { const k = i % 3; if (y[i] < lo[k]) lo[k] = y[i]; if (y[i] > hi[k]) hi[k] = y[i]; }
  const enB = new Set(b), cerca = []; for (let f = 0; f < T.length; f += 3) { let fuera = false; for (let k = 0; k < 3 && !fuera; k++) { const p = P[3 * T[f] + k], q = P[3 * T[f + 1] + k], r = P[3 * T[f + 2] + k]; if (Math.max(p, q, r) < lo[k] || Math.min(p, q, r) > hi[k]) fuera = true; } if (!fuera && !(enB.has(T[f]) || enB.has(T[f + 1]) || enB.has(T[f + 2]))) cerca.push(f); }
  if (!cerca.length) return false; const c = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 24 || 1, celdas = new Map(), caja = (p, q, r, fn) => { const a = [0, 1, 2].map(k => Math.max(0, Math.floor((Math.min(p[k], q[k], r[k]) - lo[k]) / c))), z = [0, 1, 2].map(k => Math.min(24, Math.floor((Math.max(p[k], q[k], r[k]) - lo[k]) / c))); for (let i = a[0]; i <= z[0]; i++) for (let j = a[1]; j <= z[1]; j++) for (let k = a[2]; k <= z[2]; k++) if (fn(i * 676 + j * 26 + k)) return true; return false; };
  const v = i => [P[3 * i], P[3 * i + 1], P[3 * i + 2]], u = i => [y[3 * i], y[3 * i + 1], y[3 * i + 2]];
  for (const f of cerca) caja(v(T[f]), v(T[f + 1]), v(T[f + 2]), k => { const l = celdas.get(k); if (l) l.push(f); else celdas.set(k, [f]); return false; });
  const corta = (p, q, a, b2, c2) => { const dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], e1 = [b2[0] - a[0], b2[1] - a[1], b2[2] - a[2]], e2 = [c2[0] - a[0], c2[1] - a[1], c2[2] - a[2]], hx = dy * e2[2] - dz * e2[1], hy = dz * e2[0] - dx * e2[2], hz = dx * e2[1] - dy * e2[0], A = e1[0] * hx + e1[1] * hy + e1[2] * hz; if (Math.abs(A) < 1e-14) return false; const s = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], U = (s[0] * hx + s[1] * hy + s[2] * hz) / A; if (U < 0 || U > 1) return false; const qx = s[1] * e1[2] - s[2] * e1[1], qy = s[2] * e1[0] - s[0] * e1[2], qz = s[0] * e1[1] - s[1] * e1[0], V = (dx * qx + dy * qy + dz * qz) / A; if (V < 0 || U + V > 1) return false; const t = (e2[0] * qx + e2[1] * qy + e2[2] * qz) / A; return t >= 0 && t <= 1; };
  for (let f = 0; f < F.length; f += 3) { const a = u(F[f]), b2 = u(F[f + 1]), c2 = u(F[f + 2]);
    if (caja(a, b2, c2, k => { for (const g of celdas.get(k) || []) { const p = v(T[g]), q = v(T[g + 1]), r = v(T[g + 2]); if (corta(a, b2, p, q, r) || corta(b2, c2, p, q, r) || corta(c2, a, p, q, r) || corta(p, q, a, b2, c2) || corta(q, r, a, b2, c2) || corta(r, p, a, b2, c2)) return true; } return false; })) return true; }
  return false;
}

// Trozos sueltos y abiertos de muy pocas caras (migas de una grieta).
function migas(P, T, M, max = 4) {
  const topo = topologia({ pos: P, tri: T }); if (!topo.abiertas) return { T, M, n: 0 };
  const c = componentes({ pos: P, tri: T }, topo), k = new Uint32Array(c.n), ab = new Uint8Array(c.n); for (const i of c.id) k[i]++; for (let h = 0; h < T.length; h++) if (topo.gemela[h] === -1) ab[c.id[(h / 3) | 0]] = 1;
  const q = new Uint8Array(M.length); let n = 0; for (let f = 0; f < M.length; f++) if (ab[c.id[f]] && k[c.id[f]] <= max && k[c.id[f]] < M.length) { q[f] = 1; n++; }
  return n ? { ...copiaSin(T, M, q), n } : { T, M, n };
}
// Remate: borra el anillo de caras de cada arista que sigue mal y los trozos abiertos diminutos, y vuelve a tapar.
function rematar(P, T, M, vueltas = 5) {
  let hechos = 0, borradas = 0, fallos = 0;
  for (let r = 0; r < vueltas; r++) { const topo = topologia({ pos: P, tri: T }); if (!topo.abiertas && !topo.noVariedad) break;
    const mv = new Uint8Array(P.length / 3), ab = new Uint8Array(M.length); for (let h = 0; h < T.length; h++) if (topo.gemela[h] < 0) { ab[(h / 3) | 0] = 1; if (topo.gemela[h] === -2 || r > 0) mv[T[h]] = mv[T[sig(h)]] = 1; }
    const c = componentes({ pos: P, tri: T }, topo), k = new Uint32Array(c.n), a2 = new Uint8Array(c.n), q = new Uint8Array(M.length); for (let f = 0; f < M.length; f++) { k[c.id[f]]++; if (ab[f]) a2[c.id[f]] = 1; }
    let n = 0; for (let f = 0; f < M.length; f++) if ((a2[c.id[f]] && k[c.id[f]] <= 12) || mv[T[3 * f]] || mv[T[3 * f + 1]] || mv[T[3 * f + 2]]) { q[f] = 1; n++; } if (n === M.length) break;
    const s = copiaSin(T, M, q); borradas += n; const t = tapar(P, s.T, s.M); P = t.P; T = t.T; M = t.M; hechos += t.hechos; fallos = t.fallos; }
  return { P, T, M, hechos, borradas, fallos };
}

// sopa: 9 números por cara; mat: material de cada cara. Devuelve la sopa reparada, ordenada por material, con sus normales.
export function repararSopa(sopa, mat0, { progreso = () => {}, curvar = true } = {}) {
  const nf0 = sopa.length / 9; if (!nf0) throw Error('La pieza no tiene triángulos.');
  const inf = { triangulosAntes: nf0, unidos: 0, degenerados: 0, repetidos: 0, grietas: 0, volteadas: 0, agujeros: 0, curvas: 0, sinCerrar: 0, migas: 0, rehechas: 0 };
  progreso('Uniendo vértices duplicados…');
  const s = soldar(sopa); let P = s.malla.pos, T = s.malla.tri, M = Int16Array.from(s.origen, f => mat0 ? mat0[f] : 0); inf.degenerados = s.degenerados; inf.unidos = nf0 * 3 - P.length / 3;
  const pon = r => { T = r.T; M = r.M; if (r.P) P = r.P; return r; }; pon(limpiar(T, M, inf));
  const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < a[k]) a[k] = P[i]; if (P[i] > b[k]) b[k] = P[i]; } const diag = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const t0 = topologia({ pos: P, tri: T }), mala = t0.abiertas || t0.noVariedad, bordes = []; inf.bordesAbiertos = t0.abiertas; inf.noVariedad = t0.noVariedad;
  for (let h = 0; h < T.length && bordes.length < 3.6e5; h++) if (t0.gemela[h] < 0) for (const v of [T[h], T[sig(h)]]) bordes.push(P[3 * v], P[3 * v + 1], P[3 * v + 2]);
  if (mala) { progreso('Cosiendo grietas…');
    for (const e of [.25, 1]) { const r = fusionar(P, T, { tolMax: diag * 1e-4 * e, piso: diag * 2e-6 }); if (r.n) { T = r.T; inf.grietas += r.n; pon(limpiar(T, M, inf)); } }
    for (let i = 0; i < 3; i++) { const r = pon(partirEnT(P, T, M, diag * 2e-5)); inf.grietas += r.n; if (!r.n) break; pon(limpiar(T, M, inf)); }
    inf.migas = pon(migas(P, T, M)).n; }
  progreso('Orientando las caras…'); T = orientarTodo(P, T, inf);
  const cen = [0, 1, 2].map(k => (a[k] + b[k]) / 2), vol = () => { let v = 0; for (let f = 0; f < T.length; f += 3) { const q = [0, 1, 2].map(j => [0, 1, 2].map(k => P[3 * T[f + j] + k] - cen[k])); v += q[0][0] * (q[1][1] * q[2][2] - q[1][2] * q[2][1]) - q[0][1] * (q[1][0] * q[2][2] - q[1][2] * q[2][0]) + q[0][2] * (q[1][0] * q[2][1] - q[1][1] * q[2][0]); } return v / 6; };
  inf.volumenAntes = vol(); // ya con las caras bien orientadas: así se compara la forma y no el sentido de las caras
  if (mala) { progreso('Cerrando agujeros…'); const t = pon(tapar(P, T, M, { curvar })); inf.agujeros = t.hechos; inf.curvas = t.curvas || 0; const q = pon(rematar(P, T, M)); inf.rehechas = q.borradas; const f = topologia({ pos: P, tri: T }); inf.sinCerrar = f.abiertas || f.noVariedad ? Math.max(1, t.fallos) : 0; }
  inf.volumenDespues = vol();
  // salida ordenada por material (conteo, sin ordenar millones de índices)
  progreso('Terminando…'); const nf = M.length, cuenta = new Map(); for (const m of M) cuenta.set(m, (cuenta.get(m) || 0) + 1); const grupos = [], sitio = new Map(); let ini = 0; for (const m of [...cuenta.keys()].sort((x, y) => x - y)) { sitio.set(m, ini); grupos.push([ini, cuenta.get(m), m]); ini += cuenta.get(m); }
  const out = new Float32Array(9 * nf), nrm = new Float32Array(9 * nf);
  for (let f = 0; f < nf; f++) { const i = sitio.get(M[f]); sitio.set(M[f], i + 1); const n = nor(P, T[3 * f], T[3 * f + 1], T[3 * f + 2]); for (let k = 0; k < 3; k++) { const v = T[3 * f + k]; for (let c = 0; c < 3; c++) { out[9 * i + 3 * k + c] = P[3 * v + c]; nrm[9 * i + 3 * k + c] = n[c]; } } }
  inf.triangulosDespues = nf; const at = { array: out, count: 3 * nf, itemSize: 3 };
  const despues = analyzeMeshGeometry({ getAttribute: () => at, index: null }, { tolerance: 1e-6, maxTriangles: 4000000, degenerateEdges: true });
  return { posiciones: out, normales: nrm, grupos, informe: inf, bordes: Float32Array.from(bordes), despues };
}

// ---------- Desde la página ----------
// Repara una geometría de Three.js en un trabajador. «cancelar.fn» queda con la función que lo detiene.
export class ReparacionCancelada extends Error { constructor() { super('Reparación cancelada.'); this.cancelada = true; } }
export async function repararGeometria(THREE, geometry, { progreso = () => {}, cancelar = {} } = {}) {
  const pos = geometry.getAttribute('position'), idx = geometry.getIndex(), nf = (idx ? idx.count : pos.count) / 3; if (!nf) throw Error('La pieza no tiene triángulos.');
  const directa = !idx && pos.itemSize === 3 && pos.array instanceof Float32Array && !pos.isInterleavedBufferAttribute;
  const sopa = directa ? pos.array.slice(0, 9 * nf) : new Float32Array(9 * nf), mat = new Int16Array(nf);
  if (!directa) for (let e = 0; e < 3 * nf; e++) { const v = idx ? idx.getX(e) : e; sopa[3 * e] = pos.getX(v); sopa[3 * e + 1] = pos.getY(v); sopa[3 * e + 2] = pos.getZ(v); }
  for (const g of geometry.groups) for (let f = g.start / 3; f < Math.min(nf, (g.start + g.count) / 3); f++) mat[f] = g.materialIndex ?? 0;
  const r = await new Promise((ok, mal) => {
    let w; const directo = () => { try { ok(repararSopa(sopa, mat, { progreso })); } catch (e) { mal(e); } };
    try { w = new Worker(new URL('./reparar-rapido.js?v=20261229b', import.meta.url), { type: 'module' }); } catch { return directo(); }
    let vivo = false; const fin = () => { w.terminate(); cancelar.fn = null; };
    cancelar.fn = () => { fin(); mal(new ReparacionCancelada()); };
    w.onmessage = ({ data }) => { vivo = true; if (data.listo) return w.postMessage({ reparar: true, sopa, mat }); if (data.progreso) return progreso(data.progreso); fin(); data.error ? mal(Error(data.error)) : ok(data.r); };
    w.onerror = e => { e.preventDefault?.(); fin(); vivo ? mal(Error(e.message || 'el equipo se quedó sin memoria')) : directo(); }; // si el trabajador no arranca, se repara aquí
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(r.posiciones, 3)); g.setAttribute('normal', new THREE.BufferAttribute(r.normales, 3));
  for (const [i, n, m] of r.grupos) g.addGroup(3 * i, 3 * n, m); g.computeBoundingBox();
  return { geometry: g, informe: r.informe, bordes: r.bordes, despues: r.despues };
}
if (typeof window === 'undefined' && typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof WorkerGlobalScope !== 'undefined') {
  self.onmessage = ({ data }) => { if (!data?.reparar) return; try { const r = repararSopa(data.sopa, data.mat, { progreso: t => self.postMessage({ progreso: t }) }); self.postMessage({ r }, [r.posiciones.buffer, r.normales.buffer, r.bordes.buffer]); } catch (e) { self.postMessage({ error: e.message || String(e) }); } };
  self.postMessage({ listo: true });
}
