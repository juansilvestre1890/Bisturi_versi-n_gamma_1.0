// Ejemplos de la v2f: hongo de 3 colores y guijarro orgánico (en mm, eje Z hacia arriba).
const pushTri = (arr, a, b, c) => arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
export function sampleMushroom(){
  const stem=lathe([[0,0],[13,0],[14,1.5],[12.5,18],[11,38],[11,40],[0,40]],64);
  const capProf=[[0,40],[34,40],[36,42.5]];for(let i=1;i<=26;i++){const a=i/26*Math.PI/2;capProf.push([i===26?0:36*Math.cos(a),42.5+37.5*Math.sin(a)]);}
  const cap=lathe(capProf,112);
  const spots=[[0,55,7.5],[72,36,6.5],[150,50,7],[222,32,6.5],[292,48,7.5],[32,16,5.5],[112,14,5.5],[258,12,5.5],[186,72,6]].map(([az,el,r])=>{
    const A=az*Math.PI/180,E=el*Math.PI/180;return {c:[36*Math.cos(E)*Math.cos(A),36*Math.cos(E)*Math.sin(A),42.5+37.5*Math.sin(E)],r};});
  const pos=new Float32Array(stem.length+cap.length);pos.set(stem);pos.set(cap,stem.length);
  const ns=stem.length/9,nt=pos.length/9;const col=new Int16Array(nt),part=new Int32Array(nt);
  for(let t=0;t<nt;t++){if(t<ns){col[t]=1;part[t]=1;continue;}part[t]=0;col[t]=0;const o=t*9;
    const c=[(pos[o]+pos[o+3]+pos[o+6])/3,(pos[o+1]+pos[o+4]+pos[o+7])/3,(pos[o+2]+pos[o+5]+pos[o+8])/3];
    if(c[2]>43&&spots.some(s=>Math.hypot(c[0]-s.c[0],c[1]-s.c[1],c[2]-s.c[2])<s.r))col[t]=2;}
  return {pos,col,part,parts:[{base:0},{base:1}],palette:[{hex:'#c8322b',label:'Filamento 1'},{hex:'#e6d6b4',label:'Filamento 2'},{hex:'#f7f6f0',label:'Filamento 3'}]};}


function lathe(prof,seg,cx=0,cy=0){const out=[];const P=(r,z,j)=>{const a=j/seg*Math.PI*2;return [cx+r*Math.cos(a),cy+r*Math.sin(a),z];};
  for(let i=0;i<prof.length-1;i++){const [r0,z0]=prof[i],[r1,z1]=prof[i+1];
    for(let j=0;j<seg;j++){const A=P(r0,z0,j),B=P(r0,z0,j+1),C=P(r1,z1,j+1),D=P(r1,z1,j);
      if(r0>0)pushTri(out,A,B,C); if(r1>0)pushTri(out,A,C,D);}}
  return out;}

export function guijarro(nivel = 5) {
  const t = (1 + Math.sqrt(5)) / 2;
  let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(p => { const l = Math.hypot(...p); return p.map(x => x / l); });
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let n = 0; n < nivel; n++) {
    const cache = new Map(), medio = (a, b) => { const k = a < b ? a + ':' + b : b + ':' + a; if (!cache.has(k)) { const p = v[a].map((x, i) => (x + v[b][i]) / 2), l = Math.hypot(...p); v.push(p.map(x => x / l)); cache.set(k, v.length - 1); } return cache.get(k); };
    const g = [];
    for (const [a, b, c] of f) { const ab = medio(a, b), bc = medio(b, c), ca = medio(c, a); g.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    f = g;
  }
  // Deformación suave: cuerpo alargado, una «cabeza» y dos protuberancias.
  const bulto = (p, c, r, h) => { const d = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]); return h * Math.exp(-(d * d) / (r * r)); };
  v = v.map(p => {
    const r = 1 + 0.07 * Math.sin(3 * p[0] + 1) * Math.cos(4 * p[1]) + bulto(p, [0.2, 0.1, 0.97], 0.45, 0.32) + bulto(p, [0.75, -0.55, 0.35], 0.28, 0.16) + bulto(p, [-0.7, -0.6, 0.3], 0.28, 0.16);
    return [p[0] * r * 22, p[1] * r * 17, p[2] * r * 20];
  });
  const sopa = new Float32Array(f.length * 9);
  f.forEach((tri, i) => tri.forEach((k, j) => sopa.set(v[k], 9 * i + 3 * j)));
  return sopa;
}

// Coloca la sopa como en la v2f: centrada en X/Y y apoyada en Z = 0.
export function apoyarSopa(s) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < s.length; i++) { const k = i % 3; if (s[i] < min[k]) min[k] = s[i]; if (s[i] > max[k]) max[k] = s[i]; }
  const d = [-(min[0] + max[0]) / 2, -(min[1] + max[1]) / 2, -min[2]], out = new Float32Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s[i] + d[i % 3];
  return out;
}

// ---------- Más ejemplos: muñeco de nieve, cactus en maceta y cohete (mm, eje Z hacia arriba) ----------
// Cada pieza es una malla cerrada de un solo color; las piezas se tocan o se meten un poco unas en otras,
// como el sombrero y el tallo del hongo.
function rot(eje, a) { const c = Math.cos(a), s = Math.sin(a); return eje === 'x' ? p => [p[0], c * p[1] - s * p[2], s * p[1] + c * p[2]] : eje === 'y' ? p => [c * p[0] + s * p[2], p[1], -s * p[0] + c * p[2]] : p => [c * p[0] - s * p[1], s * p[0] + c * p[1], p[2]]; }
function mover(sopa, ...fs) { for (let i = 0; i < sopa.length; i += 3) { let p = [sopa[i], sopa[i + 1], sopa[i + 2]]; for (const f of fs) p = f(p); sopa[i] = p[0]; sopa[i + 1] = p[1]; sopa[i + 2] = p[2]; } return sopa; }
const en = (x, y, z) => p => [p[0] + x, p[1] + y, p[2] + z];
const escala = (x, y, z) => p => [p[0] * x, p[1] * y, p[2] * z];
function esfera(r, seg = 40, anillos = 24) { const prof = []; for (let i = 0; i <= anillos; i++) { const a = -Math.PI / 2 + i / anillos * Math.PI; prof.push([i === 0 || i === anillos ? 0 : r * Math.cos(a), r * Math.sin(a)]); } return lathe(prof, seg); }
function capsula(r, h, seg = 32, anillos = 8) { const prof = []; for (let i = 0; i <= anillos; i++) { const a = -Math.PI / 2 + i / anillos * Math.PI / 2; prof.push([i === 0 ? 0 : r * Math.cos(a), r + r * Math.sin(a)]); } for (let i = 0; i <= anillos; i++) { const a = i / anillos * Math.PI / 2; prof.push([i === anillos ? 0 : r * Math.cos(a), r + h + r * Math.sin(a)]); } return lathe(prof, seg); }
function toro(R, r, segU = 48, segV = 16) { const out = [], P = (i, j) => { const u = i / segU * Math.PI * 2, v = j / segV * Math.PI * 2; return [(R + r * Math.cos(v)) * Math.cos(u), (R + r * Math.cos(v)) * Math.sin(u), r * Math.sin(v)]; };
  for (let i = 0; i < segU; i++) for (let j = 0; j < segV; j++) { const A = P(i, j), B = P(i + 1, j), C = P(i + 1, j + 1), D = P(i, j + 1); pushTri(out, A, B, C); pushTri(out, A, C, D); } return out; }
// prisma: polígono convexo en el plano XZ, con grosor t en Y
function prisma(pol, t) { const out = [], n = pol.length, a = pol.map(([x, z]) => [x, -t / 2, z]), b = pol.map(([x, z]) => [x, t / 2, z]);
  for (let i = 1; i < n - 1; i++) { pushTri(out, a[0], a[i], a[i + 1]); pushTri(out, b[0], b[i + 1], b[i]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; pushTri(out, a[i], b[i], b[j]); pushTri(out, a[i], b[j], a[j]); } return out; }
// junta las piezas; si una quedó con las caras hacia dentro (volumen negativo) se le da la vuelta
function juntar(partes, palette) {
  const sopas = partes.map(([s, c]) => { s = Float32Array.from(s); let v = 0; for (let i = 0; i < s.length; i += 9) v += s[i] * (s[i + 4] * s[i + 8] - s[i + 5] * s[i + 7]) - s[i + 1] * (s[i + 3] * s[i + 8] - s[i + 5] * s[i + 6]) + s[i + 2] * (s[i + 3] * s[i + 7] - s[i + 4] * s[i + 6]);
    if (v < 0) for (let i = 0; i < s.length; i += 9) for (let k = 0; k < 3; k++) { const t = s[i + 3 + k]; s[i + 3 + k] = s[i + 6 + k]; s[i + 6 + k] = t; } return [s, c]; });
  const total = sopas.reduce((n, [s]) => n + s.length, 0), pos = new Float32Array(total), col = new Int16Array(total / 9); let o = 0;
  for (const [s, c] of sopas) { pos.set(s, o); col.fill(c, o / 9, (o + s.length) / 9); o += s.length; }
  return { pos: apoyarSopa(pos), col, palette };
}
const filamentos = hex => hex.map((h, i) => ({ hex: h, label: 'Filamento ' + (i + 1) }));

export function sampleSnowman() {
  const sobreCabeza = (az, el, r) => { const A = az * Math.PI / 180, E = el * Math.PI / 180; return [r * Math.cos(E) * Math.cos(A), r * Math.cos(E) * Math.sin(A), 88 + r * Math.sin(E)]; };
  const sobreCuerpo = (el, r) => { const E = el * Math.PI / 180; return [r * Math.cos(E), 0, 61 + r * Math.sin(E)]; };
  const P = [
    [mover(esfera(26, 56, 32), en(0, 0, 24)), 0],
    [mover(esfera(19, 48, 28), en(0, 0, 61)), 0],
    [mover(esfera(14, 44, 26), en(0, 0, 88)), 0],
    [lathe([[0, 98], [16, 98], [16, 100.5], [10.5, 100.5], [10.5, 115], [0, 115]], 48), 1],
    [mover(toro(13.5, 4.2, 56, 18), en(0, 0, 75.5)), 2],
    [mover(lathe([[0, 0], [3.2, 0], [0, 13]], 24), rot('y', Math.PI / 2), en(11, 0, 87)), 3],
  ];
  for (const az of [-22, 22]) P.push([mover(esfera(2.2, 16, 10), en(...sobreCabeza(az, 22, 13.2))), 1]);
  for (const el of [-28, -4, 20]) P.push([mover(esfera(2.6, 16, 10), en(...sobreCuerpo(el, 18.3))), 1]);
  return juntar(P, filamentos(['#f4f6fb', '#23272f', '#d63a3a', '#f28c28']));
}

export function sampleCactus() {
  const P = [
    [lathe([[0, 0], [19, 0], [23.5, 30], [27, 30], [27, 37], [0, 37]], 64), 1],
    [lathe([[0, 35], [24, 35], [24, 39], [0, 39]], 64), 2],
    [mover(capsula(10, 48, 40, 10), en(0, 0, 30)), 0],
    [mover(capsula(6, 20, 28, 8), rot('y', -Math.PI / 2), en(2, 0, 54)), 0],
    [mover(capsula(6, 14, 28, 8), en(-24, 0, 50.5)), 0],
    [mover(capsula(6, 18, 28, 8), rot('y', Math.PI / 2), en(-2, 0, 64)), 0],
    [mover(capsula(6, 16, 28, 8), en(24, 0, 60.5)), 0],
    [mover(esfera(3.6, 20, 12), en(0, 0, 98.5)), 4],
  ];
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; P.push([mover(esfera(4.2, 20, 12), escala(1, 1, .55), en(5.2 * Math.cos(a), 5.2 * Math.sin(a), 97.5)), 3]); }
  return juntar(P, filamentos(['#4caf50', '#c8693f', '#6b4a2f', '#ff7eb6', '#ffd23f']));
}

export function sampleRocket() {
  const P = [
    [lathe([[0, 20], [14, 20], [15, 25], [15, 72], [12.5, 84], [0, 84]], 56), 0],
    [lathe([[0, 82], [13.2, 82], [11, 90], [7, 98], [3, 102], [0, 103]], 56), 1],
    [lathe([[0, 11], [8.5, 11], [12, 21], [0, 21]], 40), 3],
    [mover(lathe([[0, 0], [7.5, 12], [0, 12]], 32), en(0, 0, 0)), 4],
    [mover(lathe([[0, -2.5], [6.5, -2.5], [6.5, 2.5], [0, 2.5]], 36), rot('y', Math.PI / 2), en(14.2, 0, 58)), 2],
  ];
  for (let k = 0; k < 3; k++) P.push([mover(prisma([[12, 46], [12, 22], [28, 8], [28, 20]], 3), rot('z', k / 3 * Math.PI * 2 + Math.PI / 2)), 1]);
  return juntar(P, filamentos(['#f2f4f8', '#e0403a', '#3aa0ff', '#8a94a6', '#ff9a1f']));
}
