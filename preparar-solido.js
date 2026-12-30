// Prepara la figura antes de la Separación inteligente (v216), para que las piezas salgan macizas. Código propio.
// 1) Si está abierta, se cosen las grietas y se tapan los agujeros (la tapa toma el color de su borde).
// 2) Lo que queda encerrado dentro de la figura (paredes de una cavidad, rellenos sueltos) se quita: por dentro
//    pasa a ser macizo. Lo que asoma por fuera, aunque sea un poco, se respeta.
// Una figura ya maciza y de una sola parte pasa tal cual, sin tocar un vértice.
import { soldar, topologia, componentes, analizar, extraer, volumenCaras } from './nucleo-malla.js?v=2.12';
import { analyzeMeshGeometry } from './mesh-quality.js';
import { repararSopa } from './reparar-rapido.js?v=20261229b';

const sopaDe = m => { const s = new Float32Array(3 * m.tri.length); for (let e = 0; e < m.tri.length; e++) for (let k = 0; k < 3; k++) s[3 * e + k] = m.pos[3 * m.tri[e] + k]; return s; };
// Repara una malla con una etiqueta por cara. Devuelve null si no queda cerrada.
export function cerrar(m, col) {
  const r = repararSopa(sopaDe(m), col), por = new Int16Array(r.posiciones.length / 9); for (const [i, n, c] of r.grupos) por.fill(c, i, i + n);
  const s = soldar(r.posiciones), t = topologia(s.malla); if (t.abiertas || t.noVariedad || t.invertidas) return null;
  return { malla: s.malla, col: Int16Array.from(s.origen, f => por[f]), informe: r.informe };
}

// Caras de cada componente que están encerradas en otra: rayos hacia +z sobre una rejilla del plano XY.
function encerradas(m, comp, grupos) {
  const P = m.pos, T = m.tri, n = grupos.length, caja = new Float64Array(6 * n); for (let c = 0; c < n; c++) caja.set([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], 6 * c);
  for (let e = 0; e < T.length; e++) { const c = comp.id[(e / 3) | 0]; for (let k = 0; k < 3; k++) { const x = P[3 * T[e] + k]; if (x < caja[6 * c + k]) caja[6 * c + k] = x; if (x > caja[6 * c + 3 + k]) caja[6 * c + 3 + k] = x; } }
  const cabe = (a, b) => { for (let k = 0; k < 3; k++) if (caja[6 * a + k] < caja[6 * b + k] || caja[6 * a + 3 + k] > caja[6 * b + 3 + k]) return false; return true; };
  const fuera = new Uint8Array(n), candidatos = [], grandes = grupos.map((g, i) => i).sort((x, y) => grupos[y].length - grupos[x].length).slice(0, 200); for (let a = 0; a < n; a++) { const l = []; for (const b of grandes) if (a !== b && grupos[b].length > grupos[a].length * .02 && cabe(a, b)) l.push(b); if (l.length) candidatos.push([a, new Set(l)]); }
  if (!candidatos.length) return fuera;
  const N = 256, ext = (k, g) => { let v = caja[k]; for (let c = 1; c < n; c++) v = g(v, caja[6 * c + k]); return v; }, x0 = ext(0, Math.min), y0 = ext(1, Math.min), px = (ext(3, Math.max) - x0) / N || 1, py = (ext(4, Math.max) - y0) / N || 1;
  const quien = new Set(candidatos.flatMap(([, s]) => [...s])), ini = new Uint32Array(N * N + 1), cel = (v, o, p) => Math.max(0, Math.min(N - 1, Math.floor((v - o) / p)));
  const recorre = fn => { for (let f = 0; f < T.length / 3; f++) { if (!quien.has(comp.id[f])) continue; const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2], i0 = cel(Math.min(P[a], P[b], P[c]), x0, px), i1 = cel(Math.max(P[a], P[b], P[c]), x0, px), j0 = cel(Math.min(P[a + 1], P[b + 1], P[c + 1]), y0, py), j1 = cel(Math.max(P[a + 1], P[b + 1], P[c + 1]), y0, py); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) fn(i * N + j, f); } };
  recorre(q => ini[q + 1]++); for (let q = 0; q < N * N; q++) ini[q + 1] += ini[q]; const w = ini.slice(), it = new Uint32Array(ini[N * N]); recorre((q, f) => { it[w[q]++] = f; });
  // vueltas de cada componente alrededor del punto: cruces con signo por encima de él
  const vueltas = (x, y, z, s) => { const q = cel(x, x0, px) * N + cel(y, y0, py), v = new Map(); for (let k = ini[q]; k < ini[q + 1]; k++) { const f = it[k], c = comp.id[f]; if (!s.has(c)) continue; const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], d = 3 * T[3 * f + 2]; const w0 = (P[b] - x) * (P[d + 1] - y) - (P[d] - x) * (P[b + 1] - y), w1 = (P[d] - x) * (P[a + 1] - y) - (P[a] - x) * (P[d + 1] - y), w2 = (P[a] - x) * (P[b + 1] - y) - (P[b] - x) * (P[a + 1] - y); if (!((w0 > 0 && w1 > 0 && w2 > 0) || (w0 < 0 && w1 < 0 && w2 < 0))) continue; if ((w0 * P[a + 2] + w1 * P[b + 2] + w2 * P[d + 2]) / (w0 + w1 + w2) > z) v.set(c, (v.get(c) || 0) + (w0 > 0 ? 1 : -1)); } for (const x of v.values()) if (x) return true; return false; };
  for (const [a, s] of candidatos) { const g = grupos[a], M = Math.min(400, g.length); let d = 0; for (let i = 0; i < M; i++) { const f = g[Math.floor((i + .5) * g.length / M)]; let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const v = 3 * T[3 * f + k], r = [.3371, .3289, .334][k]; x += r * P[v]; y += r * P[v + 1]; z += r * P[v + 2]; } if (vueltas(x, y, z, s)) d++; } if (d >= .985 * M) fuera[a] = 1; }
  return fuera;
}

// Caras que quedan al quitar lo encerrado, o null si no hay nada dentro.
export function sinInterior(m, topo) {
  const comp = componentes(m, topo); if (comp.n < 2) return null; const grupos = Array.from({ length: comp.n }, () => []); for (let f = 0; f < comp.id.length; f++) grupos[comp.id[f]].push(f);
  const quitar = encerradas(m, comp, grupos), dentro = quitar.reduce((a, x) => a + x, 0); if (!dentro) return null;
  const caras = []; for (let f = 0; f < comp.id.length; f++) if (!quitar[comp.id[f]]) caras.push(f); return { caras, dentro };
}

export async function prepararSolido(m, etiquetas, mat, progreso = () => {}) {
  const info = { agujeros: 0, dentro: 0, sinCerrar: 0 }; let et = etiquetas, mt = mat, topo = topologia(m);
  if (topo.abiertas || topo.noVariedad || topo.invertidas) {
    progreso('La figura tiene agujeros: cerrándolos antes de separar…'); await new Promise(r => setTimeout(r, 0));
    const r = cerrar(m, Int16Array.from(et, (e, f) => e * 64 + (mt[f] & 63)));
    if (r) { m = r.malla; et = Int32Array.from(r.col, c => c >> 6); mt = Int16Array.from(r.col, c => c & 63); info.agujeros = r.informe.agujeros; info.cosida = true; topo = topologia(m); }
    else info.sinCerrar = topo.abiertas + topo.noVariedad;
  }
  const comp = componentes(m, topo); if (comp.n < 2 || info.sinCerrar) return { m, etiquetas: et, mat: mt, info };
  const grupos = Array.from({ length: comp.n }, () => []); for (let f = 0; f < comp.id.length; f++) grupos[comp.id[f]].push(f);
  progreso('Buscando capas y rellenos por dentro…'); await new Promise(r => setTimeout(r, 0));
  const quitar = encerradas(m, comp, grupos), dadas = new Set(); for (let c = 0; c < comp.n; c++) if (!quitar[c] && volumenCaras(m, grupos[c]) < 0) dadas.add(c);
  info.dentro = quitar.reduce((a, x) => a + x, 0); if (!info.dentro && !dadas.size) return { m, etiquetas: et, mat: mt, info };
  const caras = []; for (let f = 0; f < comp.id.length; f++) if (!quitar[comp.id[f]]) caras.push(f);
  const r = extraer(m.pos, m.tri, caras); if (dadas.size) caras.forEach((f, i) => { if (dadas.has(comp.id[f])) { const x = r.tri[3 * i + 1]; r.tri[3 * i + 1] = r.tri[3 * i + 2]; r.tri[3 * i + 2] = x; } });
  return { m: r, etiquetas: Int32Array.from(caras, f => et[f]), mat: Int16Array.from(caras, f => mt[f]), info };
}

// Defectos como los cuenta la revisión de la app (y un laminador): por la posición de los vértices, no por su número.
function defectos(m) { const a = sopaDe(m), at = { array: a, count: a.length / 3, itemSize: 3, getX: i => a[3 * i], getY: i => a[3 * i + 1], getZ: i => a[3 * i + 2] }, q = analyzeMeshGeometry({ getAttribute: () => at, index: null }, { tolerance: 1e-6, maxTriangles: 4000000, degenerateEdges: true }); return q.level === 'unknown' ? 0 : q.boundary + q.nonManifold + q.winding; }

// Después de separar: una pieza que haya quedado con defectos se repara (si no mejora o cambia de forma, se deja como salió).
export function cerrarPiezas(partes) {
  let hechas = 0, abiertas = 0;
  for (const p of partes) for (const q of p.mallas) { const antes = defectos(q.malla); if (!antes) continue;
    const v = Math.abs(analizar(q.malla).volumen), ab = topologia(q.malla).abiertas; let r = null; try { r = cerrar(q.malla, q.col); } catch { }
    if (r && defectos(r.malla) < antes && Math.abs(analizar(r.malla).volumen - v) <= (ab ? .25 : .005) * v) { q.malla = r.malla; q.col = r.col; hechas++; } else if (ab) abiertas++; }
  return { hechas, abiertas };
}
