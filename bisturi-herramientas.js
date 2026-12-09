// Herramientas Bisturí.
//  · Bisturí: cada línea dibujada crea un plano de corte que entra recto en la figura. Sobre el
//    modelo aparece un anillo verde en cada parte que la línea cruza de lado a lado: es justo lo
//    que se va a cortar. Se pueden dibujar varios; el corte se hace al pulsar «Hacer el corte plano».
//  · Bisturí libre: se rodea una zona con puntos y queda marcada en verde (la parte que la app
//    reconoce, o lo que encierra el contorno). Se puede sumar otro contorno desde otra vista,
//    corregir con «Añadir»/«Quitar» o partir de lo pintado con el Pincel; «Hacer el corte»
//    la separa exacta por su borde. Con una profundidad escrita corta como molde.
// Un dedo dibuja; con dos dedos se gira y se acerca la vista como siempre.
import earcut from './earcut.js';

export function setupBisturi(ctx) {
  const { THREE, scene, camera, renderer } = ctx;
  const $ = id => document.getElementById(id);
  const lienzo = renderer.domElement, caja = lienzo.parentElement;
  let modo = null; // null | 'plano' | 'libre'
  let ocupado = false;

  // ---------- capa de dibujo ----------
  const capa = document.createElement('canvas');
  capa.className = 'bisturi-capa';
  Object.assign(capa.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2 });
  caja.append(capa);
  const c2 = capa.getContext('2d');
  const ajustarCapa = () => { const r = caja.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2); capa.width = Math.round(r.width * k); capa.height = Math.round(r.height * k); c2.setTransform(k, 0, 0, k, 0, 0); };
  new ResizeObserver(ajustarCapa).observe(caja); ajustarCapa();
  const limpiarCapa = () => c2.clearRect(0, 0, capa.width, capa.height);
  const dibujarTrazo = (pts, cerrar) => {
    limpiarCapa(); if (pts.length < 2) return;
    c2.lineWidth = 3; c2.lineJoin = c2.lineCap = 'round'; c2.strokeStyle = '#ffb020'; c2.fillStyle = 'rgba(255,176,32,.18)';
    c2.beginPath(); c2.moveTo(pts[0].x, pts[0].y);
    if (cerrar) { for (const p of pts) c2.lineTo(p.x, p.y); c2.closePath(); c2.fill(); c2.stroke(); }
    else { const b = pts[pts.length - 1]; c2.lineTo(b.x, b.y); c2.stroke(); }
  };

  // ---------- aviso flotante de herramienta activa ----------
  const chip = document.createElement('button');
  chip.type = 'button'; chip.className = 'bisturi-chip'; chip.hidden = true;
  Object.assign(chip.style, { position: 'absolute', left: '12px', top: '12px', zIndex: 3, padding: '8px 14px', borderRadius: '999px', fontWeight: '700', fontSize: '14px' });
  caja.append(chip);
  const salir = () => window.dispatchEvent(new CustomEvent('cajon-abierto', { detail: null }));
  chip.onclick = salir;

  // ---------- planos ----------
  const grupoPlanos = new THREE.Group(); scene.add(grupoPlanos);
  const planos = [];
  const objetivos = () => ctx.selected && ctx.meshes.includes(ctx.selected) ? [ctx.selected] : ctx.meshes.filter(m => m.visible);
  const infoPlanos = () => { $('bisturiPlanoInfo').textContent = planos.length ? `${planos.length} plano(s) listo(s). Pulsa «Hacer el corte plano».` : 'Sin planos. Dibuja una línea sobre la figura.'; };
  const borrarPlanos = () => { for (const p of planos) { p.malla.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); grupoPlanos.remove(p.malla); } planos.length = 0; elegido = null; actualizarBarraEdicion?.(); if (modo === 'plano' && !trazo) limpiarCapa(); infoPlanos(); };

  function rayo(p) {
    const r = lienzo.getBoundingClientRect(), v = new THREE.Vector2((p.x / r.width) * 2 - 1, -(p.y / r.height) * 2 + 1);
    const rc = new THREE.Raycaster(); rc.setFromCamera(v, camera); return rc;
  }
  function cajaDe(lista) { const b = new THREE.Box3(); for (const m of lista) b.expandByObject(m); return b; }

  // El plano es un cuadrado del mismo tamaño que la línea dibujada: un lado sigue la línea y
  // el otro entra en la figura desde su superficie. Solo corta lo que ese cuadrado atraviesa.
  function crearPlano(a, b) {
    const lista = objetivos(); if (!lista.length) return ctx.status('Abre un modelo para usar el bisturí.');
    const ra = rayo(a).ray, rb = rayo(b).ray;
    const C = camera.position.clone(), f = camera.getWorldDirection(new THREE.Vector3());
    let zFront = Infinity;
    for (let i = 0; i <= 16; i++) { const t = i / 16, h = rayo({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }).intersectObjects(lista, false)[0]; if (h) zFront = Math.min(zFront, h.point.clone().sub(C).dot(f)); }
    if (!Number.isFinite(zFront)) return ctx.status('Esa línea no toca la figura. Dibújala encima de la parte que quieres cortar.');
    const aDepth = (r, z) => C.clone().addScaledVector(r.direction, z / r.direction.dot(f));
    const A3 = aDepth(ra, zFront), B3 = aDepth(rb, zFront);
    if (!(A3.distanceTo(B3) > 0)) return;
    // El corte guarda los dos extremos de la línea y la dirección de la vista al dibujarla: con eso
    // se puede mover, inclinar o borrar después (el plano siempre entra recto como se dibujó).
    const pl = { A: A3, B: B3, f: f.clone(), lista, malla: new THREE.Group(), medios: [] }; // medios: puntos intermedios (t de 0 a 1 sobre la raya)
    if (!construir(pl)) return ctx.status('Esa línea no cruza ninguna parte de lado a lado. Trázala desde un borde de la parte hasta el otro (por ejemplo, de un lado al otro del brazo).');
    grupoPlanos.add(pl.malla); planos.push(pl); elegir(pl);
    infoPlanos();
    ctx.status(`Corte ${planos.length} marcado. Toca un anillo para elegirlo: arrástralo para moverlo, usa los puntos para inclinarlo o la barra de arriba para ajustarlo.`);
    if (modo === 'plano') ctx.abrirVista();
  }

  // Recalcula el plano y sus anillos a partir de los extremos A y B. Devuelve false si no corta nada.
  function construir(pl) {
    if (pl.quiebre) return construirDoblado(pl);
    const A = pl.A, B = pl.B, L = A.distanceTo(B); if (!(L > 1e-6)) return false;
    const u = B.clone().sub(A).normalize(), w = pl.f.clone().addScaledVector(u, -pl.f.dot(u)).normalize();
    const normal = new THREE.Vector3().crossVectors(u, w).normalize();
    // Largo = la línea dibujada; hondo = hasta atravesar la figura (el corte llega al otro lado).
    const caja3 = cajaDe(pl.lista), esq = []; for (const x of [caja3.min.x, caja3.max.x]) for (const y of [caja3.min.y, caja3.max.y]) for (const z of [caja3.min.z, caja3.max.z]) esq.push(new THREE.Vector3(x, y, z));
    const medio = A.clone().add(B).multiplyScalar(.5), fondo = Math.max(...esq.map(v => v.clone().sub(medio).dot(w))) + 1, D = Math.max(L, fondo + 1);
    const centro = medio.clone().addScaledVector(w, D / 2 - 1);
    const cuadrado = { centro: centro.toArray(), u: u.toArray(), w: w.toArray(), mitad: L / 2, mitadW: D / 2 };
    // Anillos: dónde el plano atraviesa la figura, solo en las partes que la línea cruza de lado a lado
    // (la misma regla que usa el corte para decidir qué separa).
    let anillos = seccionesCruzadas(pl.lista, normal, A, cuadrado);
    if (!anillos.length) return false;
    // Solo la parte de adelante: si detrás de la parte que cruza la raya hay otra (la otra pierna), el
    // cuadrado se acorta para que termine entre las dos. Se mide la profundidad de cada anillo desde la raya.
    if (anillos.length > 1) {
      const rango = pts => { let a = Infinity, b = -Infinity; for (const p of pts) { const t = p.clone().sub(medio).dot(w); if (t < a) a = t; if (t > b) b = t; } return [a, b]; };
      const rs = anillos.map(rango).sort((x, y) => x[0] - y[0]);
      let fin = rs[0][1], sig = null;
      for (const r of rs.slice(1)) { if (r[0] <= fin) fin = Math.max(fin, r[1]); else { sig = r[0]; break; } }
      if (sig !== null) {
        const D2 = fin + Math.min(1, (sig - fin) / 2) + 1;
        const c2 = { ...cuadrado, centro: medio.clone().addScaledVector(w, D2 / 2 - 1).toArray(), mitadW: D2 / 2 };
        const an2 = seccionesCruzadas(pl.lista, normal, A, c2);
        if (an2.length) { anillos = an2; Object.assign(cuadrado, c2); }
      }
    }
    Object.assign(pl, { normal, point: A.clone(), cuadrado, anillos, abiertos: false, u, w, radio: Math.max(.18, caja3.getSize(new THREE.Vector3()).length() * .0022) });
    dibujarAnillos(pl);
    return true;
  }
  // Corte doblado (la raya tiene un punto fuera de la línea): cada tramo entra recto en la figura y
  // juntos forman una lámina doblada. Se corta como la cuña: con un cuerpo que sigue la raya por un
  // lado y se cierra lejos por el otro, hacia el extremo más corto de la parte.
  function construirDoblado(pl) {
    const P = pl.quiebre, A = P[0], B = P[P.length - 1], L = A.distanceTo(B); if (!(L > 1e-6) || P.length < 3) return false;
    const u = B.clone().sub(A).normalize(), w = pl.f.clone().addScaledVector(u, -pl.f.dot(u)).normalize(), n = new THREE.Vector3().crossVectors(u, w).normalize();
    const xy = P.map(p => { const d = p.clone().sub(A); return [d.dot(u), d.dot(n)]; });
    for (let i = 1; i < xy.length; i++) if (xy[i][0] <= xy[i - 1][0] + 1e-3) return false; // la raya debe avanzar siempre de A a B
    const caja3 = cajaDe(pl.lista), esq = []; for (const x of [caja3.min.x, caja3.max.x]) for (const y of [caja3.min.y, caja3.max.y]) for (const z of [caja3.min.z, caja3.max.z]) esq.push(new THREE.Vector3(x, y, z));
    const prof = esq.map(v => v.clone().sub(A).dot(w)), w0 = Math.min(...prof) - 1, w1 = Math.max(...prof) + 1;
    // lado hacia donde se cierra: el que tiene menos figura dentro de la franja de la raya
    const alto = x => { for (let i = 1; i < xy.length; i++) if (x <= xy[i][0]) { const t = (x - xy[i - 1][0]) / (xy[i][0] - xy[i - 1][0]); return xy[i - 1][1] + (xy[i][1] - xy[i - 1][1]) * t; } return xy[xy.length - 1][1]; };
    const lados = [[0, 0], [0, 0]], v = new THREE.Vector3();
    for (const m of pl.lista) { m.updateMatrixWorld(true); const pos = m.geometry.attributes.position, paso = Math.max(1, Math.floor(pos.count / 30000));
      for (let i = 0; i < pos.count; i += paso) { v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld).sub(A); const x = v.dot(u); if (x < 0 || x > L) continue;
        const y = v.dot(n) - alto(x), k = y > 0 ? 0 : 1; lados[k][0]++; lados[k][1] = Math.max(lados[k][1], Math.abs(y)); } }
    const S = lados[0][0] <= lados[1][0] ? 1 : -1, E = Math.max(lados[S > 0 ? 0 : 1][1] + 3, 5) + Math.max(...xy.map(p => Math.abs(p[1])));
    const poli = xy.concat([[xy[xy.length - 1][0], S * E], [xy[0][0], S * E]]);
    // anillo doblado: lo que cada tramo corta, dentro de su tramo
    const anillos = [];
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], d = b.clone().sub(a), len = d.length(); d.normalize();
      const nn = new THREE.Vector3().crossVectors(d, w).normalize();
      for (const cad of seccionesCruzadas(pl.lista, nn, a, null)) {
        let tramo = [];
        for (const q of cad) { const t = q.clone().sub(a).dot(d); if (t >= -1e-6 && t <= len + 1e-6) tramo.push(q); else { if (tramo.length > 1) anillos.push(tramo); tramo = []; } }
        if (tramo.length > 1) anillos.push(tramo);
      }
    }
    if (!anillos.length) return false;
    Object.assign(pl, { normal: n, point: A.clone(), cuadrado: null, anillos, abiertos: true, u, w, poli, w0, w1, radio: Math.max(.18, caja3.getSize(new THREE.Vector3()).length() * .0022) });
    dibujarAnillos(pl);
    return true;
  }
  // Cuerpo cerrado que sigue la raya doblada (para cortarlo como la cuña).
  function cuerpoDoblado(pl, dx = 0, dy = 0) {
    const pol = pl.poli.map(([x, y]) => [x + dx, y + dy]), A = pl.quiebre[0];
    let area = 0; for (let i = 0; i < pol.length; i++) { const a = pol[i], b = pol[(i + 1) % pol.length]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area < 0) pol.reverse();
    const tri = earcut(pol.flat()), n = pol.length, pos = [];
    const P3 = (x, y, z) => A.clone().addScaledVector(pl.u, x).addScaledVector(pl.normal, y).addScaledVector(pl.w, z);
    const V = [...pol.map(([x, y]) => P3(x, y, pl.w0)), ...pol.map(([x, y]) => P3(x, y, pl.w1))];
    const t = (a, b, c) => pos.push(...V[a].toArray(), ...V[b].toArray(), ...V[c].toArray());
    for (let i = 0; i < tri.length; i += 3) { t(tri[i], tri[i + 2], tri[i + 1]); t(n + tri[i], n + tri[i + 1], n + tri[i + 2]); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; t(i, j, n + j); t(i, n + j, n + i); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    // caras hacia fuera (volumen positivo)
    let vol = 0; for (let i = 0; i < pos.length; i += 9) vol += pos[i] * (pos[i + 4] * pos[i + 8] - pos[i + 5] * pos[i + 7]) - pos[i + 1] * (pos[i + 3] * pos[i + 8] - pos[i + 5] * pos[i + 6]) + pos[i + 2] * (pos[i + 3] * pos[i + 7] - pos[i + 4] * pos[i + 6]);
    if (vol < 0) { const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const x = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = x; } }
    g.computeVertexNormals(); g.computeBoundingBox(); return g;
  }
  const COLOR_ANILLO = 0x35f06a, COLOR_ELEGIDO = 0xff8a1f;
  function dibujarAnillos(pl) {
    pl.malla.traverse(o => { if (o !== pl.malla) { o.geometry?.dispose(); o.material?.dispose?.(); } }); pl.malla.clear();
    const mat = new THREE.MeshBasicMaterial({ color: pl === elegido ? COLOR_ELEGIDO : COLOR_ANILLO });
    for (const pts of pl.anillos) {
      const cerrado = !pl.abiertos;
      const tubo = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, cerrado, 'centripetal'), Math.min(600, pts.length * 2), pl === elegido ? pl.radio * 1.35 : pl.radio, 6, cerrado), mat);
      tubo.renderOrder = 20; pl.malla.add(tubo);
    }
  }

  // ---------- edición del corte elegido ----------
  let elegido = null;
  const barraEdicion = document.createElement('div');
  barraEdicion.className = 'bisturi-barra arriba bisturi-edicion'; barraEdicion.hidden = true;
  barraEdicion.innerHTML = '<span class="bisturi-info bisturi-ancho"></span>'
    + '<button type="button" data-ed="sube" title="Mover el corte 1 mm hacia un lado">▲ 1 mm</button>'
    + '<button type="button" data-ed="baja" title="Mover el corte 1 mm hacia el otro lado">▼ 1 mm</button>'
    + '<button type="button" data-ed="izq" title="Inclinar 2° a la izquierda">↺ 2°</button>'
    + '<button type="button" data-ed="der" title="Inclinar 2° a la derecha">↻ 2°</button>'
    + '<button type="button" data-ed="quitarPunto" class="secondary" title="Quitar el último punto añadido en la raya" hidden>Quitar punto</button>'
    + '<button type="button" data-ed="borrar" class="secondary" title="Quitar solo este corte">Borrar este corte</button>'
    + '<button type="button" data-ed="listo" class="secondary" title="Dejar de editar este corte">Listo</button>';
  caja.append(barraEdicion);
  ['pointerdown', 'pointerup', 'pointermove'].forEach(t => barraEdicion.addEventListener(t, e => e.stopPropagation()));
  function medidas(pl) {
    let mejor = null;
    for (const pts of pl.anillos) { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
      for (const p of pts) { const x = p.dot(pl.u), y = p.dot(pl.w); a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y); }
      const m = [b - a, d - c]; if (!mejor || m[0] * m[1] > mejor[0] * mejor[1]) mejor = m; }
    return mejor;
  }
  function actualizarBarraEdicion() {
    barraEdicion.hidden = !(modo === 'plano' && elegido);
    if (barraEdicion.hidden) return;
    const m = medidas(elegido), n = planos.indexOf(elegido) + 1;
    barraEdicion.querySelector('[data-ed="quitarPunto"]').hidden = !(elegido.medios.length || elegido.quiebre);
    barraEdicion.querySelector('.bisturi-ancho').textContent = elegido.quiebre ? `Corte ${n}: doblado (${elegido.quiebre.length} puntos), corta como la cuña`
      : `Corte ${n}: ${m[0].toFixed(1)} × ${m[1].toFixed(1)} mm` + (elegido.anillos.length > 1 ? ` (${elegido.anillos.length} partes)` : '');
  }
  function elegir(pl) {
    const antes = elegido; elegido = pl;
    if (antes && antes !== pl && planos.includes(antes)) dibujarAnillos(antes);
    if (pl) dibujarAnillos(pl);
    actualizarBarraEdicion(); dibujarPuntas();
  }
  // Aplica un cambio a los extremos; si el corte dejaría de cortar algo, se deshace el cambio.
  const todos = pl => pl.quiebre || [pl.A, pl.B];
  function editar(pl, cambio, avisar = true) {
    const antes = todos(pl).map(v => v.clone()), q0 = pl.quiebre, med0 = pl.medios.slice(); cambio(pl);
    if (!construir(pl)) {
      pl.quiebre = q0; pl.medios = med0; if (q0) { pl.A = q0[0]; pl.B = q0[q0.length - 1]; }
      todos(pl).forEach((v, i) => v.copy(antes[i])); construir(pl);
      if (avisar) ctx.status(pl.quiebre ? 'Así el corte doblado no saldría bien (la raya debe avanzar de un extremo al otro y cruzar la parte); se queda como estaba.' : 'Ahí el corte ya no cruzaría ninguna parte de lado a lado; se queda donde estaba.'); return false; }
    actualizarBarraEdicion(); dibujarPuntas(); return true;
  }
  const mover = (pl, mm) => editar(pl, p => { for (const v of todos(p)) v.addScaledVector(p.normal, mm); });
  const girar = (pl, grados) => editar(pl, p => { const m = p.A.clone().add(p.B).multiplyScalar(.5), q = new THREE.Quaternion().setFromAxisAngle(p.f.clone().normalize(), grados * Math.PI / 180);
    for (const v of todos(p)) v.sub(m).applyQuaternion(q).add(m); });
  // La raya se dobla: el corte pasa a cortar como la cuña, con la misma selección (anillo y puntos).
  function doblar(pl, orden, nuevo) {
    const pts = puntosRaya(pl).map(v => v.clone()); pts[1 + orden] = nuevo.clone();
    const ok = editar(pl, p => { p.quiebre = pts; p.A = pts[0]; p.B = pts[pts.length - 1]; p.medios = []; });
    if (ok) ctx.status('Corte doblado: ahora corta como el Bisturí cuña siguiendo la raya. Sigue moviendo los puntos o pulsa «Hacer el corte plano».');
    return ok;
  }
  function borrarUno(pl) {
    pl.malla.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); grupoPlanos.remove(pl.malla);
    planos.splice(planos.indexOf(pl), 1); if (elegido === pl) elegido = null;
    actualizarBarraEdicion(); dibujarPuntas(); infoPlanos();
  }
  barraEdicion.addEventListener('click', e => {
    const b = e.target.closest('[data-ed]'); if (!b || !elegido) return;
    ctx.cerrarVista(false);
    const ed = b.dataset.ed;
    if (ed === 'sube') mover(elegido, 1); else if (ed === 'baja') mover(elegido, -1);
    else if (ed === 'izq') girar(elegido, 2); else if (ed === 'der') girar(elegido, -2);
    else if (ed === 'borrar') { borrarUno(elegido); ctx.status('Corte borrado.'); }
    else if (ed === 'quitarPunto') {
      if (elegido.quiebre) editar(elegido, p => { const q = p.quiebre.slice(); q.splice(q.length - 2, 1); if (q.length < 3) { p.quiebre = null; p.A = q[0]; p.B = q[1]; } else p.quiebre = q; });
      else elegido.medios.pop();
      actualizarBarraEdicion(); dibujarPuntas(); ctx.status(elegido.quiebre ? 'Punto quitado.' : 'Punto quitado: el corte vuelve a ser plano.'); }
    else if (ed === 'listo') elegir(null);
  });
  // Puntos para inclinar: los extremos de la línea del corte elegido (en la capa de dibujo).
  const enPantalla = v => { const r = lienzo.getBoundingClientRect(), p = v.clone().project(camera); return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height, delante: p.z < 1 }; };
  // Raya del corte elegido: discontinua, con un cuadrado verde al principio y naranjas en los demás
  // puntos. Tocar la raya añade un punto; si un punto del medio se saca de la raya, el corte deja de
  // ser plano y pasa al Bisturí cuña.
  const puntoMedio = (pl, t) => pl.A.clone().lerp(pl.B, t);
  const puntosRaya = pl => pl.quiebre ? pl.quiebre : [pl.A, ...pl.medios.slice().sort((x, y) => x - y).map(t => puntoMedio(pl, t)), pl.B];
  function dibujarPuntas() {
    if (modo !== 'plano' || trazo) return;
    limpiarCapa(); if (!elegido || ctx.enVista) return;
    const q = puntosRaya(elegido).map(enPantalla);

    c2.setLineDash([6, 6]); c2.lineWidth = 2; c2.strokeStyle = 'rgba(255,138,31,.85)';
    c2.beginPath(); q.forEach((p, i) => i ? c2.lineTo(p.x, p.y) : c2.moveTo(p.x, p.y)); c2.stroke(); c2.setLineDash([]);
    q.forEach((p, i) => { const l = i === 0 ? 11 : 9; c2.fillStyle = i === 0 ? '#3ddc6a' : '#ff8a1f'; c2.fillRect(p.x - l, p.y - l, 2 * l, 2 * l); c2.lineWidth = 2; c2.strokeStyle = '#fff'; c2.strokeRect(p.x - l, p.y - l, 2 * l, 2 * l); });
  }
  (function bucleEdicion() { if (modo === 'plano' && elegido && !trazo && !edicion) dibujarPuntas(); requestAnimationFrame(bucleEdicion); })();
  // ¿Qué hay bajo el dedo? Un punto del corte elegido o un anillo.
  function tocado(p) {
    if (elegido) {
      for (const [k, v] of [['A', elegido.A], ['B', elegido.B]]) { const q = enPantalla(v); if (Math.hypot(q.x - p.x, q.y - p.y) <= 22) return { tipo: 'punta', pl: elegido, k }; }
      const R = puntosRaya(elegido);
      for (let i = 1; i < R.length - 1; i++) { const q = enPantalla(R[i]); if (Math.hypot(q.x - p.x, q.y - p.y) <= 22) return { tipo: 'medio', pl: elegido, orden: i - 1, t: elegido.quiebre ? null : elegido.medios.slice().sort((x, y) => x - y)[i - 1] }; }
      // sobre la raya: añadir un punto ahí
      for (let i = 0; i < R.length - 1; i++) {
        const a = enPantalla(R[i]), b = enPantalla(R[i + 1]), dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy; if (l2 < 1) continue;
        const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
        if (t > .06 && t < .94 && Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y) <= 12) return { tipo: 'raya', pl: elegido, tramo: i, t, punto: R[i].clone().lerp(R[i + 1], t) };
      }
    }
    let mejor = null, dm = 18;
    for (const pl of planos) for (const pts of pl.anillos) { const paso = Math.max(1, Math.floor(pts.length / 160));
      for (let i = 0; i < pts.length; i += paso) { const q = enPantalla(pts[i]); if (!q.delante) continue; const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < dm) { dm = d; mejor = pl; } } }
    return mejor ? { tipo: 'anillo', pl: mejor } : null;
  }
  // Arrastre: el anillo se desliza a lo largo de la pieza; un punto inclina el corte.
  let edicion = null, pendiente = false;
  function moverEdicion(p) {
    const ed = edicion; ed.ultimo = p;
    if (Math.hypot(p.x - ed.inicio.x, p.y - ed.inicio.y) > 6) ed.movido = true;
    if (!ed.movido || pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => {
      pendiente = false; if (!edicion) return; const q = edicion.ultimo, pl = edicion.pl;
      if (edicion.tipo === 'anillo') {
        // cuánto se mueve el dedo en la dirección en que se ve la normal del plano (en pantalla)
        const m = edicion.A0.clone().add(edicion.B0).multiplyScalar(.5), s0 = enPantalla(m), s1 = enPantalla(m.clone().addScaledVector(edicion.n0, 1));
        const sx = s1.x - s0.x, sy = s1.y - s0.y, l2 = sx * sx + sy * sy; if (l2 < 1e-6) return;
        const mm = ((q.x - edicion.inicio.x) * sx + (q.y - edicion.inicio.y) * sy) / l2;
        editar(pl, p2 => { p2.A.copy(edicion.A0).addScaledVector(edicion.n0, mm); p2.B.copy(edicion.B0).addScaledVector(edicion.n0, mm); }, false);
      } else if (edicion.tipo === 'medio') {
        // un punto del medio: si sale de la raya, el corte ya no es plano (se avisa y al soltar pasa a la cuña)
        const r = rayo(q).ray, fn = pl.f.clone().normalize(), base = pl.A, den = r.direction.dot(fn); if (Math.abs(den) < 1e-6) return;
        const t = base.clone().sub(r.origin).dot(fn) / den; if (!(t > 0)) return;
        const nuevo = r.origin.clone().addScaledVector(r.direction, t);
        if (pl.quiebre) editar(pl, p2 => p2.quiebre[1 + edicion.orden].copy(nuevo), false);
        else {
          const ab = pl.B.clone().sub(pl.A), L = ab.length(), u = ab.clone().normalize();
          const s = nuevo.clone().sub(pl.A).dot(u), lejos = nuevo.clone().sub(pl.A).addScaledVector(u, -s).length();
          if (lejos > Math.max(1.5, L * .03)) doblar(pl, edicion.orden, nuevo); // sale de la raya: el corte se dobla
          else { const tn = Math.min(.96, Math.max(.04, s / L)), k = pl.medios.indexOf(edicion.t); if (k >= 0) pl.medios[k] = tn; edicion.t = tn; }
        }
      } else {
        // el punto se mueve sobre el plano de dibujo (de frente a como se trazó la línea)
        const r = rayo(q).ray, fn = pl.f.clone().normalize(), base = pl[edicion.k], den = r.direction.dot(fn); if (Math.abs(den) < 1e-6) return;
        const t = base.clone().sub(r.origin).dot(fn) / den; if (!(t > 0)) return;
        const nuevo = r.origin.clone().addScaledVector(r.direction, t), otro = edicion.k === 'A' ? pl.B : pl.A;
        if (nuevo.distanceTo(otro) < 1) return;
        editar(pl, p2 => p2[edicion.k].copy(nuevo), false);
      }
      dibujarPuntas();
    });
  }

  // Secciones del plano con la figura (en coordenadas del mundo) que quedan dentro del cuadrado:
  // cada una es un anillo cerrado de puntos sobre la superficie.
  function seccionesCruzadas(lista, normal, point, c) {
    const n = normal, d0 = n.dot(point), anillos = [], v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const dentro = p => { const dx = p.x - c.centro[0], dy = p.y - c.centro[1], dz = p.z - c.centro[2]; return Math.abs(dx * c.u[0] + dy * c.u[1] + dz * c.u[2]) <= c.mitad && Math.abs(dx * c.w[0] + dy * c.w[1] + dz * c.w[2]) <= c.mitadW; };
    for (const m of lista) {
      m.updateMatrixWorld(true);
      const g = m.geometry, pos = g.attributes.position, ix = g.index, nt = (ix ? ix.count : pos.count) / 3;
      const caja = new THREE.Box3().setFromObject(m), q = Math.max(1e-6, caja.getSize(new THREE.Vector3()).length() * 1e-7);
      const clave = p => Math.round(p.x / q) + ',' + Math.round(p.y / q) + ',' + Math.round(p.z / q);
      const punto = new Map(), vecinos = new Map();
      const unir = (a, b) => { if (a === b) return; (vecinos.get(a) || vecinos.set(a, []).get(a)).push(b); (vecinos.get(b) || vecinos.set(b, []).get(b)).push(a); };
      for (let f = 0; f < nt; f++) {
        for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(pos, ix ? ix.getX(3 * f + k) : 3 * f + k).applyMatrix4(m.matrixWorld);
        const sd = v.map(p => { const x = n.dot(p) - d0; return x === 0 ? 1e-12 : x; });
        if ((sd[0] > 0) === (sd[1] > 0) && (sd[1] > 0) === (sd[2] > 0)) continue;
        const cruces = [];
        for (let k = 0; k < 3; k++) { const j = (k + 1) % 3; if ((sd[k] > 0) === (sd[j] > 0)) continue;
          const ka = clave(v[k]), kb = clave(v[j]), id = ka < kb ? ka + '|' + kb : kb + '|' + ka;
          if (!punto.has(id)) punto.set(id, v[k].clone().lerp(v[j], sd[k] / (sd[k] - sd[j])));
          cruces.push(id); }
        if (cruces.length === 2) unir(cruces[0], cruces[1]);
      }
      // encadenar los tramos en anillos
      const usado = new Set(), cadenas = [];
      for (const ini of vecinos.keys()) {
        if (usado.has(ini)) continue;
        const cadena = [ini]; usado.add(ini); let prev = null, act = ini;
        for (;;) { const sig = (vecinos.get(act) || []).find(x => x !== prev && !usado.has(x)); if (!sig) break; usado.add(sig); cadena.push(sig); prev = act; act = sig; }
        // si el anillo empezó a media cadena, completar hacia el otro lado
        prev = cadena[1]; act = ini;
        for (;;) { const sig = (vecinos.get(act) || []).find(x => x !== prev && !usado.has(x)); if (!sig) break; usado.add(sig); cadena.unshift(sig); prev = act; act = sig; }
        cadenas.push(cadena.map(id => punto.get(id)));
      }
      // unir tramos sueltos cuyos extremos coinciden (costuras de la malla)
      const tol = Math.max(q * 20, caja.getSize(new THREE.Vector3()).length() * 1e-5);
      for (let k = 0; k < cadenas.length; k++) for (let j = 0; j < cadenas.length; j++) {
        if (j === k || !cadenas[k] || !cadenas[j]) continue;
        const A = cadenas[k], B = cadenas[j];
        if (A[A.length - 1].distanceTo(B[0]) < tol) { cadenas[k] = A.concat(B.slice(1)); cadenas[j] = null; j = -1; }
        else if (A[A.length - 1].distanceTo(B[B.length - 1]) < tol) { cadenas[k] = A.concat(B.slice(0, -1).reverse()); cadenas[j] = null; j = -1; }
      }
      for (const pts of cadenas) {
        if (!pts || pts.length < 3) continue;
        if (!c) { anillos.push(pts); continue; }
        let si = 0; for (const p of pts) if (dentro(p)) si++;
        if (si >= pts.length - si) anillos.push(pts);
      }
    }
    return anillos;
  }

  $('bisturiBorrar').onclick = () => { ctx.cerrarVista(false); borrarPlanos(); ctx.status('Planos borrados.'); };
  // «Explosión» en el Bisturí: vista previa del corte con los planos dibujados.
  // Hace todos los cortes: primero los planos rectos y después los doblados (como la cuña).
  async function cortarTodo() {
    const rectos = planos.filter(p => !p.quiebre), doblados = planos.filter(p => p.quiebre);
    const marca = ctx.marcaDeshacer?.() ?? 0; let hechos = 0, avisos = [], ultimoError = '', parciales = 0;
    if (rectos.length) { const r = await ctx.cutWithPlanes(rectos.map(p => ({ normal: p.normal, point: p.point, cuadrado: p.cuadrado })), objetivos()); hechos += r.hechos; avisos = r.avisos; parciales = r.parciales || 0; }
    for (const pl of doblados) {
      const geo = cuerpoDoblado(pl), d = Math.max(.01, pl.A.distanceTo(pl.B) * 1e-3), alternativas = [[d, d * .7], [-d * .6, d * 1.3]].map(([x, y]) => { const g = cuerpoDoblado(pl, x, y); return { hueco: g, pieza: g }; });
      const bb = geo.boundingBox, lista = ctx.meshes.filter(m => m.visible && new THREE.Box3().setFromObject(m).intersectsBox(bb));
      for (const m of lista) {
        try { await ctx.cutFreeShape(m, { hueco: geo, pieza: geo, alternativas }, null); hechos++; }
        catch (e) { if (!/no corta|abarca toda/.test(e.message)) { console.error(e); ultimoError = e.message; } }
      }
      geo.dispose(); for (const a of alternativas) a.hueco.dispose();
    }
    ctx.unirDeshacer?.(marca);
    return { hechos, avisos, ultimoError, piezas: ctx.meshes.length, parciales };
  }
  const vista = ctx.vistaPorCorte(async () => {
    if (!planos.length) { ctx.status('Primero dibuja al menos una línea sobre la figura.'); return false; }
    const r = await cortarTodo();
    if (r.hechos) grupoPlanos.visible = false;
    return r.hechos > 0;
  });
  vista.texto = 'Vista previa del corte lista: toca «Demostración» y mueve el deslizador para ver las piezas separadas. «Hacer el corte plano» corta; un toque en la vista vuelve a dibujar.';
  const vistaOrig = vista.terminar.bind(vista);
  vista.terminar = conservar => { grupoPlanos.visible = true; const r = vistaOrig(conservar); if (conservar) borrarPlanos(); actualizarBarraEdicion(); return r; };
  $('bisturiCortar').onclick = async () => {
    if (ocupado) return;
    if (ctx.enVista) { ctx.cerrarVista(true); ctx.status('Corte hecho tal como lo viste en la vista previa. «Deshacer» lo devuelve.'); return; }
    if (!planos.length) return ctx.status('Primero dibuja al menos una línea sobre la figura.');
    if (ctx.busy()) return ctx.status('Vuelve a la vista ensamblada del modelo y desactiva Rayos X.');
    ocupado = true; $('bisturiCortar').disabled = true;
    try {
      const r = await cortarTodo();
      if (!r.hechos) ctx.status(r.ultimoError ? 'No se pudo cortar: ' + r.ultimoError : 'Ningún plano separó una parte. Dibuja la línea atravesando de lado a lado la parte que quieres cortar.');
      else if (r.parciales === r.hechos) { borrarPlanos(); ctx.status('Corte parcial hecho: la pieza todavía no se separa. Lo ya cortado se ve en naranja; cuando hagas los cortes que faltan, se separará.'); }
      else { borrarPlanos(); ctx.status(`Corte hecho: ${r.hechos} corte(s); ahora hay ${r.piezas} pieza(s).` + (r.avisos.length ? ` El plano ${r.avisos.join(', ')} encontró partes que se cruzan en el modelo; revisa esas piezas en el laminador.` : '')); }
    } catch (e) { console.error(e); ctx.status('No se pudo cortar: ' + e.message); }
    finally { ocupado = false; $('bisturiCortar').disabled = false; }
  };

  // ---------- bisturí libre: contorno por puntos ----------
  // Cada toque pone un punto (nodo). Para cortar hay que cerrar el contorno tocando el primer
  // punto; si no se cierra, no se corta. Los puntos quedan pegados a la figura al girar la vista.
  const nodos = [];
  const proyectar = v => { const r = lienzo.getBoundingClientRect(), p = v.clone().project(camera); return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height, delante: p.z < 1 }; };
  const infoNodos = () => { $('bisturiLibreInfo').textContent = !nodos.length ? 'Sin puntos. Toca la figura para empezar.' : nodos.length < 3 ? `${nodos.length} punto(s). Sigue tocando alrededor de la zona.` : `${nodos.length} puntos. Toca el primer punto (verde) para cerrar y cortar.`; };
  function dibujarNodos() {
    limpiarCapa(); if (modo !== 'libre' || !nodos.length) return;
    const q = nodos.map(proyectar), V = nodos.map(v => window.bisturiVisible ? window.bisturiVisible(v) : true);
    // lo que queda detrás del modelo se ve tenue, para saber dónde está de verdad
    c2.strokeStyle = '#ffb020';
    for (let i = 1; i < q.length; i++) { const vis = V[i - 1] && V[i]; c2.globalAlpha = vis ? 1 : .35; c2.lineWidth = vis ? 2.5 : 2; c2.setLineDash(vis ? [] : [5, 5]); c2.beginPath(); c2.moveTo(q[i - 1].x, q[i - 1].y); c2.lineTo(q[i].x, q[i].y); c2.stroke(); }
    c2.globalAlpha = 1; c2.lineWidth = 2.5;
    if (nodos.length >= 3) { c2.globalAlpha = V[0] && V[q.length - 1] ? 1 : .35; c2.setLineDash([6, 6]); c2.beginPath(); c2.moveTo(q[q.length - 1].x, q[q.length - 1].y); c2.lineTo(q[0].x, q[0].y); c2.stroke(); c2.setLineDash([]); c2.globalAlpha = 1; }
    q.forEach((p, i) => {
      if (!V[i]) { c2.globalAlpha = .55; c2.beginPath(); c2.arc(p.x, p.y, i === 0 ? 6 : 3.5, 0, Math.PI * 2); c2.lineWidth = 1.2; c2.strokeStyle = i === 0 ? '#16c45a' : '#ffffff'; c2.stroke(); c2.globalAlpha = 1; return; }
      c2.beginPath(); c2.arc(p.x, p.y, i === 0 ? 11 : 6, 0, Math.PI * 2);
      c2.fillStyle = i === 0 ? (nodos.length >= 3 ? '#16c45a' : '#ffb020') : '#fff'; c2.fill();
      c2.lineWidth = 2; c2.strokeStyle = '#0b1e3d'; c2.stroke();
    });
    c2.globalAlpha = 1;
  }
  (function bucleNodos() { if (modo === 'libre' && nodos.length && !trazo) dibujarNodos(); requestAnimationFrame(bucleNodos); })();
  function tocarNodo(p) {
    if (deteccion) { quitarDeteccion(); ctx.status('Detección descartada. Sigue poniendo puntos o cierra el contorno.'); }
    if (nodos.length >= 3) { const q0 = proyectar(nodos[0]); if (Math.hypot(q0.x - p.x, q0.y - p.y) <= 30) return corteLibre(); }
    const lista = ctx.meshes.filter(m => m.visible); if (!lista.length) return ctx.status('Abre un modelo para usar el bisturí.');
    const r = rayo(p), h = r.intersectObjects(lista, false)[0], f = camera.getWorldDirection(new THREE.Vector3()), C = camera.position;
    let v;
    if (h) v = h.point.clone();
    else {
      // Fuera de la figura: a la misma profundidad que el último punto (o que el centro del modelo).
      const ref = nodos.length ? nodos[nodos.length - 1] : cajaDe(lista).getCenter(new THREE.Vector3()), z = ref.clone().sub(C).dot(f);
      v = C.clone().addScaledVector(r.ray.direction, z / r.ray.direction.dot(f));
    }
    nodos.push(v); infoNodos(); dibujarNodos(); actualizarBarraLibre();
  }
  const borrarNodos = () => { nodos.length = 0; infoNodos(); limpiarCapa(); if (typeof actualizarBarraLibre === 'function') actualizarBarraLibre(); };
  $('bisturiCerrar').onclick = () => { if (nodos.length < 3) return ctx.status('No se pudo cerrar: pon al menos 3 puntos alrededor de la zona.'); corteLibre(); };
  $('bisturiQuitarPunto').onclick = () => { nodos.pop(); infoNodos(); dibujarNodos(); actualizarBarraLibre(); };
  $('bisturiBorrarPuntos').onclick = () => { borrarNodos(); ctx.status('Puntos borrados.'); };

  // ---------- zona de corte (verde) ----------
  let zona = null, pincelZona = null, pintando = null;
  const cacheMalla = new WeakMap();
  function datosMalla(mesh) {
    const g = mesh.geometry; let d = cacheMalla.get(g); if (d) return d;
    const P = g.attributes.position.array, I = g.index ? g.index.array : null, n = (I ? I.length : P.length / 3) / 3;
    const tri = I || Uint32Array.from({ length: n * 3 }, (_, i) => i), cent = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
    const clave = v => Math.round(P[3 * v] * 1e4) + ',' + Math.round(P[3 * v + 1] * 1e4) + ',' + Math.round(P[3 * v + 2] * 1e4);
    const aristas = new Map(), adj = Array.from({ length: n }, () => []);
    for (let f = 0; f < n; f++) {
      const a = 3 * tri[3 * f], b = 3 * tri[3 * f + 1], c = 3 * tri[3 * f + 2];
      cent[3 * f] = (P[a] + P[b] + P[c]) / 3; cent[3 * f + 1] = (P[a + 1] + P[b + 1] + P[c + 1]) / 3; cent[3 * f + 2] = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nrm[3 * f] = nx / l; nrm[3 * f + 1] = ny / l; nrm[3 * f + 2] = nz / l;
      for (let k = 0; k < 3; k++) { const x = clave(tri[3 * f + k]), y = clave(tri[3 * f + (k + 1) % 3]), key = x < y ? x + '|' + y : y + '|' + x; const o = aristas.get(key); if (o === undefined) aristas.set(key, f); else { adj[f].push(o); adj[o].push(f); } }
    }
    d = { P, tri, n, cent, nrm, adj }; cacheMalla.set(g, d); return d;
  }
  // La zona se pinta sobre la pieza como su propio color (opaca e iluminada), no transparente.
  const verZona = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x2ee67a, emissive: 0x0b4a24, roughness: .55, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  verZona.matrixAutoUpdate = false; verZona.visible = false; verZona.renderOrder = 25; verZona.raycast = () => {}; scene.add(verZona);
  const cuentaZona = () => zona ? zona.caras.reduce((s, x) => s + x, 0) : 0;
  function zonaValida() { if (ctx.enVista) return !!zona; // durante la vista previa la pieza está cortada de forma provisional
    if (zona && (!ctx.meshes.includes(zona.target) || zona.target.geometry !== zona.geo)) zona = null; return !!zona; }
  function dibujarZona() {
    zonaValida();
    const n = cuentaZona();
    if (!zona || !n) { verZona.visible = false; actualizarBarraLibre(); return; }
    const d = datosMalla(zona.target), pos = new Float32Array(n * 9); let k = 0;
    for (let f = 0; f < d.n; f++) if (zona.caras[f]) for (let j = 0; j < 3; j++) { const v = 3 * d.tri[3 * f + j]; pos[k++] = d.P[v]; pos[k++] = d.P[v + 1]; pos[k++] = d.P[v + 2]; }
    verZona.geometry.dispose(); verZona.geometry = new THREE.BufferGeometry(); verZona.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)); verZona.geometry.computeVertexNormals();
    zona.target.updateWorldMatrix(true, false); verZona.matrix.copy(zona.target.matrixWorld); verZona.matrixWorldNeedsUpdate = true; verZona.visible = !ctx.enVista;
    actualizarBarraLibre();
  }
  function ponerZona(target, caras, sumar = true) {
    zonaValida();
    if (ctx.enVista) ctx.cerrarVista(false);
    if (zona && sumar && zona.target === target) { for (let f = 0; f < caras.length; f++) if (caras[f]) zona.caras[f] = 1; }
    else zona = { target, geo: target.geometry, caras: Uint8Array.from(caras) };
    dibujarZona(); ctx.abrirVista();
  }
  function borrarZona() { if (ctx.enVista) ctx.cerrarVista(false); zona = null; pincelZona = null; dibujarZona(); }
  // Lo pintado con el Pincel (zona amarilla) pasa a ser la zona de corte.
  function zonaDesdePincel() {
    const lista = ctx.meshes.filter(m => m.visible && !m.userData.bisturiAlignmentPin), pref = ctx.selected && lista.includes(ctx.selected) ? [ctx.selected, ...lista] : lista;
    for (const m of pref) {
      const sel = window.bisturi?.surfaceFaces?.(m); if (!sel || !sel.size) continue;
      const d = datosMalla(m), caras = new Uint8Array(d.n); for (const f of sel) if (f < d.n) caras[f] = 1;
      ponerZona(m, caras, false); ctx.status(`Zona del Pincel lista para cortar en «${m.name}».`); return true;
    }
    return false;
  }
  // Sin nada que reconocer: lo que encierra el contorno, por el lado que mira la cámara.
  function zonaPorContorno(objetivo, q, semillas) {
    const d = datosMalla(objetivo); objetivo.updateWorldMatrix(true, false);
    const M = objetivo.matrixWorld, cam = camera.position.clone().applyMatrix4(M.clone().invert()), r = lienzo.getBoundingClientRect(), v = new THREE.Vector3();
    const dentro = (x, y) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const a = q[i], b = q[j]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
    const vale = f => {
      const cx = d.cent[3 * f], cy = d.cent[3 * f + 1], cz = d.cent[3 * f + 2];
      if (d.nrm[3 * f] * (cam.x - cx) + d.nrm[3 * f + 1] * (cam.y - cy) + d.nrm[3 * f + 2] * (cam.z - cz) <= 0) return false;
      v.set(cx, cy, cz).applyMatrix4(M).project(camera); return dentro((v.x + 1) / 2 * r.width, (1 - v.y) / 2 * r.height);
    };
    const caras = new Uint8Array(d.n), pila = [];
    for (const f of semillas) if (f != null && f < d.n && !caras[f] && vale(f)) { caras[f] = 1; pila.push(f); }
    while (pila.length) { const f = pila.pop(); for (const g of d.adj[f]) if (!caras[g] && vale(g)) { caras[g] = 1; pila.push(g); } }
    return caras;
  }
  // «Añadir» / «Quitar»: pincel sobre la zona.
  // Caras que abarca el pincel en ese punto: radio de 22 px con ratón o lápiz; con el dedo, 34 px para que el círculo se vea alrededor de la yema.
  const radioPincel = e => e.pointerType === 'touch' ? 34 : 22;
  function carasPincel(e) {
    const lista = zonaValida() ? [zona.target] : ctx.meshes.filter(m => m.visible && !m.userData.bisturiAlignmentPin);
    const h = rayo(punto(e)).intersectObjects(lista, false)[0]; if (!h || h.faceIndex == null) return null;
    const objetivo = h.object, d = datosMalla(objetivo), M = objetivo.matrixWorld, pl = h.point.clone().applyMatrix4(M.clone().invert());
    const r = lienzo.getBoundingClientRect(), dist = camera.position.distanceTo(h.point), escala = new THREE.Vector3(); objetivo.getWorldScale(escala);
    const R = (camera.isPerspectiveCamera ? 2 * dist * Math.tan(camera.fov * Math.PI / 360) / r.height : (camera.top - camera.bottom) / camera.zoom / r.height) * radioPincel(e) / ((escala.x + escala.y + escala.z) / 3), R2 = R * R;
    const visto = new Set([h.faceIndex]), pila = [h.faceIndex], caras = [];
    while (pila.length) {
      const f = pila.pop(); caras.push(f);
      for (const g of d.adj[f]) { if (visto.has(g)) continue; visto.add(g); const dx = d.cent[3 * g] - pl.x, dy = d.cent[3 * g + 1] - pl.y, dz = d.cent[3 * g + 2] - pl.z; if (dx * dx + dy * dy + dz * dz <= R2) pila.push(g); }
    }
    return { objetivo, caras };
  }
  function pintarZona(e) {
    const c = carasPincel(e); if (!c) return;
    if (!zona) { if (pincelZona === 'quitar') return; zona = { target: c.objetivo, geo: c.objetivo.geometry, caras: new Uint8Array(datosMalla(c.objetivo).n) }; }
    const valor = pincelZona === 'quitar' ? 0 : 1; for (const f of c.caras) zona.caras[f] = valor;
    dibujarZona(); sombraPincel(e);
  }
  // Sombra del pincel: oscurece lo que abarcará antes de pintar (y mientras se pinta).
  const sombra = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  sombra.matrixAutoUpdate = false; sombra.visible = false; sombra.renderOrder = 26; sombra.raycast = () => {}; scene.add(sombra);
  const anillo = document.createElement('div'); anillo.className = 'anillo-pincel'; anillo.hidden = true; caja.append(anillo);
  let sombraT = 0;
  function sombraPincel(e) {
    clearTimeout(sombraT);
    const c = modo === 'libre' && pincelZona && !ctx.enVista ? carasPincel(e) : null;
    if (!c) { sombra.visible = false; anillo.hidden = true; return; }
    // Círculo del pincel en pantalla: siempre se ve el tamaño, aunque el dedo tape el centro.
    const rc = caja.getBoundingClientRect(), rp = radioPincel(e);
    anillo.style.width = anillo.style.height = 2 * rp + 'px';
    anillo.style.transform = `translate(${e.clientX - rc.left - rp}px,${e.clientY - rc.top - rp}px)`;
    anillo.classList.toggle('quitar', pincelZona === 'quitar'); anillo.hidden = false;
    const d = datosMalla(c.objetivo), pos = new Float32Array(c.caras.length * 9); let k = 0;
    for (const f of c.caras) for (let j = 0; j < 3; j++) { const v = 3 * d.tri[3 * f + j]; pos[k++] = d.P[v]; pos[k++] = d.P[v + 1]; pos[k++] = d.P[v + 2]; }
    sombra.geometry.dispose(); sombra.geometry = new THREE.BufferGeometry(); sombra.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    c.objetivo.updateWorldMatrix(true, false); sombra.matrix.copy(c.objetivo.matrixWorld); sombra.matrixWorldNeedsUpdate = true; sombra.visible = true;
  }
  const quitarSombra = (espera = 0) => { clearTimeout(sombraT); sombraT = setTimeout(() => { sombra.visible = false; anillo.hidden = true; window.bisturiRedibujar?.(); }, espera); };
  const zonaPara = () => ({ modo: 'zona', caras: zona.caras, target: zona.target, geometria: zona.geo });
  // Vista previa (Demostración) del corte por la zona.
  const vistaLibre = ctx.vistaPorCorte(async () => { if (!zonaValida() || !cuentaZona()) return false; await ctx.applyFreeZone(zonaPara()); return true; });
  vistaLibre.texto = 'Vista previa: así quedaría la pieza. Pulsa «Hacer el corte» para separarla.';
  { const vI = vistaLibre.iniciar.bind(vistaLibre), vT = vistaLibre.terminar.bind(vistaLibre);
    vistaLibre.iniciar = async () => { verZona.visible = false; const ok = await vI(); if (!ok) dibujarZona(); return ok; };
    vistaLibre.terminar = c => { const r = vT(c); if (c) zona = null; dibujarZona(); return r; }; }
  async function cortarZona() {
    if (!ocupado && ctx.enVista && zona) { ctx.cerrarVista(true); ctx.status('Pieza separada por el borde de la zona. «Deshacer» la devuelve.'); return; }
    if (ocupado || !zonaValida() || !cuentaZona()) return ctx.status('No se pudo cortar: primero marca la zona (contorno, «Añadir» o el Pincel).');
    ocupado = true; const f = camera.getWorldDirection(new THREE.Vector3());
    try { await ctx.applyFreeZone(zonaPara()); zona = null; pincelZona = null; dibujarZona(); ctx.status('Pieza separada por el borde de la zona; queda en su sitio. «Deshacer» la une de nuevo.'); }
    catch (e) { console.error(e); ctx.status('No se pudo cortar la zona: ' + e.message); }
    finally { ocupado = false; }
  }
  // Botones de la zona (en la barra del bisturí libre).
  const boton = (texto, clase, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = texto; if (clase) b.className = clase; b.onclick = fn; return b; };
  const bAnadir = boton('Añadir', 'secondary', () => { pincelZona = pincelZona === 'anadir' ? null : 'anadir'; if (pincelZona && ctx.enVista) ctx.cerrarVista(false); actualizarBarraLibre(); });
  const bQuitar = boton('Quitar', 'secondary', () => { pincelZona = pincelZona === 'quitar' ? null : 'quitar'; if (pincelZona && ctx.enVista) ctx.cerrarVista(false); actualizarBarraLibre(); });
  const bBorrarZona = boton('Borrar zona', 'secondary', () => { borrarZona(); ctx.status('Zona borrada.'); });
  const bCortarZona = boton('Hacer el corte', '', () => cortarZona());
  const bMas = boton('Más opciones', 'secondary', () => {
    // Curva ajustable y superficie guardada (antes en «Corte curvo»).
    const lanz = [...document.querySelectorAll('#almacen button, .left .tools > button')].find(b => /curvo/i.test(b.textContent)) || document.getElementById('curvedCutBtn');
    lanz?.click(); const modo2 = document.getElementById('curveMode'); if (modo2) { modo2.value = 'manual'; modo2.dispatchEvent(new Event('change')); }
  });
  function actualizarBarraLibre() {
    const hayZona = cuentaZona() > 0;
    bAnadir.classList.toggle('activo', pincelZona === 'anadir'); bQuitar.classList.toggle('activo', pincelZona === 'quitar');
    bQuitar.hidden = bBorrarZona.hidden = bCortarZona.hidden = !hayZona;
    $('bisturiQuitarPunto').hidden = $('bisturiBorrarPuntos').hidden = $('bisturiCerrar').hidden = !nodos.length;
    lienzo.style.cursor = modo === 'libre' && pincelZona ? 'cell' : modo ? 'crosshair' : '';
    if (modo !== 'libre' || !pincelZona) { sombra.visible = false; anillo.hidden = true; }
    if (modo === 'libre') $('bisturiLibreInfo').textContent = pincelZona ? (pincelZona === 'anadir' ? 'Añadir: pinta sobre la figura. Tócalo otra vez para dejar de pintar.' : 'Quitar: pinta sobre la zona verde. Tócalo otra vez para dejar de pintar.')
      : nodos.length ? $('bisturiLibreInfo').textContent
      : hayZona ? 'Zona verde lista. Puedes sumar otro contorno, corregir o «Hacer el corte».' : 'Toca alrededor de la zona para poner puntos, o usa «Añadir».';
  }

  // ---------- detección automática: vista previa y pregunta ----------
  let deteccion = null, vistaDet = null;
  const pregunta = document.createElement('div');
  pregunta.className = 'bisturi-pregunta'; pregunta.hidden = true;
  Object.assign(pregunta.style, { position: 'absolute', left: '50%', top: '92px', transform: 'translateX(-50%)', zIndex: 6, width: 'min(440px, calc(100% - 24px))', display: 'flex', flexDirection: 'column', gap: '8px', padding: '12px', borderRadius: '14px' });
  pregunta.innerHTML = '<span></span><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" data-r="si" style="flex:1">Sacar lo detectado</button><button type="button" data-r="no" class="secondary" style="flex:1">Usar solo mi contorno</button></div>';
  caja.append(pregunta);
  ['pointerdown', 'pointerup', 'pointermove'].forEach(t => pregunta.addEventListener(t, e => e.stopPropagation()));
  function quitarDeteccion() {
    deteccion = null; pregunta.hidden = true;
    if (vistaDet) { scene.remove(vistaDet); vistaDet.geometry.dispose(); vistaDet.material.dispose(); vistaDet = null; }
  }
  function mostrarDeteccion(det, f) {
    deteccion = { det, f };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(det.vistaPrevia, 3));
    vistaDet = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x2ee67a, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    vistaDet.renderOrder = 25; scene.add(vistaDet);
    const textos = {
      cuerpo: 'Encontré una pieza suelta dentro del contorno (en verde). Sale entera, sin cortar nada.',
      color: 'Encontré una zona de otro color (en verde). El corte sigue el borde del color.',
      forma: 'Encontré una parte rodeada por un surco (en verde). El corte sigue ese surco.'
    };
    pregunta.querySelector('span').textContent = textos[det.modo];
    pregunta.hidden = false;
    ctx.status(textos[det.modo] + ' Elige «Sacar lo detectado» o «Usar solo mi contorno».');
  }
  pregunta.querySelector('[data-r="no"]').onclick = () => { quitarDeteccion(); corteLibre(true); };
  pregunta.querySelector('[data-r="si"]').onclick = async () => {
    if (!deteccion || ocupado) return;
    const { det, f } = deteccion; quitarDeteccion();
    ocupado = true; ctx.status('Separando la pieza…'); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
    try {
      await ctx.applyFreeZone(det);
      ocupado = false; borrarNodos();
      ctx.status(det.modo === 'cuerpo' ? 'Pieza suelta separada entera; queda en su sitio.' : 'Pieza separada por su borde; queda en su sitio. «Deshacer» la une de nuevo.');
    } catch (e) {
      console.error(e); ocupado = false;
      ctx.status('No pude separar lo detectado (' + e.message + '). Corto con tu contorno.');
      await corteLibre(true);
    }
  };

  async function corteLibre(usarContorno = false) {
    if (ocupado) return;
    quitarDeteccion();
    const q = nodos.map(proyectar);
    if (q.some(p => !p.delante)) return ctx.status('Algún punto quedó detrás de la cámara: gira la vista para ver todo el contorno.');
    let area = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length]; area += a.x * b.y - b.x * a.y; }
    if (Math.abs(area / 2) < 150) return ctx.status('La zona es muy pequeña o los puntos están en línea: ponlos alrededor de la zona.');
    // Profundidad vacía («Auto»): la zona sigue la superficie y se corta por su borde.
    // Con un número: corte como molde, con la forma del contorno hacia dentro.
    const profundidad = Number(String($('bisturiProfundidad').value).replace(',', '.'));
    const molde = profundidad > 0;
    // Pieza tocada: la que más veces recibe el trazo y su interior.
    const lista = ctx.meshes.filter(m => m.visible); if (!lista.length) return ctx.status('Abre un modelo para usar el bisturí.');
    let mnx = Infinity, mny = Infinity, mxx = -Infinity, mxy = -Infinity; for (const p of q) { mnx = Math.min(mnx, p.x); mny = Math.min(mny, p.y); mxx = Math.max(mxx, p.x); mxy = Math.max(mxy, p.y); }
    const dentroPoli = (x, y) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const a = q[i], b = q[j]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
    // Muestras: el contorno cada 8 px (para saber qué hay sobre él) y una rejilla en el interior.
    const contornoDenso = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 8)); for (let k = 0; k < n; k++) contornoDenso.push({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n }); }
    const muestras = [...contornoDenso]; for (let i = 1; i < 14; i++) for (let j = 1; j < 14; j++) { const x = mnx + (mxx - mnx) * i / 14, y = mny + (mxy - mny) * j / 14; if (dentroPoli(x, y)) muestras.push({ x, y }); }
    const votos = new Map(), golpes = [];
    const iBorde = [];
    muestras.forEach((p, i) => { const h = rayo(p).intersectObjects(lista, false)[0]; if (h) { votos.set(h.object, (votos.get(h.object) || 0) + 1); golpes.push(h); iBorde.push(i < contornoDenso.length); } });
    if (!golpes.length) return ctx.status('El trazo no toca la figura. Rodea una zona de la pieza.');
    const objetivo = [...votos].sort((a, b) => b[1] - a[1])[0][0];
    const f = camera.getWorldDirection(new THREE.Vector3()), C = camera.position.clone();
    // Primero se intenta reconocer la parte rodeada: pieza suelta, zona de color o surco.
    if (!molde) {
      ocupado = true; ctx.status('Buscando qué parte rodeaste…'); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
      let det = null;
      try {
        let gc = 0, gx = 0; for (const p of q) { gc += p.x / q.length; gx += p.y / q.length; }
        const hc = rayo({ x: gc, y: gx }).intersectObject(objetivo, false)[0];
        const caras = golpes.map((h, i) => [h, iBorde[i]]).filter(([h]) => h.object === objetivo && h.faceIndex != null);
        det = ctx.detectFreeZone(objetivo, q.map(p => ({ x: p.x, y: p.y })), { interior: caras.filter(x => !x[1]).map(x => x[0].faceIndex), borde: caras.filter(x => x[1]).map(x => x[0].faceIndex), centro: hc?.faceIndex ?? null });
      } catch (e) { console.warn(e); }
      ocupado = false;
      const textos = { cuerpo: 'Encontré una pieza suelta dentro del contorno.', color: 'Encontré una zona de otro color.', forma: 'Encontré una parte rodeada por un surco.' };
      let caras = det ? det.caras : null;
      if (!caras) caras = zonaPorContorno(objetivo, q, golpes.filter(h => h.object === objetivo).map(h => h.faceIndex));
      if (!caras.some(x => x)) return ctx.status('No se pudo marcar la zona: el contorno no encierra ninguna parte visible de la figura.');
      ponerZona(objetivo, caras, true); borrarNodos(); actualizarBarraLibre();
      ctx.status((det ? textos[det.modo] + ' ' : '') + 'La zona quedó en verde. Corrígela con «Añadir»/«Quitar», suma otro contorno o pulsa «Hacer el corte».');
      return;
    }
    let zMin = Infinity, zMax = -Infinity;
    for (const h of golpes) if (h.object === objetivo) { const z = h.point.clone().sub(C).dot(f); zMin = Math.min(zMin, z); zMax = Math.max(zMax, z); }
    const tam = cajaDe([objetivo]).getSize(new THREE.Vector3()).length();
    const zNear = Math.max(camera.near * 2, zMin - Math.max(1, tam * 0.05)), zFar = zMax + profundidad;
    const holgura = Number($('bisturiHolgura').value);
    if (!(holgura >= 0 && holgura <= 2)) return ctx.status('La holgura debe estar entre 0 y 2 mm.');
    // Para que la pieza vuelva a entrar, las paredes del corte son paralelas a la dirección en
    // que sale (la de la vista), sin ensancharse con la perspectiva. La pieza se encoge la
    // holgura por los lados y por el fondo; el hueco conserva la forma exacta del contorno.
    const e1 = new THREE.Vector3().crossVectors(f, Math.abs(f.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize(), e2 = new THREE.Vector3().crossVectors(e1, f);
    const contorno = q.map(p => { const d = rayo(p).ray.direction, P = C.clone().addScaledVector(d, zMin / d.dot(f)).sub(C); return [P.dot(e1), P.dot(e2)]; });
    const n = contorno.length;
    let sa = 0; for (let i = 0; i < n; i++) { const a = contorno[i], b = contorno[(i + 1) % n]; sa += a[0] * b[1] - b[0] * a[1]; }
    const interior = ([dx, dy]) => { const l = Math.hypot(dx, dy) || 1; return sa > 0 ? [-dy / l, dx / l] : [dy / l, -dx / l]; };
    const encoger = (poly, c) => poly.map((p, i) => {
      if (!c) return p;
      const a = poly[(i + n - 1) % n], b = poly[(i + 1) % n], n1 = interior([p[0] - a[0], p[1] - a[1]]), n2 = interior([b[0] - p[0], b[1] - p[1]]);
      let mx = n1[0] + n2[0], my = n1[1] + n2[1]; const ml = Math.hypot(mx, my); if (ml < 1e-9) { mx = n1[0]; my = n1[1]; } else { mx /= ml; my /= ml; }
      const k = c / Math.max(0.35, mx * n1[0] + my * n1[1]); return [p[0] + mx * k, p[1] + my * k];
    });
    const tris = earcut(contorno.flat());
    if (!tris.length) return ctx.status('No pude cerrar esa forma: los lados del contorno se cruzan. Quita puntos y vuelve a cerrarlo.');
    const solido = (poly, zA, zB) => {
      const at = (p, z) => C.clone().addScaledVector(e1, p[0]).addScaledVector(e2, p[1]).addScaledVector(f, z);
      const cerca = poly.map(p => at(p, zA)), lejos = poly.map(p => at(p, zB));
      const pos = [], push = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      for (let i = 0; i < tris.length; i += 3) {
        let [a, b, c] = [tris[i], tris[i + 1], tris[i + 2]];
        const st = (poly[b][0] - poly[a][0]) * (poly[c][1] - poly[a][1]) - (poly[c][0] - poly[a][0]) * (poly[b][1] - poly[a][1]);
        if ((st > 0) !== (sa > 0)) [b, c] = [c, b];
        push(cerca[a], cerca[c], cerca[b]); push(lejos[a], lejos[b], lejos[c]);
      }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; push(cerca[i], cerca[j], lejos[j]); push(cerca[i], lejos[j], lejos[i]); }
      // Sentido hacia fuera: volumen positivo.
      let vol = 0; for (let i = 0; i < pos.length; i += 9) vol += pos[i] * (pos[i + 4] * pos[i + 8] - pos[i + 5] * pos[i + 7]) - pos[i + 1] * (pos[i + 3] * pos[i + 8] - pos[i + 5] * pos[i + 6]) + pos[i + 2] * (pos[i + 3] * pos[i + 7] - pos[i + 4] * pos[i + 6]);
      if (vol < 0) for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) { const t = pos[i + 3 + k]; pos[i + 3 + k] = pos[i + 6 + k]; pos[i + 6 + k] = t; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    };
    const cortadores = { hueco: solido(contorno, zNear, zFar), pieza: solido(encoger(contorno, holgura), zNear - 0.5, zFar - holgura) };
    ocupado = true; ctx.status('Cortando la pieza…'); await new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
    try {
      const r = await ctx.cutFreeShape(objetivo, cortadores, null);
      ctx.status(`Pieza sacada con ${profundidad} mm de profundidad y ${holgura} mm de holgura: queda en su sitio, dentro de su hueco. «Deshacer» la devuelve.` + (r.cerrada ? '' : ' Tiene algún borde abierto: revísala en el laminador.'));
    } catch (e) { console.error(e); ctx.status('No se pudo sacar la pieza: ' + e.message); }
    finally { ocupado = false; cortadores.hueco.dispose(); cortadores.pieza.dispose(); borrarNodos(); }
  }

  // ---------- entrada: un dedo dibuja, dos dedos mueven la vista ----------
  const activos = new Set(); let trazo = null, primero = null, pasar = false;
  const punto = e => { const r = lienzo.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  // Pasa el dedo que estaba retenido a la vista 3D (para girar o acercar).
  function cederVista() {
    trazo = null; if (modo === 'plano') limpiarCapa(); pasar = true;
    try { caja.releasePointerCapture(primero.pointerId); } catch (_) {}
    const sintetico = new PointerEvent('pointerdown', { pointerId: primero.pointerId, pointerType: primero.pointerType, isPrimary: true, clientX: primero.clientX, clientY: primero.clientY, button: 0, buttons: 1, bubbles: true, cancelable: true });
    sintetico.__bisturiPasa = true; lienzo.dispatchEvent(sintetico);
  }
  // «Mover vista»: mientras está encendido, un dedo gira la vista como siempre y no dibuja.
  let navegar = false;
  const botonesNavegar = [];
  const crearBotonNavegar = () => { const b = document.createElement('button'); b.type = 'button'; b.className = 'secondary bisturi-navegar'; b.onclick = () => fijarNavegar(!navegar); botonesNavegar.push(b); return b; };
  function fijarNavegar(on) {
    navegar = on; trazo = null; edicion = null;
    for (const b of botonesNavegar) { b.textContent = on ? '✏️ Volver a dibujar' : '✋ Mover vista'; b.classList.toggle('activo', on); b.title = on ? 'Volver a dibujar con un dedo' : 'Girar y mover la vista con un dedo'; }
    lienzo.style.cursor = modo ? (on ? 'grab' : 'crosshair') : '';
    if (modo) { limpiarCapa(); if (!on) dibujarPuntas?.(); }
    if (modo) ctx.status(on ? 'Mover vista: arrastra para girar, pellizca o usa la rueda para acercar. Pulsa «Volver a dibujar» para seguir cortando.' : (modo === 'plano' ? 'Bisturí: dibuja una línea cruzando la parte que quieres cortar.' : 'Bisturí libre: toca alrededor de la zona para poner puntos.'));
  }
  caja.addEventListener('pointerdown', e => {
    if (!modo || navegar || (e.target !== lienzo && !e.__bisturiPasa)) return; // solo los toques sobre la vista 3D
    if (ctx.enVista) { toqueVista = { x: e.clientX, y: e.clientY }; return; } // en la vista previa, arrastrar gira la vista; un toque la cierra para dibujar
    activos.add(e.pointerId);
    if (pasar || e.__bisturiPasa) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return; // botón derecho o rueda: vista
    if (ocupado) { e.stopPropagation(); return; }
    if (modo === 'libre' && pincelZona && !trazo) {
      e.stopPropagation(); e.preventDefault(); pintando = e.pointerId; try { caja.setPointerCapture(e.pointerId); } catch (_) {}
      pintarZona(e); return;
    }
    if (modo === 'plano' && !trazo && !edicion && planos.length) {
      const t = tocado(punto(e));
      if (t) {
        e.stopPropagation(); e.preventDefault(); primero = e; ctx.cerrarVista(false);
        if (t.pl !== elegido) elegir(t.pl);
        if (t.tipo === 'raya') {
          if (t.pl.quiebre) { t.pl.quiebre.splice(t.tramo + 1, 0, t.punto); t.orden = t.tramo; t.t = null; }
          else { const tt = (t.tramo === 0 ? 0 : 0) + t.t; const R = puntosRaya(t.pl), a = R[t.tramo], b = R[t.tramo + 1], ab = t.pl.B.clone().sub(t.pl.A), L2 = ab.lengthSq();
            const tg = t.punto.clone().sub(t.pl.A).dot(ab) / L2; t.pl.medios.push(tg); t.t = tg; t.orden = t.pl.medios.slice().sort((x, y) => x - y).indexOf(tg); }
          t.tipo = 'medio'; t.nuevo = true; }
        edicion = { tipo: t.tipo, k: t.k, t: t.t, orden: t.orden, nuevo: t.nuevo, pl: t.pl, inicio: punto(e), A0: t.pl.A.clone(), B0: t.pl.B.clone(), n0: t.pl.normal.clone(), movido: false };
        try { caja.setPointerCapture(e.pointerId); } catch (_) {}
        return;
      }
    }
    if (edicion) { edicion = null; cederVista(); return; } // segundo dedo: deja de editar y mueve la vista
    if (!trazo) {
      e.stopPropagation(); e.preventDefault();
      primero = e; trazo = [punto(e)];
      try { caja.setPointerCapture(e.pointerId); } catch (_) {}
      return;
    }
    // Segundo dedo: se cancela el trazo y la vista recibe los dos dedos.
    cederVista();
  }, { capture: true });
  caja.addEventListener('pointermove', e => {
    if (pintando === e.pointerId) { e.stopPropagation(); pintarZona(e); return; }
    if (modo === 'libre' && pincelZona && e.pointerType !== 'touch' && e.target === lienzo && !e.buttons && pintando == null) sombraPincel(e);
    if (edicion && e.pointerId === primero.pointerId) { e.stopPropagation(); moverEdicion(punto(e)); return; }
    if (!modo || pasar || !trazo || e.pointerId !== primero.pointerId) return;
    const p = punto(e);
    // Bisturí libre: un dedo nunca mueve la cámara (para girar o acercar se usan dos dedos o el botón derecho).
    // Si el dedo se arrastra, al soltar no se pone punto.
    if (modo === 'libre') { e.stopPropagation(); if (Math.hypot(p.x - trazo[0].x, p.y - trazo[0].y) > 12) trazo.arrastrado = true; return; }
    e.stopPropagation();
    trazo.push(p);
    dibujarTrazo([trazo[0], trazo[trazo.length - 1]], false);
  }, { capture: true });
  const fin = e => {
    activos.delete(e.pointerId);
    if (pintando === e.pointerId) { pintando = null; e.stopPropagation(); try { caja.releasePointerCapture(e.pointerId); } catch (_) {} if (e.pointerType === 'touch') quitarSombra(900); return; }
    if (pasar) { if (!activos.size) pasar = false; return; }
    if (edicion && e.pointerId === primero.pointerId) {
      e.stopPropagation(); const ed = edicion; edicion = null;
      if (ed.tipo === 'medio') {
        if (!ed.pl.quiebre) ctx.status(ed.nuevo ? 'Punto añadido en la raya. Sácalo de la raya para doblar el corte (cortará como el Bisturí cuña).' : 'El punto sigue sobre la raya: el corte sigue siendo plano.');
        else if (!ed.movido) ctx.status('Corte doblado: mueve los puntos para ajustar la forma.');
        actualizarBarraEdicion(); dibujarPuntas(); return;
      }
      if (ed.movido) { ctx.status(ed.tipo === 'anillo' ? 'Corte movido. Suéltalo donde quieras cortar.' : 'Corte inclinado.'); actualizarBarraEdicion(); }
      else ctx.status(`Corte ${planos.indexOf(ed.pl) + 1} elegido: arrastra el anillo para moverlo o los puntos naranjas para inclinarlo.`);
      return;
    }
    if (!modo || !trazo || e.pointerId !== primero.pointerId) return;
    e.stopPropagation();
    const pts = trazo; trazo = null;
    if (e.type === 'pointercancel') { if (modo === 'plano') limpiarCapa(); return; }
    const a = pts[0], b = pts[pts.length - 1];
    if (modo === 'plano') { limpiarCapa(); if (Math.hypot(b.x - a.x, b.y - a.y) < 12) { if (elegido) elegir(null); return; } crearPlano(a, b); }
    else if (!pts.arrastrado) tocarNodo(a);
  };
  caja.addEventListener('pointerup', fin, { capture: true });
  let toqueVista = null;
  caja.addEventListener('pointerup', e => {
    if (!toqueVista) return; const t = toqueVista; toqueVista = null;
    if (modo === 'plano' && ctx.enVista && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 6) { ctx.cerrarVista(false); ctx.status('Modelo armado: dibuja la siguiente línea. La vista previa vuelve sola al crear el plano.'); }
  }, { capture: true });
  caja.addEventListener('pointercancel', fin, { capture: true });
  lienzo.addEventListener('pointerleave', () => quitarSombra());

  // ---------- barras sobre la vista (en lugar del panel lateral) ----------
  // Abajo: los botones de la herramienta activa. Arriba (bisturí libre): profundidad y holgura.
  const barra = (clase, nodosB) => { const d = document.createElement('div'); d.className = 'bisturi-barra ' + clase; d.hidden = true; for (const n of nodosB) if (n) d.append(n); caja.append(d); ['pointerdown', 'pointerup', 'pointermove'].forEach(t => d.addEventListener(t, e => e.stopPropagation())); return d; };
  const barraPlano = barra('abajo', [$('bisturiPlanoInfo'), $('bisturiCortar'), $('bisturiBorrar'), crearBotonNavegar()]);
  $('bisturiCerrar').textContent = 'Cerrar contorno';
  const barraLibre = barra('abajo', [$('bisturiLibreInfo'), $('bisturiCerrar'), $('bisturiQuitarPunto'), $('bisturiBorrarPuntos'), bAnadir, bQuitar, bBorrarZona, bCortarZona, bMas, crearBotonNavegar()]);
  const barraMedidas = barra('arriba', [$('bisturiProfundidad')?.closest('label'), $('bisturiHolgura')?.closest('label')]);
  [...barraPlano.querySelectorAll('button'), ...barraLibre.querySelectorAll('button')].forEach(b => b.classList.remove('full'));
  const barraLibreQ = () => barraLibre;

  // ---------- activar / desactivar ----------
  function activar(m) {
    if (modo === m) return;
    if (modo === 'plano' && m !== 'plano') borrarPlanos();
    if (modo === 'libre' && m !== 'libre') { nodos.length = 0; quitarDeteccion(); borrarZona(); ctx.soltarVista(vistaLibre); }
    modo = m; trazo = null; limpiarCapa();
    if (m === 'plano') ctx.registrarVista(vista); else ctx.soltarVista(vista);
    chip.hidden = !m;
    barraPlano.hidden = m !== 'plano'; barraLibreQ().hidden = barraMedidas.hidden = m !== 'libre'; edicion = null; actualizarBarraEdicion();
    chip.textContent = m === 'plano' ? '✕ Salir del bisturí' : '✕ Salir del bisturí libre';
    lienzo.style.cursor = m ? 'crosshair' : ''; fijarNavegar(false);
    if (!m) limpiarCapa();
    if (m === 'plano') { infoPlanos(); ctx.status('Bisturí: dibuja una línea cruzando la figura para crear un plano de corte.'); }
    if (m === 'libre') { ctx.registrarVista(vistaLibre); infoNodos(); ctx.status('Bisturí libre: toca alrededor de la zona para poner puntos y cierra tocando el primero.'); if (!zonaDesdePincel()) actualizarBarraLibre(); }
  }
  window.addEventListener('cajon-abierto', e => activar(e.detail === 'bisturi' ? 'plano' : e.detail === 'bisturiLibre' ? 'libre' : null));
  for (const id of ['vSeleccionar', 'vMover', 'vRotar', 'vEscalar', 'vCortePlano']) $(id)?.addEventListener('click', () => { if (modo) salir(); });
  infoPlanos();
}
