// «Raya»: el usuario traza una línea corta que cruza el surco entre dos partes y se busca el corte que rodea la parte.
// 1) La pieza se agrupa en ~9 mil parches. 2) Se reparte un «calor» desde el principio (1) hasta el final (0) de la raya,
// que casi no pasa por los surcos. 3) De todas las curvas de nivel se elige la que mejor sigue los surcos.
// 4) El borde se afina cara a cara con un corte mínimo en una franja alrededor.
import { flujoMaximo } from './reglas.js?v=20261229a';

export function separarPorRaya({ m, gem, area, h, et, L, inicio, final, parches = 9000 }) {
  const P = m.pos, T = m.tri, nf = et.length; let tot = 0, n0 = 0; for (let f = 0; f < nf; f++) if (et[f] === L) { tot += area[f]; n0++; }
  if (n0 < 60 || !inicio.length || !final.length) return null;
  const cen = f => [0, 1, 2].map(k => (P[3 * T[3 * f] + k] + P[3 * T[3 * f + 1] + k] + P[3 * T[3 * f + 2] + k]) / 3), largo = (f, k) => { const u = 3 * T[3 * f + k], v = 3 * T[3 * f + (k + 1) % 3]; return Math.hypot(P[u] - P[v], P[u + 1] - P[v + 1], P[u + 2] - P[v + 2]); };
  // coste de cortar por una arista: 1 en zona lisa, casi 0 en un surco, alto en un lomo
  const g = (f, F) => { const x = Math.max(h[f], h[F]); return x > 0 ? .03 + .97 * Math.exp(-x / .03) : 1 + Math.min(2, -x / .05); };
  // 1) parches: crecimiento desde semillas repartidas por área; no cruzan los surcos marcados si pueden evitarlo
  const id = new Int32Array(nf).fill(-1), paso = tot / Math.min(parches, n0 / 4), cola = []; let ac = 0, n = 0;
  for (const f of [...inicio, ...final]) if (id[f] < 0) { id[f] = n++; cola.push(f); }
  for (let f = 0; f < nf; f++) if (et[f] === L && id[f] < 0) { ac += area[f]; if (ac >= paso) { ac -= paso; id[f] = n++; cola.push(f); } }
  const tarde = []; const crecer = c => { for (let i = 0; i < c.length; i++) { const f = c[i]; for (let k = 0; k < 3; k++) { const q = gem[3 * f + k]; if (q < 0) continue; const F = (q / 3) | 0; if (et[F] !== L || id[F] >= 0) continue; if (c === cola && Math.max(h[f], h[F]) > .02) { tarde.push(f); continue; } id[F] = id[f]; c.push(F); } } };
  crecer(cola); crecer(tarde.slice());
  // 2) grafo de parches
  const M = new Map(), A = new Float64Array(n);
  for (let f = 0; f < nf; f++) { if (id[f] < 0) continue; A[id[f]] += area[f]; for (let k = 0; k < 3; k++) { const q = gem[3 * f + k]; if (q < 0) continue; const F = (q / 3) | 0; if (id[F] < 0 || id[F] <= id[f]) continue; const c = id[f] * 65536 + id[F], l = largo(f, k); let e = M.get(c); if (!e) M.set(c, e = [0, 0]); e[0] += l; e[1] += l * g(f, F); } }
  const E = M.size, eu = new Int32Array(E), ev = new Int32Array(E), el = new Float64Array(E), ec = new Float64Array(E); { let i = 0; for (const [c, e] of M) { eu[i] = (c / 65536) | 0; ev[i] = c % 65536; el[i] = e[0]; ec[i] = e[1]; i++; } }
  const fijo = new Int8Array(n); for (const f of inicio) fijo[id[f]] = 1; for (const f of final) if (!fijo[id[f]]) fijo[id[f]] = -1;
  if (!fijo.includes(-1)) return null;
  // calor por gradiente conjugado (la conducción baja mucho en los surcos)
  const w = Float64Array.from(ec, (c, i) => { const q = c / el[i]; return el[i] * q * q; }), x = new Float64Array(n), r = new Float64Array(n), z = new Float64Array(n), p = new Float64Array(n), Ap = new Float64Array(n), D = new Float64Array(n).fill(1e-12);
  for (let i = 0; i < n; i++) x[i] = fijo[i] === 1 ? 1 : fijo[i] === -1 ? 0 : .5;
  const mul = (v, o) => { o.fill(0); for (let i = 0; i < E; i++) { const d = w[i] * (v[eu[i]] - v[ev[i]]); o[eu[i]] += d; o[ev[i]] -= d; } for (let i = 0; i < n; i++) if (fijo[i]) o[i] = 0; };
  for (let i = 0; i < E; i++) { D[eu[i]] += w[i]; D[ev[i]] += w[i]; }
  mul(x, Ap); let rz = 0; for (let i = 0; i < n; i++) { r[i] = fijo[i] ? 0 : -Ap[i]; z[i] = r[i] / D[i]; p[i] = z[i]; rz += r[i] * z[i]; } const r0 = rz;
  for (let it = 0; it < 1500 && rz > 1e-10 * r0 && rz > 0; it++) { mul(p, Ap); let pa = 0; for (let i = 0; i < n; i++) pa += p[i] * Ap[i]; if (!(pa > 0)) break; const al = rz / pa; let nz = 0; for (let i = 0; i < n; i++) { x[i] += al * p[i]; r[i] -= al * Ap[i]; z[i] = r[i] / D[i]; nz += r[i] * z[i]; } const be = nz / rz; rz = nz; for (let i = 0; i < n; i++) p[i] = z[i] + be * p[i]; }
  // 3) la mejor curva de nivel: coste medio por mm (surco) y que no sea una mota junto a la raya
  const ord = Int32Array.from({ length: n }, (_, i) => i).sort((a, b) => x[b] - x[a]), pos = new Int32Array(n); ord.forEach((v, i) => { pos[v] = i; });
  const dC = new Float64Array(n + 1), dL = new Float64Array(n + 1); for (let i = 0; i < E; i++) { const a = Math.min(pos[eu[i]], pos[ev[i]]), b = Math.max(pos[eu[i]], pos[ev[i]]); dC[a] += ec[i]; dC[b] -= ec[i]; dL[a] += el[i]; dL[b] -= el[i]; }
  let c = 0, l = 0, s = 0, mejor = null; for (let i = 0; i < n - 1; i++) { c += dC[i]; l += dL[i]; s += A[ord[i]]; const mn = Math.min(s, tot - s), u = x[ord[i]]; if (u > .995 || u < .005 || mn < tot * 2e-4 || !(l > 0)) continue; const salto = x[ord[i]] - x[ord[i + 1]], q = (c / l) * (1 + .15 * l / Math.sqrt(mn)) / (1 + 6 * salto); if (!mejor || q < mejor.q) mejor = { q, i, surco: c / l, largo: l }; }
  if (!mejor) return null;
  const lado = new Int8Array(nf); for (let f = 0; f < nf; f++) if (id[f] >= 0) lado[f] = pos[id[f]] <= mejor.i ? 1 : 2;
  // trozos sueltos: cada lado se queda con lo conectado a su punta de la raya
  { const vis = new Uint8Array(nf); for (const [sem, k] of [[inicio, 1], [final, 2]]) { const q = sem.filter(f => lado[f] === k); q.forEach(f => { vis[f] = 1; }); while (q.length) { const f = q.pop(); for (let j = 0; j < 3; j++) { const t = gem[3 * f + j]; if (t < 0) continue; const F = (t / 3) | 0; if (!vis[F] && lado[F] === k) { vis[F] = 1; q.push(F); } } } } for (let f = 0; f < nf; f++) if (lado[f] && !vis[f]) lado[f] = 3 - lado[f]; }
  // 4) afinado en una franja de ~1,5 % del tamaño alrededor del borde
  const ancho = Math.max(4 * Math.sqrt(tot / n0), .035 * Math.sqrt(tot)), dist = new Float32Array(nf).fill(Infinity); let fr = [];
  for (let f = 0; f < nf; f++) if (lado[f]) for (let k = 0; k < 3; k++) { const q = gem[3 * f + k]; if (q >= 0 && lado[(q / 3) | 0] === 3 - lado[f]) { dist[f] = 0; fr.push(f); break; } }
  while (fr.length) { const s2 = []; for (const f of fr) { const cf = cen(f); for (let k = 0; k < 3; k++) { const q = gem[3 * f + k]; if (q < 0) continue; const F = (q / 3) | 0; if (!lado[F]) continue; const cF = cen(F), d = dist[f] + Math.hypot(cf[0] - cF[0], cf[1] - cF[1], cf[2] - cF[2]); if (d < dist[F] - 1e-6 && d < ancho) { dist[F] = d; s2.push(F); } } } fr = s2; }
  const nod = new Int32Array(nf).fill(-1), B = []; for (let f = 0; f < nf; f++) if (dist[f] < ancho) { nod[f] = B.length; B.push(f); }
  if (B.length < 400000) { const N = B.length, ar = []; for (let i = 0; i < N; i++) { const f = B[i]; for (let k = 0; k < 3; k++) { const q = gem[3 * f + k]; if (q < 0) continue; const F = (q / 3) | 0; if (!lado[F]) continue; if (nod[F] < 0) { if (lado[f] === 1) ar.push(N, i, 1e9, 0); else ar.push(i, N + 1, 1e9, 0); } else if (F > f) { const v = largo(f, k) * g(f, F); ar.push(i, nod[F], v, v); } } }
    for (const f of inicio) if (nod[f] >= 0 && lado[f] === 1) ar.push(N, nod[f], 1e9, 0); for (const f of final) if (nod[f] >= 0 && lado[f] === 2) ar.push(nod[f], N + 1, 1e9, 0);
    const { ladoS } = flujoMaximo(N + 2, ar, N, N + 1); let a1 = 0; for (let i = 0; i < N; i++) if (ladoS[i]) a1++; if (a1 && a1 < N) for (let i = 0; i < N; i++) lado[B[i]] = ladoS[i] ? 1 : 2; }
  const caras = []; let aB = 0; for (let f = 0; f < nf; f++) if (lado[f] === 2) { caras.push(f); aB += area[f]; }
  return { lado, parte: aB / tot, surco: mejor.surco, largo: mejor.largo };
}
