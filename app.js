import earcut from './earcut.js';
import {loadRaycastAcceleration,accelerateSurfaceMeshes} from './raycast-acceleration.js?v=20261205b';
import {createSurfaceSelector} from './selection-client.js';
import {setupCurvedPanel} from './curved-ui.js';
import {setupNucleoPanel} from './nucleo-ui.js';
import {sampleMushroom,guijarro,apoyarSopa,sampleSnowman,sampleCactus,sampleRocket} from './ejemplos-v2f.js?v=20261122c';
import {organicSelectionRepairCandidates} from './organic-label-repair.js';
import {refineOrganicBoundaryLocal} from './organic-local-refine.js';
import {refineOrganicBoundary} from './organic-graph-refine.js';
import {extractOrganicPieceGeometry} from './organic-piece-extract.js';
import {growToRidge} from './organic-ridge-grow.js';
import {adjustSurfaceBoundary} from './surface-boundary-edit.js';
import {selectionBoundary} from './selection-boundary.js';
import {requireSingleSolid} from './solid-connectivity.js';
import {inspectOrganicSeam} from './organic-seam.js';
import {selectedSurfaceIslands} from './surface-islands.js';
import {islandContainingFace} from './surface-island-anchor.js';
import {surfacePreviewCounts} from './surface-preview.js';
import {validateAlignmentPinSpec} from './alignment-pin.js';
import {validateDovetailSpec,assertDovetailVolumeChange} from './dovetail-connector.js';
import {dovetailGeometry,cylindricalGeometry} from './connector-geometry.js';
import {aplicarEncastreExacto,prismaSuelto,colaDeMilano} from './encastre-exacto.js?v=20261205g';
import {encastresEnCorte,diagnostico as diagEncastre} from './nucleo-encastres.js?v=20261205h';
import {dovetailOutline} from './dovetail-connector.js';
import {assertRectangularVolumeChange} from './rectangular-connector.js?v=20261204c';
import {recoverBedLayout,assertBedLayoutRoundTrip} from './bed-project-roundtrip.js';
import {bedViewTransition,captureBedPlacementState} from './bed-view-switch.js';
import {sliceMeshByWorldPlane} from './plane-cut.js?v=20261204c';
import {setupCortePlano} from './corte-plano.js?v=20261204a';
import {setupSeparacionInteligente,clavesTextura,hornearTextura} from './separacion-inteligente.js?v=20261229c';
import {setupBisturiMagnetico} from './bisturi-magnetico.js?v=20261229c';
import {setupBisturiCurvo,setupBisturiCuna} from './bisturi-curvo.js?v=20261204a';
import {setupBisturi} from './bisturi-herramientas.js?v=20261204a';
import {repararUnionesT} from './mesh-tjunction.js?v=20261108o';
import {cruzaCuadrado,pegarFuera} from './plano-finito.js?v=20261108p';
import {detectarZona} from './bisturi-auto.js?v=20261108o';
import {orientar as orientarNucleo,soldar as soldarNucleo} from './nucleo-malla.js?v=2.12';
import {cortarPorSeleccion} from './nucleo-corte.js?v=2.10';
import {buildSelectionCaps,appendCap} from './surface-cap.js';
import {analyzeMeshGeometry} from './mesh-quality.js';
import {verifyOperationInput} from './operation-preflight.js';
import {assertCutVolumeConservation,signedMeshVolume} from './volume-integrity.js';
import {assertConnectorBooleanVolumeChanges} from './connector-volume-integrity.js?v=20261204c';
import {assertCutHalfspaces} from './cut-result-integrity.js';
import {assertMatchingCutSeams} from './cut-seam-integrity.js';
import {inspectConnectorSpec, assertConnectorDepthFits, assertRadialWallSamples, assertConnectorPostBooleanMeasurements} from './connector-validation.js?v=20261204c';
import {classifyImportedMesh} from './import-diagnostics.js';
import {buildGeneralReport} from './general-report.js?v=20261204c';
import {chooseModelBundle,resourceName} from './model-bundle.js';
import {prepareSmallHoleRepair} from './mesh-repair.js';
import {repararMalla} from './reparar-malla.js?v=20261207a';
import {repararGeometria} from './reparar-rapido.js?v=20261229b';
import {transferBetweenBeds,restoreDragPlacement,validateUniqueBedAssignments,validateFullBedBounds} from './bed-view-integrity.js';
import {planAutomaticBedLayout} from './bed-auto-layout.js';
import {convexHull,convexFootprintsOverlap,convexFootprintsDistance,rectangleFootprintDistance} from './bed-footprint.js';
import {inspectBedExportClearance,projectedSTLFootprint} from './bed-export-integrity.js';
import {inspectBinarySTL,inspectBinarySTLTopology} from './stl-validation.js';
import {convertSTLToSlicerZUp} from './stl-slicer-orientation.js';
import {assertCombinedBedSTLIntegrity} from './bed-combined-integrity.js';
import {summarizeRecoveredExport} from './recovered-export-audit.js';
import {inspectExpectedVertexMoments,assertSTLTransformIntegrity} from './export-geometry-integrity.js';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/+esm';
import {OrbitControls} from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/controls/OrbitControls.js/+esm';
import {TransformControls} from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/controls/TransformControls.js/+esm';
import {STLLoader} from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/STLLoader.js/+esm';
import {OBJLoader} from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/OBJLoader.js/+esm';
import {MTLLoader} from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/MTLLoader.js/+esm';
import {GLTFLoader} from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/GLTFLoader.js/+esm';
import {FBXLoader} from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/FBXLoader.js/+esm';
import {ThreeMFLoader} from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/loaders/3MFLoader.js/+esm';
import {zipComprimido} from './nucleo-exportar.js?v=20261128d';
import {STLExporter} from 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/jsm/exporters/STLExporter.js/+esm';
const $=id=>document.getElementById(id),viewport=$('viewport');
let csgPromise=null;
let csgConManifold=null;
async function loadCSG(){
  const button=$('pegApplyBtn');button.disabled=true;
  try{
    if(!csgPromise)csgPromise=import('three-bvh-csg').catch(()=>import('https://cdn.jsdelivr.net/npm/three-bvh-csg@0.0.17/+esm')).catch(error=>{csgPromise=null;throw error});
    const module=await csgPromise;
    if(!module.Brush||!module.Evaluator||module.ADDITION===undefined||module.SUBTRACTION===undefined)throw Error('Módulo CSG incompleto.');
    // Manifold: las operaciones entre sólidos van con Manifold (rápido y deja la malla cerrada); si no se
    // puede (malla abierta, o no se pudo cargar), con el motor de siempre.
    if(!csgConManifold){try{const nm=await import('./nucleo-manifold.js?v=20261208d');await nm.cargarManifold();csgConManifold={...module,Evaluator:nm.evaluadorConManifold(THREE,module)}}catch(e){console.warn('Manifold no disponible:',e);csgConManifold=module}}
    return csgConManifold;
  }catch(error){csgPromise=null;csgConManifold=null;throw Error('No se pudo cargar el motor de encajes. Comprueba la conexión e inténtalo de nuevo.');}
  finally{button.disabled=false;}
}
const scene=new THREE.Scene();scene.background=new THREE.Color('#0a1a2e');
let unirModo=null;const cajasUnir=new THREE.Group();scene.add(cajasUnir);
const camera=new THREE.PerspectiveCamera(45,1,.01,100000);camera.position.set(160,110,190);
let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(error){$('status').textContent='No se pudo iniciar la vista 3D: este navegador no permite WebGL.';viewport.textContent='WebGL no disponible. Prueba un navegador con aceleración gráfica.';throw error;}renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;viewport.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xffffff,0x526c94,2.3));const key=new THREE.DirectionalLight(0xffffff,2.5);key.position.set(100,180,130);scene.add(key);
// Cama de trabajo como en Bambu Studio: placa gris con líneas cada 10 mm (más marcadas cada 50), borde claro,
// origen en la esquina delantera izquierda con los ejes X rojo, Y verde y Z azul, y el número de placa.
// Delante de la cama = +Z de la escena (al exportar, -Y del laminador). Se rehace al cambiar el tamaño de la cama.
const grid=new THREE.Group();grid.name='mesaBambu';scene.add(grid);let mesaTam='';
let mesaOrigen=[-128,128];
function rehacerMesa(ancho=256,fondo=256){
  const clave=ancho+'x'+fondo;if(clave===mesaTam)return;mesaTam=clave;mesaOrigen=[-ancho/2,fondo/2];
  grid.traverse(o=>{o.geometry?.dispose?.();if(o.material){o.material.map?.dispose?.();o.material.dispose?.()}});grid.clear();
  const x0=-ancho/2,x1=ancho/2,z0=-fondo/2,z1=fondo/2;
  const placa=new THREE.Mesh(new THREE.PlaneGeometry(ancho,fondo),new THREE.MeshStandardMaterial({color:0x3b3d42,roughness:.9,metalness:0,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:2}));
  placa.rotation.x=-Math.PI/2;placa.position.y=-.05;placa.raycast=()=>{};grid.add(placa);
  const fino=[],grueso=[];
  for(let x=0;x<=ancho+1e-6;x+=10){const X=x0+x;(Math.round(x)%50===0?grueso:fino).push(X,0,z0,X,0,z1)}
  for(let z=0;z<=fondo+1e-6;z+=10){const Z=z1-z;(Math.round(z)%50===0?grueso:fino).push(x0,0,Z,x1,0,Z)}
  const lineas=(arr,color,op)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));const l=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color,transparent:true,opacity:op}));l.position.y=-.02;l.raycast=()=>{};return l};
  grid.add(lineas(fino,0x6b6e75,.55),lineas(grueso,0x8d9098,.85));
  grid.add(lineas([x0,0,z0,x1,0,z0,x1,0,z0,x1,0,z1,x1,0,z1,x0,0,z1,x0,0,z1,x0,0,z0],0xc9ccd2,1));
  const eje=(dx,dy,dz,color)=>lineas([x0,0,z1,x0+dx,dy,z1+dz],color,1);
  const L=Math.min(40,ancho/5);const ejes=[eje(L,0,0,0xff3b30),eje(0,0,-L,0x34c759),eje(0,L,0,0x2f7cf6)];ejes.forEach(e=>{e.position.y=.02;e.material.depthTest=false;e.renderOrder=2;grid.add(e)});
  const cv=document.createElement('canvas');cv.width=128;cv.height=128;const c=cv.getContext('2d');
  c.fillStyle='#55585f';c.beginPath();c.roundRect?c.roundRect(8,8,112,112,18):c.rect(8,8,112,112);c.fill();c.fillStyle='#e8eaee';c.font='bold 64px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('01',64,68);
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;const t=Math.min(22,ancho/10);
  const num=new THREE.Mesh(new THREE.PlaneGeometry(t,t),new THREE.MeshBasicMaterial({map:tex,transparent:true}));num.rotation.x=-Math.PI/2;num.position.set(x0+t/2+4,-.01,z0+t/2+4);num.raycast=()=>{};grid.add(num);
}
rehacerMesa();
// Al abrir un modelo: se apoya sobre la cama y se centra en ella, sin mover las piezas entre sí.
function apoyarEnCama(object){
  root.updateMatrixWorld(true);const caja=new THREE.Box3().setFromObject(object);if(caja.isEmpty())return;
  const c=caja.getCenter(new THREE.Vector3());object.position.add(new THREE.Vector3(-c.x,-caja.min.y,-c.z));object.updateMatrixWorld(true);
}
const orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.dampingFactor=.08;
// Con dos dedos, el zoom solo se activa al abrir o cerrar los dedos (pellizco claro, >12 % de cambio).
// Si los dedos se mueven juntos, la vista no se acerca ni se aleja por pequeñas variaciones.
(()=>{const dedos=new Map();let d0=0,zoomListo=true;const caja=renderer.domElement.parentElement||renderer.domElement;
  const dist=()=>{const p=[...dedos.values()];return Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)};
  caja.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||e.target!==renderer.domElement)return;dedos.set(e.pointerId,{x:e.pageX,y:e.pageY});
    if(dedos.size===2){d0=dist();zoomListo=false;orbit.enableZoom=false}},{capture:true,passive:true});
  caja.addEventListener('pointermove',e=>{if(!dedos.has(e.pointerId))return;dedos.set(e.pointerId,{x:e.pageX,y:e.pageY});
    if(dedos.size===2&&!zoomListo){const d=dist();if(d0>0&&Math.abs(d/d0-1)>.12){zoomListo=true;orbit._dollyStart?.set(0,d);orbit.enableZoom=true}}},{capture:true,passive:true});
  const fin=e=>{if(!dedos.delete(e.pointerId))return;if(dedos.size<2){zoomListo=true;orbit.enableZoom=true}};
  window.addEventListener('pointerup',fin,{capture:true,passive:true});window.addEventListener('pointercancel',fin,{capture:true,passive:true});})();
const transform=new TransformControls(camera,renderer.domElement);transform.addEventListener('dragging-changed',e=>orbit.enabled=!e.value);scene.add(transform.getHelper());
// El manipulador se coloca en el centro de la pieza (centro de su caja), no en su origen:
// se mueve un pivote invisible y la pieza sigue la misma transformación.
const gizmoPivot=new THREE.Object3D();gizmoPivot.name='Pivote del manipulador';scene.add(gizmoPivot);
let gizmoTarget=null;const gizmoStart={pivot:new THREE.Matrix4(),target:new THREE.Matrix4()};
function syncGizmoPivot(){
  if(!gizmoTarget)return;
  gizmoTarget.updateWorldMatrix(true,false);
  const box=new THREE.Box3().setFromObject(gizmoTarget),c=box.isEmpty()?gizmoTarget.getWorldPosition(new THREE.Vector3()):box.getCenter(new THREE.Vector3());
  gizmoPivot.position.copy(c);gizmoTarget.getWorldQuaternion(gizmoPivot.quaternion);gizmoPivot.scale.set(1,1,1);gizmoPivot.updateMatrixWorld(true);
  gizmoStart.pivot.copy(gizmoPivot.matrixWorld);gizmoStart.target.copy(gizmoTarget.matrixWorld);
}
function attachGizmo(obj){gizmoTarget=obj;syncGizmoPivot();if(transform.mode==='scale')transform.detach();else transform.attach(gizmoPivot);}
transform.addEventListener('mouseDown',()=>syncGizmoPivot());
transform.addEventListener('objectChange',()=>{
  if(!gizmoTarget||transform.object!==gizmoPivot)return;
  // Escalar: siempre proporcional. Se toma el eje que más cambió y se aplica a los tres.
  if(transform.mode==='scale'){const e=gizmoPivot.scale;let f=e.x;for(const c of [e.y,e.z])if(Math.abs(Math.log(Math.abs(c)||1e-6))>Math.abs(Math.log(Math.abs(f)||1e-6)))f=c;f=Math.max(Math.abs(f),1e-3);e.set(f,f,f)}
  gizmoPivot.updateMatrixWorld(true);
  // nueva matriz de la pieza = (pivote actual · pivote inicial⁻¹) · pieza inicial
  const delta=gizmoPivot.matrixWorld.clone().multiply(gizmoStart.pivot.clone().invert()),world=delta.multiply(gizmoStart.target);
  const parentInv=gizmoTarget.parent.matrixWorld.clone().invert(),local=parentInv.multiply(world);
  local.decompose(gizmoTarget.position,gizmoTarget.quaternion,gizmoTarget.scale);gizmoTarget.updateMatrixWorld(true);
});
transform.addEventListener('mouseUp',()=>syncGizmoPivot());
// ¿Un punto del mundo se ve desde la cámara, o lo tapa algún objeto? Lo usan las herramientas con
// puntos (cuña, imán, bisturí libre) para no dibujarlos como si atravesaran la figura.
const rayoVisible=new THREE.Raycaster();rayoVisible.firstHitOnly=true;
const radioVisible=lista=>{let r=0;for(const m of lista){const g=m.geometry;if(!g.boundingSphere)g.computeBoundingSphere();r=Math.max(r,g.boundingSphere.radius*m.matrixWorld.getMaxScaleOnAxis())}return r};
window.bisturiVisible=w=>{
  const lista=meshes.filter(m=>m.visible&&!m.userData.bisturiAlignmentPin);if(!lista.length)return true;
  let o,d,L;
  if(camera.isOrthographicCamera){d=camera.getWorldDirection(new THREE.Vector3());L=1e5;o=w.clone().addScaledVector(d,-L)}
  else{o=camera.position;d=w.clone().sub(o);L=d.length();if(L<1e-9)return true;d.divideScalar(L)}
  rayoVisible.set(o,d);rayoVisible.near=0;rayoVisible.far=Math.max(0,L-Math.max(L*.02,radioVisible(lista)*.012));
  const far=rayoVisible.far;if(far<=0)return true;
  for(const m of lista){const b=bvhVisible(m);if(!b)continue;
    const inv=m.matrixWorld.clone().invert(),r=rayoVisible.ray.clone().applyMatrix4(inv),h=b.raycastFirst(r,THREE.DoubleSide);
    if(h&&h.point.applyMatrix4(m.matrixWorld).distanceTo(o)<far)return false}
  return true;
};
// árbol de búsqueda propio por geometría (se arma una vez; sin él, el punto se da por visible)
const bvhVis=new WeakMap();let cargandoBVH=null;
function bvhVisible(m){
  const g=m.geometry;if(!g?.attributes?.position)return null;
  if(bvhVis.has(g))return bvhVis.get(g);
  if(!bvhLib){cargandoBVH??=import('three-mesh-bvh').then(x=>{bvhLib=x;window.bisturiRedibujar?.()}).catch(()=>{});return null}
  let b=null;try{const g2=new THREE.BufferGeometry();g2.setAttribute('position',g.attributes.position);if(g.index)g2.setIndex(new THREE.BufferAttribute(g.index.array.slice(),1));b=new bvhLib.MeshBVH(g2)}catch(e){b=null}
  bvhVis.set(g,b);return b;
}
// ---- Escalar con caja: la pieza queda dentro de un cubo. Las 8 esquinas escalan proporcional
// (la esquina opuesta queda fija); el punto del centro de cada cara, con el color de su eje,
// estira solo ese eje (la cara contraria queda fija). Se escala en los ejes propios de la pieza.
const cajaEscala=(()=>{
  const grupo=new THREE.Group();grupo.name='Caja de escala';grupo.visible=false;scene.add(grupo);
  const lineas=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xdfe8ff,transparent:true,opacity:.85,depthTest:false}));lineas.renderOrder=30;lineas.visible=false;grupo.add(lineas);
  const tubo=new THREE.CylinderGeometry(1,1,1,8,1,true),matTubo=new THREE.MeshBasicMaterial({color:0xeef3ff,transparent:true,opacity:.9,depthTest:false}),tubos=[];
  for(let i=0;i<12;i++){const t=new THREE.Mesh(tubo,matTubo);t.renderOrder=39;grupo.add(t);tubos.push(t)}
  const esfera=new THREE.BoxGeometry(2,2,2),COL={x:0xff4d5e,y:0x3d8bff,z:0x3ee07a};
  // en el modelo, y es la altura (Z en pantalla, azul) y z la profundidad (Y, verde)
  const asas=[];
  for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1])asas.push({d:[sx,sy,sz],eje:null,col:0xffffff});
  // en el medio de cada línea de la caja, con el color de la dirección de esa línea
  for(const[k,i]of[['x',0],['y',1],['z',2]])for(const s1 of[-1,1])for(const s2 of[-1,1]){const d=[s1,s2];d.splice(i,0,0);asas.push({d,eje:i,col:COL[k]})}
  // en el centro de cada cara, con el color del eje que la atraviesa: la cara opuesta queda fija
  for(const[k,i]of[['x',0],['y',1],['z',2]])for(const sg of[-1,1]){const d=[0,0,0];d[i]=sg;asas.push({d,eje:i,col:COL[k],cara:true})}
  let ejeMundo=[0,1,2],deFrente=[false,false,false];const COLM=[0xff4d5e,0x3d8bff,0x3ee07a];
  for(const a of asas){a.m=new THREE.Mesh(esfera,new THREE.MeshBasicMaterial({color:a.col,transparent:true}));a.m.renderOrder=41;grupo.add(a.m);
    const borde=new THREE.Mesh(esfera,new THREE.MeshBasicMaterial({color:0x0b1630,side:THREE.BackSide}));borde.scale.setScalar(1.3);borde.renderOrder=40;a.m.add(borde)}
  const etiqueta=document.createElement('div');etiqueta.style.cssText='position:absolute;z-index:20;pointer-events:none;padding:4px 9px;border-radius:8px;background:rgba(8,18,40,.92);color:#f2f6ff;font:600 13px system-ui,sans-serif;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.4);transform:translate(14px,-130%)';etiqueta.hidden=true;
  const caja=renderer.domElement.parentElement||document.body;caja.appendChild(etiqueta);
  let obj=null,bb=null,arrastre=null;
  const activa=()=>gizmoTarget&&transform.mode==='scale'&&tool==='Mover'&&!bedMode&&!explode&&!xray&&meshes.includes(gizmoTarget)&&gizmoTarget.visible&&!!gizmoTarget.geometry;
  const punto=(d,v=new THREE.Vector3())=>{const c=bb.getCenter(new THREE.Vector3()),h=bb.getSize(new THREE.Vector3()).multiplyScalar(.5);return v.set(c.x+d[0]*h.x,c.y+d[1]*h.y,c.z+d[2]*h.z)};
  const pantalla=w=>{const r=renderer.domElement.getBoundingClientRect(),v=w.clone().project(camera);return {x:(v.x+1)/2*r.width,y:(1-v.y)/2*r.height,z:v.z}};
  function actualizar(){
    if(!activa()){if(grupo.visible){grupo.visible=false;etiqueta.hidden=true}obj=null;return}
    obj=gizmoTarget;if(!obj.geometry.boundingBox)obj.geometry.computeBoundingBox();bb=obj.geometry.boundingBox;obj.updateWorldMatrix(true,false);
    grupo.visible=true;
    const M=obj.matrixWorld,c=[];for(const sx of[-1,1])for(const sy of[-1,1])for(const sz of[-1,1])c.push(punto([sx,sy,sz]).applyMatrix4(M));
    const ar=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]],pos=new Float32Array(72);
    ar.forEach(([a,b],i)=>{c[a].toArray(pos,6*i);c[b].toArray(pos,6*i+3)});
    const r=renderer.domElement.getBoundingClientRect(),der=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
    const pxEn=w=>{const p0=pantalla(w),p1=pantalla(w.clone().add(der));return Math.hypot(p1.x-p0.x,p1.y-p0.y)||1},arriba=new THREE.Vector3(0,1,0);
    ar.forEach(([a,b],i)=>{const t=tubos[i],m=c[a].clone().add(c[b]).multiplyScalar(.5),d=c[b].clone().sub(c[a]),L=d.length()||1e-6;
      t.position.copy(m);t.quaternion.setFromUnitVectors(arriba,d.divideScalar(L));const g=1.5/pxEn(m);t.scale.set(g,L,g)});
    const q=new THREE.Quaternion();obj.matrixWorld.decompose(new THREE.Vector3(),q,new THREE.Vector3());
    // cada eje de la pieza toma el color del eje del programa con el que coincide (la pieza puede venir girada)
    ejeMundo=[0,1,2].map(i=>{const v=new THREE.Vector3().setFromMatrixColumn(M,i);const a=[Math.abs(v.x),Math.abs(v.y),Math.abs(v.z)];return a.indexOf(Math.max(...a))});
    // ¿el eje se ve casi de punta (apunta hacia la cámara)? Entonces sus cuadros no se pueden agarrar.
    const cen=bb.getCenter(new THREE.Vector3()).applyMatrix4(M),pc=pantalla(cen),ppm=pxEn(cen);
    deFrente=[0,1,2].map(i=>{const d=[0,0,0];d[i]=1;const w=punto(d).applyMatrix4(M),largo=w.distanceTo(cen)||1e-9,ps=pantalla(w);return Math.hypot(ps.x-pc.x,ps.y-pc.y)<.3*largo*ppm});
    for(const a of asas){const w=punto(a.d).applyMatrix4(M);a.m.position.copy(w);a.m.quaternion.copy(q);
      const p0=pantalla(w),p1=pantalla(w.clone().add(der)),px=Math.hypot(p1.x-p0.x,p1.y-p0.y)||1;a.m.scale.setScalar((a.eje==null?7:6)/px);a.px=p0;
      if(a.eje!=null){a.m.material.color.setHex(COLM[ejeMundo[a.eje]]);a.apagado=deFrente[a.eje];a.m.material.opacity=a.apagado?.3:1}
      // se adelanta un poco hacia la cámara para que la cama no lo corte; la pieza sí lo tapa
      a.m.position.addScaledVector(camera.position.clone().sub(w).normalize(),a.m.scale.x*2.2)}
  }
  const rayo=new THREE.Raycaster();
  function tapado(a){ // ¿la pieza queda entre la cámara y el cuadro?
    const w=a.m.position,dir=w.clone().sub(camera.position),L=dir.length();rayo.set(camera.position,dir.normalize());rayo.far=L-a.m.scale.x*1.5;
    return rayo.intersectObjects(meshes.filter(m=>m.visible),false).length>0;
  }
  function buscar(e){
    if(!grupo.visible||!obj)return null;const r=renderer.domElement.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,rad=e.pointerType==='mouse'?13:26;
    let mejor=null,md=rad;for(const a of asas){if(!a.px||a.px.z>1||a.apagado||tapado(a))continue;const d=Math.hypot(a.px.x-x,a.px.y-y);if(d<md){md=d;mejor=a}}return mejor;
  }
  const medidas=()=>{const s=bb.getSize(new THREE.Vector3()),e=new THREE.Vector3();obj.matrixWorld.decompose(new THREE.Vector3(),new THREE.Quaternion(),e);const l=[s.x*Math.abs(e.x),s.y*Math.abs(e.y),s.z*Math.abs(e.z)],w=[0,0,0];for(let i=0;i<3;i++)w[ejeMundo[i]]=l[i];return [w[0],w[2],w[1]]};// X, Y, Z del programa
  function texto(eje){
    const m=medidas(),boq=Number($('nozzle')?.value)||.4,col=v=>v<boq?'#ff4d5e':v<2*boq?'#ff9f1a':'inherit';
    if(eje!=null){const k=[0,2,1][ejeMundo[eje]],n=['X','Y','Z'][k];return `<span style="color:${['#ff4d5e','#3ee07a','#3d8bff'][k]}">${n}</span>: <span style="color:${col(m[k])}">${lon(m[k])}</span>`}
    return m.map(v=>`<span style="color:${col(v)}">${lon(v).replace(/ (mm|cm)$/,'')}</span>`).join(' × ')+' '+unidadMedida();
  }
  caja.addEventListener('pointerdown',e=>{
    if(e.target!==renderer.domElement||e.button>0)return;actualizar();const a=buscar(e);if(!a)return;
    e.preventDefault();e.stopImmediatePropagation();
    save();interactionStart();orbit.enabled=false;
    // esquina: la opuesta queda fija. Punto de línea: queda fijo el lado menor de ese eje (la base, en la altura)
    // Esquina: la opuesta queda fija. Centro de cara: la cara opuesta. Medio de línea: el lado contrario
    // a hacia donde se empieza a tirar (se decide al mover). Solo cuenta el movimiento a lo largo del eje.
    const r0=renderer.domElement.getBoundingClientRect();
    arrastre={id:e.pointerId,a,M0:obj.matrixWorld.clone(),obj,x0:e.clientX-r0.left,y0:e.clientY-r0.top,listo:false};
    const lado=s2=>{let ancla,hacia;if(a.eje==null||a.cara){ancla=a.d.map(v=>-v);hacia=a.d}else{ancla=a.d.slice();ancla[a.eje]=-s2;hacia=a.d.slice();hacia[a.eje]=s2}
      const pA=pantalla(punto(ancla).applyMatrix4(obj.matrixWorld)),pH=pantalla(punto(hacia).applyMatrix4(obj.matrixWorld));return {ancla:punto(ancla),sA:pA,sH:pH}};
    arrastre.lado=lado;if(a.eje==null||a.cara)Object.assign(arrastre,lado(1));
    else{const l=lado(1);arrastre.ejeX=l.sH.x-l.sA.x;arrastre.ejeY=l.sH.y-l.sA.y}
    try{renderer.domElement.setPointerCapture(e.pointerId)}catch(_){}
    etiqueta.innerHTML=texto(a.eje);etiqueta.hidden=false;
  },{capture:true});
  function mover(e){
    const g=arrastre,r=renderer.domElement.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,dx=x-g.x0,dy=y-g.y0;
    if(!g.listo){ // el dedo tiene que recorrer unos píxeles antes de cambiar nada
      if(g.a.eje!=null){const L=Math.hypot(g.ejeX??(g.sH.x-g.sA.x),g.ejeY??(g.sH.y-g.sA.y))||1,t=(dx*(g.ejeX??(g.sH.x-g.sA.x))+dy*(g.ejeY??(g.sH.y-g.sA.y)))/L;
        // solo arranca si el dedo va a lo largo del eje (no de lado)
        if(Math.abs(t)<6||Math.abs(t)<.6*Math.hypot(dx,dy))return;
        if(!g.a.cara)Object.assign(g,g.lado(t>0?1:-1))}
      else if(Math.hypot(dx,dy)<6)return;
      g.listo=true}
    const vx=g.sH.x-g.sA.x,vy=g.sH.y-g.sA.y,L2=vx*vx+vy*vy;if(L2<4)return;
    // f: cuánto se aleja (a lo largo del eje) el punto agarrado del lado fijo; 1 = sin cambio
    const f=Math.max(.02,1+(dx*vx+dy*vy)/L2),S=g.a.eje==null?[f,f,f]:[1,1,1];if(g.a.eje!=null)S[g.a.eje]=f;
    const A=g.ancla,T=new THREE.Matrix4().makeTranslation(A.x,A.y,A.z).multiply(new THREE.Matrix4().makeScale(...S)).multiply(new THREE.Matrix4().makeTranslation(-A.x,-A.y,-A.z));
    const local=g.obj.parent.matrixWorld.clone().invert().multiply(g.M0.clone().multiply(T));
    local.decompose(g.obj.position,g.obj.quaternion,g.obj.scale);g.obj.updateMatrixWorld(true);dirty=true;
    etiqueta.innerHTML=texto(g.a.eje);etiqueta.style.left=Math.min(x,r.width-170)+'px';etiqueta.style.top=Math.max(y,56)+'px';avisarActividad(300);
  }
  window.addEventListener('pointermove',e=>{if(!arrastre||e.pointerId!==arrastre.id)return;e.preventDefault();e.stopImmediatePropagation();mover(e)},{capture:true});
  const fin=e=>{if(!arrastre||e.pointerId!==arrastre.id)return;e.stopImmediatePropagation();arrastre=null;etiqueta.hidden=true;orbit.enabled=true;interactionEnd();syncGizmoPivot();updateStats();refreshBeds?.();syncPlacementFields?.()};
  window.addEventListener('pointerup',fin,{capture:true});window.addEventListener('pointercancel',fin,{capture:true});
  return {actualizar,get arrastrando(){return !!arrastre}};
})();
// Guía de corte transparente. No cambia la geometría ni ejecuta el corte.
const cutGuide=new THREE.Group();scene.add(cutGuide);
const guideSurface=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:0x35d8ff,transparent:true,opacity:.4,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
const guideBorder=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1,1)),new THREE.LineBasicMaterial({color:0x8ef2ff,transparent:true,opacity:.98,depthTest:false}));
cutGuide.add(guideSurface,guideBorder);cutGuide.visible=false;
let showCutGuide=false,cutPair=null,touchPlaneActive=false,planeDrag=null;
// Asa 3D que facilita tomar el plano desde una pantalla táctil.
const planeHandle=new THREE.Mesh(new THREE.SphereGeometry(.025,20,14),new THREE.MeshBasicMaterial({color:0xffdf71,depthTest:false}));
cutGuide.add(planeHandle);planeHandle.renderOrder=25;

function planeNormal(){const axis=$('cutOrientation').value;if(axis==='X')return new THREE.Vector3(1,0,0);if(axis==='Z')return new THREE.Vector3(0,0,1);if(axis==='inclinado'){const x=Number($('cutAngleX').value),z=Number($('cutAngleZ').value);if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('Ángulos no válidos.');return new THREE.Vector3(0,1,0).applyEuler(new THREE.Euler(THREE.MathUtils.degToRad(x),0,THREE.MathUtils.degToRad(z),'XYZ')).normalize()}return new THREE.Vector3(0,1,0)}
function refreshCutGuide(){
  if(!showCutGuide||!selected||bedMode||explode||!meshes.includes(selected)||!selected.visible){cutGuide.visible=false;return}
  const position=selected.geometry?.getAttribute('position');if(!position){cutGuide.visible=false;return}
  let normal;try{normal=planeNormal()}catch(e){cutGuide.visible=false;status(e.message);return}
  const percent=Number($('cutPercent').value);if(!Number.isFinite(percent)||percent<=0||percent>=100){cutGuide.visible=false;return}
  selected.updateWorldMatrix(true,false);
  const vertex=new THREE.Vector3(),world=new THREE.Vector3();let low=Infinity,high=-Infinity;
  for(let i=0;i<position.count;i++){vertex.fromBufferAttribute(position,i);world.copy(vertex).applyMatrix4(selected.matrixWorld);const d=world.dot(normal);low=Math.min(low,d);high=Math.max(high,d)}
  if(!(high>low)){cutGuide.visible=false;return}
  const level=THREE.MathUtils.lerp(low,high,percent/100);
  const center=new THREE.Box3().setFromObject(selected).getCenter(new THREE.Vector3());
  const onPlane=center.addScaledVector(normal,level-center.dot(normal));
  const extent=new THREE.Box3().setFromObject(selected).getSize(new THREE.Vector3()).length()*1.3;
  cutGuide.position.copy(onPlane);cutGuide.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);cutGuide.scale.set(Math.max(extent,1),Math.max(extent,1),1);planeHandle.visible=touchPlaneActive;cutGuide.visible=true;
}
// El plano aparece en la mitad de la figura: al mostrarlo y cada vez que se cambia de eje.
function centrarPlano(){for(const id of ['cutPercent','mobileCutPercent'])if($(id))$(id).value='50';if($('mobileCutValue'))$('mobileCutValue').textContent='50%'}
function setGuide(on){if(on&&!showCutGuide)centrarPlano();showCutGuide=on;if(!on)planeDrag=null;refreshCutGuide();$('previewCutBtn').textContent=on?'Ocultar plano de corte':'Mostrar plano de corte';$('mobilePreviewCut').textContent=on?'Ocultar plano':'Ver plano'}
function syncResultButtons(){const can=!!cutPair&&cutPair.every(m=>meshes.includes(m));$('showCutResult').disabled=!can;$('mobileShowCutResult').disabled=!can;const label=explode?'Reunir piezas':'Separar piezas para revisar';$('showCutResult').textContent=label;$('mobileShowCutResult').textContent=label;}

function syncPlaneTouchUI(){
  for(const id of ['touchPlaneBtn','mobileTouchPlane']){
    const el=$(id);if(!el)continue;el.classList.toggle('active',touchPlaneActive);
    el.textContent=touchPlaneActive?'Desactivar ajuste táctil':'Ajustar plano con el dedo';
  }
  renderer.domElement.style.cursor=touchPlaneActive?'grab':'';
}
function togglePlaneTouch(){
  if(!touchPlaneActive){if(typeof pegTouchActive!=='undefined'&&pegTouchActive){status('Finaliza el movimiento de pasadores antes de ajustar el plano.');return;}if(['Pincel','Varita','Magnético'].includes(tool)){setTool('Seleccionar');}}
  touchPlaneActive=!touchPlaneActive;setGuide(touchPlaneActive||showCutGuide);
  if(touchPlaneActive){
    if(bedMode){touchPlaneActive=false;status('Sal de la vista de camas para ajustar el corte.');}
    else if(!selected){touchPlaneActive=false;status('Selecciona primero una malla.');}
    else status('Arrastra el punto amarillo del plano para subirlo o bajarlo.');
  }
  if(!touchPlaneActive)planeDrag=null;
  syncPlaneTouchUI();refreshCutGuide();
}
// Arrastre del plano: se calcula según la dirección de su normal proyectada en pantalla.
// Los movimientos de cámara no intervienen mientras se arrastra el asa.
const planeRay=new THREE.Raycaster(),planePointer=new THREE.Vector2();
function touchRay(e){const r=renderer.domElement.getBoundingClientRect();planePointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);planeRay.setFromCamera(planePointer,camera);return r;}
renderer.domElement.addEventListener('pointerdown',e=>{
  if(!touchPlaneActive||!showCutGuide||!cutGuide.visible||!e.isPrimary||bedMode)return;
  const r=touchRay(e);
  // Permite iniciar desde el asa o desde la superficie del plano.
  const hit=planeRay.intersectObjects([planeHandle,guideSurface],false);
  if(!hit.length)return;
  const normal=planeNormal(),world=cutGuide.position.clone();
  const screenA=world.clone().project(camera),screenB=world.clone().addScaledVector(normal,Math.max(cutGuide.scale.x*.25,1)).project(camera);
  const dx=(screenB.x-screenA.x)*r.width*.5,dy=-(screenB.y-screenA.y)*r.height*.5;
  const screenLen=Math.hypot(dx,dy);
  const position=selected.geometry?.getAttribute('position');let low=Infinity,high=-Infinity;
  selected.updateWorldMatrix(true,false);
  const vertex=new THREE.Vector3();for(let i=0;i<position.count;i++){const d=vertex.fromBufferAttribute(position,i).applyMatrix4(selected.matrixWorld).dot(normal);low=Math.min(low,d);high=Math.max(high,d)}
  const normalSpan=high-low;
  if(!(normalSpan>0))return;
  const worldStep=Math.max(cutGuide.scale.x*.25,1);
  planeDrag={pointerId:e.pointerId,x:e.clientX,y:e.clientY,percent:Number($('cutPercent').value),dx,dy,screenLen,worldStep,normalSpan};
  renderer.domElement.setPointerCapture(e.pointerId);orbit.enabled=false;renderer.domElement.style.cursor='grabbing';e.stopImmediatePropagation();e.preventDefault();
},true);
renderer.domElement.addEventListener('pointermove',e=>{
  if(!planeDrag||e.pointerId!==planeDrag.pointerId)return;
  const d=planeDrag,moveX=e.clientX-d.x,moveY=e.clientY-d.y;
  // Si la normal apunta a la cámara y se proyecta muy poco, el gesto vertical queda como alternativa.
  const deltaPercent=d.screenLen<8?(-moveY*.35):((moveX*d.dx+moveY*d.dy)/(d.screenLen*d.screenLen))*d.worldStep/d.normalSpan*100;
  const percent=Math.max(1,Math.min(99,Math.round(d.percent+deltaPercent)));
  $('cutPercent').value=String(percent);$('mobileCutPercent').value=String(percent);$('mobileCutValue').textContent=percent+'%';refreshCutGuide();
  e.stopImmediatePropagation();e.preventDefault();
},true);
const finishPlaneDrag=e=>{
  if(!planeDrag||e.pointerId!==planeDrag.pointerId)return;
  const previous=planeDrag.percent;planeDrag=null;orbit.enabled=true;renderer.domElement.style.cursor='grab';
  try{renderer.domElement.releasePointerCapture(e.pointerId)}catch(_){}
  if(e.type==='pointercancel'){$('cutPercent').value=String(previous);$('mobileCutPercent').value=String(previous);$('mobileCutValue').textContent=previous+'%';refreshCutGuide();status('Movimiento del plano cancelado; posición anterior restaurada.')}
  else status('Plano ajustado al '+$('cutPercent').value+' %. Confirma el corte cuando esté en la posición deseada.');
  e.stopImmediatePropagation();
};
renderer.domElement.addEventListener('pointerup',finishPlaneDrag,true);
renderer.domElement.addEventListener('pointercancel',finishPlaneDrag,true);

const root=new THREE.Group();scene.add(root);const bedStage=new THREE.Group();scene.add(bedStage);bedStage.visible=false;let bedMode=false,allBedsView=false,stagePick=new Map(),dragBed=null,bedOffsets=new Map(),bedPlates=new Map();let meshes=[],selected=null,modelLoaded=false,explode=false,xray=false,mode='Mixto',tool='Seleccionar',undo=[],redo=[],basePositions=new Map(),explodeOrigins=new Map(),originalMaterials=new Map(),dirty=false;
// Selección visual de triángulos; separación segura de componentes cerrados completos.
const surfaceSelections=new Map(),surfaceOverlays=new Map(),lastSurfaceTouch=new Map();
const boundaryOverlays=new Map();let boundaryVisible=false;
let surfaceDrag=null,surfaceRefreshQueued=false;
function surfaceMeshTriangles(m){const g=m.geometry,p=g?.getAttribute('position');return p?Math.floor((g.index?g.index.count:p.count)/3):0}
function faceVertices(m,face,out){const g=m.geometry,p=g.getAttribute('position'),idx=g.index;for(let j=0;j<3;j++){const i=idx?idx.getX(face*3+j):face*3+j;out[j].fromBufferAttribute(p,i)}return out}
function surfaceSet(m){if(!surfaceSelections.has(m.uuid))surfaceSelections.set(m.uuid,new Set());return surfaceSelections.get(m.uuid)}
let surfacePreview=null;
function disposeSurfaceGeometry(geometry){
 // Las superposiciones comparten posiciones con la pieza; no liberar su buffer GPU.
 if(geometry.userData.bisturiSharedPosition)geometry.deleteAttribute('position');
 geometry.dispose();
}
function clearSurfacePreview(){
  if(surfacePreview){surfacePreview.overlay.removeFromParent();disposeSurfaceGeometry(surfacePreview.overlay.geometry);surfacePreview.overlay.material.dispose();surfacePreview=null}
  for(const id of ['surfacePreviewInfo','mobileSurfacePreviewInfo']){const el=$(id);if(el)el.textContent='Vista previa desactivada.'}
  for(const id of ['surfacePreviewBtn','mobileSurfacePreview']){const el=$(id);if(el){el.textContent='Vista previa de separación';el.setAttribute('aria-pressed','false')}}
}
function toggleSurfacePreview(){
  if(surfacePreview){clearSurfacePreview();status('Vista previa de separación cerrada.');return}
  if(bedMode||explode||xray||!selected||!meshes.includes(selected)){status('Regresa al visor normal y selecciona una pieza antes de previsualizar.');return}
  const m=selected,faces=surfaceSelections.get(m.uuid),g=m.geometry,pos=g?.getAttribute('position');
  if(!pos||pos.itemSize!==3){status('La pieza no tiene geometría válida.');return}
  const total=surfaceMeshTriangles(m);let counts;
  try{counts=surfacePreviewCounts(total,faces||new Set())}catch(e){status('Vista previa: '+e.message);return}
  const idx=g.index,arr=new Uint32Array(counts.remainder*3);let k=0;
  for(let f=0;f<total;f++)if(!faces.has(f))for(let j=0;j<3;j++)arr[k++]=idx?idx.getX(f*3+j):f*3+j;
  const geometry=new THREE.BufferGeometry();geometry.userData.bisturiSharedPosition=true;geometry.setAttribute('position',pos);geometry.setIndex(new THREE.BufferAttribute(arr,1));
  const material=new THREE.MeshBasicMaterial({color:0x43b9ff,transparent:true,opacity:.58,depthTest:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3});
  const overlay=new THREE.Mesh(geometry,material);overlay.raycast=()=>{};overlay.renderOrder=19;m.add(overlay);
  surfacePreview={overlay,meshId:m.uuid};
  const msg=`Vista previa: amarillo = selección (${counts.selected.toLocaleString('es')} triángulos); azul = resto (${counts.remainder.toLocaleString('es')}). No se ha realizado ningún corte.`;
  for(const id of ['surfacePreviewInfo','mobileSurfacePreviewInfo']){const el=$(id);if(el)el.textContent=msg}
  for(const id of ['surfacePreviewBtn','mobileSurfacePreview']){const el=$(id);if(el){el.textContent='Cerrar vista previa';el.setAttribute('aria-pressed','true')}}
  status('Vista previa activa. Inspecciona la figura desde varios ángulos antes de separar.');
}
$('surfacePreviewBtn').onclick=toggleSurfacePreview;
$('mobileSurfacePreview').onclick=()=>{toggleSurfacePreview();};
function clearSurfaceOverlays(){cancelSurfaceWork();lastSurfaceTouch.clear();clearSurfacePreview();for(const overlay of surfaceOverlays.values()){overlay.removeFromParent();overlay.geometry.dispose();overlay.material.dispose()}surfaceOverlays.clear();for(const outline of boundaryOverlays.values()){outline.removeFromParent();outline.geometry.dispose();outline.material.dispose()}boundaryOverlays.clear();surfaceSelections.clear();updateSurfaceInfo()}
function updateSurfaceInfo(){const total=[...surfaceSelections.values()].reduce((n,v)=>n+v.size,0);const el=$('surfaceInfo');if(el)el.textContent=`${total.toLocaleString('es')} triángulos marcados. Usa Cortar región marcada para cortar exactamente por su borde.`;}
function updateSurfaceOverlay(m){
 if(surfacePreview)clearSurfacePreview();removeBoundaryOverlay(m);
 const faces=surfaceSelections.get(m.uuid);let overlay=surfaceOverlays.get(m.uuid);
 if(!faces?.size){if(overlay){overlay.removeFromParent();disposeSurfaceGeometry(overlay.geometry);overlay.material.dispose();surfaceOverlays.delete(m.uuid);}updateSurfaceInfo();return;}
 const source=m.geometry,pos=source.getAttribute('position'),idx=source.index,needed=faces.size*3;
 if(!overlay){
  const geo=new THREE.BufferGeometry();geo.userData.bisturiSharedPosition=true;geo.setAttribute('position',pos);
  overlay=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0xffd65b,transparent:true,opacity:.75,depthTest:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}));
  overlay.raycast=()=>{};overlay.renderOrder=20;m.add(overlay);surfaceOverlays.set(m.uuid,overlay);
 }
 const geo=overlay.geometry;
 if(!geo.index||geo.index.count<needed){
  const capacity=Math.min(surfaceMeshTriangles(m)*3,Math.max(needed,Math.ceil((geo.index?.count||512)*1.5)));
  disposeSurfaceGeometry(geo);geo.setAttribute('position',pos);geo.setIndex(new THREE.BufferAttribute(new Uint32Array(capacity),1).setUsage(THREE.DynamicDrawUsage));
 }
 let t=0;for(const f of faces)for(let j=0;j<3;j++)geo.index.array[t++]=idx?idx.getX(f*3+j):f*3+j;
 geo.index.clearUpdateRanges();geo.index.addUpdateRange(0,needed);geo.index.needsUpdate=true;geo.setDrawRange(0,needed);
 if(!source.boundingSphere)source.computeBoundingSphere();geo.boundingSphere=source.boundingSphere.clone();updateSurfaceInfo();
 if(boundaryVisible&&surfaceMeshTriangles(m)<=250000)try{drawSelectionBoundary(m)}catch(e){status('Contorno: '+e.message);}
}
const surfaceSelector=createSurfaceSelector(THREE,{
 status,
 busy:on=>{for(const id of ['cancelSurfaceTask','mobileCancelSurfaceTask'])if($(id))$(id).hidden=!on;},
 isCurrent:(mesh,geometry)=>meshes.includes(mesh)&&mesh.geometry===geometry&&mesh.visible&&!bedMode&&!explode&&!xray,
 apply:(mesh,faces,erase,stroke,seed)=>{
  const set=surfaceSet(mesh);let changed=false;
  for(const face of faces)if(erase?set.has(face):!set.has(face)){changed=true;break;}
  if(!changed)return;
  if(!stroke.saved){save();stroke.saved=true;}
  for(const face of faces)if(erase)set.delete(face);else set.add(face);
  if(!erase)lastSurfaceTouch.set(mesh.uuid,seed);
  updateSurfaceOverlay(mesh);dirty=true;
 }
});
for(const id of ['cancelSurfaceTask','mobileCancelSurfaceTask'])if($(id))$(id).onclick=()=>{surfaceSelector.cancel();status('Cálculo de selección cancelado. Se conserva lo ya marcado; «Deshacer» lo revierte.');};
// Cualquier acción sobre el proyecto invalida trabajos pendientes antes de mutarlo.
document.addEventListener('click',e=>{if(surfaceSelector.busy()&&e.target.closest('button,input,select,a'))cancelSurfaceWork();},true);
document.addEventListener('change',e=>{if(surfaceSelector.busy()&&e.target.matches('input,select'))cancelSurfaceWork();},true);
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())||e.key==='Escape')cancelSurfaceWork();},true);
function cancelSurfaceWork(){surfaceSelector.cancel();if(surfaceDrag){try{renderer.domElement.releasePointerCapture(surfaceDrag.id)}catch(_){}surfaceDrag=null;orbit.enabled=true;}}
function surfaceRaycast(e){accelerateSurfaceMeshes(meshes);ray.firstHitOnly=true;const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);return ray.intersectObjects(meshes.filter(m=>m.visible),false)[0]}
// El tamaño del pincel se da en píxeles de pantalla: igual de cómodo al alejarse o acercarse.
const radioPincelSel=hit=>bisturiPincel.radioMundo(hit.point,Math.max(2,Number($('brushRadius').value)||30));
function surfacePaint(e,knownHit=null){
 if(surfacePreview)clearSurfacePreview();const hit=knownHit||surfaceRaycast(e);if(!hit||!hit.object.isMesh)return;
 if(tool==='Pincel')bisturiPincel.mostrar(e,hit.point,radioPincelSel(hit),normalMundo(hit),$('brushErase').checked);
 selected=hit.object;updateList();const direction=camera.getWorldPosition(new THREE.Vector3()).sub(hit.point).normalize();
 const kind=tool==='Pincel'?'brush':tool==='Varita'?'wand':'magnetic';
 surfaceSelector.paint(hit,{kind,radius:radioPincelSel(hit),tolerance:Number($(kind==='wand'?'wandTolerance':'magneticColor').value)/100,angle:Number($('magneticAngle').value),reach:Number($('magneticReach').value),cameraDirection:direction.toArray(),erase:$('brushErase').checked},surfaceDrag.stroke);
}
renderer.domElement.addEventListener('pointerdown',e=>{
 if(bedMode||!['Pincel','Varita','Magnético'].includes(tool)||!e.isPrimary)return;
 if(explode||xray)return status('Reúne las piezas y desactiva Rayos X antes de pintar.');
 if(e.pointerType==='touch'&&e.width>45)return;const hit=surfaceRaycast(e);if(!hit)return;
 e.preventDefault();e.stopImmediatePropagation();
 // Dos toques seguidos con el pincel sobre lo seleccionado: se deselecciona toda esa zona.
 const ahora=e.timeStamp;
 if(tool==='Pincel'&&ultimoToquePincel&&ahora-ultimoToquePincel.t<450&&Math.hypot(e.clientX-ultimoToquePincel.x,e.clientY-ultimoToquePincel.y)<30&&ultimoToquePincel.mesh===hit.object){
  const prev=ultimoToquePincel;ultimoToquePincel=null;surfaceSelector.cancel();
  surfaceSelections.set(prev.mesh.uuid,new Set(prev.antes));
  if(prev.antes.has(hit.faceIndex))quitarZonaSeleccion(prev.mesh,hit.faceIndex);
  updateSurfaceOverlay(prev.mesh);updateSurfaceInfo?.();dirty=true;return;
 }
 surfaceDrag={id:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t0:ahora,mesh:hit.object,antes:new Set(surfaceSet(hit.object)),stroke:{saved:false}};
 orbit.enabled=false;renderer.domElement.setPointerCapture(e.pointerId);surfacePaint(e,hit);
},true);
// Pincel sin pulsar (ratón o lápiz cerca de la pantalla): se ve el área antes de marcar.
renderer.domElement.addEventListener('pointermove',e=>{if(surfaceDrag||tool!=='Pincel'||bedMode||e.pointerType==='touch'||e.buttons)return;const hit=surfaceRaycast(e);if(hit&&!explode&&!xray)bisturiPincel.mostrar(e,hit.point,radioPincelSel(hit),normalMundo(hit),$('brushErase').checked);else bisturiPincel.ocultar()});
renderer.domElement.addEventListener('pointerleave',()=>{if(!surfaceDrag)bisturiPincel.ocultar()});
renderer.domElement.addEventListener('pointermove',e=>{if(!surfaceDrag||surfaceDrag.id!==e.pointerId)return;e.preventDefault();e.stopImmediatePropagation();if(tool==='Pincel'&&Math.hypot(e.clientX-surfaceDrag.x,e.clientY-surfaceDrag.y)>5){surfaceDrag.x=e.clientX;surfaceDrag.y=e.clientY;surfacePaint(e)}},true);
let ultimoToquePincel=null;
// Quita de la selección la zona conectada (por aristas) que contiene la cara tocada.
function quitarZonaSeleccion(mesh,f0){
 const sel=surfaceSet(mesh),g=mesh.geometry,P=g.attributes.position,I=g.index,v=(f,k)=>I?I.getX(3*f+k):3*f+k;
 const clave=i=>Math.round(P.getX(i)*1e4)+','+Math.round(P.getY(i)*1e4)+','+Math.round(P.getZ(i)*1e4);
 const porArista=new Map();
 for(const f of sel)for(let k=0;k<3;k++){const a=clave(v(f,k)),b=clave(v(f,(k+1)%3)),e=a<b?a+'|'+b:b+'|'+a;let l=porArista.get(e);if(!l)porArista.set(e,l=[]);l.push(f)}
 const zona=[f0],vista=new Set([f0]);
 for(let i=0;i<zona.length;i++){const f=zona[i];for(let k=0;k<3;k++){const a=clave(v(f,k)),b=clave(v(f,(k+1)%3)),e=a<b?a+'|'+b:b+'|'+a;for(const F of porArista.get(e)||[])if(!vista.has(F)){vista.add(F);zona.push(F)}}}
 for(const f of zona)sel.delete(f);
 status(`Zona deseleccionada (${zona.length} caras).`);
}
function stopSurfaceStroke(e){if(!surfaceDrag||surfaceDrag.id!==e.pointerId)return;if(e.pointerType==='touch')bisturiPincel.ocultar(900);if(tool==='Pincel'&&Math.hypot(e.clientX-surfaceDrag.x0,e.clientY-surfaceDrag.y0)<8&&e.timeStamp-surfaceDrag.t0<500)ultimoToquePincel={t:e.timeStamp,x:e.clientX,y:e.clientY,mesh:surfaceDrag.mesh,antes:surfaceDrag.antes};else ultimoToquePincel=null;e.preventDefault();e.stopImmediatePropagation();try{renderer.domElement.releasePointerCapture(e.pointerId)}catch(_){}surfaceDrag=null;orbit.enabled=true;}
renderer.domElement.addEventListener('pointerup',stopSurfaceStroke,true);renderer.domElement.addEventListener('pointercancel',e=>{if(surfaceDrag?.id===e.pointerId){stopSurfaceStroke(e);surfaceSelector.cancel();status('Trazo interrumpido; se conserva lo marcado. Usa «Deshacer» para revertirlo.')}},true);
function setSurfaceTool(t){if(surfacePreview)clearSurfacePreview();if(touchPlaneActive){touchPlaneActive=false;planeDrag=null;syncPlaneTouchUI();setGuide(false);}if(pegTouchActive)disablePegTouch();setTool(t);$('brushTool').classList.toggle('active',t==='Pincel');$('wandTool').classList.toggle('active',t==='Varita');$('magneticTool').classList.toggle('active',t==='Magnético');status(t==='Pincel'?'Pincel activo: toca o arrastra sobre la malla.':t==='Varita'?'Varita activa: toca una región de color.':'Magnético activo: toca una región; la selección seguirá bordes de forma y color.')}
$('brushTool').onclick=()=>setSurfaceTool('Pincel');$('wandTool').onclick=()=>setSurfaceTool('Varita');$('magneticTool').onclick=()=>setSurfaceTool('Magnético');
function removeBoundaryOverlay(mesh){
 const outline=boundaryOverlays.get(mesh.uuid);
 if(outline){outline.removeFromParent();outline.geometry.dispose();outline.material.dispose();boundaryOverlays.delete(mesh.uuid)}
}
function inspectSelectionBoundary(mesh){
 const g=mesh.geometry,p=g.getAttribute('position'),ix=g.index;
 if(!p)throw Error('La malla no contiene posiciones');
 return selectionBoundary(p.array,ix?ix.array:null,surfaceSelections.get(mesh.uuid)||new Set());
}
function drawSelectionBoundary(mesh){
 removeBoundaryOverlay(mesh);
 if(!boundaryVisible||!surfaceSelections.get(mesh.uuid)?.size)return;
 const result=inspectSelectionBoundary(mesh),array=new Float32Array(result.segments.length*6);
 result.segments.forEach(([a,b],i)=>array.set([...a,...b],i*6));
 if(array.length){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(array,3));
  const lines=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:0xff3f86,depthTest:false,transparent:true,opacity:.98}));
  lines.raycast=()=>{};lines.renderOrder=31;mesh.add(lines);boundaryOverlays.set(mesh.uuid,lines)}
 return result;
}
function toggleSelectionBoundary(){
 boundaryVisible=!boundaryVisible;
 const button=$('boundaryPreviewBtn');button.textContent=boundaryVisible?'Ocultar contorno':'Mostrar contorno';button.setAttribute('aria-pressed',String(boundaryVisible));
 for(const outline of [...boundaryOverlays.keys()]){const mesh=meshes.find(m=>m.uuid===outline);if(mesh)removeBoundaryOverlay(mesh)}
 if(!boundaryVisible)return status('Contornos de selección ocultados.');
 try{
   let report=null;
   for(const mesh of meshes)if(surfaceSelections.get(mesh.uuid)?.size){const result=drawSelectionBoundary(mesh);if(mesh===selected)report=result}
   if(!report)return status('Contorno activado. Selecciona y pinta una parte del modelo.');
   status(`Contorno: ${report.edges} aristas, ${report.components} trazos, ${report.openNodes} extremos abiertos, ${report.branchNodes} ramificaciones. ${report.simpleLoop?'Un bucle simple.':'Revisa la selección antes de separar.'}`);
 }catch(e){status('No se pudo visualizar el contorno: '+e.message)}
}
$('boundaryPreviewBtn').onclick=toggleSelectionBoundary;
function refineSurfaceWithGraph(){
  if(bedMode||explode||xray||!selected)return status('Selecciona primero una figura en el visor normal.');
  const m=selected,faces=surfaceSelections.get(m.uuid);
  try{
    const result=refineOrganicBoundaryLocal(m.geometry,faces);
    if(result.changed){save();surfaceSelections.set(m.uuid,result.faces);updateSurfaceOverlay(m);dirty=true;}
    status(`Ajuste por relieve: ${result.changed} triángulos modificados. Revisa el contorno y pulsa «Verificar separación sin cortar». No se ha cortado la malla.`);
  }catch(e){status('Ajuste de contorno: '+e.message)}
}
// Ajuste atómico: solo conserva el contorno propuesto si las dos mitades
// superan la misma reconstrucción y las mismas comprobaciones que el corte.
function refineAndVerifyOrganicCut(){
  if(bedMode||explode||xray||!selected)return status('Selecciona una figura en el visor normal.');
  const mesh=selected,original=surfaceSelections.get(mesh.uuid);
  if(!original?.size)return status('Pinta primero el cabello o la región que quieres separar.');
  let candidate;
  try{candidate=refineOrganicBoundaryLocal(mesh.geometry,original)}
  catch(e){return status('Ajuste y verificación cancelados: '+e.message)}
  // Solo una sustitución temporal de la selección en memoria, SIN actualizar
  // la superposición visual ni el historial mientras se comprueba el corte.
  surfaceSelections.set(mesh.uuid,candidate.faces);
  let valid=false;
  try{valid=verifySurfaceSeparation()}
  catch(e){status('Error en verificación orgánica: '+e.message)}
  finally{surfaceSelections.set(mesh.uuid,original)}
  if(!valid)return status('Ajuste descartado: la reconstrucción completa no produjo dos sólidos válidos. Se conservó la selección anterior.');
  if(candidate.changed){save();surfaceSelections.set(mesh.uuid,candidate.faces);updateSurfaceOverlay(mesh);dirty=true}
  status('Ajuste verificado: '+candidate.changed+' triángulos corregidos; dos sólidos cerrados y volumen conservado en la simulación. La figura no se ha cortado. Pulsa «Separar selección» para confirmar.');
}
// Recuperación conservadora: ensaya errores pequeños sin comprometer el modelo.
function repairAndVerifyOrganicCut(){
 if(bedMode||explode||xray||!selected)return status('Selecciona una malla en el visor normal.');
 const mesh=selected,original=surfaceSelections.get(mesh.uuid);
 if(!original?.size)return status('Marca primero el cabello o la región deseada.');
 let candidates;try{candidates=organicSelectionRepairCandidates(mesh.geometry,original)}
 catch(e){return status('No se pudo analizar la selección: '+e.message)}
 if(!candidates.length)return status('No se encontraron defectos pequeños que puedan repararse automáticamente.');
 let chosen=null;
 try{
  for(const candidate of candidates){
   surfaceSelections.set(mesh.uuid,candidate.faces);
   let ok=false;try{ok=verifySurfaceSeparation()}catch(_e){ok=false}
   if(ok){chosen=candidate;break}
  }
 }finally{surfaceSelections.set(mesh.uuid,original)}
 if(!chosen)return status('No hubo una reparación verificable; se conserva la selección anterior.');
 save();surfaceSelections.set(mesh.uuid,chosen.faces);updateSurfaceOverlay(mesh);dirty=true;
 status('Selección reparada y verificada: '+chosen.changed+' triángulos corregidos. Pulsa «Separar selección» para confirmar.');
}
$('repairOrganicSelection').onclick=repairAndVerifyOrganicCut;
$('mobileRepairOrganicSelection').onclick=()=>{if(!$('mobileSurfaceSheet').hidden)$('mobileCloseSurface').click();repairAndVerifyOrganicCut()};
$('refineAndVerifyOrganic').onclick=refineAndVerifyOrganicCut;
$('mobileRefineAndVerifyOrganic').onclick=()=>{if(!$('mobileSurfaceSheet').hidden)$('mobileCloseSurface').click();refineAndVerifyOrganicCut()};
$('refineOrganicGraph').onclick=refineSurfaceWithGraph;
$('mobileRefineOrganicGraph').onclick=()=>{if(!$('mobileSurfaceSheet').hidden)$('mobileCloseSurface').click();refineSurfaceWithGraph()};

$('clearSurfaceSelection').onclick=()=>{save();clearSurfaceOverlays();status('Selección visual limpiada.')};
function isolateLargestSurfaceIsland(){
  if(bedMode||!selected)return status('Selecciona primero una malla en el visor del modelo.');
  const mesh=selected,faces=surfaceSelections.get(mesh.uuid);
  if(!faces?.size)return status('Marca una superficie antes de aislar su región principal.');
  let islands;
  try{islands=selectedSurfaceIslands(mesh.geometry,faces)}catch(e){return status('No se pudo analizar la selección: '+e.message)}
  if(islands.length===1)return status('La selección ya forma una única región conectada ('+islands[0].length+' triángulos).');
  save();surfaceSelections.set(mesh.uuid,new Set(islands[0]));updateSurfaceOverlay(mesh);
  dirty=true;
  status('Región principal aislada: '+islands[0].length+' triángulos. Se descartaron '+(islands.length-1)+' islas menores de la selección, sin modificar la figura.');
}
function isolateTouchedSurfaceIsland(){
  if(bedMode||!selected)return status('Selecciona una malla en el visor del modelo.');
  const mesh=selected,faces=surfaceSelections.get(mesh.uuid),anchor=lastSurfaceTouch.get(mesh.uuid);
  if(!faces?.size)return status('Marca primero una región de la figura.');
  if(!Number.isInteger(anchor)||!faces.has(anchor))return status('Toca con Pincel, Varita o Magnético la región que deseas conservar, sin borrar ese triángulo.');
  try{
    const islands=selectedSurfaceIslands(mesh.geometry,faces);
    const island=islandContainingFace(islands,anchor);
    if(!island)return status('La región tocada ya no pertenece a la selección. Vuelve a tocarla.');
    if(islands.length===1)return status('La selección ya corresponde a una región conectada.');
    save();surfaceSelections.set(mesh.uuid,new Set(island));updateSurfaceOverlay(mesh);dirty=true;
    status('Región tocada conservada: '+island.length+' triángulos. Se descartaron '+(islands.length-1)+' regiones adicionales. La malla no se modificó.');
  }catch(err){status('No se pudo aislar la región tocada: '+err.message)}
}
$('isolateTouchedSurfaceIsland').onclick=isolateTouchedSurfaceIsland;
$('mobileIsolateTouchedSurfaceIsland').onclick=isolateTouchedSurfaceIsland;
$('isolateSurfaceIsland').onclick=isolateLargestSurfaceIsland;
$('mobileIsolateSurfaceIsland').onclick=isolateLargestSurfaceIsland;

function adjustSelectedBoundary(direction){
  if(bedMode||!selected||!meshes.includes(selected))return status('Selecciona una malla en el visor del modelo.');
  const mesh=selected,faces=surfaceSelections.get(mesh.uuid);
  if(!faces?.size)return status('Marca primero la superficie que deseas ajustar.');
  try{
    const next=adjustSurfaceBoundary(mesh.geometry,faces,direction);
    if(next.faces.size===faces.size)return status('El borde ya no admite ese ajuste.');
    save();surfaceSelections.set(mesh.uuid,next.faces);
    if(!next.faces.has(lastSurfaceTouch.get(mesh.uuid)))lastSurfaceTouch.delete(mesh.uuid);
    updateSurfaceOverlay(mesh);dirty=true;
    status(direction==='grow'?`Selección ampliada en ${next.added} triángulos.`:`Selección reducida en ${next.removed} triángulos.`);
  }catch(err){status('Borde sin modificar: '+err.message)}
}
$('growSurfaceBoundary').onclick=()=>adjustSelectedBoundary('grow');
$('shrinkSurfaceBoundary').onclick=()=>adjustSelectedBoundary('shrink');
$('mobileGrowSurfaceBoundary').onclick=()=>adjustSelectedBoundary('grow');
$('mobileShrinkSurfaceBoundary').onclick=()=>adjustSelectedBoundary('shrink');
function growOrganicRelief(){
 if(bedMode||!selected||!meshes.includes(selected))return status('Selecciona una malla en el visor.');
 const mesh=selected,faces=surfaceSelections.get(mesh.uuid);
 if(!faces?.size)return status('Marca primero el cabello o la región que deseas ampliar.');
 try{
  const next=growToRidge(mesh.geometry,faces,{
   maxAngleDeg:Number($('magneticAngle').value),maxDistance:Number($('magneticReach').value),
   maxCumulativeBendDeg:Math.min(180,Math.max(45,Number($('magneticAngle').value)*2.5))
  });
  if(!next.added)return status('No hay más caras que cumplan el límite de relieve y alcance.');
  save();surfaceSelections.set(mesh.uuid,next.faces);updateSurfaceOverlay(mesh);dirty=true;
  status(`Crecimiento por relieve: ${next.added} triángulos añadidos. La curvatura acumulada está limitada; revisa el contorno antes de separar.`);
 }catch(err){status('No se modificó la selección: '+err.message)}
}
$('growOrganicRelief').onclick=growOrganicRelief;
$('mobileGrowOrganicRelief').onclick=growOrganicRelief;



// Separación conservadora de un componente ya cerrado en la malla. No inventa tapas para parches abiertos.
let previewOnlySeparation=false;
let separationPreviewPassed=false;
function verifySurfaceSeparation(){separationPreviewPassed=false;previewOnlySeparation=true;try{separateClosedSurface()}finally{previewOnlySeparation=false}return separationPreviewPassed}
function separateClosedSurface(){if(surfacePreview)clearSurfacePreview();
  if(bedMode)return status('Regresa al visor del modelo para separar.');
  if(!selected||!meshes.includes(selected))return status('Selecciona una malla con triángulos marcados.');
  if(explode||xray)return status('Desactiva Explosión y Rayos X antes de separar.');
  const source=selected,faces=surfaceSelections.get(source.uuid),total=surfaceMeshTriangles(source);
  if(!faces?.size)return status('Marca primero una región con el pincel o la varita.');
  if(faces.size>=total)return status('La selección abarca toda la malla. No queda otra pieza para separar.');
  // Evita separaciones ambiguas cuando el pincel ha marcado islas independientes.
  try{const islands=selectedSurfaceIslands(source.geometry,faces);
    if(islands.length!==1)return status('Hay '+islands.length+' regiones separadas en la selección. Usa «Aislar región principal» antes de separar.');
  }catch(e){return status('Selección no apta para separar: '+e.message)}

  // Primero comprueba la costura real entre superficies; nunca corta a través de agujeros.
  let seam;
  try { seam=inspectOrganicSeam(source.geometry,faces); }
  catch(e){return status('No es posible separar esta región: '+e.message)}
  if(total>250000)return status('Separación limitada a 250 000 triángulos por malla.');
  const g=source.geometry,pos=g.getAttribute('position'),idx=g.index;
  if(!pos||!pos.itemSize||pos.itemSize!==3)return status('La malla no contiene posiciones válidas.');
  // Los vértices se cuantizan solo para comprobar cierres. Una tolerancia pequeña evita unir piezas próximas.
  g.computeBoundingBox();const size=g.boundingBox.getSize(new THREE.Vector3()).length();
  const eps=Math.max(size*1e-7,1e-7);
  const quant=(x,y,z)=>[x,y,z].map(v=>Math.round(v/eps)).join(',');
  const edgeCounts=[new Map(),new Map()];
  const matGroups=[[],[]];
  for(let f=0;f<total;f++){
    const side=faces.has(f)?0:1;
    const vertices=[];
    for(let j=0;j<3;j++){
      const vi=idx?idx.getX(f*3+j):f*3+j;
      if(vi>=pos.count)return status('La malla contiene índices inválidos.');
      const key=quant(pos.getX(vi),pos.getY(vi),pos.getZ(vi));vertices.push(key);
    }
    if(new Set(vertices).size!==3)return status('Se encontraron triángulos degenerados; no se realizó separación.');
    for(let k=0;k<3;k++){
      const a=vertices[k],b=vertices[(k+1)%3],key=a<b?a+'|'+b:b+'|'+a;
      edgeCounts[side].set(key,(edgeCounts[side].get(key)||0)+1);
    }
    if(Array.isArray(source.material)){
      const offset=f*3;
      const group=g.groups.find(v=>offset>=v.start&&offset<v.start+v.count);
      matGroups[side].push(group?.materialIndex||0);
    }
  }
  const closed=counts=>counts.size>0&&[...counts.values()].every(n=>n===2);
  let caps=null,capKind=null;
  if(!closed(edgeCounts[0])||!closed(edgeCounts[1])){
    try{const closure=buildSelectionCaps(g,faces,THREE);caps=closure.caps;capKind=closure.kind}
    catch(e){return status('No se puede cerrar esta selección: '+e.message)}
  }
  // La extracción utilizada en el corte es ahora la misma que se ensaya con STL.
  const faceSets=[[],[]];
  for(let f=0;f<total;f++)faceSets[faces.has(f)?0:1].push(f);
  const build=(side)=>extractOrganicPieceGeometry(g,faceSets[side],THREE,{
    materialIndices:Array.isArray(source.material)?matGroups[side]:null
  });
  let geometries;
  try{geometries=[build(0),build(1)];if(caps)geometries=geometries.map((geometry,i)=>appendCap(geometry,caps[i],THREE));}catch(e){status('No se separó la selección: '+e.message);return}
  try{
    requireClosedResult(geometries[0],'Selección');
    requireClosedResult(geometries[1],'Resto');
    requireSingleSolid(geometries[0],'Selección');
    requireSingleSolid(geometries[1],'Resto');
    // Además de ser cerradas, ambas piezas deben conservar el volumen de la figura.
    // Esto detecta tapas invertidas y pérdidas de material que un simple conteo
    // de aristas manifold podría pasar por alto.
    assertCutVolumeConservation(g,geometries[0],geometries[1],{
      relativeTolerance:0.005,absoluteTolerance:1e-5
    });
  }catch(e){
    geometries.forEach(part=>part.dispose());
    status('Separación cancelada: '+e.message);
    return;
  }
  if(previewOnlySeparation){
    // Misma reconstrucción y validaciones que el corte definitivo, sin alterar
    // historial, selección, camas ni la figura original.
    const details=caps?'con tapa de costura '+capKind:'por componentes ya cerrados';
    const triangles=geometries.map(part=>part.getAttribute('position').count/3);
    geometries.forEach(part=>part.dispose());
    separationPreviewPassed=true;
    status('Verificación superada '+details+'. Piezas previstas: '+triangles.map(n=>Math.round(n)).join(' y ')+' triángulos. Puedes confirmar la separación; comprueba los STL finales en el laminador.');
    return;
  }
  save();(transform.detach(),gizmoTarget=null);clearSurfaceOverlays();
  const make=(geometry,suffix)=>{
    const part=new THREE.Mesh(geometry,source.material);
    part.name=source.name+' — '+suffix;
    part.position.copy(source.position);part.quaternion.copy(source.quaternion);part.scale.copy(source.scale);
    part.visible=source.visible;source.parent.add(part);
    basePositions.set(part.uuid,part.position.clone());originalMaterials.set(part.uuid,part.material);
    return part;
  };
  const a=make(geometries[0],'selección'),b=make(geometries[1],'resto');
  const index=meshes.indexOf(source);meshes.splice(index,1,a,b);source.removeFromParent();
  for(const bed of beds){
    if(!bed.items.includes(source.uuid))continue;
    bed.items=bed.items.filter(id=>id!==source.uuid);
    delete bed.placements[source.uuid];
    // Dejamos ambas piezas pendientes de ubicación manual para evitar superposición en la cama.
    // No declarar que ambas piezas están colocadas en la misma coordenada:
    // esa superposición impediría exportar la cama con seguridad.
    // Quedan fuera de las camas hasta que el usuario las distribuya.
  }
  selected=a;dirty=true;cutPair=null;syncResultButtons();refreshBeds();updateList();updateStats();fit();
  status(caps?'Separación con costura '+capKind+' y dos sólidos cerrados. Distribuye las nuevas piezas en las camas; revisa sus superficies en el laminador.':'Separadas dos mallas cerradas. Distribuye las nuevas piezas en las camas y comprueba dimensiones.');
}
$('verifySurfaceSeparation').onclick=verifySurfaceSeparation;
$('mobileVerifySurfaceSeparation').onclick=()=>{if(!$('mobileSurfaceSheet').hidden)$('mobileCloseSurface').click();verifySurfaceSeparation()};
$('separateSurfaceSelection').onclick=()=>separateClosedSurface();
(function setupMobileSurface(){const panel=$('mobileSurfaceSheet'),back=$('mobileSurfaceBackdrop');const close=()=>{panel.hidden=true;back.hidden=true;$('mobileSurface').setAttribute('aria-expanded','false');document.body.classList.toggle('mobile-sheet-open',!$('mobileCutSheet').hidden);$('mobileSurface').focus()};$('mobileSurface').setAttribute('aria-expanded','false');$('mobileSurface').onclick=()=>{document.dispatchEvent(new CustomEvent('bisturi:close-mobile-panels',{detail:{except:'surface'}}));panel.hidden=false;back.hidden=false;$('mobileSurface').setAttribute('aria-expanded','true');document.body.classList.add('mobile-sheet-open');$('mobileCloseSurface').focus()};document.addEventListener('bisturi:close-mobile-panels',e=>{if(e.detail?.except!=='surface'&&!panel.hidden)close()});$('mobileCloseSurface').onclick=close;back.onclick=close;$('mobileBrush').onclick=()=>{setSurfaceTool('Pincel');close()};$('mobileWand').onclick=()=>{setSurfaceTool('Varita');close()};$('mobileMagnetic').onclick=()=>{setSurfaceTool('Magnético');close()};$('mobileSurfaceClear').onclick=()=>{$('clearSurfaceSelection').click();close()};$('mobileSeparateSurface').onclick=()=>{close();separateClosedSurface()};for(const [a,b] of [['mobileBrushRadius','brushRadius'],['mobileWandTolerance','wandTolerance'],['mobileMagneticAngle','magneticAngle'],['mobileMagneticColor','magneticColor'],['mobileMagneticReach','magneticReach'],['mobileBrushErase','brushErase']]){$(a).addEventListener('input',()=>{$(b)[$(a).type==='checkbox'?'checked':'value']=$(a)[$(a).type==='checkbox'?'checked':'value']})}})();
// Barrera de seguridad: ninguna operación experimental sustituye una malla
// si la topología de sus resultados es abierta, degenerada o no verificable.
function requireClosedResult(geometry,label){
  const r=analyzeMeshGeometry(geometry,{tolerance:1e-6,maxTriangles:4000000});
  if(!r.ok)throw new Error(`${label}: resultado no seguro (${r.reason||r.level}; bordes ${r.boundary??'?'}, no manifold ${r.nonManifold??'?'}, degenerados ${r.degenerate??'?'}). Se conserva el original.`);
  return r;
}
let avisoExport='';
function status(t){try{esperaPorAviso(t)}catch(e){}if(avisoExport&&!/^Error/.test(t)&&/descargad|exportad|STL/.test(t)){t+=' '+avisoExport;avisoExport=''}$('status').textContent=t}
function snapshot(){return {items:meshes.map(m=>({m,g:m.geometry,mat:m.material,parent:m.parent,p:m.position.toArray(),r:m.rotation.toArray().slice(0,3),s:m.scale.toArray(),visible:m.visible})),beds:beds.map(b=>({...b,items:[...b.items],placements:structuredClone(b.placements)})),nextBedId,activeBed,selected:selected?.uuid||null,surfaces:[...surfaceSelections.entries()].map(([id,set])=>[id,[...set]]),surfaceTouches:[...lastSurfaceTouch.entries()],rootPosition:root.position.toArray(),rootScale:root.scale.toArray(),rootQuaternion:root.quaternion.toArray(),explode,xray,explodeOrigins:[...explodeOrigins.entries()].map(([id,v])=>[id,v.toArray()])}}
// Mientras se calcula algo largo no se puede deshacer, borrar ni cambiar de modelo: se perdería el cálculo.
function trabajoEnCurso(){return esperas>0||!!window.bisturiInteligente?.estado?.ocupado}
function avisoOcupado(){window.dispatchEvent(new CustomEvent('bisturi-aviso',{detail:{texto:'Espera a que termine el cálculo.'}}))}
document.addEventListener('click',e=>{const b=e.target.closest?.('button,input');if(!b||!trabajoEnCurso())return;
  if(!/^(newBtn|confirmNew|openBtn|demo\w*Btn|agregarSi|agregarNo|scaleBtn|inicioNuevo|inicioAbrir)$/.test(b.id)&&!b.closest('#openBtn,#inicioAbrir'))return;
  e.preventDefault();e.stopImmediatePropagation();avisoOcupado()},true);
function save(){undo.push(snapshot());if(undo.length>50)undo.shift();redo=[];dirty=true}
function applyVisualState(){meshes.forEach(m=>{const mats=Array.isArray(m.material)?m.material:[m.material];mats.forEach(mat=>{if(!mat)return;mat.transparent=xray;mat.opacity=xray?.35:1;mat.depthWrite=!xray;mat.needsUpdate=true})});$('xrayBtn').classList.toggle('active',xray);$('explodeBtn').classList.toggle('active',explode)}
function restore(s){clearSurfaceOverlays();disablePegTouch();pegCustomOffsets=null;pegAutoInfo=null;clearPegMarkers();touchPlaneActive=false;syncPlaneTouchUI();setGuide(false);cutPair=null;syncResultButtons();(transform.detach(),gizmoTarget=null);const desired=new Set(s.items.map(v=>v.m));for(const m of meshes)if(!desired.has(m))m.removeFromParent();meshes=s.items.map(v=>v.m);for(const v of s.items){if(v.m.parent!==v.parent)v.parent.add(v.m);v.m.geometry=v.g;if(v.mat)v.m.material=v.mat;v.m.position.fromArray(v.p);v.m.rotation.set(...v.r);v.m.scale.fromArray(v.s);v.m.visible=v.visible!==false}root.position.fromArray(s.rootPosition||[0,0,0]);root.scale.fromArray(s.rootScale||[1,1,1]);root.quaternion.fromArray(s.rootQuaternion||[0,0,0,1]);explode=!!s.explode;xray=!!s.xray;explodeOrigins=new Map((s.explodeOrigins||[]).map(([id,v])=>[id,new THREE.Vector3().fromArray(v)]));beds=s.beds.map(b=>({...b,items:[...b.items],placements:structuredClone(b.placements)}));nextBedId=s.nextBedId||Math.max(...beds.map(b=>b.id),0)+1;activeBed=beds.some(b=>b.id===s.activeBed)?s.activeBed:beds[0].id;selected=meshes.find(m=>m.uuid===s.selected)||null;modelLoaded=meshes.length>0;for(const [id,faces] of (s.surfaces||[])){const mesh=meshes.find(m=>m.uuid===id);if(mesh){surfaceSelections.set(id,new Set(faces));updateSurfaceOverlay(mesh)}}for(const [id,face] of (s.surfaceTouches||[]))if(surfaceSelections.get(id)?.has(face))lastSurfaceTouch.set(id,face);applyVisualState();refreshBeds();updateList();updateStats();if(bedMode)updateBedStage();if(selected&&tool==='Mover'&&!bedMode&&!explode)attachGizmo(selected);syncResultButtons()}
function undoStep(){if(trabajoEnCurso())return avisoOcupado();if(window.bisturiInteligente?.deshacer?.())return;if(vistaActiva){cerrarVista(false);status('Vista previa cerrada; no se cortó nada.');return}if(!undo.length)return;redo.push(snapshot());restore(undo.pop());status('Acción deshecha.')}
function redoStep(){if(trabajoEnCurso())return avisoOcupado();if(window.bisturiInteligente?.rehacer?.())return;if(vistaActiva)cerrarVista(false);if(!redo.length)return;undo.push(snapshot());restore(redo.pop());status('Acción rehecha.')}
function clear(){window.bisturiInteligente?.salir?.();if($('importDiagnosis'))$('importDiagnosis').textContent='Carga un modelo para comprobar sus mallas.';clearSurfaceOverlays();disablePegTouch();pegCustomOffsets=null;pegAutoInfo=null;clearPegMarkers();touchPlaneActive=false;syncPlaneTouchUI();setGuide(false);cutPair=null;syncResultButtons();leaveBed();(transform.detach(),gizmoTarget=null);root.clear();root.position.set(0,0,0);root.rotation.set(0,0,0);root.scale.set(1,1,1);meshes=[];selected=null;undo=[];redo=[];basePositions.clear();explodeOrigins.clear();originalMaterials.clear();modelLoaded=false;dirty=false;explode=false;xray=false;applyVisualState();updateList();updateStats();resetBeds()}
function prepare(object,name,agregar=false){if(agregar&&modelLoaded){agregarObjeto(object,name);return}clear();root.add(object);root.updateMatrixWorld(true);apoyarEnCama(object);object.traverse(child=>{if(!child.isMesh)return;if(!child.geometry?.attributes?.position)return;const mat=child.material;if(Array.isArray(mat))child.material=mat.map(m=>m.clone());else child.material=mat?.clone()||new THREE.MeshStandardMaterial({color:0x4da7eb});child.name=child.name||`Pieza ${meshes.length+1}`;meshes.push(child);originalMaterials.set(child.uuid,child.material);basePositions.set(child.uuid,child.position.clone());});modelLoaded=meshes.length>0;loadRaycastAcceleration().then(ok=>{if(ok&&modelLoaded)accelerateSurfaceMeshes(meshes)});$('projectName').value=name;fit();updateList();updateStats();refreshBeds();status(`${meshes.length} objeto(s) de malla cargado(s). Se pueden inspeccionar aunque tengan defectos.`);dirty=true;diagnoseAfterImport()}
// Agregar otro objeto al proyecto abierto: se coloca a la derecha de lo que ya hay, apoyado a la misma altura y a su tamaño real.
function agregarObjeto(object,name){save();root.updateMatrixWorld(true);const antes=new THREE.Box3().setFromObject(root);
  object.updateMatrixWorld(true);const caja=new THREE.Box3().setFromObject(object);
  if(!antes.isEmpty()&&!caja.isEmpty()){const hueco=Math.max(5,.08*Math.max(antes.getSize(new THREE.Vector3()).x,caja.getSize(new THREE.Vector3()).x));
    object.position.add(new THREE.Vector3(antes.max.x+hueco-caja.min.x,antes.min.y-caja.min.y,(antes.min.z+antes.max.z)/2-(caja.min.z+caja.max.z)/2));object.updateMatrixWorld(true)}
  root.attach(object);root.updateMatrixWorld(true);const nuevas=[];
  object.traverse(child=>{if(!child.isMesh)return;if(!child.geometry?.attributes?.position)return;const mat=child.material;if(Array.isArray(mat))child.material=mat.map(m=>m.clone());else child.material=mat?.clone()||new THREE.MeshStandardMaterial({color:0x4da7eb});child.name=child.name||`${name} ${nuevas.length+1}`;meshes.push(child);nuevas.push(child);originalMaterials.set(child.uuid,child.material);basePositions.set(child.uuid,child.position.clone());});
  modelLoaded=meshes.length>0;applyVisualState();loadRaycastAcceleration().then(ok=>{if(ok&&modelLoaded)accelerateSurfaceMeshes(nuevas)});selected=nuevas[0]||selected;fit();updateList();updateStats();refreshBeds();status(`Se agregó «${name}» (${nuevas.length} malla(s)). Ahora hay ${meshes.length} pieza(s) en el proyecto.`);dirty=true;diagnoseAfterImport()}
// Figura diminuta (casi siempre un archivo en metros o centímetros): la holgura no cabe y la separación no
// terminaría nunca. Se ofrece cambiar la altura ahí mismo.
async function figuraPequena(mm){
  const k=await preguntarTamano(root,$('projectName').value||'modelo');
  if(k!==1){const b=new THREE.Box3().setFromObject(root),y=b.getSize(new THREE.Vector3()).y*k;$('height').value=String(Number((unidadMedida()==='cm'?y/10:y).toPrecision(6)));$('scaleBtn').click();setTimeout(()=>window.dispatchEvent(new CustomEvent('bisturi-aviso',{detail:{tipo:'bien',texto:'Tamaño cambiado. Toca otra vez «Separación inteligente».'}})),50)}
  else status(`No se puede separar: la pieza mide solo ${mm.toLocaleString('es',{maximumFractionDigits:1})} mm y la holgura no cabe. Cámbiale la altura en «Proyecto».`);
}
// Con un modelo abierto, al abrir otro archivo se pregunta si se agrega al proyecto o lo reemplaza (proyecto nuevo).
function preguntarAgregar(files){const w=$('agregarAviso');if(!w){loadFile(files);return}
  w.hidden=false;const cerrar=()=>{w.hidden=true;$('agregarSi').onclick=$('agregarNo').onclick=$('agregarCancelar').onclick=null};
  $('agregarSi').onclick=()=>{cerrar();loadFile(files,{agregar:true})};
  $('agregarNo').onclick=()=>{cerrar();loadFile(files)};
  $('agregarCancelar').onclick=()=>{cerrar();status('No se abrió ningún archivo.')}}
let bvhTimer=0;function scheduleAcceleration(){clearTimeout(bvhTimer);bvhTimer=setTimeout(()=>loadRaycastAcceleration().then(async ok=>{if(!ok||!modelLoaded)return;
  // Preparar la búsqueda rápida de una pieza grande tarda: se muestra el reloj de arena mientras tanto.
  const grande=meshes.some(m=>{const g=m.geometry,p=g?.attributes?.position;if(!p||g.boundsTree)return false;const n=(g.index?g.index.count:p.count)/3;return n>=300000&&n<=4000000});
  if(grande){espera(true,'Preparando la pieza…');await pintarEspera()}
  try{accelerateSurfaceMeshes(meshes)}finally{if(grande)espera(false)}}),400);}
// Cambiar el nombre: con la pieza seleccionada, tocar su nombre, escribir y pulsar Enter.
function renombrar(m,span){
  const input=document.createElement('input');input.type='text';input.className='piece-rename';input.value=m.name;input.maxLength=80;input.setAttribute('aria-label','Nombre de la pieza');
  let hecho=false;const fin=ok=>{if(hecho)return;hecho=true;const v=input.value.trim();if(ok&&v&&v!==m.name){m.name=v;status(`Pieza renombrada: ${v}`)}updateList();refreshBeds()};
  input.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();fin(true)}else if(e.key==='Escape'){e.preventDefault();fin(false)}};
  input.onblur=()=>fin(true);input.onclick=e=>e.stopPropagation();
  span.replaceWith(input);input.focus();input.select();
}
// ---------- Color de impresión de una pieza ----------
const COLORES_IMPRESION=[['Blanco','#ffffff'],['Negro','#1d1d1f'],['Gris','#8c8f94'],['Rojo','#d7263d'],['Naranja','#f28c28'],['Amarillo','#f5d547'],['Verde','#3bb273'],['Azul','#2e6fd9'],['Celeste','#58b7f6'],['Morado','#7b4fc9'],['Rosa','#f27bb0'],['Marrón','#8b5a2b'],['Piel','#f2c6a0'],['Dorado','#c9a227']];
// Color real de la pieza: el que cubre casi toda su superficie (90 %), sin contar las caras que dejó un corte.
function hexPieza(m){
  const mats=Array.isArray(m.material)?m.material:[m.material];let usados=mats;
  if(mats.length>1){
    const g=m.geometry,P=g.attributes.position,ix=g.index,cara=faceMaterials(g),area=mats.map(()=>0),v=[0,1,2].map(()=>new THREE.Vector3());
    for(let f=0;f<cara.length;f++){for(let k=0;k<3;k++)v[k].fromBufferAttribute(P,ix?ix.getX(3*f+k):3*f+k);area[cara[f]]=(area[cara[f]]||0)+v[1].sub(v[0]).cross(v[2].sub(v[0])).length()}
    usados=mats.filter((x,i)=>area[i]>0);const piel=usados.filter(x=>!x?.userData?.bisturiTapa);if(piel.length)usados=piel;
    const suma=new Map();let total=0;for(const x of usados){const a=area[mats.indexOf(x)],h=x?.color?.getHexString?.();suma.set(h,(suma.get(h)||0)+a);total+=a}
    for(const [h,a] of suma)if(a>=.9*total)usados=usados.filter(x=>x?.color?.getHexString?.()===h);
  }
  usados=usados.filter(Boolean);if(!usados.length||usados.some(x=>x.map||x.vertexColors))return null;
  const n=new Set(usados.map(x=>'#'+x.color?.getHexString?.()));return n.size===1?[...n][0]:null}
function colorPieza(m){const h=hexPieza(m);return h?nombreColor(h):'varios_colores'}
function nombreColor(hex){hex=hex.toLowerCase();const c=COLORES_IMPRESION.find(x=>x[1]===hex);return c?c[0]:hex.replace('#','')}
// Pinta la pieza entera de un color (un solo material). La geometría nueva comparte los datos con la
// anterior; «Deshacer» devuelve geometría y material.
function pintarPiezaEntera(m,hex,{guardar=true,callado=false}={}){
  if(guardar)save();
  const g0=m.geometry,g=new THREE.BufferGeometry();
  for(const [k,a] of Object.entries(g0.attributes))g.setAttribute(k,a);
  if(g0.index)g.setIndex(g0.index);
  g.userData={...g0.userData};
  const n=g0.index?g0.index.count:g0.attributes.position.count;g.addGroup(0,n,0);
  g.boundingBox=g0.boundingBox;g.boundingSphere=g0.boundingSphere;
  const viejo=Array.isArray(m.material)?m.material[0]:m.material;
  m.geometry=g;m.material=new THREE.MeshStandardMaterial({color:new THREE.Color(hex),roughness:.6,metalness:0,side:viejo?.side??THREE.DoubleSide,name:nombreColor(hex)});
  updateList();if(!callado)status(`«${m.name}» pintada de ${nombreColor(hex)}. Se exporta así en el 3MF con colores.`);
}
function abrirPaletaPieza(m,ancla){
  document.querySelector('.paleta-pieza')?.remove();
  const caja=document.createElement('div');caja.className='paleta-pieza';caja.setAttribute('role','dialog');caja.setAttribute('aria-label','Color de '+m.name);
  for(const [nombre,hex] of COLORES_IMPRESION){const b=document.createElement('button');b.type='button';b.title=nombre;b.setAttribute('aria-label',nombre);b.style.background=hex;b.onclick=()=>{caja.remove();pintarPiezaEntera(m,hex)};caja.append(b)}
  const otro=document.createElement('label');otro.className='paleta-otro';otro.title='Otro color';otro.textContent='Otro';const inp=document.createElement('input');inp.type='color';
  const mat0=Array.isArray(m.material)?m.material[0]:m.material;inp.value='#'+(mat0?.color?.getHexString?.()||'58b7f6');
  inp.onchange=()=>{caja.remove();pintarPiezaEntera(m,inp.value)};otro.append(inp);caja.append(otro);
  document.body.append(caja);
  const r=ancla.getBoundingClientRect();caja.style.left=Math.max(8,Math.min(innerWidth-caja.offsetWidth-8,r.left))+'px';caja.style.top=(r.bottom+6+caja.offsetHeight>innerHeight?Math.max(8,r.top-caja.offsetHeight-6):r.bottom+6)+'px';
  const fuera=e=>{if(!caja.contains(e.target)){caja.remove();removeEventListener('pointerdown',fuera,true)}};
  setTimeout(()=>addEventListener('pointerdown',fuera,true),0);
}
// ---------- Placa de relleno (hueco de una rueda o un marco) ----------
// Se toca la parte que rodea el hueco (neumático, llanta, marco…). Su dirección más delgada da el
// plano; la parte se proyecta en ese plano, se «echa agua» desde fuera y todo lo que el agua no
// alcanza (la parte y sus huecos) es la placa. La placa sigue la forma del hueco (redonda, cuadrada,
// la que sea), se mete en el plano medio del marco y se recorta un poco por fuera para no asomar.
let rueda=null;
function ejesPrincipales(C){ // Jacobi 3×3: autovalores y autovectores (columnas) de una matriz simétrica
  const a=C.map(r=>r.slice()),v=[[1,0,0],[0,1,0],[0,0,1]];
  for(let it=0;it<50;it++){let p=0,q=1;if(Math.abs(a[0][2])>Math.abs(a[p][q]))q=2;if(Math.abs(a[1][2])>Math.abs(a[p][q])){p=1;q=2}
    if(Math.abs(a[p][q])<1e-12)break;const th=(a[q][q]-a[p][p])/(2*a[p][q]),t=Math.sign(th||1)/(Math.abs(th)+Math.sqrt(th*th+1)),c=1/Math.sqrt(t*t+1),sn=t*c;
    for(let k=0;k<3;k++){const x=a[k][p],y=a[k][q];a[k][p]=c*x-sn*y;a[k][q]=sn*x+c*y}for(let k=0;k<3;k++){const x=a[p][k],y=a[q][k];a[p][k]=c*x-sn*y;a[q][k]=sn*x+c*y}
    for(let k=0;k<3;k++){const x=v[k][p],y=v[k][q];v[k][p]=c*x-sn*y;v[k][q]=sn*x+c*y}}
  return [0,1,2].map(i=>({val:a[i][i],vec:new THREE.Vector3(v[0][i],v[1][i],v[2][i])})).sort((x,y)=>x.val-y.val);
}
const partesCache=new WeakMap();
// Parte suelta (caras que comparten vértices) que contiene la cara tocada, en coordenadas locales.
function parteSueltaDe(m,cara){
  let c=partesCache.get(m.geometry);
  if(!c){
    const sopa=soupInFrame(m,new THREE.Matrix4()),w=soldarNucleo(sopa,1e-6),P=w.malla.pos,T=w.malla.tri,nv=P.length/3,par=new Int32Array(nv);for(let i=0;i<nv;i++)par[i]=i;
    const raiz=x=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x]}return x};
    for(let f=0;f<T.length/3;f++){const a=raiz(T[3*f]);par[raiz(T[3*f+1])]=a;par[raiz(T[3*f+2])]=a}
    const deCara=new Int32Array(sopa.length/9).fill(-1);for(let f=0;f<w.origen.length;f++)deCara[w.origen[f]]=raiz(T[3*f]);
    const caraRaiz=new Int32Array(T.length/3);for(let f=0;f<caraRaiz.length;f++)caraRaiz[f]=raiz(T[3*f]);
    c={P,T,deCara,caraRaiz};partesCache.set(m.geometry,c);
  }
  const r=c.deCara[cara];if(r<0)return null;
  const caras=[];for(let f=0;f<c.caraRaiz.length;f++)if(c.caraRaiz[f]===r)caras.push(f);
  return {P:c.P,T:c.T,caras};
}
function analizarRueda(hit){
  const m=hit.object,parte=parteSueltaDe(m,hit.faceIndex);if(!parte||parte.caras.length<8)return status('No se pudo leer esa parte. Toca el borde que rodea el hueco (neumático, llanta o marco).');
  const {P,T,caras}=parte,usados=new Set();for(const f of caras)for(let k=0;k<3;k++)usados.add(T[3*f+k]);
  const n=usados.size,cen=new THREE.Vector3();for(const v of usados)cen.x+=P[3*v],cen.y+=P[3*v+1],cen.z+=P[3*v+2];cen.divideScalar(n);
  const C=[[0,0,0],[0,0,0],[0,0,0]];for(const v of usados){const d=[P[3*v]-cen.x,P[3*v+1]-cen.y,P[3*v+2]-cen.z];for(let a=0;a<3;a++)for(let b=0;b<3;b++)C[a][b]+=d[a]*d[b]/n}
  const E=ejesPrincipales(C),s=E.map(e=>Math.sqrt(Math.max(0,e.val)));
  if(!(s[0]/s[1]<0.6))return status('Esa parte no es plana. Toca el borde plano que rodea el hueco (neumático, llanta o marco).');
  const N=E[0].vec.normalize(),U=E[2].vec.normalize(),V=new THREE.Vector3().crossVectors(N,U);
  // Proyección en el plano (u, v) y rasterizado en una rejilla.
  let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;const uv=new Map();
  for(const v of usados){const x=P[3*v]-cen.x,y=P[3*v+1]-cen.y,z=P[3*v+2]-cen.z,a=x*U.x+y*U.y+z*U.z,b=x*V.x+y*V.y+z*V.z;uv.set(v,[a,b]);if(a<u0)u0=a;if(a>u1)u1=a;if(b<v0)v0=b;if(b>v1)v1=b}
  const lado=Math.max(u1-u0,v1-v0),h=Math.max(lado/500,0.05),pad=3,nx=Math.ceil((u1-u0)/h)+2*pad+1,ny=Math.ceil((v1-v0)/h)+2*pad+1,ox=u0-pad*h,oy=v0-pad*h;
  const G=new Uint8Array(nx*ny);
  for(const f of caras){
    const [a,b,c]=[0,1,2].map(k=>uv.get(T[3*f+k])),ax=(a[0]-ox)/h,ay=(a[1]-oy)/h,bx=(b[0]-ox)/h,by=(b[1]-oy)/h,cx=(c[0]-ox)/h,cy=(c[1]-oy)/h;
    const L=Math.max(Math.hypot(bx-ax,by-ay),Math.hypot(cx-ax,cy-ay),Math.hypot(cx-bx,cy-by)),k=Math.max(1,Math.ceil(L/0.45));
    for(let i=0;i<=k;i++)for(let j=0;i+j<=k;j++){const s1=i/k,t1=j/k,x=Math.floor(ax+(bx-ax)*s1+(cx-ax)*t1),y=Math.floor(ay+(by-ay)*s1+(cy-ay)*t1);G[y*nx+x]=1}
  }
  // Agua desde fuera (4 vecinos).
  const Q=new Int32Array(nx*ny);let hd=0,tl=0;const meter=q=>{if(!G[q]){G[q]=2;Q[tl++]=q}};
  for(let x=0;x<nx;x++){meter(x);meter((ny-1)*nx+x)}for(let y=0;y<ny;y++){meter(y*nx);meter(y*nx+nx-1)}
  while(hd<tl){const q=Q[hd++],x=q%nx,y=(q/nx)|0;if(x>0)meter(q-1);if(x<nx-1)meter(q+1);if(y>0)meter(q-nx);if(y<ny-1)meter(q+nx)}
  let hueco=0;for(let q=0;q<G.length;q++){if(G[q]===0)hueco++;G[q]=G[q]===2?0:1}
  if(hueco*h*h<lado*lado*0.01)return status('Esa parte no tiene un hueco que rellenar. Toca el borde que rodea el hueco (neumático, llanta o marco).');
  // Plano medio del marco a lo largo de la normal.
  let w0=Infinity,w1=-Infinity;for(const v of usados){const d=(P[3*v]-cen.x)*N.x+(P[3*v+1]-cen.y)*N.y+(P[3*v+2]-cen.z)*N.z;if(d<w0)w0=d;if(d>w1)w1=d}
  quitarVistaRueda();
  rueda={m,cen:cen.clone().addScaledVector(N,(w0+w1)/2),N,U,V,G,nx,ny,ox,oy,h,T:Math.min(1.2,Math.max(0.4,(w1-w0)*0.8)),borde:0.4,color:faceMaterials(m.geometry)[hit.faceIndex]||0};
  mostrarVistaRueda();barraRueda(true);
  status('Hueco encontrado. Ajusta el grosor y el borde si hace falta y pulsa «Aplicar».');
}
// Placa: la máscara recortada «borde» mm por fuera, con el contorno de cada trozo como forma extruida.
function geometriaPlaca(){
  const {G,nx,ny,ox,oy,h,N,U,V,cen,T}=rueda,k=Math.max(1,Math.round(rueda.borde/h));
  let M=G.slice();
  for(let it=0;it<k;it++){const M2=M.slice();for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){const q=y*nx+x;if(M[q]&&(!M[q-1]||!M[q+1]||!M[q-nx]||!M[q+nx]))M2[q]=0}M=M2}
  // Contornos con «marching squares» sobre las esquinas de las celdas.
  const lleno=(x,y)=>x>=0&&y>=0&&x<nx&&y<ny&&M[y*nx+x]===1,visto=new Set(),formas=[];
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    if(!lleno(x,y)||lleno(x,y-1)||visto.has(x+','+y))continue;
    // Recorrido del borde con la pieza a la izquierda, empezando por la arista de abajo de (x,y).
    const pts=[];let cx=x,cy=y,dir=0;const dx=[1,0,-1,0],dy=[0,1,0,-1];let px=x,py=y,pasos=0;
    // esquina inicial (x, y) en coordenadas de esquina; se avanza por aristas con lleno a la izquierda
    let ex=x,ey=y;const ini=ex+','+ey+','+dir;
    do{
      pts.push([ex,ey]);if(dir===0)visto.add(ex+','+ey);
      ex+=dx[dir];ey+=dy[dir];
      // en la esquina (ex,ey): celdas alrededor según dirección; girar a la izquierda si se puede, si no recto, si no derecha
      const celda=(d)=>{ // celda a la izquierda de avanzar en dirección d desde (ex,ey)
        if(d===0)return lleno(ex,ey);if(d===1)return lleno(ex-1,ey);if(d===2)return lleno(ex-1,ey-1);return lleno(ex,ey-1)};
      const derecha=(d)=>{if(d===0)return lleno(ex,ey-1);if(d===1)return lleno(ex,ey);if(d===2)return lleno(ex-1,ey);return lleno(ex-1,ey-1)};
      const izq=(dir+1)%4,der=(dir+3)%4;
      if(celda(izq)&&!derecha(izq))dir=izq;else if(celda(dir)&&!derecha(dir)){}else dir=der;
      if(++pasos>4*nx*ny)break;
    }while(ex+','+ey+','+dir!==ini);
    if(pts.length<4)continue;
    // Simplificación (Douglas-Peucker) y paso a mm.
    const simp=(a,tol)=>{if(a.length<3)return a;let mx=0,mi=0;const [x0,y0]=a[0],[x1,y1]=a[a.length-1],L=Math.hypot(x1-x0,y1-y0)||1;for(let i=1;i<a.length-1;i++){const d=Math.abs((x1-x0)*(y0-a[i][1])-(x0-a[i][0])*(y1-y0))/L;if(d>mx){mx=d;mi=i}}return mx>tol?[...simp(a.slice(0,mi+1),tol).slice(0,-1),...simp(a.slice(mi),tol)]:[a[0],a[a.length-1]]};
    const mitad=Math.floor(pts.length/2),pol=[...simp(pts.slice(0,mitad+1),0.7).slice(0,-1),...simp([...pts.slice(mitad),pts[0]],0.7).slice(0,-1)];
    if(pol.length<3)continue;
    formas.push(new THREE.Shape(pol.map(([a,b])=>new THREE.Vector2(ox+a*h,oy+b*h))));
  }
  if(!formas.length)return null;
  const g=new THREE.ExtrudeGeometry(formas,{depth:T,bevelEnabled:false,curveSegments:1});
  const mat=new THREE.Matrix4().makeBasis(U,V,N);mat.setPosition(cen.clone().addScaledVector(N,-T/2));g.applyMatrix4(mat);
  return g;
}
function mostrarVistaRueda(){
  if(!rueda)return;quitarVistaRueda();const g=geometriaPlaca();if(!g)return status('El borde es demasiado grande para este hueco: bájalo.');
  const vm=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xff8a1f,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false}));
  vm.name='__vistaRueda';vm.raycast=()=>{};vm.renderOrder=12;rueda.m.add(vm);rueda.vista=vm;
}
function quitarVistaRueda(){if(rueda?.vista){rueda.vista.removeFromParent();rueda.vista.geometry.dispose();rueda.vista.material.dispose();rueda.vista=null}}
function aplicarRueda(){
  if(!rueda)return;espera(true,'Agregando la placa…');pintarEspera().then(()=>{try{aplicarRuedaYa()}finally{espera(false)}});
}
function aplicarRuedaYa(){
  if(!rueda)return;const {m}=rueda;quitarVistaRueda();const placa=geometriaPlaca();if(!placa)return status('No se pudo crear la placa: baja el borde.');
  save();
  const dp=(placa.index?placa.toNonIndexed():placa).getAttribute('position').array,viejo=soupInFrame(m,new THREE.Matrix4()),sopa=new Float32Array(viejo.length+dp.length);sopa.set(viejo);sopa.set(dp,viejo.length);
  const mats=faceMaterials(m.geometry),col=new Int16Array(sopa.length/9);col.set(mats);col.fill(rueda.color,mats.length);
  const g=geometryFromSoup(sopa,col,new THREE.Matrix4());g.userData={...m.geometry.userData};m.geometry=g;
  const txt=`Placa de ${rueda.T.toFixed(1)} mm agregada en el hueco de «${m.name}». «Deshacer» la quita.`;
  rueda=null;barraRueda(false);updateList();updateStats();status(txt);
}
function cancelarRueda(){quitarVistaRueda();rueda=null;barraRueda(false)}
function iniciarRellenoRueda(){
  if(!meshes.length)return status('Abre un modelo primero.');
  cancelarRueda();rueda={esperando:true};barraRueda(true);status('Placa de relleno: toca el borde que rodea el hueco (neumático, llanta o marco).');
}
function barraRueda(on){
  let b=document.getElementById('barraRueda');
  if(!on){if(b)b.hidden=true;return}
  if(!b){
    b=document.createElement('div');b.id='barraRueda';b.className='rueda-barra';
    b.innerHTML='<span class="rueda-titulo">Placa de relleno</span><span class="rueda-dt"></span><label>Grosor <input type="number" class="rueda-t" min="0.4" max="10" step="0.1" value="1.2"> mm</label><label title="Cuánto se aleja la placa del borde exterior del marco">Borde <input type="number" class="rueda-b" min="0" max="10" step="0.1" value="0.4"> mm</label><button type="button" class="rueda-aplicar">Aplicar</button><button type="button" class="rueda-cancelar secondary">Cancelar</button>';
    for(const t of ['pointerdown','pointerup','pointermove'])b.addEventListener(t,e=>e.stopPropagation());
    $('escenaVista').append(b);
    b.querySelector('.rueda-t').oninput=e=>{if(!rueda?.m)return;const t=+e.target.value;if(t>=0.2&&t<=20){rueda.T=t;mostrarVistaRueda()}};
    b.querySelector('.rueda-b').oninput=e=>{if(!rueda?.m)return;const t=+e.target.value;if(t>=0&&t<=20){rueda.borde=t;mostrarVistaRueda()}};
    b.querySelector('.rueda-aplicar').onclick=()=>aplicarRueda();
    b.querySelector('.rueda-cancelar').onclick=()=>{cancelarRueda();status('Relleno de hueco cancelado.')};
  }
  b.hidden=false;const listo=!!rueda?.m;
  for(const el of b.querySelectorAll('input,.rueda-aplicar'))el.disabled=!listo;
  b.querySelector('.rueda-dt').textContent=listo?'':'toca el borde del hueco';
  if(listo){b.querySelector('.rueda-t').value=rueda.T.toFixed(1);b.querySelector('.rueda-b').value=rueda.borde.toFixed(1)}
}
{let ini=null;const cv=renderer.domElement;
 cv.addEventListener('pointerdown',e=>{ini=rueda?{x:e.clientX,y:e.clientY,t:e.timeStamp}:null},true);
 cv.addEventListener('pointerup',e=>{if(!rueda||!ini)return;const corto=e.timeStamp-ini.t<800&&Math.hypot(e.clientX-ini.x,e.clientY-ini.y)<8;ini=null;if(!corto)return;
   e.stopImmediatePropagation();const toque={clientX:e.clientX,clientY:e.clientY};status('Buscando el hueco…');requestAnimationFrame(()=>setTimeout(()=>{const hit=surfaceRaycast(toque);if(!hit)return status('Toca justo sobre el borde que rodea el hueco.');try{analizarRueda(hit)}catch(err){console.error(err);status('No se pudo analizar esa parte: '+err.message)}},30))},true);}
// ---------- Soporte para pintar ----------
// Un cilindro que sale recto de la superficie, en el punto que toca el usuario, para sujetar la pieza
// mientras se pinta. Entra unos milímetros en la pieza para quedar bien pegado y lleva una muesca
// cerca de la superficie para quitarlo fácil después. Se pueden poner varios.
let soporte=null;
function iniciarSoporte(){
 if(!meshes.length)return status('Abre un modelo primero.');
 if(bedMode||explode)return status('Regresa a la vista ensamblada del modelo para agregar el soporte.');
 cancelarRueda();cancelarSoporte(true);
 const lee=(k,v)=>{try{const x=+localStorage.getItem(k);return x>0?x:v}catch{return v}};
 soporte={d:lee('soporteD',6),L:lee('soporteL',30),hit:null,vista:null,puestos:0};
 barraSoporte(true);status('Soporte para pintar: toca en la pieza el punto donde quieres el cilindro.');
}
function cancelarSoporte(callado){quitarVistaSoporte();soporte=null;barraSoporte(false);if(!callado)status('Soporte para pintar: listo.')}
function barraSoporte(on){
 let b=$('barraSoporte');
 if(!on){if(b)b.hidden=true;return}
 if(!b){
  b=document.createElement('div');b.id='barraSoporte';b.className='rueda-barra';
  b.innerHTML='<span class="rueda-titulo">Soporte para pintar</span><span class="rueda-dt"></span><label>Diámetro <input type="number" class="sop-d" min="2" max="40" step="0.5"> mm</label><label>Longitud <input type="number" class="sop-l" min="3" max="200" step="1"> mm</label><button type="button" class="sop-aplicar">Aplicar</button><button type="button" class="sop-cerrar secondary">Terminar</button>';
  for(const t of ['pointerdown','pointerup','pointermove'])b.addEventListener(t,e=>e.stopPropagation());
  $('escenaVista').append(b);
  const guarda=(k,v)=>{try{localStorage.setItem(k,String(v))}catch{}};
  b.querySelector('.sop-d').oninput=e=>{if(!soporte)return;const v=+e.target.value;if(v>=2&&v<=40){soporte.d=v;guarda('soporteD',v);mostrarVistaSoporte()}};
  b.querySelector('.sop-l').oninput=e=>{if(!soporte)return;const v=+e.target.value;if(v>=3&&v<=200){soporte.L=v;guarda('soporteL',v);mostrarVistaSoporte()}};
  b.querySelector('.sop-aplicar').onclick=()=>aplicarSoporte();
  b.querySelector('.sop-cerrar').onclick=()=>cancelarSoporte();
 }
 b.hidden=false;b.querySelector('.sop-d').value=soporte.d;b.querySelector('.sop-l').value=soporte.L;
 b.querySelector('.sop-aplicar').disabled=!soporte.hit;
 b.querySelector('.rueda-dt').textContent=soporte.hit?'':'toca el punto en la pieza';
}
// Forma del cilindro (eje +Y, base en y = −entra): borde redondeado en la punta y muesca en V
// a 1 mm de la superficie, con la mitad del grosor (al menos 1 mm de radio).
function perfilSoporte(r,L,entra){
 const ch=Math.min(.6,r*.25),mr=Math.max(Math.min(r*.55,r-.4),Math.min(1,r*.8)),a=1,w=Math.min(1.6,Math.max(.8,r*.5));
 const pts=[[0,-entra],[r,-entra],[r,a],[mr,a+w/2],[r,a+w],[r,L-ch],[r-ch,L],[0,L]];
 return new THREE.LatheGeometry(pts.map(([x,y])=>new THREE.Vector2(x,y)),Math.max(24,Math.min(64,Math.round(r*8))));
}
// Calcula cuánto debe entrar el cilindro en la pieza: lo justo para que toda su base quede dentro aunque
// la superficie sea curva. Devuelve {fuera:true} si el cilindro se sale del borde de la pieza.
// Solo mira los triángulos cercanos al punto (se buscan una vez por toque), así va rápido también en
// modelos de millones de triángulos y sin aceleración de rayos (como en la demo).
function cercaSoporte(rMm){
 const h=soporte.hit,m=h.object,s=m.matrixWorld.getMaxScaleOnAxis()||1,R=(rMm+22)/s;
 if(h.cerca&&h.cerca.R>=R)return h.cerca;
 const inv=m.matrixWorld.clone().invert(),c=h.pW.clone().applyMatrix4(inv),g=m.geometry,P=g.getAttribute('position'),I=g.index,nf=(I?I.count:P.count)/3,lista=[];
 const pa=P.array,st=P.isInterleavedBufferAttribute?P.data.stride:3,of=P.isInterleavedBufferAttribute?P.offset:0,vx=i=>pa[i*st+of],vy=i=>pa[i*st+of+1],vz=i=>pa[i*st+of+2];
 for(let f=0;f<nf;f++){
  const a=I?I.getX(3*f):3*f,b=I?I.getX(3*f+1):3*f+1,cc=I?I.getX(3*f+2):3*f+2;
  const x0=Math.min(vx(a),vx(b),vx(cc)),x1=Math.max(vx(a),vx(b),vx(cc));if(x0>c.x+R||x1<c.x-R)continue;
  const y0=Math.min(vy(a),vy(b),vy(cc)),y1=Math.max(vy(a),vy(b),vy(cc));if(y0>c.y+R||y1<c.y-R)continue;
  const z0=Math.min(vz(a),vz(b),vz(cc)),z1=Math.max(vz(a),vz(b),vz(cc));if(z0>c.z+R||z1<c.z-R)continue;
  lista.push(vx(a),vy(a),vz(a),vx(b),vy(b),vz(b),vx(cc),vy(cc),vz(cc));
 }
 const nL=h.nW.clone().transformDirection(inv).normalize();
 return h.cerca={R,s,c,nL,tri:Float32Array.from(lista)};
}
function medirSoporte(){
 const {hit,d}=soporte,r=d/2,N=hit.nW,U=new THREE.Vector3().crossVectors(N,Math.abs(N.y)<.9?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0)).normalize(),V=new THREE.Vector3().crossVectors(N,U);
 const K=cercaSoporte(r),{s,c,nL,tri}=K,uL=new THREE.Vector3().crossVectors(nL,Math.abs(nL.y)<.9?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0)).normalize(),vL=new THREE.Vector3().crossVectors(nL,uL);
 // rayo (o + t·dir) contra triángulo, por las dos caras (Möller–Trumbore)
 const rayo=(o,dir)=>{let best=Infinity;const e1=new THREE.Vector3(),e2=new THREE.Vector3(),pv=new THREE.Vector3(),tv=new THREE.Vector3(),qv=new THREE.Vector3();
  for(let i=0;i<tri.length;i+=9){e1.set(tri[i+3]-tri[i],tri[i+4]-tri[i+1],tri[i+5]-tri[i+2]);e2.set(tri[i+6]-tri[i],tri[i+7]-tri[i+1],tri[i+8]-tri[i+2]);
   pv.crossVectors(dir,e2);const det=e1.dot(pv);if(Math.abs(det)<1e-12)continue;const id=1/det;tv.set(o.x-tri[i],o.y-tri[i+1],o.z-tri[i+2]);
   const u=tv.dot(pv)*id;if(u<0||u>1)continue;qv.crossVectors(tv,e1);const w=dir.dot(qv)*id;if(w<0||u+w>1)continue;const t=e2.dot(qv)*id;if(t>0&&t<best)best=t}
  return best};
 const sube=8/s,abajo=nL.clone().negate();let hondo=0;
 for(let k=0;k<16;k++){const a=k/16*Math.PI*2,o=c.clone().addScaledVector(uL,r/s*Math.cos(a)).addScaledVector(vL,r/s*Math.sin(a)).addScaledVector(nL,sube);
  const t=rayo(o,abajo);if(!(t<Infinity))return {fuera:true};hondo=Math.max(hondo,(t-sube)*s)}
 if(hondo>10.8)return {curva:true};
 return {entra:Math.max(2,hondo+1.2),U,V};
}
function geometriaSoporte(){
 const {hit,d,L}=soporte,med=medirSoporte();if(med.fuera||med.curva)return med;
 const g=perfilSoporte(d/2,L,med.entra),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),hit.nW);
 g.applyMatrix4(new THREE.Matrix4().compose(hit.pW,q,new THREE.Vector3(1,1,1)));return {g,entra:med.entra}; // en coordenadas del mundo
}
function mostrarVistaSoporte(){
 if(!soporte)return;quitarVistaSoporte();barraSoporte(true);if(!soporte.hit)return;
 const r=geometriaSoporte();if(r.fuera||r.curva)return status(avisoSoporte(r));
 const vm=new THREE.Mesh(r.g,new THREE.MeshBasicMaterial({color:0xff8a1f,transparent:true,opacity:.6,depthWrite:false}));
 vm.name='__vistaSoporte';vm.raycast=()=>{};vm.renderOrder=12;scene.add(vm);soporte.vista=vm;
 status(`Soporte de Ø${soporte.d} × ${soporte.L} mm en «${soporte.hit.object.name}». Ajusta las medidas o toca otro punto; luego pulsa «Aplicar».`);
}
function avisoSoporte(r){return r.fuera?'Con ese diámetro el cilindro se sale del borde de la pieza: tócala más hacia el centro o hazlo más fino.':'Ahí la superficie es muy curva para ese diámetro (la base del cilindro quedaría al aire): toca una zona más plana o hazlo más fino.'}
function quitarVistaSoporte(){if(soporte?.vista){soporte.vista.removeFromParent();soporte.vista.geometry.dispose();soporte.vista.material.dispose();soporte.vista=null}}
function tocarSoporte(e){
 const hit=surfaceRaycast(e);if(!hit||!meshes.includes(hit.object))return status('Toca justo sobre la pieza.');
 const m=hit.object;m.updateWorldMatrix(true,false);
 const nW=hit.face.normal.clone().transformDirection(m.matrixWorld).normalize();
 // la normal debe mirar hacia fuera (hacia quien toca), aunque el modelo tenga las caras al revés
 if(nW.dot(hit.point.clone().sub(camera.position))>0)nW.negate();
 soporte.hit={object:m,pW:hit.point.clone(),nW,faceIndex:hit.faceIndex};mostrarVistaSoporte();
}
{let ini=null;const cv=renderer.domElement;
 // (se usa la hora de cada evento, no la del momento en que se atiende: en modelos grandes el toque
 //  puede tardar en atenderse y no por eso deja de ser un toque)
 cv.addEventListener('pointerdown',e=>{ini=soporte?{x:e.clientX,y:e.clientY,t:e.timeStamp}:null},true);
 cv.addEventListener('pointerup',e=>{if(!soporte||!ini)return;const corto=e.timeStamp-ini.t<800&&Math.hypot(e.clientX-ini.x,e.clientY-ini.y)<8;ini=null;if(!corto)return;
  e.stopImmediatePropagation();try{tocarSoporte(e)}catch(err){console.error(err);status('No se pudo colocar el soporte: '+err.message)}},true);
}
function aplicarSoporte(){
 if(!soporte?.hit)return;espera(true,'Agregando el soporte…');
 pintarEspera().then(async()=>{try{await aplicarSoporteYa()}catch(e){console.error(e);status('No se pudo agregar el soporte: '+(e.message||e))}finally{espera(false)}});
}
function nTriSoporte(m){return (m.geometry.index?m.geometry.index.count:m.geometry.getAttribute('position').count)/3}
// Añade el cilindro (sin índice, en el marco de la pieza) a la geometría de la pieza, con su color.
function juntarSoporte(g0,cil,color){
 const n0=g0.getAttribute('position').count,nc=cil.getAttribute('position').count,g=new THREE.BufferGeometry();
 cil.computeVertexNormals();
 for(const [k,a] of Object.entries(g0.attributes)){
  const sz=a.itemSize,arr=new (a.array.constructor)((n0+nc)*sz);
  if(a.isInterleavedBufferAttribute)for(let i=0;i<n0;i++)for(let j=0;j<sz;j++)arr[i*sz+j]=a.getComponent(i,j);else arr.set(a.array.subarray(0,n0*sz));
  const src=k==='position'||k==='normal'?cil.getAttribute(k):null,blanco=k==='color'?(a.normalized&&arr instanceof Uint8Array?255:a.normalized&&arr instanceof Uint16Array?65535:1):0;
  for(let i=0;i<nc;i++)for(let j=0;j<sz;j++)arr[(n0+i)*sz+j]=src&&j<3?src.array[i*3+j]:blanco;
  g.setAttribute(k,new THREE.BufferAttribute(arr,sz,a.normalized));
 }
 const ix0=g0.index,cnt0=ix0?ix0.count:n0;
 if(ix0){const I=new Uint32Array(cnt0+nc);I.set(ix0.array);for(let i=0;i<nc;i++)I[cnt0+i]=n0+i;g.setIndex(new THREE.BufferAttribute(I,1))}
 if(g0.groups.length)for(const x of g0.groups)g.addGroup(x.start,x.count,x.materialIndex);else g.addGroup(0,cnt0,0);
 g.addGroup(cnt0,nc,color);g.computeBoundingBox();g.computeBoundingSphere();return g;
}
async function aplicarSoporteYa(){
 const {hit}=soporte,m=hit.object,r=geometriaSoporte();if(r.fuera||r.curva)return status(avisoSoporte(r));
 quitarVistaSoporte();m.updateWorldMatrix(true,false);
 const inv=m.matrixWorld.clone().invert(),cil=r.g.toNonIndexed();cil.applyMatrix4(inv); // al marco de la pieza
 const mats=faceMaterials(m.geometry),color=mats[hit.faceIndex]??0,dc=cil.getAttribute('position').array;
 const viejo=nTriSoporte(m)<=200000?soupInFrame(m,new THREE.Matrix4()):null;
 // 1) Fusión de verdad (operación booleana), para que quede una sola superficie cerrada.
 let geo=null;
 const nTri=(m.geometry.index?m.geometry.index.count:m.geometry.getAttribute('position').count)/3;
 try{
  const sano=g=>analyzeMeshGeometry(g,{tolerance:1e-6,maxTriangles:4000000}).ok;
  if(nTri<=200000&&sano(m.geometry)){
   const csg=await loadCSG(),ev=new csg.Evaluator();ev.attributes=['position'];ev.useGroups=true;
   const lm=Array.isArray(m.material)?m.material:[m.material],nm=Math.max(lm.length,color+1),L2=Array.from({length:nm},(_,i)=>lm[Math.min(i,lm.length-1)]);
   const brocha=(sopa,colores)=>{const n=sopa.length/3,mapa=new Map(),pts=[],ix=[],orden=[...Array(n/3).keys()].sort((a,b)=>colores[a]-colores[b]);
    for(const f of orden)for(let k=0;k<3;k++){const i=3*f+k,x=sopa[3*i],y=sopa[3*i+1],z=sopa[3*i+2],key=x+','+y+','+z;let j=mapa.get(key);if(j===undefined){j=pts.length/3;mapa.set(key,j);pts.push(x,y,z)}ix.push(j)}
    const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));G.setIndex(ix);
    let ini=0;for(let i=1;i<=orden.length;i++)if(i===orden.length||colores[orden[i]]!==colores[orden[ini]]){G.addGroup(3*ini,3*(i-ini),colores[orden[ini]]);ini=i}
    const b=new csg.Brush(G,L2);b.updateMatrixWorld(true);return b};
   const A=brocha(viejo,mats),B=brocha(dc,new Int16Array(dc.length/9).fill(color));
   const res=ev.evaluate(A,B,csg.ADDITION);let g=res.geometry;
   try{const c=await limpiarResta(g);if(c.geo!==g){g.dispose();g=c.geo}}catch(e){console.warn(e)}
   if(sano(g)){
    const rm=Array.isArray(res.material)?res.material:[res.material],gp=g.index?g.toNonIndexed():g,sp=gp.getAttribute('position').array,col=new Int16Array(sp.length/9);
    for(const gr of gp.groups){const mi=Math.max(0,L2.indexOf(rm[gr.materialIndex??0]));col.fill(mi,gr.start/3,(gr.start+gr.count)/3)}
    geo=geometryFromSoup(Float32Array.from(sp),col,new THREE.Matrix4());
   }
   g.dispose();A.geometry.dispose();B.geometry.dispose();
  }
 }catch(e){console.warn('soporte: fusión booleana',e)}
 // 2) Si la fusión no queda limpia (o la pieza ya tenía defectos), se agrega como cuerpo aparte metido en la
 //    pieza, como la placa de relleno: los laminadores lo imprimen unido igual.
 const fusion=!!geo;
 //    En modelos grandes el cilindro se añade a la malla tal cual (sin rehacerla), que es instantáneo.
 if(!geo)geo=juntarSoporte(m.geometry,cil,color);
 save();geo.userData={...m.geometry.userData};m.geometry=geo;
 soporte.puestos++;const n=soporte.puestos,d=soporte.d,Lg=soporte.L;soporte.hit=null;barraSoporte(true);updateList();updateStats();dirty=true;
 status(`Soporte de Ø${d} × ${Lg} mm agregado a «${m.name}»${fusion?'':' (como cuerpo metido en la pieza; el laminador lo une al imprimir)'}. Tiene una muesca junto a la pieza para quitarlo después. Toca otro punto para agregar otro, o «Terminar». «Deshacer» lo quita.`);
}
// ---------- Todas las piezas en un ZIP ----------
// Un STL por pieza visible. Si hay piezas de varios colores, cada color va en su carpeta (una impresora de
// un solo color las imprime por tandas).
async function exportarZip(){
  const lista=meshes.filter(m=>m.visible),ocultas=meshes.length-lista.length;if(!lista.length)return status('No hay piezas visibles para exportar.');
  const limpio=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\w-]+/g,'_').replace(/^_+|_+$/g,'')||'pieza';
  const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),cerca=h=>{const a=rgb(h);let n='',d=Infinity;for(const [nom,x] of COLORES_IMPRESION){const b=rgb(x),q=(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;if(q<d){d=q;n=nom}}return n};
  const carpetas=new Map(),usados=new Map(),carpeta=h=>{const k=h||'varios';if(!carpetas.has(k)){const n=h?limpio(cerca(h)):'Varios_colores',v=(usados.get(n)||0)+1;usados.set(n,v);carpetas.set(k,v>1?n+'_'+v:n)}return carpetas.get(k)};
  let archivo,malas=[],defectos=[],archivos=[];avisoExport='';espera(true,'Preparando el ZIP…');
  try{
    const exporter=new STLExporter();
    for(const [i,m] of lista.entries()){
      mostrarEspera(`Preparando el ZIP… ${i+1} de ${lista.length}`);await pintarEspera();
      try{m.updateWorldMatrix(true,false);const d=exporter.parse(m,{binary:true});validateExportedSTL(d,m);if(avisoExport){defectos.push(m.name);avisoExport=''}const s=convertSTLToSlicerZUp(d);
        archivos.push({dir:carpeta(hexPieza(m)),base:`${String(i+1).padStart(2,'0')}_${limpio(m.name)}.stl`,datos:s instanceof Uint8Array?s:new Uint8Array(s.buffer||s)})}
      catch(e){console.error(e);malas.push(m.name)}
    }
    if(!archivos.length)throw Error('ninguna pieza se pudo convertir a STL.');
    mostrarEspera('Comprimiendo…');await pintarEspera();
    const z=await zipComprimido(archivos.map(a=>({nombre:carpetas.size>1?a.dir+'/'+a.base:a.base,datos:a.datos})));archivo=new Blob([z],{type:'application/zip'});
  }finally{espera(false)}
  if(!await download(archivo,limpio($('projectName')?.value||lista[0].name||'modelo')+'_piezas.zip','application/zip'))return;
  status(`ZIP con ${archivos.length} pieza${archivos.length===1?'':'s'} en STL${carpetas.size>1?`, en ${carpetas.size} carpetas por color`:''}.`+(defectos.length?` Atención: ${defectos.join(', ')} tiene${defectos.length===1?'':'n'} algún defecto en la malla; revísala${defectos.length===1?'':'s'} en el laminador.`:'')+(malas.length?` No se incluyó: ${malas.join(', ')} (revisa su malla).`:'')+(ocultas?` No se incluyeron ${ocultas} oculta${ocultas===1?'':'s'}.`:''));
}
// ---------- 3MF con colores ----------
// Un objeto por pieza visible, en su posición, con Z hacia arriba (como el STL). Cada triángulo lleva
// el color de su material (grupo de color «m:colorgroup»), que Bambu Studio y otros laminadores leen.
async function exportar3MFColores(){
  const lista=meshes.filter(m=>m.visible);if(!lista.length)return status('No hay piezas visibles para exportar.');
  status('Preparando el 3MF con colores…');await new Promise(r=>setTimeout(r,30));
  const colores=[],idColor=new Map(),colorDe=hex=>{if(!idColor.has(hex)){idColor.set(hex,colores.length);colores.push(hex)}return idColor.get(hex)};
  const objetos=[],v=new THREE.Vector3();let mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];
  for(const m of lista){
    m.updateWorldMatrix(true,false);const g=m.geometry,P=g.attributes.position,ix=g.index,nf=(ix?ix.count:P.count)/3,mats=faceMaterials(g);
    const materiales=Array.isArray(m.material)?m.material:[m.material];
    const verts=[],mapa=new Map(),tri=new Uint32Array(nf*3),col=new Uint32Array(nf);
    for(let f=0;f<nf;f++){
      for(let k=0;k<3;k++){
        const i=ix?ix.getX(3*f+k):3*f+k;v.fromBufferAttribute(P,i).applyMatrix4(m.matrixWorld);
        const x=v.x,y=-v.z,z=v.y,clave=x.toFixed(5)+','+y.toFixed(5)+','+z.toFixed(5);
        let id=mapa.get(clave);if(id===undefined){id=verts.length/3;mapa.set(clave,id);verts.push(x,y,z);if(x<mn[0])mn[0]=x;if(y<mn[1])mn[1]=y;if(z<mn[2])mn[2]=z;if(x>mx[0])mx[0]=x;if(y>mx[1])mx[1]=y;if(z>mx[2])mx[2]=z}
        tri[3*f+k]=id;
      }
      const mt=materiales[mats[f]]||materiales[0];col[f]=colorDe('#'+(mt?.color?.getHexString?.()||'cccccc'));
    }
    objetos.push({m,verts,tri,col});
  }
  // Todo el conjunto, apoyado en la cama y centrado en (128, 128) mm.
  const dx=128-(mn[0]+mx[0])/2,dy=128-(mn[1]+mx[1])/2,dz=-mn[2],esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const trozos=[`<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="es-ES" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02">\n<metadata name="Application">Bisturí 3D</metadata>\n<resources>\n<m:colorgroup id="1">`];
  for(const hex of colores)trozos.push(`<m:color color="${hex.toUpperCase()}FF"/>`);
  trozos.push('</m:colorgroup>\n');
  objetos.forEach((o,k)=>{
    const id=k+2,c0=o.col[0]??0;
    trozos.push(`<object id="${id}" type="model" name="${esc(o.m.name+' - '+nombreColor(colores[c0]))}" pid="1" pindex="${c0}"><mesh><vertices>`);
    let s='';for(let i=0;i<o.verts.length;i+=3){s+=`<vertex x="${(o.verts[i]+dx).toFixed(4)}" y="${(o.verts[i+1]+dy).toFixed(4)}" z="${(o.verts[i+2]+dz).toFixed(4)}"/>`;if(s.length>1e6){trozos.push(s);s=''}}
    trozos.push(s,'</vertices><triangles>');s='';
    for(let f=0;f<o.col.length;f++){s+=`<triangle v1="${o.tri[3*f]}" v2="${o.tri[3*f+1]}" v3="${o.tri[3*f+2]}" pid="1" p1="${o.col[f]}"/>`;if(s.length>1e6){trozos.push(s);s=''}}
    trozos.push(s,'</triangles></mesh></object>\n');
  });
  trozos.push('</resources>\n<build>');objetos.forEach((o,k)=>trozos.push(`<item objectid="${k+2}"/>`));trozos.push('</build>\n</model>\n');
  const enc=new TextEncoder(),modelo=enc.encode(trozos.join(''));
  const tipos=enc.encode('<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>');
  const rels=enc.encode('<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>');
  const archivo=await zipComprimido([{nombre:'[Content_Types].xml',datos:tipos},{nombre:'_rels/.rels',datos:rels},{nombre:'3D/3dmodel.model',datos:modelo}]);
  const nombre=(($('projectName')?.value||lista[0].name||'modelo').replace(/[^\w-]/g,'_')||'modelo')+'_colores.3mf';
  if(!await download(archivo,nombre,'model/3mf'))return;
  status(`3MF con colores guardado: ${lista.length} pieza(s), ${colores.length} color(es). Al abrirlo en Bambu Studio, acepta usar los colores del archivo.`);
}
function updateList(){setTimeout(()=>window.dispatchEvent(new CustomEvent('bisturi-piezas')),0);scheduleAcceleration();try{refrescarMarcasCortes()}catch(e){console.warn(e)}const host=$('pieces');host.replaceChildren();if(!meshes.length){host.textContent='Sin piezas cargadas.';return}meshes.forEach((m,i)=>{const row=document.createElement('div');row.className='piece'+(selected===m?' selected':'')+(unirModo?.marcadas.includes(m)?' unir-marcada'+(unirModo.op!=='union'&&unirModo.marcadas.indexOf(m)>0?' unir-corte':unirModo.op!=='union'?' unir-base':''):'');row.dataset.i=i;const name=document.createElement('span');name.className='piece-name';name.textContent=`${i+1}. ${m.name}`;name.title=selected===m?'Toca para cambiar el nombre':'';name.onclick=()=>{if(selected===m)renombrar(m,name);else select(m)};const location=document.createElement('small');location.style.color='#a8c9df';location.textContent=' '+(beds.find(b=>b.items.includes(m.uuid))?.name||'Sin cama');const eye=document.createElement('button');eye.className='ojo'+(m.visible?'':' apagado');eye.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';eye.setAttribute('aria-label',m.visible?'Ocultar pieza':'Mostrar pieza');eye.title='Mostrar/ocultar';eye.onclick=()=>{save();m.visible=!m.visible;updateList();if(bedMode)updateBedStage()};const swatch=document.createElement('span');swatch.className='muestra';const mat0=Array.isArray(m.material)?m.material[0]:m.material;swatch.style.background='#'+(mat0?.color?.getHexString?.()||'8aa');swatch.setAttribute('role','button');swatch.title='Color de impresión: toca para pintar toda la pieza';swatch.onclick=e=>{e.stopPropagation();abrirPaletaPieza(m,swatch)};const more=document.createElement('button');more.className='mas';more.textContent='⋮';more.setAttribute('aria-label','Opciones de '+m.name);more.onclick=()=>{select(m);window.dispatchEvent(new Event('bisturi-menu-pieza'))};row.append(swatch,name,location,eye,more);host.append(row)})}
// Doble toque con la herramienta Seleccionar: quita la selección de pieza.
{let lastTap=null;let down=null;
renderer.domElement.addEventListener('pointerdown',e=>{down=e.isPrimary?{x:e.clientX,y:e.clientY,t:performance.now()}:null;});
renderer.domElement.addEventListener('pointerup',e=>{
  if(!e.isPrimary||!down||tool!=='Seleccionar'||bedMode)return;
  const now=performance.now(),moved=Math.hypot(e.clientX-down.x,e.clientY-down.y);down=null;
  if(moved>12){lastTap=null;return;}
  if(lastTap&&now-lastTap.t<350&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<30){lastTap=null;setTimeout(()=>{if(selected)select(null);},0);return;}
  lastTap={x:e.clientX,y:e.clientY,t:now};
});}
function select(m){if(surfacePreview&&surfacePreview.meshId!==m?.uuid)clearSurfacePreview();selected=m;refreshCutGuide();(transform.detach(),gizmoTarget=null);if(!bedMode&&tool==='Mover'&&m)attachGizmo(m);updateList();refreshBeds();syncPlacementFields();status(m?`Seleccionado: ${m.name}`:'Selección eliminada')}
function updateStats(){meshQualityLast=[];if($('qualityResults'))$('qualityResults').textContent='Modelo modificado. Vuelve a comprobar las piezas.';if(!modelLoaded){$('stats').textContent='Sin modelo';return}root.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(root),s=b.getSize(new THREE.Vector3());let triangles=0;meshes.forEach(m=>{const g=m.geometry;triangles+=g.index?g.index.count/3:g.attributes.position.count/3});$('stats').textContent=`Objetos de malla: ${meshes.length}\nTriángulos aprox.: ${Math.round(triangles).toLocaleString('es')}\nDimensiones (mm, si el archivo usa mm): ${s.x.toFixed(1)} × ${s.y.toFixed(1)} × ${s.z.toFixed(1)}\nModo: ${mode}\nHerramienta: ${tool}`}
const ray=new THREE.Raycaster(),pointer=new THREE.Vector2();let start=null;renderer.domElement.addEventListener('pointerdown',e=>{if(!e.isPrimary||surfaceDrag||planeDrag||pegDrag||touchPlaneActive||pegTouchActive||['Pincel','Varita','Magnético','Corte'].includes(tool)){start=null;return;}start={x:e.clientX,y:e.clientY,id:e.pointerId};if(bedMode&&e.isPrimary&&!dragBed){const rect=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);ray.setFromCamera(pointer,camera);const hits=ray.intersectObjects([...stagePick.keys()],false);if(hits.length){const item=stagePick.get(hits[0].object);if(item){const m=item.mesh;activeBed=item.bed.id;refreshBeds();select(m);const p=bedPointer(e);const place=item.bed.placements[m.uuid];const off=bedOffsets.get(item.bed.id)||{x:0,z:0};if(p&&place){save();dragBed={pointerId:e.pointerId,id:m.uuid,bedId:item.bed.id,initial:{...place},dx:place.x-(p.x-off.x),dy:place.y-(p.y-off.z)};orbit.enabled=false;renderer.domElement.setPointerCapture(e.pointerId)}}}}});renderer.domElement.addEventListener('pointermove',e=>{if(!dragBed||e.pointerId!==dragBed.pointerId)return;const p=bedPointer(e);if(!p)return;const b=beds.find(v=>v.id===dragBed.bedId);if(!b)return;const place=b.placements[dragBed.id];if(!place)return;const off=bedOffsets.get(b.id)||{x:0,z:0};place.x=Math.round((p.x-off.x+dragBed.dx)*10)/10;place.y=Math.round((p.y-off.z+dragBed.dy)*10)/10;updateBedStage();drawBed();syncPlacementFields();dirty=true});renderer.domElement.addEventListener('pointercancel',e=>{if(!dragBed||e.pointerId!==dragBed.pointerId)return;restoreDragPlacement(beds,dragBed);dragBed=null;start=null;orbit.enabled=true;if(bedMode)refreshBeds();status('Movimiento interrumpido; pieza restaurada.');});renderer.domElement.addEventListener('pointerup',e=>{if(surfaceDrag||planeDrag||pegDrag||touchPlaneActive||pegTouchActive||['Pincel','Varita','Magnético'].includes(tool)){start=null;return;}if(dragBed){

  if(e.pointerId!==dragBed.pointerId)return;
  const drag=dragBed;
  if(allBedsView){
    const p=bedPointer(e);
    const target=p&&beds.find(b=>{const o=bedOffsets.get(b.id);return o&&p.x>=o.x&&p.x<=o.x+b.x&&p.y>=o.z&&p.y<=o.z+b.y});
    if(target){
      const off=bedOffsets.get(target.id);
      const position={x:Math.round((p.x-off.x)*10)/10,y:Math.round((p.y-off.z)*10)/10};
      const result=transferBetweenBeds(beds,drag.id,drag.bedId,target.id,position,(dest,candidate)=>placementFitsInBed(dest,meshes.find(m=>m.uuid===drag.id),candidate));
      if(result.ok){activeBed=target.id;if(result.moved)status('Pieza trasladada a '+target.name+'. Comprueba los límites y solapamientos.');}
      else{restoreDragPlacement(beds,drag);status('Traslado cancelado: '+result.reason)}
    }else{restoreDragPlacement(beds,drag);status('La pieza regresó a su posición anterior: suéltala sobre una cama.');}
  }
  else {
    const b=beds.find(v=>v.id===drag.bedId),m=meshes.find(v=>v.uuid===drag.id);
    const result=b&&m?placementFitsInBed(b,m,b.placements[drag.id]):{ok:false,reason:'pieza no encontrada'};
    if(!result.ok){restoreDragPlacement(beds,drag);status('Movimiento cancelado: '+result.reason)}
  }
  dragBed=null;orbit.enabled=true;refreshBeds();updateBedStage();return;
} if(!start||start.id!==e.pointerId||Math.hypot(e.clientX-start.x,e.clientY-start.y)>8){start=null;return;}const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(meshes.filter(m=>m.visible),false)[0];if(hit)select(hit.object);start=null});
// ---------- Guardar como en cualquier programa ----------
// Computadora (Chrome/Edge): ventana «Guardar como» para elegir carpeta y nombre; varias piezas → se elige la carpeta una vez.
// iPad/iPhone: menú compartir → «Guardar en Archivos». Otros navegadores: descarga normal (Chrome Android pregunta
// dónde guardar si se activa «Preguntar dónde guardar los archivos» en sus ajustes de descargas).
// Si el trabajo tardó y el navegador ya no acepta abrir la ventana, aparece una barra «Guardar» para tocarla.
function descargaDirecta(blob,name){
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=name;a.style.display='none';
  document.body.appendChild(a);
  try{a.click()}finally{setTimeout(()=>{a.remove();URL.revokeObjectURL(url)},30000)}
}
const esIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const aBlob=(data,mime)=>data instanceof Blob?data:new Blob([data],{type:mime});
const conGesto=()=>!navigator.userActivation||navigator.userActivation.isActive;
function modoGuardar(n){
  if(n>1&&window.showDirectoryPicker)return 'carpeta';
  if(n===1&&window.showSaveFilePicker)return 'ventana';
  if(esIOS&&navigator.canShare)return 'compartir';
  return 'descarga';
}
function pedirToque(texto){
  return new Promise(res=>{
    document.getElementById('barraGuardar')?.remove();
    const b=document.createElement('div');b.id='barraGuardar';b.className='guardar-barra';
    b.innerHTML='<span></span><button class="primary">Guardar</button><button class="secondary">Cancelar</button>';
    b.querySelector('span').textContent=texto;
    const fin=v=>{b.remove();res(v)};
    b.querySelector('.primary').onclick=()=>fin(true);b.querySelector('.secondary').onclick=()=>fin(false);
    document.body.appendChild(b);
  });
}
let colaGuardar=Promise.resolve();
function guardarArchivos(lista){
  const tarea=colaGuardar.then(()=>guardarYa(lista)).catch(e=>status('No se pudo guardar: '+e.message));
  colaGuardar=tarea;return tarea;
}
async function guardarYa(lista){
  const modo=modoGuardar(lista.length);
  if(modo==='descarga'){for(const f of lista)descargaDirecta(f.blob,f.name);return true}
  if(!conGesto()){
    const t=lista.length>1?`${lista.length} archivos listos para guardar`:`«${lista[0].name}» listo para guardar`;
    if(!await pedirToque(t)){status('Guardado cancelado.');return false}
  }
  try{
    if(modo==='ventana'){
      const f=lista[0],ext=(f.name.match(/\.[^.]+$/)||[''])[0],tipo=(f.blob.type||'application/octet-stream').split(';')[0];
      const op={suggestedName:f.name,id:'bisturi3d'};
      let h;
      try{h=await showSaveFilePicker(ext?{...op,types:[{description:ext.slice(1).toUpperCase(),accept:{[tipo]:[ext]}}]}:op)}
      catch(e){if(e.name!=='TypeError')throw e;h=await showSaveFilePicker(op)}
      const w=await h.createWritable();await w.write(f.blob);await w.close();
      status(`Guardado: ${h.name}`);return true;
    }
    if(modo==='carpeta'){
      const dir=await showDirectoryPicker({id:'bisturi3d',mode:'readwrite'});
      let existen=0;for(const f of lista){try{await dir.getFileHandle(f.name);existen++}catch{}}
      if(existen&&!confirm(`${existen} archivo(s) ya existen en «${dir.name}». ¿Reemplazarlos?`)){status('Guardado cancelado.');return false}
      for(const f of lista){const h=await dir.getFileHandle(f.name,{create:true});const w=await h.createWritable();await w.write(f.blob);await w.close()}
      status(`Guardados ${lista.length} archivo(s) en la carpeta «${dir.name}».`);return true;
    }
    if(modo==='compartir'){
      const files=lista.map(f=>new File([f.blob],f.name,{type:f.blob.type||'application/octet-stream'}));
      if(!navigator.canShare({files})){for(const f of lista)descargaDirecta(f.blob,f.name);return true}
      await navigator.share({files});
      status(lista.length>1?`${lista.length} archivos enviados. Elige «Guardar en Archivos» para escoger la carpeta.`:'Archivo enviado. Elige «Guardar en Archivos» para escoger la carpeta.');return true;
    }
  }catch(e){
    if(e.name==='AbortError'){status('Guardado cancelado.');return false}
    // El navegador no deja abrir la ventana (por ejemplo, dentro de otra página): descarga normal.
    for(const f of lista)descargaDirecta(f.blob,f.name);return true;
  }
}
function download(data,name,mime){return guardarArchivos([{blob:aBlob(data,mime),name}])}
// Simplificación automática al abrir: los modelos muy pesados (escaneos, modelos hechos con IA) traen
// muchos más triángulos de los que la impresora puede reproducir. Se unen triángulos donde la forma
// casi no cambia, con un error máximo de media milésima del tamaño del modelo (menos de 0,1 mm en una figura de 15 cm).
// Desactivada por ahora (a petición): SIMP_DESDE=Infinity. Para volver a activarla, poner 300000.
const SIMP_DESDE=Infinity,SIMP_TOLERANCIA=.0005,SIMP_MINIMO=80000;
let trabajadorSimp=null,simpId=0;
function simplificarGeometria(geo,objetivo,alAvanzar){
 trabajadorSimp??=new Worker(new URL('./separacion-inteligente.js?v=20261229c',import.meta.url),{type:'module'});
 const id=++simpId,pos=geo.attributes.position,col=geo.attributes.color;
 const P=new Float32Array(pos.count*3);for(let i=0;i<pos.count;i++){P[3*i]=pos.getX(i);P[3*i+1]=pos.getY(i);P[3*i+2]=pos.getZ(i)}
 let C=null;if(col){C=new Float32Array(pos.count*3);for(let i=0;i<pos.count;i++){C[3*i]=col.getX(i);C[3*i+1]=col.getY(i);C[3*i+2]=col.getZ(i)}}
 const I=geo.index?Uint32Array.from(geo.index.array):null;
 return new Promise((ok,mal)=>{
  const fin=()=>{trabajadorSimp.removeEventListener('message',oir);trabajadorSimp.removeEventListener('error',fallo)};
  const oir=({data})=>{if(data.progreso!=null){alAvanzar?.(data.progreso);return}if(data.id!==id)return;fin();data.error?mal(Error(data.error)):ok(data)};
  const fallo=e=>{fin();trabajadorSimp=null;mal(e)};
  trabajadorSimp.addEventListener('message',oir);trabajadorSimp.addEventListener('error',fallo);
  const tr=[P.buffer];if(I)tr.push(I.buffer);if(C)tr.push(C.buffer);
  trabajadorSimp.postMessage({tipo:'simplificar',id,pos:P,idx:I,col:C,objetivo,tolerancia:SIMP_TOLERANCIA},tr);
 });
}
async function simplificarAuto(object){
 const lista=[];let total=0;
 object.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes?.position)return;const g=o.geometry,n=(g.index?g.index.count:g.attributes.position.count)/3;total+=n;
  const mats=Array.isArray(o.material)?o.material:[o.material];
  // se dejan como están: piezas con varios materiales o animadas. Las que traen una imagen de color
  // (textura) se pasan a color por vértice antes de simplificar, para no perder sus colores.
  const conImagen=mats.length===1&&!!mats[0]?.map?.image&&!!g.getAttribute('uv');
  const apta=!o.isSkinnedMesh&&!g.morphAttributes?.position&&!(g.groups?.length>1)&&(conImagen||!mats.some(m=>m?.map))&&n>2000;
  if(apta)lista.push({o,n})});
 if(total<SIMP_DESDE||!lista.length)return null;
 const antes=total,t0=performance.now();let hechos=0,despues=total,horneadas=0;
 for(const {o,n} of lista){
  try{
   const mat0=Array.isArray(o.material)?o.material[0]:o.material;
   if(mat0?.map&&!o.geometry.getAttribute('color')){const col=hornearTextura(o.geometry,mat0);if(col){
    o.geometry.setAttribute('color',new THREE.BufferAttribute(col,3));
    o.material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,metalness:0,side:mat0.side??THREE.FrontSide,name:mat0.name});horneadas++;}}
   const r=await simplificarGeometria(o.geometry,Math.max(2000,Math.round(SIMP_MINIMO*n/total)),f=>status(`Optimizando el modelo para que la app vaya rápida… ${Math.round((hechos+f)/lista.length*100)} %`));
   if(r.despues>=n*.95){hechos++;continue}
   let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(r.pos,3));if(r.col)g.setAttribute('color',new THREE.BufferAttribute(r.col,3));g.setIndex(new THREE.BufferAttribute(r.idx,1));
   if(!o.geometry.index){const ng=g.toNonIndexed();g.dispose();g=ng} // las STL siguen como STL: una cara, tres vértices
   g.computeVertexNormals();g.name=o.geometry.name;o.geometry.dispose();o.geometry=g;despues+=r.despues-n;
  }catch(e){console.warn('No se pudo simplificar',o.name,e)}
  hechos++;
 }
 if(despues>=antes*.95&&!horneadas)return null;
 return {antes,despues,ms:performance.now()-t0,horneadas};
}
function avisoSimplificado({antes,despues,horneadas},files,reabrir=null){
 document.querySelector('.aviso-simp')?.remove();
 const fmt=n=>Math.round(n).toLocaleString('es');
 const a=document.createElement('div');a.className='aviso aviso-simp';a.setAttribute('role','status');
 a.innerHTML=`<span>Modelo optimizado: <b>${fmt(antes)}</b> → <b>${fmt(despues)}</b> triángulos, sin cambios visibles al imprimir.${horneadas?' Los colores de su imagen quedaron pintados en el modelo.':''}</span><button type="button" class="aviso-orig">Usar original</button><button type="button" class="aviso-cerrar" aria-label="Cerrar aviso">×</button>`;
 a.querySelector('.aviso-cerrar').onclick=()=>a.remove();
 a.querySelector('.aviso-orig').onclick=()=>{a.remove();status('Abriendo el modelo original, sin optimizar…');if(reabrir)reabrir();else loadFile(files,{original:true})};
 $('escenaVista').append(a);setTimeout(()=>a.remove(),15000);
 status(`Modelo optimizado: ${fmt(antes)} → ${fmt(despues)} triángulos. Si prefieres el original, pulsa «Usar original».`);
}
async function loadFile(files,{original=false,agregar=false}={}){if(!files?.length)return;files=[...files];let simp=null;let cleanup=()=>{},missingTextures=null;status('Leyendo archivos locales…');try{
  const bundle=chooseModelBundle(files),file=bundle.main,ext=file.name.split('.').pop().toLowerCase();
  const buf=await file.arrayBuffer();let object;
  if(ext==='stl'){const geo=new STLLoader().parse(buf);geo.rotateX(-Math.PI/2);geo.computeVertexNormals();object=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0x58b7f6,roughness:.6,side:THREE.DoubleSide}));object.name=file.name.replace(/\.stl$/i,'')}
  else if(ext==='obj'){
    const source=new TextDecoder().decode(buf),loader=new OBJLoader();
    if(bundle.mtl){
      const missing=new Set(),urls=[];
      const manager=new THREE.LoadingManager();
      manager.setURLModifier(url=>{
        const key=resourceName(url),asset=bundle.assets.get(key);
        if(!asset||asset===bundle.mtl){missing.add(key);return 'data:,'}
        const objectURL=URL.createObjectURL(asset);urls.push(objectURL);return objectURL;
      });
      let released=false;
      const release=()=>{if(released)return;released=true;urls.forEach(url=>URL.revokeObjectURL(url))};
      const timer=setTimeout(release,120000);
      cleanup=()=>{clearTimeout(timer);release()};
      manager.onLoad=()=>{clearTimeout(timer);release()};
      const materials=new MTLLoader(manager).parse(await bundle.mtl.text(),'');
      materials.preload();loader.setMaterials(materials);
      missingTextures=missing;
    }
    object=loader.parse(source);
  }
  else if(ext==='glb'){const gltf=await new GLTFLoader().parseAsync(buf,'');object=gltf.scene}
  else if(ext==='fbx'){object=new FBXLoader().parse(buf,'')}
  else if(ext==='3mf'){object=new ThreeMFLoader().parse(buf);object.rotateX(-Math.PI/2)}// STL y 3MF traen Z hacia arriba (como Bambu): se ponen de pie
  else throw Error('Formato no admitido');
  // Antes de tocar el proyecto abierto se comprueba que el archivo trae algo que mostrar.
  {let n=0;object.traverse(c=>{if(c.isMesh)n+=c.geometry?.attributes?.position?.count||0});if(n<3)throw Error('el archivo no contiene ninguna malla')}
  if(!original)simp=await simplificarAuto(object);
  // Tamaño deseado: se pregunta al subir (al reabrir el original sin optimizar se repite la misma escala).
  {const k=original&&escalaUltima?escalaUltima:await preguntarTamano(object,file.name.replace(/\.[^.]+$/,''));escalaUltima=k;if(k!==1){object.scale.multiplyScalar(k);object.updateMatrixWorld(true)}}
  const marcaUndo=undo.length;prepare(object,file.name.replace(/\.[^.]+$/,''),agregar);
  if(simp)avisoSimplificado(simp,files,agregar?()=>{if(undo.length>marcaUndo){redo=[];restore(undo.pop())}loadFile(files,{original:true,agregar:true})}:null);
  if(ext==='obj'&&bundle.mtl)status(`${meshes.length} malla(s) cargadas con materiales OBJ locales.${missingTextures?.size?' Faltan texturas: '+[...missingTextures].join(', ')+'.':''} Revisa el diagnóstico antes de cortar.`);
}catch(e){cleanup();console.error(e);status('No se pudo abrir el modelo: '+(e instanceof RangeError||e instanceof SyntaxError?'el archivo está dañado o incompleto':e.message)+(modelLoaded?'. Tu proyecto sigue como estaba.':''))}}
$('openBtn').onclick=()=>$('file').click();$('file').onchange=e=>{const f=[...(e.target.files||[])];e.target.value='';if(!f.length)return;if(modelLoaded)preguntarAgregar(f);else loadFile(f)};
$('demoBtn').onclick=()=>{const g=new THREE.Group();[['Cabeza',new THREE.SphereGeometry(22,24,16),0xf2b58c,[0,65,0]],['Torso',new THREE.BoxGeometry(40,55,24),0x348ae3,[0,15,0]],['Piernas',new THREE.BoxGeometry(35,44,22),0x525188,[0,-35,0]]].forEach(([name,geo,color,p])=>{const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color}));m.name=name;m.position.set(...p);g.add(m)});prepare(g,'Figura de demostración');status('Modelo de ejemplo cargado: tres objetos geométricos independientes.')};

// Ejemplos de la v2f. Sus sopas usan Z hacia arriba; aquí se giran a Y hacia arriba.
function meshFromSoup(soup,colors,palette,name){
 const n=soup.length/9,order=Array.from({length:n},(_,i)=>i);if(colors)order.sort((a,b)=>colors[a]-colors[b]);
 const pos=new Float32Array(soup.length);
 order.forEach((f,i)=>{for(let k=0;k<3;k++){const o=9*f+3*k,d=9*i+3*k;pos[d]=soup[o];pos[d+1]=soup[o+2];pos[d+2]=-soup[o+1];}});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
 let material;
 if(colors&&palette){
  material=palette.map(p=>new THREE.MeshStandardMaterial({color:new THREE.Color(p.hex),roughness:.6}));
  let start=0;for(let i=1;i<=n;i++)if(i===n||colors[order[i]]!==colors[order[start]]){g.addGroup(3*start,3*(i-start),colors[order[start]]);start=i;}
 }else material=new THREE.MeshStandardMaterial({color:0x9fb3c4,roughness:.6});
 g.computeVertexNormals();g.computeBoundingBox();
 const m=new THREE.Mesh(g,material);m.name=name;return {mesh:m,order};
}
function loadMushroomExample(){
 const h=sampleMushroom(),{mesh}=meshFromSoup(h.pos,h.col,h.palette,'Hongo');
 const grp=new THREE.Group();grp.add(mesh);prepare(grp,'Ejemplo: hongo de 3 colores');selected=mesh;updateList();
 status('Hongo con 3 colores (sombrero, tallo y manchas). Prueba «Separación inteligente», el corte por plano o el Bisturí libre alrededor de una mancha.');
}
function loadPebbleExample(){
 const soup=apoyarSopa(guijarro(5)),{mesh,order}=meshFromSoup(soup,null,null,'Guijarro');
 const grp=new THREE.Group();grp.add(mesh);prepare(grp,'Ejemplo: guijarro');selected=mesh;
 const faces=new Set();
 order.forEach((f,i)=>{const o=9*f;const cx=(soup[o]+soup[o+3]+soup[o+6])/3,cy=(soup[o+1]+soup[o+4]+soup[o+7])/3,cz=(soup[o+2]+soup[o+5]+soup[o+8])/3;if(Math.hypot(cx-4,cy-2,cz-47)<14)faces.add(i);});
 surfaceSelections.set(mesh.uuid,faces);updateSurfaceOverlay(mesh);updateSurfaceInfo();updateList();
 status('Guijarro orgánico con una selección de ejemplo (la «cabeza»). Pulsa «Cortar región marcada» y luego «Calcular y previsualizar».');
}
$('demoMushroomBtn').onclick=loadMushroomExample;
function loadColorExample(f,nombre,titulo,msg){const h=f(),{mesh}=meshFromSoup(h.pos,h.col,h.palette,nombre);const grp=new THREE.Group();grp.add(mesh);prepare(grp,titulo);selected=mesh;updateList();status(msg);}
$('demoSnowmanBtn').onclick=()=>loadColorExample(sampleSnowman,'Muñeco de nieve','Ejemplo: muñeco de nieve','Muñeco de nieve con 4 colores (cuerpo, sombrero con ojos y botones, bufanda y nariz). Prueba la Separación inteligente: la bufanda rodea el cuello.');
$('demoCactusBtn').onclick=()=>loadColorExample(sampleCactus,'Cactus','Ejemplo: cactus en maceta','Cactus en maceta con 5 colores (cactus, maceta, tierra, flor y centro). Prueba el Bisturí curvo en un brazo o los encajes entre cactus y maceta.');
$('demoRocketBtn').onclick=()=>loadColorExample(sampleRocket,'Cohete','Ejemplo: cohete','Cohete con 5 colores (cuerpo, punta y aletas, ventanilla, tobera y llama). Prueba la Separación inteligente o la cuña en modo cilindro sobre la ventanilla.');$('demoPebbleBtn').onclick=loadPebbleExample;
$('scaleBtn').onclick=()=>{if(!modelLoaded)return status('Primero carga un modelo.');const enCm=unidadMedida()==='cm',h0=Number($('height').value),h=enCm?h0:h0/10;if(!Number.isFinite(h)||h<=0)return status(`Introduce una altura válida en ${enCm?'centímetros':'milímetros'}.`);const box=new THREE.Box3().setFromObject(root),size=box.getSize(new THREE.Vector3());if(size.y<=0)return status('El modelo no tiene altura válida.');save();root.scale.multiplyScalar(h*10/size.y);fit();updateStats();status(`Altura ajustada proporcionalmente a ${h0} ${enCm?'cm':'mm'} (asumiendo unidades del modelo en mm).`)};
document.querySelectorAll('.mode').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;document.querySelectorAll('.mode').forEach(x=>x.classList.toggle('active',x===b));updateStats();status('Modo '+mode+': las operaciones de segmentación se añadirán en próximas versiones.')});
function setTool(t){if(unirModo)salirUnir();if(medir)salirMedir();if(t!=='Corte'&&!cambiandoCorte&&herramientaCorteActiva()){cambiandoCorte=true;try{if(cajonCorte)window.dispatchEvent(new CustomEvent('cajon-abierto',{detail:null}));if(window.bisturiInteligente?.activo&&!window.bisturiInteligente.cortando)window.bisturiInteligente.salir();if(window.bisturiCortePlano?.activo)window.bisturiCortePlano.activar(false);}finally{cambiandoCorte=false}}if(t!=='Pincel')bisturiPincel.ocultar();if(surfaceSelector.busy())cancelSurfaceWork();if(bedMode){leaveBed();}tool=t;(transform.detach(),gizmoTarget=null);if(t==='Mover'&&selected&&!explode)attachGizmo(selected);if(t==='Mover'&&explode)status('Reúne las piezas antes de moverlas para conservar su posición real.');$('selectTool').classList.toggle('active',t==='Seleccionar');$('moveTool').classList.toggle('active',t==='Mover');$('brushTool').classList.toggle('active',t==='Pincel');$('wandTool').classList.toggle('active',t==='Varita');updateStats()}
// Herramientas de corte (bisturíes, cuña, corte por plano, Separación inteligente): mientras una está activa,
// se apagan Seleccionar/Mover/Girar/Escalar (sin flechas en la pieza y sin que un toque cambie la selección).
const HERR_CORTE=['bisturi','bisturiLibre','bisturiMagnetico','bisturiCurvo','bisturiCuna'];var cajonCorte=false,cambiandoCorte=false;
function herramientaCorteActiva(){return cajonCorte||(!!window.bisturiInteligente?.activo&&!window.bisturiInteligente.cortando)||!!window.bisturiCortePlano?.activo}
function sincronizarCorte(){if(cambiandoCorte)return;const on=herramientaCorteActiva();if(on&&tool!=='Corte'){cambiandoCorte=true;try{setTool('Corte')}finally{cambiandoCorte=false}}else if(!on&&tool==='Corte')setTool('Seleccionar');}
window.addEventListener('cajon-abierto',e=>{if(e.detail&&unirModo)salirUnir();cajonCorte=HERR_CORTE.includes(e.detail);setTimeout(sincronizarCorte,0)});
$('selectTool').onclick=()=>setTool('Seleccionar');$('moveTool').onclick=()=>setTool('Mover');transform.addEventListener('mouseDown',()=>save());let statsQueued=false;
transform.addEventListener('objectChange',()=>{dirty=true;if(!statsQueued){statsQueued=true;requestAnimationFrame(()=>{statsQueued=false;updateStats();});}});
// Resolución adaptable: mientras se gira la vista o se mueve una pieza se dibuja con menos píxeles.
// En modelos grandes la resolución de reposo también se limita (las tabletas tienen hasta 3 píxeles por punto).
const resolucionIdeal=()=>{const n=sceneTriangles();return Math.min(devicePixelRatio,n>1500000?1:n>600000?1.25:n>200000?1.5:2)};
let lowResTimer=0,interactuando=false;
function sceneTriangles(){let n=0;for(const m of meshes){const g=m.geometry;n+=(g.index?g.index.count:g.attributes.position.count)/3;}return n;}
function interactionStart(){interactuando=true;clearTimeout(lowResTimer);const n=sceneTriangles();if(n<150000)return;const low=n>1500000?.6:n>600000?.8:1;if(renderer.getPixelRatio()!==low){renderer.setPixelRatio(low);resize();}}
function interactionEnd(){clearTimeout(lowResTimer);lowResTimer=setTimeout(()=>{interactuando=false;ajustarResolucion()},250);}
function ajustarResolucion(){if(interactuando)return;const r=resolucionIdeal();if(renderer.getPixelRatio()!==r){renderer.setPixelRatio(r);resize();window.bisturiRedibujar?.()}}
orbit.addEventListener('start',interactionStart);orbit.addEventListener('end',interactionEnd);
// Navegación (girar, desplazar o acercar la cámara): la interfaz muestra el icono de navegar junto al puntero.
orbit.addEventListener('start',()=>window.dispatchEvent(new CustomEvent('bisturi-navegar',{detail:true})));orbit.addEventListener('end',()=>window.dispatchEvent(new CustomEvent('bisturi-navegar',{detail:false})));
// Indicador 3D de navegación: dos aros con flechas (rojo horizontal, verde vertical) donde está el puntero.
// Está fijo en el mundo, así que al girar la vista se ve girar en 3D; siempre del mismo tamaño en pantalla.
// Vista previa de los pinceles: círculo en pantalla (siempre visible, aunque el dedo tape el centro)
// y un disco sobre la superficie con el área que se va a marcar. Lo usan el Pincel de selección y la Separación inteligente.
window.bisturiPincel=(()=>{
  const caja=renderer.domElement.parentElement,anillo=document.createElement('div');anillo.className='anillo-pincel';anillo.hidden=true;caja.append(anillo);
  const disco=new THREE.Mesh(new THREE.CircleGeometry(1,48),new THREE.MeshBasicMaterial({color:0xffd23f,transparent:true,opacity:.42,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
  disco.visible=false;disco.renderOrder=26;disco.raycast=()=>{};scene.add(disco);
  const Z=new THREE.Vector3(0,0,1);let espera=0;
  // píxeles de pantalla que ocupa una longitud del mundo a la distancia de ese punto
  const pxPorUnidad=p=>{const h=renderer.domElement.clientHeight||600;return camera.isPerspectiveCamera?h/(2*camera.position.distanceTo(p)*Math.tan(camera.fov*Math.PI/360)):h*camera.zoom/(camera.top-camera.bottom)};
  return{
    mostrar(e,punto,radio,normal,quitar=false){
      clearTimeout(espera);
      const rc=caja.getBoundingClientRect(),rp=Math.max(6,Math.min(400,radio*pxPorUnidad(punto)));
      anillo.style.width=anillo.style.height=2*rp+'px';anillo.style.transform=`translate(${e.clientX-rc.left-rp}px,${e.clientY-rc.top-rp}px)`;
      anillo.classList.toggle('quitar',!!quitar);anillo.hidden=false;
      disco.material.color.set(quitar?0xff6b6b:0xffd23f);disco.position.copy(punto);disco.scale.setScalar(radio);
      if(normal)disco.quaternion.setFromUnitVectors(Z,normal.clone().normalize());else disco.quaternion.copy(camera.quaternion);
      disco.visible=true;window.bisturiRedibujar?.();
    },
    pxPorUnidad,
    // radio en el mundo de un pincel de «px» píxeles en ese punto de la pantalla
    radioMundo:(punto,px)=>px/pxPorUnidad(punto),
    ocultar(ms=0){clearTimeout(espera);espera=setTimeout(()=>{anillo.hidden=true;disco.visible=false;window.bisturiRedibujar?.()},ms)}
  };
})();
// normal de la cara tocada, en coordenadas del mundo
const normalMundo=h=>h?.face?h.face.normal.clone().transformDirection(h.object.matrixWorld):null;
const gizmoNav=(()=>{
  const g=new THREE.Group();g.visible=false;
  const mat=c=>new THREE.MeshPhysicalMaterial({color:c,emissive:c,emissiveIntensity:.18,roughness:.12,metalness:0,clearcoat:1,clearcoatRoughness:.1,transparent:true,opacity:0,side:THREE.DoubleSide,depthTest:false,depthWrite:false});
  // Aro como cinta plana (sección rectangular): tramo de corona extruido a lo largo del eje del aro.
  const R=1,grueso=.07,ancho=.2;
  const tramo=(a0,a1,m)=>{const sh=new THREE.Shape(),n=40,ro=R+grueso/2,ri=R-grueso/2;
    for(let i=0;i<=n;i++){const a=a0+(a1-a0)*i/n;i?sh.lineTo(ro*Math.cos(a),ro*Math.sin(a)):sh.moveTo(ro*Math.cos(a),ro*Math.sin(a))}
    for(let i=n;i>=0;i--){const a=a0+(a1-a0)*i/n;sh.lineTo(ri*Math.cos(a),ri*Math.sin(a))}
    const geo=new THREE.ExtrudeGeometry(sh,{depth:ancho,bevelEnabled:false,curveSegments:40});geo.translate(0,0,-ancho/2);return new THREE.Mesh(geo,m)};
  // Punta de flecha plana, en la misma superficie de la cinta, apuntando en el sentido del giro.
  const punta=(a,m)=>{const nr=new THREE.Vector3(Math.cos(a),Math.sin(a),0),t=new THREE.Vector3(-Math.sin(a),Math.cos(a),0),Z=new THREE.Vector3(0,0,1),L=.36,hw=ancho*1.25;
    const V=(sx,z,r)=>nr.clone().multiplyScalar(r).addScaledVector(t,sx).addScaledVector(Z,z);
    const P=[V(0,-hw,R-grueso/2),V(0,hw,R-grueso/2),V(L,0,R-grueso/2),V(0,-hw,R+grueso/2),V(0,hw,R+grueso/2),V(L,0,R+grueso/2)];
    const geo=new THREE.BufferGeometry().setFromPoints(P);geo.setIndex([0,1,2,3,5,4,0,3,4,0,4,1,1,4,5,1,5,2,2,5,3,2,3,0]);geo.computeVertexNormals();return new THREE.Mesh(geo,m)};
  // Cada aro: dos tramos con su flecha al final (mismo sentido de giro), con huecos entre ellos.
  const aro=c=>{const a=new THREE.Group(),m=mat(c),d=THREE.MathUtils.degToRad;
    for(const [i0,i1] of [[d(25),d(160)],[d(205),d(340)]]){a.add(tramo(i0,i1,m));a.add(punta(i1,m))}
    a.traverse(o=>{o.renderOrder=999;o.raycast=()=>{}});return a};
  const rojo=aro(0xff3341);rojo.rotation.x=Math.PI/2;           // horizontal
  const verde=aro(0x29c95c);verde.rotation.y=Math.PI/2;verde.scale.setScalar(.92); // vertical
  const rojoG=new THREE.Group();rojoG.add(rojo);rojoG.rotation.y=THREE.MathUtils.degToRad(30); // huecos y flechas rojas a los lados
  g.add(rojoG,verde);scene.add(g);
  // Sigue al puntero: se coloca donde está el ratón o el dedo, a la profundidad del centro de giro.
  const ptr={x:null,y:null},rc=new THREE.Raycaster(),ndc=new THREE.Vector2(),plano=new THREE.Plane(),enPunto=new THREE.Vector3(),dirCam=new THREE.Vector3();
  // Con dos dedos el indicador va en el punto medio entre los dedos.
  const toques=new Map();
  for(const t of ['pointerup','pointercancel'])window.addEventListener(t,e=>toques.delete(e.pointerId),{capture:true,passive:true});
  const seguir=e=>{const r=renderer.domElement.getBoundingClientRect();
    if(e.pointerType==='touch'){toques.set(e.pointerId,{x:e.clientX-r.left,y:e.clientY-r.top});const p=[...toques.values()];ptr.x=p.reduce((a,q)=>a+q.x,0)/p.length;ptr.y=p.reduce((a,q)=>a+q.y,0)/p.length;return}
    ptr.x=e.clientX-r.left;ptr.y=e.clientY-r.top};
  for(const t of ['pointerdown','pointermove'])renderer.domElement.addEventListener(t,seguir,{capture:true,passive:true});
  const donde=()=>{
    if(ptr.x==null)return orbit.target;
    const r=renderer.domElement.getBoundingClientRect();ndc.set(ptr.x/r.width*2-1,-(ptr.y/r.height)*2+1);rc.setFromCamera(ndc,camera);
    camera.getWorldDirection(dirCam);plano.setFromNormalAndCoplanarPoint(dirCam,orbit.target);
    return rc.ray.intersectPlane(plano,enPunto)||orbit.target};
  // ---- Qué está haciendo la cámara: girar, mover (desplazar) o zoom ----
  // Se decide por el movimiento real de la cámara en cada fotograma (no por los dedos), con memoria:
  // el modo elegido solo cambia si otro movimiento domina con claridad. Así no salta de un icono a otro.
  let activo=false,gracia=0,prev=null,modo=null,signo=0;const sc={girar:0,mover:0,zoom:0};
  const foto=()=>({dir:camera.position.clone().sub(orbit.target).normalize(),dist:camera.position.distanceTo(orbit.target),target:orbit.target.clone()});
  const avisar=()=>window.dispatchEvent(new CustomEvent('bisturi-nav-modo',{detail:{modo,signo}}));
  orbit.addEventListener('start',()=>{if(!activo&&performance.now()>gracia){prev=foto();sc.girar=sc.mover=sc.zoom=0;if(modo){modo=null;avisar()}}activo=true});
  orbit.addEventListener('end',()=>{activo=false;gracia=performance.now()+320});
  function clasificar(){
    const vivo=activo||performance.now()<gracia;
    if(!vivo){if(modo){modo=null;signo=0;avisar()}return}
    if(!prev){prev=foto();return}
    const c=foto();
    const dr=Math.acos(Math.min(1,Math.max(-1,c.dir.dot(prev.dir)))),dz=Math.log(c.dist/prev.dist),dp=c.target.distanceTo(prev.target)/Math.max(1e-6,c.dist);
    sc.girar=sc.girar*.8+dr;sc.zoom=sc.zoom*.8+Math.abs(dz);sc.mover=sc.mover*.8+dp*1.5;
    let mejor='girar';for(const k of ['zoom','mover'])if(sc[k]>sc[mejor])mejor=k;
    let cambio=false;
    if(sc[mejor]>.006){
      // El icono se decide con el primer movimiento y ya no cambia hasta soltar (aunque luego se haga otro).
      if(!modo){modo=mejor;cambio=true}
    }
    if(modo==='zoom'&&Math.abs(dz)>1e-4){const s2=dz<0?1:-1;if(s2!==signo){signo=s2;cambio=true}}
    if(cambio){
      if(modo==='girar'&&opacidad<.05){const v=camera.position.clone().sub(orbit.target);g.rotation.set(0,Math.atan2(v.x,v.z)-THREE.MathUtils.degToRad(28),0)}
      avisar()}
    prev=c;
  }
  let opacidad=0;
  return {animando:()=>opacidad>.005||!!modo,actualizar(){
    clasificar();
    // Los aros 3D solo salen al GIRAR la vista (mover = mano, zoom = lupa).
    const meta=modo==='girar'?1:0;opacidad+=(meta-opacidad)*.25;if(Math.abs(meta-opacidad)<.01)opacidad=meta;
    g.visible=opacidad>.01;if(!g.visible)return;
    g.position.copy(donde());
    const d=camera.position.distanceTo(g.position),h=renderer.domElement.clientHeight||600;
    g.scale.setScalar(d*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*2*(32/h)); // ~32 px de radio
    g.traverse(o=>{if(o.material)o.material.opacity=.82*opacidad});
  }};
})();
transform.addEventListener('dragging-changed',e=>e.value?interactionStart():interactionEnd());
$('xrayBtn').onclick=()=>{if(!modelLoaded)return;save();xray=!xray;applyVisualState();dirty=true};
// Explosión gradual (como la primera versión): cada pieza se aleja del centro del modelo en su
// propia dirección, en proporción al deslizador. Los pasadores sueltos se quedan en su sitio.
let explodeAmount=0,explodeDeltas=new Map();
function setExplodeAmount(a){
  explodeAmount=Math.max(0,Math.min(1,a));
  for(const m of meshes){const o=explodeOrigins.get(m.uuid),d=explodeDeltas.get(m.uuid);if(o&&d)m.position.copy(o).addScaledVector(d,explodeAmount)}
  refreshCutGuide();dirty=true;
}
$('explodeBtn').onclick=()=>{if(!modelLoaded)return;
  if(!explode){
    save();explodeOrigins=new Map(meshes.map(m=>[m.uuid,m.position.clone()]));explodeDeltas=new Map();explode=true;(transform.detach(),gizmoTarget=null);
    root.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(root),center=box.getCenter(new THREE.Vector3()),tam=box.getSize(new THREE.Vector3()).length();
    meshes.forEach((m,i)=>{
      if(m.userData.bisturiAlignmentPin){explodeDeltas.set(m.uuid,new THREE.Vector3());return}
      const c=new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3()),v=c.sub(center).multiplyScalar(0.9);
      if(v.length()<tam*0.02)v.set(Math.cos(i*2.4),.4,Math.sin(i*2.4)).normalize().multiplyScalar(tam*0.15);
      // De dirección mundial a desplazamiento local del padre.
      if(m.parent){const ps=new THREE.Vector3();m.parent.getWorldScale(ps);v.applyQuaternion(m.parent.getWorldQuaternion(new THREE.Quaternion()).invert());v.set(v.x/Math.max(1e-6,ps.x),v.y/Math.max(1e-6,ps.y),v.z/Math.max(1e-6,ps.z))}
      explodeDeltas.set(m.uuid,v);
    });
    setExplodeAmount(0.5);
  }else{
    meshes.forEach(m=>{const pos=explodeOrigins.get(m.uuid);if(pos)m.position.copy(pos)});explodeOrigins.clear();explodeDeltas.clear();explode=false;explodeAmount=0;
    if(tool==='Mover'&&selected&&!bedMode)attachGizmo(selected)
  }
  applyVisualState();refreshCutGuide();syncResultButtons();updateStats();dirty=true;
  window.dispatchEvent(new CustomEvent('bisturi-explosion',{detail:{activa:explode,cantidad:explodeAmount}}));
};
// Cortes por plano en ejes mundiales o normal inclinada (experimental).
$('previewCutBtn').onclick=()=>setGuide(!showCutGuide);
$('touchPlaneBtn').onclick=togglePlaneTouch;
$('mobileTouchPlane').onclick=()=>{if($('cutOrientation').value!==$('mobileCutOrientation').value){$('cutOrientation').value=$('mobileCutOrientation').value;$('cutAngles').hidden=$('cutOrientation').value!=='inclinado'}$('cutPercent').value=$('mobileCutPercent').value;$('cutAngleX').value=$('mobileCutAngleX').value;$('cutAngleZ').value=$('mobileCutAngleZ').value;togglePlaneTouch();};
$('showCutResult').onclick=()=>$('explodeBtn').click();
// Núcleo del corte por plano: corta «m» por el plano de normal mundial «normal» a la fracción
// indicada, comprueba el resultado y sustituye la pieza por sus dos mitades. Lanza un error
// (sin tocar nada) si no se puede. Lo usan «Aplicar corte por plano» y la herramienta Bisturí.
function cutMeshWithPlane(m,normal,fraction,{beforeChange=()=>{},strict=true}={}){
  let result;
  try{result=sliceMeshByWorldPlane(m,normal,fraction)}catch(e){throw Error('No se aplicó el corte: '+e.message)}
  try{
    if(strict&&!result.largeMesh){requireClosedResult(result.upper,'Mitad superior');requireClosedResult(result.lower,'Mitad inferior');}
    assertCutVolumeConservation(m.geometry,result.upper,result.lower);
    m.updateWorldMatrix(true,false);
    const worldPoint=new THREE.Vector3();
    assertCutHalfspaces(m.geometry,result.upper,result.lower,{
      offset:result.planeOffset,
      project:(x,y,z)=>normal.dot(worldPoint.set(x,y,z).applyMatrix4(m.matrixWorld))
    });
    if(strict&&!result.largeMesh)assertMatchingCutSeams(result.upper,result.lower,{
      offset:result.planeOffset,
      project:(x,y,z)=>normal.dot(worldPoint.set(x,y,z).applyMatrix4(m.matrixWorld))
    });
  }
  catch(e){result.upper.dispose();result.lower.dispose();throw Error('Corte cancelado: '+e.message)}
  beforeChange();(transform.detach(),gizmoTarget=null);
  const sourceBed=beds.find(b=>b.items.includes(m.uuid));
  const sourceMaterials=Array.isArray(m.material)?m.material:[m.material];
  const make=(geo,which)=>{
    const mat=sourceMaterials.map(material=>material?.clone?.()||new THREE.MeshStandardMaterial({color:0xffffff}));
    mat.push(new THREE.MeshStandardMaterial({color:0xd5c2a5,roughness:.8,side:THREE.DoubleSide}));
    const obj=new THREE.Mesh(geo,mat);obj.name=m.name+' '+which;
    obj.position.copy(m.position);obj.quaternion.copy(m.quaternion);obj.scale.copy(m.scale);
    m.parent.add(obj);basePositions.set(obj.uuid,obj.position.clone());originalMaterials.set(obj.uuid,obj.material);
    return obj;
  };
  const positive=make(result.upper,'lado positivo');
  const negative=make(result.lower,'lado negativo');
  if(result.connectorPoint){
    positive.updateWorldMatrix(true,false);const invCut=positive.matrixWorld.clone().invert();
    const info={point:result.connectorPoint.toArray(),normal:result.connectorNormal.toArray(),maxRadius:result.connectorRadius,
      localPoint:result.connectorPoint.clone().applyMatrix4(invCut).toArray(),localNormal:result.connectorNormal.clone().transformDirection(invCut).toArray()};
    positive.userData.bisturiCut={...info,mate:negative.uuid,side:'positive'};
    negative.userData.bisturiCut={...info,mate:positive.uuid,side:'negative'};
  }
  m.removeFromParent();meshes.splice(meshes.indexOf(m),1,positive,negative);
  if(sourceBed){sourceBed.items=sourceBed.items.filter(id=>id!==m.uuid);delete sourceBed.placements[m.uuid]}
  disablePegTouch();pegCustomOffsets=null;pegAutoInfo=null;clearPegMarkers();
  return {positive,negative,result};
}
$('cutPlaneBtn').onclick=async()=>{
  if(bedMode)return status('Vuelve a la vista de modelo antes de cortar.');
  if(!selected)return status('Selecciona una malla para cortarla.');
  if(explode)return status('Desactiva la vista explotada antes de cortar.');
  if(xray)return status('Desactiva Rayos X antes de cortar.');
  const m=selected;
  if(!m.geometry?.attributes?.position)return status('No hay geometría editable.');
  try{verifyOperationInput(m.geometry,'Corte por plano')}catch(e){return status(e.message)}
  const fraction=Number($('cutPercent').value)/100;
  const axis=$('cutOrientation').value;
  let normal;
  if(axis==='X')normal=new THREE.Vector3(1,0,0);
  else if(axis==='Z')normal=new THREE.Vector3(0,0,1);
  else if(axis==='inclinado'){
    const angleX=Number($('cutAngleX').value),angleZ=Number($('cutAngleZ').value);
    if(!Number.isFinite(angleX)||!Number.isFinite(angleZ))return status('Indica ángulos válidos.');
    normal=new THREE.Vector3(0,1,0).applyEuler(new THREE.Euler(THREE.MathUtils.degToRad(angleX),0,THREE.MathUtils.degToRad(angleZ),'XYZ'));
  }else normal=new THREE.Vector3(0,1,0);
  const triCount=(m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count)/3;
  if(triCount>150000){status(`Cortando ${Math.round(triCount).toLocaleString('es')} triángulos… puede tardar unos segundos.`);$('cutPlaneBtn').disabled=true;await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,30)));$('cutPlaneBtn').disabled=false;if(selected!==m||!meshes.includes(m))return status('La selección cambió; vuelve a pulsar «Aplicar corte por plano».');}
  let out;
  try{out=cutMeshWithPlane(m,normal,fraction,{beforeChange:()=>{setGuide(false);save();}})}catch(e){return status(e.message)}
  const result=out.result;
  selected=out.positive;cutPair=[out.positive,out.negative];syncResultButtons();dirty=true;refreshBeds();updateList();updateStats();fit();
  status(`Corte ${axis} efectuado: dos mallas separadas. `+(result.warning||`Revisa que sus superficies sean válidas en el laminador.`));
};

// Encajes experimentales: distribución lineal en plano y operaciones CSG reales.
// La zona segura es una estimación conservadora del algoritmo de corte, no una prueba manifold.
const pegMarkers=new THREE.Group();scene.add(pegMarkers);
let pegTouchActive=false, pegDrag=null, pegCustomOffsets=null, pegAutoInfo=null, pegFastPreview=false;
const pegPointerRay=new THREE.Raycaster(),pegPointerNdc=new THREE.Vector2();
function pegPointFromPointer(event){
  const rect=renderer.domElement.getBoundingClientRect();
  pegPointerNdc.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);
  pegPointerRay.setFromCamera(pegPointerNdc,camera);
}
// Plano del corte en el mundo según la posición actual de una mitad (si se movió, el plano la acompaña).
function cutFrame(info,mesh){
  mesh=mesh||meshes.find(x=>x.userData?.bisturiCut===info);
  if(mesh&&info.localPoint){mesh.updateWorldMatrix(true,false);return {point:new THREE.Vector3().fromArray(info.localPoint).applyMatrix4(mesh.matrixWorld),normal:new THREE.Vector3().fromArray(info.localNormal).transformDirection(mesh.matrixWorld).normalize()};}
  return {point:new THREE.Vector3().fromArray(info.point),normal:new THREE.Vector3().fromArray(info.normal).normalize()};
}
function pegAxes(info,mesh){
  const frame=cutFrame(info,mesh),normal=frame.normal;
  const guide=Math.abs(normal.y)<.9?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0);
  const tangent=new THREE.Vector3().crossVectors(normal,guide).normalize();
  const bitangent=new THREE.Vector3().crossVectors(normal,tangent).normalize();
  return {normal,tangent,bitangent,point:frame.point};
}
function disablePegTouch(){
  pegTouchActive=false;pegDrag=null;orbit.enabled=true;
  const b=$('pegTouchBtn');if(b){b.classList.remove('active');b.textContent='Mover pasadores con el dedo';}
}
function syncPegTouchButton(){
  const b=$('pegTouchBtn');if(!b)return;
  b.classList.toggle('active',pegTouchActive);b.textContent=pegTouchActive?'Finalizar movimiento táctil':'Mover pasadores con el dedo';
}

function clearPegMarkers(){while(pegMarkers.children.length){const o=pegMarkers.children[0];o.removeFromParent();o.geometry?.dispose();o.material?.dispose()}}
function syncConnectorShape(){
  const isProfile=['rectangular','dovetail'].includes($('pegShape').value);
  $('rectFields').hidden=!isProfile;
  $('dovetailFields').hidden=$('pegShape').value!=='dovetail';
  $('pegDiameterLabel').hidden=isProfile;
  const dv=$('pegShape').value==='dovetail',lw=$('rectWidth').closest('label'),lh=$('rectHeight').closest('label');
  if(dv&&$('rectWidth').value==='5'&&$('rectHeight').value==='4'){$('rectWidth').value='8';$('rectHeight').value='10';$('dovetailTaper').value='1.5';}
  lw.firstChild.textContent=dv?'Ancho máximo del riel (mm)':'Ancho rectangular (mm)';lh.firstChild.textContent=dv?'Largo del riel (mm)':'Alto rectangular (mm)';
  $('pegCount').closest('label').firstChild.textContent='Cantidad';
  {const ca=$('pegAgujero')?.closest('label');if(ca)ca.hidden=!['circular','rectangular'].includes($('pegShape').value)}
  {const r=$('pegShape').value==='rosca';$('pegCount').closest('label').hidden=r;const ts=$('pegSize')?.closest('label');if(ts)ts.hidden=r;if($('pegAvanzado'))$('pegAvanzado').hidden=r}
  pegCustomOffsets=null;pegAutoInfo=null;disablePegTouch();clearPegMarkers();
  $('pegPreviewInfo').textContent='Elige Ver ubicación de pasadores para revisar la geometría.';
}
$('pegShape').addEventListener('change',syncConnectorShape);
['rectWidth','rectHeight','dovetailTaper'].forEach(id=>$(id).addEventListener('input',()=>{pegCustomOffsets=null;pegAutoInfo=null;disablePegTouch();clearPegMarkers();}));
function pegConfig(){
  const shape=$('pegShape').value;
  if(shape==='rosca')return {shape};
  if(!['circular','rectangular','dovetail','alignment'].includes(shape))throw Error('Tipo de encaje no válido.');
  const width=Number($('rectWidth').value),height=Number($('rectHeight').value);
  if(['rectangular','dovetail'].includes(shape)&&(!Number.isFinite(width)||!Number.isFinite(height)||width<.5||height<.5||width>40||height>40))throw Error('Ancho y alto rectangulares deben estar entre 0.5 y 40 mm.');
  const diameter=shape==='dovetail'?Math.hypot(width+0.5,2*height+0.5):shape==='rectangular'?Math.hypot(width,height):Number($('pegDiameter').value),depth=Number($('pegDepth').value),clearance=Number($('pegClearance').value);
  const count=Number($('pegCount').value),spacing=Number($('pegSpacing').value),u=Number($('pegOffsetU').value),v=Number($('pegOffsetV').value);
  if(![diameter,depth,clearance,count,spacing,u,v].every(Number.isFinite)||diameter<.5||diameter>40||depth<1||depth>40||clearance<.05||clearance>1||diameter/2<=clearance||!Number.isInteger(count)||count<1||count>4||Math.abs(u)>100||Math.abs(v)>100||spacing<1||spacing>100)throw Error('Revisa cantidad, diámetro, profundidad, holgura, separación y desplazamientos.');
  if(count>1&&spacing<diameter+2*clearance+1)throw Error('Los pasadores se solapan o están demasiado próximos. Aumenta la separación.');
  // Comprueba la intención dimensional del pasador y su alojamiento (holgura radial).
  if(shape==='circular')inspectConnectorSpec({diameter,depth,clearance});
  if(shape==='alignment')validateAlignmentPinSpec({diameter,depth,clearance,count});
  else if(['rectangular','dovetail'].includes(shape)&&(width<=2*clearance||height<=2*clearance))throw Error('La holgura es demasiado grande respecto al conector.');
  const taper=shape==='dovetail'?Number($('dovetailTaper').value):0;
  if(shape==='dovetail')validateDovetailSpec({width,height,depth,clearance,taper});
  return {shape,width,height,diameter,depth,clearance,taper,count,spacing,u,v};
}
function pegPositions(info,c){
  const {normal,point,tangent,bitangent}=pegAxes(info);
  const centers=[],offsets=[],v2f=usesV2f(c);
  // Con pasadores redondos, la ubicación automática la decide el motor de la primera versión.
  const list=(pegCustomOffsets?.length&&(v2f||pegCustomOffsets.length===c.count))?pegCustomOffsets:(v2f&&pegAutoInfo?.offsets?.length)?pegAutoInfo.offsets:null;
  const count=list?list.length:c.count;
  for(let i=0;i<count;i++){
    // Reparto por defecto: en fila (2), triángulo (3) o cuadrado (4), centrado en el punto elegido.
    const auto=c.count===3?(()=>{const r=c.spacing/Math.sqrt(3),a=Math.PI/2+i*2*Math.PI/3;return [c.u+r*Math.cos(a),c.v+r*Math.sin(a)]})():c.count===4?[c.u+(i%2?.5:-.5)*c.spacing,c.v+(i<2?-.5:.5)*c.spacing]:[c.u+(i-(c.count-1)/2)*c.spacing,c.v];
    const [du,dv]=list?list[i]:auto;
    if(!v2f&&Math.hypot(du,dv)+c.diameter/2+c.clearance>info.maxRadius*.8)throw Error(c.shape==='dovetail'?'La cola de milano no cabe en la cara del corte: necesita el doble del largo del riel (canal y entrada). Acorta el riel o corta por una zona más ancha.':'Algún encaje queda fuera de la cara del corte. Reduce separación, tamaño o desplazamiento.');
    offsets.push([du,dv]);
    centers.push(point.clone().addScaledVector(tangent,du).addScaledVector(bitangent,dv));
  }
  if(!v2f)for(let i=0;i<centers.length;i++)for(let j=i+1;j<centers.length;j++){
    if(centers[i].distanceTo(centers[j])<c.diameter+2*c.clearance+1)throw Error('Dos pasadores están demasiado próximos. Sepáralos antes de aplicar.');
  }
  return {normal,centers,offsets};
}
// ---- Pasadores redondos con el motor de la primera versión (v2f) ----
// Busca la tapa común de las dos mitades, pone el encaje en el punto con más material
// alrededor, el agujero en la mitad más gruesa y ajusta la profundidad al grosor real.
// Solo rehace la tapa del corte: no exige que el resto de la malla esté perfecta.
// Agujero en el centro del macho (pin cilíndrico y rectangular); la hembra queda como siempre (sin cilindro).
// Medida automática: el agujero mide el 40 % del ancho del macho, con al menos 1.2 mm de pared.
// Devuelve null si está desactivado o si el macho es demasiado pequeño (el encaje queda macizo).
// (rp = 0: los motores admiten además un cilindro en la hembra, que ahora no se usa.)
function agujeroCentral(c){
  if($('pegAgujero')&&!$('pegAgujero').checked)return null;
  if(c.shape!=='circular'&&c.shape!=='rectangular')return null;
  const ancho=c.shape==='rectangular'?Math.min(c.width,c.height):c.diameter,ri=Math.min(.2*ancho,ancho/2-1.2);
  return ri>=.75?{ri,rp:0,desde:0}:null;
}
function avisoAgujero(c){return $('pegAgujero')?.checked!==false&&(c.shape==='circular'||c.shape==='rectangular')&&!agujeroCentral(c)?' (Sin agujero central: el encaje es demasiado pequeño para llevarlo.)':''}
function usesV2f(c){return c.shape==='circular'||c.shape==='alignment'}
function soupInFrame(mesh,M){
  const g=mesh.geometry,p=g.getAttribute('position'),idx=g.getIndex(),n=idx?idx.count:p.count,out=new Float32Array(n*3),e=M.elements;
  for(let i=0;i<n;i++){const k=idx?idx.getX(i):i,x=p.getX(k),y=p.getY(k),z=p.getZ(k);out[3*i]=e[0]*x+e[4]*y+e[8]*z+e[12];out[3*i+1]=e[1]*x+e[5]*y+e[9]*z+e[13];out[3*i+2]=e[2]*x+e[6]*y+e[10]*z+e[14];}
  return out;
}
// Normales con pliegue: la luz se suaviza entre caras casi planas, pero no a través de esquinas marcadas
// (por ejemplo, el borde de un hueco). Así los bordes con triángulos muy finos no se ven con «estrellas».
// Solo cambia cómo se ve; la forma de la pieza es la misma.
function normalesConPliegue(geo,grados=40){
  const g=geo.index?geo.toNonIndexed():geo;if(g!==geo)geo.dispose();
  const P=g.attributes.position.array,nv=P.length/3,nf=nv/3,FN=new Float32Array(nf*3),lim=Math.cos(grados*Math.PI/180);
  for(let f=0;f<nf;f++){const a=9*f,ux=P[a+3]-P[a],uy=P[a+4]-P[a+1],uz=P[a+5]-P[a+2],wx=P[a+6]-P[a],wy=P[a+7]-P[a+1],wz=P[a+8]-P[a+2];FN[3*f]=uy*wz-uz*wy;FN[3*f+1]=uz*wx-ux*wz;FN[3*f+2]=ux*wy-uy*wx}
  const grupo=new Map();for(let v=0;v<nv;v++){const k=P[3*v]+','+P[3*v+1]+','+P[3*v+2];let l=grupo.get(k);if(!l)grupo.set(k,l=[]);l.push(v)}
  const N=new Float32Array(nv*3);
  for(const l of grupo.values())for(const v of l){const f=(v/3)|0,fx=FN[3*f],fy=FN[3*f+1],fz=FN[3*f+2],lf=Math.hypot(fx,fy,fz)||1;let x=0,y=0,z=0;
    for(const w of l){const h=(w/3)|0,hx=FN[3*h],hy=FN[3*h+1],hz=FN[3*h+2],lh=Math.hypot(hx,hy,hz)||1;if((fx*hx+fy*hy+fz*hz)/(lf*lh)>=lim){x+=hx;y+=hy;z+=hz}}
    const ln=Math.hypot(x,y,z)||1;N[3*v]=x/ln;N[3*v+1]=y/ln;N[3*v+2]=z/ln}
  g.setAttribute('normal',new THREE.BufferAttribute(N,3));return g;
}
function geometryFromSoup(sopa,col,inv){
  const nf=sopa.length/9,order=Array.from({length:nf},(_,i)=>i);order.sort((a,b)=>col[a]-col[b]);
  const out=new Float32Array(nf*9),e=inv.elements,g=new THREE.BufferGeometry();
  order.forEach((f,i)=>{for(let k=0;k<3;k++){const o=9*f+3*k,x=sopa[o],y=sopa[o+1],z=sopa[o+2],d=9*i+3*k;out[d]=e[0]*x+e[4]*y+e[8]*z+e[12];out[d+1]=e[1]*x+e[5]*y+e[9]*z+e[13];out[d+2]=e[2]*x+e[6]*y+e[10]*z+e[14];}});
  let start=0;for(let i=1;i<=nf;i++)if(i===nf||col[order[i]]!==col[order[start]]){g.addGroup(3*start,3*(i-start),Math.max(0,col[order[start]]));start=i;}
  g.setAttribute('position',new THREE.Float32BufferAttribute(out,3));g.computeVertexNormals();g.computeBoundingBox();return g;
}
function v2fManual(c){return !!(pegCustomOffsets?.length)||c.u!==0||c.v!==0}
function runV2f(pair,c,{soloUbicar=false,evitar=null}={}){
  const {m,mate,info}=pair;
  m.updateWorldMatrix(true,false);mate.updateWorldMatrix(true,false);
  // Las dos mitades comparten el marco local del modelo original: se usan juntas aunque se hayan movido.
  const M=m.matrixWorld.clone();
  const pieces=[m,mate].map(mesh=>{const col=faceMaterials(mesh.geometry);return {sopa:soupInFrame(mesh,M),col,colNuevo:col[mainFaceIndex(mesh.geometry)]??0}});
  const frame=cutFrame(info,m),minWall=Number($('pegMinWall').value);
  if(!Number.isFinite(minWall)||minWall<0.6||minWall>10)throw Error('El espesor mínimo debe estar entre 0.6 y 10 mm.');
  const J={tipo:c.shape==='alignment'?'pasadores':'macho',d:c.diameter,profundidad:c.shape==='alignment'?c.depth/2:c.depth+0.5,holgura:2*c.clearance,pared:minWall,cantidad:c.count,agujero:c.shape==='circular'?agujeroCentral(c):null};
  let centros=null;
  if(v2fManual(c)){const saved=pegAutoInfo;pegAutoInfo=null;centros=pegPositions(info,c).centers.map(v=>v.toArray());pegAutoInfo=saved;}
  const r=encastresEnCorte(pieces,J,{plano:{punto:frame.point.toArray(),normal:frame.normal.toArray()},centros,soloUbicar,separacion:0,evitar});
  if(!r.ubicaciones.length){
    if(evitar&&(evitar[0].length||evitar[1].length))r.motivo='tapa-defectuosa';
    const why=r.motivo==='sin-tapa'?'No encuentro la tapa plana común de las dos mitades. Junta las mitades (Deshacer) o vuelve a cortar.':r.motivo==='tapa-defectuosa'?'La cara del corte tiene defectos (grietas o cáscaras superpuestas) justo donde cabría el encaje. Mueve el plano de corte unos milímetros y vuelve a intentarlo.':r.motivo==='poco-grosor'?`La pieza es demasiado delgada en la zona del corte para un encaje de ${J.profundidad.toFixed(1)} mm con pared de ${minWall} mm: baja la profundidad o la pared.`:`No cabe un encaje de Ø${c.diameter} mm con pared de ${minWall} mm en la cara del corte: baja el diámetro o la pared.`;
    const z=diagEncastre.zonas;throw Error(why+(z?` [zonas sanas: ${z[0]}/${z[1]} y ${z[2]}/${z[3]}]`:''));
  }
  return {r,M,pieces,J,m,mate};
}
function selectedCutPair(){
  const valido=x=>meshes.includes(x)&&x.visible!==false&&!x.userData.bisturiAlignmentPin;
  const pareja=x=>{const i=x?.userData?.bisturiCut;if(!i)return null;const o=meshes.find(q=>q.uuid===i.mate);return o&&o.userData?.bisturiCut?.mate===x.uuid?o:null};
  let m=valido(selected)?selected:null;
  // 1) Unión de un corte recto (plano o Bisturí) que aún no tiene encaje.
  if(m){const o=pareja(m);if(o&&!encastreEntre(m,o))return {m,mate:o,info:m.userData.bisturiCut}}
  else{
    const libres=meshes.filter(x=>valido(x)&&pareja(x)&&!encastreEntre(x,pareja(x)));
    if(libres.length){m=libres[libres.length-1];selected=m;updateList();return {m,mate:pareja(m),info:m.userData.bisturiCut}}
  }
  // 2) Cualquier otra unión entre dos piezas que comparten la cara del corte.
  const uniones=buscarUniones(m?[m]:meshes.filter(valido)).filter(u=>!encastreEntre(u.a,u.b));
  if(!uniones.length)throw Error(m?`«${m.name}» no comparte una cara de corte libre con otra pieza (o ya tiene encaje en todas).`:'No hay piezas cortadas que compartan una cara de corte. Corta la figura primero.');
  const u=uniones[0];
  if(u.plana){
    // Cara plana: se usa el motor de encajes de siempre (todos los tipos).
    const P=u.a,N=u.b;
    P.userData.bisturiCut={...u.info,mate:N.uuid,side:'positive'};N.userData.bisturiCut={...u.info,mate:P.uuid,side:'negative'};
    if(selected!==P){selected=P;updateList()}
    return {m:P,mate:N,info:P.userData.bisturiCut};
  }
  if(selected!==u.a){selected=u.a;updateList()}
  return {m:u.a,mate:u.b,curva:u};
}
// Uniones: pares de piezas que comparten triángulos (la misma tapa del corte, vista desde cada lado).
// Se comparan en coordenadas locales: las piezas de un mismo modelo comparten marco aunque se muevan.
function buscarUniones(lista){
  const clave=(P,a,b,c)=>{const k=v=>Math.round(P[3*v]*1000)+','+Math.round(P[3*v+1]*1000)+','+Math.round(P[3*v+2]*1000);return [k(a),k(b),k(c)].sort().join('|')};
  const datos=new Map();
  const de=x=>{let d=datos.get(x);if(d)return d;const g=x.geometry,p=g.attributes.position.array,I=g.index?g.index.array:null,n=(I?I.length:p.length/3)/3,tri=I||Uint32Array.from({length:n*3},(_,i)=>i);
    const mapa=new Map();for(let f=0;f<n;f++)mapa.set(clave(p,tri[3*f],tri[3*f+1],tri[3*f+2]),f);d={p,tri,n,mapa};datos.set(x,d);return d};
  const todos=meshes.filter(x=>x.visible!==false&&!x.userData.bisturiAlignmentPin),vistos=new Set(),res=[];
  for(const a of lista)for(const b of todos){
    if(a===b||a.parent!==b.parent)continue;const k=[a.uuid,b.uuid].sort().join();if(vistos.has(k))continue;vistos.add(k);
    const A=de(a),B=de(b);if(A.n>B.n*40&&B.n>2000)continue;
    const caras=[];for(const [key,f] of B.mapa)if(A.mapa.has(key))caras.push(A.mapa.get(key));
    let u=null;
    if(caras.length>=3)u=analizarUnion(a,b,A,caras);
    else u=unionPorContacto(a,b,A,B); // piezas sueltas que se apoyan una en otra por una cara plana
    if(u){u.vol=Math.min(volumenDe(A),volumenDe(B));res.push(u)}
  }
  // Primero las uniones entre las piezas más grandes.
  return res.sort((x,y)=>y.vol-x.vol||y.area-x.area);
}
function volumenDe(D){if(D.vol!==undefined)return D.vol;const P=D.p,T=D.tri;let v=0;for(let f=0;f<D.n;f++){const i=3*T[3*f],j=3*T[3*f+1],k=3*T[3*f+2];v+=P[i]*(P[j+1]*P[k+2]-P[j+2]*P[k+1])-P[i+1]*(P[j]*P[k+2]-P[j+2]*P[k])+P[i+2]*(P[j]*P[k+1]-P[j+1]*P[k])}return D.vol=Math.abs(v)/6}
// Caras planas de una pieza agrupadas por plano (normal y distancia redondeadas).
function planosDe(D){
  if(D.planos)return D.planos;const P=D.p,T=D.tri,m=new Map();
  for(let f=0;f<D.n;f++){const i=3*T[3*f],j=3*T[3*f+1],k=3*T[3*f+2];
    const ux=P[j]-P[i],uy=P[j+1]-P[i+1],uz=P[j+2]-P[i+2],vx=P[k]-P[i],vy=P[k+1]-P[i+1],vz=P[k+2]-P[i+2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz);if(l<1e-9)continue;nx/=l;ny/=l;nz/=l;
    const d=nx*P[i]+ny*P[i+1]+nz*P[i+2],key=Math.round(nx*500)+','+Math.round(ny*500)+','+Math.round(nz*500)+','+Math.round(d*50);
    let g=m.get(key);if(!g)m.set(key,g={n:[nx,ny,nz],d,area:0,c:[0,0,0],caras:[]});
    const ar=l/2;g.area+=ar;g.c[0]+=ar*(P[i]+P[j]+P[k])/3;g.c[1]+=ar*(P[i+1]+P[j+1]+P[k+1])/3;g.c[2]+=ar*(P[i+2]+P[j+2]+P[k+2])/3;g.caras.push(f)}
  for(const g of m.values()){g.c=g.c.map(x=>x/g.area)}
  return D.planos=m;
}
function unionPorContacto(a,b,A,B){
  const bbA=new THREE.Box3().setFromBufferAttribute(a.geometry.attributes.position),bbB=new THREE.Box3().setFromBufferAttribute(b.geometry.attributes.position);
  if(!bbA.clone().expandByScalar(0.05).intersectsBox(bbB))return null;
  const pA=planosDe(A),pB=planosDe(B);let mejor=null;
  const dentro=(D,g,c)=>{const P=D.p,T=D.tri;for(const f of g.caras){const i=3*T[3*f],j=3*T[3*f+1],k=3*T[3*f+2];
      // punto en triángulo (baricéntricas, en 3D sobre el plano)
      const v0=[P[j]-P[i],P[j+1]-P[i+1],P[j+2]-P[i+2]],v1=[P[k]-P[i],P[k+1]-P[i+1],P[k+2]-P[i+2]],v2=[c[0]-P[i],c[1]-P[i+1],c[2]-P[i+2]];
      const d00=v0[0]*v0[0]+v0[1]*v0[1]+v0[2]*v0[2],d01=v0[0]*v1[0]+v0[1]*v1[1]+v0[2]*v1[2],d11=v1[0]*v1[0]+v1[1]*v1[1]+v1[2]*v1[2],d20=v2[0]*v0[0]+v2[1]*v0[1]+v2[2]*v0[2],d21=v2[0]*v1[0]+v2[1]*v1[1]+v2[2]*v1[2],den=d00*d11-d01*d01;if(Math.abs(den)<1e-12)continue;
      const v=(d11*d20-d01*d21)/den,w=(d00*d21-d01*d20)/den;if(v>=-1e-6&&w>=-1e-6&&v+w<=1+1e-6)return true}return false};
  for(const g of pA.values()){
    if(g.area<4)continue;
    for(const h of pB.values()){
      if(h.area<4)continue;
      if(g.n[0]*h.n[0]+g.n[1]*h.n[1]+g.n[2]*h.n[2]>-0.9999||Math.abs(g.d+h.d)>0.03)continue; // caras enfrentadas en el mismo plano
      const chica=g.area<=h.area?g:h,enA=chica===g;
      if(!dentro(enA?B:A,enA?h:g,chica.c))continue;
      if(!mejor||chica.area>mejor.area)mejor={area:chica.area,c:chica.c,nA:g.n};
    }
  }
  if(!mejor)return null;
  a.updateWorldMatrix(true,false);const M=a.matrixWorld,inv=M.clone().invert();
  const cL=new THREE.Vector3(...mejor.c),nL=new THREE.Vector3(...mejor.nA),NW=nL.clone().transformDirection(M).negate();
  const info={point:cL.clone().applyMatrix4(M).toArray(),normal:NW.toArray(),maxRadius:Math.sqrt(mejor.area/Math.PI),localPoint:cL.toArray(),localNormal:nL.clone().negate().toArray()};
  return {a,b,caras:[],area:mejor.area,plana:true,info,datos:A};
}
function analizarUnion(a,b,A,caras){
  const P=A.p,T=A.tri;let area=0,nx=0,ny=0,nz=0,cx=0,cy=0,cz=0;
  for(const f of caras){const i=3*T[3*f],j=3*T[3*f+1],k=3*T[3*f+2];
    const ux=P[j]-P[i],uy=P[j+1]-P[i+1],uz=P[j+2]-P[i+2],vx=P[k]-P[i],vy=P[k+1]-P[i+1],vz=P[k+2]-P[i+2];
    const qx=uy*vz-uz*vy,qy=uz*vx-ux*vz,qz=ux*vy-uy*vx,ar=Math.hypot(qx,qy,qz)/2;
    area+=ar;nx+=qx/2;ny+=qy/2;nz+=qz/2;cx+=ar*(P[i]+P[j]+P[k])/3;cy+=ar*(P[i+1]+P[j+1]+P[k+1])/3;cz+=ar*(P[i+2]+P[j+2]+P[k+2])/3}
  if(area<=0)return null;
  const ln=Math.hypot(nx,ny,nz)||1;nx/=ln;ny/=ln;nz/=ln;cx/=area;cy/=area;cz/=area;
  let dev=0,span=0;for(const f of caras)for(let q=0;q<3;q++){const v=3*T[3*f+q],d=(P[v]-cx)*nx+(P[v+1]-cy)*ny+(P[v+2]-cz)*nz;dev=Math.max(dev,Math.abs(d));span=Math.max(span,Math.hypot(P[v]-cx,P[v+1]-cy,P[v+2]-cz))}
  const plana=dev<=Math.max(1e-3,span*2e-6);
  // Normal de la tapa de «a»: sale de «a» hacia «b». En un corte recto, la mitad positiva tiene la tapa mirando a −N.
  a.updateWorldMatrix(true,false);const M=a.matrixWorld,inv=M.clone().invert();
  const cL=new THREE.Vector3(cx,cy,cz),nL=new THREE.Vector3(nx,ny,nz),cW=cL.clone().applyMatrix4(M),NW=nL.clone().transformDirection(M).negate();
  const info={point:cW.toArray(),normal:NW.toArray(),maxRadius:Math.sqrt(area/Math.PI),localPoint:cL.toArray(),localNormal:nL.clone().negate().toArray()};
  return {a,b,caras,area,plana,info,datos:A};
}
$('pegPreviewBtn').onclick=()=>{
  clearPegMarkers();
  if(bedMode||explode||xray)return status('Regresa a la vista ensamblada sin Rayos X para previsualizar pasadores.');
  try{
    const pair=selectedCutPair(),{m,info}=pair,c=pegConfig();
    let note='';
    if(usesV2f(c)&&!pegFastPreview){
      // Ubicación automática (o ajuste de la pedida) con el motor de la primera versión.
      const {r}=runV2f(pair,c,{soloUbicar:true}),ax=pegAxes(info);
      const offs=r.ubicaciones.map(u=>{const d=new THREE.Vector3(...u.centro).sub(ax.point);return [Math.round(d.dot(ax.tangent)*100)/100,Math.round(d.dot(ax.bitangent)*100)/100]});
      pegAutoInfo={offsets:offs,ubic:r.ubicaciones,normal:new THREE.Vector3(...r.normal)};
      if(pegCustomOffsets?.length)pegCustomOffsets=offs.map(x=>[...x]);
      const moved=r.ubicaciones.filter(u=>u.movido>0.05).length;
      if(moved)note+=` ${moved} se movió al punto válido más cercano (no cabía donde estaba).`;
      if(r.ubicaciones.length<c.count)note+=` Solo caben ${r.ubicaciones.length} de ${c.count} con esta medida y pared.`;
    }
    const {normal,centers}=pegPositions(info,c);
    // Vista previa: en ámbar el pasador/riel que se añade; en celeste el contorno del alojamiento.
    const male=connectorShapesFor(info,m,m,centers,c.shape==='alignment'?{...c,shape:'circular'}:c,'male');
    const female=connectorShapesFor(info,m,m,centers,c.shape==='alignment'?{...c,shape:'circular'}:c,'female');
    const prismMesh=(shape,depthDir,depth)=>{
      const base=Array.isArray(shape)?shape:shape.base,top=Array.isArray(shape)?shape.map(p=>p.map((v,k)=>v+depthDir[k]*depth)):shape.tope,L=base.length,pos=[];
      const tri=(a,b,c)=>pos.push(...a,...b,...c);
      for(let i=0;i<L;i++){const j=(i+1)%L;tri(base[i],base[j],top[j]);tri(base[i],top[j],top[i]);}
      for(let i=1;i<L-1;i++){tri(base[0],base[i],base[i+1]);tri(top[0],top[i+1],top[i]);}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();return g;
    };
    const down=normal.clone().negate().toArray();
    centers.forEach((center,index)=>{
      const U=usesV2f(c)?pegAutoInfo?.ubic?.[index]:null,nOut=pegAutoInfo?.normal;
      if(U&&nOut){
        // Ámbar: el pin (macho) o el pasador suelto; entra en la mitad del agujero.
        const mk=(dir,depth)=>{const solid=new THREE.Mesh(prismMesh(male.shapes[index],dir,depth),new THREE.MeshBasicMaterial({color:0xffb020,transparent:true,opacity:.55,depthTest:false,side:THREE.DoubleSide}));solid.renderOrder=30;solid.userData.pegIndex=index;pegMarkers.add(solid)};
        if(U.hembra==='ambas'){mk(nOut.clone().negate().toArray(),U.profundidad[0]);mk(nOut.toArray(),U.profundidad[1]);}
        else mk((U.hembra===0?nOut.clone().negate():nOut).toArray(),U.profundidad[1]);
      }else if(c.shape!=='alignment'){
        const solid=new THREE.Mesh(prismMesh(male.shapes[index],down,c.depth),new THREE.MeshBasicMaterial({color:0xffb020,transparent:true,opacity:.55,depthTest:false,side:THREE.DoubleSide}));
        solid.renderOrder=30;solid.userData.pegIndex=index;pegMarkers.add(solid);
      }
      const ring=Array.isArray(female.shapes[index])?female.shapes[index]:female.shapes[index].base;
      const outline=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(ring.map(p=>new THREE.Vector3(...p))),new THREE.LineBasicMaterial({color:0x41d2ff,depthTest:false}));
      outline.renderOrder=31;pegMarkers.add(outline);
      const handle=new THREE.Mesh(new THREE.SphereGeometry(Math.max(Math.min(c.diameter*.18,2),.8),16,12),new THREE.MeshBasicMaterial({color:0xffcb37,depthTest:false,transparent:true,opacity:.95}));
      handle.position.copy(center).addScaledVector(normal,.1);handle.userData.pegIndex=index;handle.userData.pegHandle=true;handle.renderOrder=32;pegMarkers.add(handle);
    });
    $('pegPreviewInfo').textContent=(usesV2f(c)?`${centers.length} encaje(s) en el punto con más material alrededor (como en la primera versión). Ámbar: ${c.shape==='alignment'?'el pasador suelto, entra en las dos mitades':'el pin, entra en la mitad más gruesa'}; celeste: borde del agujero.${note} Puedes moverlos con «Mover pasadores con el dedo».`:'')||(c.shape==='dovetail'?`Vista previa: en ámbar el riel, en celeste el canal con su entrada. Para mover, activa «Mover pasadores con el dedo» y arrastra el punto amarillo.`:`Vista previa de ${centers.length} encaje(s): en ámbar lo que sobresale, en celeste el borde del alojamiento. Para moverlos, activa «Mover pasadores con el dedo» y arrastra los puntos amarillos.`);
    status('Ubicación de pasadores visible. Confirma con Agregar pasador y alojamiento.');
  }catch(e){$('pegPreviewInfo').textContent=e.message;status(e.message)}
};
$('pegTouchBtn').onclick=()=>{
  if(pegTouchActive){disablePegTouch();status('Ubicación táctil finalizada. Puedes aplicar los encajes.');return;}
  if(touchPlaneActive){status('Desactiva primero el ajuste táctil del plano de corte.');return;}
  if(['Pincel','Varita','Magnético'].includes(tool)){setTool('Seleccionar');}
  if(bedMode||explode||xray){status('Regresa a la vista ensamblada sin Rayos X para mover pasadores.');return;}
  try{selectedCutPair();pegConfig();if(!pegMarkers.children.length)$('pegPreviewBtn').click();if(!pegMarkers.children.length)return;pegTouchActive=true;syncPegTouchButton();status('Arrastra un punto amarillo para colocarlo en el plano de corte.');}
  catch(e){status(e.message)}
};
$('pegResetBtn').onclick=()=>{
  pegCustomOffsets=null;pegAutoInfo=null;disablePegTouch();clearPegMarkers();
  $('pegPreviewInfo').textContent='Se recuperó la distribución numérica. Pulsa Ver ubicación para actualizar la vista.';
  status('Distribución de pasadores restablecida.');
};
renderer.domElement.addEventListener('pointerdown',e=>{
  if(!pegTouchActive||pegDrag||!e.isPrimary||bedMode)return;
  pegPointFromPointer(e);
  const handles=pegMarkers.children.filter(o=>o.userData.pegHandle);
  const hit=pegPointerRay.intersectObjects(handles,false)[0];
  if(!hit)return;
  try{
    const {info}=selectedCutPair(),c=pegConfig(),position=pegPositions(info,c);
    pegCustomOffsets=position.offsets.map(pair=>[...pair]);
    pegDrag={id:e.pointerId,index:hit.object.userData.pegIndex,info,config:c,previous:pegCustomOffsets.map(pair=>[...pair])};
    renderer.domElement.setPointerCapture(e.pointerId);orbit.enabled=false;
    e.stopImmediatePropagation();e.preventDefault();
  }catch(err){status(err.message)}
},true);
renderer.domElement.addEventListener('pointermove',e=>{
  if(!pegDrag||pegDrag.id!==e.pointerId)return;
  pegPointFromPointer(e);
  const {info,config,index}=pegDrag,{normal,tangent,bitangent,point}=pegAxes(info);
  const hit=new THREE.Vector3();
  if(pegPointerRay.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal,point),hit)){
    const displacement=hit.sub(point);
    const next=pegCustomOffsets.map(pair=>[...pair]);
    next[index]=[Math.round(displacement.dot(tangent)*10)/10,Math.round(displacement.dot(bitangent)*10)/10];
    pegCustomOffsets=next;
    try{pegPositions(info,config);pegFastPreview=true;try{$('pegPreviewBtn').click()}finally{pegFastPreview=false}$('pegPreviewInfo').textContent=`Pasador ${index+1} situado en (${next[index][0]}, ${next[index][1]}) mm. Posición estimada.`;}
    catch(err){pegCustomOffsets=pegDrag.previous.map(pair=>[...pair]);$('pegPreviewBtn').click();status(err.message)}
  }
  e.stopImmediatePropagation();e.preventDefault();
},true);
function finishPegDrag(e){
  if(!pegDrag||pegDrag.id!==e.pointerId)return;
  const previous=pegDrag.previous;pegDrag=null;orbit.enabled=true;
  try{renderer.domElement.releasePointerCapture(e.pointerId)}catch(_){}
  if(e.type==='pointercancel'){pegCustomOffsets=previous.map(pair=>[...pair]);$('pegPreviewBtn').click();status('Movimiento de pasador cancelado; se restauró su posición anterior.')}
  else{$('pegPreviewBtn').click();status('Posición táctil registrada. Comprueba la vista previa antes de aplicar los encajes.');}
  e.stopImmediatePropagation();e.preventDefault();
}
renderer.domElement.addEventListener('pointerup',finishPegDrag,true);
renderer.domElement.addEventListener('pointercancel',finishPegDrag,true);
const pegFields=['pegCount','pegSpacing','pegOffsetU','pegOffsetV','pegDiameter','pegDepth','pegClearance','pegMinWall'];
for(const field of pegFields)$(field).addEventListener('input',()=>{pegCustomOffsets=null;pegAutoInfo=null;disablePegTouch();clearPegMarkers();$('pegPreviewInfo').textContent='La ubicación ha cambiado. Vuelve a pulsar Ver ubicación de pasadores.'});

// ---- Encajes exactos (sin booleanas): utilidades compartidas ----
function connectorFootprint(center,normal,c,grow){
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),normal),pts=[];
  let local;
  if(c.shape==='rectangular'){const w=c.width/2+grow,h=c.height/2+grow;local=[[-w,-h],[w,-h],[w,h],[-w,h]];}
  else if(c.shape==='dovetail'){local=dovetailOutline({width:c.width+2*grow,height:c.height+2*grow,taper:c.taper}).map(([x,y])=>[x,-y]);}
  else{const r=c.diameter/2+grow,seg=Math.max(24,Math.min(72,Math.round(r*8)));local=Array.from({length:seg},(_,i)=>{const a=2*Math.PI*i/seg;return [r*Math.cos(a),r*Math.sin(a)]});}
  for(const [x,z] of local){const v=new THREE.Vector3(x,0,z).applyQuaternion(q).add(center);pts.push([v.x,v.y,v.z]);}
  return pts;
}
function worldSoup(mesh){
  mesh.updateWorldMatrix(true,false);
  const g=mesh.geometry,p=g.getAttribute('position'),idx=g.getIndex(),n=idx?idx.count:p.count,out=new Float32Array(n*3),v=new THREE.Vector3();
  for(let i=0;i<n;i++){v.fromBufferAttribute(p,idx?idx.getX(i):i).applyMatrix4(mesh.matrixWorld);out[3*i]=v.x;out[3*i+1]=v.y;out[3*i+2]=v.z;}
  return out;
}
// Primera cara del material más usado de la pieza: los pasadores y alojamientos toman ese color.
function mainFaceIndex(geometry){const mat=faceMaterials(geometry),count=new Map();for(const x of mat)count.set(x,(count.get(x)||0)+1);let best=0,n=-1;for(const [k,v] of count)if(v>n){n=v;best=k;}return mat.indexOf(best);}
function faceMaterials(geometry){
  const n=(geometry.index?geometry.index.count:geometry.getAttribute('position').count)/3,mat=new Int16Array(n);
  for(const gr of geometry.groups)for(let f=gr.start/3;f<Math.min(n,(gr.start+gr.count)/3);f++)mat[f]=gr.materialIndex;
  return mat;
}
// Convierte el resultado exacto (mundo) en geometría local de la pieza, con grupos de material.
function exactToGeometry(result,mesh,materials){
  const inv=mesh.matrixWorld.clone().invert(),nf=result.tri.length/3,order=Array.from({length:nf},(_,i)=>i);
  const matOf=f=>{const src=result.fuente[f];return src>=0&&src<materials.length?materials[src]:0};
  order.sort((a,b)=>matOf(a)-matOf(b));
  const out=new Float32Array(nf*9),v=new THREE.Vector3(),g=new THREE.BufferGeometry();
  order.forEach((f,i)=>{for(let k=0;k<3;k++){const vi=result.tri[3*f+k];v.set(result.pos[3*vi],result.pos[3*vi+1],result.pos[3*vi+2]).applyMatrix4(inv);out[9*i+3*k]=v.x;out[9*i+3*k+1]=v.y;out[9*i+3*k+2]=v.z;}});
  let start=0;for(let i=1;i<=nf;i++)if(i===nf||matOf(order[i])!==matOf(order[start])){g.addGroup(3*start,3*(i-start),matOf(order[start]));start=i;}
  g.setAttribute('position',new THREE.Float32BufferAttribute(out,3));g.computeVertexNormals();g.computeBoundingBox();return g;
}

// Formas de los encajes para una mitad concreta, con su posición actual.
// src: la mitad en cuyo marco se calcularon los centros; half: la mitad a la que se aplican.
function connectorShapesFor(info,src,half,centersWorld,c,role){
  src.updateWorldMatrix(true,false);half.updateWorldMatrix(true,false);
  const toLocal=src.matrixWorld.clone().invert(),axes=pegAxes(info,half);
  const centers=centersWorld.map(p=>p.clone().applyMatrix4(toLocal).applyMatrix4(half.matrixWorld));
  const shapes=centers.map(center=>{
    if(c.shape==='dovetail'){
      const eje=($('dovetailAxis')?.value==='bitangent'?axes.bitangent:axes.tangent).toArray();
      const cm=colaDeMilano({centro:center.toArray(),normal:axes.normal.toArray(),eje,ancho:c.width,estrechamiento:c.taper,altura:c.depth,largo:c.height,holgura:c.clearance});
      return role==='male'?cm.macho:cm.hembra;
    }
    return connectorFootprint(center,axes.normal,c,role==='male'?0:c.clearance);
  });
  return {plane:{point:axes.point.toArray(),normal:axes.normal.toArray()},normal:axes.normal,shapes,centers};
}
// «Quitar encaje»: cada pieza recuerda su geometría de antes del primer encaje, con qué
// pieza se unió y qué pasadores sueltos se crearon. Sirve aunque se hayan hecho otras cosas después.
const antesEncastre=new WeakMap();
function heredarEncastre(old,nueva){const e=antesEncastre.get(old);antesEncastre.set(nueva,{geo:e?e.geo:old.geometry,enlaces:e?[...e.enlaces]:[]})}
function idPieza(m){return m.userData.idPieza||(m.userData.idPieza=THREE.MathUtils.generateUUID())}
function enlazarEncastre(a,b,pines){antesEncastre.get(a)?.enlaces.push({mate:b,mateId:idPieza(b),pines});antesEncastre.get(b)?.enlaces.push({mate:a,mateId:idPieza(a),pines})}
// ¿Ya hay encaje entre estas dos piezas? (una pieza puede tener encajes con varias vecinas)
function encastreEntre(a,b){
  for(const [x,y] of [[a,b],[b,a]]){const e=antesEncastre.get(x);if(!e||!conEncastre(x))continue;const id=idPieza(y);if(e.enlaces.some(l=>l.mateId===id||l.mate===y))return true}
  return false;
}
function conEncastre(m){const e=antesEncastre.get(m);return e?m.geometry!==e.geo||e.enlaces.some(l=>l.pines.some(p=>meshes.includes(p))):!!m.userData.bisturiCut?.connectorMade}
function quitarEncastre(){
  if(bedMode||explode||xray)return status('Vuelve a la vista ensamblada y desactiva Rayos X para quitar encajes.');
  if(!selected||!meshes.includes(selected))return status('No se pudo quitar: selecciona primero la pieza que tiene el encaje.');
  const e=antesEncastre.get(selected);
  if(!e||!conEncastre(selected))return status(`No se pudo quitar: «${selected.name}» no tiene encajes.`);
  save();(transform.detach(),gizmoTarget=null);
  const piezas=new Set([selected]),pines=new Set();
  for(const l of e.enlaces){if(meshes.includes(l.mate))piezas.add(l.mate);l.pines.forEach(p=>pines.add(p))}
  for(const m of piezas){const x=antesEncastre.get(m);if(x){m.geometry=x.geo;for(const l of x.enlaces)l.pines.forEach(p=>pines.add(p))}if(m.userData.bisturiCut){m.userData.bisturiCut.connectorMade=false;m.userData.bisturiCut.connectorCount=0}surfaceSelections.delete(m.uuid)}
  let quitados=0;
  for(const p of pines){const i=meshes.indexOf(p);if(i<0)continue;p.removeFromParent();meshes.splice(i,1);for(const b of beds){b.items=b.items.filter(id=>id!==p.uuid);delete b.placements[p.uuid]}quitados++}
  clearSurfaceOverlays();dirty=true;refreshBeds();updateList();updateStats();
  const nombres=[...piezas].map(m=>`«${m.name}»`).join(' y ');
  status(`Encaje quitado de ${nombres}`+(quitados?` y se borraron ${quitados} pasador(es) suelto(s).`:'.')+' «Deshacer» lo devuelve.');
}
// Separa una mitad a lo largo de la normal del corte para que se vean los encajes.
function separateForReview(piece,normal,distance){
  const p=piece.getWorldPosition(new THREE.Vector3()).addScaledVector(normal,distance);
  piece.parent.updateWorldMatrix(true,false);piece.parent.worldToLocal(p);piece.position.copy(p);
  basePositions.set(piece.uuid,piece.position.clone());piece.updateMatrixWorld(true);
}
// Quita triángulos de área nula (astillas que deja la reparación de uniones en T): la astilla (a,b,c),
// con c sobre la arista a-b, y su vecino (b,a,d) se cambian por (c,a,d) y (b,c,d), que cubren lo mismo.
function quitarAstillas(geo){
  const P=geo.attributes.position,ix=geo.index,n=(ix?ix.count:P.count)/3,mapa=new Map(),pos=[],tri=new Int32Array(n*3),mat=new Int32Array(n);
  for(let i=0;i<n*3;i++){const v=ix?ix.getX(i):i,x=P.getX(v),y=P.getY(v),z=P.getZ(v),k=x+','+y+','+z;let j=mapa.get(k);if(j===undefined){j=pos.length/3;mapa.set(k,j);pos.push(x,y,z)}tri[i]=j}
  for(const g of geo.groups)for(let f=g.start/3;f<Math.min(n,(g.start+g.count)/3);f++)mat[f]=g.materialIndex;
  const V=i=>[pos[3*i],pos[3*i+1],pos[3*i+2]],L=(a,b)=>Math.hypot(pos[3*a]-pos[3*b],pos[3*a+1]-pos[3*b+1],pos[3*a+2]-pos[3*b+2]);
  const area=(a,b,c)=>{const A=V(a),B=V(b),C=V(c),u=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],w=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];return Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])/2};
  const vivo=new Uint8Array(n).fill(1);
  for(let pasada=0;pasada<50;pasada++){
    const ar=new Map(),K=(a,b)=>a+'_'+b;
    for(let f=0;f<n;f++)if(vivo[f])for(let k=0;k<3;k++)ar.set(K(tri[3*f+k],tri[3*f+(k+1)%3]),f);
    let giros=0;
    for(let f=0;f<n;f++){
      if(!vivo[f])continue;const t=[tri[3*f],tri[3*f+1],tri[3*f+2]];
      if(t[0]===t[1]||t[1]===t[2]||t[0]===t[2]){vivo[f]=0;giros++;continue}
      let k=0,mx=-1;for(let q=0;q<3;q++){const d=L(t[q],t[(q+1)%3]);if(d>mx){mx=d;k=q}}
      if(area(...t)>1e-9*mx*mx)continue;
      const a=t[k],b=t[(k+1)%3],c=t[(k+2)%3],g=ar.get(K(b,a));if(g===undefined||g===f||!vivo[g])continue;
      const u=[tri[3*g],tri[3*g+1],tri[3*g+2]],d=u.find(x=>x!==a&&x!==b);if(d===undefined||d===c)continue;
      tri[3*f]=c;tri[3*f+1]=a;tri[3*f+2]=d;tri[3*g]=b;tri[3*g+1]=c;tri[3*g+2]=d;mat[f]=mat[g];giros++;break;
    }
    if(!giros)break;
  }
  const caras=[];for(let f=0;f<n;f++)if(vivo[f])caras.push(f);caras.sort((x,y)=>mat[x]-mat[y]);
  const idx=new Uint32Array(caras.length*3);caras.forEach((f,i)=>{idx[3*i]=tri[3*f];idx[3*i+1]=tri[3*f+1];idx[3*i+2]=tri[3*f+2]});
  const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));o.setIndex(new THREE.BufferAttribute(idx,1));
  let ini=0;for(let i=1;i<=caras.length;i++)if(i===caras.length||mat[caras[i]]!==mat[caras[ini]]){o.addGroup(3*ini,3*(i-ini),mat[caras[ini]]);ini=i}
  return o;
}
// Alojamiento que atraviesa una parte superpuesta delgada: se le resta el prisma con CSG.
// Las caras conservan su color (por grupos) y las paredes nuevas toman el del encaje. Si el resultado
// tiene defectos se repara como en la separación inteligente y, si hace falta, se prueba con el prisma
// un pelo girado o agrandado; si ninguno sale limpio, devuelve null y el encaje se cancela.
async function restarAlojamiento(cuerpo,prismas,fuentePrisma,mats){
  const csg=await loadCSG(),ev=new csg.Evaluator();ev.attributes=['position'];ev.useGroups=true;
  const matDe=f=>f>=0&&f<mats.length?mats[f]:0,rep=new Map(),objs=new Map();
  const nf=cuerpo.tri.length/3;for(let f=0;f<nf;f++){const m=matDe(cuerpo.fuente[f]);if(!rep.has(m))rep.set(m,cuerpo.fuente[f])}
  const mp=matDe(fuentePrisma);if(!rep.has(mp))rep.set(mp,fuentePrisma);
  const obj=m=>{if(!objs.has(m))objs.set(m,new THREE.MeshBasicMaterial());return objs.get(m)};
  // geometría soldada con un grupo por color
  const armar=(pos,tri,matCara)=>{const n=tri.length/3,orden=Array.from({length:n},(_,f)=>f).sort((a,b)=>matCara(a)-matCara(b));
    const mapa=new Map(),p=[],idx=new Uint32Array(n*3),g=new THREE.BufferGeometry(),lista=[];
    orden.forEach((f,i)=>{for(let k=0;k<3;k++){const v=tri[3*f+k],x=pos[3*v],y=pos[3*v+1],z=pos[3*v+2],key=x+','+y+','+z;let j=mapa.get(key);if(j===undefined){j=p.length/3;mapa.set(key,j);p.push(x,y,z)}idx[3*i+k]=j}});
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(new THREE.BufferAttribute(idx,1));
    let ini=0;for(let i=1;i<=n;i++)if(i===n||matCara(orden[i])!==matCara(orden[ini])){g.addGroup(3*ini,3*(i-ini),lista.length);lista.push(obj(matCara(orden[ini])));ini=i}
    return {g,lista}};
  let sem=11;const az=()=>((sem=(sem*16807)%2147483647)/2147483647)*2-1;
  const variantes=[[1,0]];for(let k=1;k<8;k++)variantes.push([1+.0003+.0008*Math.abs(az()),.0004*az()]);
  const deObj=new Map([...objs.entries()].map(([m,o])=>[o,m]));
  for(const [esc,giro] of variantes){
    const A=armar(cuerpo.pos,cuerpo.tri,f=>matDe(cuerpo.fuente[f]));
    let a=new csg.Brush(A.g,A.lista),ok=true;a.updateMatrixWorld(true);
    for(const pr of prismas){
      const B=armar(pr.pos,pr.tri,()=>mp),g=B.g;
      if(esc!==1||giro){g.computeBoundingBox();const c=g.boundingBox.getCenter(new THREE.Vector3());g.translate(-c.x,-c.y,-c.z);g.scale(esc,esc,esc);g.rotateX(giro);g.rotateY(-giro*.7);g.rotateZ(giro*.4);g.translate(c.x,c.y,c.z)}
      const b=new csg.Brush(g,B.lista);b.updateMatrixWorld(true);
      const r=ev.evaluate(a,b,csg.SUBTRACTION);a.geometry.dispose();g.dispose();
      if(!r.geometry.attributes.position?.count){ok=false;break}
      a=new csg.Brush(r.geometry,r.material);a.updateMatrixWorld(true);
    }
    if(!ok)continue;
    const r=await limpiarResta(a.geometry);
    if(r.defectos||(r.geo.attributes.position?.count||0)<9){r.geo.dispose?.();continue}
    // misma prueba que se hace al final con la pieza entera; si no la pasa, se repara (quita astillas)
    const sano=g=>analyzeMeshGeometry(g,{tolerance:1e-6,maxTriangles:4000000}).ok;
    if(!sano(r.geo)){const sa=quitarAstillas(r.geo);if(sano(sa)){r.geo.dispose?.();r.geo=sa}else sa.dispose()}
    if(!sano(r.geo)){let fijo=null;try{fijo=(await repararMalla(THREE,r.geo)).geometry}catch(e){console.warn(e)}
      if(!fijo||!sano(fijo)){fijo?.dispose?.();r.geo.dispose?.();continue}
      r.geo.dispose?.();r.geo=fijo}
    const lm=Array.isArray(a.material)?a.material:[a.material];
    for(const [m,o] of objs)deObj.set(o,m);
    const G=r.geo,P=G.attributes.position,ix=G.index,n=ix?ix.count:P.count,pos=new Float32Array(n*3),tri=new Uint32Array(n),fuente=new Int32Array(n/3).fill(rep.get(mp));
    for(let i=0;i<n;i++){const v=ix?ix.getX(i):i;pos[3*i]=P.getX(v);pos[3*i+1]=P.getY(v);pos[3*i+2]=P.getZ(v);tri[i]=i}
    for(const gr of G.groups){const m=deObj.get(lm[gr.materialIndex]);const fu=rep.get(m??mp);for(let f=gr.start/3;f<Math.min(n/3,(gr.start+gr.count)/3);f++)fuente[f]=fu}
    G.dispose();return {pos,tri,fuente};
  }
  return null;
}
async function aplicarEncastreUna(){
  if(bedMode||explode||xray)return status('Vuelve a la vista ensamblada del modelo y desactiva Rayos X.');
  let pair,c,positionInfo;
  try{pair=selectedCutPair();c=pegConfig();if(c.shape==='rosca')return encajeRosca(pair);if(pair.curva)return encastreCurvo(pair,c);if(!usesV2f(c))positionInfo=pegPositions(pair.info,c)}catch(e){return status(e.message)}
  if(usesV2f(c))return applyV2fConnectors(pair,c);
  if(c.shape==='alignment')return applyLooseAlignmentPins(pair,c,positionInfo);
  const {m,mate,info}=pair,positive=info.side==='positive'?m:mate,negative=info.side==='negative'?m:mate;
  try{verifyOperationInput(positive.geometry,'Pieza para pasador');verifyOperationInput(negative.geometry,'Pieza para alojamiento')}catch(e){return status(e.message+' Los encajes rectangulares y la cola de milano necesitan una malla sin defectos; el pin redondo y los pasadores sueltos sí funcionan con esta pieza.')}
  const {normal,centers}=positionInfo;
  const minWall=Number($('pegMinWall').value);
  if(!Number.isFinite(minWall)||minWall<0.6||minWall>10)return status('El espesor mínimo debe estar entre 0.6 y 10 mm.');
  let pegGeo=null,socketGeo=null,sepNormal=null;
  status('Calculando encajes…');await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,20)));
  try{
    // Pasador / riel: sale de la cara del corte de la mitad positiva hacia la negativa.
    const M=connectorShapesFor(info,m,positive,centers,c,'male'),F=connectorShapesFor(info,m,negative,centers,c,'female');
    // agujero en el centro (solo rectangular por aquí; el redondo lo hace el otro motor)
    const AG=c.shape==='rectangular'?agujeroCentral(c):null,cen=h=>[0,1,2].map(k=>h.reduce((a,p)=>a+p[k],0)/h.length);
    if(AG){M.shapes=M.shapes.map(h=>Array.isArray(h)?{base:h,tope:null,agujero:{centro:cen(h),r:AG.ri}}:h)}
    const male=await aplicarEncastreExacto(worldSoup(positive),{plano:M.plane,huellas:M.shapes,profundidad:c.depth,sentido:-1,tipo:'saliente',margen:0.6,fuenteNueva:mainFaceIndex(positive.geometry)});
    // Alojamiento / canal: hueco con holgura en la mitad negativa, un poco más profundo que el pasador.
    const female=await aplicarEncastreExacto(worldSoup(negative),{plano:F.plane,huellas:F.shapes,profundidad:c.depth+c.clearance+0.2,sentido:-1,tipo:'hueco',muro:minWall,margen:minWall,restar:(c,p,f)=>restarAlojamiento(c,p,f,faceMaterials(negative.geometry)),fuenteNueva:mainFaceIndex(negative.geometry)});
    sepNormal=M.normal.clone();
    pegGeo=exactToGeometry(male,positive,faceMaterials(positive.geometry));
    socketGeo=exactToGeometry(female,negative,faceMaterials(negative.geometry));
    requireClosedResult(pegGeo,'Pieza con pasador');requireClosedResult(socketGeo,'Pieza con alojamiento');
    pegGeo.userData={connectorExact:{added:male.cambioVolumen,removed:-female.cambioVolumen}};
  }catch(e){pegGeo?.dispose();socketGeo?.dispose();console.error(e);clearPegMarkers();return status('Encajes cancelados: '+e.message+' (se quitó la vista previa; corrige y vuelve a pulsar «Ver ubicación de pasadores»).')}
  save();disablePegTouch();pegCustomOffsets=null;pegAutoInfo=null;clearPegMarkers();(transform.detach(),gizmoTarget=null);
  const replace=(old,geometry)=>{
    const replacement=new THREE.Mesh(geometry,Array.isArray(old.material)?old.material.map(x=>x.clone()):old.material.clone());replacement.name=old.name;
    replacement.position.copy(old.position);replacement.quaternion.copy(old.quaternion);replacement.scale.copy(old.scale);
    replacement.userData=structuredClone(old.userData);replacement.userData.bisturiCut.connectorMade=true;heredarEncastre(old,replacement);
    old.parent.add(replacement);old.removeFromParent();const index=meshes.indexOf(old);meshes[index]=replacement;
    basePositions.set(replacement.uuid,replacement.position.clone());originalMaterials.set(replacement.uuid,replacement.material);
    for(const bed of beds){const index=bed.items.indexOf(old.uuid);if(index!==-1){bed.items[index]=replacement.uuid;bed.placements[replacement.uuid]=bed.placements[old.uuid];delete bed.placements[old.uuid]}}
    return replacement;
  };
  const newPositive=replace(positive,pegGeo),newNegative=replace(negative,socketGeo);
  newPositive.userData.bisturiCut.mate=newNegative.uuid;newNegative.userData.bisturiCut.mate=newPositive.uuid;
  newPositive.userData.bisturiCut.connectorCount=centers.length;newNegative.userData.bisturiCut.connectorCount=centers.length;
  enlazarEncastre(newPositive,newNegative,[]);
  // Las piezas se quedan en su sitio (para verlas separadas está la «Demostración»).
  selected=newPositive;dirty=true;refreshBeds();updateList();updateStats();
  const sep='';
  if(c.shape==='dovetail'){
    status(`${centers.length} cola(s) de milano deslizante(s): riel de ${c.height.toFixed(1)} mm de largo, ${(c.width-2*c.taper).toFixed(1)} → ${c.width.toFixed(1)} mm de ancho y ${c.depth.toFixed(1)} mm de alto; canal con ${c.clearance.toFixed(2)} mm de holgura y entrada. Monta apoyando el riel en la entrada y deslizándolo hasta el tope.`+sep);
  }else if(c.shape==='rectangular'){
    status(`${centers.length} encaje(s) rectangular(es): ${c.width.toFixed(2)} × ${c.height.toFixed(2)} mm; alojamiento ${(c.width+2*c.clearance).toFixed(2)} × ${(c.height+2*c.clearance).toFixed(2)} mm; profundidad ${c.depth.toFixed(2)} mm.`+(agujeroCentral(c)?` Con agujero central de Ø${(2*agujeroCentral(c).ri).toFixed(1)} mm en el pasador.`:avisoAgujero(c))+sep);
  }else{
    const dims=inspectConnectorSpec(c);
    status(`${centers.length} pasador(es): Ø${dims.pegDiameter.toFixed(2)} mm; alojamiento Ø${dims.socketDiameter.toFixed(2)} mm; holgura radial ${c.clearance.toFixed(2)} mm.`+sep);
  }
}
// Modo sencillo: tipo, cantidad y tamaño. Con el tamaño vacío («Auto») se prueba del más grande
// que cabe en la cara del corte al más pequeño, y se queda con el primero que funciona.
function fijarTamanoEncastre(t){
  const r=v=>String(Math.round(v*10)/10);
  $('pegDiameter').value=r(t);$('pegDepth').value=r(Math.max($('pegShape').value==='alignment'?5:3,1.2*t));$('pegSpacing').value=r(Math.max(2.4*t,t+3));
  if($('pegShape').value==='dovetail'){$('rectWidth').value=r(1.6*t);$('rectHeight').value=r(1.5*t);$('dovetailTaper').value=r(Math.max(.4,.3*t))}
  else{$('rectWidth').value=r(t);$('rectHeight').value=r(Math.max(1,.8*t))}
  pegCustomOffsets=null;pegAutoInfo=null;clearPegMarkers();
}
function tamanosEncastre(info){
  const pedido=Number(String($('pegSize')?.value||'').replace(',','.'));
  if(pedido>0)return [Math.min(40,Math.max(1,pedido))];
  const tope=Math.max(2,(info?.maxRadius||10)*0.85),lista=[10,8,6,5,4,3,2.5,2].filter(t=>t<=tope);
  return lista.length?lista:[2];
}
// Devuelve true si el encaje quedó puesto.
async function agregarEncastre(){
  let pair;try{pair=selectedCutPair()}catch(e){status('No se pudo agregar el encaje: '+e.message);return false}
  const hecho=()=>!meshes.includes(pair.m)||conEncastre(pair.m);
  if($('pegShape').value==='rosca'){await encajeRosca(pair);return hecho()}
  const simple=$('pegAvanzado')?!$('pegAvanzado').open:false;
  if(!simple){await aplicarEncastreUna();const t=$('status').textContent;if(!hecho()&&!/^No se pudo/.test(t))status('No se pudo agregar el encaje: '+t);return hecho()}
  const tams=tamanosEncastre(pair.info||pair.curva?.info);let ultimo='';
  for(const t of tams){
    fijarTamanoEncastre(t);
    try{await aplicarEncastreUna()}catch(e){console.error(e);status(e.message)}
    if(hecho()){if($('pegSize')&&!$('pegSize').value)$('pegSize').placeholder=`Auto (${t} mm)`;return true}
    ultimo=$('status').textContent;
    if(!/no cabe|no caben|delgad|solapan|próxim|fuera|demasiado|pared|espacio|grande/i.test(ultimo))break;
  }
  ultimo=ultimo.replace(/^No se pudo agregar el encaje:\s*/,'');
  status('No se pudo agregar el encaje: '+(tams.length>1&&/no cabe|delgad|pared|espacio/i.test(ultimo)?'la cara del corte es demasiado pequeña o delgada para este tipo. Prueba «Cilindro» o corta por una zona más ancha.':ultimo));
  return false;
}
// «Demostración» en Encajes: calcula el encaje sin aplicarlo y muestra las piezas separadas
// con el pasador y el alojamiento. «Agregar encaje» deja exactamente lo que se ve.
let vistaEnc=null;
function vistaDeEncastre(){
  if(vistaEnc)return vistaEnc;
  // Solo se separan las dos piezas del encaje; el resto del modelo se queda quieto.
  const base=vistaPorCorte(()=>agregarEncastre(),deltasEncastre);
  vistaEnc={...base,texto:'Vista previa del encaje: mueve el deslizador para ver las piezas separadas. «Agregar encaje» lo pone y las piezas quedan en su sitio.',
    async iniciar(){clearPegMarkers();return base.iniciar()},
    terminar(conservar){const r=base.terminar(conservar);if(!conservar&&encastresAbierto)setTimeout(()=>{if(!vistaActiva&&!calculandoVista)vistaEncastreAuto()},0);return r}};
  return vistaEnc;
}
let encastresAbierto=false;
$('pegApplyBtn').onclick=async()=>{
  if(vistaEnc&&vistaActiva===vistaEnc){cerrarVista(true);status('Encaje agregado; las piezas quedan en su sitio.');return}
  if(calculandoVista&&vistaHerr===vistaEnc){await calculandoVista;if(vistaActiva===vistaEnc){cerrarVista(true);status('Encaje agregado; las piezas quedan en su sitio.');return}}
  await agregarEncastre();
};
// Vista de la ubicación al abrir el panel (sin mensajes si todavía no hay corte).
function vistaEncastreAuto(){
  if($('pegSize'))$('pegSize').placeholder='Auto';
  try{const pair=selectedCutPair();if(pair.curva||$('pegShape').value==='rosca'){clearPegMarkers();return}if($('pegAvanzado')&&!$('pegAvanzado').open)fijarTamanoEncastre(tamanosEncastre(pair.info)[0]);
    // En modelos muy grandes la vista de ubicación tarda: no se calcula sola.
    const tris=x=>(x.geometry.index?x.geometry.index.count:x.geometry.attributes.position.count)/3;
    if(tris(pair.m)+tris(pair.mate)<=300000)$('pegPreviewBtn').click();else clearPegMarkers()}catch(e){clearPegMarkers()}
}
function entrarEncastres(){
  encastresAbierto=true;const v=vistaDeEncastre();
  if(vistaHerr!==v){if(vistaActiva)cerrarVista(false);vistaHerr=v;avisarVista(false)}
  setTimeout(async()=>{if(!encastresAbierto)return;if(demoActiva){if(!await abrirVista())vistaEncastreAuto()}else vistaEncastreAuto()},50);
}
function salirEncastres(){
  if(!encastresAbierto)return;encastresAbierto=false;clearPegMarkers();
  if(vistaEnc&&vistaHerr===vistaEnc){if(vistaActiva)cerrarVista(false);vistaHerr=null;avisarVista(false)}
}
window.addEventListener('cajon-abierto',e=>{if(e.detail==='encastres')entrarEncastres();else{salirEncastres();clearPegMarkers()}});
window.addEventListener('cajon-cerrado',e=>{if(e.detail==='encastres')salirEncastres()});
['pegShape','pegCount','pegSize','pegAgujero'].forEach(id=>document.addEventListener('change',e=>{
  if(e.target?.id!==id)return;
  if(vistaEnc&&vistaHerr===vistaEnc&&demoActiva){setTimeout(()=>rehacerVista(),0);return}
  if($('pegAvanzado')&&!$('pegAvanzado').open)setTimeout(vistaEncastreAuto,0)}));

// Encajes redondos como en la primera versión: pin pegado (macho-hembra) o pasadores sueltos.
// La comprobación es relativa: el encaje no puede abrir bordes nuevos en la malla, pero no
// rechaza piezas que ya traían pequeños defectos de origen (como hacía la primera versión).
// Cuenta bordes abiertos de verdad (topología): las astillas finísimas cierran la malla igual
// y no se cuentan como agujeros, porque el laminador las trata bien.
function openEdgeCount(geometry){const q=analyzeMeshGeometry(geometry,{tolerance:1e-7,maxTriangles:4000000,degenerateEdges:true});return q.level==='unknown'?null:q.boundary+q.nonManifold}
async function applyV2fConnectors(pair,c){
  status(c.shape==='alignment'?'Calculando pasadores…':'Calculando encajes…');await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,20)));
  let run,geos=[],pinGeos=[];
  try{
    // Si una zona de la tapa resultara defectuosa al rehacerla, se prueba otra zona sana.
    const evitar=[[],[]];let aviso='';
    for(let intento=0;;intento++){
      geos.forEach(g=>g?.dispose());geos=[];
      run=runV2f(pair,c,{evitar});
      const {r,M,m,mate}=run,inv=M.clone().invert();let malo=-1,extra=0;
      r.piezas.forEach((q,i)=>{const mesh=i?mate:m;geos.push(q.cambiada?geometryFromSoup(q.sopa,q.col,inv):null);
        if(q.cambiada&&malo<0){const before=openEdgeCount(mesh.geometry),after=openEdgeCount(geos[i]);if(before!==null&&after!==null&&after>before){malo=i;extra=after-before;aviso=`el encaje abriría ${extra} borde(s) en «${mesh.name}».`}}});
      if(malo<0)break;
      if(intento>=4)throw Error(aviso+' La cara del corte tiene defectos en esa zona: mueve el plano de corte unos milímetros o mueve el encaje.');
      for(const u of r.ubicaciones)evitar[malo].push(u.islas[malo]);
    }
    root.updateWorldMatrix(true,false);const toRoot=root.matrixWorld.clone().invert();
    for(const pin of run.r.pasadores){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pin.sopa,3));g.applyMatrix4(toRoot);g.computeVertexNormals();pinGeos.push({g,largo:pin.largo,d:pin.d});}
  }catch(e){geos.forEach(g=>g?.dispose());pinGeos.forEach(p=>p.g.dispose());console.error(e);clearPegMarkers();return status('Encajes cancelados: '+e.message+' (se quitó la vista previa).')}
  const {r,m,mate}=run;
  save();disablePegTouch();pegCustomOffsets=null;pegAutoInfo=null;clearPegMarkers();(transform.detach(),gizmoTarget=null);
  const replace=(old,geometry)=>{
    if(!geometry){old.userData.bisturiCut.connectorMade=true;heredarEncastre(old,old);return old}
    const replacement=new THREE.Mesh(geometry,Array.isArray(old.material)?old.material.map(x=>x.clone()):old.material.clone());replacement.name=old.name;
    replacement.position.copy(old.position);replacement.quaternion.copy(old.quaternion);replacement.scale.copy(old.scale);
    replacement.userData=structuredClone(old.userData);replacement.userData.bisturiCut.connectorMade=true;heredarEncastre(old,replacement);
    old.parent.add(replacement);old.removeFromParent();meshes[meshes.indexOf(old)]=replacement;
    basePositions.set(replacement.uuid,replacement.position.clone());originalMaterials.set(replacement.uuid,replacement.material);
    for(const bed of beds){const i=bed.items.indexOf(old.uuid);if(i!==-1){bed.items[i]=replacement.uuid;bed.placements[replacement.uuid]=bed.placements[old.uuid];delete bed.placements[old.uuid]}}
    return replacement;
  };
  const nm=replace(m,geos[0]),nmate=replace(mate,geos[1]);
  nm.userData.bisturiCut.mate=nmate.uuid;nmate.userData.bisturiCut.mate=nm.uuid;
  nm.userData.bisturiCut.connectorCount=r.ubicaciones.length;nmate.userData.bisturiCut.connectorCount=r.ubicaciones.length;
  const n0=meshes.length;
  pinGeos.forEach(({g,largo,d},i)=>{
    const piece=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xf9c65f,roughness:.55}));
    piece.name=`Pasador ${i+1} (Ø${d.toFixed(1)} × ${largo.toFixed(1)} mm)`;
    piece.userData.bisturiAlignmentPin={diameter:d,length:largo,clearance:c.clearance};
    root.add(piece);meshes.push(piece);basePositions.set(piece.uuid,piece.position.clone());originalMaterials.set(piece.uuid,piece.material);
  });
  enlazarEncastre(nm,nmate,meshes.slice(n0));
  // Las piezas se quedan en su sitio (para verlas separadas está la «Demostración»).
  selected=nm;dirty=true;refreshBeds();updateList();updateStats();
  const depths=[...new Set(r.ubicaciones.map(u=>(c.shape==='alignment'?u.profundidad[0]+u.profundidad[1]-0.6:u.profundidad[1]).toFixed(1)))].join(', ');
  const moved=r.ubicaciones.filter(u=>u.movido>0.05).length,missing=c.count-r.ubicaciones.length;
  let t=c.shape==='alignment'
    ?`${r.ubicaciones.length} pasador(es) suelto(s) de Ø${c.diameter.toFixed(1)} mm (largo ${depths} mm) colocados en sus agujeros; agujeros de Ø${(c.diameter+2*c.clearance).toFixed(2)} mm en las dos mitades. Asígnalos a una cama para imprimirlos.`
    :`${r.ubicaciones.length} encaje(s) macho-hembra: pin de Ø${c.diameter.toFixed(1)} mm y ${depths} mm de alto; el agujero (Ø${(c.diameter+2*c.clearance).toFixed(2)} mm) va en la mitad más gruesa.`;
  if(moved)t+=` ${moved} se movió al punto válido más cercano.`;
  if(missing>0)t+=` No cupieron ${missing} con esa medida y pared.`;
  if(c.shape==='circular'){const A=agujeroCentral(c);t+=A?` Con agujero central de Ø${(2*A.ri).toFixed(1)} mm en el pin.`:avisoAgujero(c)}
  status(t);
}

// Pasadores de alineación desmontables: dos alojamientos frente a frente y piezas STL independientes.
// Experimentales: revisar dimensión real, espesor, sentido de montaje y tolerancia en un laminador.
// Repaso tras una operación booleana: se cosen las grietas y se cierran agujeros, solo cerca de
// la zona tocada (caja), así el resto de la malla no cambia.
async function repasarBooleano(g,caja){
  if(!g.boundingBox)g.computeBoundingBox();const diagG=g.boundingBox.getSize(new THREE.Vector3()).length()||1;
  const margen=Math.max(Math.min(3,diagG*.015),caja.getSize(new THREE.Vector3()).length()*0.2),O=caja.clone().expandByScalar(margen),I=caja.clone().expandByScalar(margen/2);
  const fuera_I=(x,y,z)=>x<I.min.x||y<I.min.y||z<I.min.z||x>I.max.x||y>I.max.y||z>I.max.z;
  const malos=gg=>{const q=analyzeMeshGeometry(gg,{tolerance:1e-6,maxTriangles:4000000,degenerateEdges:true});return q.level==='unknown'?Infinity:q.boundary+q.nonManifold+q.winding};
  const p=g.attributes.position,ix=g.index,n=(ix?ix.count:p.count)/3,sopa=new Float32Array(n*9),mat=new Int16Array(n);
  for(let f=0;f<n;f++)for(let k=0;k<3;k++){const v=ix?ix.getX(3*f+k):3*f+k;sopa[9*f+3*k]=p.getX(v);sopa[9*f+3*k+1]=p.getY(v);sopa[9*f+3*k+2]=p.getZ(v)}
  for(const gr of g.groups)for(let f=gr.start/3;f<Math.min(n,(gr.start+gr.count)/3);f++)mat[f]=gr.materialIndex??0;
  const id4=new THREE.Matrix4(),dentroO=new Uint8Array(n);let nz=0;
  for(let f=0;f<n;f++){let ok=1;for(let k=0;k<3&&ok;k++){const x=sopa[9*f+3*k],y=sopa[9*f+3*k+1],z=sopa[9*f+3*k+2];if(x<O.min.x||y<O.min.y||z<O.min.z||x>O.max.x||y>O.max.y||z>O.max.z)ok=0}if(ok){dentroO[f]=1;nz++}}
  const zS=new Float32Array(nz*9),zM=new Int16Array(nz),rS=new Float32Array((n-nz)*9),rM=new Int16Array(n-nz);
  for(let f=0,i=0,j=0;f<n;f++){if(dentroO[f]){zS.set(sopa.subarray(9*f,9*f+9),9*i);zM[i++]=mat[f]}else{rS.set(sopa.subarray(9*f,9*f+9),9*j);rM[j++]=mat[f]}}
  let zona=geometryFromSoup(zS,zM,id4);
  for(let k=0;k<3;k++){const g2=repararUnionesT(THREE,zona,{fijo:fuera_I});zona.dispose();zona=g2}
  try{const r=await repararMalla(THREE,zona,{fijo:fuera_I,orientarCaras:false});zona.dispose();zona=r.geometry}catch(e){console.warn(e)}
  const zp=zona.attributes.position,zi=zona.index,zn=(zi?zi.count:zp.count)/3,zs=new Float32Array(zn*9),zm=new Int16Array(zn);
  for(let f=0;f<zn;f++)for(let k=0;k<3;k++){const v=zi?zi.getX(3*f+k):3*f+k;zs[9*f+3*k]=zp.getX(v);zs[9*f+3*k+1]=zp.getY(v);zs[9*f+3*k+2]=zp.getZ(v)}
  for(const gr of zona.groups)for(let f=gr.start/3;f<Math.min(zn,(gr.start+gr.count)/3);f++)zm[f]=gr.materialIndex??0;
  zona.dispose();
  const todo=new Float32Array(rS.length+zs.length),tm=new Int16Array(rM.length+zm.length);todo.set(rS);todo.set(zs,rS.length);tm.set(rM);tm.set(zm,rM.length);
  let out=geometryFromSoup(todo,tm,id4);
  // Si aún quedan grietas y la malla no es enorme, se repasa entera.
  if(malos(out)>0&&n<=150000){try{const r=await repararMalla(THREE,out);if(malos(r.geometry)<malos(out)){out.dispose();out=r.geometry}else r.geometry.dispose()}catch(e){console.warn(e)}}
  return malos(out)<=malos(g)?out:(out.dispose(),g);
}
// Limpieza final tras un booleano: quita triángulos repetidos o sin área y cierra agujeros pequeños.
function limpiarCosturas(g,escala=1e4){
  const p=g.attributes.position,ix=g.index,n=(ix?ix.count:p.count)/3,k=v=>Math.round(p.getX(v)*escala)+','+Math.round(p.getY(v)*escala)+','+Math.round(p.getZ(v)*escala);
  const mat=new Int16Array(n);for(const gr of g.groups)for(let f=gr.start/3;f<Math.min(n,(gr.start+gr.count)/3);f++)mat[f]=gr.materialIndex??0;
  const tri=[],pts=new Map(),coord=[];
  const id=v=>{const key=k(v);let i=pts.get(key);if(i===undefined){i=coord.length/3;pts.set(key,i);coord.push(p.getX(v),p.getY(v),p.getZ(v))}return i};
  for(let f=0;f<n;f++){const a=id(ix?ix.getX(3*f):3*f),b=id(ix?ix.getX(3*f+1):3*f+1),c=id(ix?ix.getX(3*f+2):3*f+2);if(a===b||b===c||a===c)continue;tri.push([a,b,c,mat[f]])}
  // Repetidos: misma terna. Con orientación opuesta se anulan (pared doble); con la misma, se deja uno.
  const porClave=new Map();for(const t of tri){const key=[t[0],t[1],t[2]].sort((x,y)=>x-y).join();let l=porClave.get(key);if(!l)porClave.set(key,l=[]);l.push(t)}
  const orient=t=>{const m=Math.min(t[0],t[1],t[2]),i=t.indexOf(m);return [t[i],t[(i+1)%3],t[(i+2)%3]].join()};
  let lista=[];for(const l of porClave.values()){if(l.length===1){lista.push(l[0]);continue}const grupos=new Map();for(const t of l){const o=orient(t);grupos.set(o,(grupos.get(o)||[]).concat([t]))}const [x,y]=[...grupos.values()];if(!y)lista.push(x[0]);else if(x.length>y.length)lista.push(x[0]);else if(y.length>x.length)lista.push(y[0])}
  // Agujeros pequeños: bordes (aristas con una sola cara) que forman un lazo corto.
  const usos=new Map();for(const t of lista)for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3];usos.set(a+'>'+b,t)}
  // Bordes sin dirección (una grieta puede tener los lados mal orientados).
  const bordes=new Map(),adj=new Map(),agrega=(a,b)=>{let l=adj.get(a);if(!l)adj.set(a,l=[]);l.push(b)};
  for(const t of lista)for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3];if(!usos.has(b+'>'+a)){const key=a<b?a+','+b:b+','+a;bordes.set(key,(bordes.get(key)||0)+1)}}
  for(const [key,c] of bordes)if(c===1){const [a,b]=key.split(',').map(Number);agrega(a,b);agrega(b,a)}
  // Cada arista de borde: el lazo más corto que la cierra (puede pasar por vértices con más de dos bordes).
  const quitarA=(a,b)=>{adj.set(a,(adj.get(a)||[]).filter(x=>x!==b));adj.set(b,(adj.get(b)||[]).filter(x=>x!==a))};
  for(const a0 of [...adj.keys()])while((adj.get(a0)||[]).length){
    const b0=adj.get(a0)[0];quitarA(a0,b0);
    const prev=new Map([[b0,-1]]),cola=[b0];let hallado=false;
    while(cola.length&&!hallado){const v=cola.shift();if(prev.size>200)break;for(const w of adj.get(v)||[]){if(prev.has(w))continue;prev.set(w,v);if(w===a0){hallado=true;break}cola.push(w)}}
    if(!hallado)continue;
    const lazo=[];for(let v=a0;v!==-1;v=prev.get(v))lazo.push(v); // a0 … b0
    if(lazo.length<3||lazo.length>24)continue;
    for(let q=0;q+1<lazo.length;q++)quitarA(lazo[q],lazo[q+1]);
    // Orientación: la tapa recorre el borde al revés que la cara vecina (arista b0→a0 o a0→b0).
    const vecina=usos.get(a0+'>'+b0),m0=(vecina||usos.get(b0+'>'+a0))?.[3]??0;
    const C=vecina?lazo:[...lazo].reverse(); // el ciclo a0…b0 cierra con b0→a0
    for(let q=1;q<C.length-1;q++)lista.push([C[0],C[q],C[q+1],m0]);
  }
  const sopa=new Float32Array(lista.length*9),col=new Int16Array(lista.length);
  lista.forEach((t,i)=>{for(let j=0;j<3;j++){sopa[9*i+3*j]=coord[3*t[j]];sopa[9*i+3*j+1]=coord[3*t[j]+1];sopa[9*i+3*j+2]=coord[3*t[j]+2]}col[i]=t[3]});
  return geometryFromSoup(sopa,col,new THREE.Matrix4());
}
// Encaje en una cara de corte curva (Separación inteligente, Bisturí magnético, Corte curvo…).
// Se busca el punto de la cara con más material alrededor, el eje sigue la normal de la cara en ese
// punto y los agujeros/pines se hacen con operaciones booleanas en las dos piezas.
async function encastreCurvo(pair,c){
  if(bedMode||explode||xray)return status('Vuelve a la vista ensamblada del modelo y desactiva Rayos X.');
  if(c.shape==='dovetail')return status('No se pudo agregar el encaje: la cola de milano necesita una cara de corte plana. Elige otro tipo.');
  const {a:m,b:mate,caras,datos:A}=pair.curva,P=A.p,T=A.tri,minWall=Number($('pegMinWall').value)||1.2;
  // La malla está en sus coordenadas propias; las medidas del encaje, en mm (el modelo puede estar escalado).
  const sc=(()=>{const v=new THREE.Vector3();m.updateWorldMatrix(true,false);m.getWorldScale(v);return (Math.abs(v.x)+Math.abs(v.y)+Math.abs(v.z))/3||1})();
  status('Calculando encajes…');await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,20)));
  // Borde de la cara compartida.
  // (por posición: la malla puede no tener los vértices compartidos)
  const kv=v=>Math.round(P[3*v]*1000)+','+Math.round(P[3*v+1]*1000)+','+Math.round(P[3*v+2]*1000);
  const aristas=new Map();for(const f of caras)for(let k=0;k<3;k++){const x=T[3*f+k],y=T[3*f+(k+1)%3],kx=kv(x),ky=kv(y),key=kx<ky?kx+'|'+ky:ky+'|'+kx;const e=aristas.get(key);if(e)e.n++;else aristas.set(key,{n:1,v:x})}
  const borde=[];for(const e of aristas.values())if(e.n===1)borde.push(e.v);
  const paso=Math.max(1,Math.floor(borde.length/1500)),bordeS=borde.filter((_,i)=>i%paso===0);
  const cen=f=>{const i=3*T[3*f],j=3*T[3*f+1],k=3*T[3*f+2];return [(P[i]+P[j]+P[k])/3,(P[i+1]+P[j+1]+P[k+1])/3,(P[i+2]+P[j+2]+P[k+2])/3]};
  const pasoC=Math.max(1,Math.floor(caras.length/2500)),cand=[];
  for(let i=0;i<caras.length;i+=pasoC){const q=cen(caras[i]);let d=Infinity;for(const v of bordeS)d=Math.min(d,Math.hypot(P[3*v]-q[0],P[3*v+1]-q[1],P[3*v+2]-q[2]));cand.push({q,d,f:caras[i]})}
  cand.sort((x,y)=>y.d-x.d);
  const rad=(c.shape==='rectangular'?Math.hypot(Number($('rectWidth').value),Number($('rectHeight').value))/2:c.diameter/2)+c.clearance;
  // Normal local de la cara alrededor de cada punto (sale de «m» hacia «mate»).
  const normalEn=q=>{let nx=0,ny=0,nz=0;for(const f of caras){const z=cen(f);if(Math.hypot(z[0]-q[0],z[1]-q[1],z[2]-q[2])*sc>rad*1.5)continue;const i=3*T[3*f],j=3*T[3*f+1],k=3*T[3*f+2];const ux=P[j]-P[i],uy=P[j+1]-P[i+1],uz=P[j+2]-P[i+2],vx=P[k]-P[i],vy=P[k+1]-P[i+1],vz=P[k+2]-P[i+2];nx+=uy*vz-uz*vy;ny+=uz*vx-ux*vz;nz+=ux*vy-uy*vx}return new THREE.Vector3(nx,ny,nz).normalize()};
  // Dirección común de salida (normal media de toda la cara): todos los pines van paralelos a ella para que
  // las piezas se puedan juntar. Solo si la cara entera mira hacia ese lado (si no, cada pin sigue su normal).
  let dirComun=null;{let sx=0,sy=0,sz=0,at=0,tot=0;const nf=[];for(const f of caras){const i=3*T[3*f],j=3*T[3*f+1],k=3*T[3*f+2];const ux=P[j]-P[i],uy=P[j+1]-P[i+1],uz=P[j+2]-P[i+2],vx=P[k]-P[i],vy=P[k+1]-P[i+1],vz=P[k+2]-P[i+2];const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;sx+=x;sy+=y;sz+=z;nf.push([x,y,z])}
    const l=Math.hypot(sx,sy,sz);if(l>0){const d=[sx/l,sy/l,sz/l];for(const q of nf){const a=Math.hypot(...q);tot+=a;if(q[0]*d[0]+q[1]*d[1]+q[2]*d[2]<-0.1*a)at+=a}if(at<=0.25*tot)dirComun=new THREE.Vector3(...d)}}
  // Puntos elegidos: lejos del borde (pared suficiente) y, con dirección común, donde la cara es casi
  // perpendicular a ella (el pin entra recto y la boca del hueco queda limpia).
  const elegidos=[];for(const k of cand){if(k.d*sc<rad+minWall)break;if(dirComun&&normalEn(k.q).dot(dirComun)<0.85)continue;if(elegidos.every(e=>Math.hypot(e.q[0]-k.q[0],e.q[1]-k.q[1],e.q[2]-k.q[2])*sc>=c.spacing))elegidos.push(k);if(elegidos.length>=c.count)break}
  if(globalThis.__dbgV)console.log('encaje curvo',JSON.stringify({caras:caras.length,borde:borde.length,dmax:cand[0]?.d,rad,minWall,dir:dirComun&&dirComun.toArray(),cos:cand.slice(0,5).map(k=>normalEn(k.q).dot(dirComun||normalEn(k.q)))}));
  if(!elegidos.length)return status(`No se pudo agregar el encaje: no cabe uno de Ø${(2*rad).toFixed(1)} mm con pared de ${minWall} mm en una parte casi plana de la cara del corte.`);
  // Grosor de cada pieza a lo largo del eje (para no atravesarla).
  const rc=new THREE.Raycaster();
  const dobles=new Map(),doble=mesh=>{let d=dobles.get(mesh);if(!d){d=new THREE.Mesh(mesh.geometry,new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));dobles.set(mesh,d)}mesh.updateWorldMatrix(true,false);d.matrixWorld.copy(mesh.matrixWorld);return d};
  const grosor=(mesh,o,dir)=>{const D=doble(mesh),Mw=D.matrixWorld,ow=o.clone().addScaledVector(dir,1e-3).applyMatrix4(Mw),dw=dir.clone().transformDirection(Mw);rc.set(ow,dw);rc.near=0;rc.far=500;const h=rc.intersectObject(D,false).find(x=>x.distance>1e-3);if(!h)return 0;const s=new THREE.Vector3();mesh.getWorldScale(s);return h.distance/((s.x+s.y+s.z)/3)};
  const piezas=[];
  for(const e of elegidos){
    const o=new THREE.Vector3(...e.q),n=dirComun?dirComun.clone():normalEn(e.q);
    const tM=grosor(m,o,n.clone().negate())*sc,tO=grosor(mate,o,n)*sc;
    const hM=Math.min(c.shape==='alignment'?c.depth/2:c.depth,tM-minWall),hO=Math.min(c.shape==='alignment'?c.depth/2:c.depth,tO-minWall);
    piezas.push({o,n,hM,hO,tM,tO});
  }
  // Las dos piezas deben tener cuerpo suficiente: no se ponen encajes en láminas finas (como una mancha).
  const ok=piezas.filter(x=>(c.shape==='alignment'?Math.min(x.hM,x.hO):Math.max(x.hM,x.hO))>=2&&Math.min(x.tM,x.tO)>=minWall+2);
  if(!ok.length)return status(`No se pudo agregar el encaje: «${m.name}» o «${mate.name}» es demasiado delgada en la unión para llevar un encaje.`);
  const csg=await loadCSG(),ev=new csg.Evaluator();ev.attributes=['position'];ev.useGroups=true;
  const prisma=(r,largo,o,n,inicio)=>{ // cilindro o caja a lo largo de n, desde o+n·inicio, con «largo» mm
    const g=c.shape==='rectangular'?new THREE.BoxGeometry(2*r*Number($('rectWidth').value)/Math.hypot(Number($('rectWidth').value),Number($('rectHeight').value)),largo,2*r*Number($('rectHeight').value)/Math.hypot(Number($('rectWidth').value),Number($('rectHeight').value))):new THREE.CylinderGeometry(r,r,largo,40,1);
    g.scale(1/sc,1/sc,1/sc);g.translate(0,(inicio+largo/2)/sc,0);g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),n));g.translate(o.x,o.y,o.z);return g};
  const capMat=new THREE.MeshStandardMaterial({color:0xd5c2a5,roughness:.8,side:THREE.DoubleSide});capMat.userData.bisturiTapa=true;
  // Para la operación booleana la malla va soldada (vértices compartidos): así sale cerrada.
  const soldada=src=>{const p=src.attributes.position,ix=src.index,n=ix?ix.count:p.count,mapa=new Map(),pos=[],idx=new Uint32Array(n);
    for(let i=0;i<n;i++){const v=ix?ix.getX(i):i,x=p.getX(v),y=p.getY(v),z=p.getZ(v),k=x+','+y+','+z;let j=mapa.get(k);if(j===undefined){j=pos.length/3;mapa.set(k,j);pos.push(x,y,z)}idx[i]=j}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(new THREE.BufferAttribute(idx,1));for(const gr of src.groups)g.addGroup(gr.start,gr.count,gr.materialIndex);return g};
  const brocha=mesh=>{const g=soldada(mesh.geometry);if(!g.groups.length)g.addGroup(0,g.index?g.index.count:g.attributes.position.count,0);const b=new csg.Brush(g,(Array.isArray(mesh.material)?mesh.material:[mesh.material]));b.updateMatrixWorld(true);return b};
  let bM=brocha(m),bO=brocha(mate);const pines=[],r0=c.diameter/2,rH=(c.shape==='rectangular'?Math.hypot(Number($('rectWidth').value),Number($('rectHeight').value))/2:r0)+c.clearance;
  try{
    for(const x of ok){
      if(c.shape==='alignment'){
        const hueco=new csg.Brush(prisma(rH,x.hM+x.hO,x.o,x.n,-x.hM),capMat);hueco.updateMatrixWorld(true);
        bM=ev.evaluate(bM,hueco,csg.SUBTRACTION);bO=ev.evaluate(bO,hueco,csg.SUBTRACTION);
        pines.push({g:prisma(r0,x.hM+x.hO-0.4,x.o,x.n,-x.hM+0.2),d:2*r0,largo:x.hM+x.hO-0.4});
      }else{
        // La hembra va en la pieza más gruesa; el macho sale de la otra.
        const hembraEnM=x.tM>=x.tO,hf=hembraEnM?x.hM:x.hO,dir=hembraEnM?x.n.clone().negate():x.n.clone();
        const hueco=new csg.Brush(prisma(rH,hf,x.o,dir,0),capMat),macho=new csg.Brush(prisma(c.shape==='rectangular'?rH-c.clearance:r0,hf-0.5+0.6,x.o,dir,-0.6),capMat);hueco.updateMatrixWorld(true);macho.updateMatrixWorld(true);
        if(hembraEnM){bM=ev.evaluate(bM,hueco,csg.SUBTRACTION);bO=ev.evaluate(bO,macho,csg.ADDITION)}else{bO=ev.evaluate(bO,hueco,csg.SUBTRACTION);bM=ev.evaluate(bM,macho,csg.ADDITION)}
      }
    }
  }catch(err){console.error(err);return status('No se pudo agregar el encaje: falló la operación en la malla ('+err.message+').')}
  // Se cosen las grietas que deja la operación booleana, solo alrededor de los encajes.
  const caja=new THREE.Box3();for(const x of ok)caja.expandByPoint(x.o.clone().addScaledVector(x.n,(-x.hM-1)/sc)).expandByPoint(x.o.clone().addScaledVector(x.n,(x.hO+1)/sc));caja.expandByScalar((rH+1)/sc);
  status('Revisando la malla del encaje…');
  const malos=gg=>{const q=analyzeMeshGeometry(gg,{tolerance:1e-6,maxTriangles:4000000,degenerateEdges:true});return q.level==='unknown'?Infinity:q.boundary+q.nonManifold+q.winding};
  // Se prueban varias limpiezas y se queda la malla con menos defectos.
  for(const b of [bM,bO]){
    let mejor=b.geometry,mm=malos(mejor);const prueba=g=>{const x=malos(g);if(x<mm){if(mejor!==b.geometry)mejor.dispose();mejor=g;mm=x}else if(g!==mejor&&g!==b.geometry)g.dispose()};
    for(const e of [1e4,1e3]){if(!mm)break;prueba(limpiarCosturas(b.geometry,e))}
    if(mm){prueba(limpiarCosturas(mejor,1e3))}
    if(mm){const r=await repasarBooleano(mejor,caja);if(r!==mejor){prueba(r);if(mm)prueba(limpiarCosturas(mejor,1e3))}}
    if(mejor!==b.geometry){b.geometry.dispose();b.geometry=mejor}
  }
  save();(transform.detach(),gizmoTarget=null);
  for(const x of [m,mate])if(!antesEncastre.has(x))antesEncastre.set(x,{geo:x.geometry,enlaces:[]});
  const poner=(mesh,res)=>{const g=res.geometry;g.computeVertexNormals();g.computeBoundingBox();mesh.geometry=g;mesh.material=Array.isArray(res.material)?res.material:[res.material];originalMaterials.set(mesh.uuid,mesh.material);surfaceSelections.delete(mesh.uuid)};
  poner(m,bM);poner(mate,bO);
  const nuevos=pines.map(({g,d,largo},i)=>{const piece=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xf9c65f,roughness:.55}));
    piece.name=`Pasador ${i+1} (Ø${d.toFixed(1)} × ${largo.toFixed(1)} mm)`;piece.userData.bisturiAlignmentPin={diameter:d,length:largo,clearance:c.clearance};
    piece.position.copy(m.position);piece.quaternion.copy(m.quaternion);piece.scale.copy(m.scale);m.parent.add(piece);meshes.push(piece);basePositions.set(piece.uuid,piece.position.clone());originalMaterials.set(piece.uuid,piece.material);return piece});
  enlazarEncastre(m,mate,nuevos);
  clearSurfaceOverlays();dirty=true;refreshBeds();updateList();updateStats();
  setTimeout(()=>revisarPiezas([m,mate,...nuevos],'corte'),0);
  const tipo=c.shape==='alignment'?`${nuevos.length} pasador(es) suelto(s) de Ø${(2*r0).toFixed(1)} mm`:c.shape==='rectangular'?`${ok.length} encaje(s) rectangular(es)`:`${ok.length} pin(es) de Ø${(2*r0).toFixed(1)} mm`;
  status(`Encaje agregado en la cara curva entre «${m.name}» y «${mate.name}»: ${tipo}. «Deshacer» lo quita.`);
}
// ---- Encaje rosca (objetos cilíndricos) ----
// Una mitad lleva un tornillo que sale de la cara del corte y la otra el agujero roscado. Todo es
// automático: diámetro según la sección, paso según el diámetro, largo según el grosor de las piezas
// y holgura según la boquilla. Rosca a la derecha; el agujero va en la pieza más gruesa.
// Las mallas se arman directamente (sin operación booleana): se quita la cara del corte, se pone un
// anillo entre su borde y la boca de la rosca, y la superficie roscada. Así quedan cerradas.
// Superficie roscada a lo largo de z (de z0 a z1), en mm. Perfil trapezoidal por paso: raíz 20 %,
// flanco 30 %, cresta 20 %, flanco 30 %. «punta»: chaflán del tornillo en z1; «entrada»: chaflán
// del agujero en z0; «cuello»: tramo liso (radio de raíz) hasta esa altura. Devuelve las filas de
// puntos (la fila 0 es el borde en z0) y los triángulos (sin tapa en z0; con tapa en z1).
function superficieRosca({rMax,rMin,paso,z0,z1,punta=0,entrada=0,cuello=null,nT=96}){
  const dz=paso/14,filas=Math.max(2,Math.ceil((z1-z0)/dz)),h=rMax-rMin;
  const perfil=u=>{u=((u%paso)+paso)%paso/paso;if(u<.2)return rMin;if(u<.5)return rMin+h*(u-.2)/.3;if(u<.7)return rMax;return rMax-h*(u-.7)/.3};
  const pts=[];
  for(let j=0;j<=filas;j++){const z=z0+(z1-z0)*j/filas;
    for(let i=0;i<nT;i++){const t=2*Math.PI*i/nT;let r=perfil(z-paso*t/(2*Math.PI));
      if(cuello!=null&&z<cuello)r=rMin;
      if(punta>0&&z>z1-punta)r=Math.min(r,rMin+h*Math.max(0,(z1-z)/punta));
      if(entrada>0&&z<z0+entrada)r=Math.max(r,rMax+(z0+entrada-z));
      pts.push(new THREE.Vector3(r*Math.cos(t),r*Math.sin(t),z))}}
  const V=(i,j)=>j*nT+(i%nT),tri=[];
  for(let j=0;j<filas;j++)for(let i=0;i<nT;i++){const a=V(i,j),b=V(i+1,j),c=V(i+1,j+1),d=V(i,j+1);tri.push([a,b,c],[a,c,d])}
  const c1=pts.length;pts.push(new THREE.Vector3(0,0,z1));
  for(let i=0;i<nT;i++)tri.push([c1,V(i,filas),V(i+1,filas)]);
  return {pts,tri,nT};
}
async function encajeRosca(pair){
  if(bedMode||explode||xray)return status('Vuelve a la vista ensamblada del modelo y desactiva Rayos X.');
  if(pair.curva)return status('No se pudo agregar el encaje rosca: la rosca necesita una cara de corte plana. Corta el objeto con el Corte por plano.');
  const {m,mate}=pair;m.updateWorldMatrix(true,false);mate.updateWorldMatrix(true,false);
  status('Calculando la rosca…');await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,20)));
  const fr=cutFrame(pair.info,m),N=fr.normal.clone(),O=fr.point.clone();
  // Triángulos de cada pieza, en el mundo, separando los de la cara del corte.
  const leer=mesh=>{const g=mesh.geometry,p=g.attributes.position,ix=g.index,n=(ix?ix.count:p.count)/3,W=mesh.matrixWorld,mi=new Int32Array(n);
    for(const gr of g.groups)for(let f=gr.start/3;f<Math.min(n,(gr.start+gr.count)/3);f++)mi[f]=gr.materialIndex??0;
    const sopa=new Float32Array(n*9),v=new THREE.Vector3();for(let f=0;f<n;f++)for(let k=0;k<3;k++){v.fromBufferAttribute(p,ix?ix.getX(3*f+k):3*f+k).applyMatrix4(W);sopa.set([v.x,v.y,v.z],9*f+3*k)}
    const bb=new THREE.Box3().setFromObject(mesh),tol=Math.max(1e-4,bb.getSize(new THREE.Vector3()).length()*2e-6),cara=new Uint8Array(n),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
    for(let f=0;f<n;f++){a.fromArray(sopa,9*f);b.fromArray(sopa,9*f+3);c.fromArray(sopa,9*f+6);
      if(Math.abs(N.dot(a.clone().sub(O)))>tol||Math.abs(N.dot(b.clone().sub(O)))>tol||Math.abs(N.dot(c.clone().sub(O)))>tol)continue;
      const nn=b.clone().sub(a).cross(c.clone().sub(a));if(nn.lengthSq()>0&&Math.abs(nn.normalize().dot(N))<.99)continue;cara[f]=1}
    return {sopa,mi,cara,n}};
  const LM=leer(m),LO=leer(mate);
  // Borde de la cara (un solo lazo, en orden) y su centro.
  const lazoDe=L=>{const key=(x,y,z)=>x+','+y+','+z,cnt=new Map(),pos=new Map();
    for(let f=0;f<L.n;f++)if(L.cara[f])for(let q=0;q<3;q++){const a=9*f+3*q,b=9*f+3*((q+1)%3),ka=key(L.sopa[a],L.sopa[a+1],L.sopa[a+2]),kb=key(L.sopa[b],L.sopa[b+1],L.sopa[b+2]);pos.set(ka,[L.sopa[a],L.sopa[a+1],L.sopa[a+2]]);pos.set(kb,[L.sopa[b],L.sopa[b+1],L.sopa[b+2]]);
      const e=ka+'>'+kb,r=kb+'>'+ka;if(cnt.has(r))cnt.delete(r);else cnt.set(e,[ka,kb])}
    const sig=new Map();for(const [ka,kb] of cnt.values()){if(sig.has(ka))return null;sig.set(ka,kb)}
    if(!sig.size)return null;const ini=sig.keys().next().value,lazo=[];let v=ini;
    do{lazo.push(pos.get(v));v=sig.get(v);if(v===undefined||lazo.length>sig.size)return null}while(v!==ini);
    return lazo.length===sig.size?lazo.map(a=>new THREE.Vector3(...a)):null};
  const lM=lazoDe(LM),lO=lazoDe(LO);
  if(!lM||!lO)return status('No se pudo agregar el encaje rosca: la sección del corte tiene huecos o varias partes. La rosca es para cortes de una pieza redonda y maciza.');
  const C=new THREE.Vector3();{let A=0;for(let i=0;i<lM.length;i++){const a=lM[i],b=lM[(i+1)%lM.length],cr=a.clone().sub(O).cross(b.clone().sub(O)).dot(N)/2;A+=cr;C.addScaledVector(O.clone().add(a).add(b),cr/3)}C.multiplyScalar(1/A)}
  const plano=v=>{const d=v.clone().sub(C);return d.addScaledVector(N,-d.dot(N))};
  let rIn=Infinity,rOut=0;
  for(let i=0;i<lM.length;i++){const a=plano(lM[i]),b=plano(lM[(i+1)%lM.length]),ab=b.clone().sub(a),t=Math.max(0,Math.min(1,-a.dot(ab)/(ab.lengthSq()||1)));rIn=Math.min(rIn,a.clone().addScaledVector(ab,t).length());rOut=Math.max(rOut,a.length())}
  if(rIn/rOut<.8)return status(`No se pudo agregar el encaje rosca: la sección del corte no es redonda (de Ø${(2*rIn).toFixed(1)} a Ø${(2*rOut).toFixed(1)} mm). La rosca es para objetos cilíndricos; usa otro tipo de encaje.`);
  // Medidas automáticas.
  const boq=Number($('nozzle')?.value)||.4,pared=Math.max(1.2,4*boq),holg=Math.max(.25,.75*boq);
  const rMax=rIn-pared-holg;
  if(rMax<3)return status(`No se pudo agregar el encaje rosca: la sección (Ø${(2*rIn).toFixed(1)} mm) es demasiado pequeña para una rosca imprimible con pared de ${pared.toFixed(1)} mm.`);
  const D=2*rMax,paso=D<10?1.5:D<24?2:D<40?2.5:3,rMin=rMax-.45*paso;
  // Grosor de cada pieza a lo largo del eje.
  if(!bvhLib)bvhLib=await import('three-mesh-bvh').catch(()=>null);
  const grosor=(mesh,dir)=>{const inv=mesh.matrixWorld.clone().invert(),o=C.clone().addScaledVector(dir,1e-3).applyMatrix4(inv),d=dir.clone().transformDirection(inv),b=crearBVH(mesh.geometry,{indirect:true});
    const h=b.raycastFirst(new THREE.Ray(o,d),THREE.DoubleSide);if(!h)return 0;return new THREE.Vector3().copy(h.point).applyMatrix4(mesh.matrixWorld).distanceTo(C)};
  const cm=new THREE.Box3().setFromObject(mate).getCenter(new THREE.Vector3());if(N.dot(cm.clone().sub(C))<0)N.negate(); // N: de m hacia mate
  const tM=grosor(m,N.clone().negate()),tO=grosor(mate,N);
  const hembraEnM=tM>=tO,hembra=hembraEnM?m:mate,macho=hembraEnM?mate:m,LH=hembraEnM?LM:LO,LMa=hembraEnM?LO:LM,lazoH=hembraEnM?lM:lO,lazoMa=hembraEnM?lO:lM;
  const tH=hembraEnM?tM:tO,dir=hembraEnM?N.clone().negate():N.clone(); // del macho hacia dentro de la hembra
  const L=Math.min(Math.max(D*.8,5*paso),30,tH-pared-.4);
  if(L<3*paso)return status(`No se pudo agregar el encaje rosca: «${hembra.name}» es demasiado corta a lo largo del eje para alojar la rosca (hacen falta al menos ${(3*paso+pared+.4).toFixed(1)} mm).`);
  const e1=new THREE.Vector3().crossVectors(dir,Math.abs(dir.y)<.9?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0)).normalize(),e2=new THREE.Vector3().crossVectors(dir,e1);
  const M=new THREE.Matrix4().makeBasis(e1,e2,dir).setPosition(C);
  const entrada=Math.min(paso*.4,pared*.5);
  const sM=superficieRosca({rMax,rMin,paso,z0:0,z1:L,punta:paso*.6,cuello:paso*.5});
  const sH=superficieRosca({rMax:rMax+holg,rMin:rMin+holg,paso,z0:0,z1:L+.4,entrada});
  for(const s2 of [sM,sH])for(const v of s2.pts)v.applyMatrix4(M);
  // Pieza nueva: lo que no es la cara + anillo (borde de la cara → boca) + superficie de la rosca.
  const armar=(Lx,lazo,sup,afuera,cavidad)=>{
    const tris=[],col=[];let mc=0;{const cuenta=new Map();for(let f=0;f<Lx.n;f++)if(Lx.cara[f])cuenta.set(Lx.mi[f],(cuenta.get(Lx.mi[f])||0)+1);mc=[...cuenta].sort((a,b)=>b[1]-a[1])[0]?.[0]??0}
    for(let f=0;f<Lx.n;f++)if(!Lx.cara[f]){tris.push(Lx.sopa.subarray(9*f,9*f+9));col.push(Lx.mi[f])}
    const poner=(a,b,c)=>{const n=b.clone().sub(a).cross(c.clone().sub(a));if(n.lengthSq()===0)return;if(n.dot(afuera)<0){const t=b;b=c;c=t}tris.push([a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z]);col.push(mc)};
    // anillo plano con earcut (borde exterior y la boca como agujero)
    const boca=sup.pts.slice(0,sup.nT),todos=[...lazo,...boca],flat=[];for(const v of todos){const d=v.clone().sub(C);flat.push(d.dot(e1),d.dot(e2))}
    const I=earcut(flat,[lazo.length]);for(let t=0;t<I.length;t+=3)poner(todos[I[t]],todos[I[t+1]],todos[I[t+2]]);
    // superficie: hacia fuera del eje en el tornillo; hacia el eje en el agujero
    for(const [a,b,c] of sup.tri){const A=sup.pts[a],B=sup.pts[b],Cc=sup.pts[c];if(cavidad)tris.push([A.x,A.y,A.z,Cc.x,Cc.y,Cc.z,B.x,B.y,B.z]);else tris.push([A.x,A.y,A.z,B.x,B.y,B.z,Cc.x,Cc.y,Cc.z]);col.push(mc)}
    const sopa=new Float32Array(tris.length*9);tris.forEach((t,i)=>sopa.set(t,9*i));return {sopa,col:Int16Array.from(col)}};
  let rH,rMa;
  try{rMa=armar(LMa,lazoMa,sM,dir,false);rH=armar(LH,lazoH,sH,dir.clone().negate(),true)}
  catch(err){console.error(err);return status('No se pudo agregar el encaje rosca: '+err.message)}
  save();(transform.detach(),gizmoTarget=null);
  for(const x of [m,mate])if(!antesEncastre.has(x))antesEncastre.set(x,{geo:x.geometry,enlaces:[]});
  const poner=(mesh,r)=>{const g=geometryFromSoup(r.sopa,r.col,mesh.matrixWorld.clone().invert());mesh.geometry=g;surfaceSelections.delete(mesh.uuid)};
  poner(macho,rMa);poner(hembra,rH);
  enlazarEncastre(m,mate,[]);
  clearSurfaceOverlays();dirty=true;refreshBeds();updateList();updateStats();
  setTimeout(()=>revisarPiezas([m,mate],'corte'),0);
  status(`Encaje rosca agregado: tornillo de Ø${D.toFixed(1)} mm, paso ${paso} mm y ${L.toFixed(1)} mm de largo en «${macho.name}»; agujero roscado en «${hembra.name}» (holgura ${holg.toFixed(2)} mm). Se enrosca hacia la derecha. «Deshacer» lo quita.`);
}
async function applyLooseAlignmentPins(pair,c,positionInfo){
  if(bedMode||explode||xray)return status('Regresa a la figura ensamblada para crear pasadores de alineación.');
  const {m,mate,info}=pair;
  const positive=info.side==='positive'?m:mate,negative=info.side==='negative'?m:mate;
  const {normal,centers}=positionInfo;
  const depthPerSide=c.depth/2;
  try{
    validateAlignmentPinSpec({...c,depthPerSide});
    verifyOperationInput(positive.geometry,'Primera mitad');
    verifyOperationInput(negative.geometry,'Segunda mitad');
    // La extensión axial es una comprobación previa; no demuestra espesor de pared local.
    for(const [piece,side] of [[positive,1],[negative,-1]]){
      piece.updateWorldMatrix(true,false);
      const attr=piece.geometry.getAttribute('position'),v=new THREE.Vector3();let maxDepth=0;
      const cutPoint=new THREE.Vector3().fromArray(info.point);
      for(let i=0;i<attr.count;i++){
        v.fromBufferAttribute(attr,i).applyMatrix4(piece.matrixWorld);
        maxDepth=Math.max(maxDepth,side*v.sub(cutPoint).dot(normal));
      }
      assertConnectorDepthFits({depth:depthPerSide,clearance:c.clearance,maxDepth});
    }
  }catch(e){clearPegMarkers();return status('Pasadores cancelados: '+e.message+' (se quitó la vista previa).')}
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),normal);
  const minWall=Number($('pegMinWall').value);
  if(!Number.isFinite(minWall)||minWall<0.6||minWall>10)return status('El espesor mínimo debe estar entre 0.6 y 10 mm.');
  let aGeo,bGeo,alignNormal=null,pinCenters=null;
  const pinSpecs=[];
  status('Calculando pasadores…');await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,20)));
  try{
    const socketDepth=depthPerSide+c.clearance+0.15,cc={...c,shape:'circular'};
    const PA=connectorShapesFor(info,m,positive,centers,cc,'female'),PB=connectorShapesFor(info,m,negative,centers,cc,'female');
    // Un alojamiento en cada mitad, frente a frente; el pasador suelto entra en los dos.
    const A=await aplicarEncastreExacto(worldSoup(positive),{plano:PA.plane,huellas:PA.shapes,profundidad:socketDepth,sentido:1,tipo:'hueco',muro:minWall,margen:minWall,restar:(c,p,f)=>restarAlojamiento(c,p,f,faceMaterials(positive.geometry)),fuenteNueva:mainFaceIndex(positive.geometry)});
    const B=await aplicarEncastreExacto(worldSoup(negative),{plano:PB.plane,huellas:PB.shapes,profundidad:socketDepth,sentido:-1,tipo:'hueco',muro:minWall,margen:minWall,restar:(c,p,f)=>restarAlojamiento(c,p,f,faceMaterials(negative.geometry)),fuenteNueva:mainFaceIndex(negative.geometry)});
    alignNormal=PA.normal.clone();pinCenters=PB.centers;
    aGeo=exactToGeometry(A,positive,faceMaterials(positive.geometry));
    bGeo=exactToGeometry(B,negative,faceMaterials(negative.geometry));
    requireClosedResult(aGeo,'Mitad A con alojamiento');requireClosedResult(bGeo,'Mitad B con alojamiento');
    for(const center of pinCenters)pinSpecs.push({center:center.clone()});
  }catch(e){aGeo?.dispose();bGeo?.dispose();console.error(e);clearPegMarkers();return status('Pasadores cancelados: '+e.message+' (se quitó la vista previa).')}
  // Aplicar todo como una sola acción reversible, solo después de validar ambos alojamientos.
  save();disablePegTouch();pegCustomOffsets=null;pegAutoInfo=null;clearPegMarkers();(transform.detach(),gizmoTarget=null);
  const replace=(old,geometry)=>{
    const replacement=new THREE.Mesh(geometry,Array.isArray(old.material)?old.material.map(x=>x.clone()):old.material.clone());replacement.name=old.name;
    replacement.position.copy(old.position);replacement.quaternion.copy(old.quaternion);replacement.scale.copy(old.scale);
    replacement.userData=structuredClone(old.userData);replacement.userData.bisturiCut.connectorMade=true;heredarEncastre(old,replacement);
    old.parent.add(replacement);old.removeFromParent();meshes[meshes.indexOf(old)]=replacement;
    basePositions.set(replacement.uuid,replacement.position.clone());originalMaterials.set(replacement.uuid,replacement.material);
    for(const bed of beds){const i=bed.items.indexOf(old.uuid);if(i!==-1){bed.items[i]=replacement.uuid;bed.placements[replacement.uuid]=bed.placements[old.uuid];delete bed.placements[old.uuid]}}
    return replacement;
  };
  const newPositive=replace(positive,aGeo),newNegative=replace(negative,bGeo);
  newPositive.userData.bisturiCut.mate=newNegative.uuid;newNegative.userData.bisturiCut.mate=newPositive.uuid;
  newPositive.userData.bisturiCut.connectorCount=centers.length;
  newNegative.userData.bisturiCut.connectorCount=centers.length;
  // Los pasadores independientes se crean en coordenadas de la raíz y quedan sin asignar a camas.
  root.updateWorldMatrix(true,false);
  const inverseRoot=root.matrixWorld.clone().invert();
  const n0=meshes.length;
  pinSpecs.forEach(({center},i)=>{
    const pin=prismaSuelto(connectorFootprint(center,alignNormal,{...c,shape:'circular'},0),alignNormal.toArray(),-c.depth/2,c.depth/2);
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(pin.pos,3));geometry.setIndex(new THREE.BufferAttribute(pin.tri,1));
    geometry.applyMatrix4(inverseRoot);geometry.computeVertexNormals();
    const piece=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0xf9c65f,roughness:.55}));
    piece.name=`Pasador alineación ${i+1}`;
    piece.userData.bisturiAlignmentPin={diameter:c.diameter,length:c.depth,clearance:c.clearance};
    root.add(piece);meshes.push(piece);basePositions.set(piece.uuid,piece.position.clone());originalMaterials.set(piece.uuid,piece.material);
  });
  enlazarEncastre(newPositive,newNegative,meshes.slice(n0));
  selected=newPositive;dirty=true;refreshBeds();updateList();updateStats();
  status(`${centers.length} pasador(es) desmontables (Ø${c.diameter.toFixed(2)} × ${c.depth.toFixed(1)} mm) y un alojamiento en cada mitad (Ø${(c.diameter+2*c.clearance).toFixed(2)} mm). Asigna los pasadores a una cama para imprimirlos.`);
}

$('cutOrientation').onchange=()=>{$('cutAngles').hidden=$('cutOrientation').value!=='inclinado';centrarPlano();refreshCutGuide()};
['cutPercent','cutAngleX','cutAngleZ'].forEach(id=>$(id).addEventListener('input',refreshCutGuide));
$('resetView').onclick=fit;$('undoBtn').onclick=undoStep;$('redoBtn').onclick=redoStep;document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redoStep():undoStep()}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redoStep()}});
// La comprobación es topológica: no analiza espesor de pared, autointersecciones ni tolerancias.
let meshQualityLast=[];
// Tolerancia del revisor relativa al tamaño: en modelos pequeños una tolerancia fija de 1e-6 juntaba vértices distintos y marcaba bordes abiertos falsos.
function tolRevisor(g){if(!g.boundingBox)g.computeBoundingBox();const d=g.boundingBox.getSize(new THREE.Vector3()).length()||1;return Math.min(1e-6,d*1e-7)}
function runMeshQuality(){
  const host=$('qualityResults');host.replaceChildren();meshQualityLast=[];
  if(!meshes.length){host.textContent='No hay mallas para revisar.';return}
  for(const mesh of meshes){
    const data=analyzeMeshGeometry(mesh.geometry,{tolerance:tolRevisor(mesh.geometry),maxTriangles:4000000,degenerateEdges:true});meshQualityLast.push({mesh:mesh.name,result:data});
    const div=document.createElement('div');div.className='quality-item';
    const label=document.createElement('strong');label.textContent=(data.ok?'✓ ':'⚠ ')+mesh.name;
    const detail=document.createElement('span');
    detail.textContent=data.level==='unknown'?data.reason:`${data.triangles} triángulos · Bordes abiertos: ${data.boundary??'—'} · Aristas no manifold: ${data.nonManifold??'—'} · Orientación inconsistente: ${data.winding??'—'} · Triángulos degenerados: ${data.degenerate??'—'} · Datos inválidos: ${data.invalid??'—'}`;
    div.append(label,detail);host.appendChild(div);
  }
  const issues=meshQualityLast.filter(x=>!x.result.ok).length;
  status(issues?`Revisión preliminar: ${issues} malla(s) requieren atención o no pudieron analizarse. No garantiza imprimibilidad.`:'Sin errores topológicos detectados. Aún falta comprobar espesor, autointersecciones y resultado en laminador.');
}
$('qualityCheckBtn').onclick=runMeshQuality;
// Revisión al importar y después de cada corte. Lo que no se puede usar se rechaza; si hay
// errores reparables aparece una ventana con «Reparar malla».
// El análisis se guarda por geometría: si la pieza no cambió, la siguiente revisión no lo repite.
const analisisCache=new WeakMap();
function problemasDe(mesh){
  if(analisisCache.has(mesh.geometry))return analisisCache.get(mesh.geometry);
  const q=analyzeMeshGeometry(mesh.geometry,{tolerance:1e-6,maxTriangles:4000000,degenerateEdges:true});
  const r=q.level==='unknown'?null:{q,n:q.boundary+q.nonManifold+q.winding};
  analisisCache.set(mesh.geometry,r);return r;
}
// Al subir un modelo: muestra su tamaño (X × Y × Z) y pide la altura deseada; todo se escala en proporción.
// Devuelve el factor de escala (1 = dejarlo como está). Se supone que el archivo viene en milímetros.
let escalaUltima=1;
function preguntarTamano(object,nombre){
  object.updateMatrixWorld(true);const caja=new THREE.Box3().setFromObject(object);if(caja.isEmpty())return Promise.resolve(1);
  const t=caja.getSize(new THREE.Vector3());if(!(t.y>0))return Promise.resolve(1);
  const enCm=unidadMedida()==='cm',u=enCm?'cm':'mm',f=v=>(enCm?v/10:v).toLocaleString('es',{maximumFractionDigits:enCm?2:1});
  return new Promise(resolve=>{
    let listo=false;const fin=(k,fondo)=>{if(listo)return;listo=true;fondo.remove();resolve(k)};
    let campo,info;
    const leer=()=>{if(campo.value===campo.dataset.inicial)return 1;const v=Number(String(campo.value).replace(',','.'));return v>0&&Number.isFinite(v)?(enCm?v*10:v)/t.y:null};
    const aplicar=(b,{fondo})=>{const k=leer();if(!k){campo.focus();info.textContent=`Escribe una altura válida en ${enCm?'centímetros':'milímetros'}.`;return}fin(k,fondo);status(`Altura ajustada a ${campo.value} ${u}: ${f(t.x*k)} × ${f(t.z*k)} × ${f(t.y*k)} ${u} (ancho × fondo × alto).`)};
    const fondo=ventana({titulo:'¿De qué tamaño lo quieres?',texto:[`«${nombre}» mide ${f(t.x)} × ${f(t.z)} × ${f(t.y)} ${u} (ancho × fondo × alto).`,'Escribe la altura que quieres; el ancho y el fondo cambian en proporción.'],
      botones:[{texto:'Aplicar',accion:aplicar},{texto:'Dejar como está',secundario:true,accion:(b,{fondo})=>fin(1,fondo)}]});
    const p=fondo.querySelector('.ventana-texto'),fila=document.createElement('label');fila.className='ventana-tam';
    fila.append(`Altura (${u}) `);campo=document.createElement('input');campo.type='number';campo.min='0.1';campo.step=enCm?'0.1':'1';campo.inputMode='decimal';const inicial=String(Number((enCm?t.y/10:t.y).toPrecision(4)));campo.value=inicial;campo.dataset.inicial=inicial;fila.append(campo);
    info=document.createElement('p');info.className='ventana-tam-info';
    const mostrar=()=>{const k=leer();info.textContent=k===1?(t.y<10?'Es muy pequeño: quizá el archivo está en metros o centímetros. Escribe la altura real que quieres.':''):k?`Quedará en ${f(t.x*k)} × ${f(t.z*k)} × ${f(t.y*k)} ${u} (${Math.round(k*100)}\u00a0%).`:''};
    campo.oninput=mostrar;campo.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();aplicar(null,{fondo})}else if(e.key==='Escape'){e.preventDefault();fin(1,fondo)}};
    p.append(fila,info);mostrar();setTimeout(()=>{campo.focus();campo.select()},30);
  });
}
function ventana({titulo,texto,botones}){
  document.querySelector('.ventana-fondo')?.remove();
  const fondo=document.createElement('div');fondo.className='ventana-fondo';
  const v=document.createElement('div');v.className='ventana';v.setAttribute('role','dialog');v.setAttribute('aria-modal','true');
  const h=document.createElement('h2');h.textContent=titulo;const p=document.createElement('div');p.className='ventana-texto';
  if(Array.isArray(texto))for(const t of texto){const l=document.createElement('p');l.textContent=t;p.append(l)}else p.textContent=texto;
  const fila=document.createElement('div');fila.className='ventana-botones';
  for(const b of botones){const el=document.createElement('button');el.type='button';el.textContent=b.texto;if(b.secundario)el.className='secondary';el.onclick=()=>b.accion(el,{fondo,p,fila});fila.append(el)}
  v.append(h,p,fila);fondo.append(v);(document.fullscreenElement||document.body).append(fondo);fila.querySelector('button')?.focus();
  return fondo;
}
// La reparación no puede cambiar la forma: el tamaño debe ser el mismo y no se puede rehacer más que una parte mínima.
// (No se compara con el volumen de la pieza rota: si le falta la base, ese volumen no vale como referencia.)
function cambiaForma(antes,r){
  if(!antes.boundingBox)antes.computeBoundingBox();const a=antes.boundingBox,b=r.geometry.boundingBox,d=a.min.distanceTo(a.max)||1,I=r.informe;
  if(Math.max(a.min.distanceTo(b.min),a.max.distanceTo(b.max))>d*.01)return 'cambiaba su tamaño';
  if(I.rehechas+I.migas>Math.max(200,I.triangulosAntes*.05))return 'tenía que rehacer demasiada superficie';
  return '';
}
function revisarPiezas(lista,origen){
  if(enVistaPrevia)return false;
  const malas=[];
  for(const m of lista){if(!meshes.includes(m))continue;let r;try{r=problemasDe(m)}catch(e){r=null}if(r&&r.n)malas.push({m,...r})}
  if(!malas.length)return false;
  const textoDe=({m,q})=>`${m.name}: ${q.boundary} borde(s) abierto(s), ${q.nonManifold} arista(s) compartida(s) por más de dos caras, ${q.winding} cara(s) con orientación invertida.`;
  ventana({titulo:origen==='corte'?'El corte dejó errores en la malla':'Se encontraron errores en la malla',
    texto:[...malas.map(textoDe),'Puedes repararlos ahora. Si no, la pieza se puede usar igual y el laminador suele corregirlos.'],
    botones:[
      {texto:'Reparar malla',accion:async(btn,{fondo,p,fila})=>{
        // La reparación corre en un trabajador: la pantalla sigue viva y «Cancelar» la corta en el acto.
        const parar={};let cancelada=false;const alto=document.createElement('button');alto.type='button';alto.className='secondary';alto.textContent='Cancelar';alto.onclick=()=>{cancelada=true;alto.disabled=true;parar.fn?.()};
        fila.replaceChildren(alto);alto.focus();
        let guardado=false;const lineas=[];espera(true,'Reparando la malla…');await pintarEspera();
        try{
        for(const it of malas){
          if(cancelada)break;
          if(!meshes.includes(it.m))continue;
          const origen=it.m.geometry;
          try{
            const r=await repararGeometria(THREE,origen,{cancelar:parar,progreso:t=>{p.textContent=`${it.m.name}: ${t}`}}),despues=r.despues,nd=despues.boundary+despues.nonManifold+despues.winding;
            if(!meshes.includes(it.m)||it.m.geometry!==origen){r.geometry.dispose();continue}
            const raro=cambiaForma(origen,r);
            if(raro){r.geometry.dispose();lineas.push(`${it.m.name}: no se reparó, porque la reparación ${raro}. La pieza queda como estaba.`);continue}
            if(nd<it.n){if(!guardado){save();guardado=true}it.m.geometry=r.geometry;if(despues.level!=='unknown')analisisCache.set(r.geometry,{q:despues,n:nd});surfaceSelections.delete(it.m.uuid);lineas.push(`${it.m.name}: ${it.n} problema(s) → ${nd}.`+(despues.nonManifold?` Quedan ${despues.nonManifold} arista(s) compartida(s); el laminador suele resolverlas.`:''))}
            else{r.geometry.dispose();lineas.push(`${it.m.name}: no se pudo mejorar (${it.n} problema(s)).`)}
          }catch(e){if(e.cancelada){cancelada=true;break}console.error(e);lineas.push(`${it.m.name}: no se pudo reparar (${e.message}).`)}
        }
        }finally{espera(false)}
        if(cancelada)lineas.push(guardado?'Reparación cancelada. Las demás piezas quedan como estaban.':'Reparación cancelada. Nada ha cambiado.');
        if(guardado){clearSurfaceOverlays();scheduleAcceleration?.();updateStats();dirty=true}
        p.replaceChildren(...lineas.map(t=>{const l=document.createElement('p');l.textContent=t;return l}));
        fila.replaceChildren();const ok=document.createElement('button');ok.type='button';ok.textContent='Cerrar';ok.onclick=()=>fondo.remove();fila.append(ok);ok.focus();
        status(guardado?'Malla reparada. «Deshacer» la devuelve a como estaba.':cancelada?'Reparación cancelada.':'No se pudo mejorar la malla.');
      }},
      {texto:'Ahora no',secundario:true,accion:(btn,{fondo})=>fondo.remove()}
    ]});
  return true;
}
function diagnoseAfterImport(){
  // Se rechazan las mallas con las que no se puede trabajar: sin triángulos o con datos inválidos.
  const inservibles=[];
  for(const m of [...meshes]){
    let q;try{q=analyzeMeshGeometry(m.geometry,{tolerance:tolRevisor(m.geometry),maxTriangles:4000000,degenerateEdges:true})}catch(e){q={triangles:0,invalid:1}}
    if(!q.triangles||q.invalid||q.level==='error'){inservibles.push(m.name);m.removeFromParent();meshes.splice(meshes.indexOf(m),1)}
  }
  if(inservibles.length&&!meshes.length){
    const nombre=$('projectName').value;clear();
    ventana({titulo:'No se puede abrir el archivo',texto:`«${nombre}» no tiene triángulos válidos o está dañado, así que no se puede trabajar con él. Prueba a exportarlo de nuevo desde el programa donde se creó.`,botones:[{texto:'Cerrar',accion:(b,{fondo})=>fondo.remove()}]});
    status('Archivo rechazado: no tiene triángulos válidos.');return;
  }
  if(inservibles.length){updateList();updateStats();refreshBeds();}
  const hay=revisarPiezas(meshes,'importar');
  status((inservibles.length?`Se descartaron ${inservibles.length} malla(s) inservible(s). `:'')+(hay?'Importación completada: hay errores reparables en la malla.':`Importación completada: ${meshes.length} malla(s) sin errores.`));
}


let pendingRepair=null,repairOutline=null;
function cancelRepairPreview(){
  for(const o of repairOutline||[]){o.removeFromParent();o.geometry.dispose();o.material.dispose()}repairOutline=null;
  if(pendingRepair?.items)for(const it of pendingRepair.items)if(it.mesh.geometry!==it.geometry)it.geometry.dispose();
  pendingRepair=null;$('repairApplyBtn').disabled=true;
}
// Reparación automática: une vértices, quita triángulos degenerados y repetidos, cose grietas,
// orienta las caras y cierra agujeros. Sin pieza seleccionada, prepara todas las piezas visibles.
let repairBusy=false;const repairStop={};
async function previewRepair(){
  if(repairBusy)return;
  cancelRepairPreview();const panel=$('repairResults');
  const lista=selected&&meshes.includes(selected)?[selected]:meshes.filter(m=>m.visible);
  if(!lista.length){panel.textContent='Abre un modelo primero.';return}
  repairBusy=true;$('repairPreviewBtn').disabled=true;
  const propuestas=[],lineas=[];repairStop.fn=null;
  try{
    for(const [i,m] of lista.entries()){
      const antes=problemasDe(m)?.q||{level:'unknown'},origen=m.geometry;
      if(antes.level!=='unknown'&&!antes.boundary&&!antes.nonManifold&&!antes.winding&&!antes.degenerate&&!antes.invalid){lineas.push(`${m.name}: ya estaba bien.`);continue}
      const prefijo=lista.length>1?`Pieza ${i+1} de ${lista.length}: `:'';
      const r=await repararGeometria(THREE,origen,{cancelar:repairStop,progreso:t=>{panel.textContent=prefijo+t;status('Reparando: '+t)}}),despues=r.despues;
      const raro=cambiaForma(origen,r);if(raro){r.geometry.dispose();lineas.push(`${m.name}: no se reparó, porque la reparación ${raro}.`);continue}
      const fallos=q=>q.level==='unknown'?null:q.boundary+q.nonManifold+q.winding;
      const fa=fallos(antes),fd=fallos(despues);
      if(fa===0&&!r.informe.repetidos&&!r.informe.degenerados){r.geometry.dispose();lineas.push(`${m.name}: ya estaba bien.`);continue}
      propuestas.push({mesh:m,source:origen,geometry:r.geometry});
      const I=r.informe,partes=[];
      if(I.agujeros)partes.push(`${I.agujeros} agujero(s) cerrado(s)`);
      if(I.grietas)partes.push(`${I.grietas} grieta(s) cosida(s)`);
      if(I.repetidos)partes.push(`${I.repetidos} triángulo(s) repetido(s) quitado(s)`);
      if(I.degenerados)partes.push(`${I.degenerados} triángulo(s) degenerado(s) quitado(s)`);
      if(antes.winding&&!despues.winding)partes.push('caras orientadas hacia fuera');
      lineas.push(`${m.name}: ${partes.join(', ')||'limpieza de la malla'}. Problemas: ${fa??'?'} → ${fd??'?'}.`+(I.sinCerrar?` ${I.sinCerrar} parte(s) no se pudieron cerrar.`:''));
      if(r.bordes.length){const o=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(r.bordes,3)),new THREE.LineBasicMaterial({color:0xffd76b,depthTest:false}));o.renderOrder=40;m.add(o);(repairOutline||(repairOutline=[])).push(o);}
    }
    if(!propuestas.length){panel.textContent=lineas.join(' ')+' No hace falta reparar nada.';status('Las piezas no necesitan reparación.');return}
    pendingRepair={items:propuestas};
    panel.textContent=lineas.join(' ')+' En amarillo, los bordes abiertos que tenía. Pulsa «Aplicar reparación» para guardarla.';
    $('repairApplyBtn').disabled=false;
    status('Reparación lista para aplicar. La pieza aún no ha cambiado.');
  }catch(err){for(const it of propuestas)it.geometry.dispose();cancelRepairPreview();if(err.cancelada){panel.textContent='Reparación cancelada. Nada ha cambiado.';status('Reparación cancelada.')}else{console.error(err);panel.textContent='No se pudo reparar: '+err.message;status('No se pudo reparar: '+err.message)}}
  finally{repairBusy=false;repairStop.fn=null;$('repairPreviewBtn').disabled=false;}
}
$('repairPreviewBtn').onclick=previewRepair;
$('repairCancelBtn').onclick=()=>{if(repairBusy){repairStop.fn?.();return}cancelRepairPreview();$('repairResults').textContent='Vista previa cancelada.'};
$('repairApplyBtn').onclick=()=>{
  if(!pendingRepair?.items?.length)return;
  if(pendingRepair.items.some(it=>it.mesh.geometry!==it.source||!meshes.includes(it.mesh)))return status('La pieza cambió: vuelve a pulsar «Reparar malla».');
  const items=pendingRepair.items;
  for(const o of repairOutline||[]){o.removeFromParent();o.geometry.dispose();o.material.dispose()}repairOutline=null;
  save();
  for(const it of items){it.mesh.geometry=it.geometry;surfaceSelections.delete(it.mesh.uuid);}
  pendingRepair=null;$('repairApplyBtn').disabled=true;clearSurfaceOverlays();scheduleAcceleration?.();
  updateStats();runMeshQuality();$('repairResults').textContent=`Reparación aplicada a ${items.length} pieza(s). «Deshacer» la deshace.`;
  status('Reparación aplicada. Revisa la pieza en tu laminador.');
};

$('export3mf').onclick=()=>exportar3MFColores().catch(e=>{console.error(e);status('No se pudo exportar el 3MF: '+e.message)});
$('exportZip').onclick=()=>exportarZip().catch(e=>{console.error(e);status('No se pudo preparar el ZIP: '+e.message)});
$('exportBtn').onclick=()=>{if(!selected)return status('Selecciona primero una malla.');try{const exporter=new STLExporter();selected.updateMatrixWorld(true);const data=exporter.parse(selected,{binary:true});validateExportedSTL(data,selected);download(convertSTLToSlicerZUp(data),(selected.name+'_'+colorPieza(selected)).replace(/[^\w-]/g,'_')+'.stl','model/stl');status('STL de la malla seleccionada descargado. Verifica la malla en tu laminador.')}catch(e){status('Error al exportar: '+e.message)}};
$('reportBtn').onclick=()=>{
  if(!modelLoaded)return status('No hay modelo.');
  try{
    if(meshQualityLast.length!==meshes.length)runMeshQuality();
    const report=buildGeneralReport({name:$('projectName').value,date:new Date().toISOString(),nozzle:$('nozzle').value,bed:beds.find(b=>b.id===activeBed),entries:meshQualityLast});
    download(report,'informe_general_bisturi3d.txt','text/plain;charset=utf-8');
    status('Informe general y diagnóstico de mallas descargados en un solo archivo.');
  }catch(e){status('No se pudo generar el informe: '+e.message)}
};
$('newBtn').onclick=()=>{if(dirty)$('warning').hidden=false;else{clear();status('Nuevo proyecto.')}};$('cancelNew').onclick=()=>$('warning').hidden=true;$('confirmNew').onclick=()=>{clear();$('warning').hidden=true;status('Nuevo proyecto.')} ;window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});

// Gestión de camas: exclusivamente en la memoria del navegador.
let beds=[{id:1,name:'Cama 1',x:256,y:256,z:256,items:[],placements:{}}],activeBed=1,nextBedId=2;
const getBed=()=>beds.find(b=>b.id===activeBed)||beds[0];
function resetBeds(){beds=[{id:1,name:'Cama 1',x:256,y:256,z:256,items:[],placements:{}}];activeBed=1;nextBedId=2;refreshBeds()}
// Se usa la MISMA transformación para la vista, el diagnóstico y el STL final.
function rectangleFor(b,m){
  const holder=makePlacedMesh(m,b.placements[m.uuid]||{x:0,y:0,rot:0});
  const box=new THREE.Box3().setFromObject(holder),size=box.getSize(new THREE.Vector3());
  return {x:box.min.x,y:box.min.z,w:size.x,h:size.z,z:size.y,name:m.name};
}
function placementFitsInBed(b,m,placement){
  if(!b||!m||!placement||![placement.x,placement.y,placement.rot].every(Number.isFinite))return {ok:false,reason:'posición inválida'};
  const holder=makePlacedMesh(m,placement);
  const box=new THREE.Box3().setFromObject(holder);
  return validateFullBedBounds(b,{minX:box.min.x,minY:box.min.z,minZ:box.min.y,maxX:box.max.x,maxY:box.max.z,maxZ:box.max.y});
}
function rotatedSize(m,deg=0){
  const holder=makePlacedMesh(m,{x:0,y:0,rot:deg});
  const size=new THREE.Box3().setFromObject(holder).getSize(new THREE.Vector3());
  return {x:size.x,y:size.z,z:size.y};
}
function validateExportedSTL(data,object){
  object.updateMatrixWorld(true);
  // Caja exacta de los vértices de las mallas (lo mismo que escribe el exportador): se ignoran las
  // líneas y marcas auxiliares y las cajas guardadas que pudieran estar desactualizadas.
  const box=new THREE.Box3(),pt=new THREE.Vector3();
  object.traverse(ch=>{if(!ch.isMesh||!ch.geometry?.getAttribute('position'))return;const p=ch.geometry.getAttribute('position');for(let i=0;i<p.count;i++)box.expandByPoint(pt.fromBufferAttribute(p,i).applyMatrix4(ch.matrixWorld));});
  if(box.isEmpty())throw Error('La geometría exportada está vacía.');
  const details=inspectBinarySTL(data,{min:box.min.toArray(),max:box.max.toArray()});
  // Auditoría de la geometría exportada tras posición, giro y escala.
  // Se excluyen objetos auxiliares que no son mallas imprimibles.
  const expectedMeshes=[];object.traverse(child=>{if(child.isMesh&&child.geometry?.getAttribute('position'))expectedMeshes.push(child)});
  let expectedTriangles=0;
  const accum={triangles:0,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity],mean:[0,0,0],meanSq:[0,0,0]};
  for(const child of expectedMeshes){
    const geom=child.geometry,pos=geom.getAttribute('position'),idx=geom.index;
    const triangles=(idx?idx.count:pos.count)/3;
    if(!Number.isInteger(triangles)||triangles<=0)throw Error('Malla con triángulos incompletos.');
    expectedTriangles+=triangles;
    // Previene sobrecarga en móviles: el control topológico ya tiene un límite de 250000 triángulos.
    if(expectedTriangles>250000)break;
    child.updateWorldMatrix(true,false);
    const coords=new Float64Array(pos.count*3);
    for(let k=0;k<pos.count;k++){coords[k*3]=pos.getX(k);coords[k*3+1]=pos.getY(k);coords[k*3+2]=pos.getZ(k)}
    const indices=idx?Array.from({length:idx.count},(_,k)=>idx.getX(k)):null;
    const point=new THREE.Vector3();
    const stats=inspectExpectedVertexMoments(coords,indices,(x,y,z)=>{point.set(x,y,z).applyMatrix4(child.matrixWorld);return [point.x,point.y,point.z]});
    const n=stats.triangles*3;accum.triangles+=stats.triangles;
    for(let a=0;a<3;a++){
      accum.min[a]=Math.min(accum.min[a],stats.min[a]);accum.max[a]=Math.max(accum.max[a],stats.max[a]);
      accum.mean[a]+=stats.mean[a]*n;accum.meanSq[a]+=stats.meanSq[a]*n;
    }
  }
  if(expectedTriangles<=250000){
    const n=accum.triangles*3;
    for(let a=0;a<3;a++){accum.mean[a]/=n;accum.meanSq[a]/=n}
    assertSTLTransformIntegrity(accum,data);
  }
  const topo=inspectBinarySTLTopology(data);
  if(!topo.ok){
    const reason=topo.unverified?'supera el límite de comprobación topológica':
      `presenta ${topo.boundary} aristas abiertas, ${topo.nonManifold} no manifold, ${topo.winding} orientaciones inconsistentes y ${topo.degenerate} triángulos degenerados`;
    // No se bloquea la descarga: el laminador corrige estos defectos casi siempre. Se avisa.
    if(!topo.unverified&&topo.boundary+topo.nonManifold+topo.winding)avisoExport=`Atención: «${object.name||'la pieza'}» tiene ${topo.boundary} arista(s) abierta(s), ${topo.nonManifold} no manifold y ${topo.winding} con orientación invertida. Puedes repararla con «Reparar malla» en la ventana que aparece, o revisarla en el laminador.`;setTimeout(()=>revisarPiezas(meshes.filter(m=>m.visible),'importar'),0);
  }
  return {...details,topology:topo};
}
function overlapping(a,b){return a.x<b.x+b.w-.01&&a.x+a.w>b.x+.01&&a.y<b.y+b.h-.01&&a.y+a.h>b.y+.01}
function projectedBedFootprint(b,m){
  const holder=makePlacedMesh(m,b.placements[m.uuid]||{x:0,y:0,rot:0});
  holder.updateMatrixWorld(true);
  const positions=m.geometry?.getAttribute('position');
  // No se muestrean vértices: si no se puede examinar toda la malla,
  // se conserva la advertencia conservadora de las cajas envolventes.
  if(!positions||positions.count<3||positions.count>150000)return null;
  const copy=holder.children[0],pt=new THREE.Vector3(),points=[];
  for(let i=0;i<positions.count;i++){
    pt.fromBufferAttribute(positions,i).applyMatrix4(copy.matrixWorld);
    if(!Number.isFinite(pt.x)||!Number.isFinite(pt.z))return null;
    points.push({x:pt.x,y:pt.z});
  }
  return convexHull(points);
}
function bedOverlapStatus(b,one,two){
  const r1=rectangleFor(b,one),r2=rectangleFor(b,two);
  if(!overlapping(r1,r2))return 'separadas';
  const first=projectedBedFootprint(b,one),second=projectedBedFootprint(b,two);
  const result=convexFootprintsOverlap(first,second);
  return result===false?'separadas':result===true?'posible':'sin-verificar';
}
// Mismo margen que la distribución automática. No garantiza separación física 3D.
const BED_MIN_CLEARANCE_MM=3;
function getProblems(b){
  const assigned=b.items.map(id=>meshes.find(m=>m.uuid===id)).filter(Boolean);
  const rects=assigned.map(m=>rectangleFor(b,m)),problems=[];
  rects.forEach(r=>{if(r.w>b.x||r.h>b.y||r.z>b.z||r.x<0||r.y<0||r.x+r.w>b.x+.01||r.y+r.h>b.y+.01)problems.push(`${r.name}: excede la cama o está fuera del área`)});
  // Cachear siluetas: evitar reconstruirlas varias veces en cada repintado.
  const footprints=assigned.map(m=>projectedBedFootprint(b,m));
  for(let i=0;i<assigned.length;i++)for(let j=i+1;j<assigned.length;j++){
    const one=footprints[i],two=footprints[j];
    const exact=convexFootprintsDistance(one,two);
    const fallback=exact===null?rectangleFootprintDistance(rects[i],rects[j]):null;
    const distance=exact??fallback;
    const names=`${rects[i].name} y ${rects[j].name}`;
    if(distance===null){problems.push(`${names}: separación sin verificar`);continue}
    if(distance<=.01){
      problems.push(`${names}: ${exact===null?'cajas en contacto o superpuestas; siluetas sin verificar':'siluetas en contacto o superpuestas (posible interferencia)'}`);
    }else if(distance<BED_MIN_CLEARANCE_MM-.001){
      problems.push(`${names}: separación estimada ${distance.toFixed(2)} mm, menor que ${BED_MIN_CLEARANCE_MM} mm${exact===null?' (aproximación por cajas)':''}`);
    }
  }
  return problems;
}
function refreshBeds(){try{const b=getBed();if(b)rehacerMesa(b.x,b.y)}catch{}if(bedMode)updateBedStage();syncPlacementFields();const sel=$('bedSelect');sel.replaceChildren();beds.forEach(b=>{const o=document.createElement('option');o.value=b.id;o.textContent=`${b.name} · ${b.x}×${b.y}×${b.z} mm`;sel.append(o)});sel.value=String(activeBed);drawBed();const b=getBed();$('bedPieces').textContent=`Piezas asignadas: ${b.items.length} · ${b.items.map(id=>meshes.find(m=>m.uuid===id)?.name||'').join(', ')||'ninguna'}`}
function drawBed(){const c=$('bedCanvas'),ctx=c.getContext('2d'),b=getBed();if(!ctx||!b)return;const w=c.width,h=c.height;ctx.clearRect(0,0,w,h);ctx.fillStyle='#0e2035';ctx.fillRect(0,0,w,h);const pad=25,scale=Math.min((w-pad*2)/b.x,(h-pad*2)/b.y),ox=(w-b.x*scale)/2,oy=(h-b.y*scale)/2;
ctx.fillStyle='#16374f';ctx.fillRect(ox,oy,b.x*scale,b.y*scale);ctx.strokeStyle='#58cfff';ctx.lineWidth=2;ctx.strokeRect(ox,oy,b.x*scale,b.y*scale);ctx.strokeStyle='#31546b';ctx.lineWidth=.65;
for(let x=0;x<=b.x;x+=Math.max(10,Math.round(b.x/10/10)*10||10)){ctx.beginPath();ctx.moveTo(ox+x*scale,oy);ctx.lineTo(ox+x*scale,oy+b.y*scale);ctx.stroke()}
for(let y=0;y<=b.y;y+=Math.max(10,Math.round(b.y/10/10)*10||10)){ctx.beginPath();ctx.moveTo(ox,oy+y*scale);ctx.lineTo(ox+b.x*scale,oy+y*scale);ctx.stroke()}
const rects=b.items.map(id=>meshes.find(m=>m.uuid===id)).filter(Boolean).map(m=>({m,r:rectangleFor(b,m)}));rects.forEach(({m,r},i)=>{const invalid=r.x<0||r.y<0||r.x+r.w>b.x+.01||r.y+r.h>b.y+.01||r.z>b.z||rects.some(o=>o.m!==m&&bedOverlapStatus(b,m,o.m)!=='separadas');ctx.fillStyle=invalid?'#a54d66':m===selected?'#36c7c0':['#377bbc','#7357af','#2b9c79','#bd8450'][i%4];ctx.fillRect(ox+r.x*scale,oy+r.y*scale,Math.max(r.w*scale,2),Math.max(r.h*scale,2));ctx.strokeStyle='#d8f3ff';ctx.lineWidth=1;ctx.strokeRect(ox+r.x*scale,oy+r.y*scale,r.w*scale,r.h*scale);ctx.font='10px sans-serif';ctx.fillStyle='#fff';ctx.fillText(m.name.slice(0,15),ox+r.x*scale+3,oy+r.y*scale+12)});
ctx.font='11px sans-serif';ctx.fillStyle='#a8c8e4';ctx.fillText(`X ${b.x} mm`,ox,Math.min(h-3,oy+b.y*scale+15));ctx.save();ctx.translate(Math.max(10,ox-9),oy+Math.min(75,b.y*scale/2));ctx.rotate(-Math.PI/2);ctx.fillText(`Y ${b.y} mm`,0,0);ctx.restore();const probs=getProblems(b);const out=$('bedChecks');out.replaceChildren();const header=document.createElement('div');header.className=probs.length?'bed-warning':'bed-ok';header.textContent=probs.length?`⚠ ${probs.length} advertencia(s) preventivas`:'✓ Sin interferencias de siluetas detectadas (verificación 3D pendiente)';out.append(header);probs.forEach(p=>{const d=document.createElement('div');d.textContent='• '+p;out.append(d)});
}
function layoutBed(){
  const b=getBed();if(!b.items.length)return status('No hay piezas asignadas a esta cama.');
  const items=[];
  for(const id of b.items){
    const m=meshes.find(m=>m.uuid===id);
    if(!m)return status('Distribución cancelada: falta una pieza asignada.');
    const rot=Number(b.placements[id]?.rot??0),size=rotatedSize(m,rot);
    items.push({id,name:m.name,width:size.x,depth:size.y,height:size.z,rot});
  }
  const plan=planAutomaticBedLayout(b,items,{margin:3});
  if(!plan.ok)return status('No se modificó la cama: '+plan.reason);
  // La validación usa exactamente el mismo método que la edición y exportación.
  for(const id of b.items){
    const mesh=meshes.find(m=>m.uuid===id);
    const result=placementFitsInBed(b,mesh,plan.placements[id]);
    if(!result.ok)return status(`No se modificó la cama: ${mesh.name}: ${result.reason}`);
  }
  save();b.placements={...b.placements,...plan.placements};dirty=true;
  drawBed();if(bedMode)updateBedStage();syncPlacementFields();
  status(getProblems(b).length?'Distribución calculada, pero se detectaron advertencias: revisa la cama.':'Distribución automática aplicada sin salirse de la cama ni superponer cajas envolventes.');
}
$('bedSelect').onchange=e=>{const target=Number(e.target.value);if(!beds.some(b=>b.id===target))return;activeBed=target;if(bedMode)enterBed(false);else refreshBeds()};
$('addBed').onclick=()=>{$('bedForm').hidden=!$('bedForm').hidden;$('bedName').value='Cama '+nextBedId};
$('saveBed').onclick=()=>{const name=$('bedName').value.trim(),x=Number($('bedX').value),y=Number($('bedY').value),z=Number($('bedZ').value);if(!name||![x,y,z].every(n=>Number.isFinite(n)&&n>0&&n<=5000))return status('Introduce un nombre y dimensiones válidas entre 1 y 5000 mm.');save();const id=nextBedId++;beds.push({id,name,x,y,z,items:[],placements:{}});activeBed=id;dirty=true;$('bedForm').hidden=true;refreshBeds();status(`Cama creada: ${name}`)};
$('deleteBed').onclick=()=>{if(beds.length===1)return status('Debe conservarse al menos una cama.');const b=getBed();if(b.items.length&&!confirm(`¿Eliminar ${b.name}? Sus ${b.items.length} pieza(s) quedarán sin cama asignada.`))return;save();beds=beds.filter(v=>v!==b);activeBed=beds[0].id;dirty=true;updateList();refreshBeds();status('Cama eliminada. Las mallas siguen presentes en el proyecto.')};
$('assignBed').onclick=()=>{
  if(!selected)return status('Selecciona primero una pieza en el visor o lista.');
  const b=getBed(),id=selected.uuid;
  const proposed=[...new Set([...b.items,id])].map(pid=>{
    const m=meshes.find(mesh=>mesh.uuid===pid),rot=Number((pid===id?beds.find(bed=>bed.items.includes(id))?.placements[id]?.rot:b.placements[pid]?.rot)??0);
    if(!m)return null;const s=rotatedSize(m,rot);return {id:pid,name:m.name,width:s.x,depth:s.y,height:s.z,rot};
  });
  if(proposed.some(p=>!p))return status('No se puede asignar: falta una pieza.');
  const plan=planAutomaticBedLayout(b,proposed,{margin:3});
  if(!plan.ok)return status('No se pudo asignar la pieza: '+plan.reason);
  for(const p of proposed){const m=meshes.find(m=>m.uuid===p.id),r=placementFitsInBed(b,m,plan.placements[p.id]);if(!r.ok)return status('Asignación cancelada: '+r.reason);}
  save();beds.forEach(v=>{v.items=v.items.filter(pid=>pid!==id);delete v.placements[id]});
  b.items=[...new Set([...b.items,id])];b.placements={...b.placements,...plan.placements};dirty=true;
  updateList();refreshBeds();status(`«${selected.name}» enviada y distribuida en ${b.name}.`);
};
$('autoLayout').onclick=layoutBed;
$('exportBed').onclick=()=>{
  const b=getBed();if(!b.items.length)return status('Esta cama no tiene piezas.');
  const warnings=getProblems(b);
  if(warnings.length&&!confirm(`La cama tiene ${warnings.length} advertencia(s) aproximadas. ¿Exportar de todos modos?`))return;
  // Preparar TODOS los STL antes de descargar ninguno, evitando una cama incompleta.
  const exporter=new STLExporter(),files=[],before=[],after=[];
  try{
    for(const id of b.items){
      const m=meshes.find(v=>v.uuid===id);
      if(!m)throw Error('La cama contiene una referencia a una pieza inexistente: '+id);
      const placed=makePlacedMesh(m,b.placements[id]||{x:0,y:0,rot:0});
      const data=exporter.parse(placed,{binary:true});validateExportedSTL(data,placed);
      before.push({id,footprint:projectedBedFootprint(b,m)});
      after.push({id,footprint:projectedSTLFootprint(data)});
      files.push({data:convertSTLToSlicerZUp(data,{bedDepth:b.y}),name:`${b.name}_${String(files.length+1).padStart(2,'0')}_${m.name}_${colorPieza(m)}`.replace(/[^a-zA-Z0-9_-]/g,'_')+'.stl'});
    }
    const audit=inspectBedExportClearance(before,after);
    if(audit.unverified>0&&!confirm(`${audit.unverified} distancias no se pudieron verificar por límite de geometría. ¿Descargar de todos modos?`))return;
    guardarArchivos(files.map(f=>({blob:aBlob(f.data,'model/stl'),name:f.name})));
    status(`${files.length} STL preparados y descargados de ${b.name}. ${audit.compared} distancias verificadas. Comprueba las descargas múltiples en Safari.`);
  }catch(e){status('Exportación cancelada antes de descargar archivos: '+e.message)}
};
$('exportBedsReport').onclick=()=>{let lines=['BISTURÍ 3D — INFORME DE CAMAS','Proyecto: '+$('projectName').value,'Comprobación aproximada de cajas envolventes, no validación geométrica', ''];for(const b of beds){lines.push(`${b.name} (${b.x} x ${b.y} x ${b.z} mm)`);for(const id of b.items){const m=meshes.find(v=>v.uuid===id);if(!m)continue;const r=rectangleFor(b,m);lines.push(`  ${m.name}: ${r.w.toFixed(1)} x ${r.h.toFixed(1)} x ${r.z.toFixed(1)} mm | Posición en cama X:${r.x.toFixed(1)} Y:${r.y.toFixed(1)} | Giro:${Number(b.placements[id]?.rot||0)}°`)}const warnings=getProblems(b);lines.push(...(warnings.length?warnings.map(x=>'  ADVERTENCIA: '+x):['  Sin solapamientos aproximados detectados']),'')}lines.push('AVISO: Se exportan STL de mallas existentes. La posición y rotación en cama se incluyen en los STL exportados desde la sección de camas. STL no conserva información de impresora, materiales ni cama como proyecto de laminador.');download(lines.join('\n'),'informe_camas_bisturi3d.txt','text/plain;charset=utf-8')};

// Vista tridimensional de camas: geometrías existentes sin segmentación ni reparación de mallas.
function makePlacedMesh(m,place={x:0,y:0,rot:0}){
  m.updateWorldMatrix(true,false);
  const holder=new THREE.Group(),copy=m.clone(false);
  copy.matrixAutoUpdate=false;copy.matrix.copy(m.matrixWorld);copy.matrixWorldNeedsUpdate=true;
  holder.add(copy);holder.rotation.y=(Number(place.rot)||0)*Math.PI/180;
  holder.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(holder);
  holder.position.set((Number(place.x)||0)-box.min.x,-box.min.y,(Number(place.y)||0)-box.min.z);
  holder.updateMatrixWorld(true);return holder;
}
function getBedLayout(){
  const layout=new Map();if(!allBedsView){const b=getBed();if(b)layout.set(b.id,{x:0,z:0});return layout}
  let x=0;const gap=45;for(const b of beds){layout.set(b.id,{x,z:0});x+=b.x+gap}return layout;
}
function updateBedStage(){
  bedStage.clear();stagePick.clear();bedPlates.clear();bedOffsets=getBedLayout();if(!bedMode)return;
  for(const b of (allBedsView?beds:[getBed()])){
    if(!b)continue;const off=bedOffsets.get(b.id),group=new THREE.Group();group.position.set(off.x,0,off.z);bedStage.add(group);
    const plate=new THREE.Mesh(new THREE.BoxGeometry(b.x,1.2,b.y),new THREE.MeshStandardMaterial({color:b.id===activeBed?0x235473:0x183951,transparent:true,opacity:.86,roughness:.8}));plate.position.set(b.x/2,-1,b.y/2);group.add(plate);bedPlates.set(plate,b);
    const edges=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(b.x,1.2,b.y)),new THREE.LineBasicMaterial({color:b.id===activeBed?0x8cecff:0x63a5c7}));edges.position.copy(plate.position);group.add(edges);
    const lines=new THREE.Group(),mat=new THREE.LineBasicMaterial({color:0x36617c,transparent:true,opacity:.65});const step=Math.max(10,Math.round(Math.max(b.x,b.y)/12/10)*10);
    for(let x=0;x<=b.x;x+=step)lines.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x,0,0),new THREE.Vector3(x,0,b.y)]),mat));
    for(let y=0;y<=b.y;y+=step)lines.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,y),new THREE.Vector3(b.x,0,y)]),mat));group.add(lines);
    const label=document.createElement('canvas');label.width=512;label.height=80;const ctx=label.getContext('2d');ctx.fillStyle='#d8f3ff';ctx.font='bold 34px sans-serif';ctx.textAlign='center';ctx.fillText(b.name.slice(0,28),256,48);const texture=new THREE.CanvasTexture(label);const textMesh=new THREE.Mesh(new THREE.PlaneGeometry(Math.min(b.x,210),32),new THREE.MeshBasicMaterial({map:texture,transparent:true,side:THREE.DoubleSide,depthWrite:false}));textMesh.rotation.x=-Math.PI/2;textMesh.position.set(b.x/2,.8,-24);group.add(textMesh);
    for(const id of b.items){const m=meshes.find(v=>v.uuid===id);if(!m)continue;const holder=makePlacedMesh(m,b.placements[id]);holder.traverse(obj=>{if(obj.isMesh){obj.material=obj.material?.clone?obj.material.clone():obj.material;stagePick.set(obj,{mesh:m,bed:b})}});group.add(holder)}
  }
  $('viewAllBeds').classList.toggle('active',allBedsView&&bedMode);$('showAllBedsPanel').classList.toggle('active',allBedsView&&bedMode);
}
// Encuadra el modelo en la vista (o la cama si se está viendo la cama).
function fit(){
  if(bedMode){fitBed();return;}
  root.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(root);
  if(box.isEmpty()){orbit.target.set(0,0,0);camera.position.set(160,130,180);camera.updateProjectionMatrix();orbit.update();return;}
  const center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()).length()||1,d=size*1.15;
  orbit.target.copy(center);camera.position.copy(center).addScaledVector(new THREE.Vector3(0,.7,1).normalize(),d*1.1);camera.near=Math.max(d/1000,.01);camera.far=d*50;camera.updateProjectionMatrix();orbit.update();
}
function fitBed(){
  if(!bedMode)return;const visible=allBedsView?beds:[getBed()];if(!visible.length)return;
  const offsets=getBedLayout();let minX=Infinity,maxX=-Infinity,maxZ=0,maxH=0;
  for(const b of visible){const o=offsets.get(b.id);minX=Math.min(minX,o.x);maxX=Math.max(maxX,o.x+b.x);maxZ=Math.max(maxZ,b.y);maxH=Math.max(maxH,b.z)}
  const center=new THREE.Vector3((minX+maxX)/2,0,maxZ/2);const size=Math.max(maxX-minX,maxZ,maxH);const d=size*1.7;
  orbit.target.copy(center);camera.position.copy(center).add(new THREE.Vector3(d*.56,d*.85,d*.75));camera.near=.01;camera.far=d*35;camera.updateProjectionMatrix();orbit.update();
}
function enterBed(showAll=false){if(!modelLoaded)return status('Importa un modelo primero.');aVistaLibre();bedMode=true;allBedsView=showAll;root.visible=false;grid.visible=false;bedStage.visible=true;(transform.detach(),gizmoTarget=null);$('viewBed3D').classList.add('active');$('viewBed3D').textContent='Volver al modelo';updateBedStage();fitBed();status(showAll?'Vista general: todas las camas visibles. Selecciona o arrastra una pieza; verifica límites tras moverla.':'Cama 3D: arrastra una pieza para colocarla.')}
function leaveBed(){if(!bedMode)return;if(dragBed)restoreDragPlacement(beds,dragBed);bedMode=false;allBedsView=false;dragBed=null;orbit.enabled=true;bedStage.clear();bedStage.visible=false;root.visible=true;grid.visible=true;$('viewBed3D').classList.remove('active');$('viewBed3D').textContent='Ver cama 3D';$('viewAllBeds').classList.remove('active');$('showAllBedsPanel').classList.remove('active')}
function bedPointer(e){const r=renderer.domElement.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(pointer,camera);const out=new THREE.Vector3();return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),0),out)?{x:out.x,y:out.z}:null}
function syncPlacementFields(){const b=getBed();const p=b&&selected&&b.placements[selected.uuid];for(const [key,id] of [['x','placeX'],['y','placeY'],['rot','placeRot']]){$(id).disabled=!p;if(p)$(id).value=Number(p[key]||0).toFixed(key==='rot'?0:1)}}
$('viewBed3D').onclick=()=>{if(dragBed)return status('Termina el movimiento antes de cambiar la vista.');if(bedMode){leaveBed();fit();status('Vista del modelo restaurada.')}else enterBed(false)};
function showAll(){if(dragBed){status('Termina de mover la pieza antes de cambiar la vista.');return;}const before=captureBedPlacementState(beds);const next=bedViewTransition({bedMode,allBedsView,activeBed},bedMode?'toggleAll':'showAll');enterBed(next.allBedsView);if(captureBedPlacementState(beds)!==before)throw Error('Cambio de vista modificó una colocación de cama.');}
$('viewAllBeds').onclick=showAll;$('showAllBedsPanel').onclick=()=>{showAll();if(bedMode)document.querySelector('.workspace').scrollIntoView({behavior:'smooth',block:'start'})};
$('centerBedView').onclick=()=>{if(!bedMode)enterBed();else fitBed()};
$('applyPlace').onclick=()=>{const b=getBed(),p=selected&&b.placements[selected.uuid];if(!p)return status('Selecciona una pieza que pertenezca a la cama activa.');const x=Number($('placeX').value),y=Number($('placeY').value),rot=Number($('placeRot').value);if(![x,y,rot].every(Number.isFinite))return status('Valores de posición o giro no válidos.');const result=placementFitsInBed(b,selected,{x,y,rot});if(!result.ok)return status('No se aplicó el cambio: '+result.reason);save();Object.assign(p,{x,y,rot});dirty=true;drawBed();updateBedStage();status(getProblems(b).length?'Posición actualizada: revisa las advertencias.':'Posición y giro actualizados.');};
$('exportPlacedBed').onclick=()=>{
  const b=getBed();if(!b.items.length)return status('La cama no tiene piezas.');
  const warnings=getProblems(b);
  if(warnings.length&&!confirm(`Esta cama presenta ${warnings.length} advertencia(s) aproximadas de dimensiones o solapamiento. El STL podría ser inadecuado para imprimir. ¿Exportar de todos modos?`))return;
  try{
    const group=new THREE.Group(),exporter=new STLExporter(),individual=[];
    const used=new Set();
    for(const id of b.items){
      if(used.has(id))throw Error('La misma pieza aparece más de una vez en la cama.');
      used.add(id);
      const m=meshes.find(v=>v.uuid===id);
      if(!m)throw Error('La cama contiene una pieza inexistente: '+id);
      const placed=makePlacedMesh(m,b.placements[id]);
      placed.updateMatrixWorld(true);
      const partSTL=exporter.parse(placed,{binary:true});
      validateExportedSTL(partSTL,placed);
      individual.push({id,stl:convertSTLToSlicerZUp(partSTL,{bedDepth:b.y})});
      group.add(placed);
    }
    group.updateMatrixWorld(true);
    const raw=exporter.parse(group,{binary:true});
    validateExportedSTL(raw,group);
    const combined=convertSTLToSlicerZUp(raw,{bedDepth:b.y});
    const audit=assertCombinedBedSTLIntegrity(individual,combined);
    download(combined,b.name.replace(/[^a-zA-Z0-9_-]/g,'_')+'_colocada.stl','model/stl');
    status(`Cama exportada: ${audit.pieces} piezas y ${audit.triangles} triángulos verificados. Revisa la colocación en tu laminador.`);
  }catch(e){status('No se pudo exportar la cama conjunta: '+e.message)}
};

// Las mallas y el historial Deshacer/Rehacer solo existen durante esta sesión.
// Las piezas e informes se conservan únicamente si la persona los descarga.

refreshBeds();

$('mobileShowCutResult').onclick=()=>{if($('mobileShowCutResult').disabled)return;$('explodeBtn').click();};
// Modos de vista: «Objeto» (normal), «Rayos X» y «Malla» (vértices, aristas y caras).
let modoMalla=false;const mallaVis=new Map();
const matAristas=new THREE.LineBasicMaterial({color:0xbfe6ff,transparent:true,opacity:.55,depthWrite:false});
const matVertices=new THREE.PointsMaterial({color:0xffd166,size:3.5,sizeAttenuation:false,depthWrite:false});
function modoVista(){return modoMalla?'malla':xray?'rayos':'objeto'}
function setModoVista(m){
  if(!modelLoaded&&m!=='objeto')return status('Abre un modelo para cambiar la vista.');
  const quiereX=m==='rayos';if(xray!==quiereX){xray=quiereX;applyVisualState()}
  modoMalla=m==='malla';actualizarMalla();dirty=true;window.dispatchEvent(new CustomEvent('bisturi-modo-vista',{detail:m}));
  if(modoMalla){let t=0;for(const x of meshes)t+=(x.geometry.index?x.geometry.index.count:x.geometry.attributes.position.count)/3;
    status(t>600000?'Vista de malla: el modelo es muy grande, así que solo se dibujan las aristas marcadas además de los vértices.':'Vista de malla: se ven los vértices (amarillo), las aristas (celeste) y las caras.')}
  else status(m==='rayos'?'Vista Rayos X: las piezas se ven transparentes.':'Vista normal del objeto.');
}
// Las aristas de la malla se calculan por partes (unos milisegundos por cuadro) para que la app no se congele con modelos grandes.
function* generarAristas(geo,soloMarcadas){
  const pos=geo.getAttribute('position'),idx=geo.index,nt=(idx?idx.count:pos.count)/3,P=pos.array,st=pos.itemSize||3;
  const vi=i=>idx?idx.getX(i):i;
  // las STL repiten cada vértice por cara: se unen por posición
  geo.computeBoundingBox();const tam=geo.boundingBox.getSize(new THREE.Vector3()).length()||1,q=1e5/tam;
  const claves=new Map(),idV=new Int32Array(pos.count).fill(-1);let sig=0;
  const clave=v=>{if(idV[v]>=0)return idV[v];const o=v*st,k=Math.round(P[o]*q)+','+Math.round(P[o+1]*q)+','+Math.round(P[o+2]*q);let id=claves.get(k);if(id===undefined){id=sig++;claves.set(k,id)}idV[v]=id;return id};
  const N=soloMarcadas?new Float32Array(nt*3):null,cosLim=Math.cos(20*Math.PI/180),aristas=new Map(),salida=[];
  const A=new THREE.Vector3(),B=new THREE.Vector3(),C=new THREE.Vector3(),n=new THREE.Vector3();
  const empuja=(v1,v2)=>{const o1=v1*st,o2=v2*st;salida.push(P[o1],P[o1+1],P[o1+2],P[o2],P[o2+1],P[o2+2])};
  let t0=performance.now();const pausa=t=>(t&1023)===0&&performance.now()-t0>8;
  for(let t=0;t<nt;t++){
    const v0=vi(t*3),v1=vi(t*3+1),v2=vi(t*3+2),vs=[v0,v1,v2],k=[clave(v0),clave(v1),clave(v2)];
    if(N){A.fromBufferAttribute(pos,v0);B.fromBufferAttribute(pos,v1);C.fromBufferAttribute(pos,v2);n.subVectors(C,B).cross(A.sub(B)).normalize();N[t*3]=n.x;N[t*3+1]=n.y;N[t*3+2]=n.z}
    for(let e=0;e<3;e++){
      const a=k[e],b=k[(e+1)%3];if(a===b)continue;const ll=a<b?a*4294967296+b:b*4294967296+a,prev=aristas.get(ll);
      if(prev===undefined){aristas.set(ll,t+1);continue}
      if(prev===0)continue;aristas.set(ll,0);
      if(!N){empuja(vs[e],vs[(e+1)%3]);continue}
      const f=(prev-1)*3;if(N[f]*N[t*3]+N[f+1]*N[t*3+1]+N[f+2]*N[t*3+2]<=cosLim)empuja(vs[e],vs[(e+1)%3]);
    }
    if(pausa(t)){yield;t0=performance.now()}
  }
  // bordes abiertos: aristas con una sola cara
  const caras=new Set();for(const x of aristas.values())if(x)caras.add(x-1);
  for(const t of caras){const vs=[vi(t*3),vi(t*3+1),vi(t*3+2)];for(let e=0;e<3;e++){const a=idV[vs[e]],b=idV[vs[(e+1)%3]];if(a===b)continue;const ll=a<b?a*4294967296+b:b*4294967296+a;if(aristas.get(ll)===t+1){empuja(vs[e],vs[(e+1)%3]);aristas.set(ll,0)}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(salida,3));return g;
}
function actualizarMalla(){
  if(!modoMalla){if(mallaVis.size){for(const v of mallaVis.values()){scene.remove(v.lineas,v.puntos);v.lineas.geometry.dispose()}mallaVis.clear()}return}
  for(const [m,v] of mallaVis)if(!meshes.includes(m)){scene.remove(v.lineas,v.puntos);v.lineas.geometry.dispose();mallaVis.delete(m)}
  let total=0;for(const x of meshes)total+=(x.geometry.index?x.geometry.index.count:x.geometry.attributes.position.count)/3;
  const inicio=performance.now();
  for(const m of meshes){
    let v=mallaVis.get(m);
    if(!v||v.geo!==m.geometry){
      if(v){scene.remove(v.lineas,v.puntos);v.lineas.geometry.dispose()}
      const pg=new THREE.BufferGeometry();pg.setAttribute('position',m.geometry.getAttribute('position'));
      const lineas=new THREE.LineSegments(new THREE.BufferGeometry(),matAristas),puntos=new THREE.Points(pg,matVertices);
      for(const o of [lineas,puntos]){o.matrixAutoUpdate=false;o.raycast=()=>{};o.renderOrder=6;scene.add(o)}
      v={geo:m.geometry,lineas,puntos,gen:generarAristas(m.geometry,total>600000)};mallaVis.set(m,v);
    }
    // seguir calculando aristas pendientes, con un límite de tiempo por cuadro
    if(v.gen&&performance.now()-inicio<10){const r=v.gen.next();if(r.done){v.lineas.geometry.dispose();v.lineas.geometry=r.value;v.gen=null}window.bisturiRedibujar?.(200)}
    else if(v.gen)window.bisturiRedibujar?.(200);
    m.updateWorldMatrix(true,false);
    for(const o of [v.lineas,v.puntos]){o.matrix.copy(m.matrixWorld);o.matrixWorldNeedsUpdate=true;o.visible=m.visible&&!!m.parent&&m.parent.visible!==false}
  }
}
// Pieza seleccionada: tinte azul claro y contorno luminoso (distinto del ámbar de los pasadores,
// el verde de la detección y el naranja del bisturí).
const marca={tinte:null,brillo:null,mesh:null,geo:null};
{
  const tinte=new THREE.Mesh(undefined,new THREE.MeshBasicMaterial({color:0x8fd8ff,transparent:true,opacity:.26,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  const matB=new THREE.MeshBasicMaterial({color:0x6fe3ff,transparent:true,opacity:.75,side:THREE.BackSide,depthWrite:false});
  matB.onBeforeCompile=sh=>{sh.uniforms.grosor={value:1};matB.userData.sh=sh;sh.vertexShader='uniform float grosor;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed += normalize(normal) * grosor;')};
  const brillo=new THREE.Mesh(undefined,matB);
  for(const o of [tinte,brillo]){o.matrixAutoUpdate=false;o.visible=false;o.raycast=()=>{};o.renderOrder=4;scene.add(o)}
  marca.tinte=tinte;marca.brillo=brillo;
}
// En modelos grandes la pieza elegida no se dibuja tres veces (pieza + tinte + borde):
// se le da un brillo azul en su propio material, que no cuesta nada.
const brilloLigero=new Map();
function quitarBrilloLigero(){for(const [mat,em] of brilloLigero){mat.emissive?.copy(em.c);if(mat.emissive)mat.emissiveIntensity=em.i}brilloLigero.clear()}
function marcarSeleccion(){
  const m=selected&&meshes.includes(selected)&&selected.visible&&selected.parent?selected:null;
  const {tinte,brillo}=marca;
  const grande=m&&((m.geometry.index?m.geometry.index.count:m.geometry.attributes.position.count)/3)>300000;
  if(!grande&&brilloLigero.size)quitarBrilloLigero();
  if(grande){tinte.visible=brillo.visible=false;marca.mesh=null;
    const mats=Array.isArray(m.material)?m.material:[m.material];
    if(![...brilloLigero.keys()].every(x=>mats.includes(x))||brilloLigero.size!==mats.filter(x=>x.emissive).length){quitarBrilloLigero();
      for(const mat of mats)if(mat.emissive){brilloLigero.set(mat,{c:mat.emissive.clone(),i:mat.emissiveIntensity});mat.emissive.setHex(0x2a6fdb);mat.emissiveIntensity=.55}}
    return}
  if(!m){tinte.visible=brillo.visible=false;marca.mesh=null;return}
  if(marca.mesh!==m||marca.geo!==m.geometry){
    marca.mesh=m;marca.geo=m.geometry;tinte.geometry=m.geometry;brillo.geometry=m.geometry;
    if(!m.geometry.getAttribute('normal'))m.geometry.computeVertexNormals();
    m.geometry.computeBoundingBox();const d=m.geometry.boundingBox.getSize(new THREE.Vector3()).length();
    marca.grosor=Math.max(d*0.006,1e-4);
  }
  m.updateWorldMatrix(true,false);tinte.matrix.copy(m.matrixWorld);brillo.matrix.copy(m.matrixWorld);tinte.matrixWorldNeedsUpdate=brillo.matrixWorldNeedsUpdate=true;
  const sh=brillo.material.userData.sh;if(sh)sh.uniforms.grosor.value=marca.grosor;
  tinte.visible=brillo.visible=true;
}
function resize(){const w=viewport.clientWidth,h=viewport.clientHeight;if(w&&h){camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)}}new ResizeObserver(resize).observe(viewport);resize();// Dibujo bajo demanda: la vista solo se vuelve a dibujar cuando algo cambia (tocar, girar, cortar, cargar…).
// Quieta no gasta tarjeta gráfica ni batería; por seguridad se repinta una vez por segundo.
let actividadHasta=0,ultimoDibujo=0;
const avisarActividad=(ms=700)=>{actividadHasta=Math.max(actividadHasta,performance.now()+ms)};
window.bisturiRedibujar=avisarActividad;
for(const t of ['pointerdown','pointermove','pointerup','wheel','keydown','keyup','input','change'])window.addEventListener(t,()=>avisarActividad(),{capture:true,passive:true});
window.addEventListener('resize',()=>avisarActividad());
new MutationObserver(()=>avisarActividad(500)).observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});
orbit.addEventListener('change',()=>avisarActividad(300));transform.addEventListener('change',()=>avisarActividad(300));
let firmaRes=-1;
renderer.setAnimationLoop(t=>{const movio=orbit.update();if(!interactuando){let f=meshes.length;for(const m of meshes)f+=m.geometry.attributes.position.count;if(f!==firmaRes){firmaRes=f;ajustarResolucion()}}gizmoNav.actualizar();marcarSeleccion();cajaEscala.actualizar();actualizarMalla();if(gizmoTarget&&!transform.dragging){if(!meshes.includes(gizmoTarget)||!gizmoTarget.parent)(transform.detach(),gizmoTarget=null);else syncGizmoPivot();}
  const ahora=performance.now();
  if(!movio&&ahora>actividadHasta&&!gizmoNav.animando()&&ahora-ultimoDibujo<1000)return;
  ultimoDibujo=ahora;if(grupoCortesParciales.children.length)seguirMarcasCortes();renderer.render(scene,camera)});

// Interfaz de corte móvil: usa el mismo motor de corte del editor de escritorio.
(function setupMobileCutUI(){
  const byId=id=>document.getElementById(id);
  const sheet=byId('mobileCutSheet'),backdrop=byId('mobileCutBackdrop');
  if(!sheet||!backdrop)return;
  const open=()=>{
    document.dispatchEvent(new CustomEvent('bisturi:close-mobile-panels',{detail:{except:'cut'}}));
    byId('mobileCutOrientation').value=byId('cutOrientation').value;
    byId('mobileCutPercent').value=byId('cutPercent').value;
    byId('mobileCutValue').textContent=byId('cutPercent').value+'%';
    byId('mobileCutAngleX').value=byId('cutAngleX').value;
    byId('mobileCutAngleZ').value=byId('cutAngleZ').value;
    byId('mobileCutAngles').hidden=byId('mobileCutOrientation').value!=='inclinado';
    sheet.hidden=false;backdrop.hidden=false;byId('mobileCut').setAttribute('aria-expanded','true');document.body.classList.add('mobile-sheet-open');
    refreshCutGuide();
    byId('mobileCloseCut').focus();
  };
  const close=()=>{sheet.hidden=true;backdrop.hidden=true;byId('mobileCut').setAttribute('aria-expanded','false');document.body.classList.toggle('mobile-sheet-open',!byId('mobileSurfaceSheet').hidden);byId('mobileCut').focus()};
  byId('mobileCut').setAttribute('aria-expanded','false');
  document.addEventListener('bisturi:close-mobile-panels',e=>{if(e.detail?.except!=='cut'&&!sheet.hidden)close()});
  byId('mobileCut').addEventListener('click',open);
  [byId('mobileCloseCut'),byId('mobileCancelCut'),backdrop].forEach(el=>el.addEventListener('click',close));
  byId('mobileCutOrientation').addEventListener('change',()=>{byId('mobileCutAngles').hidden=byId('mobileCutOrientation').value!=='inclinado';centrarPlano();refreshCutGuide()});
  const syncMobilePlane=()=>{byId('cutOrientation').value=byId('mobileCutOrientation').value;byId('cutAngles').hidden=byId('cutOrientation').value!=='inclinado';byId('cutPercent').value=byId('mobileCutPercent').value;byId('cutAngleX').value=byId('mobileCutAngleX').value;byId('cutAngleZ').value=byId('mobileCutAngleZ').value;refreshCutGuide()};
  ['mobileCutOrientation','mobileCutPercent','mobileCutAngleX','mobileCutAngleZ'].forEach(id=>byId(id).addEventListener('input',syncMobilePlane));
  byId('mobilePreviewCut').addEventListener('click',()=>{syncMobilePlane();setGuide(!showCutGuide)});
  byId('mobileCutPercent').addEventListener('input',()=>{byId('mobileCutValue').textContent=byId('mobileCutPercent').value+'%'});
  byId('mobileConfirmCut').addEventListener('click',()=>{
    byId('cutOrientation').value=byId('mobileCutOrientation').value;
    byId('cutOrientation').dispatchEvent(new Event('change',{bubbles:true}));
    byId('cutPercent').value=byId('mobileCutPercent').value;
    byId('cutAngleX').value=byId('mobileCutAngleX').value;
    byId('cutAngleZ').value=byId('mobileCutAngleZ').value;
    close();byId('cutPlaneBtn').click();
  });
  byId('mobileSelect').addEventListener('click',()=>byId('selectTool').click());
  byId('mobileMove').addEventListener('click',()=>byId('moveTool').click());
  byId('mobilePieces').addEventListener('click',()=>{
    byId('pieces').scrollIntoView({behavior:'smooth',block:'center'});
  });
  document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!sheet.hidden){close();e.preventDefault()}else if(!$('mobileSurfaceSheet').hidden){$('mobileCloseSurface').click();e.preventDefault()}});
})();


// Corte curvo: confirmar únicamente resultados calculados para la misma malla.
const curvedPanel=setupCurvedPanel(THREE,{
 status,download,
 selection:mesh=>surfaceSelections.get(mesh.uuid),
 capture:()=>{
  cancelSurfaceWork();
  if(bedMode||explode||xray)throw Error('Regresa a la vista ensamblada, sin rayos X, para calcular el corte.');
  if(!selected||!meshes.includes(selected))throw Error('Selecciona la pieza que deseas cortar.');
  if(!selected.visible)throw Error('Muestra la pieza antes de cortarla.');
  if(surfacePreview)clearSurfacePreview();(transform.detach(),gizmoTarget=null);
  selected.updateWorldMatrix(true,false);
  return {source:selected,geometry:selected.geometry,parent:selected.parent,matrix:selected.matrixWorld.elements.slice(),revision:undo.length};
 },
 isCurrent:token=>{
  token.source.updateWorldMatrix(true,false);
  return meshes.includes(token.source)&&token.source.geometry===token.geometry&&token.source.parent===token.parent&&token.matrix.every((x,i)=>Math.abs(x-token.source.matrixWorld.elements[i])<1e-12)&&!bedMode&&!explode&&!xray;
 },
 commit:(token,geometries,result)=>{
  const source=token.source;save();(transform.detach(),gizmoTarget=null);clearSurfaceOverlays();
  const pieces=geometries.map((geometry,i)=>{
   const part=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:i?0xefb272:0x5ba8ec,roughness:.65,side:THREE.DoubleSide}));
   part.name=source.name+(result.report?.method==='exacto-v2f'?(i?' — resto':' — región'):' — curva '+(i?'B':'A'));part.position.copy(source.position);part.quaternion.copy(source.quaternion);part.scale.copy(source.scale);part.visible=source.visible;
   part.userData.bisturiCurved={surface:result.surface,report:result.report,side:i};
   source.parent.add(part);basePositions.set(part.uuid,part.position.clone());originalMaterials.set(part.uuid,part.material);return part;
  });
  meshes.splice(meshes.indexOf(source),1,...pieces);source.removeFromParent();
  for(const bed of beds){bed.items=bed.items.filter(id=>id!==source.uuid);delete bed.placements[source.uuid];}
  selected=pieces[0];dirty=true;cutPair=null;syncResultButtons();refreshBeds();updateList();updateStats();
 }
});

// Herramientas exactas del núcleo v2f: sustituyen la pieza seleccionada por las piezas calculadas.
const nucleoPanel=setupNucleoPanel(THREE,{
 status,
 bed:()=>getBed(),
 nozzle:()=>Number($('nozzle').value)||0.4,
 capture:()=>{
  cancelSurfaceWork();
  if(bedMode||explode||xray)throw Error('Regresa a la vista ensamblada, sin rayos X ni explosión.');
  if(!selected||!meshes.includes(selected))throw Error('Selecciona primero una pieza.');
  if(!selected.visible)throw Error('Muestra la pieza antes de modificarla.');
  if(selected.userData?.locked)throw Error('Desbloquea la pieza para modificarla.');
  if(surfacePreview)clearSurfacePreview();(transform.detach(),gizmoTarget=null);selected.updateWorldMatrix(true,false);
  return {source:selected,geometry:selected.geometry,parent:selected.parent,matrix:selected.matrixWorld.elements.slice()};
 },
 isCurrent:token=>{token.source.updateWorldMatrix(true,false);return meshes.includes(token.source)&&token.source.geometry===token.geometry&&token.source.parent===token.parent&&token.matrix.every((x,i)=>Math.abs(x-token.source.matrixWorld.elements[i])<1e-9)&&!bedMode&&!explode&&!xray;},
 commit:(token,pieces,op)=>{
  const source=token.source;save();(transform.detach(),gizmoTarget=null);clearSurfaceOverlays();
  const base=Array.isArray(source.material)?source.material[0]:source.material,palette=[0x5ba8ec,0xefb272,0x6fcf97,0xc792ea,0xf2c94c,0xeb5757,0x56ccf2,0xbb6bd9];
  const label={partes:'parte',reparar:'cerrada',cama:'cama',color:'color'}[op]||'pieza';
  const created=pieces.map((p,i)=>{
   const color=p.color??(pieces.length===1?(base?.color?.getHex?.()??palette[0]):palette[i%palette.length]);
   const part=new THREE.Mesh(p.geometry,new THREE.MeshStandardMaterial({color,roughness:.65,side:THREE.DoubleSide}));
   part.name=pieces.length===1?source.name:`${source.name} — ${label} ${i+1}`;part.position.copy(source.position);part.quaternion.copy(source.quaternion);part.scale.copy(source.scale);part.visible=source.visible;
   source.parent.add(part);basePositions.set(part.uuid,part.position.clone());originalMaterials.set(part.uuid,part.material);return part;
  });
  meshes.splice(meshes.indexOf(source),1,...created);source.removeFromParent();
  for(const bed of beds){bed.items=bed.items.filter(id=>id!==source.uuid);delete bed.placements[source.uuid];}
  selected=created[0];dirty=true;cutPair=null;syncResultButtons();refreshBeds();updateList();updateStats();
 }
});




// API para la interfaz (layout.js): vistas, herramientas de transformación y unir piezas.
// Vistas fijas (frontal, trasera, izquierda, derecha, superior, inferior): detrás del modelo aparece
// una cuadrícula de frente a la cámara, como la cama vista desde arriba (líneas cada 10 mm, más
// marcadas cada 50, alineadas con el origen de la cama). En la vista libre no se ve: queda la cama.
// Si en una vista fija se gira la cámara, aunque sea un poco, se pasa sola a la vista libre;
// acercar o desplazar la vista no la cambia.
const cuadVista=new THREE.Group();cuadVista.name='cuadriculaVista';cuadVista.visible=false;scene.add(cuadVista);
let vistaFija=null,dirVistaFija=null;
function limpiarCuadVista(){cuadVista.traverse(o=>{o.geometry?.dispose?.();o.material?.dispose?.()});cuadVista.clear();cuadVista.visible=false}
function hacerCuadVista(v,c,R,d){
  limpiarCuadVista();
  // ejes del plano: los dos ejes del mundo que no son la dirección de la vista
  const ax=Math.abs(v.x)>.5?0:Math.abs(v.y)>.5?1:2,[iu,iw]=[[1,2],[0,2],[0,1]][ax];
  const org=[mesaOrigen[0],0,mesaOrigen[1]]; // las líneas pasan por el origen de la cama (como en ella)
  const lado=Math.min(Math.max(20*d,600),20000),paso=10,cu=[c.x,c.y,c.z][iu],cw=[c.x,c.y,c.z][iw];
  const u0=org[iu]+Math.floor((cu-lado/2-org[iu])/paso)*paso,w0=org[iw]+Math.floor((cw-lado/2-org[iw])/paso)*paso,n=Math.ceil(lado/paso);
  const prof=[c.x,c.y,c.z][ax]-Math.sign([v.x,v.y,v.z][ax])*(R+1); // detrás del modelo
  const P=(u,w,k=0)=>{const q=[0,0,0];q[iu]=u;q[iw]=w;q[ax]=prof+Math.sign([v.x,v.y,v.z][ax])*k;return q};
  const fino=[],grueso=[],u1=u0+n*paso,w1=w0+n*paso,es50=x=>Math.abs(Math.round(x/paso)%5)===0;
  for(let i=0;i<=n;i++){const u=u0+i*paso;(es50(u-org[iu])?grueso:fino).push(...P(u,w0,.05),...P(u,w1,.05))}
  for(let i=0;i<=n;i++){const w=w0+i*paso;(es50(w-org[iw])?grueso:fino).push(...P(u0,w,.05),...P(u1,w,.05))}
  const placaG=new THREE.BufferGeometry();placaG.setAttribute('position',new THREE.Float32BufferAttribute([...P(u0,w0),...P(u1,w0),...P(u1,w1),...P(u0,w0),...P(u1,w1),...P(u0,w1)],3));
  const placa=new THREE.Mesh(placaG,new THREE.MeshBasicMaterial({color:0x3b3d42,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:2,polygonOffsetUnits:2}));placa.raycast=()=>{};cuadVista.add(placa);
  const lineas=(arr,color,op)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(arr,3));const l=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color,transparent:true,opacity:op}));l.raycast=()=>{};return l};
  cuadVista.add(lineas(fino,0x6b6e75,.55),lineas(grueso,0x8d9098,.85));cuadVista.visible=true;
}
function avisarVistaCamara(dir){window.dispatchEvent(new CustomEvent('bisturi-vista',{detail:dir}))}
function aVistaLibre(){if(!vistaFija)return;vistaFija=null;dirVistaFija=null;limpiarCuadVista();if(!bedMode)grid.visible=true;avisarVistaCamara('libre')}
orbit.addEventListener('change',()=>{if(!vistaFija)return;const d=camera.getWorldDirection(new THREE.Vector3());if(d.angleTo(dirVistaFija)>.5*Math.PI/180)aVistaLibre()});
function setView(dir){
 if(bedMode)leaveBed();
 vistaFija=null;dirVistaFija=null; // mientras se coloca la cámara no se vigila el giro
 root.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(root);
 const c=box.isEmpty()?new THREE.Vector3():box.getCenter(new THREE.Vector3()),d=(box.isEmpty()?200:box.getSize(new THREE.Vector3()).length())*1.25;
 const dirs={frontal:[0,0,1],trasera:[0,0,-1],izquierda:[-1,0,0],derecha:[1,0,0],superior:[0,1,0],inferior:[0,-1,0],libre:[0,.7,1]};
 const v=new THREE.Vector3(...(dirs[dir]||dirs.libre)).normalize();
 // se frena el giro que quedara de antes (inercia), para que la vista no se mueva sola
 const amort=orbit.enableDamping;orbit.enableDamping=false;orbit.update();orbit.enableDamping=amort;
 camera.up.set(0,1,0);if(dir==='superior')camera.up.set(0,0,-1);if(dir==='inferior')camera.up.set(0,0,1);
 orbit.target.copy(c);camera.position.copy(c).addScaledVector(v,d);camera.lookAt(c);camera.updateProjectionMatrix();orbit.update();
 if(dirs[dir]&&dir!=='libre'){
  const R=box.isEmpty()?0:box.getSize(new THREE.Vector3()).length()/2;
  hacerCuadVista(v,c,R,d);grid.visible=false;vistaFija=dir;dirVistaFija=camera.getWorldDirection(new THREE.Vector3());
 }else{limpiarCuadVista();grid.visible=true}
 avisarVistaCamara(dirs[dir]?dir:'libre');
}
// Eliminar la pieza seleccionada (menú ⋮ o tecla Supr). Sin pregunta: se recupera con Deshacer.
function eliminarPieza(m=selected){
 if(trabajoEnCurso())return avisoOcupado();
 if(!m||!meshes.includes(m)){status('Selecciona primero la pieza que quieres eliminar.');return}
 if(tool==='Corte'||vistaActiva){status('No se pudo eliminar: cierra primero la herramienta de corte o la vista previa.');return}
 save();(transform.detach(),gizmoTarget=null);clearSurfaceOverlays();clearSurfacePreview?.();
 meshes.splice(meshes.indexOf(m),1);m.removeFromParent();
 for(const b of beds){b.items=b.items.filter(id=>id!==m.uuid);delete b.placements[m.uuid]}
 surfaceSelections.delete(m.uuid);lastSurfaceTouch.delete(m.uuid);explodeOrigins.delete(m.uuid);
 selected=null;cutPair=null;syncResultButtons();modelLoaded=meshes.length>0;dirty=true;
 refreshBeds();updateList();updateStats();if(bedMode)updateBedStage();
 status(meshes.length?`Pieza «${m.name}» eliminada. Usa «Deshacer» para recuperarla.`:`Pieza «${m.name}» eliminada; el proyecto quedó vacío. Usa «Deshacer» para recuperarla.`);
}
window.addEventListener('keydown',e=>{if(e.key!=='Delete'||e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target;if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))return;if(!selected)return;e.preventDefault();eliminarPieza()});
function mergeVisiblePieces(){return unirPiezas(meshes.filter(m=>m.visible))}
// ---------- «Unir piezas»: se marcan las piezas (en el modelo o en la lista) y se unen ----------
// Un toque marca una pieza; dos toques seguidos la desmarcan. «Unir (n)» las junta; «Cancelar» sale.

// ---------- Bisturí booleano: Unión, Diferencia e Intersección ----------
// Se marcan las piezas (en el modelo o en la lista) y se aplica la operación elegida:
// · Unión: las piezas quedan en una sola (como antes: se juntan sin fusionar las zonas que se solapan).
// · Diferencia: a la primera pieza marcada se le resta lo que ocupan las demás (las piezas de corte,
//   marcadas en rojo), que se quedan como estaban.
// · Intersección: la primera pieza queda solo con la parte que tiene en común con las demás (las de
//   corte, en rojo), que también se quedan.
const OPS_BOOL={union:{nombre:'Unión',ico:'i-bool-union',verbo:'Unir'},dif:{nombre:'Diferencia',ico:'i-bool-dif',verbo:'Restar'},inter:{nombre:'Intersección',ico:'i-bool-inter',verbo:'Intersecar'}};
function pintarUnir(){
 for(const c of [...cajasUnir.children]){cajasUnir.remove(c);if(!c.userData.compartida)c.geometry.dispose();c.material.dispose()}
 // en Diferencia e Intersección la primera pieza (la que cambia) va en celeste y las de corte en rojo;
 // en Unión, todas en naranja
 if(unirModo)unirModo.marcadas.forEach((m,i)=>{const h=new THREE.BoxHelper(m,unirModo.op==='union'?0xff8a1f:i===0?0x41d2ff:0xff4d5e);h.material.depthTest=false;h.renderOrder=20;cajasUnir.add(h);
  // la pieza de corte se ve roja (una capa roja encima, sin tocar sus colores)
  if(unirModo.op!=='union'&&i>0){m.updateWorldMatrix(true,false);const r=new THREE.Mesh(m.geometry,new THREE.MeshBasicMaterial({color:0xff4d5e,transparent:true,opacity:.55,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,depthWrite:false}));
   r.matrixAutoUpdate=false;r.matrix.copy(m.matrixWorld);r.userData.compartida=true;r.raycast=()=>{};r.renderOrder=19;cajasUnir.add(r)}});
 let b=$('barraUnir');
 if(!unirModo){if(b)b.hidden=true;$('vUnir')?.classList.remove('activo');return}
 if(!b){b=document.createElement('div');b.id='barraUnir';b.className='rueda-barra unir-barra';
  b.innerHTML='<span class="rueda-titulo">Bisturí booleano</span><span class="bool-ops" role="group" aria-label="Operación">'+Object.entries(OPS_BOOL).map(([k,o])=>`<button type="button" class="bool-op secondary" data-op="${k}" title="${o.nombre}" aria-label="${o.nombre}"><svg class="ico-bool" aria-hidden="true"><use href="#${o.ico}"/></svg><span>${o.nombre}</span></button>`).join('')+'</span><span class="unir-texto"></span><button type="button" class="unir-ok">Aplicar</button><button type="button" class="unir-cancelar secondary">Cancelar</button>';
  for(const t of ['pointerdown','pointerup','pointermove'])b.addEventListener(t,e=>e.stopPropagation());
  $('escenaVista').append(b);
  b.querySelectorAll('.bool-op').forEach(x=>x.onclick=()=>{if(!unirModo)return;unirModo.op=x.dataset.op;pintarUnir();updateList();avisoBool()});
  b.querySelector('.unir-ok').onclick=()=>{const l=unirModo?.marcadas.filter(m=>meshes.includes(m))||[],op=unirModo?.op||'union';if(l.length<2)return status('Toca al menos dos piezas.');salirUnir(true);
   if(op==='union'){try{unirPiezas(l)}catch(e){status(e.message)}}else booleano(l,op).catch(e=>{console.error(e);espera(false);status('No se pudo hacer la operación: '+(e.message||e))})};
  b.querySelector('.unir-cancelar').onclick=()=>{salirUnir();status('Bisturí booleano cancelado; no se cambió nada.')};}
 b.hidden=false;$('vUnir')?.classList.add('activo');const n=unirModo.marcadas.length,op=OPS_BOOL[unirModo.op];
 b.querySelectorAll('.bool-op').forEach(x=>{const on=x.dataset.op===unirModo.op;x.classList.toggle('activa',on);x.setAttribute('aria-pressed',String(on))});
 b.querySelector('.unir-ok').textContent=`${op.verbo} (${n})`;b.querySelector('.unir-ok').disabled=n<2;
 b.querySelector('.unir-texto').textContent=n?'':unirModo.op==='union'?'toca las piezas':'toca primero la pieza que se va a cortar';
}
function avisoBool(){
 if(!unirModo)return;const l=unirModo.marcadas,n=l.length,op=unirModo.op;
 if(op==='union')status(n>1?`${n} piezas marcadas: pulsa «Unir (${n})» para juntarlas en «${l[0].name}».`:n?`Toca las otras piezas que quieres unir a «${l[0].name}».`:'Unión: toca las piezas que quieres juntar (en el modelo o en la lista). Dos toques seguidos desmarcan una.');
 else if(op==='dif')status(n>1?`A «${l[0].name}» (celeste) se le restará lo que ocupan las piezas de corte (rojo), que no se borran. Pulsa «Restar (${n})».`:n?`«${l[0].name}» es la pieza que se va a cortar (celeste). Toca ahora las piezas de corte (saldrán en rojo).`:'Diferencia: toca primero la pieza que se va a cortar y luego las piezas de corte.');
 else status(n>1?`«${l[0].name}» (celeste) quedará solo con la parte que tiene en común con las piezas de corte (rojo), que no se borran. Pulsa «Intersecar (${n})».`:n?`«${l[0].name}» es la pieza que se va a recortar (celeste). Toca ahora las piezas de corte (saldrán en rojo).`:'Intersección: toca primero la pieza que se va a recortar y luego las piezas de corte.');
}
function entrarUnir(){
 if(bedMode||explode)return status('Regresa a la vista ensamblada antes de usar el Bisturí booleano.');
 if(meshes.length<2)return status('Para el Bisturí booleano hacen falta al menos dos piezas.');
 unirModo={marcadas:selected&&meshes.includes(selected)?[selected]:[],ant:null,op:'union'};(transform.detach(),gizmoTarget=null);
 pintarUnir();updateList();avisoBool();
}
function salirUnir(callado){unirModo=null;pintarUnir();updateList()}
function marcarUnir(m,doble){
 if(!unirModo||!m)return;const l=unirModo.marcadas;
 if(doble)unirModo.marcadas=l.filter(x=>x!==m);else if(!l.includes(m))l.push(m);
 pintarUnir();updateList();avisoBool();
}
// Diferencia o Intersección de verdad (operación booleana): el resultado es una malla cerrada.
// Toma el nombre, la posición y los colores de la primera pieza; las paredes nuevas que deja otra pieza
// llevan el color de esa pieza. Se puede deshacer.
async function booleano(list,op){
 if(bedMode||explode)throw Error('Regresa a la vista ensamblada antes de usar el Bisturí booleano.');
 espera(true,op==='dif'?'Restando piezas…':'Calculando la intersección…');await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,30)));
 root.updateMatrixWorld(true);
 const csg=await loadCSG(),ev=new csg.Evaluator();ev.attributes=['position'];ev.useGroups=true;
 const base=list[0],inv=base.matrixWorld.clone().invert(),v=new THREE.Vector3();
 // cada pieza, llevada al sistema de la primera, con sus colores por grupos
 const brocha=m=>{const g=m.geometry,p=g.getAttribute('position'),idx=g.index,n=idx?idx.count:p.count,arr=new Float32Array(n*3),M=m.matrixWorld.clone().premultiply(inv);
  for(let i=0;i<n;i++){v.fromBufferAttribute(p,idx?idx.getX(i):i).applyMatrix4(M);arr[3*i]=v.x;arr[3*i+1]=v.y;arr[3*i+2]=v.z}
  if(M.determinant()<0){for(let i=0;i<n;i+=3)for(let k=0;k<3;k++){const t=arr[3*(i+1)+k];arr[3*(i+1)+k]=arr[3*(i+2)+k];arr[3*(i+2)+k]=t}} // espejo: se mantiene la cara hacia fuera
  // se sueldan los vértices repetidos: con la malla soldada el resultado sale cerrado (sin grietas)
  const mapa=new Map(),pts=[],ix=new Uint32Array(n);
  for(let i=0;i<n;i++){const x=arr[3*i],y=arr[3*i+1],z=arr[3*i+2],k=x+','+y+','+z;let j=mapa.get(k);if(j===undefined){j=pts.length/3;mapa.set(k,j);pts.push(x,y,z)}ix[i]=j}
  const lm=Array.isArray(m.material)?m.material:[m.material],G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));G.setIndex(new THREE.BufferAttribute(ix,1));
  if(g.groups.length)for(const x of g.groups){const c=Math.min(x.count,n-x.start);if(c>0)G.addGroup(x.start,c,Math.min(lm.length-1,x.materialIndex??0))}else G.addGroup(0,n,0);
  // Una pieza hecha de varias partes que se meten unas en otras (por ejemplo, una bufanda encima del
  // cuerpo) confunde la operación: primero se funden sus partes en una sola superficie.
  const nf=n/3,padre=new Int32Array(pts.length/3).map((_,i)=>i),raiz=i=>{while(padre[i]!==i)i=padre[i]=padre[padre[i]];return i};
  for(let f=0;f<nf;f++){const a=raiz(ix[3*f]);for(let k=1;k<3;k++){const c=raiz(ix[3*f+k]);if(c!==a)padre[c]=a}}
  const comp=new Map();for(let f=0;f<nf;f++){const r=raiz(ix[3*f]);let l=comp.get(r);if(!l)comp.set(r,l=[]);l.push(f)}
  // Solo se funden las partes «llenas»; los huecos interiores (superficie hacia dentro, por ejemplo el
  // hueco que deja una pieza que estaba metida) se dejan como están, porque fundirlos estropea la malla.
  const P3=G.getAttribute('position').array,vol=caras=>{let s=0;for(const f of caras){const a=3*ix[3*f],b=3*ix[3*f+1],c=3*ix[3*f+2];
    s+=P3[a]*(P3[b+1]*P3[c+2]-P3[b+2]*P3[c+1])-P3[a+1]*(P3[b]*P3[c+2]-P3[b+2]*P3[c])+P3[a+2]*(P3[b]*P3[c+1]-P3[b+1]*P3[c])}return s};
  const llenas=[],huecos=[];for(const caras of comp.values())(vol(caras)>=0?llenas:huecos).push(caras);
  if(llenas.length<2||llenas.length>60){const b=new csg.Brush(G,lm);b.updateMatrixWorld(true);return b}
  const matCara=new Int32Array(nf);for(const x of G.groups)for(let f=x.start/3;f<(x.start+x.count)/3;f++)matCara[f]=x.materialIndex;
  const trozo=caras=>{caras.sort((x,y)=>matCara[x]-matCara[y]);const I=new Uint32Array(caras.length*3),H=new THREE.BufferGeometry();
   caras.forEach((f,i)=>{I[3*i]=ix[3*f];I[3*i+1]=ix[3*f+1];I[3*i+2]=ix[3*f+2]});
   H.setAttribute('position',G.getAttribute('position'));H.setIndex(new THREE.BufferAttribute(I,1));
   let ini=0;for(let i=1;i<=caras.length;i++)if(i===caras.length||matCara[caras[i]]!==matCara[caras[ini]]){H.addGroup(3*ini,3*(i-ini),matCara[caras[ini]]);ini=i}
   return H};
  let acc=null;
  for(const caras of llenas.sort((x,y)=>y.length-x.length)){
   const c=new csg.Brush(trozo(caras),lm);c.updateMatrixWorld(true);
   if(!acc){acc=c;continue}
   const r=ev.evaluate(acc,c,csg.ADDITION);acc=new csg.Brush(r.geometry,r.material);acc.updateMatrixWorld(true);
  }
  if(!huecos.length)return acc;
  // se juntan la parte fundida y los huecos en una sola geometría (colores por grupos, como en la pieza)
  const am=Array.isArray(acc.material)?acc.material:[acc.material],ag=acc.geometry.index?acc.geometry.toNonIndexed():acc.geometry,ap=ag.getAttribute('position').array;
  const hs=huecos.map(c=>trozo(c).toNonIndexed()),tot=ap.length+hs.reduce((t,h)=>t+h.getAttribute('position').array.length,0),pos2=new Float32Array(tot),J=new THREE.BufferGeometry();
  pos2.set(ap,0);let o=ap.length/3;
  for(const gr of ag.groups.length?ag.groups:[{start:0,count:ap.length/3,materialIndex:0}]){const mi=Math.max(0,lm.indexOf(am[gr.materialIndex??0]));J.addGroup(gr.start,gr.count,mi)}
  for(const h of hs){const hp=h.getAttribute('position').array;pos2.set(hp,3*o);for(const gr of h.groups)J.addGroup(o+gr.start,gr.count,gr.materialIndex);o+=hp.length/3;h.dispose()}
  J.setAttribute('position',new THREE.BufferAttribute(pos2,3));
  const b=new csg.Brush(J,lm);b.updateMatrixWorld(true);return b};
 // Si el resultado sale con defectos (caras que casi coinciden, por ejemplo), se repite con las otras
 // piezas apenas movidas (centésimas de milímetro), como en los encajes; se queda el mejor resultado.
 const sano=g=>analyzeMeshGeometry(g,{tolerance:1e-6,maxTriangles:4000000}).ok;
 const defectos=g=>{const q=analyzeMeshGeometry(g,{tolerance:1e-6,maxTriangles:4000000});return q.ok?0:(q.boundary||0)+(q.nonManifold||0)+(q.winding||0)+1};
 let sem=7;const az=()=>((sem=(sem*16807)%2147483647)/2147483647)*2-1;
 const variantes=[[1,0]];for(let k=1;k<4;k++)variantes.push([1+.0002+.0006*Math.abs(az()),.0003*az()]);
 let geo=null,mats=null,dGeo=Infinity,vacio=false;
 for(const [esc,giro] of variantes){
  let a=brocha(base);
  for(const m of list.slice(1)){
   const b=brocha(m);
   if(esc!==1||giro){const g=b.geometry;g.computeBoundingBox();const c=g.boundingBox.getCenter(new THREE.Vector3());g.translate(-c.x,-c.y,-c.z);g.scale(esc,esc,esc);g.rotateX(giro);g.rotateY(-giro*.7);g.rotateZ(giro*.4);g.translate(c.x,c.y,c.z)}
   const r=ev.evaluate(a,b,op==='dif'?csg.SUBTRACTION:csg.INTERSECTION);a.geometry.dispose();b.geometry.dispose();
   a=new csg.Brush(r.geometry,r.material);a.updateMatrixWorld(true);
   if(!(a.geometry.attributes.position?.count>0))break;
  }
  if(!(a.geometry.attributes.position?.count>0)){a.geometry.dispose();vacio=true;break}
  // limpieza y revisión de la malla (como en los encajes)
  let g=a.geometry;
  try{const r=await limpiarResta(g);if(r.geo!==g){g.dispose();g=r.geo}}catch(e){console.warn(e)}
  if(!sano(g)){const sa=quitarAstillas(g);if(sano(sa)){g.dispose();g=sa}else sa.dispose()}
  const d=defectos(g);
  if(d<dGeo){geo?.dispose();geo=g;dGeo=d;mats=Array.isArray(a.material)?a.material:[a.material]}else g.dispose();
  if(!dGeo)break;
 }
 if(vacio||!geo){geo?.dispose();espera(false);status(op==='dif'?'Después de restar no queda nada de la pieza: no se cambió nada.':'Las piezas no tienen ninguna parte en común: no se cambió nada.');return}
 const ok=!dGeo,qf=analyzeMeshGeometry(geo,{tolerance:1e-6,maxTriangles:4000000}),cerrada=!ok&&!qf.boundary&&!qf.winding;
 if(!geo.groups.length)geo.addGroup(0,geo.index?geo.index.count:geo.attributes.position.count,0);
 geo.computeVertexNormals();geo.computeBoundingBox();
 save();(transform.detach(),gizmoTarget=null);clearSurfaceOverlays();
 const nuevo=new THREE.Mesh(geo,mats);nuevo.name=base.name;nuevo.position.copy(base.position);nuevo.quaternion.copy(base.quaternion);nuevo.scale.copy(base.scale);
 base.parent.add(nuevo);basePositions.set(nuevo.uuid,nuevo.position.clone());originalMaterials.set(nuevo.uuid,nuevo.material);
 meshes.splice(meshes.indexOf(base),1,nuevo);
 // las piezas de corte se quedan como estaban
 base.removeFromParent();
 const gone=new Set([base.uuid]);for(const bed of beds){bed.items=bed.items.filter(id=>!gone.has(id));for(const id of gone)delete bed.placements[id]}
 selected=nuevo;dirty=true;cutPair=null;syncResultButtons();refreshBeds();updateList();updateStats();espera(false);
 const nc=list.length-1,txt=op==='dif'?`A «${base.name}» se le restó lo que ocupa${nc>1?'n':''} ${nc>1?`las ${nc} piezas de corte`:'la pieza de corte'}; ${nc>1?'esas piezas siguen':'esa pieza sigue'} en su lugar.`:`«${base.name}» quedó solo con la parte que tiene en común con ${nc>1?`las ${nc} piezas de corte`:'la pieza de corte'}, que ${nc>1?'siguen':'sigue'} en su lugar.`;
 status(txt+(ok?'':cerrada?` La pieza queda cerrada, pero en ${qf.nonManifold} arista${qf.nonManifold===1?'':'s'} se tocan dos partes por un borde; los laminadores suelen aceptarlo, pero revísala.`:' Atención: la malla resultante tiene algún defecto; revísala antes de imprimir.')+' Usa «Deshacer» para deshacer.');
}
function dobleUnir(clave,e){const a=unirModo.ant,doble=!!a&&a.clave===clave&&e.timeStamp-a.t<400;unirModo.ant=doble?null:{clave,t:e.timeStamp};return doble}
{let ini=null;const cv=renderer.domElement;
 cv.addEventListener('pointerdown',e=>{ini=unirModo?{x:e.clientX,y:e.clientY,t:performance.now()}:null},true);
 cv.addEventListener('pointerup',e=>{if(!unirModo||!ini)return;const corto=performance.now()-ini.t<400&&Math.hypot(e.clientX-ini.x,e.clientY-ini.y)<8;ini=null;if(!corto)return;
   e.stopImmediatePropagation();const hit=surfaceRaycast(e);if(!hit)return;let m=hit.object;while(m&&!meshes.includes(m))m=m.parent;if(m)marcarUnir(m,dobleUnir(m.uuid,e))},true);
 $('pieces').addEventListener('click',e=>{if(!unirModo)return;const row=e.target.closest('.piece');if(!row||e.target.closest('.ojo,.muestra'))return;e.stopPropagation();e.preventDefault();const m=meshes[+row.dataset.i];if(m)marcarUnir(m,dobleUnir(m.uuid,e))},true);}
// Une las piezas de la lista en una sola (la primera da el nombre y la posición). Conserva los colores de cada una.
function unirPiezas(list){
 if(list.length<2){status('Para unir hacen falta al menos dos piezas.');return;}
 if(bedMode||explode)throw Error('Regresa a la vista ensamblada antes de unir piezas.');
 save();(transform.detach(),gizmoTarget=null);clearSurfaceOverlays();root.updateMatrixWorld(true);
 const base=list[0],inv=base.matrixWorld.clone().invert(),parts=[],materials=[];let total=0;
 const v=new THREE.Vector3();
 list.forEach((m,k)=>{const g=m.geometry,p=g.getAttribute('position'),idx=g.index,n=idx?idx.count:p.count,arr=new Float32Array(n*3),mat=m.matrixWorld.clone().premultiply(inv);
  for(let i=0;i<n;i++){v.fromBufferAttribute(p,idx?idx.getX(i):i).applyMatrix4(mat);arr[3*i]=v.x;arr[3*i+1]=v.y;arr[3*i+2]=v.z;}
  const lm=Array.isArray(m.material)?m.material:[m.material],grupos=g.groups.length?g.groups.map(x=>({start:x.start,count:Math.min(x.count,n-x.start),mi:Math.min(lm.length-1,x.materialIndex??0)})):[{start:0,count:n,mi:0}];
  parts.push({arr,grupos,base:materials.length});total+=n;materials.push(...lm);});
 const pos=new Float32Array(total*3);let o=0;const geo=new THREE.BufferGeometry();
 parts.forEach(({arr,grupos,base})=>{pos.set(arr,o*3);for(const gr of grupos)if(gr.count>0)geo.addGroup(o+gr.start,gr.count,base+gr.mi);o+=arr.length/3;});
 geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.computeVertexNormals();geo.computeBoundingBox();
 const merged=new THREE.Mesh(geo,materials);merged.name=base.name;merged.position.copy(base.position);merged.quaternion.copy(base.quaternion);merged.scale.copy(base.scale);
 base.parent.add(merged);basePositions.set(merged.uuid,merged.position.clone());originalMaterials.set(merged.uuid,merged.material);
 const first=meshes.indexOf(base);meshes.splice(first,1,merged);
 for(const m of list.slice(1)){meshes.splice(meshes.indexOf(m),1);m.removeFromParent();}
 base.removeFromParent();
 const gone=new Set(list.map(m=>m.uuid));for(const bed of beds){bed.items=bed.items.filter(id=>!gone.has(id));for(const id of gone)delete bed.placements[id];}
 selected=merged;dirty=true;cutPair=null;syncResultButtons();refreshBeds();updateList();updateStats();
 status(`${list.length} piezas unidas en una sola malla (sin operación booleana: las zonas que se solapan quedan superpuestas). Usa «Deshacer» para deshacer.`);
}
// ---- Herramientas Bisturí (planos dibujados y corte libre con profundidad) ----
// ---------- Cortes parciales ----------
// Un corte del Bisturí que todavía no separa nada deja una ranura fina (ANCHO_RANURA mm) donde
// pasó el cuadrado. La ranura se guarda en la geometría (así «Deshacer» la sigue) y se marca en
// naranja mientras sus dos caras sigan en la misma pieza, o sea, mientras falten cortes.
const ANCHO_RANURA=0.1;
async function ranuraParcial(m,n,d,c){
  m.updateWorldMatrix(true,false);
  const M=m.matrixWorld.clone(),sopa=soupInFrame(m,M),nf=sopa.length/9,mats=faceMaterials(m.geometry);
  const C=c.centro,U=c.u,W=c.w,a=c.mitad,b=c.mitadW??c.mitad,t=d-(n.x*C[0]+n.y*C[1]+n.z*C[2]),g=ANCHO_RANURA/2,N=[n.x,n.y,n.z];
  const box=[];for(let v=0;v<8;v++){const su=v&1?1:-1,sw=v&2?1:-1,sn=v&4?1:-1;for(let k=0;k<3;k++)box.push(C[k]+U[k]*a*su+W[k]*b*sw+N[k]*(t+g*sn))}
  let bt=[0,2,1,1,2,3, 4,5,6,5,7,6, 0,1,4,1,5,4, 2,6,3,3,6,7, 0,4,2,2,4,6, 1,3,5,3,7,5];
  {let vol=0;for(let i=0;i<bt.length;i+=3){const [p,q,r]=[bt[i],bt[i+1],bt[i+2]].map(x=>box.slice(3*x,3*x+3));vol+=p[0]*(q[1]*r[2]-q[2]*r[1])-p[1]*(q[0]*r[2]-q[2]*r[0])+p[2]*(q[0]*r[1]-q[1]*r[0])}
   if(vol<0)for(let i=0;i<bt.length;i+=3){const x=bt[i+1];bt[i+1]=bt[i+2];bt[i+2]=x}}
  const cuenta=new Map();for(const x of mats)cuenta.set(x,(cuenta.get(x)||0)+1);
  const mMayor=[...cuenta].sort((x,y)=>y[1]-x[1])[0]?.[0]??0,fuentePrisma=Math.max(0,mats.indexOf(mMayor));
  const tri=new Uint32Array(nf*3);for(let i=0;i<tri.length;i++)tri[i]=i;
  const fuente=new Int32Array(nf);for(let f=0;f<nf;f++)fuente[f]=f;
  const r=await restarAlojamiento({pos:sopa,tri,fuente},[{pos:new Float32Array(box),tri:new Uint32Array(bt)}],fuentePrisma,mats);
  if(!r)return false;
  const col=Int16Array.from(r.fuente,f=>f>=0&&f<mats.length?mats[f]:0),inv=M.clone().invert();
  const geo=geometryFromSoup(r.pos,col,inv);
  const loc=[];for(let v=0;v<8;v++){const p=new THREE.Vector3(box[3*v],box[3*v+1],box[3*v+2]).applyMatrix4(inv);loc.push(p.x,p.y,p.z)}
  geo.userData.cortesParciales=[...(m.geometry.userData.cortesParciales||[]),loc];
  m.geometry=geo;return true;
}
// Pasa las ranuras de una geometría a la pieza nueva (otro marco local).
function heredarCortes(lista,Mviejo,q){
  q.updateWorldMatrix(true,false);const T=q.matrixWorld.clone().invert().multiply(Mviejo);
  q.geometry.userData.cortesParciales=lista.map(loc=>{const o=[];for(let v=0;v<8;v++){const p=new THREE.Vector3(loc[3*v],loc[3*v+1],loc[3*v+2]).applyMatrix4(T);o.push(p.x,p.y,p.z)}return o});
}
// Marca naranja: caras de la ranura cuyas dos paredes siguen en la misma pieza.
const matCorteParcial=new THREE.MeshBasicMaterial({color:0xff8a1f,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false,depthTest:false});
// Las marcas van en un grupo aparte de la escena (no son hijas de la pieza, así no se exportan) y
// siguen a su pieza en cada fotograma.
const grupoCortesParciales=new THREE.Group();grupoCortesParciales.name='marcasCortesParciales';scene.add(grupoCortesParciales);
function seguirMarcasCortes(){for(const ov of grupoCortesParciales.children){const m=ov.userData.pieza;if(!m.parent){ov.visible=false;continue}m.updateWorldMatrix(true,false);ov.matrix.copy(m.matrixWorld);ov.visible=m.visible}}
function refrescarMarcasCortes(){
  for(const c of [...grupoCortesParciales.children]){grupoCortesParciales.remove(c);c.geometry.dispose()}
  for(const m of meshes){
    const lista=m.geometry.userData?.cortesParciales;if(!lista?.length)continue;
    const g=m.geometry,P=g.getAttribute('position'),ix=g.getIndex(),n=(ix?ix.count:P.count)/3,vtx=i=>ix?ix.getX(i):i;
    g.computeBoundingBox();const tol=Math.max(1e-5,g.boundingBox.getSize(new THREE.Vector3()).length()*2e-6)+ANCHO_RANURA*0.02;
    const salida=[],quedan=[];
    for(const loc of lista){
      const o=new THREE.Vector3(loc[0],loc[1],loc[2]),u=new THREE.Vector3(loc[3],loc[4],loc[5]).sub(o),w=new THREE.Vector3(loc[6],loc[7],loc[8]).sub(o),nn=new THREE.Vector3(loc[12],loc[13],loc[14]).sub(o);
      const alto=nn.length();if(!alto)continue;nn.divideScalar(alto);
      const d0=nn.dot(o),u2=u.lengthSq(),w2=w.lengthSq(),caras=[[],[]],p=new THREE.Vector3(),cen=new THREE.Vector3();
      for(let f=0;f<n;f++){
        let lado=-1;cen.set(0,0,0);
        for(let k=0;k<3;k++){p.fromBufferAttribute(P,vtx(3*f+k));cen.add(p);const s=nn.dot(p)-d0,l=Math.abs(s)<=tol?0:Math.abs(s-alto)<=tol?1:-1;if(l<0||(lado>=0&&l!==lado)){lado=-2;break}lado=l}
        if(lado<0)continue;cen.multiplyScalar(1/3).sub(o);const a=cen.dot(u)/u2,b=cen.dot(w)/w2;if(a<0||a>1||b<0||b>1)continue;
        caras[lado].push(f);
      }
      if(!caras[0].length||!caras[1].length)continue;quedan.push(loc);
      for(const lista2 of caras)for(const f of lista2)for(let k=0;k<3;k++){p.fromBufferAttribute(P,vtx(3*f+k));salida.push(p.x,p.y,p.z)}
    }
    if(!salida.length)continue;
    const og=new THREE.BufferGeometry();og.setAttribute('position',new THREE.Float32BufferAttribute(salida,3));
    const ov=new THREE.Mesh(og,matCorteParcial);ov.name='__corteParcial';ov.renderOrder=20;ov.raycast=()=>{};ov.matrixAutoUpdate=false;ov.userData.pieza=m;grupoCortesParciales.add(ov);
  }
}
// Corta con varios planos dibujados. Cada plano corta todas las piezas indicadas que atraviesa;
// las mitades nuevas siguen recibiendo los planos siguientes. Un solo «Deshacer» lo deshace todo.
async function cutWithPlanes(planes,targets){
  if(bedMode||explode||xray)throw Error('Vuelve a la vista ensamblada del modelo y desactiva Rayos X.');
  let piezas=targets.filter(m=>meshes.includes(m)),hechos=0,saved=false,parciales=0,fallosParciales=0;const avisos=[];
  const proyeccion=(m,n)=>{m.updateWorldMatrix(true,false);const g=m.geometry.attributes.position,e=m.matrixWorld.elements;let mn=Infinity,mx=-Infinity;for(let i=0;i<g.count;i++){const x=g.getX(i),y=g.getY(i),z=g.getZ(i),d=n.x*(e[0]*x+e[4]*y+e[8]*z+e[12])+n.y*(e[1]*x+e[5]*y+e[9]*z+e[13])+n.z*(e[2]*x+e[6]*y+e[10]*z+e[14]);if(d<mn)mn=d;if(d>mx)mx=d;}return [mn,mx]};
  for(let k=0;k<planes.length;k++){
    const {normal,point,cuadrado}=planes[k],n=normal.clone().normalize(),d0=n.dot(point),siguientes=[];
    for(const m of piezas){
      const [mn,mx]=proyeccion(m,n),f=(d0-mn)/(mx-mn);
      if(!(mx-mn>1e-9)||f<=0.001||f>=0.999){siguientes.push(m);continue}
      m.updateWorldMatrix(true,false);
      // Solo se corta la pieza si el cuadrado dibujado toca alguna de sus secciones.
      if(cuadrado&&!cruzaCuadrado(soupInFrame(m,m.matrixWorld),n.toArray(),d0,cuadrado)){siguientes.push(m);continue}
      status(`Cortando con el plano ${k+1} de ${planes.length}…`);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,20)));
      let out;const Mm=m.matrixWorld.clone(),cp=m.geometry.userData.cortesParciales;
      try{out=cutMeshWithPlane(m,n,f,{strict:false,beforeChange:()=>{if(!saved){save();saved=true}}})}
      catch(e){siguientes.push(m);avisos.push(k+1);console.warn(e);continue}
      if(out.result.warning)avisos.push(k+1);
      if(cp)for(const q of [out.positive,out.negative])heredarCortes(cp,Mm,q);
      if(!cuadrado){siguientes.push(out.positive,out.negative);hechos++;continue}
      // Se vuelven a pegar las secciones que quedan fuera del cuadrado.
      const M=out.positive.matrixWorld.clone(),lado=x=>({sopa:soupInFrame(x,M),col:faceMaterials(x.geometry)});
      const r=pegarFuera(lado(out.positive),lado(out.negative),n.toArray(),out.result.planeOffset??d0,cuadrado);
      if(!r.pegadas){siguientes.push(out.positive,out.negative);hechos++;continue}
      const parent=out.positive.parent,inv=M.clone().invert(),mats=out.positive.material;
      const quitar=[out.positive,out.negative];
      if(r.piezas.length<2){
        // El cuadrado no separa nada todavía: se deja la pieza entera, pero con una ranura fina donde
        // pasó el cuadrado (corte parcial). Cuando otro corte termine de soltar la parte, se separa.
        parent.add(m);meshes.splice(meshes.indexOf(out.positive),1,m);meshes.splice(meshes.indexOf(out.negative),1);
        for(const q of quitar){q.removeFromParent();q.geometry.dispose()}
        status(`Corte parcial con el plano ${k+1}…`);await new Promise(r=>setTimeout(r,20));
        let ok=false;try{ok=await ranuraParcial(m,n,out.result.planeOffset??d0,cuadrado)}catch(e){console.warn('Corte parcial:',e)}
        if(ok){parciales++;hechos++}else fallosParciales++;
        siguientes.push(m);continue;
      }
      const nuevas=r.piezas.map(pz=>{const obj=new THREE.Mesh(geometryFromSoup(pz.sopa,pz.col,inv),mats.map(x=>x.clone()));obj.name=m.name;
        obj.position.copy(out.positive.position);obj.quaternion.copy(out.positive.quaternion);obj.scale.copy(out.positive.scale);
        parent.add(obj);basePositions.set(obj.uuid,obj.position.clone());originalMaterials.set(obj.uuid,obj.material);return obj});
      meshes.splice(meshes.indexOf(out.positive),1,...nuevas);meshes.splice(meshes.indexOf(out.negative),1);
      if(cp)for(const q of nuevas)heredarCortes(cp,Mm,q);
      // Con dos piezas, la unión queda registrada para poder ponerle encajes (como en un corte completo).
      if(nuevas.length===2){
        const nA=n.toArray(),dC=out.result.planeOffset??d0,tol=Math.max(1e-4,Math.abs(dC)*1e-5);
        const datos=r.piezas.map(pz=>{const S=pz.sopa;let A=0,cx=0,cy=0,cz=0,lado=0;
          for(let o=0;o<S.length;o+=9){const d=[0,3,6].map(k=>nA[0]*S[o+k]+nA[1]*S[o+k+1]+nA[2]*S[o+k+2]-dC);
            if(d.every(x=>Math.abs(x)<=tol)){const ux=S[o+3]-S[o],uy=S[o+4]-S[o+1],uz=S[o+5]-S[o+2],vx=S[o+6]-S[o],vy=S[o+7]-S[o+1],vz=S[o+8]-S[o+2],a=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)/2;
              A+=a;cx+=a*(S[o]+S[o+3]+S[o+6])/3;cy+=a*(S[o+1]+S[o+4]+S[o+7])/3;cz+=a*(S[o+2]+S[o+5]+S[o+8])/3}
            else lado+=d[0]+d[1]+d[2]}
          return {A,c:A?[cx/A,cy/A,cz/A]:null,lado}});
        const iP=datos[0].lado>=datos[1].lado?0:1,base=datos[iP].c?datos[iP]:datos[1-iP];
        if(base.c&&datos[0].A>0&&datos[1].A>0){
          const pt=new THREE.Vector3(...base.c),info={point:base.c,normal:nA,maxRadius:Math.sqrt(Math.min(datos[0].A,datos[1].A)/Math.PI),localPoint:pt.clone().applyMatrix4(inv).toArray(),localNormal:n.clone().transformDirection(inv).toArray()};
          nuevas[iP].userData.bisturiCut={...info,mate:nuevas[1-iP].uuid,side:'positive'};nuevas[1-iP].userData.bisturiCut={...info,mate:nuevas[iP].uuid,side:'negative'};
        }
      }
      for(const q of quitar){q.removeFromParent();q.geometry.dispose()}
      siguientes.push(...nuevas);hechos++;
    }
    piezas=siguientes;
  }
  if(hechos){
    // Nombres cortos: «Hongo · pieza 1», «Hongo · pieza 2»…
    const base=targets.length===1?targets[0].name:'Pieza';let i=0;
    for(const m of piezas)if(!targets.includes(m))m.name=`${base} · pieza ${++i}`;
    selected=null;cutPair=[];syncResultButtons();dirty=true;refreshBeds();updateList();updateStats();applyVisualState?.();
    const nuevas=piezas.filter(m=>!targets.includes(m));if(nuevas.length)setTimeout(()=>revisarPiezas(nuevas,'corte'),0);
    if(parciales&&hechos===parciales)status(`Corte parcial hecho: la pieza todavía no se separa. Lo ya cortado se ve en naranja; cuando hagas los cortes que faltan, se separará.`);}
  if(fallosParciales&&!hechos)status('El plano no separa nada todavía y no se pudo dejar el corte parcial (la pieza debe ser un sólido cerrado; prueba «Reparar malla»).');
  return {hechos,piezas:piezas.length,avisos:[...new Set(avisos)],parciales};
}
// Corte libre: «cutter» es un sólido cerrado en coordenadas mundiales. La pieza es la parte del
// modelo dentro del sólido; el resto queda con el hueco. La pieza se aparta hacia la cámara.
async function cutFreeShape(target,cortadores,pull){
  if(bedMode||explode||xray)throw Error('Vuelve a la vista ensamblada del modelo y desactiva Rayos X.');
  const csg=await loadCSG();
  target.updateWorldMatrix(true,false);
  const g=target.geometry.clone();for(const k of Object.keys(g.attributes))if(k!=='position')g.deleteAttribute(k);
  g.applyMatrix4(target.matrixWorld);
  if(!g.groups.length)g.addGroup(0,g.index?g.index.count:g.attributes.position.count,0);
  // Para la operación booleana la malla va soldada (vértices compartidos y solo posiciones): así sale cerrada.
  const soldar=src=>{const p=src.attributes.position,ix=src.index,n=ix?ix.count:p.count,mapa=new Map(),pos=[],idx=new Uint32Array(n);
    for(let i=0;i<n;i++){const v=ix?ix.getX(i):i,x=p.getX(v),y=p.getY(v),z=p.getZ(v),k=x+','+y+','+z;let j=mapa.get(k);if(j===undefined){j=pos.length/3;mapa.set(k,j);pos.push(x,y,z)}idx[i]=j}
    const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));o.setIndex(new THREE.BufferAttribute(idx,1));for(const gr of src.groups)o.addGroup(gr.start,gr.count,gr.materialIndex);return o};
  const gs=soldar(g);g.dispose();
  const mats=(Array.isArray(target.material)?target.material:[target.material]).map(x=>x.clone());
  const capMat=new THREE.MeshStandardMaterial({color:0xd5c2a5,roughness:.8,side:THREE.DoubleSide});capMat.userData.bisturiTapa=true;
  // Repaso final con la reparación automática (cierra las grietas que deja la operación booleana).
  // Repaso: se cosen las grietas del booleano y se cierran agujeros. En mallas grandes solo se
  // repara la zona del corte (el resto no cambia), así no hay que procesar millones de triángulos.
  // Medidas relativas al tamaño del modelo (puede venir en milímetros o en metros).
  gs.computeBoundingBox();const diagM=gs.boundingBox.getSize(new THREE.Vector3()).length()||1;
  const caja=new THREE.Box3().setFromBufferAttribute(cortadores.hueco.attributes.position),margen=Math.max(diagM*.015,caja.getSize(new THREE.Vector3()).length()*0.2);
  const O=caja.clone().expandByScalar(margen),I=caja.clone().expandByScalar(margen/2);
  const fuera_I=(x,y,z)=>x<I.min.x||y<I.min.y||z<I.min.z||x>I.max.x||y>I.max.y||z>I.max.z;
  const malos=g=>{const q=analyzeMeshGeometry(g,{tolerance:1e-6,maxTriangles:4000000,degenerateEdges:true});return q.level==='unknown'?Infinity:q.boundary+q.nonManifold+q.winding};
  const aSopa=g=>{const p=g.attributes.position,ix=g.index,n=(ix?ix.count:p.count)/3,sopa=new Float32Array(n*9),mat=new Int16Array(n);
    for(let f=0;f<n;f++)for(let k=0;k<3;k++){const v=ix?ix.getX(3*f+k):3*f+k;sopa[9*f+3*k]=p.getX(v);sopa[9*f+3*k+1]=p.getY(v);sopa[9*f+3*k+2]=p.getZ(v);}
    for(const gr of g.groups)for(let f=gr.start/3;f<Math.min(n,(gr.start+gr.count)/3);f++)mat[f]=gr.materialIndex??0;return {sopa,mat}};
  const id4=new THREE.Matrix4();
  async function repasar(g){
    const n=(g.index?g.index.count:g.attributes.position.count)/3;
    if(n<=150000){
      let geo=g;for(let k=0;k<3;k++){const g2=repararUnionesT(THREE,geo);if(geo!==g)geo.dispose();geo=g2;}
      try{const r=await repararMalla(THREE,geo);if(malos(r.geometry)<malos(geo)){geo.dispose();geo=r.geometry}else r.geometry.dispose()}catch(e){console.warn(e)}
      return geo;
    }
    const {sopa,mat}=aSopa(g),dentroO=new Uint8Array(n);let nz=0;
    for(let f=0;f<n;f++){let ok=1;for(let k=0;k<3&&ok;k++){const x=sopa[9*f+3*k],y=sopa[9*f+3*k+1],z=sopa[9*f+3*k+2];if(x<O.min.x||y<O.min.y||z<O.min.z||x>O.max.x||y>O.max.y||z>O.max.z)ok=0}if(ok){dentroO[f]=1;nz++}}
    const zS=new Float32Array(nz*9),zM=new Int16Array(nz),rS=new Float32Array((n-nz)*9),rM=new Int16Array(n-nz);
    for(let f=0,i=0,j=0;f<n;f++){if(dentroO[f]){zS.set(sopa.subarray(9*f,9*f+9),9*i);zM[i++]=mat[f]}else{rS.set(sopa.subarray(9*f,9*f+9),9*j);rM[j++]=mat[f]}}
    let zona=geometryFromSoup(zS,zM,id4);
    for(let k=0;k<3;k++){const g2=repararUnionesT(THREE,zona,{fijo:fuera_I});zona.dispose();zona=g2;}
    try{const r=await repararMalla(THREE,zona,{fijo:fuera_I,orientarCaras:false});zona.dispose();zona=r.geometry}catch(e){console.warn(e)}
    const z=aSopa(zona);zona.dispose();
    const todo=new Float32Array(rS.length+z.sopa.length),tm=new Int16Array(rM.length+z.mat.length);todo.set(rS);todo.set(z.sopa,rS.length);tm.set(rM);tm.set(z.mat,rM.length);
    const out=geometryFromSoup(todo,tm,id4);return out;
  }
  // ---- Corte por zonas (más rápido y seguro) ----
  // · El modelo se separa en sus partes cerradas (un modelo hecho con piezas metidas, como en Tinkercad,
  //   tiene varias superpuestas): cada parte se corta sola, porque cortar piezas superpuestas sale roto.
  // · Las partes que el cortador no toca pasan sin cambios. En una parte grande solo se opera con las
  //   caras cercanas al cortador; las caras del cortador se clasifican contra la parte completa.
  if(!bvhLib)bvhLib=await import('three-mesh-bvh').catch(()=>null);
  const ev=new csg.Evaluator();ev.attributes=['position'];ev.useGroups=true;
  const P=gs.attributes.position.array,IX=gs.index.array,nF=IX.length/3,capIdx=mats.length,todos=[...mats,capMat],idxMat=new Map(mats.map((m,i)=>[m,i]));
  const matF=new Int16Array(nF);for(const gr of gs.groups)for(let f=gr.start/3;f<Math.min(nF,(gr.start+gr.count)/3);f++)matF[f]=gr.materialIndex??0;
  // partes cerradas (por vértices compartidos)
  const padre=new Int32Array(P.length/3).map((_,i)=>i),raiz=x=>{while(padre[x]!==x)x=padre[x]=padre[padre[x]];return x};
  for(let f=0;f<nF;f++){const a=raiz(IX[3*f]);for(let k=1;k<3;k++){const b=raiz(IX[3*f+k]);if(a!==b)padre[b]=a}}
  const comps=new Map();for(let f=0;f<nF;f++){const r=raiz(IX[3*f]);let l=comps.get(r);if(!l)comps.set(r,l=[]);l.push(f)}
  // caja de cada cara (una sola vez para todas las variantes)
  const CB=new Float32Array(nF*6);for(let f=0;f<nF;f++){let a=Infinity,b=Infinity,c=Infinity,d=-Infinity,e=-Infinity,g=-Infinity;for(let k=0;k<3;k++){const v=3*IX[3*f+k],x=P[v],y=P[v+1],z=P[v+2];if(x<a)a=x;if(y<b)b=y;if(z<c)c=z;if(x>d)d=x;if(y>e)e=y;if(z>g)g=z}CB.set([a,b,c,d,e,g],6*f)}
  const tocaCaja=(f,B)=>!(CB[6*f+3]<B.min.x||CB[6*f]>B.max.x||CB[6*f+4]<B.min.y||CB[6*f+1]>B.max.y||CB[6*f+5]<B.min.z||CB[6*f+2]>B.max.z);
  const cajaComp=new Map();for(const [r,caras] of comps){const b=new THREE.Box3();for(const f of caras){b.min.x=Math.min(b.min.x,CB[6*f]);b.min.y=Math.min(b.min.y,CB[6*f+1]);b.min.z=Math.min(b.min.z,CB[6*f+2]);b.max.x=Math.max(b.max.x,CB[6*f+3]);b.max.y=Math.max(b.max.y,CB[6*f+4]);b.max.z=Math.max(b.max.z,CB[6*f+5])}cajaComp.set(r,b)}
  const bvhComp=new Map(); // árbol de búsqueda de cada parte, se arma solo si hace falta y se reutiliza
  const cajaC=new THREE.Box3().setFromBufferAttribute(cortadores.hueco.attributes.position).union(new THREE.Box3().setFromBufferAttribute(cortadores.pieza.attributes.position));
  const pushF=(arr,mt,f)=>{for(let k=0;k<3;k++){const v=IX[3*f+k];arr.push(P[3*v],P[3*v+1],P[3*v+2])}mt.push(matF[f])};
  const recorrer=(res,fn)=>{const g=res.geometry,p=g.attributes.position,ix=g.index,n=(ix?ix.count:p.count)/3,ms=Array.isArray(res.material)?res.material:[res.material];
    const mi=new Int32Array(n).fill(-1);for(const gr of g.groups){const m=ms[gr.materialIndex??0];const v=m===capMat?-1:(idxMat.get(m)??0);for(let f=gr.start/3;f<Math.min(n,(gr.start+gr.count)/3);f++)mi[f]=v}
    for(let f=0;f<n;f++){const t=new Array(9);for(let k=0;k<3;k++){const v=ix?ix.getX(3*f+k):3*f+k;t[3*k]=p.getX(v);t[3*k+1]=p.getY(v);t[3*k+2]=p.getZ(v)}fn(t,mi[f])}};
  const rev=t=>[t[0],t[1],t[2],t[6],t[7],t[8],t[3],t[4],t[5]];
  async function cortarVariante(c){
    const bH=new csg.Brush(soldar(c.hueco),capMat),bP=new csg.Brush(soldar(c.pieza),capMat);bH.updateMatrixWorld(true);bP.updateMatrixWorld(true);
    const dS=[],dM=[],fS=[],fM=[],lejosS=[],lejosM=[];let tocadas=0,nCerca=0,sueltaEnPieza=0;
    for(const [raizC,caras] of comps){
      const bc=cajaComp.get(raizC);
      if(!bc.intersectsBox(cajaC)){for(const f of caras)pushF(lejosS,lejosM,f);continue}
      const cerca=caras.filter(f=>tocaCaja(f,O)),entera=cerca.length===caras.length;
      if(!entera)for(const f of caras)if(!tocaCaja(f,O))pushF(lejosS,lejosM,f);
      nCerca+=cerca.length;
      cerca.sort((a,b)=>matF[a]-matF[b]);
      const ix=new Uint32Array(cerca.length*3);cerca.forEach((f,i)=>{ix[3*i]=IX[3*f];ix[3*i+1]=IX[3*f+1];ix[3*i+2]=IX[3*f+2]});
      const gN=new THREE.BufferGeometry();gN.setAttribute('position',gs.attributes.position);gN.setIndex(new THREE.BufferAttribute(ix,1));
      for(let i=0;i<cerca.length;){const m=matF[cerca[i]];let j=i;while(j<cerca.length&&matF[cerca[j]]===m)j++;gN.addGroup(3*i,3*(j-i),m);i=j}
      const aN=new csg.Brush(gN,mats);aN.updateMatrixWorld(true);
      const [rI,rUP]=ev.evaluate(aN,bP,[csg.INTERSECTION,csg.ADDITION],[new csg.Brush(),new csg.Brush()]);
      const [rD,rUH]=ev.evaluate(aN,bH,[csg.SUBTRACTION,csg.ADDITION],[new csg.Brush(),new csg.Brush()]);
      let haypieza=false;const candP=[],candH=[];
      recorrer(rI,(t,m)=>{if(m>=0){dS.push(...t);dM.push(m);haypieza=true}else if(entera){dS.push(...t);dM.push(capIdx)}else candP.push(t)});
      recorrer(rD,(t,m)=>{if(m>=0){fS.push(...t);fM.push(m)}else if(entera){fS.push(...t);fM.push(capIdx)}else candH.push(rev(t))});
      if(!entera){recorrer(rUP,(t,m)=>{if(m<0)candP.push(t)});recorrer(rUH,(t,m)=>{if(m<0)candH.push(t)})}
      for(const r of [rI,rUP,rD,rUH])r.geometry.dispose();gN.setIndex(null);
      if(haypieza)tocadas++;
      if(!entera&&(candP.length||candH.length)){
        // las caras del cortador se clasifican contra la parte COMPLETA (dentro: son la tapa del corte)
        let bvh=bvhComp.get(raizC);
        if(!bvh){const ixC=new Uint32Array(caras.length*3);caras.forEach((f,i)=>{ixC[3*i]=IX[3*f];ixC[3*i+1]=IX[3*f+1];ixC[3*i+2]=IX[3*f+2]});
          const gC=new THREE.BufferGeometry();gC.setAttribute('position',gs.attributes.position);gC.setIndex(new THREE.BufferAttribute(ixC,1));bvh=crearBVH(gC,{indirect:true});bvhComp.set(raizC,bvh)}
        const ray=new THREE.Ray(),dirs=[new THREE.Vector3(.31,.82,.48).normalize(),new THREE.Vector3(-.67,.21,.71).normalize(),new THREE.Vector3(.52,-.63,-.57).normalize()];
        const dentroDe=t=>{const x=(t[0]+t[3]+t[6])/3,y=(t[1]+t[4]+t[7])/3,z=(t[2]+t[5]+t[8])/3;let n=0;for(const d of dirs){ray.origin.set(x,y,z);ray.direction.copy(d);const h=bvh.raycastFirst(ray,THREE.DoubleSide);if(h&&h.face&&d.dot(h.face.normal)>0)n++}return n>=2};
        for(const t of candP)if(dentroDe(t)){dS.push(...t);dM.push(capIdx)}
        for(const t of candH)if(dentroDe(t)){fS.push(...rev(t));fM.push(capIdx)}
      }
    }
    if(!tocadas||!dS.length)throw Error('El trazo no corta material de la pieza. Dibuja sobre la figura.');
    if(!fS.length&&!lejosS.length)throw Error('El trazo abarca toda la pieza; dibuja una zona más pequeña.');
    return {dS,dM,fS,fM,lejosS,lejosM,nCerca};
  }
  // Repaso de la zona del corte: se cosen las uniones en T y se cierran grietas (lo lejano no se toca).
  async function repasarZona(sopa,mt){
    if(!mt.length)return {sopa:new Float32Array(0),mat:new Int16Array(0)};
    let g=geometryFromSoup(Float32Array.from(sopa),Int16Array.from(mt),id4);
    for(let k=0;k<3;k++){const g2=repararUnionesT(THREE,g,{fijo:fuera_I});g.dispose();g=g2}
    const g3=limpiarCosturas(g,1e6/diagM);if(g3!==g){g.dispose();g=g3}
    if(mt.length<=200000){try{const r=await repararMalla(THREE,g,{fijo:fuera_I,orientarCaras:false});g.dispose();g=r.geometry}catch(e){console.warn(e)}}
    const s=aSopa(g);g.dispose();return s;
  }
  const variantes=enVistaPrevia?[cortadores]:[cortadores,...(cortadores.alternativas||[])];let dentro=null,fuera=null,mejorTotal=Infinity,primerError=null,infoResto=null;
  for(let i=0;i<variantes.length;i++){
    let r;try{r=await cortarVariante(variantes[i])}catch(e){if(i===0)throw e;continue}
    const zP=await repasarZona(r.dS,r.dM),zR=await repasarZona(r.fS,r.fM);
    const gP=geometryFromSoup(zP.sopa,zP.mat,id4),mP=malos(gP);
    const lejos=Float32Array.from(r.lejosS),todo=new Float32Array(lejos.length+zR.sopa.length),tm=new Int16Array(r.lejosM.length+zR.mat.length);
    todo.set(lejos);todo.set(zR.sopa,lejos.length);tm.set(r.lejosM);tm.set(zR.mat,r.lejosM.length);
    const gR=geometryFromSoup(todo,tm,id4);
    const total=mP;
    if(total<mejorTotal){dentro?.geometry.dispose();fuera?.geometry.dispose();dentro={geometry:gP,material:todos};fuera={geometry:gR,material:todos};mejorTotal=total;infoResto=r.lejosM.length}else{gP.dispose();gR.dispose()}
    if(mejorTotal===0)break;
  }
  save();(transform.detach(),gizmoTarget=null);
  const inv=target.matrixWorld.clone().invert(),sourceBed=beds.find(bd=>bd.items.includes(target.uuid));
  const make=(res,nombre)=>{const geo=res.geometry;geo.applyMatrix4(inv);geo.computeVertexNormals();geo.computeBoundingBox();
    const obj=new THREE.Mesh(geo,Array.isArray(res.material)?res.material:[res.material]);obj.name=nombre;
    obj.position.copy(target.position);obj.quaternion.copy(target.quaternion);obj.scale.copy(target.scale);
    target.parent.add(obj);basePositions.set(obj.uuid,obj.position.clone());originalMaterials.set(obj.uuid,obj.material);return obj};
  const pieza=make(dentro,target.name+' (pieza del bisturí)'),resto=make(fuera,target.name);
  target.removeFromParent();meshes.splice(meshes.indexOf(target),1,resto,pieza);
  if(sourceBed){sourceBed.items=sourceBed.items.filter(id=>id!==target.uuid);delete sourceBed.placements[target.uuid]}
  if(pull)separateForReview(pieza,pull.dir,pull.distance);
  selected=pieza;cutPair=[];syncResultButtons();dirty=true;refreshBeds();updateList();updateStats();
  // Revisión ligera: en un resto grande, lo lejano no cambió y la zona del corte ya se repasó; no se
  // vuelve a analizar entero (eran millones de triángulos).
  if(infoResto>300000)analisisCache.set(resto.geometry,null);
  if(!enVistaPrevia)setTimeout(()=>revisarPiezas([pieza,resto],'corte'),0);
  const q=analyzeMeshGeometry(pieza.geometry,{tolerance:1e-6,maxTriangles:4000000,degenerateEdges:true});
  return {pieza,resto,cerrada:q.level!=='unknown'&&q.boundary===0};
}

// ---- Bisturí libre automático: detectar la parte rodeada (cuerpo aparte, color o surco) ----
function faceColorKeys(geometry,mesh=null){
  if(mesh){const mats=faceMaterials(geometry),t=clavesTextura(geometry,mesh.material,mats);if(t){const k=new Int32Array(mats.length);for(let f=0;f<k.length;f++)k[f]=mats[f]*4096+t[f];k.centros=t.centros;return k}}
  const mats=faceMaterials(geometry),c=geometry.getAttribute('color'),idx=geometry.getIndex(),nf=mats.length,keys=new Int32Array(nf);
  for(let f=0;f<nf;f++){let k=0;if(c){let r=0,g=0,b=0;for(let j=0;j<3;j++){const v=idx?idx.getX(3*f+j):3*f+j;r+=c.getX(v);g+=c.getY(v);b+=c.getZ(v);}k=(Math.min(15,Math.round(r/3*15))<<8)|(Math.min(15,Math.round(g/3*15))<<4)|Math.min(15,Math.round(b/3*15));}keys[f]=mats[f]*4096+k;}
  return keys;
}
function detectFreeZone(target,poligono,golpes){
  target.updateWorldMatrix(true,false);camera.updateMatrixWorld();
  const sopaT=soupInFrame(target,target.matrixWorld),r=renderer.domElement.getBoundingClientRect(),nT=sopaT.length/9;
  const e=new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
  const proyectar=(x,y,z)=>{const w=e[3]*x+e[7]*y+e[11]*z+e[15];return [((e[0]*x+e[4]*y+e[8]*z+e[12])/w+1)/2*r.width,(1-(e[1]*x+e[5]*y+e[9]*z+e[13])/w)/2*r.height]};
  // Zona de trabajo: solo las caras cuya proyección cae cerca del contorno (rápido en mallas enormes).
  let gx=0,gy=0;for(const p of poligono){gx+=p.x/poligono.length;gy+=p.y/poligono.length}
  const dentroK=(x,y,k)=>{const X=gx+(x-gx)/k,Y=gy+(y-gy)/k;let c=false;for(let i=0,j=poligono.length-1;i<poligono.length;j=i++){const a=poligono[i],b=poligono[j];if((a.y>Y)!==(b.y>Y)&&X<(b.x-a.x)*(Y-a.y)/(b.y-a.y)+a.x)c=!c}return c};
  const sub=[];for(let f=0;f<nT;f++){const o=9*f,[x,y]=proyectar((sopaT[o]+sopaT[o+3]+sopaT[o+6])/3,(sopaT[o+1]+sopaT[o+4]+sopaT[o+7])/3,(sopaT[o+2]+sopaT[o+5]+sopaT[o+8])/3);if(dentroK(x,y,1.6))sub.push(f)}
  if(!sub.length)return null;
  const sopa=new Float32Array(sub.length*9),keys=faceColorKeys(target.geometry),col=new Int32Array(sub.length),aSub=new Int32Array(nT).fill(-1);
  sub.forEach((f,i)=>{sopa.set(sopaT.subarray(9*f,9*f+9),9*i);col[i]=keys[f];aSub[f]=i});
  const mapa=l=>l.map(f=>aSub[f]).filter(f=>f>=0);
  const det=detectarZona({sopa,col,proyectar,poligono,interior:mapa(golpes.interior),borde:mapa(golpes.borde),centro:golpes.centro!=null&&aSub[golpes.centro]>=0?aSub[golpes.centro]:null});
  if(!det)return null;
  // Caras originales elegidas y vista previa en coordenadas del mundo.
  const T=det.malla.tri,P=det.malla.pos,prev=[],caras=new Uint8Array(nT);
  for(let f=0;f<T.length/3;f++)if(det.mascara[f]){caras[sub[det.origen[f]]]=1;for(let k=0;k<3;k++){const v=T[3*f+k];prev.push(P[3*v],P[3*v+1],P[3*v+2]);}}
  return {modo:det.modo,caras,vistaPrevia:Float32Array.from(prev),target,geometria:target.geometry};
}
async function applyFreeZone(det,pull){
  const target=det.target;
  if(!meshes.includes(target))throw Error('La pieza cambió; vuelve a dibujar el contorno.');
  if(bedMode||explode||xray)throw Error('Vuelve a la vista ensamblada del modelo y desactiva Rayos X.');
  if(target.geometry!==det.geometria)throw Error('La pieza cambió; vuelve a dibujar el contorno.');
  target.updateWorldMatrix(true,false);
  const mats=faceMaterials(target.geometry),inv=target.matrixWorld.clone().invert(),sopaT=soupInFrame(target,target.matrixWorld),nT=sopaT.length/9;
  const aSopa=(lista)=>{let n=0;for(const x of lista)n+=x.tri.length/3;const sopa=new Float32Array(n*9),col=new Int16Array(n);let k=0;
    for(const x of lista)for(let f=0;f<x.tri.length/3;f++){for(let j=0;j<3;j++){const v=x.tri[3*f+j];sopa[9*k+3*j]=x.pos[3*v];sopa[9*k+3*j+1]=x.pos[3*v+1];sopa[9*k+3*j+2]=x.pos[3*v+2];}col[k++]=x.col?x.col[f]:0;}
    return {sopa,col}};
  let sel,resto;
  if(det.modo==='cuerpo'){
    // Pieza suelta: se separa entera, sin cortar nada.
    let nS=0;for(let f=0;f<nT;f++)if(det.caras[f])nS++;
    sel={sopa:new Float32Array(nS*9),col:new Int16Array(nS)};resto={sopa:new Float32Array((nT-nS)*9),col:new Int16Array(nT-nS)};
    for(let f=0,i=0,j=0;f<nT;f++){if(det.caras[f]){sel.sopa.set(sopaT.subarray(9*f,9*f+9),9*i);sel.col[i++]=mats[f]}else{resto.sopa.set(sopaT.subarray(9*f,9*f+9),9*j);resto.col[j++]=mats[f]}}
  }else{
    // Color o surco: corte exacto por el borde, sobre la malla completa (cerrada).
    const s=soldarNucleo(sopaT,1e-6),m=s.malla,nf=m.tri.length/3,mask=new Uint8Array(nf),matW=new Int16Array(nf);
    for(let f=0;f<nf;f++){mask[f]=det.caras[s.origen[f]];matW[f]=mats[s.origen[f]]??0}
    const mo=orientarNucleo(m).malla;
    const r=cortarPorSeleccion(mo,mask,{color:matW,autocorregir:det.modo==='forma'});
    const de=lado=>r.piezas.filter(p=>p.lado===lado).map(p=>({pos:p.malla.pos,tri:p.malla.tri,col:p.color}));
    sel=aSopa(de('seleccion'));resto=aSopa(de('resto'));
  }
  if(!sel.col.length||!resto.col.length)throw Error('No quedó nada que separar.');
  save();(transform.detach(),gizmoTarget=null);
  const sourceBed=beds.find(bd=>bd.items.includes(target.uuid)),srcMats=Array.isArray(target.material)?target.material:[target.material];
  const make=(x,nombre)=>{const obj=new THREE.Mesh(geometryFromSoup(x.sopa,x.col,inv),srcMats.map(q=>q.clone()));obj.name=nombre;obj.position.copy(target.position);obj.quaternion.copy(target.quaternion);obj.scale.copy(target.scale);target.parent.add(obj);basePositions.set(obj.uuid,obj.position.clone());originalMaterials.set(obj.uuid,obj.material);return obj};
  const pieza=make(sel,target.name+' (pieza del bisturí)'),rest=make(resto,target.name);
  target.removeFromParent();meshes.splice(meshes.indexOf(target),1,rest,pieza);
  if(sourceBed){sourceBed.items=sourceBed.items.filter(id=>id!==target.uuid);delete sourceBed.placements[target.uuid]}
  pieza.geometry.computeBoundingBox();const tam=pieza.geometry.boundingBox.getSize(new THREE.Vector3()).length()*Math.max(pieza.scale.x,1e-6);
  if(pull)separateForReview(pieza,pull.dir,tam*0.5+5);
  selected=pieza;cutPair=[];syncResultButtons();dirty=true;refreshBeds();updateList();updateStats();
  setTimeout(()=>revisarPiezas([pieza,rest],'corte'),0);
  return {pieza};
}

// ---- Vista previa del corte con «Explosión» ----
// Dentro de una herramienta de corte, «Explosión» muestra las piezas que saldrían, separadas, sin
// cortar todavía. Para los cortes se calcula el corte de verdad y se deshace al salir de la vista;
// «Hacer el corte» lo conserva.
let enVistaPrevia=false,vistaHerr=null,vistaActiva=null;
// Demostración: la pieza más grande se queda quieta y cada una de las demás se aparta de ella
// exactamente la misma distancia (en la dirección de su centro), así todas se ven sueltas por igual.
// Encaje: la pieza más pequeña del par se aparta de la grande hasta salir por completo de ella
// (aunque esté metida dentro, como el tallo bajo el sombrero) y queda además un hueco para ver el pin.
function deltasEncastre(par){
  const d=new Map();if(par.length<2)return d;
  root.updateMatrixWorld(true);
  const cajas=par.map(m=>new THREE.Box3().setFromObject(m)),vol=c=>{const t=c.getSize(new THREE.Vector3());return t.x*t.y*t.z};
  const bi=vol(cajas[0])>=vol(cajas[1])?0:1,base=par[bi];
  const tam=cajas[0].clone().union(cajas[1]).getSize(new THREE.Vector3()).length();
  const proyecciones=(m,dir)=>{const pos=m.geometry.attributes.position,paso=Math.max(1,Math.floor(pos.count/20000)),v=new THREE.Vector3();let lo=Infinity,hi=-Infinity;
    for(let i=0;i<pos.count;i+=paso){v.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);const t=v.dot(dir);if(t<lo)lo=t;if(t>hi)hi=t}return [lo,hi]};
  par.forEach((m,i)=>{
    if(m===base){d.set(m,new THREE.Vector3());return}
    const dir=cajas[i].getCenter(new THREE.Vector3()).sub(cajas[bi].getCenter(new THREE.Vector3()));
    if(dir.length()<1e-6)dir.set(0,1,0);dir.normalize();
    const [,b1]=proyecciones(base,dir),[m0]=proyecciones(m,dir);
    // Con el deslizador al 50 % la pieza ya queda fuera y con hueco; al 100 % el doble.
    const v=dir.multiplyScalar(2*(Math.max(0,b1-m0)+Math.max(12,tam*0.2)));
    if(m.parent){const ps=new THREE.Vector3();m.parent.getWorldScale(ps);v.applyQuaternion(m.parent.getWorldQuaternion(new THREE.Quaternion()).invert());v.set(v.x/Math.max(1e-6,ps.x),v.y/Math.max(1e-6,ps.y),v.z/Math.max(1e-6,ps.z))}
    d.set(m,v)});
  return d;
}
function deltasSeparacion(lista){
  root.updateMatrixWorld(true);const box=new THREE.Box3();for(const m of lista)box.expandByObject(m);
  const tam=box.getSize(new THREE.Vector3()).length(),d=new Map();
  const cajas=lista.map(m=>new THREE.Box3().setFromObject(m)),vol=c=>{const s=c.getSize(new THREE.Vector3());return s.x*s.y*s.z};
  let base=0;cajas.forEach((c,i)=>{if(vol(c)>vol(cajas[base]))base=i});
  const centroBase=cajas[base].getCenter(new THREE.Vector3());
  lista.forEach((m,i)=>{
    const v=new THREE.Vector3();
    if(i!==base){
      v.copy(cajas[i].getCenter(new THREE.Vector3())).sub(centroBase);
      if(v.length()<tam*0.02)v.set(Math.cos(i*2.4),.4,Math.sin(i*2.4));
      v.normalize().multiplyScalar(tam*0.25);
    }
    if(m.parent){const ps=new THREE.Vector3();m.parent.getWorldScale(ps);v.applyQuaternion(m.parent.getWorldQuaternion(new THREE.Quaternion()).invert());v.set(v.x/Math.max(1e-6,ps.x),v.y/Math.max(1e-6,ps.y),v.z/Math.max(1e-6,ps.z))}
    d.set(m,v)});
  return d;
}
function vistaPorCorte(ejecutar,calcularDeltas=null){
  let estado=null;
  return {
    async iniciar(){
      const antes=new Set(meshes),n0=undo.length;enVistaPrevia=true;let ok=false;
      try{ok=await ejecutar()}catch(e){console.error(e);status('No se pudo calcular la vista previa: '+e.message)}finally{enVistaPrevia=false}
      const nuevas=meshes.filter(m=>!antes.has(m));
      if(!ok||!nuevas.length||undo.length===n0){if(undo.length>n0){restore(undo.pop())}return false}
      const lista=meshes.filter(m=>m.visible);
      estado={n0,nuevas,origen:new Map(lista.map(m=>[m,m.position.clone()])),deltas:calcularDeltas?calcularDeltas(nuevas):deltasSeparacion(lista)};
      (transform.detach(),gizmoTarget=null);selected=null;updateList();
      return true;
    },
    fijar(a){if(!estado)return;for(const [m,o] of estado.origen){const d=estado.deltas.get(m);if(d)m.position.copy(o).addScaledVector(d,a)}dirty=true},
    terminar(conservar){
      if(!estado)return null;const e=estado;estado=null;
      for(const [m,o] of e.origen)m.position.copy(o);
      if(!conservar){if(undo.length>e.n0){const primero=undo[e.n0];undo.length=e.n0;restore(primero)}refreshBeds();updateList();updateStats();return null}
      selected=null;updateList();refreshBeds();updateStats();setTimeout(()=>revisarPiezas(e.nuevas.filter(m=>meshes.includes(m)),'corte'),0);
      return e.nuevas;
    }
  };
}
// Casilla «Demostración»: en las herramientas de corte, la vista separada solo funciona con ella marcada.
let demoActiva=false;
function avisarVista(on,cantidad=cantidadVista){window.dispatchEvent(new CustomEvent('bisturi-explosion',{detail:{activa:on,cantidad,vista:on,herramienta:!!vistaHerr,demo:demoActiva}}))}
async function fijarDemo(on){
  demoActiva=!!on;
  if(!vistaHerr)return;
  if(!demoActiva){if(vistaActiva){cerrarVista(false);status('Demostración desactivada: el modelo queda armado.')}else avisarVista(false);return}
  avisarVista(!!vistaActiva);if(!await abrirVista())avisarVista(false);
}
function cerrarVista(conservar=false){if(!vistaActiva)return null;const v=vistaActiva;vistaActiva=null;const r=v.terminar(conservar);avisarVista(false);return r}
let calculandoVista=null,cantidadVista=.5;
// Abre la vista previa del corte de la herramienta activa (también se llama sola al preparar un corte).
async function abrirVista(){
  if(vistaActiva||!vistaHerr||!demoActiva)return !!vistaActiva;
  if(calculandoVista)return calculandoVista;
  calculandoVista=(async()=>{
    if(explode)$('explodeBtn').click();
    const v=vistaHerr;
    status('Calculando la vista previa del corte…');await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,20)));
    if(vistaHerr!==v)return false;
    const r=await v.iniciar();
    if(r===null||vistaHerr!==v&&!r){if(/^Calculando la vista previa/.test($('status').textContent))status('');return false}// se canceló: nada que avisar
    if(r){
      if(vistaHerr!==v){v.terminar(false);return false}
      vistaActiva=v;v.fijar(cantidadVista);avisarVista(true,cantidadVista);
      status(v.texto||'Vista previa del corte lista: toca «Demostración» y mueve el deslizador para ver las piezas separadas. «Hacer el corte» corta; Explosión cierra la vista.');return true}
    if(!/No se pudo|Primero|Solo hay/.test($('status').textContent))status('Con lo que hay ahora no se separaría ninguna pieza: ajusta el corte y vuelve a probar.');
    return false;
  })();
  try{return await calculandoVista}finally{calculandoVista=null}
}
async function rehacerVista(){if(calculandoVista)await calculandoVista;cerrarVista(false);return abrirVista()}
async function alternarVista(){
  if(calculandoVista)return;
  if(!vistaHerr)return $('explodeBtn').click();
  return fijarDemo(!vistaActiva);
}
setupBisturi({THREE,scene,camera,renderer,orbit,root,status,detectFreeZone,applyFreeZone,
  get meshes(){return meshes},get selected(){return selected},
  busy:()=>bedMode||explode||xray,cutWithPlanes,cutFreeShape,vistaPorCorte,marcaDeshacer:()=>undo.length,unirDeshacer:n=>{if(undo.length>n+1)undo.splice(n+1)},registrarVista:v=>{if(vistaHerr===v)return;if(vistaActiva)cerrarVista(false);vistaHerr=v;avisarVista(false)},soltarVista:v=>{if(vistaHerr!==v)return;if(vistaActiva)cerrarVista(false);vistaHerr=null;avisarVista(false)},cerrarVista,abrirVista,rehacerVista,get enVista(){return !!vistaActiva},
  raycastTargets:()=>meshes.filter(m=>m.visible)});
setupCortePlano({THREE,scene,camera,renderer,orbit,TransformControls,status,vistaPorCorte,registrarVista:v=>{if(vistaHerr===v)return;if(vistaActiva)cerrarVista(false);vistaHerr=v;avisarVista(false)},soltarVista:v=>{if(vistaHerr!==v)return;if(vistaActiva)cerrarVista(false);vistaHerr=null;avisarVista(false)},cerrarVista,abrirVista,rehacerVista,get enVista(){return !!vistaActiva},get meshes(){return meshes},get selected(){return selected},busy:()=>bedMode||explode||xray,cutWithPlanes});
// ---------- Separación inteligente: tapa con la estrategia de la cuña ----------
// Cuando la tapa cosida no es segura (bordes muy torcidos, como un pelo rizado), se arma un sólido cerrado
// con la forma de la zona —arriba un poco por fuera del modelo, abajo metido hacia dentro y paredes por el
// borde— y se resta del modelo con la misma operación booleana del Bisturí cuña: lo que queda dentro es la
// pieza y el resto queda con el hueco exacto. Si el sólido se sale del modelo, esa parte no corta nada.
let bvhLib=null;
// Árbol de búsqueda para rayos. Si la biblioteca no está (no cargó), se usa el método normal de
// Three.js: más lento, pero el corte sigue funcionando en vez de fallar.
function crearBVH(geo,opts){
  if(bvhLib?.MeshBVH){try{return new bvhLib.MeshBVH(geo,opts)}catch(e){console.warn('BVH:',e)}}
  const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({side:THREE.DoubleSide})),rc=new THREE.Raycaster();
  return {lento:true,raycastFirst(ray){rc.ray.copy(ray);rc.near=0;rc.far=Infinity;const h=rc.intersectObject(mesh,false)[0];return h?{distance:h.distance,point:h.point,face:h.face,faceIndex:h.faceIndex}:null}};
}
// ---------- Textura después de cortar ----------
// Los modelos con textura (imagen pegada, como el .glb de una figura) guardan coordenadas de textura por
// vértice. Los cortes arman piezas nuevas sin esas coordenadas y se veían negras. Aquí se recuperan: cada
// triángulo de la pieza se busca en la malla original (por sus vértices, o el más cercano si el corte lo
// partió) y toma sus coordenadas. Las tapas del corte (material sin textura) quedan de color liso.
const fuentesUV=new Map(); // textura (uuid) → lista de mallas originales con coordenadas
function registrarFuentesUV(){
  for(const m of meshes){
    const g=m.geometry,uv=g?.attributes?.uv;if(!uv)continue;
    const mats=Array.isArray(m.material)?m.material:[m.material];
    for(const mt of mats){const t=mt?.map;if(!t)continue;let l=fuentesUV.get(t.uuid);if(!l)fuentesUV.set(t.uuid,l=[]);
      if(!l.some(f=>f.pos===g.attributes.position.array))l.push({pos:g.attributes.position.array,idx:g.index?g.index.array:null,uv:uv.array,listo:null})}
  }
}
// Índices de la malla original: vértice por posición exacta y triángulos de cada vértice.
function prepararFuente(F){
  if(F.listo)return F.listo;
  const P=F.pos,I=F.idx,nT=(I?I.length:P.length/3)/3,nV=P.length/3;
  let mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];for(let i=0;i<P.length;i++){const k=i%3;if(P[i]<mn[k])mn[k]=P[i];if(P[i]>mx[k])mx[k]=P[i]}
  const esc=[0,1,2].map(k=>131000/((mx[k]-mn[k])||1));
  const clave=(x,y,z)=>Math.round((x-mn[0])*esc[0])*17179869184+Math.round((y-mn[1])*esc[1])*131072+Math.round((z-mn[2])*esc[2]);
  const porPos=new Map();for(let v=0;v<nV;v++){const k=clave(P[3*v],P[3*v+1],P[3*v+2]);const e=porPos.get(k);if(e===undefined)porPos.set(k,v);else if(Array.isArray(e))e.push(v);else porPos.set(k,[e,v])}
  const vtx=(t,k)=>I?I[3*t+k]:3*t+k;
  const cuenta=new Uint32Array(nV+1);for(let t=0;t<nT;t++)for(let k=0;k<3;k++)cuenta[vtx(t,k)+1]++;
  for(let v=0;v<nV;v++)cuenta[v+1]+=cuenta[v];
  const lista=new Uint32Array(nT*3),pos=cuenta.slice(0,nV);for(let t=0;t<nT;t++)for(let k=0;k<3;k++)lista[pos[vtx(t,k)]++]=t;
  let bvh=null;
  if(bvhLib?.MeshBVH){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));if(I)g.setIndex(new THREE.BufferAttribute(I.slice(),1));bvh=new bvhLib.MeshBVH(g,{indirect:true})}
  return F.listo={clave,porPos,vtx,ini:cuenta,lista,bvh,nT};
}
let restaurandoUV=false;
async function restaurarTexturas(){
  if(restaurandoUV)return;restaurandoUV=true;let reloj=false;
  try{
    registrarFuentesUV();
    const pend=meshes.filter(m=>{if(m.geometry?.attributes?.uv)return false;const mats=Array.isArray(m.material)?m.material:[m.material];return mats.some(mt=>mt?.map&&fuentesUV.has(mt.map.uuid))});
    if(!pend.length)return;
    if(!bvhLib)bvhLib=await import('three-mesh-bvh').catch(()=>null);
    espera(true,'Recuperando la textura…');reloj=true;await pintarEspera();
    for(const m of pend){try{await restaurarUV(m)}catch(e){console.warn('Textura:',e)}}
  }finally{restaurandoUV=false;if(reloj)espera(false)}
}
async function restaurarUV(m){
  const mats=Array.isArray(m.material)?m.material:[m.material];
  let g=m.geometry;const conTextura=i=>!!mats[i]?.map;
  const tex=mats.find(mt=>mt?.map)?.map;const fuentes=fuentesUV.get(tex.uuid)||[];if(!fuentes.length)return;
  const ng=g.index?g.toNonIndexed():g;const P=ng.attributes.position.array,n=P.length/9,uv=new Float32Array(n*6);
  // Fuente: la que contiene exactamente más vértices de muestra de la pieza.
  let F=fuentes[0],L=prepararFuente(F);
  if(fuentes.length>1){let mejor=-1;for(const f of fuentes){const l=prepararFuente(f);let c=0;for(let i=0;i<Math.min(n*3,600);i+=7)if(l.porPos.has(l.clave(P[3*i],P[3*i+1],P[3*i+2])))c++;if(c>mejor){mejor=c;F=f;L=l}}}
  const FU=F.uv,FP=F.pos;
  const triDe=new Int32Array(n).fill(-1);
  if(ng.groups.length){for(const gr of ng.groups)if(conTextura(gr.materialIndex??0))for(let t=gr.start/3;t<(gr.start+gr.count)/3;t++)triDe[t]=0}else if(conTextura(0))triDe.fill(0);
  const q=new THREE.Vector3(),cp={point:new THREE.Vector3(),distance:0,faceIndex:-1};
  const idsDe=k=>{const e=L.porPos.get(k);return e===undefined?null:Array.isArray(e)?e:[e]};
  const v0=new THREE.Vector3(),v1=new THREE.Vector3(),v2=new THREE.Vector3(),bar=new THREE.Vector3(),tri=new THREE.Triangle();
  for(let t=0;t<n;t++){
    if(triDe[t]<0)continue;
    // 1) el mismo triángulo de la malla original (los vértices no cambian donde el corte no pasó)
    const ids=[0,1,2].map(k=>idsDe(L.clave(P[9*t+3*k],P[9*t+3*k+1],P[9*t+3*k+2])));
    let hecho=false;
    if(ids[0]&&ids[1]&&ids[2]){
      buscar:for(const a of ids[0])for(let j=L.ini[a];j<L.ini[a+1];j++){const T=L.lista[j];const tv=[L.vtx(T,0),L.vtx(T,1),L.vtx(T,2)];
        if(ids[1].some(b=>tv.includes(b))&&ids[2].some(c=>tv.includes(c))){
          for(let k=0;k<3;k++){const w=tv.find(x=>ids[k].includes(x));uv[6*t+2*k]=FU[2*w];uv[6*t+2*k+1]=FU[2*w+1]}hecho=true;break buscar}}
    }
    if(hecho||!L.bvh)continue;
    // 2) triángulo partido por el corte: se usa el triángulo original más cercano y se interpola en él
    q.set((P[9*t]+P[9*t+3]+P[9*t+6])/3,(P[9*t+1]+P[9*t+4]+P[9*t+7])/3,(P[9*t+2]+P[9*t+5]+P[9*t+8])/3);
    const r=L.bvh.closestPointToPoint(q,cp);if(!r||cp.faceIndex<0)continue;
    const T=cp.faceIndex,a=L.vtx(T,0),b=L.vtx(T,1),c=L.vtx(T,2);
    v0.fromArray(FP,3*a);v1.fromArray(FP,3*b);v2.fromArray(FP,3*c);tri.set(v0,v1,v2);
    for(let k=0;k<3;k++){q.fromArray(P,9*t+3*k);tri.getBarycoord(q,bar);
      uv[6*t+2*k]=bar.x*FU[2*a]+bar.y*FU[2*b]+bar.z*FU[2*c];uv[6*t+2*k+1]=bar.x*FU[2*a+1]+bar.y*FU[2*b+1]+bar.z*FU[2*c+1]}
  }
  ng.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  if(ng!==g){ng.boundsTree=null;m.geometry=ng;g.dispose()}
  scheduleAcceleration?.();
}
window.addEventListener('bisturi-piezas',()=>{setTimeout(restaurarTexturas,30)});
async function cortarConCunaSep(malla,mask,col,Dpref,reintentar=null){
  const TL=()=>{};
  if(!bvhLib)bvhLib=await import('three-mesh-bvh').catch(()=>null);
  const P=malla.pos,T=malla.tri,nf=T.length/3,nV=P.length/3;
  // Las manchitas sueltas (islas del mismo color con menos del 2 % del área de la isla mayor)
  // no se cortan: se quedan en el resto con su color.
  {const padre=new Int32Array(nf).fill(-1),raiz=x=>{while(padre[x]!==x)x=padre[x]=padre[padre[x]];return x};
   const porV=new Map();for(let f=0;f<nf;f++)if(mask[f]){padre[f]=f;for(let k=0;k<3;k++){const v=T[3*f+k],g=porV.get(v);if(g===undefined)porV.set(v,f);else{const x=raiz(f),y=raiz(g);if(x!==y)padre[x]=y}}}
   const areaF=f=>{const a=T[3*f],b=T[3*f+1],c=T[3*f+2],ux=P[3*b]-P[3*a],uy=P[3*b+1]-P[3*a+1],uz=P[3*b+2]-P[3*a+2],wx=P[3*c]-P[3*a],wy=P[3*c+1]-P[3*a+1],wz=P[3*c+2]-P[3*a+2];return Math.hypot(uy*wz-uz*wy,uz*wx-ux*wz,ux*wy-uy*wx)/2};
   const area=new Map();let maxA=0;for(let f=0;f<nf;f++)if(mask[f]){const r=raiz(f);area.set(r,(area.get(r)||0)+areaF(f))}for(const A of area.values())maxA=Math.max(maxA,A);
   const lim=maxA*.02;let quedan=0;for(let f=0;f<nf;f++)if(mask[f]){if(area.get(raiz(f))<lim)mask[f]=0;else quedan++}
   if(!quedan)return {piezas:[{lado:'resto',malla,color:col}],cuna:'manchas'};}
  // Sin las manchitas, la tapa normal muchas veces ya sale bien.
  if(reintentar&&mask.some((x,i)=>x)){try{const r=reintentar(mask);if(r){r.cuna='sin manchas';TL('reintento ok');return r}}catch(e){TL('reintento falla: '+e.message.slice(0,60))}}
  // Normales por vértice y vecinos dentro de la zona.
  const vn=new Float64Array(nV*3);
  for(let f=0;f<nf;f++){const a=T[3*f],b=T[3*f+1],c=T[3*f+2];
    const ux=P[3*b]-P[3*a],uy=P[3*b+1]-P[3*a+1],uz=P[3*b+2]-P[3*a+2],wx=P[3*c]-P[3*a],wy=P[3*c+1]-P[3*a+1],wz=P[3*c+2]-P[3*a+2];
    const nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;for(const v of [a,b,c]){vn[3*v]+=nx;vn[3*v+1]+=ny;vn[3*v+2]+=nz}}
  const vec=new Map();const une=(a,b)=>{let l=vec.get(a);if(!l)vec.set(a,l=[]);l.push(b)};
  for(let f=0;f<nf;f++)if(mask[f])for(let k=0;k<3;k++){une(T[3*f+k],T[3*f+(k+1)%3]);une(T[3*f+(k+1)%3],T[3*f+k])}
  const norm=v=>{const l=Math.hypot(vn[3*v],vn[3*v+1],vn[3*v+2])||1;vn[3*v]/=l;vn[3*v+1]/=l;vn[3*v+2]/=l};
  for(let v=0;v<nV;v++)norm(v);
  const zona=[...vec.keys()];
  // Normales suavizadas: el fondo no se dobla sobre sí mismo en zonas muy rizadas.
  for(let it=0;it<8;it++){const nuevo=new Float64Array(zona.length*3);
    zona.forEach((v,i)=>{let x=vn[3*v],y=vn[3*v+1],z=vn[3*v+2];for(const w of vec.get(v)){x+=vn[3*w];y+=vn[3*w+1];z+=vn[3*w+2]}nuevo[3*i]=x;nuevo[3*i+1]=y;nuevo[3*i+2]=z});
    zona.forEach((v,i)=>{vn[3*v]=nuevo[3*i];vn[3*v+1]=nuevo[3*i+1];vn[3*v+2]=nuevo[3*i+2];norm(v)})}
  let mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];for(let i=0;i<P.length;i++){const k=i%3;if(P[i]<mn[k])mn[k]=P[i];if(P[i]>mx[k])mx[k]=P[i]}
  const diag=Math.hypot(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2]);
  // Medidas relativas al tamaño de la pieza (el modelo puede venir en metros o en milímetros).
  const D=Dpref>0?Dpref:diag*.03,e=diag*.0015;
  // El modelo con un grupo por color (sirve para los rayos, la revisión y, si hace falta, la operación booleana).
  const orden=[...Array(nf).keys()].sort((a,b)=>col[a]-col[b]),idxM=new Uint32Array(nf*3),cols=[];
  orden.forEach((f,i)=>{idxM[3*i]=T[3*f];idxM[3*i+1]=T[3*f+1];idxM[3*i+2]=T[3*f+2]});
  const geoM=new THREE.BufferGeometry();geoM.setAttribute('position',new THREE.Float32BufferAttribute(Float32Array.from(P),3));geoM.setIndex(new THREE.BufferAttribute(idxM,1));
  for(let i=0;i<nf;){const c=col[orden[i]];let j=i;while(j<nf&&col[orden[j]]===c)j++;geoM.addGroup(3*i,3*(j-i),cols.length);cols.push(c);i=j}
  const bvh=crearBVH(geoM,{maxLeafTris:3,indirect:true});if(!bvh.lento)geoM.boundsTree=bvh;
  // Grosor del modelo bajo cada punto: la cuña nunca llega a menos de la mitad del grosor.
  const prof=new Float64Array(nV).fill(D);
  if(!bvh.lento){const ray=new THREE.Ray(),o=new THREE.Vector3(),d=new THREE.Vector3();
    for(const v of zona){d.set(-vn[3*v],-vn[3*v+1],-vn[3*v+2]);o.set(P[3*v],P[3*v+1],P[3*v+2]).addScaledVector(d,diag*1e-4);ray.set(o,d);
      const h=bvh.raycastFirst(ray,THREE.DoubleSide);if(h)prof[v]=Math.max(Math.min(D,h.distance*.45),Math.min(D,diag*.004))}}
  for(let it=0;it<4;it++){const nuevo=zona.map(v=>{let s=prof[v],n=1;for(const w of vec.get(v)){s+=prof[w];n++}return Math.min(prof[v],s/n)});zona.forEach((v,i)=>prof[v]=nuevo[i])}
  const aristas=new Set(),cl=(a,b)=>a*nV+b;
  for(let f=0;f<nf;f++)if(mask[f])for(let k=0;k<3;k++)aristas.add(cl(T[3*f+k],T[3*f+(k+1)%3]));
  const cuentaCol=new Map();for(let f=0;f<nf;f++){const m=cuentaCol.get(col[f])||[0,0];m[mask[f]?0:1]++;cuentaCol.set(col[f],m)}
  const mayor=k=>[...cuentaCol].sort((a,b)=>b[1][k]-a[1][k])[0][0],cP=mayor(0),cR=mayor(1);

  // 1) Cuña cosida (rápida): la zona tal cual arriba, el fondo metido hacia dentro y paredes desde el borde.
  //    Se acepta solo si el fondo y las paredes no tocan ninguna otra parte del modelo.
  {
    const nuevo=new Int32Array(nV).fill(-1);let n2=nV;for(const v of zona)nuevo[v]=n2++;
    const pos=new Float32Array(n2*3);pos.set(P);
    for(const v of zona){const w=nuevo[v];for(let k=0;k<3;k++)pos[3*w+k]=P[3*v+k]-prof[v]*vn[3*v+k]}
    const pieza=[],resto=[],colP=[],colR=[],extra=[];
    for(let f=0;f<nf;f++){const a=T[3*f],b=T[3*f+1],c=T[3*f+2];
      if(!mask[f]){resto.push(a,b,c);colR.push(col[f]);continue}
      pieza.push(a,b,c);colP.push(col[f]);const A=nuevo[a],B=nuevo[b],C=nuevo[c];
      pieza.push(C,B,A);colP.push(cP);resto.push(A,B,C);colR.push(cR);extra.push(A,B,C);
      for(const [x,y] of [[a,b],[b,c],[c,a]]){if(aristas.has(cl(y,x)))continue;const X=nuevo[x],Y=nuevo[y];
        pieza.push(y,x,X,y,X,Y);colP.push(cP,cP);resto.push(X,x,y,Y,X,y);colR.push(cR,cR);extra.push(y,x,X,y,X,Y)}}
    let choca=!bvh;
    if(bvh&&bvhLib.ExtendedTriangle){
      const t1=new bvhLib.ExtendedTriangle(),caja=new THREE.Box3(),V=(i,out)=>out.set(pos[3*i],pos[3*i+1],pos[3*i+2]);
      const ix=geoM.index.array;
      for(let i=0;i<extra.length&&!choca;i+=3){
        const a=extra[i],b=extra[i+1],c=extra[i+2];V(a,t1.a);V(b,t1.b);V(c,t1.c);t1.needsUpdate=true;
        caja.makeEmpty().expandByPoint(t1.a).expandByPoint(t1.b).expandByPoint(t1.c);
        bvh.shapecast({intersectsBounds:bx=>bx.intersectsBox(caja),intersectsTriangle:(tri,ti)=>{
          const p=ix[3*ti],q=ix[3*ti+1],r=ix[3*ti+2];
          if(p===a||p===b||p===c||q===a||q===b||q===c||r===a||r===b||r===c)return false;
          if(tri.intersectsTriangle(t1)){choca=true;return true}return false}});
      }
    }
    TL(choca?'cosida choca':'cosida ok');
    if(!choca){
      const compactar=(tri,cc)=>{const mapa=new Int32Array(n2).fill(-1),lista=[];const t=Uint32Array.from(tri,v=>{if(mapa[v]<0){mapa[v]=lista.length;lista.push(v)}return mapa[v]});
        const p=new Float32Array(lista.length*3);lista.forEach((v,i)=>{p[3*i]=pos[3*v];p[3*i+1]=pos[3*v+1];p[3*i+2]=pos[3*v+2]});return {malla:{pos:p,tri:t},color:Int16Array.from(cc)}};
      geoM.dispose();
      const P1=compactar(pieza,colP),R1=compactar(resto,colR);
      return {piezas:[{lado:'seleccion',malla:P1.malla,color:P1.color},{lado:'resto',malla:R1.malla,color:R1.color}],cuna:'cosida'};
    }
  }

  // 2) Cuña con operación booleana (como el Bisturí cuña): sólido cerrado que asoma un poco por fuera;
  //    lo que queda dentro es la pieza y el resto queda con el hueco exacto. Para que sea rápida en mallas
  //    grandes, la operación se hace solo con las caras cercanas a la cuña; las lejanas pasan tal cual al resto.
  const csg=await loadCSG();
  // La zona puede tener varias islas sueltas (manchas del mismo color): cada grupo de islas cercanas
  // se resuelve por separado, con solo las caras de su alrededor.
  const padre=new Int32Array(nf).fill(-1),raiz=x=>{while(padre[x]!==x)x=padre[x]=padre[padre[x]];return x};
  {const porV=new Map();for(let f=0;f<nf;f++)if(mask[f]){padre[f]=f;for(let k=0;k<3;k++){const v=T[3*f+k],g=porV.get(v);if(g===undefined)porV.set(v,f);else{const x=raiz(f),y=raiz(g);if(x!==y)padre[x]=y}}}}
  const islas=new Map();for(let f=0;f<nf;f++)if(mask[f]){const r=raiz(f);let l=islas.get(r);if(!l)islas.set(r,l=[]);l.push(f)}
  const q=new THREE.Vector3(),grupos=[...islas.values()].map(caras=>{const b=new THREE.Box3();for(const f of caras)for(let k=0;k<3;k++){const v=T[3*f+k];b.expandByPoint(q.set(P[3*v],P[3*v+1],P[3*v+2]));b.expandByPoint(q.set(P[3*v]-prof[v]*vn[3*v],P[3*v+1]-prof[v]*vn[3*v+1],P[3*v+2]-prof[v]*vn[3*v+2]))}
    b.expandByScalar(Math.max(diag*.012,b.getSize(q).length()*.15));return {caras,b}});
  // Se juntan los grupos cuyas cajas se tocan.
  for(let cambio=true;cambio;){cambio=false;for(let i=0;i<grupos.length;i++)for(let j=i+1;j<grupos.length;j++)if(grupos[i].b.intersectsBox(grupos[j].b)){grupos[i].caras.push(...grupos[j].caras);grupos[i].b.union(grupos[j].b);grupos.splice(j,1);j--;cambio=true}}
  const dueño=new Int32Array(nf).fill(-1),tb=new THREE.Box3();
  for(let f=0;f<nf;f++){tb.makeEmpty();for(let k=0;k<3;k++){const v=T[3*f+k];tb.expandByPoint(q.set(P[3*v],P[3*v+1],P[3*v+2]))}for(let g=0;g<grupos.length;g++)if(tb.intersectsBox(grupos[g].b)){dueño[f]=g;break}}
  const sopaP=[],cP2=[],sopaR=[],cR2=[];
  const ray=new THREE.Ray(),dirs=[new THREE.Vector3(.31,.82,.48).normalize(),new THREE.Vector3(-.67,.21,.71).normalize(),new THREE.Vector3(.52,-.63,-.57).normalize()];
  const dentro=(x,y,z)=>{let n=0;for(const d of dirs){ray.origin.set(x,y,z);ray.direction.copy(d);const h=bvh.raycastFirst(ray,THREE.DoubleSide);if(h&&h.face&&d.dot(h.face.normal)>0)n++}return n>=2};
  const ev=new csg.Evaluator();ev.attributes=['position'];ev.useGroups=true;
  let nCand=0;
  for(let g=0;g<grupos.length;g++){
    if(g%4===0)await new Promise(r=>setTimeout(r,0));
    const enG=new Uint8Array(nf);for(const f of grupos[g].caras)enG[f]=1;
    // Cuña de este grupo: arriba un poco por fuera, abajo hacia dentro y paredes por el borde.
    const idx=new Map(),vs=[];for(const f of grupos[g].caras)for(let k=0;k<3;k++){const v=T[3*f+k];if(!idx.has(v)){idx.set(v,vs.length);vs.push(v)}}
    const nS=vs.length,sp=new Float32Array(nS*6);
    vs.forEach((v,i)=>{for(let k=0;k<3;k++){sp[3*i+k]=P[3*v+k]+e*vn[3*v+k];sp[3*(nS+i)+k]=P[3*v+k]-prof[v]*vn[3*v+k]}});
    const st=[];
    for(const f of grupos[g].caras){const a=T[3*f],b=T[3*f+1],c=T[3*f+2],A=idx.get(a),B=idx.get(b),C=idx.get(c);
      st.push(A,B,C, nS+C,nS+B,nS+A);
      for(const [x,y] of [[a,b],[b,c],[c,a]]){if(aristas.has(cl(y,x)))continue;const X=idx.get(x),Y=idx.get(y);st.push(Y,X,nS+X, Y,nS+X,nS+Y)}}
    const geoS=new THREE.BufferGeometry();geoS.setAttribute('position',new THREE.BufferAttribute(sp,3));geoS.setIndex(st);geoS.addGroup(0,st.length,0);
    // Caras cercanas de este grupo, con un grupo por color.
    const ordenN=orden.filter(f=>dueño[f]===g),idxN=new Uint32Array(ordenN.length*3),colsN=[];
    ordenN.forEach((f,i)=>{idxN[3*i]=T[3*f];idxN[3*i+1]=T[3*f+1];idxN[3*i+2]=T[3*f+2]});
    const geoN=new THREE.BufferGeometry();geoN.setAttribute('position',geoM.attributes.position);geoN.setIndex(new THREE.BufferAttribute(idxN,1));
    for(let i=0;i<ordenN.length;){const c=col[ordenN[i]];let j=i;while(j<ordenN.length&&col[ordenN[j]]===c)j++;geoN.addGroup(3*i,3*(j-i),colsN.length);colsN.push(c);i=j}
    const matsN=colsN.map(c=>{const m=new THREE.MeshBasicMaterial();m.userData.col=c;return m}),matS=new THREE.MeshBasicMaterial();matS.userData.col=-1;
    const An=new csg.Brush(geoN,matsN),S=new csg.Brush(geoS,[matS]);An.updateMatrixWorld(true);S.updateMatrixWorld(true);
    const [rI,rD,rU]=ev.evaluate(An,S,[csg.INTERSECTION,csg.SUBTRACTION,csg.ADDITION],[new csg.Brush(),new csg.Brush(),new csg.Brush()]);
    const recorrer=(res,fn)=>{const gg=res.geometry,p=gg.attributes.position,ix=gg.index,n=(ix?ix.count:p.count)/3,mats=Array.isArray(res.material)?res.material:[res.material];
      const colDe=new Int32Array(n).fill(-1);for(const gr of gg.groups){const c=mats[gr.materialIndex??0]?.userData?.col;for(let f=gr.start/3;f<Math.min(n,(gr.start+gr.count)/3);f++)colDe[f]=c??-1}
      for(let f=0;f<n;f++){const t=[];for(let k=0;k<3;k++){const v=ix?ix.getX(3*f+k):3*f+k;t.push(p.getX(v),p.getY(v),p.getZ(v))}fn(t,colDe[f])}};
    const cand=[];
    recorrer(rI,(t,c)=>{if(c>=0){sopaP.push(...t);cP2.push(c)}else cand.push(t)});
    recorrer(rD,(t,c)=>{if(c>=0){sopaR.push(...t);cR2.push(c)}});
    recorrer(rU,(t,c)=>{if(c<0)cand.push(t)});
    for(const r of [rI,rD,rU])r.geometry.dispose();geoS.dispose();geoN.setIndex(null);An.geometry.boundsTree=null;
    // Las caras de la cuña se clasifican contra el modelo COMPLETO: las de dentro son la tapa de las dos piezas.
    nCand+=cand.length;
    for(const t of cand){
      if(!dentro((t[0]+t[3]+t[6])/3,(t[1]+t[4]+t[7])/3,(t[2]+t[5]+t[8])/3))continue;
      sopaP.push(...t);cP2.push(cP);
      sopaR.push(t[0],t[1],t[2],t[6],t[7],t[8],t[3],t[4],t[5]);cR2.push(cR);
    }
  }
  // La operación booleana deja uniones en T (un lado de una arista partido y el otro no): se cosen
  // y se quitan los triángulos repetidos, solo en la parte cercana (la lejana no cambia).
  const id4=new THREE.Matrix4(),escala=1e6/(diag||1);
  const coser=(sopa,cc)=>{if(!cc.length)return {sopa,cc};let g=geometryFromSoup(Float32Array.from(sopa),Int16Array.from(cc),id4);
    for(let k=0;k<3;k++){const g2=repararUnionesT(THREE,g);g.dispose();g=g2}
    const g3=limpiarCosturas(g,escala);if(g3!==g)g.dispose();g=g3;
    const p=g.attributes.position,ix=g.index,n=(ix?ix.count:p.count)/3,out=new Float32Array(n*9),c2=new Int16Array(n);
    for(const gr of g.groups)for(let f=gr.start/3;f<Math.min(n,(gr.start+gr.count)/3);f++)c2[f]=gr.materialIndex??0;
    for(let f=0;f<n;f++)for(let k=0;k<3;k++){const v=ix?ix.getX(3*f+k):3*f+k;out[9*f+3*k]=p.getX(v);out[9*f+3*k+1]=p.getY(v);out[9*f+3*k+2]=p.getZ(v)}
    g.dispose();return {sopa:out,cc:c2}};
  const cP3=coser(sopaP,cP2),cR3=coser(sopaR,cR2);
  sopaP.length=0;cP2.length=0;sopaR.length=0;cR2.length=0;
  for(let i=0;i<cP3.cc.length;i++){for(let k=0;k<9;k++)sopaP.push(cP3.sopa[9*i+k]);cP2.push(cP3.cc[i])}
  for(let i=0;i<cR3.cc.length;i++){for(let k=0;k<9;k++)sopaR.push(cR3.sopa[9*i+k]);cR2.push(cR3.cc[i])}
  TL('costuras');
  // Las caras lejanas pasan al resto sin tocarlas.
  for(let f=0;f<nf;f++)if(dueño[f]<0){for(let k=0;k<3;k++){const v=T[3*f+k];sopaR.push(P[3*v],P[3*v+1],P[3*v+2])}cR2.push(col[f])}
  geoM.dispose();
  const aMalla=(sopa,cc)=>{const s=soldarNucleo(Float32Array.from(sopa));return {malla:s.malla,color:Int16Array.from(s.origen,f=>cc[f])}};
  if(!cP2.length)throw new Error('La cuña no encontró material en esa zona.');
  const pieza=aMalla(sopaP,cP2),resto=aMalla(sopaR,cR2);
  TL('booleana local grupos='+grupos.length+' cand='+nCand);
  return {piezas:[{lado:'seleccion',malla:pieza.malla,color:pieza.color},...(resto.malla.tri.length?[{lado:'resto',malla:resto.malla,color:resto.color}]:[])],cuna:'booleana'};
}
const ctxIntel={get topeDeshacer(){return undo.at(-1)},get topeRehacer(){return redo.at(-1)},figuraPequena,cortarConCuna:cortarConCunaSep,THREE,scene,camera,renderer,orbit,TransformControls,status,espera:(on,t)=>espera(on,t),get modoVista(){return modoVista()},ocupadoSinVista:()=>bedMode||explode,registrarVista:v=>{if(vistaHerr===v)return;if(vistaActiva)cerrarVista(false);vistaHerr=v;avisarVista(false)},soltarVista:v=>{if(vistaHerr!==v)return;if(vistaActiva)cerrarVista(false);vistaHerr=null;avisarVista(false)},cerrarVista,abrirVista,rehacerVista,get enVista(){return !!vistaActiva},soupInFrame,faceColorKeys,faceMaterials,
  get meshes(){return meshes},get selected(){return selected},seleccionar:m=>{selected=m;updateList()},busy:()=>bedMode||explode||xray,
  revisar:l=>revisarPiezas(l,'corte'),pintarPieza:(m,hex)=>pintarPiezaEntera(m,hex,{guardar:false,callado:true}),refrescarLista:()=>updateList(),
  onActivo:on=>{if(on){(transform.detach(),gizmoTarget=null);clearSurfaceOverlays()}setTimeout(sincronizarCorte,0)},
  aplicar(target,partes,nombre=i=>`Objeto ${i+1}`){
    if(!meshes.includes(target)||!target.parent)throw Error('la pieza ya no está en el proyecto.');
    save();(transform.detach(),gizmoTarget=null);target.updateWorldMatrix(true,false);
    const inv=target.matrixWorld.clone().invert(),srcMats=Array.isArray(target.material)?target.material:[target.material];
    const nuevas=partes.map((p,i)=>{
      let n=0;for(const x of p.mallas)n+=x.malla.tri.length/3;
      const sopa=new Float32Array(n*9),col=new Int16Array(n);let k=0;
      for(const x of p.mallas){const P=x.malla.pos,T=x.malla.tri;for(let f=0;f<T.length/3;f++){for(let j=0;j<3;j++){const v=T[3*f+j];sopa[9*k+3*j]=P[3*v];sopa[9*k+3*j+1]=P[3*v+1];sopa[9*k+3*j+2]=P[3*v+2]}col[k++]=Math.min(srcMats.length-1,(x.col?x.col[f]:0)&63)}}
      // Modelo con color por vértice (por ejemplo, una textura ya pasada al modelo): cada pieza toma
      // el color medio de su zona, que es como se imprimirá.
      const mats=srcMats.map(q=>{const c=q.clone();if(p.color&&(c.vertexColors||c.map)){c.vertexColors=false;c.map=null;c.normalMap=null;c.roughnessMap=null;c.metalnessMap=null;c.aoMap=null;c.emissiveMap=null;c.color.setRGB(...p.color);c.needsUpdate=true}return c});
      const obj=new THREE.Mesh(geometryFromSoup(sopa,col,inv),mats);obj.name=nombre(i);
      obj.position.copy(target.position);obj.quaternion.copy(target.quaternion);obj.scale.copy(target.scale);target.parent.add(obj);
      basePositions.set(obj.uuid,obj.position.clone());originalMaterials.set(obj.uuid,obj.material);return obj});
    target.removeFromParent();meshes.splice(meshes.indexOf(target),1,...nuevas);
    for(const b of beds){b.items=b.items.filter(id=>id!==target.uuid);delete b.placements[target.uuid]}
    selected=null;cutPair=[];syncResultButtons();dirty=true;refreshBeds();updateList();updateStats();applyVisualState?.();
    // Piezas metidas dentro de otras (modelos hechos con partes que se cruzan, como los de Tinkercad):
    // se restan de la pieza que las contiene para que esta quede con su hueco.
    espera(true,'Revisando las piezas…');
    setTimeout(async()=>{try{await pintarEspera();try{await restarIncrustadas(nuevas)}catch(e){console.warn('Huecos:',e);status('Separación hecha, pero no se pudieron abrir los huecos de las piezas metidas: '+e.message)}revisarPiezas(nuevas,'corte')}finally{espera(false)}},0);
  }};
// ---- Huecos para piezas metidas dentro de otras (Separación inteligente) ----
// Triángulos de una pieza en su propio espacio (todas las piezas de una separación comparten posición).
function trisDe(m){const g=m.geometry,p=g.attributes.position,ix=g.index,n=(ix?ix.count:p.count)/3,t=new Float32Array(n*9);
  for(let f=0;f<n;f++)for(let k=0;k<3;k++){const v=ix?ix.getX(3*f+k):3*f+k;t[9*f+3*k]=p.getX(v);t[9*f+3*k+1]=p.getY(v);t[9*f+3*k+2]=p.getZ(v)}return t}
function volumenTris(t){let v=0;for(let i=0;i<t.length;i+=9)v+=t[i]*(t[i+4]*t[i+8]-t[i+5]*t[i+7])-t[i+1]*(t[i+3]*t[i+8]-t[i+5]*t[i+6])+t[i+2]*(t[i+3]*t[i+7]-t[i+4]*t[i+6]);return Math.abs(v/6)}
function cajaTris(t){const a=[Infinity,Infinity,Infinity],b=[-Infinity,-Infinity,-Infinity];for(let i=0;i<t.length;i++){const k=i%3;if(t[i]<a[k])a[k]=t[i];if(t[i]>b[k])b[k]=t[i]}return {a,b}}
// ¿El punto está dentro del sólido? (cuenta cuántas caras cruza un rayo; impar = dentro)
// Rayos en una dirección fija contra muchos triángulos: se reparten en una rejilla sobre el plano
// perpendicular al rayo, y cada rayo solo prueba los triángulos de su casilla (mismo cálculo que dentroDe).
function rayosRapidos(t,d){
  const n=t.length/9,a=Math.abs(d[0])<.9?[1,0,0]:[0,1,0],u=[d[1]*a[2]-d[2]*a[1],d[2]*a[0]-d[0]*a[2],d[0]*a[1]-d[1]*a[0]],lu=Math.hypot(...u);u[0]/=lu;u[1]/=lu;u[2]/=lu;
  const v=[d[1]*u[2]-d[2]*u[1],d[2]*u[0]-d[0]*u[2],d[0]*u[1]-d[1]*u[0]],pu=new Float32Array(3*n),pv=new Float32Array(3*n);
  let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
  for(let f=0;f<n;f++)for(let k=0;k<3;k++){const i=9*f+3*k,x=t[i],y=t[i+1],z=t[i+2],a1=x*u[0]+y*u[1]+z*u[2],b1=x*v[0]+y*v[1]+z*v[2];pu[3*f+k]=a1;pv[3*f+k]=b1;if(a1<u0)u0=a1;if(a1>u1)u1=a1;if(b1<v0)v0=b1;if(b1>v1)v1=b1}
  const G=Math.max(1,Math.min(512,Math.ceil(Math.sqrt(n/4)))),su=(u1-u0)/G||1,sv=(v1-v0)/G||1,cu=x=>Math.min(G-1,Math.max(0,Math.floor((x-u0)/su))),cv=x=>Math.min(G-1,Math.max(0,Math.floor((x-v0)/sv)));
  const cuenta=new Uint32Array(G*G+1),rango=new Int32Array(4*n);
  for(let f=0;f<n;f++){const a0=cu(Math.min(pu[3*f],pu[3*f+1],pu[3*f+2])),a1=cu(Math.max(pu[3*f],pu[3*f+1],pu[3*f+2])),b0=cv(Math.min(pv[3*f],pv[3*f+1],pv[3*f+2])),b1=cv(Math.max(pv[3*f],pv[3*f+1],pv[3*f+2]));
    rango[4*f]=a0;rango[4*f+1]=a1;rango[4*f+2]=b0;rango[4*f+3]=b1;for(let b=b0;b<=b1;b++)for(let c=a0;c<=a1;c++)cuenta[b*G+c+1]++}
  for(let i=1;i<cuenta.length;i++)cuenta[i]+=cuenta[i-1];
  const lista=new Uint32Array(cuenta[G*G]),pos=cuenta.slice();
  for(let f=0;f<n;f++)for(let b=rango[4*f+2];b<=rango[4*f+3];b++)for(let c=rango[4*f];c<=rango[4*f+1];c++)lista[pos[b*G+c]++]=f;
  return q=>{const a1=q[0]*u[0]+q[1]*u[1]+q[2]*u[2],b1=q[0]*v[0]+q[1]*v[1]+q[2]*v[2];if(a1<u0||a1>u1||b1<v0||b1>v1)return false;
    const id=cv(b1)*G+cu(a1);let c=0;
    for(let s=cuenta[id];s<cuenta[id+1];s++){const i=9*lista[s],e1x=t[i+3]-t[i],e1y=t[i+4]-t[i+1],e1z=t[i+5]-t[i+2],e2x=t[i+6]-t[i],e2y=t[i+7]-t[i+1],e2z=t[i+8]-t[i+2];
      const px=d[1]*e2z-d[2]*e2y,py=d[2]*e2x-d[0]*e2z,pz=d[0]*e2y-d[1]*e2x,det=e1x*px+e1y*py+e1z*pz;if(Math.abs(det)<1e-12)continue;
      const inv=1/det,sx=q[0]-t[i],sy=q[1]-t[i+1],sz=q[2]-t[i+2],uu=(sx*px+sy*py+sz*pz)*inv;if(uu<0||uu>1)continue;
      const qx=sy*e1z-sz*e1y,qy=sz*e1x-sx*e1z,qz=sx*e1y-sy*e1x,w=(d[0]*qx+d[1]*qy+d[2]*qz)*inv;if(w<0||uu+w>1)continue;
      if((e2x*qx+e2y*qy+e2z*qz)*inv>0)c++}
    return c%2===1}
}
function dentroDe(t,q,d){let c=0;
  for(let i=0;i<t.length;i+=9){const e1x=t[i+3]-t[i],e1y=t[i+4]-t[i+1],e1z=t[i+5]-t[i+2],e2x=t[i+6]-t[i],e2y=t[i+7]-t[i+1],e2z=t[i+8]-t[i+2];
    const px=d[1]*e2z-d[2]*e2y,py=d[2]*e2x-d[0]*e2z,pz=d[0]*e2y-d[1]*e2x,det=e1x*px+e1y*py+e1z*pz;if(Math.abs(det)<1e-12)continue;
    const inv=1/det,sx=q[0]-t[i],sy=q[1]-t[i+1],sz=q[2]-t[i+2],u=(sx*px+sy*py+sz*pz)*inv;if(u<0||u>1)continue;
    const qx=sy*e1z-sz*e1y,qy=sz*e1x-sx*e1z,qz=sx*e1y-sy*e1x,w=(d[0]*qx+d[1]*qy+d[2]*qz)*inv;if(w<0||u+w>1)continue;
    if((e2x*qx+e2y*qy+e2z*qz)*inv>0)c++}
  return c%2===1}
// ¿La pieza chica (ts) se mete dentro de la grande (tl)? Se prueban puntos de su superficie un poco
// hacia su interior: si solo se tocan (como el tallo y el sombrero del hongo) esos puntos quedan fuera.
function estaMetida(Sd,Ld,diag){
  const ts=Sd.t,tl=Ld.t,rayos=Ld.rayos||(Ld.rayos=[0,1].map(k=>rayosRapidos(tl,[[.5774,.5773,.5775],[-.6,.48,.64]][k])));
  const n=ts.length/9,eps=Math.max(.02,diag*3e-4),dirs=[[.5774,.5773,.5775],[-.6,.48,.64]],cl=cajaTris(tl);
  // puntos repartidos por la superficie según el área (también en caras grandes, como las de una aleta)
  const area=new Float64Array(n);let A=0;
  for(let f=0;f<n;f++){const i=9*f,ux=ts[i+3]-ts[i],uy=ts[i+4]-ts[i+1],uz=ts[i+5]-ts[i+2],vx=ts[i+6]-ts[i],vy=ts[i+7]-ts[i+1],vz=ts[i+8]-ts[i+2];area[f]=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)/2;A+=area[f]}
  const muestras=600;let dentro=0,total=0,semilla=1;const azar=()=>(semilla=(semilla*16807)%2147483647)/2147483647;
  for(let f=0;f<n;f++){if(!area[f])continue;const i=9*f,cuantas=Math.floor(area[f]/A*muestras+azar());if(!cuantas)continue;
    const ux=ts[i+3]-ts[i],uy=ts[i+4]-ts[i+1],uz=ts[i+5]-ts[i+2],vx=ts[i+6]-ts[i],vy=ts[i+7]-ts[i+1],vz=ts[i+8]-ts[i+2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz);nx/=l;ny/=l;nz/=l;
    for(let k=0;k<cuantas;k++){let a=azar(),b=azar();if(a+b>1){a=1-a;b=1-b}
      const q=[ts[i]+a*ux+b*vx-nx*eps,ts[i+1]+a*uy+b*vy-ny*eps,ts[i+2]+a*uz+b*vz-nz*eps];total++;
      if(q[0]<cl.a[0]||q[1]<cl.a[1]||q[2]<cl.a[2]||q[0]>cl.b[0]||q[1]>cl.b[1]||q[2]>cl.b[2])continue;
      if(rayos[0](q)&&rayos[1](q))dentro++}}
  return dentro>=Math.max(3,total*.01)}
// Limpieza tras la resta (igual que en el bisturí): cose las grietas del booleano y se queda con la versión sin defectos.
async function limpiarResta(geo){
  const malos=g=>{const q=analyzeMeshGeometry(g,{tolerance:1e-6,maxTriangles:4000000,degenerateEdges:true});return q.level==='unknown'?Infinity:q.boundary+q.nonManifold+q.winding};
  let mejor=geo,mm=malos(geo);const prueba=x=>{const v=malos(x);if(v<mm){if(mejor!==geo)mejor.dispose();mejor=x;mm=v}else if(x!==mejor&&x!==geo)x.dispose()};
  for(const e of [1e4,1e3]){if(!mm)break;prueba(limpiarCosturas(geo,e))}
  if(mm){let g2=mejor;for(let k=0;k<3;k++){const g3=repararUnionesT(THREE,g2);if(g2!==mejor&&g2!==geo)g2.dispose();g2=g3}
    try{const r=await repararMalla(THREE,g2);prueba(r.geometry)}catch(e){console.warn(e)}prueba(g2)}
  return {geo:mejor,defectos:mm}}
// ---------- Reloj de arena mientras se corta ----------
// La animación es solo de CSS (giro con transform): el navegador la sigue moviendo aunque el cálculo
// tenga ocupada la página. Se puede pedir varias veces; se quita cuando todos los que la pidieron terminan.
let esperas=0,esperaAuto=false,ultimoAuto=0;
// También sale solo cuando un aviso termina en «…» (trabajo en curso) y se quita con el siguiente
// aviso que no lo hace. Si la página queda libre (sin trabajo) unos segundos, se quita igual.
function esperaPorAviso(t){
  const trabajando=/…\s*$/.test(t||'');
  if(trabajando){esperaAuto=true;ultimoAuto=performance.now();mostrarEspera(t.replace(/^Reparando: /,''))}
  else if(esperaAuto){esperaAuto=false;mostrarEspera()}
}
{let antes=performance.now(),libre=0;setInterval(()=>{const ahora=performance.now(),dt=ahora-antes;antes=ahora;
  if(esperaAuto){libre=dt<900?libre+dt:0;if(libre>6000&&ahora-ultimoAuto>6000){esperaAuto=false;libre=0;mostrarEspera()}}else libre=0},500)}
function espera(on,texto){
  let el=document.getElementById('esperaCorte');
  if(!el){el=document.createElement('div');el.id='esperaCorte';el.className='espera-corte';el.setAttribute('role','status');el.setAttribute('aria-live','polite');
    el.innerHTML='<div class="espera-caja"><svg class="espera-reloj" viewBox="0 0 48 64" aria-hidden="true"><path d="M8 4h32M8 60h32" /><path d="M12 4c0 14 10 18 12 28-2 10-12 14-12 28h24c0-14-10-18-12-28 2-10 12-14 12-28z" class="espera-vidrio"/><path d="M16 14h16c-2 6-6 9-8 12-2-3-6-6-8-12z" class="espera-arena"/><path d="M15 56c2-7 6-9 9-10 3 1 7 3 9 10z" class="espera-arena"/></svg><span class="espera-texto"></span></div>';
    ($('escenaVista')||document.body).append(el)}
  esperas=Math.max(0,esperas+(on?1:-1));
  mostrarEspera(on?texto:null);
}
function mostrarEspera(texto){
  if(!document.getElementById('esperaCorte')){if(!esperaAuto)return;espera(true,texto);esperas--}
  const el=document.getElementById('esperaCorte');
  if(texto)el.querySelector('.espera-texto').textContent=texto;
  el.hidden=!(esperas||esperaAuto);
}
window.bisturiEspera=espera;
const pintarEspera=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,30)));
async function restarIncrustadas(lista){
  if(lista.length<2)return;
  const datos=lista.map(m=>{const t=trisDe(m);return {m,t,vol:volumenTris(t),caja:cajaTris(t)}});
  let diag=0;for(const d of datos)diag=Math.max(diag,Math.hypot(d.caja.b[0]-d.caja.a[0],d.caja.b[1]-d.caja.a[1],d.caja.b[2]-d.caja.a[2]));
  const toca=(a,b)=>[0,1,2].every(k=>a.caja.a[k]<b.caja.b[k]&&b.caja.a[k]<a.caja.b[k]);
  // Las piezas que salieron de cortar una misma malla comparten el borde del corte (vértices en el mismo
  // sitio): esas nunca se meten una en otra y no se comparan. Solo se miran las partes sueltas que se cruzan.
  const q=Math.max(1e-4,diag*1e-6),claves=t=>{const c=new Set();for(let i=0;i<t.length;i+=3)c.add(Math.round(t[i]/q)+','+Math.round(t[i+1]/q)+','+Math.round(t[i+2]/q));return c};
  const clavesDe=d=>d.claves||(d.claves=claves(d.t));
  const comparten=(A,B)=>{let n=0;const ca=clavesDe(A),cb=clavesDe(B),[a,b]=ca.size<cb.size?[ca,cb]:[cb,ca];for(const k of a)if(b.has(k)&&++n>=3)return true;return false};
  // Solo se abre el hueco si las dos piezas son sólidos cerrados: si no, la resta fallaría igual. Se mira
  // primero (es lo barato) y solo en esos pares se busca si una está metida en la otra. El análisis de
  // cada pieza queda guardado y la revisión de errores de después lo reutiliza.
  const cerrada=d=>{if(d.cerrada===undefined){const r=problemasDe(d.m);d.cerrada=!!r&&!r.n}return d.cerrada};
  const restar=new Map();
  for(let i=0;i<datos.length;i++)for(let j=i+1;j<datos.length;j++){const A=datos[i],B=datos[j];if(!toca(A,B))continue;
    const [S,L]=A.vol<B.vol?[A,B]:[B,A];if(!cerrada(L)||!cerrada(S)||comparten(A,B))continue;
    if(estaMetida(S,L,diag)){if(!restar.has(L))restar.set(L,[]);restar.get(L).push(S)}}
  if(!restar.size)return;
  const totalHuecos=[...restar.values()].reduce((s,l)=>s+l.length,0);let nHueco=0,hechos=0,fallos=0;
  espera(true,'Abriendo huecos de piezas metidas…');await pintarEspera();
  try{
  status('Abriendo el hueco de las piezas metidas dentro de otras…');
  const csg=await loadCSG(),ev=new csg.Evaluator();ev.attributes=['position'];ev.useGroups=true;
  const soldar=src=>{const p=src.attributes.position,ix=src.index,n=ix?ix.count:p.count,mapa=new Map(),pos=[],idx=new Uint32Array(n);
    for(let i=0;i<n;i++){const v=ix?ix.getX(i):i,x=p.getX(v),y=p.getY(v),z=p.getZ(v),k=x+','+y+','+z;let j=mapa.get(k);if(j===undefined){j=pos.length/3;mapa.set(k,j);pos.push(x,y,z)}idx[i]=j}
    const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));o.setIndex(new THREE.BufferAttribute(idx,1));
    if(src.groups.length)for(const gr of src.groups)o.addGroup(gr.start,gr.count,gr.materialIndex);else o.addGroup(0,n,0);return o};
  
  for(const [L,lista2] of restar){
    const mats=Array.isArray(L.m.material)?L.m.material:[L.m.material];
    // las paredes del hueco son de la pieza que lo recibe: toman su color principal
    const area=new Map();for(const gr of (L.m.geometry.groups.length?L.m.geometry.groups:[{count:1,materialIndex:0}]))area.set(gr.materialIndex,(area.get(gr.materialIndex)||0)+gr.count);
    const principal=mats[[...area.entries()].sort((a,b)=>b[1]-a[1])[0][0]]||mats[0];
    // de una en una; si una resta deja defectos se prueba con la pieza un pelo más grande o corrida,
    // y si aun así no sale limpia, esa pieza se salta (la malla nunca queda dañada)
    let geo=L.m.geometry,mat=mats,alguna=false;
    for(const S of lista2){let ok=null;nHueco++;status(`Abriendo huecos de piezas metidas: ${nHueco} de ${totalHuecos}…`);await new Promise(r=>setTimeout(r,0));
      // variantes: tal cual y luego movida, girada o agrandada en centésimas de milímetro (no se nota al imprimir)
      let sem=7;const az=()=>((sem=(sem*16807)%2147483647)/2147483647)*2-1;
      const variantes=[[1,0,0]];for(let k=1;k<4;k++)variantes.push([1+.0002+.0006*Math.abs(az()),.008*az(),.0003*az()]);
      for(const [esc,dx,giro] of variantes){
        const gS=soldar(S.m.geometry);if(esc!==1||dx||giro){gS.computeBoundingBox();const c=gS.boundingBox.getCenter(new THREE.Vector3());gS.translate(-c.x,-c.y,-c.z);gS.scale(esc,esc,esc);gS.rotateX(giro);gS.rotateY(-giro*.7);gS.rotateZ(giro*.4);gS.translate(c.x+dx,c.y-dx*.6,c.z+dx*.3)}
        const a=new csg.Brush(soldar(geo),mat),b=new csg.Brush(gS,principal);a.updateMatrixWorld(true);b.updateMatrixWorld(true);
        const res=ev.evaluate(a,b,csg.SUBTRACTION),r=await limpiarResta(res.geometry);
        
        if(!r.defectos&&r.geo.attributes.position?.count>=9){const lm=Array.isArray(res.material)?res.material:[res.material],unicos=[],idx=lm.map(x=>{let k=unicos.indexOf(x);if(k<0){unicos.push(x);k=unicos.length-1}return k});
          for(const gr of r.geo.groups)gr.materialIndex=idx[gr.materialIndex]??0;ok={geo:r.geo,mat:unicos};break}
        r.geo.dispose?.()}
      if(ok){geo=ok.geo;mat=ok.mat;alguna=true}else fallos++}
    if(!alguna)continue;
    geo=normalesConPliegue(geo,40);geo.computeBoundingBox();L.m.geometry=geo;L.m.material=mat;originalMaterials.set(L.m.uuid,mat);hechos++;
  }
  }finally{espera(false)}
  applyVisualState();updateList();updateStats();
  const nota='';
  if(hechos)status(`Separación hecha: ${lista.length} pieza(s). ${hechos===1?'Una pieza quedó':hechos+' piezas quedaron'} con el hueco de las piezas que tenía metidas.${fallos?' '+(fallos===1?'Un hueco no se pudo abrir':fallos+' huecos no se pudieron abrir')+' sin dañar la malla.':''}${nota}`);
  else if(fallos)status(`Separación hecha: ${lista.length} pieza(s). No se pudo abrir el hueco de las piezas metidas sin dañar la malla; quedaron como estaban.${nota}`);
}
setupSeparacionInteligente(ctxIntel);
setupBisturiMagnetico(Object.assign(Object.create(ctxIntel),{espera:(on,t)=>espera(on,t),esperarLibre:()=>new Promise(r=>{const t=()=>esperas?setTimeout(t,100):r();setTimeout(t,50)}),cutFreeShape,marcaDeshacer:()=>undo.length,unirDeshacer:n=>{if(undo.length>n+1)undo.splice(n+1)},vistaPorCorte,aplicar:(t,p,n)=>ctxIntel.aplicar(t,p,n),revisar:l=>revisarPiezas(l,'corte')}));
// Bisturí curvo: varios cortes (uno por pieza atravesada) quedan en un solo «Deshacer».
setupBisturiCurvo(Object.assign(Object.create(ctxIntel),{vistaPorCorte,cutFreeShape,marcaDeshacer:()=>undo.length,unirDeshacer:n=>{if(undo.length>n+1)undo.splice(n+1)}}));
// Bisturí cuña: piezas que se incrustan (pelo, barba, ojos…), con la misma maquinaria de corte que el Bisturí curvo.
setupBisturiCuna(Object.assign(Object.create(ctxIntel),{vistaPorCorte,cutFreeShape,marcaDeshacer:()=>undo.length,unirDeshacer:n=>{if(undo.length>n+1)undo.splice(n+1)}}));

// ---------- Unidad de medida (Proyecto): mm o cm ----------
// El modelo siempre trabaja en mm por dentro; la unidad solo cambia cómo se muestran y se escriben las medidas.
function unidadMedida(){return document.getElementById('unidad')?.value==='cm'?'cm':'mm'}
function lon(v,d=1){const cm=unidadMedida()==='cm';return (cm?v/10:v).toLocaleString('es',{minimumFractionDigits:cm?d+1:d,maximumFractionDigits:cm?d+1:d})+' '+(cm?'cm':'mm')}
{const sel=document.getElementById('unidad');
 try{const g=localStorage.getItem('bisturi-unidad');if(sel&&(g==='mm'||g==='cm'))sel.value=g}catch{}
 const etiqueta=()=>{const e=document.getElementById('unidadAltura');if(e)e.textContent=unidadMedida();const h=document.getElementById('height');if(h)h.placeholder=unidadMedida()==='cm'?'Ej. 15':'Ej. 150'};
 etiqueta();
 // Botones «mm | cm» en lugar del desplegable (el desplegable queda oculto y sigue guardando el valor).
 if(sel){const caja=document.createElement('div');caja.className='unidad-botones';caja.setAttribute('role','group');caja.setAttribute('aria-label','Unidad de medida');
  for(const [v,t] of [['mm','Milímetros (mm)'],['cm','Centímetros (cm)']]){const b=document.createElement('button');b.type='button';b.className='secondary';b.dataset.unidad=v;b.textContent=t;
   b.onclick=e=>{e.preventDefault();if(sel.value!==v){sel.value=v;sel.dispatchEvent(new Event('change'))}};caja.append(b)}
  sel.style.display='none';sel.after(caja);
  const marcar=()=>caja.querySelectorAll('button').forEach(b=>{const on=b.dataset.unidad===sel.value;b.classList.toggle('activa',on);b.setAttribute('aria-pressed',String(on))});
  marcar();sel.addEventListener('change',marcar)}
 sel?.addEventListener('change',()=>{
   const h=document.getElementById('height'),v=Number(h?.value);
   if(h&&h.value&&Number.isFinite(v))h.value=+(sel.value==='cm'?v/10:v*10).toFixed(3);
   try{localStorage.setItem('bisturi-unidad',sel.value)}catch{}
   etiqueta();status(`Unidad de medida: ${sel.value==='cm'?'centímetros (cm)':'milímetros (mm)'}.`);
 });}
// ---------- Medir (botón «Medir» de la barra de vistas) ----------
// Un toque sobre el modelo dice, a la vez: el tamaño de la pieza (X × Y × Z en mm, como en Bambu, y si cabe en la cama),
// el grosor de la pared en ese punto (naranja si es menor de 0,8 mm) y, si se toca cerca del borde de un agujero,
// pasador o rueda, su diámetro (el círculo se marca). Funciona también en Separación inteligente antes del corte:
// allí la pieza es el color tocado. No cambia el modelo.
const PARED_MIN=.8;
let medir=null;const medidasGrupo=new THREE.Group();medidasGrupo.renderOrder=30;scene.add(medidasGrupo);
const aristasCache=new WeakMap();
const mm=(v,d=1)=>v.toLocaleString('es',{minimumFractionDigits:d,maximumFractionDigits:d});
function limpiarMedidas(){medidasGrupo.traverse(o=>{o.geometry?.dispose?.();o.material?.dispose?.()});medidasGrupo.clear();if(medir)medir.cotas=null;if(capaCotas)capaCotas.innerHTML=''}
function entrarMedir(){
  if(bedMode)return status('Sal de la vista de camas para medir.');
  const si=window.bisturiInteligente;
  if(si?.activo&&si.cortando)return status('Termina o cancela el corte antes de medir.');
  if(unirModo)salirUnir();
  if(si?.activo)si.apagarPincel?.();
  else if(herramientaCorteActiva()||tool==='Pincel')setTool('Seleccionar');
  medir={};avisarMedir();
  status('Medir: toca una pieza. Verás su tamaño, el grosor de la pared en ese punto y, cerca del borde de un agujero o una rueda, su diámetro.');
}
function salirMedir(){if(!medir)return;medir=null;limpiarMedidas();avisarMedir()}
function avisarMedir(){window.dispatchEvent(new CustomEvent('bisturi-medir',{detail:!!medir}))}
window.bisturiMedir={get activo(){return !!medir},salir:salirMedir,entrar:entrarMedir};
window.addEventListener('cajon-abierto',e=>{if(e.detail)salirMedir()});
{let ini=null;
 renderer.domElement.addEventListener('pointerdown',e=>{ini=medir&&e.isPrimary&&e.button===0?{id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp}:null});
 renderer.domElement.addEventListener('pointerup',e=>{const a=ini;ini=null;if(!medir||!a||a.id!==e.pointerId||e.timeStamp-a.t>350||Math.hypot(e.clientX-a.x,e.clientY-a.y)>8)return;medirToque(e)});}
// Lo que hay bajo el dedo: en Separación, el color tocado; si no, la pieza visible más cercana.
function tocadoMedir(e){
  const sep=window.bisturiInteligente?.activo?window.bisturiInteligente.medirEn?.(e):null;
  if(sep)return sep;
  const r=renderer.domElement.getBoundingClientRect(),ndc=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
  const rc=new THREE.Raycaster();rc.setFromCamera(ndc,camera);
  const visible=o=>{for(let x=o;x;x=x.parent)if(!x.visible)return false;return true};
  const dentro=o=>{for(let x=o;x;x=x.parent)if(x===grid||x===medidasGrupo)return false;return true};
  const hs=rc.intersectObjects(scene.children,true).filter(h=>h.object.isMesh&&h.face&&visible(h.object)&&dentro(h.object)&&!(h.object.material?.transparent&&h.object.material.opacity<.6));
  const h=hs[0];if(!h)return null;
  const caja=new THREE.Box3().setFromObject(h.object);
  return {hit:h,objeto:h.object,caja,nombre:h.object.name||'Pieza'};
}
function rayoDoble(obj,origen,dir){
  const rc=new THREE.Raycaster(origen,dir,0,Infinity);rc.firstHitOnly=true;
  const mats=Array.isArray(obj.material)?obj.material:[obj.material],lados=mats.map(m=>m?.side);
  mats.forEach(m=>m&&(m.side=THREE.DoubleSide));
  const out=[];try{obj.updateMatrixWorld(true);THREE.Mesh.prototype.raycast.call(obj,rc,out)}finally{mats.forEach((m,i)=>m&&(m.side=lados[i]))}
  out.sort((a,b)=>a.distance-b.distance);return out[0]||null;
}
// Grosor: desde el punto tocado hacia dentro, hasta la primera superficie del otro lado.
function grosorEn(obj,hit,dirVista){
  const n=hit.face.normal.clone().transformDirection(obj.matrixWorld).normalize();
  if(n.dot(dirVista)>0)n.negate();// la cara que se ve mira hacia la cámara
  const dentro=n.clone().negate(),o=hit.point.clone().addScaledVector(dentro,1e-3);
  const h=rayoDoble(obj,o,dentro);if(!h)return null;
  return {d:h.distance+1e-3,a:hit.point.clone(),b:h.point.clone()};
}
// Aristas vivas (ángulo entre caras > 30° o borde abierto), unidas por posición; se calculan una vez por malla.
function aristasVivas(geo){
  let c=aristasCache.get(geo);if(c)return c;
  const P=geo.attributes.position.array,I=geo.index?.array,nt=(I?I.length:P.length/3)/3;
  const id=new Int32Array(P.length/3),llave=new Map(),V=[];
  for(let v=0;v<id.length;v++){const k=Math.round(P[3*v]*1e3)+','+Math.round(P[3*v+1]*1e3)+','+Math.round(P[3*v+2]*1e3);let j=llave.get(k);if(j===undefined){j=V.length/3;llave.set(k,j);V.push(P[3*v],P[3*v+1],P[3*v+2])}id[v]=j}
  const nv=V.length/3,N=new Float32Array(nt*3),ar=new Map(),ea=[],eb=[];
  const vx=(t,k)=>id[I?I[3*t+k]:3*t+k];
  for(let t=0;t<nt;t++){
    const a=vx(t,0),b=vx(t,1),d=vx(t,2);
    const ux=V[3*b]-V[3*a],uy=V[3*b+1]-V[3*a+1],uz=V[3*b+2]-V[3*a+2],wx=V[3*d]-V[3*a],wy=V[3*d+1]-V[3*a+1],wz=V[3*d+2]-V[3*a+2];
    let nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;const L=Math.hypot(nx,ny,nz)||1;N[3*t]=nx/L;N[3*t+1]=ny/L;N[3*t+2]=nz/L;
    for(const [p,q] of [[a,b],[b,d],[d,a]]){if(p===q)continue;const k=p<q?p*nv+q:q*nv+p;const f=ar.get(k);
      if(f===undefined)ar.set(k,t);else if(f>=0){ar.set(k,-1);if(N[3*f]*N[3*t]+N[3*f+1]*N[3*t+1]+N[3*f+2]*N[3*t+2]<.866){ea.push(p);eb.push(q)}}}
  }
  for(const [k,f] of ar)if(f>=0){ea.push(Math.floor(k/nv));eb.push(k%nv)}
  const grado=new Int32Array(nv+1);for(let i=0;i<ea.length;i++){grado[ea[i]+1]++;grado[eb[i]+1]++}
  for(let i=0;i<nv;i++)grado[i+1]+=grado[i];
  const lista=new Int32Array(ea.length*2),pos=grado.slice(0,nv);
  for(let i=0;i<ea.length;i++){lista[pos[ea[i]]++]=i;lista[pos[eb[i]]++]=i}
  c={V:new Float32Array(V),ea:Int32Array.from(ea),eb:Int32Array.from(eb),ini:grado,lista};aristasCache.set(geo,c);return c;
}
// Diámetro: la arista viva más cercana al toque y su cadena (siguiendo la más alineada en cada vértice);
// se ajusta un círculo y solo se acepta si la cadena es redonda y plana.
function diametroEn(obj,hit,radioToque){
  const A=aristasVivas(obj.geometry),V=A.V;if(!A.ea.length)return null;
  const inv=obj.matrixWorld.clone().invert(),p=hit.point.clone().applyMatrix4(inv);
  const esc=new THREE.Vector3();obj.matrixWorld.decompose(new THREE.Vector3(),new THREE.Quaternion(),esc);const s=(Math.abs(esc.x)+Math.abs(esc.y)+Math.abs(esc.z))/3||1;
  const lim=radioToque/s;let mejor=-1,md=lim*lim;
  for(let i=0;i<A.ea.length;i++){const a=3*A.ea[i],b=3*A.eb[i];const dx=V[b]-V[a],dy=V[b+1]-V[a+1],dz=V[b+2]-V[a+2],L2=dx*dx+dy*dy+dz*dz||1;
    let t=((p.x-V[a])*dx+(p.y-V[a+1])*dy+(p.z-V[a+2])*dz)/L2;t=t<0?0:t>1?1:t;const ex=V[a]+dx*t-p.x,ey=V[a+1]+dy*t-p.y,ez=V[a+2]+dz*t-p.z,d=ex*ex+ey*ey+ez*ez;if(d<md){md=d;mejor=i}}
  if(mejor<0)return null;
  const otro=(e,v)=>A.ea[e]===v?A.eb[e]:A.ea[e];
  const caminar=(desde,hacia,usada)=>{const out=[];let prev=desde,v=hacia,e=usada;const vis=new Set([desde]);
    for(let paso=0;paso<4000;paso++){if(v===desde&&paso>0){out.cerrado=true;break}if(vis.has(v))break;vis.add(v);out.push(v);
      const dx=V[3*v]-V[3*prev],dy=V[3*v+1]-V[3*prev+1],dz=V[3*v+2]-V[3*prev+2],L=Math.hypot(dx,dy,dz)||1;let sig=-1,sv=-1,mc=.5;
      for(let k=A.ini[v];k<A.ini[v+1];k++){const f=A.lista[k];if(f===e)continue;const w=otro(f,v);const fx=V[3*w]-V[3*v],fy=V[3*w+1]-V[3*v+1],fz=V[3*w+2]-V[3*v+2],M=Math.hypot(fx,fy,fz)||1;const co=(dx*fx+dy*fy+dz*fz)/(L*M);if(co>mc){mc=co;sig=f;sv=w}}
      if(sig<0)break;prev=v;e=sig;v=sv}
    return out};
  const a0=A.ea[mejor],b0=A.eb[mejor],ida=caminar(a0,b0,mejor);let cadena;
  if(ida.cerrado)cadena=[a0,...ida];else{const vuelta=caminar(b0,a0,mejor);cadena=[...vuelta.reverse(),...ida]}
  if(cadena.length<6)return null;
  const pts=cadena.map(v=>new THREE.Vector3(V[3*v],V[3*v+1],V[3*v+2]));
  const c0=pts.reduce((a,b)=>a.add(b),new THREE.Vector3()).multiplyScalar(1/pts.length);
  const n=new THREE.Vector3();for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];n.x+=(a.y-b.y)*(a.z+b.z);n.y+=(a.z-b.z)*(a.x+b.x);n.z+=(a.x-b.x)*(a.y+b.y)}
  if(n.lengthSq()<1e-12)return null;n.normalize();
  const u=new THREE.Vector3().subVectors(pts[0],c0).projectOnPlane(n).normalize(),w=new THREE.Vector3().crossVectors(n,u);
  let Sxx=0,Sxy=0,Syy=0,Sx=0,Sy=0,Sxz=0,Syz=0,Sz=0;const m=pts.length,XY=[];
  for(const q of pts){const d=q.clone().sub(c0),x=d.dot(u),y=d.dot(w),z=x*x+y*y;XY.push([x,y,d.dot(n)]);Sxx+=x*x;Sxy+=x*y;Syy+=y*y;Sx+=x;Sy+=y;Sxz+=x*z;Syz+=y*z;Sz+=z}
  // x²+y²+Dx+Ey+F=0 por mínimos cuadrados
  const M=[[Sxx,Sxy,Sx],[Sxy,Syy,Sy],[Sx,Sy,m]],B=[-Sxz,-Syz,-Sz];
  const det=a=>a[0][0]*(a[1][1]*a[2][2]-a[1][2]*a[2][1])-a[0][1]*(a[1][0]*a[2][2]-a[1][2]*a[2][0])+a[0][2]*(a[1][0]*a[2][1]-a[1][1]*a[2][0]);
  const D0=det(M);if(Math.abs(D0)<1e-12)return null;
  const sol=[0,1,2].map(j=>det(M.map((f,i)=>f.map((x,k)=>k===j?B[i]:x)))/D0);
  const cx=-sol[0]/2,cy=-sol[1]/2,r2=cx*cx+cy*cy-sol[2];if(!(r2>0))return null;const r=Math.sqrt(r2);
  let err=0,plano=0;const angs=[];for(const [x,y,z] of XY){err+=(Math.hypot(x-cx,y-cy)-r)**2;plano=Math.max(plano,Math.abs(z));angs.push(Math.atan2(y-cy,x-cx))}
  err=Math.sqrt(err/m);if(err>.04*r||plano>.08*r)return null;
  angs.sort((a,b)=>a-b);let hueco=angs[0]+2*Math.PI-angs[angs.length-1];for(let i=1;i<angs.length;i++)hueco=Math.max(hueco,angs[i]-angs[i-1]);
  const cubre=2*Math.PI-hueco;if(cubre<Math.PI*.9)return null;
  const centro=c0.clone().addScaledVector(u,cx).addScaledVector(w,cy);
  const circ=[];for(let i=0;i<=72;i++){const t=i/72*2*Math.PI;circ.push(centro.clone().addScaledVector(u,Math.cos(t)*r).addScaledVector(w,Math.sin(t)*r).applyMatrix4(obj.matrixWorld))}
  return {d:2*r*s,completo:cubre>Math.PI*1.8,circ,centro:centro.applyMatrix4(obj.matrixWorld)};
}
async function medirToque(e){
  const t=tocadoMedir(e);limpiarMedidas();
  if(!t){status('Medir: toca una pieza del modelo.');return}
  const {hit,objeto,caja,nombre}=t;
  const r=renderer.domElement.getBoundingClientRect(),dist=camera.position.distanceTo(hit.point);
  const mundoPorPx=2*dist*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/r.height;
  const tris=(objeto.geometry.index?objeto.geometry.index.count:objeto.geometry.attributes.position.count)/3;
  const lento=!aristasCache.has(objeto.geometry)&&tris>200000;
  if(lento){espera(true,'Midiendo…');await pintarEspera()}
  let pared=null,diam=null;
  try{
    pared=grosorEn(objeto,hit,new THREE.Vector3().subVectors(hit.point,camera.position).normalize());
    diam=diametroEn(objeto,hit,Math.max(18*mundoPorPx,.3));
  }catch(err){console.error(err)}finally{if(lento)espera(false)}
  if(!medir)return;
  // Cotas dibujadas sobre el modelo (como en un plano): tamaño por ejes, pared y diámetro.
  const boq=Number(document.getElementById('nozzle')?.value)||.4,rec=2*boq;
  const sz=caja.getSize(new THREE.Vector3()),X=sz.x,Y=sz.z,Z=sz.y,bd=getBed();
  const cam=camera.position,cen=caja.getCenter(new THREE.Vector3()),mn=caja.min,mx=caja.max;
  const sx=cam.x>cen.x?1:-1,sz2=cam.z>cen.z?1:-1,xc=sx>0?mx.x:mn.x,zc=sz2>0?mx.z:mn.z;
  const off=Math.max(sz.length()*.07,mundoPorPx*22),V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const cotas=[];
  const noCabe=(v,lim)=>v>lim?' · no cabe':'';const T=(v,d,extra='')=>()=>lon(v,d)+extra;
  cotas.push({tipo:'lineal',a:V(mn.x,mn.y,zc),b:V(mx.x,mn.y,zc),dir:V(0,0,sz2),off,color:EJE_COL.x,texto:T(X,1,noCabe(X,bd.x))});
  cotas.push({tipo:'lineal',a:V(xc,mn.y,mn.z),b:V(xc,mn.y,mx.z),dir:V(sx,0,0),off,color:EJE_COL.y,texto:T(Y,1,noCabe(Y,bd.y))});
  cotas.push({tipo:'lineal',a:V(xc,mn.y,zc),b:V(xc,mx.y,zc),dir:V(sx,0,0),off,color:EJE_COL.z,texto:T(Z,1,noCabe(Z,bd.z))});
  const aviso=v=>v<rec;
  if(pared)cotas.push({tipo:'pared',a:pared.a,b:pared.b,color:aviso(pared.d)?COL_AVISO:COL_PARED,texto:T(pared.d,2,pared.d<boq?' < boquilla':'')});
  if(diam)cotas.push({tipo:'circulo',circ:diam.circ,centro:diam.centro,color:aviso(diam.d)?COL_AVISO:COL_DIAM,texto:()=>`Ø${lon(diam.d,2)}  R${lon(diam.d/2,2)}`+(diam.d<boq?' < boquilla':'')});
  cotas.push({tipo:'punto',a:hit.point.clone()});
  medir.cotas=cotas;dibujarCotas();
  const fuera=[X>bd.x&&'ancho',Y>bd.y&&'fondo',Z>bd.z&&'alto'].filter(Boolean);
  const u=unidadMedida(),sinU=(v,d)=>lon(v,d).replace(/ (mm|cm)$/,'');
  status(`${nombre}: ${sinU(X,1)} × ${sinU(Y,1)} × ${sinU(Z,1)} ${u}`+(pared?` · pared ${lon(pared.d,2)}`:'')+(diam?` · Ø ${lon(diam.d,2)}`:'')
    +(fuera.length?` · no cabe en la cama ${bd.name||''} (${fuera.join(', ')})`:'')+((pared&&aviso(pared.d))||(diam&&aviso(diam.d))?` · en naranja: menos de lo recomendado (${lon(rec,2)} con boquilla de ${mm(boq,1)} mm)`:''));
}
const EJE_COL={x:'#ff4d5e',y:'#3ee07a',z:'#3d8bff'},COL_AVISO='#ff9f1a',COL_PARED='#f2f6ff',COL_DIAM='#41d2ff';
// Capa SVG sobre la vista: las cotas se vuelven a proyectar en cada cuadro, con texto nítido y siempre derecho.
let capaCotas=null,cotasVivas=false;
function dibujarCotas(){
  const cont=renderer.domElement.parentElement;
  if(!capaCotas){capaCotas=document.createElementNS('http://www.w3.org/2000/svg','svg');capaCotas.setAttribute('class','capa-cotas');cont.appendChild(capaCotas)}
  if(!cotasVivas){cotasVivas=true;requestAnimationFrame(cuadroCotas)}
}
function cuadroCotas(){
  if(!medir?.cotas?.length){cotasVivas=false;if(capaCotas)capaCotas.innerHTML='';return}
  const cv=renderer.domElement,W=cv.clientWidth,H=cv.clientHeight;
  Object.assign(capaCotas.style,{left:cv.offsetLeft+'px',top:cv.offsetTop+'px',width:W+'px',height:H+'px'});capaCotas.setAttribute('viewBox',`0 0 ${W} ${H}`);
  const P=v=>{const q=v.clone().project(camera);return q.z>1?null:[(q.x+1)/2*W,(1-q.y)/2*H]};
  const f=n=>n.toFixed(1),txt=c=>typeof c.texto==='function'?c.texto():c.texto;let h='';
  const flecha=(x,y,ux,uy,col)=>{const L=9,A=3.6;h+=`<path d="M${f(x)} ${f(y)}L${f(x-ux*L-uy*A)} ${f(y-uy*L+ux*A)}L${f(x-ux*L+uy*A)} ${f(y-uy*L-ux*A)}Z" fill="${col}"/>`};
  const texto=(x,y,ang,t,col)=>{if(ang>90)ang-=180;if(ang<-90)ang+=180;h+=`<text x="${f(x)}" y="${f(y)}" transform="rotate(${f(ang)} ${f(x)} ${f(y)})" style="fill:${col};stroke:#071631">${t}</text>`};
  const linea=(a,b,col,w=1.6)=>{h+=`<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="${col}" stroke-width="${w}"/>`};
  const cota=(pa,pb,col,t)=>{const dx=pb[0]-pa[0],dy=pb[1]-pa[1],L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L;linea(pa,pb,col);flecha(pb[0],pb[1],ux,uy,col);flecha(pa[0],pa[1],-ux,-uy,col);
    let nx=-uy,ny=ux;if(ny>0){nx=-nx;ny=-ny}texto((pa[0]+pb[0])/2+nx*8,(pa[1]+pb[1])/2+ny*8,Math.atan2(dy,dx)*180/Math.PI,t,col)};
  for(const c of medir.cotas){
    if(c.tipo==='lineal'){
      const a2=c.a.clone().addScaledVector(c.dir,c.off),b2=c.b.clone().addScaledVector(c.dir,c.off),e1=c.a.clone().addScaledVector(c.dir,c.off*1.15),e2=c.b.clone().addScaledVector(c.dir,c.off*1.15);
      const pa=P(c.a),pb=P(c.b),qa=P(a2),qb=P(b2),ra=P(e1),rb=P(e2);if(!pa||!pb||!qa||!qb)continue;
      h+=`<g opacity=".9">`;linea(pa,ra||qa,c.color,1);linea(pb,rb||qb,c.color,1);h+='</g>';cota(qa,qb,c.color,txt(c));
    }else if(c.tipo==='pared'){
      // La cota de la pared no gira con el modelo: queda fija en la pantalla, anclada al punto tocado.
      const p=P(c.a);if(!p)continue;
      const L=30,y=p[1]-30,a=[p[0]-L,y],b=[p[0]+L,y];
      linea(p,[p[0],y+6],c.color,1);
      linea([a[0],y-7],[a[0],y+7],c.color,1.2);linea([b[0],y-7],[b[0],y+7],c.color,1.2);
      linea(a,b,c.color);flecha(b[0],b[1],1,0,c.color);flecha(a[0],a[1],-1,0,c.color);
      h+=`<text x="${f(p[0])}" y="${f(y-8)}" text-anchor="middle" style="fill:${c.color};stroke:#071631">${txt(c)}</text>`;
    }else if(c.tipo==='circulo'){
      const pts=c.circ.map(P);if(pts.some(p=>!p))continue;
      h+=`<polyline points="${pts.map(p=>f(p[0])+','+f(p[1])).join(' ')}" fill="none" stroke="${c.color}" stroke-width="1.8"/>`;
      // diámetro: la cuerda más larga en pantalla que pasa por el centro
      let mi=0,ml=0;const n=pts.length-1,hf=n/2;for(let i=0;i<hf;i++){const a=pts[i],b=pts[(i+hf)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>ml){ml=l;mi=i}}
      const a=pts[mi],b=pts[(mi+hf)%n],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L;
      const ext=[b[0]+ux*34,b[1]+uy*34];linea(a,ext,c.color);flecha(b[0],b[1],ux,uy,c.color);flecha(a[0],a[1],-ux,-uy,c.color);
      const izq=ux<0;h+=`<text x="${f(ext[0]+(izq?-4:4))}" y="${f(ext[1]+4)}" text-anchor="${izq?'end':'start'}" style="fill:${c.color};stroke:#071631">${txt(c)}</text>`;
    }else if(c.tipo==='punto'){const p=P(c.a);if(p)h+=`<circle cx="${f(p[0])}" cy="${f(p[1])}" r="3.5" fill="#fff" stroke="#071631" stroke-width="1.5"/>`}
  }
  capaCotas.innerHTML=h;requestAnimationFrame(cuadroCotas);
}
window.bisturi={
 surfaceFaces:m=>surfaceSet(m),setModoVista,get modoVista(){return modoVista()},fijarDemo,get demo(){return demoActiva},get herramientaVista(){return !!vistaHerr},setExplode:a=>{if(vistaActiva){cantidadVista=a;vistaActiva.fijar(a)}else if(explode)setExplodeAmount(a)},get explode(){return explode||!!vistaActiva},alternarVista,get vistaPrevia(){return !!vistaActiva},get xray(){return xray},
 get meshes(){return meshes},get selected(){return selected},get tool(){return tool},sincronizarCorte:()=>setTimeout(sincronizarCorte,0),get modelLoaded(){return modelLoaded},
 select,setTool,fit,setView,status,
 setTransformMode(mode){transform.setMode(mode);if(tool!=='Mover')setTool('Mover');else if(selected&&!explode&&!bedMode)attachGizmo(selected);},
 get transformMode(){return transform.mode},
 mergeVisiblePieces(){try{mergeVisiblePieces()}catch(e){status(e.message)}},
 get camara(){return camera},
 medir(){if(medir){salirMedir();status('Medir apagado.')}else entrarMedir()},
 modoUnir(){if(unirModo){salirUnir();status('Bisturí booleano cancelado.')}else entrarUnir()},
 eliminarPieza(){try{eliminarPieza()}catch(e){console.error(e);status('No se pudo eliminar la pieza: '+e.message)}},
 quitarEncastre(){try{quitarEncastre()}catch(e){console.error(e);status('No se pudo quitar el encaje: '+e.message)}},
 agregarEncastre:()=>agregarEncastre(),
 modelSize(){root.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(root);return b.isEmpty()?null:b.getSize(new THREE.Vector3());},
 cameraQuaternion(){return camera.quaternion},
 proyectar(x,y,z){root.updateMatrixWorld(true);const v=new THREE.Vector3(x,y,z).applyMatrix4(root.matrixWorld).project(camera),r=renderer.domElement.getBoundingClientRect();return {x:r.left+(v.x+1)/2*r.width,y:r.top+(1-v.y)/2*r.height}},
 nozzle(){return $('nozzle').value},
 // Cortes con planos cuadrados en coordenadas del mundo (para pruebas): [{normal:[x,y,z],point:[x,y,z],cuadrado}]
 rellenarRueda:()=>iniciarRellenoRueda(),
 soportePintar:()=>iniciarSoporte(),
 cortarConPlanos:planos=>cutWithPlanes(planos.map(p=>({normal:new THREE.Vector3(...p.normal),point:new THREE.Vector3(...p.point),cuadrado:p.cuadrado})),meshes.filter(m=>m.visible))
};
window.dispatchEvent(new Event('bisturi-listo'));

window.__bisturiListo=true;
