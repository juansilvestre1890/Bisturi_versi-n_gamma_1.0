// Manifold (https://github.com/elalish/manifold): operaciones entre sólidos rápidas y que dejan la malla
// cerrada. Aquí se envuelve para que la app la use en lugar del motor anterior (three-bvh-csg): mismas
// entradas (Brush de three-bvh-csg) y misma salida (geometría con grupos por material). Si Manifold no
// puede con una malla (por ejemplo una malla abierta), se usa el motor anterior como antes.
let promesa = null, W = null;

export function cargarManifold() {
  if (!promesa) promesa = import('./manifold.js?v=3.1.1').then(async m => { const w = await m.default(); w.setup(); W = w; return w; }).catch(e => { promesa = null; throw e; });
  return promesa;
}
export const manifoldListo = () => !!W;

// Brush (o malla de three.js) → sólido de Manifold. Devuelve { s, mats, matCara } o lanza un error.
function aSolido(THREE, b, id, base) {
  const g = b.geometry, p = g.getAttribute('position'), ix = g.index, n = ix ? ix.count : p.count, nf = n / 3;
  // (todo en el sistema de la primera pieza, como three-bvh-csg)
  const M = base.matrixWorld.clone().invert().multiply(b.matrixWorld), v = new THREE.Vector3(), espejo = M.determinant() < 0;
  const mapa = new Map(), pos = [], tri = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(M);
    const k = v.x + ',' + v.y + ',' + v.z; let j = mapa.get(k);
    if (j === undefined) { j = pos.length / 3; mapa.set(k, j); pos.push(v.x, v.y, v.z); }
    tri[i] = j;
  }
  if (espejo) for (let f = 0; f < nf; f++) { const t = tri[3 * f + 1]; tri[3 * f + 1] = tri[3 * f + 2]; tri[3 * f + 2] = t; }
  const mats = Array.isArray(b.material) ? b.material : [b.material], matCara = new Int32Array(nf);
  if (g.groups.length) for (const gr of g.groups) for (let f = gr.start / 3; f < Math.min(nf, (gr.start + gr.count) / 3); f++) matCara[f] = gr.materialIndex ?? 0;
  const mesh = new W.Mesh({ numProp: 3, vertProperties: Float32Array.from(pos), triVerts: tri, runIndex: Uint32Array.from([0, tri.length]), runOriginalID: Uint32Array.from([id]), faceID: Uint32Array.from({ length: nf }, (_, i) => i) });
  mesh.merge();
  const s = new W.Manifold(mesh), st = s.status?.();
  if (st && st !== 'NoError') { s.delete(); throw new Error('Manifold: ' + st); }
  return { s, mats, matCara };
}

// Igual que Evaluator.evaluate(a, b, op) de three-bvh-csg, pero con Manifold. op: csg.ADDITION, csg.SUBTRACTION
// o csg.INTERSECTION. Devuelve un Brush nuevo con la geometría (en el sistema de a) y la lista de materiales.
export function evaluarManifold(THREE, csg, a, b, op) {
  if (!W) throw new Error('Manifold no está cargado');
  const [idA, idB] = [W.Manifold.reserveIDs(1), W.Manifold.reserveIDs(1)];
  a.updateMatrixWorld?.(true); b.updateMatrixWorld?.(true);
  const A = aSolido(THREE, a, idA, a);
  let B; try { B = aSolido(THREE, b, idB, a); } catch (e) { A.s.delete(); throw e; }
  let R;
  try { R = op === csg.ADDITION ? A.s.add(B.s) : op === csg.SUBTRACTION ? A.s.subtract(B.s) : op === csg.INTERSECTION ? A.s.intersect(B.s) : null; }
  finally { A.s.delete(); B.s.delete(); }
  if (!R) throw new Error('Operación no soportada');
  const m = R.getMesh(); R.delete();
  const np = m.numProp, nv = m.vertProperties.length / np, pos = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) { pos[3 * i] = m.vertProperties[np * i]; pos[3 * i + 1] = m.vertProperties[np * i + 1]; pos[3 * i + 2] = m.vertProperties[np * i + 2]; }
  const ntri = m.triVerts.length / 3;
  // materiales: los de a y luego los de b (sin repetir), como hace three-bvh-csg
  const mats = [], idxMat = mt => { let k = mats.indexOf(mt); if (k < 0) { mats.push(mt); k = mats.length - 1; } return k; };
  const mA = A.mats.map(idxMat), mB = B.mats.map(idxMat), matTri = new Int32Array(ntri);
  const runs = m.runOriginalID || [], ri = m.runIndex || [0, m.triVerts.length];
  for (let r = 0; r < runs.length; r++) {
    const esA = runs[r] === idA, src = esA ? A : B, mapa = esA ? mA : mB;
    for (let t = ri[r] / 3; t < ri[r + 1] / 3; t++) { const f = m.faceID ? m.faceID[t] : 0; matTri[t] = mapa[src.matCara[f] ?? 0] ?? 0; }
  }
  // triángulos ordenados por material, un grupo por material
  const orden = Array.from({ length: ntri }, (_, i) => i).sort((x, y) => matTri[x] - matTri[y]), idx = new Uint32Array(ntri * 3);
  orden.forEach((t, i) => { idx[3 * i] = m.triVerts[3 * t]; idx[3 * i + 1] = m.triVerts[3 * t + 1]; idx[3 * i + 2] = m.triVerts[3 * t + 2]; });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  for (let i = 0; i < ntri;) { const k = matTri[orden[i]]; let j = i; while (j < ntri && matTri[orden[j]] === k) j++; g.addGroup(3 * i, 3 * (j - i), k); i = j; }
  if (!mats.length) mats.push(A.mats[0]);
  const r = new csg.Brush(g, mats); r.updateMatrixWorld(true);
  return r;
}

// Evaluator de three-bvh-csg que primero intenta con Manifold (una operación o varias) y, si no se puede,
// usa el de siempre.
export function evaluadorConManifold(THREE, csg) {
  return class extends csg.Evaluator {
    evaluate(a, b, op, destino) {
      if (W) {
        try {
          if (Array.isArray(op)) return op.map(o => evaluarManifold(THREE, csg, a, b, o));
          return evaluarManifold(THREE, csg, a, b, op);
        } catch (e) { if (globalThis.__dbgManifold) console.warn('Manifold no pudo; se usa el motor anterior:', e.message); }
      }
      return super.evaluate(a, b, op, destino);
    }
  };
}

// ---------- Mallas simples {pos, tri} con color por cara ----------
export function solidoDeMalla(m) {
  const mesh = new W.Mesh({ numProp: 3, vertProperties: Float32Array.from(m.pos), triVerts: Uint32Array.from(m.tri), faceID: Uint32Array.from({ length: m.tri.length / 3 }, (_, i) => i) });
  mesh.merge();
  const s = new W.Manifold(mesh), st = s.status?.();
  if (st && st !== 'NoError') { s.delete(); throw new Error('Manifold: ' + st); }
  return s;
}
// a (malla con color) op b (sólido de Manifold ya hecho, color fijo colorB). Devuelve { pos, tri, color }.
export function operarConColor(a, colorA, b, colorB, op) {
  const idA = W.Manifold.reserveIDs(1);
  const meshA = new W.Mesh({ numProp: 3, vertProperties: Float32Array.from(a.pos), triVerts: Uint32Array.from(a.tri), runIndex: Uint32Array.from([0, a.tri.length]), runOriginalID: Uint32Array.from([idA]), faceID: Uint32Array.from({ length: a.tri.length / 3 }, (_, i) => i) });
  meshA.merge();
  const A = new W.Manifold(meshA), st = A.status?.(); if (st && st !== 'NoError') { A.delete(); throw new Error('Manifold: ' + st); }
  const R = op === 'union' ? A.add(b) : op === 'resta' ? A.subtract(b) : A.intersect(b); A.delete();
  const m = R.getMesh(); R.delete();
  const np = m.numProp, nv = m.vertProperties.length / np, pos = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) { pos[3 * i] = m.vertProperties[np * i]; pos[3 * i + 1] = m.vertProperties[np * i + 1]; pos[3 * i + 2] = m.vertProperties[np * i + 2]; }
  const ntri = m.triVerts.length / 3, color = new Int16Array(ntri).fill(colorB), runs = m.runOriginalID || [], ri = m.runIndex || [0, m.triVerts.length];
  for (let r = 0; r < runs.length; r++) if (runs[r] === idA) for (let t = ri[r] / 3; t < ri[r + 1] / 3; t++) color[t] = colorA[m.faceID[t]] ?? colorB;
  return { pos, tri: Uint32Array.from(m.triVerts), color };
}
// Prisma: polígono [x,y,...] en el plano (u, w) con origen c, desde la altura h0 hasta h1 a lo largo de n.
export function prisma(pol, c, u, w, n, h0, h1) {
  const pts = []; for (let i = 0; i < pol.length; i += 2) pts.push([pol[i], pol[i + 1]]);
  const cs = new W.CrossSection([pts], 'NonZero'), p = cs.extrude(h1 - h0); cs.delete();
  const M = [u[0], u[1], u[2], 0, w[0], w[1], w[2], 0, n[0], n[1], n[2], 0, c[0] + h0 * n[0], c[1] + h0 * n[1], c[2] + h0 * n[2], 1];
  const q = p.transform(M); p.delete();
  return q;
}
export const manifoldW = () => W;

// Limpia una malla cerrada: quita triángulos de área casi nula y aristas diminutas (Manifold simplify),
// conservando el color de cada cara. Devuelve { pos, tri, color } o null si Manifold no puede con ella.
export function limpiarMalla(m, color, tol) {
  if (!W) return null;
  // (sin faceID propio: Manifold no junta caras con distinto faceID; el suyo agrupa las coplanares)
  const mesh = new W.Mesh({ numProp: 3, vertProperties: Float32Array.from(m.pos), triVerts: Uint32Array.from(m.tri) });
  mesh.merge();
  const s = new W.Manifold(mesh), st = s.status?.(); if (st && st !== 'NoError') { s.delete(); return null; }
  const s2 = s.simplify(tol); s.delete();
  const o = s2.getMesh(); s2.delete();
  const np = o.numProp, nv = o.vertProperties.length / np, pos = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) { pos[3 * i] = o.vertProperties[np * i]; pos[3 * i + 1] = o.vertProperties[np * i + 1]; pos[3 * i + 2] = o.vertProperties[np * i + 2]; }
  const ntri = o.triVerts.length / 3, col = color ? new Int16Array(ntri) : null;
  if (col) for (let t = 0; t < ntri; t++) col[t] = color[o.faceID[t]] ?? color[0];
  return { pos, tri: Uint32Array.from(o.triVerts), color: col };
}
