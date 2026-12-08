// Reparación automática de mallas (rápida, con arreglos tipados; sirve para millones de triángulos).
// Pasos: unir vértices duplicados → quitar triángulos degenerados y repetidos → coser grietas
// (uniones en T y bordes casi pegados) → orientar las caras hacia fuera → cerrar agujeros.
// Conserva los materiales (grupos). Las partes con aristas compartidas por más de dos caras
// se orientan pero no se les cierran agujeros, y se informa de ello.
import { soldar, topologia, componentes, orientar, extraer } from './nucleo-malla.js?v=2.10';
import { cerrarAgujeros } from './nucleo-corte.js?v=20261108o';

// Ceder el control (para que se vea el progreso) solo vale la pena en mallas grandes:
// cada pausa deja pasar un fotograma de la vista 3D.
let grande = false;
const espera = () => grande ? new Promise(r => setTimeout(r, 0)) : Promise.resolve();

// Opciones para reparar solo una zona de una malla grande (el resto queda intacto):
//  fijo(x,y,z): vértices que no se pueden mover ni unir (el borde del recorte);
//  orientarCaras: false para no reorientar una zona abierta.
export async function repararMalla(THREE, geometry, { progreso = () => {}, fijo = null, orientarCaras = true, rellenar = false } = {}) {
  const pos = geometry.getAttribute('position'), idx = geometry.getIndex();
  const nf0 = (idx ? idx.count : pos.count) / 3;
  if (!nf0) throw Error('La pieza no tiene triángulos.');
  grande = nf0 > 300000;
  // Sopa y material de cada cara.
  const sopa = new Float32Array(nf0 * 9), mat0 = new Int16Array(nf0);
  for (let f = 0; f < nf0; f++) for (let k = 0; k < 3; k++) { const v = idx ? idx.getX(3 * f + k) : 3 * f + k; sopa[9 * f + 3 * k] = pos.getX(v); sopa[9 * f + 3 * k + 1] = pos.getY(v); sopa[9 * f + 3 * k + 2] = pos.getZ(v); }
  for (const g of geometry.groups) for (let f = g.start / 3; f < Math.min(nf0, (g.start + g.count) / 3); f++) mat0[f] = g.materialIndex ?? 0;
  const informe = { triangulosAntes: nf0, unidos: 0, degenerados: 0, repetidos: 0, grietas: 0, volteadas: 0, agujeros: 0, sinCerrar: 0 };

  // 1) Unir vértices y quitar degenerados.
  progreso('Uniendo vértices duplicados…'); await espera();
  const s = soldar(sopa, fijo ? 1e-9 : 1e-6);
  let P = s.malla.pos, T = s.malla.tri, M = Int16Array.from(s.origen, f => mat0[f]);
  informe.degenerados = s.degenerados; informe.unidos = nf0 * 3 - P.length / 3;
  let diag = 0; { let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < mn[k]) mn[k] = P[i]; if (P[i] > mx[k]) mx[k] = P[i]; } diag = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) || 1; }

  const esFijo = v => fijo ? fijo(P[3 * v], P[3 * v + 1], P[3 * v + 2]) : false;
  // Quita caras repetidas (dos iguales: queda una; dos opuestas: se anulan) y las colapsadas.
  const limpiar = () => {
    const nf = T.length / 3, orden = new Uint32Array(nf), k0 = new Uint32Array(nf), k1 = new Uint32Array(nf), k2 = new Uint32Array(nf), quitar = new Uint8Array(nf);
    for (let f = 0; f < nf; f++) {
      let a = T[3 * f], b = T[3 * f + 1], c = T[3 * f + 2];
      if (a === b || b === c || a === c) { quitar[f] = 1; informe.degenerados++; }
      if (a > b) [a, b] = [b, a]; if (b > c) [b, c] = [c, b]; if (a > b) [a, b] = [b, a];
      k0[f] = a; k1[f] = b; k2[f] = c; orden[f] = f;
    }
    orden.sort((x, y) => k0[x] - k0[y] || k1[x] - k1[y] || k2[x] - k2[y]);
    for (let i = 0; i < nf;) {
      let j = i + 1; while (j < nf && k0[orden[j]] === k0[orden[i]] && k1[orden[j]] === k1[orden[i]] && k2[orden[j]] === k2[orden[i]]) j++;
      if (j - i > 1) {
        // Sentido de cada copia: par o impar respecto al orden creciente.
        const sentido = f => { const a = T[3 * f], b = T[3 * f + 1], c = T[3 * f + 2]; return (a < b) + (b < c) + (c < a) === 2 ? 1 : -1; };
        let suma = 0; for (let q = i; q < j; q++) suma += sentido(orden[q]);
        let queda = suma > 0 ? 1 : suma < 0 ? 1 : 0, signo = Math.sign(suma);
        for (let q = i; q < j; q++) { const f = orden[q]; if (queda && sentido(f) === signo) { queda = 0; continue; } quitar[f] = 1; informe.repetidos++; }
      }
      i = j;
    }
    let n = 0; for (let f = 0; f < nf; f++) if (!quitar[f]) n++;
    if (n === nf) return;
    const T2 = new Uint32Array(n * 3), M2 = new Int16Array(n);
    for (let f = 0, k = 0; f < nf; f++) if (!quitar[f]) { T2[3 * k] = T[3 * f]; T2[3 * k + 1] = T[3 * f + 1]; T2[3 * k + 2] = T[3 * f + 2]; M2[k++] = M[f]; }
    T = T2; M = M2;
  };
  limpiar();

  // Bordes abiertos de partida (para enseñarlos en la vista previa).
  const bordesAntes = [];
  { const t0 = topologia({ pos: P, tri: T }); informe.bordesAbiertos = t0.abiertas; informe.noVariedad = t0.noVariedad;
    for (let h = 0; h < T.length && bordesAntes.length < 6e4 * 6; h++) if (t0.gemela[h] < 0) { const a = T[h], b = T[h - (h % 3) + ((h % 3) + 1) % 3]; bordesAntes.push(P[3 * a], P[3 * a + 1], P[3 * a + 2], P[3 * b], P[3 * b + 1], P[3 * b + 2]); } }
  // 2) Coser grietas: bordes casi pegados (se unen sus vértices) y uniones en T (se parte el triángulo).
  progreso('Cosiendo grietas…'); await espera();
  const eps = Math.max(diag * 2e-5, 1e-4);
  for (let pasada = 0; pasada < 3; pasada++) {
    const topo = topologia({ pos: P, tri: T });
    if (!topo.abiertas) break;
    const nv = P.length / 3, enBorde = new Uint8Array(nv);
    const borde = [];
    for (let h = 0; h < T.length; h++) if (topo.gemela[h] === -1) { const a = T[h], b = T[h - (h % 3) + ((h % 3) + 1) % 3]; enBorde[a] = enBorde[b] = 1; borde.push(h); }
    // Rejilla de vértices de borde.
    const celda = eps * 4, rej = new Map(), ck = (x, y, z) => `${Math.floor(x / celda)},${Math.floor(y / celda)},${Math.floor(z / celda)}`;
    for (let v = 0; v < nv; v++) if (enBorde[v]) { const k = ck(P[3 * v], P[3 * v + 1], P[3 * v + 2]); let l = rej.get(k); if (!l) rej.set(k, l = []); l.push(v); }
    // a) Unir vértices de borde más cercanos que eps.
    const par = new Int32Array(nv); for (let i = 0; i < nv; i++) par[i] = i;
    const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    let unidos = 0;
    for (const [k, l] of rej) {
      const [cx, cy, cz] = k.split(',').map(Number);
      for (const v of l) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let m = -1; m <= 1; m++) {
        const o = rej.get(`${cx + i},${cy + j},${cz + m}`); if (!o) continue;
        for (const w of o) { if (w <= v || esFijo(v) || esFijo(w)) continue; const d = Math.hypot(P[3 * v] - P[3 * w], P[3 * v + 1] - P[3 * w + 1], P[3 * v + 2] - P[3 * w + 2]); if (d < eps) { const a = find(v), b = find(w); if (a !== b) { par[b] = a; unidos++; } } }
      }
    }
    if (unidos) { for (let i = 0; i < T.length; i++) T[i] = find(T[i]); informe.grietas += unidos; limpiar(); continue; }
    // b) Uniones en T: un vértice de borde sobre una arista de borde ajena.
    const nuevos = [], nuevosM = [], partir = new Uint8Array(T.length / 3);
    for (const h of borde) {
      const f = (h / 3) | 0; if (partir[f]) continue;
      const a = T[h], b = T[h - (h % 3) + ((h % 3) + 1) % 3], o = T[h - (h % 3) + ((h % 3) + 2) % 3];
      if (esFijo(a) || esFijo(b)) continue;
      const ax = P[3 * a], ay = P[3 * a + 1], az = P[3 * a + 2], dx = P[3 * b] - ax, dy = P[3 * b + 1] - ay, dz = P[3 * b + 2] - az, L2 = dx * dx + dy * dy + dz * dz;
      if (L2 < eps * eps) continue;
      const c0 = [Math.floor(Math.min(ax, ax + dx) / celda) - 1, Math.floor(Math.min(ay, ay + dy) / celda) - 1, Math.floor(Math.min(az, az + dz) / celda) - 1];
      const c1 = [Math.floor(Math.max(ax, ax + dx) / celda) + 1, Math.floor(Math.max(ay, ay + dy) / celda) + 1, Math.floor(Math.max(az, az + dz) / celda) + 1];
      if ((c1[0] - c0[0] + 1) * (c1[1] - c0[1] + 1) * (c1[2] - c0[2] + 1) > 20000) continue;
      const enMedio = [];
      for (let i = c0[0]; i <= c1[0]; i++) for (let j = c0[1]; j <= c1[1]; j++) for (let m = c0[2]; m <= c1[2]; m++) {
        const l = rej.get(`${i},${j},${m}`); if (!l) continue;
        for (const w of l) {
          if (w === a || w === b || w === o) continue;
          const wx = P[3 * w] - ax, wy = P[3 * w + 1] - ay, wz = P[3 * w + 2] - az, t = (wx * dx + wy * dy + wz * dz) / L2;
          if (t <= 1e-4 || t >= 1 - 1e-4) continue;
          const ex = wx - t * dx, ey = wy - t * dy, ez = wz - t * dz;
          if (ex * ex + ey * ey + ez * ez <= eps * eps) enMedio.push([t, w]);
        }
      }
      if (!enMedio.length) continue;
      enMedio.sort((p, q) => p[0] - q[0]);
      const cadena = [a, ...enMedio.map(x => x[1]), b];
      for (let q = 0; q < cadena.length - 1; q++) { nuevos.push(cadena[q], cadena[q + 1], o); nuevosM.push(M[f]); }
      partir[f] = 1; informe.grietas++;
    }
    if (!nuevos.length) break;
    let n = 0; for (let f = 0; f < T.length / 3; f++) if (!partir[f]) n++;
    const T2 = new Uint32Array(n * 3 + nuevos.length), M2 = new Int16Array(n + nuevosM.length);
    let k = 0; for (let f = 0; f < T.length / 3; f++) if (!partir[f]) { T2[3 * k] = T[3 * f]; T2[3 * k + 1] = T[3 * f + 1]; T2[3 * k + 2] = T[3 * f + 2]; M2[k++] = M[f]; }
    T2.set(nuevos, 3 * k); M2.set(nuevosM, k); T = T2; M = M2; limpiar();
  }

  // 3) Orientación coherente y hacia fuera, por cuerpo.
  progreso('Orientando las caras…'); await espera();
  if (orientarCaras) { const o = orientar({ pos: P, tri: T }); T = o.malla.tri; informe.volteadas = o.volteadas; }

  // 4) Cerrar agujeros, cuerpo por cuerpo (un cuerpo con aristas no variedad se deja como está).
  progreso('Cerrando agujeros…'); await espera();
  const topo = topologia({ pos: P, tri: T });
  // Salida en arreglos tipados que crecen (sin listas de millones de números).
  let salidaP = new Float32Array(T.length * 3 + 9 * 1024), salidaM = new Int16Array(T.length / 3 + 1024), nOut = 0;
  const pushCara = (pos, tri, f, m) => {
    if (nOut === salidaM.length) { const p2 = new Float32Array(salidaP.length * 2); p2.set(salidaP); salidaP = p2; const m2 = new Int16Array(salidaM.length * 2); m2.set(salidaM); salidaM = m2; }
    for (let k = 0; k < 3; k++) { const v = tri[3 * f + k]; salidaP[9 * nOut + 3 * k] = pos[3 * v]; salidaP[9 * nOut + 3 * k + 1] = pos[3 * v + 1]; salidaP[9 * nOut + 3 * k + 2] = pos[3 * v + 2]; }
    salidaM[nOut++] = m;
  };
  if (!topo.abiertas) {
    for (let f = 0; f < T.length / 3; f++) pushCara(P, T, f, M[f]);
  } else {
    const comp = componentes({ pos: P, tri: T }, topo), caras = Array.from({ length: comp.n }, () => []), abierto = new Uint8Array(comp.n);
    for (let f = 0; f < comp.id.length; f++) caras[comp.id[f]].push(f);
    for (let h = 0; h < T.length; h++) if (topo.gemela[h] === -1) abierto[comp.id[(h / 3) | 0]] = 1;
    for (let c = 0; c < comp.n; c++) {
      const lista = caras[c];
      if (!abierto[c]) { for (const f of lista) pushCara(P, T, f, M[f]); continue; }
      const sub = extraer(P, T, lista);
      let cuenta = new Map(); for (const f of lista) cuenta.set(M[f], (cuenta.get(M[f]) || 0) + 1);
      const mMayor = [...cuenta].sort((a, b) => b[1] - a[1])[0][0];
      try {
        const r = cerrarAgujeros(sub, fijo ? (verts, pos) => verts.every(v => !fijo(pos[3 * v], pos[3 * v + 1], pos[3 * v + 2])) : null);
        informe.agujeros += r.agujeros;
        const nOrig = lista.length;
        for (let f = 0; f < r.malla.tri.length / 3; f++) pushCara(r.malla.pos, r.malla.tri, f, f < nOrig ? M[lista[f]] : mMayor);
      } catch (e) {
        informe.sinCerrar++;
        for (const f of lista) pushCara(P, T, f, M[f]);
      }
    }
  }

  // 4b) Opcional: las partes que siguen con errores se rellenan por vóxeles (cerradas siempre).
  if (rellenar) {
    const r = await rellenarPartesMalas(salidaP.subarray(0, 9 * nOut), salidaM.subarray(0, nOut), { progreso });
    informe.relleno = r.informe;
    if (r.informe.rellenadas) { salidaP = r.sopa; salidaM = r.mat; nOut = r.mat.length; }
  }
  // 5) Geometría final, ordenada por material.
  const nf = nOut, orden = new Uint32Array(nf); for (let i = 0; i < nf; i++) orden[i] = i; orden.sort((a, b) => salidaM[a] - salidaM[b] || a - b);
  const out = new Float32Array(nf * 9);
  for (let i = 0; i < nf; i++) out.set(salidaP.subarray(9 * orden[i], 9 * orden[i] + 9), 9 * i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  let st = 0; for (let i = 1; i <= nf; i++) if (i === nf || salidaM[orden[i]] !== salidaM[orden[st]]) { g.addGroup(3 * st, 3 * (i - st), salidaM[orden[st]]); st = i; }
  g.computeVertexNormals(); g.computeBoundingBox();
  informe.triangulosDespues = nf;
  return { geometry: g, informe, bordes: Float32Array.from(bordesAntes) };
}

const claveTol = (x, y, z, tol, o2) => { const Q = tol * 4, off = o2 * 0.5; return Math.floor(x / Q + off) + ',' + Math.floor(y / Q + off) + ',' + Math.floor(z / Q + off); };
// ---------- Relleno por vóxeles («como llenar una botella de agua») ----------
// Para una parte suelta que sigue con errores (superficies que se cruzan, aristas de más de dos caras):
// se marca su superficie en una rejilla de cubitos, se «echa agua» desde fuera y lo que el agua no
// alcanza es la pieza maciza. De ahí sale una superficie nueva, siempre cerrada, que luego se pega a la
// superficie original para no perder forma. Devuelve una sopa de triángulos con su material, o null.
export function rellenarParte(P, T, caras, M, { hMin = 0.12, maxVox = 1e7, tolAbs = 1e-4, carasPorTri = 1.3, usados = null, proyectar = true } = {}) {
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const f of caras) for (let k = 0; k < 3; k++) { const v = 3 * T[3 * f + k]; for (let d = 0; d < 3; d++) { const x = P[v + d]; if (x < mn[d]) mn[d] = x; if (x > mx[d]) mx[d] = x; } }
  const PAD = 3; // margen de cubitos vacíos alrededor (con redondeo, la pared puede caer uno antes)
  // Tamaño del cubito: el más fino posible sin que salgan muchos más triángulos que los originales.
  let area = 0;
  for (const f of caras) { const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; area += 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); }
  hMin = Math.max(hMin, Math.sqrt(2 * area / (carasPorTri * caras.length)) * 0.75);
  let h = Math.max(hMin, Math.cbrt((mx[0] - mn[0]) * (mx[1] - mn[1]) * (mx[2] - mn[2]) / maxVox) || hMin), nx, ny, nz;
  for (let g = 0; g < 12; g++) { nx = Math.ceil((mx[0] - mn[0]) / h) + 2 * PAD + 1; ny = Math.ceil((mx[1] - mn[1]) / h) + 2 * PAD + 1; nz = Math.ceil((mx[2] - mn[2]) / h) + 2 * PAD + 1; if (nx * ny * nz <= maxVox) break; h *= 1.05; }
  const N = nx * ny * nz, sxy = nx * ny, ox = mn[0] - PAD * h, oy = mn[1] - PAD * h, oz = mn[2] - PAD * h;
  // 1) Pared: cada triángulo marca los cubitos que toca (muestras cada 0,45 cubitos).
  const G = new Uint8Array(N);
  for (const f of caras) {
    const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
    const ax = P[a], ay = P[a + 1], az = P[a + 2], ux = P[b] - ax, uy = P[b + 1] - ay, uz = P[b + 2] - az, vx = P[c] - ax, vy = P[c + 1] - ay, vz = P[c + 2] - az;
    const L = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)), n = Math.max(1, Math.ceil(L / (0.45 * h)));
    for (let i = 0; i <= n; i++) for (let j = 0; i + j <= n; j++) {
      const s = i / n, t = j / n;
      G[Math.floor((az + uz * s + vz * t - oz) / h) * sxy + Math.floor((ay + uy * s + vy * t - oy) / h) * nx + Math.floor((ax + ux * s + vx * t - ox) / h)] = 1;
    }
  }
  // 2) Agua desde fuera (6 vecinos). Lo que no se moja (pared + interior) es la pieza.
  let Q = new Int32Array(N), hd = 0, tl = 0;
  const meter = q => { if (G[q] === 0) { G[q] = 2; Q[tl++] = q; } };
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (i === 0 || j === 0 || k === 0 || i === nx - 1 || j === ny - 1 || k === nz - 1) meter(k * sxy + j * nx + i);
  while (hd < tl) {
    const q = Q[hd++], i = q % nx, j = ((q / nx) | 0) % ny, k = (q / sxy) | 0;
    if (i > 0) meter(q - 1); if (i < nx - 1) meter(q + 1); if (j > 0) meter(q - nx); if (j < ny - 1) meter(q + nx); if (k > 0) meter(q - sxy); if (k < nz - 1) meter(q + sxy);
  }
  let lleno = 0; for (let q = 0; q < N; q++) { G[q] = G[q] === 2 ? 0 : 1; lleno += G[q]; }
  if (!lleno) return null;
  // 3) Cubitos que solo se tocan por una arista o un vértice harían aristas de más de dos caras:
  //    se rellena el hueco entre ellos hasta que no quede ninguno.
  for (let pasada = 0; pasada < 20; pasada++) {
    let cambios = 0;
    for (const [da, db] of [[1, nx], [1, sxy], [nx, sxy]])
      for (let k = 1; k < nz - 2; k++) for (let j = 1; j < ny - 2; j++) for (let i = 1; i < nx - 2; i++) {
        const q = k * sxy + j * nx + i, a = G[q], b = G[q + da], c = G[q + db], d = G[q + da + db];
        if (a && d && !b && !c) { G[q + da] = 1; cambios++; } else if (b && c && !a && !d) { G[q] = 1; cambios++; }
      }
    for (let k = 1; k < nz - 2; k++) for (let j = 1; j < ny - 2; j++) for (let i = 1; i < nx - 2; i++) {
      const q = k * sxy + j * nx + i;
      // ocho esquinas del bloque 2×2×2; dos opuestas por el centro y nada más en su camino
      const e = [q, q + 1, q + nx, q + nx + 1, q + sxy, q + sxy + 1, q + sxy + nx, q + sxy + nx + 1];
      for (let m = 0; m < 4; m++) {
        const p = e[m], o = e[7 - m];
        if (G[p] && G[o]) { let solo = true; for (let r = 0; r < 8; r++) if (r !== m && r !== 7 - m && G[e[r]]) { solo = false; break; } if (solo) { G[e[m ^ 1]] = 1; G[e[m ^ 3]] = 1; cambios++; } }
        else if (!G[p] && !G[o]) { let lleno2 = true; for (let r = 0; r < 8; r++) if (r !== m && r !== 7 - m && !G[e[r]]) { lleno2 = false; break; } if (lleno2) { G[p] = 1; cambios++; } }
      }
    }
    if (!cambios) break;
  }
  // 4) Superficie (surface nets): un vértice por celda mixta, un cuadrado por cara entre lleno y vacío.
  const celdaV = Q; celdaV.fill(-1); Q = null;
  const VP = [];
  const vert = (i, j, k) => {
    const id = k * sxy + j * nx + i; if (celdaV[id] >= 0) return celdaV[id];
    const L = (a, b, c) => G[(k + c) * sxy + (j + b) * nx + i + a];
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let c = 0; c < 2; c++) {
      if (a === 0 && L(0, b, c) !== L(1, b, c)) { sx += 0.5; sy += b; sz += c; n++; }
      if (b === 0 && L(a, 0, c) !== L(a, 1, c)) { sx += a; sy += 0.5; sz += c; n++; }
      if (c === 0 && L(a, b, 0) !== L(a, b, 1)) { sx += a; sy += b; sz += 0.5; n++; }
    }
    // un poco hacia el centro de la celda: dos celdas vecinas nunca quedan en el mismo punto
    const vi = VP.length / 3; VP.push(ox + (i + 0.5 + 0.9 * sx / n + 0.05) * h, oy + (j + 0.5 + 0.9 * sy / n + 0.05) * h, oz + (k + 0.5 + 0.9 * sz / n + 0.05) * h); celdaV[id] = vi; return vi;
  };
  const quads = [];
  const st = [1, nx, sxy];
  for (let ax = 0; ax < 3; ax++) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3;
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const id = k * sxy + j * nx + i, la = G[id], lb = G[id + st[ax]]; if (la === lb) continue;
      const c = [i, j, k], cv = (du, dv) => { const q = c.slice(); q[u] += du; q[v] += dv; return vert(q[0], q[1], q[2]); };
      const q0 = cv(-1, -1), q1 = cv(0, -1), q2 = cv(0, 0), q3 = cv(-1, 0);
      if (la) quads.push(q0, q1, q2, q3); else quads.push(q0, q3, q2, q1);
    }
  }
  const nv = VP.length / 3;
  // 5) Pegar cada vértice a la superficie original más cercana (hasta 1,5 cubitos), sin que dos
  //    vértices acaben en el mismo punto. De paso, cada vértice toma el material de esa cara.
  const B = 2 * h, bx = Math.ceil((nx * h) / B) + 1, by = Math.ceil((ny * h) / B) + 1, bz = Math.ceil((nz * h) / B) + 1;
  const cuenta = new Uint32Array(bx * by * bz + 1);
  const rango = (f, cb) => {
    let lo0 = Infinity, lo1 = Infinity, lo2 = Infinity, hi0 = -Infinity, hi1 = -Infinity, hi2 = -Infinity;
    for (let k = 0; k < 3; k++) { const v = 3 * T[3 * f + k]; lo0 = Math.min(lo0, P[v]); hi0 = Math.max(hi0, P[v]); lo1 = Math.min(lo1, P[v + 1]); hi1 = Math.max(hi1, P[v + 1]); lo2 = Math.min(lo2, P[v + 2]); hi2 = Math.max(hi2, P[v + 2]); }
    const a0 = Math.floor((lo0 - ox) / B), a1 = Math.floor((hi0 - ox) / B), b0 = Math.floor((lo1 - oy) / B), b1 = Math.floor((hi1 - oy) / B), c0 = Math.floor((lo2 - oz) / B), c1 = Math.floor((hi2 - oz) / B);
    for (let c = c0; c <= c1; c++) for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) cb((c * by + b) * bx + a);
  };
  for (const f of caras) rango(f, id => cuenta[id + 1]++);
  for (let i = 1; i < cuenta.length; i++) cuenta[i] += cuenta[i - 1];
  const lista = new Uint32Array(cuenta[cuenta.length - 1]), lleno3 = cuenta.slice();
  for (const f of caras) rango(f, id => { lista[lleno3[id]++] = f; });
  const R = new Float64Array(3);
  const cercano = (px, py, pz, out) => {
    const a = 3 * T[3 * out], b = 3 * T[3 * out + 1], c = 3 * T[3 * out + 2];
    const Ax = P[a], Ay = P[a + 1], Az = P[a + 2], abx = P[b] - Ax, aby = P[b + 1] - Ay, abz = P[b + 2] - Az, acx = P[c] - Ax, acy = P[c + 1] - Ay, acz = P[c + 2] - Az;
    const apx = px - Ax, apy = py - Ay, apz = pz - Az, d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
    if (d1 <= 0 && d2 <= 0) { R[0] = Ax; R[1] = Ay; R[2] = Az; return; }
    const bpx = px - P[b], bpy = py - P[b + 1], bpz = pz - P[b + 2], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) { R[0] = P[b]; R[1] = P[b + 1]; R[2] = P[b + 2]; return; }
    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0 && d1 >= 0 && d3 <= 0) { const t = d1 / (d1 - d3); R[0] = Ax + abx * t; R[1] = Ay + aby * t; R[2] = Az + abz * t; return; }
    const cpx = px - P[c], cpy = py - P[c + 1], cpz = pz - P[c + 2], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
    if (d6 >= 0 && d5 <= d6) { R[0] = P[c]; R[1] = P[c + 1]; R[2] = P[c + 2]; return; }
    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0 && d2 >= 0 && d6 <= 0) { const t = d2 / (d2 - d6); R[0] = Ax + acx * t; R[1] = Ay + acy * t; R[2] = Az + acz * t; return; }
    const va = d3 * d6 - d5 * d4;
    if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const t = (d4 - d3) / (d4 - d3 + (d5 - d6)); R[0] = P[b] + (P[c] - P[b]) * t; R[1] = P[b + 1] + (P[c + 1] - P[b + 1]) * t; R[2] = P[b + 2] + (P[c + 2] - P[b + 2]) * t; return; }
    const den = 1 / (va + vb + vc), v2 = vb * den, w2 = vc * den;
    R[0] = Ax + abx * v2 + acx * w2; R[1] = Ay + aby * v2 + acy * w2; R[2] = Az + abz * v2 + acz * w2;
  };
  let mMayor = 0; { const cm = new Map(); for (const f of caras) cm.set(M[f], (cm.get(M[f]) || 0) + 1); mMayor = [...cm].sort((a, b) => b[1] - a[1])[0][0]; }
  const matV = new Int16Array(nv).fill(mMayor), ocupado = new Set(), q = 0.05 * h, lim2 = (1.5 * h) ** 2, orig = Float64Array.from(VP);
  for (let w = 0; w < nv; w++) {
    const px = VP[3 * w], py = VP[3 * w + 1], pz = VP[3 * w + 2];
    const ca = Math.floor((px - ox) / B), cb = Math.floor((py - oy) / B), cc = Math.floor((pz - oz) / B);
    let bd = lim2, bf = -1, rx = 0, ry = 0, rz = 0;
    for (let c = cc - 1; c <= cc + 1; c++) for (let b = cb - 1; b <= cb + 1; b++) for (let a = ca - 1; a <= ca + 1; a++) {
      if (a < 0 || b < 0 || c < 0 || a >= bx || b >= by || c >= bz) continue;
      const id = (c * by + b) * bx + a;
      for (let s = cuenta[id]; s < cuenta[id + 1]; s++) { const f = lista[s]; cercano(px, py, pz, f); const d = (R[0] - px) ** 2 + (R[1] - py) ** 2 + (R[2] - pz) ** 2; if (d < bd) { bd = d; bf = f; rx = R[0]; ry = R[1]; rz = R[2]; } }
    }
    if (bf < 0) continue;
    matV[w] = M[bf]; if (!proyectar) continue;
    const clave = Math.round(rx / q) + ',' + Math.round(ry / q) + ',' + Math.round(rz / q);
    if (ocupado.has(clave)) continue;
    ocupado.add(clave); VP[3 * w] = rx; VP[3 * w + 1] = ry; VP[3 * w + 2] = rz;
  }
  // Repaso: dos vértices que quedaron casi en el mismo punto (se soldarían después) vuelven a su sitio.
  //    También contra los vértices de las demás partes («usados»).
  const volver = x => { if (VP[3 * x] === orig[3 * x] && VP[3 * x + 1] === orig[3 * x + 1] && VP[3 * x + 2] === orig[3 * x + 2]) return 0; VP[3 * x] = orig[3 * x]; VP[3 * x + 1] = orig[3 * x + 1]; VP[3 * x + 2] = orig[3 * x + 2]; return 1; };
  for (let vuelta = 0; vuelta < 4; vuelta++) {
    let malos = 0;
    for (let o2 = 0; o2 < 2; o2++) {
      const visto = new Map();
      for (let w = 0; w < nv; w++) {
        const k = claveTol(VP[3 * w], VP[3 * w + 1], VP[3 * w + 2], tolAbs, o2), o = visto.get(k);
        if (usados && usados[o2].has(k)) { malos += volver(w); continue; }
        if (o === undefined) { visto.set(k, w); continue; }
        malos += volver(w) + volver(o);
      }
    }
    if (!malos) break;
  }
  if (usados) for (let w = 0; w < nv; w++) for (let o2 = 0; o2 < 2; o2++) usados[o2].add(claveTol(VP[3 * w], VP[3 * w + 1], VP[3 * w + 2], tolAbs, o2));
  // 6) Sopa de salida (cada cuadrado, dos triángulos), con la orientación hacia fuera.
  const nq = quads.length / 4, sopa = new Float32Array(nq * 18), mat = new Int16Array(nq * 2);
  let vol = 0;
  for (let i = 0; i < nq; i++) {
    const v = [quads[4 * i], quads[4 * i + 1], quads[4 * i + 2], quads[4 * i + 3]];
    const tris = [[v[0], v[1], v[2]], [v[0], v[2], v[3]]];
    tris.forEach((t, k) => {
      const o = 9 * (2 * i + k);
      for (let r = 0; r < 3; r++) { sopa[o + 3 * r] = VP[3 * t[r]]; sopa[o + 3 * r + 1] = VP[3 * t[r] + 1]; sopa[o + 3 * r + 2] = VP[3 * t[r] + 2]; }
      mat[2 * i + k] = matV[t[0]];
      vol += sopa[o] * (sopa[o + 4] * sopa[o + 8] - sopa[o + 5] * sopa[o + 7]) - sopa[o + 1] * (sopa[o + 3] * sopa[o + 8] - sopa[o + 5] * sopa[o + 6]) + sopa[o + 2] * (sopa[o + 3] * sopa[o + 7] - sopa[o + 4] * sopa[o + 6]);
    });
  }
  if (vol < 0) for (let f = 0; f < 2 * nq; f++) for (let d = 0; d < 3; d++) { const t = sopa[9 * f + 3 + d]; sopa[9 * f + 3 + d] = sopa[9 * f + 6 + d]; sopa[9 * f + 6 + d] = t; }
  return { sopa, mat, h };
}

// Rellena por vóxeles las partes sueltas que siguen con errores. Entra y sale una sopa con material por cara.
export async function rellenarPartesMalas(sopaIn, matIn, { progreso = () => {}, hMin = 0.12, maxVox = 1e7 } = {}) {
  const s = soldar(sopaIn, 1e-6), P = s.malla.pos, diagG = (() => { let a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < s.malla.pos.length; i++) { const k = i % 3, x = s.malla.pos[i]; if (x < a[k]) a[k] = x; if (x > b[k]) b[k] = x; } return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); })(), T = s.malla.tri, M = Int16Array.from(s.origen, f => matIn[f]), nf = T.length / 3;
  const topo = topologia({ pos: P, tri: T });
  const informe = { partesMalas: 0, rellenadas: 0, sinRellenar: 0, h: 0 };
  if (!topo.abiertas && !topo.noVariedad && !topo.invertidas) return { sopa: sopaIn, mat: matIn, informe };
  // Partes sueltas: caras que comparten algún vértice.
  const nvx = P.length / 3, par = new Int32Array(nvx); for (let i = 0; i < nvx; i++) par[i] = i;
  const raiz = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (let f = 0; f < nf; f++) { const a = raiz(T[3 * f]), b = raiz(T[3 * f + 1]), c = raiz(T[3 * f + 2]); par[b] = a; par[raiz(c)] = a; }
  const parte = new Int32Array(nf), idDe = new Map();
  for (let f = 0; f < nf; f++) { const r = raiz(T[3 * f]); let id = idDe.get(r); if (id === undefined) { id = idDe.size; idDe.set(r, id); } parte[f] = id; }
  const mala = new Uint8Array(idDe.size);
  for (let hh = 0; hh < T.length; hh++) {
    const g = topo.gemela[hh];
    if (g < 0) mala[parte[(hh / 3) | 0]] = 1;
    else if (hh < g && T[hh] === T[g]) mala[parte[(hh / 3) | 0]] = 1;
    else if (hh < g) { const a = T[hh], b = T[hh - (hh % 3) + ((hh % 3) + 1) % 3], a2 = T[g], b2 = T[g - (g % 3) + ((g % 3) + 1) % 3]; if (a === a2 && b === b2) mala[parte[(hh / 3) | 0]] = 1; }
  }
  // Vértices distintos casi en el mismo punto: al volver a soldar se unirían y romperían la parte.
  { const tolAbs = diagG * 1e-6, verParte = new Int32Array(P.length / 3).fill(-1);
    for (let f = 0; f < nf; f++) for (let r = 0; r < 3; r++) verParte[T[3 * f + r]] = parte[f];
    for (let o2 = 0; o2 < 2; o2++) { const visto = new Map(); for (let v = 0; v < verParte.length; v++) { if (verParte[v] < 0) continue; const k = claveTol(P[3 * v], P[3 * v + 1], P[3 * v + 2], tolAbs * 0.75, o2), o = visto.get(k); if (o === undefined) visto.set(k, v); else { mala[verParte[v]] = 1; mala[verParte[o]] = 1; } } } }
  const carasDe = Array.from({ length: idDe.size }, () => []);
  for (let f = 0; f < nf; f++) carasDe[parte[f]].push(f);
  const malas = []; for (let p = 0; p < idDe.size; p++) if (mala[p]) malas.push(p);
  informe.partesMalas = malas.length;
  const salida = [], salidaM = [], tolAbs = diagG * 1e-6, usados = [new Set(), new Set()];
  { const marcado = new Uint8Array(P.length / 3); for (let f = 0; f < nf; f++) if (!mala[parte[f]]) for (let r = 0; r < 3; r++) { const v = T[3 * f + r]; if (marcado[v]) continue; marcado[v] = 1; for (let o2 = 0; o2 < 2; o2++) usados[o2].add(claveTol(P[3 * v], P[3 * v + 1], P[3 * v + 2], tolAbs, o2)); } }
  let n = 0;
  for (const p of malas) {
    n++; progreso(`Rellenando parte ${n} de ${malas.length}…`); await new Promise(r => setTimeout(r, 0));
    // El cubito mínimo (0,12) está pensado para modelos en milímetros a tamaño real; en un modelo diminuto
    // (por ejemplo de 1 unidad de alto, sin escalar todavía) se achica con el modelo para no perder la forma.
    let r = null; try { r = rellenarParte(P, T, carasDe[p], M, { hMin: Math.min(hMin, diagG / 400), maxVox, tolAbs, usados }); } catch (e) { console.warn('Relleno:', e); }
    // Seguridad: si el relleno deja la parte con muchísimos menos triángulos, perdería la forma: se deja como estaba.
    if (r && carasDe[p].length > 2000 && r.mat.length < 0.25 * carasDe[p].length) { console.warn('Relleno descartado: perdería la forma', carasDe[p].length, '→', r.mat.length); r = null; }
    if (r) { salida.push(r.sopa); salidaM.push(r.mat); informe.rellenadas++; informe.h = Math.max(informe.h, r.h); mala[p] = 2; }
    else informe.sinRellenar++;
  }
  // Partes buenas (y las que no se pudieron rellenar) tal cual.
  let nBuenas = 0; for (let f = 0; f < nf; f++) if (mala[parte[f]] !== 2) nBuenas++;
  let total = nBuenas; for (const m of salidaM) total += m.length;
  const sopa = new Float32Array(total * 9), mat = new Int16Array(total);
  let k = 0;
  for (let f = 0; f < nf; f++) if (mala[parte[f]] !== 2) { for (let r = 0; r < 3; r++) { const v = 3 * T[3 * f + r]; sopa[9 * k + 3 * r] = P[v]; sopa[9 * k + 3 * r + 1] = P[v + 1]; sopa[9 * k + 3 * r + 2] = P[v + 2]; } mat[k++] = M[f]; }
  for (let i = 0; i < salida.length; i++) { sopa.set(salida[i], 9 * k); mat.set(salidaM[i], k); k += salidaM[i].length; }
  return { sopa, mat, informe };
}
