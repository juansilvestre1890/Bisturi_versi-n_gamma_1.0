// Separación inteligente.
// 1) Propone las piezas: cada zona conectada de un mismo color y cada parte suelta es una pieza.
//    (No reconoce qué es una cabeza o un brazo: se guía por colores y partes sueltas.)
// 2) Las muestra en colores distintos y deja editarlas con el pincel: pieza activa, borrador,
//    «Nueva pieza».
// 3) «Separar» corta exactamente por el borde entre colores y deja piezas cerradas
//    («Objeto 1», «Objeto 2»…); «Cancelar» deja el modelo como estaba.
import { soldar, topologia as topologiaBase, componentes, orientar, extraer, centroides } from './nucleo-malla.js?v=2.12';
// La misma malla se consulta muchas veces (bordes de cada zona, llaves, falda…): se guarda su vecindad.
const _topo = new WeakMap();
function topologia(m) { const k = m.tri, r = _topo.get(k); if (r && r.n === k.length && r.p === m.pos) return r.t; const t = topologiaBase(m); _topo.set(k, { n: k.length, p: m.pos, t }); return t; }
import { pincel } from './nucleo-seleccion.js?v=2.10';
import { cortarPorSeleccion, cerrarAgujeros } from './nucleo-corte.js?v=2.10';
import { cortarPorPlano } from './nucleo-plano.js?v=2.10';
import { pegarFuera, cruzaCuadrado } from './plano-finito.js?v=20261108p';
import { analizar } from './nucleo-malla.js?v=2.12';
import earcut, { deviation } from './earcut.js';
import { separarVoxeles } from './separar-voxeles.js?v=20261208l';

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

// ===================== Corte plano local =====================
// Lo que hace bien el corte plano, llevado a la separación: si la tapa normal no se puede cerrar,
// se mira cada borde de la zona. Si un borde es casi plano (cuello, muñeca, cintura, tobillo), se
// corta con ese plano, solo en esa zona (las secciones fuera del cuadrado se vuelven a pegar).
// La tapa sale plana y es la misma para las dos piezas, así que encajan y quedan cerradas.
// Si algún borde se ondula demasiado o el resultado no queda limpio, devuelve null y se usa la cuña.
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
export function cortePlanoLocal(malla, mask, col, L, { tol = .12, flexible = false, tolMax = .3, maxError = .1 } = {}) {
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
  return { piezas: out, metodo: optimizado ? 'plano optimizado' : 'plano local', planos: planos.length, error };
}

// ===================== Falda con fondo plano =====================
// Para bordes ondulados (cuello de una chaqueta, borde de una manga): de cada tramo del borde baja o
// sube un planito recto (perpendicular al plano medio del borde) hasta ese plano medio; ahí se cierra
// con una tapa plana. Esa superficie (falda + tapa) se hace una sola vez y la reciben las dos piezas,
// una por cada lado, así las tapas son idénticas y encajan. Se comprueba que la superficie no se sale
// del modelo ni cruza otra parte, que las dos piezas quedan cerradas y que las dos tapas coinciden punto
// por punto; si algo falla devuelve null y se usa el método siguiente (la cuña).
function segCruzaTri(P, a, b, t0, t1, t2) {
  // Möller–Trumbore con el segmento a→b (sin contar los extremos).
  const e1x = P[t1] - P[t0], e1y = P[t1 + 1] - P[t0 + 1], e1z = P[t1 + 2] - P[t0 + 2], e2x = P[t2] - P[t0], e2y = P[t2 + 1] - P[t0 + 1], e2z = P[t2 + 2] - P[t0 + 2];
  const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2];
  const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
  if (Math.abs(det) < 1e-20) return false;
  const inv = 1 / det, sx = P[a] - P[t0], sy = P[a + 1] - P[t0 + 1], sz = P[a + 2] - P[t0 + 2], u = (sx * px + sy * py + sz * pz) * inv;
  if (u < 1e-7 || u > 1 - 1e-7) return false;
  const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv;
  if (v < 1e-7 || u + v > 1 - 1e-7) return false;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
  return t > 1e-6 && t < 1 - 1e-6;
}
function trisCruzan(P, A, B) { // A, B: índices de vértice ×3 (desplazados) de dos triángulos
  for (let k = 0; k < 3; k++) if (segCruzaTri(P, A[k], A[(k + 1) % 3], B[0], B[1], B[2]) || segCruzaTri(P, B[k], B[(k + 1) % 3], A[0], A[1], A[2])) return true;
  return false;
}
// ¿Está el punto dentro de la malla cerrada? (suma con signo de los cruces de un rayo)
function dentroDe(P, T, x, y, z, dir) {
  let n = 0; const [dx, dy, dz] = dir;
  for (let f = 0; f < T.length; f += 3) {
    const a = 3 * T[f], b = 3 * T[f + 1], c = 3 * T[f + 2];
    const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2];
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-20) continue;
    const inv = 1 / det, sx = x - P[a], sy = y - P[a + 1], sz = z - P[a + 2], u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) continue;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
    if ((e2x * qx + e2y * qy + e2z * qz) * inv > 0) n += det > 0 ? 1 : -1;
  }
  return n !== 0; // número de vueltas (sirve también donde hay capas superpuestas)
}
export function corteFalda(malla, mask, col, L, { maxOnda = .6, encoger = .9, adentro = .03 } = {}) {
  const no = k => { globalThis.__falda = k; return null; };
  const P0 = malla.pos, T = malla.tri, nf = T.length / 3, nV = P0.length / 3;
  const bucles = bordesZona(malla, mask); if (!bucles || !bucles.length || bucles.length > 12) return no(1);
  const entrada = analizar(malla);
  // Vértices nuevos (la falda baja hasta el plano) y triángulos de la superficie de corte S,
  // orientados como los necesita la pieza de la zona.
  const extra = [], S = [], dueno = []; let nNuevo = nV;
  // Normal de cada vértice del borde (para que la falda salga primero hacia dentro, perpendicular a la superficie).
  const enBorde = new Map(); for (const b of bucles) for (const v of b) enBorde.set(v, [0, 0, 0]);
  for (let f = 0; f < nf; f++) {
    const a = T[3 * f], b2 = T[3 * f + 1], c = T[3 * f + 2]; if (!enBorde.has(a) && !enBorde.has(b2) && !enBorde.has(c)) continue;
    const ux = P0[3 * b2] - P0[3 * a], uy = P0[3 * b2 + 1] - P0[3 * a + 1], uz = P0[3 * b2 + 2] - P0[3 * a + 2], vx = P0[3 * c] - P0[3 * a], vy = P0[3 * c + 1] - P0[3 * a + 1], vz = P0[3 * c + 2] - P0[3 * a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, b2, c]) { const N = enBorde.get(v); if (N) { N[0] += nx; N[1] += ny; N[2] += nz; } }
  }
  for (const N of enBorde.values()) { const l = Math.hypot(N[0], N[1], N[2]) || 1; N[0] /= l; N[1] /= l; N[2] /= l; }
  for (let bi = 0; bi < bucles.length; bi++) {
    const b = bucles[bi]; if (b.length < 6 || b.length > 6000) return no(2);
    const pl = planoDePuntos(P0, b), tam = Math.max(pl.tam, 1e-9);
    if (pl.dev > maxOnda * tam) return no(3); // demasiado ondulado: la falda saldría muy alta
    // Cada punto del borde se lleva al plano medio y un poco hacia el centro (así la falda queda por dentro
    // y no rozando la superficie). Los dientes del borde que vuelven hacia atrás alrededor del centro no
    // ponen punto propio en la tapa: se unen al punto anterior (así la tapa es una curva simple).
    const n = b.length, uv = new Float64Array(2 * n), ang = new Float64Array(n), R1 = new Int32Array(n), delta = adentro * tam;
    for (let i = 0; i < n; i++) {
      const v = b[i], N = enBorde.get(v), x0 = P0[3 * v] - delta * N[0], y0 = P0[3 * v + 1] - delta * N[1], z0 = P0[3 * v + 2] - delta * N[2];
      if (delta > 0) { R1[i] = nNuevo++; extra.push(x0, y0, z0); } else R1[i] = v;
      const dx = x0 - pl.c[0], dy = y0 - pl.c[1], dz = z0 - pl.c[2];
      uv[2 * i] = encoger * (dx * pl.u[0] + dy * pl.u[1] + dz * pl.u[2]); uv[2 * i + 1] = encoger * (dx * pl.w[0] + dy * pl.w[1] + dz * pl.w[2]);
      ang[i] = Math.atan2(uv[2 * i + 1], uv[2 * i]);
    }
    let vuelta = 0; const acum = new Float64Array(n);
    for (let i = 1; i < n; i++) { let d = ang[i] - ang[i - 1]; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; vuelta += d; acum[i] = vuelta; }
    { let d = ang[0] - ang[n - 1]; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; vuelta += d; }
    if (Math.abs(Math.abs(vuelta) - 2 * Math.PI) > .5) return no(4); // el borde no rodea su centro
    const sg = Math.sign(vuelta), paso = 1e-3, k = new Int32Array(n), guardados = [0]; let ult = 0;
    for (let i = 1; i < n; i++) { const a = sg * acum[i]; if (a > ult + paso && a < 2 * Math.PI - paso) { guardados.push(i); ult = a; } k[i] = guardados.length - 1; }
    const m = guardados.length; if (m < 6) return no(5);
    const Q = new Int32Array(m);
    for (let t = 0; t < m; t++) {
      const i = guardados[t], x = uv[2 * i], y = uv[2 * i + 1];
      Q[t] = nNuevo++;
      for (let c = 0; c < 3; c++) extra.push(pl.c[c] + x * pl.u[c] + y * pl.w[c]);
    }
    // Falda: un planito por cada tramo del borde.
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, qi = Q[k[i]], qj = Q[k[j]];
      let vi = b[i], vj = b[j];
      if (delta > 0) { const ri = R1[i], rj = R1[j]; S.push(vj, vi, ri, vj, ri, rj); dueno.push(bi, bi); vi = ri; vj = rj; } // primer tramo, hacia dentro
      S.push(vj, vi, qi); dueno.push(bi);
      if (qj !== qi) { S.push(vj, qi, qj); dueno.push(bi); }
    }
    // Tapa plana: los puntos guardados, recorridos al revés.
    const ring = [], idx = []; for (let t = m - 1; t >= 0; t--) { const i = guardados[t]; ring.push(uv[2 * i], uv[2 * i + 1]); idx.push(Q[t]); }
    const tr = earcut(ring); if (!tr.length || deviation(ring, null, 2, tr) > 1e-6) return no(6);
    let A2 = 0; for (let i = 0; i < m; i++) { const j = (i + 1) % m; A2 += ring[2 * i] * ring[2 * j + 1] - ring[2 * j] * ring[2 * i + 1]; }
    for (let t = 0; t < tr.length; t += 3) {
      const i = tr[t], j = tr[t + 1], kk = tr[t + 2];
      const s = (ring[2 * j] - ring[2 * i]) * (ring[2 * kk + 1] - ring[2 * i + 1]) - (ring[2 * j + 1] - ring[2 * i + 1]) * (ring[2 * kk] - ring[2 * i]);
      if ((s > 0) === (A2 > 0)) S.push(idx[i], idx[j], idx[kk]); else S.push(idx[i], idx[kk], idx[j]);
      dueno.push(bi);
    }
  }
  const nV2 = nNuevo, P = new Float64Array(nV2 * 3); P.set(P0); P.set(extra, nV * 3);
  const nS = S.length / 3;
  // 1) La superficie no puede cruzar la malla ni la falda de otro borde.
  {
    let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const v of S) for (let k = 0; k < 3; k++) { const x = P[3 * v + k]; if (x < mn[k]) mn[k] = x; if (x > mx[k]) mx[k] = x; }
    const R = 32, tam = [0, 1, 2].map(k => Math.max(mx[k] - mn[k], 1e-9) / R), celda = (x, k) => Math.min(R - 1, Math.max(0, Math.floor((x - mn[k]) / tam[k])));
    const cajas = new Map(); // celda → lista de triángulos (mallas: f; superficie: nf + s)
    const meterTri = (id, a, b, c) => {
      const lo = [0, 1, 2].map(k => Math.min(P[3 * a + k], P[3 * b + k], P[3 * c + k])), hi = [0, 1, 2].map(k => Math.max(P[3 * a + k], P[3 * b + k], P[3 * c + k]));
      for (let k = 0; k < 3; k++) if (hi[k] < mn[k] || lo[k] > mx[k]) return;
      const i0 = celda(lo[0], 0), i1 = celda(hi[0], 0), j0 = celda(lo[1], 1), j1 = celda(hi[1], 1), k0 = celda(lo[2], 2), k1 = celda(hi[2], 2);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) { const c = (i * R + j) * R + k; let l = cajas.get(c); if (!l) cajas.set(c, l = []); l.push(id); }
    };
    for (let f = 0; f < nf; f++) meterTri(f, T[3 * f], T[3 * f + 1], T[3 * f + 2]);
    for (let s = 0; s < nS; s++) meterTri(nf + s, S[3 * s], S[3 * s + 1], S[3 * s + 2]);
    const visto = new Int32Array(nf + nS).fill(-1), vert = id => id < nf ? [T[3 * id], T[3 * id + 1], T[3 * id + 2]] : [S[3 * (id - nf)], S[3 * (id - nf) + 1], S[3 * (id - nf) + 2]];
    for (let s = 0; s < nS; s++) {
      const a = S[3 * s], b = S[3 * s + 1], c = S[3 * s + 2];
      const lo = [0, 1, 2].map(k => Math.min(P[3 * a + k], P[3 * b + k], P[3 * c + k])), hi = [0, 1, 2].map(k => Math.max(P[3 * a + k], P[3 * b + k], P[3 * c + k]));
      const A3 = [3 * a, 3 * b, 3 * c];
      for (let i = celda(lo[0], 0); i <= celda(hi[0], 0); i++) for (let j = celda(lo[1], 1); j <= celda(hi[1], 1); j++) for (let k = celda(lo[2], 2); k <= celda(hi[2], 2); k++) {
        const l = cajas.get((i * R + j) * R + k); if (!l) continue;
        for (const id of l) {
          if (visto[id] === s) continue; visto[id] = s;
          if (id >= nf && dueno[id - nf] === dueno[s]) continue; // misma falda: no se cruza (borde simple)
          const V = vert(id); if (V.includes(a) || V.includes(b) || V.includes(c)) continue; // se tocan en el borde
          if (trisCruzan(P, A3, [3 * V[0], 3 * V[1], 3 * V[2]])) return no(7);
        }
      }
    }
  }
  // 2) La tapa debe quedar dentro del modelo (no por fuera).
  if (entrada.cerrada) {
    const dirs = [[.5773, .5774, .5775], [-.6, .64, .48], [.36, -.48, .8]];
    let tapas = 0;
    for (let s = 0; s < nS && tapas < 3; s += Math.max(1, Math.floor(nS / 7))) {
      const a = 3 * S[3 * s], b = 3 * S[3 * s + 1], c = 3 * S[3 * s + 2];
      const x = (P[a] + P[b] + P[c]) / 3, y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
      let si = 0; for (const d of dirs) if (dentroDe(P0, T, x, y, z, d)) si++;
      if (si < 2) return no(8);
      tapas++;
    }
  }
  // 3) Las dos piezas: la zona con S, el resto con S al revés (la misma superficie).
  const cuenta = [new Map(), new Map()]; for (let f = 0; f < nf; f++) { const m = cuenta[mask[f] ? 0 : 1]; m.set(col[f], (m.get(col[f]) || 0) + 1); }
  const cP = [...cuenta[0]].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0, cR = [...cuenta[1]].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  const triA = [], triB = [], colA = [], colB = [];
  for (let f = 0; f < nf; f++) { (mask[f] ? triA : triB).push(T[3 * f], T[3 * f + 1], T[3 * f + 2]); (mask[f] ? colA : colB).push(col[f]); }
  const nA0 = colA.length, nB0 = colB.length;
  for (let s = 0; s < nS; s++) { triA.push(S[3 * s], S[3 * s + 1], S[3 * s + 2]); colA.push(cP); triB.push(S[3 * s], S[3 * s + 2], S[3 * s + 1]); colB.push(cR); }
  const compactar = tri => { const mapa = new Int32Array(nV2).fill(-1), lista = []; const t = Uint32Array.from(tri, v => { if (mapa[v] < 0) { mapa[v] = lista.length; lista.push(v); } return mapa[v]; }); const p = new Float32Array(lista.length * 3); lista.forEach((v, i) => { p[3 * i] = P[3 * v]; p[3 * i + 1] = P[3 * v + 1]; p[3 * i + 2] = P[3 * v + 2]; }); return { pos: p, tri: t }; };
  const mA = compactar(triA), mB = compactar(triB);
  const anA = analizar(mA), anB = analizar(mB);
  if (!anA.cerrada) return no(9);
  if (entrada.cerrada && !anB.cerrada) return no(10);
  // 4) Comprobación: las tapas de las dos piezas son la misma superficie, punto por punto.
  const huellas = (m, desdeF, alReves) => {
    const out = [], Pm = m.pos, Tm = m.tri, r = x => Math.round(x * 1e5);
    for (let f = desdeF; f < Tm.length / 3; f++) {
      const t = [Tm[3 * f], Tm[3 * f + 1], Tm[3 * f + 2]]; if (alReves) [t[1], t[2]] = [t[2], t[1]];
      const p = t.map(v => `${r(Pm[3 * v])},${r(Pm[3 * v + 1])},${r(Pm[3 * v + 2])}`);
      let k = 0; for (let i = 1; i < 3; i++) if (p[i] < p[k]) k = i; // mismo triángulo aunque empiece por otro vértice
      out.push(p[k] + '|' + p[(k + 1) % 3] + '|' + p[(k + 2) % 3]);
    }
    return out.sort().join(';');
  };
  if (huellas(mA, nA0, false) !== huellas(mB, nB0, true)) return no(11);
  // Cada parte suelta, por separado.
  const partes = (m, c, lado) => {
    const comp = componentes(m, topologia(m)); if (comp.n === 1) return [{ lado, malla: m, color: Int16Array.from(c) }];
    const g = Array.from({ length: comp.n }, () => []); for (let f = 0; f < comp.id.length; f++) g[comp.id[f]].push(f);
    return g.map(caras => ({ lado, malla: extraer(m.pos, m.tri, caras), color: Int16Array.from(caras, f => c[f]) }));
  };
  return { piezas: [...partes(mA, colA, 'seleccion'), ...partes(mB, colB, 'resto')], metodo: 'falda plana', planos: bucles.length };
}


// Llaves para la separación por vóxeles: por cada borde de una pieza pendiente, el plano que más coincide con
// la pintura (hombro) y, metida «pared» hacia dentro, la forma de la llave que entra en la pieza vecina.
// Las caras del corte salen planas: el hombro, una pared plana por cada lado del polígono de la llave y el fondo.
export function llavesPara(malla, grupo, resto, pared) {
  const P = malla.pos, T = malla.tri, nf = T.length / 3, Gm = topologia(malla).gemela, salida = [];
  let caras = null;
  const gs = [...new Set(grupo)].filter(g => g < resto);
  for (const g of gs) {
    const mask = Uint8Array.from(grupo, x => x === g ? 1 : 0), bucles = bordesZona(malla, mask); if (!bucles || bucles.length > 12) continue;
    for (const b of bucles) {
      if (b.length < 6) continue;
      // grupo del otro lado del borde
      const enB = new Set(b), cuenta = new Map(); for (let hh = 0; hh < T.length; hh++) { const f = (hh / 3) | 0, gg = Gm[hh]; if (!mask[f] || gg < 0 || mask[(gg / 3) | 0] || !enB.has(T[hh])) continue; const o2 = grupo[(gg / 3) | 0]; cuenta.set(o2, (cuenta.get(o2) || 0) + 1); }
      let otro = resto, nmax = -1; for (const [x, y] of cuenta) if (y > nmax) { nmax = y; otro = x; }
      const pl0 = planoDePuntos(P, b), tam = Math.max(pl0.tam, 1e-9);
      let pl = pl0; // aunque el borde sea muy ondulado se usa el plano que más coincide con la pintura
      if (pl0.dev > .05 * tam) {
        if (!caras) { const c = new Float32Array(nf * 3), a = new Float32Array(nf), ids = new Uint32Array(nf); for (let f = 0; f < nf; f++) { const i = 3 * T[3 * f], j = 3 * T[3 * f + 1], k = 3 * T[3 * f + 2]; for (let q = 0; q < 3; q++) c[3 * f + q] = (P[i + q] + P[j + q] + P[k + q]) / 3; const ux = P[j] - P[i], uy = P[j + 1] - P[i + 1], uz = P[j + 2] - P[i + 2], vx = P[k] - P[i], vy = P[k + 1] - P[i + 1], vz = P[k + 2] - P[i + 2]; a[f] = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; ids[f] = f; } caras = { c, a, ids }; }
        pl = mejorPlano(malla, mask, b, pl0, caras);
      }
      let { c, u, w, n } = pl;
      // n hacia la pieza g
      let lado = 0; for (let f = 0; f < nf; f++) { if (!mask[f]) continue; const a = 3 * T[3 * f]; const dx = P[a] - c[0], dy = P[a + 1] - c[1], dz = P[a + 2] - c[2]; if (dx * dx + dy * dy + dz * dz > 2.25 * tam * tam) continue; lado += Math.sign(dx * n[0] + dy * n[1] + dz * n[2]); }
      if (lado < 0) { n = n.map(x => -x); [u, w] = [w, u]; }
      const ext = [], ang = []; let hmax = 0;
      for (const v of b) { const dx = P[3 * v] - c[0], dy = P[3 * v + 1] - c[1], dz = P[3 * v + 2] - c[2]; const x = dx * u[0] + dy * u[1] + dz * u[2], y = dx * w[0] + dy * w[1] + dz * w[2]; ext.push(x, y); ang.push(Math.atan2(y, x)); hmax = Math.max(hmax, dx * n[0] + dy * n[1] + dz * n[2]); }
      // Polígono de la llave: los puntos del borde que avanzan alrededor del centro, metidos «pared» hacia dentro y simplificados.
      let ins = null;
      { const m = b.length; let vuelta = 0; const acum = [0]; for (let i = 1; i < m; i++) { let d = ang[i] - ang[i - 1]; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; vuelta += d; acum.push(vuelta); }
        { let d = ang[0] - ang[m - 1]; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; vuelta += d; }
        if (Math.abs(Math.abs(vuelta) - 2 * Math.PI) < .5) {
          const sg = Math.sign(vuelta), pts = [[ext[0], ext[1]]]; let ult = 0, ok = true;
          for (let i = 1; i < m; i++) { const a = sg * acum[i]; if (a > ult + 1e-3 && a < 2 * Math.PI - 1e-3) { pts.push([ext[2 * i], ext[2 * i + 1]]); ult = a; } }
          const dentro = pts.map(([x, y]) => { const r = Math.hypot(x, y), r2 = r - pared; if (r2 < pared) ok = false; return [x * r2 / (r || 1), y * r2 / (r || 1)]; });
          if (ok && dentro.length >= 3) {
            // Douglas-Peucker cerrado
            const tol = Math.max(pared * .5, tam * .015), keep = new Uint8Array(dentro.length);
            const dp = (i, j) => { let md = 0, mi = -1; const [ax, ay] = dentro[i], [bx, by] = dentro[j % dentro.length], ex = bx - ax, ey = by - ay, l = Math.hypot(ex, ey) || 1e-30; for (let k = i + 1; k < j; k++) { const [px, py] = dentro[k]; const d = Math.abs((px - ax) * ey - (py - ay) * ex) / l; if (d > md) { md = d; mi = k; } } if (md > tol && mi > 0) { keep[mi] = 1; dp(i, mi); dp(mi, j); } };
            const mitad = (dentro.length / 2) | 0; keep[0] = 1; keep[mitad] = 1; dp(0, mitad); dp(mitad, dentro.length);
            const pol = []; dentro.forEach((p, i) => { if (keep[i]) pol.push(p[0], p[1]); });
            if (pol.length >= 6) ins = pol;
          }
        }
      }
      // ¿Objeto puesto encima de otra pieza (estetoscopio, diadema, corbata)? Alrededor del borde, la superficie
      // de la otra pieza sigue de lado, casi paralela al plano del corte. En una unión de tipo anillo (pierna con
      // cinturón, tobillo con zapato) la otra pieza sigue hacia arriba o abajo, casi perpendicular al plano.
      let accesorio = false;
      { const R = Math.max(tam * .5, 1e-9), lejos = new Set(b); let sx = 0, sw = 0;
        // caras de la otra pieza a menos de R/2 del borde (por vecindad, dos o tres anillos)
        const vf = new Map(); let frente = [...b];
        for (let anillo = 0; anillo < 6 && frente.length; anillo++) {
          const nuevo = [];
          for (let f = 0; f < nf; f++) { const a = T[3 * f], b2 = T[3 * f + 1], c2 = T[3 * f + 2]; if (!lejos.has(a) && !lejos.has(b2) && !lejos.has(c2)) continue; if (vf.has(f)) continue; vf.set(f, 1);
            if (grupo[f] === otro) { const ux = P[3 * b2] - P[3 * a], uy = P[3 * b2 + 1] - P[3 * a + 1], uz = P[3 * b2 + 2] - P[3 * a + 2], vx = P[3 * c2] - P[3 * a], vy = P[3 * c2 + 1] - P[3 * a + 1], vz = P[3 * c2 + 2] - P[3 * a + 2]; const nx2 = uy * vz - uz * vy, ny2 = uz * vx - ux * vz, nz2 = ux * vy - uy * vx, ar = Math.hypot(nx2, ny2, nz2); if (ar > 0) { sx += Math.abs(nx2 * n[0] + ny2 * n[1] + nz2 * n[2]); sw += ar; } }
            for (const v of [a, b2, c2]) if (!lejos.has(v)) nuevo.push(v); }
          for (const v of nuevo) lejos.add(v); frente = nuevo;
        }
        // y además el objeto es delgado: sobresale poco del plano comparado con su tamaño
        let alto = 0; for (let f = 0; f < nf; f++) { if (!mask[f]) continue; const v = 3 * T[3 * f], dx = P[v] - c[0], dy = P[v + 1] - c[1], dz = P[v + 2] - c[2]; const hh = dx * n[0] + dy * n[1] + dz * n[2]; if (hh > alto && dx * dx + dy * dy + dz * dz - hh * hh < tam * tam) alto = hh; }
        accesorio = sw > 0 && sx / sw > .6 && alto < .25 * tam; }
      salida.push({ g, otro, c, u, w, n, ext, ins, pared, hmax, tam, accesorio });
    }
  }
  // Un mismo borde aparece desde las dos piezas: se deja una sola llave (la de la pieza más pequeña, que entra en la más grande).
  const caras2 = new Map(); for (const g of grupo) caras2.set(g, (caras2.get(g) || 0) + 1);
  return salida.filter(k => !salida.some(o => o !== k && o.g === k.otro && o.otro === k.g && Math.hypot(o.c[0] - k.c[0], o.c[1] - k.c[1], o.c[2] - k.c[2]) < .5 * Math.max(o.tam, k.tam) && (caras2.get(o.g) < caras2.get(k.g) || (caras2.get(o.g) === caras2.get(k.g) && o.g < k.g))));
}

// ===================== Borde suave (MeshLib) =====================
// El borde pintado va por las aristas de los triángulos (en escalones). Para las zonas que se ven desde un
// lado (un parche: botón, ojo, corbata, el estetoscopio sobre el pecho), el borde se convierte en una curva
// suave y MeshLib corta la superficie exactamente por ella (partiendo los triángulos que haga falta). La
// zona pasa a ser lo que queda dentro de esa curva; después se corta con los métodos de siempre. Los bordes
// que dan la vuelta (cuello, puños) no se pueden proyectar desde un lado: esos se quedan como estaban.
export async function suavizarBorde(malla, mask, col, L, { pasadas = 3, ventana = 4 } = {}) {
  const no = k => { globalThis.__suave = k; return null; };
  const P0 = malla.pos, T0 = malla.tri, nf0 = T0.length / 3;
  const bucles = bordesZona(malla, mask); if (!bucles || !bucles.length || bucles.length > 8) return no(1);
  // grupo del otro lado del borde (para las caras que dejan la zona)
  const Gm = topologia(malla).gemela, cuentaO = new Map();
  for (let hh = 0; hh < T0.length; hh++) { const f = (hh / 3) | 0, g = Gm[hh]; if (!mask[f] || g < 0 || mask[(g / 3) | 0]) continue; const c = col[(g / 3) | 0]; cuentaO.set(c, (cuentaO.get(c) || 0) + 1); }
  let colOtro = 0, nmax = -1; for (const [c, k] of cuentaO) if (k > nmax) { nmax = k; colOtro = c; }
  const planes = [];
  for (const b of bucles) {
    if (b.length < 8 || b.length > 20000) return no(2);
    const pl = planoDePuntos(P0, b), tam = Math.max(pl.tam, 1e-9), enB = new Set(b);
    // ¿se ve desde un lado? las caras junto al borde miran casi todas hacia el mismo lado del plano
    let sN = 0, sA = 0;
    for (let f = 0; f < nf0; f++) { const a = T0[3 * f], b2 = T0[3 * f + 1], c = T0[3 * f + 2]; if (!enB.has(a) && !enB.has(b2) && !enB.has(c)) continue;
      const ux = P0[3 * b2] - P0[3 * a], uy = P0[3 * b2 + 1] - P0[3 * a + 1], uz = P0[3 * b2 + 2] - P0[3 * a + 2], vx = P0[3 * c] - P0[3 * a], vy = P0[3 * c + 1] - P0[3 * a + 1], vz = P0[3 * c + 2] - P0[3 * a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; sN += nx * pl.n[0] + ny * pl.n[1] + nz * pl.n[2]; sA += Math.hypot(nx, ny, nz); }
    const mira = sA > 0 ? sN / sA : 0; if (Math.abs(mira) < .6) return no(3);
    const sg = Math.sign(mira), n = pl.n.map(x => x * sg), u = sg > 0 ? pl.u : pl.w, w = sg > 0 ? pl.w : pl.u; // (n = u × w)
    // curva suave en el plano: promedio móvil del borde, varias pasadas
    const m = b.length; let X = new Float64Array(m), Y = new Float64Array(m); let hmax = -Infinity;
    b.forEach((v, i) => { const dx = P0[3 * v] - pl.c[0], dy = P0[3 * v + 1] - pl.c[1], dz = P0[3 * v + 2] - pl.c[2]; X[i] = dx * u[0] + dy * u[1] + dz * u[2]; Y[i] = dx * w[0] + dy * w[1] + dz * w[2]; hmax = Math.max(hmax, dx * n[0] + dy * n[1] + dz * n[2]); });
    for (let it = 0; it < pasadas; it++) { const X2 = new Float64Array(m), Y2 = new Float64Array(m); for (let i = 0; i < m; i++) { let sx = 0, sy = 0; for (let k = -ventana; k <= ventana; k++) { const j = (i + k + m) % m; sx += X[j]; sy += Y[j]; } X2[i] = sx / (2 * ventana + 1); Y2[i] = sy / (2 * ventana + 1); } X = X2; Y = Y2; }
    // la curva no se puede cruzar a sí misma
    for (let i = 0; i < m; i++) for (let j = i + 2; j < m; j++) { if (i === 0 && j === m - 1) continue;
      const ax = X[i], ay = Y[i], bx = X[(i + 1) % m], by = Y[(i + 1) % m], cx = X[j], cy = Y[j], dx = X[(j + 1) % m], dy = Y[(j + 1) % m];
      if (Math.max(ax, bx) < Math.min(cx, dx) || Math.max(cx, dx) < Math.min(ax, bx) || Math.max(ay, by) < Math.min(cy, dy) || Math.max(cy, dy) < Math.min(ay, by)) continue;
      const o = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
      if ((o(cx, cy, dx, dy, ax, ay) > 0) !== (o(cx, cy, dx, dy, bx, by) > 0) && (o(ax, ay, bx, by, cx, cy) > 0) !== (o(ax, ay, bx, by, dx, dy) > 0)) return no(4); }
    const cierra = globalThis.__cierra ?? 1, alto = hmax + .2 * tam, cont = new Float32Array(3 * (m + cierra));
    for (let i = 0; i < m + cierra; i++) { const k = i % m; for (let q = 0; q < 3; q++) cont[3 * i + q] = pl.c[q] + X[k] * u[q] + Y[k] * w[q] + alto * n[q]; }
    planes.push({ c: pl.c, u, w, n, X, Y, tam, cont });
  }
  // cortes (uno por borde, cada uno desde su lado)
  const { cortarPorProyeccion } = await import('./nucleo-meshlib.js?v=20261208a');
  let pos = P0, tri = Int32Array.from(T0), padre = Int32Array.from({ length: nf0 }, (_, i) => i);
  const curva = new Int32Array(0); let curvaDe = []; // vértice → número de borde (los nuevos)
  for (let bi = 0; bi < planes.length; bi++) {
    const pl = planes[bi], vivas = []; for (let f = 0; f < tri.length / 3; f++) if (tri[3 * f] >= 0) vivas.push(tri[3 * f], tri[3 * f + 1], tri[3 * f + 2]);
    // (MeshLib recibe solo las caras vivas; se guarda qué cara es cada una)
    const idx = []; for (let f = 0; f < tri.length / 3; f++) if (tri[3 * f] >= 0) idx.push(f);
    const r = await cortarPorProyeccion(pos, vivas, [pl.cont], pl.n.map(x => -x));
    const nfV = r.nfViejos, nvV = r.nvViejos, T = r.tri, Pn = r.pos, nfN = T.length / 3;
    // padre de cada cara: las que siguen igual, el suyo; las nuevas, el de la cara partida que las contiene
    const padre2 = new Int32Array(nfN).fill(-1), borradas = [];
    for (let f = 0; f < nfV; f++) { if (T[3 * f] >= 0) padre2[f] = padre[idx[f]]; else borradas.push(f); }
    if (nfN > nfV) {
      const vivasF = vivas; // triángulos de antes, por número de cara viva
      const cent = f => { const a = 3 * T[3 * f], b2 = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2]; return [(Pn[a] + Pn[b2] + Pn[c]) / 3, (Pn[a + 1] + Pn[b2 + 1] + Pn[c + 1]) / 3, (Pn[a + 2] + Pn[b2 + 2] + Pn[c + 2]) / 3]; };
      const dentroTri = (f, p) => { const a = 3 * vivasF[3 * f], b2 = 3 * vivasF[3 * f + 1], c = 3 * vivasF[3 * f + 2];
        const e1 = [Pn[b2] - Pn[a], Pn[b2 + 1] - Pn[a + 1], Pn[b2 + 2] - Pn[a + 2]], e2 = [Pn[c] - Pn[a], Pn[c + 1] - Pn[a + 1], Pn[c + 2] - Pn[a + 2]], q = [p[0] - Pn[a], p[1] - Pn[a + 1], p[2] - Pn[a + 2]];
        const d00 = e1[0] * e1[0] + e1[1] * e1[1] + e1[2] * e1[2], d01 = e1[0] * e2[0] + e1[1] * e2[1] + e1[2] * e2[2], d11 = e2[0] * e2[0] + e2[1] * e2[1] + e2[2] * e2[2], d20 = q[0] * e1[0] + q[1] * e1[1] + q[2] * e1[2], d21 = q[0] * e2[0] + q[1] * e2[1] + q[2] * e2[2], den = d00 * d11 - d01 * d01 || 1e-30;
        const v = (d11 * d20 - d01 * d21) / den, ww = (d00 * d21 - d01 * d20) / den, nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], ln = Math.hypot(...nn) || 1e-30, dist = Math.abs(q[0] * nn[0] + q[1] * nn[1] + q[2] * nn[2]) / ln;
        return v >= -1e-4 && ww >= -1e-4 && v + ww <= 1 + 1e-4 ? dist : Infinity; };
      for (let f = nfV; f < nfN; f++) { const p = cent(f); let mejor = Infinity, pf = -1; for (const d of borradas) { const e = dentroTri(d, p); if (e < mejor) { mejor = e; pf = d; } } padre2[f] = pf >= 0 ? padre[idx[pf]] : -1; }
    }
    if (padre2.some((x, f) => x < 0 && T[3 * f] >= 0)) return no(5);
    for (let v = nvV; v < Pn.length / 3; v++) curvaDe[v] = bi;
    // la curva también puede pasar justo por un vértice de antes: los vecinos de la curva que caen sobre ella
    { const dist2D = v => { const x0 = Pn[3 * v] - pl.c[0], y0 = Pn[3 * v + 1] - pl.c[1], z0 = Pn[3 * v + 2] - pl.c[2], x = x0 * pl.u[0] + y0 * pl.u[1] + z0 * pl.u[2], y = x0 * pl.w[0] + y0 * pl.w[1] + z0 * pl.w[2], m = pl.X.length; let d = Infinity;
        for (let i = 0; i < m; i++) { const j = (i + 1) % m, ex = pl.X[j] - pl.X[i], ey = pl.Y[j] - pl.Y[i], l2 = ex * ex + ey * ey || 1e-30, t = Math.max(0, Math.min(1, ((x - pl.X[i]) * ex + (y - pl.Y[i]) * ey) / l2)); d = Math.min(d, Math.hypot(x - pl.X[i] - t * ex, y - pl.Y[i] - t * ey)); } return d; };
      for (let vuelta = 0; vuelta < 20; vuelta++) {
        const cand = new Set(); for (let f = 0; f < T.length / 3; f++) { if (T[3 * f] < 0) continue; const vs = [T[3 * f], T[3 * f + 1], T[3 * f + 2]]; if (vs.some(v => curvaDe[v] === bi)) for (const v of vs) if (curvaDe[v] === undefined) cand.add(v); }
        let mas = 0; for (const v of cand) if (dist2D(v) < 2e-3 * pl.tam) { curvaDe[v] = bi; mas++; }
        if (!mas) break; } }
    pos = Pn; tri = T; padre = padre2;
  }
  // caras vivas y su vecindad
  const nf = tri.length / 3, viva = f => tri[3 * f] >= 0;
  const esCurva = v => curvaDe[v] !== undefined;
  // Triángulos muy finos junto a la curva (un vértice de antes casi encima de ella): ese vértice se junta con
  // el punto de la curva más cercano, si ningún triángulo de alrededor se da la vuelta. Así la tapa no falla.
  {
    let suma = 0, cu = 0; for (let f = 0; f < nf; f += Math.max(1, Math.floor(nf / 4000))) if (viva(f)) { const a = tri[3 * f], b = tri[3 * f + 1]; suma += Math.hypot(pos[3 * a] - pos[3 * b], pos[3 * a + 1] - pos[3 * b + 1], pos[3 * a + 2] - pos[3 * b + 2]); cu++; }
    const lim = .35 * suma / Math.max(cu, 1), caras = new Map();
    for (let f = 0; f < nf; f++) if (viva(f)) for (let k = 0; k < 3; k++) { const v = tri[3 * f + k]; let l = caras.get(v); if (!l) caras.set(v, l = []); l.push(f); }
    const d3 = (a, b) => Math.hypot(pos[3 * a] - pos[3 * b], pos[3 * a + 1] - pos[3 * b + 1], pos[3 * a + 2] - pos[3 * b + 2]);
    const nrm = (a, b, c, P = pos) => { const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2], vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
    for (const [v, fs] of caras) {
      if (esCurva(v)) continue;
      let mejor = -1, md = lim; for (const f of fs) for (let k = 0; k < 3; k++) { const c = tri[3 * f + k]; if (c !== v && esCurva(c)) { const d = d3(v, c); if (d < md) { md = d; mejor = c; } } }
      if (mejor < 0) continue;
      // ¿se da la vuelta algún triángulo si v pasa a ser «mejor»?
      let ok = true;
      for (const f of fs) { if (!viva(f)) continue; const t = [tri[3 * f], tri[3 * f + 1], tri[3 * f + 2]]; if (t.includes(mejor)) continue; const t2 = t.map(x => x === v ? mejor : x), n0 = nrm(...t), n1 = nrm(...t2); if (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] <= 0) { ok = false; break; } }
      if (!ok) continue;
      for (const f of fs) { if (!viva(f)) continue; for (let k = 0; k < 3; k++) if (tri[3 * f + k] === v) tri[3 * f + k] = mejor; const t = [tri[3 * f], tri[3 * f + 1], tri[3 * f + 2]]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) tri[3 * f] = tri[3 * f + 1] = tri[3 * f + 2] = -1; else { let l = caras.get(mejor); l.push(f); } }
    }
    const lmed = suma / Math.max(cu, 1);
    const juntar = (quita, queda) => { for (const f of caras.get(quita) || []) { if (!viva(f)) continue; for (let k = 0; k < 3; k++) if (tri[3 * f + k] === quita) tri[3 * f + k] = queda; const t = [tri[3 * f], tri[3 * f + 1], tri[3 * f + 2]]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) tri[3 * f] = tri[3 * f + 1] = tri[3 * f + 2] = -1; else caras.get(queda).push(f); } caras.set(quita, []); };
    // Puntos de la curva demasiado juntos (más que media arista): se juntan; así los tramos del borde
    // tienen un largo parecido a las aristas del modelo (la tapa usa ese largo para meterse hacia dentro).
    for (let vuelta = 0; vuelta < 4; vuelta++) {
      let hechos = 0;
      for (let f = 0; f < nf; f++) { if (!viva(f)) continue; for (let k = 0; k < 3; k++) { const a = tri[3 * f + k], b = tri[3 * f + (k + 1) % 3]; if (!viva(f)) break; if (esCurva(a) && esCurva(b) && curvaDe[a] === curvaDe[b] && d3(a, b) < .5 * lmed) {
        // (solo si ningún triángulo de alrededor se da la vuelta)
        let ok = true; for (const g of caras.get(b) || []) { if (!viva(g)) continue; const t = [tri[3 * g], tri[3 * g + 1], tri[3 * g + 2]]; if (t.includes(a)) continue; const t2 = t.map(x => x === b ? a : x), n0 = nrm(...t), n1 = nrm(...t2); if (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] <= 0) { ok = false; break; } }
        if (ok) { juntar(b, a); hechos++; } } } }
      if (!hechos) break;
    }
    for (let vuelta = 0; vuelta < 5; vuelta++) {
      let hechos = 0;
      for (let f = 0; f < nf; f++) {
        if (!viva(f)) continue; const t = [tri[3 * f], tri[3 * f + 1], tri[3 * f + 2]], n = nrm(...t), A = Math.hypot(...n) / 2;
        if (A > 1e-4 * lmed * lmed) continue;
        let k = 0, dmin = Infinity; for (let q = 0; q < 3; q++) { const d = d3(t[q], t[(q + 1) % 3]); if (d < dmin) { dmin = d; k = q; } }
        const a = t[k], b = t[(k + 1) % 3];
        if (esCurva(a) && !esCurva(b)) juntar(b, a); else if (esCurva(b) && !esCurva(a)) juntar(a, b); else juntar(b, a);
        hechos++;
      }
      if (!hechos) break;
    }
  }
  const barrera = (a, b) => { if (!esCurva(a) || !esCurva(b) || curvaDe[a] !== curvaDe[b]) return false;
    // el tramo debe ir por la curva (no una cuerda entre dos puntos de la curva)
    const pl = planes[curvaDe[a]], mx = (pos[3 * a] + pos[3 * b]) / 2 - pl.c[0], my = (pos[3 * a + 1] + pos[3 * b + 1]) / 2 - pl.c[1], mz = (pos[3 * a + 2] + pos[3 * b + 2]) / 2 - pl.c[2];
    const x = mx * pl.u[0] + my * pl.u[1] + mz * pl.u[2], y = mx * pl.w[0] + my * pl.w[1] + mz * pl.w[2], m = pl.X.length; let d = Infinity;
    for (let i = 0; i < m; i++) { const j = (i + 1) % m, ex = pl.X[j] - pl.X[i], ey = pl.Y[j] - pl.Y[i], l2 = ex * ex + ey * ey || 1e-30, t = Math.max(0, Math.min(1, ((x - pl.X[i]) * ex + (y - pl.Y[i]) * ey) / l2)); d = Math.min(d, Math.hypot(x - pl.X[i] - t * ex, y - pl.Y[i] - t * ey)); }
    return d < 2e-2 * pl.tam; };
  const arista = new Map(), clave = (a, b) => a < b ? a * 4294967296 + b : b * 4294967296 + a;
  for (let f = 0; f < nf; f++) if (viva(f)) for (let k = 0; k < 3; k++) { const key = clave(tri[3 * f + k], tri[3 * f + (k + 1) % 3]); let l = arista.get(key); if (!l) arista.set(key, l = []); l.push(f); }
  // semillas: caras de la zona que no se tocaron y no estaban junto al borde
  const enBorde = new Set(); for (const b of bucles) for (const v of b) enBorde.add(v);
  const nueva = new Uint8Array(nf), pila = [];
  for (let f = 0; f < Math.min(nf, nf0); f++) if (viva(f) && padre[f] === f && mask[f] && ![0, 1, 2].some(k => enBorde.has(tri[3 * f + k]))) { nueva[f] = 1; pila.push(f); }
  if (!pila.length) return no(6);
  while (pila.length) { const f = pila.pop(); for (let k = 0; k < 3; k++) { const a = tri[3 * f + k], b = tri[3 * f + (k + 1) % 3]; if (barrera(a, b)) continue; for (const g of arista.get(clave(a, b)) || []) if (!nueva[g]) { nueva[g] = 1; pila.push(g); } } }
  // comprobaciones: la zona nueva se parece a la de antes y su borde va todo por la curva
  let aV = 0, aN = 0; for (let f = 0; f < nf0; f++) if (mask[f]) aV++; for (let f = 0; f < nf; f++) if (nueva[f]) aN++;
  for (const [key, l] of arista) if (l.length === 2 && nueva[l[0]] !== nueva[l[1]]) { const a = Math.floor(key / 4294967296), b = key % 4294967296; if (!barrera(a, b)) return no(7); }
  // (se compara por número de caras originales que cubre)
  const cubre = new Set(); for (let f = 0; f < nf; f++) if (nueva[f]) cubre.add(padre[f]);
  if (globalThis.__dbgV) { let nb = 0; for (const [key] of arista) { const a = Math.floor(key / 4294967296), b = key % 4294967296; if (barrera(a, b)) nb++; } console.log('suave: zona antes', aV, 'cubre', cubre.size, 'caras nuevas', aN, 'vértices curva', curvaDe.filter(x => x !== undefined).length, 'aristas barrera', nb, 'semillas'); }
  if (globalThis.__dbgV) { const grado = new Map(); for (const [key] of arista) { const a = Math.floor(key / 4294967296), b = key % 4294967296; if (barrera(a, b)) { grado.set(a, (grado.get(a) || 0) + 1); grado.set(b, (grado.get(b) || 0) + 1); } }
    const raros = []; curvaDe.forEach((x, v) => { if (x !== undefined && grado.get(v) !== 2) raros.push([v, grado.get(v) || 0]); }); console.log('vértices de la curva con grado ≠ 2:', JSON.stringify(raros.slice(0, 10)));
    for (const [v] of raros.slice(0, 4)) { const vec = []; for (const [key] of arista) { const a = Math.floor(key / 4294967296), b = key % 4294967296; if (a === v || b === v) { const o = a === v ? b : a; vec.push([o, curvaDe[o] !== undefined ? 'C' : '-', +Math.hypot(pos[3 * o] - pos[3 * v], pos[3 * o + 1] - pos[3 * v + 1], pos[3 * o + 2] - pos[3 * v + 2]).toExponential(2)]); } } console.log(v, JSON.stringify(vec)); } }
  if (cubre.size < .7 * aV || cubre.size > 1.3 * aV + 50) return no(8);
  // malla compacta, colores y zona nueva
  const mapa = new Int32Array(pos.length / 3).fill(-1), lista = [], triN = [], colN = [], maskN = [];
  for (let f = 0; f < nf; f++) { if (!viva(f)) continue; for (let k = 0; k < 3; k++) { const v = tri[3 * f + k]; if (mapa[v] < 0) { mapa[v] = lista.length; lista.push(v); } triN.push(mapa[v]); }
    let c = col[padre[f]]; const enZ = nueva[f]; if (enZ && ((c / 64) | 0) !== L) c = L * 64 + (c & 63); else if (!enZ && ((c / 64) | 0) === L) c = colOtro; colN.push(c); maskN.push(enZ); }
  const posN = new Float32Array(lista.length * 3); lista.forEach((v, i) => { posN[3 * i] = pos[3 * v]; posN[3 * i + 1] = pos[3 * v + 1]; posN[3 * i + 2] = pos[3 * v + 2]; });
  const res = { pos: posN, tri: Uint32Array.from(triN) };
  if (!analizar(res).cerrada) return no(9);
  return { malla: res, col: Int16Array.from(colN), mask: Uint8Array.from(maskN), bordes: planes.length };
}

// Límites según el equipo: en tablets y móviles la memoria es mucho menor y el navegador cierra la página
// si se pasa. iOS no informa la memoria, así que se supone poca.
export function limitesEquipo() {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  if (!nav) return { tipo: 'pc', maxCeldas: 16e6, maxTri: Infinity, suaves: true };
  const ios = /iPhone|iPad|iPod/.test(nav.userAgent || '') || (/Macintosh/.test(nav.userAgent || '') && nav.maxTouchPoints > 1);
  const iphone = /iPhone|iPod/.test(nav.userAgent || ''), mem = Number(nav.deviceMemory) || 0;
  if (iphone || (mem && mem <= 2)) return { tipo: 'movil', maxCeldas: 3e6, maxTri: 75e4, suaves: false };
  if (ios || (mem && mem <= 4)) return { tipo: 'tablet', maxCeldas: 6e6, maxTri: 15e5, suaves: true };
  return { tipo: 'pc', maxCeldas: 16e6, maxTri: Infinity, suaves: true };
}
export async function separar(m, etiquetas, mat, { progreso = () => {}, profundidades = null, comprobar = null, cuna = null, pared = 1.2, holgura = .3, suaves = true, limpiar = true, limites = null } = {}) {
  const lim = limites || limitesEquipo();
  if (!lim.suaves) suaves = false;
  // Modelo muy grande para este equipo: se usan los métodos más ligeros (sin bordes suaves).
  if (m.tri.length / 3 > lim.maxTri) { suaves = false; progreso('Modelo grande para este equipo: se usan los cortes más ligeros…'); }
  const nf = m.tri.length / 3, col = new Int16Array(nf);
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
  let paso = 0;
  // Dos vueltas: primero los cortes limpios (tapa normal o corte plano local), que dejan el resto cerrado;
  // las piezas que no se pudieron así se sacan al final con la cuña (que deja el resto con defectos y,
  // si fuera antes, impediría los cortes limpios de las demás).
  const pendientes = [];
  for (const L of usadas) {
    paso++; const sig = []; let falta = false;
    for (const p of cola) {
      const mask = Uint8Array.from(p.col, c => ((c / 64) | 0) === L ? 1 : 0), n = mask.reduce((s, x) => s + x, 0);
      if (!n) { sig.push(p); continue; }
      if (n === mask.length) { meter(L, p); continue; }
      progreso(`Separando la pieza ${paso} de ${usadas.length}…`);
      await new Promise(r => setTimeout(r, 0));
      const D = profundidades?.get(L);
      // Borde suave: si la zona es un parche que se ve desde un lado, su borde pasa a ser una curva suave.
      // Primero se prueba la tapa con el borde suave; si no sale, todo sigue con el borde de siempre.
      let r = null;
      if (!(D > 0) && suaves) { try { const sv = await suavizarBorde(p.malla, mask, p.col, L); if (sv) { r = cortarPorSeleccion(sv.malla, sv.mask, { color: sv.col }); r.suave = true; } } catch (e) { r = null; if (globalThis.__dbgV) console.log('borde suave no sirvió', e.message?.slice(0, 80)); } }
      if (!r) try { r = D > 0 ? cortarConProfundidad(p.malla, mask, D, p.col, { comprobar, nombre: `«Objeto ${L + 1}»` }) : cortarPorSeleccion(p.malla, mask, { color: p.col }); }
      catch (err) {
        // La tapa cosida no es segura: se prueba el corte plano local (bordes casi planos).
        if (!(D > 0)) { try { r = cortePlanoLocal(p.malla, mask, p.col, L); } catch (e) { r = null; } }
        // Borde ondulado: falda con fondo plano (misma tapa para las dos piezas).
        if (!r && !(D > 0)) { try { r = corteFalda(p.malla, mask, p.col, L); } catch (e) { r = null; } }
        // Borde ondulado: plano optimizado (el corte sigue el plano que más coincide con la pintura).
        if (!r && !(D > 0)) { try { r = cortePlanoLocal(p.malla, mask, p.col, L, { flexible: true }); } catch (e) { r = null; } }
        if (!r && !cuna) throw err;
      }
      if (!r) { sig.push(p); falta = true; continue; } // queda para la cuña, al final
      for (const q of r.piezas) (q.lado === 'seleccion' ? meter(L, { malla: q.malla, col: q.color }) : sig.push({ malla: q.malla, col: q.color }));
    }
    cola = sig; if (falta) pendientes.push(L);
  }
  // Las que quedan: todas a la vez con vóxeles (sólido de verdad, tapas compartidas, piezas cerradas).
  // Si no sale bien, se usa la cuña como antes.
  const conVox = pendientes.filter(L => !(profundidades?.get(L) > 0));
  if (conVox.length) {
    const num = new Map(conVox.map((L, i) => [L, i])), resto = conVox.length, sig = [];
    if (globalThis.__dbgV) console.log('conVox (Objeto n-1)', conVox, 'resto', resto, 'ultima', ultima);
    try {
      const salen = [];
      for (const p of cola) {
        const grupo = Int32Array.from(p.col, c => num.get((c / 64) | 0) ?? resto);
        if (!grupo.some(g => g < resto)) { sig.push(p); continue; }
        if (grupo.every(g => g === grupo[0])) { if (grupo[0] < resto) salen.push([conVox[grupo[0]], p]); else sig.push(p); continue; }
        let llaves = []; try { llaves = llavesPara(p.malla, grupo, resto, pared); } catch (e) { llaves = []; }
        const r = await separarVoxeles(p.malla, grupo, p.col, { progreso, llaves, holgura, maxCeldas: lim.maxCeldas });
        for (const q of r.piezas) {
          { const a = analizar(q.malla); if (!a.cerrada) throw new Error(`pieza abierta g${q.grupo} t${a.triangulos} ab${a.abiertas} nv${a.noVariedad} inv${a.invertidas} vol${a.volumen}`); }
          if (q.grupo < resto) salen.push([conVox[q.grupo], { malla: q.malla, col: q.color }]); else sig.push({ malla: q.malla, col: q.color });
        }
      }
      for (const [L, x] of salen) meter(L, x);
      cola = sig; pendientes.splice(0, pendientes.length, ...pendientes.filter(L => !num.has(L)));
    } catch (err) { console.warn('Vóxeles: no se pudo, se usa la cuña', err); }
  }
  paso = 0;
  for (const L of pendientes) {
    paso++; const sig = [];
    for (const p of cola) {
      const mask = Uint8Array.from(p.col, c => ((c / 64) | 0) === L ? 1 : 0), n = mask.reduce((s, x) => s + x, 0);
      if (!n) { sig.push(p); continue; }
      if (n === mask.length) { meter(L, p); continue; }
      progreso(`Separando con cuña la pieza ${paso} de ${pendientes.length}…`);
      await new Promise(r => setTimeout(r, 0));
      const D = profundidades?.get(L);
      let r;
      try { r = D > 0 ? cortarConProfundidad(p.malla, mask, D, p.col, { comprobar, nombre: `«Objeto ${L + 1}»` }) : cortarPorSeleccion(p.malla, mask, { color: p.col }); }
      catch (err) {
        if (!(D > 0)) { try { r = cortePlanoLocal(p.malla, mask, p.col, L); } catch (e) { r = null; } }
        // Borde ondulado: falda con fondo plano (misma tapa para las dos piezas).
        if (!r && !(D > 0)) { try { r = corteFalda(p.malla, mask, p.col, L); } catch (e) { r = null; } }
        // Borde ondulado: plano optimizado (el corte sigue el plano que más coincide con la pintura).
        if (!r && !(D > 0)) { try { r = cortePlanoLocal(p.malla, mask, p.col, L, { flexible: true }); } catch (e) { r = null; } }
        if (!r) {
          // Se corta con la estrategia del Bisturí cuña (sólido cerrado y resta).
          r = await cuna(p.malla, mask, p.col, D, m2 => D > 0 ? cortarConProfundidad(p.malla, m2, D, p.col, { comprobar, nombre: `«Objeto ${L + 1}»` }) : cortarPorSeleccion(p.malla, m2, { color: p.col }));
        }
      }
      for (const q of r.piezas) (q.lado === 'seleccion' ? meter(L, { malla: q.malla, col: q.color }) : sig.push({ malla: q.malla, col: q.color }));
    }
    cola = sig;
  }
  for (const p of cola) meter(ultima, p);
  // Limpieza final con Manifold: quita triángulos de área casi nula (vienen a veces del modelo original o
  // del corte) que el revisor contaría como bordes abiertos. Si no se puede, la pieza queda como estaba.
  if (limpiar) {
    let NM = null; try { NM = await import('./nucleo-manifold.js?v=20261208d'); await NM.cargarManifold(); } catch (e) { NM = null; }
    if (NM) {
      let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < m.pos.length; i++) { const k = i % 3; if (m.pos[i] < mn[k]) mn[k] = m.pos[i]; if (m.pos[i] > mx[k]) mx[k] = m.pos[i]; }
      const tol = 1e-6 * Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
      progreso('Limpiando las piezas…'); await new Promise(r => setTimeout(r, 0));
      for (const lista of salida.values()) for (const x of lista) {
        try { const r = NM.limpiarMalla(x.malla, x.col, tol); const ok = r && r.tri.length && analizar({ pos: r.pos, tri: r.tri }).cerrada; if (globalThis.__dbgV) console.log('limpiar', x.malla.tri.length / 3, '→', r ? r.tri.length / 3 : null, ok); if (ok) { x.malla = { pos: r.pos, tri: r.tri }; x.col = r.color; } } catch (e) { if (globalThis.__dbgV) console.log('limpiar error', e.message); }
      }
    }
  }
  return [...salida.entries()].map(([etiqueta, mallas]) => ({ etiqueta, mallas }));
}

// ===================== Separar en segundo plano (Web Worker) =====================
// ¿Cabe la profundidad? Igual que el rayo de la página, pero sin Three.js: un rayo corto hacia dentro
// no debe tocar otra parte de la figura. Los triángulos se reparten en una rejilla (se arma la primera vez).
function comprobadorMalla(m, eps) {
  let rej = null, tam = 0, mn = null;
  const P = m.pos, T = m.tri, nf = T.length / 3;
  const armar = () => {
    mn = [Infinity, Infinity, Infinity]; const mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < mn[k]) mn[k] = P[i]; if (P[i] > mx[k]) mx[k] = P[i]; }
    tam = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 96 || 1; rej = new Map();
    for (let f = 0; f < nf; f++) {
      const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2], lo = [], hi = [];
      for (let k = 0; k < 3; k++) { lo.push(Math.floor((Math.min(P[a + k], P[b + k], P[c + k]) - mn[k]) / tam)); hi.push(Math.floor((Math.max(P[a + k], P[b + k], P[c + k]) - mn[k]) / tam)); }
      for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) { const key = (i * 1024 + j) * 1024 + k; let l = rej.get(key); if (!l) rej.set(key, l = []); l.push(f); }
    }
  };
  return (p, n, D) => {
    if (!rej) armar();
    const o = [p[0] - n[0] * eps, p[1] - n[1] * eps, p[2] - n[2] * eps], d = [-n[0], -n[1], -n[2]], far = D * 1.02;
    const e = [o[0] + d[0] * far, o[1] + d[1] * far, o[2] + d[2] * far], lo = [], hi = [];
    for (let k = 0; k < 3; k++) { lo.push(Math.floor((Math.min(o[k], e[k]) - mn[k]) / tam)); hi.push(Math.floor((Math.max(o[k], e[k]) - mn[k]) / tam)); }
    const visto = new Set();
    for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) {
      const l = rej.get((i * 1024 + j) * 1024 + k); if (!l) continue;
      for (const f of l) {
        if (visto.has(f)) continue; visto.add(f);
        const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
        const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2];
        const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-20) continue;
        const inv = 1 / det, sx = o[0] - P[a], sy = o[1] - P[a + 1], sz = o[2] - P[a + 2], u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv; if (v < 0 || u + v > 1) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t >= 0 && t <= far) return false;
      }
    }
    return true;
  };
}
// Para pasar sin copiar, cada arreglo debe tener su propio buffer (no una vista de otro, ni memoria de WASM).
const propio = a => (a.byteOffset || a.buffer.byteLength !== a.byteLength || (typeof SharedArrayBuffer !== 'undefined' && a.buffer instanceof SharedArrayBuffer)) ? a.slice() : a;
const buffersDe = partes => { const b = new Set(); for (const p of partes) for (const x of p.mallas) { x.malla = { pos: propio(x.malla.pos), tri: propio(x.malla.tri) }; b.add(x.malla.pos.buffer); b.add(x.malla.tri.buffer); if (x.col?.buffer) { x.col = propio(x.col); b.add(x.col.buffer); } } return [...b]; };
const copiaMalla = mm => ({ pos: Float32Array.from(mm.pos), tri: Uint32Array.from(mm.tri) });
// Separa en un Worker: la página no se congela, se ve el progreso y «cancelar()» lo detiene al instante.
// La cuña (que usa Three.js) se pide a la página y vuelve el resultado. Si el Worker no se puede usar,
// se separa aquí como antes.
export function separarEnTrabajador(m, etiquetas, mat, opciones = {}) {
  const { progreso = () => {}, comprobar = null, cuna = null, ...resto } = opciones;
  let w = null, cancelado = false, rechazar = null;
  const promesa = new Promise((resolve, reject) => {
    rechazar = reject;
    const local = () => { globalThis.__sepModo = 'local'; separar(m, etiquetas, mat, opciones).then(resolve, reject); };
    try { w = new Worker(new URL(import.meta.url), { type: 'module' }); } catch (e) { local(); return; }
    let arrancó = false;
    w.onerror = ev => { ev.preventDefault?.(); w.terminate(); w = null; if (cancelado) return; if (!arrancó) local(); else reject(new Error(ev.message || 'Falló el trabajo en segundo plano')); };
    w.onmessage = async ({ data }) => {
      if (data.tipo === 'listo') { arrancó = true; globalThis.__sepModo = 'trabajador'; return; }
      if (data.tipo === 'progreso') { progreso(data.texto); return; }
      if (data.tipo === 'cuna') {
        try {
          const { malla, mask, col, D, nombre } = data;
          if (!cuna) throw new Error('No se pudo separar esta zona.');
          const r = await cuna(malla, mask, col, D, m2 => D > 0 ? cortarConProfundidad(malla, m2, D, col, { comprobar, nombre }) : cortarPorSeleccion(malla, m2, { color: col }));
          const piezas = r.piezas.map(q => ({ lado: q.lado, malla: copiaMalla(q.malla), color: Int16Array.from(q.color) }));
          w?.postMessage({ tipo: 'cunaRespuesta', n: data.n, piezas }, piezas.flatMap(q => [q.malla.pos.buffer, q.malla.tri.buffer, q.color.buffer]));
        } catch (e) { w?.postMessage({ tipo: 'cunaRespuesta', n: data.n, error: String(e && e.message || e) }); }
        return;
      }
      if (data.tipo === 'fin') { w.terminate(); w = null; resolve(data.partes); return; }
      if (data.tipo === 'falla') { w.terminate(); w = null; reject(new Error(data.mensaje)); }
    };
    const mm = copiaMalla(m), et = Int32Array.from(etiquetas), ma = mat ? Int16Array.from(mat) : null;
    const lim = resto.limites || limitesEquipo();
    w.postMessage({ tipo: 'separar', pos: mm.pos, tri: mm.tri, etiquetas: et, mat: ma, conComprobar: !!comprobar, opciones: { ...resto, limites: lim } },
      [mm.pos.buffer, mm.tri.buffer, et.buffer, ...(ma ? [ma.buffer] : [])]);
  });
  promesa.cancelar = () => { cancelado = true; if (w) { w.terminate(); w = null; } rechazar?.(Object.assign(new Error('Cancelado'), { cancelado: true })); };
  return promesa;
}
// Lado del Worker.
async function separarDentro(data) {
  const m = { pos: data.pos, tri: data.tri }, pend = new Map(); let n = 0;
  self.__cunaPend = pend;
  let diag = 0; { const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < m.pos.length; i++) { const k = i % 3; if (m.pos[i] < mn[k]) mn[k] = m.pos[i]; if (m.pos[i] > mx[k]) mx[k] = m.pos[i]; } diag = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]); }
  const cuna = (malla, mask, col, D) => new Promise((res, rej) => {
    const k = ++n; pend.set(k, { res, rej });
    const mm = copiaMalla(malla), mk = Uint8Array.from(mask), cc = Int16Array.from(col);
    postMessage({ tipo: 'cuna', n: k, malla: mm, mask: mk, col: cc, D, nombre: 'la pieza' }, [mm.pos.buffer, mm.tri.buffer, mk.buffer, cc.buffer]);
  });
  try {
    const partes = await separar(m, data.etiquetas, data.mat, { ...data.opciones, progreso: texto => postMessage({ tipo: 'progreso', texto }), cuna, comprobar: data.conComprobar ? comprobadorMalla(m, diag * 1e-4) : null });
    postMessage({ tipo: 'fin', partes }, buffersDe(partes));
  } catch (e) { postMessage({ tipo: 'falla', mensaje: String(e && e.message || e) }); }
}

export function setupSeparacionInteligente(ctx) {
  const { THREE, scene, renderer, camera, orbit, status } = ctx;
  const $ = id => document.getElementById(id);
  const lienzo = renderer.domElement, caja = lienzo.parentElement;
  let estado = null; // {target, m, topo, cent, origen, inv, etiquetas, total, activa, vista, ...}

  // ---------- barra inferior ----------
  const barra = document.createElement('div');
  barra.className = 'si-barra'; barra.hidden = true;
  barra.innerHTML = `<div class="si-fila si-arriba"><div class="si-piezas" role="group" aria-label="Pieza activa"></div>
      <span class="si-fin"><button type="button" class="si-cancelar secondary">Cancelar</button>
      <button type="button" class="si-separar">Separar</button></span>
      <span class="si-menu-separar" hidden><button type="button" class="si-sep-este">Separar este</button><button type="button" class="si-sep-todo">Separar todo</button></span></div>
    <div class="si-fila">
      <button type="button" class="si-agregar" title="Pinta sobre el modelo para agregar zonas al color elegido">Agregar</button>
      <button type="button" class="si-quitar" title="Pinta sobre el modelo para quitar zonas (vuelven a «Objeto 1»)">Quitar</button>
      <button type="button" class="si-nueva">+ Nueva pieza</button>
      <button type="button" class="si-unir" title="Junta varios colores en uno solo">Unir</button>
      <button type="button" class="si-unir-cancelar secondary" hidden>Cancelar unión</button>
      <button type="button" class="si-cortar" title="Usa las herramientas de corte de la barra de arriba sobre las piezas visibles">Cortar</button>
      <span class="si-tam"><button type="button" class="si-modo secondary" title="Toca para cambiar el modo del pincel">Pincel: Trozo</button><input type="range" min="4" max="150" step="1" value="30" title="Tamaño del pincel en pantalla" aria-label="Tamaño del pincel"></span>
    </div>`;
  caja.append(barra);
  ['pointerdown', 'pointerup', 'pointermove', 'wheel'].forEach(t => barra.addEventListener(t, e => e.stopPropagation()));
  const q = s => barra.querySelector(s);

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
    arrastre = { chip, desde, hasta: desde, x0: ini.x, id: ini.id };
    chip.classList.add('arrastrando'); navigator.vibrate?.(15);
    status('Arrastra el color a su nuevo lugar y suéltalo.');
    const mover = ev => {
      if (ev.pointerId !== arrastre.id) return; ev.preventDefault();
      chip.style.transform = `translateX(${ev.clientX - arrastre.x0}px)`;
      let h = 0; for (const c of chips) { if (c === chip) continue; const r = c.getBoundingClientRect(); if (ev.clientX > r.left + r.width / 2) h++; }
      arrastre.hasta = h;
      const r = host.getBoundingClientRect(); if (ev.clientX < r.left + 30) host.scrollLeft -= 12; else if (ev.clientX > r.right - 30) host.scrollLeft += 12;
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
  function opcionesCorte() {
    const t0 = estado?.target, ray = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(), eps = (estado?.diag || 1) * 1e-4;
    // Para el rayo hacia dentro hacen falta las dos caras de los triángulos.
    let t = null; if (t0) { t0.updateWorldMatrix(true, false); t = new THREE.Mesh(t0.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); t.matrixWorld.copy(t0.matrixWorld); t.matrixAutoUpdate = false; }
    return {
      cuna: ctx.cortarConCuna,
      // grosor mínimo que imprime la boquilla (mm): paredes de la llave y de su ranura
      // (si el modelo todavía está a escala muy pequeña, se usa una parte de su tamaño)
      // holgura entre la llave y su hueco (como los encajes: ¾ de la boquilla, mínimo 0,25 mm)
      holgura: Math.min(Math.max(.25, .75 * (Number(document.getElementById('nozzle')?.value) || .4)), (estado?.diag || 1e9) * .002),
      pared: Math.min(Math.max(1.2, 4 * (Number(document.getElementById('nozzle')?.value) || .4)), (estado?.diag || 1e9) * .008),
      profundidades: estado?.prof,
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
    estado.version = (estado.version || 0) + 1; mostrarProfundidad(); demoAlDia();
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
  qp('.si-prof-auto').onclick = () => { if (!estado || estado.activa === null) return; estado.prof.delete(estado.activa); estado.version = (estado.version || 0) + 1; mostrarProfundidad(); demoAlDia(); };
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
      const version = estado.version;
      if (estado.cachePartes?.version !== version) {
        let partes = null;
        try { partes = await separarEnTrabajador(estado.m, estado.etiquetas, estado.mat, opcionesCorte()); } catch (err) { console.warn('Vista previa:', err.message); }
        if (!estado || estado.version !== version) return;
        if (partes) estado.cachePartes = { version, partes };
      }
      if (ctx.enVista) await ctx.rehacerVista();
    } finally {
      calculandoDemo = false;
      if (otraVez) { otraVez = false; demoAlDia(); }
    }
  }

  function pintarChips() {
    if (!estado?.herr) window.bisturiPincel?.ocultar();
    const host = q('.si-piezas'); host.replaceChildren();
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
      b.append(sw, `Objeto ${i + 1}`, ojo); b.onclick = () => { if (Date.now() < sinClic) return; tocarChip(i); };
      b.addEventListener('pointerdown', e => empezarArrastre(e, b));
      host.append(b);
    }
    q('.si-agregar').classList.toggle('activo', estado.herr === 'agregar');
    q('.si-quitar').classList.toggle('activo', estado.herr === 'quitar');
    q('.si-agregar').disabled = estado.activa === null || !!estado.uniendo || !!estado.cortando;
    q('.si-quitar').disabled = estado.activa === 0 || !!estado.uniendo || !!estado.cortando;
    q('.si-cortar').classList.toggle('activo', !!estado.cortando);
    for (const c of ['.si-nueva', '.si-unir', '.si-modo']) q(c).disabled = !!estado.cortando;
    const n = marcadas().length, u = q('.si-unir');
    u.classList.toggle('activo', !!estado.uniendo);
    u.textContent = estado.uniendo && n ? `Unir (${n})` : 'Unir';
    q('.si-unir-cancelar').hidden = !estado.uniendo;
    modoPintar(!!estado.herr);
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
    for (const u of estado.uniones || []) { u.destino = nuevo[u.destino]; u.marcadas = u.marcadas.map(k => nuevo[k]); for (let i = 1; i < u.cambios.length; i += 2) u.cambios[i] = nuevo[u.cambios[i]]; u.prof = u.prof.map(([k, v]) => [nuevo[k], v]); }
    estado.paleta = pal; paletaActual = pal;
    estado.version = (estado.version || 0) + 1; estado.cambios = true;
    colorear(null); aplicarOcultas(); pintarChips();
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
    const destino = lista[0], otros = new Set(lista.slice(1)), et = estado.etiquetas, cambios = [];
    for (let f = 0; f < et.length; f++) if (otros.has(et[f])) { cambios.push(f, et[f]); et[f] = destino; }
    const prof = [...otros].filter(L => estado.prof.has(L)).map(L => [L, estado.prof.get(L)]);
    for (const L of otros) estado.prof.delete(L);
    if (otros.has(estado.pequenas)) estado.pequenas = destino;
    (estado.uniones ||= []).push({ cambios, destino, prof, marcadas: lista });
    if (ctx.enVista) ctx.cerrarVista(false);
    marcar([destino]); estado.herr = null; estado.version = (estado.version || 0) + 1; estado.cambios = true;
    colorear(null); pintarChips(); ctx.abrirVista();
    status(`${lista.length} colores unidos en «Objeto ${destino + 1}». Pulsa «Separar» cuando esté listo, o «Deshacer» para volver a separarlos.`);
  }
  // «Deshacer» con la separación abierta: revierte la última unión de colores (solo las caras que no se repintaron).
  function deshacerUnion() {
    const u = estado?.uniones?.pop(); if (!u) return false;
    estado.uniendo = false;
    if (ctx.enVista) ctx.cerrarVista(false);
    const et = estado.etiquetas;
    for (let k = 0; k < u.cambios.length; k += 2) if (et[u.cambios[k]] === u.destino) et[u.cambios[k]] = u.cambios[k + 1];
    for (const [L, D] of u.prof) estado.prof.set(L, D);
    marcar([u.destino]); estado.herr = null; estado.version = (estado.version || 0) + 1;
    colorear(null); pintarChips(); ctx.abrirVista();
    status('Unión de colores deshecha.');
    return true;
  }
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
    modoPieza = !modoPieza; q('.si-modo').textContent = modoPieza ? 'Pincel: Pieza' : 'Pincel: Trozo';
    q('.si-modo').classList.toggle('activo', modoPieza);
    status(modoPieza ? 'Pincel: Pieza — cada parte suelta que toques pasa entera a la pieza activa, sin corte. El cuerpo principal no se pasa.' : 'Pincel: Trozo — pinta solo la zona que tocas.');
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
    marcar([nuevo]); estado.herr = null; pintarChips(); status(`Objeto ${estado.activa + 1}: pulsa «Agregar» y pinta sobre el modelo las zonas que van en esta pieza.`); };
  q('.si-cancelar').onclick = () => {
    // Durante el corte: se detiene el trabajo y se vuelve a pintar los colores.
    if (estado?.ocupado && estado.trabajo) {
      estado.trabajo.cancelar(); estado.trabajo = null; estado.ocupado = false;
      barra.querySelectorAll('button').forEach(x => x.disabled = false);
      return status('Separación detenida; el modelo no cambió.');
    }
    salir(); status('Separación inteligente cancelada; el modelo no cambió.');
  };
  // «Separar»: dos formas, el objeto elegido o todo.
  const menuSep = q('.si-menu-separar');
  q('.si-separar').onclick = () => {
    if (!estado) return;
    menuSep.hidden = !menuSep.hidden;
    q('.si-sep-este').disabled = estado.activa === null || estado.activa < 0;
    q('.si-sep-este').textContent = estado.activa !== null && estado.activa >= 0 ? `Separar «Objeto ${estado.activa + 1}»` : 'Separar este (elige un objeto)';
  };
  q('.si-sep-este').onclick = () => { menuSep.hidden = true; ejecutar('este'); };
  q('.si-sep-todo').onclick = () => { menuSep.hidden = true; ejecutar('todo'); };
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
    pintarChips(); barra.classList.add('si-cortando'); caja.style.setProperty('--alto-si', (barra.offsetHeight + 24) + 'px');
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
  const herenciaDe = () => ({ geo: estado.target.geometry, cent: estado.cent, etiquetas: Int32Array.from(estado.etiquetas), total: estado.total, prof: new Map(estado.prof), ocultas: new Set(estado.ocultas), paleta: estado.paleta ? estado.paleta.slice() : null });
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
      if (!estado) return false;
      const g = estado.vista.geometry, P = g.getAttribute('position').array, C = coloresPlenos(), nf = P.length / 9;
      const grupos = new Map(); for (let f = 0; f < nf; f++) { const e = estado.etiquetas[f]; let l = grupos.get(e); if (!l) grupos.set(e, l = []); l.push(f); }
      if (grupos.size < 2) { status('Solo hay una pieza: pulsa «+ Nueva pieza» y pinta la zona que quieres separar.'); return false; }
      const total = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position')), centro = total.getCenter(new THREE.Vector3()), tam = total.getSize(new THREE.Vector3()).length();
      partesVista = [];
      let i = 0;
      // Vista previa real: se calcula la separación exacta (piezas cerradas, con su tapa) sin aplicarla.
      // Si la malla no lo permite, se muestran las zonas sin tapa.
      let partes = estado.cachePartes?.version === estado.version ? estado.cachePartes.partes : null;
      if (!partes) {
        try { partes = await separarEnTrabajador(estado.m, estado.etiquetas, estado.mat, opcionesCorte()); estado.cachePartes = { version: estado.version, partes }; }
        catch (err) { if (/atraviesa/.test(err.message)) { status('No se pudo mostrar la vista previa: ' + err.message); return false; } console.warn('Vista previa sin tapas:', err.message); partes = null; }
        if (!estado) return false;
      }
      if (partes) {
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
      }
      for (const [etiqueta, caras] of grupos) {
        const pos = new Float32Array(caras.length * 9), col = new Float32Array(caras.length * 9);
        caras.forEach((f, k) => { pos.set(P.subarray(9 * f, 9 * f + 9), 9 * k); col.set(C.subarray(9 * f, 9 * f + 9), 9 * k); });
        const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gg.setAttribute('color', new THREE.BufferAttribute(col, 3)); gg.computeVertexNormals();
        const malla = new THREE.Mesh(gg, estado.vista.material); malla.raycast = () => {};
        gg.computeBoundingBox(); i++;
        scene.add(malla); partesVista.push({ malla, d: new THREE.Vector3(), etiqueta });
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
  let modoPieza = false;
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
    // «Pincel: Trozo»: un toque sin arrastrar marca el relieve completo (una ceja, un botón) hasta su pliegue.
    if (!modoPieza && estado.herr === 'agregar' && estado.activa !== null) {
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
  const pintando = () => !!estado?.herr && !ctx.enVista;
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
    if (trazo === e.pointerId) pintar(e);
  }, { capture: true });
  const fin = e => {
    dedos.delete(e.pointerId);
    if (e.pointerType === 'touch') window.bisturiPincel?.ocultar(900);
    if (espera && espera.id === e.pointerId) { espera = null; if (pintando()) toque(e); return; } // un toque pinta; dos toques seguidos deseleccionan
    if (trazo !== e.pointerId) return; trazo = null;
    if (estado) pintarChips();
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
    if (!estado || estado.cortando || pintando() || e.target !== lienzo || dedos.size > 1 || e.button !== 0) { toqueIni = null; return; }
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
    const sopa = ctx.soupInFrame(target, target.matrixWorld), s = soldar(sopa, 1e-6), m = orientar(s.malla).malla, topo = topologia(m);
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
      target.visible = false; ctx.onActivo?.(true); atenuar(target);
      barra.querySelectorAll('button').forEach(x => x.disabled = false);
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
        montar(r && r.total > 1 ? { etiquetas: r.etiquetas, total: r.total, pequenas: null } : p, !!(r && r.total > 1));
      });
      return;
    }
    montar(p, false);
    function montar(p, porForma) {
      if (conTextura) suavizarClaves(p.etiquetas, topo, 20);
      const b = new THREE.Box3().setFromBufferAttribute(new THREE.BufferAttribute(m.pos, 3));
      estado = { version: 0, cachePartes: null, prof: new Map(), marcadas: null, ocultas: new Set(), target, m, topo, cent: centroides(m), inv, mat, etiquetas: p.etiquetas, total: Math.max(p.total, 1), activa: p.total > 1 ? null : 0, diag: b.getSize(new THREE.Vector3()).length(), geo: target.geometry };
      estado.conocidas = new Set(ctx.meshes); guardados.clear();
      estado.pequenas = p.pequenas ?? null; estado.paleta = paletaActual = asignarColores(estado.etiquetas, estado.total, topo, estado.cent);
      target.visible = false; ctx.onActivo?.(true); atenuar(target);
      barra.querySelectorAll('button').forEach(x => x.disabled = false);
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
    estado.ocupado = true; barra.querySelectorAll('button').forEach(x => x.disabled = !x.classList.contains('si-cancelar'));
    // Reloj de arena mientras dura el corte (se deja pintar un fotograma antes del cálculo).
    window.bisturiEspera?.(true, 'Separando piezas…'); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
    try {
      let partes = estado.cachePartes?.version === estado.version ? estado.cachePartes.partes : null;
      if (!partes) { estado.trabajo = separarEnTrabajador(estado.m, estado.etiquetas, estado.mat, { ...opcionesCorte(), progreso: status }); partes = await estado.trabajo; }
      partes.sort((a, b) => a.etiqueta - b.etiqueta);
      const target = estado.target; salir();
      // Cada pieza se llama como su color en la barra («Objeto 3» es el color 3), también si antes se separó alguna con «Separar este».
      ctx.aplicar(target, partes, i => `Objeto ${partes[i].etiqueta + 1}`);
      status(`Separación hecha: ${partes.length} pieza(s), con el nombre de su color («Objeto …»). Toca el nombre de una pieza en la lista para cambiarlo.`);
    } catch (err) {
      if (err?.cancelado) return;
      console.error(err);
      if (estado) { estado.ocupado = false; estado.trabajo = null; barra.querySelectorAll('button').forEach(x => x.disabled = false); }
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
    estado.ocupado = true; barra.querySelectorAll('button').forEach(x => x.disabled = !x.classList.contains('si-cancelar'));
    window.bisturiEspera?.(true, `Separando «Objeto ${A + 1}»…`); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
    try {
      const et2 = Int32Array.from(estado.etiquetas, e => e === A ? A : base);
      estado.trabajo = separarEnTrabajador(estado.m, et2, estado.mat, { ...opcionesCorte(), progreso: status });
      const partes = await estado.trabajo;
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
      if (err?.cancelado) return;
      console.error(err);
      if (estado) { estado.ocupado = false; estado.trabajo = null; barra.querySelectorAll('button').forEach(x => x.disabled = false); }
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
  const api = { medirEn, apagarPincel, iniciar, salir, get activo() { return !!estado; }, get cortando() { return !!estado?.cortando; }, get estado() { return estado; }, separarAhora: ejecutar, separarEste, deshacerUnion, entrarCorte, salirCorte };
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
  if (!globalThis.SIN_AFINADO) afinarPorBordes(m, topo, fino, et, tot, vecindad);
  // numeradas de mayor a menor
  const ar = new Map(); for (let f = 0; f < nf; f++) ar.set(et[f], (ar.get(et[f]) || 0) + A[f]);
  const orden = [...ar.keys()].sort((a, b) => ar.get(b) - ar.get(a)), nuevo = new Map(orden.map((k, i) => [k, i]));
  for (let f = 0; f < nf; f++) et[f] = nuevo.get(et[f]);
  return { etiquetas: et, total: orden.length };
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
  postMessage({ tipo: 'listo' });
  self.onmessage = ({ data }) => {
    if (data.tipo === 'separar') { separarDentro(data); return; }
    if (data.tipo === 'cunaRespuesta') { const p = self.__cunaPend?.get(data.n); if (p) { self.__cunaPend.delete(data.n); if (data.error) p.rej(new Error(data.error)); else p.res({ piezas: data.piezas }); } return; }
    if (data.tipo === 'simplificar') { mensajeSimplificar(data); return; }
    if (data.tipo === 'partesForma') {
      try { const r = partesPorForma({ pos: data.pos, tri: data.tri }, { gemela: data.gemela }); postMessage({ id: data.id, etiquetas: r.etiquetas, total: r.total }, [r.etiquetas.buffer]); }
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
