// Costura final lisa: post-proceso de una pieza ya cortada (sólido ∩ región, Manifold).
// La costura es la línea donde la piel (caras con origen en la malla original) toca las caras de corte. Esa línea
// sale con dientes donde la superficie de corte llega casi tangente a la piel (la rejilla de ~0,6 mm la mueve de más)
// o donde sigue la escalera de triángulos pintados. Aquí cada cadena de vértices de la costura se alisa con una
// gaussiana σ a lo largo de la curva y cada vértice se lleva hacia su posición alisada DENTRO del plano tangente de la
// piel (no sale de la superficie), con un tope de desplazamiento. La topología no cambia (la pieza sigue cerrada);
// si alguna cara gira más de 60° o se aplasta, sus vértices vuelven atrás.
//   pos: Float32Array (se cambia en su sitio), TV: índices de triángulos, origen[t] ≥ 0 si el triángulo es piel.
//   opciones: dmax (tope, mm), pasadas (alisado + movimiento repetidos), giro (coseno mínimo entre normal vieja y nueva).
export function alisarCostura(pos, TV, origen, sig, { dmax = globalThis.__costuraFinalMax ?? .35, pasadas = globalThis.__costuraFinalPasadas ?? 3, giro = .5, arrastre = globalThis.__costuraFinalArrastre ?? 0 } = {}) {
  const t0 = performance.now(), nt = TV.length / 3, nv = pos.length / 3;
  // aristas piel|corte → grafo de la costura
  const ek = new Map(), ady = new Map();
  for (let t = 0; t < nt; t++) {
    const piel = origen[t] >= 0 ? 1 : 2;
    for (let e = 0; e < 3; e++) {
      const u = TV[3 * t + e], w = TV[3 * t + (e + 1) % 3], k = u < w ? u * nv + w : w * nv + u, x = ek.get(k);
      if (x === undefined) ek.set(k, piel);
      else if (x !== piel && x !== 3) { ek.set(k, 3); for (const [p, q] of [[u, w], [w, u]]) { let L = ady.get(p); if (!L) ady.set(p, L = []); L.push(q); } }
    }
  }
  const res = { vertices: 0, movidos: 0, vueltos: 0, cadenas: 0, t: 0 };
  if (!ady.size) return res;
  // cadenas (se cortan en los vértices de grado ≠ 2: uniones de tres piezas, pellizcos)
  const usada = new Set(), kE = (u, w) => u < w ? u * nv + w : w * nv + u, cadenas = [];
  const inicio = [...ady.keys()].sort((x, y) => (ady.get(x).length === 2) - (ady.get(y).length === 2));
  for (const s0 of inicio) for (const n0 of ady.get(s0)) {
    if (usada.has(kE(s0, n0))) continue;
    const cad = [s0, n0]; usada.add(kE(s0, n0)); let cur = n0;
    while (ady.get(cur).length === 2) { const nx = ady.get(cur).find(x => !usada.has(kE(cur, x))); if (nx === undefined) break; usada.add(kE(cur, nx)); cad.push(nx); cur = nx; }
    cadenas.push(cad);
  }
  res.cadenas = cadenas.length;
  // triángulos de cada vértice de la costura y normal de la piel
  const enCos = new Uint8Array(nv); for (const v of ady.keys()) enCos[v] = 1;
  const triDe = new Map(); for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) { const v = TV[3 * t + e]; if (enCos[v]) { let L = triDe.get(v); if (!L) triDe.set(v, L = []); L.push(t); } }
  const nTri = (t, out) => { const a = 3 * TV[3 * t], b = 3 * TV[3 * t + 1], c = 3 * TV[3 * t + 2]; const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2]; out[0] = uy * wz - uz * wy; out[1] = uz * wx - ux * wz; out[2] = ux * wy - uy * wx; return out; };
  const n0 = new Map(); { const q = [0, 0, 0]; for (const [, L] of triDe) for (const t of L) if (!n0.has(t)) n0.set(t, nTri(t, [0, 0, 0])); }
  const nPiel = v => { let x = 0, y = 0, z = 0; for (const t of triDe.get(v)) if (origen[t] >= 0) { const n = n0.get(t); x += n[0]; y += n[1]; z += n[2]; } const l = Math.hypot(x, y, z); return l > 1e-12 ? [x / l, y / l, z / l] : null; };
  const nrm = new Map(); for (const v of ady.keys()) { const n = nPiel(v); if (n) nrm.set(v, n); }
  // vértices de piel (no se mueven nunca) y caras de los vértices de corte vecinos (para el arrastre)
  const enPiel = new Uint8Array(nv); for (let t = 0; t < nt; t++) if (origen[t] >= 0) for (let e = 0; e < 3; e++) if (!enCos[TV[3 * t + e]]) enPiel[TV[3 * t + e]] = 1;
  const triA = new Map(), nA = new Map();
  if (arrastre > 0) { const vec = new Uint8Array(nv); for (const [, L] of triDe) for (const t of L) if (origen[t] < 0) for (let e = 0; e < 3; e++) { const w = TV[3 * t + e]; if (!enCos[w] && !enPiel[w]) vec[w] = 1; } for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) { const w = TV[3 * t + e]; if (vec[w]) { let L = triA.get(w); if (!L) triA.set(w, L = []); L.push(t); if (!nA.has(t) && !n0.has(t)) nA.set(t, nTri(t, [0, 0, 0])); } } }
  const nOrig = t => n0.get(t) || nA.get(t);
  const orig = new Map(); for (const v of ady.keys()) orig.set(v, [pos[3 * v], pos[3 * v + 1], pos[3 * v + 2]]);
  const objetivo = new Map();
  for (let pas = 0; pas < pasadas; pas++) {
    objetivo.clear();
    for (const cad of cadenas) {
      const cerr = cad.length > 3 && cad[cad.length - 1] === cad[0], V = cerr ? cad.slice(0, -1) : cad, m = V.length; if (m < 4) continue;
      const s = new Float64Array(m + 1); for (let i = 1; i <= m; i++) { const p = V[i - 1], q = V[i % m]; s[i] = s[i - 1] + Math.hypot(pos[3 * q] - pos[3 * p], pos[3 * q + 1] - pos[3 * p + 1], pos[3 * q + 2] - pos[3 * p + 2]); }
      const Lc = cerr ? s[m] : s[m - 1]; if (Lc < 3 * sig) continue;
      for (let i = 0; i < m; i++) {
        const v = V[i]; if (ady.get(v).length !== 2) continue;
        let wx = 0, wy = 0, wz = 0, ws = 0;
        for (const dir of [-1, 1]) for (let k = dir === 1 ? 0 : 1; k < m; k++) {
          const j = cerr ? ((i + dir * k) % m + m) % m : i + dir * k; if (j < 0 || j >= m) break;
          let ds = Math.abs(s[j] - s[i]); if (cerr) ds = Math.min(ds, Lc - ds); if (ds > 3 * sig) break;
          const w = Math.exp(-ds * ds / (2 * sig * sig)), q = V[j]; wx += w * pos[3 * q]; wy += w * pos[3 * q + 1]; wz += w * pos[3 * q + 2]; ws += w;
        }
        // cerca de un extremo (unión de tres piezas) la media se va hacia dentro: se atenúa el movimiento
        const at = cerr ? 1 : Math.min(1, s[i] / (2 * sig), (Lc - s[i]) / (2 * sig));
        objetivo.set(v, [wx / ws, wy / ws, wz / ws, at]);
      }
    }
    // mover en el plano tangente de la piel, con tope (respecto a la posición original)
    const antes = new Map(), antesA = new Map();
    for (const [v, q] of objetivo) {
      const n = nrm.get(v); if (!n) continue;
      let dx = (q[0] - pos[3 * v]) * q[3], dy = (q[1] - pos[3 * v + 1]) * q[3], dz = (q[2] - pos[3 * v + 2]) * q[3];
      const o = orig.get(v); dx += pos[3 * v] - o[0]; dy += pos[3 * v + 1] - o[1]; dz += pos[3 * v + 2] - o[2]; // desplazamiento total desde el original
      const dn = dx * n[0] + dy * n[1] + dz * n[2]; dx -= dn * n[0]; dy -= dn * n[1]; dz -= dn * n[2];
      const dl = Math.hypot(dx, dy, dz), f = dl > dmax ? dmax / dl : 1;
      antes.set(v, [pos[3 * v], pos[3 * v + 1], pos[3 * v + 2]]);
      pos[3 * v] = o[0] + f * dx; pos[3 * v + 1] = o[1] + f * dy; pos[3 * v + 2] = o[2] + f * dz;
    }
    // arrastre: los vértices vecinos que solo son de corte siguen la media de lo que se movieron sus vecinos de costura
    if (arrastre > 0) {
      const sum = new Map();
      for (const v of antes.keys()) { const p = antes.get(v), d0 = pos[3 * v] - p[0], d1 = pos[3 * v + 1] - p[1], d2 = pos[3 * v + 2] - p[2]; for (const t of triDe.get(v)) if (origen[t] < 0) for (let e = 0; e < 3; e++) { const w = TV[3 * t + e]; if (enCos[w] || enPiel[w]) continue; let x = sum.get(w); if (!x) sum.set(w, x = [0, 0, 0, 0]); x[0] += d0; x[1] += d1; x[2] += d2; x[3]++; } }
      for (const [w, x] of sum) { antesA.set(w, [pos[3 * w], pos[3 * w + 1], pos[3 * w + 2]]); for (let k = 0; k < 3; k++) pos[3 * w + k] += arrastre * x[k] / x[3]; }
    }
    // ninguna cara puede girar más de 60° (respecto a la original) ni aplastarse: si no, sus vértices vuelven
    const q = [0, 0, 0];
    for (let it = 0; it < 8; it++) {
      const malos = new Set();
      for (const v of antes.keys()) for (const t of triDe.get(v)) {
        const a = n0.get(t), l0 = Math.hypot(a[0], a[1], a[2]); if (l0 < 1e-14) continue;
        const b = nTri(t, q), l1 = Math.hypot(b[0], b[1], b[2]);
        if (l1 < .05 * l0 || a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < giro * l0 * l1) for (let e = 0; e < 3; e++) { const w = TV[3 * t + e]; const p = antes.get(w); if (p && (pos[3 * w] !== p[0] || pos[3 * w + 1] !== p[1] || pos[3 * w + 2] !== p[2])) malos.add(w); }
      }
      if (!malos.size) break;
      for (const w of malos) { const p = antes.get(w); pos[3 * w] = p[0]; pos[3 * w + 1] = p[1]; pos[3 * w + 2] = p[2]; res.vueltos++; }
    }
    // los arrastrados: si alguna de sus caras gira o se aplasta, vuelven
    if (antesA.size) for (const [w, p] of antesA) { let mal = false; for (const t of triA.get(w) || []) { const a = nOrig(t), l0 = Math.hypot(a[0], a[1], a[2]); const b = nTri(t, q), l1 = Math.hypot(b[0], b[1], b[2]); if (l0 > 1e-14 && (l1 < .05 * l0 || a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < giro * l0 * l1)) { mal = true; break; } } if (mal) { pos[3 * w] = p[0]; pos[3 * w + 1] = p[1]; pos[3 * w + 2] = p[2]; } }
  }
  for (const [v, o] of orig) if (pos[3 * v] !== o[0] || pos[3 * v + 1] !== o[1] || pos[3 * v + 2] !== o[2]) res.movidos++;
  res.vertices = ady.size; res.t = (performance.now() - t0) / 1000;
  return res;
}
