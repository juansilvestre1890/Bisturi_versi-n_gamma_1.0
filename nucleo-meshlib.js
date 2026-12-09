// MeshLib (https://meshlib.io): aquí solo se usa su corte por proyección, que parte los triángulos de la
// superficie exactamente por una curva (una línea dibujada en un plano y «proyectada» sobre el modelo).
// Se carga solo cuando hace falta (pesa unos 11 MB). Si algo falla, el módulo se descarta y se vuelve a
// cargar limpio la próxima vez (después de un error su memoria puede quedar dañada).
let promesa = null;

export function cargarMeshLib() {
  if (!promesa) promesa = import('./meshlib.mjs?v=1').then(m => m.default(globalThis.__meshlibOpts || {})).catch(e => { promesa = null; throw e; });
  return promesa;
}

// pos, tri: la malla. contornos: [Float32Array xyz…] (cerrados: el último punto igual al primero).
// dir: dirección de la proyección. Devuelve { pos, tri, nvViejos, nfViejos }: los vértices y caras de antes
// conservan su número; las caras borradas (partidas) salen como [-1,-1,-1] y las nuevas van al final.
export async function cortarPorProyeccion(pos, tri, contornos, dir) {
  const ML = await cargarMeshLib();
  let mesh = null, st = null;
  try {
    mesh = ML.Mesh.fromTriangles(ML.VertCoords.fromArray(Float32Array.from(pos)), ML.Triangulation.fromArray(Int32Array.from(tri)));
    st = new ML.CutByProjectionSettings(); st.direction = { x: dir[0], y: dir[1], z: dir[2] };
    ML.cutMeshByProjection(mesh, contornos, st);
    const P = mesh.points.toArray(), T = mesh.topology.getTriangulation().toArray();
    return { pos: Float32Array.from(P), tri: Int32Array.from(T, x => x === 4294967295 ? -1 : x), nvViejos: pos.length / 3, nfViejos: tri.length / 3 };
  } catch (e) {
    promesa = null; // se recarga limpio la próxima vez
    throw e;
  } finally {
    try { st?.delete?.(); } catch (e) { }
    try { mesh?.delete?.(); } catch (e) { }
  }
}
