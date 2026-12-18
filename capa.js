// Cáscara: un color que es una prenda (bata, chaqueta, capa…) sale como una cáscara de su propio grosor,
// copiando su forma de fuera, y lo de dentro (el cuerpo) sale completo, con la holgura de los ajustes.
// El grosor se mide solo: es el de la parte fina y suelta de la prenda (el borde de abajo de una bata).
// Se hace con sólidos exactos (Manifold): la capa de dentro es la unión de envolturas convexas de parches
// pequeños de la prenda, cada una desde la superficie hacia dentro hasta el grosor (o menos, si la prenda es
// más fina ahí). Si algo no sale bien, devuelve { motivo } y se corta como siempre.
import { topologia } from './nucleo-malla.js?v=2.12';
import { crearGrosor } from './grosor.js?v=20261216a';
import { sinMotas } from './encajar.js?v=20261217b';

const etq = c => (c / 64) | 0;
function masFrecuente(xs, def) { const k = new Map(); let mejor = def, n = 0; for (const x of xs) { const v = (k.get(x) || 0) + 1; k.set(x, v); if (v > n) { n = v; mejor = x; } } return mejor; }

// Grosor de la prenda L: el de su parte fina (mediana de las caras más finas). null si no tiene parte fina.
export function grosorPrenda(m, Lm, L, g) {
  const gs = []; for (let f = 0; f < Lm.length; f++) if (Lm[f] === L) { const x = g.grosorDe(f); if (x > 0) gs.push(x); }
  if (gs.length < 50) return null;
  gs.sort((a, b) => a - b);
  const p10 = gs[Math.floor(gs.length * .1)], finos = gs.filter(x => x <= 1.6 * p10), t = finos[finos.length >> 1];
  const med = gs[gs.length >> 1];
  return { t, fina: med > 3 * p10 }; // fina: hay parte suelta fina y parte pegada gruesa (como una bata)
}

// Corta la cáscara del color L de la malla cerrada m (color por cara col). otrasCascaras: colores que también
// serán cáscara (en su borde común la cáscara no se afina).
export function cortarCascara(nm, m, col, L, { holgura = .2, pared = 1.2, otrasCascaras = new Set(), celda = 0 } = {}) {
  const tt = performance.now(), marca = x => { if (globalThis.__dbgV) console.log('cáscara', L, x, ((performance.now() - tt) / 1000).toFixed(1) + ' s'); };
  const W = nm.manifoldW(), P = m.pos, T = m.tri, nf = T.length / 3, nV = P.length / 3;
  const G = topologia(m).gemela, Lm = sinMotas(m, col, G);
  marca('colores');
  const g = crearGrosor(m), med = grosorPrenda(m, Lm, L, g);
  marca('grosor ' + (med ? med.t.toFixed(2) : '-'));
  if (!med) return { motivo: 'color muy pequeño' };
  const t = Math.max(med.t, pared);
  // Normal por cara y, por vértice de la prenda, normal media y profundidad (no más que el grosor real ahí).
  const FN = new Float32Array(nf * 3);
  for (let f = 0; f < nf; f++) {
    const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz) || 1;
    FN[3 * f] = nx / l; FN[3 * f + 1] = ny / l; FN[3 * f + 2] = nz / l;
  }
  const VN = new Float32Array(nV * 3), VD = new Float32Array(nV).fill(1e9), enB = new Uint8Array(nV), enOtro = new Uint8Array(nV);
  let caras = 0;
  for (let f = 0; f < nf; f++) {
    const deB = Lm[f] === L; if (deB) caras++;
    const gl = deB ? g.grosorDe(f) : 0;
    for (let j = 0; j < 3; j++) { const v = T[3 * f + j]; if (deB) { enB[v] = 1; for (let k = 0; k < 3; k++) VN[3 * v + k] += FN[3 * f + k]; if (gl > 0) VD[v] = Math.min(VD[v], .92 * gl); } else if (!otrasCascaras.has(Lm[f])) enOtro[v] = 1; }
  }
  if (caras < 50) return { motivo: 'color muy pequeño' };
  const enOtraCascara = new Uint8Array(nV); for (let f = 0; f < nf; f++) if (Lm[f] !== L && otrasCascaras.has(Lm[f])) for (let j = 0; j < 3; j++) enOtraCascara[T[3 * f + j]] = 1;
  const otrasBorde = v => enOtraCascara[v] === 1;
  for (let v = 0; v < nV; v++) { const l = Math.hypot(VN[3 * v], VN[3 * v + 1], VN[3 * v + 2]) || 1; VN[3 * v] /= l; VN[3 * v + 1] /= l; VN[3 * v + 2] /= l; }
  // Normales suavizadas entre vecinos (capa de dentro más lisa).
  {
    const vec = new Map(); const add = (a, b) => { let s = vec.get(a); if (!s) vec.set(a, s = new Set()); s.add(b); };
    for (let f = 0; f < nf; f++) if (Lm[f] === L) for (let j = 0; j < 3; j++) { const v = T[3 * f + j]; add(v, T[3 * f + (j + 1) % 3]); add(v, T[3 * f + (j + 2) % 3]); }
    for (let it = 0; it < 3; it++) {
      const N2 = VN.slice();
      for (const [v, s] of vec) { let x = VN[3 * v], y = VN[3 * v + 1], z = VN[3 * v + 2]; for (const w of s) if (enB[w]) { x += VN[3 * w]; y += VN[3 * w + 1]; z += VN[3 * w + 2]; } const l = Math.hypot(x, y, z) || 1; N2[3 * v] = x / l; N2[3 * v + 1] = y / l; N2[3 * v + 2] = z / l; }
      VN.set(N2);
    }
  }
  // En el borde con otro color (que no sea cáscara) la cáscara se afina para terminar limpia.
  const fino = Math.max(pared * .66, .8);
  for (let v = 0; v < nV; v++) if (enB[v] && enOtro[v]) VD[v] = Math.min(VD[v], fino);
  // Parches: caras de la prenda por celda de una rejilla y por dirección de la normal.
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < mn[k]) mn[k] = P[i]; if (P[i] > mx[k]) mx[k] = P[i]; }
  const diag = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]), CEL = celda > 0 ? celda : Math.max(.4 * t, diag * .0045);
  marca('normales');
  // Cerca de los bordes de la prenda (lo que se ve: cuello, solapas, puños) los parches son pequeños; lejos
  // (lo que queda tapado por dentro), grandes: muchas menos envolturas que unir.
  const cerca = new Uint8Array(nV);
  {
    let suma = 0, n = 0; for (let f = 0; f < nf && n < 20000; f++) if (Lm[f] === L) { const a = 3 * T[3 * f], b = 3 * T[3 * f + 1]; suma += Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]); n++; }
    const saltos = Math.max(2, Math.ceil(3 * Math.max(.4 * t, diag * .0045) / ((suma / Math.max(n, 1)) || 1)));
    const vecV = new Map(); for (let f = 0; f < nf; f++) if (Lm[f] === L) for (let j = 0; j < 3; j++) { const v = T[3 * f + j]; let l = vecV.get(v); if (!l) vecV.set(v, l = []); l.push(T[3 * f + (j + 1) % 3]); }
    let frente = []; for (let v = 0; v < nV; v++) if (enB[v] && (enOtro[v] || otrasBorde(v))) { cerca[v] = 1; frente.push(v); }
    for (let s2 = 0; s2 < saltos && frente.length; s2++) { const sig = []; for (const v of frente) for (const w of vecV.get(v) || []) if (!cerca[w]) { cerca[w] = 1; sig.push(w); } frente = sig; }
  }
  const grupos = new Map();
  for (let f = 0; f < nf; f++) {
    if (Lm[f] !== L) continue;
    const a = 3 * T[3 * f], nx = FN[3 * f], ny = FN[3 * f + 1], nz = FN[3 * f + 2];
    const ax = Math.abs(nx) >= Math.abs(ny) && Math.abs(nx) >= Math.abs(nz) ? (nx > 0 ? 0 : 1) : Math.abs(ny) >= Math.abs(nz) ? (ny > 0 ? 2 : 3) : (nz > 0 ? 4 : 5);
    const fina = cerca[T[3 * f]] || cerca[T[3 * f + 1]] || cerca[T[3 * f + 2]], c = fina ? CEL : 3 * CEL;
    const k = (fina ? 'f' : 'g') + Math.floor(P[a] / c) + ',' + Math.floor(P[a + 1] / c) + ',' + Math.floor(P[a + 2] / c) + ',' + ax;
    let l = grupos.get(k); if (!l) grupos.set(k, l = []); l.push(f);
  }
  const borrar = []; const gg = x => { borrar.push(x); return x; };
  try {
    const envolver = d => {
      const hs = [];
      for (const l of grupos.values()) {
        const pts = [], vis = new Set();
        for (const f of l) for (let j = 0; j < 3; j++) {
          const v = T[3 * f + j]; if (vis.has(v)) continue; vis.add(v);
          const n0 = VN[3 * v], n1 = VN[3 * v + 1], n2 = VN[3 * v + 2], dv = Math.min(d, VD[v] + (d - t));
          pts.push([P[3 * v] + .05 * n0, P[3 * v + 1] + .05 * n1, P[3 * v + 2] + .05 * n2], [P[3 * v] - dv * n0, P[3 * v + 1] - dv * n1, P[3 * v + 2] - dv * n2]);
        }
        try { const h = W.Manifold.hull(pts); if (h.volume() > 1e-6) hs.push(h); else h.delete(); } catch (e) {}
      }
      if (globalThis.__dbgV) { let st = 0, mx2 = 0; for (const h of hs) { const n = h.numTri(); st += n; mx2 = Math.max(mx2, n); } console.log('cáscara envolturas', hs.length, 'tri', st, 'max', mx2, 'celda', CEL.toFixed(2)); }
      // Unión por grupos cercanos (de 8 en 8, ordenados en el espacio), en vez de todas de golpe: mucho más rápida.
      const centro = h => { const b = h.boundingBox(); return [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2]; };
      let nivel = hs.map(h => ({ h, c: centro(h) }));
      while (nivel.length > 1) {
        // orden en Z (Morton): los grupos de 8 seguidos quedan juntos en el espacio
        let a0 = [Infinity, Infinity, Infinity], b0 = [-Infinity, -Infinity, -Infinity]; for (const x of nivel) for (let k = 0; k < 3; k++) { a0[k] = Math.min(a0[k], x.c[k]); b0[k] = Math.max(b0[k], x.c[k]); }
        const morton = c => { let r = 0; const q = [0, 1, 2].map(k => Math.min(1023, Math.floor((c[k] - a0[k]) / ((b0[k] - a0[k]) || 1) * 1023))); for (let bit = 9; bit >= 0; bit--) for (let k = 0; k < 3; k++) r = r * 2 + ((q[k] >> bit) & 1); return r; };
        for (const x of nivel) x.z = morton(x.c); nivel.sort((x, y) => x.z - y.z);
        const sig = [];
        for (let i = 0; i < nivel.length; i += 8) { const grupo = nivel.slice(i, i + 8); if (grupo.length === 1) { sig.push(grupo[0]); continue; } const u = W.Manifold.union(grupo.map(x => x.h)); u.numTri(); for (const x of grupo) x.h.delete(); sig.push({ h: u, c: centro(u) }); }
        nivel = sig;
      }
      const u = nivel[0].h; u.numTri(); hs.length = 0; for (const h of hs) h.delete(); return gg(u); // (se calcula ya: si no, la intersección lo mezcla y tarda mucho más)
    };
    marca('parches ' + grupos.size);
    const SJ = envolver(t), SG = envolver(t + holgura);
    marca('envolturas');
    const id = W.Manifold.reserveIDs(1);
    const mesh = new W.Mesh({ numProp: 3, vertProperties: Float32Array.from(P), triVerts: Uint32Array.from(T), runIndex: Uint32Array.from([0, T.length]), runOriginalID: Uint32Array.from([id]), faceID: Uint32Array.from({ length: nf }, (_, i) => i) });
    mesh.merge();
    const modelo = gg(new W.Manifold(mesh)), st = modelo.status?.(); if (st && st !== 'NoError') return { motivo: 'malla no cerrada' };
    const fuera = gg(modelo.intersect(SJ)), dentro = gg(modelo.subtract(SG));
    fuera.numTri(); marca('intersección'); dentro.numTri(); marca('resta');
    marca('booleanas');
    if (!fuera || !dentro) return { motivo: 'vacío' };
    // Colores: lo nuevo de la cáscara toma su color; lo nuevo del cuerpo, el color que más toca a la prenda.
    const colB = masFrecuente(Array.from({ length: nf }, (_, f) => f).filter(f => Lm[f] === L && etq(col[f]) === L).map(f => col[f]), L * 64);
    const vecinos = []; for (let h = 0; h < T.length; h++) { const f = (h / 3) | 0, o = (G[h] / 3) | 0; if (G[h] < 0 || Lm[f] !== L || Lm[o] === L || otrasCascaras.has(Lm[o])) continue; if (vecinos.length < 20000) vecinos.push(etq(col[o]) === Lm[o] ? col[o] : Lm[o] * 64); }
    const colDentro = masFrecuente(vecinos, colB);
    const aMalla = (man, nuevo, conL) => {
      const me = man.getMesh(), np = me.numProp, nv = me.vertProperties.length / np, pos = new Float32Array(nv * 3);
      for (let i = 0; i < nv; i++) { pos[3 * i] = me.vertProperties[np * i]; pos[3 * i + 1] = me.vertProperties[np * i + 1]; pos[3 * i + 2] = me.vertProperties[np * i + 2]; }
      const nt = me.triVerts.length / 3, cc = new Int16Array(nt).fill(nuevo), runs = me.runOriginalID || [], ri = me.runIndex;
      for (let q = 0; q < runs.length; q++) if (runs[q] === id) for (let k = ri[q] / 3; k < ri[q + 1] / 3; k++) { const f = me.faceID[k]; cc[k] = conL ? col[f] : (Lm[f] === L ? colDentro : (etq(col[f]) === Lm[f] ? col[f] : Lm[f] * 64)); }
      if (conL) for (let k = 0; k < nt; k++) if (cc[k] !== nuevo && etq(cc[k]) !== L) cc[k] = colB; // la cáscara es toda de su color
      // Solo el trozo principal (y los que tengan algo de volumen); las astillas sueltas se quitan.
      const TV = me.triVerts, padre = new Int32Array(nv).map((_, i) => i), raiz = x => { while (padre[x] !== x) { padre[x] = padre[padre[x]]; x = padre[x]; } return x; };
      for (let k = 0; k < nt; k++) { const a = raiz(TV[3 * k]), b = raiz(TV[3 * k + 1]), c = raiz(TV[3 * k + 2]); padre[b] = a; padre[raiz(c)] = a; }
      const vol = new Map();
      for (let k = 0; k < nt; k++) { const a = 3 * TV[3 * k], b = 3 * TV[3 * k + 1], c = 3 * TV[3 * k + 2]; const v = (pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c])) / 6; const r = raiz(TV[3 * k]); vol.set(r, (vol.get(r) || 0) + v); }
      const vmax = Math.max(...vol.values()), quedan = new Set([...vol].filter(([, v]) => v > .02 * vmax).map(([r]) => r));
      const tri = [], c2 = []; for (let k = 0; k < nt; k++) if (quedan.has(raiz(TV[3 * k]))) { tri.push(TV[3 * k], TV[3 * k + 1], TV[3 * k + 2]); c2.push(cc[k]); }
      return { malla: { pos, tri: Uint32Array.from(tri) }, col: Int16Array.from(c2) };
    };
    const F = aMalla(fuera, colB, true); marca('malla cáscara'); const D = aMalla(dentro, colDentro, false); marca('malla cuerpo');
    if (F.col.length < 20) return { motivo: 'cáscara vacía' };
    return { fuera: F, dentro: D, t };
  } finally { for (const x of borrar) try { x.delete(); } catch (e) {} }
}
