// Separación inteligente.
// 1) Propone las piezas: cada zona conectada de un mismo color y cada parte suelta es una pieza.
//    (No reconoce qué es una cabeza o un brazo: se guía por colores y partes sueltas.)
// 2) Las muestra en colores distintos y deja editarlas con el pincel: pieza activa, borrador,
//    «Nueva pieza».
// 3) «Separar» corta exactamente por el borde entre colores y deja piezas cerradas
//    («Objeto 1», «Objeto 2»…); «Cancelar» deja el modelo como estaba.
import { unirTextura, prepararNiveles, etiquetasNivel } from './partes-niveles.js?v=20261222c';
import { soldar, topologia as topologiaBase, componentes, orientar, extraer, centroides, analizar } from './nucleo-malla.js?v=2.12';
// La misma malla se consulta muchas veces: se guarda su vecindad en vez de recalcularla.
const _topo = new WeakMap();
function topologia(m) { const k = m.tri, r = _topo.get(k); if (r && r.n === k.length && r.p === m.pos) return r.t; const t = topologiaBase(m); _topo.set(k, { n: k.length, p: m.pos, t }); return t; }
import { sinInterior, prepararSolido, cerrarPiezas } from './preparar-solido.js?v=20261229c';
import { pincel } from './nucleo-seleccion.js?v=2.10';
import { cortarPorSeleccion, cerrarAgujeros } from './nucleo-corte.js?v=2.10';
import { cortarPorPlano } from './nucleo-plano.js?v=2.10';
import { crearGrosor } from './grosor.js?v=20261216a';
import { pegarFuera, cruzaCuadrado } from './plano-finito.js?v=20261108p';

// 32 colores bien distintos entre sí (claros, oscuros y medios de cada tono).
const PALETA = [0xff6b6b, 0x4ecdc4, 0xffd166, 0x9b5de5, 0x06d6a0, 0xf78c6b, 0x118ab2, 0xef476f, 0xa7c957, 0xffa3e1, 0x8d99ae, 0xe9c46a, 0x00bbf9, 0xc77dff, 0x90be6d, 0xff9f1c,
  0x2b9348, 0xb5179e, 0xd4a373, 0x00f5d4, 0x8e7dff, 0xfee440, 0xe63946, 0x80ed99, 0x5e60ce, 0xffcad4, 0x52b788, 0xf15bb5, 0x4361ee, 0xbc6c25, 0x9ef01a, 0xb5838d];
// Distancia entre dos colores como la ve el ojo (ΔE en espacio Lab).
const labCache = new Map();
function labHex(c) {
  let r = labCache.get(c); if (r) return r;
  const lin = v => { v /= 255; return v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92; };
  const R = lin(c >> 16 & 255), G = lin(c >> 8 & 255), B = lin(c & 255);
  const x = (R * .4124 + G * .3576 + B * .1805) / .95047, y = R * .2126 + G * .7152 + B * .0722, z = (R * .0193 + G * .1192 + B * .9505) / 1.08883;
  const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  r = [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]; labCache.set(c, r); return r;
}
function distColor(a, b) { const p = labHex(a), q = labHex(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
// Colores por objeto: cada uno recibe el color más distinto de los objetos que lo tocan o están cerca
// (por ejemplo los dos ojos); si hay más objetos que colores, los repetidos quedan lejos uno del otro.
function asignarColores(et, total, topo, cent = null) {
  const vec = Array.from({ length: total }, () => new Set());
  for (let f = 0; f < et.length; f++) for (let k = 0; k < 3; k++) { const g = topo.gemela[3 * f + k]; if (g < 0) continue; const a = et[f], b = et[(g / 3) | 0]; if (a !== b && a >= 0 && b >= 0 && a < total && b < total) { vec[a].add(b); vec[b].add(a); } }
  if (cent) {
    // cajas de cada objeto: los que están a poca distancia también cuentan como vecinos
    const mn = Array.from({ length: total }, () => [Infinity, Infinity, Infinity]), mx = Array.from({ length: total }, () => [-Infinity, -Infinity, -Infinity]);
    let gmn = [Infinity, Infinity, Infinity], gmx = [-Infinity, -Infinity, -Infinity];
    for (let f = 0; f < et.length; f++) { const L = et[f]; if (L < 0 || L >= total) continue; for (let k = 0; k < 3; k++) { const v = cent[3 * f + k]; if (v < mn[L][k]) mn[L][k] = v; if (v > mx[L][k]) mx[L][k] = v; if (v < gmn[k]) gmn[k] = v; if (v > gmx[k]) gmx[k] = v; } }
    const cerca = Math.hypot(gmx[0] - gmn[0], gmx[1] - gmn[1], gmx[2] - gmn[2]) * .12;
    for (let a = 0; a < total; a++) for (let b = a + 1; b < total; b++) {
      if (!isFinite(mn[a][0]) || !isFinite(mn[b][0])) continue;
      let d2 = 0; for (let k = 0; k < 3; k++) { const d = Math.max(0, mn[a][k] - mx[b][k], mn[b][k] - mx[a][k]); d2 += d * d; }
      if (Math.sqrt(d2) < cerca) { vec[a].add(b); vec[b].add(a); }
    }
  }
  const pal = new Array(total).fill(-1), usados = new Uint16Array(PALETA.length);
  const orden = [...Array(total).keys()].sort((a, b) => vec[b].size - vec[a].size);
  for (const L of orden) {
    let mejor = 0, nota = -Infinity;
    for (let c = 0; c < PALETA.length; c++) {
      let d = 1e9; for (const v of vec[L]) if (pal[v] >= 0) d = Math.min(d, distColor(PALETA[c], PALETA[pal[v]]));
      const n = -usados[c] * 1e6 + Math.min(d, 60) - c * 1e-3;
      if (n > nota) { nota = n; mejor = c; }
    }
    pal[L] = mejor; usados[mejor]++;
  }
  return pal;
}
// Color libre (o el menos usado) para un objeto nuevo.
function colorLibre(pal) { const u = new Uint16Array(PALETA.length); for (const c of pal) if (c != null && c >= 0) u[c % PALETA.length]++; let m = 0; for (let c = 1; c < PALETA.length; c++) if (u[c] < u[m]) m = c; return m; }
// Cada objeto conserva su color aunque se cambie su número (al reordenar la barra): paletaActual[i] es
// la posición en la paleta del objeto i.
let paletaActual = null;
const colorDe = i => PALETA[(paletaActual?.[i] ?? i) % PALETA.length];

// Propuesta automática de etiquetas por cara (malla soldada).
export function proponer(m, topo, claves, { maxPiezas = 16, minima = .004, fijo = null } = {}) {
  const nf = m.tri.length / 3, et = new Int32Array(nf).fill(-1);
  let n = 0;
  for (let s = 0; s < nf; s++) {
    if (et[s] >= 0) continue;
    et[s] = n; const pila = [s];
    while (pila.length) {
      const f = pila.pop();
      for (let k = 0; k < 3; k++) { const g = topo.gemela[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (et[F] < 0 && claves[F] === claves[f]) { et[F] = n; pila.push(F); } }
    }
    n++;
  }
  // Área por etiqueta.
  const P = m.pos, T = m.tri, area = new Float64Array(nf);
  for (let f = 0; f < nf; f++) {
    const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    area[f] = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  // Partes pequeñas (no las manchitas de ruido): no se pegan a la vecina, van juntas al último objeto.
  let pequenas = null;
  const fusionar = () => {
    const A = new Float64Array(n); let total = 0; for (let f = 0; f < nf; f++) { A[et[f]] += area[f]; total += area[f]; }
    // Vecinos por aristas compartidas.
    const vec = Array.from({ length: n }, () => new Map());
    for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) { const g = topo.gemela[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0, a = et[f], b = et[F]; if (a !== b) vec[a].set(b, (vec[a].get(b) || 0) + 1); }
    // zonas pequeñas marcadas como detalle de otro color (ojos, botones): no cuentan como «pequeñas»
    // y, si sobran piezas, se unen las últimas
    const prot = new Uint8Array(n); if (fijo) for (let f = 0; f < nf; f++) if (fijo[f]) prot[et[f]] = 1;
    const vivos = [...Array(n).keys()].filter(i => A[i] > 0).sort((a, b) => (prot[a] ? 8 : 1) * A[a] - (prot[b] ? 8 : 1) * A[b]); // un detalle «vale» como una zona 8 veces mayor
    const destino = new Int32Array(n).map((_, i) => i), peq = new Uint8Array(n);
    let quedan = vivos.length, nPeq = 0;
    for (const i of vivos) {
      const pequena = A[i] < total * minima && !prot[i];
      if (pequena && A[i] >= total * minima * .1) { peq[i] = 1; nPeq++; quedan--; continue; }
      // con partes pequeñas, el último lugar es para ellas
      if (!pequena && quedan <= maxPiezas - (nPeq ? 1 : 0)) break;
      let mejor = -1, cuenta = 0; for (const [j, c] of vec[i]) if (c > cuenta && destino[j] === j && !peq[j]) { mejor = j; cuenta = c; }
      if (mejor < 0) { if (pequena) { peq[i] = 1; nPeq++; quedan--; } continue; } // parte suelta sin vecinos
      destino[i] = mejor; quedan--;
      for (const [j, c] of vec[i]) if (j !== mejor) { vec[mejor].set(j, (vec[mejor].get(j) || 0) + c); vec[j].set(mejor, (vec[j].get(mejor) || 0) + c); }
      A[mejor] += A[i];
    }
    const raiz = i => { while (destino[i] !== i) i = destino[i]; return i; };
    for (let f = 0; f < nf; f++) et[f] = raiz(et[f]);
    if (nPeq) { pequenas = n; for (let f = 0; f < nf; f++) if (peq[et[f]]) et[f] = n; } // etiqueta provisional del grupo
  };
  fusionar();
  // Numeración por tamaño; lo que sobre del límite se junta con la última, y las pequeñas van al final.
  const renumerar = () => {
    const A = new Map(); for (let f = 0; f < nf; f++) if (et[f] !== pequenas) A.set(et[f], (A.get(et[f]) || 0) + area[f]);
    const lim = maxPiezas - (pequenas != null ? 1 : 0);
    const orden = [...A.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0]), nuevo = new Map();
    orden.forEach((e, i) => nuevo.set(e, Math.min(i, lim - 1)));
    const nGrandes = Math.min(orden.length, lim);
    if (pequenas != null) nuevo.set(pequenas, nGrandes);
    for (let f = 0; f < nf; f++) et[f] = nuevo.get(et[f]);
    if (pequenas != null) pequenas = nGrandes;
    return nGrandes + (pequenas != null ? 1 : 0);
  };
  const total = renumerar();
  return { etiquetas: et, total, area, pequenas };
}

// Separación exacta: devuelve [{etiqueta, mallas:[{pos,tri,color}]}].
// Corte con profundidad fija (tapón): la zona marcada se separa como una pieza de grosor D.
// La cara interior es la misma zona metida D mm hacia dentro (según la normal) y unas paredes la
// unen con el borde. El resto recibe exactamente la cara interior y las paredes al revés, así las
// dos piezas encajan y quedan cerradas.
export function cortarConProfundidad(malla, mask, D, col, { comprobar = null, nombre = 'la pieza' } = {}) {
  const P = malla.pos, T = malla.tri, nf = T.length / 3, nV = P.length / 3;
  const vn = new Float64Array(nV * 3);
  for (let f = 0; f < nf; f++) {
    const a = T[3 * f], b = T[3 * f + 1], c = T[3 * f + 2];
    const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2], vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) { vn[3 * v] += nx; vn[3 * v + 1] += ny; vn[3 * v + 2] += nz; }
  }
  for (let v = 0; v < nV; v++) { const l = Math.hypot(vn[3 * v], vn[3 * v + 1], vn[3 * v + 2]) || 1; vn[3 * v] /= l; vn[3 * v + 1] /= l; vn[3 * v + 2] /= l; }
  // Vértices de la zona y su copia metida hacia dentro.
  const nuevo = new Int32Array(nV).fill(-1); let n2 = nV;
  for (let f = 0; f < nf; f++) if (mask[f]) for (let k = 0; k < 3; k++) { const v = T[3 * f + k]; if (nuevo[v] < 0) nuevo[v] = n2++; }
  const pos = new Float64Array(n2 * 3); pos.set(P);
  const muestras = [];
  for (let v = 0; v < nV; v++) if (nuevo[v] >= 0) {
    const w = nuevo[v]; pos[3 * w] = P[3 * v] - D * vn[3 * v]; pos[3 * w + 1] = P[3 * v + 1] - D * vn[3 * v + 1]; pos[3 * w + 2] = P[3 * v + 2] - D * vn[3 * v + 2];
    muestras.push(v);
  }
  // La pieza no puede ser más gruesa que la figura en esa zona.
  if (comprobar) {
    const paso = Math.max(1, Math.floor(muestras.length / 600));
    for (let i = 0; i < muestras.length; i += paso) { const v = muestras[i]; if (!comprobar([P[3 * v], P[3 * v + 1], P[3 * v + 2]], [vn[3 * v], vn[3 * v + 1], vn[3 * v + 2]], D)) throw new Error(`La profundidad de ${nombre} (${D} mm) atraviesa la figura: bájala.`); }
  }
  // Aristas del borde de la zona (orientadas como en la cara de la zona).
  const clave = (a, b) => a * n2 + b, aristas = new Set();
  for (let f = 0; f < nf; f++) if (mask[f]) for (let k = 0; k < 3; k++) aristas.add(clave(T[3 * f + k], T[3 * f + (k + 1) % 3]));
  const pieza = [], resto = [], colP = [], colR = [];
  let cP = -1, cR = -1; { const cuenta = [new Map(), new Map()]; for (let f = 0; f < nf; f++) { const m = cuenta[mask[f] ? 0 : 1]; m.set(col[f], (m.get(col[f]) || 0) + 1); } cP = [...cuenta[0]].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0; cR = [...cuenta[1]].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0; }
  for (let f = 0; f < nf; f++) {
    const a = T[3 * f], b = T[3 * f + 1], c = T[3 * f + 2];
    if (!mask[f]) { resto.push(a, b, c); colR.push(col[f]); continue; }
    pieza.push(a, b, c); colP.push(col[f]);
    const A = nuevo[a], B = nuevo[b], C = nuevo[c];
    pieza.push(C, B, A); colP.push(cP);   // cara interior de la pieza (hacia dentro)
    resto.push(A, B, C); colR.push(cR);   // misma cara para el resto (hacia fuera del resto)
    for (const [x, y] of [[a, b], [b, c], [c, a]]) {
      if (aristas.has(clave(y, x))) continue; // arista interior de la zona
      const X = nuevo[x], Y = nuevo[y];
      pieza.push(y, x, X, y, X, Y); colP.push(cP, cP);
      resto.push(X, x, y, Y, X, y); colR.push(cR, cR);
    }
  }
  const compactar = tri => { const mapa = new Int32Array(n2).fill(-1), lista = []; const t = Uint32Array.from(tri, v => { if (mapa[v] < 0) { mapa[v] = lista.length; lista.push(v); } return mapa[v]; }); const p = new Float32Array(lista.length * 3); lista.forEach((v, i) => { p[3 * i] = pos[3 * v]; p[3 * i + 1] = pos[3 * v + 1]; p[3 * i + 2] = pos[3 * v + 2]; }); return { pos: p, tri: t }; };
  return { piezas: [{ lado: 'seleccion', malla: compactar(pieza), color: Int16Array.from(colP) }, { lado: 'resto', malla: compactar(resto), color: Int16Array.from(colR) }] };
}

// Grosor aproximado del corte automático de una zona: lo que se aparta su superficie del plano
// de su borde (para mostrarlo al usuario).
export function profundidadAuto(m, mask) {
  const P = m.pos, T = m.tri, nf = T.length / 3, borde = new Set(), zona = new Set(), aristas = new Set();
  for (let f = 0; f < nf; f++) if (mask[f]) for (let k = 0; k < 3; k++) aristas.add(T[3 * f + k] + ':' + T[3 * f + (k + 1) % 3]);
  let nx = 0, ny = 0, nz = 0;
  for (let f = 0; f < nf; f++) if (mask[f]) for (let k = 0; k < 3; k++) {
    const a = T[3 * f + k], b = T[3 * f + (k + 1) % 3]; zona.add(a);
    if (!aristas.has(b + ':' + a)) { borde.add(a); borde.add(b); }
    if (k === 0) { const c = T[3 * f + 2]; const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2], vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2]; nx += uy * vz - uz * vy; ny += uz * vx - ux * vz; nz += ux * vy - uy * vx; }
  }
  if (!borde.size) return null;
  const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  let cx = 0, cy = 0, cz = 0; for (const v of borde) { cx += P[3 * v]; cy += P[3 * v + 1]; cz += P[3 * v + 2]; } cx /= borde.size; cy /= borde.size; cz /= borde.size;
  let d = 0; for (const v of zona) d = Math.max(d, (P[3 * v] - cx) * nx + (P[3 * v + 1] - cy) * ny + (P[3 * v + 2] - cz) * nz);
  return d;
}

// ===================== Corte curvo para islas (ojos, botones…) =====================
// Una zona de color rodeada por otra (un ojo en la cara) sale como un «botón»: por fuera el contorno es una
// elipse suave ajustada a lo pintado, y por detrás un cuenco curvo. El hueco que queda en la otra pieza
// tiene la misma forma, así la pieza entra justa y se centra sola. Se hace con Manifold (sólidos exactos).
// Devuelve null si la zona no es una isla redondeada o si algo no queda bien (se sigue con la tapa).
let _NM = null;
async function manifoldParaCortes() {
  if (_NM === false) return null;
  if (_NM) return _NM;
  try { const nm = await import('./nucleo-manifold.js?v=20261208d'); await nm.cargarManifold(); _NM = nm; return nm; } catch (e) { _NM = false; return null; }
}
function normalCara(P, T, f) {
  const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
  const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; // longitud = 2·área
}
// Cada parte suelta de la máscara (dos ojos del mismo color = dos partes).
function partesMascara(m, mask) {
  const G = topologia(m).gemela, id = new Int32Array(mask.length).fill(-1), partes = [];
  for (let f0 = 0; f0 < mask.length; f0++) {
    if (!mask[f0] || id[f0] >= 0) continue;
    const k = partes.length, lista = [f0]; id[f0] = k;
    for (let i = 0; i < lista.length; i++) { const f = lista[i]; for (let j = 0; j < 3; j++) { const g = G[3 * f + j]; if (g < 0) continue; const h = (g / 3) | 0; if (mask[h] && id[h] < 0) { id[h] = k; lista.push(h); } } }
    partes.push(lista);
  }
  return partes;
}
// Analiza una isla y devuelve el cuenco que la saca, o null.
function cuencoDeIsla(m, caras, diag) {
  const P = m.pos, T = m.tri, sub = new Uint8Array(T.length / 3); for (const f of caras) sub[f] = 1;
  const bucles = bordesZona(m, sub); if (!bucles || bucles.length !== 1) return null;
  const B = bucles[0]; if (B.length < 8) return null;
  // Dirección de salida: normal media de la zona (hacia fuera).
  let n = [0, 0, 0], area = 0; for (const f of caras) { const q = normalCara(P, T, f); n[0] += q[0]; n[1] += q[1]; n[2] += q[2]; area += Math.hypot(...q) / 2; }
  const ln = Math.hypot(...n); if (!(ln > 0)) return null; n = n.map(x => x / ln);
  // La zona tiene que mirar hacia fuera casi entera (si no, no se podría sacar en esa dirección).
  let atras = 0; for (const f of caras) { const q = normalCara(P, T, f), l = Math.hypot(...q); if (l > 0 && (q[0] * n[0] + q[1] * n[1] + q[2] * n[2]) / l < 0.1) atras += l / 2; }
  if (atras > 0.08 * area) return null;
  // Ejes del plano y elipse ajustada al contorno (momentos pesados por la longitud de cada tramo).
  const a0 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  let u = [n[1] * a0[2] - n[2] * a0[1], n[2] * a0[0] - n[0] * a0[2], n[0] * a0[1] - n[1] * a0[0]]; const lu = Math.hypot(...u); u = u.map(x => x / lu);
  const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const pts = B.map(v => [P[3 * v], P[3 * v + 1], P[3 * v + 2]]);
  let L = 0, cx = 0, cy = 0, cz = 0; const seg = [];
  for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); seg.push(l); L += l; cx += l * (p[0] + q[0]) / 2; cy += l * (p[1] + q[1]) / 2; cz += l * (p[2] + q[2]) / 2; }
  const c = [cx / L, cy / L, cz / L];
  const uv = pts.map(p => { const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; return [d[0] * u[0] + d[1] * u[1] + d[2] * u[2], d[0] * w[0] + d[1] * w[1] + d[2] * w[2], d[0] * n[0] + d[1] * n[1] + d[2] * n[2]]; });
  let sxx = 0, sxy = 0, syy = 0, mx = 0, my = 0;
  for (let i = 0; i < uv.length; i++) { const p = uv[i], q = uv[(i + 1) % uv.length], l = seg[i], x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2; mx += l * x; my += l * y; }
  mx /= L; my /= L;
  for (let i = 0; i < uv.length; i++) { const p = uv[i], q = uv[(i + 1) % uv.length], l = seg[i], x = (p[0] + q[0]) / 2 - mx, y = (p[1] + q[1]) / 2 - my; sxx += l * x * x; sxy += l * x * y; syy += l * y * y; }
  sxx /= L; sxy /= L; syy /= L;
  const tr = sxx + syy, det = sxx * syy - sxy * sxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det)), l1 = tr / 2 + disc, l2 = tr / 2 - disc;
  if (!(l2 > 0)) return null;
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy), ca = Math.cos(ang), sa = Math.sin(ang);
  let ra = Math.sqrt(2 * l1), rb = Math.sqrt(2 * l2);
  // Escala para que la elipse pase por el contorno en promedio, y error del ajuste.
  const rel = uv.map(p => { const x = p[0] - mx, y = p[1] - my, X = x * ca + y * sa, Y = -x * sa + y * ca; return Math.hypot(X / ra, Y / rb); });
  const media = rel.reduce((s, x) => s + x, 0) / rel.length; ra *= media; rb *= media;
  const err = rel.reduce((s, x) => s + Math.abs(x / media - 1), 0) / rel.length;
  if (err > 0.12 || rb / ra < 0.25) return null;
  if (Math.max(ra, rb) > 0.3 * diag) return null; // demasiado grande para ser una isla
  // Centro y ejes finales de la elipse.
  const C = [c[0] + mx * u[0] + my * w[0], c[1] + mx * u[1] + my * w[1], c[2] + mx * u[2] + my * w[2]];
  const ea = [ca * u[0] + sa * w[0], ca * u[1] + sa * w[1], ca * u[2] + sa * w[2]], eb = [n[1] * ea[2] - n[2] * ea[1], n[2] * ea[0] - n[0] * ea[2], n[0] * ea[1] - n[1] * ea[0]];
  // Profundidad: por debajo del punto más hundido de la zona, más un grosor imprimible.
  let hmin = 0, hmax = 0; for (const f of caras) for (let j = 0; j < 3; j++) { const v = 3 * T[3 * f + j], h = (P[v] - C[0]) * n[0] + (P[v + 1] - C[1]) * n[1] + (P[v + 2] - C[2]) * n[2]; if (h < hmin) hmin = h; if (h > hmax) hmax = h; }
  const grosor = Math.max(0.35 * Math.min(ra, rb), 0.006 * diag);
  return { C, ea, eb, n, ra, rb, prof: -hmin + grosor, alto: hmax + 0.05 * diag + grosor, err, area };
}
function solidoCuenco(nm, k) {
  const W = nm.manifoldW(), seg = 96;
  // Cilindro elíptico desde el plano hacia fuera + medio elipsoide hacia dentro (se unen sin escalón).
  const cil = W.Manifold.cylinder(1, 1, 1, seg, false), cilE = cil.scale([k.ra, k.rb, k.alto]); cil.delete();
  const esf = W.Manifold.sphere(1, seg), esfE = esf.scale([k.ra, k.rb, k.prof]); esf.delete();
  const K = cilE.add(esfE); cilE.delete(); esfE.delete();
  const M = [k.ea[0], k.ea[1], k.ea[2], 0, k.eb[0], k.eb[1], k.eb[2], 0, k.n[0], k.n[1], k.n[2], 0, k.C[0], k.C[1], k.C[2], 1];
  const R = K.transform(M); K.delete(); return R;
}
const masFrecuente = arr => { const c = new Map(); let mejor = arr[0], nm = 0; for (const x of arr) { const k = (c.get(x) || 0) + 1; c.set(x, k); if (k > nm) { nm = k; mejor = x; } } return mejor; };
// Une dos mallas en una (sin soldar: quedan como partes separadas de la misma pieza).
function juntarMallas(a, ca, b, cb) {
  const nv = a.pos.length / 3, pos = new Float32Array(a.pos.length + b.pos.length), tri = new Uint32Array(a.tri.length + b.tri.length), col = new Int16Array(ca.length + cb.length);
  pos.set(a.pos); pos.set(b.pos, a.pos.length); tri.set(a.tri); for (let i = 0; i < b.tri.length; i++) tri[a.tri.length + i] = b.tri[i] + nv; col.set(ca); col.set(cb, ca.length);
  return { malla: { pos, tri }, col };
}
export async function corteIsla(mallaTodo, maskTodo, colTodo, L) {
  // Primero lo rápido: ¿cada parte de la zona es una isla redondeada? (si no, ni se carga Manifold)
  {
    const pt = partesMascara(mallaTodo, maskTodo); if (!pt.length || pt.length > 8) return null;
    let a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]; const P = mallaTodo.pos;
    for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < a[k]) a[k] = P[i]; if (P[i] > b[k]) b[k] = P[i]; }
    const dg = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (pt.some(c => !cuencoDeIsla(mallaTodo, c, dg))) return null;
  }
  const nm = await manifoldParaCortes(); if (!nm) return null;
  // Solo se trabaja con las partes sueltas que tocan la zona (las demás quedan igual): Manifold necesita
  // una malla cerrada, y así un defecto en otra parte del modelo no impide el corte.
  const comp = componentes(mallaTodo, topologia(mallaTodo)), tocadas = new Set();
  for (let f = 0; f < maskTodo.length; f++) if (maskTodo[f]) tocadas.add(comp.id[f]);
  if (tocadas.size > 8) return null;
  const enA = [], enB = []; for (let f = 0; f < maskTodo.length; f++) (tocadas.has(comp.id[f]) ? enA : enB).push(f);
  let malla = extraer(mallaTodo.pos, mallaTodo.tri, enA), col = Int16Array.from(enA, f => colTodo[f]), mask = Uint8Array.from(enA, f => maskTodo[f]);
  const otras = enB.length ? { malla: extraer(mallaTodo.pos, mallaTodo.tri, enB), col: Int16Array.from(enB, f => colTodo[f]) } : null;
  if (!analizar(malla).cerrada) {
    // Pequeños defectos (vértices repetidos, triángulos sin área): se suelda y se vuelve a probar.
    const sd = soldar(sopaDe(malla), 1e-6 * Math.cbrt(Math.abs(analizar(malla).volumen) || 1));
    const or = sd.origen ? sd : null;
    if (!or || !analizar(sd.malla).cerrada) { if (globalThis.__dbgV) console.log('isla: la parte no está cerrada', JSON.stringify(analizar(malla)).slice(0, 160)); return null; }
    col = Int16Array.from(sd.origen, f => col[f]); mask = Uint8Array.from(sd.origen, f => mask[f]); malla = sd.malla;
  }
  const partes = partesMascara(malla, mask); if (!partes.length || partes.length > 8) return null;
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < malla.pos.length; i++) { const k = i % 3; if (malla.pos[i] < mn[k]) mn[k] = malla.pos[i]; if (malla.pos[i] > mx[k]) mx[k] = malla.pos[i]; }
  const diag = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
  const cuencos = partes.map(c => cuencoDeIsla(malla, c, diag)); if (cuencos.some(k => !k)) return null;
  // Colores: la pieza lleva el color de la zona; el hueco, el de lo que la rodea.
  const T = malla.tri, G = topologia(malla).gemela, fuera = [];
  for (let h = 0; h < T.length; h++) { const f = (h / 3) | 0, g = G[h]; if (mask[f] && g >= 0 && !mask[(g / 3) | 0]) fuera.push(col[(g / 3) | 0]); }
  const colPieza = masFrecuente(Array.from(partes[0], f => col[f])), colHueco = fuera.length ? masFrecuente(fuera) : colPieza;
  const MARCA = -32768, piezas = [];
  let resto = { pos: malla.pos, tri: malla.tri }, restoCol = col;
  const contar = mm => componentes(mm, topologiaBase(mm)).n;
  const compAntes = contar(resto);
  for (let i = 0; i < partes.length; i++) {
    const k = cuencos[i]; let K = null;
    try {
      K = solidoCuenco(nm, k);
      const dentro = nm.operarConColor(resto, restoCol, K, MARCA, 'interseccion');
      const fueraM = nm.operarConColor(resto, restoCol, K, MARCA, 'resta');
      K.delete(); K = null;
      const pz = { pos: dentro.pos, tri: dentro.tri }, rs = { pos: fueraM.pos, tri: fueraM.tri };
      if (!pz.tri.length || !rs.tri.length) return null;
      if (contar(pz) !== 1 || contar(rs) !== compAntes) return null;
      if (!analizar(pz).cerrada || !analizar(rs).cerrada) return null;
      // La pieza solo debe llevarse la zona pintada (y lo que esté dentro de ella), no otra parte del modelo.
      let suya = 0, ajena = 0; const P2 = dentro.pos, T2 = dentro.tri;
      for (let f = 0; f < T2.length / 3; f++) { const c = dentro.color[f]; if (c === MARCA) continue; const a = Math.hypot(...normalCara(P2, T2, f)) / 2; if (((c / 64) | 0) === L) suya += a; else ajena += a; }
      if (suya < 0.8 * k.area || ajena > 0.35 * k.area) return null;
      for (let f = 0; f < dentro.color.length; f++) if (dentro.color[f] === MARCA) dentro.color[f] = colPieza;
      for (let f = 0; f < fueraM.color.length; f++) if (fueraM.color[f] === MARCA) fueraM.color[f] = colHueco;
      piezas.push({ lado: 'seleccion', malla: pz, color: dentro.color });
      resto = rs; restoCol = fueraM.color;
      if (globalThis.__dbgV) console.log('isla', L, 'elipse', k.ra.toFixed(4), k.rb.toFixed(4), 'error', k.err.toFixed(3), 'prof', k.prof.toFixed(4), 'C', k.C.map(x => x.toFixed(4)).join(','), 'n', k.n.map(x => x.toFixed(3)).join(','));
    } catch (e) { if (K) K.delete(); if (globalThis.__dbgV) { console.log('isla falló', e.message); globalThis.__islaFallo = resto; } return null; }
  }
  // Lo pintado que quedó fuera de la elipse (los bordes irregulares de la pintura) pasa al color de alrededor:
  // si no, se intentaría separar como trocitos sueltos.
  for (let f = 0; f < restoCol.length; f++) if (((restoCol[f] / 64) | 0) === L) restoCol[f] = colHueco;
  if (otras) { const j = juntarMallas(resto, restoCol, otras.malla, otras.col); resto = j.malla; restoCol = j.col; }
  piezas.push({ lado: 'resto', malla: resto, color: restoCol });
  return { piezas, metodo: 'isla curva' };
}

// ===================== Corte con plano (respaldo) =====================
export function bordesZona(m, mask) {
  const T = m.tri, G = topologia(m).gemela, sig = new Map();
  for (let h = 0; h < T.length; h++) {
    const f = (h / 3) | 0, g = G[h]; if (!mask[f] || g < 0 || mask[(g / 3) | 0]) continue;
    const a = T[h], b = T[h - (h % 3) + ((h % 3) + 1) % 3];
    if (sig.has(a)) return null; // el borde se toca en un punto: no es un contorno simple
    sig.set(a, b);
  }
  const bucles = [], visto = new Set();
  for (const ini of sig.keys()) {
    if (visto.has(ini)) continue;
    const v = []; let x = ini;
    do { if (visto.has(x)) return null; visto.add(x); v.push(x); x = sig.get(x); if (x === undefined) return null; } while (x !== ini);
    bucles.push(v);
  }
  return bucles;
}
// Plano que mejor se ajusta a unos puntos (ejes por autovectores de la covarianza, método de Jacobi).
export function planoDePuntos(P, verts) {
  const n = verts.length, c = [0, 0, 0];
  for (const v of verts) for (let k = 0; k < 3; k++) c[k] += P[3 * v + k] / n;
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const v of verts) { const d = [P[3 * v] - c[0], P[3 * v + 1] - c[1], P[3 * v + 2] - c[2]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i][j] += d[i] * d[j]; }
  const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let it = 0; it < 40; it++) {
    let p = 0, q = 1; for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) if (Math.abs(A[i][j]) > Math.abs(A[p][q])) { p = i; q = j; }
    if (Math.abs(A[p][q]) < 1e-30) break;
    const th = .5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]), cs = Math.cos(th), sn = Math.sin(th);
    for (let k = 0; k < 3; k++) { const x = A[k][p], y = A[k][q]; A[k][p] = cs * x - sn * y; A[k][q] = sn * x + cs * y; }
    for (let k = 0; k < 3; k++) { const x = A[p][k], y = A[q][k]; A[p][k] = cs * x - sn * y; A[q][k] = sn * x + cs * y; }
    for (let k = 0; k < 3; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = cs * x - sn * y; V[k][q] = sn * x + cs * y; }
  }
  const ord = [0, 1, 2].sort((a, b) => A[b][b] - A[a][a]), eje = i => [V[0][ord[i]], V[1][ord[i]], V[2][ord[i]]];
  const u = eje(0), w = eje(1), nn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], d0 = nn[0] * c[0] + nn[1] * c[1] + nn[2] * c[2]; // n = u × w (ejes de mano derecha)
  let dev = 0, mu = 0, mw = 0;
  for (const v of verts) {
    const d = [P[3 * v] - c[0], P[3 * v + 1] - c[1], P[3 * v + 2] - c[2]];
    dev = Math.max(dev, Math.abs(d[0] * nn[0] + d[1] * nn[1] + d[2] * nn[2]));
    mu = Math.max(mu, Math.abs(d[0] * u[0] + d[1] * u[1] + d[2] * u[2])); mw = Math.max(mw, Math.abs(d[0] * w[0] + d[1] * w[1] + d[2] * w[2]));
  }
  return { c, u, w, n: nn, d0, dev, tam: 2 * Math.max(mu, mw), mu, mw };
}
// Corta {pos, tri} con un plano cualquiera (se gira para que el plano sea z = d0 y se usa el corte exacto).
function cortarPlanoCualquiera(malla, col, pl) {
  const { u, w, n } = pl, P = malla.pos, R = new Float32Array(P.length);
  for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; R[i] = x * u[0] + y * u[1] + z * u[2]; R[i + 1] = x * w[0] + y * w[1] + z * w[2]; R[i + 2] = x * n[0] + y * n[1] + z * n[2]; }
  const r = cortarPorPlano({ pos: R, tri: malla.tri }, 2, pl.d0, { color: col });
  // de vuelta a los ejes originales (u, w, n son ortonormales)
  const volver = Q => { const O = new Float32Array(Q.length); for (let i = 0; i < Q.length; i += 3) { const a = Q[i], b = Q[i + 1], c = Q[i + 2]; for (let k = 0; k < 3; k++) O[i + k] = a * u[k] + b * w[k] + c * n[k]; } return O; };
  return r.piezas.map(q => ({ malla: { pos: volver(q.malla.pos), tri: q.malla.tri }, lado: q.lado, col: q.color }));
}
const sopaDe = mm => { const T = mm.tri, P = mm.pos, S = new Float32Array(T.length * 3); for (let i = 0; i < T.length; i++) { const v = 3 * T[i]; S[3 * i] = P[v]; S[3 * i + 1] = P[v + 1]; S[3 * i + 2] = P[v + 2]; } return S; };
// Plano que más coincide con la pintura cerca de un borde ondulado: se prueban inclinaciones pequeñas
// (hasta ±14°) y alturas entre el punto más bajo y el más alto del borde; gana el que deja menos
// superficie del lado equivocado (zona que quedaría fuera + superficie ajena que entraría).
function mejorPlano(malla, mask, b, pl0, caras) {
  const P = malla.pos, rad = Math.PI / 180, angs = [-14, -7, 0, 7, 14].map(a => Math.tan(a * rad));
  let mejor = null;
  for (const ta of angs) for (const tb of angs) {
    let n = [pl0.n[0] + ta * pl0.u[0] + tb * pl0.w[0], pl0.n[1] + ta * pl0.u[1] + tb * pl0.w[1], pl0.n[2] + ta * pl0.u[2] + tb * pl0.w[2]];
    const ln = Math.hypot(...n); n = n.map(x => x / ln);
    const du = pl0.u[0] * n[0] + pl0.u[1] * n[1] + pl0.u[2] * n[2];
    let u = [pl0.u[0] - du * n[0], pl0.u[1] - du * n[1], pl0.u[2] - du * n[2]]; const lu = Math.hypot(...u); u = u.map(x => x / lu);
    const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]; // n = u × w
    let hmin = Infinity, hmax = -Infinity, mu = 0, mw = 0;
    for (const v of b) {
      const dx = P[3 * v] - pl0.c[0], dy = P[3 * v + 1] - pl0.c[1], dz = P[3 * v + 2] - pl0.c[2], h = dx * n[0] + dy * n[1] + dz * n[2];
      if (h < hmin) hmin = h; if (h > hmax) hmax = h;
      mu = Math.max(mu, Math.abs(dx * u[0] + dy * u[1] + dz * u[2])); mw = Math.max(mw, Math.abs(dx * w[0] + dy * w[1] + dz * w[2]));
    }
    const mitU = mu * 1.25 + pl0.tam * .05, mitW = mw * 1.25 + pl0.tam * .05, alto = Math.max(hmax - hmin, pl0.tam * .1) * 1.5;
    // caras de la banda (dentro del cuadrado y cerca del plano)
    const lista = [];
    for (const f of caras.ids) {
      const dx = caras.c[3 * f] - pl0.c[0], dy = caras.c[3 * f + 1] - pl0.c[1], dz = caras.c[3 * f + 2] - pl0.c[2];
      if (Math.abs(dx * u[0] + dy * u[1] + dz * u[2]) > mitU || Math.abs(dx * w[0] + dy * w[1] + dz * w[2]) > mitW) continue;
      const h = dx * n[0] + dy * n[1] + dz * n[2]; if (h < hmin - alto || h > hmax + alto) continue;
      lista.push(h, caras.a[f], mask[f]);
    }
    // lado de la zona: donde queda la mayor parte de su área
    let lz = 0; for (let i = 0; i < lista.length; i += 3) if (lista[i + 2]) lz += lista[i + 1] * Math.sign(lista[i] - (hmin + hmax) / 2);
    const sz = lz >= 0 ? 1 : -1;
    for (let k = 0; k <= 8; k++) {
      const d = hmin + (hmax - hmin) * k / 8; let malo = 0;
      for (let i = 0; i < lista.length; i += 3) { const lado = (lista[i] - d) * sz > 0; if (lista[i + 2] ? !lado : lado) malo += lista[i + 1]; }
      if (!mejor || malo < mejor.malo) mejor = { malo, n, u, w, d };
    }
  }
  const { n, u, w, d } = mejor, c = pl0.c;
  const cc = [c[0] + d * n[0], c[1] + d * n[1], c[2] + d * n[2]];
  let mu = 0, mw = 0; for (const v of b) { const dx = P[3 * v] - cc[0], dy = P[3 * v + 1] - cc[1], dz = P[3 * v + 2] - cc[2]; mu = Math.max(mu, Math.abs(dx * u[0] + dy * u[1] + dz * u[2])); mw = Math.max(mw, Math.abs(dx * w[0] + dy * w[1] + dz * w[2])); }
  return { c: cc, u, w, n, d0: n[0] * cc[0] + n[1] * cc[1] + n[2] * cc[2], dev: pl0.dev, tam: 2 * Math.max(mu, mw), mu, mw, optimizado: true, malo: mejor.malo };
}
// flexible: también acepta bordes ondulados (hasta tolMax); el corte sigue el plano que más coincide con la
// pintura y se rechaza si pasa a la pieza vecina más de maxError del área pintada.
export function cortePlanoLocal(malla, mask, col, L, { tol = .12, flexible = false, tolMax = .3, maxError = .1, maxAjeno = Infinity } = {}) {
  const bucles = bordesZona(malla, mask); if (!bucles || !bucles.length || bucles.length > 12) return null;
  const planos = []; let caras = null, optimizado = false;
  for (const b of bucles) {
    if (b.length < 6) return null;
    const pl = planoDePuntos(malla.pos, b), tam = Math.max(pl.tam, 1e-9);
    if (pl.dev <= tol * tam) { planos.push(pl); continue; }
    if (!flexible || pl.dev > tolMax * tam) return null; // borde ondulado: lo resuelve otro método
    if (!caras) { // centro y área de cada cara (una vez)
      const P = malla.pos, T = malla.tri, nf = T.length / 3, c = new Float32Array(nf * 3), a = new Float32Array(nf), ids = new Uint32Array(nf);
      for (let f = 0; f < nf; f++) { const i = 3 * T[3 * f], j = 3 * T[3 * f + 1], k = 3 * T[3 * f + 2]; for (let q = 0; q < 3; q++) c[3 * f + q] = (P[i + q] + P[j + q] + P[k + q]) / 3; const ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2], vx = P[k] - P[i], vy = P[k + 1] - P[i + 1], vz = P[k + 2] - P[i + 2]; a[f] = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; ids[f] = f; }
      caras = { c, a, ids };
    }
    planos.push(mejorPlano(malla, mask, b, pl, caras)); optimizado = true;
  }
  // Descarte temprano: si el mejor plano ya deja demasiada superficie en el lado equivocado,
  // no vale la pena cortar (el error final no puede ser mucho menor).
  if (optimizado) {
    let zona = 0, malo = 0; for (let f = 0; f < caras.a.length; f++) if (mask[f]) zona += caras.a[f];
    for (const pl of planos) if (pl.malo) malo += pl.malo;
    if (zona > 0 && malo / zona > 2 * maxError) { globalThis.__errPlano = malo / zona; return null; }
  }
  let piezas = [{ malla, col }];
  for (const pl of planos) {
    // Cuadrado del corte: el tamaño del borde con un margen, para no cortar otras partes que crucen el plano.
    const c = { centro: pl.c, u: pl.u, w: pl.w, mitad: pl.mu * 1.25 + pl.tam * .05, mitadW: pl.mw * 1.25 + pl.tam * .05 };
    const sig = [];
    for (const pz of piezas) {
      if (!cruzaCuadrado(sopaDe(pz.malla), pl.n, pl.d0, c)) { sig.push(pz); continue; }
      let partes; try { partes = cortarPlanoCualquiera(pz.malla, pz.col, pl); } catch (e) { return null; }
      const lado = x => { const ps = partes.filter(q => q.lado === x), ss = ps.map(q => sopaDe(q.malla)), nS = ss.reduce((t, a) => t + a.length, 0), S = new Float32Array(nS), C = new Int16Array(nS / 9); let o = 0, k = 0;
        ps.forEach((q, i) => { S.set(ss[i], o); o += ss[i].length; C.set(q.col, k); k += q.col.length; }); return { sopa: S, col: C }; };
      const r = pegarFuera(lado('encima'), lado('debajo'), pl.n, pl.d0, c);
      for (const q of r.piezas) {
        const s2 = soldar(q.sopa, 1e-6); let mm = orientar(s2.malla).malla, cc = Int16Array.from(s2.origen, o => q.col[o]);
        let an = analizar(mm);
        // Al volver a pegar pueden quedar unos pocos agujeritos donde una sección roza el borde del cuadrado: se tapan.
        if (!an.cerrada && !an.noVariedad && an.abiertas > 0 && an.abiertas <= 60) {
          try { const t = cerrarAgujeros(mm), n0 = cc.length; if (t.agujeros) { const c2 = new Int16Array(t.malla.tri.length / 3); c2.set(cc); const mayor = (() => { const k = new Map(); for (const x of cc) k.set(x, (k.get(x) || 0) + 1); let b = cc[0], v = -1; for (const [x, y] of k) if (y > v) { v = y; b = x; } return b; })(); c2.fill(mayor, n0); mm = orientar(t.malla).malla; cc = c2; an = analizar(mm); } } catch (e) { /* no se pudo tapar */ }
        }
        if (!an.cerrada) return null;
        sig.push({ malla: mm, col: cc });
      }
    }
    piezas = sig;
  }
  if (piezas.length < 2) return null;
  // Cada pieza va a la selección si la mayor parte de su superficie es de la zona.
  const areaTri = (P, T, f) => { const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; };
  let zonaTot = 0; for (let f = 0; f < malla.tri.length / 3; f++) if (mask[f]) zonaTot += areaTri(malla.pos, malla.tri, f);
  let zonaSel = 0, ajeno = 0; const out = [];
  for (const pz of piezas) {
    let si = 0, no = 0; const T = pz.malla.tri;
    const Pp = pz.malla.pos, enTapa = f => planos.some(pl => { const e = 1e-5 * Math.max(pl.tam, 1e-9); for (let k = 0; k < 3; k++) { const v = 3 * T[3 * f + k]; if (Math.abs(Pp[v] * pl.n[0] + Pp[v + 1] * pl.n[1] + Pp[v + 2] * pl.n[2] - pl.d0) > e) return false; } return true; });
    for (let f = 0; f < T.length / 3; f++) { if (enTapa(f)) continue; const a = areaTri(Pp, T, f); if (((pz.col[f] / 64) | 0) === L) si += a; else no += a; }
    const sel = si > no; if (sel) { zonaSel += si; ajeno += no; }
    out.push({ lado: sel ? 'seleccion' : 'resto', malla: pz.malla, color: pz.col });
  }
  // La selección debe quedarse con casi toda la zona (si no, el plano se llevó otra cosa).
  if (!out.some(q => q.lado === 'seleccion') || zonaSel < .8 * zonaTot) return null;
  // Con plano optimizado: la superficie que cambia de pieza no puede pasar del límite.
  const error = (Math.max(0, zonaTot - zonaSel) + ajeno) / zonaTot; globalThis.__errPlano = error;
  if (optimizado && error > maxError) return null;
  if (ajeno > maxAjeno * zonaTot) return null;
  return { piezas: out, metodo: optimizado ? 'plano optimizado' : 'plano local', planos: planos.length, error };
}

function equipoLigeroSep() {
  try { const ua = navigator.userAgent || ''; return /Android|iPhone|iPad|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || (navigator.deviceMemory && navigator.deviceMemory <= 4); } catch (e) { return false; }
}

// Antes de cortar se cierra la figura y se quita lo que esté encerrado dentro; después se comprueba que cada pieza sea maciza.
export async function separar(m, etiquetas, mat, op = {}) {
  separar.avisos = null;
  const p = await prepararSolido(m, etiquetas, mat, op.progreso), I = p.info; I.dentro += m.dentro || 0;
  if (I.sinCerrar) throw new Error(`la figura no está cerrada (${I.sinCerrar} bordes sueltos que no se pudieron cerrar), así que las piezas saldrían huecas.`);
  const partes = await separarCerrada(p.m, p.etiquetas, p.mat, op), fin = cerrarPiezas(partes);
  if (I.cosida) (separar.notas ??= []).push(I.agujeros ? `La figura tenía ${I.agujeros} agujero(s) y se cerraron antes de separar` : 'Se cosieron grietas de la figura antes de separar');
  if (I.dentro) (separar.notas ??= []).push(`Había ${I.dentro} capa(s) o relleno(s) por dentro y las piezas salen macizas`);
  if (fin.abiertas) (separar.avisos ??= []).push(`${fin.abiertas} pieza(s) quedaron abiertas`);
  return partes;
}
async function separarCerrada(m, etiquetas, mat, { progreso = () => {}, profundidades = null, comprobar = null, cuna = null, encaje = null, cascaras = null, particion = true, unirDetalles = false, ajustarBordes = false, capas = null, capa = .75, planos = false, montaje = false, cortesRectos = false, costurasLisas = false, motorLazos = false, encajesLaminas = false } = {}) {
  const nf = m.tri.length / 3, col = new Int16Array(nf);
  separar.notas = null;
  // Reglas aprendidas de Tencent, antes de cortar (cada una se puede apagar en el panel):
  //  · los detalles pequeños (estetoscopio, motas) se unen al color vecino que los rodea;
  //  · cada borde entre colores se lleva al surco más cercano (a pocos mm), donde la costura no se nota.
  if (unirDetalles || ajustarBordes) {
    try {
      const Rg = await import('./reglas.js?v=20261229a'), G = topologia(m).gemela, notas = [];
      let et = Int32Array.from(etiquetas);
      if (unirDetalles) {
        progreso('Uniendo los detalles pequeños a su vecino…'); await new Promise(r => setTimeout(r, 0));
        const { crearGrosor } = await import('./grosor.js?v=20261216a');
        const u = Rg.unirDetalles(m, et, { G, grosorDe: crearGrosor(m).grosorDe });
        et = u.etiquetas;
        for (const x of u.uniones) notas.push(`«Objeto ${x.de + 1}» (${x.motivo}, ${x.area} mm²) va unido a «Objeto ${x.a + 1}»`);
      }
      if (ajustarBordes) {
        progreso('Llevando los bordes a los surcos…'); await new Promise(r => setTimeout(r, 0));
        const prot = cascaras?.size ? new Set(cascaras) : null;
        et = Rg.ajustarBordes(m, et, { G, protegidas: prot }).etiquetas;
      }
      etiquetas = et; if (notas.length) separar.notas = notas;
    } catch (e) { if (globalThis.__dbgV) console.log('reglas fallaron', e.message); }
  }
  for (let f = 0; f < nf; f++) col[f] = etiquetas[f] * 64 + (mat[f] & 63);
  const usadas = [...new Set(etiquetas)];
  const area = new Map(); for (let f = 0; f < nf; f++) area.set(etiquetas[f], (area.get(etiquetas[f]) || 0) + 1);
  usadas.sort((a, b) => area.get(a) - area.get(b)); // la más grande queda como resto
  let ultima = usadas.pop();
  // Cada parte suelta por separado: si es de una sola pieza no hace falta cortarla.
  const comp = componentes(m, topologia(m)), grupos = Array.from({ length: comp.n }, () => []);
  for (let f = 0; f < nf; f++) grupos[comp.id[f]].push(f);
  let cola = grupos.map(caras => ({ malla: extraer(m.pos, m.tri, caras), col: Int16Array.from(caras, f => col[f]) }));
  const salida = new Map(); const meter = (e, x) => { let l = salida.get(e); if (!l) salida.set(e, l = []); l.push(x); };
  // Cáscaras (prendas marcadas con «Cáscara»: bata, chaqueta…): antes que nada, sobre el modelo aún cerrado.
  // Cada una sale con su propio grosor y lo de dentro queda completo. Si no se puede, ese color sigue como siempre.
  if (cascaras?.size) {
    const hechas = new Set();
    for (const L of [...cascaras].sort((a, b) => a - b)) {
      for (let i = 0; i < cola.length; i++) {
        const p = cola[i]; if (!p.col.some(c => ((c / 64) | 0) === L) || !analizar(p.malla).cerrada) continue;
        const nm = await manifoldParaCortes(); if (!nm) break;
        progreso(`Haciendo la cáscara de «Objeto ${L + 1}»…`); await new Promise(r => setTimeout(r, 0));
        let r = null;
        try { const C = await import('./capa.js?v=20261217a'); r = C.cortarCascara(nm, p.malla, p.col, L, { ...(encaje || {}), otrasCascaras: cascaras }); }
        catch (e) { r = { motivo: e.message }; }
        if (globalThis.__dbgV) console.log('cáscara', L, r.fuera ? `hecha: ${r.t.toFixed(2)} de grosor` : 'no: ' + r.motivo);
        if (!r.fuera) continue;
        meter(L, { malla: r.fuera.malla, col: r.fuera.col }); cola[i] = { malla: r.dentro.malla, col: r.dentro.col }; hechas.add(L);
        break;
      }
    }
  }
  // Encajado por dentro (zapatos…): antes que nada, sobre el modelo aún cerrado. La pieza de abajo que abraza
  // a la de arriba sale maciza con un hueco, y la de arriba lleva un tapón que entra en él. Si no se puede, nada cambia.
  if (globalThis.__dbgV) console.log('encaje: opciones', JSON.stringify(encaje), 'partes', cola.length);
  if (encaje) {
    for (let i = 0; i < cola.length; i++) {
      if (globalThis.__dbgV) console.log('encaje: parte', i, cola[i].malla.tri.length / 3, JSON.stringify(analizar(cola[i].malla)).slice(0, 150));
      const p = cola[i]; if (p.malla.tri.length < 3000 || !analizar(p.malla).cerrada) continue;
      const nm = await manifoldParaCortes(); if (!nm) break;
      let res = null;
      try { const E = await import('./encajar.js?v=20261217b'); res = await E.encajadosPrevios(nm, p.malla, p.col, { ...encaje, saltar: profundidades, progreso }); }
      catch (e) { if (globalThis.__dbgV) console.log('encaje falló', e.message); res = null; }
      if (!res?.piezas.length) continue;
      for (const q of res.piezas) meter(q.etiqueta, { malla: q.malla, col: q.col });
      cola[i] = { malla: res.malla, col: res.col };
    }
  }
  // Partición por color (método principal): el interior se reparte entre los colores y cada pieza conserva
  // exactamente su piel pintada. Se hace en cada parte cerrada que tenga más de un color; si falla en una parte,
  // esa parte sigue con el método de antes (islas, tapa, cuña, plano).
  // «Láminas lisas» (opción experimental): los bordes que forman un lazo limpio (cuello, cintura, tobillo, muñeca) se
  // cortan con una lámina lisa del motor. Lo que quede con varios colores sigue con la partición de siempre; si algo
  // falla, «cola» queda como estaba.
  separar.motor = null; separar.encajes = null; let pasoMotor = 0; const laminas = [];
  if (motorLazos && particion !== false) {
    try {
      const nm = await manifoldParaCortes();
      if (nm) {
        const Ms = await import('./motor-separacion.js?v=20261229a'), nueva = [], inf = [], hechas = [];
        for (const p of cola) {
          if (p.malla.tri.length < 3000 || new Set(Array.from(p.col, c => (c / 64) | 0)).size < 2 || !analizar(p.malla).cerrada) { nueva.push(p); continue; }
          progreso('Cortando los bordes lisos con el motor…'); await new Promise(r => setTimeout(r, 0));
          const r = await Ms.cortarLazos(nm, p.malla, p.col, { holgura: encaje?.holgura ?? .2, progreso });
          inf.push(r.informe); if (!r.partes) { nueva.push(p); continue; } laminas.push(...r.laminas);
          for (const q of r.partes) { const es = new Set(Array.from(q.col, c => (c / 64) | 0)); if (es.size === 1) hechas.push([[...es][0], { malla: q.malla, col: q.col }]); else nueva.push({ malla: q.malla, col: q.col, lamina: q.lamina }); }
        }
        cola = nueva; for (const [e, x] of hechas) meter(e, x);
        separar.motor = inf;
        // misma rejilla que tendría la figura entera (la automática sería mucho más fina, y lenta, en trozos pequeños)
        if (inf.some(x => x.partes)) { let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < m.pos.length; i++) { const k = i % 3, v = m.pos[i]; if (v < mn[k]) mn[k] = v; if (v > mx[k]) mx[k] = v; } pasoMotor = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) * (equipoLigeroSep() ? .0045 : .0033); }
      }
    } catch (e) { console.warn('Láminas lisas: ' + e.message + ' (se sigue con el método de siempre)'); }
  }
  if (particion !== false) {
    const avisos = [];
    for (let i = 0; i < cola.length; i++) {
      const p = cola[i];
      if (p.malla.tri.length < 300 || new Set(Array.from(p.col, c => (c / 64) | 0)).size < 2 || !analizar(p.malla).cerrada) continue;
      const nm = await manifoldParaCortes(); if (!nm) break;
      let res = null;
      try { const Pa = await import('./particion.js?v=20261222b'); res = await Pa.particionPorColor(nm, p.malla, p.col, { ...(encaje || {}), ligero: equipoLigeroSep(), progreso, detalles: capas || new Set(), capa, planos, cortesRectos, costuraLimpia: costurasLisas || undefined, bolsillo: costurasLisas || undefined, paso: pasoMotor, lamina: p.lamina }); }
      catch (e) { res = { motivo: e.message }; if (globalThis.__dbgV) console.log(e.stack); }
      if (globalThis.__dbgV) console.log('partición', res.piezas ? `hecha: ${res.piezas.length} piezas, rejilla ${res.paso.toFixed(2)} mm` : 'no: ' + res.motivo);
      if (!res.piezas) continue;
      for (const q of res.piezas) meter(q.etiqueta, { malla: q.malla, col: q.col });
      for (const x of res.informe) if (x.area > 0 && x.conservado < .8) avisos.push(`«Objeto ${x.etiqueta + 1}» conservó el ${Math.round(x.conservado * 100)} % de su color`);
      cola.splice(i, 1); i--;
    }
    if (encajesLaminas && laminas.length) try {
      progreso('Poniendo encajes en las caras lisas…'); await new Promise(r => setTimeout(r, 0));
      const nm = await manifoldParaCortes(), En = await import('./encajes-laminas.js?v=20261229a'); separar.encajes = await En.ponerEncajes(nm, salida, laminas, encaje || {});
    } catch (e) { console.warn('Encajes: ' + e.message + ' (las piezas salen sin ellos)'); }
    if (!cola.length && montaje) {
      // Montaje (al final, con los encajes ya puestos): ¿sale cada pieza de su vecina? Si no hay ninguna dirección limpia, avisa para pegarla.
      try {
        progreso('Revisando cómo se montan las piezas…'); await new Promise(r => setTimeout(r, 0));
        const Rg = await import('./reglas.js?v=20261229a'), lista = [];
        for (const [e, ms] of salida) for (const q of ms) if (q.malla.tri.length >= 300) lista.push({ etiqueta: e, malla: q.malla, q });
        const de = q => lista.findIndex(x => x.q === q), ejes = (separar.encajes?.ejes || []).map(x => ({ i: de(x.i), j: de(x.j), dir: x.dir })).filter(x => x.i >= 0 && x.j >= 0);
        const vistos = new Set();
        for (const r of Rg.revisarMontaje(lista, { ejes })) { const k = r.pieza + ',' + r.vecina; if (r.choca > .2 && !vistos.has(k)) { vistos.add(k); avisos.push(`«Objeto ${r.pieza + 1}» no sale limpia de «Objeto ${r.vecina + 1}» (habrá que pegarla o lijar un poco)`); } }
      } catch (e) { if (globalThis.__dbgV) console.log('montaje falló', e.message); }
      if (separar.encajes) delete separar.encajes.ejes;
    }
    if (avisos.length) separar.avisos = avisos; else separar.avisos = null;
    if (!cola.length) return [...salida.entries()].map(([etiqueta, mallas]) => ({ etiqueta, mallas }));
  }
  // Islas (ojos, botones…): antes que nada, sobre el modelo aún intacto (Manifold necesita una malla
  // cerrada), cada zona rodeada por otra sale como un botón con cuenco. Las que no encajan siguen como siempre.
  for (const L of [...usadas, ultima]) {
    if (profundidades?.get(L) > 0) continue;
    for (let i = 0; i < cola.length; i++) {
      const p = cola[i], mask = Uint8Array.from(p.col, c => ((c / 64) | 0) === L ? 1 : 0), n = mask.reduce((a, x) => a + x, 0);
      if (!n || n === mask.length || n > 0.25 * mask.length) continue;
      progreso('Buscando ojos, botones y otras islas…'); await new Promise(r => setTimeout(r, 0));
      let r = null; try { r = await corteIsla(p.malla, mask, p.col, L); } catch (e) { r = null; }
      if (!r) continue;
      for (const q of r.piezas) if (q.lado === 'seleccion') meter(L, { malla: q.malla, col: q.color }); else cola[i] = { malla: q.malla, col: q.color };
    }
  }
  // Una etiqueta que ya salió entera como isla no se vuelve a cortar.
  for (let k = usadas.length - 1; k >= 0; k--) { const L = usadas[k]; if (salida.has(L) && !cola.some(p => p.col.some(c => ((c / 64) | 0) === L))) usadas.splice(k, 1); }
  // La pieza que queda como resto se lleva el cuerpo interior que hay debajo de las piezas que salen como
  // cáscara (la ropa). Para que ese interior no se pegue a la pieza más grande (en una figura, la cabeza con
  // el pelo), esa pieza se saca primero con un corte limpio sobre el modelo entero, y el resto (con el
  // interior) queda para la siguiente más grande (la ropa más grande, por ejemplo la chaqueta).
  // Si ese primer corte no sale limpio, todo sigue como antes.
  if (usadas.length >= 2) {
    const grande = ultima, sig = [], suyas = [];
    try {
      for (const p of cola) {
        const mask = Uint8Array.from(p.col, c => ((c / 64) | 0) === grande ? 1 : 0), n = mask.reduce((s, x) => s + x, 0);
        if (!n) { sig.push(p); continue; }
        if (n === mask.length) { suyas.push(p); continue; }
        progreso('Separando la pieza más grande…'); await new Promise(r => setTimeout(r, 0));
        const r = cortarPorSeleccion(p.malla, mask, { color: p.col });
        for (const q of r.piezas) (q.lado === 'seleccion' ? suyas : sig).push({ malla: q.malla, col: q.color });
      }
      for (const p of suyas) meter(grande, p);
      cola = sig; ultima = usadas.pop();
    } catch (err) { /* la tapa no fue segura: se sigue como antes (la más grande queda como resto) */ }
  }
  // Bordes casi planos: antes que la tapa y la cuña, mientras las piezas siguen cerradas (el corte con plano
  // lo necesita). Borde recto y tapa plana, buena para encajes; si no encaja, como siempre.
  for (const L of usadas) {
    if (profundidades?.get(L) > 0) continue;
    for (let i = 0; i < cola.length; i++) {
      const p = cola[i], mask = Uint8Array.from(p.col, c => ((c / 64) | 0) === L ? 1 : 0); let n = 0; for (const x of mask) n += x;
      if (!n || n === mask.length) continue;
      progreso('Buscando bordes rectos…'); await new Promise(r => setTimeout(r, 0));
      let r = null; try { r = cortePlanoLocal(p.malla, mask, p.col, L, { tol: .08, maxAjeno: .1 }); } catch (e) { r = null; }
      if (globalThis.__dbgV) console.log('diag corte', L, 'plano previo', r ? 'sí' : 'no');
      if (!r) continue;
      const restos = [];
      for (const q of r.piezas) if (q.lado === 'seleccion') meter(L, { malla: q.malla, col: q.color }); else restos.push({ malla: q.malla, col: q.color });
      // Lo pintado que quedó en el resto (los dientes de la pintura) pasa al color de al lado.
      for (const q of restos) {
        const G = topologiaBase(q.malla).gemela, C = q.col; let quedan = true;
        for (let it = 0; it < 200 && quedan; it++) { quedan = false;
          for (let f = 0; f < C.length; f++) { if (((C[f] / 64) | 0) !== L) continue; let c = null; for (let k = 0; k < 3; k++) { const g = G[3 * f + k]; if (g >= 0) { const h = (g / 3) | 0; if (((C[h] / 64) | 0) !== L) { c = C[h]; break; } } } if (c !== null) C[f] = c; else quedan = true; } }
      }
      cola.splice(i, 1, ...restos); i += restos.length - 1;
    }
  }
  let paso = 0;
  for (const L of usadas) {
    paso++; const sig = [];
    for (const p of cola) {
      const mask = Uint8Array.from(p.col, c => ((c / 64) | 0) === L ? 1 : 0), n = mask.reduce((s, x) => s + x, 0);
      if (!n) { sig.push(p); continue; }
      if (n === mask.length) { meter(L, p); continue; }
      progreso(`Separando la pieza ${paso} de ${usadas.length}…`);
      await new Promise(r => setTimeout(r, 0));
      const D = profundidades?.get(L);
      let r = null;
      // Borde casi plano: primero un corte recto con plano (como el bisturí plano: borde limpio y tapa plana,
      // buena para encajes). Solo si el plano no se lleva casi nada de otro color; si no, la tapa de siempre.
      if (!r) try { r = D > 0 ? cortarConProfundidad(p.malla, mask, D, p.col, { comprobar, nombre: `«Objeto ${L + 1}»` }) : cortarPorSeleccion(p.malla, mask, { color: p.col }); }
      catch (err) {
        // La tapa cosida no es segura: se corta con la estrategia del Bisturí cuña (sólido cerrado y resta).
        if (!cuna) throw err;
        progreso(`Separando la pieza ${paso} de ${usadas.length} con cuña…`);
        await new Promise(res => setTimeout(res, 0));
        try { r = await cuna(p.malla, mask, p.col, D, m2 => D > 0 ? cortarConProfundidad(p.malla, m2, D, p.col, { comprobar, nombre: `«Objeto ${L + 1}»` }) : cortarPorSeleccion(p.malla, m2, { color: p.col })); }
        catch (err2) {
          // Ni la tapa ni la cuña pudieron: si el borde es casi plano (o lo bastante parecido a un plano),
          // se corta con un plano. Si tampoco, se avisa del error de siempre.
          progreso(`Separando la pieza ${paso} de ${usadas.length} con un plano…`);
          await new Promise(res => setTimeout(res, 0));
          r = cortePlanoLocal(p.malla, mask, p.col, L) || cortePlanoLocal(p.malla, mask, p.col, L, { flexible: true });
          if (!r) throw err2;
        }
      }
      if (globalThis.__dbgV) console.log('diag corte', L, r.metodo || r.cuna || 'tapa', r.piezas.map(q => q.lado + ':' + JSON.stringify(analizar(q.malla)).slice(0, 90)).join(' | '));
      for (const q of r.piezas) (q.lado === 'seleccion' ? meter(L, { malla: q.malla, col: q.color }) : sig.push({ malla: q.malla, col: q.color }));
    }
    cola = sig;
  }
  for (const p of cola) meter(ultima, p);
  return [...salida.entries()].map(([etiqueta, mallas]) => ({ etiqueta, mallas }));
}

export function setupSeparacionInteligente(ctx) {
  const { THREE, scene, renderer, camera, orbit, status } = ctx;
  const $ = id => document.getElementById(id);
  const lienzo = renderer.domElement, caja = lienzo.parentElement;
  const MINIMO_MM = 15; // con figuras más pequeñas la holgura y las paredes no caben y el cálculo no terminaría
  let estado = null; // {target, m, topo, cent, origen, inv, etiquetas, total, activa, vista, ...}

  // ---------- barra inferior ----------
  const barra = document.createElement('div');
  barra.className = 'si-barra'; barra.hidden = true;
  // Arriba, un desplegable con todas las herramientas (y fuera de él solo la que se está usando); debajo, los colores
  // en varias filas. «Ajustes del corte» y «Ayudas con IA» se abren desde el menú principal, junto a «Proyecto».
  barra.innerHTML = `<div class="si-fila si-arriba"><button type="button" class="si-herr secondary" aria-haspopup="true" aria-expanded="false"><span class="si-herr-txt">Herramientas</span> <span aria-hidden="true">▾</span></button>
      <span class="si-en-uso"></span>
      <span class="si-fin"><button type="button" class="si-cancelar secondary">Cancelar</button>
      <button type="button" class="si-separar">Separar</button></span></div>
    <span class="si-menu-separar" hidden><button type="button" class="si-sep-este">Separar este</button><button type="button" class="si-sep-todo">Separar todo</button></span>
    <div class="si-piezas" role="group" aria-label="Pieza activa"></div>
    <div class="si-menu" role="group" aria-label="Herramientas de la separación" hidden><div class="si-menu-botones">
      <button type="button" class="si-agregar" title="Pinta sobre el modelo para agregar zonas al color elegido">Agregar</button>
      <button type="button" class="si-quitar" title="Pinta sobre el modelo para quitar zonas (vuelven a «Objeto 1»)">Quitar</button>
      <button type="button" class="si-nueva">+ Nueva pieza</button>
      <button type="button" class="si-unir" title="Junta varios colores en uno solo">Unir</button>
      <button type="button" class="si-unir-cancelar secondary" hidden>Cancelar unión</button>
      <button type="button" class="si-cortar" title="Usa las herramientas de corte de la barra de arriba sobre las piezas visibles">Cortar</button>
      <button type="button" class="si-raya" title="Traza una línea corta que cruce el surco entre dos partes (de la oreja al pelo, de la manga al pecho) y se separan solas en dos piezas">Raya</button>
      <button type="button" class="si-cascara secondary" title="Forma de la pieza de este color. Maciza: como siempre. Cáscara: prendas (bata, chaqueta, capa) con su propio grosor y lo de dentro completo. Capa fina: pelo, ojos o cejas como una capa fina, con el cráneo liso debajo">Forma: Maciza</button>
     <span class="si-tam"><button type="button" class="si-modo secondary" title="Toca para cambiar el modo del pincel">Pincel: Trozo</button><input type="range" min="4" max="150" step="1" value="30" title="Tamaño del pincel en pantalla" aria-label="Tamaño del pincel"></span>
    </div>
    <div class="si-fila si-niveles" hidden title="Cambia cuántas piezas propone el programa. A la derecha separa detalles (gafas, orejas, logo); a la izquierda junta piezas.">
      <button type="button" class="si-menos secondary" aria-label="Menos piezas">− Menos</button>
      <input type="range" class="si-nivel" step="1" aria-label="Número de piezas propuestas">
      <button type="button" class="si-mas secondary" aria-label="Más piezas">Más +</button><span class="si-cuantas" role="status"></span>
    </div>
    <div class="si-menu-botones si-solo-completa"><button type="button" class="secondary" data-si-panel="ajustes">Ajustes del corte</button><button type="button" class="secondary" data-si-panel="ia">Ayudas con IA</button></div>
    </div>`;
  caja.append(barra);
  const q = s => barra.querySelector(s);
  // ---------- ventanas de «Ajustes del corte» y «Ayudas con IA» ----------
  const panel = (clave, titulo, html = '') => { const d = document.createElement('section'); d.className = 'si-panel'; d.hidden = true; d.dataset.clave = clave; d.setAttribute('aria-label', titulo);
    d.innerHTML = `<div class="si-panel-cab"><strong>${titulo}</strong><button type="button" class="secondary si-panel-cerrar" aria-label="Cerrar">✕</button></div>${html}`;
    d.querySelector('.si-panel-cerrar').onclick = () => cerrarPaneles(); document.body.append(d); return d; };
  const paneles = { ajustes: panel('ajustes', 'Ajustes del corte', `<div class="si-ajustes">
      <label title="Estetoscopio, motas y otros detalles diminutos se unen al color vecino que los rodea. Los ojos y las bandas como el calcetín siguen siendo piezas."><input type="checkbox" data-aj="unirDetalles" checked> Unir detalles pequeños a su vecino</label>
      <label title="Cada borde entre dos colores se mueve (unos mm como mucho) al surco o pliegue más cercano, donde la costura no se nota"><input type="checkbox" data-aj="ajustarBordes" checked> Llevar los bordes a los surcos</label>
      <label title="Donde el borde entre dos colores es plano (cuello, dobladillo del pantalón), la unión de dentro se hace con ese plano"><input type="checkbox" data-aj="planos" checked> Planos en las uniones planas</label>
      <label title="Alisa las costuras: quita los dientes y flecos donde se tocan dos piezas (bajo una manga, una mano agarrando algo, la patilla bajo la gorra). Tarda un poco más."><input type="checkbox" data-aj="costurasLisas" checked> Costuras lisas</label>
      <label title="Experimental. Las uniones de dentro salen planas (la bata con su borde colgando y el pantalón plano arriba; solapa y cuello como piezas de fondo plano; pelo y cara con un plano) y las costuras más lisas. Tarda un poco más."><input type="checkbox" data-aj="cortesRectos"> Cortes rectos (experimental)</label>
      <label title="Experimental. Cuello, cintura, tobillos, muñecas… se cortan con una lámina lisa, sin dientes y con la holgura completa. Donde el borde es enredado (pelo, barba) se usa el corte de siempre. En algunos modelos tarda más."><input type="checkbox" data-aj="motorLazos"> Láminas lisas (experimental)</label>
      <label title="Con «Láminas lisas» encendido: en cada cara lisa donde quepa, una espiga cuadrada en una pieza y su hueco en la vecina, con la holgura de abajo. Donde no cabe, no se pone."><input type="checkbox" data-aj="encajesLaminas"> Encajes en las caras lisas</label>
      <label title="Al terminar, revisa si cada pieza sale de su vecina sin trabarse y avisa de las que habrá que pegar"><input type="checkbox" data-aj="montaje" checked> Revisar el montaje</label>
      <label title="Espacio entre piezas vecinas. 0,15–0,25 mm para encajar a mano; más si tu impresora aprieta">Holgura entre piezas <input type="number" data-aj="holgura" min="0.05" max="0.6" step="0.05" value="0.2" inputmode="decimal"> mm</label>
    </div>`), ia: panel('ia', 'Ayudas con IA (opcional)') };
  const panelAj = paneles.ajustes, botonesPanel = () => document.querySelectorAll('[data-si-panel]');
  function cerrarPaneles() { for (const p of Object.values(paneles)) p.hidden = true; for (const b of botonesPanel()) { b.classList.remove('activo'); b.setAttribute('aria-expanded', 'false'); } }
  function abrirPanel(b) {
    const p = paneles[b.dataset.siPanel], estaba = !p.hidden; cerrarPaneles(); cerrarMenu(); if (estaba || !estado) return;
    const r = b.getBoundingClientRect(), completa = document.fullscreenElement, W = innerWidth, a = Math.min(440, W - 24), y = completa ? 12 : r.bottom + 6;
    (completa || document.body).append(p);
    p.style.cssText = `width:${a}px;left:${Math.max(12, Math.min(W - a - 12, r.left + r.width / 2 - a / 2))}px;top:${y}px;max-height:${innerHeight - y - 12}px`;
    p.hidden = false; for (const x of botonesPanel()) if (x.dataset.siPanel === b.dataset.siPanel) { x.classList.add('activo'); x.setAttribute('aria-expanded', 'true'); }
  }
  for (const b of botonesPanel()) b.addEventListener('click', () => abrirPanel(b));
  // ---------- desplegable «Herramientas» ----------
  const menu = q('.si-menu'), cajaMenu = q('.si-menu-botones'), ordenMenu = [...cajaMenu.children];
  function cerrarMenu() { menu.hidden = true; barra.classList.remove('si-sin-colores'); q('.si-herr').setAttribute('aria-expanded', 'false'); }
  q('.si-herr').onclick = () => {
    if (!menu.hidden) return cerrarMenu();
    cerrarPaneles(); q('.si-menu-separar').hidden = true; menu.hidden = false; q('.si-herr').setAttribute('aria-expanded', 'true');
    // Si no cabe encima (celulares pequeños), los colores se recogen mientras está abierto.
    const hueco = () => barra.getBoundingClientRect().top - caja.getBoundingClientRect().top - 14; menu.style.maxHeight = 'none';
    if (menu.offsetHeight > hueco()) barra.classList.add('si-sin-colores');
    menu.style.maxHeight = Math.max(80, hueco()) + 'px';
  };
  // Se queda abierto para lo que se ajusta (pincel, tamaño, número de piezas) y se cierra al elegir una herramienta.
  menu.addEventListener('click', e => { if (e.target.closest('.si-agregar,.si-quitar,.si-nueva,.si-unir,.si-cortar,.si-raya')) cerrarMenu(); });
  document.addEventListener('pointerdown', e => {
    if (!menu.hidden && !e.target.closest?.('.si-menu,.si-herr')) cerrarMenu();
    if (!e.target.closest?.('.si-panel,[data-si-panel],.ventana-fondo')) cerrarPaneles();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && (!menu.hidden || Object.values(paneles).some(p => !p.hidden))) { e.stopPropagation(); cerrarMenu(); cerrarPaneles(); } }, true);
  document.addEventListener('fullscreenchange', () => { cerrarMenu(); cerrarPaneles(); requestAnimationFrame(altoBarra); });
  // La herramienta en uso sale al lado del desplegable, para apagarla o terminarla sin volver a abrirlo.
  function mostrarEnUso() {
    const c = estado.uniendo ? ['.si-unir', '.si-unir-cancelar'] : estado.cortando ? ['.si-cortar'] : estado.raya ? ['.si-raya'] : estado.herr ? ['.si-' + estado.herr] : [];
    const uso = q('.si-en-uso'), foco = document.activeElement, fuera = ordenMenu.filter(b => c.some(x => b.matches(x)));
    if (fuera.length !== uso.children.length || fuera.some((b, k) => uso.children[k] !== b)) { cajaMenu.append(...ordenMenu.filter(b => !fuera.includes(b))); uso.replaceChildren(...fuera); if (barra.contains(foco) && foco !== document.activeElement) foco.focus({ preventScroll: true }); }
    barra.classList.toggle('si-usando', fuera.length > 0);
  }
  const botones = () => [...barra.querySelectorAll('button'), ...paneles.ia.querySelectorAll('button:not(.si-panel-cerrar)')];
  // El alto de la barra cambia con los colores: lo que va encima (herramientas de corte, separador) se acomoda.
  function altoBarra() { if (!barra.hidden) caja.style.setProperty('--alto-si', (caja.clientHeight - barra.offsetTop + 12) + 'px'); }
  new ResizeObserver(altoBarra).observe(barra);
  new MutationObserver(() => { document.body.classList.toggle('si-abierta', !barra.hidden); if (barra.hidden) { cerrarMenu(); cerrarPaneles(); } }).observe(barra, { attributes: true, attributeFilter: ['hidden'] });
  ['pointerdown', 'pointerup', 'pointermove', 'wheel'].forEach(t => barra.addEventListener(t, e => e.stopPropagation()));

  // ---------- reordenar la barra: mantener presionado un color y arrastrarlo ----------
  let arrastre = null, sinClic = 0;
  function empezarArrastre(e, chip) {
    if (e.button > 0) return;
    const ini = { x: e.clientX, y: e.clientY, id: e.pointerId };
    const cancelar = () => { clearTimeout(t); removeEventListener('pointermove', mov, true); removeEventListener('pointerup', cancelar, true); removeEventListener('pointercancel', cancelar, true); };
    const mov = ev => { if (ev.pointerId === ini.id && Math.hypot(ev.clientX - ini.x, ev.clientY - ini.y) > 8) cancelar(); };
    const t = setTimeout(() => { cancelar(); activarArrastre(chip, ini); }, 450);
    addEventListener('pointermove', mov, true); addEventListener('pointerup', cancelar, true); addEventListener('pointercancel', cancelar, true);
  }
  function activarArrastre(chip, ini) {
    const host = q('.si-piezas'), chips = [...host.querySelectorAll('.si-chip')], desde = chips.indexOf(chip); if (desde < 0) return;
    arrastre = { chip, desde, hasta: desde, x0: ini.x, y0: ini.y, id: ini.id };
    chip.classList.add('arrastrando'); navigator.vibrate?.(15);
    status('Arrastra el color a su nuevo lugar y suéltalo.');
    const mover = ev => {
      if (ev.pointerId !== arrastre.id) return; ev.preventDefault();
      chip.style.transform = `translate(${ev.clientX - arrastre.x0}px,${ev.clientY - arrastre.y0}px)`;
      let h = 0; for (const c of chips) { if (c === chip) continue; const r = c.getBoundingClientRect(); if (ev.clientY > r.bottom + 3 || (ev.clientY >= r.top - 3 && ev.clientX > r.left + r.width / 2)) h++; } // varias filas
      arrastre.hasta = h;
      const r = host.getBoundingClientRect(); if (ev.clientY < r.top + 12) host.scrollTop -= 10; else if (ev.clientY > r.bottom - 12) host.scrollTop += 10;
    };
    const soltar = ev => {
      if (ev.pointerId !== arrastre.id) return;
      removeEventListener('pointermove', mover, true); removeEventListener('pointerup', soltar, true); removeEventListener('pointercancel', soltar, true);
      chip.classList.remove('arrastrando'); chip.style.transform = ''; sinClic = Date.now() + 400;
      const { desde, hasta } = arrastre; arrastre = null; reordenar(desde, hasta);
    };
    addEventListener('pointermove', mover, true); addEventListener('pointerup', soltar, true); addEventListener('pointercancel', soltar, true);
  }
  // Mientras se arrastra, la fila no se desliza ni sale el menú del toque largo.
  barra.addEventListener('touchmove', e => { if (arrastre) e.preventDefault(); }, { passive: false });
  barra.addEventListener('contextmenu', e => { if (e.target.closest('.si-chip')) e.preventDefault(); });
  // ---------- profundidad de la pieza elegida (barra arriba de la vista) ----------
  const barraProf = document.createElement('div');
  barraProf.className = 'si-prof'; barraProf.hidden = true;
  barraProf.innerHTML = `<span class="si-muestra"></span><span class="si-prof-titulo"></span>
    <label class="si-prof-campo" title="Profundidad de la separación"><input type="number" min="0.2" step="0.5" inputmode="decimal" aria-label="Profundidad en mm"> mm</label>
    <button type="button" class="secondary si-prof-auto" title="Volver a la profundidad automática">Auto</button>`;
  caja.append(barraProf);
  ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'keydown'].forEach(t => barraProf.addEventListener(t, e => e.stopPropagation()));
  const qp = s => barraProf.querySelector(s);
  // Ajustes del corte: casillas del panel, recordadas en este navegador.
  const ajustes = () => { const o = {}; for (const el of panelAj.querySelectorAll('[data-aj]')) if (el.type === 'checkbox') o[el.dataset.aj] = el.checked; return o; };
  try { const g = JSON.parse(localStorage.getItem('bisturi.ajustesCorte') || '{}'); for (const el of panelAj.querySelectorAll('[data-aj]')) if (g[el.dataset.aj] !== undefined) { if (el.type === 'checkbox') el.checked = !!g[el.dataset.aj]; else el.value = g[el.dataset.aj]; } } catch (e) { /* sin almacenamiento */ }
  panelAj.querySelector('.si-ajustes').addEventListener('change', () => {
    try { const g = {}; for (const el of panelAj.querySelectorAll('[data-aj]')) g[el.dataset.aj] = el.type === 'checkbox' ? el.checked : el.value; localStorage.setItem('bisturi.ajustesCorte', JSON.stringify(g)); } catch (e) { /* sin almacenamiento */ }
    if (estado) { estado.version = (estado.version || 0) + 1; estado.cachePartes = null; }
  });
  function opcionesCorte() {
    const t0 = estado?.target, ray = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(), eps = (estado?.diag || 1) * 1e-4;
    // Para el rayo hacia dentro hacen falta las dos caras de los triángulos.
    let t = null; if (t0) { t0.updateWorldMatrix(true, false); t = new THREE.Mesh(t0.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); t.matrixWorld.copy(t0.matrixWorld); t.matrixAutoUpdate = false; }
    return {
      cuna: ctx.cortarConCuna,
      // Sin profundidad por color: cada color sale como una pieza completa (la profundidad se quitó de la barra).
      profundidades: null,
      // Encajado por dentro: holgura y pared según los ajustes de la app (holgura de los pasadores y boquilla).
      cascaras: new Set([...(estado?.prof || [])].filter(([, v]) => v === 'cascara').map(([k]) => k)),
      encaje: (() => { const boq = Number(document.getElementById('nozzle')?.value) || .4, h = Number(panelAj.querySelector('[data-aj="holgura"]')?.value); return { holgura: h >= .05 && h <= .6 ? h : .2, pared: Math.max(1.2, 3 * boq) }; })(),
      // Reglas aprendidas de Tencent (panel «Ajustes del corte»).
      capas: new Set([...(estado?.prof || [])].filter(([, v]) => v === 'capa').map(([k]) => k)),
      capa: Math.max(.75, 2 * (Number(document.getElementById('nozzle')?.value) || .4)),
      ...ajustes(),
      // ¿Cabe la profundidad? Un rayo hacia dentro no debe salir por el otro lado de la figura.
      comprobar: t ? (p, n, D) => { o.set(p[0] - n[0] * eps, p[1] - n[1] * eps, p[2] - n[2] * eps); d.set(-n[0], -n[1], -n[2]); ray.set(o, d); ray.near = 0; ray.far = D * 1.02; return !ray.intersectObject(t, false).length; } : null
    };
  }
  // Tipo de pieza: la base (la más grande) se queda con el resto; una parte suelta se separa entera.
  function tipoDe(i) {
    const cuenta = new Map(); for (const e of estado.etiquetas) cuenta.set(e, (cuenta.get(e) || 0) + 1);
    if (!cuenta.has(i)) return 'vacia';
    const mayor = [...cuenta].sort((a, b) => b[1] - a[1])[0][0]; if (mayor === i) return 'base';
    if (!estado.comp) estado.comp = componentes(estado.m, estado.topo);
    const id = estado.comp.id, mezcla = new Set();
    for (let f = 0; f < id.length; f++) if (estado.etiquetas[f] === i) mezcla.add(id[f]);
    for (let f = 0; f < id.length; f++) if (mezcla.has(id[f]) && estado.etiquetas[f] !== i) return 'zona';
    return 'entera';
  }
  function mostrarProfundidad() {
    barraProf.hidden = true; return; // la barra de profundidad ya no se usa: cada color es una pieza completa
    const i = estado?.activa;
    const tipo = estado && i !== null && i >= 0 ? tipoDe(i) : null;
    // Solo las zonas pintadas sobre la figura tienen profundidad; la base y las partes sueltas no.
    if (tipo !== 'zona') { barraProf.hidden = true; return; }
    barraProf.hidden = false;
    qp('.si-muestra').style.background = '#' + colorDe(i).toString(16).padStart(6, '0');
    const D = estado.prof.get(i), editable = tipo === 'zona', campo = qp('input');
    qp('.si-prof-titulo').textContent = 'Profundidad';
    qp('.si-prof-campo').hidden = !editable;
    qp('.si-prof-auto').hidden = !editable || !(D > 0);
    if (editable) {
      campo.value = D > 0 ? D : '';
      if (!(D > 0)) { const a = profundidadAuto(estado.m, Uint8Array.from(estado.etiquetas, e => e === i ? 1 : 0)); campo.placeholder = a != null ? a.toFixed(1) : 'Auto'; }
    }
  }
  qp('input').addEventListener('change', e => {
    if (!estado || estado.activa === null || estado.activa < 0) return;
    const v = Number(String(e.target.value).replace(',', '.'));
    if (v > 0) estado.prof.set(estado.activa, Math.round(v * 100) / 100); else estado.prof.delete(estado.activa);
    estado.version = (estado.version || 0) + 1; registrar('el cambio de profundidad'); mostrarProfundidad(); demoAlDia();
  });
  // Mientras se escribe (o con las flechas) la demostración se actualiza sola, sin esperar a salir del campo.
  qp('input').addEventListener('input', e => {
    if (!estado || estado.activa === null || estado.activa < 0) return;
    const v = Number(String(e.target.value).replace(',', '.'));
    if (!(v > 0) && e.target.value !== '') return;
    const antes = estado.prof.get(estado.activa);
    if (v > 0) estado.prof.set(estado.activa, Math.round(v * 100) / 100); else estado.prof.delete(estado.activa);
    if (estado.prof.get(estado.activa) !== antes) { estado.version = (estado.version || 0) + 1; demoAlDia(); }
  });
  qp('.si-prof-auto').onclick = () => { if (!estado || estado.activa === null) return; estado.prof.delete(estado.activa); estado.version = (estado.version || 0) + 1; registrar('el cambio de profundidad'); mostrarProfundidad(); demoAlDia(); };
  // Demostración en tiempo real: al cambiar un dato se calculan las piezas nuevas y luego se cambian,
  // así la vista previa no desaparece mientras se calcula.
  let esperaDemo = null, calculandoDemo = false, otraVez = false;
  function demoAlDia() {
    if (!estado || !ctx.enVista) return;
    clearTimeout(esperaDemo); esperaDemo = setTimeout(recalcularDemo, 250);
  }
  async function recalcularDemo() {
    if (!estado || !ctx.enVista) return;
    if (calculandoDemo) { otraVez = true; return; }
    calculandoDemo = true;
    try {
      const est = estado, version = est.version;
      if (est.cachePartes?.version !== version) {
        let partes = null;
        try { partes = await separar(estado.m, estado.etiquetas, estado.mat, opcionesCorte()); } catch (err) { if (estado === est) status('No se pudo actualizar la demostración: ' + err.message); }
        if (estado !== est || est.version !== version) return;
        if (partes) est.cachePartes = { version, partes };
      }
      if (ctx.enVista) await ctx.rehacerVista();
    } finally {
      calculandoDemo = false;
      if (otraVez) { otraVez = false; demoAlDia(); }
    }
  }

  function pintarChips() {
    if (!estado?.herr) window.bisturiPincel?.ocultar();
    const host = q('.si-piezas'), sube = host.scrollTop; host.replaceChildren();
    const usadas = new Set(estado.etiquetas);
    for (let i = 0; i < estado.total; i++) {
      if (!usadas.has(i) && i !== estado.activa) continue;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'si-chip' + (marcadas().includes(i) ? ' activo' : '');
      const sw = document.createElement('span'); sw.className = 'si-muestra'; sw.style.background = '#' + colorDe(i).toString(16).padStart(6, '0');
      const oculta = estado.ocultas.has(i);
      const ojo = document.createElement('span'); ojo.className = 'si-ojo' + (oculta ? ' oculto' : ''); ojo.setAttribute('role', 'button');
      ojo.title = oculta ? 'Mostrar' : 'Ocultar'; ojo.setAttribute('aria-label', (oculta ? 'Mostrar' : 'Ocultar') + ` Objeto ${i + 1}`);
      ojo.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>' + (oculta ? '<path d="M4 4l16 16"/>' : '') + '</svg>';
      ojo.onclick = ev => { ev.stopPropagation(); alternarOculta(i); };
      if (oculta) b.classList.add('si-oculta');
      const pal = document.createElement('span'); pal.className = 'si-pal'; pal.textContent = 'Objeto ';
      b.setAttribute('aria-label', `Objeto ${i + 1}`); b.append(sw, pal, `${i + 1}` + (estado.prof.get(i) === 'cascara' ? ' · cáscara' : estado.prof.get(i) === 'capa' ? ' · capa fina' : ''), ojo); b.onclick = () => { if (Date.now() < sinClic) return; tocarChip(i); };
      b.addEventListener('pointerdown', e => empezarArrastre(e, b));
      host.append(b);
    }
    host.classList.toggle('si-muchos', host.children.length > 18); // con muchos colores se ve solo el número
    host.scrollTop = sube;
    q('.si-agregar').classList.toggle('activo', estado.herr === 'agregar');
    q('.si-quitar').classList.toggle('activo', estado.herr === 'quitar');
    q('.si-agregar').disabled = estado.activa === null || !!estado.uniendo || !!estado.cortando;
    q('.si-quitar').disabled = estado.activa === 0 || !!estado.uniendo || !!estado.cortando;
    q('.si-cortar').classList.toggle('activo', !!estado.cortando);
    { const bc = q('.si-cascara'), L = estado.activa, v = L !== null && L >= 0 ? estado.prof.get(L) : null;
      bc.disabled = L === null || L < 0 || !!estado.uniendo || !!estado.cortando; bc.classList.toggle('activo', v === 'cascara' || v === 'capa'); bc.textContent = v === 'cascara' ? 'Forma: Cáscara' : v === 'capa' ? 'Forma: Capa fina' : 'Forma: Maciza'; }
    for (const c of ['.si-nueva', '.si-unir', '.si-modo']) q(c).disabled = !!estado.cortando;
    const n = marcadas().length, u = q('.si-unir');
    u.classList.toggle('activo', !!estado.uniendo);
    u.textContent = estado.uniendo && n ? `Unir (${n})` : 'Unir';
    q('.si-unir-cancelar').hidden = !estado.uniendo;
    if (estado.raya && (estado.herr || estado.uniendo || estado.cortando)) estado.raya = false;
    q('.si-raya').classList.toggle('activo', !!estado.raya); q('.si-raya').disabled = !!estado.uniendo || !!estado.cortando;
    mostrarEnUso();
    modoPintar(!!estado.herr || !!estado.raya); pintarNivel();
    const clave = marcadas().join(',');
    if (estado.vista && estado.resalte !== clave) { estado.resalte = clave; colorear(null); }
    mostrarProfundidad();
  }
  // Colores marcados (pueden ser varios). «Agregar» y «Quitar» trabajan con uno solo: la pieza activa.
  const marcadas = () => estado.marcadas || (estado.activa !== null && estado.activa >= 0 ? [estado.activa] : []);
  // Reordenar la barra: el objeto arrastrado cambia de número (y los demás se corren); cada uno conserva su color.
  function reordenar(desde, hasta) {
    if (!estado || desde === hasta) return;
    const usadas = new Set(estado.etiquetas), vistos = [];
    for (let i = 0; i < estado.total; i++) if (usadas.has(i) || i === estado.activa) vistos.push(i);
    const [x] = vistos.splice(desde, 1); vistos.splice(hasta, 0, x);
    const resto = []; for (let i = 0; i < estado.total; i++) if (!vistos.includes(i)) resto.push(i);
    const orden = [...vistos, ...resto], nuevo = new Int32Array(estado.total); orden.forEach((v, k) => { nuevo[v] = k; });
    const pal = new Array(estado.total); orden.forEach((v, k) => { pal[k] = paletaActual?.[v] ?? v; });
    if (ctx.enVista) ctx.cerrarVista(false);
    const et = estado.etiquetas; for (let f = 0; f < et.length; f++) et[f] = nuevo[et[f]];
    estado.prof = new Map([...estado.prof].map(([k, v]) => [nuevo[k] ?? k, v]));
    estado.ocultas = new Set([...estado.ocultas].map(k => nuevo[k] ?? k));
    if (estado.marcadas) estado.marcadas = estado.marcadas.map(k => nuevo[k] ?? k);
    if (estado.activa !== null && estado.activa >= 0) estado.activa = nuevo[estado.activa];
    if (estado.pequenas != null) estado.pequenas = nuevo[estado.pequenas];
    estado.paleta = pal; paletaActual = pal;
    estado.version = (estado.version || 0) + 1; estado.cambios = true;
    colorear(null); aplicarOcultas(); pintarChips(); registrar('el cambio de orden', true);
    status(`Orden cambiado: ahora es «Objeto ${hasta + 1}». Al separar, las piezas salen con estos números.`);
  }
  function marcar(lista) { estado.marcadas = lista; estado.activa = lista.length === 1 ? lista[0] : null; }
  // Tocar un color elige solo ese. Con el modo «Unir» encendido, un toque marca un color más y
  // dos toques seguidos lo desmarcan. Sin nada marcado, arrastrar gira la vista.
  let chipAnt = null;
  function tocarChip(i) {
    const ahora = performance.now(), doble = !!chipAnt && chipAnt.i === i && ahora - chipAnt.t < 400;
    chipAnt = doble ? null : { i, t: ahora };
    elegir(i, doble);
  }
  function elegir(i, doble = false) {
    if (!estado) return;
    if (estado.cortando) salirCorte();
    // Al elegir otro color el pincel queda apagado: «Agregar» o «Quitar» se activan a mano.
    let lista;
    if (estado.uniendo) { const ya = marcadas(); lista = doble ? ya.filter(x => x !== i) : ya.includes(i) ? ya.slice() : [...ya, i]; }
    else lista = estado.activa === i ? [] : [i];
    marcar(lista); estado.herr = null; pintarChips();
    // Con el pincel apagado la demostración sigue a la vista (si está marcada): se puede ajustar
    // la profundidad del color elegido y ver el cambio al momento.
    ctx.abrirVista();
    if (estado.uniendo) return status(lista.length > 1 ? `${lista.length} colores marcados: pulsa «Unir (${lista.length})» para juntarlos en «Objeto ${lista[0] + 1}».` : lista.length ? `Toca los otros colores que quieres unir a «Objeto ${lista[0] + 1}».` : 'Toca los colores que quieres unir.');
    if (estado.activa === null) return;
    status(`Objeto ${estado.activa + 1}: pulsa «Agregar» para pintar zonas en esta pieza o «Quitar» para sacarlas.`);
    sugerirCascara(estado.activa);
  }
  // Si el color parece una prenda (borde fino suelto y el resto pegado al cuerpo, como una bata), se sugiere
  // marcar «Cáscara». No se marca sola.
  function sugerirCascara(L) {
    const est = estado, ver = est.version;
    setTimeout(async () => {
      if (estado !== est || est.activa !== L || est.prof.get(L) === 'cascara') return;
      est.sugeridas = est.sugeridas || new Map();
      const clave = L + ':' + ver;
      if (!est.sugeridas.has(clave)) {
        let si = false;
        try {
          const { crearGrosor } = await import('./grosor.js?v=20261216a');
          est.grosor = est.grosor || crearGrosor(est.m);
          const et = est.etiquetas, gs = []; let n = 0;
          for (let f = 0; f < et.length; f++) if (et[f] === L) n++;
          if (n > 500 && n < 0.6 * et.length) { const paso = Math.max(1, Math.floor(n / 20000)); let k = 0; for (let f = 0; f < et.length; f++) if (et[f] === L && (k++ % paso === 0)) { const x = est.grosor.grosorDe(f); if (x > 0) gs.push(x); } }
          if (gs.length > 100) { gs.sort((a, b) => a - b); const p10 = gs[Math.floor(gs.length * .1)], med = gs[gs.length >> 1]; si = med > 3 * p10 && p10 < .03 * est.diag; }
        } catch (e) { si = false; }
        est.sugeridas.set(clave, si);
      }
      if (est.sugeridas.get(clave) && estado === est && est.activa === L && est.prof.get(L) !== 'cascara')
        status(`«Objeto ${L + 1}» parece una prenda (tiene un borde fino suelto). Si quieres que salga como cáscara de su propio grosor, pulsa «Cáscara».`);
    }, 60);
  }
  // Ojo de cada color: oculta o muestra esa zona en la vista (no cambia lo que se va a separar).
  function alternarOculta(i) {
    if (!estado) return;
    if (estado.ocultas.has(i)) estado.ocultas.delete(i); else estado.ocultas.add(i);
    aplicarOcultas(); pintarChips();
    status(estado.ocultas.has(i) ? `«Objeto ${i + 1}» oculto en la vista; se separa igual. Toca el ojo para mostrarlo.` : `«Objeto ${i + 1}» visible.`);
  }
  function aplicarOcultas() {
    if (!estado) return;
    const g = estado.vista.geometry, ocultas = estado.ocultas, et = estado.etiquetas;
    if (!ocultas.size) { if (g.index) g.setIndex(null); }
    else {
      let n = 0; for (let f = 0; f < et.length; f++) if (!ocultas.has(et[f])) n++;
      const ix = new Uint32Array(n * 3); let k = 0;
      for (let f = 0; f < et.length; f++) if (!ocultas.has(et[f])) { ix[k++] = 3 * f; ix[k++] = 3 * f + 1; ix[k++] = 3 * f + 2; }
      g.setIndex(new THREE.BufferAttribute(ix, 1));
    }
    for (const p of partesVista || []) p.malla.visible = !ocultas.has(p.etiqueta);
    if (estado.vista.userData.siMalla) { quitarMalla(estado.vista); aplicarModo(); }
  }
  // Botón «Unir»: el primer toque abre el modo de unir (la pieza elegida queda como la primera);
  // con dos o más colores marcados, el segundo toque los junta en el primero que se marcó.
  function botonUnir() {
    if (!estado || estado.ocupado) return;
    if (!estado.uniendo) {
      estado.uniendo = true; estado.herr = null; marcar(marcadas().slice(0, 1)); pintarChips();
      return status(estado.activa !== null ? `Unir: toca los otros colores que quieres unir a «Objeto ${estado.activa + 1}».` : 'Unir: toca los colores que quieres unir.');
    }
    if (marcadas().length < 2) return status('Toca al menos dos colores para unirlos, o pulsa «Cancelar unión».');
    unirColores();
  }
  function cancelarUnion() {
    if (!estado?.uniendo) return;
    estado.uniendo = false; marcar(marcadas().slice(0, 1)); pintarChips();
    status('Unión cancelada; no se cambió nada.');
  }
  // Los colores marcados pasan al primero que se marcó.
  function unirColores() {
    if (!estado || estado.ocupado) return;
    const lista = marcadas();
    if (lista.length < 2) return;
    estado.uniendo = false;
    const destino = lista[0], otros = new Set(lista.slice(1)), et = estado.etiquetas;
    for (let f = 0; f < et.length; f++) if (otros.has(et[f])) et[f] = destino;
    for (const L of otros) estado.prof.delete(L);
    if (otros.has(estado.pequenas)) estado.pequenas = destino;
    if (ctx.enVista) ctx.cerrarVista(false);
    marcar([destino]); estado.herr = null; estado.version = (estado.version || 0) + 1; estado.cambios = true;
    colorear(null); pintarChips(); registrar('la unión de colores', true); ctx.abrirVista();
    status(`${lista.length} colores unidos en «Objeto ${destino + 1}». Pulsa «Separar» cuando esté listo, o «Deshacer» para volver a separarlos.`);
  }
  // ---------- Deshacer y Rehacer dentro de la Separación inteligente ----------
  // Cada cambio (un trazo, una unión, una raya, una pieza nueva, la profundidad…) es un paso. Se guardan solo las
  // caras que cambiaron. Mientras haya pasos propios no se toca el historial del modelo; sin ellos, solo se puede
  // deshacer lo que se hizo en el modelo desde que se abrió la Separación (un corte, «Separar este»).
  const MAX_PASOS = 100, MAX_CARAS = 6e6;
  const fotoMeta = est => ({ total: est.total, activa: est.activa, marcadas: est.marcadas?.slice() ?? null, pequenas: est.pequenas ?? null, nivel: est.nivel, cambios: !!est.cambios,
    prof: [...est.prof], ocultas: [...est.ocultas], paleta: est.paleta?.slice() ?? null });
  const claveMeta = t => JSON.stringify([t.total, t.pequenas, t.nivel, t.prof, t.paleta]);
  function iniciarHistorial(previo = null) {
    estado.hist = { base: Int32Array.from(estado.etiquetas), meta: fotoMeta(estado), atras: [], adelante: [], tope: previo ? previo.tope : ctx.topeDeshacer, topeR: previo ? previo.topeR : ctx.topeRehacer };
  }
  // «entera»: el paso cambia los números de las piezas, así que al volver se repone también cuál estaba elegida u oculta.
  function registrar(nombre, entera = false) {
    const h = estado?.hist; if (!h) return;
    const et = estado.etiquetas, b = h.base, meta = fotoMeta(estado); let n = 0;
    for (let f = 0; f < et.length; f++) if (et[f] !== b[f]) n++;
    if (!n && claveMeta(meta) === claveMeta(h.meta)) { h.meta = meta; return; }
    const caras = new Uint32Array(n), antes = new Int32Array(n), despues = new Int32Array(n);
    for (let f = 0, k = 0; f < et.length; f++) if (et[f] !== b[f]) { caras[k] = f; antes[k] = b[f]; despues[k++] = et[f]; b[f] = et[f]; }
    h.atras.push({ nombre, entera, caras, antes, despues, metaA: h.meta, metaD: meta }); h.meta = meta; h.adelante = []; h.topeR = ctx.topeRehacer;
    let suma = 0; for (const p of h.atras) suma += p.caras.length;
    while (h.atras.length > MAX_PASOS || (suma > MAX_CARAS && h.atras.length > 1)) suma -= h.atras.shift().caras.length;
  }
  function aplicarPaso(p, vuelta) {
    const est = estado, h = est.hist, val = vuelta ? p.antes : p.despues, t = vuelta ? p.metaA : p.metaD;
    if (ctx.enVista) ctx.cerrarVista(false);
    for (let k = 0; k < p.caras.length; k++) est.etiquetas[p.caras[k]] = h.base[p.caras[k]] = val[k];
    est.total = t.total; est.pequenas = t.pequenas; est.nivel = t.nivel; est.cambios = t.cambios; est.prof = new Map(t.prof); est.paleta = paletaActual = t.paleta?.slice() ?? null;
    if (p.entera) { est.ocultas = new Set(t.ocultas); est.activa = t.activa; est.marcadas = t.marcadas?.slice() ?? null; est.herr = null; }
    est.uniendo = false; est.raya = false; ultimoToque = null;
    est.cachePartes = null; est.resalte = null; est.version = (est.version || 0) + 1; h.meta = fotoMeta(est);
    aplicarOcultas(); colorear(null); pintarChips(); if (!est.herr) ctx.abrirVista();
    status(`${vuelta ? 'Se deshizo' : 'Se rehízo'} ${p.nombre}.`);
    return true;
  }
  const nadaMas = t => { window.dispatchEvent(new CustomEvent('bisturi-aviso', { detail: { texto: t } })); return true; };
  // Devuelven true si ya se ocuparon del toque; con false sigue el historial del modelo.
  function deshacer() {
    if (!estado?.hist) return false;
    if (estado.ocupado) return nadaMas('Espera a que termine el cálculo.');
    if (!estado.cortando) { registrar('el último cambio'); const p = estado.hist.atras.pop(); if (p) { estado.hist.adelante.push(p); return aplicarPaso(p, true); } }
    if (ctx.enVista || ctx.topeDeshacer !== estado.hist.tope) return false;
    return nadaMas('No queda nada que deshacer aquí. Para volver al modelo, toca «Cancelar».');
  }
  function rehacer() {
    if (!estado?.hist) return false;
    if (estado.ocupado) return nadaMas('Espera a que termine el cálculo.');
    if (!estado.cortando) { registrar('el último cambio'); const p = estado.hist.adelante.pop(); if (p) { estado.hist.atras.push(p); return aplicarPaso(p, false); } }
    if (ctx.topeRehacer && ctx.topeRehacer !== estado.hist.topeR) return false;
    return nadaMas('No queda nada que rehacer aquí.');
  }
  // Control «Menos ↔ Más piezas»: vuelve a proponer con otro número de piezas (solo en modelos separados por la forma).
  let avisoNivel = -1e9;
  function pintarNivel() {
    const nv = estado?.niveles, fila = q('.si-niveles'); fila.hidden = !nv || !!estado.cortando; if (!nv) return;
    const i = q('.si-nivel'); i.min = nv.min; i.max = nv.max; i.value = estado.nivel;
    q('.si-menos').disabled = estado.nivel <= nv.min; q('.si-mas').disabled = estado.nivel >= nv.max;
    q('.si-cuantas').textContent = `${estado.nivel} piezas${estado.nivel === nv.base ? ' (propuesta)' : ''}`;
  }
  function ponerNivel(k) {
    const nv = estado?.niveles; if (!nv || estado.ocupado || estado.cortando) return;
    k = Math.max(nv.min, Math.min(nv.max, Math.round(k))); if (k === estado.nivel) return pintarNivel();
    // los retoques hechos a mano se perderían: se pide repetir el toque
    if (estado.cambios && performance.now() - avisoNivel > 4000) { avisoNivel = performance.now(); pintarNivel(); return status('Cambiar el número de piezas borra lo que pintaste o uniste. Repite el toque para seguir.'); }
    if (ctx.enVista) ctx.cerrarVista(false);
    const r = k === nv.base ? { etiquetas: nv.propuesta.slice(), total: nv.totalPropuesta } : etiquetasNivel(nv, nv.area, k);
    estado.nivel = k; estado.etiquetas = r.etiquetas; estado.total = r.total; estado.pequenas = null; estado.prof.clear(); estado.ocultas.clear(); estado.uniendo = false; estado.herr = null;
    estado.paleta = paletaActual = asignarColores(estado.etiquetas, estado.total, estado.topo, estado.cent);
    estado.cachePartes = null; estado.cambios = false; estado.version = (estado.version || 0) + 1;
    marcar([]); estado.resalte = null; aplicarOcultas(); colorear(null); pintarChips(); pintarNivel(); registrar('el cambio de número de piezas', true); ctx.abrirVista();
    status(`${r.total} piezas. Mueve el control para juntar o separar más; toca una pieza para corregirla; luego «Separar».`);
  }
  q('.si-menos').onclick = () => ponerNivel(estado.nivel - 1);
  q('.si-mas').onclick = () => ponerNivel(estado.nivel + 1);
  q('.si-nivel').oninput = e => { q('.si-cuantas').textContent = `${e.target.value} piezas`; };
  q('.si-nivel').onchange = e => ponerNivel(+e.target.value);
  function herramienta(h) {
    if (!estado) return;
    estado.herr = estado.herr === h ? null : h;
    if (estado.herr) window.bisturiMedir?.salir?.(); // el pincel y «Medir» no van juntos
    if (estado.herr) ctx.cerrarVista(false); else ctx.abrirVista();
    pintarChips();
    if (!estado.herr) return;
    const L = estado.activa;
    status(h === 'agregar' ? `Agregar: lo que pintes pasa a «Objeto ${L + 1}». Dos dedos (o botón derecho) giran la vista.`
      : L === null ? 'Quitar: lo que pintes vuelve a «Objeto 1».' : `Quitar: lo que pintes de «Objeto ${L + 1}» vuelve a «Objeto 1».`);
  }
  q('.si-agregar').onclick = () => herramienta('agregar');
  q('.si-quitar').onclick = () => herramienta('quitar');
  q('.si-modo').onclick = () => {
    // Tres modos, en ciclo: Trozo → Pieza → Objeto fino → Trozo.
    if (!modoPieza && !modoFino) modoPieza = true; else if (modoPieza) { modoPieza = false; modoFino = true; } else modoFino = false;
    q('.si-modo').textContent = modoPieza ? 'Pincel: Pieza' : modoFino ? 'Pincel: Objeto fino' : 'Pincel: Trozo';
    q('.si-modo').classList.toggle('activo', modoPieza || modoFino);
    status(modoPieza ? 'Pincel: Pieza — cada parte suelta que toques pasa entera a la pieza activa, sin corte. El cuerpo principal no se pasa.'
      : modoFino ? 'Pincel: Objeto fino — toca un objeto fino (estetoscopio, cordón, asa, diadema) y se pinta entero, siguiendo su grosor.'
      : 'Pincel: Trozo — pinta solo la zona que tocas.');
  };
  q('.si-unir').onclick = () => botonUnir();
  q('.si-unir-cancelar').onclick = () => cancelarUnion();
  q('.si-nueva').onclick = () => { if (!estado) return; estado.uniendo = false;
    if (!paletaActual) paletaActual = estado.paleta = [...Array(estado.total).keys()];
    let nuevo = estado.total++;
    paletaActual[nuevo] = colorLibre(paletaActual);
    // El grupo de piezas pequeñas siempre queda de último: el objeto nuevo toma su lugar y él pasa al final.
    const pq = estado.pequenas;
    if (pq != null && pq < nuevo && estado.etiquetas) {
      const et = estado.etiquetas; for (let f = 0; f < et.length; f++) if (et[f] === pq) et[f] = nuevo;
      [paletaActual[pq], paletaActual[nuevo]] = [paletaActual[nuevo], paletaActual[pq]];
      if (estado.ocultas.has(pq)) { estado.ocultas.delete(pq); estado.ocultas.add(nuevo); }
      if (estado.prof?.has(pq)) { estado.prof.set(nuevo, estado.prof.get(pq)); estado.prof.delete(pq); }
      estado.pequenas = nuevo; nuevo = pq; colorear(null); estado.version = (estado.version || 0) + 1;
    }
    marcar([nuevo]); estado.herr = null; pintarChips(); registrar('la pieza nueva', true); status(`Objeto ${estado.activa + 1}: pulsa «Agregar» y pinta sobre el modelo las zonas que van en esta pieza.`); };
  q('.si-cancelar').onclick = () => { salir(); status('Separación inteligente cancelada; el modelo no cambió.'); };
  // «Separar»: dos formas, el objeto elegido o todo.
  const menuSep = q('.si-menu-separar');
  q('.si-separar').onclick = () => {
    if (!estado) return;
    cerrarMenu(); menuSep.hidden = !menuSep.hidden;
    q('.si-sep-este').disabled = estado.activa === null || estado.activa < 0;
    q('.si-sep-este').textContent = estado.activa !== null && estado.activa >= 0 ? `Separar «Objeto ${estado.activa + 1}»` : 'Separar este (elige un objeto)';
  };
  q('.si-sep-este').onclick = () => { menuSep.hidden = true; ejecutar('este'); };
  q('.si-sep-todo').onclick = () => { menuSep.hidden = true; ejecutar('todo'); };
  q('.si-cascara').onclick = () => {
    if (!estado || estado.activa === null || estado.activa < 0) return;
    const L = estado.activa;
    const v = estado.prof.get(L);
    if (v === 'cascara') { estado.prof.set(L, 'capa'); status(`«Objeto ${L + 1}» saldrá como una capa fina (pelo, ojos, cejas), con el cráneo liso debajo y aire entre los dos. Grosor: el doble de la boquilla (mínimo 0,75 mm).`); }
    else if (v === 'capa') { estado.prof.delete(L); status(`«Objeto ${L + 1}» se cortará como siempre (maciza).`); }
    else { estado.prof.set(L, 'cascara'); status(`«Objeto ${L + 1}» saldrá como cáscara de su propio grosor; lo de dentro quedará completo. Para poder montarla, pinta la prenda en dos mitades (cada una con «Cáscara») y los brazos aparte.`); }
    estado.version = (estado.version || 0) + 1; registrar('el cambio de forma'); pintarChips();
  };
  // ---------- Raya: una línea que cruza el surco separa dos partes ----------
  q('.si-raya').onclick = () => { if (!estado || estado.ocupado) return; if (ctx.enVista) ctx.cerrarVista(false); estado.raya = !estado.raya; estado.herr = null; estado.uniendo = false; pintarChips();
    status(estado.raya ? 'Raya: traza una línea corta que empiece en una parte y termine en la otra, cruzando el surco que las separa. Con dos dedos (o el botón derecho) giras la vista.' : 'Raya apagada.'); };
  // Pliegue y área por cara (una vez por figura): los usan la raya y el pincel inteligente.
  const plieguesDe = est => { if (!est.pliegue) { const pf = est.niveles?.h ? null : prepararForma(est.m, est.topo, .004); est.pliegue = { h: est.niveles?.h || pf.h, area: pf ? pf.area : est.niveles.area }; } return est.pliegue; };
  let trazoRaya = null, dibRaya = null;
  const borrarRaya = () => { dibRaya?.remove(); dibRaya = null; trazoRaya = null; };
  caja.addEventListener('pointerdown', e => {
    if (!estado?.raya || estado.ocupado || ctx.enVista || e.target !== lienzo || e.button !== 0) return;
    if (dedos.size > 1 || (trazoRaya && trazoRaya.id !== e.pointerId)) return borrarRaya(); // segundo dedo: girar
    trazoRaya = { id: e.pointerId, p: [[e.clientX, e.clientY]] };
    dibRaya = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); dibRaya.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:50'; dibRaya.innerHTML = '<polyline fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/><polyline fill="none" stroke="#ff7a1a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'; document.body.append(dibRaya);
  }, { capture: true });
  caja.addEventListener('pointermove', e => { if (!trazoRaya || trazoRaya.id !== e.pointerId) return; if (dedos.size > 1) return borrarRaya(); trazoRaya.p.push([e.clientX, e.clientY]); const t = trazoRaya.p.map(q => q.join()).join(' '); for (const l of dibRaya.children) l.setAttribute('points', t); }, { capture: true });
  caja.addEventListener('pointercancel', borrarRaya, { capture: true });
  caja.addEventListener('pointerup', async e => {
    if (!trazoRaya || trazoRaya.id !== e.pointerId) return; const p = trazoRaya.p, est = estado; trazoRaya = null;
    let largo = 0; for (let i = 1; i < p.length; i++) largo += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (!est || largo < 12) return borrarRaya();
    const caras = []; for (let k = 0; k <= 26; k++) { let d = largo * k / 26, i = 1; for (; i < p.length - 1; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (d <= l) break; d -= l; } const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) || 1, t = Math.min(1, d / l), g = golpe({ clientX: p[i - 1][0] + t * (p[i][0] - p[i - 1][0]), clientY: p[i - 1][1] + t * (p[i][1] - p[i - 1][1]) }); if (g) caras.push(g.f); }
    const et = est.etiquetas, L = caras.length ? et[caras[0]] : -1, fin = caras.length ? et[caras[caras.length - 1]] : -1;
    if (caras.length < 6) { borrarRaya(); return status('Raya: la línea tiene que ir por encima del modelo.'); }
    if (L !== fin) { borrarRaya(); return status(`Esas dos partes ya son piezas distintas («Objeto ${L + 1}» y «Objeto ${fin + 1}»). Traza la raya dentro de una misma pieza.`); }
    est.ocupado = true; status('Raya: buscando el surco…'); await new Promise(q => setTimeout(q, 30));
    try {
      const Y = await import('./raya.js?v=20261229a'), suyas = caras.filter(f => et[f] === L), t = Math.max(1, Math.floor(suyas.length / 3));
      plieguesDe(est);
      if (estado !== est) return;
      const r = Y.separarPorRaya({ m: est.m, gem: est.topo.gemela, area: est.pliegue.area, h: est.pliegue.h, et, L, inicio: [...new Set(suyas.slice(0, t))], final: [...new Set(suyas.slice(-t))] });
      if (!r) return status('Raya: no se encontró un corte claro ahí. Traza la línea cruzando el surco de lado a lado.');
      // la parte menor es la pieza nueva; se puede deshacer igual que una unión
      if (!paletaActual) paletaActual = est.paleta = [...Array(est.total).keys()];
      const lado = r.parte <= .5 ? 2 : 1, nueva = est.total++; paletaActual[nueva] = colorLibre(paletaActual);
      for (let f = 0; f < et.length; f++) if (r.lado[f] === lado) et[f] = nueva;
      est.cambios = true; est.cachePartes = null; est.version = (est.version || 0) + 1; marcar([nueva]); est.resalte = null; colorear(null); pintarChips(); registrar('la raya', true); ctx.abrirVista();
      status(`Raya: salió «Objeto ${nueva + 1}» de «Objeto ${L + 1}».${r.surco > .45 ? ' Ahí casi no hay surco: revisa el borde.' : ''} Puedes trazar otra, o «Deshacer» si no era ahí.`);
    } catch (err) { status('Raya: no se pudo separar ahí (' + err.message + ').'); }
    finally { est.ocupado = false; borrarRaya(); }
  }, { capture: true });
  q('.si-cortar').onclick = () => { if (!estado) return; if (estado.cortando) salirCorte(); else entrarCorte(); };
  // ---------- «Cortar»: las herramientas de corte de la barra de arriba sobre las piezas visibles ----------
  // La pieza que se está separando se ve tal cual (sin colores) y se puede cortar: el pedazo que sale es
  // una pieza nueva con color propio, y lo que queda sigue en la Separación inteligente con sus colores.
  function entrarCorte(callado = false) {
    if (!estado) return;
    if (ctx.enVista) ctx.cerrarVista(false);
    ctx.soltarVista(vistaSep);
    estado.cortando = true; estado.herr = null; estado.uniendo = false; modoPintar(false); window.bisturiPincel?.ocultar();
    // La pieza real queda «visible» para que las herramientas la corten, pero no se dibuja: se ven los
    // colores (con las piezas ocultas con el ojo, ocultas también aquí).
    estado.target.visible = true; ocultarReal(true); estado.vista.visible = true; quitarTenue(); barraProf.hidden = true;
    estado.conocidas = new Set(ctx.meshes);
    pintarChips(); barra.classList.add('si-cortando');
    if (!callado) status('Cortar: elige una herramienta de corte arriba (plano, línea, curva, cuña…) y corta; los colores se conservan. Lo que cortes de esta pieza sale como pieza nueva; «Mover» la mueve. Toca «Cortar» otra vez o un color para volver a pintar.');
  }
  // Materiales de la pieza real apagados mientras se corta (se sigue pudiendo tocar y cortar).
  const matsApagados = new Set();
  function ocultarReal(on) {
    if (on && estado) { for (const mt of [].concat(estado.target.material)) if (mt && mt.visible) { mt.visible = false; matsApagados.add(mt); } }
    else { for (const mt of matsApagados) mt.visible = true; matsApagados.clear(); }
    window.bisturiRedibujar?.();
  }
  // Vista previa de un corte mientras se está en «Cortar»: se ven las piezas tal cual, sin los colores encima.
  window.addEventListener('bisturi-explosion', e => {
    if (!estado?.cortando || cambiandoObjetivo) return;
    if (e.detail?.activa) {
      ocultarReal(false); estado.vista.visible = false;
      for (const m of ctx.meshes) for (const mt of [].concat(m.material)) if (mt && !mt.visible) mt.visible = true;
    } else if (ctx.meshes.includes(estado.target) && estado.target.geometry === estado.geo) { estado.vista.visible = true; ocultarReal(true); }
  });
  function salirCorte() {
    if (!estado?.cortando) return;
    window.dispatchEvent(new CustomEvent('cajon-abierto', { detail: null })); window.bisturiCortePlano?.activar?.(false);
    estado.cortando = false; barra.classList.remove('si-cortando'); ocultarReal(false); estado.target.visible = false; estado.vista.visible = true; atenuar(estado.target);
    ctx.registrarVista(vistaSep); pintarChips(); mostrarProfundidad();
    status('De vuelta a pintar los colores.');
  }
  // Etiquetas de una malla anterior pasadas a otra (por cercanía de los centros de las caras, en el mundo).
  function transferir(her, m, cent) {
    const nf = m.tri.length / 3, et = new Int32Array(nf), cv = her.cent, n0 = cv.length / 3;
    if (her.geo && her.geo === estado?.geo && her.etiquetas.length === nf) return Int32Array.from(her.etiquetas);
    let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < cv.length; i++) { const k = i % 3; if (cv[i] < mn[k]) mn[k] = cv[i]; if (cv[i] > mx[k]) mx[k] = cv[i]; }
    const h = Math.max(1e-3, Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 150), clave = (x, y, z) => Math.floor((x - mn[0]) / h) + ',' + Math.floor((y - mn[1]) / h) + ',' + Math.floor((z - mn[2]) / h);
    const rej = new Map(); for (let f = 0; f < n0; f++) { const k = clave(cv[3 * f], cv[3 * f + 1], cv[3 * f + 2]); let l = rej.get(k); if (!l) rej.set(k, l = []); l.push(f); }
    for (let f = 0; f < nf; f++) {
      const x = cent[3 * f], y = cent[3 * f + 1], z = cent[3 * f + 2], ix = Math.floor((x - mn[0]) / h), iy = Math.floor((y - mn[1]) / h), iz = Math.floor((z - mn[2]) / h);
      let mejor = -1, bd = Infinity;
      for (let r = 0; r <= 4 && mejor < 0; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r; c <= r; c++) {
        if (Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) !== r) continue;
        const l = rej.get((ix + a) + ',' + (iy + b) + ',' + (iz + c)); if (!l) continue;
        for (const g of l) { const d = (cv[3 * g] - x) ** 2 + (cv[3 * g + 1] - y) ** 2 + (cv[3 * g + 2] - z) ** 2; if (d < bd) { bd = d; mejor = g; } }
      }
      let e = mejor >= 0 ? her.etiquetas[mejor] : her.base ?? 0; if (her.quitar != null && e === her.quitar) e = her.base ?? 0; et[f] = e;
    }
    return et;
  }
  // Estado guardado de cada pieza que fue objetivo (para Deshacer / Rehacer).
  const guardados = new Map(); let cambiandoObjetivo = false;
  const herenciaDe = () => { registrar('el cambio'); return herencia(); };
  const herencia = () => ({ hist: estado.hist, geo: estado.target.geometry, cent: estado.cent, etiquetas: Int32Array.from(estado.etiquetas), total: estado.total, prof: new Map(estado.prof), ocultas: new Set(estado.ocultas), paleta: estado.paleta ? estado.paleta.slice() : null });
  const nCaras = m => { const g = m.geometry; return (g.index ? g.index.count : g.attributes.position.count) / 3; };
  // Cuando cambian las piezas (un corte, Deshacer, Rehacer…) la Separación sigue con la pieza que corresponde.
  let reintento = null;
  window.addEventListener('bisturi-piezas', revisarObjetivo);
  function revisarObjetivo() {
    if (!estado || cambiandoObjetivo || estado.ocupado) return;
    // Durante la vista previa de un corte se espera a que se confirme o se cancele.
    if (ctx.enVista && estado.cortando) { clearTimeout(reintento); reintento = setTimeout(revisarObjetivo, 400); return; }
    const metas = ctx.meshes;
    if (metas.includes(estado.target) && estado.target.geometry === estado.geo) { if (estado.cortando) estado.conocidas = new Set(metas); return; }
    const cortando = !!estado.cortando, nuevas = metas.filter(m => !estado.conocidas?.has(m));
    guardados.set(estado.target, herenciaDe());
    for (const m of metas) for (const mt of [].concat(m.material)) if (mt && !mt.visible) mt.visible = true;
    let obj = nuevas.find(m => guardados.get(m)?.geo === m.geometry), her = obj ? guardados.get(obj) : null;
    cambiandoObjetivo = true;
    try {
      if (!obj) {
        if (metas.includes(estado.target)) { obj = estado.target; her = { ...herenciaDe(), geo: null }; }
        else {
          const candidatas = nuevas.filter(m => m.visible);
          if (!candidatas.length) { salir(); status('La pieza que estabas separando ya no está.'); return; }
          obj = candidatas.reduce((a, b) => nCaras(b) > nCaras(a) ? b : a); her = { ...herenciaDe(), geo: null };
          obj.name = estado.target.name; // lo que queda conserva el nombre de la pieza
          // Los pedazos cortados de la pieza son piezas nuevas, con un color nuevo.
          for (const m of candidatas) if (m !== obj) { const L = her.total++; ctx.pintarPieza?.(m, '#' + colorDe(L).toString(16).padStart(6, '0')); m.name = `Objeto ${L + 1}`; }
          ctx.refrescarLista?.();
        }
      }
      salir(); iniciar(obj, her); if (cortando) entrarCorte(true);
      if (cortando && nuevas.length > 1) status('Corte hecho: el pedazo es una pieza nueva (puedes moverla con «Mover»). Sigue cortando o toca «Cortar» para volver a pintar.');
    } finally { cambiandoObjetivo = false; }
  }

  // ---------- vista previa coloreada ----------
  function crearVista() {
    const { m } = estado, nf = m.tri.length / 3, pos = new Float32Array(nf * 9), colA = new Float32Array(nf * 9);
    for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) { const v = m.tri[3 * f + k]; pos.set(m.pos.subarray(3 * v, 3 * v + 3), 9 * f + 3 * k); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(colA, 3)); g.computeVertexNormals();
    const vista = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: 0, side: THREE.DoubleSide }));
    vista.raycast = () => {}; vista.renderOrder = 2;
    scene.add(vista); estado.vista = vista;
    colorear(null);
  }
  // ---------- modos de «Vista» (Objeto, Rayos X, Malla) sobre el objeto coloreado ----------
  const matAristas = new THREE.LineBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: .55, depthWrite: false });
  const matVertices = new THREE.PointsMaterial({ color: 0xffd166, size: 3.5, sizeAttenuation: false, depthWrite: false });
  function mallasVisibles() { return estado ? [estado.vista, ...(partesVista || []).map(p => p.malla)] : []; }
  function quitarMalla(malla) {
    const v = malla.userData.siMalla; if (!v) return;
    malla.remove(v.lineas, v.puntos); v.lineas.geometry.dispose(); v.puntos.geometry.dispose(); malla.userData.siMalla = null;
  }
  function aplicarModo() {
    if (!estado) return;
    const modo = ctx.modoVista || 'objeto', rayos = modo === 'rayos', malla = modo === 'malla';
    for (const m of mallasVisibles()) {
      const mat = m.material;
      if (mat.transparent !== rayos) { mat.transparent = rayos; mat.needsUpdate = true; }
      mat.opacity = rayos ? .35 : 1; mat.depthWrite = !rayos;
      if (malla && !m.userData.siMalla) {
        const g = m.geometry, n = g.getAttribute('position').count / 3;
        const lineas = new THREE.LineSegments(n > 600000 ? new THREE.EdgesGeometry(g, 20) : new THREE.WireframeGeometry(g), matAristas);
        const pg = new THREE.BufferGeometry(); pg.setAttribute('position', g.getAttribute('position')); if (g.index) pg.setIndex(g.index);
        const puntos = new THREE.Points(pg, matVertices);
        for (const o of [lineas, puntos]) { o.raycast = () => {}; o.renderOrder = 6; }
        m.add(lineas, puntos); m.userData.siMalla = { lineas, puntos };
      } else if (!malla) quitarMalla(m);
    }
  }
  window.addEventListener('bisturi-modo-vista', aplicarModo);
  const tmp = new THREE.Color(), APAGADO = new THREE.Color(0x2b3a52).convertSRGBToLinear();
  // La pieza que se está trabajando se ve con su color; las demás quedan apagadas.
  function colorear(caras) {
    const a = estado.vista.geometry.getAttribute('color'), arr = a.array, lista = caras || estado.etiquetas.keys();
    const sel = new Set(marcadas());
    for (const f of lista) {
      const e = estado.etiquetas[f]; tmp.setHex(colorDe(e)).convertSRGBToLinear();
      if (sel.size && !sel.has(e)) { const l = .2126 * tmp.r + .7152 * tmp.g + .0722 * tmp.b; tmp.setRGB(l, l, l).lerp(APAGADO, .55); }
      for (let k = 0; k < 3; k++) { arr[9 * f + 3 * k] = tmp.r; arr[9 * f + 3 * k + 1] = tmp.g; arr[9 * f + 3 * k + 2] = tmp.b; }
    }
    a.needsUpdate = true;
    if (estado.ocultas?.size) aplicarOcultas();
  }
  function coloresPlenos() {
    const n = estado.etiquetas.length, C = new Float32Array(n * 9);
    for (let f = 0; f < n; f++) { tmp.setHex(colorDe(estado.etiquetas[f])).convertSRGBToLinear(); for (let k = 0; k < 3; k++) C.set([tmp.r, tmp.g, tmp.b], 9 * f + 3 * k); }
    return C;
  }

  // ---------- «Explosión»: cada pieza propuesta se aparta del resto (sin separar todavía) ----------
  const TEXTO_VISTA = 'Vista previa lista: toca «Demostración» y mueve el deslizador para ver las piezas separadas. «Separar» las separa; toca una pieza para pintarla.';
  let partesVista = null;
  // La pieza más grande se queda quieta y cada una de las demás se aparta de ella la misma distancia.
  function distribuir(tam) {
    const vol = b => { const t = b.getSize(new THREE.Vector3()); return t.x * t.y * t.z; };
    let base = partesVista[0];
    for (const p of partesVista) if (vol(p.malla.geometry.boundingBox) > vol(base.malla.geometry.boundingBox)) base = p;
    const cb = base.malla.geometry.boundingBox.getCenter(new THREE.Vector3());
    partesVista.forEach((p, i) => {
      if (p === base) { p.d.set(0, 0, 0); return; }
      p.d.copy(p.malla.geometry.boundingBox.getCenter(new THREE.Vector3())).sub(cb);
      if (p.d.length() < tam * 0.02) p.d.set(Math.cos(i * 2.4), .4, Math.sin(i * 2.4));
      p.d.normalize().multiplyScalar(tam * 0.25);
    });
  }
  const vistaSep = {
    texto: TEXTO_VISTA,
    async iniciar() {
      if (!estado) return null;
      const est = estado, version = est.version;
      const g = estado.vista.geometry, P = g.getAttribute('position').array, C = coloresPlenos(), nf = P.length / 9;
      const grupos = new Map(); for (let f = 0; f < nf; f++) { const e = estado.etiquetas[f]; let l = grupos.get(e); if (!l) grupos.set(e, l = []); l.push(f); }
      if (grupos.size < 2) { status('Solo hay una pieza: pulsa «+ Nueva pieza» y pinta la zona que quieres separar.'); return false; }
      const total = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position')), centro = total.getCenter(new THREE.Vector3()), tam = total.getSize(new THREE.Vector3()).length();
      partesVista = [];
      let i = 0;
      // Vista previa real: se calcula la separación exacta (piezas cerradas, con su tapa) sin aplicarla.
      // Si no se puede separar, se dice; nunca se enseñan piezas huecas como si fueran el resultado.
      let partes = estado.cachePartes?.version === estado.version ? estado.cachePartes.partes : null;
      if (!partes) {
        // Lo calculado solo vale para la pieza y los colores con los que empezó: si mientras tanto se abrió otra
        // pieza o se cambió algún color, se descarta y se calcula de nuevo con lo que hay ahora.
        let fallo = null;
        try { partes = await separar(est.m, est.etiquetas, est.mat, opcionesCorte()); } catch (err) { fallo = err; }
        if (!estado || estado.herr || estado.raya || estado.cortando) return null;
        if (estado !== est || est.version !== version) return vistaSep.iniciar();
        if (partes) est.cachePartes = { version, partes };
        else { status('No se pudo mostrar la demostración: ' + fallo.message); return false; }
      }
      for (const p of partes) {
        let n = 0; for (const x of p.mallas) n += x.malla.tri.length / 3;
        const pos = new Float32Array(n * 9); let k = 0;
        for (const x of p.mallas) { const P2 = x.malla.pos, T = x.malla.tri; for (let t = 0; t < T.length; t++) { const v = T[t]; pos[k++] = P2[3 * v]; pos[k++] = P2[3 * v + 1]; pos[k++] = P2[3 * v + 2]; } }
        const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gg.computeVertexNormals();
        const malla = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ color: colorDe(p.etiqueta), roughness: .6, metalness: 0, flatShading: true })); malla.raycast = () => {};
        gg.computeBoundingBox(); i++;
        scene.add(malla); partesVista.push({ malla, d: new THREE.Vector3(), propio: true, etiqueta: p.etiqueta });
      }
      distribuir(tam); estado.vista.visible = false; aplicarModo(); aplicarOcultas();
      return true;
    },
    fijar(a) { for (const p of partesVista || []) p.malla.position.copy(p.d).multiplyScalar(a); },
    objetos() { return (partesVista || []).map(p => p.malla); },
    terminar() {
      for (const p of partesVista || []) { quitarMalla(p.malla); scene.remove(p.malla); p.malla.geometry.dispose(); if (p.propio) p.malla.material.dispose(); }
      partesVista = null; if (estado) estado.vista.visible = true; return null;
    }
  };

  // ---------- pincel ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function golpe(e) {
    const r = lienzo.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hs = ray.intersectObject(estado.target, false), oc = estado.ocultas;
    const h = hs.find(x => x.faceIndex != null && !(oc.size && estado.inv[x.faceIndex] >= 0 && oc.has(estado.etiquetas[estado.inv[x.faceIndex]])));
    if (!h || h.faceIndex == null) return null;
    const f = estado.inv[h.faceIndex]; return f >= 0 ? { f, punto: h.point, normal: h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : null } : null;
  }
  // Quitar con un color elegido: solo cambia las caras de ese color (pasan a «Objeto 1»).
  function pincelQuitar(topo, cent, mask, f0, punto, radio, L) {
    const r2 = radio * radio, visto = new Set([f0]), pila = [f0], cambiadas = [];
    while (pila.length) {
      const f = pila.pop();
      if (mask[f] === L) { mask[f] = 0; cambiadas.push(f); }
      for (let k = 0; k < 3; k++) {
        const h = topo.gemela[3 * f + k]; if (h < 0) continue; const F = (h / 3) | 0;
        if (visto.has(F)) continue; visto.add(F);
        const dx = cent[3 * F] - punto[0], dy = cent[3 * F + 1] - punto[1], dz = cent[3 * F + 2] - punto[2];
        if (dx * dx + dy * dy + dz * dz <= r2) pila.push(F);
      }
    }
    return cambiadas;
  }
  const radioPincel = punto => { const px = Number(q('.si-tam input').value) || 30; return window.bisturiPincel?.radioMundo(punto, px) ?? estado.diag * px / 1000; };
  // Modo del pincel: «Trozo» pinta solo lo que toca; «Pieza» pasa entera cada parte suelta que toca
  // (sin corte). En modo «Pieza» la parte suelta más grande (el cuerpo) queda protegida.
  let modoPieza = false, modoFino = false;
  function partesSueltas() {
    if (!estado.comp) estado.comp = componentes(estado.m, estado.topo);
    if (!estado.carasComp) {
      const { id, n } = estado.comp, cuenta = new Uint32Array(n);
      for (let f = 0; f < id.length; f++) cuenta[id[f]]++;
      const caras = Array.from({ length: n }, (_, c) => new Uint32Array(cuenta[c])), k = new Uint32Array(n);
      for (let f = 0; f < id.length; f++) caras[id[f]][k[id[f]]++] = f;
      let mayor = 0; for (let c = 1; c < n; c++) if (cuenta[c] > cuenta[mayor]) mayor = c;
      estado.carasComp = { caras, mayor };
    }
    return estado.carasComp;
  }
  function pintarPieza(g, cambiadas, antes, quitar, L) {
    const et = estado.etiquetas;
    for (const f of cambiadas) et[f] = antes[f];
    const { caras, mayor } = partesSueltas(), id = estado.comp.id, tocadas = new Set([id[g.f]]);
    for (const f of cambiadas) tocadas.add(id[f]);
    tocadas.delete(mayor);
    const nuevo = quitar ? 0 : L, salida = [];
    for (const c of tocadas) for (const f of caras[c]) {
      const e = et[f];
      if (e === nuevo || estado.ocultas.has(e) || (quitar && e !== L)) continue;
      et[f] = nuevo; salida.push(f);
    }
    if (id[g.f] === mayor && !salida.length && !estado.avisoCuerpo) { estado.avisoCuerpo = true; status('Pincel: Pieza no pasa el cuerpo principal entero. Para pintar un trozo del cuerpo, cambia a «Pincel: Trozo».'); }
    return salida;
  }
  function pintar(e) {
    const g = golpe(e); if (!g || !estado.herr) return;
    const radio = radioPincel(g.punto);
    const quitar = estado.herr === 'quitar', L = estado.activa;
    window.bisturiPincel?.mostrar(e, g.punto, radio, g.normal, quitar);
    const antes = estado.ocultas.size || modoPieza ? estado.etiquetas.slice() : null;
    let cambiadas = quitar && L !== null ? pincelQuitar(estado.topo, estado.cent, estado.etiquetas, g.f, g.punto.toArray(), radio, L)
      : pincel(estado.topo, estado.cent, estado.etiquetas, g.f, g.punto.toArray(), radio, quitar ? 0 : L);
    if (modoPieza) cambiadas = pintarPieza(g, cambiadas, antes, quitar, L);
    else if (antes) cambiadas = cambiadas.filter(f => { if (!estado.ocultas.has(antes[f])) return true; estado.etiquetas[f] = antes[f]; return false; });
    if (cambiadas.length) { colorear(cambiadas); estado.cambios = true; estado.version = (estado.version || 0) + 1; }
  }
  // Dos toques seguidos sobre una zona de la pieza elegida la deseleccionan entera: el primer toque
  // se deshace y la zona tocada pasa a la pieza que la rodea.
  let ultimoToque = null;
  function toque(e) {
    const ahora = performance.now();
    if (ultimoToque && ahora - ultimoToque.t < 400 && Math.hypot(e.clientX - ultimoToque.x, e.clientY - ultimoToque.y) < 30) {
      estado.etiquetas.set(ultimoToque.antes); const prev = ultimoToque; ultimoToque = null;
      const g = golpe(e), L = estado.herr === 'agregar' ? estado.activa : null;
      if (g && L !== null && estado.etiquetas[g.f] === L) deseleccionar(g.f, L);
      else { colorear(null); estado.version++; }
      pintarChips(); return;
    }
    const antes = estado.etiquetas.slice();
    // «Pincel: Objeto fino»: un toque pinta todo el objeto fino que sigue desde ahí con el mismo grosor.
    if (modoFino && estado.herr === 'agregar' && estado.activa !== null) {
      const g = golpe(e), zona = g ? finoEn(g.f) : null;
      if (zona) {
        const L = estado.activa, et = estado.etiquetas, cambiadas = [];
        for (const f of zona) if (et[f] !== L && !estado.ocultas.has(et[f])) { et[f] = L; cambiadas.push(f); }
        if (cambiadas.length) { colorear(cambiadas); estado.cambios = true; estado.version = (estado.version || 0) + 1; status(`Objeto fino añadido a «Objeto ${L + 1}» (${zona.length} caras). Dos toques seguidos lo quitan.`); }
        pintarChips(); ultimoToque = { t: ahora, x: e.clientX, y: e.clientY, antes }; return;
      }
      status('Ahí no se encontró un objeto fino (la zona es gruesa o se une a algo de su mismo grosor por todos lados). Pinta con el pincel normal.');
      ultimoToque = { t: ahora, x: e.clientX, y: e.clientY, antes }; return;
    }
    // «Pincel: Trozo»: un toque sin arrastrar marca el relieve completo (una ceja, un botón) hasta su pliegue.
    if (!modoPieza && !modoFino && estado.herr === 'agregar' && estado.activa !== null) {
      const g = golpe(e), zona = g ? relieveEn(g.f) : null;
      if (zona) {
        const L = estado.activa, et = estado.etiquetas, cambiadas = [];
        for (const f of zona) if (et[f] !== L && !estado.ocultas.has(et[f])) { et[f] = L; cambiadas.push(f); }
        if (cambiadas.length) { colorear(cambiadas); estado.cambios = true; estado.version = (estado.version || 0) + 1; status(`Relieve completo añadido a «Objeto ${L + 1}». Dos toques seguidos lo quitan.`); }
        pintarChips(); ultimoToque = { t: ahora, x: e.clientX, y: e.clientY, antes }; return;
      }
    }
    pintar(e); pintarChips();
    ultimoToque = { t: ahora, x: e.clientX, y: e.clientY, antes };
  }
  // Objeto fino: desde la cara tocada se recorren las caras vecinas mientras el grosor (distancia hasta la
  // pared de enfrente) se parezca al del punto tocado. Se para donde el objeto se apoya en algo más grueso
  // (el estetoscopio sobre la chaqueta). Si sale demasiado grande (más del 25 % de la figura), no vale.
  function finoEn(f0) {
    const { m, topo } = estado, nf = m.tri.length / 3;
    if (!estado.grosor) estado.grosor = crearGrosor(m);
    const G = estado.grosor, gem = topo.gemela;
    // Grosor de referencia: la mediana alrededor del punto tocado (un toque en un borde no lo falsea).
    const cerca = [f0], v0 = new Set([f0]);
    for (let i = 0; i < cerca.length && cerca.length < 40; i++) for (let k = 0; k < 3; k++) { const g = gem[3 * cerca[i] + k]; if (g < 0) continue; const F = (g / 3) | 0; if (!v0.has(F)) { v0.add(F); cerca.push(F); } }
    const gs = cerca.map(f => G.grosorDe(f)).sort((a, b) => a - b), t0 = gs[gs.length >> 1];
    if (globalThis.__dbgV) console.log('fino t0/diag', (t0 / G.diag).toFixed(4));
    if (!(t0 > 0) || t0 >= G.maxD * .99 || t0 > (globalThis.__finoMax || .06) * G.diag) return null; // zona gruesa (una pierna, el cuerpo): no es un objeto fino
    const lo = t0 * .55, hi = t0 * 1.7, visto = new Uint8Array(nf), zona = [f0]; visto[f0] = 1;
    for (let i = 0; i < zona.length; i++) {
      const f = zona[i];
      for (let k = 0; k < 3; k++) {
        const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (visto[F]) continue; visto[F] = 1;
        const t = G.grosorDe(F); if (t < lo || t > hi) continue;
        zona.push(F); if (zona.length > nf * .25) return null;
      }
    }
    // Huecos pequeños dentro (caras sueltas con un grosor raro, rodeadas por el objeto): se incluyen.
    const dentro = new Set(zona);
    for (const f of zona) for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (dentro.has(F)) continue; let n = 0; for (let j = 0; j < 3; j++) { const h = gem[3 * F + j]; if (h >= 0 && dentro.has((h / 3) | 0)) n++; } if (n >= 2) { dentro.add(F); zona.push(F); } }
    return zona.length >= 20 ? zona : null;
  }
  // Relieve: caras unidas alrededor de la cara tocada, hasta un pliegue marcado (más de 28°) o un valle
  // (la superficie se dobla hacia arriba, como en la base de una ceja). Solo vale si queda cerrado y es
  // pequeño (menos del 6 % de la superficie); si no, el toque pinta normal.
  function relieveEn(f0) {
    const { m, topo } = estado, P = m.pos, T = m.tri, nf = T.length / 3;
    if (!estado.normalCara) {
      const N = new Float32Array(nf * 3), A = new Float32Array(nf); let tot = 0;
      for (let f = 0; f < nf; f++) {
        const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
        const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
        N[3 * f] = nx / l; N[3 * f + 1] = ny / l; N[3 * f + 2] = nz / l; A[f] = l / 2; tot += l / 2;
      }
      estado.normalCara = N; estado.areaCara = A; estado.areaTotal = tot;
    }
    const N = estado.normalCara, A = estado.areaCara, lim = estado.areaTotal * .06, cosLim = Math.cos(28 * Math.PI / 180), cosValle = Math.cos(4 * Math.PI / 180);
    const visto = new Uint8Array(nf), zona = [f0]; visto[f0] = 1; let area = A[f0];
    for (let i = 0; i < zona.length; i++) {
      const f = zona[i];
      for (let k = 0; k < 3; k++) {
        const g = topo.gemela[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0;
        if (visto[F]) continue;
        const co = N[3 * f] * N[3 * F] + N[3 * f + 1] * N[3 * F + 1] + N[3 * f + 2] * N[3 * F + 2];
        if (co < cosLim) continue; // pliegue marcado: borde del relieve
        // valle (la superficie se dobla hacia arriba, como la base de una ceja): también es borde
        if (co < cosValle) { const C = estado.cent; if ((C[3 * F] - C[3 * f]) * N[3 * f] + (C[3 * F + 1] - C[3 * f + 1]) * N[3 * f + 1] + (C[3 * F + 2] - C[3 * f + 2]) * N[3 * f + 2] > 0) continue; }
        visto[F] = 1; zona.push(F); area += A[F];
        if (area > lim) return null;
      }
    }
    return zona.length >= 20 ? zona : null;
  }
  function deseleccionar(f0, L) {
    const et = estado.etiquetas, gem = estado.topo.gemela, zona = [f0], visto = new Uint8Array(et.length); visto[f0] = 1;
    const vecinos = new Map();
    for (let i = 0; i < zona.length; i++) {
      const f = zona[i];
      for (let k = 0; k < 3; k++) {
        const h = gem[3 * f + k]; if (h < 0) continue; const F = (h / 3) | 0;
        if (et[F] === L) { if (!visto[F]) { visto[F] = 1; zona.push(F); } }
        else vecinos.set(et[F], (vecinos.get(et[F]) || 0) + 1);
      }
    }
    let destino = [...vecinos].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (destino === undefined) { const c = new Map(); for (const x of et) if (x !== L) c.set(x, (c.get(x) || 0) + 1); destino = [...c].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0; }
    for (const f of zona) et[f] = destino;
    colorear(null); estado.version++; estado.cambios = true;
    status(`Zona quitada de «Objeto ${L + 1}».`);
  }
  // Con una pieza elegida: un dedo (o el botón izquierdo) pinta; dos dedos (o el botón derecho)
  // giran y acercan la vista. Así se puede girar la pieza sin dejar de editar.
  let trazo = null, original = null; const dedos = new Set();
  function modoPintar(on) {
    if (on && !original) {
      original = { L: orbit.mouseButtons.LEFT, R: orbit.mouseButtons.RIGHT, U: orbit.touches.ONE, D: orbit.touches.TWO };
      orbit.mouseButtons.LEFT = null; orbit.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
      orbit.touches.ONE = null; orbit.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
    } else if (!on && original) {
      orbit.mouseButtons.LEFT = original.L; orbit.mouseButtons.RIGHT = original.R; orbit.touches.ONE = original.U; orbit.touches.TWO = original.D; original = null;
    }
  }
  const pintando = () => !!estado?.herr && !estado.ocupado && !ctx.enVista;
  // El trazo empieza al mover un poco el dedo: si en ese momento llega un segundo dedo, es un giro y no se pinta.
  let espera = null;
  caja.addEventListener('pointerdown', e => {
    if (e.target === lienzo) dedos.add(e.pointerId);
    if (!pintando() || e.target !== lienzo) return;
    if (dedos.size > 1) { trazo = null; espera = null; return; } // segundo dedo: la vista gira
    if (e.button !== 0) return;
    espera = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), e };
  }, { capture: true });
  // Pincel encendido sin pulsar (ratón o lápiz): se ve el área que marcará.
  const vistaPincel = e => {
    if (!estado || !pintando() || e.pointerType === 'touch' || e.buttons || trazo != null || e.target !== lienzo) return;
    const g = golpe(e);
    if (g) window.bisturiPincel?.mostrar(e, g.punto, radioPincel(g.punto), g.normal, estado.herr === 'quitar');
    else window.bisturiPincel?.ocultar();
  };
  lienzo.addEventListener('pointerleave', () => { if (trazo == null) window.bisturiPincel?.ocultar(); });
  caja.addEventListener('pointermove', e => {
    vistaPincel(e);
    if (!estado || dedos.size > 1) return;
    if (espera && espera.id === e.pointerId && (performance.now() - espera.t > 90 || Math.hypot(e.clientX - espera.x, e.clientY - espera.y) > 8)) { trazo = espera.id; pintar(espera.e); espera = null; }
    if (trazo === e.pointerId && !estado.ocupado) pintar(e);
  }, { capture: true });
  const fin = e => {
    dedos.delete(e.pointerId);
    if (e.pointerType === 'touch') window.bisturiPincel?.ocultar(900);
    if (espera && espera.id === e.pointerId) { espera = null; if (pintando()) { toque(e); registrar('lo pintado'); } return; } // un toque pinta; dos toques seguidos deseleccionan
    if (trazo !== e.pointerId) return; trazo = null;
    if (estado) { registrar('lo pintado'); pintarChips(); }
  };
  caja.addEventListener('pointerup', fin, { capture: true });
  caja.addEventListener('pointercancel', fin, { capture: true });

  // Con el pincel apagado, dos toques sobre el modelo (o sobre una pieza de la demostración) eligen ese color.
  let toqueIni = null, toqueAnt = null;
  function etiquetaEn(e) {
    if (ctx.enVista && partesVista) {
      const r = lienzo.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hits = []; for (const p of partesVista) { if (!p.malla.visible) continue; p.malla.updateMatrixWorld(true); const h = []; THREE.Mesh.prototype.raycast.call(p.malla, ray, h); for (const x of h) hits.push({ d: x.distance, p }); }
      hits.sort((a, b) => a.d - b.d); return hits.length ? hits[0].p.etiqueta : null;
    }
    const g = golpe(e); return g ? estado.etiquetas[g.f] : null;
  }
  caja.addEventListener('pointerdown', e => {
    if (!estado || estado.cortando || estado.raya || pintando() || e.target !== lienzo || dedos.size > 1 || e.button !== 0 || ia?.capturaClics?.()) { toqueIni = null; return; }
    toqueIni = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
  }, { capture: true });
  caja.addEventListener('pointerup', e => {
    const ini = toqueIni; toqueIni = null;
    if (!estado || !ini || ini.id !== e.pointerId || pintando() || window.bisturiMedir?.activo) return;
    if (e.timeStamp - ini.t > 300 || Math.hypot(e.clientX - ini.x, e.clientY - ini.y) > 8) { toqueAnt = null; return; }
    if (estado.uniendo) {
      // Modo «Unir»: un toque marca la pieza; dos toques seguidos la desmarcan.
      const ant = toqueAnt, doble = !!ant && e.timeStamp - ant.t < 400 && Math.hypot(e.clientX - ant.x, e.clientY - ant.y) < 30;
      toqueAnt = doble ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp };
      const L = etiquetaEn(e); if (L != null) elegir(L, doble);
      return;
    }
    const ant = toqueAnt; toqueAnt = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    if (!ant || e.timeStamp - ant.t > 400 || Math.hypot(e.clientX - ant.x, e.clientY - ant.y) > 30) return;
    toqueAnt = null;
    const L = etiquetaEn(e); if (L == null) return;
    elegir(L);
  }, { capture: true });

  // ---------- colores de textura (sombras y brillos de la imagen) ----------
  function suavizarClaves(claves, topo, pasadas = 4) {
    const gem = topo.gemela, nf = claves.length;
    for (let it = 0; it < pasadas; it++) {
      let cambios = 0; const prev = claves.slice();
      for (let f = 0; f < nf; f++) {
        const v = [];
        for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g >= 0) v.push(prev[(g / 3) | 0]); }
        if (v.length === 3 && v[0] !== prev[f] && (v[0] === v[1] || v[0] === v[2])) { claves[f] = v[0]; cambios++; }
        else if (v.length === 3 && v[1] !== prev[f] && v[1] === v[2]) { claves[f] = v[1]; cambios++; }
      }
      if (!cambios) break;
    }
  }
  function limpiarManchas(claves, topo, m, centros) {
    const fijo = new Uint8Array(claves.length);
    const gem = topo.gemela, nf = claves.length, P = m.pos, T = m.tri, area = new Float64Array(nf); let total = 0;
    for (let f = 0; f < nf; f++) {
      const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      area[f] = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; total += area[f];
    }
    const reg = new Int32Array(nf).fill(-1), regiones = [];
    for (let s = 0; s < nf; s++) {
      if (reg[s] >= 0) continue;
      const id = regiones.length, caras = [s]; reg[s] = id; let A = 0;
      for (let i = 0; i < caras.length; i++) { const f = caras[i]; A += area[f]; for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (reg[F] < 0 && claves[F] === claves[f]) { reg[F] = id; caras.push(F); } } }
      regiones.push({ caras, A, clave: claves[s] });
    }
    const contraste = (a, b) => { const x = centros[a % 4096], y = centros[b % 4096]; return x && y ? Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) : 0; };
    regiones.sort((a, b) => a.A - b.A);
    for (const r of regiones) {
      if (r.A >= total * .01) break;
      const cuenta = new Map();
      for (const f of r.caras) for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const c = claves[(g / 3) | 0]; if (c !== claves[f]) cuenta.set(c, (cuenta.get(c) || 0) + 1); }
      let d = null, n = 0; for (const [c, k] of cuenta) if (k > n) { n = k; d = c; }
      if (d === null) continue;
      if (r.A >= total * .001 && contraste(claves[r.caras[0]], d) >= 40) { for (const f of r.caras) fijo[f] = 1; continue; } // detalle de otro color: se queda
      for (const f of r.caras) claves[f] = d;
    }
    return fijo;
  }
  // ---------- otras piezas: se ven tenues y se pueden tocar para cambiar de pieza ----------
  const tenues = new Map(); // material -> {transparent, opacity, depthWrite}
  function atenuar(target) {
    quitarTenue();
    for (const m of ctx.meshes) {
      if (m === target || !m.visible) continue;
      for (const mat of [].concat(m.material)) {
        if (!mat || tenues.has(mat)) continue;
        tenues.set(mat, { transparent: mat.transparent, opacity: mat.opacity, depthWrite: mat.depthWrite });
        mat.transparent = true; mat.opacity = .5; mat.depthWrite = true; mat.needsUpdate = true;
      }
    }
    window.bisturiRedibujar?.();
  }
  function quitarTenue() {
    for (const [mat, v] of tenues) { Object.assign(mat, v); mat.needsUpdate = true; }
    tenues.clear(); window.bisturiRedibujar?.();
  }
  let eligiendo = false, cambioPend = null, toqueOtra = null;
  // la pieza visible tocada (si es otra y está por delante de la que se está separando)
  function piezaTocada(e) {
    const r = lienzo.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const lista = ctx.meshes.filter(x => x.visible && !x.userData.bisturiAlignmentPin);
    const h = ray.intersectObjects(lista, false)[0]; if (!h) return null;
    if (estado) { const t = ray.intersectObject(estado.target, false)[0]; if (t && t.distance <= h.distance + 1e-6) return null; }
    return h.object;
  }
  function cambiarA(m) {
    eligiendo = false; cambioPend = null;
    if (estado) salir();
    ctx.seleccionar?.(m); iniciar();
  }
  caja.addEventListener('pointerdown', e => {
    toqueOtra = (eligiendo || (estado && !estado.cortando && !ctx.enVista)) && e.target === lienzo && e.button === 0 && dedos.size <= 1 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
  }, { capture: true });
  caja.addEventListener('pointerup', e => {
    const ini = toqueOtra; toqueOtra = null;
    if (window.bisturiMedir?.activo) return;
    if (!ini || ini.id !== e.pointerId || e.timeStamp - ini.t > 350 || Math.hypot(e.clientX - ini.x, e.clientY - ini.y) > 8) return;
    if (!eligiendo && (!estado || ctx.enVista)) return;
    const m = piezaTocada(e); if (!m) return;
    if (eligiendo) { cambiarA(m); return; }
    if (estado.cambios && !(cambioPend && cambioPend.m === m && e.timeStamp - cambioPend.t < 2500)) {
      cambioPend = { m, t: e.timeStamp };
      status(`Toca otra vez «${m.name}» para separar esa pieza (se pierde lo que pintaste en esta).`); return;
    }
    cambiarA(m);
  }, { capture: true });

  // ---------- ciclo ----------
  // ---- partes por la forma en un trabajador (para no congelar la pantalla) ----
  let turnoForma = 0, buscandoForma = false, trabajadorForma = null, idForma = 0;
  function buscarForma(m, topo) {
    buscandoForma = true;
    const fin = r => { buscandoForma = false; return r; };
    try {
      trabajadorForma ??= new Worker(new URL(import.meta.url), { type: 'module' });
      const id = ++idForma, pos = Float32Array.from(m.pos), tri = Uint32Array.from(m.tri), gemela = Int32Array.from(topo.gemela);
      return new Promise(res => {
        const w = trabajadorForma, al = ({ data }) => { if (data.id !== id) return; w.removeEventListener('message', al);
          // (memoria: el trabajador se cierra al terminar, así el navegador recupera enseguida todo lo que usó)
          if (trabajadorForma === w) trabajadorForma = null; w.terminate(); res(data.error ? null : data); };
        w.addEventListener('message', al);
        w.onerror = () => { if (trabajadorForma === w) trabajadorForma = null; w.terminate(); try { res(partesPorForma(m, topo)); } catch { res(null); } };
        w.postMessage({ tipo: 'partesForma', id, pos, tri, gemela }, [pos.buffer, tri.buffer, gemela.buffer]);
      }).then(fin);
    } catch (e) { try { return Promise.resolve(fin(partesPorForma(m, topo))); } catch { return Promise.resolve(fin(null)); } }
  }
  function iniciar(objetivo = null, her = null) {
    if (estado && !her) { salir(); return; }
    if (turnoForma && !her && buscandoForma) { turnoForma++; buscandoForma = false; trabajadorForma?.terminate(); trabajadorForma = null; ctx.espera?.(false); $('hInteligente')?.classList.remove('activo'); status('Separación inteligente cancelada.'); return; }
    if ((ctx.ocupadoSinVista || ctx.busy)()) return status('Vuelve a la vista ensamblada para usar la Separación inteligente.');
    if (eligiendo) { eligiendo = false; $('hInteligente')?.classList.remove('activo'); status('Separación inteligente cancelada.'); return; }
    const visibles = ctx.meshes.filter(x => x.visible && !x.userData.bisturiAlignmentPin);
    const target = objetivo || (ctx.selected && ctx.meshes.includes(ctx.selected) && ctx.selected.visible ? ctx.selected : visibles.length === 1 ? visibles[0] : null);
    if (!target) {
      if (visibles.length > 1) { eligiendo = true; $('hInteligente')?.classList.add('activo'); return status('Separación inteligente: toca sobre el modelo la pieza que quieres separar.'); }
      return status(ctx.meshes.length ? 'Selecciona la pieza que quieres separar.' : 'Abre un modelo para usar la Separación inteligente.');
    }
    if (!her) window.dispatchEvent(new CustomEvent('cajon-abierto', { detail: null }));
    target.updateWorldMatrix(true, false);
    if (!her) { const c = new THREE.Box3().setFromObject(target).getSize(new THREE.Vector3()), mayor = Math.max(c.x, c.y, c.z), todo = new THREE.Box3(); for (const x of ctx.meshes) todo.expandByObject(x); const t = todo.getSize(new THREE.Vector3());
      if (mayor > 0 && (mayor < 5 || Math.max(t.x, t.y, t.z) < MINIMO_MM)) { ctx.figuraPequena?.(mayor); return; } }
    const sopa = ctx.soupInFrame(target, target.matrixWorld), s = soldar(sopa, 1e-6); let m = orientar(s.malla).malla, topo = topologia(m);
    // Las paredes de una cavidad y los rellenos sueltos de dentro no se ven ni son piezas: no entran en la propuesta y lo de dentro sale macizo.
    const fuera_I = sinInterior(m, topo); if (fuera_I) { m = extraer(m.pos, m.tri, fuera_I.caras); m.dentro = fuera_I.dentro; topo = topologia(m); s.origen = Int32Array.from(fuera_I.caras, f => s.origen[f]); }
    const nT = sopa.length / 9, inv = new Int32Array(nT).fill(-1); s.origen.forEach((o, i) => { inv[o] = i; });
    const mats0 = ctx.faceMaterials(target.geometry), nf = m.tri.length / 3, mat = new Int16Array(nf);
    for (let f = 0; f < nf; f++) mat[f] = mats0[s.origen[f]] ?? 0;
    const b0 = new THREE.Box3().setFromBufferAttribute(new THREE.BufferAttribute(m.pos, 3));
    if (her) {
      // Sigue una separación anterior (después de cortar o de «Separar este»): se conservan los colores.
      const cent = centroides(m);
      estado = { version: 0, cachePartes: null, prof: new Map(her.prof), marcadas: null, ocultas: new Set(her.ocultas), target, m, topo, cent, inv, mat, etiquetas: null, total: her.total, activa: null, diag: b0.getSize(new THREE.Vector3()).length(), geo: target.geometry };
      estado.etiquetas = transferir(her, m, cent); estado.paleta = her.paleta ? her.paleta.slice() : null; paletaActual = estado.paleta;
      estado.conocidas = new Set(ctx.meshes);
      if (her.hist && her.geo && her.geo === target.geometry && her.hist.base.length === nf) { estado.hist = her.hist; estado.cambios = her.hist.meta.cambios; }
      else iniciarHistorial(her.hist);
      target.visible = false; ctx.onActivo?.(true); atenuar(target);
      botones().forEach(x => x.disabled = false);
      crearVista(); aplicarModo(); pintarChips(); ctx.registrarVista(vistaSep);
      barra.hidden = false; $('hInteligente')?.classList.add('activo');
      return;
    }
    const claves0 = ctx.faceColorKeys(target.geometry, target), claves = new Int32Array(nf);
    for (let f = 0; f < nf; f++) claves[f] = claves0[s.origen[f]];
    // Las caras que dejó un corte (paredes del hueco de una cuña o del bisturí) no son parte del dibujo:
    // toman el color de la pieza que las rodea, para que el corte no cambie la propuesta.
    const listaMat = [].concat(target.material), esTapa = f => !!listaMat[mat[f]]?.userData?.bisturiTapa;
    let pend = []; for (let f = 0; f < nf; f++) if (esTapa(f)) pend.push(f);
    if (pend.length && pend.length < nf) {
      const hecha = new Uint8Array(nf); for (let f = 0; f < nf; f++) hecha[f] = esTapa(f) ? 0 : 1;
      while (pend.length) {
        const sig = [], nuevas = [];
        for (const f of pend) {
          let k = null; for (let j = 0; j < 3 && k === null; j++) { const h = topo.gemela[3 * f + j]; if (h >= 0 && hecha[(h / 3) | 0]) k = claves[(h / 3) | 0]; }
          if (k !== null) nuevas.push([f, k]); else sig.push(f);
        }
        if (!nuevas.length) break;
        for (const [f, k] of nuevas) { claves[f] = k; hecha[f] = 1; }
        pend = sig;
      }
    }
    // Colores de una textura: se limpian las manchitas de luz y sombra (solo con textura; los colores
    // pintados en el modelo se usan tal cual).
    let fijo = null; const conTextura = !!claves0.centros;
    if (conTextura) { suavizarClaves(claves, topo); fijo = limpiarManchas(claves, topo, m, claves0.centros); }
    const p = proponer(m, topo, claves, conTextura ? { maxPiezas: 16, minima: .01, fijo } : {});
    // Un solo color (por ejemplo, un STL): las piezas se buscan por la forma, en segundo plano.
    if (!conTextura && p.total <= 1 && nf >= 3000) {
      const turno = ++turnoForma; $('hInteligente')?.classList.add('activo');
      status('Un solo color: buscando las partes por la forma (pliegues, piel lisa, pelo y tejidos)…'); ctx.espera?.(true, 'Buscando partes por la forma…');
      buscarForma(m, topo).then(r => {
        ctx.espera?.(false); if (turno !== turnoForma || estado) return;
        if (!ctx.meshes.includes(target)) { $('hInteligente')?.classList.remove('activo'); return; }
        montar(r && r.total > 1 ? { etiquetas: r.etiquetas, total: r.total, pequenas: null, niveles: r.niveles } : p, !!(r && r.total > 1));
      });
      return;
    }
    montar(p, false);
    function montar(p, porForma) {
      if (conTextura) suavizarClaves(p.etiquetas, topo, 20);
      const b = new THREE.Box3().setFromBufferAttribute(new THREE.BufferAttribute(m.pos, 3));
      estado = { version: 0, cachePartes: null, prof: new Map(), marcadas: null, ocultas: new Set(), target, m, topo, cent: centroides(m), inv, mat, etiquetas: p.etiquetas, total: Math.max(p.total, 1), activa: p.total > 1 ? null : 0, diag: b.getSize(new THREE.Vector3()).length(), geo: target.geometry };
      estado.conocidas = new Set(ctx.meshes); guardados.clear();
      if (p.niveles) { const nf = m.tri.length / 3, P = m.pos, T = m.tri, area = new Float32Array(nf); for (let f = 0; f < nf; f++) { const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; area[f] = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; }
        estado.niveles = { ...p.niveles, area, propuesta: p.etiquetas.slice(), totalPropuesta: p.total }; estado.nivel = p.niveles.base; }
      estado.pequenas = p.pequenas ?? null; estado.paleta = paletaActual = asignarColores(estado.etiquetas, estado.total, topo, estado.cent); iniciarHistorial();
      target.visible = false; ctx.onActivo?.(true); atenuar(target);
      botones().forEach(x => x.disabled = false);
      crearVista(); aplicarModo(); pintarChips(); ctx.registrarVista(vistaSep);
      barra.hidden = false; $('hInteligente')?.classList.add('activo');
      if (p.total > 1) { status(`Se proponen ${p.total} piezas (${porForma ? 'por la forma: pliegues y zonas lisas o rugosas' : 'por colores y partes sueltas'}). Toca «Demostración» (abajo, en la barra de vistas) para verlas separadas; toca una pieza para pintarla; luego «Separar».`); vistaSep.texto = `Se proponen ${p.total} piezas (por colores y partes sueltas). Toca «Demostración» (abajo, en la barra de vistas) para verlas separadas; para corregir, toca una pieza y pinta; luego «Separar».`; ctx.abrirVista().then(() => { vistaSep.texto = TEXTO_VISTA; }); }
      else status('No se encontraron colores ni partes sueltas. Pulsa «+ Nueva pieza» y pinta la zona que quieres separar; luego «Separar».');
    }
  }
  function salir() {
    if (!estado) return;
    ctx.soltarVista(vistaSep);
    const { vista, target } = estado;
    quitarMalla(vista); scene.remove(vista); vista.geometry.dispose(); vista.material.dispose();
    if (ctx.meshes.includes(target)) target.visible = true;
    quitarTenue();
    if (estado.cortando) { ocultarReal(false); if (ctx.meshes.includes(target)) target.visible = true; }
    barra.classList.remove('si-cortando');
    estado = null; paletaActual = null; trazo = null; orbit.enabled = true; modoPintar(false); window.bisturiPincel?.ocultar(); menuSep.hidden = true;
    barra.hidden = true; barraProf.hidden = true; $('hInteligente')?.classList.remove('activo'); ctx.onActivo?.(false);
  }
  async function ejecutar(modo = 'todo') {
    if (!estado || estado.ocupado) return;
    if (estado.cortando) salirCorte();
    if (ctx.enVista) ctx.cerrarVista(false);
    const usadas = new Set(estado.etiquetas);
    if (usadas.size < 2) return status('Solo hay una pieza: pulsa «+ Nueva pieza» y pinta la zona que quieres separar.');
    if (modo === 'este') return separarEste();
    if (!ctx.meshes.includes(estado.target) || estado.target.geometry !== estado.geo) { salir(); return status('La pieza cambió; vuelve a pulsar «Separación inteligente».'); }
    const est = estado, version = est.version;
    estado.ocupado = true; botones().forEach(x => x.disabled = true);
    // Reloj de arena mientras dura el corte (se deja pintar un fotograma antes del cálculo).
    window.bisturiEspera?.(true, 'Separando piezas…'); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
    try {
      const partes = est.cachePartes?.version === version ? est.cachePartes.partes : await separar(est.m, est.etiquetas, est.mat, { ...opcionesCorte(), progreso: t => { if (estado === est) status(t); } });
      if (estado !== est) return; // se cerró o se cambió de pieza mientras se calculaba: no se aplica nada
      partes.sort((a, b) => a.etiqueta - b.etiqueta);
      const target = estado.target; salir();
      // Cada pieza se llama como su color en la barra («Objeto 3» es el color 3), también si antes se separó alguna con «Separar este».
      ctx.aplicar(target, partes, i => `Objeto ${partes[i].etiqueta + 1}`);
      status(`Separación hecha: ${partes.length} pieza(s), con el nombre de su color («Objeto …»). Toca el nombre de una pieza en la lista para cambiarlo.` + (separar.encajes ? ` Encajes puestos: ${separar.encajes.puestos}.` : '') + (separar.notas?.length ? ' ' + separar.notas.join('; ') + '.' : '') + (separar.avisos?.length ? ' Atención: ' + separar.avisos.join('; ') + '.' : ''));
    } catch (err) {
      console.error(err); if (estado && estado !== est) return;
      if (estado) { estado.ocupado = false; botones().forEach(x => x.disabled = false); pintarChips(); }
      status('No se pudo separar: ' + err.message + (/cerrado/.test(err.message) ? ' Usa «Reparar malla» y vuelve a intentarlo.' : ''));
      if (/cerrado/.test(err.message) && estado) { const t = estado.target; salir(); ctx.revisar?.([t]); }
    } finally { window.bisturiEspera?.(false); }
  }
  // «Separar este»: solo el objeto elegido sale como pieza; el resto sigue en la Separación con sus colores.
  async function separarEste() {
    const A = estado.activa; if (A === null || A < 0) return status('Toca primero el objeto que quieres separar.');
    const cuenta = new Map(); for (const e of estado.etiquetas) if (e !== A) cuenta.set(e, (cuenta.get(e) || 0) + 1);
    if (!cuenta.size) return status('Ese objeto es toda la pieza: no hay nada que separar.');
    const base = [...cuenta].sort((a, b) => b[1] - a[1])[0][0];
    if (!ctx.meshes.includes(estado.target) || estado.target.geometry !== estado.geo) { salir(); return status('La pieza cambió; vuelve a pulsar «Separación inteligente».'); }
    const est = estado; estado.ocupado = true; botones().forEach(x => x.disabled = true);
    window.bisturiEspera?.(true, `Separando «Objeto ${A + 1}»…`); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
    try {
      const et2 = Int32Array.from(estado.etiquetas, e => e === A ? A : base);
      const partes = await separar(est.m, et2, est.mat, { ...opcionesCorte(), progreso: t => { if (estado === est) status(t); } });
      if (estado !== est) return;
      partes.sort((a, b) => a.etiqueta - b.etiqueta);
      const target = estado.target, nombre = target.name, her = { ...herenciaDe(), geo: null, quitar: A, base };
      guardados.set(target, herenciaDe());
      const antes = new Set(ctx.meshes);
      cambiandoObjetivo = true;
      try {
        salir();
        ctx.aplicar(target, partes, i => partes[i].etiqueta === A ? `Objeto ${A + 1}` : nombre);
        const nuevas = ctx.meshes.filter(m => !antes.has(m)), resto = nuevas.find(m => m.name === nombre);
        if (resto) iniciar(resto, her);
      } finally { cambiandoObjetivo = false; }
      status(`«Objeto ${A + 1}» separado: ya es una pieza (puedes moverla, cortarla u ocultarla). Sigue con el resto o pulsa «Separar».`);
    } catch (err) {
      console.error(err); if (estado && estado !== est) return;
      if (estado) { estado.ocupado = false; botones().forEach(x => x.disabled = false); pintarChips(); }
      status('No se pudo separar: ' + err.message + (/cerrado/.test(err.message) ? ' Usa «Reparar malla» y vuelve a intentarlo.' : ''));
    } finally { window.bisturiEspera?.(false); }
  }
  // El análisis de la pieza tarda en mallas grandes: primero se pinta el reloj de arena.
  $('hInteligente')?.addEventListener('click', () => {
    if (estado || eligiendo) return iniciar();
    window.bisturiEspera?.(true, 'Analizando la pieza…');
    requestAnimationFrame(() => setTimeout(() => { try { iniciar(); } finally { window.bisturiEspera?.(false); } }, 30));
  });
  window.addEventListener('cajon-abierto', e => { if (e.detail && !(estado?.cortando && /^bisturi/.test(e.detail))) salir(); });
  // «Medir» antes del corte: la pieza tocada es el color (Objeto n) bajo el dedo; su caja se calcula con sus caras.
  function medirEn(e) {
    if (!estado || (ctx.enVista && partesVista)) return null;
    const r = lienzo.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const oc = estado.ocultas, hs = ray.intersectObject(estado.target, false);
    const h = hs.find(x => x.faceIndex != null && estado.inv[x.faceIndex] >= 0 && !(oc.size && oc.has(estado.etiquetas?.[estado.inv[x.faceIndex]])));
    if (!h) return null;
    const L = estado.etiquetas ? estado.etiquetas[estado.inv[h.faceIndex]] : 0, E = estado.etiquetas, P = estado.m.pos, T = estado.m.tri;
    const caja = new THREE.Box3(), v = new THREE.Vector3(); estado.target.updateMatrixWorld(true);
    for (let f = 0, nf = T.length / 3; f < nf; f++) if (!E || E[f] === L) for (let k = 0; k < 3; k++) { const i = 3 * T[3 * f + k]; caja.expandByPoint(v.set(P[i], P[i + 1], P[i + 2])); }
    caja.applyMatrix4(estado.target.matrixWorld);
    return { hit: h, objeto: estado.target, caja, nombre: `Objeto ${L + 1}` };
  }
  function apagarPincel() { if (estado?.herr) herramienta(estado.herr); }
  // ---------- Ayudas con IA (opcional, ia-pintar.js): se cargan aparte; si fallan, lo demás sigue igual ----------
  // Pinta unas caras con el color L (pincel inteligente); con «valores», devuelve cada cara a su color anterior.
  function pintarCarasIA(caras, L, valores = null) {
    if (!estado || estado.ocupado) return [];
    const et = estado.etiquetas, cambiadas = [];
    if (valores) caras.forEach((f, i) => { if (f < et.length && et[f] !== valores[i]) { et[f] = valores[i]; cambiadas.push(f); } });
    else { if (L == null || L < 0 || L >= estado.total) return []; for (const f of caras) if (f < et.length && et[f] !== L && !estado.ocultas.has(et[f])) { et[f] = L; cambiadas.push(f); } }
    if (cambiadas.length) { colorear(cambiadas); estado.cambios = true; estado.version = (estado.version || 0) + 1; registrar('lo pintado con IA'); }
    pintarChips(); return cambiadas;
  }
  let ia = null;
  import('./ia-pintar.js?v=20261229a').then(mod => {
    ia = mod.montarAyudasIA({ THREE, scene, renderer, camera, status, ctx, barra, panel: paneles.ia, cerrarPanel: cerrarPaneles, lienzo, caja, getEstado: () => estado, pintarCaras: pintarCarasIA, plieguesDe, apagarPincel });
  }).catch(err => { console.warn('Ayudas con IA no disponibles:', err); document.querySelectorAll('[data-si-panel="ia"]').forEach(b => { b.style.display = 'none'; }); });
  const api = { medirEn, apagarPincel, iniciar, salir, get activo() { return !!estado; }, get cortando() { return !!estado?.cortando; }, get estado() { return estado; }, separarAhora: ejecutar, separarEste, deshacer, rehacer, entrarCorte, salirCorte };
  window.bisturiInteligente = api;
  return api;
}

// ===================== Colores de la textura =====================
// Colores de la textura (imagen pegada sobre el modelo) para la Separación inteligente.
// Los modelos hechos con IA o escaneados guardan el color en una imagen, no en el modelo:
// aquí se mira el color de la imagen en cada cara y se agrupa en unos pocos colores principales
// (piel, camisa, pantalón, zapatos, pelo…). La luz y las sombras pintadas en la imagen pesan menos
// que el tono, para que una camisa en sombra siga siendo la misma camisa.

const LADO = 1024; // la imagen se lee reducida: sobra para distinguir zonas de color
const cache = new WeakMap();

function pixeles(tex) {
  const img = tex?.image; if (!img) return null;
  if (cache.has(img)) return cache.get(img);
  const w0 = img.width || img.videoWidth, h0 = img.height || img.videoHeight; if (!w0 || !h0) return null;
  const k = Math.min(1, LADO / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
  let datos = null;
  try {
    const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
    datos = { d: g.getImageData(0, 0, w, h).data, w, h };
  } catch (e) { console.warn('No se pudo leer la textura', e); }
  cache.set(img, datos); return datos;
}

// sRGB (0..255) → Lab
function lab(r, g, b) {
  const f = c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
  const R = f(r), G = f(g), B = f(b);
  let x = (R * .4124 + G * .3576 + B * .1805) / .95047, y = R * .2126 + G * .7152 + B * .0722, z = (R * .0193 + G * .1192 + B * .9505) / 1.08883;
  const t = v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116;
  x = t(x); y = t(y); z = t(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const PESO_L = .45; // la claridad cuenta menos que el tono (sombras pintadas)
const dist2 = (a, b) => (PESO_L * (a[0] - b[0])) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

// Devuelve una clave de color por cara (Int32Array) o null si el modelo no tiene textura de color.
const aSRGB = c => 255 * (c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055);
const aLineal = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
const frac = x => x - Math.floor(x);

// Pasa el color de la textura a cada vértice (en espacio lineal, como lo espera Three.js).
// Así el modelo conserva sus colores aunque después se simplifique y pierda la imagen.
export function hornearTextura(geometry, material) {
  const uv = geometry.getAttribute('uv'), mat = Array.isArray(material) ? material[0] : material, tex = mat?.map, px = pixeles(tex);
  if (!uv || !px) return null;
  const n = uv.count, col = new Float32Array(n * 3), k = mat.color ? [mat.color.r, mat.color.g, mat.color.b] : [1, 1, 1];
  for (let i = 0; i < n; i++) {
    let U = frac(uv.getX(i)), V = frac(uv.getY(i)); if (tex.flipY) V = 1 - V;
    const x = Math.min(px.w - 1, (U * px.w) | 0), y = Math.min(px.h - 1, (V * px.h) | 0), o = 4 * (y * px.w + x);
    col[3 * i] = aLineal(px.d[o]) * k[0]; col[3 * i + 1] = aLineal(px.d[o + 1]) * k[1]; col[3 * i + 2] = aLineal(px.d[o + 2]) * k[2];
  }
  return col;
}

// Devuelve una clave de color por cara (Int32Array) agrupando los colores de la textura o, si no hay,
// los colores por vértice. null si el modelo no tiene ninguno de los dos.
export function clavesTextura(geometry, material, mats) {
  const uv = geometry.getAttribute('uv'), vc = geometry.getAttribute('color');
  const lista = Array.isArray(material) ? material : [material];
  const conImagen = !!uv && lista.some(m => m?.map?.image);
  if (!conImagen && !vc) return null;
  const idx = geometry.getIndex(), nf = mats.length, colores = new Float32Array(nf * 3), tiene = new Uint8Array(nf);
  const v = (f, j) => idx ? idx.getX(3 * f + j) : 3 * f + j;
  if (!conImagen) {
    for (let f = 0; f < nf; f++) {
      let R = 0, G = 0, B = 0; for (let j = 0; j < 3; j++) { const i = v(f, j); R += vc.getX(i); G += vc.getY(i); B += vc.getZ(i); }
      colores.set(lab(aSRGB(R / 3), aSRGB(G / 3), aSRGB(B / 3)), 3 * f); tiene[f] = 1;
    }
  } else for (let f = 0; f < nf; f++) {
    const mat = lista[mats[f]] ?? lista[0], tex = mat?.map, px = pixeles(tex);
    if (!px) { const c = mat?.color; if (c) { const l = lab(c.r * 255, c.g * 255, c.b * 255); colores.set(l, 3 * f); tiene[f] = 1; } continue; }
    const a = v(f, 0), b = v(f, 1), c = v(f, 2);
    const u0 = uv.getX(a), v0 = uv.getY(a), u1 = uv.getX(b), v1 = uv.getY(b), u2 = uv.getX(c), v2 = uv.getY(c);
    let R = 0, G = 0, B = 0;
    // cuatro muestras: el centro y hacia cada vértice
    for (const [wa, wb, wc] of [[1 / 3, 1 / 3, 1 / 3], [2 / 3, 1 / 6, 1 / 6], [1 / 6, 2 / 3, 1 / 6], [1 / 6, 1 / 6, 2 / 3]]) {
      let U = frac(wa * u0 + wb * u1 + wc * u2), V = frac(wa * v0 + wb * v1 + wc * v2);
      if (tex.flipY) V = 1 - V;
      const x = Math.min(px.w - 1, (U * px.w) | 0), y = Math.min(px.h - 1, (V * px.h) | 0), o = 4 * (y * px.w + x);
      R += px.d[o]; G += px.d[o + 1]; B += px.d[o + 2];
    }
    const k = mat.color ? [mat.color.r, mat.color.g, mat.color.b] : [1, 1, 1];
    colores.set(lab(R / 4 * k[0], G / 4 * k[1], B / 4 * k[2]), 3 * f); tiene[f] = 1;
  }
  // k-medias sobre una muestra de caras
  const muestra = []; const paso = Math.max(1, Math.floor(nf / 40000));
  for (let f = 0; f < nf; f += paso) if (tiene[f]) muestra.push([colores[3 * f], colores[3 * f + 1], colores[3 * f + 2]]);
  if (muestra.length < 10) return null;
  const K = 10, centros = [muestra[0]];
  while (centros.length < K) { // k-means++ determinista: el más alejado de los centros actuales
    let mejor = null, dm = -1; for (let i = 0; i < muestra.length; i += 7) { let d = Infinity; for (const c of centros) d = Math.min(d, dist2(muestra[i], c)); if (d > dm) { dm = d; mejor = muestra[i]; } }
    if (dm < 20) break; centros.push(mejor);
  }
  const asigna = p => { let m = 0, dm = Infinity; for (let i = 0; i < centros.length; i++) { const d = dist2(p, centros[i]); if (d < dm) { dm = d; m = i; } } return m; };
  for (let it = 0; it < 12; it++) {
    const s = centros.map(() => [0, 0, 0, 0]);
    for (const p of muestra) { const c = asigna(p), t = s[c]; t[0] += p[0]; t[1] += p[1]; t[2] += p[2]; t[3]++; }
    for (let i = 0; i < centros.length; i++) if (s[i][3]) centros[i] = [s[i][0] / s[i][3], s[i][1] / s[i][3], s[i][2] / s[i][3]];
  }
  // centros muy parecidos son el mismo color
  const grupo = centros.map((_, i) => i);
  for (let i = 0; i < centros.length; i++) for (let j = 0; j < i; j++) if (dist2(centros[i], centros[j]) < 14 * 14) { const gi = grupo[i]; for (let k = 0; k < grupo.length; k++) if (grupo[k] === gi) grupo[k] = grupo[j]; }
  const claves = new Int32Array(nf), p = [0, 0, 0];
  for (let f = 0; f < nf; f++) { if (!tiene[f]) { claves[f] = 99; continue; } p[0] = colores[3 * f]; p[1] = colores[3 * f + 1]; p[2] = colores[3 * f + 2]; claves[f] = grupo[asigna(p)]; }
  claves.centros = centros.map((c, i) => centros[grupo[i]]); // color (Lab) de cada clave
  return claves;
}

// ===================== Partes por la forma =====================
// Partes por la forma (para modelos de un solo color, o dentro de cada color).
// Idea: las partes de una figura se unen donde la superficie se pliega hacia dentro
// (cuello, muñecas, cintura, tobillos, borde del pelo). Se mide ese pliegue a una escala
// grande, para no confundirlo con arrugas de la ropa, y se usa como frontera entre partes.
// Sin DOM ni Three.js: funciona en el navegador, en un Worker y en Node.
//
// m: { pos, tri } soldada; topo: topologia(m). Devuelve Int32Array con una etiqueta por cara.
// detalle: 0 (pocas piezas grandes) … 1 (más piezas).

export function segmentarForma(m, topo, { detalle = .8, escala = .012 } = {}) {
  return partirForma(prepararForma(m, topo, escala), detalle);
}

// Parte cara (se hace una vez por modelo): mide los pliegues y arma las cuencas.
// Caras de cada vértice (ver prepararForma). Se calcula una vez y sirve para todas las escalas.
export function caraPorVertice(T, nv) {
  const nf = T.length / 3, rep = f => { const a = T[3 * f], b = T[3 * f + 1], c = T[3 * f + 2]; return a === b || b === c || a === c; };
  const ini = new Int32Array(nv + 1);
  for (let f = 0; f < nf; f++) { if (rep(f)) { const a = T[3 * f], b = T[3 * f + 1], c = T[3 * f + 2]; ini[a + 1]++; if (b !== a) ini[b + 1]++; if (c !== a && c !== b) ini[c + 1]++; } else { ini[T[3 * f] + 1]++; ini[T[3 * f + 1] + 1]++; ini[T[3 * f + 2] + 1]++; } }
  for (let v = 0; v < nv; v++) ini[v + 1] += ini[v];
  const inc = new Int32Array(ini[nv]), lleno = ini.slice(0, nv);
  for (let f = 0; f < nf; f++) {
    if (rep(f)) { const a = T[3 * f], b = T[3 * f + 1], c = T[3 * f + 2], x = -(f + 1); inc[lleno[a]++] = x; if (b !== a) inc[lleno[b]++] = x; if (c !== a && c !== b) inc[lleno[c]++] = x; }
    else for (let j = 0; j < 3; j++) inc[lleno[T[3 * f + j]]++] = 3 * f + j;
  }
  return { ini, inc };
}

export function prepararForma(m, topo, escala = .012, vecindad = null) {
  const P = m.pos, T = m.tri, nv = P.length / 3, nf = T.length / 3, gem = topo.gemela;
  // caras de cada vértice (CSR): se guarda la esquina (3·cara + posición) y de ahí salen los dos
  // vecinos; ocupa la mitad que guardar la lista de vecinos y suma en el mismo orden.
  // (Las caras con un vértice repetido se guardan como −(cara+1) y se recorren como antes.)
  const { ini, inc } = vecindad ||= caraPorVertice(T, nv);
  // área por cara y caja del modelo (las normales se calculan después de la difusión, para no tener
  // las dos cosas en memoria a la vez)
  const area = new Float64Array(nf);
  let minx = Infinity, miny = Infinity, minz = Infinity, maxx = -Infinity, maxy = -Infinity, maxz = -Infinity, sumaArista = 0;
  for (let f = 0; f < nf; f++) {
    const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    area[f] = Math.hypot(nx, ny, nz) / 2; sumaArista += Math.hypot(ux, uy, uz);
  }
  for (let v = 0; v < nv; v++) {
    const o = 3 * v;
    if (P[o] < minx) minx = P[o]; if (P[o] > maxx) maxx = P[o]; if (P[o + 1] < miny) miny = P[o + 1]; if (P[o + 1] > maxy) maxy = P[o + 1]; if (P[o + 2] < minz) minz = P[o + 2]; if (P[o + 2] > maxz) maxz = P[o + 2];
  }
  const diag = Math.hypot(maxx - minx, maxy - miny, maxz - minz) || 1, arista = sumaArista / nf;
  // Suavizado por difusión: tras k pasadas, cada punto «ve» la forma a un radio ≈ arista·√k.
  const radio = escala * diag;
  const pasadas = Math.max(8, Math.min(220, Math.round((radio / arista) ** 2)));
  let S = new Float32Array(P), S2 = new Float32Array(P.length);
  for (let it = 0; it < pasadas; it++) {
    for (let v = 0; v < nv; v++) {
      let x = 0, y = 0, z = 0, n = 0; const i1 = ini[v + 1];
      for (let i = ini[v]; i < i1; i++) {
        const c = inc[i];
        if (c >= 0) { // esquina normal: dos vecinos, en el orden de siempre
          const b3 = c - c % 3, j = c - b3;
          const p = 3 * T[j === 1 ? b3 : b3 + 1], q = 3 * T[j === 2 ? b3 : b3 + 2];
          x += S[p]; y += S[p + 1]; z += S[p + 2]; x += S[q]; y += S[q + 1]; z += S[q + 2]; n += 2;
        } else { const b3 = -3 * (c + 1);
          for (let k = 0; k < 3; k++) { const a = T[b3 + k], b = T[b3 + (k + 1) % 3];
            if (a === v) { const o = 3 * b; x += S[o]; y += S[o + 1]; z += S[o + 2]; n++; }
            if (b === v) { const o = 3 * a; x += S[o]; y += S[o + 1]; z += S[o + 2]; n++; } } }
      }
      const o = 3 * v; S2[o] = n ? x / n : S[o]; S2[o + 1] = n ? y / n : S[o + 1]; S2[o + 2] = n ? z / n : S[o + 2];
    }
    const t = S; S = S2; S2 = t;
  }
  // normales por vértice (ponderadas por área), en la tabla que dejó libre la difusión
  let N = S2.fill(0); S2 = null;
  for (let f = 0; f < nf; f++) {
    const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const o of [a, b, c]) { N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; }
  }
  for (let v = 0; v < nv; v++) { const o = 3 * v, l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1; N[o] /= l; N[o + 1] /= l; N[o + 2] /= l; }
  // Pliegue hacia dentro: la superficie suavizada queda «por fuera» del punto.
  let cv = new Float32Array(nv);
  for (let v = 0; v < nv; v++) { const o = 3 * v; cv[v] = ((S[o] - P[o]) * N[o] + (S[o + 1] - P[o + 1]) * N[o + 1] + (S[o + 2] - P[o + 2]) * N[o + 2]) / radio; }
  S = null; N = null;
  const cf = new Float32Array(nf);
  for (let f = 0; f < nf; f++) cf[f] = (cv[T[3 * f]] + cv[T[3 * f + 1]] + cv[T[3 * f + 2]]) / 3;
  cv = null;
  // Altura = pliegue, suavizado un poco entre caras vecinas para quitar ruido.
  let h = cf, h2 = new Float32Array(nf);
  for (let it = 0; it < 3; it++) {
    for (let f = 0; f < nf; f++) { let s = h[f], c = 1; for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g >= 0) { s += h[(g / 3) | 0]; c++; } } h2[f] = s / c; }
    const t = h; h = h2; h2 = t; // («cf» ya no hace falta después de la primera vuelta: se reutiliza)
  }
  h2 = null;
  // 1) Cuencas («watershed»): se inunda desde los puntos más convexos; donde se encuentran dos cuencas
  //    queda una frontera. Da muchas regiones pequeñas.
  const orden = new Uint32Array(nf); for (let f = 0; f < nf; f++) orden[f] = f;
  orden.sort((x, y) => h[x] - h[y]);
  const et = new Int32Array(nf).fill(-1); let n = 0;
  for (const f of orden) {
    let mejor = -1, hm = Infinity;
    for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (et[F] >= 0 && h[F] < hm) { hm = h[F]; mejor = et[F]; } }
    et[f] = mejor >= 0 ? mejor : n++;
  }
  return { m, gem, area, h, et, n };
}

// Partes por la forma para modelos de un solo color (por ejemplo, un STL):
// 1) regiones separadas por pliegues marcados (como «partirForma»);
// 2) dentro de cada región, lo liso (piel) se separa de lo rugoso (pelo, tejidos) solo si queda
//    un borde limpio entre ambos; 3) las partes muy pequeñas se unen a su vecina.
// Devuelve { etiquetas (0 = la mayor), total }.
export function partesPorForma(m, topo) {
  const P = m.pos, T = m.tri, nf = T.length / 3, gem = topo.gemela;
  const vecindad = caraPorVertice(T, P.length / 3); // una sola vez para las tres escalas
  const { area: A, h: hFino } = prepararForma(m, topo, .004, vecindad), fino = { area: A, h: hFino }; let tot = 0, sumA = 0;
  for (let f = 0; f < nf; f++) { tot += A[f]; const a = 3 * T[3 * f], b = 3 * T[3 * f + 1]; sumA += Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]); }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); z0 = Math.min(z0, P[i + 2]); z1 = Math.max(z1, P[i + 2]); }
  const diag = Math.hypot(x1 - x0, y1 - y0, z1 - z0) || 1, arista = sumA / nf || diag / 100;
  // rugosidad: cuánto se pliega la superficie a escala fina, promediado en la vecindad
  const pasadas = Math.max(20, Math.min(600, Math.round((.042 * diag / arista) ** 2)));
  // (memoria: todo el trabajo intermedio vive dentro de esta función y se suelta al terminar,
  //  antes del afinado, que vuelve a necesitar memoria)
  const et = (() => {
  let r = new Float32Array(nf), r2 = new Float32Array(nf);
  for (let f = 0; f < nf; f++) r[f] = Math.abs(fino.h[f]);
  for (let it = 0; it < pasadas; it++) {
    for (let f = 0; f < nf; f++) { let s = r[f], c = 1; for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g >= 0) { s += r[(g / 3) | 0]; c++; } } r2[f] = s / c; }
    const t = r; r = r2; r2 = t;
  }
  r2 = null;
  // umbral entre liso y rugoso (Otsu, por área)
  let mx = 0; for (let f = 0; f < nf; f++) if (r[f] > mx) mx = r[f];
  const B = 256, hist = new Float64Array(B); for (let f = 0; f < nf; f++) hist[Math.min(B - 1, (r[f] / (mx || 1) * B) | 0)] += A[f];
  let mejor = 0, bt = 0, w0 = 0, s0 = 0, st = 0; for (let b = 0; b < B; b++) st += b * hist[b];
  for (let b = 0; b < B; b++) { w0 += hist[b]; s0 += b * hist[b]; const w1 = tot - w0; if (!w0 || !w1) continue; const v = w0 * w1 * (s0 / w0 - (st - s0) / w1) ** 2; if (v > mejor) { mejor = v; bt = b; } }
  const um = (bt + .5) / B * mx, R = new Uint8Array(nf); for (let f = 0; f < nf; f++) R[f] = r[f] > um ? 1 : 0;
  const E = partirForma(prepararForma(m, topo, .012, vecindad), .5, { unaVez: true }).etiquetas;
  // manchas pequeñas de liso/rugoso dentro de cada región: se voltean
  const pila = [];
  for (let v = 0; v < 3; v++) {
    const c = new Int32Array(nf).fill(-1), ar = []; let nc = 0;
    for (let f0 = 0; f0 < nf; f0++) { if (c[f0] >= 0) continue; c[f0] = nc; let a = 0; pila.push(f0);
      while (pila.length) { const f = pila.pop(); a += A[f]; for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (c[F] < 0 && E[F] === E[f] && R[F] === R[f]) { c[F] = nc; pila.push(F); } } }
      ar.push(a); nc++; }
    let n = 0; for (let f = 0; f < nf; f++) if (ar[c[f]] < tot * .01) { R[f] ^= 1; n++; }
    if (!n) break;
  }
  // liso/rugoso solo parte una región si el borde entre ambos es limpio (corto para su área)
  let nE = 0; for (let f = 0; f < nf; f++) if (E[f] >= nE) nE = E[f] + 1;
  const A0 = new Float64Array(nE), A1 = new Float64Array(nE), Lb = new Float64Array(nE);
  for (let f = 0; f < nf; f++) { (R[f] ? A1 : A0)[E[f]] += A[f];
    for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (F < f || E[F] !== E[f] || R[F] === R[f]) continue;
      const va = T[3 * f + k], vb = T[3 * f + (k + 1) % 3]; Lb[E[f]] += Math.hypot(P[3 * va] - P[3 * vb], P[3 * va + 1] - P[3 * vb + 1], P[3 * va + 2] - P[3 * vb + 2]); } }
  const parte = new Uint8Array(nE); for (let e = 0; e < nE; e++) { const mn = Math.min(A0[e], A1[e]); parte[e] = mn > tot * .01 && Lb[e] / Math.sqrt(mn) < 8 ? 1 : 0; }
  for (let f = 0; f < nf; f++) if (!parte[E[f]]) R[f] = A1[E[f]] > A0[E[f]] ? 1 : 0;
  // El borde entre liso y rugoso se afina para que vaya por la línea real (la línea del pelo sobre la piel):
  // 1) en una franja a cada lado del borde se vuelve a medir la rugosidad, ahora de cerca;
  // 2) se quitan las manchitas que deja esa medida;
  // 3) el borde se acomoda al surco donde se unen las dos superficies («cuencas» con marcadores).
  if (!globalThis.SIN_AJUSTE_BORDE) {
    const franja = (ancho, cond) => {
      const dist = new Int32Array(nf).fill(-1), cola = [];
      for (let f = 0; f < nf; f++) { if (!cond(f)) continue; for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g >= 0 && E[(g / 3) | 0] === E[f] && R[(g / 3) | 0] !== R[f]) { dist[f] = 0; cola.push(f); break; } } }
      for (let i = 0; i < cola.length; i++) { const f = cola[i]; if (dist[f] >= ancho) continue; for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (dist[F] < 0 && E[F] === E[f]) { dist[F] = dist[f] + 1; cola.push(F); } } }
      return { dist, cola };
    };
    const ancho = Math.max(4, Math.min(60, Math.round(.045 * diag / arista)));
    const { dist, cola } = franja(ancho, f => parte[E[f]]);
    // 1) rugosidad de cerca (radio ~1,2 % del modelo), solo dentro de la franja
    const pasC = Math.max(6, Math.min(150, Math.round((.007 * diag / arista) ** 2)));
    let rl = new Float32Array(nf), rl2 = new Float32Array(nf);
    for (const f of cola) rl[f] = Math.abs(fino.h[f]);
    // los vecinos de fuera de la franja aportan su valor de lejos (ya promediado)
    for (let it = 0; it < pasC; it++) {
      for (const f of cola) { let s2 = rl[f], c = 1; for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; s2 += dist[F] >= 0 ? rl[F] : r[F]; c++; } rl2[f] = s2 / c; }
      for (const f of cola) rl[f] = rl2[f];
    }
    for (const f of cola) if (dist[f] < ancho) R[f] = rl[f] > um ? 1 : 0;
    // 2) manchitas dentro de la franja: se voltean
    for (let v = 0; v < 2; v++) {
      const c = new Int32Array(nf).fill(-1); let cambio = 0;
      for (const f0 of cola) { if (c[f0] >= 0) continue; const lista = [f0]; c[f0] = f0; let a = 0, toca = false;
        for (let i = 0; i < lista.length; i++) { const f = lista[i]; a += A[f]; for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (E[F] !== E[f] || R[F] !== R[f]) continue; if (dist[F] < 0) { toca = true; continue; } if (c[F] < 0) { c[F] = f0; lista.push(F); } } }
        if (!toca && a < tot * .01) { for (const f of lista) R[f] ^= 1; cambio++; } }
      if (!cambio) break;
    }
    // 3) acomodar al surco en una franja angosta
    const angosto = Math.max(2, Math.min(12, Math.round(.008 * diag / arista)));
    const fr = franja(angosto, f => parte[E[f]]);
    const hs = new Float32Array(nf); for (const f of fr.cola) hs[f] = fino.h[f];
    const nuevo = new Int8Array(nf).fill(-1), heap = [], push = (c, f) => { heap.push([c, f]); let i = heap.length - 1; while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= c) break; heap[i] = heap[q]; i = q; } heap[i] = [c, f]; };
    const pop = () => { const top = heap[0], x = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= x[0]) break; heap[i] = heap[c]; i = c; } heap[i] = x; } return top; };
    for (const f of fr.cola) if (fr.dist[f] === angosto) { nuevo[f] = R[f]; push(hs[f], f); }
    while (heap.length) { const [, f] = pop(); for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (fr.dist[F] < 0 || nuevo[F] >= 0 || E[F] !== E[f]) continue; nuevo[F] = nuevo[f]; push(hs[F], F); } }
    for (const f of fr.cola) if (nuevo[f] >= 0) R[f] = nuevo[f];
  }
  // piezas: zonas conectadas con la misma región y el mismo tipo de superficie
  const et = new Int32Array(nf).fill(-1); let nc = 0;
  for (let f0 = 0; f0 < nf; f0++) { if (et[f0] >= 0) continue; et[f0] = nc; pila.push(f0);
    while (pila.length) { const f = pila.pop(); for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (et[F] < 0 && E[F] === E[f] && R[F] === R[f]) { et[F] = nc; pila.push(F); } } }
    nc++; }
  // las muy pequeñas se unen a la vecina con la que comparten más borde
  const minima = tot * .006;
  for (let vuelta = 0; vuelta < 8; vuelta++) {
    const ar = new Float64Array(nc); for (let f = 0; f < nf; f++) ar[et[f]] += A[f];
    const borde = new Map();
    for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const a = et[f], b = et[(g / 3) | 0]; if (a === b || ar[a] >= minima) continue; let mm = borde.get(a); if (!mm) borde.set(a, mm = new Map()); mm.set(b, (mm.get(b) || 0) + 1); }
    if (!borde.size) break;
    const map = new Int32Array(nc).map((_, i) => i), raiz = x => { while (map[x] !== x) x = map[x]; return x; };
    [...borde.keys()].sort((x, y) => ar[x] - ar[y]).forEach(a => { let bb = -1, bm = -1; for (const [b, c] of borde.get(a)) { const rb = raiz(b); if (rb === a) continue; if (c > bm) { bm = c; bb = rb; } } if (bb >= 0) map[a] = bb; });
    for (let f = 0; f < nf; f++) et[f] = raiz(et[f]);
  }
  return et;
  })();
  // Afinado por bordes hondos: cada pieza se mira con un partido más fino (por pliegues). Si dentro
  // de ella hay pocas zonas claras (pelo y cara, camiseta bajo la bata, tobillo entre tenis y pantalón,
  // ojos, manos), se separan; si salen muchos trocitos, la pieza queda como estaba.
  const zonas = globalThis.SIN_AFINADO ? null : afinarPorBordes(m, topo, fino, et, tot, vecindad);
  // El pelo o el tejido que los surcos partieron en varios trozos se vuelve a juntar, y se guardan los niveles
  // del control «Menos ↔ Más piezas». Si algo falla, queda la propuesta de siempre.
  let niveles = null;
  if (zonas) try { const copia = et.slice(); try { unirTextura(m, gem, A, fino.h, et); } catch (e) { et.set(copia); throw e; } niveles = prepararNiveles(m, gem, A, fino.h, et, zonas); } catch (e) { console.warn('Niveles: ' + e.message); }
  // numeradas de mayor a menor
  const ar = new Map(); for (let f = 0; f < nf; f++) ar.set(et[f], (ar.get(et[f]) || 0) + A[f]);
  const orden = [...ar.keys()].sort((a, b) => ar.get(b) - ar.get(a)), nuevo = new Map(orden.map((k, i) => [k, i]));
  for (let f = 0; f < nf; f++) et[f] = nuevo.get(et[f]);
  if (niveles) niveles.h = fino.h;
  return { etiquetas: et, total: orden.length, niveles };
}

function afinarPorBordes(m, topo, fino, et, tot, vecindad = null) {
  const P = m.pos, T = m.tri, nf = T.length / 3, gem = topo.gemela, A = fino.area, h = fino.h;
  const fe = partirForma(prepararForma(m, topo, .006, vecindad), 1.6, { unaVez: true }).etiquetas;
  let nR = 0; for (let f = 0; f < nf; f++) if (fe[f] >= nR) nR = fe[f] + 1;
  // textura de cada zona: cuánto surco hay por dentro (sin contar el surco de su propio borde)
  const dB = new Int8Array(nf).fill(-1), cola = [];
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g >= 0 && fe[(g / 3) | 0] !== fe[f]) { dB[f] = 0; cola.push(f); break; } }
  for (let i = 0; i < cola.length; i++) { const f = cola[i]; if (dB[f] >= 4) continue; for (let k = 0; k < 3; k++) { const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (dB[F] < 0 && fe[F] === fe[f]) { dB[F] = dB[f] + 1; cola.push(F); } } }
  const ar = new Float64Array(nR), ru = new Float64Array(nR), ai = new Float64Array(nR), ri = new Float64Array(nR);
  for (let f = 0; f < nf; f++) { const e = fe[f], v = Math.max(0, h[f]) * A[f]; ar[e] += A[f]; ru[e] += v; if (dB[f] < 0 || dB[f] >= 4) { ai[e] += A[f]; ri[e] += v; } }
  for (let e = 0; e < nR; e++) if (ai[e] > ar[e] * .2) ru[e] = ri[e] / ai[e] * ar[e];
  const rugosa = i => ru[i] / (ar[i] || 1) > .0135, GR = tot * .006, GRUPO = tot * .05;
  const padre = Int32Array.from({ length: nR }, (_, i) => i), raiz = i => { while (padre[i] !== i) i = padre[i] = padre[padre[i]]; return i; };
  const A2 = new Float64Array(nR), recal = () => { A2.fill(0); for (let i = 0; i < nR; i++) A2[raiz(i)] += ar[i]; };
  // fronteras entre zonas: largo y surco medio
  const Bs = new Map(), fz = new Float64Array(nR * 2);
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) {
    const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0, a = fe[f], b = fe[F]; if (a === b) continue;
    const va = T[3 * f + k], vb = T[3 * f + (k + 1) % 3], L = Math.hypot(P[3 * va] - P[3 * vb], P[3 * va + 1] - P[3 * vb + 1], P[3 * va + 2] - P[3 * vb + 2]), hh = Math.max(h[f], h[F]) * L;
    fz[2 * a] += hh; fz[2 * a + 1] += L; if (a > b) continue;
    const key = a * nR + b; let e = Bs.get(key); if (!e) Bs.set(key, e = [0, 0, a, b]); e[0] += hh; e[1] += L;
  }
  const une = (a, b) => { const ra = raiz(a), rb = raiz(b); if (ra !== rb) padre[rb] = ra; };
  // 1) mechones: zonas rugosas medianas vecinas se unen
  for (const [, , a, b] of Bs.values()) if (rugosa(a) && rugosa(b) && ar[a] >= GR && ar[b] >= GR) une(a, b);
  // 2) trocitos rugosos se suman a un grupo rugoso grande vecino
  for (let v = 0; v < 6; v++) { recal(); let c = 0;
    for (const [, , a, b] of Bs.values()) for (const [x, y] of [[a, b], [b, a]]) { const rx = raiz(x), ry = raiz(y); if (rx === ry) continue;
      if (rugosa(x) && ar[x] < GR && A2[rx] < GR && A2[ry] >= GRUPO && rugosa(y)) { padre[rx] = ry; A2[ry] += A2[rx]; A2[rx] = 0; c++; } }
    if (!c) break; }
  // 2b) una zona chica rodeada en su mayoría por el pelo (un rizo, un mechón liso) pasa al pelo
  { recal(); const bordeCon = new Map(), per = new Float64Array(nR);
    for (const [, L, a, b] of Bs.values()) { const ra = raiz(a), rb = raiz(b); if (ra === rb) continue; per[ra] += L; per[rb] += L;
      for (const [x, y] of [[ra, rb], [rb, ra]]) { const k = x * nR + y; bordeCon.set(k, (bordeCon.get(k) || 0) + L); } }
    const rugG = new Float64Array(nR), arG = new Float64Array(nR); for (let i = 0; i < nR; i++) { rugG[raiz(i)] += ru[i]; arG[raiz(i)] += ar[i]; }
    for (const [k, L] of bordeCon) { const x = Math.floor(k / nR), y = k - x * nR; if (raiz(x) !== x || raiz(y) !== y) continue;
      if (A2[x] < GR && A2[y] >= GRUPO && rugG[y] / arG[y] > .0135 && L >= .5 * per[x]) { padre[x] = y; A2[y] += A2[x]; A2[x] = 0; } } }
  // 3) dos zonas chicas vecinas con una frontera más débil que el resto de sus bordes se unen
  recal();
  for (const [s0, L0, a, b] of Bs.values()) { const ra = raiz(a), rb = raiz(b); if (ra === rb || A2[ra] >= GR || A2[rb] >= GR) continue;
    const fa = (fz[2 * a] - s0) / Math.max(1e-12, fz[2 * a + 1] - L0), fb = (fz[2 * b] - s0) / Math.max(1e-12, fz[2 * b + 1] - L0);
    if (s0 / L0 < .85 * Math.min(fa, fb)) { padre[rb] = ra; A2[ra] += A2[rb]; A2[rb] = 0; } }
  // 4) zonas diminutas, a la vecina con la que comparten más borde
  for (let v = 0; v < 30; v++) { recal(); const mejor = new Map();
    for (const [, L, a, b] of Bs.values()) { const ra = raiz(a), rb = raiz(b); if (ra === rb) continue; for (const [x, y] of [[ra, rb], [rb, ra]]) { if (A2[x] >= tot * .0008) continue; const e = mejor.get(x); if (!e || L > e[1]) mejor.set(x, [y, L]); } }
    if (!mejor.size) break; for (const x of [...mejor.keys()].sort((p, q) => A2[p] - A2[q])) une(mejor.get(x)[0], x); }
  // 5) cada pieza se parte en sus zonas solo si son pocas y la cubren casi entera
  const ne = new Int32Array(nf); for (let f = 0; f < nf; f++) ne[f] = raiz(fe[f]);
  const porPieza = new Map(), areaP = new Map();
  for (let f = 0; f < nf; f++) { const p = et[f]; areaP.set(p, (areaP.get(p) || 0) + A[f]); let mm = porPieza.get(p); if (!mm) porPieza.set(p, mm = new Map()); mm.set(ne[f], (mm.get(ne[f]) || 0) + A[f]); }
  let sig = 0; for (let f = 0; f < nf; f++) if (et[f] >= sig) sig = et[f] + 1;
  const nueva = new Map();
  for (const [p, mm] of porPieza) {
    const zonas = [...mm].filter(([, a]) => a >= tot * .002).sort((x, y) => y[1] - x[1]);
    const cubre = zonas.reduce((s2, [, a]) => s2 + a, 0) / areaP.get(p);
    if (zonas.length < 2 || zonas.length > 6 || cubre < .97) continue;
    zonas.forEach(([z], i) => { if (i) nueva.set(p * 0 + z + ':' + p, sig++); });
  }
  for (let f = 0; f < nf; f++) { const k = ne[f] + ':' + et[f], n2 = nueva.get(k); if (n2 !== undefined) et[f] = n2; }
  return ne;
}

// Parte barata (se repite al mover «Detalle»): une regiones hasta dejar solo las fronteras claras.
export function partirForma(prep, detalle = .8, { cuello = .3, cuelloMin = 0, unaVez = false } = {}) {
  const { m, gem, area, h, n } = prep, P = m.pos, T = m.tri, nf = T.length / 3, et = unaVez ? prep.et : Int32Array.from(prep.et);
  // 2) Grafo de regiones: área de cada una y, por cada par vecino, la «fuerza» de su frontera
  //    (pliegue medio a lo largo de las aristas que comparten, pesado por longitud).
  const A = new Float64Array(n); let total = 0; for (let f = 0; f < nf; f++) { A[et[f]] += area[f]; total += area[f]; }
  const pares = new Map(); // clave a*n+b → [suma, longitud]
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) {
    const g = gem[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0, a = et[f], b = et[F]; if (a >= b) continue;
    const va = T[3 * f + k], vb = T[3 * f + (k + 1) % 3], L = Math.hypot(P[3 * va] - P[3 * vb], P[3 * va + 1] - P[3 * vb + 1], P[3 * va + 2] - P[3 * vb + 2]);
    const key = a * n + b; let e = pares.get(key); if (!e) pares.set(key, e = [0, 0]);
    e[0] += Math.max(h[f], h[F]) * L; e[1] += L;
  }
  const vecinos = Array.from({ length: n }, () => new Map());
  for (const [key, e] of pares) { const a = Math.floor(key / n), b = key - a * n; vecinos[a].set(b, e); vecinos[b].set(a, e); }
  // 3) Se unen primero las fronteras débiles (casi sin pliegue) y las regiones diminutas.
  const muestra = []; for (let f = 0; f < nf; f += Math.max(1, (nf / 20000) | 0)) muestra.push(h[f]); muestra.sort((x, y) => x - y);
  const fuerte = muestra[Math.floor(muestra.length * (.955 - .06 * detalle))]; // frontera que sí separa piezas
  const minima = total * (.02 - .015 * detalle);                               // pieza más pequeña aceptada
  const padre = new Int32Array(n).map((_, i) => i), raiz = i => { while (padre[i] !== i) i = padre[i]; return i; };
  // montículo binario de [coste, a, b, versión]
  const ver = new Int32Array(n), heap = [];
  const push = x => { heap.push(x); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= x[0]) break; heap[i] = heap[p]; i = p; } heap[i] = x; };
  const pop = () => { const top = heap[0], x = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= x[0]) break; heap[i] = heap[c]; i = c; } heap[i] = x; } return top; };
  // coste de unir: primero las regiones diminutas, luego las fronteras más débiles
  // Las piezas reales se unen por «cuellos»: fronteras cortas comparadas con el tamaño de la pieza.
  // Una frontera larga (por ejemplo, una costura que parte el cuerpo en dos mitades) se considera débil.
  const fuerzaDe = (a, b, e) => { const mn = Math.min(A[a], A[b]), c = e[1] / Math.sqrt(mn); return e[0] / e[1] / (mn < total * cuelloMin ? 1 : 1 + cuello * Math.max(0, c - 2)); };
  const valor = (a, b, e) => fuerzaDe(a, b, e) - (Math.min(A[a], A[b]) < minima ? 10 : 0);
  for (let a = 0; a < n; a++) for (const [b, e] of vecinos[a]) if (a < b) push([valor(a, b, e), a, b, 0, 0]);
  let vivas = n;
  while (heap.length) {
    const [c, a, b, va, vb] = pop();
    if (padre[a] !== a || padre[b] !== b || ver[a] !== va || ver[b] !== vb) continue;
    const e = vecinos[a].get(b); if (!e) continue;
    const fuerza = fuerzaDe(a, b, e), peq = Math.min(A[a], A[b]) < minima;
    if (!peq && fuerza >= fuerte) continue; // frontera clara entre dos piezas grandes: se respeta
    // unir b en a
    padre[b] = a; A[a] += A[b]; vivas--; ver[a]++;
    vecinos[a].delete(b);
    for (const [x, ex] of vecinos[b]) {
      if (x === a) continue;
      vecinos[x].delete(b);
      const ea = vecinos[a].get(x);
      if (ea) { ea[0] += ex[0]; ea[1] += ex[1]; } else { const nuevo = [ex[0], ex[1]]; vecinos[a].set(x, nuevo); vecinos[x].set(a, nuevo); }
    }
    vecinos[b] = new Map();
    for (const [x, ex] of vecinos[a]) push([valor(a, x, ex), a, x, ver[a], ver[x]]);
  }
  for (let f = 0; f < nf; f++) et[f] = raiz(et[f]);
  return { etiquetas: et, area };
}

// ===================== Simplificador de mallas =====================
// Simplificador de mallas (trabajador en segundo plano).
// Une triángulos donde la forma casi no cambia (zonas lisas) y conserva los detalles.
// Método de errores cuadráticos (Garland y Heckbert), en la versión rápida por umbrales
// de «Fast Quadric Mesh Simplification» (S. Forstmann, licencia MIT).
//
// Mensaje de entrada: { id, pos: Float32Array (xyz por vértice), idx: Uint32Array|null, col: Float32Array|null,
//                       objetivo: nº de triángulos deseado, tolerancia: error máx. relativo a la diagonal }
// Respuesta:          { id, pos, idx, col, antes, despues } o { id, error }

function soldarParaSimplificar(pos, idx, col) {
  // Une vértices con la misma posición (las STL repiten cada vértice en cada cara).
  const n = pos.length / 3; let minx = Infinity, miny = Infinity, minz = Infinity, maxx = -Infinity, maxy = -Infinity, maxz = -Infinity;
  for (let i = 0; i < n; i++) { const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2]; if (x < minx) minx = x; if (y < miny) miny = y; if (z < minz) minz = z; if (x > maxx) maxx = x; if (y > maxy) maxy = y; if (z > maxz) maxz = z; }
  const diag = Math.hypot(maxx - minx, maxy - miny, maxz - minz) || 1, q = 1e6 / diag;
  const mapa = new Map(), remap = new Int32Array(n); let m = 0;
  const P = [], C = col ? [] : null;
  for (let i = 0; i < n; i++) {
    const k = Math.round((pos[3 * i] - minx) * q) + '_' + Math.round((pos[3 * i + 1] - miny) * q) + '_' + Math.round((pos[3 * i + 2] - minz) * q);
    let j = mapa.get(k);
    if (j === undefined) { j = m++; mapa.set(k, j); P.push(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]); if (C) C.push(col[3 * i], col[3 * i + 1], col[3 * i + 2]); }
    remap[i] = j;
  }
  const nt = idx ? idx.length / 3 : n / 3, T = new Int32Array(nt * 3); let t = 0;
  for (let f = 0; f < nt; f++) {
    const a = remap[idx ? idx[3 * f] : 3 * f], b = remap[idx ? idx[3 * f + 1] : 3 * f + 1], c = remap[idx ? idx[3 * f + 2] : 3 * f + 2];
    if (a === b || b === c || a === c) continue; // caras degeneradas
    T[t++] = a; T[t++] = b; T[t++] = c;
  }
  return { P: new Float64Array(P), C: C && new Float32Array(C), T: T.subarray(0, t), diag, min: [minx, miny, minz] };
}

function simplificarMalla(P, T, objetivo, maxError) {
  const nv = P.length / 3; let nt = T.length / 3;
  const Q = new Float64Array(nv * 10), tstart = new Int32Array(nv), tcount = new Int32Array(nv), borde = new Uint8Array(nv);
  let TV = T, TE = new Float64Array(nt * 4), TN = new Float64Array(nt * 3), Tdel = new Uint8Array(nt), Tsucio = new Uint8Array(nt);
  let cap = nt * 3 + 1024, refT = new Int32Array(cap), refV = new Int8Array(cap), nref = 0;
  const pushRef = (t, v) => {
    if (nref >= cap) { cap = cap * 2; const a = new Int32Array(cap); a.set(refT); refT = a; const b = new Int8Array(cap); b.set(refV); refV = b; }
    refT[nref] = t; refV[nref] = v; nref++;
  };
  const res = new Float64Array(3);
  const det = (q, o, a11, a12, a13, a21, a22, a23, a31, a32, a33) =>
    q[o + a11] * q[o + a22] * q[o + a33] + q[o + a13] * q[o + a21] * q[o + a32] + q[o + a12] * q[o + a23] * q[o + a31]
    - q[o + a13] * q[o + a22] * q[o + a31] - q[o + a11] * q[o + a23] * q[o + a32] - q[o + a12] * q[o + a21] * q[o + a33];
  const qs = new Float64Array(10);
  const errV = (x, y, z) => qs[0] * x * x + 2 * qs[1] * x * y + 2 * qs[2] * x * z + 2 * qs[3] * x + qs[4] * y * y + 2 * qs[5] * y * z + 2 * qs[6] * y + qs[7] * z * z + 2 * qs[8] * z + qs[9];
  // Error de unir los vértices a y b; deja en «res» la mejor posición del vértice resultante.
  function calcError(a, b) {
    for (let k = 0; k < 10; k++) qs[k] = Q[a * 10 + k] + Q[b * 10 + k];
    const ambosBorde = borde[a] & borde[b], d = det(qs, 0, 0, 1, 2, 1, 4, 5, 2, 5, 7);
    if (d !== 0 && !ambosBorde) {
      res[0] = -1 / d * det(qs, 0, 1, 2, 3, 4, 5, 6, 5, 7, 8);
      res[1] = 1 / d * det(qs, 0, 0, 2, 3, 1, 5, 6, 2, 7, 8);
      res[2] = -1 / d * det(qs, 0, 0, 1, 3, 1, 4, 6, 2, 5, 8);
      return errV(res[0], res[1], res[2]);
    }
    const ax = P[3 * a], ay = P[3 * a + 1], az = P[3 * a + 2], bx = P[3 * b], by = P[3 * b + 1], bz = P[3 * b + 2];
    const mx = (ax + bx) / 2, my = (ay + by) / 2, mz = (az + bz) / 2;
    const e1 = errV(ax, ay, az), e2 = errV(bx, by, bz), e3 = errV(mx, my, mz), e = Math.min(e1, e2, e3);
    if (e === e1) { res[0] = ax; res[1] = ay; res[2] = az; } else if (e === e2) { res[0] = bx; res[1] = by; res[2] = bz; } else { res[0] = mx; res[1] = my; res[2] = mz; }
    return e;
  }
  function errTri(t) {
    let m = Infinity;
    for (let j = 0; j < 3; j++) { const e = calcError(TV[3 * t + j], TV[3 * t + (j + 1) % 3]); TE[4 * t + j] = e; if (e < m) m = e; }
    TE[4 * t + 3] = m;
  }
  function actualizarMalla(iter) {
    if (iter > 0) { // quitar triángulos borrados
      let d = 0;
      for (let t = 0; t < nt; t++) if (!Tdel[t]) {
        if (d !== t) { for (let k = 0; k < 3; k++) { TV[3 * d + k] = TV[3 * t + k]; TN[3 * d + k] = TN[3 * t + k]; } for (let k = 0; k < 4; k++) TE[4 * d + k] = TE[4 * t + k]; }
        Tdel[d] = 0; Tsucio[d] = 0; d++;
      }
      nt = d;
    }
    if (iter === 0) {
      for (let t = 0; t < nt; t++) {
        const a = TV[3 * t], b = TV[3 * t + 1], c = TV[3 * t + 2];
        const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2];
        const vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        TN[3 * t] = nx; TN[3 * t + 1] = ny; TN[3 * t + 2] = nz;
        const dd = -(nx * P[3 * a] + ny * P[3 * a + 1] + nz * P[3 * a + 2]);
        const m = [nx * nx, nx * ny, nx * nz, nx * dd, ny * ny, ny * nz, ny * dd, nz * nz, nz * dd, dd * dd];
        for (let j = 0; j < 3; j++) { const o = TV[3 * t + j] * 10; for (let k = 0; k < 10; k++) Q[o + k] += m[k]; }
      }
      for (let t = 0; t < nt; t++) errTri(t);
    }
    // referencias vértice → triángulos
    tcount.fill(0);
    for (let i = 0; i < nt * 3; i++) tcount[TV[i]]++;
    let s = 0; for (let v = 0; v < nv; v++) { tstart[v] = s; s += tcount[v]; tcount[v] = 0; }
    if (cap < s) { cap = s + 1024; refT = new Int32Array(cap); refV = new Int8Array(cap); }
    for (let t = 0; t < nt; t++) for (let j = 0; j < 3; j++) { const v = TV[3 * t + j], r = tstart[v] + tcount[v]++; refT[r] = t; refV[r] = j; }
    nref = s;
    if (iter === 0) { // vértices de borde (aristas con una sola cara): no se mueven fuera del borde
      const cuenta = new Map();
      for (let v = 0; v < nv; v++) {
        cuenta.clear();
        for (let k = 0; k < tcount[v]; k++) { const t = refT[tstart[v] + k]; for (let j = 0; j < 3; j++) { const id = TV[3 * t + j]; if (id !== v) cuenta.set(id, (cuenta.get(id) || 0) + 1); } }
        for (const c of cuenta.values()) if (c === 1) { borde[v] = 1; break; }
      }
    }
  }
  let borr0 = new Uint8Array(64), borr1 = new Uint8Array(64);
  // ¿Unir a→p voltea alguna cara vecina? (marca en «borr» las que desaparecen)
  function volteado(px, py, pz, i0, i1, borr) {
    for (let k = 0; k < tcount[i0]; k++) {
      const t = refT[tstart[i0] + k]; if (Tdel[t]) continue;
      const s = refV[tstart[i0] + k], id1 = TV[3 * t + (s + 1) % 3], id2 = TV[3 * t + (s + 2) % 3];
      if (id1 === i1 || id2 === i1) { borr[k] = 1; continue; }
      let ax = P[3 * id1] - px, ay = P[3 * id1 + 1] - py, az = P[3 * id1 + 2] - pz, l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l;
      let bx = P[3 * id2] - px, by = P[3 * id2 + 1] - py, bz = P[3 * id2 + 2] - pz; l = Math.hypot(bx, by, bz) || 1; bx /= l; by /= l; bz /= l;
      if (Math.abs(ax * bx + ay * by + az * bz) > 0.999) return true;
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; l = Math.hypot(nx, ny, nz) || 1;
      borr[k] = 0;
      if ((nx * TN[3 * t] + ny * TN[3 * t + 1] + nz * TN[3 * t + 2]) / l < 0.2) return true;
    }
    return false;
  }
  // Condición de enlace: los dos vértices deben compartir exactamente dos vecinos (o uno en un borde).
  const sello = new Int32Array(nv); let marca = 0;
  function enlaceValido(i0, i1) {
    marca++;
    for (let k = 0; k < tcount[i0]; k++) { const t = refT[tstart[i0] + k]; if (Tdel[t]) continue; for (let j = 0; j < 3; j++) sello[TV[3 * t + j]] = marca; }
    let comunes = 0; marca++; const m1 = marca;
    for (let k = 0; k < tcount[i1]; k++) {
      const t = refT[tstart[i1] + k]; if (Tdel[t]) continue;
      for (let j = 0; j < 3; j++) { const v = TV[3 * t + j]; if (v === i0 || v === i1) continue; if (sello[v] === m1 - 1) { comunes++; sello[v] = m1; } }
    }
    return comunes === (borde[i0] && borde[i1] ? 1 : 2);
  }
  let borrados = 0;
  function actualizarTriangulos(i0, v, borr) {
    const n = tcount[v], s0 = tstart[v];
    for (let k = 0; k < n; k++) {
      const t = refT[s0 + k], j = refV[s0 + k]; if (Tdel[t]) continue;
      if (borr[k]) { Tdel[t] = 1; borrados++; continue; }
      TV[3 * t + j] = i0; Tsucio[t] = 1; errTri(t); pushRef(t, j);
    }
  }
  const total0 = nt;
  let iter = 0, quietas = 0;
  for (; iter < 100; iter++) {
    if (total0 - borrados <= objetivo) break;
    if (iter % 5 === 0) actualizarMalla(iter);
    Tsucio.fill(0, 0, nt);
    // el umbral sube en cada vuelta, pero nunca pasa del error permitido (más allá ya se notaría en la forma)
    const umbral = Math.min(1e-9 * Math.pow(iter + 3, 7), maxError), antesVuelta = borrados;
    for (let t = 0; t < nt; t++) {
      if (TE[4 * t + 3] > umbral || Tdel[t] || Tsucio[t]) continue;
      for (let j = 0; j < 3; j++) {
        if (TE[4 * t + j] >= umbral) continue;
        const i0 = TV[3 * t + j], i1 = TV[3 * t + (j + 1) % 3];
        if (borde[i0] !== borde[i1]) continue;
        if (!enlaceValido(i0, i1)) continue; // evitaría pliegues en «T» (aristas compartidas por más de dos caras)
        calcError(i0, i1); const px = res[0], py = res[1], pz = res[2];
        if (borr0.length < tcount[i0]) borr0 = new Uint8Array(tcount[i0] * 2);
        if (borr1.length < tcount[i1]) borr1 = new Uint8Array(tcount[i1] * 2);
        borr0.fill(0, 0, tcount[i0]); borr1.fill(0, 0, tcount[i1]);
        if (volteado(px, py, pz, i0, i1, borr0) || volteado(px, py, pz, i1, i0, borr1)) continue;
        P[3 * i0] = px; P[3 * i0 + 1] = py; P[3 * i0 + 2] = pz;
        for (let k = 0; k < 10; k++) Q[i0 * 10 + k] += Q[i1 * 10 + k];
        const ini = nref;
        actualizarTriangulos(i0, i0, borr0); actualizarTriangulos(i0, i1, borr1);
        const n = nref - ini;
        if (n <= tcount[i0]) { refT.copyWithin(tstart[i0], ini, ini + n); refV.copyWithin(tstart[i0], ini, ini + n); }
        else tstart[i0] = ini;
        tcount[i0] = n;
        break;
      }
      if (total0 - borrados <= objetivo) break;
    }
    if (umbral === maxError && borrados === antesVuelta && iter % 5 !== 4) { if (++quietas > 1) break; } else quietas = 0;
    if (iter % 5 === 4) postMessage({ progreso: Math.min(.99, borrados / Math.max(1, total0 - objetivo)) });
  }
  // compactar
  const usado = new Int32Array(nv).fill(-1); let m = 0, d = 0;
  for (let t = 0; t < nt; t++) if (!Tdel[t]) { for (let k = 0; k < 3; k++) TV[3 * d + k] = TV[3 * t + k]; d++; }
  nt = d;
  for (let i = 0; i < nt * 3; i++) { const v = TV[i]; if (usado[v] < 0) usado[v] = m++; }
  return { usado, m, TV: TV.subarray(0, nt * 3), nt };
}

function mensajeSimplificar(data) {
  const { id, pos, idx, col, objetivo, tolerancia } = data;
  try {
    const s = soldarParaSimplificar(pos, idx, col);
    // trabajar en una escala con diagonal 1 para que los umbrales sirvan para cualquier tamaño de modelo
    const k = 1 / s.diag, P = s.P;
    for (let i = 0; i < P.length; i += 3) { P[i] = (P[i] - s.min[0]) * k; P[i + 1] = (P[i + 1] - s.min[1]) * k; P[i + 2] = (P[i + 2] - s.min[2]) * k; }
    const antes = (idx ? idx.length : pos.length) / 3;
    const r = simplificarMalla(P, s.T, objetivo, tolerancia * tolerancia);
    const out = new Float32Array(r.m * 3), outC = s.C ? new Float32Array(r.m * 3) : null;
    for (let v = 0; v < r.usado.length; v++) { const u = r.usado[v]; if (u < 0) continue;
      out[3 * u] = P[3 * v] / k + s.min[0]; out[3 * u + 1] = P[3 * v + 1] / k + s.min[1]; out[3 * u + 2] = P[3 * v + 2] / k + s.min[2];
      if (outC) { outC[3 * u] = s.C[3 * v]; outC[3 * u + 1] = s.C[3 * v + 1]; outC[3 * u + 2] = s.C[3 * v + 2]; } }
    const outI = new Uint32Array(r.nt * 3); for (let i = 0; i < outI.length; i++) outI[i] = r.usado[r.TV[i]];
    const transfer = [out.buffer, outI.buffer]; if (outC) transfer.push(outC.buffer);
    postMessage({ id, pos: out, idx: outI, col: outC, antes, despues: r.nt }, transfer);
  } catch (e) { postMessage({ id, error: String(e && e.message || e) }); }
}

// ===================== Trabajador (Web Worker) =====================
// Este mismo archivo se carga como trabajador para las tareas pesadas sin congelar la app:
// partes por la forma («forma») y simplificación de mallas («simplificar», hoy desactivada).
if (typeof WorkerGlobalScope !== 'undefined' && typeof self !== 'undefined' && self instanceof WorkerGlobalScope) {
  let prep = null, clave = null;
  self.onmessage = ({ data }) => {
    if (data.tipo === 'simplificar') { mensajeSimplificar(data); return; }
    if (data.tipo === 'partesForma') {
      try { const r = partesPorForma({ pos: data.pos, tri: data.tri }, { gemela: data.gemela }); postMessage({ id: data.id, etiquetas: r.etiquetas, total: r.total, niveles: r.niveles }, [r.etiquetas.buffer, ...(r.niveles ? [r.niveles.unidades.buffer, r.niveles.h.buffer] : [])]); }
      catch (e) { postMessage({ id: data.id, error: String(e && e.message || e) }); }
      return;
    }
    const { id, detalle } = data;
    try {
      if (data.pos) { prep = prepararForma({ pos: data.pos, tri: data.tri }, { gemela: data.gemela }); clave = data.clave; }
      if (!prep || data.clave !== clave) throw new Error('Falta el modelo');
      const r = partirForma(prep, detalle);
      postMessage({ id, etiquetas: r.etiquetas }, [r.etiquetas.buffer]);
    } catch (e) { postMessage({ id, error: String(e && e.message || e) }); }
  };
}
