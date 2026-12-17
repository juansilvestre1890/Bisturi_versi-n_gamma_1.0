// Grosor de la figura en cada cara: distancia desde la cara hacia dentro (contra su normal) hasta la
// otra pared. Un tubo (el estetoscopio, un cordón) tiene grosor pequeño y casi igual en todo su recorrido.
// Rejilla uniforme de triángulos + recorrido del rayo casilla a casilla (3D-DDA).
export function crearGrosor(m, { celdas = 160, maxRel = .12 } = {}) {
  const P = m.pos, T = m.tri, nf = T.length / 3;
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < mn[k]) mn[k] = P[i]; if (P[i] > mx[k]) mx[k] = P[i]; }
  const diag = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) || 1, h = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / celdas || 1;
  const nx = Math.max(1, Math.ceil((mx[0] - mn[0]) / h) + 1), ny = Math.max(1, Math.ceil((mx[1] - mn[1]) / h) + 1), nz = Math.max(1, Math.ceil((mx[2] - mn[2]) / h) + 1);
  // Lista de triángulos por casilla (dos pasadas: contar y llenar, en arreglos tipados).
  const cuenta = new Map(), lo = new Int32Array(3 * nf), hi = new Int32Array(3 * nf);
  for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) {
    const a = P[3 * T[3 * f] + k], b = P[3 * T[3 * f + 1] + k], c = P[3 * T[3 * f + 2] + k];
    lo[3 * f + k] = Math.floor((Math.min(a, b, c) - mn[k]) / h); hi[3 * f + k] = Math.floor((Math.max(a, b, c) - mn[k]) / h);
  }
  const idx = (i, j, k) => (k * ny + j) * nx + i;
  for (let f = 0; f < nf; f++) for (let k = lo[3 * f + 2]; k <= hi[3 * f + 2]; k++) for (let j = lo[3 * f + 1]; j <= hi[3 * f + 1]; j++) for (let i = lo[3 * f]; i <= hi[3 * f]; i++) { const q = idx(i, j, k); cuenta.set(q, (cuenta.get(q) || 0) + 1); }
  const inicio = new Map(); let total = 0; for (const [q, c] of cuenta) { inicio.set(q, total); total += c; }
  const lista = new Uint32Array(total), lleno = new Map();
  for (let f = 0; f < nf; f++) for (let k = lo[3 * f + 2]; k <= hi[3 * f + 2]; k++) for (let j = lo[3 * f + 1]; j <= hi[3 * f + 1]; j++) for (let i = lo[3 * f]; i <= hi[3 * f]; i++) { const q = idx(i, j, k), o = lleno.get(q) || 0; lista[inicio.get(q) + o] = f; lleno.set(q, o + 1); }
  const maxD = maxRel * diag, marca = new Int32Array(nf).fill(-1);
  const N = new Float32Array(3 * nf), C = new Float32Array(3 * nf);
  for (let f = 0; f < nf; f++) {
    const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const qx = uy * vz - uz * vy, qy = uz * vx - ux * vz, qz = ux * vy - uy * vx, l = Math.hypot(qx, qy, qz) || 1;
    N[3 * f] = qx / l; N[3 * f + 1] = qy / l; N[3 * f + 2] = qz / l;
    C[3 * f] = (P[a] + P[b] + P[c]) / 3; C[3 * f + 1] = (P[a + 1] + P[b + 1] + P[c + 1]) / 3; C[3 * f + 2] = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
  }
  const cache = new Float32Array(nf).fill(-1);
  // Distancia del rayo (o, d) al triángulo g, o Infinity.
  const choque = (ox, oy, oz, dx, dy, dz, g) => {
    const a = 3 * T[3 * g], b = 3 * T[3 * g + 1], c = 3 * T[3 * g + 2];
    const e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2];
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-30) return Infinity; const inv = 1 / det, sx = ox - P[a], sy = oy - P[a + 1], sz = oz - P[a + 2], u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) return Infinity;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) return Infinity;
    const t = (e2x * qx + e2y * qy + e2z * qz) * inv; return t > 1e-9 * diag ? t : Infinity;
  };
  const grosorDe = f => {
    if (cache[f] >= 0) return cache[f];
    const dx = -N[3 * f], dy = -N[3 * f + 1], dz = -N[3 * f + 2], ox = C[3 * f], oy = C[3 * f + 1], oz = C[3 * f + 2];
    let i = Math.floor((ox - mn[0]) / h), j = Math.floor((oy - mn[1]) / h), k = Math.floor((oz - mn[2]) / h);
    const si = dx > 0 ? 1 : -1, sj = dy > 0 ? 1 : -1, sk = dz > 0 ? 1 : -1;
    const tdx = dx ? Math.abs(h / dx) : Infinity, tdy = dy ? Math.abs(h / dy) : Infinity, tdz = dz ? Math.abs(h / dz) : Infinity;
    let tmx = dx ? ((mn[0] + (i + (si > 0 ? 1 : 0)) * h) - ox) / dx : Infinity, tmy = dy ? ((mn[1] + (j + (sj > 0 ? 1 : 0)) * h) - oy) / dy : Infinity, tmz = dz ? ((mn[2] + (k + (sk > 0 ? 1 : 0)) * h) - oz) / dz : Infinity;
    let mejor = Infinity, tEntrada = 0;
    while (tEntrada <= Math.min(mejor, maxD)) {
      if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) break;
      const q = idx(i, j, k), s = inicio.get(q);
      if (s !== undefined) { const e = s + cuenta.get(q); for (let o = s; o < e; o++) { const g = lista[o]; if (g === f || marca[g] === f) continue; marca[g] = f; const t = choque(ox, oy, oz, dx, dy, dz, g); if (t < mejor) mejor = t; } }
      if (tmx < tmy && tmx < tmz) { tEntrada = tmx; tmx += tdx; i += si; } else if (tmy < tmz) { tEntrada = tmy; tmy += tdy; j += sj; } else { tEntrada = tmz; tmz += tdz; k += sk; }
    }
    return cache[f] = Math.min(mejor, maxD);
  };
  return { grosorDe, diag, maxD, normal: N, centro: C };
}
