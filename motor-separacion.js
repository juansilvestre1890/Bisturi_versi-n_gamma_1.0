// Láminas lisas: el motor en la Separación inteligente (opción experimental, apagada por defecto).
// Por cada color se recorren los lazos de su borde. Los que son «limpios» (un solo contorno, casi planos, sin
// enredos) se cortan con una lámina lisa del motor (holgura incluida), todos a la vez sobre el mismo sólido.
// Los demás bordes no se tocan: esas partes quedan con varios colores y siguen con la partición de siempre.
import { topologia } from './nucleo-malla.js?v=2.12';
import { planoMedio, base, remuestrear, mvc } from './motor.js?v=20261222a';
const etq = c => (c / 64) | 0, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// Lazos del borde de cada color: [{ L, vert:[v…], otro:[color al otro lado por arista…] }]
function lazosDeColor(m, C, G) {
  const T = m.tri, sig = h => h - h % 3 + (h % 3 + 1) % 3, visto = new Uint8Array(T.length), out = [];
  for (let h0 = 0; h0 < T.length; h0++) {
    const L = C[(h0 / 3) | 0]; if (visto[h0] || G[h0] < 0 || C[(G[h0] / 3) | 0] === L) continue;
    const vert = [], otro = []; let h = h0, n = 0;
    do { visto[h] = 1; vert.push(T[h]); otro.push(C[(G[h] / 3) | 0]);
      // siguiente arista del borde: se gira alrededor del vértice final sin salir del color
      let g = sig(h); while (G[g] >= 0 && C[(G[g] / 3) | 0] === L) g = sig(G[g]); h = g;
    } while (h !== h0 && !visto[h] && ++n < 1e6);
    if (h === h0) out.push({ L, vert, otro });
  }
  return out;
}
function suavizarLazo(P, sigma, paso = .25) { // gaussiana a lo largo del lazo
  const Q = remuestrear(P, paso), N = Q.length, R = Math.min(Math.ceil(3 * sigma / paso), (N >> 1) - 1), w = []; let s = 0;
  for (let k = -R; k <= R; k++) { const x = Math.exp(-((k * paso) ** 2) / (2 * sigma * sigma)); w.push(x); s += x; }
  return Q.map((_, i) => { const r = [0, 0, 0]; for (let k = -R; k <= R; k++) { const q = Q[(i + k + N) % N]; for (let c = 0; c < 3; c++) r[c] += q[c] * w[k + R] / s; } return r; });
}
const largo = P => P.reduce((s, p, i) => s + dist(p, P[(i + 1) % P.length]), 0);
function cruces(Q) { let n = 0; const N = Q.length, o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < N; i++) for (let j = i + 2; j < N; j++) { if (i === 0 && j === N - 1) continue; const a = Q[i], b = Q[i + 1], c = Q[j], d = Q[(j + 1) % N]; if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) n++; } return n; }
const dentroPol = (Q, a, b) => { let x = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const A = Q[i], B = Q[j]; if ((A[1] > b) !== (B[1] > b) && a < (B[0] - A[0]) * (b - A[1]) / (B[1] - A[1]) + A[0]) x = !x; } return x; };

// Nota de limpieza de un lazo (o el motivo por el que no vale).
export function evaluarLazo(m, z, o) {
  const P0 = z.vert.map(v => [m.pos[3 * v], m.pos[3 * v + 1], m.pos[3 * v + 2]]), l0 = largo(P0);
  const r = { ...z, l0 }; if (l0 < o.minLargo) return { ...r, motivo: 'muy pequeño' };
  const S = suavizarLazo(P0, o.sigma), l = largo(S), { c, n } = planoMedio(S), { u, w } = base(n);
  const Q = S.map(p => { const q = sub(p, c); return [dot(q, u), dot(q, w)]; }), hs = S.map(p => dot(sub(p, c), n));
  let A = 0; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; A += a[0] * b[1] - a[1] * b[0]; } A = Math.abs(A / 2);
  const rad = Math.sqrt(A / Math.PI), rms = Math.sqrt(hs.reduce((s, x) => s + x * x, 0) / hs.length), hmax = Math.max(...hs.map(Math.abs)), cr = cruces(Q.filter((_, i) => i % 2 === 0)), redondez = 4 * Math.PI * A / (l * l);
  Object.assign(r, { puntos: S, l, c, n, rad, rms, hmax, cruces: cr, redondez, colores: [...new Set(z.otro)] });
  if (cr) r.motivo = 'se cruza (enredado)'; else if (redondez < o.minRedondez) r.motivo = 'contorno enredado'; else if (rms / rad > o.maxCurva) r.motivo = 'demasiado curvo';
  r.nota = rms / rad + (1 - redondez) * .3; return r;
}


const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], uni = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, mas = (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
// Dirección de salida al aire en cada punto del lazo: media de las normales de la piel a los dos lados (en un pliegue
// es la bisectriz: la lámina sale por la rendija en vez de cortar el dobladillo).
function salidas(m, C, z, vecinas) {
  const P = m.pos, T = m.tri, V = z.vert, idx = new Map(V.map((v, i) => [v, i])), acum = V.map(() => [[0, 0, 0], [0, 0, 0]]);
  const nrm = f => { const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2]; return cruz([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]); };
  for (const [v, i] of idx) { let fr = [v]; const vis = new Set(fr); for (let r = 0; r < 3; r++) { const s = []; for (const x of fr) for (const f of vecinas(x)) { const n = nrm(f), l = C[f] === z.L ? 0 : 1; for (let k = 0; k < 3; k++) acum[i][l][k] += n[k]; for (let k = 0; k < 3; k++) { const y = T[3 * f + k]; if (!vis.has(y)) { vis.add(y); s.push(y); } } } fr = s; } }
  return V.map((v, i) => uni(mas(uni(acum[idx.get(v)][0]), uni(acum[idx.get(v)][1]))));
}
// Rayos cortos contra la piel cercana a un lazo (rejilla de 1 mm).
function rejillaPiel(m, pts, r) {
  const P = m.pos, T = m.tri, K = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512, cerca = new Set(), g = new Map(), R = Math.ceil(r);
  for (const p of pts) { const [x, y, z] = p.map(Math.floor); for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) for (let c = -R; c <= R; c++) cerca.add(K(x + a, y + b, z + c)); }
  for (let f = 0; f < T.length / 3; f++) { const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2], lo = [], hi = []; for (let k = 0; k < 3; k++) { lo.push(Math.floor(Math.min(P[a + k], P[b + k], P[c + k]))); hi.push(Math.floor(Math.max(P[a + k], P[b + k], P[c + k]))); }
    for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = K(x, y, z); if (cerca.has(k)) { const l = g.get(k); if (l) l.push(f); else g.set(k, [f]); } } }
  // distancia hasta salir al aire desde p en la dirección d (0 = ya está en el aire; Infinity = no sale en r mm)
  return (p, d, golpe = false) => { const vis = new Set(); let t = Infinity, sale = false; for (let s = 0; s <= r; s += .4) for (let q = 0; q < 1; q++) { const l = g.get(K(...[0, 1, 2].map(k => Math.floor(p[k] + d[k] * s)))); if (l) for (const f of l) { if (vis.has(f)) continue; vis.add(f);
      const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2], e1 = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], e2 = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]], h = cruz(d, e2), D = dot(e1, h); if (Math.abs(D) < 1e-12) continue; const o = [p[0] - P[a], p[1] - P[a + 1], p[2] - P[a + 2]], u = dot(o, h) / D; if (u < 0 || u > 1) continue; const q2 = cruz(o, e1), v = dot(d, q2) / D; if (v < 0 || u + v > 1) continue; const x = dot(e2, q2) / D; if (x > 1e-6 && x < t) { t = x; sale = D < 0 ? false : true; sale = dot(cruz(e1, e2), d) > 0; } }
      if (t < s - .8) break; }
    return golpe ? t : t === Infinity ? Infinity : sale ? t : 0; };
}
export function laminaBorde(W, z, dir, g, paso, extra, salir, faldon = 0) {
  const { c, n } = planoMedio(z.puntos), { u, w } = base(n), loc = p => { const q = sub(p, c); return [dot(q, u), dot(q, w), dot(q, n)]; }, alza = (a, b, h) => mas(mas(mas(c, u, a), w, b), n, h);
  const L = z.puntos.map(loc), k = Math.max(1, Math.ceil(L.length / 200)), Lr = L.filter((_, i) => i % k === 0), H0 = mvc(Lr.map(p => [p[0], p[1]]), Lr.map(p => p[2])), Q = L.map(p => [p[0], p[1]]);
  const hmin = Math.min(...L.map(p => p[2])) - 1, hmax = Math.max(...L.map(p => p[2])) + 1, gp = .5, memo = new Map(); // H en rejilla (rápido) + bilineal
  const nodo = (i, j) => { const q = (i + 5000) * 10007 + j + 5000; let h = memo.get(q); if (h === undefined) { h = Math.min(hmax, Math.max(hmin, H0(i * gp + 1e-5, j * gp + 1.3e-5))); if (!isFinite(h)) h = 0; memo.set(q, h); } return h; };
  const H = (a, b) => { const x = a / gp, y = b / gp, i = Math.floor(x), j = Math.floor(y), s = x - i, t = y - j; return (1 - s) * ((1 - t) * nodo(i, j) + t * nodo(i, j + 1)) + s * ((1 - t) * nodo(i + 1, j) + t * nodo(i + 1, j + 1)); };
  let area = 0; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; area += a[0] * b[1] - a[1] * b[0]; } const sg = area > 0 ? 1 : -1;
  let cs = new W.CrossSection([sg > 0 ? Q : Q.slice().reverse()], 'Positive'); if (faldon) { const c2 = cs.offset(faldon, 'Round', 2, 24); cs.delete(); cs = c2; } const pr = cs.extrude(1, 0, 0, [1, 1], true); cs.delete(); const fino = pr.refineToLength(paso); pr.delete();
  const e = .25, T0 = fino.warp(v => { const a = v[0], b = v[1], h = H(a, b), gx = (H(a + e, b) - H(a - e, b)) / (2 * e), gy = (H(a, b + e) - H(a, b - e)) / (2 * e); v[2] = h + v[2] * g * Math.sqrt(1 + gx * gx + gy * gy); }); fino.delete();
  const T1a = T0.transform([u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, n[0], n[1], n[2], 0, c[0], c[1], c[2], 1]); T0.delete();
  // La lámina refinada lleva más triángulos que el trozo de figura que corta: se aligera sin moverla más de 0,01 mm.
  const T1 = T1a.simplify(.01); T1a.delete();
  // Dirección de salida por punto: la que sale antes al aire, prefiriendo la bisectriz del pliegue.
  const NL = L.length, tgs = L.map((_, i) => uni(sub(z.puntos[(i + 1) % NL], z.puntos[(i + NL - 1) % NL]))), fue = L.map((_, i) => { const a = Q[(i + NL - 1) % NL], b = Q[(i + 1) % NL], t2 = uni([b[0] - a[0], b[1] - a[1], 0]); return mas(mas([0, 0, 0], u, t2[1] * sg), w, -t2[0] * sg); });
  let dd = [], sal = []; for (let i = 0; i < NL; i++) { const p = z.puntos[i], tg = tgs[i], d0 = uni(mas(dir[i], tg, -dot(dir[i], tg))), e2 = cruz(tg, d0); let b = d0, nota = Infinity; for (let a = -100; a <= 100; a += 20) { const x = a * Math.PI / 180, d = mas(mas([0, 0, 0], d0, Math.cos(x)), e2, Math.sin(x)); if (dot(d, fue[i]) < -.35) continue; const t = salir(p, d), q = t + Math.abs(a) * .004; if (q < nota) { nota = q; b = d; } } dd.push(b); sal.push(nota); }
  { const K = z.l0 > 15 ? (3) : 1, d2 = dd.map((_, i) => { let r = [0, 0, 0]; for (let k = -K; k <= K; k++) r = mas(r, dd[(i + k + NL) % NL], 1 / (1 + Math.abs(k))); r = mas(r, tgs[i], -dot(r, tgs[i])); return Math.hypot(...r) > .3 ? uni(r) : dd[i]; }); sal = d2.map((d, i) => { let t = salir(z.puntos[i], d); if (t > 2.5 || t > sal[i] + .4) { d2[i] = dd[i]; t = salir(z.puntos[i], dd[i]); } return Math.min(t, 4); }); dd = d2; }
  z.sinSalida = sal.filter(t => t >= 4).length;
  const r1 = .2, mm = sal.map((_, i) => { let x = 0; for (let k = -2; k <= 2; k++) x = Math.max(x, sal[(i + k + NL) % NL]); if (sal[i] < 4) { const h = salir(mas(z.puntos[i], dd[i], sal[i] + .02), dd[i], true); x = Math.min(x, sal[i] + (h > r1 ? h : r1)); } return x + extra; });
  // cinta del borde: dentro (0,6 mm hacia el centro) → lazo → fuera (m mm por la rendija)
  const N = L.length, vp = new Float32Array(N * 18);
  for (let i = 0; i < N; i++) { const a = Q[(i + N - 1) % N], b = Q[(i + 1) % N], t2 = uni([b[0] - a[0], b[1] - a[1], 0]), fo = [t2[1] * sg, -t2[0] * sg], p = z.puntos[i], tg = uni(sub(z.puntos[(i + 1) % N], z.puntos[(i + N - 1) % N]));
    const x = Q[i][0] - .6 * fo[0], y = Q[i][1] - .6 * fo[1], pin = alza(x, y, H(x, y)); const d = dd[i], po = mas(p, d, mm[i]);
    const din = uni(sub(p, pin)); let n1 = uni(cruz(tg, din)), n2 = uni(cruz(tg, d)); if (dot(n1, n) < 0) n1 = n1.map(q => -q), n2 = n2.map(q => -q); const nm = uni(mas(n1, n2)), ab = Math.min(2, 1 / Math.max(.4, dot(nm, n1)));
    [[pin, n1, 1], [p, nm, ab], [po, n2, 1]].forEach(([q, nn, f], j) => { const A = mas(q, nn, g / 2 * f), B = mas(q, nn, -g / 2 * f); for (let k = 0; k < 3; k++) { vp[18 * i + 6 * j + k] = A[k]; vp[18 * i + 6 * j + 3 + k] = B[k]; } }); }
  // Cada tramo es un bloque convexo (casco de sus 8 puntos) y se unen todos: aunque la cinta se pliegue en una esquina, no deja huecos.
  const pt = (i, k) => [vp[18 * i + 3 * k], vp[18 * i + 3 * k + 1], vp[18 * i + 3 * k + 2]], bl = []; const st = z.l0 > 15 ? 2 : 1, ids = []; for (let i = 0; i < N; i += st) ids.push(i);
  for (let q = 0; q < ids.length; q++) { const i = ids[q], j = ids[(q + 1) % ids.length]; for (const k of [0, 2]) { const h = W.Manifold.hull([0, 1, 2, 3].flatMap(x => [pt(i, k + x), pt(j, k + x)])); if (h.volume() > 1e-7) bl.push(h); else h.delete(); } }
  const R = W.Manifold.union(bl); bl.forEach(h => h.delete());
  return { T: T1, R, H, Q, marco: { c, u, w, n } };
}
// Color por zonas: las islas diminutas pasan al color que las rodea.
function sinIslas(m, C, G, area, minimo) {
  for (let ps = 0; ps < 3; ps++) { const nf = C.length, id = new Int32Array(nf).fill(-1); let k = 0, cam = 0; const zonas = [];
    for (let s = 0; s < nf; s++) { if (id[s] >= 0) continue; const F = [s], c = C[s], vec = new Map(); let A = 0; id[s] = k; for (let q = 0; q < F.length; q++) { const f = F[q]; A += area(f); for (let j = 0; j < 3; j++) { const h = G[3 * f + j]; if (h < 0) continue; const g = (h / 3) | 0; if (C[g] === c) { if (id[g] < 0) { id[g] = k; F.push(g); } } else vec.set(C[g], (vec.get(C[g]) || 0) + 1); } } zonas.push({ F, A, vec }); k++; }
    for (const z of zonas) if (z.A < minimo && z.vec.size) { const b = [...z.vec].sort((x, y) => y[1] - x[1])[0][0]; z.F.forEach(f => { C[f] = b; }); cam++; } if (!cam) break; }
}

export async function cortarLazos(nm, malla, col, op = {}) {
  const o = { holgura: .2, minLargo: 2, isla: 8, sigma: .6, minRedondez: .3, maxCurva: .3, paso: .5, intentos: [[.3, 0, .6], [.6, 0, .6], [.3, 0, .3], [1, 0, .3], [.3, .3, .6], [.3, .5, .6], [.3, 0, 1], [.3, 1, .6]], maxLejos: 2, maxMancha: 5, maxAjeno: .12, ...op };
  const t0 = Date.now(), W = nm.manifoldW ? nm.manifoldW() : nm, G = topologia(malla).gemela, nf = col.length, C = Int32Array.from(col, etq), P = malla.pos, T = malla.tri;
  const informe = { lazos: [], tiempos: {} }, area = f => { const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2], u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], v = [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]; return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };
  sinIslas(malla, C, G, area, o.isla);
  const cand = lazosDeColor(malla, C, G).map(z => evaluarLazo(malla, z, o)).filter(z => z.l0 >= o.minLargo);
  const nombre = z => `${z.L + 1}|${(z.colores || [...new Set(z.otro)]).map(x => x + 1).join('+')}`;
  const ini = new Uint32Array(P.length / 3 + 1); for (const v of T) ini[v + 1]++; for (let v = 1; v < ini.length; v++) ini[v] += ini[v - 1]; const lis = new Uint32Array(T.length); { const q = ini.slice(); for (let i = 0; i < T.length; i++) lis[q[T[i]]++] = (i / 3) | 0; } const vecinas = v => lis.subarray(ini[v], ini[v + 1]);
  // Se eligen del más limpio al menos limpio; dos lazos que comparten un tramo de borde no se cortan a la vez.
  // Los que ni cortando la piel separan nada (falta otro lazo) se quitan antes de calcular nada.
  let elegidos = [];
  { const cl = new Map(); for (const z of cand) { const k = z.vert.length + ':' + z.vert.slice().sort((a, b) => a - b).slice(0, 8); if (cl.has(k)) z.motivo = 'repetido'; else cl.set(k, z); } }
  const elegir = () => { for (let it = 0; it < 20; it++) {
    const usados = new Map(); elegidos = []; cand.forEach(z => { if (z.blando) z.motivo = z.blando = null; });
    for (const z of cand.filter(z => !z.motivo).sort((a, b) => a.nota - b.nota)) { const v0 = z.vert.find(v => usados.has(v)); if (v0 !== undefined) { const r = usados.get(v0); z.blando = true; z.motivo = r.vert.length === z.vert.length && z.vert.every(v => usados.get(v) === r) ? 'repetido' : 'comparte borde con ' + nombre(r); continue; } z.vert.forEach(v => usados.set(v, z)); elegidos.push(z); }
    const corte = new Set(); for (const z of elegidos) for (let i = 0; i < z.vert.length; i++) { const a = z.vert[i], b = z.vert[(i + 1) % z.vert.length]; corte.add(a < b ? a * 4e6 + b : b * 4e6 + a); }
    const id = new Int32Array(nf).fill(-1); let k = 0; for (let s = 0; s < nf; s++) { if (id[s] >= 0) continue; const F = [s]; id[s] = k; while (F.length) { const f = F.pop(); for (let j = 0; j < 3; j++) { const g = G[3 * f + j]; if (g < 0 || id[(g / 3) | 0] >= 0) continue; const a = T[3 * f + j], b = T[3 * f + (j + 1) % 3]; if (C[f] !== C[(g / 3) | 0] && corte.has(a < b ? a * 4e6 + b : b * 4e6 + a)) continue; id[(g / 3) | 0] = k; F.push((g / 3) | 0); } } k++; }
    const inut = elegidos.filter(z => { const a = z.vert[0], b = z.vert[1], f = vecinas(a), s = new Set(); for (const x of f) if (T[3 * x] === b || T[3 * x + 1] === b || T[3 * x + 2] === b) s.add(id[x]); return s.size < 2; });
    if (!inut.length) return; inut.forEach(z => { z.motivo = 'no separa (falta otro lazo)'; }); } };
  elegir();
  informe.tiempos.lazos = Date.now() - t0;
  if (!elegidos.length) { resumen(); return { informe }; }
  const gg = x => x, idS = W.Manifold.reserveIDs(1), mesh = new W.Mesh({ numProp: 3, vertProperties: Float32Array.from(P), triVerts: Uint32Array.from(T), runIndex: Uint32Array.from([0, T.length]), runOriginalID: Uint32Array.from([idS]), faceID: Uint32Array.from({ length: nf }, (_, i) => i) });
  mesh.merge(); const S = new W.Manifold(mesh); informe.tiempos.solido = Date.now() - t0;
  // Láminas
  const preparar = z => {
    const [ex, fal, sg] = o.intentos[z.nm ||= 0];
    if (z.sg !== sg) { z.sg = sg; z.puntos = suavizarLazo(z.vert.map(v => [P[3 * v], P[3 * v + 1], P[3 * v + 2]]), sg); const d = salidas(malla, C, z, vecinas), vp = z.vert.map(v => [P[3 * v], P[3 * v + 1], P[3 * v + 2]]); const cr = z.puntos.map(p => { let b = 0, m = Infinity; vp.forEach((q, i) => { const x = dist(p, q); if (x < m) { m = x; b = i; } }); return d[b]; });
      const N = cr.length, R = Math.min(8, (N >> 1) - 1); z.dir = cr.map((_, i) => { const r = [0, 0, 0]; for (let k = -R; k <= R; k++) for (let q = 0; q < 3; q++) r[q] += cr[(i + k + N) % N][q] * Math.exp(-k * k / 32); return uni(r); }); }
    z.T?.delete(); z.R?.delete(); z.T = z.R = null;
    const L = laminaBorde(W, z, z.dir, o.holgura, Math.min(o.paso * (z.l0 > 150 ? 1.6 : 1), z.l0 / 12), Math.min(ex, z.l0 / 4), z.salir ||= rejillaPiel(malla, z.puntos, 4), Math.min(fal, z.l0 / 20)); z.T = L.T.asOriginal(); L.T.delete(); z.R = L.R.asOriginal(); L.R.delete(); z.id = z.T.originalID(); z.id2 = z.R.originalID(); z.marco = L.marco; z.H = L.H; z.Q = L.Q;
    let s = 0; const set = new Set(z.vert); for (const v of set) for (const f of vecinas(v)) if (C[f] === z.L) { const q = [0, 1, 2].map(k => (P[3 * T[3 * f] + k] + P[3 * T[3 * f + 1] + k] + P[3 * T[3 * f + 2] + k]) / 3 - z.marco.c[k]); s += dot(q, z.marco.n) - z.H(dot(q, z.marco.u), dot(q, z.marco.w)) > 0 ? 1 : -1; }
    z.ladoL = s > 0 ? 1 : -1;
  };
  const soltar = z => { z.T?.delete(); z.R?.delete(); z.T = z.R = null; };
  // Prueba local: el sólido recortado alrededor de la lámina. ¿Quedan separadas sus dos caras? ¿Cuánto color ajeno?
  const probar = z => {
    const A = z.T.boundingBox(), B = z.R.boundingBox(), mn = [0, 1, 2].map(k => Math.min(A.min[k], B.min[k]) - 1.2), mx = [0, 1, 2].map(k => Math.max(A.max[k], B.max[k]) + 1.2);
    if (!z.caja || mn.some((x, k) => x < z.caja[0][k] + .1) || mx.some((x, k) => x > z.caja[1][k] - .1)) { z.local?.delete(); z.caja = [mn.map(x => x - .8), mx.map(x => x + .8)]; const c = W.Manifold.cube([0, 1, 2].map(k => z.caja[1][k] - z.caja[0][k])), d = c.translate(z.caja[0]); z.local = S.intersect(d); c.delete(); d.delete(); }
    const U = W.Manifold.union([z.T, z.R]), R = z.local.subtract(U), cs = R.decompose(); U.delete(); R.delete(); const ar = cs.map(() => [0, 0]), ms = cs.map(c => { const g = c.getMesh(); c.delete(); return g; }), n = z.marco.n;
    const triN = (g, f) => { const np = g.numProp, v = g.vertProperties, a = np * g.triVerts[3 * f], b = np * g.triVerts[3 * f + 1], c = np * g.triVerts[3 * f + 2]; return cruz([v[b] - v[a], v[b + 1] - v[a + 1], v[b + 2] - v[a + 2]], [v[c] - v[a], v[c + 1] - v[a + 1], v[c + 2] - v[a + 2]]); };
    ms.forEach((g, k) => { for (let r = 0; r < g.runOriginalID.length; r++) if (g.runOriginalID[r] === z.id) for (let f = g.runIndex[r] / 3; f < g.runIndex[r + 1] / 3; f++) { const x = triN(g, f), l = Math.hypot(...x), c = dot(x, n); if (Math.abs(c) > .3 * l) ar[k][c < 0 ? 0 : 1] += l / 2; } });
    const u = Math.min(.5, z.l0 * z.l0 * .01), sep = ar.some(a => a[0] > u) && ar.some(a => a[1] > u) && !ar.some(a => a[0] > u && a[1] > u); if (!sep) return { sep };
    const medirAjeno = lado => { let ajeno = 0; // manchas del otro color pegadas a cada cara
    ms.forEach((g, k) => { const e = ar[k][0] > u ? 1 : ar[k][1] > u ? -1 : 0; if (!e) return; const nt = g.triVerts.length / 3, c = new Int32Array(nt).fill(-1); for (let r = 0; r < g.runOriginalID.length; r++) if (g.runOriginalID[r] === idS) for (let f = g.runIndex[r] / 3; f < g.runIndex[r + 1] / 3; f++) c[f] = C[g.faceID[f]]; else if (g.runOriginalID[r] === z.id || g.runOriginalID[r] === z.id2) for (let f = g.runIndex[r] / 3; f < g.runIndex[r + 1] / 3; f++) c[f] = -2;
      const mp = new Map(); g.mergeFromVert?.forEach((a, i) => mp.set(a, g.mergeToVert[i])); const tr = Uint32Array.from(g.triVerts, v => mp.get(v) ?? v), G2 = topologia({ pos: new Float32Array(g.vertProperties.length / g.numProp * 3), tri: tr }).gemela, malo = x => x >= 0 && (e === lado ? z.colores.includes(x) : x === z.L), vis = new Uint8Array(nt), pila = [];
      for (let f = 0; f < nt; f++) if (malo(c[f])) for (let j = 0; j < 3; j++) { const h = G2[3 * f + j]; if (h >= 0 && c[(h / 3) | 0] === -2 && !vis[f]) { vis[f] = 1; pila.push(f); } }
      while (pila.length) { const f = pila.pop(); ajeno += Math.hypot(...triN(g, f)) / 2; for (let j = 0; j < 3; j++) { const h = G2[3 * f + j]; if (h < 0) continue; const q = (h / 3) | 0; if (!vis[q] && malo(c[q])) { vis[q] = 1; pila.push(q); } } } }); return ajeno; };
    const a1 = medirAjeno(z.ladoL), a2 = a1 > 1 ? medirAjeno(-z.ladoL) : Infinity, ajeno = Math.min(a1, a2); if (a2 < a1) z.ladoL = -z.ladoL;
    return { sep, ajeno };
  };
  // Cada lámina prueba sus variantes en su recorte; si ninguna sirve se descarta y puede entrar otro lazo.
  let nProbadas = 0;
  const poner = async () => { for (let it = 0; it < 12; it++) { let mal = 0; for (const z of elegidos) if (!z.T && !z.motivo) { const tt = Date.now(); o.progreso?.(`Láminas lisas: probando el borde ${++nProbadas}…`); await new Promise(r => setTimeout(r, 0)); let r = null, mejor = null; for (z.nm = 0; z.nm < o.intentos.length; z.nm++) { try { preparar(z); r = probar(z); } catch (e) { r = { sep: false, error: e.message }; } if (r.sep && r.ajeno <= 2) break; if (r.sep && r.ajeno > 2 * o.maxMancha) break; if (r.sep && (!mejor || r.ajeno < mejor.r.ajeno)) mejor = { r, nm: z.nm }; if (mejor && z.nm > mejor.nm + 3) break; if (!r.sep && z.l0 > 150 && z.nm >= 1) break; }
      if (mejor && !(r.sep && r.ajeno <= mejor.r.ajeno)) { z.nm = mejor.nm; r = mejor.r; const l = z.ladoL; preparar(z); probar(z); }
      if (globalThis.__dbgV) console.log('lámina', nombre(z), z.l0.toFixed(0), 'intento', z.nm, JSON.stringify(r), Date.now() - tt, 'ms');
      if (!(r.sep && r.ajeno <= o.maxMancha)) { z.nm = Math.min(z.nm, o.intentos.length - 1); z.motivo = r.sep ? `se lleva color ajeno (${r.ajeno.toFixed(0)} mm²)` : 'la lámina no separa'; soltar(z); mal++; } z.local?.delete(); z.local = z.caja = null; }
    if (!mal) return; const antes = new Set(elegidos); elegir(); for (const z of antes) if (!elegidos.includes(z)) soltar(z); } };
  await poner();
  // ¿se cruzan las láminas? se queda la más limpia
  for (let i = 0; i < elegidos.length; i++) for (let j = elegidos.length - 1; j > i; j--) { const I = elegidos[i].T.intersect(elegidos[j].T), v = I.volume(); I.delete(); if (v > 1e-4) { elegidos[j].motivo = 'se cruza con la lámina ' + nombre(elegidos[i]); soltar(elegidos[j]); elegidos.splice(j, 1); } }
  informe.tiempos.laminas = Date.now() - t0;
  // Corte y comprobación; una lámina que no separa (o se lleva mucho color ajeno) se quita y se repite.
  o.progreso?.('Láminas lisas: cortando…'); await new Promise(r => setTimeout(r, 0));
  let partes = null;
  for (let vuelta = 0; vuelta < 8 && elegidos.length; vuelta++) {
    const U = W.Manifold.union(elegidos.flatMap(z => [z.T, z.R])), R = S.subtract(U), comps = R.decompose(); U.delete(); R.delete();
    if (globalThis.__dbgV) console.log('corte', vuelta, comps.length, Date.now() - t0);
    const porId = new Map(elegidos.flatMap(z => [[z.id, z], [z.id2, z]])); elegidos.forEach(z => { z.mas = new Set(); z.menos = new Set(); z.ajeno = 0; z.lejos = 0; });
    partes = []; let tirado = 0;
    comps.forEach(s => {
      const vol = s.volume(); if (vol < .3) { tirado += vol; s.delete(); return; }
      const g = s.getMesh(); s.delete(); const np = g.numProp, nv = g.vertProperties.length / np, pos = new Float32Array(nv * 3); for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) pos[3 * i + k] = g.vertProperties[np * i + k];
      let tri = Uint32Array.from(g.triVerts); const nt = tri.length / 3, org = new Int32Array(nt), lam = new Array(nt).fill(null);
      if (g.mergeFromVert?.length) { const mp = new Uint32Array(nv).map((_, i) => i); g.mergeFromVert.forEach((a, i) => { mp[a] = g.mergeToVert[i]; }); tri = tri.map(v => mp[v]); }
      for (let r = 0; r < g.runOriginalID.length; r++) { const z = porId.get(g.runOriginalID[r]), cinta = z && g.runOriginalID[r] === z.id2; for (let f = g.runIndex[r] / 3; f < g.runIndex[r + 1] / 3; f++) { if (z) { lam[f] = z; org[f] = cinta ? -2 : -1; } else org[f] = g.faceID[f]; } }
      const k = partes.length, c2 = new Int16Array(nt).fill(-1), lado = new Int8Array(nt);
      for (let f = 0; f < nt; f++) { if (org[f] >= 0) { c2[f] = col[org[f]]; continue; }
        const z = lam[f], a = 3 * tri[3 * f], b = 3 * tri[3 * f + 1], c = 3 * tri[3 * f + 2], u = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], v = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
        const nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], ar = Math.hypot(...nn) / 2, e = dot(nn, z.marco.n) < 0 ? 1 : -1; lado[f] = e;
        if (org[f] === -2 || Math.abs(dot(nn, z.marco.n)) < 2 * ar * .3) { lado[f] = 0; continue; } const mm = e > 0 ? z.mas : z.menos; mm[k] = (mm[k] || 0) + ar; }
      partes.push({ pos, tri, c2, lam, lado, org, vol });
    });
    for (const z of elegidos) for (const e of ['mas', 'menos']) { const a = z[e]; z[e] = new Set(Object.keys(a).filter(k => a[k] > Math.min(.5, z.l0 * z.l0 * .01)).map(Number)); }
    // lado de cada color según lo que quedó a cada lado (más seguro que mirar solo las caras del borde)
    for (const z of elegidos) { const pesa = K => { let n = 0, t = 0; for (const k of K) partes[k].c2.forEach(c => { if (c >= 0) { t++; if (etq(c) === z.L) n++; } }); return n / Math.max(1, t); }; if (z.mas.size && z.menos.size) { const a = pesa(z.mas), b = pesa(z.menos); if (Math.abs(a - b) > .02) z.ladoL = a > b ? 1 : -1; } }
    const malos = elegidos.filter(z => !z.mas.size || !z.menos.size || [...z.mas].some(k => z.menos.has(k)));
    malos.forEach(z => { z.motivo = 'la lámina no separa'; });
    if (!malos.length) { pintar(partes); for (const z of elegidos) if (z.ajeno > o.maxAjeno * z.areaMin || z.lejos > o.maxLejos || z.ajeno > o.maxMancha) { z.motivo = `se lleva color ajeno (${z.ajeno.toFixed(0)} mm², a ${z.lejos.toFixed(1)} mm)`; malos.push(z); } }
    informe.vueltas = vuelta + 1; informe.tirado = tirado;
    if (!malos.length) break;
    const antes = new Set(elegidos); elegir(); for (const z of antes) if (!elegidos.includes(z)) soltar(z); await poner(); partes = null;
  }
  S.delete(); elegidos.forEach(soltar); informe.tiempos.corte = Date.now() - t0; resumen();
  if (!partes) return { informe };
  informe.partes = partes.map(p => ({ vol: +p.vol.toFixed(1), colores: [...new Set(Array.from(p.c2, etq))].map(x => x + 1) }));
  return { partes: partes.map(p => ({ malla: { pos: p.pos, tri: p.tri }, col: p.c2, lamina: Uint8Array.from(p.lam, z => z ? 1 : 0) })), informe, laminas: elegidos.map(z => ({ nombre: nombre(z), marco: z.marco, Q: z.Q, H: z.H })) };

  // Color de las caras de corte (el de su lado del lazo) y de los restos de pintura que quedaron al otro lado.
  function pintar(ps) {
    const areaCol = new Map(); for (let f = 0; f < nf; f++) areaCol.set(C[f], (areaCol.get(C[f]) || 0) + area(f));
    for (const z of elegidos) { z.areaMin = Math.min(areaCol.get(z.L), z.colores.reduce((s, x) => s + areaCol.get(x), 0)); z.pts2 = z.vert.map((v, i) => [P[3 * v], P[3 * v + 1], P[3 * v + 2], z.otro[i]]).filter((_, i) => i % Math.ceil(z.vert.length / 200) === 0); }
    const matDe = new Map(); for (let f = 0; f < nf; f++) if (!matDe.has(C[f])) matDe.set(C[f], col[f]);
    for (const p of ps) {
      const nt = p.c2.length, g = topologia({ pos: p.pos, tri: p.tri }).gemela, cen = f => [0, 1, 2].map(k => (p.pos[3 * p.tri[3 * f] + k] + p.pos[3 * p.tri[3 * f + 1] + k] + p.pos[3 * p.tri[3 * f + 2] + k]) / 3);
      const ar = f => { const a = 3 * p.tri[3 * f], b = 3 * p.tri[3 * f + 1], c = 3 * p.tri[3 * f + 2], q = p.pos, u = [q[b] - q[a], q[b + 1] - q[a + 1], q[b + 2] - q[a + 2]], v = [q[c] - q[a], q[c + 1] - q[a + 1], q[c + 2] - q[a + 2]]; return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };
      const deLado = (z, e, c) => { if (e === z.ladoL) return z.L; if (z.colores.length === 1) return z.colores[0]; 
        // el punto de lazo más cercano, pero cada color llega como mucho a una distancia igual al radio de su propia piel: si no,
        // un color pequeño (interior de una oreja) se queda con una cuña larga y fina de la cara de corte y su pieza sale con cola
        let b = -1, d = Infinity, b2 = 0, d2 = Infinity; for (const q of z.pts2) { const x = dist(q, c), r = Math.sqrt((areaCol.get(q[3]) || 0) / Math.PI) || 1e-6; if (x <= r && x < d) { d = x; b = q[3]; } if (x / r < d2) { d2 = x / r; b2 = q[3]; } } return b >= 0 ? b : b2; };
      const ip = ps.indexOf(p), ladoDe = new Map(elegidos.map(z => [z, z.mas.has(ip) ? 1 : z.menos.has(ip) ? -1 : 0]));
      for (let f = 0; f < nt; f++) if (p.lam[f]) p.c2[f] = matDe.get(deLado(p.lam[f], ladoDe.get(p.lam[f]) || 1, cen(f)));
      // manchas de un color que en este trozo no le corresponden: tocan la cara de corte y son del otro lado
      const comp = new Int32Array(nt).fill(-1), man = [];
      for (let s = 0; s < nt; s++) { if (comp[s] >= 0 || p.lam[s]) continue; const c = etq(p.c2[s]), pila = [s], F = [], toca = new Set(); comp[s] = man.length; while (pila.length) { const f = pila.pop(); F.push(f); for (let k = 0; k < 3; k++) { const h = g[3 * f + k]; if (h < 0) continue; const q = (h / 3) | 0; if (p.lam[q]) toca.add(p.lam[q]); else if (comp[q] < 0 && etq(p.c2[q]) === c) { comp[q] = man.length; pila.push(q); } } } man.push({ c, F, toca }); }
      for (const x of man) for (const z of x.toca) { const e = ladoDe.get(z); if (!e) continue; const ajeno = e === z.ladoL ? z.colores.includes(x.c) : x.c === z.L; if (!ajeno) continue;
        const A = x.F.reduce((s, f) => s + ar(f), 0); z.ajeno += A; for (const f of x.F) { const c = cen(f), q = sub(c, z.marco.c), d = Math.abs(dot(q, z.marco.n) - z.H(dot(q, z.marco.u), dot(q, z.marco.w))); if (d > z.lejos) z.lejos = d; p.c2[f] = matDe.get(deLado(z, e, c)); } break; }
      // restos sueltos de un color cuya pieza quedó en otro trozo → color vecino
      const C3 = Int32Array.from(p.c2, etq), aq = new Map(); for (let f = 0; f < nt; f++) aq.set(C3[f], (aq.get(C3[f]) || 0) + ar(f));
      for (const [c, A] of aq) if (aq.size > 1 && A < 30 && A < .05 * (areaCol.get(c) || 0)) { let pend = []; for (let f = 0; f < nt; f++) if (C3[f] === c) pend.push(f); for (let it = 0; it < 500 && pend.length; it++) { const q = [], nu = []; for (const f of pend) { let v = -1; for (let k = 0; k < 3; k++) { const h = g[3 * f + k]; if (h >= 0 && C3[(h / 3) | 0] !== c) { v = C3[(h / 3) | 0]; break; } } if (v >= 0) nu.push([f, v]); else q.push(f); } if (!nu.length) break; for (const [f, v] of nu) { C3[f] = v; p.c2[f] = matDe.get(v); } pend = q; } (informe.restos ||= []).push({ color: c + 1, area: +A.toFixed(1) }); }
    }
  }
  function resumen() { informe.lazos = cand.filter(z => z.motivo !== 'repetido').map(z => ({ borde: nombre(z), largo: +z.l0.toFixed(0), curva: +(z.rms / z.rad).toFixed(2), redondez: +(z.redondez || 0).toFixed(2), intento: z.nm, resultado: z.motivo || 'LÁMINA', ajeno: z.ajeno && +z.ajeno.toFixed(1), lejos: z.lejos && +z.lejos.toFixed(2) })); }
}
