// Ayudas con IA (opcionales) para la Separación inteligente.
// 1) «Pintar con IA (Tencent)»: sube una copia simplificada de la figura al Space público
//    tencent/Hunyuan3D-Part (Hugging Face, P3-SAM), recibe una etiqueta por cara (face_id.npy)
//    y la pasa a todas las caras de la figura real como colores de pintura editables.
// 2) «Pincel inteligente (SAM)»: SlimSAM en el navegador (transformers.js). Un clic sobre el modelo
//    pinta con el color activo la región que SAM ve en la vista actual (render de «ID de cara»).
// Nada se descarga ni se sube hasta que el usuario pulsa el botón. Si este archivo no carga,
// la Separación inteligente funciona igual que siempre.
// Las funciones puras (NPY, simplificar, GLB, transferir, limpiar) no usan DOM ni Three.js: se prueban en Node.

// Versiones fijas (publicadas hace más de dos semanas). Se prueba la primera; si no carga, la siguiente.
const URLS_GRADIO = [
  'https://cdn.jsdelivr.net/npm/@gradio/client@2.1.0/+esm',
  'https://cdn.jsdelivr.net/npm/@gradio/client@1.14.2/+esm',
  'https://cdn.jsdelivr.net/npm/@gradio/client@1.14.2/dist/index.min.js'
];
const URLS_TJS = [
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm',
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2',
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.0'
];
const SPACE = 'tencent/Hunyuan3D-Part';
const SAM_ID = 'Xenova/slimsam-77-uniform';
const MAX_CARAS = 150000;
const CLAVE_TOKEN = 'bisturi.hfToken';

// ===================================================================================
// Partes puras
// ===================================================================================

// Lee un archivo .npy (NumPy) de enteros o reales, 1-D (o N-D, se aplana). Devuelve { datos: Int32Array, forma, tipo }.
export function parsearNPY(buf) {
  const ab = buf instanceof ArrayBuffer ? buf : buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const u8 = new Uint8Array(ab);
  if (u8.length < 10 || u8[0] !== 0x93 || String.fromCharCode(...u8.subarray(1, 6)) !== 'NUMPY') throw new Error('el archivo de etiquetas no es un .npy válido');
  const mayor = u8[6], dv = new DataView(ab);
  const lenCab = mayor >= 2 ? dv.getUint32(8, true) : dv.getUint16(8, true), ini = mayor >= 2 ? 12 : 10;
  const cab = new TextDecoder('latin1').decode(u8.subarray(ini, ini + lenCab));
  const descr = /'descr'\s*:\s*'([^']+)'/.exec(cab)?.[1];
  const fortran = /'fortran_order'\s*:\s*True/.test(cab);
  const formaTxt = /'shape'\s*:\s*\(([^)]*)\)/.exec(cab)?.[1] ?? '';
  const forma = formaTxt.split(',').map(s => s.trim()).filter(Boolean).map(Number);
  if (!descr) throw new Error('cabecera .npy sin tipo');
  if (fortran && forma.length > 1) throw new Error('.npy en orden Fortran no soportado');
  const m = /^([<>|=])([iuf])(\d+)$/.exec(descr); if (!m) throw new Error('tipo .npy no soportado: ' + descr);
  const le = m[1] !== '>', clase = m[2], tam = Number(m[3]);
  const n = forma.reduce((a, b) => a * b, 1), off = ini + lenCab;
  if (off + n * tam > ab.byteLength) throw new Error('.npy cortado (faltan datos)');
  const out = new Int32Array(n);
  for (let i = 0, p = off; i < n; i++, p += tam) {
    let v;
    if (clase === 'f') v = tam === 4 ? dv.getFloat32(p, le) : tam === 8 ? dv.getFloat64(p, le) : NaN;
    else if (tam === 1) v = clase === 'i' ? dv.getInt8(p) : dv.getUint8(p);
    else if (tam === 2) v = clase === 'i' ? dv.getInt16(p, le) : dv.getUint16(p, le);
    else if (tam === 4) v = clase === 'i' ? dv.getInt32(p, le) : dv.getUint32(p, le);
    else if (tam === 8) v = Number(clase === 'i' ? dv.getBigInt64(p, le) : dv.getBigUint64(p, le));
    else throw new Error('tamaño .npy no soportado: ' + descr);
    out[i] = Number.isFinite(v) ? Math.round(v) : -1;
  }
  return { datos: out, forma, tipo: descr };
}

// Simplifica por agrupación de vértices en rejilla hasta ≤ maxCaras. Los vértices se agrupan también por la
// dirección de su normal (6 grupos), para no pegar las dos caras de una pieza fina (capa, oreja).
export function simplificarRejilla(pos, tri, maxCaras = MAX_CARAS) {
  const nf = tri.length / 3, nv = pos.length / 3;
  if (nf <= maxCaras) return { pos: Float32Array.from(pos), tri: Uint32Array.from(tri), simplificada: false, h: 0 };
  const vn = new Float32Array(3 * nv), mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let v = 0; v < nv; v++) for (let k = 0; k < 3; k++) { const x = pos[3 * v + k]; if (x < mn[k]) mn[k] = x; if (x > mx[k]) mx[k] = x; }
  let area = 0;
  for (let f = 0; f < nf; f++) {
    const a = 3 * tri[3 * f], b = 3 * tri[3 * f + 1], c = 3 * tri[3 * f + 2];
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
    area += Math.hypot(x, y, z) / 2;
    for (const v of [a, b, c]) { vn[v] += x; vn[v + 1] += y; vn[v + 2] += z; }
  }
  const dir = new Uint8Array(nv);
  for (let v = 0; v < nv; v++) {
    const x = vn[3 * v], y = vn[3 * v + 1], z = vn[3 * v + 2], ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
    dir[v] = ax >= ay && ax >= az ? (x < 0 ? 1 : 0) : ay >= az ? (y < 0 ? 3 : 2) : (z < 0 ? 5 : 4);
  }
  const diag = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) || 1;
  let h = Math.sqrt(2 * area / maxCaras); if (!(h > 0)) h = diag / 1000;
  h = Math.max(h, diag / 4000); // como mucho ~4000 celdas por lado (claves numéricas seguras)
  let r = null;
  for (let it = 0; it < 14; it++) {
    r = agruparRejilla(pos, tri, dir, mn, mx, h);
    if (r.tri.length / 3 <= maxCaras) break;
    h *= Math.max(1.05, Math.sqrt(r.tri.length / 3 / maxCaras) * 1.02);
  }
  return { ...r, simplificada: true, h };
}
function agruparRejilla(pos, tri, dir, mn, mx, h) {
  const nv = pos.length / 3, nf = tri.length / 3;
  const NY = Math.floor((mx[1] - mn[1]) / h) + 1, NZ = Math.floor((mx[2] - mn[2]) / h) + 1;
  const id = new Int32Array(nv), mapa = new Map(), suma = [];
  for (let v = 0; v < nv; v++) {
    const ix = Math.floor((pos[3 * v] - mn[0]) / h), iy = Math.floor((pos[3 * v + 1] - mn[1]) / h), iz = Math.floor((pos[3 * v + 2] - mn[2]) / h);
    const k = ((ix * NY + iy) * NZ + iz) * 6 + dir[v];
    let c = mapa.get(k);
    if (c === undefined) { c = mapa.size; mapa.set(k, c); suma.push(0, 0, 0, 0); }
    id[v] = c; suma[4 * c] += pos[3 * v]; suma[4 * c + 1] += pos[3 * v + 1]; suma[4 * c + 2] += pos[3 * v + 2]; suma[4 * c + 3]++;
  }
  const nc = mapa.size, P = new Float32Array(3 * nc);
  for (let c = 0; c < nc; c++) { const w = suma[4 * c + 3]; P[3 * c] = suma[4 * c] / w; P[3 * c + 1] = suma[4 * c + 1] / w; P[3 * c + 2] = suma[4 * c + 2] / w; }
  const T = [], vistas = new Set();
  for (let f = 0; f < nf; f++) {
    const a = id[tri[3 * f]], b = id[tri[3 * f + 1]], c = id[tri[3 * f + 2]];
    if (a === b || b === c || a === c) continue;
    const lo = Math.min(a, b, c), hi = Math.max(a, b, c), me = a + b + c - lo - hi, k = lo + ',' + me + ',' + hi;
    if (vistas.has(k)) continue; vistas.add(k); T.push(a, b, c);
  }
  // Se quitan los vértices que ya no usa ninguna cara.
  const usado = new Int32Array(nc).fill(-1); let nu = 0;
  for (const v of T) if (usado[v] < 0) usado[v] = nu++;
  const P2 = new Float32Array(3 * nu); for (let c = 0; c < nc; c++) if (usado[c] >= 0) P2.set(P.subarray(3 * c, 3 * c + 3), 3 * usado[c]);
  const T2 = new Uint32Array(T.length); for (let i = 0; i < T.length; i++) T2[i] = usado[T[i]];
  return { pos: P2, tri: T2 };
}

// GLB binario mínimo (una malla, posiciones + índices uint32). trimesh.load(..., process=False) lo lee
// conservando el orden de las caras.
export function exportarGLB(pos, tri) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) { const k = i % 3; if (pos[i] < mn[k]) mn[k] = pos[i]; if (pos[i] > mx[k]) mx[k] = pos[i]; }
  const P = pos instanceof Float32Array ? pos : Float32Array.from(pos), T = tri instanceof Uint32Array ? tri : Uint32Array.from(tri);
  const lenP = P.byteLength, lenT = T.byteLength, binLen = lenP + lenT; // ambos múltiplos de 4
  const json = {
    asset: { version: '2.0', generator: 'Bisturi 3D' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1, mode: 4 }] }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: P.length / 3, type: 'VEC3', min: mn, max: mx },
      { bufferView: 1, componentType: 5125, count: T.length, type: 'SCALAR' }
    ],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: lenP, target: 34962 }, { buffer: 0, byteOffset: lenP, byteLength: lenT, target: 34963 }],
    buffers: [{ byteLength: binLen }]
  };
  let txt = JSON.stringify(json); while (txt.length % 4) txt += ' ';
  const jb = new TextEncoder().encode(txt), total = 12 + 8 + jb.length + 8 + binLen;
  const out = new ArrayBuffer(total), dv = new DataView(out), u8 = new Uint8Array(out);
  dv.setUint32(0, 0x46546C67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jb.length, true); dv.setUint32(16, 0x4E4F534A, true); u8.set(jb, 20);
  let o = 20 + jb.length; dv.setUint32(o, binLen, true); dv.setUint32(o + 4, 0x004E4942, true); o += 8;
  u8.set(new Uint8Array(P.buffer, P.byteOffset, lenP), o); u8.set(new Uint8Array(T.buffer, T.byteOffset, lenT), o + lenP);
  return out;
}

// Centro, normal (unitaria) y área de cada cara.
export function datosCaras(pos, tri) {
  const nf = tri.length / 3, cent = new Float32Array(3 * nf), nor = new Float32Array(3 * nf), area = new Float32Array(nf);
  for (let f = 0; f < nf; f++) {
    const a = 3 * tri[3 * f], b = 3 * tri[3 * f + 1], c = 3 * tri[3 * f + 2];
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.hypot(x, y, z);
    area[f] = l / 2; const il = l > 0 ? 1 / l : 0; nor[3 * f] = x * il; nor[3 * f + 1] = y * il; nor[3 * f + 2] = z * il;
    for (let k = 0; k < 3; k++) cent[3 * f + k] = (pos[a + k] + pos[b + k] + pos[c + k]) / 3;
  }
  return { cent, nor, area };
}

// Distancia² de un punto a un triángulo (punto más cercano, Ericson).
function dist2Tri(px, py, pz, P, i0, i1, i2) {
  const ax = P[i0], ay = P[i0 + 1], az = P[i0 + 2], bx = P[i1], by = P[i1 + 1], bz = P[i1 + 2], cx = P[i2], cy = P[i2 + 1], cz = P[i2 + 2];
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az, apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let qx, qy, qz;
  if (d1 <= 0 && d2 <= 0) { qx = ax; qy = ay; qz = az; }
  else {
    const bpx = px - bx, bpy = py - by, bpz = pz - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) { qx = bx; qy = by; qz = bz; }
    else {
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); qx = ax + v * abx; qy = ay + v * aby; qz = az + v * abz; }
      else {
        const cpx = px - cx, cpy = py - cy, cpz = pz - cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) { qx = cx; qy = cy; qz = cz; }
        else {
          const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); qx = ax + w * acx; qy = ay + w * acy; qz = az + w * acz; }
          else {
            const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + d5 - d6); qx = bx + w * (cx - bx); qy = by + w * (cy - by); qz = bz + w * (cz - bz); }
            else { const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; qx = ax + abx * v + acx * w; qy = ay + aby * v + acy * w; qz = az + abz * v + acz * w; }
          }
        }
      }
    }
  }
  return (px - qx) ** 2 + (py - qy) ** 2 + (pz - qz) ** 2;
}

// Etiquetas de la malla simplificada (etS, una por cara) → todas las caras de la malla real (por la cara
// más cercana; se prefieren caras con la misma orientación). Rejilla hash propia (densa, con CSR).
// opts.pausa: función async que se llama cada cierto número de caras (para no congelar la pantalla).
export async function transferirEtiquetas(posS, triS, etS, posR, triR, { pausa = null, datosR = null } = {}) {
  const S = datosCaras(posS, triS), nS = triS.length / 3, R = datosCaras(posR, triR), nR = triR.length / 3;
  if (!nS) throw new Error('la malla simplificada está vacía');
  // tamaño de celda ≈ arista media de la malla simplificada
  let sumL = 0, mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let f = 0; f < nS; f++) { const a = 3 * triS[3 * f], b = 3 * triS[3 * f + 1]; sumL += Math.hypot(posS[b] - posS[a], posS[b + 1] - posS[a + 1], posS[b + 2] - posS[a + 2]); }
  for (const [P] of [[posS], [posR]]) for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < mn[k]) mn[k] = P[i]; if (P[i] > mx[k]) mx[k] = P[i]; }
  let cel = Math.max(1e-9, 1.2 * sumL / nS);
  const dims = () => [0, 1, 2].map(k => Math.floor((mx[k] - mn[k]) / cel) + 1);
  let D = dims(); while (D[0] * D[1] * D[2] > 8e6) { cel *= 1.25; D = dims(); }
  const [NX, NY, NZ] = D, nc = NX * NY * NZ, celda = new Int32Array(nS), ini = new Int32Array(nc + 1);
  const ix = (x, k) => Math.min(D[k] - 1, Math.max(0, Math.floor((x - mn[k]) / cel)));
  for (let f = 0; f < nS; f++) { const c = (ix(S.cent[3 * f], 0) * NY + ix(S.cent[3 * f + 1], 1)) * NZ + ix(S.cent[3 * f + 2], 2); celda[f] = c; ini[c + 1]++; }
  for (let c = 0; c < nc; c++) ini[c + 1] += ini[c];
  const lista = new Int32Array(nS), pos = ini.slice(0, nc); for (let f = 0; f < nS; f++) lista[pos[celda[f]]++] = f;
  // radio máximo de un triángulo simplificado (para saber cuándo parar de buscar)
  let rad = 0;
  for (let f = 0; f < nS; f++) for (let k = 0; k < 3; k++) { const v = 3 * triS[3 * f + k]; const d = Math.hypot(posS[v] - S.cent[3 * f], posS[v + 1] - S.cent[3 * f + 1], posS[v + 2] - S.cent[3 * f + 2]); if (d > rad) rad = d; }
  const RMAX = Math.max(2, Math.min(12, Math.ceil(rad / cel) + 1));
  const out = new Int32Array(nR), K = 6, candF = new Int32Array(K), candD = new Float64Array(K);
  for (let f = 0; f < nR; f++) {
    if (pausa && f && f % 150000 === 0) await pausa(f / nR);
    const x = R.cent[3 * f], y = R.cent[3 * f + 1], z = R.cent[3 * f + 2], nx = R.nor[3 * f], ny = R.nor[3 * f + 1], nz = R.nor[3 * f + 2];
    const cx = ix(x, 0), cy = ix(y, 1), cz = ix(z, 2);
    let nk = 0, peor = 0;
    for (let r = 0; r <= RMAX; r++) {
      // con K candidatos, se para cuando la siguiente capa ya no puede tener un centro más cerca
      if (nk === K && (r - 1) * cel > Math.sqrt(candD[peor])) break;
      for (let a = -r; a <= r; a++) { const X = cx + a; if (X < 0 || X >= NX) continue;
        for (let b = -r; b <= r; b++) { const Y = cy + b; if (Y < 0 || Y >= NY) continue;
          const borde = Math.abs(a) === r || Math.abs(b) === r;
          for (let c = -r; c <= r; c += (borde ? 1 : 2 * r || 1)) { const Z = cz + c; if (Z < 0 || Z >= NZ) continue;
            const cc = (X * NY + Y) * NZ + Z;
            for (let i = ini[cc], e = ini[cc + 1]; i < e; i++) {
              const g = lista[i], d = (S.cent[3 * g] - x) ** 2 + (S.cent[3 * g + 1] - y) ** 2 + (S.cent[3 * g + 2] - z) ** 2;
              if (nk < K) { candF[nk] = g; candD[nk] = d; nk++; if (nk === K) { peor = 0; for (let j = 1; j < K; j++) if (candD[j] > candD[peor]) peor = j; } }
              else if (d < candD[peor]) { candF[peor] = g; candD[peor] = d; peor = 0; for (let j = 1; j < K; j++) if (candD[j] > candD[peor]) peor = j; }
            }
            if (r === 0) break;
          }
        }
      }
    }
    // entre los candidatos, la cara de distancia real más corta (con castigo si mira al lado contrario)
    let mejor = -1, mejorS = Infinity;
    for (let j = 0; j < nk; j++) {
      const g = candF[j], d = Math.sqrt(dist2Tri(x, y, z, posS, 3 * triS[3 * g], 3 * triS[3 * g + 1], 3 * triS[3 * g + 2]));
      const dot = nx * S.nor[3 * g] + ny * S.nor[3 * g + 1] + nz * S.nor[3 * g + 2];
      const s = d + .35 * cel * (1 - dot);
      if (s < mejorS) { mejorS = s; mejor = g; }
    }
    out[f] = mejor >= 0 ? etS[mejor] : -1;
  }
  return out;
}

// Limpieza en la malla real: rellena las caras sin etiqueta (-1), pasa las islas diminutas a la etiqueta vecina
// con más borde compartido, limita el número de etiquetas y las renumera por área (la mayor = «Objeto 1»).
// gemela: media arista → media arista gemela (o <0), como topologia() de nucleo-malla.js.
export function limpiarEtiquetas(et0, gemela, area, { minFrac = .0008, maxEtiquetas = 24 } = {}) {
  const nf = et0.length, et = Int32Array.from(et0);
  let total = 0; for (let f = 0; f < nf; f++) total += area[f];
  const vecinoDe = (f, k) => { const h = gemela[3 * f + k]; return h >= 0 ? (h / 3) | 0 : -1; };
  // 1) sin etiqueta: se rellenan desde los vecinos, por capas
  let pend = []; for (let f = 0; f < nf; f++) if (et[f] < 0) pend.push(f);
  while (pend.length) {
    const sig = [], nuevos = [];
    for (const f of pend) { let e = -1; for (let k = 0; k < 3 && e < 0; k++) { const g = vecinoDe(f, k); if (g >= 0 && et[g] >= 0) e = et[g]; } if (e >= 0) nuevos.push(f, e); else sig.push(f); }
    if (!nuevos.length) { for (const f of sig) et[f] = 0; break; }
    for (let i = 0; i < nuevos.length; i += 2) et[nuevos[i]] = nuevos[i + 1];
    pend = sig;
  }
  // 2) islas pequeñas (zonas conexas de una misma etiqueta) → etiqueta vecina con más borde
  const comp = new Int32Array(nf);
  for (let pasada = 0; pasada < 6; pasada++) {
    comp.fill(-1); const islas = []; let cambios = 0;
    for (let s = 0; s < nf; s++) {
      if (comp[s] >= 0) continue;
      const L = et[s], caras = [s], id = islas.length; comp[s] = id; let a = 0;
      for (let i = 0; i < caras.length; i++) { const f = caras[i]; a += area[f]; for (let k = 0; k < 3; k++) { const g = vecinoDe(f, k); if (g >= 0 && comp[g] < 0 && et[g] === L) { comp[g] = id; caras.push(g); } } }
      islas.push({ L, caras, a });
    }
    const limite = minFrac * total;
    for (const isla of islas.filter(x => x.a < limite).sort((p, q) => p.a - q.a)) {
      const borde = new Map();
      for (const f of isla.caras) for (let k = 0; k < 3; k++) { const g = vecinoDe(f, k); if (g >= 0 && et[g] !== et[f]) borde.set(et[g], (borde.get(et[g]) || 0) + 1); }
      if (!borde.size) continue; // parte suelta: se queda como está
      let mejor = -1, nm = -1; for (const [L, n] of borde) if (n > nm) { nm = n; mejor = L; }
      for (const f of isla.caras) et[f] = mejor; cambios++;
    }
    if (!cambios) break;
  }
  // 3) como mucho maxEtiquetas: la más pequeña pasa a su vecina con más borde
  for (let it = 0; it < 500; it++) {
    const ar = new Map(); for (let f = 0; f < nf; f++) ar.set(et[f], (ar.get(et[f]) || 0) + area[f]);
    if (ar.size <= maxEtiquetas) break;
    const orden = [...ar].sort((p, q) => p[1] - q[1]); let hecho = false;
    for (const [L] of orden) {
      const borde = new Map();
      for (let f = 0; f < nf; f++) if (et[f] === L) for (let k = 0; k < 3; k++) { const g = vecinoDe(f, k); if (g >= 0 && et[g] !== L) borde.set(et[g], (borde.get(et[g]) || 0) + 1); }
      if (!borde.size) continue;
      let mejor = -1, nm = -1; for (const [M, n] of borde) if (n > nm) { nm = n; mejor = M; }
      for (let f = 0; f < nf; f++) if (et[f] === L) et[f] = mejor;
      hecho = true; break;
    }
    if (!hecho) break;
  }
  // 4) renumerar por área (de mayor a menor)
  const ar = new Map(); for (let f = 0; f < nf; f++) ar.set(et[f], (ar.get(et[f]) || 0) + area[f]);
  const nuevo = new Map([...ar].sort((p, q) => q[1] - p[1]).map(([L], i) => [L, i]));
  for (let f = 0; f < nf; f++) et[f] = nuevo.get(et[f]);
  return { etiquetas: et, total: nuevo.size };
}

// Endpoint de segmentación en la descripción de view_api(): el que se llama «segment» o devuelve un archivo «face id».
export function buscarEndpoint(api) {
  const cand = [];
  for (const [k, v] of Object.entries(api?.named_endpoints || {})) cand.push({ nombre: k, info: v });
  for (const [k, v] of Object.entries(api?.unnamed_endpoints || {})) cand.push({ indice: Number(k), info: v });
  let mejor = null, ms = -Infinity;
  for (const c of cand) {
    const nom = String(c.nombre || ''), params = c.info?.parameters || [], rets = c.info?.returns || [];
    let s = 0;
    if (/segment/i.test(nom)) s += 10;
    if (/generat|explode|xpart/i.test(nom)) s -= 10;
    if (rets.some(r => /face/i.test(String(r.label || '')))) s += 6;
    if (rets.some(r => /npy/i.test(JSON.stringify(r)))) s += 2;
    if (params.some(p => /model3d|file/i.test(String(p.component || '')))) s += 2;
    if (params.some(p => /connect/i.test(String(p.parameter_name || p.label || '')))) s += 3;
    if (s > ms) { ms = s; mejor = c; }
  }
  return ms >= 5 ? mejor : null;
}
// Datos de la llamada con los valores por defecto del Space; por nombre si view_api los da, si no por posición.
export function armarDatos(params, archivo) {
  const def = [archivo, true, true, .95, 42];
  if (!params?.length) return def;
  const valor = (p, i) => {
    const n = String(p.parameter_name || p.label || ''), comp = String(p.component || '').toLowerCase();
    if (/model3d|file|upload/.test(comp) || /mesh|path|file/i.test(n)) return archivo;
    if (/connect/i.test(n)) return true;
    if (/thresh|umbral/i.test(n)) return .95;
    if (/post/i.test(n)) return true;
    if (/seed|semilla/i.test(n)) return 42;
    if (p.parameter_has_default) return p.parameter_default;
    return def[i] ?? null;
  };
  if (params.every(p => p.parameter_name)) { const o = {}; params.forEach((p, i) => { o[p.parameter_name] = valor(p, i); }); return o; }
  return params.map(valor);
}
// Busca en la respuesta del Space el archivo .npy (url o ruta).
export function buscarNPY(datos) {
  let res = null;
  const ver = x => {
    if (res || x == null) return;
    if (typeof x === 'string') { if (/\.npy(\?|$)/i.test(x)) res = { url: x }; return; }
    if (Array.isArray(x)) { x.forEach(ver); return; }
    if (typeof x === 'object') {
      const nombre = String(x.orig_name || x.path || x.url || x.name || '');
      if (/\.npy(\?|$)/i.test(nombre) && (x.url || x.path)) { res = { url: x.url || null, path: x.path || null }; return; }
      Object.values(x).forEach(ver);
    }
  };
  ver(datos); return res;
}
// Mensajes claros para los fallos típicos.
export function explicarError(err) {
  const t = String(err?.message || err?.title || err || '');
  if (err?.codigo === 'endpoint') return 'el Space de Tencent cambió y no se encontró su función de segmentación. Esta ayuda no está disponible por ahora; pinta a mano como siempre.';
  if (err?.codigo === 'cancelado') return 'cancelado.';
  if (err?.codigo) return t;
  if (/quota|zerogpu|gpu (task|duration)|exceeded|too many requests|\b429\b/i.test(t)) return 'se agotó la cuota gratis de GPU de hoy (ZeroGPU). Prueba mañana, o pon tu token de Hugging Face (con cuenta gratis hay algo más de cuota).';
  if (/\b401\b|\b403\b|unauthori[sz]ed|invalid (user )?(token|credentials)|token (is )?(invalid|expired)/i.test(t)) return 'Hugging Face no aceptó el token. Revísalo (debe empezar por «hf_», tipo lectura) o bórralo para probar sin token.';
  if (/sleep|paused|stopped|building|runtime error|not running|space.*(error|down)|\b50[234]\b/i.test(t)) return 'el Space de Tencent está dormido, en mantenimiento o caído. Espera unos minutos y vuelve a probar.';
  if (/failed to fetch|networkerror|load failed|could not (resolve|connect)|connection|timeout|tiempo/i.test(t)) return 'no se pudo conectar (sin internet, red bloqueada o el Space no responde). ' + t;
  return t || 'error desconocido.';
}
class ErrorIA extends Error { constructor(codigo, msg) { super(msg); this.codigo = codigo; } }

// ===================================================================================
// Interfaz (navegador)
// ===================================================================================
async function importarPrimero(urls) {
  let ult = null;
  for (const u of urls) { try { return await import(/* @vite-ignore */ u); } catch (e) { ult = e; console.warn('No cargó', u, e); } }
  throw new Error('no se pudo descargar la librería (' + (ult?.message || 'sin red') + ')');
}
const pausa = () => new Promise(r => setTimeout(r, 0));
const conTiempo = (p, ms, que) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`tiempo agotado (${que})`)), ms))]);
const leerToken = () => { try { return localStorage.getItem(CLAVE_TOKEN) || ''; } catch { return ''; } };
const guardarToken = t => { try { if (t) localStorage.setItem(CLAVE_TOKEN, t); else localStorage.removeItem(CLAVE_TOKEN); } catch { /* modo privado: no se guarda */ } };

function estilos() {
  if (document.getElementById('si-ia-estilos')) return;
  const s = document.createElement('style'); s.id = 'si-ia-estilos';
  s.textContent = `.si-ia{display:block}.si-ia>details>summary{cursor:pointer;font-weight:800;font-size:13px;color:#bfe6ff;list-style-position:inside;padding:2px 0}
.si-ia-cuerpo{display:grid;gap:6px;margin-top:6px}.si-ia-nota{margin:0;font-size:12px;line-height:1.35;opacity:.85;white-space:normal}
.si-ia-token{display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:12px}.si-ia-token input{flex:1 1 180px;min-width:0;padding:6px 8px;border-radius:8px;border:1px solid #2f6db3;background:#0b2246;color:#fff;font:12px ui-monospace,monospace}`;
  document.head.append(s);
}

export function montarAyudasIA(o) {
  const { THREE, renderer, camera, status, ctx, barra, lienzo, caja, getEstado, ponerEtiquetas, pintarCaras, apagarPincel } = o;
  estilos();
  const fila = document.createElement('div'); fila.className = 'si-ia';
  fila.innerHTML = `<details><summary>Ayudas con IA (opcional)</summary><div class="si-ia-cuerpo">
    <div class="si-fila">
      <button type="button" class="si-ia-tencent secondary" title="Sube una copia simplificada de la figura a Hugging Face; la IA de Tencent propone las piezas como colores">Pintar con IA (Tencent)</button>
      <button type="button" class="si-ia-sam secondary" title="Toca una zona del modelo y se pinta con el color elegido toda la región que la IA ve (todo en tu equipo)">Pincel inteligente (SAM)</button>
      <button type="button" class="si-ia-deshacer secondary" title="Vuelve a los colores de antes de la última ayuda con IA">Deshacer IA</button>
    </div>
    <p class="si-ia-nota"><b>Pintar con IA (Tencent):</b> gratis con límites (unas 2 figuras al día sin token, unas 5 con cuenta gratuita de Hugging Face). Se sube a Hugging Face una copia simplificada de la figura (servidores de Tencent/HF). Puede tardar 1-3 min o fallar si el Space está dormido o lleno. Luego retoca los colores y pulsa «Separar» como siempre. (Licencia de Tencent: no válida en UE, Reino Unido y Corea del Sur.)</p>
    <label class="si-ia-token">Token de Hugging Face (opcional, tipo lectura):<input type="password" autocomplete="off" spellcheck="false" placeholder="hf_…" aria-label="Token de Hugging Face"><button type="button" class="si-ia-borrar secondary">Borrar</button></label>
    <p class="si-ia-nota"><b>Pincel inteligente (SAM):</b> funciona en tu navegador, no sube nada (la primera vez descarga el modelo, ~15-40 MB). Elige un color, activa el pincel y toca una zona. Mayús+clic quita lo que sobró. Al girar la vista se vuelve a analizar (unos segundos).</p>
  </div></details>`;
  barra.append(fila);
  fila.addEventListener('keydown', e => e.stopPropagation());
  const q = s => fila.querySelector(s);
  const bT = q('.si-ia-tencent'), bS = q('.si-ia-sam'), bD = q('.si-ia-deshacer'), campo = q('.si-ia-token input');
  campo.value = leerToken();
  campo.addEventListener('change', () => { const t = campo.value.trim(); campo.value = t; guardarToken(t); status(t ? 'Token de Hugging Face guardado en este navegador.' : 'Token borrado.'); });
  q('.si-ia-borrar').onclick = () => { campo.value = ''; guardarToken(''); status('Token de Hugging Face borrado de este navegador.'); };

  // ---------- deshacer (solo lo que hicieron estas ayudas) ----------
  const pila = [];
  function guardarTodo(est) { pila.push({ tipo: 'todo', est, et: Int32Array.from(est.etiquetas), total: est.total, paleta: est.paleta ? est.paleta.slice() : null, extra: { prof: [...est.prof], ocultas: [...est.ocultas], pequenas: est.pequenas ?? null } }); if (pila.length > 20) pila.shift(); }
  bD.onclick = () => {
    const est = getEstado();
    while (pila.length && pila[pila.length - 1].est !== est) pila.pop();
    const u = pila.pop(); if (!u) return status('No hay nada de la IA que deshacer.');
    if (u.tipo === 'todo') ponerEtiquetas(u.et, u.total, u.paleta, u.extra); else pintarCaras(u.caras, null, u.valores);
    if (sam.ultimo?.deshacer === u) sam.ultimo = null;
    status('Deshecho: los colores volvieron a como estaban antes de la IA.');
  };

  // ---------- 1) Tencent ----------
  let trabajo = null, aceptado = false;
  bT.onclick = async () => {
    if (trabajo) { trabajo.cancelar(); return; }
    const est = getEstado();
    if (!est) return status('Abre primero la Separación inteligente.');
    if (est.ocupado) return;
    if (!aceptado && !confirm('Se subirá a Hugging Face (Space público de Tencent) una copia simplificada de esta figura para que la IA proponga las piezas.\n\nGratis con límites (unas 2-5 figuras al día). ¿Continuar?')) return;
    aceptado = true;
    desactivarSAM();
    const token = campo.value.trim() || leerToken();
    let cancelado = false, sub = null;
    trabajo = { cancelar() { cancelado = true; try { sub?.cancel?.(); } catch { /* nada */ } } };
    const texto0 = bT.textContent; bT.textContent = 'Cancelar IA'; bT.classList.add('activo');
    const comprobar = () => { if (cancelado) throw new ErrorIA('cancelado', 'cancelado'); if (getEstado() !== est) throw new ErrorIA('cambio', 'la Separación inteligente se cerró o cambió de pieza; no se aplicó nada.'); };
    try {
      status('IA (Tencent) 1/5: preparando una copia simplificada de la figura…'); await pausa();
      const s = simplificarRejilla(est.m.pos, est.m.tri, MAX_CARAS), nS = s.tri.length / 3;
      const glb = exportarGLB(s.pos, s.tri); comprobar();
      status(`IA (Tencent) 2/5: cargando el cliente de Hugging Face… (figura: ${nS.toLocaleString('es')} caras, ${(glb.byteLength / 1048576).toFixed(1)} MB)`);
      const G = await importarPrimero(URLS_GRADIO); comprobar();
      const Client = G.Client || G.client?.Client || G.default?.Client, handle = G.handle_file || G.handleFile || G.default?.handle_file;
      if (!Client?.connect) throw new Error('la librería de Gradio no trae Client.connect');
      status('IA (Tencent) 3/5: conectando con el Space (si estaba dormido, despertarlo tarda 1-3 min)…');
      const opc = { events: ['data', 'status'], status_callback: e => { const st = String(e?.status || '').toLowerCase(); if (st && st !== 'running') status(`IA (Tencent): el Space está «${st}»${e?.detail ? ' (' + e.detail + ')' : ''}… esperando.`); } };
      if (token) { opc.hf_token = token; opc.token = token; }
      const client = await conTiempo(Client.connect(SPACE, opc), 240000, 'conectar con el Space'); comprobar();
      let ep = null, api = null;
      try { api = await conTiempo(client.view_api(), 60000, 'leer la API'); } catch (e) { console.warn('view_api:', e); }
      if (api) { ep = buscarEndpoint(api); if (!ep) throw new ErrorIA('endpoint', 'endpoint no encontrado'); }
      else ep = { nombre: '/segment', info: null, adivinado: true }; // sin descripción: el nombre por convención de Gradio
      const archivo = new File([glb], 'figura.glb', { type: 'model/gltf-binary' });
      const datos = armarDatos(ep.info?.parameters, handle ? handle(archivo) : archivo);
      status('IA (Tencent) 4/5: subiendo la figura y esperando a la GPU…');
      sub = client.submit(ep.nombre ?? ep.indice, datos);
      let resultado = null;
      const recibir = (async () => {
        for await (const msg of sub) {
          if (cancelado) break;
          if (msg?.type === 'status') {
            if (msg.stage === 'error') throw new Error(msg.message || 'el Space devolvió un error');
            if (msg.stage === 'pending' && msg.position != null) status(`IA (Tencent) 4/5: en cola, puesto ${msg.position + 1}${msg.eta ? ` (~${Math.round(msg.eta)} s)` : ''}…`);
            else if (msg.stage === 'generating' || msg.stage === 'pending') status('IA (Tencent) 4/5: la IA está segmentando la figura…');
          } else if (msg?.type === 'data') { resultado = msg.data; break; }
        }
      })();
      try { await conTiempo(recibir, 420000, 'segmentación'); }
      catch (e) { if (ep.adivinado && /endpoint|not found|no such|unknown/i.test(String(e?.message || e))) throw new ErrorIA('endpoint', 'endpoint no encontrado'); throw e; }
      comprobar();
      if (!resultado) throw new Error('el Space no devolvió resultado');
      const npy = buscarNPY(resultado);
      if (!npy) throw new ErrorIA('sin-npy', 'el Space respondió, pero sin el archivo de etiquetas (face_id.npy).');
      let url = npy.url;
      if (!url && npy.path) { const raiz = client.config?.root || ''; url = `${raiz}${client.config?.api_prefix || ''}/file=${npy.path}`; }
      let r = await fetch(url).catch(() => null);
      if ((!r || !r.ok) && token) r = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
      if (!r || !r.ok) throw new Error(`no se pudo descargar face_id.npy (${r ? r.status : 'red'})`);
      const { datos: etS } = parsearNPY(await r.arrayBuffer()); comprobar();
      if (etS.length !== nS) throw new ErrorIA('tam', `la IA devolvió ${etS.length} etiquetas para ${nS} caras; no se aplicó nada.`);
      status('IA (Tencent) 5/5: pasando las etiquetas a toda la figura…'); await pausa();
      const etR = s.simplificada ? await transferirEtiquetas(s.pos, s.tri, etS, est.m.pos, est.m.tri, { pausa: async p => { status(`IA (Tencent) 5/5: pasando las etiquetas… ${Math.round(p * 100)} %`); await pausa(); comprobar(); } }) : Int32Array.from(etS);
      comprobar();
      const { area } = datosCaras(est.m.pos, est.m.tri);
      const { etiquetas, total } = limpiarEtiquetas(etR, est.topo.gemela, area);
      if (total < 2) throw new ErrorIA('una', 'la IA no encontró piezas distintas en esta figura; no se cambió nada.');
      guardarTodo(est);
      if (!ponerEtiquetas(etiquetas, total)) { pila.pop(); throw new ErrorIA('cambio', 'no se pudieron aplicar los colores (la separación está ocupada).'); }
      status(`IA (Tencent): ${total} piezas propuestas como colores. Retoca con «Agregar»/«Quitar» y pulsa «Separar». «Deshacer IA» vuelve a tus colores.`);
      ctx.abrirVista?.();
    } catch (err) {
      console.warn('IA (Tencent):', err);
      status('IA (Tencent): ' + explicarError(err));
    } finally { trabajo = null; bT.textContent = texto0; bT.classList.remove('activo'); }
  };

  // ---------- 2) Pincel inteligente (SAM) ----------
  const sam = { activo: false, cargando: null, T: null, modelo: null, proc: null, disp: null, vista: null, ocupado: false, ultimo: null, aux: null };
  function desactivarSAM(msg) {
    if (!sam.activo) return;
    sam.activo = false; bS.classList.remove('activo'); lienzo.style.cursor = '';
    if (msg) status(msg);
  }
  async function cargarSAM() {
    if (sam.modelo) return;
    if (sam.cargando) return sam.cargando;
    sam.cargando = (async () => {
      let webgpu = false;
      try { webgpu = !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch { webgpu = false; }
      const mb = webgpu ? '~40' : '~15';
      status(`Pincel inteligente: cargando modelo (${mb} MB, solo la primera vez)…`);
      const T = await importarPrimero(URLS_TJS);
      try { T.env.allowLocalModels = false; } catch { /* nada */ }
      const SamModel = T.SamModel || T.AutoModel;
      if (!SamModel || !T.AutoProcessor || !T.RawImage || !T.Tensor) throw new Error('transformers.js no trae SamModel/AutoProcessor/RawImage');
      const archivos = new Map();
      const progreso = p => {
        if (p?.status !== 'progress' || !p.file) return;
        archivos.set(p.file, [p.loaded || 0, p.total || 0]);
        let a = 0, t = 0; for (const [x, y] of archivos.values()) { a += x; t += y; }
        status(`Pincel inteligente: cargando modelo (${mb} MB)… ${(a / 1048576).toFixed(1)}${t ? ' / ' + (t / 1048576).toFixed(1) : ''} MB`);
      };
      const intentos = webgpu ? [{ device: 'webgpu', dtype: 'fp16' }, { device: 'webgpu', dtype: 'fp32' }, { device: 'wasm', dtype: 'q8' }] : [{ device: 'wasm', dtype: 'q8' }, { device: 'wasm', dtype: 'fp32' }];
      let ult = null;
      for (const op of intentos) {
        try { sam.modelo = await SamModel.from_pretrained(SAM_ID, { ...op, progress_callback: progreso }); sam.disp = op.device; break; }
        catch (e) { ult = e; console.warn('SAM no cargó con', op, e); }
      }
      if (!sam.modelo) throw new Error('no se pudo cargar el modelo SAM (' + (ult?.message || '') + ')');
      sam.proc = await T.AutoProcessor.from_pretrained(SAM_ID);
      sam.T = T;
    })();
    try { await sam.cargando; } finally { sam.cargando = null; }
  }
  bS.onclick = async () => {
    if (sam.activo) return desactivarSAM('Pincel inteligente apagado.');
    const est = getEstado(); if (!est) return status('Abre primero la Separación inteligente.');
    if (est.cortando) return status('Sal de «Cortar» para usar el pincel inteligente.');
    apagarPincel?.(); if (ctx.enVista) ctx.cerrarVista?.(false);
    sam.activo = true; bS.classList.add('activo'); lienzo.style.cursor = 'crosshair';
    try {
      await cargarSAM();
      if (!sam.activo) return;
      status(`Pincel inteligente listo (${sam.disp === 'webgpu' ? 'GPU' : 'CPU'}). ` + (est.activa != null && est.activa >= 0 ? `Toca una zona para pasarla a «Objeto ${est.activa + 1}». Mayús+clic quita lo que sobra.` : 'Elige un color en la barra (o «+ Nueva pieza») y toca una zona del modelo.'));
    } catch (err) {
      console.warn('SAM:', err); desactivarSAM();
      status('Pincel inteligente: ' + explicarError(err));
    }
  };
  // Al cerrar la Separación inteligente (la barra se oculta) el pincel inteligente se apaga y se cancela la IA.
  new MutationObserver(() => { if (barra.hidden) { desactivarSAM(); trabajo?.cancelar(); } }).observe(barra, { attributes: true, attributeFilter: ['hidden'] });
  // «Agregar», «Quitar», «Cortar» o «Cancelar» apagan el pincel inteligente.
  barra.addEventListener('click', e => { if (sam.activo && e.target.closest?.('.si-agregar,.si-quitar,.si-cortar,.si-cancelar,.si-separar')) desactivarSAM(); }, true);

  // Render auxiliar: normales (imagen para SAM) e ID de cara (cara+1 en RGB, sin suavizado), misma cámara.
  const matNormal = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
  const matID = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 fid; varying vec3 vF; void main(){ vF = fid; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vF; void main(){ gl_FragColor = vec4(vF, 1.0); }'
  });
  matID.toneMapped = false;
  function auxDe(vista) {
    const gv = vista.geometry;
    if (sam.aux?.gv !== gv) {
      sam.aux?.g.dispose(); // (la geometría vieja ya no se usa: la de la vista anterior se desechó al salir)
      const nf = gv.getAttribute('position').count / 3, a = new Uint8Array(nf * 9);
      for (let f = 0; f < nf; f++) { const v = f + 1, r = v & 255, g = (v >> 8) & 255, b = (v >> 16) & 255; for (let k = 0; k < 3; k++) { a[9 * f + 3 * k] = r; a[9 * f + 3 * k + 1] = g; a[9 * f + 3 * k + 2] = b; } }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', gv.getAttribute('position')); g.setAttribute('normal', gv.getAttribute('normal')); g.setAttribute('fid', new THREE.BufferAttribute(a, 3, true));
      const malla = new THREE.Mesh(g, matNormal); malla.matrixAutoUpdate = false; malla.frustumCulled = false;
      const escena = new THREE.Scene(); escena.add(malla);
      sam.aux = { gv, g, malla, escena };
    }
    const ax = sam.aux;
    if (ax.g.index !== gv.index) ax.g.setIndex(gv.index); // las piezas ocultas con el ojo no están en el índice
    vista.updateMatrixWorld(true); ax.malla.matrix.copy(vista.matrixWorld); ax.malla.matrixWorld.copy(vista.matrixWorld);
    return ax;
  }
  function renderAux(ax, mat, W, H) {
    const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true, samples: 0, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    const prevRT = renderer.getRenderTarget(), prevC = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha(), prevAuto = renderer.autoClear;
    const buf = new Uint8Array(W * H * 4);
    try {
      ax.malla.material = mat;
      renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.autoClear = true;
      renderer.clear(true, true, true); renderer.render(ax.escena, camera);
      renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
    } finally {
      renderer.setRenderTarget(prevRT); renderer.setClearColor(prevC, prevA); renderer.autoClear = prevAuto; rt.dispose();
      window.bisturiRedibujar?.();
    }
    return buf; // filas de abajo arriba
  }
  function claveVista(est, W, H) {
    camera.updateMatrixWorld(); const r = x => Math.round(x * 1e5);
    return [W, H, ...camera.matrixWorld.elements.map(r), ...camera.projectionMatrix.elements.map(r), [...est.ocultas].sort().join('.')].join(',');
  }
  async function prepararVista(est) {
    const rc = lienzo.getBoundingClientRect(), esc = Math.min(1, 1024 / Math.max(rc.width, rc.height, 1));
    const W = Math.max(16, Math.round(rc.width * esc)), H = Math.max(16, Math.round(rc.height * esc)), clave = claveVista(est, W, H);
    if (sam.vista && sam.vista.est === est && sam.vista.vistaObj === est.vista && sam.vista.clave === clave) return sam.vista;
    status('Pincel inteligente: analizando la vista…'); await pausa();
    const ax = auxDe(est.vista);
    const nb = renderAux(ax, matNormal, W, H), ib = renderAux(ax, matID, W, H);
    const rgb = new Uint8ClampedArray(W * H * 3), ids = new Int32Array(W * H);
    for (let y = 0; y < H; y++) { const fy = H - 1 - y; for (let x = 0; x < W; x++) { const s = 4 * (fy * W + x), d = y * W + x; rgb[3 * d] = nb[s]; rgb[3 * d + 1] = nb[s + 1]; rgb[3 * d + 2] = nb[s + 2]; ids[d] = ib[s] | (ib[s + 1] << 8) | (ib[s + 2] << 16); } }
    const img = new sam.T.RawImage(rgb, W, H, 3);
    const entradas = await sam.proc(img);
    const emb = await sam.modelo.get_image_embeddings(entradas);
    sam.vista = { est, vistaObj: est.vista, clave, W, H, ids, emb, original: entradas.original_sizes, reshaped: entradas.reshaped_input_sizes };
    return sam.vista;
  }
  async function decodificar(v, puntos) {
    const T = sam.T, rs = v.reshaped[0], rh = Number(rs[0]), rw = Number(rs[1]);
    const pts = new Float32Array(puntos.length * 2); puntos.forEach((p, i) => { pts[2 * i] = p.u * rw; pts[2 * i + 1] = p.w * rh; });
    const input_points = new T.Tensor('float32', pts, [1, 1, puntos.length, 2]);
    const input_labels = new T.Tensor('int64', BigInt64Array.from(puntos.map(p => BigInt(p.label))), [1, 1, puntos.length]);
    const out = await sam.modelo({ ...v.emb, input_points, input_labels });
    const masks = await sam.proc.post_process_masks(out.pred_masks, v.original, v.reshaped);
    const m = masks[0], dims = m.dims, Hm = dims[dims.length - 2], Wm = dims[dims.length - 1], nM = m.data.length / (Hm * Wm);
    const sc = out.iou_scores?.data || [1]; let b = 0; for (let i = 1; i < Math.min(nM, sc.length); i++) if (sc[i] > sc[b]) b = i;
    return { datos: m.data.subarray(b * Hm * Wm, (b + 1) * Hm * Wm), W: Wm, H: Hm };
  }
  function carasDeMascara(v, mk) {
    const caras = new Set(), { W, H, ids } = v, sx = mk.W / W, sy = mk.H / H;
    const en = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mk.datos[Math.min(mk.H - 1, Math.floor(y * sy)) * mk.W + Math.min(mk.W - 1, Math.floor(x * sx))];
    let n = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (en(x, y)) n++;
    const erosion = n > 400; // en zonas grandes se ignora el borde de un píxel (evita pintar de más)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!en(x, y) || (erosion && !(en(x - 1, y) && en(x + 1, y) && en(x, y - 1) && en(x, y + 1)))) continue;
      const id = ids[y * W + x]; if (id > 0) caras.add(id - 1);
    }
    return [...caras];
  }
  let abajo = null;
  caja.addEventListener('pointerdown', e => { abajo = sam.activo && e.target === lienzo && e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, shift: e.shiftKey } : null; });
  caja.addEventListener('pointerup', e => {
    const d = abajo; abajo = null;
    if (!sam.activo || !d || d.id !== e.pointerId || e.timeStamp - d.t > 450 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
    clicSAM(e, d.shift || e.shiftKey);
  });
  async function clicSAM(e, negativo) {
    const est = getEstado();
    if (!est) return desactivarSAM();
    if (est.herr) return desactivarSAM('Pincel inteligente apagado (estás usando «Agregar»/«Quitar»).');
    if (est.cortando || ctx.enVista) return status('Pincel inteligente: cierra la vista previa o sal de «Cortar» y vuelve a tocar.');
    if (sam.ocupado || sam.cargando) return status('Pincel inteligente: espera, todavía está trabajando…');
    const L = est.activa;
    if (L == null || L < 0) return status('Pincel inteligente: elige primero un color en la barra (o «+ Nueva pieza»).');
    sam.ocupado = true;
    try {
      await cargarSAM(); if (!sam.activo || getEstado() !== est) return;
      const rc = lienzo.getBoundingClientRect(), u = (e.clientX - rc.left) / rc.width, w = (e.clientY - rc.top) / rc.height;
      if (!(u >= 0 && u <= 1 && w >= 0 && w <= 1)) return;
      const v = await prepararVista(est); if (getEstado() !== est) return;
      const px = Math.min(v.W - 1, Math.floor(u * v.W)), py = Math.min(v.H - 1, Math.floor(w * v.H));
      let puntos;
      if (negativo) {
        const ul = sam.ultimo;
        if (!ul || ul.vista !== v || ul.L !== L || ul.est !== est) return status('Mayús+clic quita una zona de la última selección: primero toca (sin Mayús) la zona que quieres.');
        // se deshace la última pintura y se repite con el punto negativo añadido
        pintarCaras(ul.deshacer.caras, null, ul.deshacer.valores);
        const i = pila.indexOf(ul.deshacer); if (i >= 0) pila.splice(i, 1);
        puntos = [...ul.puntos, { u, w, label: 0 }];
      } else {
        if (!v.ids[py * v.W + px]) return status('Pincel inteligente: toca sobre la figura.');
        puntos = [{ u, w, label: 1 }];
      }
      status('Pincel inteligente: buscando la región…');
      const mk = await decodificar(v, puntos); if (getEstado() !== est) return;
      const caras = carasDeMascara(v, mk), antes = Int32Array.from(caras, f => est.etiquetas[f]);
      const cambiadas = pintarCaras(caras, L);
      const entrada = { tipo: 'caras', est, caras, valores: antes }; pila.push(entrada); if (pila.length > 20) pila.shift();
      sam.ultimo = { est, vista: v, L, puntos, deshacer: entrada };
      status(cambiadas.length ? `Pincel inteligente: ${cambiadas.length.toLocaleString('es')} caras pasaron a «Objeto ${L + 1}». Mayús+clic quita lo que sobra; «Deshacer IA» lo deshace.` : 'Pincel inteligente: esa región ya era de este color (o está oculta).');
    } catch (err) {
      console.warn('SAM:', err); status('Pincel inteligente: ' + explicarError(err));
    } finally { sam.ocupado = false; }
  }

  return {
    // La separación no toma el clic como «elegir color» mientras el pincel inteligente está activo.
    capturaClics: () => sam.activo,
    desactivar: () => { desactivarSAM(); trabajo?.cancelar(); }
  };
}
