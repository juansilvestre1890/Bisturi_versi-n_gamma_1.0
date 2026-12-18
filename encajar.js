// Encajado por dentro: cuando la pieza de abajo abraza a la de arriba en su frontera (el zapato al tobillo),
// la de abajo sale maciza, con su forma de fuera, y un hueco; la de arriba lleva un tapón con su misma sección
// (un poco más estrecho si hace falta) que entra en ese hueco con la holgura de los ajustes.
// Todo con Manifold (sólidos exactos) sobre el modelo aún cerrado: las piezas salen cerradas y encajan.
// Si algo no queda bien, devuelve null y la separación sigue como siempre.
import { topologia } from './nucleo-malla.js?v=2.12';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const etq = c => (c / 64) | 0;
function areaCara(P, T, f) {
  const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
  return Math.hypot(...cross([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]])) / 2;
}
function masFrecuente(xs) { const k = new Map(); let mejor = xs[0], n = 0; for (const x of xs) { const v = (k.get(x) || 0) + 1; k.set(x, v); if (v > n) { n = v; mejor = x; } } return mejor; }
// Plano de un conjunto de vértices: centro, normal (menor varianza) y radio medio.
function planoPuntos(P, vs) {
  const c = [0, 0, 0]; for (const v of vs) for (let k = 0; k < 3; k++) c[k] += P[3 * v + k] / vs.length;
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const v of vs) { const d = [P[3 * v] - c[0], P[3 * v + 1] - c[1], P[3 * v + 2] - c[2]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += d[i] * d[j]; }
  const resolver = x => { const a = C.map(r => r.slice()); for (let i = 0; i < 3; i++) a[i][i] += 1e-12 * (C[0][0] + C[1][1] + C[2][2] + 1e-30); const b = x.slice();
    for (let k = 0; k < 3; k++) { let p = k; for (let j = k + 1; j < 3; j++) if (Math.abs(a[j][k]) > Math.abs(a[p][k])) p = j; [a[k], a[p]] = [a[p], a[k]]; [b[k], b[p]] = [b[p], b[k]]; for (let j = k + 1; j < 3; j++) { const f = a[j][k] / a[k][k]; for (let l = k; l < 3; l++) a[j][l] -= f * a[k][l]; b[j] -= f * b[k]; } }
    const y = [0, 0, 0]; for (let k = 2; k >= 0; k--) { let s = b[k]; for (let l = k + 1; l < 3; l++) s -= a[k][l] * y[l]; y[k] = s / a[k][k]; } return y; };
  let n = [0.3, 1, 0.2]; for (let it = 0; it < 30; it++) n = norm(resolver(n));
  let r = 0, dev = 0; for (const v of vs) { const d = [P[3 * v] - c[0], P[3 * v + 1] - c[1], P[3 * v + 2] - c[2]]; r += Math.hypot(...d) / vs.length; dev = Math.max(dev, Math.abs(dot(d, n))); }
  return { c, n, r, dev };
}

// Candidatas: etiquetas cuyo borde con las demás es un solo anillo casi horizontal y que quedan debajo de él
// (un zapato: abajo y abierto arriba). Devuelve [{B, c, n, r, vs, colB, colA}].
// Etiquetas sin motas: las manchitas sueltas de un color dentro de otro (ruido de la pintura automática)
// pasan al color que las rodea. Sólo para decidir; los colores reales no se tocan.
export function sinMotas(m, col, G) {
  const P = m.pos, T = m.tri, nf = T.length / 3, L = Int32Array.from(col, etq);
  for (let pasada = 0; pasada < 3; pasada++) {
    const id = new Int32Array(nf).fill(-1), comps = [];
    for (let f0 = 0; f0 < nf; f0++) { if (id[f0] >= 0) continue; const k = comps.length, lista = [f0]; id[f0] = k; let a = 0; const vec = new Map();
      for (let i = 0; i < lista.length; i++) { const f = lista[i]; a += areaCara(P, T, f); for (let j = 0; j < 3; j++) { const g = G[3 * f + j]; if (g < 0) continue; const h = (g / 3) | 0; if (L[h] !== L[f]) { vec.set(L[h], (vec.get(L[h]) || 0) + 1); continue; } if (id[h] < 0) { id[h] = k; lista.push(h); } } }
      comps.push({ L: L[f0], a, vec, lista }); }
    const mayor = new Map(); for (const c of comps) mayor.set(c.L, Math.max(mayor.get(c.L) || 0, c.a));
    let cambios = 0;
    for (const c of comps) { if (c.a >= .03 * mayor.get(c.L) || !c.vec.size) continue; let mejor = -1, n = -1; for (const [x, v] of c.vec) if (v > n) { n = v; mejor = x; } for (const f of c.lista) L[f] = mejor; cambios++; }
    if (!cambios) break;
  }
  return L;
}

export function candidatasEncaje(m, col, up = [0, 1, 0]) {
  const P = m.pos, T = m.tri, nf = T.length / 3, G = topologia(m).gemela, Lm = sinMotas(m, col, G);
  const area = new Map(); let total = 0;
  for (let f = 0; f < nf; f++) { const a = areaCara(P, T, f); total += a; const L = Lm[f]; area.set(L, (area.get(L) || 0) + a); }
  // Borde de cada color, separado por el color de al lado.
  const borde = new Map(), colDe = new Map();
  for (let h = 0; h < T.length; h++) { const f = (h / 3) | 0, g = G[h]; if (g < 0) continue; const L = Lm[f], o = (g / 3) | 0, A = Lm[o]; if (A === L) continue;
    let mp = borde.get(L); if (!mp) borde.set(L, mp = new Map()); let s = mp.get(A); if (!s) mp.set(A, s = { vs: new Set(), n: 0 }); s.vs.add(T[h]); s.vs.add(T[3 * f + (h % 3 + 1) % 3]); s.n++;
    if (etq(col[o]) === A) { let v = colDe.get(A); if (!v) colDe.set(A, v = []); if (v.length < 5000) v.push(col[o]); } }
  const out = [];
  for (const [B, mp] of borde) {
    if (area.get(B) > 0.25 * total) continue;
    // El anillo es el borde con el color vecino principal (el tobillo, para un zapato).
    // (todo el borde de arriba, aunque toque dos colores: tobillo y puño del pantalón; sin los roces pequeños)
    let A = -1, sA = null, nT = 0; for (const [x, s] of mp) { nT += s.n; if (!sA || s.n > sA.n) { A = x; sA = s; } }
    if (!sA) continue;
    const anillo = new Set(); for (const [, s] of mp) if (s.n >= .15 * nT) for (const v of s.vs) anillo.add(v);
    if (anillo.size < 12) continue;
    const vs = [...anillo], pl = planoPuntos(P, vs);
    let nf0 = pl.n; if (dot(nf0, up) < 0) nf0 = nf0.map(x => -x);
    const dbg = globalThis.__dbgV ? (...x) => console.log('encaje', B, 'con', A, ...x) : () => {};
    dbg('n·arriba', dot(nf0, up).toFixed(2), 'dev/r', (pl.dev / pl.r).toFixed(2));
    if (dot(nf0, up) < 0.6 || pl.dev > 1.6 * pl.r) continue; // el borde no es un anillo casi horizontal
    // Desde aquí se trabaja con la dirección «arriba» de la app: el tapón entra de arriba abajo.
    const n = up, a0 = Math.abs(n[0]) < .9 ? [1, 0, 0] : [0, 1, 0], u = norm(cross(a0, n)), w = cross(n, u), sect = new Uint8Array(24);
    let r = 0; for (const v of vs) { const d = [P[3 * v] - pl.c[0], P[3 * v + 1] - pl.c[1], P[3 * v + 2] - pl.c[2]]; const x = dot(d, u), y = dot(d, w); r += Math.hypot(x, y) / vs.length; sect[Math.min(23, Math.floor((Math.atan2(y, x) + Math.PI) / (2 * Math.PI) * 24))] = 1; }
    dbg('sectores', sect.reduce((x, y) => x + y, 0));
    if (sect.reduce((x, y) => x + y, 0) < 22) continue; // que sea un anillo cerrado alrededor de su centro
    // B debe quedar debajo del anillo (casi toda su superficie).
    let arriba = 0, aB = 0;
    for (let f = 0; f < nf; f++) { if (Lm[f] !== B) continue; const a = 3 * T[3 * f]; const h = (P[a] - pl.c[0]) * n[0] + (P[a + 1] - pl.c[1]) * n[1] + (P[a + 2] - pl.c[2]) * n[2]; const ar = areaCara(P, T, f); aB += ar; if (h > 0.3 * r) arriba += ar; }
    dbg('arriba', (arriba / aB).toFixed(2));
    if (arriba > 0.08 * aB) continue;
    // B abraza lo de arriba: justo debajo del anillo, B está más afuera que el anillo (el zapato rodea al
    // tobillo). Si B es más estrecho (el tobillo bajo el puño), no.
    let zB = Infinity; for (const v of vs) zB = Math.min(zB, (P[3 * v] - pl.c[0]) * n[0] + (P[3 * v + 1] - pl.c[1]) * n[1] + (P[3 * v + 2] - pl.c[2]) * n[2]);
    const radios = [];
    for (let f = 0; f < nf; f += 1) { if (Lm[f] !== B) continue; const a = 3 * T[3 * f], d = [P[a] - pl.c[0], P[a + 1] - pl.c[1], P[a + 2] - pl.c[2]], h = dot(d, n); if (h > zB || h < zB - .6 * r) continue; radios.push(Math.hypot(dot(d, u), dot(d, w))); }
    radios.sort((x, y) => x - y); const med = radios.length ? radios[radios.length >> 1] : 0;
    dbg('abraza', (med / r).toFixed(2));
    if (med < 1.25 * r) continue;
    // El tapón es de lo que está justo encima por dentro: el color vecino en la parte baja del anillo.
    let zT = -Infinity; for (const v of vs) zT = Math.max(zT, (P[3 * v] - pl.c[0]) * n[0] + (P[3 * v + 1] - pl.c[1]) * n[1] + (P[3 * v + 2] - pl.c[2]) * n[2]);
    { let mejor = -1; for (const [x, s2] of mp) { let c2 = 0; for (const v of s2.vs) if ((P[3 * v] - pl.c[0]) * n[0] + (P[3 * v + 1] - pl.c[1]) * n[1] + (P[3 * v + 2] - pl.c[2]) * n[2] < zB + .35 * (zT - zB)) c2++; if (c2 > mejor) { mejor = c2; A = x; } } }
    dbg('tapón del color', A);
    const colB = masFrecuente(Array.from({ length: nf }, (_, f) => f).filter(f => Lm[f] === B && etq(col[f]) === B).map(f => col[f]));
    const vsA = [...mp.get(A).vs]; out.push({ B, A, Lm, c: pl.c, n, r, vs, vsA, colB, colA: masFrecuente(colDe.get(A) || [A * 64]), areaB: aB });
  }
  return out;
}

// Hace el encajado de la candidata k sobre la malla cerrada m (con color por cara).
// Devuelve { fuera: {malla, col}, dentro: {malla, col}, D, estrechado } o { motivo }.
export function encajar(nm, m, col, k, { holgura = .2, pared = 1.2 } = {}) {
  const W = nm.manifoldW(), P = m.pos, T = m.tri, { B } = k;
  // Marco del anillo con lo de arriba por dentro (el tobillo): su plano, con la normal hacia arriba.
  const pl = planoPuntos(P, k.vsA), c = pl.c, r = pl.r; let n = pl.n; if (dot(n, k.n) < 0) n = n.map(x => -x);
  if (dot(n, k.n) < .6) n = k.n;
  const a0 = Math.abs(n[0]) < .9 ? [1, 0, 0] : [0, 1, 0], u = norm(cross(a0, n)), w = cross(n, u);
  const aLocal = [u[0], w[0], n[0], 0, u[1], w[1], n[1], 0, u[2], w[2], n[2], 0, -dot(u, c), -dot(w, c), -dot(n, c), 1];
  const aMundo = [u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, n[0], n[1], n[2], 0, c[0], c[1], c[2], 1];
  const borrar = []; const g = x => { borrar.push(x); return x; };
  try {
    const id = W.Manifold.reserveIDs(1);
    const mesh = new W.Mesh({ numProp: 3, vertProperties: Float32Array.from(P), triVerts: Uint32Array.from(T), runIndex: Uint32Array.from([0, T.length]), runOriginalID: Uint32Array.from([id]), faceID: Uint32Array.from({ length: T.length / 3 }, (_, i) => i) });
    mesh.merge();
    const modelo = g(new W.Manifold(mesh)), st = modelo.status?.(); if (st && st !== 'NoError') return { motivo: 'malla no cerrada' };
    const local = g(modelo.transform(aLocal));
    const modeloZ = local;
    // Sección de lo de arriba un poco por encima del anillo: la parte que contiene el centro.
    const eps = .08 * r, seccion = g(local.slice(eps)), partes = seccion.decompose(); partes.forEach(g);
    const contieneCentro = cs => { let dentro = false; for (const pol of cs.toPolygons()) for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) { const [xi, yi] = pol[i], [xj, yj] = pol[j]; if ((yi > 0) !== (yj > 0) && 0 < (xj - xi) * (0 - yi) / (yj - yi) + xi) dentro = !dentro; } return dentro; };
    const secA = partes.find(contieneCentro); if (!secA) return { motivo: 'sin sección' };
    const areaA = secA.area(), rA = Math.sqrt(areaA / Math.PI);
    if (rA > 1.6 * r) return { motivo: 'la sección sale pegada al borde' };
    let zBajo = 0, zTope = -Infinity; for (const v of k.vsA) zTope = Math.max(zTope, (P[3 * v] - c[0]) * n[0] + (P[3 * v + 1] - c[1]) * n[1] + (P[3 * v + 2] - c[2]) * n[2]);
    if (globalThis.__dbgV) console.log('encaje', B, 'r anillo', r.toFixed(2), 'rA', rA.toFixed(2), 'alto anillo', zTope.toFixed(2));
    // Caja de B en el marco local; el tope es lo más alto del anillo (no se lleva el puño del pantalón).
    let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let f = 0; f < col.length; f++) if (k.Lm[f] === B) for (let j = 0; j < 3; j++) { const v = 3 * T[3 * f + j], d = [P[v] - c[0], P[v + 1] - c[1], P[v + 2] - c[2]], q = [dot(d, u), dot(d, w), dot(d, n)]; for (let i = 0; i < 3; i++) { if (q[i] < mn[i]) mn[i] = q[i]; if (q[i] > mx[i]) mx[i] = q[i]; } }
    zTope = Math.min(mx[2], zTope) + .02 * r;
    const mg = .05 * Math.max(mx[0] - mn[0], mx[1] - mn[1]);
    const caja = g(W.Manifold.cube([mx[0] - mn[0] + 2 * mg, mx[1] - mn[1] + 2 * mg, zTope - mn[2] + mg]).translate([mn[0] - mg, mn[1] - mg, mn[2] - mg]));
    const columna = g(secA.extrude(mx[2] - mn[2] + 10 * r));
    // Lo de B que sube por encima del anillo (lazos de los cordones, lengüeta): cada grupo, con su envoltura.
    let cajaB = caja;
    { const Gm = topologia(m).gemela, visto = new Uint8Array(col.length), alto = f => { let h = -Infinity; for (let j = 0; j < 3; j++) { const v = 3 * T[3 * f + j]; h = Math.max(h, (P[v] - c[0]) * n[0] + (P[v + 1] - c[1]) * n[1] + (P[v + 2] - c[2]) * n[2]); } return h; };
      for (let f0 = 0; f0 < col.length; f0++) {
        if (visto[f0] || k.Lm[f0] !== B || alto(f0) <= zTope) continue;
        const lista = [f0]; visto[f0] = 1;
        for (let i = 0; i < lista.length; i++) { const f = lista[i]; for (let j = 0; j < 3; j++) { const gg = Gm[3 * f + j]; if (gg < 0) continue; const h = (gg / 3) | 0; if (!visto[h] && k.Lm[h] === B && alto(h) > zTope - .05 * r) { visto[h] = 1; lista.push(h); } } }
        if (lista.length < 10) continue;
        const pts = []; for (const f of lista) for (let j = 0; j < 3; j++) { const v = 3 * T[3 * f + j], d = [P[v] - c[0], P[v + 1] - c[1], P[v + 2] - c[2]]; pts.push([dot(d, u), dot(d, w), dot(d, n)]); }
        try { const hu = g(W.Manifold.hull(pts)); if (hu.volume() > 0) cajaB = g(cajaB.add(hu)); } catch (e) {}
      } }
    const K = g(cajaB.subtract(columna));
    // Sólo el trozo principal es la pieza de fuera; los recortes sueltos se quedan en la de dentro.
    const trozos = g(local.intersect(K)).decompose(); trozos.forEach(g); if (!trozos.length) return { motivo: 'vacío' };
    trozos.sort((a, b) => b.volume() - a.volume()); const Z = trozos[0];
    // Profundidad y anchura del tapón: alrededor del hueco debe quedar la pared mínima en todo lo hondo.
    let D = Math.min(1.2 * rA, .8 * Math.max(0, zBajo - mn[2])), enc = null, kk = 0;
    if (D < 3 * holgura) return { motivo: 'poco fondo' };
    for (let intento = 0; intento < 12 && !enc; intento++) {
      const sec = kk > 0 ? g(secA.offset(-kk, 'Round')) : secA; if (sec.isEmpty() || sec.area() < .25 * areaA) break;
      const hueco = g(sec.offset(holgura / 2, 'Round')), conPared = g(hueco.offset(pared, 'Round'));
      let ok = true;
      for (const z of [zBajo - .3 * D, zBajo - .65 * D, zBajo - D]) { const s = g(Z.slice(z)), falta = g(conPared.subtract(s)); if (falta.area() > .01 * conPared.area()) { ok = false; break; } }
      if (globalThis.__dbgV && !ok) console.log('encaje', B, 'intento', intento, 'D', D.toFixed(2), 'estrechar', kk.toFixed(2));
      if (ok) enc = { sec, hueco, D }; else { kk += .06 * rA; if (intento % 3 === 2) D *= .8; }
    }
    if (!enc) return { motivo: 'sin pared suficiente' };
    const macho = g(g(g(enc.sec.offset(-holgura / 2, 'Round')).extrude(enc.D + eps)).translate([0, 0, zBajo - enc.D]));
    const huecoS = g(g(enc.hueco.extrude(enc.D + holgura + 2 * eps + r + zTope - zBajo)).translate([0, 0, zBajo - enc.D - holgura]));
    // Lo que quede suelto en la pieza de dentro: si toca la pieza de fuera (puntas de cordones), va con ella;
    // las astillas sin volumen se quitan; lo demás sigue en la de dentro.
    let Zt = Z, D0 = null;
    { const ds = g(local.subtract(Z)).decompose(); ds.forEach(g); ds.sort((a, b) => b.volume() - a.volume()); D0 = ds[0];
      const bz = Z.boundingBox(), tol = .02 * r, minimo = 1e-4 * Z.volume();
      for (const x of ds.slice(1)) { const v = x.volume(); if (!(v > minimo)) continue; const b = x.boundingBox(); let toca = true; for (let i = 0; i < 3; i++) if (b.min[i] > bz.max[i] + tol || b.max[i] < bz.min[i] - tol) toca = false; if (toca && v < .2 * Z.volume()) Zt = g(Zt.add(x)); else D0 = g(D0.add(x)); } }
    const fuera = g(g(Zt.subtract(huecoS)).transform(aMundo)), dentro = g(g(D0.add(macho)).transform(aMundo));
    const aMalla = (man, nuevo) => {
      const me = man.getMesh(), np = me.numProp, nv = me.vertProperties.length / np, pos = new Float32Array(nv * 3);
      for (let i = 0; i < nv; i++) { pos[3 * i] = me.vertProperties[np * i]; pos[3 * i + 1] = me.vertProperties[np * i + 1]; pos[3 * i + 2] = me.vertProperties[np * i + 2]; }
      const nt = me.triVerts.length / 3, cc = new Int16Array(nt).fill(nuevo), runs = me.runOriginalID || [], ri = me.runIndex || [0, me.triVerts.length];
      for (let q = 0; q < runs.length; q++) if (runs[q] === id) for (let t = ri[q] / 3; t < ri[q + 1] / 3; t++) cc[t] = col[me.faceID[t]];
      return { malla: { pos, tri: Uint32Array.from(me.triVerts) }, col: cc };
    };
    const MARCA = -32768, F = aMalla(fuera, MARCA), Dn = aMalla(dentro, MARCA);
    // Comprobación: la pieza de fuera se lleva casi todo lo pintado de B y casi nada de otros colores.
    let suya = 0, ajena = 0;
    for (let f = 0; f < F.col.length; f++) { if (F.col[f] === MARCA) continue; const a = areaCara(F.malla.pos, F.malla.tri, f); if (etq(F.col[f]) === B) suya += a; else ajena += a; }
    if (suya < .85 * k.areaB) return { motivo: `se lleva poco (${(suya / k.areaB * 100).toFixed(0)} %)` };
    if (ajena > .2 * k.areaB) return { motivo: `se lleva otros colores (${(ajena / k.areaB * 100).toFixed(0)} %)` };
    // Colores: todo lo de la pieza de fuera pasa a su color; lo de B que quedó dentro, al color de al lado.
    for (let f = 0; f < F.col.length; f++) if (F.col[f] === MARCA || etq(F.col[f]) !== B) F.col[f] = k.colB;
    for (let f = 0; f < Dn.col.length; f++) if (Dn.col[f] === MARCA || etq(Dn.col[f]) === B) Dn.col[f] = k.colA;
    return { fuera: F, dentro: Dn, D: enc.D, estrechado: kk, rA };
  } finally { for (const x of borrar) try { x.delete(); } catch (e) {} }
}

// Todos los encajados de una parte cerrada, uno tras otro. Devuelve { piezas: [{ etiqueta, malla, col }], malla, col }.
export async function encajadosPrevios(nm, m, col, { up = [0, 1, 0], holgura = .2, pared = 1.2, progreso = () => {}, saltar = null } = {}) {
  const piezas = [], hecho = new Set(), conTapon = new Set();
  for (let vuelta = 0; vuelta < 12; vuelta++) {
    const cs = candidatasEncaje(m, col, up).filter(k => !hecho.has(k.B) && !conTapon.has(k.B) && !(saltar?.get?.(k.B) > 0));
    if (!cs.length) break;
    const k = cs[0]; hecho.add(k.B);
    progreso('Encajando por dentro (zapatos y otras piezas que abrazan)…'); await new Promise(r => setTimeout(r, 0));
    let r = null; try { r = encajar(nm, m, col, k, { holgura, pared }); } catch (e) { r = { motivo: e.message }; }
    if (globalThis.__dbgV) console.log('encaje', k.B, r.fuera ? `hecho: tapón de ${r.D.toFixed(2)} de hondo, ${r.estrechado.toFixed(2)} más estrecho` : 'no: ' + r.motivo);
    if (!r.fuera) continue;
    piezas.push({ etiqueta: k.B, malla: r.fuera.malla, col: r.fuera.col });
    m = r.dentro.malla; col = r.dentro.col; conTapon.add(etq(k.colA));
  }
  return { piezas, malla: m, col };
}
