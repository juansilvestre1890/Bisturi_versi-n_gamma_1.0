// Motor generador de piezas (PROTOTIPO).
// Una herramienta de corte describe QUÉ separar; el motor devuelve SIEMPRE piezas sólidas cerradas.
//
//   generarPiezas(malla, descripcion, opciones) → { piezas: [{ malla, etiqueta, lado, volumen }], informe }
//
//   malla        { pos: Float32Array (x,y,z…), tri: Uint32Array }  sólido cerrado (soldado)
//   descripcion  { tipo: 'plano', punto: [x,y,z], normal: [x,y,z] }
//                { tipo: 'curva', puntos: [[x,y,z], …] }   lazo cerrado sobre la superficie (cuello, muñeca…)
//                { tipo: 'curva', lazos: [[…], […]] }       varios lazos a la vez (muñeca + contacto del objeto)
//   opciones     { holgura = 0.2 mm, paso = 0.4 mm (resolución de la lámina), margen = [0.5, 1.5, 3, 5] mm (se prueba en orden),
//                  W = módulo Manifold ya cargado (si no, se carga el de la app) }
//
// Cómo funciona (igual para todas las descripciones):
//   1. La descripción se convierte en una LÁMINA cortadora: una superficie lisa z = H(a, b) sobre el plano
//      medio del lazo (para un plano, H = 0). H se interpola con coordenadas de valor medio (MVC), que
//      reproducen un plano exacto si el lazo es plano y dan una superficie suave si no lo es.
//   2. La lámina se engruesa a un sólido delgado T de espesor = holgura (cada pieza retrocede holgura/2),
//      que se extiende «margen» mm más allá del lazo para salir del sólido. T se construye como prisma del
//      contorno (Manifold CrossSection.offset + extrude), refinado y deformado con warp → siempre cerrado.
//   3. Piezas = componentes de (sólido − T) con Manifold (cerradas por construcción). Cada componente se
//      asigna al lado + o − según la orientación de su cara de corte. La costura es la intersección exacta
//      del sólido con una superficie lisa: sin dientes.
//   Si el lazo no separa nada (el margen no llegó a salir del sólido), se reintenta con un margen mayor.
let Wcargado = null;
async function manifold(op) {
  if (op?.W) return op.W;
  if (!Wcargado) { const m = await import('./nucleo-manifold.js?v=20261208d'); Wcargado = await m.cargarManifold(); }
  return Wcargado;
}
const ahora = () => (globalThis.performance?.now?.() ?? Date.now());
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// ---------- marco (u, w, n) y plano medio de un lazo ----------
function base(n) { n = unit(n); const t = Math.abs(n[0]) < .9 ? [1, 0, 0] : [0, 1, 0]; const u = unit(cruz(t, n)); return { u, w: cruz(n, u), n }; }
function planoMedio(P) {
  const c = [0, 0, 0]; for (const p of P) for (let k = 0; k < 3; k++) c[k] += p[k] / P.length;
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (const p of P) { const d = sub(p, c); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += d[i] * d[j]; }
  // normal = vector propio del menor valor propio (iteración inversa con desplazamiento pequeño)
  const inv = m => { const [a, b, c2] = m, d = a[0] * (b[1] * c2[2] - b[2] * c2[1]) - a[1] * (b[0] * c2[2] - b[2] * c2[0]) + a[2] * (b[0] * c2[1] - b[1] * c2[0]);
    const r = [[b[1] * c2[2] - b[2] * c2[1], a[2] * c2[1] - a[1] * c2[2], a[1] * b[2] - a[2] * b[1]], [b[2] * c2[0] - b[0] * c2[2], a[0] * c2[2] - a[2] * c2[0], a[2] * b[0] - a[0] * b[2]], [b[0] * c2[1] - b[1] * c2[0], a[1] * c2[0] - a[0] * c2[1], a[0] * b[1] - a[1] * b[0]]]; return r.map(f => f.map(x => x / d)); };
  const tr = C[0][0] + C[1][1] + C[2][2], Ci = inv(C.map((f, i) => f.map((x, j) => x + (i === j ? tr * 1e-9 : 0))));
  let n = [1, 1, 1]; for (let it = 0; it < 60; it++) n = unit([0, 1, 2].map(i => dot(Ci[i], n)));
  // sentido: regla de la mano derecha con el recorrido del lazo
  let A = [0, 0, 0]; for (let i = 0; i < P.length; i++) { const a = sub(P[i], c), b = sub(P[(i + 1) % P.length], c), x = cruz(a, b); A = [A[0] + x[0], A[1] + x[1], A[2] + x[2]]; }
  if (dot(A, n) < 0) n = n.map(x => -x);
  return { c, n };
}

// ---------- interpolación de alturas con coordenadas de valor medio (Hormann–Floater, plano completo) ----------
function mvc(Q, h) { // Q: [[a,b]…] polígono del lazo, h: alturas → función H(a, b)
  const N = Q.length;
  return (x, y) => {
    let sw = 0, sh = 0; const r = new Float64Array(N), dx = new Float64Array(N), dy = new Float64Array(N);
    for (let i = 0; i < N; i++) { dx[i] = Q[i][0] - x; dy[i] = Q[i][1] - y; r[i] = Math.hypot(dx[i], dy[i]); if (r[i] < 1e-9) return h[i]; }
    const t = new Float64Array(N);
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, A = dx[i] * dy[j] - dy[i] * dx[j], D = dx[i] * dx[j] + dy[i] * dy[j];
      if (Math.abs(A) < 1e-12 && D < 0) return (r[j] * h[i] + r[i] * h[j]) / (r[i] + r[j]); // sobre una arista
      t[i] = (r[i] * r[j] - D) / A; }
    for (let i = 0; i < N; i++) { const w = (t[(i + N - 1) % N] + t[i]) / r[i]; sw += w; sh += w * h[i]; }
    return sh / sw;
  };
}
function remuestrear(P, paso) {
  let L = 0; for (let i = 0; i < P.length; i++) L += Math.hypot(...sub(P[(i + 1) % P.length], P[i]));
  const n = Math.max(12, Math.round(L / paso)), h = L / n, out = [P[0].slice()]; let s = 0, obj = h;
  for (let i = 0; i < P.length && out.length < n; i++) { const p = P[i], q = P[(i + 1) % P.length], l = Math.hypot(...sub(q, p));
    while (s + l >= obj && out.length < n) { const t = (obj - s) / l; out.push([0, 1, 2].map(k => p[k] + t * (q[k] - p[k]))); obj += h; } s += l; }
  return out;
}

// ---------- malla ↔ Manifold ----------
function aManifold(W, m, id) {
  const nf = m.tri.length / 3;
  const mesh = new W.Mesh({ numProp: 3, vertProperties: Float32Array.from(m.pos), triVerts: Uint32Array.from(m.tri), runIndex: Uint32Array.from([0, m.tri.length]), runOriginalID: Uint32Array.from([id]), faceID: Uint32Array.from({ length: nf }, (_, i) => i) });
  mesh.merge(); return new W.Manifold(mesh);
}
function aMalla(s, idCorte) {
  const o = s.getMesh(), np = o.numProp, nv = o.vertProperties.length / np, pos = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) { pos[3 * i] = o.vertProperties[np * i]; pos[3 * i + 1] = o.vertProperties[np * i + 1]; pos[3 * i + 2] = o.vertProperties[np * i + 2]; }
  const nt = o.triVerts.length / 3, corte = new Uint8Array(nt), runs = o.runOriginalID || [], ri = o.runIndex || [0, o.triVerts.length];
  for (let r = 0; r < runs.length; r++) if (runs[r] === idCorte) corte.fill(1, ri[r] / 3, ri[r + 1] / 3);
  return { pos, tri: Uint32Array.from(o.triVerts), corte };
}
// Comprobación propia (sin dependencias): aristas abiertas / no-variedad / mal orientadas.
export function revisar(m) {
  const T = m.tri, nv = m.pos.length / 3, mapa = new Map(); let abiertas = 0, noVar = 0, malOr = 0;
  for (let f = 0; f < T.length / 3; f++) for (let k = 0; k < 3; k++) { const a = T[3 * f + k], b = T[3 * f + (k + 1) % 3], key = a < b ? a * nv + b : b * nv + a, e = mapa.get(key) || [0, 0]; e[a < b ? 0 : 1]++; mapa.set(key, e); }
  for (const [x, y] of mapa.values()) { const t = x + y; if (t === 1) abiertas++; else if (t > 2) noVar++; else if (x !== 1) malOr++; }
  return { abiertas, noVariedad: noVar, malOrientadas: malOr, cerrada: !abiertas && !noVar && !malOr };
}

// ---------- lámina engrosada T ----------
// Devuelve { T (Manifold), H (función altura), marco, info }.
function laminaPlano(W, d, caja, g) {
  const { u, w, n } = base(d.normal), c = d.punto;
  const L = 2 * Math.hypot(caja.max[0] - caja.min[0], caja.max[1] - caja.min[1], caja.max[2] - caja.min[2]) + 10;
  const cubo = W.Manifold.cube([L, L, g], true);
  const M = [u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, n[0], n[1], n[2], 0, c[0], c[1], c[2], 1]; // mat4 por columnas
  const T = cubo.transform(M); cubo.delete();
  return { T, marco: { c, u, w, n }, H: () => 0, Q: null, info: { tipo: 'plano' } };
}
function laminaCurva(W, d, g, paso, margen) {
  const P = remuestrear(d.puntos, Math.max(paso, .3));
  const { c, n } = planoMedio(P), { u, w } = base(n);
  const Q = P.map(p => { const q = sub(p, c); return [dot(q, u), dot(q, w)]; }), h = P.map(p => dot(sub(p, c), n));
  // el lazo debe verse como un polígono simple desde su plano medio (cuello, muñeca: sí)
  let area = 0; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length]; area += a[0] * b[1] - a[1] * b[0]; } area /= 2;
  const H0 = mvc(Q, h), hmin = Math.min(...h) - 2, hmax = Math.max(...h) + 2;
  const H = (a, b) => Math.min(hmax, Math.max(hmin, H0(a, b)));
  let cs = new W.CrossSection([Q], 'Positive'); const nq = cs.toPolygons().length;
  const cs2 = cs.offset(margen, 'Round', 2, Math.max(16, Math.round(2 * Math.PI * margen / paso))); cs.delete();
  const polys = cs2.toPolygons();
  if (polys.length !== 1 || nq !== 1) { cs2.delete(); throw new Error('El lazo se cruza consigo mismo visto desde su plano medio; este prototipo necesita un lazo simple.'); }
  const pr = cs2.extrude(1, 0, 0, [1, 1], true); cs2.delete(); // z ∈ [−0.5, 0.5]
  const fino = pr.refineToLength(paso); pr.delete();
  // z → H(a, b) + z·g·√(1+|∇H|²): espesor perpendicular ≈ g (cada lado retrocede g/2)
  const e = paso * .5;
  const T0 = fino.warp(v => { const a = v[0], b = v[1], z = v[2], hh = H(a, b), gx = (H(a + e, b) - H(a - e, b)) / (2 * e), gy = (H(a, b + e) - H(a, b - e)) / (2 * e);
    v[2] = hh + z * g * Math.sqrt(1 + gx * gx + gy * gy); });
  fino.delete();
  const M = [u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, n[0], n[1], n[2], 0, c[0], c[1], c[2], 1];
  const T = T0.transform(M); T0.delete();
  return { T, marco: { c, u, w, n }, H, Q, info: { tipo: 'curva', puntosLazo: P.length, alturaMin: Math.min(...h), alturaMax: Math.max(...h), areaLazo: Math.abs(area), margen, trisLamina: T.numTri() } };
}

export async function generarPiezas(malla, descripcion, opciones = {}) {
  const t0 = ahora(), W = await manifold(opciones), g = Math.max(opciones.holgura ?? .2, .01), paso = opciones.paso ?? .4;
  const tiempos = {}, informe = { holgura: g, paso, tiempos };
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < malla.pos.length; i++) { const k = i % 3; if (malla.pos[i] < mn[k]) mn[k] = malla.pos[i]; if (malla.pos[i] > mx[k]) mx[k] = malla.pos[i]; }
  const [idS, idT] = [W.Manifold.reserveIDs(1), W.Manifold.reserveIDs(1)];
  let S; try { S = aManifold(W, malla, idS); } catch (e) { throw new Error('La malla no es un sólido cerrado (' + e.message + ').'); }
  const volS = S.volume(); informe.volumenOriginal = volS; tiempos.cargar = ahora() - t0;
  const margenes = descripcion.tipo === 'plano' ? [0] : [].concat(opciones.margen ?? [0.5, 1.5, 3, 5]);
  let res = null;
  for (const margen of margenes) {
    const t1 = ahora();
    let L;
    if (descripcion.tipo === 'plano') L = laminaPlano(W, descripcion, { min: mn, max: mx }, g);
    else {
      // uno o varios lazos: cada lazo da su lámina; T = unión (p. ej. muñeca + punto donde el objeto toca el cuerpo)
      const lazos = descripcion.lazos || [descripcion.puntos], Ls = lazos.map(pts => laminaCurva(W, { puntos: pts }, g, paso, margen));
      L = Ls[0]; if (Ls.length > 1) { const U = W.Manifold.union(Ls.map(x => x.T)); Ls.forEach(x => x.T.delete()); L = { ...Ls[0], T: U, varios: Ls.length, todas: Ls, info: { tipo: 'curvas', lazos: Ls.map(x => x.info), trisLamina: U.numTri() } }; }
    }
    const Tm = L.T.asOriginal(); L.T.delete(); const idTm = Tm.originalID();
    tiempos.lamina = ahora() - t1; const t2 = ahora();
    const R = S.subtract(Tm); Tm.delete();
    const comps = R.decompose(); R.delete(); tiempos.booleana = ahora() - t2;
    if (comps.length < 2) { comps.forEach(c => c.delete()); informe.intentos = (informe.intentos || []).concat({ margen, componentes: comps.length }); continue; }
    res = { comps, L, idTm, margen }; break;
  }
  if (!res) { S.delete(); informe.error = 'El corte no separa el sólido: el lazo no rodea por completo una parte (o la lámina no llega a salir).'; tiempos.total = ahora() - t0; return { piezas: [], informe }; }
  const t3 = ahora(), { comps, L, idTm } = res, { n } = L.marco;
  // lado de cada componente: su cara de corte mira hacia −n si el componente está en el lado +
  const lista = comps.map((s, i) => {
    const m = aMalla(s, idTm), vol = s.volume(); s.delete();
    let flujo = 0, area = 0; const P = m.pos, T = m.tri;
    for (let f = 0; f < T.length / 3; f++) if (m.corte[f]) { const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
      const x = cruz([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]); flujo += dot(x, n) / 2; area += Math.hypot(...x) / 2; }
    return { m, vol, lado: flujo < 0 ? '+' : '-', areaCorte: area };
  }).filter(x => x.vol > 1e-2 || (informe.descartadas = (informe.descartadas || 0) + 1, false)); // astillas degeneradas (≈0 mm³)
  // Etiquetas: la parte principal de cada lado; los trozos pequeños (<0,5 % del volumen) se avisan como astillas.
  const piezas = [];
  if (L.varios) { // varios lazos: el componente mayor es el «resto»; los demás, piezas separadas
    lista.sort((a, b) => b.vol - a.vol).forEach((x, i) => piezas.push({ malla: { pos: x.m.pos, tri: x.m.tri }, caraCorte: x.m.corte, etiqueta: i ? `pieza ${i}` : 'resto', lado: i ? 'pieza' : 'resto', volumen: x.vol, areaCorte: x.areaCorte, astilla: x.vol < .005 * volS }));
    lista.length = 0;
  }
  for (const lado of lista.length ? ['+', '-'] : []) {
    const del = lista.filter(x => x.lado === lado).sort((a, b) => b.vol - a.vol);
    del.forEach((x, i) => piezas.push({ malla: { pos: x.m.pos, tri: x.m.tri }, caraCorte: x.m.corte, etiqueta: `lado ${lado}` + (i ? ` · trozo ${i + 1}` : ''), lado, volumen: x.vol, areaCorte: x.areaCorte, astilla: x.vol < .005 * volS }));
  }
  S.delete();
  const volTot = piezas.reduce((s, p) => s + p.volumen, 0);
  Object.assign(informe, { lamina: L.info, margenUsado: res.margen, componentes: piezas.length, astillas: piezas.filter(p => p.astilla).length,
    volumenPiezas: volTot, volumenQuitado: volS - volTot, areaCorte: piezas.reduce((s, p) => s + p.areaCorte, 0) / 2, marco: L.marco, superficies: (L.todas || [L]).map(x => ({ H: x.H, Q: x.Q, marco: x.marco, margen: res.margen })) });
  tiempos.clasificar = ahora() - t3; tiempos.total = ahora() - t0;
  return { piezas, informe };
}

export { base, planoMedio, mvc, remuestrear }; // las usa motor-separacion.js
