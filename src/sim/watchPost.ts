/** Pos bawah tanah. Semua posisi lokal mengacu pada teras datar di lorong kiri. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Kit } from './kit';
import { mulberry32 } from './mathx';

export const POST = { x: 694, y: -706, z: 2060 };
const lamps = [[-4.65,1.1,-.82],[-3.72,2.06,9.42],[5.2,1.795,1.35]];
const { PI, sin, cos } = Math;

// Sumber lokal yang sama untuk batu dan perabot. Tidak menambah lampu
// global atau membebankan shadow map baru ke kota di permukaan.
export const lampShader = `
float contact(vec2 d, vec2 bounds) {
  return 1.-smoothstep(0.,.75,length(max(abs(d)-bounds,vec2(0.))));
}
float postShadow(vec3 p) {
  vec3 q=p-vec3(${POST.x}.,${POST.y}.,${POST.z}.);
  if(abs(q.y)>.15 || abs(q.x)>12.) return 1.;
  float floorShade=contact(q.xz-vec2(-6.33,.3),vec2(2.8,3.1));
  float supply=contact(q.xz-vec2(5.8,1.55),vec2(1.16,1.1))
              +contact(q.xz-vec2(4.84,-1.8),vec2(.68,.5));
  float cell=contact(q.xz-vec2(0.,13.5),vec2(3.95,3.72));
  return 1.-.71*max(floorShade,supply)-.53*cell;
}
vec3 lamplight(vec3 p,vec3 n) {
  vec3 local = p - vec3(${POST.x}.,${POST.y}.,${POST.z}.);
  if (dot(local,local)>1024.) return vec3(0.);
  float energy = 0.;
  ${lamps.map(([x,y,z])=>`{
    vec3 d = vec3(${x},${y},${z})-local;
    energy += (0.17+max(0.,dot(n,normalize(d))))*4.8/(.48+dot(d,d));
  }`).join('\n')}
  return vec3(1.,.475,.172)*energy;
}
`;

export function postColliders(k: Kit) {
  k.withLocal(POST.x,POST.z,0,()=>{
    const wall = (x:number,z:number,w:number,d:number,h:number) =>
      k.solid(x,z,w,d,0,POST.y+h,[POST.y-.3, POST.y+h]);
    wall(0,13.5,7.8,7.4,5.3);
    // Timber annex beside the iron cage. The door opens inward in the film.
    wall(5.8,10.86,3.28,2.8,2.62);
    wall(-4.8,-.3,1.02,2.16,.9);
    wall(-6.23,-.32,.55,.52,1);
    wall(-7.25,2.24,2.32,1.06,.72);
    wall(-8.65,-.7,.57,2.65,2);
    wall(5.8,1.6,2.42,2.4,1.75);
    wall(4.84,-1.8,1.4,1.1,1);
    for (const x of [-9,-3.65]) for (const z of [-2.8,3.4]) wall(x,z,.18,.18,3);
  });
}

export function watchPost() {
  const rnd = mulberry32(921);
  const pieces: THREE.BufferGeometry[] = [];
  const wood=0x986646, beam=0x684334, dark=0x352922, plank=0x996b49, rust=0x99624a;
  const iron=0x53555a, brass=0xc39758, linen=0xd4c6a3, red=0x925043, green=0x536e65;
  function put(g: THREE.BufferGeometry, tint: number, x:number,y:number,z:number,
    rx=0,ry=0,rz=0) {
    g.rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z);
    const color = new THREE.Color(tint).multiplyScalar(.85+.22*rnd());
    const rgb = new THREE.BufferAttribute(new Float32Array(3*g.attributes.position.count),3);
    for(let i=0;i<rgb.count;i++) rgb.setXYZ(i,color.r,color.g,color.b);
    g.setAttribute('color',rgb);
    pieces.push(g);
  }
  function box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,ry=0,rx=0,rz=0) {
    put(new THREE.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz);
  }
  function rod(c:number,x:number,y:number,z:number,r:number,h:number,top=r,rx=0,rz=0) {
    put(new THREE.CylinderGeometry(top,r,h,12),c,x,y,z,rx,0,rz);
  }
  function ring(c:number,x:number,y:number,z:number,r:number,t:number,ry=0,rx=0) {
    put(new THREE.TorusGeometry(r,t,6,16),c,x,y,z,rx,ry);
  }
  function cushion(c:number,x:number,y:number,z:number,w:number,h:number,d:number) {
    put(new THREE.SphereGeometry(1,14,9).scale(w,h,d),c,x,y,z);
  }
  // Atap terpal melendut di antara balok, bilik tidur dan meja catatan.
  for (const x of [-9,-3.65]) for (const z of [-2.8,3.4]) {
    box(beam,x,1.39,z,.18,2.86,.18);
    for (const y of [.21,2.48,2.56]) rod(iron,x,y,z,.138,.05);
    box(wood,x,2.31,z-Math.sign(z)*.45,.1,1.26,.13,0,Math.sign(z)*.79);
  }
  for (const z of [-2.8,3.4]) {
    box(beam,-6.33,2.72,z,5.8,.19,.16);
    box(plank,-6.33,3.18,z,.13,1.03,.13);
  }
  for (const x of [-9,-6.33,-3.65]) box(wood,x,x===-6.33?3.63:2.73,.3,.14,.14,7.12);
  const canvas = new THREE.PlaneGeometry(5.96,7.24,36,24);
  canvas.rotateX(-PI/2);
  const v = canvas.attributes.position;
  for (let i=0;i<v.count;i++) {
    const x=v.getX(i),z=v.getZ(i);
    v.setY(i,3.76-.34*Math.abs(x)-.19*sin(x*1.17)**2+.046*cos(z*6+x*2)-.1*cos(z*.54));
  }
  canvas.computeVertexNormals();
  put(canvas,0x927f5c,-6.33,0,.3);
  for(let i=0;i<24;i++) box(plank,-8.97+i*.23,.022,.3,.224,.055,6.22);
  box(red,-6.3,.06,1.35,2.06,.02,2.38);
  for (const side of [-1,1]) for(const d of [.81,.88,.95]) box(linen,-6.3+d*side,.073,1.35,.027,.008,2.36);
  box(beam,-7.25,.36,2.24,2.3,.17,1.08);
  for (const x of [-8.32,-6.18]) for(const z of [1.79,2.69]) box(wood,x,.31,z,.105,.55,.105);
  box(linen,-7.25,.52,2.24,2.14,.17,1.01);
  cushion(linen,-7.95,.65,2.24,.31,.11,.46);
  box(green,-6.87,.63,2.24,1.39,.09,1.05);
  for (const z of [1.72,2.76]) box(green,-6.87,.52,z,1.4,.29,.04);
  for (const x of [-7.49,-7.43,-6.28]) box(linen,x,.677,2.24,.03,.007,1.03);
  box(plank,-4.8,.86,-.3,1,.09,2.16);
  for (const x of [-5.2,-4.4]) for(const z of [-1.26,.66]) box(beam,x,.45,z,.1,.85,.1);
  box(wood,-6.23,.51,-.32,.55,.09,.52);
  for(const x of [-6.43,-6.03]) for (const z of [-.52,-.12])
    box(beam,x,x<-6.23?.54:.28,z,.064,x<-6.23?1:.48,.064);
  box(plank,-6.43,.94,-.32,.08,.2,.51);
  // Buku terbuka, tinta, cangkir dan lembar survei.
  box(linen,-4.74,.91,.34,.65,.006,.55,.17);
  box(red,-4.94,.933,-.23,.32,.052,.49,.07);
  for(const side of [-1,1]) {
    box(linen,-4.94,.964,-.23+side*.116,.31,.016,.223,0,-side*.07);
    for(let j=0;j<8;j++) box(dark,-5.05+j*.03,.977,-.23+side*.134,.005,.003,.06+rnd()*.09);
  }
  rod(dark,-4.47,.98,-.29,.06,.15,.037);
  rod(wood,-4.47,1.13,-.27,.008,.25,.006,.23);
  rod(iron,-5.11,.977,-1.06,.068,.14);
  ring(iron,-5.18,.98,-1.06,.046,.01);
  for(const z of [-2,.6]) box(beam,-8.65,1.03,z,.52,2,.1);
  for(let i=0;i<5;i++) {
    const y=.14+i*.45;
    box(wood,-8.65,y,-.7,.48,.067,2.58);
    for(let j=0;j<9;j++){
      if (rnd()<.27) continue;
      const z=-1.8+j*.27, h=.135+.085*rnd();
      rod([green,red,iron,linen][j%4],-8.63,y+.035+h/2,z,.084,h,.078);
      rod(j%2?brass:dark,-8.63,y+.056+h,z,.078,.048,j%2?.078:.035);
      rod(linen,-8.63,y+.111,z,.085,.057);
    }
  }
  // Perbekalan, tong berikat besi dan peti bersusun.
  for (const [x,z,y] of [[5.4,1,0],[5.4,2.08,0],[5.4,1.55,.8],[4.84,-1.8,0]]) {
    box(wood,x,y+.4,z,1.34,.8,1);
    for(const side of [-1,1]) {
      for(const h of [.065,.735]) box(beam,x+side*.67,y+h,z,.055,.12,1.06);
      box(plank,x+side*.68,y+.4,z,.05,.1,1.17,0,.54);
      box(iron,x+side*.48,y+.4,z,.06,.817,1.017);
    }
  }
  for (const z of [.84,1.96]) {
    rod(wood,6.62,.27,z,.39,.54,.47); rod(plank,6.62,.81,z,.47,.54,.39);
    for(const h of [.1,.36,.72,.98]) rod(iron,6.62,h,z,h>.2&&h<.9?.46:.42,.064);
  }
  // Jeruji mengelilingi empat sisi dengan pintu berengsel dan rantai menggantung.
  const front=10, back=17;
  for (const x of [-3.7,3.7]) for (const z of [front,back]) {
    box(beam,x,2.65,z,.45,5.35,.46);
    box(iron,x,.27,z,.68,.56,.68);
    for(const y of [.6,2.16,4.82,5.24]) box(rust,x,y,z,.49,.16,.5);
  }
  for (const y of [.21,2.18,4.97]) {
    for(const x of [-3.7,3.7]) box(iron,x,y,13.5,.19,.21,7.28);
    for(const z of [front,back]) box(iron,0,y,z,7.34,.21,.19);
  }
  for (let i=-10;i<=10;i++) {
    const x=i*.34;
    for (const side of [-1,1]) rod(iron,3.7*side,2.55,13.5+x,.063,4.94);
    for (const z of [front,back]) {
      if (z===front && Math.abs(i)<4) continue;
      rod(i%5 ? iron:rust,x,2.55,z,.066,4.94);
      for (const y of [.21,2.18,4.97]) rod(rust,x,y,z,.099,.3);
    }
    rod(iron,x,5.02,13.5,.056,7.2,.056,PI/2);
  }
  for (const x of [-1.33,1.33]) box(rust,x,2.56,9.85,.17,5.04,.22);
  for(let j=-3;j<=3;j++) rod(iron,j*.33,2.55,9.85,.063,4.94);
  for (const y of [.33,1.35,3.58,4.83]) {
    box(rust,0,y,9.73,2.71,.16,.14);
    for(const x of [-1.22,-.58,.58,1.22]) cushion(iron,x,y,9.65,.048,.048,.035);
    rod(iron,1.45,y,9.84,.095,.32);
  }
  for(let j=0;j<23;j++) {
    const x=-1.84+j*.156;
    ring(iron,x,1.72+.18*(x+.16)**2,9.5,.105,.023,0,j%2*PI/2);
  }
  for (const x of [-1.84,1.59]) rod(iron,x,2.24,9.78,.065,.7,.065,PI/2);
  box(brass,-1.19,1.59,9.49,.33,.32,.13);
  ring(iron,-1.19,1.78,9.49,.123,.036);
  rod(dark,-1.19,1.61,9.415,.033,.02,.033,PI/2);
  box(beam,-3.72,2.4,9.64,.1,.1,.85);
  for (const [x,y,z] of lamps) {
    rod(brass,x,y-.165,z,.114,.07);
    rod(0xffe39a,x,y,z,.084,.265,.071);
    rod(iron,x,y+.164,z,.125,.075,.071);
    for (let j=0;j<4;j++) rod(dark,x+.093*cos(j*PI/2),y,z+.093*sin(j*PI/2),.009,.3);
    ring(iron,x,y+.232,z,.102,.012);
  }
  const geometry = mergeGeometries(pieces);
  const mat = new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide, fog:false});
  mat.onBeforeCompile = shader=>{
    shader.vertexShader = 'varying vec3 postP;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n postP=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader = 'varying vec3 postP;\n'+lampShader+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 n=normalize(cross(dFdx(postP),dFdy(postP)));
      vec3 color=diffuseColor.rgb;
      float grain=.94+.055*sin(postP.y*137.+2.*sin(postP.x*13.)+postP.z*29.);
      vec3 light=vec3(.125,.20,.24)*(.73+.37*n.y)+lamplight(postP,n);
      diffuseColor.rgb=color*light*grain;
      if(color.r>.78 && color.g>.58 && color.b<.4) diffuseColor.rgb+=vec3(2.,1.12,.35);
      diffuseColor.rgb=mix(diffuseColor.rgb, vec3(.005,.014,.023), smoothstep(12.,84.,distance(cameraPosition,postP)));
    `);
  };
  const mesh = new THREE.Mesh(geometry,mat);
  mesh.name = 'Karst Timur · Pos penjaga';
  mesh.position.set(POST.x,POST.y,POST.z);
  return mesh;
}
