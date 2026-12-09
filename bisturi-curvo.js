// Bisturí curvo: se dibuja sobre la vista como el Bisturí, pero con puntos de control y
// manejadores (como la pluma de Photoshop). La curva atraviesa todo el modelo hacia el fondo,
// en la dirección en que se miraba al empezar a dibujar, y el corte sigue esa superficie curva.
//  · Tocar fuera de la curva pone un punto al final; si al ponerlo arrastras, sacas sus manejadores.
//  · Arrastrar un punto o un manejador lo mueve. Tocar la curva entre dos puntos añade uno ahí.
//  · Dos toques en un punto lo borran. «Esquina» cambia el punto elegido entre suave y pico.
//  · Dos dedos (o botón derecho) giran la vista; la curva queda pegada al modelo.

export function setupBisturiCurvo(ctx) {
  const { THREE, scene, camera, renderer, orbit, status } = ctx;
  const $ = id => document.getElementById(id);
  const lienzo = renderer.domElement, caja = lienzo.parentElement;
  let activo = false, ocupado = false;

  // Plano de dibujo (fijo desde el primer punto): origen O, ejes U, V y normal N (dirección del corte).
  let plano = null;
  // Puntos: posición y manejadores (desplazamientos) en coordenadas (u, v) del plano.
  let puntos = [], elegido = -1;

  // ---------- barra y capa de dibujo ----------
  const barra = document.createElement('div'); barra.className = 'bisturi-barra abajo'; barra.hidden = true;
  barra.innerHTML = `<p class="bisturi-info bc-info">Toca fuera de la figura para poner el primer punto.</p>
    <button type="button" class="secondary bc-esquina" disabled title="Punto elegido: curva suave o esquina (pico)">Esquina</button>
    <button type="button" class="secondary bc-quitar">Quitar punto</button>
    <button type="button" class="secondary bc-borrar">Borrar curva</button>
    <button type="button" class="bc-cortar" disabled>Hacer el corte</button>`;
  ['pointerdown', 'pointerup', 'pointermove', 'wheel'].forEach(t => barra.addEventListener(t, e => e.stopPropagation()));
  caja.append(barra);
  const q = s => barra.querySelector(s), info = t => { q('.bc-info').textContent = t; };
  const capa = document.createElement('canvas'); capa.className = 'bc-capa'; capa.hidden = true; caja.append(capa);
  const c2 = capa.getContext('2d');

  // Lámina translúcida que muestra la superficie de corte en 3D.
  const matLamina = new THREE.MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false });
  const lamina = new THREE.Mesh(new THREE.BufferGeometry(), matLamina); lamina.visible = false; lamina.renderOrder = 8; lamina.raycast = () => {};
  scene.add(lamina);

  // ---------- geometría del modelo ----------
  const visibles = () => ctx.meshes.filter(m => m.visible);
  // Se cortan todas las piezas visibles que la curva atraviesa (para cortar solo una, oculta las demás).
  const objetivos = () => visibles();
  function cajaModelo(lista = visibles()) { const b = new THREE.Box3(); for (const m of lista) { m.updateWorldMatrix(true, false); b.expandByObject(m); } return b; }

  // ---------- conversión pantalla ↔ plano ----------
  const rect = () => lienzo.getBoundingClientRect();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function enPlano(cx, cy) {
    const r = rect(); ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(plano.N, plano.O), p = new THREE.Vector3();
    if (Math.abs(ray.ray.direction.dot(plano.N)) < 0.08) return null; // de canto: no se puede dibujar
    if (!ray.ray.intersectPlane(pl, p)) return null;
    p.sub(plano.O); return { u: p.dot(plano.U), v: p.dot(plano.V) };
  }
  const aMundo = (u, v, w = 0) => plano.O.clone().addScaledVector(plano.U, u).addScaledVector(plano.V, v).addScaledVector(plano.N, w);
  function aPantalla(u, v, w = 0) { const r = rect(), p = aMundo(u, v, w).project(camera); return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height, z: p.z }; }
  function crearPlano() {
    const b = cajaModelo(); if (b.isEmpty()) return false;
    const N = new THREE.Vector3(); camera.getWorldDirection(N);
    const V = camera.up.clone().projectOnPlane(N); if (V.lengthSq() < 1e-8) V.set(0, 0, 1).projectOnPlane(N); V.normalize();
    const U = new THREE.Vector3().crossVectors(V, N).normalize();
    plano = { O: b.getCenter(new THREE.Vector3()), U, V, N, diag: b.getSize(new THREE.Vector3()).length() };
    return true;
  }

  // ---------- la curva (Bézier cúbica por tramos) ----------
  const bez = (a, b, c, d, t) => { const s = 1 - t; return s * s * s * a + 3 * s * s * t * b + 3 * s * t * t * c + t * t * t * d; };
  function tramo(i, t) {
    const A = puntos[i], B = puntos[i + 1];
    return { u: bez(A.u, A.u + A.ou, B.u + B.iu, B.u, t), v: bez(A.v, A.v + A.ov, B.v + B.iv, B.v, t) };
  }
  function muestras(porTramo = 24) {
    const out = []; if (!puntos.length) return out;
    out.push({ u: puntos[0].u, v: puntos[0].v, i: 0, t: 0 });
    for (let i = 0; i + 1 < puntos.length; i++) for (let k = 1; k <= porTramo; k++) { const p = tramo(i, k / porTramo); out.push({ ...p, i, t: k / porTramo }); }
    return out;
  }
  // Dirección hacia fuera en cada extremo (para prolongar la curva fuera del modelo).
  function tangenteExtremo(final) {
    const s = muestras(); if (s.length < 2) return null;
    const a = final ? s[s.length - 2] : s[1], b = final ? s[s.length - 1] : s[0];
    let du = b.u - a.u, dv = b.v - a.v; const l = Math.hypot(du, dv); if (l < 1e-9) return null; return { u: du / l, v: dv / l };
  }

  // Manejadores de un punto. Si un manejador todavía no existe (punto puesto con un toque) se ofrece
  // uno «virtual» en la dirección de la curva, para poder tirar de él. El primer punto no tiene
  // manejador de entrada ni el último de salida (no cambiarían la curva).
  function manejadores(i) {
    const P = puntos[i], ant = puntos[i - 1], sig = puntos[i + 1], out = [];
    let tu = (sig ? sig.u : P.u) - (ant ? ant.u : P.u), tv = (sig ? sig.v : P.v) - (ant ? ant.v : P.v);
    const tl = Math.hypot(tu, tv) || 1; tu /= tl; tv /= tl;
    if (ant) { const real = Math.hypot(P.iu, P.iv) > 1e-9, L = Math.hypot(P.u - ant.u, P.v - ant.v) * 0.3; out.push({ k: 'i', du: real ? P.iu : -tu * L, dv: real ? P.iv : -tv * L, virtual: !real }); }
    if (sig) { const real = Math.hypot(P.ou, P.ov) > 1e-9, L = Math.hypot(sig.u - P.u, sig.v - P.v) * 0.3; out.push({ k: 'o', du: real ? P.ou : tu * L, dv: real ? P.ov : tv * L, virtual: !real }); }
    return out;
  }

  // ---------- dibujo ----------
  function dibujar() {
    if (!activo) { capa.hidden = true; return; }
    const r = rect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    capa.hidden = false;
    if (capa.width !== Math.round(r.width * dpr) || capa.height !== Math.round(r.height * dpr)) { capa.width = Math.round(r.width * dpr); capa.height = Math.round(r.height * dpr); }
    capa.style.width = r.width + 'px'; capa.style.height = r.height + 'px';
    c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.clearRect(0, 0, r.width, r.height);
    if (!plano || !puntos.length || ctx.enVista) return;
    const s = muestras().map(p => aPantalla(p.u, p.v));
    // Prolongaciones discontinuas: así se ve que el corte sigue recto fuera de la curva.
    c2.setLineDash([7, 6]); c2.lineWidth = 2; c2.strokeStyle = '#ffb020aa';
    for (const fin of [false, true]) {
      const t = tangenteExtremo(fin); if (!t) continue;
      const p0 = fin ? puntos[puntos.length - 1] : puntos[0], L = plano.diag, k = 1;
      const a = aPantalla(p0.u, p0.v), b = aPantalla(p0.u + k * t.u * L, p0.v + k * t.v * L);
      c2.beginPath(); c2.moveTo(a.x, a.y); c2.lineTo(b.x, b.y); c2.stroke();
    }
    c2.setLineDash([]); c2.lineWidth = 3; c2.strokeStyle = '#ffb020';
    c2.beginPath(); s.forEach((p, i) => i ? c2.lineTo(p.x, p.y) : c2.moveTo(p.x, p.y)); c2.stroke();
    // Manejadores del punto elegido (y de sus vecinos, más tenues).
    puntos.forEach((p, i) => {
      if (Math.abs(i - elegido) > 1 || elegido < 0) return;
      const a = aPantalla(p.u, p.v), fuerte = i === elegido;
      for (const m of manejadores(i)) {
        if (m.virtual && !fuerte) continue;
        const h = aPantalla(p.u + m.du, p.v + m.dv);
        c2.lineWidth = 2; c2.strokeStyle = fuerte ? '#7fd3ff' : '#7fd3ff66'; c2.setLineDash(m.virtual ? [4, 4] : []);
        c2.beginPath(); c2.moveTo(a.x, a.y); c2.lineTo(h.x, h.y); c2.stroke(); c2.setLineDash([]);
        c2.beginPath(); c2.arc(h.x, h.y, fuerte ? 8 : 5, 0, Math.PI * 2);
        if (m.virtual) { c2.fillStyle = '#0b1e3d'; c2.fill(); c2.lineWidth = 2.5; c2.strokeStyle = '#7fd3ff'; c2.stroke(); }
        else { c2.fillStyle = fuerte ? '#7fd3ff' : '#7fd3ff66'; c2.fill(); c2.lineWidth = 1.5; c2.strokeStyle = '#0b1e3d'; c2.stroke(); }
      }
    });
    puntos.forEach((p, i) => {
      const a = aPantalla(p.u, p.v), lado = i === elegido ? 13 : 10;
      c2.fillStyle = i === elegido ? '#ffb020' : '#ffffff'; c2.strokeStyle = '#0b1e3d'; c2.lineWidth = 2;
      c2.beginPath();
      if (p.esquina) c2.rect(a.x - lado / 2, a.y - lado / 2, lado, lado); else c2.arc(a.x, a.y, lado / 2 + 1, 0, Math.PI * 2);
      c2.fill(); c2.stroke();
    });
  }
  (function bucle() { if (activo) dibujar(); requestAnimationFrame(bucle); })();

  // ---------- cortador: lámina extruida → sólido cerrado ----------
  function poligonoCorte() {
    const s = muestras(32).map(p => ({ u: p.u, v: p.v }));
    if (s.length < 2) throw Error('Pon al menos dos puntos para dibujar la curva.');
    const L = plano.diag * 2.5;
    const t0 = tangenteExtremo(false), t1 = tangenteExtremo(true);
    s.unshift({ u: s[0].u + t0.u * L, v: s[0].v + t0.v * L });
    s.push({ u: s[s.length - 1].u + t1.u * L, v: s[s.length - 1].v + t1.v * L });
    // Se cierra por el lado al que la curva se asoma menos.
    const a = s[0], b = s[s.length - 1]; let cu = b.u - a.u, cv = b.v - a.v; const cl = Math.hypot(cu, cv) || 1; cu /= cl; cv /= cl;
    const nu = -cv, nv = cu; let mx = -Infinity, mn = Infinity;
    for (const p of s) { const d = (p.u - a.u) * nu + (p.v - a.v) * nv; mx = Math.max(mx, d); mn = Math.min(mn, d); }
    const lado = mx <= -mn ? 1 : -1, lejos = (lado > 0 ? mx : -mn) + L;
    const cierre = p => { const d = ((p.u - a.u) * nu + (p.v - a.v) * nv) * lado; return { u: p.u + nu * lado * (lejos - d), v: p.v + nv * lado * (lejos - d) }; };
    const pol = [...s, cierre(b), cierre(a)];
    // Quita puntos repetidos y comprueba que la curva no se cruce.
    const limpio = pol.filter((p, i) => { const o = pol[(i + pol.length - 1) % pol.length]; return Math.hypot(p.u - o.u, p.v - o.v) > plano.diag * 1e-6; });
    if (seCruza(limpio)) throw Error('La curva se cruza consigo misma; mueve los puntos o los manejadores para que no se cruce.');
    return limpio;
  }
  function seCruza(P) {
    const n = P.length, cruz = (a, b, c) => (b.u - a.u) * (c.v - a.v) - (b.v - a.v) * (c.u - a.u);
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n];
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        const c = P[j], d = P[(j + 1) % n];
        const d1 = cruz(a, b, c), d2 = cruz(a, b, d), d3 = cruz(c, d, a), d4 = cruz(c, d, b);
        if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
      }
    }
    return false;
  }
  function cortador(du = 0, dv = 0) {
    let pol = poligonoCorte().map(p => ({ u: p.u + du, v: p.v + dv }));
    let area = 0; for (let i = 0; i < pol.length; i++) { const a = pol[i], b = pol[(i + 1) % pol.length]; area += a.u * b.v - b.u * a.v; }
    if (area < 0) pol = pol.reverse();
    const n = pol.length, D = plano.diag * 1.5, pos = new Float32Array(n * 6), idx = [];
    pol.forEach((p, i) => { const f = aMundo(p.u, p.v, D), t = aMundo(p.u, p.v, -D); pos.set([f.x, f.y, f.z], 3 * i); pos.set([t.x, t.y, t.z], 3 * (n + i)); });
    const tri = THREE.ShapeUtils.triangulateShape(pol.map(p => new THREE.Vector2(p.u, p.v)), []);
    const P = i => new THREE.Vector3(pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]);
    const orientado = (a, b, c, quiero) => { const nrm = new THREE.Vector3().crossVectors(P(b).sub(P(a)), P(c).sub(P(a))); return nrm.dot(quiero) >= 0 ? [a, b, c] : [a, c, b]; };
    for (const [a, b, c] of tri) { idx.push(...orientado(a, b, c, plano.N)); idx.push(...orientado(n + a, n + b, n + c, plano.N.clone().negate())); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(n + i, n + j, j, n + i, j, i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    // Comprobación de orientación por volumen (debe ser positivo).
    let vol = 0; for (let k = 0; k < idx.length; k += 3) { const a = P(idx[k]), b = P(idx[k + 1]), c = P(idx[k + 2]); vol += a.dot(b.cross(c)); }
    if (vol < 0) { for (let k = 0; k < idx.length; k += 3) [idx[k + 1], idx[k + 2]] = [idx[k + 2], idx[k + 1]]; g.setIndex(idx); }
    g.computeVertexNormals(); g.computeBoundingBox();
    return g;
  }

  // Lámina visible: la curva prolongada un poco y extruida a lo largo del modelo.
  function actualizarLamina() {
    if (!plano || puntos.length < 2) { lamina.visible = false; return; }
    const s = muestras(16), D = plano.diag * 0.6, pos = [], idx = [];
    s.forEach((p, i) => { const a = aMundo(p.u, p.v, D), b = aMundo(p.u, p.v, -D); pos.push(a.x, a.y, a.z, b.x, b.y, b.z); if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i); });
    lamina.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); lamina.geometry = g;
    lamina.visible = activo && !ctx.enVista;
  }
  function cambio() {
    actualizarLamina(); q('.bc-cortar').disabled = puntos.length < 2 || ocupado;
    if (ctx.enVista) ctx.rehacerVista?.();
  }

  // ---------- corte ----------
  async function cortarAhora() {
    if (!plano || puntos.length < 2) { status('Primero pon al menos dos puntos, uno a cada lado de la figura.'); return false; }
    let geo; try { geo = cortador(); } catch (e) { status('No se pudo cortar: ' + e.message); return false; }
    // Variantes desplazadas una diezmilésima: si el booleano deja algún defecto se prueba otra.
    const d = plano.diag * 1e-4, alternativas = [[d, d * 0.7], [-d * 0.6, d * 1.3]].map(([u, v]) => { const g = cortador(u, v); return { hueco: g, pieza: g }; });
    const bb = geo.boundingBox, lista = objetivos().filter(m => { m.updateWorldMatrix(true, false); return new THREE.Box3().setFromObject(m).intersectsBox(bb); });
    const marca = ctx.marcaDeshacer?.() ?? 0; let hechos = 0, ultimoError = '';
    lamina.visible = false;
    for (const m of lista) {
      try { await ctx.cutFreeShape(m, { hueco: geo, pieza: geo, alternativas }, null); hechos++; }
      catch (e) { if (!/no corta|abarca toda/.test(e.message)) { console.error(e); ultimoError = e.message; } }
    }
    ctx.unirDeshacer?.(marca);
    geo.dispose(); for (const a of alternativas) a.hueco.dispose();
    if (!hechos) { status(ultimoError ? 'No se pudo cortar: ' + ultimoError : 'La curva no atraviesa ninguna pieza. Dibuja la curva cruzando la figura de lado a lado.'); lamina.visible = activo; return false; }
    return true;
  }
  const vista = ctx.vistaPorCorte(cortarAhora);
  vista.texto = 'Vista previa del corte curvo: mueve el deslizador para ver las piezas separadas. «Hacer el corte» corta.';
  const vT = vista.terminar.bind(vista);
  vista.terminar = c => { const r = vT(c); lamina.visible = activo && !c && puntos.length > 1; return r; };
  q('.bc-cortar').onclick = async () => {
    if (ocupado || puntos.length < 2) return;
    if (ctx.enVista) { ctx.cerrarVista(true); reiniciar(); status('Corte curvo hecho tal como lo viste en la vista previa. «Deshacer» lo devuelve.'); return; }
    if (ctx.busy()) return status('Vuelve a la vista ensamblada del modelo y desactiva Rayos X.');
    ocupado = true; q('.bc-cortar').disabled = true; status('Cortando por la curva…');
    try { if (await cortarAhora()) { reiniciar(); status('Corte curvo hecho. «Deshacer» lo devuelve.'); } }
    catch (e) { console.error(e); status('No se pudo cortar: ' + e.message); }
    finally { ocupado = false; q('.bc-cortar').disabled = puntos.length < 2; }
  };
  q('.bc-borrar').onclick = () => { if (ctx.enVista) ctx.cerrarVista(false); reiniciar(); info('Curva borrada. Toca fuera de la figura para empezar otra.'); };
  // «Esquina»: el punto elegido pasa a pico (cada manejador por separado) o vuelve a suave.
  function pintarEsquina() { const P = puntos[elegido]; q('.bc-esquina').disabled = !P; q('.bc-esquina').classList.toggle('activo', !!P?.esquina); }
  q('.bc-esquina').onclick = () => {
    const P = puntos[elegido]; if (!P) return; if (ctx.enVista) ctx.cerrarVista(false);
    P.esquina = !P.esquina;
    if (!P.esquina) { const lo = Math.hypot(P.ou, P.ov), li = Math.hypot(P.iu, P.iv); if (lo > 1e-9 && li > 1e-9) { P.iu = -P.ou * li / lo; P.iv = -P.ov * li / lo; } }
    info(P.esquina ? 'Punto en esquina: cada manejador se mueve por separado.' : 'Punto suave: los manejadores se mueven juntos.');
    pintarEsquina(); cambio(); if (puntos.length > 1) ctx.abrirVista();
  };
  q('.bc-quitar').onclick = () => {
    if (!puntos.length) return; if (ctx.enVista) ctx.cerrarVista(false);
    puntos.splice(elegido >= 0 ? elegido : puntos.length - 1, 1); elegido = puntos.length - 1;
    if (!puntos.length) plano = null; cambio(); textoAyuda();
  };
  function reiniciar() { puntos = []; elegido = -1; plano = null; lamina.visible = false; q(".bc-cortar").disabled = true; textoAyuda(); pintarEsquina(); }
  function textoAyuda() {
    info(!puntos.length ? 'Toca fuera de la figura para poner el primer punto.'
      : puntos.length === 1 ? 'Pon el siguiente punto al otro lado de la figura. Arrastra al ponerlo para curvar.'
      : 'Arrastra puntos y manejadores para ajustar la curva. Dos toques en un punto lo borran.');
  }

  // ---------- interacción ----------
  // El gesto empieza tras mover un poco o esperar 90 ms: si llega un segundo dedo, es un giro de cámara.
  const dedos = new Set(); let gesto = null, original = null, ultimoToque = null, pulsacion = 0;
  function remapear(on) {
    if (on && !original) {
      original = { L: orbit.mouseButtons.LEFT, R: orbit.mouseButtons.RIGHT, U: orbit.touches.ONE, D: orbit.touches.TWO };
      orbit.mouseButtons.LEFT = null; orbit.mouseButtons.RIGHT = THREE.MOUSE.ROTATE; orbit.touches.ONE = null; orbit.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
    } else if (!on && original) { orbit.mouseButtons.LEFT = original.L; orbit.mouseButtons.RIGHT = original.R; orbit.touches.ONE = original.U; orbit.touches.TWO = original.D; original = null; }
  }
  function buscar(cx, cy, tactil = false) {
    if (!plano) return null;
    const radio = tactil ? 26 : 16;
    const r = rect(), x = cx - r.left, y = cy - r.top;
    if (elegido >= 0 && puntos[elegido]) {
      const p = puntos[elegido]; let mj = null;
      for (const m of manejadores(elegido)) {
        const h = aPantalla(p.u + m.du, p.v + m.dv), d = Math.hypot(h.x - x, h.y - y);
        if (d <= radio && (!mj || d < mj.d)) mj = { tipo: 'manejador', i: elegido, k: m.k, d };
      }
      if (mj) return mj;
    }
    let mejor = null;
    puntos.forEach((p, i) => { const a = aPantalla(p.u, p.v), d = Math.hypot(a.x - x, a.y - y); if (d <= radio && (!mejor || d < mejor.d)) mejor = { tipo: 'punto', i, d }; });
    if (mejor) return mejor;
    if (puntos.length > 1) {
      const s = muestras(32); let mj = null;
      for (let k = 1; k < s.length; k++) {
        const a = aPantalla(s[k - 1].u, s[k - 1].v), b = aPantalla(s[k].u, s[k].v), dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)), d = Math.hypot(a.x + t * dx - x, a.y + t * dy - y);
        if (d <= 12 && (!mj || d < mj.d)) mj = { tipo: 'curva', i: s[k].i, t: s[k - 1].i === s[k].i ? s[k - 1].t + t * (s[k].t - s[k - 1].t) : t * s[k].t, d };
      }
      if (mj) return mj;
    }
    return null;
  }
  // Divide el tramo i en t sin cambiar la forma (de Casteljau).
  function partir(i, t) {
    const A = puntos[i], B = puntos[i + 1], l = (a, b) => a + (b - a) * t;
    const P0 = [A.u, A.v], P1 = [A.u + A.ou, A.v + A.ov], P2 = [B.u + B.iu, B.v + B.iv], P3 = [B.u, B.v];
    const m = (a, b) => [l(a[0], b[0]), l(a[1], b[1])];
    const Q0 = m(P0, P1), Q1 = m(P1, P2), Q2 = m(P2, P3), R0 = m(Q0, Q1), R1 = m(Q1, Q2), S = m(R0, R1);
    A.ou = Q0[0] - A.u; A.ov = Q0[1] - A.v; B.iu = Q2[0] - B.u; B.iv = Q2[1] - B.v;
    const nuevo = { u: S[0], v: S[1], iu: R0[0] - S[0], iv: R0[1] - S[1], ou: R1[0] - S[0], ov: R1[1] - S[1], esquina: false };
    puntos.splice(i + 1, 0, nuevo); return i + 1;
  }
  function empezarGesto(g) {
    const e = g.ev; let p = null;
    if (!plano) { if (!crearPlano()) return; }
    const obj = buscar(e.clientX, e.clientY, e.pointerType !== 'mouse');
    if (obj?.tipo === 'manejador') { gesto = { ...g, modo: 'manejador', i: obj.i, k: obj.k }; return; }
    if (obj?.tipo === 'punto') { elegido = obj.i; gesto = { ...g, modo: 'punto', i: obj.i }; return; }
    if (obj?.tipo === 'curva') { elegido = partir(obj.i, obj.t); gesto = { ...g, modo: 'punto', i: elegido, nuevo: true }; cambio(); return; }
    p = enPlano(e.clientX, e.clientY); if (!p) { status('Gira la vista: el plano de la curva está de canto.'); return; }
    puntos.push({ u: p.u, v: p.v, iu: 0, iv: 0, ou: 0, ov: 0, esquina: false }); elegido = puntos.length - 1;
    gesto = { ...g, modo: 'nuevo', i: elegido }; cambio(); textoAyuda();
  }
  function moverGesto(e) {
    const p = enPlano(e.clientX, e.clientY); if (!p || !gesto) return;
    const P = puntos[gesto.i]; if (!P) return;
    if (gesto.modo === 'punto') { P.u = p.u; P.v = p.v; }
    else if (gesto.modo === 'nuevo') { P.ou = p.u - P.u; P.ov = p.v - P.v; P.iu = -P.ou; P.iv = -P.ov; P.esquina = false; }
    else if (gesto.modo === 'manejador') {
      const du = p.u - P.u, dv = p.v - P.v;
      if (gesto.k === 'o') { P.ou = du; P.ov = dv; } else { P.iu = du; P.iv = dv; }
      if (!P.esquina) { // suave: el otro manejador queda alineado, con su propio largo (o el de su manejador virtual)
        const otro = manejadores(gesto.i).find(m => m.k !== gesto.k);
        const lo = otro ? Math.hypot(otro.du, otro.dv) : 0, l = Math.hypot(du, dv) || 1;
        const nu = -du / l * lo, nv = -dv / l * lo; if (gesto.k === 'o') { P.iu = nu; P.iv = nv; } else { P.ou = nu; P.ov = nv; }
      }
    }
    cambio();
  }
  const pausaVista = () => { if (ctx.enVista) ctx.cerrarVista(false); };
  caja.addEventListener('pointerdown', e => {
    if (e.target === lienzo) dedos.add(e.pointerId);
    if (!activo || ocupado || e.target !== lienzo) return;
    if (dedos.size > 1 || e.button !== 0) { // segundo dedo: es un giro
      if (gesto?.espera) { clearTimeout(gesto.espera); gesto = null; }
      clearTimeout(pulsacion); return;
    }
    pausaVista();
    const g = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, ev: e, movido: false };
    if (e.pointerType === 'mouse') empezarGesto(g);
    else { gesto = { ...g, espera: setTimeout(() => { if (gesto && gesto.espera && dedos.size === 1) { const gg = gesto; gesto = null; empezarGesto({ ...gg, espera: 0 }); } }, 90) }; }
  }, { capture: true });
  caja.addEventListener('pointermove', e => {
    if (!activo || !gesto || gesto.id !== e.pointerId) return;
    if (dedos.size > 1) { if (gesto.espera) clearTimeout(gesto.espera); gesto = null; clearTimeout(pulsacion); return; }
    const lejos = Math.hypot(e.clientX - gesto.x, e.clientY - gesto.y) > 6;
    if (gesto.espera) { if (!lejos) return; clearTimeout(gesto.espera); const gg = gesto; gesto = null; empezarGesto({ ...gg, espera: 0 }); if (!gesto) return; }
    if (lejos) { gesto.movido = true; clearTimeout(pulsacion); }
    if (gesto.movido) moverGesto(e);
  }, { capture: true });
  const fin = e => {
    dedos.delete(e.pointerId);
    if (!activo || !gesto || gesto.id !== e.pointerId) return;
    clearTimeout(pulsacion);
    if (gesto.espera) { clearTimeout(gesto.espera); const gg = gesto; gesto = null; if (e.type === 'pointercancel') return; empezarGesto({ ...gg, espera: 0 }); if (!gesto) return; }
    const g = gesto; gesto = null;
    // Solo dos toques seguidos sobre el mismo punto lo borran (un toque solo lo elige).
    if (g.modo === 'punto' && !g.movido && !g.nuevo) {
      const ant = ultimoToque; ultimoToque = { i: g.i, t: e.timeStamp };
      // Se mide desde que se soltó el primer toque hasta que empieza el segundo.
      if (ant && ant.i === g.i && g.t - ant.t < 450) {
        ultimoToque = null; puntos.splice(g.i, 1); elegido = Math.min(g.i, puntos.length - 1);
        if (!puntos.length) plano = null; cambio(); textoAyuda(); info('Punto borrado.');
      }
    } else ultimoToque = null;
    pintarEsquina();
    if (puntos.length > 1) ctx.abrirVista();
  };
  caja.addEventListener('pointerup', fin, { capture: true });
  caja.addEventListener('pointercancel', fin, { capture: true });

  // ---------- activar / salir ----------
  function activar(on) {
    if (on === activo) return;
    if (on && ctx.busy()) { status('Vuelve a la vista ensamblada y desactiva Rayos X para usar el bisturí curvo.'); $('vBisturiCurvo')?.classList.remove('activo'); return; }
    activo = on; barra.hidden = !on; remapear(on);
    if (on) { ctx.registrarVista(vista); ctx.onActivo?.(true); reiniciar(); status('Bisturí curvo: toca fuera de la figura para poner el primer punto y ve poniendo puntos al otro lado. Arrastra al ponerlos para curvar.'); }
    else { ctx.soltarVista(vista); reiniciar(); gesto = null; dibujar(); }
  }
  window.addEventListener('cajon-abierto', e => activar(e.detail === 'bisturiCurvo'));
  for (const id of ['vSeleccionar', 'vMover', 'vRotar', 'vEscalar', 'vCortePlano']) $(id)?.addEventListener('click', () => { if (activo) window.dispatchEvent(new CustomEvent('cajon-abierto', { detail: null })); });
  const api = {
    activar, get activo() { return activo; }, get puntos() { return puntos.map(p => ({ ...p })); }, get plano() { return plano; },
    fijar(lista) { if (!plano) crearPlano(); puntos = lista.map(p => ({ iu: 0, iv: 0, ou: 0, ov: 0, esquina: false, ...p })); elegido = puntos.length - 1; cambio(); textoAyuda(); },
    aPantalla: (u, v) => { const r = rect(), p = aPantalla(u, v); return { x: r.left + p.x, y: r.top + p.y }; }, cortador
  };
  window.bisturiCurvo = api;
  return api;
}

// =====================================================================================
// Bisturí cuña: saca una pieza que se incrusta (pelo, barba, ojos, un parche…), como el
// «Polygonal Cut» de CatPin.
//  1) Se gira el modelo hasta ver bien la zona y se pulsa «Fijar vista»: esa vista es la
//     dirección en que la cuña entra en el modelo.
//  2) Se marcan puntos sobre la superficie siguiendo el borde (o «Cilindro»: centro y radio).
//  3) La cuña se empuja hacia dentro: «Profundidad», «Fondo» (tamaño de la tapa del fondo: menos
//     del 100 % hace una cuña cónica que encaja sola) y «+ Tramo» para escalones más hondos.
//  4) Se retoca: arrastrar puntos, tocar una línea para añadir uno, dos toques para borrarlo;
//     «Mover», «Girar» y «Escalar» mueven la cuña entera (la dirección de entrada va con ella).
//  5) «Cortar»: la pieza sale maciza y la de debajo queda con el hueco exacto.
// =====================================================================================
export function setupBisturiCuna(ctx) {
  const { THREE, scene, camera, renderer, orbit, status } = ctx;
  const $ = id => document.getElementById(id);
  const lienzo = renderer.domElement, caja = lienzo.parentElement;
  let activo = false, ocupado = false, fase = 'vista', modo = 'poligono';
  // La cuña vive en un «pivote»: sus ejes locales son U, V (plano de la vista) y Z = dirección de entrada.
  const pivote = new THREE.Object3D(); scene.add(pivote);
  let puntos = [], cerrado = false, elegido = -1;                 // puntos: {x, y, w} en coordenadas del pivote
  let tramos = [{ D: 0, s: .6 }], wTop = null, wC = 0, cil = null; // cil: {x, y, w, r, lados}
  // Con la cuña ya hecha, arrastrar puntos edita el tramo (el último anillo, el del fondo), no el contorno
  // de la selección. «Editar: contorno» vuelve a editar el contorno. Cada tramo guarda el desplazamiento
  // de cada punto (off) respecto a su forma de partida (el contorno reducido por «Fondo»).
  let editar = 'tramo';
  let gizmo = null;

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
      <button type="button" class="secondary bk-editar" title="Qué mueven los puntos: el tramo (fondo de la cuña) o el contorno de la selección">Editar: tramo</button>
      <span class="bk-tramos"><button type="button" class="secondary bk-mas">+ Tramo</button><button type="button" class="secondary bk-menos">− Tramo</button> <b class="bk-tramos-v"></b></span>
      <span class="bk-transf"><button type="button" class="secondary bk-t" data-m="translate">Mover</button><button type="button" class="secondary bk-t" data-m="rotate">Girar</button><button type="button" class="secondary bk-t" data-m="scale">Escalar</button></span>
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
    for (const t of tramos) { d += Math.max(t.D, 1e-6); out.push({ fijo: null, d, s: t.s, off: t.off }); }
    return out;
  }
  // Puntos del último tramo (el fondo de la cuña) en coordenadas del pivote, en el mismo orden que el contorno.
  function editaTramo() { return fase === 'cuna' && editar === 'tramo' && !cil; }
  function puntosTramo() {
    let pol = contorno(); if (pol.length < 3) return [];
    const c = centro(pol), t = tramos[tramos.length - 1], n = pol.length; let d = 0; for (const x of tramos) d += Math.max(x.D, 1e-6);
    if (!t.off || t.off.length !== n) t.off = Array.from({ length: n }, () => ({ dx: 0, dy: 0 }));
    return pol.map((p, i) => ({ x: c.x + (p.x - c.x) * t.s + t.off[i].dx, y: c.y + (p.y - c.y) * t.s + t.off[i].dy, w: p.w + d }));
  }
  function geometriaCuna() {
    let pol = contorno().map(p => ({ x: p.x, y: p.y, w: p.w }));
    if (pol.length < 3) throw Error('Hacen falta al menos tres puntos.');
    if (seCruzaPol(pol)) throw Error('El contorno se cruza consigo mismo; mueve los puntos para que no se cruce.');
    if (areaPol(pol) < 0) pol = pol.reverse();
    if (wTop === null) medirAltura();
    const wMin = Math.min(...pol.map(p => p.w)); if (wTop >= wMin) wTop = wMin - radioPol(pol) * .08 - diagModelo() * .002;
    const c = centro(pol), A = anillos(), n = pol.length, pos = new Float32Array(A.length * n * 3), idx = [];
    A.forEach((a, k) => pol.forEach((p, i) => { const o = a.off && a.off.length === n ? a.off[i] : null; pos.set([c.x + (p.x - c.x) * a.s + (o ? o.dx : 0), c.y + (p.y - c.y) * a.s + (o ? o.dy : 0), a.fijo !== null ? a.fijo : p.w + a.d], 3 * (k * n + i)); }));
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
    const ajustando = (gesto?.modo === 'punto' && gesto.movido);
    const ver = activo && fase === 'cuna' && !ctx.enVista && !ajustando;
    if (ver) { try { const g = geometriaCuna(); cunaVis.geometry.dispose(); cunaVis.geometry = g; aristas.geometry.dispose(); aristas.geometry = new THREE.EdgesGeometry(g, 20); } catch (e) { info(e.message); } }
    cunaVis.visible = aristas.visible = ver; window.bisturiRedibujar?.();
  }

  // ---------- dibujo de puntos y contorno (capa 2D) ----------
  function dibujar() {
    const r = rect(), dpr = Math.min(devicePixelRatio || 1, 2);
    if (capa.width !== Math.round(r.width * dpr) || capa.height !== Math.round(r.height * dpr)) { capa.width = Math.round(r.width * dpr); capa.height = Math.round(r.height * dpr); capa.style.width = r.width + 'px'; capa.style.height = r.height + 'px'; }
    c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.clearRect(0, 0, r.width, r.height);
    capa.hidden = !activo || fase === 'vista' || ctx.enVista; if (capa.hidden) return;
    if (editaTramo()) {
      // el contorno de la selección se ve tenue; el tramo (fondo de la cuña) se edita con sus puntos
      const C = contorno().map(p => aPantalla(p.x, p.y, p.w)); c2.globalAlpha = .35; c2.lineWidth = 2; c2.strokeStyle = '#ffd23f'; c2.setLineDash([5, 5]);
      c2.beginPath(); C.forEach((p, i) => i ? c2.lineTo(p.x, p.y) : c2.moveTo(p.x, p.y)); c2.closePath(); c2.stroke(); c2.setLineDash([]); c2.globalAlpha = 1;
      const T2 = puntosTramo().map(p => aPantalla(p.x, p.y, p.w)); if (!T2.length) return;
      c2.lineWidth = 2.5; c2.strokeStyle = '#3fe0ff'; c2.beginPath(); T2.forEach((p, i) => i ? c2.lineTo(p.x, p.y) : c2.moveTo(p.x, p.y)); c2.closePath(); c2.stroke();
      T2.forEach((p, i) => { c2.beginPath(); c2.arc(p.x, p.y, i === elegido ? 7 : 5, 0, Math.PI * 2); c2.fillStyle = i === elegido ? '#ffffff' : '#3fe0ff'; c2.fill(); c2.lineWidth = 1.5; c2.strokeStyle = '#06223a'; c2.stroke(); });
      return;
    }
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
    P.forEach((p, i) => { if (!V[i] && i !== elegido) { c2.globalAlpha = .55; c2.beginPath(); c2.arc(p.x, p.y, 3.5, 0, Math.PI * 2); c2.lineWidth = 1.2; c2.strokeStyle = '#ffd23f'; c2.stroke(); c2.globalAlpha = 1; return; } c2.beginPath(); c2.arc(p.x, p.y, i === elegido ? 8 : 6, 0, Math.PI * 2); c2.fillStyle = i === elegido ? '#4aa8ff' : (i === 0 && !cerrado ? '#ff9f1c' : '#ffd23f'); c2.fill(); c2.lineWidth = 2; c2.strokeStyle = '#0b1e3d'; c2.stroke(); }); c2.globalAlpha = 1;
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
    q('.bk-editar').textContent = editar === 'tramo' ? 'Editar: tramo' : 'Editar: contorno'; q('.bk-editar').hidden = !!cil;
    q('.bk-tramos-v').textContent = tramos.length > 1 ? `${tramos.length} tramos (ajustas el último)` : ''; q('.bk-menos').hidden = tramos.length < 2;
    q('.bk-g-cola').hidden = !cola.length; q('.bk-cola-v').textContent = cola.length ? `Propuesta: ${cola[0].nombre} (quedan ${cola.length})` : '';
    if (gizmo) barra.querySelectorAll('.bk-t').forEach(b => b.classList.toggle('activo', !!gizmo.object && gizmo.mode === b.dataset.m));
  }
  function textoAyuda() {
    info(fase === 'vista' ? 'Gira el modelo hasta ver bien la zona que quieres sacar y pulsa «Fijar vista». La cuña entrará en esa dirección.'
      : fase === 'contorno' ? (modo === 'cilindro' ? 'Toca el centro y arrastra para el radio. Con dos dedos puedes girar la vista.'
        : !puntos.length ? 'Toca sobre el modelo para poner puntos siguiendo el borde de la zona.'
        : puntos.length < 3 ? 'Sigue poniendo puntos alrededor de la zona.' : 'Toca el primer punto (naranja) o «Cerrar contorno» para terminar.')
      : editaTramo() ? 'Arrastra los puntos celestes para dar forma al tramo (el fondo de la cuña). El contorno de la selección no cambia. «Editar: tramo» cambia a editar el contorno.'
      : 'Ajusta profundidad y fondo. Arrastra puntos, toca una línea para añadir uno, dos toques para borrarlo. «Cortar» saca la pieza.');
  }
  function reiniciar(mantenerVista = false) {
    puntos = []; cerrado = false; elegido = -1; cil = null; tramos = [{ D: 0, s: .6 }]; wTop = null; editar = 'tramo';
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
    if (seCruzaPol(pol)) { info('El contorno se cruza consigo mismo; mueve los puntos para que no se cruce.'); return; }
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
  q('.bk-editar').onclick = () => { editar = editar === 'tramo' ? 'contorno' : 'tramo'; elegido = -1; pintarBarra(); textoAyuda(); dibujar(); };
  q('.bk-mas').onclick = () => { const t = tramos[tramos.length - 1]; tramos.push({ D: t.D * .5, s: Math.max(.3, t.s * .8) }); actualizarCuna(); pintarBarra(); };
  q('.bk-menos').onclick = () => { if (tramos.length > 1) tramos.pop(); actualizarCuna(); pintarBarra(); };
  q('.bk-borrar').onclick = () => { if (ctx.enVista) ctx.cerrarVista(false); reiniciar(); };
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
    if (ctx.enVista) { ctx.cerrarVista(true); despuesDeCortar(); status('Cuña cortada tal como la viste en la vista previa. «Deshacer» la devuelve.'); return; }
    if (ctx.busy()) return status('Vuelve a la vista ensamblada del modelo y desactiva Rayos X.');
    ocupado = true; q('.bk-cortar').disabled = true; status('Cortando la cuña…');
    try { if (await cortarAhora()) { despuesDeCortar(); status('Cuña cortada: la pieza sale maciza y la de debajo tiene su hueco. «Deshacer» la devuelve.'); } }
    catch (e) { console.error(e); status('No se pudo cortar: ' + e.message); }
    finally { ocupado = false; q('.bk-cortar').disabled = false; }
  };
  function despuesDeCortar() { if (cola.length) { cola.shift(); siguienteDeCola(); } else reiniciar(); }

  // ---------- gestos ----------
  const dedos = new Set(); let gesto = null, ultimoToque = null, original = null;
  function remapear(on) {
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
    if (!activo || ocupado || fase === 'vista' || e.target !== lienzo || gizmo?.dragging || gizmo?.axis) return;
    if (dedos.size > 1 || e.button !== 0) { gesto = null; return; }
    if (ctx.enVista) ctx.cerrarVista(false);
    const r = rect(), x = e.clientX - r.left, y = e.clientY - r.top, radio = e.pointerType === 'mouse' ? 14 : 26;
    if (fase === 'contorno' && modo === 'cilindro') {
      const p = tocarModelo(e.clientX, e.clientY); if (!p) { info('Toca sobre el modelo para poner el centro del cilindro.'); return; }
      cil = { x: p.x, y: p.y, w: p.z, r: 0, lados: +q('.bk-lados input').value }; gesto = { id: e.pointerId, modo: 'radio' }; dibujar(); return;
    }
    if (editaTramo()) {
      let mejor = -1, dm = radio; puntosTramo().forEach((p, k) => { const s2 = aPantalla(p.x, p.y, p.w), d = Math.hypot(s2.x - x, s2.y - y); if (d < dm) { dm = d; mejor = k; } });
      if (mejor >= 0) { elegido = mejor; gesto = { id: e.pointerId, modo: 'tramo', i: mejor, x: e.clientX, y: e.clientY, t: e.timeStamp, movido: false }; dibujar(); }
      return;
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
    if (gesto.modo === 'radio') { const p = enPlanoW(e.clientX, e.clientY, cil.w); if (p) { cil.r = Math.hypot(p.x - cil.x, p.y - cil.y); dibujar(); } return; }
    if (Math.hypot(e.clientX - gesto.x, e.clientY - gesto.y) > 5) gesto.movido = true;
    if (!gesto.movido) return;
    if (gesto.modo === 'tramo') {
      // el punto del tramo se mueve en su plano (a su misma profundidad)
      const T2 = puntosTramo(), P = T2[gesto.i]; if (!P) return;
      const p = enPlanoW(e.clientX, e.clientY, P.w); if (!p) return;
      const t = tramos[tramos.length - 1]; t.off[gesto.i].dx += p.x - P.x; t.off[gesto.i].dy += p.y - P.y;
      actualizarCuna(); dibujar(); return;
    }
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
    if (g.modo === 'radio') { if (cil && cil.r > 0) { cerrarContorno(); } else { cil = null; dibujar(); } return; }
    if (g.modo === 'tramo') { if (g.movido) { actualizarCuna(); if (ctx.enVista) ctx.rehacerVista?.(); } return; }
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
    const dist = camera.position.distanceTo(orbit.target); orbit.target.copy(c); camera.position.copy(c).addScaledVector(N, -dist); camera.up.copy(V); orbit.update();
    cerrarContorno(); requestAnimationFrame(() => requestAnimationFrame(dibujar));
    info(`Propuesta «${p.nombre}»: revisa el contorno y la cuña, y pulsa «Cortar» (o «Saltar»).`);
  }
  function siguienteDeCola() { if (!cola.length) { reiniciar(); status('No quedan propuestas de cuña.'); return; } cargar(cola[0]); pintarBarra(); }
  q('.bk-saltar').onclick = () => { if (ctx.enVista) ctx.cerrarVista(false); cola.shift(); siguienteDeCola(); };

  // ---------- activar / salir ----------
  function activar(on) {
    if (on === activo) return;
    if (on && ctx.busy()) { status('Vuelve a la vista ensamblada y desactiva Rayos X para usar el Bisturí cuña.'); $('vBisturiCuna')?.classList.remove('activo'); return; }
    activo = on; barra.hidden = !on;
    if (on) { ctx.registrarVista(vista); ctx.onActivo?.(true); if (!cola.length) reiniciar(); status('Bisturí cuña: gira el modelo hasta ver bien la zona y pulsa «Fijar vista».'); }
    else { ctx.soltarVista(vista); cola = []; reiniciar(); gesto = null; remapear(false); capa.hidden = true; }
  }
  window.addEventListener('cajon-abierto', e => activar(e.detail === 'bisturiCuna'));
  for (const id of ['vSeleccionar', 'vMover', 'vRotar', 'vEscalar', 'vCortePlano']) $(id)?.addEventListener('click', () => { if (activo) window.dispatchEvent(new CustomEvent('cajon-abierto', { detail: null })); });
  const api = {
    activar, get activo() { return activo; }, get fase() { return fase; }, get puntos() { return puntos.map(p => ({ ...p })); }, get tramos() { return tramos.map(t => ({ ...t })); },
    // abre la herramienta con una lista de propuestas (una a una)
    proponer(lista) { cola = lista.slice(); if (!activo) { $('vBisturiCuna')?.click(); } if (!activo) return; siguienteDeCola(); },
    cortadorMundo, cargar
  };
  window.bisturiCuna = api;
  return api;
}
