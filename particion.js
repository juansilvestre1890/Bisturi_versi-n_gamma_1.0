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
import { alisarCostura } from './costura-final.js?v=20261219a';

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

export async function particionPorColor(nm, m, col, { lamina = null, holgura = .2, pared = 1.2, ligero = false, progreso = () => {}, paso = 0, detalles = new Set(), capa = .7, sigma = globalThis.__sigma ?? 6, planos = false, unionLimpia = globalThis.__unionLimpia ?? false, cortesRectos: cr = false, costuraLimpia = globalThis.__costuraLimpia ?? false , bolsillo = globalThis.__bolsillo} = {}) {
  // «Cortes rectos» (opción del panel): activa a la vez el plano completo con falda (bata/pantalón), la unión limpia
  // (pelo/cara), las incrustaciones de caras planas (solapa, cuello en V) y el pulido de costuras.
  cr = cr || !!globalThis.__cortesRectos; unionLimpia = unionLimpia || cr;
  // «Unión limpia» (pensada para pelo/cara): en las uniones grandes no planas y no horizontales, plano sin
  // desplazar por el borde + faldas gruesas solo donde hacen falta (ver «unión simétrica»), y borde de costura
  // liso. Cada ajuste puede cambiarse suelto con su globalThis.__… (uniSim, uniFalda, uniTecho, bordeLiso…).
  const g = globalThis, UNI = { sim: g.__uniSim ?? unionLimpia, falda: g.__uniFalda ?? 2, techo: g.__uniTecho ?? false };
  const BORDE_LISO = g.__bordeLiso ?? (unionLimpia ? 24 : 0), SUAVE_DIST = g.__suaveDist ?? (unionLimpia ? 0 : .3), FIJO = g.__fijo ?? (unionLimpia ? 0 : 1);
  const W = nm.manifoldW(), P = m.pos, T = m.tri, nf = T.length / 3;
  const t0 = performance.now(), dbg = x => { if (globalThis.__dbgV) console.log('partición', x, ((performance.now() - t0) / 1000).toFixed(1) + ' s'); };
  const G = topologia(m).gemela;
  // 1. Colores limpios y bordes sin dientes.
  const Lm = sinMotas(m, col, G); suavizarBordes(m, Lm, G, 3);
  suavizarAnillo(m, Lm, globalThis.__anillo ?? 6, globalThis.__anilloUmbral ?? .55);
  if (globalThis.__volcar) globalThis.__volcar('entrada', { P, T: m.tri, col, Lm: Lm.slice() });
  const etiquetas = [...new Set(Lm)].sort((a, b) => a - b), NL = etiquetas.length;
  if (NL < 2) return { motivo: 'un solo color' };
  if (NL > 250) return { motivo: 'demasiados colores' };
  const idx = new Map(etiquetas.map((L, i) => [L, i])), lab = Uint8Array.from(Lm, L => idx.get(L));
  const porColor = etiquetas.map(() => []); for (let f = 0; f < nf; f++) porColor[lab[f]].push(f);
  // ── Incrustaciones (globalThis.__incrustar) ────────────────────────────────────────────────────────────────
  // Colores pequeños y «de lámina» (solapa, cuello en V, parches…): en vez de repartir el interior con campos,
  // la pieza es un PRISMA recto: el contorno pintado, alisado y simplificado en tramos rectos, extruido a lo largo
  // de la normal media de su piel, con fondo plano paralelo a la piel y tapa = su propia piel. Cada tramo del
  // contorno es una cara plana; las esquinas entre tramos caen en la bisectriz (como un «tejado»). Todo se corta
  // con Manifold (caras exactas, costuras lisas) y los demás colores se reparten el interior como si la
  // incrustación no existiera; luego se les resta la incrustación engordada la holgura.
  //   __incrustar: true (automático: < 2 % del área y piel casi plana) o lista de etiquetas, p. ej. [6, 7].
  const incSet = new Set();
  const incrustar = globalThis.__incrustar ?? (cr ? true : false);
  if (incrustar) {
    const areaT = new Float64Array(NL), nrm = etiquetas.map(() => [0, 0, 0]); let tot = 0;
    for (let f = 0; f < nf; f++) {
      const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
      const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, ar = Math.hypot(x, y, z) / 2, n = nrm[lab[f]];
      areaT[lab[f]] += ar; tot += ar; n[0] += x / 2; n[1] += y / 2; n[2] += z / 2;
    }
    const lista = Array.isArray(incrustar) ? new Set(incrustar.map(Number)) : null;
    for (let l = 0; l < NL; l++) {
      if (detalles.has(etiquetas[l])) continue;
      const plano = Math.hypot(...nrm[l]) / (areaT[l] || 1);
      if (lista ? lista.has(etiquetas[l]) : (areaT[l] < .02 * tot && plano >= .4)) incSet.add(l);
      if (globalThis.__dbgV && (lista ? lista.has(etiquetas[l]) : areaT[l] < .02 * tot)) console.log('incrustación', etiquetas[l], 'área', areaT[l].toFixed(0), 'lámina', plano.toFixed(2), incSet.has(l) ? 'SÍ' : 'no');
    }
    if (incSet.size >= NL - 1) incSet.clear(); // tiene que quedar al menos un color «normal» que la reciba
  }
  const esInc = l => incSet.has(l);
  // Planos en las uniones grandes (regla de Tencent): si el borde entre un color y el de debajo es casi plano
  // (cuello, cintura…), la unión de dentro se hace con ese plano en vez de seguir la forma de la pintura.
  const listaPlanos = [];
  // Versión del «plano completo» (globalThis.__planoV): 0 = la de antes; ≥ 1 = campo continuo a través del plano
  // en toda la sección que era de los dos colores (ver el bloque de planos más abajo).
  // Interruptor único: globalThis.__cortesRectos = true activa plano completo + versión 8 + costuras lisas.
  const cortesRectos = cr;
  const planoV = globalThis.__planoV ?? (cortesRectos ? 8 : 0);
  if (planos) {
    // Modo de planos: tol = desvío máximo del borde (mm); todas = cualquier inclinación; tramos = partir el
    // borde en 2-3 trozos con su propio plano cuando uno solo no basta.
    const tol = globalThis.__planoTol ?? null, todas = !!globalThis.__planoTodas, tramos = !!globalThis.__planoTramos;
    // aristas de borde por par de colores (a<b): vértices y caras de cada lado
    const pares = new Map();
    for (let h = 0; h < T.length; h++) {
      const f = (h / 3) | 0, g = G[h]; if (g < 0) continue; const q = (g / 3) | 0, a = lab[f], b = lab[q];
      if (a >= b || etiquetas[a] === undefined || etiquetas[b] === undefined) continue;
      if (detalles.has(etiquetas[a]) || detalles.has(etiquetas[b])) continue;
      const k = a * 256 + b; let L = pares.get(k); if (!L) pares.set(k, L = []); L.push(T[h], T[3 * f + ((h % 3) + 1) % 3], f, q);
    }
    const cenCara = f => [0, 1, 2].map(k => (P[3 * T[3 * f] + k] + P[3 * T[3 * f + 1] + k] + P[3 * T[3 * f + 2] + k]) / 3);
    const ajustar = (vs) => {
      const c = [0, 0, 0]; for (const v of vs) for (let q = 0; q < 3; q++) c[q] += P[3 * v + q] / vs.length;
      const Cm = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; for (const v of vs) { const d = [P[3 * v] - c[0], P[3 * v + 1] - c[1], P[3 * v + 2] - c[2]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) Cm[i][j] += d[i] * d[j]; }
      let n = [0, 1, 0]; const tr = Cm[0][0] + Cm[1][1] + Cm[2][2];
      for (let it = 0; it < 60; it++) { const M2 = Cm.map((r, i) => r.map((x, j) => (i === j ? tr : 0) - x)); const y = [0, 1, 2].map(i => M2[i][0] * n[0] + M2[i][1] * n[1] + M2[i][2] * n[2]); const l = Math.hypot(...y) || 1; n = y.map(x => x / l); }
      let rad = 0; const hs = []; for (const v of vs) { const d = [P[3 * v] - c[0], P[3 * v + 1] - c[1], P[3 * v + 2] - c[2]]; const h = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; hs.push(Math.abs(h)); rad += Math.hypot(d[0] - h * n[0], d[1] - h * n[1], d[2] - h * n[2]) / vs.length; }
      hs.sort((x, y) => x - y); return { c, n, rad, dev: hs[Math.floor(hs.length * .9)] };
    };
    for (const [k, L] of pares) {
      const a0 = (k / 256) | 0, b0 = k % 256;
      // trozos conexos del borde (unión de vértices por las aristas de borde)
      const padre = new Map(), raiz = v => { let r = v; while (padre.get(r) !== r) r = padre.get(r); while (padre.get(v) !== r) { const n2 = padre.get(v); padre.set(v, r); v = n2; } return r; };
      for (let i = 0; i < L.length; i += 4) for (const v of [L[i], L[i + 1]]) if (!padre.has(v)) padre.set(v, v);
      for (let i = 0; i < L.length; i += 4) { const x = raiz(L[i]), y = raiz(L[i + 1]); if (x !== y) padre.set(x, y); }
      const comp = new Map(); for (let i = 0; i < L.length; i += 4) { const r = raiz(L[i]); let C = comp.get(r); if (!C) comp.set(r, C = { vs: new Set(), ca: [0, 0, 0], cb: [0, 0, 0], n: 0 }); C.vs.add(L[i]); C.vs.add(L[i + 1]); const fa = cenCara(L[i + 2]), fb = cenCara(L[i + 3]); for (let q = 0; q < 3; q++) { C.ca[q] += fa[q]; C.cb[q] += fb[q]; } C.n++; }
      for (const C of comp.values()) {
        if (C.vs.size < 40) continue;
        const vs = [...C.vs], lado = [0, 1, 2].map(q => (C.ca[q] - C.cb[q]) / C.n); // de b hacia a
        const probar = (vs2, nombre) => {
          const r = ajustar(vs2); let n = r.n; if (n[0] * lado[0] + n[1] * lado[1] + n[2] * lado[2] < 0) n = n.map(x => -x);
          const lim = tol ?? Math.max(.6, .08 * r.rad), incl = todas || Math.abs(n[1]) > .77;
          const ok = r.dev < lim && r.rad > 3 && incl;
          if (globalThis.__dbgV) console.log('plano', nombre, etiquetas[a0], 'con', etiquetas[b0], 'radio', r.rad.toFixed(1), 'desvío', r.dev.toFixed(2), 'n', n.map(x => x.toFixed(2)).join(','), ok ? 'SÍ' : 'no');
          return ok ? { a: a0, b: b0, n, c: r.c, rad: r.rad } : null;
        };
        const uno = probar(vs, 'entero');
        if (uno) { listaPlanos.push(uno); continue; }
        if ((globalThis.__planoCompleto || cortesRectos || UNI.sim) && !esInc(a0) && !esInc(b0)) {
          // Plano completo: el borde no es plano, pero la unión de dentro se hace recta igual. El plano se pone
          // en el punto más alto del borde (hacia el color de arriba, que «tapa» al otro): el de abajo acaba en
          // una cara plana y el de arriba conserva su borde colgando como una falda fina.
          const r = ajustar(vs); let n = r.n, a = a0, b = b0;
          if (n[0] * lado[0] + n[1] * lado[1] + n[2] * lado[2] < 0) n = n.map(x => -x);
          // ¿quién se queda la falda? En uniones casi horizontales, el de arriba (la bata sobre el pantalón);
          // si no, el de piel más lisa (la cara bajo el pelo), para que la cara de corte salga limpia.
          let usarLisa = Math.abs(n[1]) < .8;
          if (usarLisa) {
            const nor = f => { const p0 = 3 * T[3 * f], p1 = 3 * T[3 * f + 1], p2 = 3 * T[3 * f + 2]; const u = [0, 1, 2].map(q => P[p1 + q] - P[p0 + q]), w2 = [0, 1, 2].map(q => P[p2 + q] - P[p0 + q]); const x = [u[1] * w2[2] - u[2] * w2[1], u[2] * w2[0] - u[0] * w2[2], u[0] * w2[1] - u[1] * w2[0]]; const l = Math.hypot(...x) || 1; return x.map(v => v / l); };
            const rugo = (lbl, f0) => { // rugosidad de la piel cerca del borde (anillos de caras)
              let s2 = 0, n2 = 0; const vis = new Set([f0]), cola = [f0];
              for (let i = 0; i < cola.length && cola.length < 400; i++) { const f = cola[i], nf0 = nor(f); for (let j = 0; j < 3; j++) { const g = G[3 * f + j]; if (g < 0) continue; const q = (g / 3) | 0; if (lab[q] !== lbl) continue; const nq = nor(q); s2 += 1 - (nf0[0] * nq[0] + nf0[1] * nq[1] + nf0[2] * nq[2]); n2++; if (!vis.has(q)) { vis.add(q); cola.push(q); } } }
              return n2 ? s2 / n2 : 0; };
            let ra = 0, rb = 0, k2 = 0; for (let i = 0; i < L.length && k2 < 60; i += 4 * Math.max(1, Math.floor(L.length / 240))) { ra += rugo(a0, L[i + 2]); rb += rugo(b0, L[i + 3]); k2++; }
            if (globalThis.__dbgV) console.log('rugosidad', etiquetas[a0], (ra / k2).toFixed(4), etiquetas[b0], (rb / k2).toFixed(4));
            if (ra > rb) { n = n.map(x => -x); a = b0; b = a0; } // falda para el más liso (n apunta hacia «a»)
          } else if (n[1] < 0) { n = n.map(x => -x); a = b0; b = a0; } // «a» = el de arriba
          // Unión «simétrica» (globalThis.__uniSim, pensada para pelo/cara): el plano (o los 2 planos en
          // tejado) pasa POR el borde, sin desplazarlo; cada color conserva una falda GRUESA (__uniFalda mm)
          // solo donde su piel queda al otro lado, y nada se fuerza cerca de la piel ajena (no se vacían
          // los mechones). Así no sale el cuenco de paredes finas.
          if (UNI.sim && usarLisa && r.rad >= 10) {
            const sdv = (v, q) => (P[3 * v] - q.c[0]) * q.n[0] + (P[3 * v + 1] - q.c[1]) * q.n[1] + (P[3 * v + 2] - q.c[2]) * q.n[2];
            let sub = [{ c: r.c, n }];
            if (UNI.techo) {
              // 2 planos («tejado»): k-planos sobre el borde, empezando por partirlo a lo largo de la dirección
              // de más extensión dentro del plano único.
              const ref = Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], dotr = ref[0] * n[0] + ref[1] * n[1] + ref[2] * n[2];
              let e = ref.map((x, q) => x - dotr * n[q]); const le = Math.hypot(...e); e = e.map(x => x / le);
              const pe = vs.map(v => (P[3 * v] - r.c[0]) * e[0] + (P[3 * v + 1] - r.c[1]) * e[1] + (P[3 * v + 2] - r.c[2]) * e[2]);
              const corte = globalThis.__uniTechoCorte ?? 0; let g = pe.map(x => x > corte ? 0 : 1);
              for (let it = 0; it < 12; it++) {
                const nuevos = [0, 1].map(k => { const t = vs.filter((_, i) => g[i] === k); if (t.length < 30) return null; const q = ajustar(t); let nn = q.n; if (nn[0] * n[0] + nn[1] * n[1] + nn[2] * n[2] < 0) nn = nn.map(x => -x); return { c: q.c, n: nn }; });
                if (nuevos.some(x => !x)) break; sub = nuevos;
                if (globalThis.__uniTechoFijo) break; // partición fija por altura (sin iterar)
                g = vs.map(v => Math.abs(sdv(v, sub[0])) < Math.abs(sdv(v, sub[1])) ? 0 : 1);
              }
              if (sub.length === 2) {
                // ¿«a» es la unión (max) o la intersección (min) de los dos semiespacios? La que deja cada tramo
                // del borde sobre su propio plano.
                let uni = 0, tot = 0; vs.forEach((v, i) => { const o = sdv(v, sub[1 - g[i]]); tot++; if (o < 0) uni++; });
                sub.comb = uni > tot / 2 ? 'max' : 'min';
              }
            }
            const sdc = v => { const s = sub.map(q => sdv(v, q)); return sub.length < 2 ? s[0] : sub.comb === 'max' ? Math.max(...s) : Math.min(...s); };
            const ds = vs.map(sdc).sort((x, y) => x - y), cc0 = vs.reduce((s, v) => s.map((x, q) => x + P[3 * v + q] / vs.length), [0, 0, 0]);
            const desp = globalThis.__uniDesp ?? 0; // desplazamiento opcional del conjunto hacia «a» (mm)
            for (const q of sub) q.c = q.c.map((x, k) => x + desp * q.n[k]);
            listaPlanos.push({ a, b, n, c: cc0, rad: r.rad, completo: true, sim: true, lisa: true, sub, comb: sub.comb });
            if (globalThis.__dbgV) console.log('unión simétrica', etiquetas[a], 'sobre', etiquetas[b], 'planos', sub.length, sub.comb || '', sub.map(q => q.n.map(x => x.toFixed(2)).join(',')).join(' | '), 'borde p5/p95', ds[Math.floor(ds.length * .05)].toFixed(1), ds[Math.floor(ds.length * .95)].toFixed(1));
            continue;
          }
          const sds = vs.map(v => (P[3 * v] - r.c[0]) * n[0] + (P[3 * v + 1] - r.c[1]) * n[1] + (P[3 * v + 2] - r.c[2]) * n[2]).sort((x, y) => x - y);
          // Altura del plano: el 95 % del borde (versión 0) o casi el más alto (versión ≥ 1: así no queda piel del
          // de abajo por encima del plano y su cara de arriba sale plana entera).
          const pctA = planoV >= 1 ? (globalThis.__planoAlto ?? .99) : .95;
          const sh = sds[Math.min(sds.length - 1, Math.floor(sds.length * pctA))], c = r.c.map((x, q) => x + sh * n[q]);
          if ((globalThis.__planoCompleto || cortesRectos) && r.rad >= 10) { listaPlanos.push({ a, b, n, c, rad: r.rad, completo: true, lisa: usarLisa, prof: sh - sds[Math.floor(sds.length * .05)] + 1.5 }); if (globalThis.__dbgV) console.log('plano completo', etiquetas[a], 'sobre', etiquetas[b], 'radio', r.rad.toFixed(1), 'subido', sh.toFixed(1)); continue; }
        }
        if (!tramos) continue;
        // 2 o 3 tramos: k-medias sobre las posiciones del borde
        for (const kk of [2, 3]) {
          const cen = [vs[0]]; while (cen.length < kk) { let best = -1, bd = -1; for (const v of vs) { let d = Infinity; for (const c of cen) d = Math.min(d, (P[3 * v] - P[3 * c]) ** 2 + (P[3 * v + 1] - P[3 * c + 1]) ** 2 + (P[3 * v + 2] - P[3 * c + 2]) ** 2); if (d > bd) { bd = d; best = v; } } cen.push(best); }
          let ctr = cen.map(c => [P[3 * c], P[3 * c + 1], P[3 * c + 2]]), asig = new Int32Array(vs.length);
          for (let it = 0; it < 15; it++) {
            vs.forEach((v, i) => { let bd = Infinity; ctr.forEach((c, j) => { const d = (P[3 * v] - c[0]) ** 2 + (P[3 * v + 1] - c[1]) ** 2 + (P[3 * v + 2] - c[2]) ** 2; if (d < bd) { bd = d; asig[i] = j; } }); });
            ctr = ctr.map((c, j) => { const s = [0, 0, 0]; let n2 = 0; vs.forEach((v, i) => { if (asig[i] === j) { s[0] += P[3 * v]; s[1] += P[3 * v + 1]; s[2] += P[3 * v + 2]; n2++; } }); return n2 ? s.map(x => x / n2) : c; });
          }
          const trozos = ctr.map((_, j) => vs.filter((_, i) => asig[i] === j)).filter(t => t.length >= 30);
          const res = trozos.map((t, j) => probar(t, `tramo ${j + 1}/${kk}`));
          if (res.length === kk && res.every(Boolean)) { listaPlanos.push(...res); break; }
        }
      }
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
  // Borde liso (globalThis.__bordeLiso = nº de pasadas, 0 = apagado): el borde pintado sigue las aristas de
  // los triángulos (dientes). Se suaviza un indicador por vértice de cada color en una banda alrededor del
  // borde y, en los triángulos del borde, cada punto de muestreo es del color con más peso interpolado. Así
  // la línea de costura sobre la piel es la curva de nivel 0,5 de una función lisa, no un zigzag de aristas.
  let bolQ = null, bolD = null; // (bolsillos 'n': nodos con distancia exacta, ver más abajo)
  const pasB = BORDE_LISO; let bordeF = null, bordeCand = null, uB = null, idB = null;
  if (pasB > 0) {
    const nV = P.length / 3, ini = new Uint32Array(nV + 1); for (let i = 0; i < T.length; i++) ini[T[i] + 1] += 2;
    for (let v = 0; v < nV; v++) ini[v + 1] += ini[v];
    const vec = new Uint32Array(ini[nV]), ll = ini.slice(0, nV);
    for (let t = 0; t < T.length; t += 3) for (let e = 0; e < 3; e++) { const a = T[t + e]; vec[ll[a]++] = T[t + (e + 1) % 3]; vec[ll[a]++] = T[t + (e + 2) % 3]; }
    const vlab = new Int16Array(nV).fill(-1), mixto = new Uint8Array(nV);
    for (let f = 0; f < nf; f++) for (let j = 0; j < 3; j++) { const v = T[3 * f + j]; if (vlab[v] === -1) vlab[v] = lab[f]; else if (vlab[v] !== lab[f]) mixto[v] = 1; }
    // banda: vértices a ≤ pasB+1 anillos de un vértice mixto
    idB = new Int32Array(nV).fill(-1); let cola = []; for (let v = 0; v < nV; v++) if (mixto[v]) { idB[v] = 0; cola.push(v); }
    const lista = cola.slice();
    for (let r = 0; r < pasB + 1; r++) { const sig = []; for (const v of cola) for (let q = ini[v]; q < ini[v + 1]; q++) { const w = vec[q]; if (idB[w] === -1) { idB[w] = 0; sig.push(w); lista.push(w); } } cola = sig; }
    if (lista.length * NL < 3e7) {
      lista.forEach((v, i) => idB[v] = i);
      const nb = lista.length; uB = new Float32Array(nb * NL); const u2 = new Float32Array(nb * NL);
      // indicador inicial: fracción de caras de cada color alrededor del vértice
      const cuenta = new Float32Array(nb);
      for (let f = 0; f < nf; f++) for (let j = 0; j < 3; j++) { const i = idB[T[3 * f + j]]; if (i >= 0) { uB[i * NL + lab[f]] += 1; cuenta[i]++; } }
      for (let i = 0; i < nb; i++) for (let l = 0; l < NL; l++) uB[i * NL + l] /= cuenta[i] || 1;
      for (let it = 0; it < pasB; it++) {
        for (let i = 0; i < nb; i++) {
          const v = lista[i], a = ini[v], b = ini[v + 1], n = b - a;
          for (let l = 0; l < NL; l++) u2[i * NL + l] = .5 * uB[i * NL + l];
          for (let q = a; q < b; q++) { const w = vec[q], j = idB[w]; if (j >= 0) for (let l = 0; l < NL; l++) u2[i * NL + l] += .5 * uB[j * NL + l] / n; else if (vlab[w] >= 0) u2[i * NL + vlab[w]] += .5 / n; }
        }
        uB.set(u2);
      }
      // triángulos del borde: alguno de sus vértices no es «puro» del color de la cara
      bordeF = new Uint8Array(nf); bordeCand = etiquetas.map(() => []);
      for (let f = 0; f < nf; f++) {
        let es = false; const cand = new Set();
        for (let j = 0; j < 3; j++) { const i = idB[T[3 * f + j]]; if (i < 0) continue; for (let l = 0; l < NL; l++) { const x = uB[i * NL + l]; if (x > .02) cand.add(l); if (l !== lab[f] && x > .02) es = true; } }
        if (es) { bordeF[f] = 1; for (const l of cand) bordeCand[l].push(f); }
      }
      dbg(`borde liso: ${nb} vértices en la banda, ${bordeCand.reduce((s, x) => s + x.length, 0)} triángulos de borde`);
    } else bordeF = null;
  }
  const pesoB = (f, l, s, t) => { // peso interpolado de «l» en el punto (s,t) del triángulo f; -1 si otro color pesa más
    const i0 = idB[T[3 * f]], i1 = idB[T[3 * f + 1]], i2 = idB[T[3 * f + 2]];
    const val = q => (1 - s - t) * (i0 >= 0 ? uB[i0 * NL + q] : 0) + s * (i1 >= 0 ? uB[i1 * NL + q] : 0) + t * (i2 >= 0 ? uB[i2 * NL + q] : 0);
    const w = val(l); for (let q = 0; q < NL; q++) if (q !== l && val(q) > w) return false; return true;
  };
  const distancia = l => {
    A.fill(INF);
    const caras = bordeF ? porColor[l].filter(f => !bordeF[f]).concat(bordeCand[l]) : porColor[l];
    for (const f of caras) {
      const chk = bordeF && bordeF[f];
      const a = 3 * T[3 * f], c1 = 3 * T[3 * f + 1], c2 = 3 * T[3 * f + 2];
      const l1 = Math.hypot(P[c1] - P[a], P[c1 + 1] - P[a + 1], P[c1 + 2] - P[a + 2]), l2 = Math.hypot(P[c2] - P[a], P[c2 + 1] - P[a + 1], P[c2 + 2] - P[a + 2]);
      const n = Math.max(1, Math.ceil(Math.max(l1, l2) / (H * (chk ? .25 : .5)))); // (más denso en el borde liso)
      for (let u = 0; u <= n; u++) for (let v = 0; u + v <= n; v++) {
        const s = u / n, t = v / n;
        if (chk && !pesoB(f, l, s, t)) continue;
        const x = P[a] + s * (P[c1] - P[a]) + t * (P[c2] - P[a]), y = P[a + 1] + s * (P[c1 + 1] - P[a + 1]) + t * (P[c2 + 1] - P[a + 1]), z = P[a + 2] + s * (P[c1 + 2] - P[a + 2]) + t * (P[c2 + 2] - P[a + 2]);
        const gi = Math.round((x - o[0]) / H), gj = Math.round((y - o[1]) / H), gk = Math.round((z - o[2]) / H), q = id3(gi, gj, gk);
        const dx = (x - (o[0] + gi * H)) / H, dy = (y - (o[1] + gj * H)) / H, dz = (z - (o[2] + gk * H)) / H, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < A[q]) A[q] = d2;
      }
    }
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) { const b0 = id3(0, j, k); for (let i = 0; i < nx; i++) fb[i] = A[b0 + i]; edt1d(fb, nx, db, vb, zb); for (let i = 0; i < nx; i++) A[b0 + i] = db[i]; }
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { for (let j = 0; j < ny; j++) fb[j] = A[id3(i, j, k)]; edt1d(fb, ny, db, vb, zb); for (let j = 0; j < ny; j++) A[id3(i, j, k)] = db[j]; }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { for (let k = 0; k < nz; k++) fb[k] = A[id3(i, j, k)]; edt1d(fb, nz, db, vb, zb); for (let k = 0; k < nz; k++) A[id3(i, j, k)] = db[k]; }
    for (let i = 0; i < N; i++) A[i] = A[i] < INF ? Math.sqrt(A[i]) * H : 1e9;
    if (bolQ) for (let t = 0; t < bolQ.length; t++) { const d = bolD[t * NL + l]; if (d >= 0) A[bolQ[t]] = d; } // bolsillos: distancia exacta en la banda
  };
  const A2 = new Float32Array(N);
  const distancia2 = l => { const guarda = A.slice(); distancia(l); A2.set(A); A.set(guarda); };
  const best1 = new Float32Array(N).fill(1e9), best2 = new Float32Array(N).fill(1e9), lab1 = new Uint8Array(N);
  const esDet = etiquetas.map(L => detalles.has(L)), hayDet = esDet.some(x => x), esDetL = l => esDet[l];
  // (las incrustaciones, como los detalles, no cuentan para b1n/b2n/l1n: los demás colores se reparten el
  // interior como si no estuvieran; la incrustación se recorta después con Manifold)
  const hayExc = hayDet || incSet.size > 0;
  const b1n = hayExc ? new Float32Array(N).fill(1e9) : best1, b2n = hayExc ? new Float32Array(N).fill(1e9) : best2, l1n = hayExc ? new Uint8Array(N) : lab1, dDet = hayDet ? new Float32Array(N).fill(1e9) : null;
  for (let l = 0; l < NL; l++) {
    progreso(`Repartiendo el interior entre los colores (${l + 1} de ${NL})…`); await espera();
    distancia(l);
    for (let i = 0; i < N; i++) { const d = A[i]; if (d < best1[i]) { best2[i] = best1[i]; best1[i] = d; lab1[i] = l; } else if (d < best2[i]) best2[i] = d; }
    if (hayExc) { if (esDet[l]) { for (let i = 0; i < N; i++) if (A[i] < dDet[i]) dDet[i] = A[i]; } else if (!esInc(l)) for (let i = 0; i < N; i++) { const d = A[i]; if (d < b1n[i]) { b2n[i] = b1n[i]; b1n[i] = d; l1n[i] = l; } else if (d < b2n[i]) b2n[i] = d; } }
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
  // ── Bolsillos y pliegues (globalThis.__bolsillo) ───────────────────────────────────────────────────────────────
  // Donde dos colores se tocan en un pliegue o un rincón (brazo bajo el puño de la manga, mano que agarra el rollo,
  // patilla bajo la gorra, cuello…) el hueco o el rincón es más estrecho que la rejilla (0,6 mm): la distancia de la
  // rejilla (muestras de la piel redondeadas al nodo + EDT) tiene errores de 0,1–0,3 mm y la superficie de unión, casi
  // tangente a las pieles, corta la piel en dientes y parches. Arreglo, por partes (letras de __bolsillo):
  //   'n' = NODOS: en una banda junto a las costuras (nodos con dos colores a < __bolR mm) la distancia a cada color
  //         se calcula EXACTA (a los triángulos), no con la EDT de la rejilla.
  //   'p' = PROYECCIÓN: después de marchar y alisar, los vértices de la superficie de unión que están cerca de las dos
  //         pieles se llevan (Newton) a la superficie EXACTA f = (dOtro − dPropia)/|∇| = ±holgura/2 (bisectriz de las
  //         dos pieles desplazada la mitad de la holgura), evaluada con los triángulos de verdad, no con la rejilla.
  //   's' = SUBDIVISIÓN: antes de proyectar, los triángulos de esa banda se parten (1→4, sin grietas) para que la
  //         superficie exacta se siga con más detalle (aristas de ~0,15 mm junto a la costura).
  // Valor por defecto propuesto: 'nps'. Sin el indicador no cambia nada.
  // (con «Cortes rectos» / unión limpia no se usa: allí las costuras son cintas/planos lisos, no la bisectriz;
  //  globalThis.__bolsilloCR = true lo fuerza igualmente)
  const BOL = (() => { const v = bolsillo; if (!v) return ''; if ((cr || unionLimpia) && !globalThis.__bolsilloCR) return ''; return v === true ? 'nps' : String(v); })();
  const bolN = BOL.includes('n') && !bordeF, bolP = BOL.includes('p'), bolS = BOL.includes('s');
  const bolR = globalThis.__bolR ?? Math.max(1.0, 1.6 * H); // banda (mm): las dos pieles a menos de esto
  const bolEst = { q: 0, tt: 0, nodos: 0, tNodos: 0, movidos: 0, vueltos: 0, sub: 0, tProy: 0 };
  let exactoQ = null;
  if (bolN || bolP) {
    // índice de TODAS las caras (CSR sobre una rejilla de celdas de 1 mm)
    const cs = globalThis.__bolCelda ?? .4, c0 = mn.map(v => v - 2), ncx = Math.ceil((mx[0] - c0[0]) / cs) + 3, ncy = Math.ceil((mx[1] - c0[1]) / cs) + 3, ncz = Math.ceil((mx[2] - c0[2]) / cs) + 3;
    const cnt = new Uint32Array(ncx * ncy * ncz + 1), bb = new Int32Array(6 * nf);
    for (let f = 0; f < nf; f++) {
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let j = 0; j < 3; j++) { const v = 3 * T[3 * f + j]; if (P[v] < x0) x0 = P[v]; if (P[v] > x1) x1 = P[v]; if (P[v + 1] < y0) y0 = P[v + 1]; if (P[v + 1] > y1) y1 = P[v + 1]; if (P[v + 2] < z0) z0 = P[v + 2]; if (P[v + 2] > z1) z1 = P[v + 2]; }
      const b = 6 * f; bb[b] = Math.floor((x0 - c0[0]) / cs); bb[b + 1] = Math.floor((x1 - c0[0]) / cs); bb[b + 2] = Math.floor((y0 - c0[1]) / cs); bb[b + 3] = Math.floor((y1 - c0[1]) / cs); bb[b + 4] = Math.floor((z0 - c0[2]) / cs); bb[b + 5] = Math.floor((z1 - c0[2]) / cs);
      for (let a = bb[b]; a <= bb[b + 1]; a++) for (let bq = bb[b + 2]; bq <= bb[b + 3]; bq++) for (let c = bb[b + 4]; c <= bb[b + 5]; c++) cnt[a + ncx * (bq + ncy * c) + 1]++;
    }
    for (let i = 0; i < cnt.length - 1; i++) cnt[i + 1] += cnt[i];
    const lst = new Uint32Array(cnt[cnt.length - 1]), fill = cnt.slice(0, cnt.length - 1);
    for (let f = 0; f < nf; f++) { const b = 6 * f; for (let a = bb[b]; a <= bb[b + 1]; a++) for (let bq = bb[b + 2]; bq <= bb[b + 3]; bq++) for (let c = bb[b + 4]; c <= bb[b + 5]; c++) lst[fill[a + ncx * (bq + ncy * c)]++] = f; }
    const marca = new Uint32Array(nf); let ronda = 0;
    // esfera de cada cara (centro + radio) para descartar rápido las que no pueden mejorar
    const esf = new Float32Array(4 * nf);
    for (let f = 0; f < nf; f++) { const ia = 3 * T[3 * f], ib = 3 * T[3 * f + 1], ic = 3 * T[3 * f + 2]; const cx2 = (P[ia] + P[ib] + P[ic]) / 3, cy2 = (P[ia + 1] + P[ib + 1] + P[ic + 1]) / 3, cz2 = (P[ia + 2] + P[ib + 2] + P[ic + 2]) / 3; esf[4 * f] = cx2; esf[4 * f + 1] = cy2; esf[4 * f + 2] = cz2; esf[4 * f + 3] = Math.max(Math.hypot(P[ia] - cx2, P[ia + 1] - cy2, P[ia + 2] - cz2), Math.hypot(P[ib] - cx2, P[ib + 1] - cy2, P[ib + 2] - cz2), Math.hypot(P[ic] - cx2, P[ic + 1] - cy2, P[ic + 2] - cz2)) + 1e-4; }
    // exactoQ(px,py,pz,R,dl,ql): dl[l] = distancia exacta a la piel del color l (Infinity si > R), ql[3l..] = su punto
    exactoQ = (px, py, pz, R, dl, ql) => {
      dl.fill(Infinity); ronda++; bolEst.q++;
      const a0 = Math.max(0, Math.floor((px - R - c0[0]) / cs)), a1 = Math.min(ncx - 1, Math.floor((px + R - c0[0]) / cs)), b0 = Math.max(0, Math.floor((py - R - c0[1]) / cs)), b1 = Math.min(ncy - 1, Math.floor((py + R - c0[1]) / cs)), e0 = Math.max(0, Math.floor((pz - R - c0[2]) / cs)), e1 = Math.min(ncz - 1, Math.floor((pz + R - c0[2]) / cs));
      for (let c = e0; c <= e1; c++) for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
        const k = a + ncx * (b + ncy * c);
        for (let t = cnt[k]; t < cnt[k + 1]; t++) {
          const f = lst[t]; if (marca[f] === ronda) continue; marca[f] = ronda;
          { const ex = px - esf[4 * f], ey = py - esf[4 * f + 1], ez = pz - esf[4 * f + 2], dc = Math.sqrt(ex * ex + ey * ey + ez * ez) - esf[4 * f + 3]; if (dc > R || dc >= dl[lab[f]]) continue; }
          bolEst.tt++;
          const ia = 3 * T[3 * f], ib = 3 * T[3 * f + 1], ic = 3 * T[3 * f + 2];
          const abx = P[ib] - P[ia], aby = P[ib + 1] - P[ia + 1], abz = P[ib + 2] - P[ia + 2], acx = P[ic] - P[ia], acy = P[ic + 1] - P[ia + 1], acz = P[ic + 2] - P[ia + 2];
          const apx = px - P[ia], apy = py - P[ia + 1], apz = pz - P[ia + 2], d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; let v = 0, w = 0;
          if (d1 <= 0 && d2 <= 0) { v = 0; w = 0; }
          else {
            const bpx = px - P[ib], bpy = py - P[ib + 1], bpz = pz - P[ib + 2], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
            const cpx = px - P[ic], cpy = py - P[ic + 1], cpz = pz - P[ic + 2], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
            const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
            if (d3 >= 0 && d4 <= d3) { v = 1; w = 0; }
            else if (d6 >= 0 && d5 <= d6) { v = 0; w = 1; }
            else if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3); w = 0; }
            else if (vb <= 0 && d2 >= 0 && d6 <= 0) { v = 0; w = d2 / (d2 - d6); }
            else if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) { w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); v = 1 - w; }
            else { const dn = 1 / (va + vb + vc); v = vb * dn; w = vc * dn; }
          }
          const qx = P[ia] + abx * v + acx * w, qy = P[ia + 1] + aby * v + acy * w, qz = P[ia + 2] + abz * v + acz * w, d = Math.hypot(px - qx, py - qy, pz - qz), l = lab[f];
          if (d < dl[l] && d <= R) { dl[l] = d; if (ql) { ql[3 * l] = qx; ql[3 * l + 1] = qy; ql[3 * l + 2] = qz; } }
        }
      }
    };
  }
  // 'n': banda de nodos con dos colores cerca → distancias exactas (se guardan para «distancia(l)»)
  if (bolN) {
    const t0n = performance.now(), Rq = globalThis.__bolRq ?? bolR, lista = [];
    for (let q = 0; q < N; q++) if (best2[q] < bolR) lista.push(q);
    bolQ = Int32Array.from(lista); bolD = new Float32Array(lista.length * NL);
    const dl = new Float64Array(NL);
    for (let t = 0; t < bolQ.length; t++) {
      const q = bolQ[t], px = o[0] + (q % nx) * H, py = o[1] + (((q / nx) | 0) % ny) * H, pz = o[2] + ((q / sXY) | 0) * H;
      exactoQ(px, py, pz, Rq, dl, null);
      let b1 = 1e9, b2 = 1e9, L1 = lab1[q], n1 = 1e9, n2 = 1e9, N1 = l1n[q];
      for (let l = 0; l < NL; l++) {
        // fuera del radio: la exacta es > Rq; para elegir el más cercano vale Rq y en «distancia(l)» se deja la de la rejilla
        const d = dl[l] < Infinity ? dl[l] : Rq; bolD[t * NL + l] = dl[l] < Infinity ? d : -1;
        if (d < b1) { b2 = b1; b1 = d; L1 = l; } else if (d < b2) b2 = d;
        if (!esDet[l] && !esInc(l)) { if (d < n1) { n2 = n1; n1 = d; N1 = l; } else if (d < n2) n2 = d; }
      }
      best1[q] = b1; best2[q] = b2; lab1[q] = L1;
      if (hayExc) { b1n[q] = n1; b2n[q] = n2; l1n[q] = N1; if (hayDet) { let dd = 1e9; for (let l = 0; l < NL; l++) if (esDet[l]) dd = Math.min(dd, bolD[t * NL + l] >= 0 ? bolD[t * NL + l] : Math.max(Rq, dDet[q])); dDet[q] = dd; } }
      if ((t & 8191) === 8191) await espera();
    }
    bolEst.nodos = bolQ.length; bolEst.tNodos = (performance.now() - t0n) / 1000;
    dbg(`bolsillos: ${bolQ.length} nodos con distancia exacta`);
  }
  // Punto más cercano EXACTO de la piel de un color (índice espacial por color, se construye al pedirlo).
  const pielHash = new Map();
  const cercanoPiel = l => { // devuelve f(px,py,pz,rmax) → [qx,qy,qz,d] (punto más cercano de la piel del color l)
    if (pielHash.has(l)) return pielHash.get(l);
    const cs = 1, idx3 = new Map(), key = (a, b, c) => (a * 73856093) ^ (b * 19349663) ^ (c * 83492791);
    for (const f of porColor[l]) {
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let j = 0; j < 3; j++) { const v = 3 * T[3 * f + j]; x0 = Math.min(x0, P[v]); x1 = Math.max(x1, P[v]); y0 = Math.min(y0, P[v + 1]); y1 = Math.max(y1, P[v + 1]); z0 = Math.min(z0, P[v + 2]); z1 = Math.max(z1, P[v + 2]); }
      for (let a = Math.floor(x0 / cs); a <= Math.floor(x1 / cs); a++) for (let b = Math.floor(y0 / cs); b <= Math.floor(y1 / cs); b++) for (let c = Math.floor(z0 / cs); c <= Math.floor(z1 / cs); c++) { const k = key(a, b, c); let L = idx3.get(k); if (!L) idx3.set(k, L = []); L.push(f); }
    }
    const out = [0, 0, 0, 0], marca = new Int32Array(nf); let ronda = 0;
    const fn = (px, py, pz, rmax) => {
      const R = Math.ceil(rmax / cs), a0 = Math.floor(px / cs), b0 = Math.floor(py / cs), c0 = Math.floor(pz / cs); let best = Infinity; ronda++;
      for (let a = a0 - R; a <= a0 + R; a++) for (let b = b0 - R; b <= b0 + R; b++) for (let c = c0 - R; c <= c0 + R; c++) {
        const L = idx3.get(key(a, b, c)); if (!L) continue;
        for (const f of L) {
          if (marca[f] === ronda) continue; marca[f] = ronda;
          const ia = 3 * T[3 * f], ib = 3 * T[3 * f + 1], ic = 3 * T[3 * f + 2];
          const abx = P[ib] - P[ia], aby = P[ib + 1] - P[ia + 1], abz = P[ib + 2] - P[ia + 2], acx = P[ic] - P[ia], acy = P[ic + 1] - P[ia + 1], acz = P[ic + 2] - P[ia + 2];
          const apx = px - P[ia], apy = py - P[ia + 1], apz = pz - P[ia + 2], d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; let v = 0, w = 0;
          if (d1 <= 0 && d2 <= 0) { v = 0; w = 0; }
          else {
            const bpx = px - P[ib], bpy = py - P[ib + 1], bpz = pz - P[ib + 2], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
            const cpx = px - P[ic], cpy = py - P[ic + 1], cpz = pz - P[ic + 2], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
            const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
            if (d3 >= 0 && d4 <= d3) { v = 1; w = 0; }
            else if (d6 >= 0 && d5 <= d6) { v = 0; w = 1; }
            else if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3); w = 0; }
            else if (vb <= 0 && d2 >= 0 && d6 <= 0) { v = 0; w = d2 / (d2 - d6); }
            else if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) { w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); v = 1 - w; }
            else { const dn = 1 / (va + vb + vc); v = vb * dn; w = vc * dn; }
          }
          const qx = P[ia] + abx * v + acx * w, qy = P[ia + 1] + aby * v + acy * w, qz = P[ia + 2] + abz * v + acz * w, d = Math.hypot(px - qx, py - qy, pz - qz);
          if (d < best) { best = d; out[0] = qx; out[1] = qy; out[2] = qz; out[3] = d; }
        }
      }
      if (best === Infinity) out[3] = Infinity;
      return out;
    };
    pielHash.set(l, fn); return fn;
  };
  // ── Costuras lisas (globalThis.__costuraLisa) ──────────────────────────────────────────────────────────────
  // El borde pintado entre dos colores va por las aristas de la malla (zigzag) y, cerca de la piel, la unión de
  // dentro lo seguía: la línea donde acaba una pieza y empieza otra salía dentada. Aquí cada borde se encadena,
  // se suaviza (gaussiana a lo largo de la curva) y, junto a la piel, la unión se sustituye por una superficie
  // lisa que pasa por esa curva: el plano de la unión si lo hay, o una «cinta» perpendicular a la piel. Al cortar
  // el sólido con una superficie lisa, la costura que queda en la piel es una curva lisa.
  let cosI = null, cosSd = null, cosW = null, cosBis = null, cosGd = null; const costuras = [];
  // Pulido de la superficie de unión (globalThis.__pulir; por defecto activo con __cortesRectos): ver «proyectar».
  // «Costura limpia» (globalThis.__costuraLimpia o la opción costuraLimpia; también sin «Cortes rectos»): el pulido de
  // la superficie de unión se hace en TODAS las regiones (no solo bata/pantalón) y, al final, la costura de cada pieza
  // se alisa como curva sobre la piel (costura-final.js). Ver INFORME de inv_dientes/costura.
  const LIMPIA = !!costuraLimpia;
  const pulirOn = !!(globalThis.__pulir ?? (cortesRectos || LIMPIA)), pulirTodos = !!(globalThis.__pulirTodos ?? LIMPIA);
  if (globalThis.__costuraLisa ?? cortesRectos) {
    const sig = globalThis.__costuraSigma ?? 1.2, paso2 = .25, R1 = (globalThis.__costuraR1 ?? 1.2), R2 = (globalThis.__costuraR2 ?? 2.4);
    const excl = new Set((globalThis.__costuraExcluir ?? []).map(String));
    const bordes = new Map();
    for (let h = 0; h < T.length; h++) {
      const f = (h / 3) | 0, g = G[h]; if (g < 0) continue; const q = (g / 3) | 0, a = lab[f], b = lab[q];
      if (a >= b || esDetL(a) || esDetL(b) || esInc(a) || esInc(b)) continue; // (las incrustaciones ya salen lisas)
      if (excl.has(etiquetas[a] + '-' + etiquetas[b])) continue;
      // (la unión pelo–cara, con plano «liso», la trabaja otra versión: no se toca salvo con __costuraTodas)
      if (!globalThis.__costuraTodas && listaPlanos.some(x => x.completo && x.lisa && ((x.a === a && x.b === b) || (x.a === b && x.b === a)))) continue;
      const k = a * 256 + b; let L = bordes.get(k); if (!L) bordes.set(k, L = []); L.push(T[h], T[3 * f + ((h % 3) + 1) % 3], f, q);
    }
    const cen = f => [0, 1, 2].map(k => (P[3 * T[3 * f] + k] + P[3 * T[3 * f + 1] + k] + P[3 * T[3 * f + 2] + k]) / 3);
    const norF = f => { const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2]; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2]; const n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx], l = Math.hypot(...n) || 1; return n.map(x => x / l); };
    const cosDirBis = !!globalThis.__costuraDir; // (__costuraDir: plano de la cinta = tangente + bisectriz hacia dentro)
    for (const [k, L] of bordes) {
      const a = (k / 256) | 0, b = k % 256;
      const pl = listaPlanos.find(x => !x.completo && ((x.a === a && x.b === b) || (x.a === b && x.b === a)));
      // encadenar las aristas del borde en polilíneas
      const ady = new Map(), dirE = new Map();
      for (let i = 0; i < L.length; i += 4) {
        const u = L[i], v = L[i + 1]; for (const [x, y] of [[u, v], [v, u]]) { let l = ady.get(x); if (!l) ady.set(x, l = []); l.push(y); }
        const ca = cen(L[i + 2]), cb = cen(L[i + 3]);
        if (cosDirBis) { // dirección robusta: ta, tb = direcciones unitarias en cada cara, perpendiculares a la arista y alejándose de ella
          const ex = P[3 * v] - P[3 * u], ey = P[3 * v + 1] - P[3 * u + 1], ez = P[3 * v + 2] - P[3 * u + 2], el = Math.hypot(ex, ey, ez) || 1, e = [ex / el, ey / el, ez / el];
          const mid = [(P[3 * u] + P[3 * v]) / 2, (P[3 * u + 1] + P[3 * v + 1]) / 2, (P[3 * u + 2] + P[3 * v + 2]) / 2];
          const tdir = c => { const w = [c[0] - mid[0], c[1] - mid[1], c[2] - mid[2]], d = w[0] * e[0] + w[1] * e[1] + w[2] * e[2]; const t = [w[0] - d * e[0], w[1] - d * e[1], w[2] - d * e[2]], l = Math.hypot(...t) || 1; return t.map(x => x / l); };
          const ta = tdir(ca), tb = tdir(cb), na = norF(L[i + 2]), nb = norF(L[i + 3]);
          // hacia dentro del material por la bisectriz de la cuña (sirve igual en llano, en pliegue y en bolsillo)
          // arista convexa (ta·nb < 0): la cuña de material contiene ta+tb; cóncava (pliegue, bolsillo): la de aire → −(ta+tb)
          const sg = (ta[0] * nb[0] + ta[1] * nb[1] + ta[2] * nb[2]) + (tb[0] * na[0] + tb[1] * na[1] + tb[2] * na[2]) > 0 ? -1 : 1;
          dirE.set(Math.min(u, v) + ',' + Math.max(u, v), [ta[0] - tb[0], ta[1] - tb[1], ta[2] - tb[2], -(na[0] + nb[0]) + sg * (ta[0] + tb[0]), -(na[1] + nb[1]) + sg * (ta[1] + tb[1]), -(na[2] + nb[2]) + sg * (ta[2] + tb[2])]);
        } else dirE.set(Math.min(u, v) + ',' + Math.max(u, v), [ca[0] - cb[0], ca[1] - cb[1], ca[2] - cb[2]]);
      }
      const visto = new Set();
      const empezar = [...ady.keys()].sort((x, y) => (ady.get(x).length === 2) - (ady.get(y).length === 2)); // primero los extremos
      for (const s0 of empezar) {
        if (visto.has(s0)) continue;
        const cad = [s0]; visto.add(s0); let cur = s0;
        for (;;) { const nx2 = (ady.get(cur) || []).find(x => !visto.has(x)); if (nx2 === undefined) break; visto.add(nx2); cad.push(nx2); cur = nx2; }
        if (cad.length < 6) continue;
        const cerr = cad.length > 3 && (ady.get(cad[cad.length - 1]) || []).includes(cad[0]);
        const V = cerr ? [...cad, cad[0]] : cad;
        // remuestreo cada 0,25 mm
        const pts = V.map(v => [P[3 * v], P[3 * v + 1], P[3 * v + 2]]), ds = [];
        const acu = [0]; for (let i = 1; i < pts.length; i++) acu.push(acu[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
        const Lg = acu[acu.length - 1]; if (Lg < 3) continue;
        const n = Math.max(4, Math.round(Lg / paso2)), R = [], D = [], Din = []; let j = 0;
        for (let t = 0; t < (cerr ? n : n + 1); t++) {
          const st = t * Lg / n; while (j < acu.length - 2 && acu[j + 1] < st) j++;
          const w = (st - acu[j]) / ((acu[j + 1] - acu[j]) || 1);
          R.push([0, 1, 2].map(c => pts[j][c] + w * (pts[j + 1][c] - pts[j][c])));
          const e = dirE.get(Math.min(V[j], V[j + 1]) + ',' + Math.max(V[j], V[j + 1])) || [0, 0, 0, 0, 0, 0]; D.push(e.slice(0, 3)); if (cosDirBis) Din.push(e.slice(3, 6));
        }
        // suavizado gaussiano a lo largo de la curva (posición y dirección «hacia a»)
        const m = R.length, sgm = sig / paso2, rad = Math.ceil(3 * sgm), ker = []; for (let i = -rad; i <= rad; i++) ker.push(Math.exp(-i * i / (2 * sgm * sgm)));
        const suave = X => X.map((_, i) => { const r = [0, 0, 0]; let ws = 0; for (let d = -rad; d <= rad; d++) { let q = i + d; if (cerr) q = ((q % m) + m) % m; else if (q < 0 || q >= m) continue; const w = ker[d + rad]; ws += w; for (let c = 0; c < 3; c++) r[c] += w * X[q][c]; } return r.map(x => x / ws); });
        const Rs = suave(R), Ds = suave(suave(D));
        const Tn = Rs.map((_, i) => { const i0 = cerr ? (i - 1 + m) % m : Math.max(0, i - 1), i1 = cerr ? (i + 1) % m : Math.min(m - 1, i + 1); const t = [0, 1, 2].map(c => Rs[i1][c] - Rs[i0][c]); const l = Math.hypot(...t) || 1; return t.map(x => x / l); });
        let Ms = Ds.map((d, i) => { const t = Tn[i], dt = d[0] * t[0] + d[1] * t[1] + d[2] * t[2]; const v = [d[0] - dt * t[0], d[1] - dt * t[1], d[2] - dt * t[2]]; const l = Math.hypot(...v) || 1; return v.map(x => x / l); });
        if (cosDirBis) { const Is = suave(Din); Ms = Ms.map((mo, i) => { const t = Tn[i], d = Is[i]; const v = [t[1] * d[2] - t[2] * d[1], t[2] * d[0] - t[0] * d[2], t[0] * d[1] - t[1] * d[0]], l = Math.hypot(...v); if (l < 1e-6) return mo; const sg = v[0] * mo[0] + v[1] * mo[1] + v[2] * mo[2] < 0 ? -1 : 1; return v.map(x => sg * x / l); }); }
        costuras.push({ a, b, pl, P: Rs, M: Ms, cerr });
      }
    }
    // para cada nodo cerca de la piel: costura más cercana, distancia a su curva y distancia con signo a su superficie
    cosI = new Int16Array(N).fill(-1); cosSd = new Float32Array(N); cosW = new Float32Array(N).fill(1e9); cosBis = new Uint8Array(N);
    const rr = Math.ceil(R2 / H) + 1;
    costuras.forEach((cs, ci) => {
      const m = cs.P.length;
      for (let s = 0; s < m; s++) {
        const p = cs.P[s], gi = Math.round((p[0] - o[0]) / H), gj = Math.round((p[1] - o[1]) / H), gk = Math.round((p[2] - o[2]) / H);
        for (let dk = -rr; dk <= rr; dk++) for (let dj = -rr; dj <= rr; dj++) for (let di = -rr; di <= rr; di++) {
          const i = gi + di, j = gj + dj, k = gk + dk; if (i < 1 || j < 1 || k < 1 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) continue;
          const q = id3(i, j, k); if (best1[q] > R2 + H) continue;
          const x = o[0] + i * H - p[0], y = o[1] + j * H - p[1], z = o[2] + k * H - p[2], t = cs.M[s];
          // distancia a la curva: componente perpendicular a la tangente (la tangente se cubre con las muestras vecinas)
          const d = Math.hypot(x, y, z); if (d >= cosW[q] || d > R2) continue;
          cosW[q] = d; cosI[q] = (!cs.cerr && (s < 2 || s > m - 3)) ? -2 - ci : ci; // junto a un extremo de la curva: no se usa
          cosSd[q] = cs.pl ? 0 : x * t[0] + y * t[1] + z * t[2]; // con plano se calcula luego con el plano
        }
      }
    });
    // Costuras en un pliegue (bolsillo entre la bata y el pantalón) con plano exacto (globalThis.__costuraBisectriz,
    // por defecto con el pulido): ahí la «cinta» va casi tangente a las dos pieles y la costura sale dentada. Se cambia
    // por la BISECTRIZ de las dos pieles: sd = (distancia exacta a la piel de b − distancia exacta a la de a) / 2.
    // En una cuña la bisectriz es un plano, y la holgura (±h/2) corta a cada piel a la misma distancia del pliegue.
    // Modo por defecto ('aire'): la bisectriz solo en los nodos de FUERA del sólido (el aire del bolsillo); dentro se
    // queda la cinta. Así ninguna de las dos piezas se come la piel de la otra dentro del bolsillo (antes la región
    // «engordada» del pantalón rozaba la piel interior de la bata y la costura de la bata salía en parches).
    // true = en todos los nodos (probado: la costura del pantalón sale ondulada).
    const bisModo = globalThis.__costuraBisectriz ?? false;
    // Guarda (globalThis.__guarda, por defecto con el pulido): el bolsillo entre la piel interior de la bata y el
    // pantalón mide 0,2–0,5 mm, menos que el paso de la rejilla (0,6 mm): ningún nodo cae dentro y la región
    // «engordada» del pantalón cortaba la piel interior de la bata en parches. Se guarda, en los nodos de la costura,
    // la distancia EXACTA con signo a la piel del de arriba (negativa dentro de su material); en el campo del de abajo
    // se impone F ≤ dA − h/2 − margen: su región engordada no se acerca a menos de «margen» de la piel del de arriba.
    const guardaOn = !!(globalThis.__guarda ?? pulirOn);
    if (guardaOn) {
      cosGd = new Float32Array(N).fill(1e9); let ng = 0;
      // también en los bolsillos hondos lejos de la curva (globalThis.__guardaBolsillo, por defecto sí)
      const bolsillo = (globalThis.__guardaBolsillo ?? true) && planoV >= 8 ? listaPlanos.find(pl => pl.completo && !pl.lisa) : null;
      const usarG = costuras.map(cs => planoV >= 8 && listaPlanos.find(pl => pl.completo && !pl.lisa && ((pl.a === cs.a && pl.b === cs.b) || (pl.a === cs.b && pl.b === cs.a))));
      for (let q = 0; q < N; q++) {
        const gmax = globalThis.__guardaDist ?? .5; // solo cerca de la piel de arriba (lejos, un salto de signo hacía cráteres)
        if (b1n[q] > gmax + H) continue;
        const ci = cosI[q], px = o[0] + (q % nx) * H, py = o[1] + (((q / nx) | 0) % ny) * H, pz = o[2] + ((q / sXY) | 0) * H;
        let pl = ci >= 0 ? usarG[ci] : null, sdc = 1;
        if (pl) sdc = costuras[ci].a === pl.a ? cosSd[q] : -cosSd[q];
        else if (bolsillo) { // lejos de la curva (bolsillos hondos, p. ej. delante): nodos entre las dos pieles, bajo el plano
          if (b2n[q] > 1.2 || (l1n[q] !== bolsillo.a && l1n[q] !== bolsillo.b)) continue;
          const x = px - bolsillo.c[0], y = py - bolsillo.c[1], z = pz - bolsillo.c[2], sdp = x * bolsillo.n[0] + y * bolsillo.n[1] + z * bolsillo.n[2];
          if (sdp < -bolsillo.prof - 1 || sdp > 0 || Math.hypot(x - sdp * bolsillo.n[0], y - sdp * bolsillo.n[1], z - sdp * bolsillo.n[2]) > 2.5 * bolsillo.rad) continue;
          pl = bolsillo;
        } else continue;
        if (!pl) continue;
        const da = cercanoPiel(pl.a)(px, py, pz, gmax + .1)[3]; if (!(da < gmax)) continue;
        const db = cercanoPiel(pl.b)(px, py, pz, 1.3)[3]; if (ci < 0 && !(db < 1.2)) continue;
        // material del de arriba: dentro, más cerca de su piel y (junto a la curva) del lado de arriba de la cinta (si no,
        // por encima del fondo del bolsillo, la parte del pantalón más cercana a la piel de la bata se tomaba por bata)
        cosGd[q] = dentro[q] && da < db && sdc > 0 ? -da : da; ng++;
      }
      if (globalThis.__dbgV) console.log('guarda de la costura: nodos', ng);
    }
    if (bisModo) {
      const usar = costuras.map(cs => planoV >= 8 && listaPlanos.some(pl => pl.completo && !pl.lisa && ((pl.a === cs.a && pl.b === cs.b) || (pl.a === cs.b && pl.b === cs.a))));
      let nb = 0;
      if (usar.some(x => x)) for (let q = 0; q < N; q++) {
        const ci = cosI[q]; if (ci < 0 || !usar[ci]) continue;
        if (bisModo === 'aire' && dentro[q]) continue;
        const cs = costuras[ci], px = o[0] + (q % nx) * H, py = o[1] + (((q / nx) | 0) % ny) * H, pz = o[2] + ((q / sXY) | 0) * H;
        const da = cercanoPiel(cs.a)(px, py, pz, R2 + 2 * H)[3], db = cercanoPiel(cs.b)(px, py, pz, R2 + 2 * H)[3];
        if (!(da < Infinity) || !(db < Infinity)) continue;
        cosSd[q] = (db - da) / 2; cosBis[q] = 1; nb++;
      }
      if (globalThis.__dbgV) console.log('costuras en bisectriz: nodos', nb);
    }
    if (globalThis.__volcar) globalThis.__volcar('costuras', costuras.map(cs => ({ a: etiquetas[cs.a], b: etiquetas[cs.b], P: cs.P.map(p => p.map(x => +x.toFixed(3))), M: cs.M.map(p => p.map(x => +x.toFixed(3))), cerr: cs.cerr })));
    if (globalThis.__dbgV) console.log('costuras lisas', costuras.length, costuras.map(c => etiquetas[c.a] + '-' + etiquetas[c.b] + (c.pl ? '(plano)' : '') + ':' + c.P.length).join(' '));
    dbg('costuras');
  }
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
  // Para los planos completos (versión ≥ 1): quién «ganaba» cada nodo antes de los planos (el color de piel más
  // cercano junto a la piel; el armónico más alto por dentro) y la distancia a la piel del color de arriba.
  // El plano se aplica en TODA la sección que era de esos dos colores (también entre las piernas), y no en la de
  // los demás (manos, cuello…), que no se tocan.
  let gana = null, zonaP = null;
  // Distancia exacta (a los triángulos, no a los nodos de la rejilla) a la piel del color l, solo donde la
  // aproximada D es menor que dmax. La de la rejilla sale en escalones y la pared de la falda salía en terrazas.
  const distExacta = (l, D, dmax, filtro = null) => {
    const cs = 2, idx3 = new Map(), key = (a, b, c) => (a * 73856093) ^ (b * 19349663) ^ (c * 83492791);
    for (const f of porColor[l]) {
      let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let j = 0; j < 3; j++) { const v = 3 * T[3 * f + j]; x0 = Math.min(x0, P[v]); x1 = Math.max(x1, P[v]); y0 = Math.min(y0, P[v + 1]); y1 = Math.max(y1, P[v + 1]); z0 = Math.min(z0, P[v + 2]); z1 = Math.max(z1, P[v + 2]); }
      for (let a = Math.floor(x0 / cs); a <= Math.floor(x1 / cs); a++) for (let b = Math.floor(y0 / cs); b <= Math.floor(y1 / cs); b++) for (let c = Math.floor(z0 / cs); c <= Math.floor(z1 / cs); c++) { const k = key(a, b, c); let L = idx3.get(k); if (!L) idx3.set(k, L = []); L.push(f); }
    }
    const dpt = (px, py, pz, f) => { // distancia punto–triángulo (Ericson)
      const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2];
      const abx = P[b] - P[a], aby = P[b + 1] - P[a + 1], abz = P[b + 2] - P[a + 2], acx = P[c] - P[a], acy = P[c + 1] - P[a + 1], acz = P[c + 2] - P[a + 2];
      const apx = px - P[a], apy = py - P[a + 1], apz = pz - P[a + 2];
      const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; let qx, qy, qz;
      if (d1 <= 0 && d2 <= 0) { qx = P[a]; qy = P[a + 1]; qz = P[a + 2]; }
      else {
        const bpx = px - P[b], bpy = py - P[b + 1], bpz = pz - P[b + 2], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
        const cpx = px - P[c], cpy = py - P[c + 1], cpz = pz - P[c + 2], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
        if (d3 >= 0 && d4 <= d3) { qx = P[b]; qy = P[b + 1]; qz = P[b + 2]; }
        else if (d6 >= 0 && d5 <= d6) { qx = P[c]; qy = P[c + 1]; qz = P[c + 2]; }
        else if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); qx = P[a] + v * abx; qy = P[a + 1] + v * aby; qz = P[a + 2] + v * abz; }
        else if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); qx = P[a] + w * acx; qy = P[a + 1] + w * acy; qz = P[a + 2] + w * acz; }
        else if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); qx = P[b] + w * (P[c] - P[b]); qy = P[b + 1] + w * (P[c + 1] - P[b + 1]); qz = P[b + 2] + w * (P[c + 2] - P[b + 2]); }
        else { const dn = 1 / (va + vb + vc), v = vb * dn, w = vc * dn; qx = P[a] + abx * v + acx * w; qy = P[a + 1] + aby * v + acy * w; qz = P[a + 2] + abz * v + acz * w; }
      }
      return Math.hypot(px - qx, py - qy, pz - qz);
    };
    const R = Math.ceil(dmax / cs); let n = 0;
    for (let q = 0; q < N; q++) {
      if (!dentro[q] || D[q] > dmax || (filtro && !filtro(q))) continue;
      const px = o[0] + (q % nx) * H, py = o[1] + (((q / nx) | 0) % ny) * H, pz = o[2] + ((q / sXY) | 0) * H;
      const a0 = Math.floor(px / cs), b0 = Math.floor(py / cs), c0 = Math.floor(pz / cs); let best = Infinity; const vis = new Set();
      for (let a = a0 - R; a <= a0 + R; a++) for (let b = b0 - R; b <= b0 + R; b++) for (let c = c0 - R; c <= c0 + R; c++) { const L = idx3.get(key(a, b, c)); if (L) for (const f of L) { if (vis.has(f)) continue; vis.add(f); const d = dpt(px, py, pz, f); if (d < best) best = d; } }
      if (best < Infinity) D[q] = best; n++;
    }
    if (globalThis.__dbgV) console.log('distancia exacta', etiquetas[l], 'nodos', n);
  };
  if (planoV >= 1 && listaPlanos.some(pl => pl.completo && !pl.lisa)) {
    const mezclaG = (globalThis.__mezcla ?? 1.7) * H;
    gana = new Uint8Array(N);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const q = id3(i, j, k); if (!dentro[q]) continue;
      if (b1n[q] <= mezclaG) { gana[q] = l1n[q]; continue; }
      let mj = 0, vm = -1; for (let l = 0; l < NL; l++) if (!esDet[l]) { const v = armo(l, i, j, k); if (v > vm) { vm = v; mj = l; } }
      gana[q] = mj;
    }
    for (const pl of listaPlanos) if (pl.completo && !pl.lisa) {
      distancia(pl.a); pl.Da = A.slice();
      // Versión ≥ 3: la distancia a la piel de «a» sale en escalones (la piel se toma en los nodos de la rejilla);
      // se alisa un poco para que la pared interior de la falda salga lisa sin tener que alisar el plano.
      if (planoV >= 7) distExacta(pl.a, pl.Da, globalThis.__daMax ?? 3.5, q => {
        if (gana[q] !== pl.a && gana[q] !== pl.b) return false;
        const sd = (o[0] + (q % nx) * H - pl.c[0]) * pl.n[0] + (o[1] + (((q / nx) | 0) % ny) * H - pl.c[1]) * pl.n[1] + (o[2] + ((q / sXY) | 0) * H - pl.c[2]) * pl.n[2];
        return sd >= -pl.prof - 1 && sd <= 4;
      });
      else if (planoV >= 3) { const D = pl.Da, tb = new Float32Array(N); for (let it = 0; it < (globalThis.__alisaDa ?? 4); it++) for (const st of [1, nx, sXY]) { tb.set(D); for (let q = sXY; q < N - sXY; q++) tb[q] = .25 * D[q - st] + .5 * D[q] + .25 * D[q + st]; D.set(tb); } }
    }
    // Zona del plano (versión ≥ 2): nodos de dentro (no pegados a la piel) donde manda el plano. Ahí el campo ya es
    // exacto (distancia al plano / a la falda), así que no se alisa: si se alisa, el borde de la cara plana se
    // redondea como un cojín.
    if (planoV >= 2 && planoV < 8) {
      zonaP = new Uint8Array(N); const r0z = 1.5 * H;
      for (const pl of listaPlanos) if (pl.completo && !pl.lisa) for (let q = 0; q < N; q++) {
        if (!dentro[q] || (gana[q] !== pl.a && gana[q] !== pl.b) || b1n[q] < r0z) continue;
        const ii = q % nx, jj = ((q / nx) | 0) % ny, kk = (q / sXY) | 0, x = o[0] + ii * H - pl.c[0], y = o[1] + jj * H - pl.c[1], z = o[2] + kk * H - pl.c[2];
        const sd = x * pl.n[0] + y * pl.n[1] + z * pl.n[2];
        if (sd < -pl.prof || sd > (globalThis.__zonaArriba ?? 4) || (planoV >= 3 && planoV !== 5 && planoV < 7 && Math.abs(sd) > (globalThis.__losa ?? 2) * H) || Math.hypot(x - sd * pl.n[0], y - sd * pl.n[1], z - sd * pl.n[2]) > 2.5 * pl.rad) continue;
        zonaP[q] = 1;
      }
    }
    dbg('ganadores y distancias de los planos');
  }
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
        let sd = x * pl.n[0] + y * pl.n[1] + z * pl.n[2];
        if (pl.sim) {
          // Unión simétrica: s > 0 del lado de «a». Cada uno, en su lado, se queda todo salvo la falda del
          // otro; en el lado contrario, solo su falda (piel + grosor «wf»). Lejos de la cabeza, nada.
          if (l !== pl.a && l !== pl.b) continue;
          // cerca de la piel de un tercer color (cuello, bata) no se fuerza nada (cada uno, su campo de siempre)
          const tercero = l1n[i] !== pl.a && l1n[i] !== pl.b;
          if (tercero) continue;
          if (Math.hypot(x, y, z) > 2.2 * pl.rad) continue;
          let s = -Infinity, s2 = Infinity;
          for (const q of pl.sub) { const v = (o[0] + ii * H - q.c[0]) * q.n[0] + (o[1] + jj * H - q.c[1]) * q.n[1] + (o[2] + kk * H - q.c[2]) * q.n[2]; if (v > s) s = v; if (v < s2) s2 = v; }
          if (pl.sub.length > 1 && pl.comb === 'min') s = s2;
          const sl = esA ? s : -s, wf = Math.max(UNI.falda, r0), dOt = l1n[i] === l ? b2n[i] : b1n[i];
          if (sl > 0) { // mi lado: todo, salvo la falda del otro (más cerca de su piel que de la mía y a < wf)
            if (dOt <= wf && dOt < A[i]) F[i] = Math.min(F[i], Math.max(dOt - A[i], -2));
            else F[i] = Math.max(F[i], Math.min(sl, Math.max(dOt - wf, dOt - A[i]), 2));
          } else F[i] = Math.min(2, Math.max(sl, -2, Math.min(wf - A[i], dOt - A[i]))); // lado ajeno: solo mi falda (continuo en el plano)
          cuenta++; continue;
        }
        if (pl.completo && planoV >= 1 && !pl.lisa) {
          // Versión ≥ 1: un solo campo «gA» para los dos colores, continuo a través del plano (antes se mezclaba con
          // max/min con el campo viejo y el salto, al alisar, abombaba la cara: el pantalón salía como un cojín).
          //   encima del plano: gA = +distancia al plano  → del de arriba (a);
          //   debajo: gA = −distancia, salvo la falda: los nodos a menos de «w» de la piel de «a» siguen siendo de «a».
          // El de abajo usa −gA. En la capa pegada a la piel manda la piel (cada color conserva su piel).
          const g0 = gana[i]; if (g0 !== pl.a && g0 !== pl.b) continue;
          if (Math.abs(sd) > 2.5 * pl.rad || Math.hypot(x - sd * pl.n[0], y - sd * pl.n[1], z - sd * pl.n[2]) > 2.5 * pl.rad) continue;
          if (sd < -pl.prof) continue;
          cuenta++;
          if (!esA && l !== pl.b) continue;
          const w = Math.max(pared, r0, globalThis.__falda ?? 0), Da = pl.Da[i];
          // versión ≥ 4: la esquina entre el plano y la pared de la falda se redondea un poco (unión suave, radio «k»):
          // con una arista viva la rejilla la dibuja en dientes de sierra.
          const k = planoV >= 8 ? 0 : planoV >= 4 ? (globalThis.__filete ?? .8) : 0, fw = Math.min(w - Da, 2);
          // versión ≥ 8: cada uno se pasa «delta» mm del plano (el de abajo hacia arriba, el de arriba hacia abajo);
          // luego el plano se corta EXACTO con Manifold (ver «Plano exacto» más abajo).
          if (planoV >= 8) sd += esA ? (globalThis.__delta ?? 3) : -(globalThis.__delta ?? 3);
          let gA;
          if (k > 0) { const h = Math.max(k - Math.abs(sd - fw), 0) / k; gA = Math.max(sd, fw) + h * h * k / 4; gA = Math.max(-2, Math.min(gA, 2)); }
          else gA = sd >= 0 ? Math.min(sd, 2) : Math.max(sd, fw, -2);
          const g = esA ? gA : -gA;
          if (b1n[i] < r0) F[i] = l1n[i] === l ? Math.max(F[i], g) : Math.min(F[i], g);
          else if (esA && sd >= 2) F[i] = Math.max(F[i], g);
          else F[i] = g;
          continue;
        }
        if (pl.completo) {
          if (l1n[i] !== pl.a && l1n[i] !== pl.b) continue;
          if (Math.abs(sd) > 2.5 * pl.rad || Math.hypot(x - sd * pl.n[0], y - sd * pl.n[1], z - sd * pl.n[2]) > 2.5 * pl.rad) continue;
          const w = Math.max(pared, r0), dOt = l1n[i] === l ? b2n[i] : b1n[i];
          if (sd < -pl.prof) continue; // por debajo del borde más bajo: como siempre
          if (esA) {
            if (sd > 0) { if (dOt > r0) F[i] = Math.max(F[i], Math.min(sd, dOt - r0, 2)); }
            else if (A[i] > w) F[i] = Math.min(F[i], Math.max(sd, w - A[i], -2)); // debajo: solo la falda, pegada a su piel
          } else if (l === pl.b) {
            if (sd > 0) { if (A[i] >= r0) F[i] = Math.min(F[i], -Math.min(sd, 2)); }
            else F[i] = Math.max(F[i], Math.min(-sd, dOt - w, 2)); // debajo: todo, menos la falda del de arriba
          }
          cuenta++; continue;
        }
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
    // Costuras lisas: junto a la piel, cerca de una costura, la unión es la superficie lisa de esa costura
    // (mezcla lineal entre R1 y R2 de distancia a la curva con el campo de siempre).
    if (cosI) {
      const R1 = (globalThis.__costuraR1 ?? 1.2), R2 = (globalThis.__costuraR2 ?? 2.4);
      // (globalThis.__empuje mm; 0,4 por defecto con el pulido) En la costura con plano exacto, la superficie de la bata (la de arriba) junto
      // a la costura la pone el pantalón «engordado» que se le resta; si su propia región acaba en la misma superficie,
      // Manifold resta dos superficies casi coincidentes. Con empuje > 0 la región de la bata se pasa un poco y su borde lo pone solo la resta.
      const empuje = planoV >= 8 ? (globalThis.__empuje ?? (pulirOn ? .4 : 0)) : 0;
      const cunaR = pulirOn && planoV >= 8 ? (globalThis.__costuraCuna ?? .8) : 0;
      const cosPeso = globalThis.__costuraPeso ?? 0; // > 0: modo «desempate» (ver abajo)
      const cunaCs = costuras.map(cs => cunaR > 0 && listaPlanos.some(pl => pl.completo && !pl.lisa && ((pl.a === cs.a && pl.b === cs.b) || (pl.a === cs.b && pl.b === cs.a))));
      const empujaCs = costuras.map(cs => empuje > 0 && listaPlanos.some(pl => pl.completo && !pl.lisa && pl.a === l && ((pl.b === cs.a && l === cs.b) || (pl.b === cs.b && l === cs.a))));
      for (let i = 0; i < N; i++) {
        const ci = cosI[i]; if (ci < 0 || F[i] === -1 && dentro[i]) continue;
        const cs = costuras[ci]; if (cs.a !== l && cs.b !== l) continue;
        if (l1n[i] !== cs.a && l1n[i] !== cs.b) continue; // solo donde la piel más cercana es de uno de los dos
        if (!dentro[i] && best1[i] > 2 * H) continue;
        let sd;
        if (cs.pl) { const ii = i % nx, jj = ((i / nx) | 0) % ny, kk = (i / sXY) | 0; sd = (o[0] + ii * H - cs.pl.c[0]) * cs.pl.n[0] + (o[1] + jj * H - cs.pl.c[1]) * cs.pl.n[1] + (o[2] + kk * H - cs.pl.c[2]) * cs.pl.n[2]; if (cs.pl.a !== cs.a) sd = -sd; }
        else sd = cosSd[i];
        // Cuña (globalThis.__costuraCuna mm; por defecto 0,8 con el pulido, solo en costuras con plano exacto): junto a
        // la curva la superficie de unión va casi tangente a la piel (bolsillo bata–pantalón); con la holgura (±h/2)
        // cada pieza acababa 0,4–0,7 mm más allá de la curva y cualquier error se multiplicaba (dientes). Aquí el campo
        // se divide por τ = distancia a la curva / Rc (mín. 0,05): las dos piezas acaban EXACTAMENTE en la curva lisa
        // y la holgura se abre poco a poco (cuña) hasta su valor a Rc de la curva. Además el campo es más empinado
        // junto a la curva, así que su ruido mueve menos la costura.
        if (cunaCs[ci] && !cosBis[i]) { const tau = Math.max(.05, Math.min(1, cosW[i] / cunaR)); sd = sd / tau; }
        const g = Math.max(-2, Math.min(2, (cs.a === l ? sd : -sd) + (empujaCs[ci] ? empuje : 0))), w = Math.min(1, Math.max(0, (R2 - cosW[i]) / (R2 - R1)));
        if (cosPeso > 0 && !cunaCs[ci]) F[i] += cosPeso * w * g; // desempate: la cinta solo decide donde las pieles empatan
        else F[i] = w * g + (1 - w) * F[i];
      }
    }
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (i === 0 || j === 0 || k === 0 || i === nx - 1 || j === ny - 1 || k === nz - 1) F[id3(i, j, k)] = -1;
    // Suavizado del campo por dentro (lejos de la piel): quita los pliegues de la interpolación de la rejilla gruesa.
    const pasadas = globalThis.__blur ?? 4;
    if (pasadas > 0) {
      const lejosB = mezcla, tmpB = Gn; // Gn como buffer temporal
      for (let it = 0; it < pasadas; it++) for (const st of [1, nx, sXY]) {
        tmpB.set(F);
        for (let q = sXY; q < N - sXY; q++) { if (!dentro[q] || best1[q] <= lejosB || (zonaP && zonaP[q])) continue; const a = F[q - st], b = F[q + st]; if (a === -1 || b === -1) continue; tmpB[q] = .25 * a + .5 * F[q] + .25 * b; }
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
    const IT = globalThis.__suave ?? 8, DMIN = SUAVE_DIST * H;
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
  const alisar = (mc, iter, l = -1) => {
    const pos = mc.pos, tri = mc.tri, nv = pos.length / 3, fijoV = new Uint8Array(nv), lejos = FIJO * H;
    for (let v = 0; v < nv; v++) {
      const i = Math.round((pos[3 * v] - o[0]) / H), j = Math.round((pos[3 * v + 1] - o[1]) / H), k = Math.round((pos[3 * v + 2] - o[2]) / H);
      if (i < 1 || j < 1 || k < 1 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) { fijoV[v] = 1; continue; }
      const q = id3(i, j, k); if (!dentro[q] || best1[q] < lejos || (zonaP && zonaP[q] && planoV < 5)) fijoV[v] = 1;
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
    // Versión ≥ 5: el alisado se hace en todas partes (así no queda una fila de triángulos arrugados donde
    // acababa la zona fija) y luego los vértices que estaban en el plano completo vuelven exactamente a él.
    if (planoV >= 5 && planoV < 8 && zonaP && l >= 0) for (const pl of listaPlanos) {
      if (!pl.completo || pl.lisa || (l !== pl.a && l !== pl.b)) continue;
      const s0 = (l === pl.a ? 1 : -1) * holgura / 2, tol = (globalThis.__iman ?? .45) * H;
      for (let v = 0; v < nv; v++) {
        const i = Math.round((pos[3 * v] - o[0]) / H), j = Math.round((pos[3 * v + 1] - o[1]) / H), k = Math.round((pos[3 * v + 2] - o[2]) / H);
        if (i < 1 || j < 1 || k < 1 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) continue;
        const q = id3(i, j, k); if (!zonaP[q] || best1[q] < lejos) continue;
        const sd = (pos[3 * v] - pl.c[0]) * pl.n[0] + (pos[3 * v + 1] - pl.c[1]) * pl.n[1] + (pos[3 * v + 2] - pl.c[2]) * pl.n[2] - s0;
        if (Math.abs(sd) < tol) for (let c = 0; c < 3; c++) pos[3 * v + c] -= sd * pl.n[c];
      }
    }
  };
  // ── Pulido: proyección de los vértices a la isosuperficie de un interpolante SUAVE del campo ──────────────────
  // Los tetraedros marchantes interpolan el campo de forma lineal dentro de cada tetraedro: la superficie sale con
  // pliegues en las caras de los tetraedros (el facetado de «rejilla», triángulos en diagonal/escalera) y, donde la
  // unión va casi tangente a la piel (fondo del bolsillo entre la bata y el pantalón), ese error de 0,05 mm mueve la
  // costura 0,3–0,5 mm (dientes). Aquí, después de marchar y alisar (Taubin), cada vértice se lleva con Newton a la
  // isosuperficie del MISMO campo pero interpolado con un B-spline cúbico (C²) o Catmull-Rom (C¹, interpolante).
  // Las dos piezas de una unión se proyectan sobre el mismo campo (umbral ±holgura/2) → la holgura se mantiene.
  // Seguridad: desplazamiento máximo (__pulirMax, 0,5·paso) y ningún triángulo puede girar (> 60°).
  const pulirInterp = globalThis.__pulirInterp ?? 'b', pulirIter = globalThis.__pulirIter ?? 3;
  const pesos = (t, w) => { // pesos de los 4 nodos (−1, 0, 1, 2) y sus derivadas para la fracción t
    if (pulirInterp === 'cr') { const t2 = t * t, t3 = t2 * t; w[0] = -.5 * t3 + t2 - .5 * t; w[1] = 1.5 * t3 - 2.5 * t2 + 1; w[2] = -1.5 * t3 + 2 * t2 + .5 * t; w[3] = .5 * t3 - .5 * t2; w[4] = -1.5 * t2 + 2 * t - .5; w[5] = 4.5 * t2 - 5 * t; w[6] = -4.5 * t2 + 4 * t + .5; w[7] = 1.5 * t2 - t; }
    else { const s = 1 - t, t2 = t * t, t3 = t2 * t; w[0] = s * s * s / 6; w[1] = (3 * t3 - 6 * t2 + 4) / 6; w[2] = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6; w[3] = t3 / 6; w[4] = -s * s / 2; w[5] = (3 * t2 - 4 * t) / 2; w[6] = (-3 * t2 + 2 * t + 1) / 2; w[7] = t2 / 2; }
  };
  const wx = new Float64Array(8), wy = new Float64Array(8), wz = new Float64Array(8), ev = new Float64Array(4);
  const evaluar = (Fl, x, y, z) => { // valor y gradiente (por mm) del campo suave; false si toca nodos de «fuera» (−1)
    const gx = (x - o[0]) / H, gy = (y - o[1]) / H, gz = (z - o[2]) / H, i0 = Math.floor(gx), j0 = Math.floor(gy), k0 = Math.floor(gz);
    if (i0 < 1 || j0 < 1 || k0 < 1 || i0 > nx - 3 || j0 > ny - 3 || k0 > nz - 3) return false;
    pesos(gx - i0, wx); pesos(gy - j0, wy); pesos(gz - k0, wz);
    let f = 0, fx = 0, fy = 0, fz = 0;
    for (let c = 0; c < 4; c++) for (let b = 0; b < 4; b++) {
      const base = id3(i0 - 1, j0 - 1 + b, k0 - 1 + c), wyz = wy[b] * wz[c], dyz = wy[4 + b] * wz[c], ydz = wy[b] * wz[4 + c];
      for (let a = 0; a < 4; a++) { const v = Fl[base + a]; if (v === -1) return false; f += wx[a] * wyz * v; fx += wx[4 + a] * wyz * v; fy += wx[a] * dyz * v; fz += wx[a] * ydz * v; }
    }
    ev[0] = f; ev[1] = fx / H; ev[2] = fy / H; ev[3] = fz / H; return true;
  };
  const estPulir = { movidos: 0, vueltos: 0, t: 0 };
  const proyectar = (mc, Fl, u, l) => {
    const t0p = performance.now(), pos = mc.pos, tri = mc.tri, nv = pos.length / 3, nuevo = pos.slice();
    const dmax = (globalThis.__pulirMax ?? .5) * H, paso1 = .35 * H; let mov = 0;
    for (let v = 0; v < nv; v++) {
      const x0 = pos[3 * v], y0 = pos[3 * v + 1], z0 = pos[3 * v + 2];
      const i = Math.round((x0 - o[0]) / H), j = Math.round((y0 - o[1]) / H), k = Math.round((z0 - o[2]) / H);
      if (i < 1 || j < 1 || k < 1 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) continue;
      const q = id3(i, j, k); if (!dentro[q] && best1[q] > 2 * H) continue; // fuera del sólido: no importa
      let x = x0, y = y0, z = z0, ok = true;
      for (let it = 0; it < pulirIter; it++) {
        if (!evaluar(Fl, x, y, z)) { ok = false; break; }
        const g2 = ev[1] * ev[1] + ev[2] * ev[2] + ev[3] * ev[3]; if (g2 < .04) { ok = false; break; }
        let s = (ev[0] - u) / g2, dx = -s * ev[1], dy = -s * ev[2], dz = -s * ev[3]; const ls = Math.hypot(dx, dy, dz);
        if (ls > paso1) { const f2 = paso1 / ls; dx *= f2; dy *= f2; dz *= f2; }
        x += dx; y += dy; z += dz; if (ls < 1e-4) break;
      }
      if (!ok) continue;
      let dx = x - x0, dy = y - y0, dz = z - z0; const lm = Math.hypot(dx, dy, dz);
      if (lm > dmax) continue; // lejos de la isosuperficie suave: algo raro (nodos −1, pliegues), no se toca
      nuevo[3 * v] = x; nuevo[3 * v + 1] = y; nuevo[3 * v + 2] = z; mov++;
    }
    let rev = 0;
    for (let pasada = 0; pasada < 4; pasada++) { // ningún triángulo puede girar más de 60°
      let cambio = 0;
      for (let t = 0; t < tri.length; t += 3) {
        const a = 3 * tri[t], b = 3 * tri[t + 1], c = 3 * tri[t + 2];
        const n0x = (pos[b + 1] - pos[a + 1]) * (pos[c + 2] - pos[a + 2]) - (pos[b + 2] - pos[a + 2]) * (pos[c + 1] - pos[a + 1]), n0y = (pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2]), n0z = (pos[b] - pos[a]) * (pos[c + 1] - pos[a + 1]) - (pos[b + 1] - pos[a + 1]) * (pos[c] - pos[a]);
        const n1x = (nuevo[b + 1] - nuevo[a + 1]) * (nuevo[c + 2] - nuevo[a + 2]) - (nuevo[b + 2] - nuevo[a + 2]) * (nuevo[c + 1] - nuevo[a + 1]), n1y = (nuevo[b + 2] - nuevo[a + 2]) * (nuevo[c] - nuevo[a]) - (nuevo[b] - nuevo[a]) * (nuevo[c + 2] - nuevo[a + 2]), n1z = (nuevo[b] - nuevo[a]) * (nuevo[c + 1] - nuevo[a + 1]) - (nuevo[b + 1] - nuevo[a + 1]) * (nuevo[c] - nuevo[a]);
        const l0 = Math.hypot(n0x, n0y, n0z), l1 = Math.hypot(n1x, n1y, n1z); if (l0 < 1e-12) continue;
        if (l1 > 1e-12 && n0x * n1x + n0y * n1y + n0z * n1z > .5 * l0 * l1) continue;
        for (const w of [a, b, c]) if (nuevo[w] !== pos[w] || nuevo[w + 1] !== pos[w + 1] || nuevo[w + 2] !== pos[w + 2]) { nuevo[w] = pos[w]; nuevo[w + 1] = pos[w + 1]; nuevo[w + 2] = pos[w + 2]; cambio++; }
      }
      rev += cambio; if (!cambio) break;
    }
    pos.set(nuevo);
    estPulir.movidos += mov; estPulir.vueltos += rev; estPulir.t += performance.now() - t0p;
    if (globalThis.__dbgV) console.log('pulido', etiquetas[l], 'umbral', u.toFixed(2), 'vértices', nv, 'movidos', mov, 'vueltos', rev, ((performance.now() - t0p) / 1000).toFixed(2) + ' s');
  };
  // ── Bolsillos 'p'/'s': proyección EXACTA de la superficie de unión junto a las costuras ─────────────────────────
  // f(x) = (dO − dL)/|nO − nL| con dL = distancia exacta a la piel propia, dO = a la de cualquier otro color (no detalle,
  // no incrustación), n = dirección desde el punto más cercano. Es la distancia (con signo) a la bisectriz de las dos
  // pieles. Cada vértice con las dos pieles a < R2 se lleva con Newton a f = umbral (±holgura/2); entre R1 y R2 el
  // desplazamiento se mezcla con el de siempre. Seguridad: máximo __bolMax·paso y ningún triángulo gira > 60°.
  const proyExacta = (mc, l, u) => {
    if (!exactoQ || esDet[l] || esInc(l)) return mc;
    const t0b = performance.now(), R1 = globalThis.__bolR1 ?? .5, R2 = globalThis.__bolR2 ?? 1.1, dmax = (globalThis.__bolMax ?? .8) * H, itMax = globalThis.__bolIter ?? 2;
    let pos = mc.pos, tri = mc.tri; let nv = pos.length / 3;
    const nodo = (x, y, z) => { const i = Math.round((x - o[0]) / H), j = Math.round((y - o[1]) / H), k = Math.round((z - o[2]) / H); if (i < 1 || j < 1 || k < 1 || i >= nx - 1 || j >= ny - 1 || k >= nz - 1) return -1; return id3(i, j, k); };
    const R2c = globalThis.__bolCand ?? R2, subD = globalThis.__bolSubD ?? .6;
    const cand = v => { const q = nodo(pos[3 * v], pos[3 * v + 1], pos[3 * v + 2]); return q >= 0 && best2[q] < R2c && (dentro[q] || best1[q] < 2 * H); };
    const candS = v => { const q = nodo(pos[3 * v], pos[3 * v + 1], pos[3 * v + 2]); return q >= 0 && best2[q] < R2c && best1[q] < subD; };
    // 's': subdivisión 1→4 (con 1→2 / 1→3 en los triángulos de transición: sin grietas) de la banda
    if (bolS) for (let nivel = 0; nivel < (globalThis.__bolSubN ?? 1); nivel++) {
      const enB = new Uint8Array(nv); for (let v = 0; v < nv; v++) enB[v] = candS(v) ? 1 : 0;
      const mid = new Map(); let np = nv; const extra = [];
      const lmin = globalThis.__bolLmin ?? .12;
      const corta = (a, b) => { if (!enB[a] && !enB[b]) return -1; const dx = pos[3 * a] - pos[3 * b], dy = pos[3 * a + 1] - pos[3 * b + 1], dz = pos[3 * a + 2] - pos[3 * b + 2]; if (dx * dx + dy * dy + dz * dz < lmin * lmin) return -1; const k = a < b ? a * 4294967296 + b : b * 4294967296 + a; let m = mid.get(k); if (m === undefined) { m = np++; mid.set(k, m); extra.push((pos[3 * a] + pos[3 * b]) / 2, (pos[3 * a + 1] + pos[3 * b + 1]) / 2, (pos[3 * a + 2] + pos[3 * b + 2]) / 2); } return m; };
      const nt = [];
      for (let t = 0; t < tri.length; t += 3) {
        const a = tri[t], b = tri[t + 1], c = tri[t + 2], mab = corta(a, b), mbc = corta(b, c), mca = corta(c, a), k = (mab >= 0) + (mbc >= 0) + (mca >= 0);
        if (k === 0) nt.push(a, b, c);
        else if (k === 3) nt.push(a, mab, mca, mab, b, mbc, mca, mbc, c, mab, mbc, mca);
        else if (k === 1) { if (mab >= 0) nt.push(a, mab, c, mab, b, c); else if (mbc >= 0) nt.push(a, b, mbc, a, mbc, c); else nt.push(a, b, mca, mca, b, c); }
        else { // dos aristas partidas: rotar para que la NO partida sea c→a
          let A = a, B = b, C = c, m1 = mab, m2 = mbc;
          if (mab < 0) { A = b; B = c; C = a; m1 = mbc; m2 = mca; } else if (mbc < 0) { A = c; B = a; C = b; m1 = mca; m2 = mab; }
          nt.push(A, m1, C, m1, B, m2, m1, m2, C);
        }
      }
      if (!extra.length) break;
      const p2 = new Float32Array(np * 3); p2.set(pos); p2.set(extra, nv * 3); pos = p2; tri = Uint32Array.from(nt); nv = np; bolEst.sub += extra.length / 3;
    }
    const dl = new Float64Array(NL), ql = new Float64Array(3 * NL), nuevo = pos.slice(); let mov = 0;
    for (let v = 0; v < nv; v++) {
      if (!cand(v)) continue;
      const x0 = pos[3 * v], y0 = pos[3 * v + 1], z0 = pos[3 * v + 2]; let x = x0, y = y0, z = z0, w = -1, ok = true;
      // radio de búsqueda: lo justo (el coste crece con el cubo del radio)
      let Rb = Math.min(R2 + .3, best2[nodo(x0, y0, z0)] + .6 * H + .05);
      for (let it = 0; it < itMax; it++) {
        exactoQ(x, y, z, Rb, dl, ql);
        let dO = Infinity, lo = -1; for (let q = 0; q < NL; q++) if (q !== l && !esDet[q] && !esInc(q) && dl[q] < dO) { dO = dl[q]; lo = q; }
        const dL = dl[l];
        if (!(dL < Infinity) || lo < 0) { ok = false; break; }
        if (it === 0) { w = Math.min(1, Math.max(0, (R2 - Math.max(dL, dO)) / (R2 - R1))); if (w <= 0) { ok = false; break; } }
        let gx = 0, gy = 0, gz = 0;
        if (dO > 1e-5) { gx += (x - ql[3 * lo]) / dO; gy += (y - ql[3 * lo + 1]) / dO; gz += (z - ql[3 * lo + 2]) / dO; }
        if (dL > 1e-5) { gx -= (x - ql[3 * l]) / dL; gy -= (y - ql[3 * l + 1]) / dL; gz -= (z - ql[3 * l + 2]) / dL; }
        const gl = Math.hypot(gx, gy, gz); if (gl < .3) { ok = false; break; }
        const f = (dO - dL) / gl - u; let s = Math.max(-.35 * H, Math.min(.35 * H, f));
        x -= s * gx / gl; y -= s * gy / gl; z -= s * gz / gl; if (Math.abs(f) < 2e-3) break;
        Rb = Math.max(dL, dO) + Math.abs(s) + .05;
      }
      if (!ok) continue;
      const dx = x - x0, dy = y - y0, dz = z - z0; if (Math.hypot(dx, dy, dz) > dmax) continue;
      nuevo[3 * v] = x0 + w * dx; nuevo[3 * v + 1] = y0 + w * dy; nuevo[3 * v + 2] = z0 + w * dz; mov++;
    }
    let rev = 0;
    for (let pasada = 0; pasada < 4; pasada++) { // ningún triángulo puede girar más de 60°
      let cambio = 0;
      for (let t = 0; t < tri.length; t += 3) {
        const a = 3 * tri[t], b = 3 * tri[t + 1], c = 3 * tri[t + 2];
        const n0x = (pos[b + 1] - pos[a + 1]) * (pos[c + 2] - pos[a + 2]) - (pos[b + 2] - pos[a + 2]) * (pos[c + 1] - pos[a + 1]), n0y = (pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[b] - pos[a]) * (pos[c + 2] - pos[a + 2]), n0z = (pos[b] - pos[a]) * (pos[c + 1] - pos[a + 1]) - (pos[b + 1] - pos[a + 1]) * (pos[c] - pos[a]);
        const n1x = (nuevo[b + 1] - nuevo[a + 1]) * (nuevo[c + 2] - nuevo[a + 2]) - (nuevo[b + 2] - nuevo[a + 2]) * (nuevo[c + 1] - nuevo[a + 1]), n1y = (nuevo[b + 2] - nuevo[a + 2]) * (nuevo[c] - nuevo[a]) - (nuevo[b] - nuevo[a]) * (nuevo[c + 2] - nuevo[a + 2]), n1z = (nuevo[b] - nuevo[a]) * (nuevo[c + 1] - nuevo[a + 1]) - (nuevo[b + 1] - nuevo[a + 1]) * (nuevo[c] - nuevo[a]);
        const l0 = Math.hypot(n0x, n0y, n0z), l1 = Math.hypot(n1x, n1y, n1z); if (l0 < 1e-12) continue;
        if (l1 > 1e-12 && n0x * n1x + n0y * n1y + n0z * n1z > .5 * l0 * l1) continue;
        for (const w of [a, b, c]) if (nuevo[w] !== pos[w] || nuevo[w + 1] !== pos[w + 1] || nuevo[w + 2] !== pos[w + 2]) { nuevo[w] = pos[w]; nuevo[w + 1] = pos[w + 1]; nuevo[w + 2] = pos[w + 2]; cambio++; }
      }
      rev += cambio; if (!cambio) break;
    }
    bolEst.movidos += mov; bolEst.vueltos += rev; bolEst.tProy += (performance.now() - t0b) / 1000;
    if (globalThis.__dbgV) console.log('bolsillos: proyección', etiquetas[l], 'umbral', u.toFixed(2), 'vértices', nv, 'movidos', mov, 'vueltos', rev, ((performance.now() - t0b) / 1000).toFixed(2) + ' s');
    return { pos: nuevo, tri };
  };
  // ── Incrustaciones: construcción de los prismas ─────────────────────────────────────────────────────────────
  // Por cada grupo de incrustaciones que se tocan (p. ej. solapa + cuello en V) se usa UNA dirección de
  // extrusión d (normal media de sus pieles): así la cara común entre las dos es el mismo plano en las dos piezas.
  // Para cada incrustación:
  //   1. Contorno: aristas del borde de su color (con el color a la izquierda), partido en «cadenas» según el
  //      color vecino. Cada cadena se proyecta en el plano ⟂ d, se alisa (gaussiana σ = __incSigma, extremos
  //      fijos) y se simplifica en tramos rectos (Douglas–Peucker, tolerancia __incEps). Una cadena compartida
  //      por dos incrustaciones se calcula una sola vez → las dos usan exactamente los mismos tramos.
  //   2. Apertura morfológica (encoger y volver a engordar __incAbrir con esquinas en inglete): quita las
  //      «pestañitas» (picos y tiras más finos que 2·__incAbrir) sin redondear las esquinas.
  //   3. Planos de unión ya existentes (cuello–cara) que cortan al grupo: la incrustación se recorta con ellos.
  //      (Opcional, __incEnsanche > 0, APAGADO: ensanchar el contorno junto a esos planos. Probado con 1,5 y 4 mm:
  //      empeora, la tira ensanchada queda bajo la piel de la bata y salen láminas finas.)
  //   4. Fondo: plano ⟂ d a __incGrosor por debajo del punto más hondo de su piel (fondo plano paralelo a la piel;
  //      con las paredes paralelas a d, la pieza se imprime apoyada en el fondo sin voladizos).
  //   5. Tapa: un «terreno» un poco por encima de su propia piel (__incTapa), para no comerse lo que haya encima
  //      (el tubo del estetoscopio sobre la solapa).
  // Devuelve l → { menos: prisma encogido holgura/2 (la pieza), mas: engordado holgura/2 (lo que se resta). }
  const construirIncrustaciones = gg => {
    const sig = globalThis.__incSigma ?? .6, eps = globalThis.__incEps ?? .25, grosor = globalThis.__incGrosor ?? 1.0;
    const abrir = globalThis.__incAbrir ?? .5, tapa = globalThis.__incTapa ?? .25, celda = .3, ensanche = globalThis.__incEnsanche ?? 0, h2 = holgura / 2;
    const fondoV = globalThis.__incFondo ?? 'plano'; // 'plano' (⟂ d) | 'ajustado' (plano medio de la piel) | 'tejado' (dos planos)
    const res = new Map(), incs = [...incSet];
    // grupos (incrustaciones que comparten borde)
    const gp = new Map(incs.map(l => [l, l])), raizG = x => { while (gp.get(x) !== x) x = gp.get(x); return x; };
    for (const l of incs) for (const f of porColor[l]) for (let j = 0; j < 3; j++) { const g = G[3 * f + j]; if (g < 0) continue; const q = lab[(g / 3) | 0]; if (q !== l && incSet.has(q)) { const x = raizG(l), y = raizG(q); if (x !== y) gp.set(x, y); } }
    const grupos = new Map(); for (const l of incs) { const r = raizG(l); if (!grupos.has(r)) grupos.set(r, []); grupos.get(r).push(l); }
    const conPlano = (l, k) => k < 0 || listaPlanos.some(pl => !pl.completo && ((pl.a === l && pl.b === k) || (pl.a === k && pl.b === l)));
    for (const grupo of grupos.values()) {
      // dirección de extrusión y marco (e1, e2, d), dextrógiro
      const d = [0, 0, 0];
      for (const l of grupo) for (const f of porColor[l]) { const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2]; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2]; d[0] += uy * wz - uz * wy; d[1] += uz * wx - ux * wz; d[2] += ux * wy - uy * wx; }
      { const n = Math.hypot(...d) || 1; for (let q = 0; q < 3; q++) d[q] /= n; }
      const ax = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0];
      let e1 = [ax[1] * d[2] - ax[2] * d[1], ax[2] * d[0] - ax[0] * d[2], ax[0] * d[1] - ax[1] * d[0]]; { const n = Math.hypot(...e1); e1 = e1.map(x => x / n); }
      const e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
      const uv = v => [P[3 * v] * e1[0] + P[3 * v + 1] * e1[1] + P[3 * v + 2] * e1[2], P[3 * v] * e2[0] + P[3 * v + 1] * e2[1] + P[3 * v + 2] * e2[2]];
      const alt = v => P[3 * v] * d[0] + P[3 * v + 1] * d[1] + P[3 * v + 2] * d[2];
      const cache = new Map(); // cadenas ya procesadas (clave canónica)
      // alisar + Douglas–Peucker de una cadena abierta (extremos fijos) o cerrada
      const dp = (Q, i0, i1, out) => {
        const a = Q[i0], b = Q[i1], tx = b[0] - a[0], ty = b[1] - a[1], L = Math.hypot(tx, ty) || 1e-9; let im = -1, dm = eps;
        for (let i = i0 + 1; i < i1; i++) { const dd = Math.abs(tx * (Q[i][1] - a[1]) - ty * (Q[i][0] - a[0])) / L; if (dd > dm) { dm = dd; im = i; } }
        if (im < 0) { out.push(b); return; } dp(Q, i0, im, out); dp(Q, im, i1, out);
      };
      const procesar = (pts, cerrada) => {
        // remuestreo cada 0,15 mm
        const ac = [0]; for (let i = 1; i < pts.length; i++) ac.push(ac[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        const Lg = ac[ac.length - 1]; if (Lg < 1e-6) return [pts[0], pts[pts.length - 1]];
        const n = Math.max(2, Math.round(Lg / .15)), R = []; let j = 0;
        for (let t = 0; t <= n; t++) { const s = t * Lg / n; while (j < ac.length - 2 && ac[j + 1] < s) j++; const w = (s - ac[j]) / ((ac[j + 1] - ac[j]) || 1); R.push([pts[j][0] + w * (pts[j + 1][0] - pts[j][0]), pts[j][1] + w * (pts[j + 1][1] - pts[j][1])]); }
        if (cerrada) R.pop();
        const m = R.length, sg = sig / (Lg / n), rad = Math.ceil(3 * sg), ker = []; for (let i = -rad; i <= rad; i++) ker.push(Math.exp(-i * i / (2 * sg * sg || 1)));
        const S2 = R.map((_, i) => {
          if (!cerrada && (i === 0 || i === m - 1)) return R[i].slice();
          let x = 0, y = 0, ws = 0;
          for (let k = -rad; k <= rad; k++) {
            let q = i + k, px, py;
            if (cerrada) { q = ((q % m) + m) % m; px = R[q][0]; py = R[q][1]; }
            else if (q < 0) { const r1 = Math.min(m - 1, -q); px = 2 * R[0][0] - R[r1][0]; py = 2 * R[0][1] - R[r1][1]; } // reflexión impar: el extremo no se mueve
            else if (q >= m) { const r2 = 2 * (m - 1) - q; px = 2 * R[m - 1][0] - R[Math.max(0, r2)][0]; py = 2 * R[m - 1][1] - R[Math.max(0, r2)][1]; }
            else { px = R[q][0]; py = R[q][1]; }
            const w = ker[k + rad]; x += w * px; y += w * py; ws += w;
          }
          return [x / ws, y / ws];
        });
        if (!cerrada) { const out = [S2[0]]; dp(S2, 0, m - 1, out); return out; }
        // cerrada: se parte en el punto 0 y el más lejano
        let im = 0, dm = -1; for (let i = 0; i < m; i++) { const dd = (S2[i][0] - S2[0][0]) ** 2 + (S2[i][1] - S2[0][1]) ** 2; if (dd > dm) { dm = dd; im = i; } }
        const Q = [...S2, S2[0]], out = [Q[0]]; dp(Q, 0, im, out); dp(Q, im, m, out); return out;
      };
      // contorno de cada incrustación
      // puntos de la piel de cada incrustación del grupo, proyectados (u, v) y con su altura, en una tabla de 1 mm
      const ptsDe = new Map();
      for (const l of grupo) {
        const vs = new Set(); for (const f of porColor[l]) for (let j = 0; j < 3; j++) vs.add(T[3 * f + j]);
        const tabla = new Map(); for (const v of vs) { const p = uv(v), k = Math.floor(p[0]) + ',' + Math.floor(p[1]); if (!tabla.has(k)) tabla.set(k, []); tabla.get(k).push([p[0], p[1], alt(v)]); }
        ptsDe.set(l, tabla);
      }
      // Piel ajena justo encima (a menos de 3 mm a lo largo de d): la piel de la incrustación que queda tapada por
      // otro color (el canto enrollado de la bata o de la solapa por encima del cuello en V) no cuenta para colocar
      // las paredes ni la tapa; si contara, la pieza se llevaría una lámina finísima metida bajo el canto.
      const tapadaPor = new Map(); // celda (0,3 mm) → alturas de piel de otros colores
      if (globalThis.__incTapada ?? true) {
        let bu0 = Infinity, bu1 = -Infinity, bv0 = Infinity, bv1 = -Infinity, bh0 = Infinity, bh1 = -Infinity;
        for (const tb of ptsDe.values()) for (const L of tb.values()) for (const [x, y, h] of L) { bu0 = Math.min(bu0, x); bu1 = Math.max(bu1, x); bv0 = Math.min(bv0, y); bv1 = Math.max(bv1, y); bh0 = Math.min(bh0, h); bh1 = Math.max(bh1, h); }
        const gs = new Set(grupo), cl = .3;
        const separados = new Set(); for (const pl of listaPlanos) if (!pl.completo) { if (gs.has(pl.a) && !gs.has(pl.b)) separados.add(pl.b); if (gs.has(pl.b) && !gs.has(pl.a)) separados.add(pl.a); }
        for (let f = 0; f < nf; f++) {
          if (gs.has(lab[f]) || separados.has(lab[f])) continue; // (los separados por un plano de unión no tapan: el plano manda)
          const a = T[3 * f], b = T[3 * f + 1], c = T[3 * f + 2], pa = uv(a), pb = uv(b), pc = uv(c), ha = alt(a), hb = alt(b), hc = alt(c);
          if (Math.max(pa[0], pb[0], pc[0]) < bu0 - 1 || Math.min(pa[0], pb[0], pc[0]) > bu1 + 1 || Math.max(pa[1], pb[1], pc[1]) < bv0 - 1 || Math.min(pa[1], pb[1], pc[1]) > bv1 + 1 || Math.max(ha, hb, hc) < bh0 || Math.min(ha, hb, hc) > bh1 + 4) continue;
          const n = Math.max(1, Math.ceil(Math.max(Math.hypot(pb[0] - pa[0], pb[1] - pa[1]), Math.hypot(pc[0] - pa[0], pc[1] - pa[1])) / (cl * .5)));
          for (let s2 = 0; s2 <= n; s2++) for (let t = 0; s2 + t <= n; t++) {
            const x = pa[0] + (s2 * (pb[0] - pa[0]) + t * (pc[0] - pa[0])) / n, y = pa[1] + (s2 * (pb[1] - pa[1]) + t * (pc[1] - pa[1])) / n, h = ha + (s2 * (hb - ha) + t * (hc - ha)) / n;
            const k = Math.round(x / cl) + ',' + Math.round(y / cl); let L = tapadaPor.get(k); if (!L) tapadaPor.set(k, L = []); L.push(h);
          }
        }
        for (const tb of ptsDe.values()) for (const [k, L] of tb) tb.set(k, L.filter(([x, y, h]) => { const A = tapadaPor.get(Math.round(x / cl) + ',' + Math.round(y / cl)); return !A || !A.some(z => z > h + .2 && z < h + 3); }));
      }
      const cerca = (l, a, b, r) => { const out = [], tb = ptsDe.get(l); if (!tb) return out; for (let i = Math.floor(Math.min(a[0], b[0]) - r); i <= Math.floor(Math.max(a[0], b[0]) + r); i++) for (let j = Math.floor(Math.min(a[1], b[1]) - r); j <= Math.floor(Math.max(a[1], b[1]) + r); j++) { const L = tb.get(i + ',' + j); if (L) out.push(...L); } return out; };
      // Posición de cada tramo recto: se desplaza en paralelo hasta que TODA la piel de la incrustación quede dentro
      // (si la pared cae justo sobre un escalón casi paralelo a d — el canto levantado de la solapa — se lo comería
      // y dejaría al vecino una lámina finísima). Entre dos incrustaciones, la pared va entre las dos pieles; si se
      // solapan (una pasa por encima de la otra), manda la de encima. Devuelve el desplazamiento según la normal
      // derecha del sentido canónico del tramo.
      const muro = (Q, izq, der) => {
        const w = new Float64Array(Q.length - 1), lim = .6, ven = .9, adentro = globalThis.__incAdentro ?? 2.5; // (hacia dentro se busca más lejos: la piel tapada no cuenta)
        for (let i = 0; i + 1 < Q.length; i++) {
          const a = Q[i], b = Q[i + 1], tx = b[0] - a[0], ty = b[1] - a[1], L = Math.hypot(tx, ty); if (L < 1e-6) continue;
          const nx2 = ty / L, ny2 = -tx / L; // normal derecha
          // lado = -1: el color va a la izquierda (dentro = sd < 0); +1: a la derecha
          const medir = (l, lado) => { let mx = -Infinity, mn = Infinity, hs = -Infinity; for (const [x, y, h] of cerca(l, a, b, adentro)) { const t = ((x - a[0]) * tx + (y - a[1]) * ty) / (L * L); if (t < 0 || t > 1) continue; const sd = (x - a[0]) * nx2 + (y - a[1]) * ny2, hacia = sd * lado; if (hacia > adentro || hacia < -ven) continue; /* hacia = profundidad dentro de su color */ mx = Math.max(mx, sd); mn = Math.min(mn, sd); hs = Math.max(hs, h); } return { mx, mn, h: hs }; }; // h = la más alta
          const I = incSet.has(izq) ? medir(izq, -1) : null, D2 = incSet.has(der) ? medir(der, 1) : null;
          let x = 0;
          if (I && D2) { const lo = I.mx, hi = D2.mn; x = lo <= hi ? (lo + hi) / 2 : (I.h >= D2.h ? lo : hi); if (!isFinite(x)) x = isFinite(lo) ? lo : isFinite(hi) ? hi : 0; x = Math.max(-lim, Math.min(lim, x)); }
          else if (I) x = isFinite(I.mx) ? Math.max(-adentro, Math.min(lim, I.mx)) : 0;
          else if (D2) x = isFinite(D2.mn) ? Math.max(-lim, Math.min(adentro, D2.mn)) : 0;
          w[i] = x;
        }
        return w;
      };
      // Tramos del borde pegados (< 1,2 mm) a un plano de unión que corta al grupo (el del cuello con la cara): la tira
      // de otro color que queda entre la incrustación y el plano sería una lámina finísima; la incrustación llega
      // hasta el plano y el plano manda.
      const planosG = listaPlanos.filter(pl => !pl.completo && grupo.includes(pl.a) !== grupo.includes(pl.b));
      const cercaDePlano = vs => planosG.some(pl => vs.every(v => Math.abs((P[3 * v] - pl.c[0]) * pl.n[0] + (P[3 * v + 1] - pl.c[1]) * pl.n[1] + (P[3 * v + 2] - pl.c[2]) * pl.n[2]) < (globalThis.__incCercaPlano ?? 2.5)));
      const ajusteMuro = globalThis.__incMuro ?? true;
      const datos = [];
      for (const l of grupo) {
        const sale = new Map(); // vértice → [[siguiente, color vecino], …]
        for (const f of porColor[l]) for (let j = 0; j < 3; j++) {
          const g = G[3 * f + j], q = g < 0 ? -1 : (g / 3) | 0; if (q >= 0 && lab[q] === l) continue;
          const u = T[3 * f + j], v = T[3 * f + (j + 1) % 3]; if (!sale.has(u)) sale.set(u, []); sale.get(u).push([v, q < 0 ? -1 : lab[q]]);
        }
        const lazos = [];
        for (const s0 of [...sale.keys()]) {
          while (sale.get(s0)?.length) {
            const lz = []; let cur = s0;
            for (let guard = 0; guard < 1e6; guard++) { const L = sale.get(cur); if (!L || !L.length) break; const [v, k] = L.pop(); lz.push([cur, k]); cur = v; if (cur === s0) break; }
            if (lz.length >= 6) lazos.push(lz);
          }
        }
        const polis = [], bandas = [];
        for (const lz of lazos) {
          const n = lz.length; let i0 = -1; for (let i = 0; i < n; i++) if (lz[i][1] !== lz[(i - 1 + n) % n][1]) { i0 = i; break; }
          const cadenas = [];
          if (i0 < 0) cadenas.push({ vs: [...lz.map(x => x[0]), lz[0][0]], k: lz[0][1], cerrada: true });
          else { let cad = null; for (let t = 0; t <= n; t++) { const i = (i0 + t) % n; if (t === n || (cad && lz[i][1] !== cad.k)) { cad.vs.push(lz[i][0]); cadenas.push(cad); cad = null; if (t === n) break; } if (!cad) cad = { vs: [lz[i][0]], k: lz[i][1], cerrada: false }; else cad.vs.push(lz[i][0]); } }
          const segs = []; // tramos del lazo en el sentido de l: [a, b, desplazamiento hacia fuera]
          for (const c of cadenas) {
            const A = c.vs[0], B = c.vs[c.vs.length - 1], par = Math.min(l, c.k) + '-' + Math.max(l, c.k);
            const clave = c.cerrada ? par + 'c' + Math.min(...c.vs) : par + ':' + Math.min(A, B) + ':' + Math.max(A, B) + ':' + c.vs.length;
            const rev = !c.cerrada && A > B; let E = cache.get(clave);
            if (!E) { const vs = rev ? [...c.vs].reverse() : c.vs, Q = procesar(vs.map(uv), c.cerrada); E = { Q, w: ajusteMuro ? (rev ? muro(Q, c.k, l) : muro(Q, l, c.k)) : new Float64Array(Q.length - 1) }; cache.set(clave, E); }
            const Qd = rev ? [...E.Q].reverse() : E.Q, wd = rev ? Array.from(E.w).reverse().map(x => -x) : Array.from(E.w);
            const todoPlano = conPlano(l, c.k), uvC = planosG.length ? c.vs.map(v => [v, uv(v)]) : [];
            const vCerca = q => { let bv = -1, bd = Infinity; for (const [v, p2] of uvC) { const dd = (p2[0] - q[0]) ** 2 + (p2[1] - q[1]) ** 2; if (dd < bd) { bd = dd; bv = v; } } return bv; };
            if (ensanche > 0 && (todoPlano || planosG.length)) for (let i = 0; i + 1 < Qd.length; i++) { // banda hacia fuera (a la derecha del sentido de avance)
              const a = Qd[i], b = Qd[i + 1], tx = b[0] - a[0], ty = b[1] - a[1], L = Math.hypot(tx, ty); if (L < 1e-6) continue;
              if (!todoPlano && !cercaDePlano([vCerca(a), vCerca(b), vCerca([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])])) continue;
              const nx2 = ty / L * ensanche, ny2 = -tx / L * ensanche; bandas.push([a, [a[0] + nx2, a[1] + ny2], [b[0] + nx2, b[1] + ny2], b]); // (antihorario)
            }
            for (let i = 0; i + 1 < Qd.length; i++) if (Math.hypot(Qd[i + 1][0] - Qd[i][0], Qd[i + 1][1] - Qd[i][1]) > 1e-6) segs.push([Qd[i], Qd[i + 1], wd[i]]);
          }
          // vértices = cortes de las rectas desplazadas consecutivas (esquina limpia entre tramos, en la bisectriz)
          const poli = [], m = segs.length;
          for (let i = 0; i < m; i++) {
            const [a0, b0, w0] = segs[(i - 1 + m) % m], [a1, b1, w1] = segs[i];
            const t0 = [b0[0] - a0[0], b0[1] - a0[1]], t1 = [b1[0] - a1[0], b1[1] - a1[1]], l0 = Math.hypot(...t0), l1 = Math.hypot(...t1);
            const n0 = [t0[1] / l0, -t0[0] / l0], n1 = [t1[1] / l1, -t1[0] / l1], c0 = n0[0] * a0[0] + n0[1] * a0[1] + w0, c1 = n1[0] * a1[0] + n1[1] * a1[1] + w1;
            const det = n0[0] * n1[1] - n0[1] * n1[0];
            if (Math.abs(det) > .14) poli.push([(c0 * n1[1] - c1 * n0[1]) / det, (n0[0] * c1 - n1[0] * c0) / det]);
            else { const nn = [n0[0] + n1[0], n0[1] + n1[1]], ln = Math.hypot(...nn) || 1; poli.push([a1[0] + nn[0] / ln * (w0 + w1) / 2, a1[1] + nn[1] / ln * (w0 + w1) / 2]); }
          }
          if (poli.length >= 3) polis.push(poli);
        }
        datos.push({ l, polis, bandas });
      }
      for (const D of datos) {
        const { l } = D; if (!D.polis.length) continue;
        let area = 0; for (const p of D.polis) for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; area += a[0] * b[1] - b[0] * a[1]; }
        const polis = area < 0 ? D.polis.map(p => [...p].reverse()) : D.polis; // (contorno exterior en sentido antihorario)
        let cs = gg(new W.CrossSection(polis, 'Positive'));
        if (abrir > 0) { const c1 = gg(cs.offset(-abrir, 'Miter', 2)); cs = gg(c1.offset(abrir, 'Miter', 2)); }
        if (D.bandas.length) { const bs = area < 0 ? D.bandas.map(q => [...q].reverse()) : D.bandas; cs = gg(W.CrossSection.union([cs, ...bs.map(q => gg(new W.CrossSection([q], 'Positive')))])); }
        // piel que queda dentro del contorno final (sin las pestañitas quitadas): da la altura del fondo
        const polC = cs.toPolygons();
        const dentroCS = (x, y) => { let wn = 0; for (const p of polC) for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], cr = (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]); if (a[1] <= y) { if (b[1] > y && cr > 0) wn++; } else if (b[1] <= y && cr < 0) wn--; } return wn > 0; };
        const pielDentro = []; for (const L of ptsDe.get(l).values()) for (const q of L) if (dentroCS(q[0], q[1])) pielDentro.push(q);
        { const hs = pielDentro.map(q => q[2]).sort((x, y) => x - y); D.hmin = hs[Math.floor(hs.length * .01)] ?? 0; D.hmax = hs[hs.length - 1] ?? 0; }
        // terreno: altura máxima de su piel en una rejilla (u, v), rellenada hacia fuera y engordada (nunca por debajo de la piel)
        const bb = cs.bounds(), u0 = bb.min[0] - 2, v0 = bb.min[1] - 2, nu = Math.ceil((bb.max[0] + 2 - u0) / celda) + 1, nv2 = Math.ceil((bb.max[1] + 2 - v0) / celda) + 1;
        let Hm = new Float64Array(nu * nv2).fill(-Infinity); const Hraw = new Float64Array(nu * nv2).fill(-Infinity);
        for (const f of porColor[l]) {
          const a = T[3 * f], b = T[3 * f + 1], c = T[3 * f + 2], pa = uv(a), pb = uv(b), pc = uv(c), ha = alt(a), hb = alt(b), hc = alt(c);
          const n = Math.max(1, Math.ceil(Math.max(Math.hypot(pb[0] - pa[0], pb[1] - pa[1]), Math.hypot(pc[0] - pa[0], pc[1] - pa[1])) / (celda * .5)));
          for (let s = 0; s <= n; s++) for (let t = 0; s + t <= n; t++) {
            const x = pa[0] + (s * (pb[0] - pa[0]) + t * (pc[0] - pa[0])) / n, y = pa[1] + (s * (pb[1] - pa[1]) + t * (pc[1] - pa[1])) / n, h = ha + (s * (hb - ha) + t * (hc - ha)) / n;
            const i = Math.round((x - u0) / celda), j = Math.round((y - v0) / celda); if (i < 0 || j < 0 || i >= nu || j >= nv2) continue;
            if (h > Hraw[i + nu * j]) Hraw[i + nu * j] = h;
            if (tapadaPor.size) { const Az = tapadaPor.get(Math.round(x / .3) + ',' + Math.round(y / .3)); if (Az && Az.some(z => z > h + .2 && z < h + 3)) continue; } // (tapada por otro color)
            if (h > Hm[i + nu * j]) Hm[i + nu * j] = h;
          }
        }
        for (let falta = true, it = 0; falta && it < 400; it++) { falta = false; const H2 = Hm.slice(); for (let j = 0; j < nv2; j++) for (let i = 0; i < nu; i++) { const q = i + nu * j; if (Hm[q] > -Infinity) continue; let m = -Infinity; if (i > 0) m = Math.max(m, Hm[q - 1]); if (i < nu - 1) m = Math.max(m, Hm[q + 1]); if (j > 0) m = Math.max(m, Hm[q - nu]); if (j < nv2 - 1) m = Math.max(m, Hm[q + nu]); if (m > -Infinity) H2[q] = m; else falta = true; } Hm = H2; }
        const maxF = () => { const H2 = Hm.slice(); for (let j = 0; j < nv2; j++) for (let i = 0; i < nu; i++) { let m = -Infinity; for (let b = Math.max(0, j - 1); b <= Math.min(nv2 - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(nu - 1, i + 1); a++) m = Math.max(m, Hm[a + nu * b]); H2[i + nu * j] = m; } Hm = H2; };
        maxF(); maxF();
        { const H2 = Hm.slice(); for (let j = 0; j < nv2; j++) for (let i = 0; i < nu; i++) { let s = 0, c = 0; for (let b = Math.max(0, j - 1); b <= Math.min(nv2 - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(nu - 1, i + 1); a++) { s += Hm[a + nu * b]; c++; } H2[i + nu * j] = s / c; } Hm = H2; }
        // techo: la tapa no puede meterse en la piel de otro color que esté justo encima (el brazo sobre el borde del
        // cuello en V): si no, la pieza se llevaría una lámina de ese color
        if (tapadaPor.size) for (let jj = 0; jj < nv2; jj++) for (let ii = 0; ii < nu; ii++) {
          const q = ii + nu * jj, x = u0 + ii * celda, y = v0 + jj * celda, ref = Hraw[q] > -Infinity ? Hraw[q] : Hm[q]; let techo = Infinity;
          for (let b2 = -1; b2 <= 1; b2++) for (let a2 = -1; a2 <= 1; a2++) { const Az = tapadaPor.get((Math.round(x / .3) + a2) + ',' + (Math.round(y / .3) + b2)); if (Az) for (const z of Az) if (z > ref + .1 && z < techo) techo = z; }
          if (techo < Infinity) Hm[q] = Math.max(Hraw[q] > -Infinity ? Hraw[q] : -Infinity, Math.min(Hm[q], techo - tapa - holgura - .05));
        }
        // fondo: altura del fondo en cada (u, v)
        const hf = D.hmin - grosor; let fondo = () => hf;
        if (fondoV === 'ajustado' || fondoV === 'tejado') {
          // plano(s) por mínimos cuadrados a la piel (u, v, h), bajado hasta dejar «grosor» bajo el punto más hondo
          const pts = pielDentro;
          const ajusta = Q => { // h = a + b·u + c·v
            let s = [0, 0, 0, 0, 0, 0, 0, 0, 0], r = [0, 0, 0]; for (const [u, v, h] of Q) { const x = [1, u, v]; for (let i = 0; i < 3; i++) { r[i] += x[i] * h; for (let k = 0; k < 3; k++) s[3 * i + k] += x[i] * x[k]; } }
            const det = M3 => M3[0] * (M3[4] * M3[8] - M3[5] * M3[7]) - M3[1] * (M3[3] * M3[8] - M3[5] * M3[6]) + M3[2] * (M3[3] * M3[7] - M3[4] * M3[6]), D0 = det(s) || 1e-12;
            return [0, 1, 2].map(c => { const M3 = s.slice(); for (let i = 0; i < 3; i++) M3[3 * i + c] = r[i]; return det(M3) / D0; });
          };
          if (fondoV === 'ajustado') { const c = ajusta(pts); let m = Infinity; for (const [u, v, h] of pts) m = Math.min(m, h - (c[0] + c[1] * u + c[2] * v)); fondo = (u, v) => c[0] + c[1] * u + c[2] * v + m - grosor; }
          else { // tejado: dos planos, partidos en la mitad del eje largo (v), el fondo es el más alto de los dos
            const vm = pts.reduce((s, p) => s + p[1], 0) / pts.length, cA = ajusta(pts.filter(p => p[1] < vm)), cB = ajusta(pts.filter(p => p[1] >= vm));
            const f0 = (u, v) => Math.max(cA[0] + cA[1] * u + cA[2] * v, cB[0] + cB[1] * u + cB[2] * v); let m = Infinity; for (const [u, v, h] of pts) m = Math.min(m, h - f0(u, v)); fondo = (u, v) => f0(u, v) + m - grosor;
          }
        }
        // malla cerrada del terreno: tapa (Hm + dt) y fondo (fondo − db), con paredes en el borde de la rejilla
        const terreno = (dt, db) => {
          const nV = nu * nv2, pos = new Float32Array(nV * 6), tri = [];
          for (let j = 0; j < nv2; j++) for (let i = 0; i < nu; i++) {
            const q = i + nu * j, u = u0 + i * celda, v = v0 + j * celda;
            for (const [k, h] of [[q, Hm[q] + dt], [q + nV, fondo(u, v) - db]]) for (let c = 0; c < 3; c++) pos[3 * k + c] = u * e1[c] + v * e2[c] + h * d[c];
          }
          for (let j = 0; j + 1 < nv2; j++) for (let i = 0; i + 1 < nu; i++) { const a = i + nu * j, b = a + 1, c = a + nu + 1, e = a + nu; tri.push(a, b, c, a, c, e, a + nV, c + nV, b + nV, a + nV, e + nV, c + nV); }
          const borde = []; for (let i = 0; i < nu - 1; i++) borde.push(i); for (let j = 0; j < nv2 - 1; j++) borde.push(nu - 1 + nu * j); for (let i = nu - 1; i > 0; i--) borde.push(i + nu * (nv2 - 1)); for (let j = nv2 - 1; j > 0; j--) borde.push(nu * j);
          for (let t = 0; t < borde.length; t++) { const a = borde[t], b = borde[(t + 1) % borde.length]; tri.push(a + nV, b + nV, b, a + nV, b, a); }
          return gg(new W.Manifold(new W.Mesh({ numProp: 3, vertProperties: pos, triVerts: Uint32Array.from(tri) })));
        };
        let hlo = Infinity, hhi = -Infinity; for (let q = 0; q < Hm.length; q++) hhi = Math.max(hhi, Hm[q]);
        for (let j = 0; j < nv2; j += 4) for (let i = 0; i < nu; i += 4) hlo = Math.min(hlo, fondo(u0 + i * celda, v0 + j * celda));
        hlo = Math.min(hlo, fondo(u0, v0), fondo(u0 + nu * celda, v0), fondo(u0, v0 + nv2 * celda), fondo(u0 + nu * celda, v0 + nv2 * celda)) - 3; hhi += 3;
        const prisma = c2 => { const ex = gg(c2.extrude(hhi - hlo)); return gg(ex.warp(p => { const [x, y, z] = p, h = z + hlo; for (let c = 0; c < 3; c++) p[c] = x * e1[c] + y * e2[c] + h * d[c]; })); };
        const csM = gg(cs.offset(-h2, 'Miter', 2)), csP = gg(cs.offset(h2, 'Miter', 2));
        let menos = gg(prisma(csM).intersect(terreno(tapa, 0))), mas = gg(prisma(csP).intersect(terreno(tapa + holgura, holgura)));
        // planos de unión ya existentes con algún vecino (cuello–cara): la incrustación queda en su lado
        // (también los planos de las otras incrustaciones del grupo: el cuello–cara corta igual a la solapa)
        for (const pl of listaPlanos) {
          if (pl.completo || (grupo.includes(pl.a) === grupo.includes(pl.b))) continue;
          const s = grupo.includes(pl.a) ? 1 : -1, nn = pl.n.map(x => s * x), dd = nn[0] * pl.c[0] + nn[1] * pl.c[1] + nn[2] * pl.c[2];
          menos = gg(menos.trimByPlane(nn, dd + h2)); mas = gg(mas.trimByPlane(nn, dd - h2));
        }
        res.set(l, { menos, mas });
        if (globalThis.__dbgV) { const dmp = globalThis.__incDump ??= {}; dmp[etiquetas[l]] = { d, e1, e2, polis: D.polis, cs: cs.toPolygons(), hmin: D.hmin, hmax: D.hmax, caras: porColor[l].flatMap(f => [0, 1, 2].flatMap(j => [0, 1, 2].map(c => +P[3 * T[3 * f + j] + c].toFixed(3)))), u0, v0, nu, nv: nv2, celda, Hm: Array.from(Hm, x => +x.toFixed(3)) }; }
        if (globalThis.__dbgV) console.log('incrustación', etiquetas[l], 'grupo', grupo.map(x => etiquetas[x]).join('+'), 'd', d.map(x => x.toFixed(2)).join(','), 'tramos', D.polis.map(p => p.length).join('/'), 'fondo', fondoV, 'hmin', D.hmin.toFixed(1), 'hmax', D.hmax.toFixed(1), 'vol', menos.volume?.().toFixed(0));
      }
    }
    return res;
  };
  // Sólido original con identidad de caras.
  // ── Costura final lisa (globalThis.__costuraFinal = σ en mm; 0 = apagado) ─────────────────────────────────────
  // Post-proceso de cada pieza ya cortada (Manifold): la costura es la línea donde la piel (caras con origen) toca
  // las caras de corte. Esa línea sale con dientes donde la superficie de corte llega casi tangente a la piel (la
  // rejilla de 0,6 mm la mueve de más) o sigue la escalera de triángulos pintados. Aquí cada cadena de vértices de
  // la costura se alisa con una gaussiana σ a lo largo de la curva y cada vértice se lleva hacia su posición alisada
  // DENTRO del plano tangente de la piel (no se sale de la superficie), con un tope de desplazamiento (__costuraFinalMax,
  // 0,35 mm). La topología no cambia (la pieza sigue cerrada); si alguna cara gira más de 60° el vértice vuelve atrás.
  const COSTURA_FINAL = globalThis.__costuraFinal ?? (LIMPIA ? .4 : 0);
  const optCF = { dmax: globalThis.__costuraFinalMax ?? (LIMPIA ? .25 : .35), arrastre: globalThis.__costuraFinalArrastre ?? (LIMPIA ? 1 : 0) };
  const alisarCosturaPieza = (pos, TV, origen, sig, l) => { const r = alisarCostura(pos, TV, origen, sig, optCF); if (globalThis.__dbgV) console.log('costura final', etiquetas[l], JSON.stringify(r)); };
  const borrar = []; const gg = x => { borrar.push(x); return x; };
  try {
    const idM = W.Manifold.reserveIDs(1);
    const mesh0 = new W.Mesh({ numProp: 3, vertProperties: Float32Array.from(P), triVerts: Uint32Array.from(T), runIndex: Uint32Array.from([0, T.length]), runOriginalID: Uint32Array.from([idM]), faceID: Uint32Array.from({ length: nf }, (_, i) => i) });
    mesh0.merge();
    const solido = gg(new W.Manifold(mesh0)), st = solido.status?.(); if (st && st !== 'NoError') return { motivo: 'malla no cerrada' };
    const areaCara = new Float64Array(nf), areaL = new Float64Array(NL);
    for (let f = 0; f < nf; f++) { const a = 3 * T[3 * f], c1 = 3 * T[3 * f + 1], c2 = 3 * T[3 * f + 2]; const ux = P[c1] - P[a], uy = P[c1 + 1] - P[a + 1], uz = P[c1 + 2] - P[a + 2], wx = P[c2] - P[a], wy = P[c2 + 1] - P[a + 1], wz = P[c2 + 2] - P[a + 2]; areaCara[f] = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2; if (!lamina?.[f]) areaL[lab[f]] += areaCara[f]; } // las caras de corte de una lámina lisa no son piel pintada: no cuentan en el % conservado
    const colDe = etiquetas.map((L, l) => { const k = new Map(); let mejor = L * 64, n = 0; for (const f of porColor[l]) if (etq(col[f]) === L) { const v = (k.get(col[f]) || 0) + 1; k.set(col[f], v); if (v > n) { n = v; mejor = col[f]; } } return mejor; });
    const piezas = [], informe = [];
    // región de un color: tetraedros marchantes + alisado
    const pulirL = l => planoV >= 8 && listaPlanos.some(pl => pl.completo && !pl.lisa && (pl.a === l || pl.b === l));
    const region = (Fl, umbral, l) => {
      const mc = marchar(Fl, umbral); if (!mc.tri.length) return null;
      let reg = gg(new W.Manifold(new W.Mesh({ numProp: 3, vertProperties: mc.pos, triVerts: mc.tri })));
      if ((globalThis.__liso ?? 10) > 0) { // alisar sobre la malla ya soldada (topología limpia)
        const g0 = reg.getMesh(), np0 = g0.numProp, nv0 = g0.vertProperties.length / np0, p0 = new Float32Array(nv0 * 3);
        for (let i = 0; i < nv0; i++) { p0[3 * i] = g0.vertProperties[np0 * i]; p0[3 * i + 1] = g0.vertProperties[np0 * i + 1]; p0[3 * i + 2] = g0.vertProperties[np0 * i + 2]; }
        const m2 = { pos: p0, tri: Uint32Array.from(g0.triVerts) }; alisar(m2, globalThis.__liso, l); if (pulirOn && (pulirTodos || pulirL(l))) proyectar(m2, Fl, umbral, l);
        if (bolP && l >= 0) { const r3 = proyExacta(m2, l, umbral); m2.pos = r3.pos; m2.tri = r3.tri; }
        try { const r2 = new W.Manifold(new W.Mesh({ numProp: 3, vertProperties: m2.pos, triVerts: m2.tri })); reg = gg(r2); } catch (e) { if (globalThis.__dbgV) console.log('alisado no válido:', e.message); }
      }
      return reg;
    };
    // Plano exacto (versión ≥ 8): el de abajo (pantalón) se corta con el plano de verdad (cara plana exacta y su
    // borde, la intersección del plano con la pared lisa de la falda, sale liso). El de arriba (bata) se queda con
    // todo menos el pantalón «engordado» la holgura y cortado en el plano + holgura: techo plano exacto, falda
    // con su pared interior paralela a la del pantalón. Por eso el de abajo se forma primero.
    const exactos = planoV >= 8 ? listaPlanos.filter(pl => pl.completo && !pl.lisa) : [];
    const restar = new Map(); // etiqueta de arriba → región a quitarle
    const orden = [...Array(NL).keys()].sort((x, y) => (exactos.some(pl => pl.b === y) ? 1 : 0) - (exactos.some(pl => pl.b === x) ? 1 : 0));
    const recorte = (reg, pl, desp) => { const nn = pl.n, d = -(nn[0] * pl.c[0] + nn[1] * pl.c[1] + nn[2] * pl.c[2]); return gg(reg.trimByPlane([-nn[0], -nn[1], -nn[2]], d - desp)); }; // se queda con sd ≤ desp
    // Pieza final = sólido ∩ región; se quitan los trozos sueltos y se mide el color conservado.
    const formarPieza = async (l, reg) => {
        const pieza = gg(solido.intersect(reg));
        const me = pieza.getMesh(), np = me.numProp, nv = me.vertProperties.length / np, pos = new Float32Array(nv * 3);
        for (let i = 0; i < nv; i++) { pos[3 * i] = me.vertProperties[np * i]; pos[3 * i + 1] = me.vertProperties[np * i + 1]; pos[3 * i + 2] = me.vertProperties[np * i + 2]; }
        const TV = me.triVerts, nt = TV.length / 3, origen = new Int32Array(nt).fill(-1);
        for (let r = 0; r < me.runOriginalID.length; r++) if (me.runOriginalID[r] === idM) for (let t = me.runIndex[r] / 3; t < me.runIndex[r + 1] / 3; t++) origen[t] = me.faceID[t];
        if (COSTURA_FINAL > 0) alisarCosturaPieza(pos, TV, origen, COSTURA_FINAL, l);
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
        if (globalThis.__dbgV) { const fuera = [...volT.keys()].filter(r => !quedan.has(r)); if (fuera.length) console.log('pieza', etiquetas[l], 'trozos quitados', fuera.length, 'vol', fuera.reduce((a, r) => a + volT.get(r), 0).toFixed(1), 'máx', Math.max(...fuera.map(r => volT.get(r))).toFixed(1)); }
        const tri = [], cc = [], pielV = []; let propia = 0, ajena = 0;
        for (let t = 0; t < nt; t++) {
          if (!quedan.has(raiz(TV[3 * t]))) continue;
          tri.push(TV[3 * t], TV[3 * t + 1], TV[3 * t + 2]);
          const f = origen[t]; pielV.push(f >= 0 ? (lab[f] === l ? 1 : 2) : 0);
          const a3 = 3 * TV[3 * t], b3 = 3 * TV[3 * t + 1], c3 = 3 * TV[3 * t + 2], ux = pos[b3] - pos[a3], uy = pos[b3 + 1] - pos[a3 + 1], uz = pos[b3 + 2] - pos[a3 + 2], wx = pos[c3] - pos[a3], wy = pos[c3 + 1] - pos[a3 + 1], wz = pos[c3 + 2] - pos[a3 + 2], at = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2;
          if (f >= 0) { if (lab[f] === l) { if (!lamina?.[f]) propia += at; cc.push(etq(col[f]) === etiquetas[l] ? col[f] : colDe[l]); } else { if (!lamina?.[f]) ajena += at; cc.push(colDe[l]); } }
          else cc.push(colDe[l]);
        }
        if (tri.length) { piezas.push({ etiqueta: etiquetas[l], malla: { pos, tri: Uint32Array.from(tri) }, col: Int16Array.from(cc) }); if (globalThis.__volcar) piezas[piezas.length - 1].malla.piel = Uint8Array.from(pielV); }
        informe.push({ etiqueta: etiquetas[l], conservado: areaL[l] ? propia / areaL[l] : 1, pureza: propia + ajena ? propia / (propia + ajena) : 1, area: areaL[l] });
        pieza.delete(); borrar.splice(borrar.indexOf(pieza), 1);
        dbg(`pieza ${etiquetas[l]}: ${tri.length / 3} caras, conserva ${(propia / (areaL[l] || 1) * 100).toFixed(1)} %, pureza ${(propia / ((propia + ajena) || 1) * 100).toFixed(1)} %`);
    };
    // Incrustaciones: prismas exactos (ver «Incrustaciones» al principio). incI: l → { menos, mas }.
    const incI = incSet.size ? construirIncrustaciones(gg) : new Map();
    let incTodo = null; for (const x of incI.values()) incTodo = incTodo ? gg(incTodo.add(x.mas)) : x.mas;
    for (const l of orden) {
      progreso(`Formando la pieza de «Objeto ${etiquetas[l] + 1}»…`); await espera();
      if (esInc(l)) { // la pieza es el prisma (menos las otras incrustaciones engordadas)
        let reg = incI.get(l)?.menos || null;
        if (reg) for (const [m, x] of incI) if (m !== l) reg = gg(reg.subtract(x.mas));
        if (!reg || reg.isEmpty?.()) { informe.push({ etiqueta: etiquetas[l], conservado: 0 }); continue; }
        await formarPieza(l, reg); continue;
      }
      const Fl = campo(l);
      let Fp = Fl, Fg = Fl;
      if (cosGd && exactos.some(pl => pl.b === l)) {
        // Guarda (ver «cosGd»): sobre el campo ya terminado (sin alisar ni normalizar, que la deshacían).
        //   engordado: F ≤ dA − margen − h/2  → no se acerca a menos de «margen» de la piel de arriba;
        //   pantalón:  F ≤ dA − margen − mp + h/2 → no entra en el material de arriba (y conserva su piel en el fondo
        //   del bolsillo). Entre los dos, en la zona de la guarda, la holgura baja a «mp» (0,03 mm): solo en el fondo del bolsillo.
        const mg = globalThis.__guardaMargen ?? .05, mp = globalThis.__guardaMargenP ?? .03; Fg = new Float32Array(Fl); Fp = new Float32Array(Fl);
        for (let i = 0; i < N; i++) { const gd = cosGd[i]; if (gd > 1e8 || Fl[i] === -1) continue; const v = gd - mg; if (v - holgura / 2 < Fg[i]) Fg[i] = v - holgura / 2; if (v - mp + holgura / 2 < Fp[i]) Fp[i] = v - mp + holgura / 2; }
      }
      let reg = region(Fp, holgura / 2, l);
      if (!reg) { informe.push({ etiqueta: etiquetas[l], conservado: 0 }); continue; }
      if (incTodo) reg = gg(reg.subtract(incTodo)); // los demás dejan el hueco de las incrustaciones (con holgura)
      for (const pl of exactos) {
        if (pl.b === l) {
          const gordo = region(Fg, -holgura / 2, l);
          reg = recorte(reg, pl, -holgura / 2);
          if (gordo) { const q = recorte(gordo, pl, holgura / 2); restar.set(pl.a, restar.has(pl.a) ? gg(restar.get(pl.a).add(q)) : q); }
        }
        if (pl.a === l && restar.has(l)) reg = gg(reg.subtract(restar.get(l)));
      }
      await formarPieza(l, reg);
    }
    piezas.sort((x, y) => x.etiqueta - y.etiqueta); informe.sort((x, y) => x.etiqueta - y.etiqueta);
    if (BOL) { globalThis.__bolEst = bolEst; dbg('bolsillos: ' + JSON.stringify(bolEst)); }
    if (!piezas.length) return { motivo: 'sin piezas' };
    return { piezas, informe, paso: H };
  } finally { for (const x of borrar) try { x.delete(); } catch (e) {} }
}
