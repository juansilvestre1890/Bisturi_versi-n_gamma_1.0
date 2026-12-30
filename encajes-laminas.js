// Encajes en las caras lisas: en el centro de cada lámina del motor, una espiga cuadrada (no deja girar la pieza)
// sale de una pieza y entra en un hueco de la vecina, con la holgura de los ajustes. Se ponen al final, sobre las
// piezas ya terminadas. Cada encaje se comprueba (material alrededor, un solo sólido, sin choque, y que las dos piezas
// puedan salir en la dirección de la espiga); si no cabe o trabaría el montaje, no se pone.
import { contactosDe, saleHacia } from './reglas.js?v=20261229a';
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function centroHondo(Q) { // punto más lejos del borde (y su distancia)
  const d = (x, y) => { let m = Infinity, in_ = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [ax, ay] = Q[j], [bx, by] = Q[i], ux = bx - ax, uy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1))); m = Math.min(m, Math.hypot(ax + t * ux - x, ay + t * uy - y)); if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) in_ = !in_; } return in_ ? m : -m; };
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of Q) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const L = []; for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) { const x = x0 + (x1 - x0) * i / 24, y = y0 + (y1 - y0) * j / 24, r = d(x, y); if (r > 0) L.push([r, x, y]); }
  return L.sort((a, b) => b[0] - a[0]);
}
export async function ponerEncajes(nm, salida, laminas, { holgura = .2, pared = 1.2 } = {}) {
  const W = nm.manifoldW ? nm.manifoldW() : nm, piezas = [], info = []; let n = 0;
  for (const [e, ms] of salida) for (const q of ms) { const P = q.malla.pos, mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < mn[k]) mn[k] = P[i]; if (P[i] > mx[k]) mx[k] = P[i]; } piezas.push({ e, q, mn, mx, S: null, cambia: false }); }
  const solido = p => { if (!p.S) { const nf = p.q.malla.tri.length / 3, id = W.Manifold.reserveIDs(1), g = new W.Mesh({ numProp: 3, vertProperties: Float32Array.from(p.q.malla.pos), triVerts: Uint32Array.from(p.q.malla.tri), runIndex: Uint32Array.from([0, 3 * nf]), runOriginalID: Uint32Array.from([id]), faceID: Uint32Array.from({ length: nf }, (_, i) => i) }); g.merge(); p.S = new W.Manifold(g); p.id = id; p.vol = p.S.volume(); } return p.S; };
  // Con una espiga, la pieza solo puede salir en esa dirección: se mira antes de ponerla. Si las dos piezas ya están
  // unidas a través de otras, la espiga nueva tiene que ir paralela a las demás (si no, el grupo no cerraría).
  const con = contactosDe(piezas.map(p => ({ malla: p.q.malla }))), grupo = piezas.map((_, i) => i), ejesDe = piezas.map(() => []), ejes = [];
  const traba = (iM, iH, sal) => { const e = saleHacia(con, iM, iH, sal); if (e > .2) return `la espiga trabaría la pieza (${Math.round(e * 100)} % de la unión estorba)`;
    return grupo[iM] === grupo[iH] && ejesDe[grupo[iM]].some(d => Math.abs(dot(d, sal)) < .985) ? 'esas piezas ya van unidas en otra dirección' : null; };
  const hechas = new Set(), orden = laminas.map(z => ({ z, C: centroHondo(z.Q) })).filter(x => x.C.length).sort((a, b) => b.C[0][0] - a.C[0][0]);
  for (const { z, C } of orden) {
    const { c, u, w, n: nn } = z.marco, inr = C[0][0]; let puesto = false, motivo = 'no cabe';
    if (inr < 2.2) { info.push({ borde: z.nombre, encaje: 'unión muy pequeña' }); continue; }
    const cand = [C[0]]; for (const q of C) if (cand.length < 5 && q[0] > .6 * inr && cand.every(k => Math.hypot(k[1] - q[1], k[2] - q[2]) > .35 * inr)) cand.push(q);
    for (const esc of [1, .75, .55]) { for (const [rr, x, y] of cand) {
      const r = Math.min(.5 * rr, 5) * esc, largo = Math.min(8, Math.max(2.5, 1.6 * r)); if (r < 1.2) continue;
      const h = z.H(x, y), O = [0, 1, 2].map(k => c[k] + u[k] * x + w[k] * y + nn[k] * h);
      // prisma cuadrado a lo largo de la normal, entre las alturas a y b, con punta biselada si «punta» > 0
      const prisma = (rad, a, b, s, punta = 0) => { const T = [u[0], u[1], u[2], 0, w[0] * s, w[1] * s, w[2] * s, 0, nn[0] * s, nn[1] * s, nn[2] * s, 0, O[0], O[1], O[2], 1]; const m1 = W.Manifold.cylinder(b - a - punta, rad, rad, 4), m2 = m1.translate([0, 0, a]); m1.delete(); let m = m2; if (punta) { const p1 = W.Manifold.cylinder(punta, rad, rad - punta, 4), p2 = p1.translate([0, 0, b - punta]); m = m2.add(p2); p1.delete(); p2.delete(); m2.delete(); } const t = m.transform(T); m.delete(); return t; };
      const dentro = (p, m, tol) => { const b = m.boundingBox(); if ([0, 1, 2].some(k => b.min[k] < p.mn[k] - 1e-3 || b.max[k] > p.mx[k] + 1e-3)) return false; const I = solido(p).intersect(m), v = I.volume(); I.delete(); return v > m.volume() * tol; };
      for (const s of [1, -1]) { // s: hacia qué lado sale la espiga
        const caja = prisma(r + holgura + pared, holgura, largo + holgura + pared, s), raiz = prisma(r + .3, holgura, holgura + 1.5, -s);
        const hembra = piezas.find(p => dentro(p, caja, .995)), macho = hembra && piezas.find(p => p !== hembra && dentro(p, raiz, .995)); caja.delete(); raiz.delete();
        if (!hembra || !macho) continue; const par = [piezas.indexOf(hembra), piezas.indexOf(macho)].sort().join(); if (hechas.has(par)) { motivo = 'esas dos piezas ya tienen encaje'; continue; }
        const iM = piezas.indexOf(macho), iH = piezas.indexOf(hembra), sal = nn.map(x => -s * x), tr = traba(iM, iH, sal); if (tr) { motivo = tr; continue; }
        const esp = prisma(r, -holgura - .6, largo, s, Math.min(.5, r * .25)), hue = prisma(r + holgura * 1.42, -.05, largo + holgura, s); // 1,42: la holgura se mide en las caras, no en las esquinas
        const M = solido(macho).add(esp), F = solido(hembra).subtract(hue); esp.delete(); hue.delete();
        const uno = m => { const d = m.decompose(); let k = 0; for (const q of d) { if (q.volume() > .3) k++; q.delete(); } return k; }, I = M.intersect(F), choque = I.volume(); I.delete();
        if (choque > .02 || uno(M) !== uno(macho.S) || uno(F) !== uno(hembra.S)) { M.delete(); F.delete(); motivo = 'choca'; continue; }
        macho.S.delete(); hembra.S.delete(); macho.S = M; hembra.S = F; macho.cambia = hembra.cambia = true; for (const p of [macho]) { const b = M.boundingBox(); p.mn = [...b.min]; p.mx = [...b.max]; }
        { const a = grupo[iM], b = grupo[iH]; ejesDe[a].push(sal); if (a !== b) { ejesDe[a].push(...ejesDe[b]); grupo.forEach((g, i) => { if (g === b) grupo[i] = a; }); } ejes.push({ i: macho.q, j: hembra.q, dir: sal }); }
        hechas.add(par); puesto = true; n++; info.push({ borde: z.nombre, encaje: `${(r * 1.41).toFixed(1)} × ${largo.toFixed(1)} mm`, macho: macho.e + 1, hembra: hembra.e + 1 }); break;
      }
      if (puesto) break; } if (puesto) break; await new Promise(q => setTimeout(q, 0)); }
    if (!puesto) info.push({ borde: z.nombre, encaje: motivo });
  }
  for (const p of piezas) { if (p.cambia) {
    const g = p.S.getMesh(), np = g.numProp, nv = g.vertProperties.length / np, pos = new Float32Array(3 * nv); for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) pos[3 * i + k] = g.vertProperties[np * i + k];
    let tri = Uint32Array.from(g.triVerts); if (g.mergeFromVert?.length) { const mp = Uint32Array.from({ length: nv }, (_, i) => i); g.mergeFromVert.forEach((a, i) => { mp[a] = g.mergeToVert[i]; }); tri = tri.map(v => mp[v]); }
    const viejo = p.q.col, col = new viejo.constructor(tri.length / 3), cuenta = new Map(); for (const x of viejo) cuenta.set(x, (cuenta.get(x) || 0) + 1); col.fill([...cuenta].sort((a, b) => b[1] - a[1])[0][0]);
    for (let r = 0; r < g.runOriginalID.length; r++) if (g.runOriginalID[r] === p.id) for (let f = g.runIndex[r] / 3; f < g.runIndex[r + 1] / 3; f++) col[f] = viejo[g.faceID[f]];
    p.q.malla = { pos, tri }; p.q.col = col; }
    p.S?.delete(); }
  return { puestos: n, info, ejes };
}
