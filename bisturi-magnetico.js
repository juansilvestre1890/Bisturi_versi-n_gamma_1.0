// Bisturí imán (como CatPin): se toca un detalle del modelo —un ojo, un botón, una ceja— y la app
// busca sola su borde (donde cambia el color o donde la superficie hace un pliegue o un valle).
// Alrededor se pone un contorno de puntos y se arma una cuña, igual que el Bisturí cuña:
// Profundidad, Fondo, + Tramo y «Cortar». La pieza sale maciza y el modelo queda con el hueco exacto.
// Los puntos se mueven uno a uno: dos toques lo eligen y luego se arrastra. Un dedo gira la vista.
import { soldar, topologia, orientar } from './nucleo-malla.js?v=2.10';
import { prepararForma, partesPorForma, cortarConProfundidad } from './separacion-inteligente.js?v=20261205c';

export function setupBisturiMagnetico(ctx) {
  const { THREE, camera, renderer, status } = ctx;
  const cuna = maquinaCuna(ctx);
  const $ = id => document.getElementById(id);
  const lienzo = renderer.domElement, caja = lienzo.parentElement;
  let activo = false, ocupado = false;
  const cache = new WeakMap();

  // ---------- barra (mientras no hay contorno) ----------
  const abajo = document.createElement('div'); abajo.className = 'bisturi-barra abajo'; abajo.hidden = true;
  abajo.innerHTML = '<p class="bisturi-info bm-info">Toca un detalle del modelo (un ojo, un botón, una ceja): el contorno se pone solo.</p>';
  ['pointerdown', 'pointerup', 'pointermove', 'wheel'].forEach(t => abajo.addEventListener(t, e => e.stopPropagation()));
  caja.append(abajo);
  const info = t => { abajo.querySelector('.bm-info').textContent = t; };

  // ---------- malla soldada, con color y normal por cara ----------
  function preparar(mesh) {
    const c = cache.get(mesh.geometry); if (c && c.mesh === mesh) return c;
    mesh.updateWorldMatrix(true, false);
    const sopa = ctx.soupInFrame(mesh, mesh.matrixWorld), s = soldar(sopa, 1e-6), m = orientar(s.malla).malla, topo = topologia(m);
    const nT = sopa.length / 9, inv = new Int32Array(nT).fill(-1); s.origen.forEach((o, i) => { inv[o] = i; });
    const P = m.pos, T = m.tri, nf = T.length / 3;
    const claves0 = ctx.faceColorKeys(mesh.geometry);
    const grupos = mesh.geometry.groups, matDe = t => { for (const g of grupos) if (3 * t >= g.start && 3 * t < g.start + g.count) return g.materialIndex ?? 0; return 0; };
    const mat = new Int16Array(nf), clave = new Int32Array(nf), area = new Float64Array(nf), fn = new Float32Array(nf * 3), cen = new Float32Array(nf * 3);
    let total = 0;
    for (let f = 0; f < nf; f++) {
      clave[f] = claves0[s.origen[f]]; mat[f] = matDe(s.origen[f]);
      const a = 3 * T[3 * f], b = 3 * T[3 * f + 1], c2 = 3 * T[3 * f + 2];
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c2] - P[a], vy = P[c2 + 1] - P[a + 1], vz = P[c2 + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
      area[f] = l / 2; total += l / 2; fn[3 * f] = nx / l; fn[3 * f + 1] = ny / l; fn[3 * f + 2] = nz / l;
      for (let k = 0; k < 3; k++) cen[3 * f + k] = (P[a + k] + P[b + k] + P[c2 + k]) / 3;
    }
    const b3 = new THREE.Box3().setFromBufferAttribute(new THREE.BufferAttribute(P, 3));
    const d = { mesh, geo: mesh.geometry, m, topo, inv, mat, clave, area, fn, cen, total, diag: b3.getSize(new THREE.Vector3()).length() };
    cache.set(mesh.geometry, d);
    return d;
  }

  // ---------- el detalle tocado ----------
  // Caras unidas a la tocada, del mismo color, sin pasar un pliegue marcado (más de 28°) ni un valle
  // (la superficie se dobla hacia arriba, como en la base de un ojo o una ceja).
  function detalle(d, f0) {
    const { m, topo, clave, fn, cen, area } = d, T = m.tri, nf = T.length / 3;
    const cosPl = Math.cos(28 * Math.PI / 180), cosVa = Math.cos(4 * Math.PI / 180), lim = d.total * .25;
    const en = new Uint8Array(nf), zona = [f0]; en[f0] = 1; let A = area[f0];
    for (let i = 0; i < zona.length; i++) {
      const f = zona[i];
      for (let k = 0; k < 3; k++) {
        const g = topo.gemela[3 * f + k]; if (g < 0) continue; const F = (g / 3) | 0; if (en[F]) continue;
        if (clave[F] !== clave[f0]) continue;
        const co = fn[3 * f] * fn[3 * F] + fn[3 * f + 1] * fn[3 * F + 1] + fn[3 * f + 2] * fn[3 * F + 2];
        if (co < cosPl) continue;
        if (co < cosVa && (cen[3 * F] - cen[3 * f]) * fn[3 * f] + (cen[3 * F + 1] - cen[3 * f + 1]) * fn[3 * f + 1] + (cen[3 * F + 2] - cen[3 * f + 2]) * fn[3 * f + 2] > 0) continue;
        en[F] = 1; zona.push(F); A += area[F]; if (A > lim) return null;
      }
    }
    return zona.length >= 6 ? { en, zona } : null;
  }
  function componente(d, f0) {
    const g = d.topo.gemela, nf = d.m.tri.length / 3, en = new Uint8Array(nf), lista = [f0]; en[f0] = 1; let A = d.area[f0];
    for (let i = 0; i < lista.length; i++) for (let k = 0; k < 3; k++) {
      const x = g[3 * lista[i] + k]; if (x < 0) return null; // borde abierto: no es una pieza cerrada
      const F = (x / 3) | 0; if (!en[F]) { en[F] = 1; lista.push(F); A += d.area[F]; if (A > d.total * .25) return null; }
    }
    return lista.length < nf ? en : null;
  }
  function separarPieza(d, en, mesh) {
    const P = d.m.pos, T = d.m.tri, nf = T.length / 3, uno = [], otro = [], cU = [], cO = [];
    for (let f = 0; f < nf; f++) { const l = en[f] ? uno : otro; l.push(T[3 * f], T[3 * f + 1], T[3 * f + 2]); (en[f] ? cU : cO).push(d.mat[f]); }
    if (!otro.length) { info('Ese detalle es toda la pieza.'); return; }
    const malla = t => ({ pos: P, tri: Uint32Array.from(t) });
    const nombre = mesh.name || 'Pieza';
    cache.delete(mesh.geometry);
    ctx.aplicar(mesh, [{ mallas: [{ malla: malla(otro), col: Int16Array.from(cO) }] }, { mallas: [{ malla: malla(uno), col: Int16Array.from(cU) }] }], i => i ? `${nombre} (detalle)` : nombre);
    info('Toca otro detalle del modelo para rodearlo.');
    status('El detalle era una pieza aparte metida en el modelo: se separó entera y el modelo queda con su hueco para encajarla. «Deshacer» lo devuelve.');
  }
  // Al cortar se vuelve a buscar la pieza con el mismo rayo del toque: los cortes anteriores
  // pueden haber cambiado la malla que la contiene.
  async function sacarMetida(rayo) {
    ray.ray.copy(rayo);
    const h = ray.intersectObjects(ctx.meshes.filter(m => m.visible && !m.userData.bisturiAlignmentPin), false)[0];
    if (!h || h.faceIndex == null) throw new Error('no se encontró la pieza');
    const d = preparar(h.object), f0 = d.inv[h.faceIndex], comp = f0 >= 0 && componente(d, f0);
    if (!comp) throw new Error('la pieza ya no está metida en el modelo');
    separarPieza(d, comp, h.object);
  }
  function cerradoDetalle(d, en) {
    const g = d.topo.gemela; for (let f = 0; f < en.length; f++) if (en[f]) for (let k = 0; k < 3; k++) { const x = g[3 * f + k]; if (x < 0 || !en[(x / 3) | 0]) return false; }
    return true;
  }
  // Caras del detalle que quedan fuera del resto del modelo: un rayo desde la cara hacia fuera no debe
  // chocar por dentro con otra parte del modelo.
  function parteFuera(d, en, mesh) {
    const { cen, fn, inv } = d, rc = new THREE.Raycaster(), o = new THREE.Vector3(), dir = new THREE.Vector3();
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material], lados = mats.map(m => m?.side);
    mats.forEach(m => m && (m.side = THREE.DoubleSide));
    const fuera = new Uint8Array(en.length), zona = [];
    try {
      for (let f = 0; f < en.length; f++) {
        if (!en[f]) continue;
        dir.set(fn[3 * f], fn[3 * f + 1], fn[3 * f + 2]); o.set(cen[3 * f], cen[3 * f + 1], cen[3 * f + 2]).addScaledVector(dir, d.diag * 1e-5);
        rc.set(o, dir); rc.firstHitOnly = false;
        const hs = rc.intersectObject(mesh, false);
        let dentro = false;
        for (const x of hs) { const F = inv[x.faceIndex]; if (F < 0 || en[F]) continue; dentro = x.face.normal.clone().transformDirection(mesh.matrixWorld).dot(dir) > 0; break; }
        if (!dentro) { fuera[f] = 1; zona.push(f); }
      }
    } finally { mats.forEach((m, i) => m && (m.side = lados[i])); }
    if (!zona.length || zona.length === en.reduce((s, x) => s + x, 0)) return null;
    // solo el trozo conectado más grande que asoma
    const T = d.m.tri, g = d.topo.gemela, comp = new Int32Array(en.length).fill(-1); let mejor = null;
    for (const s0 of zona) {
      if (comp[s0] >= 0) continue; const lista = [s0]; comp[s0] = s0;
      for (let i = 0; i < lista.length; i++) for (let k = 0; k < 3; k++) { const x = g[3 * lista[i] + k]; if (x < 0) continue; const F = (x / 3) | 0; if (fuera[F] && comp[F] < 0) { comp[F] = s0; lista.push(F); } }
      if (!mejor || lista.length > mejor.length) mejor = lista;
    }
    const en2 = new Uint8Array(en.length); for (const f of mejor) en2[f] = 1;
    return { en: en2, zona: mejor };
  }
  // Borde exterior del detalle (el lazo más largo), como lista de vértices en orden.
  function borde(d, en) {
    const { m, topo } = d, T = m.tri, P = m.pos, sig = new Map();
    for (let f = 0; f < en.length; f++) if (en[f]) for (let k = 0; k < 3; k++) {
      const g = topo.gemela[3 * f + k]; if (g >= 0 && en[(g / 3) | 0]) continue;
      sig.set(T[3 * f + k], T[3 * f + (k + 1) % 3]);
    }
    let mejor = null, mejorL = 0; const visto = new Set();
    for (const v0 of sig.keys()) {
      if (visto.has(v0)) continue; const lazo = []; let v = v0, L = 0;
      while (!visto.has(v) && sig.has(v)) { visto.add(v); lazo.push(v); const w = sig.get(v); L += Math.hypot(P[3 * w] - P[3 * v], P[3 * w + 1] - P[3 * v + 1], P[3 * w + 2] - P[3 * v + 2]); v = w; }
      if (v === v0 && lazo.length >= 3 && L > mejorL) { mejor = lazo; mejorL = L; }
    }
    return mejor ? { lazo: mejor, largo: mejorL } : null;
  }
  // Puntos repartidos a lo largo del borde (entre 12 y 64, según su tamaño en el modelo).
  // Contorno que sigue de cerca el borde del detalle: se suaviza apenas (quita dientes de los triángulos
  // sin tocar las esquinas marcadas) y se dejan más puntos donde el borde se curva, para que ningún tramo
  // recto atraviese triángulos que no son de la pieza.
  function repartir(d, lazo, largo) {
    const P = d.m.pos; let pts = lazo.map(v => [P[3 * v], P[3 * v + 1], P[3 * v + 2]]);
    const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    // 1) repartir parejo y denso (cada tramo corto) para poder suavizar sin depender del tamaño de los triángulos
    // (como mucho unas 1500 muestras, aunque el borde tenga miles de vértices)
    const nM = Math.min(1500, Math.max(24, pts.length * 2)), den = []; { let acum = 0, j = 0; const seg = i => dist(pts[i], pts[(i + 1) % pts.length]);
      for (let k = 0; k < nM; k++) { const meta = k * largo / nM; while (j < pts.length - 1 && acum + seg(j) < meta) { acum += seg(j); j++; }
        const a = pts[j], b = pts[(j + 1) % pts.length], l = seg(j) || 1, t = Math.max(0, Math.min(1, (meta - acum) / l)); den.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); } }
    pts = den; const n = pts.length;
    // 2) suavizado sutil: pocas pasadas, desplazamiento limitado y las esquinas (>45°) quietas
    const ang = i => { const a = pts[(i - 3 + n) % n], b = pts[i], c = pts[(i + 3) % n], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - b[0], c[1] - b[1], c[2] - b[2]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1; return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / lu / lv))); };
    const esquina = pts.map((_, i) => ang(i) > Math.PI / 4), orig = pts.map(p => p.slice()), lim = largo * .004;
    for (let pasada = 0; pasada < 4; pasada++) {
      const nv = pts.map((p, i) => {
        if (esquina[i]) return p;
        const a = pts[(i - 1 + n) % n], c = pts[(i + 1) % n];
        return [p[0] + .5 * ((a[0] + c[0]) / 2 - p[0]), p[1] + .5 * ((a[1] + c[1]) / 2 - p[1]), p[2] + .5 * ((a[2] + c[2]) / 2 - p[2])];
      });
      for (let i = 0; i < n; i++) { const o = orig[i], q = nv[i], dd = dist(o, q); if (dd > lim) for (let k = 0; k < 3; k++) q[k] = o[k] + (q[k] - o[k]) * lim / dd; }
      pts = nv;
    }
    // 3) dejar solo los puntos necesarios: ningún tramo se separa del borde más que la tolerancia
    const sim = tol => {
      const keep = new Uint8Array(n), pila = [];
      // arranca en dos puntos opuestos (y en todas las esquinas)
      const esq = esquina.map((e, i) => e ? i : -1).filter(i => i > 0), ini = [0, n >> 1, ...(esq.length <= 40 ? esq : [])].sort((a, b) => a - b).filter((v, k, A) => !k || v !== A[k - 1]);
      ini.forEach(i => keep[i] = 1);
      for (let k = 0; k < ini.length; k++) pila.push([ini[k], ini[(k + 1) % ini.length]]);
      while (pila.length) {
        const [a, b] = pila.pop(), A = pts[a], B = pts[b], L = (b - a + n) % n || n; let mx = 0, mi = -1;
        const ab = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1e-12;
        for (let t = 1; t < L; t++) {
          const i = (a + t) % n, p = pts[i], u = Math.max(0, Math.min(1, ((p[0] - A[0]) * ab[0] + (p[1] - A[1]) * ab[1] + (p[2] - A[2]) * ab[2]) / l2));
          const dd = Math.hypot(p[0] - A[0] - ab[0] * u, p[1] - A[1] - ab[1] * u, p[2] - A[2] - ab[2] * u); if (dd > mx) { mx = dd; mi = i; }
        }
        if (mx > tol && mi >= 0) { keep[mi] = 1; pila.push([a, mi], [mi, b]); }
      }
      return pts.filter((_, i) => keep[i]);
    };
    let tol = Math.max(d.diag * .0015, largo * .006), out = sim(tol);
    for (let v = 0; out.length > 96 && v < 30; v++) { tol *= 1.4; out = sim(tol); }
    // mínimo de puntos para poder ajustar a mano
    while (out.length < 12) { let bi = 0, bl = -1; for (let i = 0; i < out.length; i++) { const l = dist(out[i], out[(i + 1) % out.length]); if (l > bl) { bl = l; bi = i; } } const a = out[bi], b = out[(bi + 1) % out.length]; out.splice(bi + 1, 0, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]); }
    return out;
  }

  // ---------- detalles que dan la vuelta y uniones (cuello de la ropa, pelo con cabeza) ----------
  // La cuña entra en una sola dirección; para un detalle que rodea la figura, la pieza se corta
  // siguiendo la superficie: en cada punto entra de frente (hacia dentro) la profundidad elegida.
  // La zona se busca por la forma: los surcos hondos la limitan y los relieves pequeños (puntadas,
  // mechones, tejido) no la cortan.
  const espera = async t => { ctx.espera?.(true, t); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30))); };
  function unColor(d) { if (d.unColor == null) { const c = d.clave; let u = true; for (let f = 1; f < c.length && u; f++) if (c[f] !== c[0]) u = false; d.unColor = u; } return d.unColor; }
  function valles(d) {
    if (d.hv) return d;
    const h = prepararForma(d.m, d.topo, .012).h, nf = h.length;
    // umbral de «surco hondo»: el 12 % de la superficie con más pliegue hacia dentro
    const paso = Math.max(1, Math.floor(nf / 60000)), muestra = [];
    for (let f = 0; f < nf; f += paso) muestra.push(f);
    muestra.sort((a, b) => h[b] - h[a]);
    let tot = 0; for (const f of muestra) tot += d.area[f];
    let acum = 0, thr = Infinity; for (const f of muestra) { acum += d.area[f]; if (acum > tot * .12) { thr = h[f]; break; } }
    d.hv = h; d.thrV = Math.max(thr, 0); return d;
  }
  let trabajador = null, idT = 0;
  function formas(d) {
    if (d.formas) return Promise.resolve(d.formas);
    return new Promise(res => {
      const listo = r => { d.formas = r; res(r); };
      const local = () => { try { listo(partesPorForma(d.m, d.topo)); } catch (e) { console.error(e); res(null); } };
      try {
        trabajador ??= new Worker(new URL('./separacion-inteligente.js?v=20261205c', import.meta.url), { type: 'module' });
        const id = ++idT, pos = Float32Array.from(d.m.pos), tri = Uint32Array.from(d.m.tri), gemela = Int32Array.from(d.topo.gemela);
        const w = trabajador, al = ({ data }) => { if (data.id !== id) return; w.removeEventListener('message', al);
          // (memoria: el trabajador se cierra al terminar, así el navegador recupera enseguida todo lo que usó)
          if (trabajador === w) trabajador = null; w.terminate(); data.error ? local() : listo(data); };
        w.addEventListener('message', al); w.onerror = () => { if (trabajador === w) trabajador = null; w.terminate(); local(); };
        w.postMessage({ tipo: 'partesForma', id, pos, tri, gemela }, [pos.buffer, tri.buffer, gemela.buffer]);
      } catch { local(); }
    });
  }
  // zona: desde la cara tocada, sin cruzar surcos hondos; luego se rellenan los huequitos de dentro
  function zonaPorSurcos(d, f0) {
    const g = d.topo.gemela, nf = d.area.length, hv = d.hv, thr = d.thrV;
    if (hv[f0] >= thr) return null;
    const en = new Uint8Array(nf), lista = [f0]; en[f0] = 1; let A = d.area[f0];
    for (let i = 0; i < lista.length; i++) for (let k = 0; k < 3; k++) {
      const x = g[3 * lista[i] + k]; if (x < 0) continue; const F = (x / 3) | 0;
      if (en[F] || hv[F] >= thr) continue; en[F] = 1; lista.push(F); A += d.area[F]; if (A > d.total * .45) return null;
    }
    if (A < d.total * .003) return null;
    rellenar(d, en, .03); return en;
  }
  // huecos dentro de la zona (componentes de fuera pequeñas): pasan a la zona
  function rellenar(d, en, frac) {
    const g = d.topo.gemela, nf = en.length, c = new Int32Array(nf).fill(-1);
    for (let f0 = 0; f0 < nf; f0++) {
      if (en[f0] || c[f0] >= 0) continue; const lista = [f0]; c[f0] = f0; let A = 0;
      for (let i = 0; i < lista.length; i++) { A += d.area[lista[i]]; for (let k = 0; k < 3; k++) { const x = g[3 * lista[i] + k]; if (x < 0) continue; const F = (x / 3) | 0; if (!en[F] && c[F] < 0) { c[F] = f0; lista.push(F); } } }
      if (A < d.total * frac) for (const f of lista) en[f] = 1;
    }
  }
  async function zonaEnvolvente(d, f0) {
    valles(d);
    let en = zonaPorSurcos(d, f0), como = 'surcos';
    if (!en) {
      // tocaste justo la unión o una zona con muchos surcos: la parte de la figura que hay ahí, por la forma
      status('Buscando las partes por la forma…'); await new Promise(r => setTimeout(r, 30));
      const r = await formas(d); if (!r) return null;
      const L = r.etiquetas[f0], nf = d.area.length; en = new Uint8Array(nf); let A = 0;
      for (let f = 0; f < nf; f++) if (r.etiquetas[f] === L) { en[f] = 1; A += d.area[f]; }
      if (A > d.total * .6) return { grande: true };
      rellenar(d, en, .01); como = 'forma';
    }
    return { en, como };
  }
  async function envolvente(d, f0, h) {
    await espera('Analizando la forma…');
    try {
      const z = await zonaEnvolvente(d, f0);
      if (!z) { info('Ahí no encontré un detalle con borde claro. Toca un ojo, un botón, una ceja… o el borde donde se unen dos partes.'); status('Bisturí imán: no se encontró un borde en ese punto.'); return; }
      if (z.grande) { info('Esa zona es casi todo el modelo. Toca la otra parte de la unión (por ejemplo, el pelo en vez de la cara).'); return; }
      const b = borde(d, z.en); if (!b) { info('No se pudo seguir el borde de esa zona.'); return; }
      const puntos = repartir(d, b.lazo, b.largo), N = new THREE.Vector3();
      for (let f = 0; f < z.en.length; f++) if (z.en[f]) N.add(new THREE.Vector3(d.fn[3 * f], d.fn[3 * f + 1], d.fn[3 * f + 2]).multiplyScalar(d.area[f]));
      if (N.lengthSq() < 1e-12) N.copy(h.face.normal).transformDirection(h.object.matrixWorld);
      N.normalize().negate();
      let A = 0; for (let f = 0; f < z.en.length; f++) if (z.en[f]) A += d.area[f];
      const D = Math.min(d.diag * .03, Math.sqrt(A) * .25), rayo = ray.ray.clone(), mesh = h.object, geo = mesh.geometry, en = z.en;
      const ok = cuna.abrirIman({ nombre: 'detalle', N: N.toArray(), puntos, sinCamara: true, D, conProf: true,
        texto: 'Este detalle da la vuelta: el corte sigue la superficie y entra de frente en cada punto. Ajusta la profundidad y pulsa «Cortar».',
        alCortar: f => cortarEnvolvente(rayo, mesh, geo, en, f?.tramos?.[f.tramos.length - 1]?.D || D) },
        () => { if (activo) { abajo.hidden = false; info('Toca otro detalle del modelo para rodearlo.'); } });
      if (ok) { abajo.hidden = true; status(`Bisturí imán: se marcó toda la zona (${z.como === 'forma' ? 'por la forma' : 'hasta los surcos'}). El corte seguirá la superficie; pulsa «Cortar».`); }
    } finally { ctx.espera?.(false); }
  }
  async function cortarEnvolvente(rayo, mesh0, geo0, en0, D) {
    let mesh = mesh0, en = en0, d;
    if (!ctx.meshes.includes(mesh0) || mesh0.geometry !== geo0) {
      // un corte anterior cambió la malla: se vuelve a buscar la zona con el mismo toque
      ray.ray.copy(rayo);
      const h = ray.intersectObjects(ctx.meshes.filter(m => m.visible && !m.userData.bisturiAlignmentPin), false)[0];
      if (!h || h.faceIndex == null) throw new Error('no se encontró la zona');
      mesh = h.object; d = preparar(mesh); const f0 = d.inv[h.faceIndex]; const z = f0 >= 0 && await zonaEnvolvente(d, f0);
      if (!z || !z.en) throw new Error('la zona cambió con los cortes anteriores'); en = z.en;
    } else d = preparar(mesh);
    const r = cortarConProfundidad({ pos: d.m.pos, tri: d.m.tri }, en, D, d.mat, { nombre: 'el detalle' });
    const pieza = r.piezas.find(x => x.lado === 'seleccion'), resto = r.piezas.find(x => x.lado === 'resto');
    const nombre = mesh.name || 'Pieza';
    cache.delete(mesh.geometry);
    ctx.aplicar(mesh, [{ mallas: [{ malla: resto.malla, col: resto.color }] }, { mallas: [{ malla: pieza.malla, col: pieza.color }] }], i => i ? `${nombre} (detalle)` : nombre);
  }

  // ---------- toque ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function golpe(e) {
    const r = lienzo.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const lista = ctx.meshes.filter(m => m.visible && !m.userData.bisturiAlignmentPin);
    const h = ray.intersectObjects(lista, false)[0]; return h && h.faceIndex != null ? h : null;
  }
  async function detectarEn(e) {
    if (!activo || ocupado) return;
    const h = golpe(e); if (!h) { info('Toca sobre el modelo, encima del detalle que quieres sacar.'); return; }
    ocupado = true;
    try {
      let d;
      if (!cache.has(h.object.geometry)) { ctx.espera?.(true, 'Buscando el borde…'); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); }
      try { d = preparar(h.object); } finally { ctx.espera?.(false); }
      const f0 = d.inv[h.faceIndex]; if (f0 < 0) return;
      // ¿La cara tocada es parte de una pieza cerrada aparte, metida en el modelo (botón, ojo, nariz
      // hechos por separado, como en Tinkercad)? Entonces se separa entera, sin cuña.
      { const comp = componente(d, f0);
        if (comp) { // se muestra dónde asoma; al pulsar «Cortar» sale entera y el modelo queda con su hueco
          const vis = parteFuera(d, comp, h.object), b2 = vis && borde(d, vis.en);
          if (!b2) { info('Ese detalle es una pieza suelta que no toca el resto: sepárala con «Separar partes sueltas».'); return; }
          const pts = repartir(d, b2.lazo, b2.largo), N2 = new THREE.Vector3();
          for (const f of vis.zona) N2.add(new THREE.Vector3(d.fn[3 * f], d.fn[3 * f + 1], d.fn[3 * f + 2]).multiplyScalar(d.area[f]));
          if (N2.lengthSq() < 1e-12) N2.copy(h.face.normal).transformDirection(h.object.matrixWorld);
          N2.normalize().negate();
          const rayo = ray.ray.clone();
          const ok2 = cuna.abrirIman({ nombre: 'detalle', N: N2.toArray(), puntos: pts, sinCamara: true, alCortar: () => sacarMetida(rayo) }, () => { if (activo) { abajo.hidden = false; info('Toca otro detalle del modelo para rodearlo.'); } });
          if (ok2) { abajo.hidden = true; status('Bisturí imán: esta pieza va metida en el modelo. Pulsa «Cortar» para sacarla entera; el modelo queda con su hueco.'); }
          return;
        } }
      let det = null;
      if (unColor(d)) {
        // un solo color (por ejemplo, un STL): la zona va hasta los surcos hondos; puntadas o mechones no la cortan
        await espera('Analizando la forma…');
        try { valles(d); const z = zonaPorSurcos(d, f0); if (z) { const zona = []; for (let f = 0; f < z.length; f++) if (z[f]) zona.push(f); det = { en: z, zona }; } } finally { ctx.espera?.(false); }
      }
      if (!det) det = detalle(d, f0);
      if (!det) { await envolvente(d, f0, h); return; }
      // Si el detalle es una pieza cerrada metida en el modelo (un botón, un ojo, una nariz hechos aparte),
      // su borde es donde asoma: se queda solo con la parte que está fuera del resto del modelo.
      // Si el detalle es una pieza cerrada metida en el modelo (un botón, un ojo o una nariz hechos aparte,
      // como en Tinkercad), no se corta con cuña: se separa entera y el modelo queda con su hueco.
      const b = borde(d, det.en); if (!b) { info('No se pudo seguir el borde de ese detalle. Prueba tocando un poco más adentro.'); return; }
      // Dirección de entrada: hacia dentro, contraria a la normal media del detalle.
      const N = new THREE.Vector3(); let sumaA = 0;
      for (const f of det.zona) { N.add(new THREE.Vector3(d.fn[3 * f], d.fn[3 * f + 1], d.fn[3 * f + 2]).multiplyScalar(d.area[f])); sumaA += d.area[f]; }
      // Un detalle que da la vuelta a la figura (como una bufanda) mira hacia todos lados: la cuña entra en una
      // sola dirección y se llevaría media figura, así que no se arma.
      const Nn = N.clone().normalize(); let deFrente = 0;
      for (const f of det.zona) if (d.fn[3 * f] * Nn.x + d.fn[3 * f + 1] * Nn.y + d.fn[3 * f + 2] * Nn.z > .05) deFrente += d.area[f];
      if (N.lengthSq() < 1e-12 || deFrente < sumaA * .8) { await envolvente(d, f0, h); return; }
      if (N.lengthSq() < 1e-12) N.copy(h.face.normal).transformDirection(h.object.matrixWorld);
      N.normalize().negate();
      const puntos = repartir(d, b.lazo, b.largo);
      // Profundidad inicial: un tercio del ancho del detalle.
      const bx = new THREE.Box3(); for (const p of puntos) bx.expandByPoint(new THREE.Vector3().fromArray(p));
      const D = Math.min(bx.getSize(new THREE.Vector3()).length() * .33, d.diag * .08);
      // La tapa de arriba de la cuña se pone justo encima del propio detalle (no encima de todo lo que haya
      // en esa dirección), así no se lleva otras partes, como la cabeza o el sombrero.
      const altura = []; const paso = Math.max(1, Math.floor(det.zona.length / 1500)), T = d.m.tri, P = d.m.pos;
      for (let i = 0; i < det.zona.length; i += paso) { const f = det.zona[i]; for (let k = 0; k < 3; k++) { const v = T[3 * f + k]; altura.push([P[3 * v], P[3 * v + 1], P[3 * v + 2]]); } }
      const ok = cuna.abrirIman({ nombre: 'detalle', N: N.toArray(), puntos, sinCamara: true, D, altura }, () => { if (activo) { abajo.hidden = false; info('Toca otro detalle del modelo para rodearlo.'); } });
      if (ok) { abajo.hidden = true; status(`Bisturí imán: contorno de ${puntos.length} puntos alrededor del detalle. Ajusta la cuña y pulsa «Cortar».`); }
    } catch (err) { console.error(err); status('No se pudo preparar la pieza: ' + err.message); }
    finally { ocupado = false; }
  }
  // Un toque (sin arrastrar) busca el detalle; arrastrar gira la vista como siempre.
  let toque = null;
  caja.addEventListener('pointerdown', e => { toque = activo && e.target === lienzo && e.isPrimary && e.button === 0 && !cuna.enIman ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } : null; }, { capture: true });
  caja.addEventListener('pointerup', e => {
    const t = toque; toque = null;
    if (!t || t.id !== e.pointerId || !activo || cuna.enIman || ctx.enVista) return;
    if (e.timeStamp - t.t > 450 || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 6) return;
    detectarEn(e);
  }, { capture: true });

  // ---------- activar / salir ----------
  function activar(on) {
    if (on === activo) return;
    if (on && ctx.busy()) { status('Vuelve a la vista ensamblada y desactiva Rayos X para usar el Bisturí imán.'); $('vBisturiMagnetico')?.classList.remove('activo'); return; }
    activo = on; abajo.hidden = !on;
    if (on) { ctx.onActivo?.(true); info('Toca un detalle del modelo (un ojo, un botón, una ceja): el contorno se pone solo.'); status('Bisturí imán: toca un detalle del modelo para rodearlo.'); }
    else { if (cuna.enIman) cuna.salirIman(false); toque = null; }
  }
  window.addEventListener('cajon-abierto', e => activar(e.detail === 'bisturiMagnetico'));
  for (const id of ['vSeleccionar', 'vMover', 'vRotar', 'vEscalar', 'vCortePlano']) $(id)?.addEventListener('click', () => { if (activo) { window.dispatchEvent(new CustomEvent('cajon-abierto', { detail: null })); } });
  const api = { activar, get activo() { return activo; }, detectarEn, get enIman() { return cuna.enIman; }, get puntos() { return cuna.puntos; }, get tramos() { return cuna.tramos; } };
  window.bisturiMagnetico = api;
  return api;
}

// Copia de la maquinaria del Bisturí cuña, solo para el Bisturí imán (el Bisturí cuña no se toca).
function maquinaCuna(ctx) {
  const { THREE, scene, camera, renderer, orbit, status } = ctx;
  const $ = id => document.getElementById(id);
  const lienzo = renderer.domElement, caja = lienzo.parentElement;
  let activo = false, ocupado = false, fase = 'vista', modo = 'poligono';
  // La cuña vive en un «pivote»: sus ejes locales son U, V (plano de la vista) y Z = dirección de entrada.
  const pivote = new THREE.Object3D(); scene.add(pivote);
  let puntos = [], cerrado = false, elegido = -1;                 // puntos: {x, y, w} en coordenadas del pivote
  let tramos = [{ D: 0, s: .6 }], wTop = null, wC = 0, cil = null; // cil: {x, y, w, r, lados}
  let gizmo = null;
  // Bisturí imán: un dedo gira la vista; dos toques eligen un punto y luego arrastrarlo lo mueve.
  let iman = null, selIman = -1, toqueIman = null;

  // ---------- barra ----------
  const barra = document.createElement('div'); barra.className = 'bisturi-barra abajo bk-barra'; barra.hidden = true;
  barra.innerHTML = `<p class="bisturi-info bk-info"></p>
    <span class="bk-grupo bk-g-vista">
      <button type="button" class="secondary bk-modo" title="Contorno libre o cilindro">Modo: contorno</button>
      <button type="button" class="bk-fijar">Fijar vista</button></span>
    <span class="bk-grupo bk-g-contorno" hidden>
      <button type="button" class="secondary bk-deshacer">Quitar punto</button>
      <button type="button" class="bk-cerrar" disabled>Cerrar contorno</button>
      <label class="bk-lados" hidden>Lados <input type="range" min="6" max="48" step="1" value="12"> <b>12</b></label></span>
    <span class="bk-grupo bk-g-cuna" hidden>
      <label>Profundidad <input class="bk-prof" type="range" min="0" max="1000" step="1"> <b class="bk-prof-v"></b></label>
      <label>Fondo <input class="bk-fondo" type="range" min="30" max="100" step="1"> <b class="bk-fondo-v"></b></label>
      <span class="bk-tramos"><button type="button" class="secondary bk-mas">+ Tramo</button><button type="button" class="secondary bk-menos">− Tramo</button> <b class="bk-tramos-v"></b></span>
      <span class="bk-transf"><button type="button" class="secondary bk-t" data-m="translate">Mover</button><button type="button" class="secondary bk-t" data-m="rotate">Girar</button><button type="button" class="secondary bk-t" data-m="scale">Escalar</button></span>
      <button type="button" class="secondary bk-quitar-iman" hidden>Quitar punto</button>
      <button type="button" class="secondary bk-quitar-contorno" hidden>Quitar contorno</button>
      <button type="button" class="bk-cortar">Cortar</button></span>
    <span class="bk-grupo bk-g-cola" hidden><b class="bk-cola-v"></b> <button type="button" class="secondary bk-saltar">Saltar</button></span>
    <button type="button" class="secondary bk-borrar">Empezar de nuevo</button>`;
  ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'keydown'].forEach(t => barra.addEventListener(t, e => e.stopPropagation()));
  caja.append(barra);
  const q = s => barra.querySelector(s), info = t => { q('.bk-info').textContent = t; };
  const capa = document.createElement('canvas'); capa.className = 'bc-capa bk-capa'; capa.hidden = true; caja.append(capa);
  const c2 = capa.getContext('2d');

  // Vista 3D de la cuña (verde translúcida, con sus aristas)
  const matCuna = new THREE.MeshBasicMaterial({ color: 0x5cff7a, transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false });
  const cunaVis = new THREE.Mesh(new THREE.BufferGeometry(), matCuna); cunaVis.renderOrder = 9; cunaVis.raycast = () => {}; cunaVis.visible = false; pivote.add(cunaVis);
  const aristas = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x9dffb0, transparent: true, opacity: .8, depthTest: false }));
  aristas.renderOrder = 10; aristas.raycast = () => {}; aristas.visible = false; pivote.add(aristas);

  // ---------- utilidades ----------
  const visibles = () => ctx.meshes.filter(m => m.visible);
  function cajaModelo() { const b = new THREE.Box3(); for (const m of visibles()) { m.updateWorldMatrix(true, false); b.expandByObject(m); } return b; }
  const diagModelo = () => { const b = cajaModelo(); return b.isEmpty() ? 1 : b.getSize(new THREE.Vector3()).length(); };
  const rect = () => lienzo.getBoundingClientRect();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const aLocal = v => pivote.worldToLocal(v.clone());
  const aMundo = (x, y, w) => pivote.localToWorld(new THREE.Vector3(x, y, w));
  function aPantalla(x, y, w) { const r = rect(), p = aMundo(x, y, w).project(camera); return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height, z: p.z }; }
  function rayoPantalla(cx, cy) { const r = rect(); ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); return ray; }
  function tocarModelo(cx, cy) { const h = rayoPantalla(cx, cy).intersectObjects(visibles(), false)[0]; return h ? aLocal(h.point) : null; }
  // punto de la pantalla sobre el plano local z = w (para arrastrar sin despegarse de su profundidad)
  function enPlanoW(cx, cy, w) {
    const r0 = rayoPantalla(cx, cy).ray, o = aLocal(r0.origin), f = aLocal(r0.origin.clone().add(r0.direction)), d = f.sub(o);
    if (Math.abs(d.z) < 1e-9) return null; const t = (w - o.z) / d.z; if (t < 0) return null;
    return { x: o.x + d.x * t, y: o.y + d.y * t };
  }
  const contorno = () => cil ? Array.from({ length: cil.lados }, (_, i) => { const a = i / cil.lados * Math.PI * 2; return { x: cil.x + cil.r * Math.cos(a), y: cil.y + cil.r * Math.sin(a), w: cil.w }; }) : puntos;
  function centro(pol) { let x = 0, y = 0; for (const p of pol) { x += p.x; y += p.y; } return { x: x / pol.length, y: y / pol.length }; }
  function areaPol(pol) { let a = 0; for (let i = 0; i < pol.length; i++) { const p = pol[i], o = pol[(i + 1) % pol.length]; a += p.x * o.y - o.x * p.y; } return a / 2; }
  function seCruzaPol(P) {
    const n = P.length, cr = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const a = P[i], b = P[(i + 1) % n], c = P[j], d = P[(j + 1) % n];
      const d1 = cr(a, b, c), d2 = cr(a, b, d), d3 = cr(c, d, a), d4 = cr(c, d, b);
      if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
    }
    return false;
  }
  const dentro = (P, x, y) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) s = !s; } return s; };
  const radioPol = pol => { const c = centro(pol); return pol.reduce((s, p) => s + Math.hypot(p.x - c.x, p.y - c.y), 0) / pol.length || 1; };

  // Altura de la tapa de arriba: por encima de toda la superficie que queda dentro del contorno
  // (rayos en la dirección de entrada), para que la cuña recoja todo lo que sobresale (rizos, mechones…).
  function medirAltura() {
    const pol = contorno(); if (pol.length < 3) { wTop = null; return; }
    wC = pol.reduce((s, p) => s + p.w, 0) / pol.length;
    if (iman?.altura?.length) { // solo el propio detalle cuenta para la altura de la tapa
      let wmin = Math.min(...pol.map(p => p.w));
      for (const q of iman.altura) { const z = aLocal(new THREE.Vector3(q[0], q[1], q[2])).z; if (z < wmin) wmin = z; }
      wTop = wmin - radioPol(pol) * .08 - diagModelo() * .002; return;
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of pol) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const R = diagModelo() * 2, N = new THREE.Vector3(0, 0, 1).applyQuaternion(pivote.getWorldQuaternion(new THREE.Quaternion())).normalize();
    let wmin = Math.min(...pol.map(p => p.w)); const n = 14, lista = visibles();
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * j / n; if (!dentro(pol, x, y)) continue;
      ray.set(aMundo(x, y, wC - R), N); ray.far = R * 2;
      const h = ray.intersectObjects(lista, false)[0]; if (h) wmin = Math.min(wmin, aLocal(h.point).z);
    }
    ray.far = Infinity;
    wTop = wmin - radioPol(pol) * .08 - diagModelo() * .002;
  }

  // ---------- geometría de la cuña (en coordenadas del pivote) ----------
  // Anillos de la cuña. El de arriba es plano (por encima de todo); el del contorno pasa por cada punto
  // a su propia altura, y cada tramo baja desde ahí, así el borde del corte sigue exactamente los puntos
  // y el grueso de la pieza es el mismo en todo el borde. d: lo que baja cada anillo respecto al punto.
  function anillos() {
    const out = [{ fijo: wTop, d: 0, s: 1 }, { fijo: null, d: 0, s: 1 }]; let d = 0;
    for (const t of tramos) { d += Math.max(t.D, 1e-6); out.push({ fijo: null, d, s: t.s }); }
    return out;
  }
  function geometriaCuna() {
    let pol = contorno().map(p => ({ x: p.x, y: p.y, w: p.w }));
    if (pol.length < 3) throw Error('Hacen falta al menos tres puntos.');
    if (seCruzaPol(pol)) throw Error('El contorno se cruza consigo mismo; mueve los puntos para que no se cruce.');
    if (areaPol(pol) < 0) pol = pol.reverse();
    if (wTop === null) medirAltura();
    const wMin = Math.min(...pol.map(p => p.w)); if (wTop >= wMin) wTop = wMin - radioPol(pol) * .08 - diagModelo() * .002;
    const c = centro(pol), A = anillos(), n = pol.length, pos = new Float32Array(A.length * n * 3), idx = [];
    A.forEach((a, k) => pol.forEach((p, i) => pos.set([c.x + (p.x - c.x) * a.s, c.y + (p.y - c.y) * a.s, a.fijo !== null ? a.fijo : p.w + a.d], 3 * (k * n + i))));
    const tri = THREE.ShapeUtils.triangulateShape(pol.map(p => new THREE.Vector2(p.x, p.y)), []);
    const ultimo = (A.length - 1) * n;
    for (const [a, b, d] of tri) { idx.push(a, d, b); idx.push(ultimo + a, ultimo + b, ultimo + d); } // arriba mira hacia la cámara, abajo hacia dentro
    for (let k = 0; k + 1 < A.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = k * n + i, b = k * n + j, cc = (k + 1) * n + j, d = (k + 1) * n + i; idx.push(a, b, cc, a, cc, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  // La misma cuña en coordenadas del mundo, lista para cortar (con un pequeño desplazamiento opcional).
  function cortadorMundo(dx = 0, dy = 0) {
    const g = geometriaCuna(); if (dx || dy) g.translate(dx, dy, 0);
    pivote.updateWorldMatrix(true, false); g.applyMatrix4(pivote.matrixWorld);
    if (pivote.matrixWorld.determinant() < 0) { const I = g.index.array; for (let k = 0; k < I.length; k += 3) [I[k + 1], I[k + 2]] = [I[k + 2], I[k + 1]]; g.index.needsUpdate = true; }
    g.computeVertexNormals(); g.computeBoundingBox(); return g;
  }
  function actualizarCuna() {
    // mientras se ajusta un punto la cuña se oculta (solo se ven la línea y los puntos)
    const ajustando = (gesto?.modo === 'punto' && gesto.movido) || (iman && selIman >= 0);
    const ver = activo && fase === 'cuna' && !ctx.enVista && !ajustando && !iman?.alCortar;
    if (ver) { try { const g = geometriaCuna(); cunaVis.geometry.dispose(); cunaVis.geometry = g; aristas.geometry.dispose(); aristas.geometry = new THREE.EdgesGeometry(g, 20); } catch (e) { info(e.message); } }
    cunaVis.visible = aristas.visible = ver; window.bisturiRedibujar?.();
  }

  // ---------- dibujo de puntos y contorno (capa 2D) ----------
  function dibujar() { dibujarActivo(); if (iman) dibujarOtros(); }
  function dibujarActivo() {
    const r = rect(), dpr = Math.min(devicePixelRatio || 1, 2);
    if (capa.width !== Math.round(r.width * dpr) || capa.height !== Math.round(r.height * dpr)) { capa.width = Math.round(r.width * dpr); capa.height = Math.round(r.height * dpr); capa.style.width = r.width + 'px'; capa.style.height = r.height + 'px'; }
    c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.clearRect(0, 0, r.width, r.height);
    capa.hidden = !activo || fase === 'vista' || ctx.enVista; if (capa.hidden) return;
    const pol = contorno(); if (!pol.length) return;
    const P = pol.map(p => aPantalla(p.x, p.y, p.w));
    if (cil) { c2.lineWidth = 2.5; c2.strokeStyle = '#ffd23f'; c2.beginPath(); P.forEach((p, i) => i ? c2.lineTo(p.x, p.y) : c2.moveTo(p.x, p.y)); c2.closePath(); c2.stroke(); return; }
    // lo que queda detrás del modelo se ve tenue (punteado) para saber dónde está de verdad
    const V = pol.map(p => verPunto(p));
    const nT = cerrado ? P.length : P.length - 1;
    for (let k = 0; k < nT; k++) {
      const a = P[k], b = P[(k + 1) % P.length], vis = V[k] && V[(k + 1) % P.length];
      c2.globalAlpha = vis ? 1 : .35; c2.setLineDash(vis ? [] : [5, 5]); c2.lineWidth = vis ? 2.5 : 2; c2.strokeStyle = '#ffd23f';
      c2.beginPath(); c2.moveTo(a.x, a.y); c2.lineTo(b.x, b.y); c2.stroke();
    }
    c2.setLineDash([]); c2.globalAlpha = 1;
    // con muchos puntos juntos (contorno del imán) se dibujan más chicos para que la línea se vea
    let rp = 6; if (iman && P.length > 2) { let sum = 0; for (let k = 0; k < P.length; k++) { const q2 = P[(k + 1) % P.length]; sum += Math.hypot(q2.x - P[k].x, q2.y - P[k].y); } rp = Math.max(2.5, Math.min(6, sum / P.length * .38)); }
    P.forEach((p, i) => { if (!V[i] && i !== elegido) { c2.globalAlpha = .55; c2.beginPath(); c2.arc(p.x, p.y, 3.5, 0, Math.PI * 2); c2.lineWidth = 1.2; c2.strokeStyle = '#ffd23f'; c2.stroke(); c2.globalAlpha = 1; return; } c2.beginPath(); c2.arc(p.x, p.y, i === elegido ? 8 : rp, 0, Math.PI * 2); c2.fillStyle = i === elegido ? '#4aa8ff' : (i === 0 && !cerrado ? '#ff9f1c' : '#ffd23f'); c2.fill(); c2.lineWidth = rp < 4 ? 1.2 : 2; c2.strokeStyle = '#0b1e3d'; c2.stroke(); }); c2.globalAlpha = 1;
  }
  orbit.addEventListener('change', () => { if (activo) dibujar(); });
  window.addEventListener('resize', () => { if (activo) dibujar(); });

  // ---------- estado y botones ----------
  function pintarBarra() {
    q('.bk-g-vista').hidden = fase !== 'vista'; q('.bk-g-contorno').hidden = fase !== 'contorno'; q('.bk-g-cuna').hidden = fase !== 'cuna';
    q('.bk-modo').textContent = modo === 'cilindro' ? 'Modo: cilindro' : 'Modo: contorno';
    q('.bk-cerrar').disabled = puntos.length < 3; q('.bk-cerrar').hidden = modo === 'cilindro'; q('.bk-deshacer').hidden = modo === 'cilindro';
    q('.bk-lados').hidden = modo !== 'cilindro';
    const t = tramos[tramos.length - 1], d = diagModelo();
    q('.bk-prof').value = Math.round(t.D / (d * .5) * 1000); q('.bk-prof-v').textContent = (t.D >= 10 ? t.D.toFixed(1) : t.D.toPrecision(2)) + ' mm';
    q('.bk-fondo').value = Math.round(t.s * 100); q('.bk-fondo-v').textContent = Math.round(t.s * 100) + ' %';
    q('.bk-tramos-v').textContent = tramos.length > 1 ? `${tramos.length} tramos (ajustas el último)` : ''; q('.bk-menos').hidden = tramos.length < 2;
    q('.bk-g-cola').hidden = !cola.length; q('.bk-cola-v').textContent = cola.length ? `Propuesta: ${cola[0].nombre} (quedan ${cola.length})` : '';
    if (gizmo) barra.querySelectorAll('.bk-t').forEach(b => b.classList.toggle('activo', !!gizmo.object && gizmo.mode === b.dataset.m));
  }
  function textoAyuda() {
    info(fase === 'vista' ? 'Gira el modelo hasta ver bien la zona que quieres sacar y pulsa «Fijar vista». La cuña entrará en esa dirección.'
      : fase === 'contorno' ? (modo === 'cilindro' ? 'Toca el centro y arrastra para el radio. Con dos dedos puedes girar la vista.'
        : !puntos.length ? 'Toca sobre el modelo para poner puntos siguiendo el borde de la zona.'
        : puntos.length < 3 ? 'Sigue poniendo puntos alrededor de la zona.' : 'Toca el primer punto (naranja) o «Cerrar contorno» para terminar.')
      : 'Ajusta profundidad y fondo. Arrastra puntos, toca una línea para añadir uno, dos toques para borrarlo. «Cortar» saca la pieza.');
  }
  function reiniciar(mantenerVista = false) {
    puntos = []; cerrado = false; elegido = -1; cil = null; tramos = [{ D: 0, s: .6 }]; wTop = null;
    if (gizmo) gizmo.detach();
    if (!mantenerVista) { fase = 'vista'; remapear(false); } else fase = 'contorno';
    actualizarCuna(); pintarBarra(); textoAyuda(); dibujar();
  }
  function fijarVista() {
    const b = cajaModelo(); if (b.isEmpty()) { status('No hay ninguna pieza visible.'); return; }
    const N = new THREE.Vector3(); camera.getWorldDirection(N);
    let V = camera.up.clone().projectOnPlane(N); if (V.lengthSq() < 1e-8) V.set(0, 0, 1).projectOnPlane(N); V.normalize();
    const U = new THREE.Vector3().crossVectors(V, N).normalize(); // U × V = N: ejes de mano derecha
    pivote.position.copy(b.getCenter(new THREE.Vector3())); pivote.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(U, V, N)); pivote.scale.set(1, 1, 1);
    pivote.updateMatrixWorld(true);
    fase = 'contorno'; remapear(true); pintarBarra(); textoAyuda(); dibujar();
  }
  function cerrarContorno() {
    const pol = contorno(); if (pol.length < 3) return;
    // (una pieza que sale entera o un corte que sigue la superficie no usan el contorno plano: puede «cruzarse» visto de frente)
    if (!iman?.alCortar && seCruzaPol(pol)) { info('El contorno se cruza consigo mismo; mueve los puntos para que no se cruce.'); return; }
    cerrado = true; fase = 'cuna'; wTop = null; medirAltura();
    // valores iniciales: la mitad del tamaño del contorno de hondo, fondo al 60 %
    if (!tramos[0].D) tramos[0].D = radioPol(pol) * .7;
    // el pivote pasa al centro del contorno (así girar y escalar actúan sobre la cuña)
    const c = centro(pol), w = wC, nuevo = aMundo(c.x, c.y, w), viejoInv = pivote.matrixWorld.clone();
    pivote.position.copy(nuevo); pivote.updateMatrixWorld(true);
    const inv = pivote.matrixWorld.clone().invert(), mover = p => { const v = new THREE.Vector3(p.x, p.y, p.w).applyMatrix4(viejoInv).applyMatrix4(inv); p.x = v.x; p.y = v.y; p.w = v.z; };
    if (cil) { const p = { x: cil.x, y: cil.y, w: cil.w }; mover(p); Object.assign(cil, p); } else puntos.forEach(mover);
    wTop = null; medirAltura();
    pintarBarra(); textoAyuda(); actualizarCuna(); dibujar();
  }
  const cambio = () => { wTop = null; if (fase === 'cuna') { medirAltura(); actualizarCuna(); } pintarBarra(); dibujar(); if (ctx.enVista) ctx.cerrarVista(false); };

  q('.bk-modo').onclick = () => { modo = modo === 'cilindro' ? 'poligono' : 'cilindro'; pintarBarra(); textoAyuda(); };
  q('.bk-fijar').onclick = fijarVista;
  q('.bk-cerrar').onclick = cerrarContorno;
  q('.bk-deshacer').onclick = () => { if (!puntos.length) return; puntos.splice(elegido >= 0 ? elegido : puntos.length - 1, 1); elegido = puntos.length - 1; pintarBarra(); textoAyuda(); dibujar(); };
  q('.bk-lados input').oninput = e => { q('.bk-lados b').textContent = e.target.value; if (cil) { cil.lados = +e.target.value; cambio(); } };
  q('.bk-prof').oninput = e => { tramos[tramos.length - 1].D = Math.max(diagModelo() * .002, e.target.value / 1000 * diagModelo() * .5); actualizarCuna(); pintarBarra(); if (ctx.enVista) ctx.rehacerVista?.(); };
  q('.bk-fondo').oninput = e => { tramos[tramos.length - 1].s = e.target.value / 100; actualizarCuna(); pintarBarra(); if (ctx.enVista) ctx.rehacerVista?.(); };
  q('.bk-mas').onclick = () => { const t = tramos[tramos.length - 1]; tramos.push({ D: t.D * .5, s: Math.max(.3, t.s * .8) }); actualizarCuna(); pintarBarra(); };
  q('.bk-menos').onclick = () => { if (tramos.length > 1) tramos.pop(); actualizarCuna(); pintarBarra(); };
  q('.bk-borrar').onclick = () => { if (ctx.enVista) ctx.cerrarVista(false); if (iman) { salirIman(); return; } reiniciar(); };
  barra.querySelectorAll('.bk-t').forEach(b => b.onclick = () => {
    if (!gizmo) {
      gizmo = new ctx.TransformControls(camera, lienzo); scene.add(gizmo.getHelper());
      gizmo.addEventListener('dragging-changed', e => { orbit.enabled = !e.value; if (!e.value) { wTop = null; medirAltura(); actualizarCuna(); } });
      gizmo.addEventListener('objectChange', () => { dibujar(); window.bisturiRedibujar?.(); });
    }
    if (gizmo.object && gizmo.mode === b.dataset.m) gizmo.detach(); else { gizmo.setMode(b.dataset.m); gizmo.attach(pivote); }
    pintarBarra(); window.bisturiRedibujar?.();
  });

  // ---------- corte ----------
  async function cortarAhora() {
    if (fase !== 'cuna') { status('Primero cierra el contorno.'); return false; }
    let geo; try { geo = cortadorMundo(); } catch (e) { status('No se pudo cortar: ' + e.message); return false; }
    const d = radioPol(contorno()) * 1e-3, alternativas = [[d, d * .7], [-d * .6, d * 1.3]].map(([x, y]) => { const g = cortadorMundo(x, y); return { hueco: g, pieza: g }; });
    const bb = geo.boundingBox, lista = visibles().filter(m => { m.updateWorldMatrix(true, false); return new THREE.Box3().setFromObject(m).intersectsBox(bb); });
    const marca = ctx.marcaDeshacer?.() ?? 0; let hechos = 0, ultimoError = '';
    cunaVis.visible = aristas.visible = false;
    let grande = null;
    for (const m of lista) {
      try { const r = await ctx.cutFreeShape(m, { hueco: geo, pieza: geo, alternativas }, null); hechos++; if (r?.resto && (!grande || r.resto.geometry.attributes.position.count > grande.geometry.attributes.position.count)) grande = r.resto; }
      catch (e) { if (!/no corta|abarca toda/.test(e.message)) { console.error(e); ultimoError = e.message; } }
    }
    ctx.unirDeshacer?.(marca);
    // se sigue trabajando sobre el modelo (la pieza con el hueco), no sobre el trozo que salió
    if (grande && ctx.meshes.includes(grande)) ctx.seleccionar?.(grande);
    geo.dispose(); for (const a of alternativas) a.hueco.dispose();
    if (!hechos) { status(ultimoError ? 'No se pudo cortar: ' + ultimoError : 'La cuña no toca ninguna pieza: revisa la vista y el contorno.'); actualizarCuna(); return false; }
    return true;
  }
  const vista = ctx.vistaPorCorte(cortarAhora);
  vista.texto = 'Vista previa de la cuña: mueve el deslizador para ver la pieza separada. «Cortar» hace el corte.';
  const vT = vista.terminar.bind(vista);
  vista.terminar = c => { const r = vT(c); actualizarCuna(); dibujar(); return r; };
  q('.bk-cortar').onclick = async () => {
    if (ocupado || fase !== 'cuna') return;
    if (iman) { await cortarTodos(); return; }
    if (ctx.enVista) { ctx.cerrarVista(true); despuesDeCortar(); status('Cuña cortada tal como la viste en la vista previa. «Deshacer» la devuelve.'); return; }
    if (ctx.busy()) return status('Vuelve a la vista ensamblada del modelo y desactiva Rayos X.');
    ocupado = true; q('.bk-cortar').disabled = true; status('Cortando la cuña…');
    try { if (await cortarAhora()) { despuesDeCortar(); status('Cuña cortada: la pieza sale maciza y la de debajo tiene su hueco. «Deshacer» la devuelve.'); } }
    catch (e) { console.error(e); status('No se pudo cortar: ' + e.message); }
    finally { ocupado = false; q('.bk-cortar').disabled = false; }
  };
  // Bisturí imán: todos los contornos seguidos (primero las cuñas, al final las piezas metidas) y un solo «Deshacer».
  async function cortarTodos() {
    if (ctx.busy()) return status('Vuelve a la vista ensamblada del modelo y desactiva Rayos X.');
    if (ctx.enVista) ctx.cerrarVista(false);
    const lista = [...otros, foto()].sort((a, b) => (a.alCortar ? 1 : 0) - (b.alCortar ? 1 : 0));
    ocupado = true; q('.bk-cortar').disabled = true; cunaVis.visible = aristas.visible = false; capa.hidden = true;
    const marca = ctx.marcaDeshacer?.() ?? 0; let bien = 0; const fallos = [];
    try {
      for (let i = 0; i < lista.length; i++) {
        const f = lista[i]; status(`Cortando ${i + 1} de ${lista.length}…`); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
        try {
          if (f.alCortar) { await f.alCortar(f); await ctx.esperarLibre?.(); bien++; }
          else { restaurar(f); cunaVis.visible = aristas.visible = false; if (await cortarAhora()) bien++; else fallos.push(i + 1); }
        } catch (e) { console.error(e); fallos.push(i + 1); }
      }
    } finally { ocupado = false; q('.bk-cortar').disabled = false; ctx.unirDeshacer?.(marca); }
    salirIman();
    status(bien ? `Listo: ${bien} detalle(s) cortado(s)` + (fallos.length ? `; no se pudo con el ${fallos.join(', ')}.` : '.') + ' «Deshacer» los devuelve todos.' : 'No se pudo cortar ningún detalle.');
  }
  function despuesDeCortar() { if (iman) { salirIman(); return; } if (cola.length) { cola.shift(); siguienteDeCola(); } else reiniciar(); }

  // ---------- gestos ----------
  const dedos = new Set(); let gesto = null, ultimoToque = null, original = null;
  function remapear(on) {
    if (on && iman) return;
    if (on && !original) {
      original = { L: orbit.mouseButtons.LEFT, R: orbit.mouseButtons.RIGHT, U: orbit.touches.ONE, D: orbit.touches.TWO };
      orbit.mouseButtons.LEFT = null; orbit.mouseButtons.RIGHT = THREE.MOUSE.ROTATE; orbit.touches.ONE = null; orbit.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
    } else if (!on && original) { orbit.mouseButtons.LEFT = original.L; orbit.mouseButtons.RIGHT = original.R; orbit.touches.ONE = original.U; orbit.touches.TWO = original.D; original = null; }
  }
  function buscarPunto(x, y, radio) { let mejor = -1, dm = radio; puntos.forEach((p, i) => { const s = aPantalla(p.x, p.y, p.w), d = Math.hypot(s.x - x, s.y - y); if (d < dm && (i === elegido || verPunto(p))) { dm = d; mejor = i; } }); return mejor; }
  // ¿el punto se ve desde la cámara o lo tapa el modelo?
    function verPunto(p) { return window.bisturiVisible ? window.bisturiVisible(aMundo(p.x, p.y, p.w)) : true; }
  function buscarLinea(x, y) {
    if (!cerrado || cil) return -1; let mejor = -1, dm = 14;
    for (let i = 0; i < puntos.length; i++) {
      const a = aPantalla(puntos[i].x, puntos[i].y, puntos[i].w), b2 = puntos[(i + 1) % puntos.length], b = aPantalla(b2.x, b2.y, b2.w);
      if (!verPunto(puntos[i]) && !verPunto(b2)) continue;
      const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)), d = Math.hypot(a.x + t * dx - x, a.y + t * dy - y);
      if (d < dm && t > .05 && t < .95) { dm = d; mejor = i; }
    }
    return mejor;
  }
  caja.addEventListener('pointerdown', e => {
    if (e.target === lienzo) dedos.add(e.pointerId);
    if (iman) return imanAbajo(e);
    if (!activo || ocupado || fase === 'vista' || e.target !== lienzo || gizmo?.dragging || gizmo?.axis) return;
    if (dedos.size > 1 || e.button !== 0) { gesto = null; return; }
    if (ctx.enVista) ctx.cerrarVista(false);
    const r = rect(), x = e.clientX - r.left, y = e.clientY - r.top, radio = e.pointerType === 'mouse' ? 14 : 26;
    if (fase === 'contorno' && modo === 'cilindro') {
      const p = tocarModelo(e.clientX, e.clientY); if (!p) { info('Toca sobre el modelo para poner el centro del cilindro.'); return; }
      cil = { x: p.x, y: p.y, w: p.z, r: 0, lados: +q('.bk-lados input').value }; gesto = { id: e.pointerId, modo: 'radio' }; dibujar(); return;
    }
    const i = buscarPunto(x, y, radio);
    if (i >= 0) {
      if (fase === 'contorno' && i === 0 && puntos.length >= 3 && !cerrado) { cerrarContorno(); return; }
      elegido = i; gesto = { id: e.pointerId, modo: 'punto', i, x: e.clientX, y: e.clientY, t: e.timeStamp, movido: false }; dibujar(); return;
    }
    const l = buscarLinea(x, y);
    if (l >= 0) { const a = puntos[l], b = puntos[(l + 1) % puntos.length], s = tocarModelo(e.clientX, e.clientY);
      const nuevo = s ? { x: s.x, y: s.y, w: s.z } : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w: (a.w + b.w) / 2 };
      puntos.splice(l + 1, 0, nuevo); elegido = l + 1; gesto = { id: e.pointerId, modo: 'punto', i: l + 1, x: e.clientX, y: e.clientY, t: e.timeStamp, movido: true }; cambio(); return; }
    if (fase === 'contorno') {
      const p = tocarModelo(e.clientX, e.clientY); if (!p) { info('Ese punto no cae sobre el modelo: toca sobre la superficie.'); return; }
      puntos.push({ x: p.x, y: p.y, w: p.z }); elegido = puntos.length - 1; pintarBarra(); textoAyuda(); dibujar();
    }
  }, { capture: true });
  caja.addEventListener('pointermove', e => {
    if (!activo || !gesto || gesto.id !== e.pointerId) return;
    if (dedos.size > 1) { gesto = null; return; }
    if (gesto.modo === 'toque') { if (Math.hypot(e.clientX - gesto.x, e.clientY - gesto.y) > 6) gesto = null; return; } // es un giro de la vista
    if (gesto.modo === 'radio') { const p = enPlanoW(e.clientX, e.clientY, cil.w); if (p) { cil.r = Math.hypot(p.x - cil.x, p.y - cil.y); dibujar(); } return; }
    if (Math.hypot(e.clientX - gesto.x, e.clientY - gesto.y) > 5) gesto.movido = true;
    if (!gesto.movido) return;
    const P = puntos[gesto.i]; if (!P) return;
    const s = tocarModelo(e.clientX, e.clientY);
    if (s && Math.abs(s.z - P.w) < radioPol(contorno().length >= 3 ? contorno() : [P, { x: P.x + 1, y: P.y, w: P.w }]) * 1.5) { P.x = s.x; P.y = s.y; P.w = s.z; }
    else { const p = enPlanoW(e.clientX, e.clientY, P.w); if (p) { P.x = p.x; P.y = p.y; } }
    if (fase === 'cuna') { actualizarCuna(); } dibujar();
  }, { capture: true });
  const fin = e => {
    dedos.delete(e.pointerId);
    if (!activo || !gesto || gesto.id !== e.pointerId) return;
    const g = gesto; gesto = null;
    if (iman) return imanArriba(e, g);
    if (g.modo === 'radio') { if (cil && cil.r > 0) { cerrarContorno(); } else { cil = null; dibujar(); } return; }
    if (g.modo === 'punto') {
      if (g.movido) { cambio(); ultimoToque = null; return; }
      const ant = ultimoToque; ultimoToque = { i: g.i, t: e.timeStamp };
      if (ant && ant.i === g.i && g.t - ant.t < 450) { // dos toques: borrar el punto
        ultimoToque = null; if (cerrado && puntos.length <= 3) { info('El contorno necesita al menos tres puntos.'); return; }
        puntos.splice(g.i, 1); elegido = Math.min(g.i, puntos.length - 1); cambio(); textoAyuda();
      }
    }
  };
  caja.addEventListener('pointerup', fin, { capture: true });
  caja.addEventListener('pointercancel', fin, { capture: true });

  // ---------- modo «Bisturí imán» ----------
  function imanAbajo(e) {
    if (!activo || ocupado || e.target !== lienzo || gizmo?.dragging || gizmo?.axis) return;
    if (dedos.size > 1 || e.button !== 0) { gesto = null; return; }
    const r = rect(), x = e.clientX - r.left, y = e.clientY - r.top, radio = e.pointerType === 'mouse' ? 14 : 26;
    const i = buscarPunto(x, y, radio);
    if (i >= 0 && i === selIman) { // punto elegido: arrastrarlo lo mueve (la vista no gira)
      if (ctx.enVista) ctx.cerrarVista(false);
      e.stopPropagation(); e.preventDefault();
      gesto = { id: e.pointerId, modo: 'punto', i, x: e.clientX, y: e.clientY, t: e.timeStamp, movido: false }; return;
    }
    gesto = { id: e.pointerId, modo: 'toque', i, x: e.clientX, y: e.clientY, t: e.timeStamp }; // si se arrastra, gira la vista
  }
  function imanArriba(e, g) {
    if (g.modo === 'punto') { if (g.movido) cambio(); return; }
    if (g.modo !== 'toque' || e.timeStamp - g.t > 450) return;
    const r = rect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (g.i >= 0) { // dos toques sobre un punto: queda elegido para moverlo
      const ant = toqueIman; toqueIman = { i: g.i, t: e.timeStamp };
      if (ant && ant.i === g.i && e.timeStamp - ant.t < 450) { toqueIman = null; selIman = elegido = g.i; q('.bk-quitar-iman').disabled = false; actualizarCuna(); dibujar(); info('Punto elegido: arrástralo para moverlo. Toca fuera para soltarlo, o «Quitar punto».'); }
      return;
    }
    const l = buscarLinea(x, y);
    if (l >= 0) { // tocar la línea agrega un punto (queda elegido)
      if (ctx.enVista) ctx.cerrarVista(false);
      const a = puntos[l], b = puntos[(l + 1) % puntos.length], s2 = tocarModelo(e.clientX, e.clientY);
      puntos.splice(l + 1, 0, s2 ? { x: s2.x, y: s2.y, w: s2.z } : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w: (a.w + b.w) / 2 });
      selIman = elegido = l + 1; q('.bk-quitar-iman').disabled = false; cambio(); return;
    }
    if (selIman >= 0) { selIman = elegido = -1; q('.bk-quitar-iman').disabled = true; actualizarCuna(); dibujar(); textoIman(); return; }
    const o = otroEn(x, y);
    if (o >= 0) { if (ctx.enVista) ctx.cerrarVista(false); const f = otros.splice(o, 1)[0]; otros.push(foto()); otros[otros.length - 1].color = f.color; restaurar(f); return; }
    // tocar otro detalle del modelo: se suma un contorno
    window.bisturiMagnetico?.detectarEn?.(e);
  }
  function textoIman() { info('Ajusta profundidad y fondo y pulsa «Cortar». Dos toques en un punto lo eligen para moverlo; toca la línea para agregar uno; toca otro detalle para cambiar.'); }
  q('.bk-quitar-iman').onclick = () => {
    if (selIman < 0) return; if (puntos.length <= 3) { info('El contorno necesita al menos tres puntos.'); return; }
    if (ctx.enVista) ctx.cerrarVista(false);
    puntos.splice(selIman, 1); selIman = elegido = -1; q('.bk-quitar-iman').disabled = true; cambio(); textoIman();
  };
  function abrirIman(p, alSalir) {
    if (ctx.busy()) { status('Vuelve a la vista ensamblada y desactiva Rayos X para usar el Bisturí imán.'); return false; }
    if (ctx.enVista) ctx.cerrarVista(false);
    // si ya hay un contorno, se guarda y el nuevo se suma (se cortan todos juntos)
    if (iman && fase === 'cuna' && puntos.length) { otros.push(foto()); iman.alCortar = p.alCortar || null; iman.altura = p.altura || null; iman.conProf = !!p.conProf; iman.texto = p.texto || null; }
    else { iman = { alSalir, altura: p.altura || null, alCortar: p.alCortar || null, conProf: !!p.conProf, texto: p.texto || null }; otros = []; }
    selIman = -1; toqueIman = null; cola = [];
    activo = true;
    barra.hidden = false; barra.classList.add('bk-iman'); q('.bk-quitar-iman').hidden = false; q('.bk-quitar-iman').disabled = true;
    cargar(p); remapear(false);
    if (p.D > 0) tramos = [{ D: p.D, s: .6 }];
    ajustarModo(); return true;
  }
  // ---- varios contornos: el activo vive en el estado normal; los demás, guardados aquí ----
  let otros = [];
  const COLORES = ['#4ade80', '#f472b6', '#60a5fa', '#fb923c', '#c084fc', '#2dd4bf'];
  function foto() {
    pivote.updateMatrixWorld(true);
    return { puntos: puntos.map(p => ({ ...p })), tramos: tramos.map(t => ({ ...t })), wTop, wC, M: pivote.matrixWorld.clone(), pos: pivote.position.clone(), quat: pivote.quaternion.clone(), esc: pivote.scale.clone(), alCortar: iman.alCortar, altura: iman.altura, conProf: iman.conProf, texto: iman.texto, color: COLORES[otros.length % COLORES.length] };
  }
  function restaurar(f) {
    pivote.position.copy(f.pos); pivote.quaternion.copy(f.quat); pivote.scale.copy(f.esc); pivote.updateMatrixWorld(true);
    puntos = f.puntos.map(p => ({ ...p })); tramos = f.tramos.map(t => ({ ...t })); wTop = f.wTop; wC = f.wC; cil = null; cerrado = true; fase = 'cuna'; elegido = selIman = -1;
    iman.alCortar = f.alCortar; iman.altura = f.altura; iman.conProf = f.conProf; iman.texto = f.texto; if (gizmo) gizmo.detach();
    ajustarModo();
  }
  // Controles según el contorno activo (una pieza metida no usa cuña) y texto del botón.
  function ajustarModo() {
    if (iman.alCortar) ctx.soltarVista(vista); else ctx.registrarVista(vista);
    for (const el of [q('.bk-prof').closest('label'), q('.bk-fondo').closest('label'), q('.bk-tramos'), q('.bk-transf')]) el.hidden = !!iman.alCortar;
    if (iman.conProf) q('.bk-prof').closest('label').hidden = false; // corte que sigue la superficie: solo profundidad
    q('.bk-quitar-iman').hidden = !!iman.alCortar; q('.bk-quitar-iman').disabled = selIman < 0;
    q('.bk-quitar-contorno').hidden = false;
    q('.bk-cortar').textContent = otros.length ? `Cortar todo (${otros.length + 1})` : 'Cortar';
    actualizarCuna(); pintarBarra(); dibujar();
    if (iman.alCortar && iman.texto) info(iman.texto + (otros.length ? ` Hay ${otros.length + 1} contornos: toca la línea de otro para activarlo.` : ''));
    else if (iman.alCortar) info('Esta pieza va metida en el modelo: al cortar sale entera y el modelo queda con su hueco.' + (otros.length ? ` Hay ${otros.length + 1} contornos: toca la línea de otro para activarlo.` : ' Toca otro detalle para sumarlo.'));
    else textoIman();
  }
  q('.bk-quitar-contorno').onclick = () => {
    if (ctx.enVista) ctx.cerrarVista(false);
    if (otros.length) { restaurar(otros.pop()); status('Contorno quitado.'); } else salirIman();
  };
  // contorno guardado cuya línea pasa cerca del toque
  function otroEn(x, y) {
    const r = rect(), v = new THREE.Vector3();
    for (let i = otros.length - 1; i >= 0; i--) {
      const f = otros[i], P = f.puntos.map(p => { v.set(p.x, p.y, p.w).applyMatrix4(f.M).project(camera); return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height }; });
      for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / L2)); if (Math.hypot(a.x + dx * t - x, a.y + dy * t - y) < 14) return i; }
    }
    return -1;
  }
  function dibujarOtros() {
    if (capa.hidden || !otros.length) return;
    const r = rect(), v = new THREE.Vector3();
    otros.forEach(f => {
      const P = f.puntos.map(p => { v.set(p.x, p.y, p.w).applyMatrix4(f.M).project(camera); return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height }; });
      c2.globalAlpha = .85; c2.lineWidth = 2; c2.strokeStyle = f.color; c2.beginPath(); P.forEach((p, i) => i ? c2.lineTo(p.x, p.y) : c2.moveTo(p.x, p.y)); c2.closePath(); c2.stroke();
      c2.fillStyle = f.color; P.forEach(p => { c2.beginPath(); c2.arc(p.x, p.y, 3.5, 0, Math.PI * 2); c2.fill(); });
      c2.globalAlpha = 1;
    });
  }
  function salirIman(avisar = true) {
    if (!iman) return; const f = iman.alSalir, sinVista = !!iman.alCortar; iman = null; selIman = -1; otros = [];
    q('.bk-quitar-contorno').hidden = true; q('.bk-cortar').textContent = 'Cortar';
    for (const el of [q('.bk-prof').closest('label'), q('.bk-fondo').closest('label'), q('.bk-tramos'), q('.bk-transf')]) el.hidden = false;
    barra.classList.remove('bk-iman'); q('.bk-quitar-iman').hidden = true;
    activo = false; barra.hidden = true; if (!sinVista) ctx.soltarVista(vista); reiniciar(); gesto = null; remapear(false); capa.hidden = true;
    if (avisar) f?.();
  }

  // ---------- propuestas (desde la Separación inteligente) ----------
  // Cada propuesta: { nombre, N: [x,y,z] (dirección de entrada), puntos: [[x,y,z]…] en el mundo }.
  let cola = [];
  function cargar(p) {
    const b = cajaModelo(); const N = new THREE.Vector3().fromArray(p.N).normalize();
    let V = new THREE.Vector3(0, 1, 0).projectOnPlane(N); if (V.lengthSq() < 1e-6) V = new THREE.Vector3(0, 0, 1).projectOnPlane(N); V.normalize();
    const U = new THREE.Vector3().crossVectors(V, N).normalize();
    pivote.position.copy(b.getCenter(new THREE.Vector3())); pivote.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(U, V, N)); pivote.scale.set(1, 1, 1); pivote.updateMatrixWorld(true);
    puntos = p.puntos.map(a => { const v = aLocal(new THREE.Vector3().fromArray(a)); return { x: v.x, y: v.y, w: v.z }; });
    cil = null; tramos = [{ D: 0, s: .6 }]; cerrado = false; elegido = -1; fase = 'contorno'; modo = 'poligono'; remapear(true);
    // mirar la zona desde la dirección de entrada
    const c = new THREE.Vector3(); p.puntos.forEach(a => c.add(new THREE.Vector3().fromArray(a))); c.multiplyScalar(1 / p.puntos.length);
    if (!p.sinCamara) { const dist = camera.position.distanceTo(orbit.target); orbit.target.copy(c); camera.position.copy(c).addScaledVector(N, -dist); camera.up.copy(V); orbit.update(); }
    cerrarContorno(); requestAnimationFrame(() => requestAnimationFrame(dibujar));
    info(`Propuesta «${p.nombre}»: revisa el contorno y la cuña, y pulsa «Cortar» (o «Saltar»).`);
  }
  function siguienteDeCola() { if (!cola.length) { reiniciar(); status('No quedan propuestas de cuña.'); return; } cargar(cola[0]); pintarBarra(); }
  q('.bk-saltar').onclick = () => { if (ctx.enVista) ctx.cerrarVista(false); cola.shift(); siguienteDeCola(); };

  return { abrirIman, salirIman, get enIman() { return !!iman; }, get puntos() { return puntos.map(p => ({ ...p })); }, get tramos() { return tramos.map(t => ({ ...t })); }, get fase() { return fase; } };
}
