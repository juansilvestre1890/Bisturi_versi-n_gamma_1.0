// Pincel inteligente: de lo que la IA ve en la pantalla a caras del modelo, con el borde llevado al surco.
// La IA marca píxeles: en mallas densas deja caras sueltas sin marcar y el borde no cae justo en el pliegue. Aquí se
// decide cara a cara con un corte mínimo en una franja alrededor del borde: es barato cortar por un surco.
// Sin DOM ni Three.js: se prueba en Node.
import { flujoMaximo } from './reglas.js?v=20261229a';

// dentro: caras marcadas; vistas: caras visibles en la imagen (Uint8Array nf); vetadas: caras que no se tocan (Uint8Array nf o null);
// si / no: caras tocadas con «Añadir» y «Quitar». Devuelve la lista de caras.
export function ajustarSeleccion({ m, gem, area, h, dentro, vistas, vetadas = null, si = [], no = [], maxNodos = 350000 }) {
  const P = m.pos, T = m.tri, nf = area.length, est = new Uint8Array(nf); let A = 0, n0 = 0;
  for (const f of dentro) if (!vetadas?.[f] && !est[f]) { est[f] = 1; A += area[f]; n0++; }
  for (const f of si) if (!vetadas?.[f] && !est[f]) { est[f] = 1; A += area[f]; n0++; }
  for (const f of no) est[f] = 0;
  if (!n0) return [];
  let tot = 0; for (let f = 0; f < nf; f++) tot += area[f];
  const ancho = Math.max(4 * Math.sqrt(A / n0), Math.min(.02 * Math.sqrt(tot), .22 * Math.sqrt(A)));
  const cen = f => { const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c = 3 * T[3 * f + 2]; return [(P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3]; };
  const largo = (f, k) => { const u = 3 * T[3 * f + k], v = 3 * T[3 * f + (k + 1) % 3]; return Math.hypot(P[u] - P[v], P[u + 1] - P[v + 1], P[u + 2] - P[v + 2]); };
  const g = (f, F) => { const x = Math.max(h[f], h[F]); return x > 0 ? .03 + .97 * Math.exp(-x / .03) : 1 + Math.min(2, -x / .05); };
  // distancia por la superficie desde unas caras, hasta «ancho»
  const lejos = (semillas, pasa) => { const d = new Float32Array(nf).fill(Infinity); let fr = []; for (const f of semillas) { d[f] = 0; fr.push(f); }
    while (fr.length) { const s = []; for (const f of fr) { const a = cen(f); for (let k = 0; k < 3; k++) { const q = gem[3 * f + k]; if (q < 0) continue; const F = (q / 3) | 0; if (!pasa(F)) continue; const b = cen(F), e = d[f] + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (e < d[F] - 1e-6 && e < ancho) { d[F] = e; s.push(F); } } } fr = s; } return d; };
  const libre = F => !vetadas?.[F], marcadas = []; for (let f = 0; f < nf; f++) if (est[f]) marcadas.push(f);
  const dS = lejos(marcadas, libre), fuera = []; // cerca de lo marcado
  for (let f = 0; f < nf; f++) if (dS[f] < Infinity && !est[f] && vistas[f]) fuera.push(f);
  const dF = lejos(fuera, F => libre(F) && dS[F] < Infinity); // cerca de lo que se ve y no se marcó
  // 0 fuera del todo · 1 dentro fijo · 2 fuera fijo · 3 por decidir
  const cl = new Uint8Array(nf), nodo = new Int32Array(nf).fill(-1), L = [], margen = .5 * ancho;
  for (let f = 0; f < nf; f++) { if (dS[f] === Infinity) continue; cl[f] = est[f] && dF[f] > margen ? 1 : !est[f] && dS[f] > margen ? 2 : 3; }
  for (const f of si) if (est[f]) cl[f] = 1; for (const f of no) if (cl[f]) cl[f] = 2;
  for (let f = 0; f < nf; f++) if (cl[f] === 3) { nodo[f] = L.length; L.push(f); }
  if (L.length && L.length <= maxNodos) {
    const N = L.length, S = N, Z = N + 1, ar = [];
    for (let i = 0; i < N; i++) { const f = L[i];
      // lo que dijo la IA pesa poco (deja llegar al surco); las caras que no se ven no opinan
      if (est[f]) ar.push(S, i, .06 * area[f] / ancho * 4, 0); else if (vistas[f]) ar.push(i, Z, .06 * area[f] / ancho * 4, 0);
      for (let k = 0; k < 3; k++) { const q = gem[3 * f + k]; if (q < 0) continue; const F = (q / 3) | 0; if (!libre(F)) continue; const v = largo(f, k) * g(f, F);
        if (nodo[F] >= 0) { if (F > f) ar.push(i, nodo[F], v, v); } else if (cl[F] === 1) ar.push(S, i, v, 0); else ar.push(i, Z, v, 0); } }
    const { ladoS } = flujoMaximo(N + 2, ar, S, Z); let n1 = 0; for (let i = 0; i < N; i++) if (ladoS[i]) n1++;
    if (n1 || cl.includes(1)) for (let i = 0; i < N; i++) est[L[i]] = ladoS[i] ? 1 : 0;
  }
  // solo lo unido a lo tocado o trozos de buen tamaño (fuera las motas)
  const vis = new Uint8Array(nf), res = []; const toc = new Set(si);
  for (let f0 = 0; f0 < nf; f0++) { if (!est[f0] || vis[f0]) continue; const c = [f0]; vis[f0] = 1; let a = 0, t = false;
    for (let i = 0; i < c.length; i++) { const f = c[i]; a += area[f]; if (toc.has(f)) t = true; for (let k = 0; k < 3; k++) { const q = gem[3 * f + k]; if (q < 0) continue; const F = (q / 3) | 0; if (est[F] && !vis[F]) { vis[F] = 1; c.push(F); } } }
    if (t || a > .05 * A) for (const f of c) res.push(f); }
  return res;
}
