// Reglas aprendidas de cómo corta Tencent (Hunyuan3D-Part), para aplicarlas a los colores pintados antes
// de separar y para revisar las piezas después.
//   unirDetalles: los detalles pequeños (estetoscopio, solapas finas, motas) se unen a su vecino grande;
//                 los ojos (parche compacto rodeado) y las bandas gruesas (calcetín, cuello en V) se quedan.
//   ajustarBordes: cada borde entre dos colores se lleva al surco (pliegue cóncavo) más cercano, a pocos mm,
//                  con un corte mínimo en una banda alrededor del borde pintado.
//   revisarMontaje: dirección de salida de cada pieza frente a sus vecinas, para avisar de las que se traban.
import { topologia } from './nucleo-malla.js?v=2.12';

const areaCara = (P, T, f) => { const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2]; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2]; return Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2; };
const largoArista = (P, T, h) => { const f = (h / 3) | 0, a = 3 * T[h], b = 3 * T[3 * f + ((h % 3) + 1) % 3]; return Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]); };

// Regiones de color (componentes conexas de un mismo color) con sus rasgos.
export function regionesDeColor(m, lab, G = topologia(m).gemela) {
  const P = m.pos, T = m.tri, nf = T.length / 3, reg = new Int32Array(nf).fill(-1), regiones = [];
  const pila = [];
  for (let s = 0; s < nf; s++) {
    if (reg[s] >= 0) continue;
    const id = regiones.length, L = lab[s], caras = []; reg[s] = id; pila.push(s);
    while (pila.length) { const f = pila.pop(); caras.push(f); for (let j = 0; j < 3; j++) { const g = G[3 * f + j]; if (g < 0) continue; const q = (g / 3) | 0; if (reg[q] < 0 && lab[q] === L) { reg[q] = id; pila.push(q); } } }
    regiones.push({ id, etiqueta: L, caras });
  }
  for (const R of regiones) {
    let area = 0; const c = [0, 0, 0], borde = new Map(); let bordeTot = 0;
    for (const f of R.caras) {
      const a = areaCara(P, T, f); area += a;
      for (let k = 0; k < 3; k++) c[k] += a * (P[3 * T[3 * f] + k] + P[3 * T[3 * f + 1] + k] + P[3 * T[3 * f + 2] + k]) / 3;
      for (let j = 0; j < 3; j++) { const g = G[3 * f + j]; if (g < 0) continue; const q = (g / 3) | 0; if (reg[q] === R.id) continue; const l = largoArista(P, T, 3 * f + j); bordeTot += l; const v = reg[q]; borde.set(v, (borde.get(v) || 0) + l); }
    }
    for (let k = 0; k < 3; k++) c[k] /= area || 1;
    // Forma: varianzas principales de la región (alargada = tubo; compacta = ojo).
    const C = [0, 0, 0, 0, 0, 0];
    for (const f of R.caras) { const a = areaCara(P, T, f); const d = [0, 1, 2].map(k => (P[3 * T[3 * f] + k] + P[3 * T[3 * f + 1] + k] + P[3 * T[3 * f + 2] + k]) / 3 - c[k]); C[0] += a * d[0] * d[0]; C[1] += a * d[1] * d[1]; C[2] += a * d[2] * d[2]; C[3] += a * d[0] * d[1]; C[4] += a * d[0] * d[2]; C[5] += a * d[1] * d[2]; }
    for (let k = 0; k < 6; k++) C[k] /= area || 1;
    const ev = autovalores(C);
    R.area = area; R.centro = c; R.bordeTot = bordeTot; R.borde = borde; R.var = ev;
    R.largo = Math.sqrt(12 * Math.max(ev[0], 0)); R.ancho = area / (R.largo || 1); R.elong = Math.sqrt(Math.max(ev[0], 1e-12) / Math.max(ev[1], 1e-12));
  }
  return { reg, regiones };
}

function autovalores(C) { // matriz simétrica 3x3 (xx,yy,zz,xy,xz,yz): valores propios de mayor a menor
  const [a, d, f, b, c, e] = C, p1 = b * b + c * c + e * e;
  if (p1 < 1e-30) return [a, d, f].sort((x, y) => y - x);
  const q = (a + d + f) / 3, p2 = (a - q) ** 2 + (d - q) ** 2 + (f - q) ** 2 + 2 * p1, p = Math.sqrt(p2 / 6);
  const B = [(a - q) / p, (d - q) / p, (f - q) / p, b / p, c / p, e / p];
  const r = (B[0] * (B[1] * B[2] - B[5] * B[5]) - B[3] * (B[3] * B[2] - B[5] * B[4]) + B[4] * (B[3] * B[5] - B[1] * B[4])) / 2;
  const phi = r <= -1 ? Math.PI / 3 : r >= 1 ? 0 : Math.acos(r) / 3;
  const e1 = q + 2 * p * Math.cos(phi), e3 = q + 2 * p * Math.cos(phi + 2 * Math.PI / 3), e2 = 3 * q - e1 - e3;
  return [e1, e2, e3];
}

// Decide qué detalles se unen a su vecino. lab: etiqueta por cara (se devuelve una copia cambiada).
// grosorDe(f) opcional: grosor de la figura hacia dentro desde la cara f (para no separar solapas finas).
export function unirDetalles(m, lab, { G = topologia(m).gemela, grosorDe = null, areaMax = 250, mota = 5 } = {}) {
  // 1. Motas (manchitas de pintura) al color que las rodea, antes de medir nada.
  let et = lab.slice();
  { const { regiones } = regionesDeColor(m, et, G);
    for (const R of regiones) { if (R.area >= mota || !R.borde.size) continue; let host = -1, hb = 0; for (const [v, l] of R.borde) if (l > hb) { hb = l; host = v; } const L = regiones[host].etiqueta; for (const f of R.caras) et[f] = L; } }
  const { regiones } = regionesDeColor(m, et, G);
  const destino = new Map(), uniones = [];
  for (const R of regiones) {
    if (!R.borde.size) continue; // una parte suelta entera: no tiene con quién unirse
    // borde por color vecino (sumando sus regiones) y la región vecina más grande de cada color
    const porColor = new Map();
    for (const [v, l] of R.borde) { const L = regiones[v].etiqueta; let x = porColor.get(L); if (!x) porColor.set(L, x = { l: 0, reg: v }); x.l += l; if (regiones[v].area > regiones[x.reg].area) x.reg = v; }
    let hb = 0; for (const x of porColor.values()) hb = Math.max(hb, x.l);
    // huésped: el vecino de más borde; si otro casi igual (≥60 %) es mucho más grande, ese (el estetoscopio va a la bata)
    let host = null; for (const x of porColor.values()) if (x.l >= .6 * hb && (!host || regiones[x.reg].area > regiones[host.reg].area)) host = x;
    const anchos = [...porColor.values()].filter(x => x.l >= .15 * R.bordeTot).length;
    let motivo = null;
    if (R.area >= areaMax) motivo = null;
    else if (R.elong > 4 && R.ancho < 6) motivo = 'tubo fino';
    else if (hb >= .95 * R.bordeTot && R.elong < 2 && R.area >= 120) motivo = null; // ojo, botón grande
    else if (anchos >= 2) {
      let p10 = Infinity;
      if (grosorDe) { const paso = Math.max(1, Math.floor(R.caras.length / 300)), g = []; for (let i = 0; i < R.caras.length; i += paso) g.push(grosorDe(R.caras[i])); g.sort((x, y) => x - y); p10 = g[Math.floor(g.length * .1)]; }
      motivo = p10 < .8 ? 'solapa fina' : null; // banda gruesa entre dos colores (calcetín, cuello): se queda
    } else motivo = 'detalle pequeño';
    if (motivo) destino.set(R.id, { host: host.reg, motivo, R });
  }
  // Sigue la cadena: si el vecino también se une a otro, va al final de la cadena.
  const final = id => { let x = id, n = 0; while (destino.has(x) && n++ < 50) x = destino.get(x).host; return x; };
  const nuevo = et.slice();
  for (const [id, { motivo, R }] of destino) {
    const L = regiones[final(id)].etiqueta; if (L === R.etiqueta) continue;
    for (const f of R.caras) nuevo[f] = L;
    uniones.push({ de: R.etiqueta, a: L, area: Math.round(R.area), motivo });
  }
  return { etiquetas: nuevo, uniones };
}

// ---------- Bordes al surco: corte mínimo (Dinic) en una banda alrededor de cada borde entre dos colores ----------
export function flujoMaximo(n, aristas, s, t) {
  // aristas: [u, v, cap, capRev] → grafo residual
  const m2 = aristas.length / 4, cabeza = new Int32Array(n).fill(-1), sig = new Int32Array(2 * m2), destino = new Int32Array(2 * m2), cap = new Float64Array(2 * m2);
  for (let i = 0; i < m2; i++) {
    const u = aristas[4 * i], v = aristas[4 * i + 1];
    destino[2 * i] = v; cap[2 * i] = aristas[4 * i + 2]; sig[2 * i] = cabeza[u]; cabeza[u] = 2 * i;
    destino[2 * i + 1] = u; cap[2 * i + 1] = aristas[4 * i + 3]; sig[2 * i + 1] = cabeza[v]; cabeza[v] = 2 * i + 1;
  }
  const nivel = new Int32Array(n), it = new Int32Array(n), cola = new Int32Array(n);
  const bfs = () => { nivel.fill(-1); nivel[s] = 0; let a = 0, b = 0; cola[b++] = s; while (a < b) { const u = cola[a++]; for (let e = cabeza[u]; e >= 0; e = sig[e]) if (cap[e] > 1e-12 && nivel[destino[e]] < 0) { nivel[destino[e]] = nivel[u] + 1; cola[b++] = destino[e]; } } return nivel[t] >= 0; };
  const pilaU = new Int32Array(n), pilaE = new Int32Array(n);
  const dfs = () => { // camino de aumento iterativo en el grafo de niveles
    let total = 0;
    for (;;) {
      let d = 0; pilaU[0] = s; let encontrado = false;
      while (d >= 0) {
        const u = pilaU[d];
        if (u === t) { encontrado = true; break; }
        let e = it[u]; for (; e >= 0; e = sig[e]) if (cap[e] > 1e-12 && nivel[destino[e]] === nivel[u] + 1) break;
        it[u] = e;
        if (e < 0) { nivel[u] = -1; d--; if (d >= 0) it[pilaU[d]] = sig[it[pilaU[d]]]; continue; }
        pilaE[d] = e; pilaU[++d] = destino[e];
      }
      if (!encontrado) return total;
      let f = Infinity; for (let i = 0; i < d; i++) f = Math.min(f, cap[pilaE[i]]);
      for (let i = 0; i < d; i++) { cap[pilaE[i]] -= f; cap[pilaE[i] ^ 1] += f; }
      total += f; if (!isFinite(f)) return total;
    }
  };
  let flujo = 0; while (bfs()) { for (let i = 0; i < n; i++) it[i] = cabeza[i]; flujo += dfs(); }
  // lado de la fuente: alcanzables en el residual
  bfs(); const ladoS = new Uint8Array(n); for (let i = 0; i < n; i++) ladoS[i] = nivel[i] >= 0 ? 1 : 0;
  return { flujo, ladoS };
}

export function ajustarBordes(m, lab, { G = topologia(m).gemela, banda = 6, lambda = .02, theta0 = 25, protegidas = null } = {}) {
  const P = m.pos, T = m.tri, nf = T.length / 3;
  const cen = new Float32Array(3 * nf), nor = new Float32Array(3 * nf), area = new Float32Array(nf);
  for (let f = 0; f < nf; f++) {
    const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l = Math.hypot(nx, ny, nz) || 1;
    nor[3 * f] = nx / l; nor[3 * f + 1] = ny / l; nor[3 * f + 2] = nz / l; area[f] = l / 2;
    for (let k = 0; k < 3; k++) cen[3 * f + k] = (P[a + k] + P[b + k] + P[c + k]) / 3;
  }
  // coste de cortar por la arista h: barato en los pliegues cóncavos
  const coste = h => {
    const f = (h / 3) | 0, g = (G[h] / 3) | 0, l = largoArista(P, T, h);
    const cosA = nor[3 * f] * nor[3 * g] + nor[3 * f + 1] * nor[3 * g + 1] + nor[3 * f + 2] * nor[3 * g + 2], ang = Math.acos(Math.max(-1, Math.min(1, cosA))) * 180 / Math.PI;
    const conc = (cen[3 * g] - cen[3 * f]) * nor[3 * f] + (cen[3 * g + 1] - cen[3 * f + 1]) * nor[3 * f + 1] + (cen[3 * g + 2] - cen[3 * f + 2]) * nor[3 * f + 2] > 0;
    return l * (conc ? Math.max(.02, Math.exp(-ang / theta0)) : 1);
  };
  // pares de colores con borde
  const pares = new Map();
  for (let h = 0; h < 3 * nf; h++) { const g = G[h]; if (g < 0) continue; const f = (h / 3) | 0, q = (g / 3) | 0, a = lab[f], b = lab[q]; if (a >= b) continue; const k = a + ',' + b; let l = pares.get(k); if (!l) pares.set(k, l = []); l.push(f, q); }
  const nuevo = lab.slice(); let movidas = 0; const dist = new Float32Array(nf).fill(Infinity), enBanda = new Int32Array(nf).fill(-1);
  for (const [k, sem] of pares) {
    const [a, b] = k.split(',').map(Number); if (protegidas && (protegidas.has(a) || protegidas.has(b))) continue;
    if (sem.length < 20) continue;
    // banda: caras de a o b a menos de «banda» mm (por la superficie) del borde
    const lista = [], cola = []; for (const f of sem) if (dist[f] === Infinity) { dist[f] = 0; cola.push(f); }
    // Dijkstra aproximado (cola FIFO con relajación; suficiente en distancias cortas)
    for (let i = 0; i < cola.length; i++) {
      const f = cola[i]; if (enBanda[f] < 0) { enBanda[f] = lista.length; lista.push(f); }
      for (let j = 0; j < 3; j++) { const g = G[3 * f + j]; if (g < 0) continue; const q = (g / 3) | 0; if (lab[q] !== a && lab[q] !== b) continue; const d = dist[f] + Math.hypot(cen[3 * q] - cen[3 * f], cen[3 * q + 1] - cen[3 * f + 1], cen[3 * q + 2] - cen[3 * f + 2]); if (d < dist[q] && d <= banda) { dist[q] = d; cola.push(q); } }
    }
    const n = lista.length + 2, S = n - 2, Tt = n - 1, ar = [];
    const INF = 1e12;
    for (let i = 0; i < lista.length; i++) {
      const f = lista[i], esA = lab[f] === a;
      // término de datos: cambiar de color cuesta poco (deja moverse hasta el surco cercano)
      if (esA) ar.push(S, i, lambda * area[f], 0); else ar.push(i, Tt, lambda * area[f], 0);
      for (let j = 0; j < 3; j++) {
        const h = 3 * f + j, g = G[h]; if (g < 0) continue; const q = (g / 3) | 0;
        if (enBanda[q] >= 0) { if (q > f) { const c = coste(h); ar.push(i, enBanda[q], c, c); } }
        else if (lab[q] === a) ar.push(S, i, INF, 0); // borde de la banda del lado de a: fijo en a
        else if (lab[q] === b) ar.push(i, Tt, INF, 0);
        // vecinos de otros colores: libres
      }
    }
    const { ladoS } = flujoMaximo(n, ar, S, Tt);
    for (let i = 0; i < lista.length; i++) { const f = lista[i], L = ladoS[i] ? a : b; if (nuevo[f] !== L) { nuevo[f] = L; movidas++; } }
    for (const f of lista) { dist[f] = Infinity; enBanda[f] = -1; }
  }
  return { etiquetas: nuevo, movidas };
}

// ---------- Montaje: ¿por dónde sale cada pieza de sus vecinas? ----------
// piezas: [{ etiqueta, malla:{pos,tri} }]. Se miran las caras de unión (las que tocan otra pieza a menos de
// «cerca» mm) y, para cada par, se busca una dirección en la que la pieza pequeña salga sin chocar.
// Con «ejes» (piezas con encaje: { i, j, dir }, la pieza i sale de j hacia dir) solo vale esa dirección.
export function revisarMontaje(piezas, { cerca = .8, direcciones = 400, ejes = [] } = {}) {
  const { contactos, vol } = contactosDe(piezas, cerca), dirs = []; const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < direcciones; i++) { const y = 1 - 2 * (i + .5) / direcciones, r = Math.sqrt(1 - y * y); dirs.push([Math.cos(ga * i) * r, y, Math.sin(ga * i) * r]); }
  const res = [];
  for (const [ck, L] of contactos) {
    const [k, j] = ck.split(',').map(Number); if (vol[k] > vol[j]) continue; // se mira la salida de la pequeña
    let tot = 0; for (let i = 3; i < L.length; i += 4) tot += L[i]; if (tot < 2) continue;
    const e = ejes.find(x => (x.i === k && x.j === j) || (x.i === j && x.j === k)), prueba = e ? [e.i === k ? e.dir : e.dir.map(x => -x)] : dirs;
    let mejor = Infinity, md = null;
    for (const d of prueba) { const c = estorbo(L, d); if (c < mejor) { mejor = c; md = d; } }
    res.push({ pieza: piezas[k].etiqueta, vecina: piezas[j].etiqueta, area: tot, choca: mejor / tot, direccion: md, encaje: !!e });
  }
  return res;
}
// mm² de la cara de unión que estorban al salir hacia d
function estorbo(L, d) { let mal = 0; for (let i = 0; i < L.length; i += 4) if (L[i] * d[0] + L[i + 1] * d[1] + L[i + 2] * d[2] > .17) mal += L[i + 3]; return mal; }
// ¿Puede salir la pieza i de la j hacia dir? Devuelve la parte de la unión que estorba (0 = sale limpia).
export function saleHacia({ contactos, vol }, i, j, dir) {
  const menor = vol[i] <= vol[j], L = contactos.get(menor ? i + ',' + j : j + ',' + i); if (!L) return 0;
  let tot = 0; for (let k = 3; k < L.length; k += 4) tot += L[k]; return estorbo(L, menor ? dir : dir.map(x => -x)) / (tot || 1);
}
export function contactosDe(piezas, cerca = .8) {
  // rejilla hash de los vértices de todas las piezas
  const h = cerca, mapa = new Map(), clave = (x, y, z) => (Math.floor(x / h) * 73856093) ^ (Math.floor(y / h) * 19349663) ^ (Math.floor(z / h) * 83492791);
  piezas.forEach((p, k) => { const P = p.malla.pos; for (let i = 0; i < P.length; i += 9) { const c = clave(P[i], P[i + 1], P[i + 2]); let l = mapa.get(c); if (!l) mapa.set(c, l = []); l.push(k, P[i], P[i + 1], P[i + 2]); } });
  const vol = piezas.map(p => { const P = p.malla.pos, T = p.malla.tri; let v = 0; for (let f = 0; f < T.length; f += 3) { const a = 3 * T[f], b = 3 * T[f + 1], c = 3 * T[f + 2]; v += (P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c])) / 6; } return Math.abs(v); });
  const contactos = new Map(); // "k,j" → lista de [nx,ny,nz,area] de caras de k que tocan j
  piezas.forEach((p, k) => {
    const P = p.malla.pos, T = p.malla.tri;
    for (let f = 0; f < T.length; f += 3) {
      const a = 3 * T[f], b = 3 * T[f + 1], c = 3 * T[f + 2], x = (P[a] + P[b] + P[c]) / 3, y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, z = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
      let otro = -1, dm = cerca * cerca;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const l = mapa.get(clave(x + dx * h, y + dy * h, z + dz * h)); if (!l) continue; for (let i = 0; i < l.length; i += 4) { if (l[i] === k) continue; const d = (l[i + 1] - x) ** 2 + (l[i + 2] - y) ** 2 + (l[i + 3] - z) ** 2; if (d < dm) { dm = d; otro = l[i]; } } }
      if (otro < 0) continue;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, l2 = Math.hypot(nx, ny, nz) || 1;
      const ck = k + ',' + otro; let L = contactos.get(ck); if (!L) contactos.set(ck, L = []); L.push(nx / l2, ny / l2, nz / l2, l2 / 2);
    }
  });
  return { contactos, vol };
}
