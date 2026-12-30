// Propuesta de piezas con niveles: une los trozos de una misma textura (pelo, trenzas, tejido) y prepara
// el control «Menos ↔ Más piezas» de la Separación inteligente.
// h: pliegue por cara a escala fina (positivo = surco); et: piezas propuestas; zonas: zonas finas por cara.

// Grafo de regiones: área, textura (surco medio por dentro), «hondo» (surcos propios más marcados) y fronteras.
function grafo(m, gem, area, h, et, n) {
  const P = m.pos, T = m.tri, nf = et.length, A = new Float64Array(n), dB = new Int8Array(nf).fill(-1), cola = [], vec = Array.from({ length: n }, () => new Map());
  for (let f = 0; f < nf; f++) { const a = et[f]; A[a] += area[f]; let b0 = false;
    for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0, b = et[F]; if (a === b) continue; b0 = true; if (a > b) continue;
      const u = 3 * T[3 * f + k], v = 3 * T[3 * f + (k + 1) % 3], L = Math.hypot(P[u] - P[v], P[u + 1] - P[v + 1], P[u + 2] - P[v + 2]);
      let e = vec[a].get(b); if (!e) { e = [0, 0]; vec[a].set(b, e); vec[b].set(a, e); } e[0] += Math.max(h[f], h[F]) * L; e[1] += L; }
    if (b0) { dB[f] = 0; cola.push(f); } }
  for (let i = 0; i < cola.length; i++) { const f = cola[i]; if (dB[f] >= 9) continue; for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (dB[F] < 0 && et[F] === et[f]) { dB[F] = dB[f] + 1; cola.push(F); } } }
  return { A, vec, dB };
}
// surco medio y percentil 93 del pliegue (contando caras: las mallas tienen más caras en los surcos), lejos del borde
function texturas(area, h, et, n, dB) {
  const B = 400, lo = -.2, an = .7, H = new Float64Array(n * B), cn = new Float64Array(n), s = new Float64Array(n), w = new Float64Array(n), nf = et.length;
  for (let f = 0; f < nf; f++) if (dB[f] < 0 || dB[f] >= 9) { const e = et[f]; w[e] += area[f]; s[e] += Math.max(0, h[f]) * area[f]; H[e * B + Math.max(0, Math.min(B - 1, ((h[f] - lo) / an * B) | 0))]++; cn[e]++; }
  const rug = new Float64Array(n), hondo = new Float64Array(n);
  for (let e = 0; e < n; e++) { rug[e] = w[e] ? s[e] / w[e] : 0; let c = 0, b = 0; for (; b < B; b++) { c += H[e * B + b]; if (c >= .93 * cn[e]) break; } hondo[e] = lo + (b + .5) * an / B; }
  return { rug, hondo };
}

// 1) Trozos de una misma textura: dos piezas rugosas vecinas se juntan si el surco que las separa no es más hondo
//    que los surcos que ya tienen por dentro (las trenzas). Se empieza por la frontera más débil y se vuelve a
//    medir el conjunto cada vez, así una flor o un tenis pegado al pelo no se cuela.
export function unirTextura(m, gem, area, h, et, { rugosa = .0085, limite = 1.22, minima = .015 } = {}) {
  let n = 0, tot = 0; for (let f = 0; f < et.length; f++) { if (et[f] >= n) n = et[f] + 1; tot += area[f]; }
  const { A, vec, dB } = grafo(m, gem, area, h, et, n), { rug, hondo } = texturas(area, h, et, n, dB), padre = Int32Array.from({ length: n }, (_, i) => i), raiz = i => { while (padre[i] !== i) i = padre[i]; return i; };
  let uniones = 0;
  for (;;) {
    let mejor = null;
    for (let a = 0; a < n; a++) { if (padre[a] !== a || rug[a] < rugosa || A[a] < minima * tot) continue;
      for (const [b, e] of vec[a]) { if (b < a || rug[b] < rugosa || A[b] < minima * tot) continue; const r = e[0] / e[1] / Math.max(1e-6, Math.min(hondo[a], hondo[b])); if (r < limite && (!mejor || r < mejor[0])) mejor = [r, a, b]; } }
    if (!mejor) break;
    const [, a, b] = mejor, S = A[a] + A[b]; hondo[a] = (hondo[a] * A[a] + hondo[b] * A[b]) / S; rug[a] = (rug[a] * A[a] + rug[b] * A[b]) / S; juntar(vec, A, padre, a, b); uniones++;
  }
  if (uniones) for (let f = 0; f < et.length; f++) et[f] = raiz(et[f]);
  return uniones;
}
function juntar(vec, A, padre, a, b) {
  padre[b] = a; A[a] += A[b]; vec[a].delete(b);
  for (const [x, ex] of vec[b]) { if (x === a) continue; vec[x].delete(b); const ea = vec[a].get(x); if (ea) { ea[0] += ex[0]; ea[1] += ex[1]; } else { const q = [ex[0], ex[1]]; vec[a].set(x, q); vec[x].set(a, q); } }
  vec[b] = new Map();
}

// 2) Niveles: unidades finas (zona fina dentro de cada pieza) y el orden en que se van juntando. Primero se arman
//    las piezas propuestas; antes de eso quedan guardadas las divisiones más claras de cada pieza («más piezas»)
//    y después se siguen juntando piezas por la frontera más débil («menos piezas»).
export function prepararNiveles(m, gem, area, h, et, zonas, { extra = 12 } = {}) {
  const nf = et.length, un = new Int32Array(nf).fill(-1), pila = [], de = []; let n = 0, tot = 0;
  for (let f = 0; f < nf; f++) tot += area[f];
  for (let s = 0; s < nf; s++) { if (un[s] >= 0) continue; un[s] = n; pila.push(s); while (pila.length) { const f = pila.pop(); for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (un[F] < 0 && et[F] === et[f] && zonas[F] === zonas[f]) { un[F] = n; pila.push(F); } } } de.push(et[s]); n++; }
  const { A, vec } = grafo(m, gem, area, h, un, n), padre = Int32Array.from({ length: n }, (_, i) => i), nP = new Set(de).size;
  const coste = (a, b, e) => { const mn = Math.min(A[a], A[b]), c = e[1] / Math.sqrt(mn); return e[0] / e[1] / (1 + .3 * Math.max(0, c - 2)); };
  const seq = []; let vivas = n;
  const fase = (dentro, minima, hasta) => { // montón simple: pocas regiones en la fase final, muchas en la primera
    const heap = [], ver = new Int32Array(n), push = x => { heap.push(x); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= x[0]) break; heap[i] = heap[p]; i = p; } heap[i] = x; };
    const pop = () => { const top = heap[0], x = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= x[0]) break; heap[i] = heap[c]; i = c; } heap[i] = x; } return top; };
    const val = (a, b, e) => coste(a, b, e) - (Math.min(A[a], A[b]) < minima ? 10 + (1 - Math.min(A[a], A[b]) / minima) : 0), pon = a => { for (const [b, e] of vec[a]) if (!dentro || de[a] === de[b]) push([val(a, b, e), a, b, ver[a], ver[b]]); };
    for (let a = 0; a < n; a++) if (padre[a] === a) pon(a);
    while (heap.length && vivas > hasta) { const [, a0, b0, va, vb] = pop(); if (padre[a0] !== a0 || padre[b0] !== b0 || ver[a0] !== va || ver[b0] !== vb || !vec[a0].has(b0)) continue; const a = A[a0] >= A[b0] ? a0 : b0, b = a === a0 ? b0 : a0; juntar(vec, A, padre, a, b); ver[a]++; vivas--; seq.push(a, b); pon(a); }
  };
  // motas (islas diminutas): a la vecina con la que comparten más borde
  const motas = lim => { const L = []; for (let a = 0; a < n; a++) if (padre[a] === a && A[a] < lim) L.push(a); L.sort((x, y) => A[x] - A[y]); for (const a of L) { if (A[a] >= lim) continue; let b = -1, l = 0; for (const [x, e] of vec[a]) if (e[1] > l) { l = e[1]; b = x; } if (b < 0) continue; juntar(vec, A, padre, b, a); vivas--; seq.push(b, a); } };
  motas(tot * .0008); fase(true, tot * .003, 1); motas(tot * .0015); const base = vivas; fase(false, tot * .004, 2);
  // las divisiones que se guardan por encima de la propuesta son como mucho «extra»; lo anterior ya queda hecho
  const total = n - seq.length / 2, fijas = Math.max(0, n - base - extra), raiz0 = Int32Array.from({ length: n }, (_, i) => i);
  for (let i = 0; i < fijas; i++) raiz0[seq[2 * i + 1]] = seq[2 * i]; const r0 = i => { while (raiz0[i] !== i) i = raiz0[i]; return i; };
  const idx = new Map(); for (let i = 0; i < n; i++) if (r0(i) === i) idx.set(i, idx.size); for (let f = 0; f < nf; f++) un[f] = idx.get(r0(un[f]));
  const orden = Int32Array.from(seq.slice(2 * fijas), x => idx.get(x)); // pares (queda, se junta)
  return { unidades: un, n: idx.size, orden, base, min: Math.max(2, total), max: idx.size };
}
// Etiquetas (0 = la mayor) con «cuantas» piezas.
export function etiquetasNivel(nv, area, cuantas) {
  const q = Int32Array.from({ length: nv.n }, (_, i) => i), raiz = i => { while (q[i] !== i) i = q[i]; return i; }, k = Math.max(0, Math.min(nv.orden.length / 2, nv.n - cuantas));
  for (let i = 0; i < k; i++) q[nv.orden[2 * i + 1]] = nv.orden[2 * i];
  const A = new Float64Array(nv.n), nf = nv.unidades.length; for (let f = 0; f < nf; f++) A[raiz(nv.unidades[f])] += area[f];
  const ord = [...A.keys()].filter(i => raiz(i) === i).sort((a, b) => A[b] - A[a]), num = new Int32Array(nv.n); ord.forEach((r, i) => { num[r] = i; }); const de = Int32Array.from({ length: nv.n }, (_, i) => num[raiz(i)]);
  const et = new Int32Array(nf); for (let f = 0; f < nf; f++) et[f] = de[nv.unidades[f]];
  return { etiquetas: et, total: ord.length };
}
