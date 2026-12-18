// Partición por color: el interior de la figura se reparte entre los colores y cada pieza conserva
// exactamente su piel pintada. Así las piezas salen justo como salen los colores.
//   1. Se limpian las manchitas y se alisan los «dientes» del borde entre colores.
//   2. En una rejilla se mide, para cada color, la distancia a su piel (transformada de distancia exacta).
//   3. Cerca de la piel decide el color más cercano (el borde cae sobre el borde pintado); hacia dentro, un
//      campo armónico (cada color se difunde desde su piel) da uniones lisas, casi superficies mínimas.
//   4. La región de cada color se extrae con tetraedros marchantes (malla cerrada) y la pieza es
//      sólido original ∩ región (Manifold): la piel de fuera es la original, sin tocar.
//   5. Entre piezas queda la holgura de los ajustes; se quitan las astillas sueltas y se mide cuánto de su
//      color se llevó cada pieza.
// Si algo falla devuelve { motivo } y la separación sigue con el método de antes.
import { topologia } from './nucleo-malla.js?v=2.12';
import { sinMotas } from './encajar.js?v=20261217b';

const INF = 1e20;
const etq = c => (c / 64) | 0;
const espera = () => new Promise(r => setTimeout(r, 0));

// Quita los «dientes» del borde entre colores: una cara cuyo color no coincide con dos (o tres) de sus tres
// vecinas, que sí coinciden entre sí, pasa al color de esas vecinas. Solo toca caras sueltas del borde.
export function suavizarBordes(m, L, G, pasadas = 3) {
  const nf = L.length; let cambios = 0;
  for (let p = 0; p < pasadas; p++) {
    const nuevo = L.slice(); let c = 0;
    for (let f = 0; f < nf; f++) {
      const a = G[3 * f], b = G[3 * f + 1], d = G[3 * f + 2]; if (a < 0 || b < 0 || d < 0) continue;
      const la = L[(a / 3) | 0], lb = L[(b / 3) | 0], ld = L[(d / 3) | 0], lf = L[f];
      let x = -1;
      if (la === lb && la !== lf) x = la; else if (la === ld && la !== lf) x = la; else if (lb === ld && lb !== lf) x = lb;
      if (x >= 0) { nuevo[f] = x; c++; }
    }
    L.set(nuevo); cambios += c; if (!c) break;
  }
  return cambios;
}

// Alisado más fuerte del borde: cada cara mira las caras que comparten algún vértice con ella (anillo) y, si
// otro color pesa más que «umbral» del área del anillo, pasa a ese color. Quita penínsulas finas y dientes.
export function suavizarAnillo(m, L, pasadas = 3, umbral = .6) {
  const P = m.pos, T = m.tri, nf = L.length, nV = P.length / 3;
  const area = new Float32Array(nf);
  for (let f = 0; f < nf; f++) { const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2]; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2]; area[f] = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2; }
  const ini = new Uint32Array(nV + 1); for (let i = 0; i < T.length; i++) ini[T[i] + 1]++; for (let v = 0; v < nV; v++) ini[v + 1] += ini[v];
  const cv = new Uint32Array(T.length); { const p2 = ini.slice(0, nV); for (let i = 0; i < T.length; i++) cv[p2[T[i]]++] = (i / 3) | 0; }
  for (let ps = 0; ps < pasadas; ps++) {
    const nuevo = L.slice(); let cambios = 0;
    for (let f = 0; f < nf; f++) {
      // solo caras de borde
      let borde = false; for (let j = 0; j < 3 && !borde; j++) { const v = T[3 * f + j]; for (let q = ini[v]; q < ini[v + 1]; q++) if (L[cv[q]] !== L[f]) { borde = true; break; } }
      if (!borde) continue;
      const peso = new Map(); let tot = 0, visto = new Set();
      for (let j = 0; j < 3; j++) { const v = T[3 * f + j]; for (let q = ini[v]; q < ini[v + 1]; q++) { const g = cv[q]; if (visto.has(g)) continue; visto.add(g); peso.set(L[g], (peso.get(L[g]) || 0) + area[g]); tot += area[g]; } }
      let mejor = L[f], pm = 0; for (const [x, w] of peso) if (w > pm) { pm = w; mejor = x; }
      if (mejor !== L[f] && pm > umbral * tot) { nuevo[f] = mejor; cambios++; }
    }
    L.set(nuevo); if (!cambios) break;
  }
}

// Transformada de distancia euclídea exacta 1D (Felzenszwalb y Huttenlocher).
function edt1d(f, n, d, v, z) {
  let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
  for (let q = 1; q < n; q++) {
    if (f[q] >= INF) continue;
    if (f[v[k]] >= INF) { v[k] = q; continue; }
    let s; for (;;) { s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); if (s <= z[k] && k > 0) k--; else break; }
    if (s <= z[k]) { v[k] = q; z[k + 1] = INF; } else { k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
  }
  if (f[v[0]] >= INF) { for (let q = 0; q < n; q++) d[q] = INF; return; }
  k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = q - v[k]; d[q] = r * r + f[v[k]]; }
}

export async function particionPorColor(nm, m, col, { holgura = .2, pared = 1.2, ligero = false, progreso = () => {}, paso = 0, detalles = new Set(), capa = .7, sigma = globalThis.__sigma ?? 6, planos = false } = {}) {
  const W = nm.manifoldW(), P = m.pos, T = m.tri, nf = T.length / 3;
  const t0 = performance.now(), dbg = x => { if (globalThis.__dbgV) console.log('partición', x, ((performance.now() - t0) / 1000).toFixed(1) + ' s'); };
  const G = topologia(m).gemela;
  // 1. Colores limpios y bordes sin dientes.
  const Lm = sinMotas(m, col, G); suavizarBordes(m, Lm, G, 3);
  suavizarAnillo(m, Lm, globalThis.__anillo ?? 6, globalThis.__anilloUmbral ?? .55);
  const etiquetas = [...new Set(Lm)].sort((a, b) => a - b), NL = etiquetas.length;
  if (NL < 2) return { motivo: 'un solo color' };
  if (NL > 250) return { motivo: 'demasiados colores' };
  const idx = new Map(etiquetas.map((L, i) => [L, i])), lab = Uint8Array.from(Lm, L => idx.get(L));
  const porColor = etiquetas.map(() => []); for (let f = 0; f < nf; f++) porColor[lab[f]].push(f);
  // Planos en las uniones grandes (regla de Tencent): si el borde entre un color y el de debajo es casi plano
  // (cuello, cintura…), la unión de dentro se hace con ese plano en vez de seguir la forma de la pintura.
  const listaPlanos = [];
  if (planos) {
    const parV = new Map();
    for (let h = 0; h < T.length; h++) { const f = (h / 3) | 0, g = G[h]; if (g < 0) continue; const a = lab[f], b = lab[(g / 3) | 0]; if (a === b || etiquetas[a] === undefined) continue; if (detalles.has(etiquetas[a]) || detalles.has(etiquetas[b])) continue; const k = a * 256 + b; let st = parV.get(k); if (!st) parV.set(k, st = new Set()); st.add(T[h]); }
    const cen = etiquetas.map(() => [0, 0, 0, 0]); for (let f = 0; f < nf; f++) { const c = cen[lab[f]]; const a = 3 * T[3 * f]; c[0] += P[a]; c[1] += P[a + 1]; c[2] += P[a + 2]; c[3]++; }
    for (const [k, st] of parV) {
      const a = (k / 256) | 0, b = k % 256; if (st.size < 40) continue;
      const vs = [...st], c = [0, 0, 0]; for (const v of vs) for (let q = 0; q < 3; q++) c[q] += P[3 * v + q] / vs.length;
      const Cm = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (const v of vs) { const d = [P[3 * v] - c[0], P[3 * v + 1] - c[1], P[3 * v + 2] - c[2]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) Cm[i][j] += d[i] * d[j]; }
      // normal = autovector de menor valor (iteración inversa aproximada con desplazamiento)
      let n = [0, 1, 0]; const tr = Cm[0][0] + Cm[1][1] + Cm[2][2];
      for (let it = 0; it < 60; it++) { const M2 = Cm.map((r, i) => r.map((x, j) => (i === j ? tr : 0) - x)); const y = [0, 1, 2].map(i => M2[i][0] * n[0] + M2[i][1] * n[1] + M2[i][2] * n[2]); const l = Math.hypot(...y) || 1; n = y.map(x => x / l); }
      // desvío robusto: el 90 % de los puntos del borde (las manchitas sueltas de pintura no cuentan)
      let rad = 0; const hs = []; for (const v of vs) { const d = [P[3 * v] - c[0], P[3 * v + 1] - c[1], P[3 * v + 2] - c[2]]; const h = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; hs.push(Math.abs(h)); rad += Math.hypot(d[0] - h * n[0], d[1] - h * n[1], d[2] - h * n[2]) / vs.length; }
      hs.sort((x, y) => x - y); const dev = hs[Math.floor(hs.length * .9)];
      // la normal apunta hacia el color de arriba (el que queda por encima del plano)
      const ca = cen[a], cb = cen[b], ya = ca[1] / ca[3], yb = cb[1] / cb[3];
      if (ya < yb) continue; // cada unión se mira una vez, desde el color de arriba
      if (n[1] < 0) n = n.map(x => -x);
      const ok = dev < Math.max(.6, .08 * rad) && rad > 3 && n[1] > .77; // borde de verdad plano (≤ 40° de inclinación)
      if (globalThis.__dbgV) console.log('plano', etiquetas[a], 'con', etiquetas[b], 'radio', rad.toFixed(1), 'desvío', dev.toFixed(1), 'ny', n[1].toFixed(2), ok ? 'SÍ' : 'no');
      // el plano se sube al borde más alto de la unión: el de abajo se queda lo que sobresale (la lengüeta del
      // zapato, los picos del puño), así ninguna pieza queda con colgajos
      // (el plano pasa por el centro del borde: ninguna piel cambia de pieza)
      if (ok && !listaPlanos.some(q => q.a === b && q.b === a)) listaPlanos.push({ a, b, n, c, rad });
    }
  }
  // Rejilla: paso según el tamaño (más gruesa en equipos ligeros, para no agotar la memoria).
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < mn[k]) mn[k] = P[i]; if (P[i] > mx[k]) mx[k] = P[i]; }
  const diag = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
  const vol = (mx[0] - mn[0]) * (mx[1] - mn[1]) * (mx[2] - mn[2]);
  let H = paso > 0 ? paso : Math.max(diag * (ligero ? .0045 : .0033), Math.cbrt(vol / (ligero ? 2.5e6 : 5.5e6)));
  const PAD = 3, o = mn.map(v => v - PAD * H), nx = Math.ceil((mx[0] - mn[0]) / H) + 2 * PAD + 1, ny = Math.ceil((mx[1] - mn[1]) / H) + 2 * PAD + 1, nz = Math.ceil((mx[2] - mn[2]) / H) + 2 * PAD + 1;
  const N = nx * ny * nz, sXY = nx * ny, id3 = (i, j, k) => i + nx * (j + ny * k);
  dbg(`rejilla ${nx}x${ny}x${nz} = ${(N / 1e6).toFixed(1)} M, paso ${H.toFixed(2)} mm, ${NL} colores`);

  // 2. Distancia de cada nodo a la piel de un color (se calcula cuando hace falta, sin guardar todos los colores).
  const A = new Float32Array(N), nm3 = Math.max(nx, ny, nz), fb = new Float64Array(nm3), db = new Float64Array(nm3), vb = new Int32Array(nm3), zb = new Float64Array(nm3 + 1);
  const distancia = l => {
    A.fill(INF);
    for (const f of porColor[l]) {
      const a = 3 * T[3 * f], c1 = 3 * T[3 * f + 1], c2 = 3 * T[3 * f + 2];
      const l1 = Math.hypot(P[c1] - P[a], P[c1 + 1] - P[a + 1], P[c1 + 2] - P[a + 2]), l2 = Math.hypot(P[c2] - P[a], P[c2 + 1] - P[a + 1], P[c2 + 2] - P[a + 2]);
      const n = Math.max(1, Math.ceil(Math.max(l1, l2) / (H * .5)));
      for (let u = 0; u <= n; u++) for (let v = 0; u + v <= n; v++) {
        const s = u / n, t = v / n, x = P[a] + s * (P[c1] - P[a]) + t * (P[c2] - P[a]), y = P[a + 1] + s * (P[c1 + 1] - P[a + 1]) + t * (P[c2 + 1] - P[a + 1]), z = P[a + 2] + s * (P[c1 + 2] - P[a + 2]) + t * (P[c2 + 2] - P[a + 2]);
        const gi = Math.round((x - o[0]) / H), gj = Math.round((y - o[1]) / H), gk = Math.round((z - o[2]) / H), q = id3(gi, gj, gk);
        const dx = (x - (o[0] + gi * H)) / H, dy = (y - (o[1] + gj * H)) / H, dz = (z - (o[2] + gk * H)) / H, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < A[q]) A[q] = d2;
      }
    }
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { const b0 = id3(0, j, k); for (let i = 0; i < nx; i++) fb[i] = A[b0 + i]; edt1d(fb, nx, db, vb, zb); for (let i = 0; i < nx; i++) A[b0 + i] = db[i]; }
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { for (let j = 0; j < ny; j++) fb[j] = A[id3(i, j, k)]; edt1d(fb, ny, db, vb, zb); for (let j = 0; j < ny; j++) A[id3(i, j, k)] = db[j]; }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { for (let k = 0; k < nz; k++) fb[k] = A[id3(i, j, k)]; edt1d(fb, nz, db, vb, zb); for (let k = 0; k < nz; k++) A[id3(i, j, k)] = db[k]; }
    for (let i = 0; i < N; i++) A[i] = A[i] < INF ? Math.sqrt(A[i]) * H : 1e9;
  };
  const A2 = new Float32Array(N);
  const distancia2 = l => { const guarda = A.slice(); distancia(l); A2.set(A); A.set(guarda); };
  const best1 = new Float32Array(N).fill(1e9), best2 = new Float32Array(N).fill(1e9), lab1 = new Uint8Array(N);
  const esDet = etiquetas.map(L => detalles.has(L)), hayDet = esDet.some(x => x);
  const b1n = hayDet ? new Float32Array(N).fill(1e9) : best1, b2n = hayDet ? new Float32Array(N).fill(1e9) : best2, l1n = hayDet ? new Uint8Array(N) : lab1, dDet = hayDet ? new Float32Array(N).fill(1e9) : null;
  for (let l = 0; l < NL; l++) {
    progreso(`Repartiendo el interior entre los colores (${l + 1} de ${NL})…`); await espera();
    distancia(l);
    for (let i = 0; i < N; i++) { const d = A[i]; if (d < best1[i]) { best2[i] = best1[i]; best1[i] = d; lab1[i] = l; } else if (d < best2[i]) best2[i] = d; }
    if (hayDet) { if (esDet[l]) { for (let i = 0; i < N; i++) if (A[i] < dDet[i]) dDet[i] = A[i]; } else for (let i = 0; i < N; i++) { const d = A[i]; if (d < b1n[i]) { b2n[i] = b1n[i]; b1n[i] = d; l1n[i] = l; } else if (d < b2n[i]) b2n[i] = d; } }
  }
  dbg('distancias');
  // Dentro/fuera del sólido: paridad a lo largo de x.
  const dentro = new Uint8Array(N);
  {
    const cortes = new Map();
    for (let f = 0; f < nf; f++) {
      const a = 3 * T[3 * f], c1 = 3 * T[3 * f + 1], c2 = 3 * T[3 * f + 2];
      const ay = P[a + 1], az = P[a + 2], by = P[c1 + 1], bz = P[c1 + 2], cy = P[c2 + 1], cz = P[c2 + 2];
      const j0 = Math.ceil((Math.min(ay, by, cy) - o[1]) / H), j1 = Math.floor((Math.max(ay, by, cy) - o[1]) / H), k0 = Math.ceil((Math.min(az, bz, cz) - o[2]) / H), k1 = Math.floor((Math.max(az, bz, cz) - o[2]) / H);
      const det = (by - ay) * (cz - az) - (cy - ay) * (bz - az); if (Math.abs(det) < 1e-14) continue;
      for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) {
        const py = o[1] + j * H + 1e-7, pz = o[2] + k * H + 1.3e-7;
        const u = ((py - ay) * (cz - az) - (cy - ay) * (pz - az)) / det, w = ((by - ay) * (pz - az) - (py - ay) * (bz - az)) / det;
        if (u < 0 || w < 0 || u + w > 1) continue;
        const x = P[a] + u * (P[c1] - P[a]) + w * (P[c2] - P[a]), key = j + ny * k; let l = cortes.get(key); if (!l) cortes.set(key, l = []); l.push(x);
      }
    }
    for (const [key, l] of cortes) { l.sort((p, q) => p - q); const j = key % ny, k = (key / ny) | 0; for (let t = 0; t + 1 < l.length; t += 2) { const i0 = Math.ceil((l[t] - o[0]) / H), i1 = Math.floor((l[t + 1] - o[0]) / H); for (let i = i0; i <= i1; i++) dentro[id3(i, j, k)] = 1; } }
  }
  dbg('dentro/fuera');
  // Cráneo liso bajo los detalles: lo que queda debajo de la capa del detalle se suaviza mucho (como si el detalle
  // no existiera) y lo que sobra entre la capa y el cráneo liso queda vacío (aire), como hace Tencent.
  let S = null;
  if (hayDet) {
    // Promedio de «lo que queda bajo la capa» en una caja de radio sigma (3 pasadas ≈ gaussiana): el nivel
    // 0,75 es una superficie lisa un poco por debajo del fondo de los surcos del pelo.
    S = new Float32Array(N); for (let i = 0; i < N; i++) S[i] = dentro[i] && dDet[i] > capa ? 1 : 0;
    const r = Math.max(1, Math.round(sigma / H)), tmp = new Float32Array(nm3), pre = new Float64Array(nm3 + 1);
    const caja = (st, n, base) => { for (let t = 0; t < n; t++) tmp[t] = S[base + t * st]; pre[0] = 0; for (let t = 0; t < n; t++) pre[t + 1] = pre[t] + tmp[t]; for (let t = 0; t < n; t++) { const a = Math.max(0, t - r), b = Math.min(n, t + r + 1); S[base + t * st] = (pre[b] - pre[a]) / (2 * r + 1); } };
    for (let pas = 0; pas < 3; pas++) {
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) caja(1, nx, id3(0, j, k));
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) caja(nx, ny, id3(i, 0, k));
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) caja(sXY, nz, id3(i, j, 0));
    }
    for (let i = 0; i < N; i++) S[i] = Math.min((S[i] - .75) * 2 * sigma, dDet[i] - capa);
    dbg('cráneo liso');
  }
  // 3. Campo armónico en una rejilla gruesa: cada color se difunde desde su piel (uniones lisas por dentro).
  progreso('Alisando las uniones de dentro…'); await espera();
  const C = 3, cx = Math.ceil(nx / C) + 1, cy = Math.ceil(ny / C) + 1, cz = Math.ceil(nz / C) + 1, NC = cx * cy * cz, ic = (i, j, k) => i + cx * (j + cy * k);
  const fijo = new Uint8Array(NC), labC = new Uint8Array(NC);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
    const q = id3(Math.min(nx - 1, i * C), Math.min(ny - 1, j * C), Math.min(nz - 1, k * C)), Q = ic(i, j, k);
    labC[Q] = l1n[q];
    if (!dentro[q] || (b1n[q] < C * H * .87 && (!hayDet || b1n[q] <= dDet[q])) || i === 0 || j === 0 || k === 0 || i >= cx - 1 || j >= cy - 1 || k >= cz - 1) fijo[Q] = 1;
  }
  const libres = []; for (let Q = 0; Q < NC; Q++) if (!fijo[Q]) libres.push(Q);
  const libresA = Int32Array.from(libres);
  const U = etiquetas.map(() => new Float32Array(NC));
  for (let Q = 0; Q < NC; Q++) U[labC[Q]][Q] = 1;
  const sC = cx * cy;
  for (let l = 0; l < NL; l++) {
    const u = U[l];
    // solo vale la pena donde el color llega: si no hay ningún nodo fijo con este color, queda en 0
    for (let n = 0; n < 250; n++) for (let t = 0; t < libresA.length; t++) { const Q = libresA[t]; const v = (u[Q - 1] + u[Q + 1] + u[Q - cx] + u[Q + cx] + u[Q - sC] + u[Q + sC]) / 6; u[Q] += 1.85 * (v - u[Q]); }
    if (l % 3 === 2) await espera();
  }
  dbg('armónico');
  const armo = (l, i, j, k) => {
    const x = i / C, y = j / C, z = k / C, i0 = Math.min(cx - 2, x | 0), j0 = Math.min(cy - 2, y | 0), k0 = Math.min(cz - 2, z | 0), fx = x - i0, fy = y - j0, fz = z - k0, u = U[l], b = i0 + cx * (j0 + cy * k0);
    return (1 - fz) * ((1 - fy) * ((1 - fx) * u[b] + fx * u[b + 1]) + fy * ((1 - fx) * u[b + cx] + fx * u[b + cx + 1])) + fz * ((1 - fy) * ((1 - fx) * u[b + sC] + fx * u[b + sC + 1]) + fy * ((1 - fx) * u[b + sC + cx] + fx * u[b + sC + cx + 1]));
  };
  // 4. Campo de cada color y su región (tetraedros marchantes).
  const F = new Float32Array(N), Gn = new Float32Array(N);
  const campo = l => {
    distancia(l); // A = distancia a la piel de este color
    const mezcla = (globalThis.__mezcla ?? 1.7) * H, ancho = (globalThis.__ancho ?? 3.3) * H;
    if (esDet[l]) { // detalle: capa fina de grosor «capa» bajo su piel (hueca por dentro)
      for (let i = 0; i < N; i++) { const otro = lab1[i] === l ? best2[i] : best1[i]; F[i] = (!dentro[i] && best1[i] > 2 * H) ? -1 : Math.min(capa - A[i], otro - A[i]); }
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (i === 0 || j === 0 || k === 0 || i === nx - 1 || j === ny - 1 || k === nz - 1) F[id3(i, j, k)] = -1;
      return F;
    }
    for (let i = 0; i < N; i++) {
      let f = l1n[i] === l ? b2n[i] - b1n[i] : b1n[i] - A[i];
      if (!dentro[i] && best1[i] > 2 * H) f = -1;
      else if (dentro[i] && b1n[i] > mezcla) { // cerca de la piel manda la distancia (borde exacto); dentro, el armónico
        const ii = i % nx, jj = ((i / nx) | 0) % ny, kk = (i / sXY) | 0;
        const ul = armo(l, ii, jj, kk); let uo = 0; for (let q = 0; q < NL; q++) if (q !== l) { const v = armo(q, ii, jj, kk); if (v > uo) uo = v; }
        const w = Math.min(1, (b1n[i] - mezcla) / ancho), fa = (ul - uo) * 10; f = (1 - w) * f + w * fa;
      }
      if (S && f !== -1 && b1n[i] > 1.5 * H && dDet[i] < b1n[i]) f = Math.min(f, S[i]); // (cerca de su propia piel no se recorta)
      F[i] = f;
    }
    // Planos: por encima del plano (lado de «a»), lo de dentro es de «a»; por debajo, de «b». La piel de cada
    // uno (una capa fina) se respeta siempre.
    for (const pl of listaPlanos) {
      const r0 = 1.5 * H, esA = pl.a === l; let cuenta = 0;
      for (let i = 0; i < N; i++) {
        if (!dentro[i] || F[i] === -1) continue;
        const ii = i % nx, jj = ((i / nx) | 0) % ny, kk = (i / sXY) | 0, x = o[0] + ii * H - pl.c[0], y = o[1] + jj * H - pl.c[1], z = o[2] + kk * H - pl.c[2];
        const sd = x * pl.n[0] + y * pl.n[1] + z * pl.n[2];
        if (sd < -pl.rad || sd > pl.rad || Math.hypot(x - sd * pl.n[0], y - sd * pl.n[1], z - sd * pl.n[2]) > 1.3 * pl.rad) continue; // solo cerca de esa unión (y por encima)
        if (esA) { // el de arriba: todo lo de encima del plano (salvo la piel de los otros); nada de debajo, ni su piel
          if (sd > 0) { const dOt = l1n[i] === l ? b2n[i] : b1n[i]; if (dOt > r0) F[i] = Math.max(F[i], Math.min(sd, dOt - r0, 2)); }
          else if (A[i] >= r0) F[i] = Math.min(F[i], Math.max(sd, -2));
        } else if (sd > 0) { // los demás, encima del plano: fuera, salvo su propia piel
          if (A[i] >= r0 && (sd < pl.rad || l1n[i] === pl.a)) F[i] = Math.min(F[i], -Math.min(sd, 2));
        }
        cuenta++;
      }
      if (globalThis.__dbgV && (esA || l === pl.b)) console.log('plano aplicado', etiquetas[pl.a], etiquetas[pl.b], 'a', etiquetas[l], 'nodos', cuenta);
    }
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (i === 0 || j === 0 || k === 0 || i === nx - 1 || j === ny - 1 || k === nz - 1) F[id3(i, j, k)] = -1;
    // Suavizado del campo por dentro (lejos de la piel): quita los pliegues de la interpolación de la rejilla gruesa.
    const pasadas = globalThis.__blur ?? 4;
    if (pasadas > 0) {
      const lejosB = mezcla, tmpB = Gn; // Gn como buffer temporal
      for (let it = 0; it < pasadas; it++) for (const st of [1, nx, sXY]) {
        tmpB.set(F);
        for (let q = sXY; q < N - sXY; q++) { if (!dentro[q] || best1[q] <= lejosB) continue; const a = F[q - st], b = F[q + st]; if (a === -1 || b === -1) continue; tmpB[q] = .25 * a + .5 * F[q] + .25 * b; }
        F.set(tmpB);
      }
    }
    // Pendiente 1 cerca de la frontera (para que la holgura sea una distancia de verdad).
    Gn.set(F);
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const q = id3(i, j, k), f = F[q]; if (!dentro[q] || f === -1 || Math.abs(f) > 6 * H) continue;
      if (F[q + 1] === -1 || F[q - 1] === -1 || F[q + nx] === -1 || F[q - nx] === -1 || F[q + sXY] === -1 || F[q - sXY] === -1) continue;
      const gx = (F[q + 1] - F[q - 1]) / (2 * H), gy = (F[q + nx] - F[q - nx]) / (2 * H), gz = (F[q + sXY] - F[q - sXY]) / (2 * H);
      Gn[q] = f / Math.max(Math.hypot(gx, gy, gz), .05);
    }
    // Suavizado del campo (quita los flecos: láminas y picos finos entre pieles de distinto color muy juntas,
    // como mechones de pelo sobre la cara o el pantalón bajo el borde de la bata). Los nodos pegados a la piel
    // (menos de 0,3 pasos) no se tocan, para que el borde pintado no se mueva.
    const IT = globalThis.__suave ?? 8, DMIN = (globalThis.__suaveDist ?? .3) * H;
    if (IT > 0) { const B = Gn.slice(); for (let it = 0; it < IT; it++) { for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = id3(i, j, k); if (!dentro[q] || best1[q] < DMIN) continue; B[q] = (2 * Gn[q] + Gn[q - 1] + Gn[q + 1] + Gn[q - nx] + Gn[q + nx] + Gn[q - sXY] + Gn[q + sXY]) / 8; } Gn.set(B); } }
    return Gn;
  };
  const CUBO = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const TETS = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]];
  const marchar = (F, umbral) => {
    let pos = new Float32Array(1 << 16), npos = 0, tri = new Uint32Array(1 << 17), ntri = 0; const ve = new Map();
    const pushP = (x, y, z) => { if (npos + 3 > pos.length) { const b = new Float32Array(pos.length * 2); b.set(pos); pos = b; } pos[npos++] = x; pos[npos++] = y; pos[npos++] = z; return npos / 3 - 1; };
    const pushT = (a, b, c) => { if (ntri + 3 > tri.length) { const t = new Uint32Array(tri.length * 2); t.set(tri); tri = t; } tri[ntri++] = a; tri[ntri++] = b; tri[ntri++] = c; };
    const vert = (qa, qb) => { const key = qa < qb ? qa * N + qb : qb * N + qa; let v = ve.get(key); if (v !== undefined) return v; let fa = F[qa] - umbral, fb2 = F[qb] - umbral; if (Math.abs(fa) < 1e-6) fa = -1e-6; if (Math.abs(fb2) < 1e-6) fb2 = -1e-6; const t = Math.min(.98, Math.max(.02, fa / (fa - fb2))); // (sin triángulos degenerados: orientación fiable)
      const ia = qa % nx, ja = ((qa / nx) | 0) % ny, ka = (qa / sXY) | 0, ib = qb % nx, jb = ((qb / nx) | 0) % ny, kb = (qb / sXY) | 0;
      v = pushP(o[0] + H * (ia + t * (ib - ia)), o[1] + H * (ja + t * (jb - ja)), o[2] + H * (ka + t * (kb - ka))); ve.set(key, v); return v; };
    const emit = (a1, b1, c1, ref) => {
      const ax = pos[3 * a1], ay = pos[3 * a1 + 1], az = pos[3 * a1 + 2];
      const ux = pos[3 * b1] - ax, uy = pos[3 * b1 + 1] - ay, uz = pos[3 * b1 + 2] - az, wx = pos[3 * c1] - ax, wy = pos[3 * c1 + 1] - ay, wz = pos[3 * c1 + 2] - az;
      const nx_ = uy * wz - uz * wy, ny_ = uz * wx - ux * wz, nz_ = ux * wy - uy * wx;
      const ri = ref % nx, rj = ((ref / nx) | 0) % ny, rk = (ref / sXY) | 0;
      if (nx_ * (o[0] + H * ri - ax) + ny_ * (o[1] + H * rj - ay) + nz_ * (o[2] + H * rk - az) > 0) pushT(a1, c1, b1); else pushT(a1, b1, c1);
    };
    const c = new Int32Array(8), s = new Float64Array(8), q = [0, 0, 0, 0], sv = [false, false, false, false];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let pp = 0, ng = 0;
      for (let n = 0; n < 8; n++) { const qq = id3(i + CUBO[n][0], j + CUBO[n][1], k + CUBO[n][2]); c[n] = qq; s[n] = F[qq] - umbral; if (Math.abs(s[n]) < 1e-6) s[n] = -1e-6; if (s[n] > 0) pp++; else ng++; }
      if (!pp || !ng) continue;
      for (const tt of TETS) {
        let nd = 0; for (let n = 0; n < 4; n++) { q[n] = c[tt[n]]; sv[n] = s[tt[n]] > 0; if (sv[n]) nd++; }
        if (nd === 0 || nd === 4) continue;
        if (nd === 1 || nd === 3) {
          let solo = 0; for (let n = 0; n < 4; n++) if (sv[n] === (nd === 1)) solo = n;
          const ot = [0, 1, 2, 3].filter(n => n !== solo), vs = ot.map(n => vert(q[solo], q[n]));
          emit(vs[0], vs[1], vs[2], nd === 1 ? q[solo] : q[ot[0]]);
        } else {
          const din = [], fue = []; for (let n = 0; n < 4; n++) (sv[n] ? din : fue).push(n);
          const v1 = vert(q[din[0]], q[fue[0]]), v2 = vert(q[din[0]], q[fue[1]]), v3 = vert(q[din[1]], q[fue[1]]), v4 = vert(q[din[1]], q[fue[0]]);
          emit(v1, v2, v3, q[din[0]]); emit(v1, v3, v4, q[din[0]]);
        }
      }
    }
    return { pos: pos.slice(0, npos), tri: tri.slice(0, ntri) };
  };

  // Alisado de la superficie interior (Taubin λ|μ): solo vértices lejos de la piel y dentro del sólido;
  // los de cerca de la piel quedan fijos para que el borde siga cayendo sobre el borde pintado.
  const alisar = (mc, iter) => {
    const pos = mc.pos, tri = mc.tri, nv = pos.length / 3, fijoV = new Uint8Array(nv), lejos = (globalThis.__fijo ?? 1.0) * H;
    for (let v = 0; v < nv; v++) {
      const i = Math.round((pos[3 * v] - o[0]) / H), j = Math.round((pos[3 * v + 1] - o[1]) / H), k = Math.round((pos[3 * v + 2] - o[2]) / H);
      if (i < 1 || j < 1 || k < 1 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) { fijoV[v] = 1; continue; }
      const q = id3(i, j, k); if (!dentro[q] || best1[q] < lejos) fijoV[v] = 1;
    }
    // vecinos (lista compacta)
    const ini = new Uint32Array(nv + 1); for (let t = 0; t < tri.length; t++) ini[tri[t] + 1] += 2;
    for (let v = 0; v < nv; v++) ini[v + 1] += ini[v];
    const vec = new Uint32Array(ini[nv]), llen = ini.slice(0, nv);
    for (let t = 0; t < tri.length; t += 3) for (let e = 0; e < 3; e++) { const a = tri[t + e], b = tri[t + (e + 1) % 3], c = tri[t + (e + 2) % 3]; vec[llen[a]++] = b; vec[llen[a]++] = c; }
    const tmp = new Float32Array(pos.length);
    const paso = f => {
      for (let v = 0; v < nv; v++) {
        if (fijoV[v]) { tmp[3 * v] = pos[3 * v]; tmp[3 * v + 1] = pos[3 * v + 1]; tmp[3 * v + 2] = pos[3 * v + 2]; continue; }
        let x = 0, y = 0, z = 0; const a = ini[v], b = ini[v + 1], n = b - a;
        for (let q = a; q < b; q++) { const w = vec[q]; x += pos[3 * w]; y += pos[3 * w + 1]; z += pos[3 * w + 2]; }
        tmp[3 * v] = pos[3 * v] + f * (x / n - pos[3 * v]); tmp[3 * v + 1] = pos[3 * v + 1] + f * (y / n - pos[3 * v + 1]); tmp[3 * v + 2] = pos[3 * v + 2] + f * (z / n - pos[3 * v + 2]);
      }
      pos.set(tmp);
    };
    for (let it = 0; it < iter; it++) { paso(.5); paso(-.53); }
  };
  // Sólido original con identidad de caras.
  const borrar = []; const gg = x => { borrar.push(x); return x; };
  try {
    const idM = W.Manifold.reserveIDs(1);
    const mesh0 = new W.Mesh({ numProp: 3, vertProperties: Float32Array.from(P), triVerts: Uint32Array.from(T), runIndex: Uint32Array.from([0, T.length]), runOriginalID: Uint32Array.from([idM]), faceID: Uint32Array.from({ length: nf }, (_, i) => i) });
    mesh0.merge();
    const solido = gg(new W.Manifold(mesh0)), st = solido.status?.(); if (st && st !== 'NoError') return { motivo: 'malla no cerrada' };
    const areaCara = new Float64Array(nf), areaL = new Float64Array(NL);
    for (let f = 0; f < nf; f++) { const a = 3 * T[3 * f], c1 = 3 * T[3 * f + 1], c2 = 3 * T[3 * f + 2]; const ux = P[c1] - P[a], uy = P[c1 + 1] - P[a + 1], uz = P[c1 + 2] - P[a + 2], wx = P[c2] - P[a], wy = P[c2 + 1] - P[a + 1], wz = P[c2 + 2] - P[a + 2]; areaCara[f] = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2; areaL[lab[f]] += areaCara[f]; }
    const colDe = etiquetas.map((L, l) => { const k = new Map(); let mejor = L * 64, n = 0; for (const f of porColor[l]) if (etq(col[f]) === L) { const v = (k.get(col[f]) || 0) + 1; k.set(col[f], v); if (v > n) { n = v; mejor = col[f]; } } return mejor; });
    const piezas = [], informe = [];
    for (let l = 0; l < NL; l++) {
      progreso(`Formando la pieza de «Objeto ${etiquetas[l] + 1}» (${l + 1} de ${NL})…`); await espera();
      const Fl = campo(l), mc = marchar(Fl, holgura / 2);
      if (!mc.tri.length) { informe.push({ etiqueta: etiquetas[l], conservado: 0 }); continue; }
      const mm = new W.Mesh({ numProp: 3, vertProperties: mc.pos, triVerts: mc.tri });
      let reg = gg(new W.Manifold(mm));
      if ((globalThis.__liso ?? 10) > 0) { // alisar sobre la malla ya soldada (topología limpia)
        const g0 = reg.getMesh(), np0 = g0.numProp, nv0 = g0.vertProperties.length / np0, p0 = new Float32Array(nv0 * 3);
        for (let i = 0; i < nv0; i++) { p0[3 * i] = g0.vertProperties[np0 * i]; p0[3 * i + 1] = g0.vertProperties[np0 * i + 1]; p0[3 * i + 2] = g0.vertProperties[np0 * i + 2]; }
        const m2 = { pos: p0, tri: Uint32Array.from(g0.triVerts) }; alisar(m2, globalThis.__liso);
        try { const r2 = new W.Manifold(new W.Mesh({ numProp: 3, vertProperties: m2.pos, triVerts: m2.tri })); reg = gg(r2); } catch (e) { if (globalThis.__dbgV) console.log('alisado no válido:', e.message); }
      }
      const pieza = gg(solido.intersect(reg));
      const me = pieza.getMesh(), np = me.numProp, nv = me.vertProperties.length / np, pos = new Float32Array(nv * 3);
      for (let i = 0; i < nv; i++) { pos[3 * i] = me.vertProperties[np * i]; pos[3 * i + 1] = me.vertProperties[np * i + 1]; pos[3 * i + 2] = me.vertProperties[np * i + 2]; }
      const TV = me.triVerts, nt = TV.length / 3, origen = new Int32Array(nt).fill(-1);
      for (let r = 0; r < me.runOriginalID.length; r++) if (me.runOriginalID[r] === idM) for (let t = me.runIndex[r] / 3; t < me.runIndex[r + 1] / 3; t++) origen[t] = me.faceID[t];
      // Trozos de la pieza (unión por vértices): se quedan los que tienen piel de su color o volumen apreciable.
      const padre = new Int32Array(nv); for (let i = 0; i < nv; i++) padre[i] = i;
      const raiz = x => { while (padre[x] !== x) { padre[x] = padre[padre[x]]; x = padre[x]; } return x; };
      for (let t = 0; t < nt; t++) { const a = raiz(TV[3 * t]), b = raiz(TV[3 * t + 1]), c = raiz(TV[3 * t + 2]); padre[b] = a; padre[raiz(c)] = a; }
      const volT = new Map(), pielT = new Map();
      for (let t = 0; t < nt; t++) {
        const a = 3 * TV[3 * t], b = 3 * TV[3 * t + 1], c = 3 * TV[3 * t + 2], r = raiz(TV[3 * t]);
        volT.set(r, (volT.get(r) || 0) + (pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c])) / 6);
        if (origen[t] >= 0 && lab[origen[t]] === l) pielT.set(r, (pielT.get(r) || 0) + areaCara[origen[t]]);
      }
      const vmax = Math.max(0, ...volT.values()), pmax = Math.max(0, ...pielT.values());
      const quedan = new Set([...volT.keys()].filter(r => (pielT.get(r) || 0) > Math.max(.02 * pmax, 4 * H * H) || volT.get(r) > .05 * vmax));
      const tri = [], cc = []; let propia = 0, ajena = 0;
      for (let t = 0; t < nt; t++) {
        if (!quedan.has(raiz(TV[3 * t]))) continue;
        tri.push(TV[3 * t], TV[3 * t + 1], TV[3 * t + 2]);
        const f = origen[t];
        const a3 = 3 * TV[3 * t], b3 = 3 * TV[3 * t + 1], c3 = 3 * TV[3 * t + 2], ux = pos[b3] - pos[a3], uy = pos[b3 + 1] - pos[a3 + 1], uz = pos[b3 + 2] - pos[a3 + 2], wx = pos[c3] - pos[a3], wy = pos[c3 + 1] - pos[a3 + 1], wz = pos[c3 + 2] - pos[a3 + 2], at = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2;
        if (f >= 0) { if (lab[f] === l) { propia += at; cc.push(etq(col[f]) === etiquetas[l] ? col[f] : colDe[l]); } else { ajena += at; cc.push(colDe[l]); } }
        else cc.push(colDe[l]);
      }
      if (tri.length) piezas.push({ etiqueta: etiquetas[l], malla: { pos, tri: Uint32Array.from(tri) }, col: Int16Array.from(cc) });
      informe.push({ etiqueta: etiquetas[l], conservado: areaL[l] ? propia / areaL[l] : 1, pureza: propia + ajena ? propia / (propia + ajena) : 1, area: areaL[l] });
      pieza.delete(); borrar.splice(borrar.indexOf(pieza), 1);
      dbg(`pieza ${etiquetas[l]}: ${tri.length / 3} caras, conserva ${(propia / (areaL[l] || 1) * 100).toFixed(1)} %, pureza ${(propia / ((propia + ajena) || 1) * 100).toFixed(1)} %`);
    }
    if (!piezas.length) return { motivo: 'sin piezas' };
    return { piezas, informe, paso: H };
  } finally { for (const x of borrar) try { x.delete(); } catch (e) {} }
}
