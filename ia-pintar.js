// Ayudas con IA (opcionales) para la Separación inteligente.
// «Pincel inteligente (SAM)»: SlimSAM (Apache-2.0) en el navegador, con transformers.js. Un toque sobre el modelo pinta
// con el color activo la región que la IA ve en la vista actual (render de «ID de cara»). La IA propone tres tamaños
// (chica, mediana, grande) y «sam-malla.js» lleva el borde al surco. Nada se sube a ningún sitio; el modelo se descarga
// la primera vez que se pulsa el botón. Si este archivo no carga, la Separación inteligente funciona igual que siempre.
import { ajustarSeleccion } from './sam-malla.js?v=20261229a';

// Versiones fijas. Se prueba la primera; si no carga, la siguiente.
const URLS_TJS = [
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm',
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2',
  'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.0'
];
const SAM_ID = 'Xenova/slimsam-77-uniform';

export function explicarError(err) {
  const t = String(err?.message || err || '');
  if (/failed to fetch|networkerror|load failed|could not (resolve|connect)|connection|timeout|descargar/i.test(t)) return 'no se pudo descargar la IA (sin internet o red bloqueada). ' + t;
  return 'falló: ' + (t || 'error desconocido.');
}

async function importarPrimero(urls) {
  let ult = null;
  for (const u of urls) { try { return await import(/* @vite-ignore */ u); } catch (e) { ult = e; console.warn('No cargó', u, e); } }
  throw new Error('no se pudo descargar la librería (' + (ult?.message || 'sin red') + ')');
}
const pausa = () => new Promise(r => setTimeout(r, 0));
function estilos() {
  if (document.getElementById('si-ia-estilos')) return;
  const s = document.createElement('style'); s.id = 'si-ia-estilos';
  s.textContent = `.si-ia-cuerpo{display:grid;gap:8px;margin-top:6px}.si-ia-nota{margin:0;font-size:13px;line-height:1.45;opacity:.9;white-space:normal}
.si-sam{align-items:center;gap:6px;padding:4px 0}.si-sam[hidden]{display:none}.si-sam-grupo{display:inline-flex;border-radius:10px;overflow:hidden;border:1px solid #2f6db3}
.si-barra .si-sam-grupo button{border:0;border-radius:0;min-height:36px;padding:7px 9px;background:#0f2a54;color:#eaf4ff}.si-barra .si-sam-grupo button+button{border-left:1px solid #2f6db3}
.si-barra .si-sam-grupo button.activo{background:#1f7ae0;outline:0;box-shadow:none}.si-barra .si-sam-grupo button:disabled{opacity:.45}
.si-barra .si-sam-fin{min-height:36px;padding:7px 11px}.si-sam-dice{flex:1 1 150px;min-width:0;font-size:12px;line-height:1.3;color:#cfe4ff}
@container vista (max-width:560px){.si-sam{gap:5px;padding:2px 0}.si-barra .si-sam-grupo button{padding:7px 6px;font-size:12px;min-height:38px}.si-barra .si-sam-fin{padding:7px 9px;min-height:38px}.si-sam-dice{flex:1 1 200px}.si-barra .si-sam-fin{order:1;padding:4px 10px;min-height:34px}
.si-barra.si-con-sam .si-piezas{flex-wrap:nowrap;overflow:auto hidden}.si-barra.si-con-sam .si-chip{flex:none}}
@media (max-width:600px) and (max-height:700px){.si-barra.si-con-sam .si-arriba{display:none}}`;
  document.head.append(s);
}

export function montarAyudasIA(o) {
  const { THREE, renderer, camera, status, ctx, barra, panel, cerrarPanel, lienzo, caja, getEstado, pintarCaras, apagarPincel, plieguesDe } = o;
  estilos();
  const fila = document.createElement('div'); fila.className = 'si-ia';
  fila.innerHTML = `<div class="si-ia-cuerpo">
    <div class="si-fila"><button type="button" class="si-ia-sam secondary" title="Toca una zona del modelo y se pinta con el color elegido toda la región que la IA ve (todo en tu equipo)">Pincel inteligente (SAM)</button></div>
    <p class="si-ia-nota">Funciona en tu equipo y no sube nada; la primera vez descarga la IA (~15-40 MB). Elige un color, enciende el pincel y toca una zona del modelo.</p>
    <p class="si-ia-nota"><b>Añadir</b> pinta la zona que tocas. <b>Quitar</b> saca lo que sobró. <b>Chica, Mediana y Grande</b> cambian el tamaño de la última zona. «Deshacer» vuelve atrás.</p>
  </div>`;
  panel.append(fila);
  fila.addEventListener('keydown', e => e.stopPropagation());
  const q = s => fila.querySelector(s);
  const bS = q('.si-ia-sam');
  try { localStorage.removeItem('bisturi.hfToken'); } catch { /* sin almacenamiento */ } // de una ayuda que ya no existe

  // ---------- controles, junto a los colores: se ven solo con el pincel encendido ----------
  const mando = document.createElement('div'); mando.className = 'si-fila si-sam'; mando.hidden = true; mando.setAttribute('role', 'group'); mando.setAttribute('aria-label', 'Pincel inteligente');
  mando.innerHTML = `<span class="si-sam-grupo"><button type="button" data-modo="si">Añadir</button><button type="button" data-modo="no">Quitar</button></span>
    <span class="si-sam-grupo"><button type="button" data-tam="0">Chica</button><button type="button" data-tam="1">Mediana</button><button type="button" data-tam="2">Grande</button></span>
    <button type="button" class="secondary si-sam-fin" aria-label="Apagar el pincel inteligente">✕</button><span class="si-sam-dice" aria-live="polite"></span>`;
  barra.querySelector('.si-arriba').after(mando);
  let quitando = false;
  const dice = t => { mando.querySelector('.si-sam-dice').textContent = t; };
  const avisar = t => { dice(t); status('Pincel inteligente: ' + t.charAt(0).toLowerCase() + t.slice(1)); };
  function pintarMando() {
    mando.hidden = !sam.activo; barra.classList.toggle('si-con-sam', sam.activo); const u = ultimoValido();
    for (const b of mando.querySelectorAll('[data-modo]')) { const si = (b.dataset.modo === 'no') === quitando; b.classList.toggle('activo', si); b.setAttribute('aria-pressed', si); }
    for (const b of mando.querySelectorAll('[data-tam]')) { const k = +b.dataset.tam, si = !!u && u.k === k; b.disabled = !u || k >= u.mascaras.length; b.classList.toggle('activo', si); b.setAttribute('aria-pressed', si); }
  }
  // La última zona se puede afinar mientras no cambie nada más (otro color, otra pintura, «Deshacer»…).
  const ultimoValido = () => { const u = sam.ultimo, est = getEstado(); return u && est && u.est === est && u.version === est.version && u.L === est.activa ? u : null; };
  for (const b of mando.querySelectorAll('[data-modo]')) b.onclick = () => { quitando = b.dataset.modo === 'no'; pintarMando(); dice(quitando ? 'Toca lo que sobra.' : 'Toca la zona que quieres pintar.'); };
  for (const b of mando.querySelectorAll('[data-tam]')) b.onclick = () => { const u = ultimoValido(); if (!u || sam.ocupado) return; try { aplicar(u, +b.dataset.tam); } catch (err) { console.warn('SAM:', err); avisar(explicarError(err)); } };
  mando.querySelector('.si-sam-fin').onclick = () => desactivarSAM('Pincel inteligente apagado.');

  // ---------- Pincel inteligente (SAM) ----------
  const sam = { activo: false, cargando: null, T: null, modelo: null, proc: null, disp: null, vista: null, ocupado: false, ultimo: null, aux: null };
  function desactivarSAM(msg) {
    if (!sam.activo) return;
    sam.activo = false; sam.ultimo = null; bS.classList.remove('activo'); lienzo.style.cursor = ''; pintarMando();
    if (msg) status(msg);
  }
  async function cargarSAM() {
    if (sam.modelo) return;
    if (sam.cargando) return sam.cargando;
    sam.cargando = (async () => {
      let webgpu = false;
      try { webgpu = !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch { webgpu = false; }
      const mb = webgpu ? '~40' : '~15';
      avisar(`Cargando la IA (${mb} MB, solo la primera vez)…`);
      const T = await importarPrimero(URLS_TJS);
      try { T.env.allowLocalModels = false; } catch { /* nada */ }
      const SamModel = T.SamModel || T.AutoModel;
      if (!SamModel || !T.AutoProcessor || !T.RawImage || !T.Tensor) throw new Error('transformers.js no trae SamModel/AutoProcessor/RawImage');
      const archivos = new Map();
      const progreso = p => {
        if (p?.status !== 'progress' || !p.file) return;
        archivos.set(p.file, [p.loaded || 0, p.total || 0]);
        let a = 0, t = 0; for (const [x, y] of archivos.values()) { a += x; t += y; }
        avisar(`Cargando la IA: ${(a / 1048576).toFixed(1)}${t ? ' de ' + (t / 1048576).toFixed(1) : ''} MB…`);
      };
      const intentos = webgpu ? [{ device: 'webgpu', dtype: 'fp16' }, { device: 'webgpu', dtype: 'fp32' }, { device: 'wasm', dtype: 'q8' }] : [{ device: 'wasm', dtype: 'q8' }, { device: 'wasm', dtype: 'fp32' }];
      let ult = null;
      for (const op of intentos) {
        try { sam.modelo = await SamModel.from_pretrained(SAM_ID, { ...op, progress_callback: progreso }); sam.disp = op.device; break; }
        catch (e) { ult = e; console.warn('SAM no cargó con', op, e); }
      }
      if (!sam.modelo) throw new Error('no se pudo cargar el modelo SAM (' + (ult?.message || '') + ')');
      sam.proc = await T.AutoProcessor.from_pretrained(SAM_ID);
      sam.T = T;
    })();
    try { await sam.cargando; } finally { sam.cargando = null; }
  }
  bS.onclick = async () => {
    if (sam.activo) return desactivarSAM('Pincel inteligente apagado.');
    const est = getEstado(); if (!est) return status('Abre primero la Separación inteligente.');
    if (est.cortando) return status('Sal de «Cortar» para usar el pincel inteligente.');
    apagarPincel?.(); if (ctx.enVista) ctx.cerrarVista?.(false);
    sam.activo = true; cerrarPanel?.(); quitando = false; bS.classList.add('activo'); lienzo.style.cursor = 'crosshair'; pintarMando();
    try {
      await cargarSAM();
      if (!sam.activo) return;
      avisar(est.activa != null && est.activa >= 0 ? 'Listo: toca la zona que quieres pintar.' : 'Elige un color (o «+ Nueva pieza») y toca una zona del modelo.');
    } catch (err) {
      console.warn('SAM:', err); desactivarSAM();
      status('Pincel inteligente: ' + explicarError(err));
    }
  };
  // Al cerrar la Separación inteligente (la barra se oculta) el pincel inteligente se apaga.
  new MutationObserver(() => { if (barra.hidden) desactivarSAM(); }).observe(barra, { attributes: true, attributeFilter: ['hidden'] });
  // Al tocar un color o usar otra herramienta, los controles se ponen al día; las demás herramientas lo apagan.
  barra.addEventListener('click', () => { if (sam.activo) setTimeout(pintarMando, 0); });
  barra.addEventListener('click', e => { if (sam.activo && e.target.closest?.('.si-agregar,.si-quitar,.si-cortar,.si-raya,.si-unir,.si-cancelar,.si-separar')) desactivarSAM(); }, true);

  // Render auxiliar: normales (imagen para SAM) e ID de cara (cara+1 en RGB, sin suavizado), misma cámara.
  const matNormal = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
  const matID = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 fid; varying vec3 vF; void main(){ vF = fid; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vF; void main(){ gl_FragColor = vec4(vF, 1.0); }'
  });
  matID.toneMapped = false;
  function auxDe(vista) {
    const gv = vista.geometry;
    if (sam.aux?.gv !== gv) {
      sam.aux?.g.dispose(); // (la geometría vieja ya no se usa: la de la vista anterior se desechó al salir)
      const nf = gv.getAttribute('position').count / 3, a = new Uint8Array(nf * 9);
      for (let f = 0; f < nf; f++) { const v = f + 1, r = v & 255, g = (v >> 8) & 255, b = (v >> 16) & 255; for (let k = 0; k < 3; k++) { a[9 * f + 3 * k] = r; a[9 * f + 3 * k + 1] = g; a[9 * f + 3 * k + 2] = b; } }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', gv.getAttribute('position')); g.setAttribute('normal', gv.getAttribute('normal')); g.setAttribute('fid', new THREE.BufferAttribute(a, 3, true));
      const malla = new THREE.Mesh(g, matNormal); malla.matrixAutoUpdate = false; malla.frustumCulled = false;
      const escena = new THREE.Scene(); escena.add(malla);
      sam.aux = { gv, g, malla, escena };
    }
    const ax = sam.aux;
    if (ax.g.index !== gv.index) ax.g.setIndex(gv.index); // las piezas ocultas con el ojo no están en el índice
    vista.updateMatrixWorld(true); ax.malla.matrix.copy(vista.matrixWorld); ax.malla.matrixWorld.copy(vista.matrixWorld);
    return ax;
  }
  function renderAux(ax, mat, W, H) {
    const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true, samples: 0, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    const prevRT = renderer.getRenderTarget(), prevC = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha(), prevAuto = renderer.autoClear;
    const buf = new Uint8Array(W * H * 4);
    try {
      ax.malla.material = mat;
      renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.autoClear = true;
      renderer.clear(true, true, true); renderer.render(ax.escena, camera);
      renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf);
    } finally {
      renderer.setRenderTarget(prevRT); renderer.setClearColor(prevC, prevA); renderer.autoClear = prevAuto; rt.dispose();
      window.bisturiRedibujar?.();
    }
    return buf; // filas de abajo arriba
  }
  function claveVista(est, W, H) {
    camera.updateMatrixWorld(); const r = x => Math.round(x * 1e5);
    return [W, H, ...camera.matrixWorld.elements.map(r), ...camera.projectionMatrix.elements.map(r), [...est.ocultas].sort().join('.')].join(',');
  }
  async function prepararVista(est) {
    const rc = lienzo.getBoundingClientRect(), esc = Math.min(1, 1024 / Math.max(rc.width, rc.height, 1));
    const W = Math.max(16, Math.round(rc.width * esc)), H = Math.max(16, Math.round(rc.height * esc)), clave = claveVista(est, W, H);
    if (sam.vista && sam.vista.est === est && sam.vista.vistaObj === est.vista && sam.vista.clave === clave) return sam.vista;
    avisar('Mirando la figura desde aquí…'); await pausa();
    const ax = auxDe(est.vista);
    const nb = renderAux(ax, matNormal, W, H), ib = renderAux(ax, matID, W, H);
    const rgb = new Uint8ClampedArray(W * H * 3), ids = new Int32Array(W * H);
    for (let y = 0; y < H; y++) { const fy = H - 1 - y; for (let x = 0; x < W; x++) { const s = 4 * (fy * W + x), d = y * W + x; rgb[3 * d] = nb[s]; rgb[3 * d + 1] = nb[s + 1]; rgb[3 * d + 2] = nb[s + 2]; ids[d] = ib[s] | (ib[s + 1] << 8) | (ib[s + 2] << 16); } }
    const img = new sam.T.RawImage(rgb, W, H, 3);
    const entradas = await sam.proc(img);
    const emb = await sam.modelo.get_image_embeddings(entradas);
    sam.vista = { est, vistaObj: est.vista, clave, W, H, ids, emb, original: entradas.original_sizes, reshaped: entradas.reshaped_input_sizes };
    return sam.vista;
  }
  async function decodificar(v, puntos) {
    const T = sam.T, rs = v.reshaped[0], rh = Number(rs[0]), rw = Number(rs[1]);
    const pts = new Float32Array(puntos.length * 2); puntos.forEach((p, i) => { pts[2 * i] = p.u * rw; pts[2 * i + 1] = p.w * rh; });
    const input_points = new T.Tensor('float32', pts, [1, 1, puntos.length, 2]);
    const input_labels = new T.Tensor('int64', BigInt64Array.from(puntos.map(p => BigInt(p.label))), [1, 1, puntos.length]);
    const out = await sam.modelo({ ...v.emb, input_points, input_labels });
    const masks = await sam.proc.post_process_masks(out.pred_masks, v.original, v.reshaped);
    const m = masks[0], dims = m.dims, Hm = dims[dims.length - 2], Wm = dims[dims.length - 1], nM = m.data.length / (Hm * Wm);
    // las máscaras, de la más chica a la más grande; «mejor»: la que la IA ve más segura
    const sc = out.iou_scores?.data || [], L = [];
    for (let k = 0; k < nM; k++) { const d = m.data.subarray(k * Hm * Wm, (k + 1) * Hm * Wm); let n = 0; for (let i = 0; i < d.length; i++) if (d[i]) n++; if (n) L.push({ datos: d, W: Wm, H: Hm, n, sc: Number(sc[k] ?? 0) }); }
    L.sort((a, b) => a.n - b.n); let mejor = 0; L.forEach((x, i) => { if (x.sc > L[mejor].sc) mejor = i; });
    return { mascaras: L, mejor };
  }
  const enMascara = (v, mk, x, y) => !!mk.datos[Math.min(mk.H - 1, Math.floor(y * mk.H / v.H)) * mk.W + Math.min(mk.W - 1, Math.floor(x * mk.W / v.W))];
  // Caras de una máscara: por cada cara visible, mayoría de sus píxeles; después, el borde al surco.
  function carasDe(u, k) {
    const { v, est } = u, nf = est.etiquetas.length, mk = u.mascaras[k], si = new Uint16Array(nf), tot = new Uint16Array(nf), vistas = new Uint8Array(nf);
    for (let y = 0; y < v.H; y++) for (let x = 0; x < v.W; x++) { const f = v.ids[y * v.W + x] - 1; if (f < 0 || f >= nf) continue; vistas[f] = 1; if (tot[f] < 65535) { tot[f]++; if (enMascara(v, mk, x, y)) si[f]++; } }
    const dentro = []; for (let f = 0; f < nf; f++) if (si[f] && 2 * si[f] >= tot[f]) dentro.push(f);
    let vetadas = null; if (est.ocultas.size) { vetadas = new Uint8Array(nf); for (let f = 0; f < nf; f++) if (est.ocultas.has(est.etiquetas[f])) vetadas[f] = 1; }
    const cara = p => v.ids[Math.min(v.H - 1, Math.floor(p.w * v.H)) * v.W + Math.min(v.W - 1, Math.floor(p.u * v.W))] - 1;
    const pl = plieguesDe(est);
    return ajustarSeleccion({ m: est.m, gem: est.topo.gemela, area: pl.area, h: pl.h, dentro, vistas, vetadas, si: u.puntos.filter(p => p.label).map(cara).filter(f => f >= 0), no: u.puntos.filter(p => !p.label).map(cara).filter(f => f >= 0) });
  }
  const NOMBRE = ['Chica', 'Mediana', 'Grande'];
  // Pinta la zona de tamaño k. Lo que pintó antes esta misma zona vuelve a su color en el mismo paso (un solo «Deshacer»).
  function aplicar(u, k) {
    const { est, L } = u, caras = u.guardadas[k] ||= carasDe(u, k), antes = u.antes || new Map(), nuevo = new Map(antes), pinta = new Map(antes);
    for (const f of caras) { if (!antes.has(f)) nuevo.set(f, est.etiquetas[f]); pinta.set(f, L); }
    const cambio = pintarCaras([...pinta.keys()], null, [...pinta.values()]);
    u.k = k; u.antes = nuevo; for (const f of [...nuevo.keys()]) if (pinta.get(f) !== L) nuevo.delete(f);
    u.version = est.version; sam.ultimo = u; pintarMando();
    avisar(!caras.length ? 'No se encontró una zona ahí. Prueba otro tamaño u otro punto.' : cambio.length ? `${u.mascaras.length > 1 ? NOMBRE[k] + ': pintada' : 'Pintada'} en «Objeto ${L + 1}». Cambia el tamaño, o toca otra zona.` : 'Esa zona ya era de este color.');
  }
  let abajo = null;
  caja.addEventListener('pointerdown', e => { abajo = sam.activo && e.target === lienzo && e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, quita: quitando || e.shiftKey } : null; });
  caja.addEventListener('pointerup', e => {
    const d = abajo; abajo = null;
    if (!sam.activo || !d || d.id !== e.pointerId || e.timeStamp - d.t > 450 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
    clicSAM(e, d.quita);
  });
  async function clicSAM(e, negativo) {
    const est = getEstado();
    if (!est) return desactivarSAM();
    if (est.herr) return desactivarSAM('Pincel inteligente apagado (estás usando «Agregar»/«Quitar»).');
    if (est.cortando || ctx.enVista) return avisar('Cierra la vista previa o sal de «Cortar» y vuelve a tocar.');
    if (sam.ocupado || sam.cargando) return dice('Espera, todavía está trabajando…');
    const L = est.activa;
    if (L == null || L < 0) return avisar('Elige primero un color (o «+ Nueva pieza»).');
    sam.ocupado = true;
    try {
      await cargarSAM(); if (!sam.activo || getEstado() !== est) return;
      const rc = lienzo.getBoundingClientRect(), u = (e.clientX - rc.left) / rc.width, w = (e.clientY - rc.top) / rc.height;
      if (!(u >= 0 && u <= 1 && w >= 0 && w <= 1)) return;
      const v = await prepararVista(est); if (getEstado() !== est || !sam.activo) return;
      const px = Math.min(v.W - 1, Math.floor(u * v.W)), py = Math.min(v.H - 1, Math.floor(w * v.H));
      const cara = v.ids[py * v.W + px] - 1; if (cara < 0) return avisar('Toca sobre la figura.');
      const ul = ultimoValido(), sigue = negativo && ul && ul.v === v && ul.antes?.has(cara);
      if (negativo && !sigue) {
        // quitar algo que no es de la última zona: la región tocada vuelve a «Objeto 1», como el pincel «Quitar»
        if (L === 0) return avisar('«Objeto 1» es el de base. Para quitarle algo, elige otro color y usa «Añadir».');
        if (est.etiquetas[cara] !== L) return avisar(`Eso no es de «Objeto ${L + 1}». Toca una parte de su color.`);
      }
      avisar('Buscando la zona…'); await pausa();
      const puntos = sigue ? [...ul.puntos, { u, w, label: 0 }] : [{ u, w, label: 1 }];
      const r = await decodificar(v, puntos); if (getEstado() !== est || !sam.activo) return;
      if (!r.mascaras.length) return avisar('No se encontró una zona ahí. Prueba otro punto.');
      const z = { est, v, L, puntos, mascaras: r.mascaras, guardadas: [], antes: null, k: r.mejor };
      if (sigue) { if (est.version !== ul.version) return; z.antes = ul.antes; aplicar(z, Math.min(ul.k, r.mascaras.length - 1)); avisar('Quitado lo que sobraba. Puedes tocar más.'); }
      else if (negativo) {
        const caras = carasDe(z, r.mejor).filter(f => est.etiquetas[f] === L); pintarCaras(caras, 0); sam.ultimo = null; pintarMando();
        avisar(caras.length ? `Quitada de «Objeto ${L + 1}»: volvió a «Objeto 1».` : 'No se encontró una zona ahí. Prueba otro punto.');
      } else aplicar(z, r.mejor);
    } catch (err) {
      console.warn('SAM:', err); avisar(explicarError(err));
    } finally { sam.ocupado = false; }
  }

  return {
    // La separación no toma el clic como «elegir color» mientras el pincel inteligente está activo.
    capturaClics: () => sam.activo,
    desactivar: () => desactivarSAM()
  };
}
