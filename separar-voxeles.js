// Separación por vóxeles (sustituye a la cuña cuando los cortes limpios no sirven).
// 1) El modelo se convierte en un sólido de verdad con cubitos (regla del número de vueltas: las capas
//    metidas unas dentro de otras, como una pierna dentro de la bota, cuentan como un solo sólido).
// 2) Los cubitos de la superficie toman el grupo (pieza) de la superficie pintada; el interior se reparte
//    con el cubito pintado más cercano.
// 3) Cada pieza se extrae con las caras de sus cubitos; la cara entre dos piezas es la misma para las dos
//    (mismos vértices), así que las tapas son idénticas y las piezas quedan cerradas.
// 4) Se suavizan los escalones y la superficie exterior se vuelve a pegar a la superficie original
//    (recupera el detalle); los colores se copian de la cara original más cercana.
import { analizar, componentes, topologia, extraer, partirTriangulos } from './nucleo-malla.js?v=2.12';

const espera = () => new Promise(r => setTimeout(r, 0));

// grupo[f]: número de pieza de cada cara (0..G-1). Devuelve [{grupo, malla, color}] o lanza un error.
export async function separarVoxeles(malla, grupo, col, { res = 300, maxCeldas = 16e6, progreso = () => {}, llaves = [], holgura = 0 } = {}) {
  const P = malla.pos, T = malla.tri, nf = T.length / 3;
  let G = 0; for (let f = 0; f < nf; f++) if (grupo[f] + 1 > G) G = grupo[f] + 1;
  if (G < 2 || G > 250) throw new Error('grupos');
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { const x = P[i + k]; if (x < mn[k]) mn[k] = x; if (x > mx[k]) mx[k] = x; }
  const ext = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]);
  let h = ext / res, dims = () => [0, 1, 2].map(k => Math.floor((mx[k] - mn[k]) / h) + 5);
  let [nx, ny, nz] = dims(); while (nx * ny * nz > maxCeldas) { h *= 1.1; [nx, ny, nz] = dims(); }
  const o = [mn[0] - 2 * h, mn[1] - 2 * h, mn[2] - 2 * h], NXY = nx * ny, NV = NXY * nz;
  const idx = (i, j, k) => i + nx * (j + ny * k);
  // ---------- 1) sólido por columnas en z ----------
  progreso('Vóxeles: armando el sólido…'); await espera();
  const jx = 1.234567e-4 * h, jy = 2.345678e-4 * h; // pequeño desplazamiento: ningún rayo pasa justo por una arista
  const recorrer = (cb) => {
    for (let f = 0; f < nf; f++) {
      const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
      const ax = P[a], ay = P[a + 1], bx = P[b], by = P[b + 1], cx = P[c], cy = P[c + 1];
      const area2 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (area2 === 0) continue;
      const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - o[0] - jx) / h - .5)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - o[0] - jx) / h - .5));
      const j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - o[1] - jy) / h - .5)), j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by, cy) - o[1] - jy) / h - .5));
      for (let j = j0; j <= j1; j++) {
        const y = o[1] + (j + .5) * h + jy;
        for (let i = i0; i <= i1; i++) {
          const x = o[0] + (i + .5) * h + jx;
          const w0 = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area2, w1 = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area2, w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          cb(i + nx * j, w0 * P[a + 2] + w1 * P[b + 2] + w2 * P[c + 2], area2 > 0 ? -1 : 1); // al subir: entra si la normal mira hacia abajo
        }
      }
    }
  };
  const cuenta = new Int32Array(NXY + 1); recorrer(col_ => { cuenta[col_ + 1]++; });
  for (let i = 0; i < NXY; i++) cuenta[i + 1] += cuenta[i];
  const nC = cuenta[NXY], zs = new Float32Array(nC), sg = new Int8Array(nC), lleno = cuenta.slice(0, NXY);
  recorrer((c, z, s) => { const p = lleno[c]++; zs[p] = z; sg[p] = s; });
  const lab = new Uint8Array(NV); // 0 vacío, 255 sólido sin grupo, 1..G grupo
  let solidos = 0; const malas = [];
  for (let c = 0; c < NXY; c++) {
    const a = cuenta[c], b = cuenta[c + 1]; if (b - a < 2) continue;
    const ord = Array.from({ length: b - a }, (_, t) => a + t).sort((p, q) => zs[p] - zs[q]);
    let tot = 0; for (let t = a; t < b; t++) tot += sg[t];
    if (tot !== 0) { malas.push(c); continue; } // el rayo pasó justo por una arista: esta columna se rellena con sus vecinas
    let w = 0, t = 0;
    for (let k = 0; k < nz; k++) {
      const z = o[2] + (k + .5) * h;
      while (t < ord.length && zs[ord[t]] < z) { w += sg[ord[t]]; t++; }
      if (w !== 0) { lab[c + NXY * k] = 255; solidos++; }
    }
  }
  { const mala = new Uint8Array(NXY); for (const c of malas) mala[c] = 1;
    for (const c of malas) for (let k = 0; k < nz; k++) { let si = 0, n = 0; for (const d of [1, -1, nx, -nx]) { const e = c + d; if (e < 0 || e >= NXY || mala[e]) continue; n++; if (lab[e + NXY * k]) si++; } if (n && 2 * si > n) { lab[c + NXY * k] = 255; solidos++; } } }
  if (solidos < 8) throw new Error('vacío');
  // Huecos cerrados por dentro (burbujas): se rellenan, la pieza queda maciza.
  const burbujas = (valor) => {
    const fuera0 = new Uint8Array(NV), pila = [0]; fuera0[0] = 1; let n = 0;
    while (pila.length) { const v = pila.pop(), i = v % nx, j = ((v / nx) | 0) % ny, k = (v / NXY) | 0;
      if (i > 0 && !lab[v - 1] && !fuera0[v - 1]) { fuera0[v - 1] = 1; pila.push(v - 1); } if (i < nx - 1 && !lab[v + 1] && !fuera0[v + 1]) { fuera0[v + 1] = 1; pila.push(v + 1); }
      if (j > 0 && !lab[v - nx] && !fuera0[v - nx]) { fuera0[v - nx] = 1; pila.push(v - nx); } if (j < ny - 1 && !lab[v + nx] && !fuera0[v + nx]) { fuera0[v + nx] = 1; pila.push(v + nx); }
      if (k > 0 && !lab[v - NXY] && !fuera0[v - NXY]) { fuera0[v - NXY] = 1; pila.push(v - NXY); } if (k < nz - 1 && !lab[v + NXY] && !fuera0[v + NXY]) { fuera0[v + NXY] = 1; pila.push(v + NXY); } }
    for (let v = 0; v < NV; v++) if (!lab[v] && !fuera0[v]) { lab[v] = valor; n++; }
    return n;
  };
  solidos += burbujas(255);
  // ---------- 2) grupos: semillas en la superficie y reparto hacia dentro ----------
  progreso('Vóxeles: repartiendo las piezas…'); await espera();
  const esBorde = v => { if (!lab[v]) return false; const i = v % nx, j = ((v / nx) | 0) % ny, k = (v / NXY) | 0; return !lab[v - 1] || !lab[v + 1] || !lab[v - nx] || !lab[v + nx] || !lab[v - NXY] || !lab[v + NXY] || i < 1 || j < 1 || k < 1; };
  const peso = new Map();
  const sembrar = (x, y, z, g, w) => {
    const i = Math.floor((x - o[0]) / h), j = Math.floor((y - o[1]) / h), k = Math.floor((z - o[2]) / h);
    let v = idx(i, j, k);
    if (!esBorde(v)) { v = -1; for (let dk = -1; dk <= 1 && v < 0; dk++) for (let dj = -1; dj <= 1 && v < 0; dj++) for (let di = -1; di <= 1 && v < 0; di++) { const u = idx(i + di, j + dj, k + dk); if (esBorde(u)) v = u; } }
    if (v < 0) return;
    const key = v * 256 + g; peso.set(key, (peso.get(key) || 0) + w);
  };
  for (let f = 0; f < nf; f++) {
    const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2], g = grupo[f];
    const e = Math.max(Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]), Math.hypot(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]), Math.hypot(P[c] - P[b], P[c + 1] - P[b + 1], P[c + 2] - P[b + 2]));
    const m = Math.max(1, Math.ceil(e / (.5 * h))), ux = P[b + 0] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2, n = (m + 1) * (m + 2) / 2;
    for (let s = 0; s <= m; s++) for (let t = 0; t <= m - s; t++) { const p = (s + 1 / 3) / (m + 1), q = (t + 1 / 3) / (m + 1); sembrar(P[a] + p * ux + q * vx, P[a + 1] + p * uy + q * vy, P[a + 2] + p * uz + q * vz, g, area / n); }
  }
  const mejor = new Map(); // vóxel → [grupo, peso]
  for (const [key, w] of peso) { const v = Math.floor(key / 256), g = key % 256, m = mejor.get(v); if (!m || w > m[1]) mejor.set(v, [g, w]); }
  const cola = new Int32Array(solidos); let ini = 0, fin = 0;
  for (const [v, [g]] of mejor) { lab[v] = g + 1; cola[fin++] = v; }
  if (!fin) throw new Error('sin semillas');
  const vec = [1, -1, nx, -nx, NXY, -NXY];
  // Cada cubito interior toma el grupo de la semilla más cercana en línea recta (no contando pasos),
  // así la superficie entre dos piezas sale lisa y no en escalones grandes.
  {
    const semillaDe = new Int32Array(NV).fill(-1), d2 = new Float32Array(NV).fill(Infinity);
    const q = []; for (let t = 0; t < fin; t++) { const v = cola[t]; semillaDe[v] = v; d2[v] = 0; q.push(v); }
    const xyz = v => [v % nx, ((v / nx) | 0) % ny, (v / NXY) | 0];
    let cab = 0, cuantos = 0;
    while (cab < q.length) {
      const v = q[cab++]; if (++cuantos > 40 * solidos) throw new Error('reparto');
      const s0 = semillaDe[v], [si, sj, sk] = xyz(s0);
      for (const d of vec) {
        const u = v + d, y = lab[u]; if (!y) continue;
        const [ui, uj, uk] = xyz(u), e = (ui - si) ** 2 + (uj - sj) ** 2 + (uk - sk) ** 2;
        if (e < d2[u]) { d2[u] = e; semillaDe[u] = s0; q.push(u); }
      }
      if (cab > 1 << 22) { q.splice(0, cab); cab = 0; }
    }
    for (let v = 0; v < NV; v++) if (lab[v] && semillaDe[v] >= 0) lab[v] = lab[semillaDe[v]];
  }
  for (let v = 0; v < NV; v++) if (lab[v] === 255) lab[v] = 1; // trozos sin semilla (no debería pasar)
  // Se suaviza el reparto por dentro (sin tocar las semillas de la superficie): cada cubito toma el grupo
  // que más se repite entre él y sus 6 vecinos. Así la superficie entre dos piezas sale lisa, sin dientes.
  {
    const semilla = new Uint8Array(NV); for (const v of mejor.keys()) semilla[v] = 1;
    const cnt = new Int32Array(G + 2);
    for (let it = 0; it < 8; it++) {
      let cambios = 0; const nuevo = lab.slice();
      for (let v = NXY; v < NV - NXY; v++) {
        const g = lab[v]; if (!g || semilla[v]) continue;
        // Atajo: si ningún vecino es de otro grupo (lo normal dentro del sólido), no hay nada que votar.
        let otro = false; for (const d of vec) { const y = lab[v + d]; if (y && y !== g) { otro = true; break; } }
        if (!otro) continue;
        let ganador = g; cnt[g] = 1;
        for (const d of vec) { const y = lab[v + d]; if (y && y !== g) cnt[y] = 0; }
        for (const d of vec) { const y = lab[v + d]; if (y && y !== g) cnt[y]++; }
        for (const d of vec) { const y = lab[v + d]; if (y && cnt[y] > cnt[ganador]) ganador = y; }
        if (ganador !== g && cnt[ganador] >= 4) { nuevo[v] = ganador; cambios++; }
      }
      lab.set(nuevo); if (!cambios) break;
    }
  }
  // ---------- llaves: corte con caras planas (plano del borde + llave que entra en la otra pieza) ----------
  const hechas = [];
  // Clipper2 (contornos 2D): para que la llave de un objeto alargado tenga la forma del objeto.
  const C2 = llaves.some(k => k.accesorio) ? await import('./clipper2.mjs?v=1.2.4').catch(() => null) : null;
  // Manifold: la llave y su hueco se hacen con operaciones exactas entre sólidos (con holgura exacta).
  const NM = llaves.some(k => k.accesorio) ? await import('./nucleo-manifold.js?v=20261208d').then(async m => { await m.cargarManifold(); return m; }).catch(() => null) : null;
  for (const k of llaves) { try { const r = aplicarLlave(k, { lab, o, h, nx, ny, nz, NXY, C2, conManifold: !!NM }); if (r) hechas.push(r); } catch (e) { if (globalThis.__dbgV) console.log('llave falló', e.message); } }
  // Lo que quedó de una pieza al otro lado de su corte (separado de ella) pasa a la pieza vecina.
  // Por cada llave se queda la parte que más cubitos tiene de esa llave; las demás partes sueltas de esa
  // pieza pasan a la pieza con la que más se tocan.
  if (hechas.length) {
    const conLl = new Set(hechas.flatMap(r => [r.g + 1, r.otro + 1])), compDe = new Int32Array(NV).fill(-1), partes = [], pila = [];
    for (let v0 = 0; v0 < NV; v0++) {
      const g = lab[v0]; if (!g || compDe[v0] >= 0 || !conLl.has(g)) continue;
      const id = partes.length, celdas = [v0]; compDe[v0] = id; pila.push(v0); const vecinos = new Map();
      while (pila.length) { const x = pila.pop(); for (const d of vec) { const y = x + d, gy = lab[y]; if (gy === g) { if (compDe[y] < 0) { compDe[y] = id; pila.push(y); celdas.push(y); } } else if (gy) vecinos.set(gy, (vecinos.get(gy) || 0) + 1); } }
      partes.push({ g, celdas, vecinos, queda: false });
    }
    // cada pieza tiene que salir en un solo trozo: se queda la parte más grande
    // la parte más grande de cada pieza también se queda
    const mayor = new Map(); partes.forEach((p, i) => { const m = mayor.get(p.g); if (m === undefined || p.celdas.length > partes[m].celdas.length) mayor.set(p.g, i); });
    for (const i of mayor.values()) partes[i].queda = true;
    for (const p of partes) {
      if (p.queda || !p.vecinos.size) continue;
      let dest = 0, nmax = 0; for (const [gy, n] of p.vecinos) if (n > nmax) { nmax = n; dest = gy; }
      for (const x of p.celdas) lab[x] = dest;
    }
  }
  if (globalThis.__dbgV) console.log('llaves', llaves.length, JSON.stringify(hechas.map(r => [r.g, r.otro, +r.D.toFixed(4), r.conLlave, r.cambiados])), 'h', h);
  // Islitas: los trozos pequeños de un grupo, separados de su parte principal, pasan al grupo vecino.
  {
    const comp = new Int32Array(NV).fill(-1), tam = [], grp = [], pila = new Int32Array(solidos + 8);
    let nc = 0;
    for (let v = 0; v < NV; v++) {
      if (!lab[v] || comp[v] >= 0) continue;
      const g = lab[v]; let sp = 0, n = 0; pila[sp++] = v; comp[v] = nc;
      while (sp) { const u = pila[--sp]; n++; for (const d of vec) { const w = u + d; if (lab[w] === g && comp[w] < 0) { comp[w] = nc; pila[sp++] = w; } } }
      tam.push(n); grp.push(g); nc++;
    }
    const mayor = new Int32Array(G + 1); for (let c = 0; c < nc; c++) if (tam[c] > mayor[grp[c]]) mayor[grp[c]] = tam[c];
    const chica = c => tam[c] < mayor[grp[c]] && tam[c] < Math.max(64, mayor[grp[c]] * .05);
    const movida = new Uint8Array(nc);
    for (let it = 0; it < 4; it++) {
      let cambios = 0; const votos = new Map();
      for (let v = 0; v < NV; v++) {
        const c = comp[v]; if (c < 0 || movida[c] || !chica(c) || lab[v] !== grp[c]) continue;
        for (const d of vec) { const w = v + d, g = lab[w]; if (g && g !== grp[c]) { const key = c * 256 + g; votos.set(key, (votos.get(key) || 0) + 1); } }
      }
      const destino = new Map(); for (const [key, n] of votos) { const c = Math.floor(key / 256), g = key % 256, m = destino.get(c); if (!m || n > m[1]) destino.set(c, [g, n]); }
      for (let v = 0; v < NV; v++) { const c = comp[v]; if (c < 0) continue; const m = destino.get(c); if (m && lab[v] === grp[c]) { lab[v] = m[0]; cambios++; } }
      for (const [c, [g]] of destino) { grp[c] = g; movida[c] = 1; }
      if (!cambios) break;
    }
    // las que quedan sueltas, sin vecinos (pelitos más finos que un cubito): se quitan
    for (let v = 0; v < NV; v++) { const c = comp[v]; if (c >= 0 && !movida[c] && chica(c) && lab[v] === grp[c]) lab[v] = 0; }
  }
  // ---------- 3) sin aristas compartidas por cuatro caras (dos cubitos de un grupo que solo se tocan por una arista) ----------
  progreso('Vóxeles: limpiando…'); await espera();
  const ejes = [[1, nx, NXY], [nx, NXY, 1], [NXY, 1, nx]]; // (paso a, paso b) del cuadro 2×2 y eje de la arista
  const arreglar = () => {
  // Solo se cambia un cubito a un número mayor (el vacío es 0), así que siempre termina.
  // Tras la primera pasada solo se revisan las capas (z) donde algo cambió y sus vecinas.
  const nzC = Math.ceil(NV / NXY), sucia = new Uint8Array(nzC).fill(1), mira = new Uint8Array(nzC);
  const pon = (i, x) => { lab[i] = x; sucia[(i / NXY) | 0] = 1; };
  const D = [[0, 1 + nx + NXY], [1, nx + NXY - 1], [nx, 1 + NXY - nx], [1 + nx, NXY - 1 - nx]]; // (origen, salto) de las 4 diagonales
  const otros = [1, nx, NXY, 1 + nx, 1 + NXY, nx + NXY, 0, 1 + nx + NXY];
  for (let it = 0; it < 64; it++) {
    let cambios = 0, alguna = false;
    for (let k = 0; k < nzC; k++) { mira[k] = sucia[k] || (k > 0 && sucia[k - 1]) || (k + 1 < nzC && sucia[k + 1]) ? 1 : 0; if (mira[k]) alguna = true; }
    if (!alguna) break;
    sucia.fill(0);
    const v0 = NXY + nx + 1, v1 = NV - NXY - nx - 1;
    for (const [da, db] of ejes) for (let k = 0; k < nzC; k++) {
      if (!mira[k]) continue;
      const ini = Math.max(v0, k * NXY), fin = Math.min(v1, (k + 1) * NXY);
      for (let v = ini; v < fin; v++) {
        const a = lab[v], b = lab[v + da], c = lab[v + db], d = lab[v + da + db];
        if (a === b && b === c && c === d) continue;
        if (a && a === d && b !== a && c !== a) {
          if (b < a) pon(v + da, a); else if (c < a) pon(v + db, a); else pon(v, Math.max(b, c)); cambios++;
        } else if (b && b === c && a !== b && d !== b) {
          if (a < b) pon(v, b); else if (d < b) pon(v + da + db, b); else pon(v + da, Math.max(a, d)); cambios++;
        }
      }
    }
    // dos cubitos que solo se tocan por una esquina (diagonal de un bloque 2×2×2)
    const w1 = NV - NXY - nx - 1;
    for (let k = 0; k < nzC; k++) {
      if (!mira[k]) continue;
      const ini = k * NXY, fin = Math.min(w1, (k + 1) * NXY);
      for (let v = ini; v < fin; v++) {
        for (const [o0, sal] of D) {
          const p = v + o0, q = p + sal, X = lab[p]; if (!X || lab[q] !== X) continue;
          let toca = false, menor = -1, maxOtro = 0;
          for (const r of otros) { const u = v + r; if (u === p || u === q) continue; const y = lab[u]; if (y === X) { toca = true; break; } if (y < X && menor < 0) menor = u; if (y > maxOtro) maxOtro = y; }
          if (toca) continue;
          if (menor >= 0) pon(menor, X); else pon(p, Math.max(lab[p + 1], lab[p + nx], lab[p + NXY]) || maxOtro);
          cambios++;
        }
      }
    }
    if (!cambios) break;
    if (it === 63) throw new Error('topología');
  }
  };
  // Trocitos de un grupo encerrados dentro de otro (dejarían un hueco interior en la otra pieza): pasan a ese grupo.
  const encerrados = () => {
    const comp = new Int32Array(NV).fill(-1), pila = []; let n = 0, cambios = 0;
    const mayor = new Int32Array(G + 1), lista = [];
    for (let v = 0; v < NV; v++) {
      if (!lab[v] || comp[v] >= 0) continue;
      const g = lab[v], celdas = [v]; comp[v] = n; pila.push(v); let vacio = false; const vecinos = new Set();
      while (pila.length) { const u = pila.pop(); for (const d of vec) { const w = u + d, y = lab[w]; if (y === g) { if (comp[w] < 0) { comp[w] = n; pila.push(w); celdas.push(w); } } else if (!y) vacio = true; else vecinos.add(y); } }
      if (celdas.length > mayor[g]) mayor[g] = celdas.length;
      lista.push([g, celdas, vacio, vecinos]); n++;
    }
    for (const [g, celdas, vacio, vecinos] of lista) {
      if (vacio || vecinos.size !== 1 || (celdas.length >= mayor[g] && celdas.length > 64)) continue;
      const x = [...vecinos][0]; for (const v of celdas) lab[v] = x; cambios++;
    }
    return cambios;
  };
  for (let ronda = 0; ronda < 8; ronda++) {
    arreglar();
    const e = encerrados();
    if (!burbujas(255) && !e) break;
    let quedan = true; while (quedan) { quedan = false; for (let v = 0; v < NV; v++) if (lab[v] === 255) { let g = 0; for (const d of vec) { const y = lab[v + d]; if (y && y !== 255) { g = y; break; } } if (g) lab[v] = g; else quedan = true; } }
  }
  // ---------- 4) caras ----------
  progreso('Vóxeles: armando las piezas…'); await espera();
  const NX1 = nx + 1, NY1 = ny + 1, esq = new Map(), vpos = [];
  const vert = (i, j, k) => { const key = i + NX1 * (j + NY1 * k); let r = esq.get(key); if (r === undefined) { r = vpos.length / 3; esq.set(key, r); vpos.push(o[0] + i * h, o[1] + j * h, o[2] + k * h); } return r; };
  // por cada dirección: desplazamiento del vecino y las 4 esquinas (orden hacia fuera)
  const caras6 = [
    [1, 0, 0, [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]], [-1, 0, 0, [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
    [0, 1, 0, [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]]], [0, -1, 0, [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
    [0, 0, 1, [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [0, 0, -1, [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]]];
  const tris = Array.from({ length: G }, () => []), fuera = Array.from({ length: G }, () => []), vecino = Array.from({ length: G }, () => []);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = idx(i, j, k), X = lab[v]; if (!X) continue;
    for (const [di, dj, dk, cs] of caras6) {
      const Y = lab[v + di + nx * dj + NXY * dk]; if (Y === X) continue;
      const q = cs.map(([a, b, c]) => vert(i + a, j + b, k + c));
      // misma diagonal para las dos piezas: la que pasa por la esquina de menor número
      const m0 = Math.min(q[0], q[2]) < Math.min(q[1], q[3]);
      if (m0) tris[X - 1].push(q[0], q[1], q[2], q[0], q[2], q[3]); else tris[X - 1].push(q[1], q[2], q[3], q[1], q[3], q[0]);
      fuera[X - 1].push(Y === 0 ? 1 : 0, Y === 0 ? 1 : 0); vecino[X - 1].push(Y, Y);
    }
  }
  const nVox = vpos.length / 3, VP = new Float64Array(vpos);
  // ---------- 5) suavizado (Taubin) y vuelta a la superficie original ----------
  progreso('Vóxeles: suavizando…'); await espera();
  const exterior = new Uint8Array(nVox), grado = new Int32Array(nVox + 1);
  for (let g = 0; g < G; g++) { const t = tris[g], fo = fuera[g]; for (let f = 0; f < t.length / 3; f++) for (let k = 0; k < 3; k++) { grado[t[3 * f + k] + 1] += 2; if (fo[f]) exterior[t[3 * f + k]] = 1; } }
  for (let v = 0; v < nVox; v++) grado[v + 1] += grado[v];
  const vec2 = new Int32Array(grado[nVox]), lleno2 = grado.slice(0, nVox);
  for (let g = 0; g < G; g++) { const t = tris[g]; for (let f = 0; f < t.length / 3; f++) for (let k = 0; k < 3; k++) { const a = t[3 * f + k], b = t[3 * f + (k + 1) % 3], c = t[3 * f + (k + 2) % 3]; vec2[lleno2[a]++] = b; vec2[lleno2[a]++] = c; } }
  const tmp = new Float64Array(nVox * 3);
  for (let it = 0; it < 16; it++) {
    const lam = it % 2 ? -.53 : .5;
    for (let v = 0; v < nVox; v++) {
      const a = grado[v], b = grado[v + 1]; let sx = 0, sy = 0, sz = 0;
      for (let t = a; t < b; t++) { const u = 3 * vec2[t]; sx += VP[u]; sy += VP[u + 1]; sz += VP[u + 2]; }
      const n = b - a || 1; tmp[3 * v] = VP[3 * v] + lam * (sx / n - VP[3 * v]); tmp[3 * v + 1] = VP[3 * v + 1] + lam * (sy / n - VP[3 * v + 1]); tmp[3 * v + 2] = VP[3 * v + 2] + lam * (sz / n - VP[3 * v + 2]);
    }
    VP.set(tmp);
  }
  // Las tapas (entre dos piezas) se alisan más; la superficie exterior queda quieta (luego se pega al original).
  for (let it = 0; it < 40; it++) {
    const lam = it % 2 ? -.53 : .5;
    for (let v = 0; v < nVox; v++) {
      if (exterior[v]) { tmp[3 * v] = VP[3 * v]; tmp[3 * v + 1] = VP[3 * v + 1]; tmp[3 * v + 2] = VP[3 * v + 2]; continue; }
      const a = grado[v], b = grado[v + 1]; let sx = 0, sy = 0, sz = 0;
      for (let t = a; t < b; t++) { const u = 3 * vec2[t]; sx += VP[u]; sy += VP[u + 1]; sz += VP[u + 2]; }
      const n = b - a || 1; tmp[3 * v] = VP[3 * v] + lam * (sx / n - VP[3 * v]); tmp[3 * v + 1] = VP[3 * v + 1] + lam * (sy / n - VP[3 * v + 1]); tmp[3 * v + 2] = VP[3 * v + 2] + lam * (sz / n - VP[3 * v + 2]);
    }
    VP.set(tmp);
  }
  // Las caras entre la pieza de la llave y la otra se pegan a sus planos (hombro, paredes y fondo).
  if (hechas.length) {
    const tocaG = new Map(); // vértice → grupos (de las caras interiores)
    for (let g = 0; g < G; g++) { const t = tris[g], fo = fuera[g]; for (let f = 0; f < t.length / 3; f++) if (!fo[f]) for (let k = 0; k < 3; k++) { const v = t[3 * f + k]; let m = tocaG.get(v); if (!m) tocaG.set(v, m = 0); tocaG.set(v, m | (1 << Math.min(g, 30))); } }
    for (const [v, m] of tocaG) {
      if (exterior[v]) continue;
      for (const L of hechas) {
        if (!(m & (1 << Math.min(L.g, 30))) || !(m & (1 << Math.min(L.otro, 30)))) continue;
        const q = L.pegar(VP[3 * v], VP[3 * v + 1], VP[3 * v + 2]); if (q) { VP[3 * v] = q.p[0]; VP[3 * v + 1] = q.p[1]; VP[3 * v + 2] = q.p[2]; break; }
      }
    }
  }
  // triángulos originales por celda (para buscar el más cercano)
  progreso('Vóxeles: recuperando el detalle…'); await espera();
  const H = 1.5 * h, cel = new Map(), clave = (i, j, k) => (i * 73856093) ^ (j * 19349663) ^ (k * 83492791);
  const celdaDe = x => Math.floor(x / H);
  for (let f = 0; f < nf; f++) {
    const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
    const lo = [0, 1, 2].map(q => celdaDe(Math.min(P[a + q], P[b + q], P[c + q]))), hi = [0, 1, 2].map(q => celdaDe(Math.max(P[a + q], P[b + q], P[c + q])));
    for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) { const key = clave(i, j, k); let l = cel.get(key); if (!l) cel.set(key, l = []); l.push(f); }
  }
  // Vértices de la unión entre la tapa plana de un corte y la superficie de fuera: van exactamente a la línea
  // donde el plano del corte cruza la superficie original (así el borde no queda en diente de sierra).
  const union = new Map();
  if (hechas.length) {
    const toca = new Map(); // vértice → pares de grupos de sus caras interiores
    for (let g = 0; g < G; g++) { const t = tris[g], fo = fuera[g], ve = vecino[g]; for (let f = 0; f < t.length / 3; f++) { if (fo[f]) continue; for (let k = 0; k < 3; k++) { const v = t[3 * f + k]; if (!exterior[v]) continue; let st = toca.get(v); if (!st) toca.set(v, st = new Set()); st.add(Math.min(g, ve[f] - 1) * 256 + Math.max(g, ve[f] - 1)); } } }
    for (const [v, st] of toca) for (const L of hechas) if (st.has(Math.min(L.g, L.otro) * 256 + Math.max(L.g, L.otro))) { union.set(v, L); break; }
  }
  const antes = VP.slice(), cerca = new Int32Array(nVox).fill(-1), punto = [0, 0, 0]; let unionMovidos = 0;
  for (let v = 0; v < nVox; v++) {
    const x = VP[3 * v], y = VP[3 * v + 1], z = VP[3 * v + 2], ci = celdaDe(x), cj = celdaDe(y), ck = celdaDe(z);
    let d2 = Infinity, fm = -1, bx = 0, by = 0, bz = 0;
    for (let r = 1; r <= 2 && fm < 0; r++) for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (let k = ck - r; k <= ck + r; k++) {
      const l = cel.get(clave(i, j, k)); if (!l) continue;
      for (const f of l) { const e = masCercano(P, T, f, x, y, z, punto); if (e < d2) { d2 = e; fm = f; bx = punto[0]; by = punto[1]; bz = punto[2]; } }
    }
    cerca[v] = fm;
    const Lu = union.get(v);
    if (Lu) { // al punto más cercano de la línea plano ∩ superficie
      const { c, n } = Lu.geo, sd = q => (P[3 * q] - c[0]) * n[0] + (P[3 * q + 1] - c[1]) * n[1] + (P[3 * q + 2] - c[2]) * n[2];
      let dm = Infinity, qx = 0, qy = 0, qz = 0;
      for (let i = ci - 2; i <= ci + 2; i++) for (let j = cj - 2; j <= cj + 2; j++) for (let k = ck - 2; k <= ck + 2; k++) {
        const l = cel.get(clave(i, j, k)); if (!l) continue;
        for (const f of l) {
          const a = T[3 * f], b = T[3 * f + 1], cc = T[3 * f + 2], sa = sd(a), sb = sd(b), sc = sd(cc), pts = [];
          for (const [p1, s1, p2, s2] of [[a, sa, b, sb], [b, sb, cc, sc], [cc, sc, a, sa]]) if ((s1 > 0) !== (s2 > 0)) { const t = s1 / (s1 - s2); pts.push([P[3 * p1] + t * (P[3 * p2] - P[3 * p1]), P[3 * p1 + 1] + t * (P[3 * p2 + 1] - P[3 * p1 + 1]), P[3 * p1 + 2] + t * (P[3 * p2 + 2] - P[3 * p1 + 2])]); }
          if (pts.length !== 2) continue;
          const [A, B] = pts, ex = B[0] - A[0], ey = B[1] - A[1], ez = B[2] - A[2], l2 = ex * ex + ey * ey + ez * ez || 1e-30, t = Math.max(0, Math.min(1, ((x - A[0]) * ex + (y - A[1]) * ey + (z - A[2]) * ez) / l2));
          const px = A[0] + t * ex, py = A[1] + t * ey, pz = A[2] + t * ez, e = (px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2;
          if (e < dm) { dm = e; qx = px; qy = py; qz = pz; }
        }
      }
      if (dm < 9 * h * h) { VP[3 * v] = qx; VP[3 * v + 1] = qy; VP[3 * v + 2] = qz; unionMovidos++; continue; }
    }
    if (exterior[v] && fm >= 0 && d2 < 9 * h * h) { VP[3 * v] = bx; VP[3 * v + 1] = by; VP[3 * v + 2] = bz; }
  }
  if (globalThis.__dbgV) console.log('unión: vértices', union.size, 'llevados a la línea', unionMovidos);
  // Si al pegar un punto a la superficie original algún triángulo se dio la vuelta, esos puntos vuelven atrás.
  for (let it = 0; it < 4; it++) {
    let vueltos = 0;
    for (let g = 0; g < G; g++) { const t = tris[g];
      for (let f = 0; f < t.length / 3; f++) {
        const a = t[3 * f], b = t[3 * f + 1], c = t[3 * f + 2];
        const nA = normalDe(antes, a, b, c), nB = normalDe(VP, a, b, c);
        if (nA[0] * nB[0] + nA[1] * nB[1] + nA[2] * nB[2] < 0) for (const v of [a, b, c]) if (!union.has(v) && (VP[3 * v] !== antes[3 * v] || VP[3 * v + 1] !== antes[3 * v + 1] || VP[3 * v + 2] !== antes[3 * v + 2])) { VP[3 * v] = antes[3 * v]; VP[3 * v + 1] = antes[3 * v + 1]; VP[3 * v + 2] = antes[3 * v + 2]; vueltos++; }
      } }
    if (!vueltos) break;
  }
  // ---------- 6) piezas ----------
  const dominante = new Int32Array(G).fill(-1); { const c = Array.from({ length: G }, () => new Map()); for (let f = 0; f < nf; f++) { const m = c[grupo[f]]; m.set(col[f], (m.get(col[f]) || 0) + 1); } c.forEach((m, g) => { let b = -1, n = -1; for (const [x, y] of m) if (y > n) { n = y; b = x; } dominante[g] = b; }); }
  const salida = [];
  for (let g = 0; g < G; g++) {
    const t = tris[g]; if (!t.length) continue;
    const mapa = new Int32Array(nVox).fill(-1), lista = [];
    const tri = Uint32Array.from(t, v => { if (mapa[v] < 0) { mapa[v] = lista.length; lista.push(v); } return mapa[v]; });
    const pos = new Float32Array(lista.length * 3); lista.forEach((v, i) => { pos[3 * i] = VP[3 * v]; pos[3 * i + 1] = VP[3 * v + 1]; pos[3 * i + 2] = VP[3 * v + 2]; });
    const color = new Int16Array(t.length / 3);
    for (let f = 0; f < color.length; f++) { const c0 = cerca[t[3 * f]]; color[f] = fuera[g][f] && c0 >= 0 ? col[c0] : dominante[g]; }
    let m = { pos, tri }, color2 = color;
    // Holgura entre la llave y su hueco: la LLAVE se adelgaza (paredes hacia dentro y la punta un poco más
    // corta). Así los triángulos de alrededor solo se estiran y ninguno se da la vuelta. Si en la llave hay
    // triángulos más grandes que la holgura junto al borde, antes se cortan en otros más pequeños.
    for (const L of hechas) {
      if (!L.conLlave || L.porManifold || L.g !== g || !(holgura > 0)) continue;
      const { c, u, w, n, ins, D } = L.geo, tol = h * .5;
      let areaP = 0; for (let i = 0, j = ins.length - 2; i < ins.length; j = i, i += 2) areaP += ins[j] * ins[i + 1] - ins[i] * ins[j + 1];
      const sgn = areaP > 0 ? 1 : -1, nv = ins.length / 2, tr = 1e-5 * Math.max(...ins.map(Math.abs), 1e-9);
      const normalSeg = i => { const ax = ins[2 * i], ay = ins[2 * i + 1], bx = ins[2 * ((i + 1) % nv)], by = ins[2 * ((i + 1) % nv) + 1], l = Math.hypot(bx - ax, by - ay) || 1e-30; return [sgn * (by - ay) / l, -sgn * (bx - ax) / l]; };
      const vNorm = Array.from({ length: nv }, (_, i) => { const a = normalSeg((i - 1 + nv) % nv), b = normalSeg(i), l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1e-30; return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; });
      // punto más cercano del borde de la llave, distancia con signo (+ fuera) y dirección hacia fuera
      const borde = (x, y) => {
        let mejor = Infinity, si = 0, st = 0;
        for (let i = 0; i < nv; i++) { const ax = ins[2 * i], ay = ins[2 * i + 1], ex = ins[2 * ((i + 1) % nv)] - ax, ey = ins[2 * ((i + 1) % nv) + 1] - ay, l2 = ex * ex + ey * ey || 1e-30, t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / l2)), d = Math.hypot(x - ax - t * ex, y - ay - t * ey); if (d < mejor) { mejor = d; si = i; st = t; } }
        // dirección hacia fuera que cambia suave a lo largo del borde (normales de los vértices interpoladas)
        const fuera = !dentroPoligono(ins, x, y), v0 = vNorm[si], v1 = vNorm[(si + 1) % nv];
        let dx2 = (1 - st) * v0[0] + st * v1[0], dy2 = (1 - st) * v0[1] + st * v1[1]; const ld = Math.hypot(dx2, dy2) || 1e-30;
        const dir = [dx2 / ld, dy2 / ld];
        return { d: fuera ? mejor : -mejor, dir };
      };
      const loc = (P, i) => { const dx = P[3 * i] - c[0], dy = P[3 * i + 1] - c[1], dz = P[3 * i + 2] - c[2]; return [dx * u[0] + dy * u[1] + dz * u[2], dx * w[0] + dy * w[1] + dz * w[2], dx * n[0] + dy * n[1] + dz * n[2]]; };
      const cerca = i => { const [a, b, hh] = loc(m.pos, i); return Math.abs(hh + D) < tol && borde(a, b).d > -(2 * holgura + h); };
      const sub = partirTriangulos(m.pos, m.tri, f => cerca(m.tri[3 * f]) || cerca(m.tri[3 * f + 1]) || cerca(m.tri[3 * f + 2]), holgura / 2, 12);
      color2 = Int16Array.from(sub.padre, f => color2[f]); m = { pos: sub.pos, tri: sub.tri };
      const Pm = m.pos, P0 = globalThis.__dbgV ? Pm.slice() : null, info = globalThis.__dbgV ? new Map() : null;
      for (let i = 0; i < Pm.length / 3; i++) {
        const [a, b, hh] = loc(Pm, i), { d, dir } = borde(a, b);
        let lado = 0, abajo = 0;
        const fondo = Math.abs(hh + D) < tol && d <= .5 * h, pared = !fondo && Math.abs(d) <= .5 * h && hh <= tol && hh >= -D - tol;
        if (pared) lado = -holgura;      // pared de la llave: hacia dentro
        else if (fondo && d > -2 * holgura) lado = d >= 0 ? -holgura : -holgura - d / 2; // borde de la punta: hacia dentro, suave
        if (fondo) abajo = -holgura;     // punta de la llave: un poco más corta
        const hombro = false;
        if (info) info.set(i, [+d.toFixed(5), +hh.toFixed(5), +lado.toFixed(4), pared ? 'P' : hombro ? 'H' : fondo ? 'F' : '-']);
        if (!lado && !abajo) continue;
        const dx = dir[0] * u[0] + dir[1] * w[0], dy = dir[0] * u[1] + dir[1] * w[1], dz = dir[0] * u[2] + dir[1] * w[2];
        Pm[3 * i] += lado * dx - abajo * n[0]; Pm[3 * i + 1] += lado * dy - abajo * n[1]; Pm[3 * i + 2] += lado * dz - abajo * n[2];
      }
      if (P0) { let malas = 0; const ej = []; for (let f = 0; f < m.tri.length / 3; f++) { const a = m.tri[3 * f], b = m.tri[3 * f + 1], cc = m.tri[3 * f + 2]; const n0 = normalDe(P0, a, b, cc), n1 = normalDe(Pm, a, b, cc); if (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < 0 && Math.hypot(...n0) > 1e-3 * h * h) { malas++; if (ej.length < 3) ej.push([a, b, cc].map(v => { const p0 = loc(P0, v), p1 = loc(Pm, v); return [...(info.get(v) || ['sin']), 'antes', p0.map(x => +x.toFixed(4)), 'después', p1.map(x => +x.toFixed(4))]; })); } } console.log('holgura: triángulos dados la vuelta', malas); for (const e of ej) console.log(JSON.stringify(e)); }
    }
    const comp = componentes(m, topologia(m));
    if (comp.n === 1) salida.push({ grupo: g, malla: m, color: color2 });
    else {
      const gr = Array.from({ length: comp.n }, () => []); for (let f = 0; f < comp.id.length; f++) gr[comp.id[f]].push(f);
      for (const caras of gr) { const mm = extraer(m.pos, m.tri, caras); if (caras.length < 400 && analizar(mm).volumen <= 0) continue; /* superficie de un huequito interior */ salida.push({ grupo: g, malla: mm, color: Int16Array.from(caras, f => color2[f]) }); }
    }
  }
  // ---------- 7) llaves exactas con Manifold ----------
  for (const L of hechas) {
    if (!L.porManifold) continue;
    try {
      const { c, u, w, n, ins, D } = L.geo;
      let cx = 0, cy = 0; for (let i = 0; i < ins.length; i += 2) { cx += ins[i]; cy += ins[i + 1]; } cx /= ins.length / 2; cy /= ins.length / 2;
      const punto = hh => [c[0] + cx * u[0] + cy * w[0] + hh * n[0], c[1] + cx * u[1] + cy * w[1] + hh * n[1], c[2] + cx * u[2] + cy * w[2] + hh * n[2]];
      const elegir = (grp, p) => { let mejor = null, vol = -1; for (const q of salida) { if (q.grupo !== grp) continue; const P = q.malla.pos; let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { const kk = i % 3; if (P[i] < mn[kk]) mn[kk] = P[i]; if (P[i] > mx[kk]) mx[kk] = P[i]; } if (p.every((x, kk) => x >= mn[kk] && x <= mx[kk])) { const v = (mx[0] - mn[0]) * (mx[1] - mn[1]) * (mx[2] - mn[2]); if (v > vol) { vol = v; mejor = q; } } } return mejor; };
      const pG = elegir(L.g, punto(h)), pO = elegir(L.otro, punto(-D / 2)); if (!pG || !pO) continue;
      const domina = col2 => { const m = new Map(); for (const x of col2) m.set(x, (m.get(x) || 0) + 1); let b = 0, nn = -1; for (const [x, y] of m) if (y > nn) { nn = y; b = x; } return b; };
      // llave: el contorno metido «holgura» hacia dentro, desde un poco dentro de su pieza hasta D − holgura
      let llave = ins;
      if (holgura > 0 && C2) { const E = 1e6 / Math.max(L.geo.D, 1e-9), p0 = new C2.Path64(); for (let i = 0; i < ins.length; i += 2) p0.push(new C2.Point64(Math.round(ins[i] * E), Math.round(ins[i + 1] * E))); const ps = new C2.Paths64(); ps.push(p0); const r2 = C2.Clipper.InflatePaths(ps, -holgura * E, C2.JoinType.Round, C2.EndType.Polygon); let mejorP = null, mA = 0; for (const q of r2) { const A = Math.abs(C2.Clipper.area(q)); if (A > mA) { mA = A; mejorP = q; } } if (mejorP) { llave = []; for (const q of mejorP) llave.push(Number(q.x) / E, Number(q.y) / E); } }
      else if (holgura > 0) { llave = []; for (let i = 0; i < ins.length; i += 2) { const dx = ins[i] - cx, dy = ins[i + 1] - cy, l = Math.hypot(dx, dy) || 1; llave.push(cx + dx * (l - holgura) / l, cy + dy * (l - holgura) / l); } }
      const K = NM.prisma(llave, c, u, w, n, -(D - holgura), 2 * h), S = NM.prisma(ins, c, u, w, n, -D, 2 * h);
      const nuevoG = NM.operarConColor(pG.malla, pG.color, K, domina(pG.color), 'union');
      const nuevoO = NM.operarConColor(pO.malla, pO.color, S, domina(pO.color), 'resta');
      K.delete(); S.delete();
      if (analizar({ pos: nuevoG.pos, tri: nuevoG.tri }).cerrada && analizar({ pos: nuevoO.pos, tri: nuevoO.tri }).cerrada) {
        pG.malla = { pos: nuevoG.pos, tri: nuevoG.tri }; pG.color = nuevoG.color; pO.malla = { pos: nuevoO.pos, tri: nuevoO.tri }; pO.color = nuevoO.color;
      }
    } catch (e) { if (globalThis.__dbgV) console.log('llave con Manifold falló', e.message); }
  }
  return { piezas: salida, h, celdas: [nx, ny, nz] };
}

// Distancia² del punto al triángulo f; deja el punto más cercano en out (Ericson, «Real-Time Collision Detection»).
function masCercano(P, T, f, px, py, pz, out) {
  const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
  const ax = P[a], ay = P[a + 1], az = P[a + 2];
  const abx = P[b] - ax, aby = P[b + 1] - ay, abz = P[b + 2] - az, acx = P[c] - ax, acy = P[c + 1] - ay, acz = P[c + 2] - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let x, y, z;
  if (d1 <= 0 && d2 <= 0) { x = ax; y = ay; z = az; }
  else {
    const bpx = px - P[b], bpy = py - P[b + 1], bpz = pz - P[b + 2], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) { x = P[b]; y = P[b + 1]; z = P[b + 2]; }
    else {
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); x = ax + v * abx; y = ay + v * aby; z = az + v * abz; }
      else {
        const cpx = px - P[c], cpy = py - P[c + 1], cpz = pz - P[c + 2], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) { x = P[c]; y = P[c + 1]; z = P[c + 2]; }
        else {
          const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); x = ax + w * acx; y = ay + w * acy; z = az + w * acz; }
          else {
            const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); x = P[b] + w * (P[c] - P[b]); y = P[b + 1] + w * (P[c + 1] - P[b + 1]); z = P[b + 2] + w * (P[c + 2] - P[b + 2]); }
            else { const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; x = ax + abx * v + acx * w; y = ay + aby * v + acy * w; z = az + abz * v + acz * w; }
          }
        }
      }
    }
  }
  out[0] = x; out[1] = y; out[2] = z;
  return (x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2;
}

// ---------- llave ----------
// k: {g, otro (grupos 0..), c, u, w, n (n apunta hacia la pieza g), ext: [x,y,...] borde proyectado,
//     ins: polígono de la llave (ya metido «pared» hacia dentro) o null, pared, hmax}
const dentroPoligono = (pol, x, y) => { let d = false; for (let i = 0, j = pol.length - 2; i < pol.length; j = i, i += 2) { const xi = pol[i], yi = pol[i + 1], xj = pol[j], yj = pol[j + 1]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) d = !d; } return d; };
function cercaBorde(pol, x, y) { // punto más cercano del borde del polígono y su distancia
  let mejor = Infinity, bx = 0, by = 0;
  for (let i = 0, j = pol.length - 2; i < pol.length; j = i, i += 2) {
    const ax = pol[j], ay = pol[j + 1], ex = pol[i] - ax, ey = pol[i + 1] - ay, l2 = ex * ex + ey * ey || 1e-30;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / l2)), px = ax + t * ex, py = ay + t * ey, d = Math.hypot(x - px, y - py);
    if (d < mejor) { mejor = d; bx = px; by = py; }
  }
  return [mejor, bx, by];
}
function aplicarLlave(kIn, { lab, o, h, nx, ny, nz, NXY, C2, conManifold }) {
  // Lado de cada pieza según los cubitos ya repartidos: la pieza g tiene que quedar del lado +n.
  let k = kIn;
  {
    const { c, u, w, n } = kIn, G1 = kIn.g + 1, O1 = kIn.otro + 1, R = Math.max(...Array.from({ length: kIn.ext.length / 2 }, (_, i) => Math.hypot(kIn.ext[2 * i], kIn.ext[2 * i + 1]))), alto = .5 * kIn.tam;
    let s = 0;
    for (let t = 0; t < 4000; t++) {
      const r = R * Math.sqrt(Math.random()), an = 2 * Math.PI * Math.random(), hh = (Math.random() * 2 - 1) * alto, a = r * Math.cos(an), b = r * Math.sin(an);
      const x = c[0] + a * u[0] + b * w[0] + hh * n[0], y = c[1] + a * u[1] + b * w[1] + hh * n[1], z = c[2] + a * u[2] + b * w[2] + hh * n[2];
      const i = Math.floor((x - o[0]) / h), j = Math.floor((y - o[1]) / h), q = Math.floor((z - o[2]) / h); if (i < 0 || j < 0 || q < 0 || i >= nx || j >= ny || q >= nz) continue;
      const y2 = lab[i + nx * j + NXY * q]; if (y2 === G1) s += Math.sign(hh); else if (y2 === O1) s -= Math.sign(hh);
    }
    if (s < 0) { const ext2 = []; for (let i = 0; i < kIn.ext.length; i += 2) ext2.push(kIn.ext[i + 1], kIn.ext[i]); k = { ...kIn, n: n.map(x => -x), u: w, w: u, ext: ext2 }; }
  }
  const { c, u, w, n, ext } = k, G1 = k.g + 1, O1 = k.otro + 1, margen = Math.max(3 * h, 2 * k.pared, .08 * k.tam);
  const loc = (x, y, z) => { const dx = x - c[0], dy = y - c[1], dz = z - c[2]; return [dx * u[0] + dy * u[1] + dz * u[2], dx * w[0] + dy * w[1] + dz * w[2], dx * n[0] + dy * n[1] + dz * n[2]]; };
  const mundo = (a, b, hh) => [c[0] + a * u[0] + b * w[0] + hh * n[0], c[1] + a * u[1] + b * w[1] + hh * n[1], c[2] + a * u[2] + b * w[2] + hh * n[2]];
  const solido = (x, y, z) => { const i = Math.floor((x - o[0]) / h), j = Math.floor((y - o[1]) / h), kk = Math.floor((z - o[2]) / h); if (i < 0 || j < 0 || kk < 0 || i >= nx || j >= ny || kk >= nz) return false; return lab[i + nx * j + NXY * kk] !== 0; };
  // Profundidad de la llave: hasta donde todo lo que hay debajo de la llave (más la pared) siga siendo macizo,
  // y nunca más de la mitad del grueso de la figura en ese sitio.
  // Forma de la llave: un círculo, el más grande que cabe en el corte real del modelo (justo al otro lado
  // del plano), dejando la pared mínima alrededor. No copia el borde pintado (puede ser muy irregular).
  let D = 0, ins = null, radioLl = 0, ca = 0, cb = 0;
  {
    let mnx = Infinity, mny = Infinity, mxx = -Infinity, mxy = -Infinity; for (let i = 0; i < ext.length; i += 2) { mnx = Math.min(mnx, ext[i]); mxx = Math.max(mxx, ext[i]); mny = Math.min(mny, ext[i + 1]); mxy = Math.max(mxy, ext[i + 1]); }
    const paso = Math.max(h / 2, Math.max(mxx - mnx, mxy - mny) / 120), W = Math.ceil((mxx - mnx) / paso) + 3, H = Math.ceil((mxy - mny) / paso) + 3;
    const dist = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = mnx + (x - 1) * paso, b = mny + (y - 1) * paso; dist[x + W * y] = dentroPoligono(ext, a, b) && solido(...mundo(a, b, -h)) ? 1e9 : 0; }
    // distancia al borde del corte (dos pasadas, aproximada)
    const pasada = (orden) => { for (const y of orden(H)) for (const x of orden(W)) { const i = x + W * y; if (!dist[i]) continue; let m = dist[i]; for (const [dx, dy, c] of [[-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1], [-1, -1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [1, 1, 1.414]]) { const xx = x + dx, yy = y + dy; const v = xx < 0 || yy < 0 || xx >= W || yy >= H ? 0 : dist[xx + W * yy]; if (v + c < m) m = v + c; } dist[i] = m; } };
    const sube = n => Array.from({ length: n }, (_, i) => i), baja = n => Array.from({ length: n }, (_, i) => n - 1 - i);
    for (let r = 0; r < 3; r++) { pasada(sube); pasada(baja); }
    let mi = -1, md = 0; for (let i = 0; i < dist.length; i++) if (dist[i] > md && dist[i] < 1e8) { md = dist[i]; mi = i; }
    const radio = md * paso - k.pared;
    const accesorio = !!k.accesorio; // objeto puesto encima de otra pieza (lo decide llavesPara)
    if (accesorio && mi >= 0 && radio >= Math.max(k.pared, 2 * h)) {
      ca = mnx + (mi % W - 1) * paso; cb = mny + (Math.floor(mi / W) - 1) * paso; radioLl = radio;
      ins = []; for (let t = 0; t < 32; t++) { const an = 2 * Math.PI * t / 32; ins.push(ca + radio * Math.cos(an), cb + radio * Math.sin(an)); }
      // Con Clipper2: la llave toma la forma del objeto (su contorno metido «pared» hacia dentro), si cabe.
      if (C2) try {
        const E = 1e6 / Math.max(k.tam, 1e-9), p0 = new C2.Path64(); for (let i = 0; i < ext.length; i += 2) p0.push(new C2.Point64(Math.round(ext[i] * E), Math.round(ext[i + 1] * E)));
        const ps = new C2.Paths64(); ps.push(p0);
        const limpio = C2.Clipper.Union(ps, undefined, C2.FillRule.NonZero);
        // se va metiendo el contorno hacia dentro hasta que la llave entera cae en el corte macizo del modelo
        for (let delta = k.pared + h, intento = 0; intento < 12; intento++, delta *= 1.3) {
          // (meter de más y volver a sacar con esquinas redondas: quita los dientes pequeños del contorno)
          const suave = Math.max(2 * h, k.pared);
          const dentro = C2.Clipper.InflatePaths(C2.Clipper.InflatePaths(limpio, -(delta + suave) * E, C2.JoinType.Round, C2.EndType.Polygon), suave * E, C2.JoinType.Round, C2.EndType.Polygon);
          let mejorP = null, mejorA = 0; for (const q of dentro) { const A = Math.abs(C2.Clipper.area(q)); if (A > mejorA) { mejorA = A; mejorP = q; } }
          if (!mejorP || mejorA / E / E < Math.PI * radio * radio * 1.3) break; // ya no mejora al círculo
          const simple = C2.Clipper.simplifyPath(mejorP, h * .25 * E, true), pol = [];
          for (const q of simple) pol.push(Number(q.x) / E, Number(q.y) / E);
          let ok = pol.length >= 6;
          for (let i = 0; i < pol.length && ok; i += 2) { const j = (i + 2) % pol.length; for (const t of [0, .25, .5, .75]) { const x = pol[i] + t * (pol[j] - pol[i]), y = pol[i + 1] + t * (pol[j + 1] - pol[i + 1]); if (!solido(...mundo(x, y, -h)) || !solido(...mundo(x, y, -h - k.pared))) { ok = false; break; } } }
          if (globalThis.__dbgV) console.log('llave con forma', intento, ok, pol.length / 2, 'puntos, área', (mejorA / E / E).toFixed(4), 'círculo', (Math.PI * radio * radio).toFixed(4));
          if (ok) { ins = pol; break; }
        }
      } catch (e) { if (globalThis.__dbgV) console.log('clipper error', e.message); }
    }
  }
  if (ins) {
    let mnx = Infinity, mny = Infinity, mxx = -Infinity, mxy = -Infinity; for (let i = 0; i < ins.length; i += 2) { mnx = Math.min(mnx, ins[i]); mxx = Math.max(mxx, ins[i]); mny = Math.min(mny, ins[i + 1]); mxy = Math.max(mxy, ins[i + 1]); }
    const muestras = [], paso = Math.max(h, Math.max(mxx - mnx, mxy - mny) / 16);
    for (let a = mnx; a <= mxx; a += paso) for (let b = mny; b <= mxy; b += paso) if (dentroPoligono(ins, a, b)) muestras.push(a, b);
    for (let i = 0; i < ins.length; i += 2) muestras.push(ins[i], ins[i + 1]);
    // grueso en el centro
    let cx = 0, cy = 0, nm = muestras.length / 2; for (let i = 0; i < muestras.length; i += 2) { cx += muestras[i]; cy += muestras[i + 1]; } cx /= nm; cy /= nm;
    let grueso = 0; while (grueso < 4 * k.tam && solido(...mundo(cx, cy, -grueso - h / 2))) grueso += h / 2;
    const lim = Math.min(.5 * grueso, 1.5 * k.tam, 3 * radioLl); // como mucho 1,5 veces el diámetro de la llave
    for (D = h; D <= lim; D += h / 2) {
      let ok = true;
      for (let i = 0; i < muestras.length && ok; i += 2) if (!solido(...mundo(muestras[i], muestras[i + 1], -D - k.pared))) ok = false;
      if (!ok) break;
    }
    D -= h / 2;
    if (D < 2 * k.pared || D < 2 * h) { ins = null; D = 0; }
  }
  // Con Manifold la llave se hace después, exacta (aquí solo el corte plano); sin Manifold se talla con los cubitos.
  const tallar = conManifold ? null : ins;
  // Caja de la zona (en vóxeles)
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  const alto = margen, bajo = -(D + margen), dil = 2 * h; // solo una franja alrededor del corte
  for (let i = 0; i < ext.length; i += 2) for (const hh of [alto, -1.5 * k.tam]) { const p = mundo(ext[i], ext[i + 1], hh); for (let q = 0; q < 3; q++) { mn[q] = Math.min(mn[q], p[q] - dil); mx[q] = Math.max(mx[q], p[q] + dil); } }
  for (const sa of [-1, 1]) for (const sb of [-1, 1]) for (const hh of [alto, -1.5 * k.tam]) { const p = mundo(sa * 1.5 * k.tam, sb * 1.5 * k.tam, hh); for (let q = 0; q < 3; q++) { mn[q] = Math.min(mn[q], p[q]); mx[q] = Math.max(mx[q], p[q]); } }
  const i0 = Math.max(1, Math.floor((mn[0] - o[0]) / h)), i1 = Math.min(nx - 2, Math.ceil((mx[0] - o[0]) / h));
  const j0 = Math.max(1, Math.floor((mn[1] - o[1]) / h)), j1 = Math.min(ny - 2, Math.ceil((mx[1] - o[1]) / h));
  const k0 = Math.max(1, Math.floor((mn[2] - o[2]) / h)), k1 = Math.min(nz - 2, Math.ceil((mx[2] - o[2]) / h));
  // Al otro lado del plano, lo que quede de esta pieza cerca del borde (por ejemplo el pie metido dentro del zapato) pasa a la otra.
  const hondo = -1.5 * k.tam, ancho = 1.5 * k.tam, enColumna = (a, b) => a * a + b * b <= ancho * ancho || dentroPoligono(ext, a, b);
  const enZona = (a, b, hh) => hh <= alto && hh >= bajo && (dentroPoligono(ext, a, b) || cercaBorde(ext, a, b)[0] <= dil);
  let cambiados = 0; const forzados = [];
  for (let kk = k0; kk <= k1; kk++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const v = i + nx * j + NXY * kk, y = lab[v]; if (y !== G1 && y !== O1) continue;
    const [a, b, hh] = loc(o[0] + (i + .5) * h, o[1] + (j + .5) * h, o[2] + (kk + .5) * h);
    if (hh < bajo && hh >= hondo && y === G1 && enColumna(a, b)) { lab[v] = O1; cambiados++; continue; } // más abajo: todo lo de esta pieza pasa a la otra
    if (!enZona(a, b, hh)) continue;
    const nuevo = hh > 0 || (tallar && hh >= -D && dentroPoligono(tallar, a, b)) ? G1 : O1;
    if (nuevo !== y) { lab[v] = nuevo; cambiados++; }
    if (nuevo === G1) forzados.push(v);
  }
  // Para pegar los vértices de la tapa a las caras planas.
  const pegar = (x, y, z) => {
    const [a, b, hh] = loc(x, y, z); if (!enZona(a, b, hh)) return null;
    let mejor = Infinity, r = null;
    const ins = tallar, dentro = ins && dentroPoligono(ins, a, b);
    let tipo = 0; // 0 hombro, 1 pared, 2 fondo
    if (!dentro) { mejor = Math.abs(hh); r = mundo(a, b, 0); }                                    // hombro (el plano del borde)
    if (ins && hh <= h && hh >= -D - h) { const [d, bx, by] = cercaBorde(ins, a, b); if (d < mejor) { mejor = d; r = mundo(bx, by, Math.min(0, Math.max(-D, hh))); tipo = 1; } } // paredes
    if (dentro && Math.abs(hh + D) < mejor) { mejor = Math.abs(hh + D); r = mundo(a, b, -D); tipo = 2; }     // fondo
    if (mejor > 3 * h) return null;
    // Holgura: el hueco de la otra pieza se agranda un poco (paredes hacia fuera, fondo más hondo).
    let mover = null;
    if (ins && tipo) {
      const [qa, qb, qh] = loc(r[0], r[1], r[2]), ra = qa - ca, rb = qb - cb, lr = Math.hypot(ra, rb) || 1, mv = [0, 0, 0];
      if (tipo === 1 || Math.abs(lr - radioLl) < h) for (let q = 0; q < 3; q++) mv[q] += (ra * u[q] + rb * w[q]) / lr;
      if (tipo === 2 || Math.abs(qh + D) < h) for (let q = 0; q < 3; q++) mv[q] -= n[q];
      mover = mv;
    }
    return { p: r, mover };
  };
  return { g: k.g, otro: k.otro, D, conLlave: !!ins, porManifold: !!ins && conManifold, cambiados, pegar, forzados, geo: { c, u, w, n, ins, D } };
}

function normalDe(P, a, b, c) {
  const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2], vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2];
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
}
