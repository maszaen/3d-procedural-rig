import * as THREE from 'three';

// Rigmo Studio · The first page. Scene units match the design artboard.
const W=1672, H=940.5, DURATION=5.2, leaves=7;
const canvas=document.querySelector('canvas');
const ctx=canvas.getContext('2d',{alpha:false});
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
renderer.setClearColor(0,0);
const scene=new THREE.Scene();
const camera=new THREE.OrthographicCamera(-W/2,W/2,H/2,-H/2,1,4000);
camera.position.z=1800;
const book=new THREE.Group(), spine=new THREE.Group();
book.add(spine); scene.add(book);
spine.position.set(0,-239,175);
const clamp=x=>Math.min(1,Math.max(0,x));
const mix=(a,b,f)=>a+(b-a)*f;
// Ease out immediately. A short ramp rounds the start of hinged motion
// without spending half the shot accelerating like a symmetric smoothstep.
function out(t,start,end,power=3,ramp=0){
  const dt=Math.max(0,t-start);
  const elapsed=dt<ramp ? dt*dt/(2*ramp) : dt-ramp/2;
  const u=clamp(elapsed/(end-start-ramp/2));
  return 1-Math.pow(1-u,power);
}
const glassVertex=`
  uniform float index,spread,turn;
  uniform vec2 rear;
  uniform float radius;
  varying vec3 point, n, viewN;
  varying vec2 screen;
  void main(){
    point=position;
    n=normal;
    viewN=normalize(normalMatrix*normal);
    float r=clamp(position.y/478.,0.,1.);
    float q=clamp(-position.z/350.,0.,1.);
    float s=sign(index), k=abs(index)/3.;
    // Curved optical projection of the far edge; keep all seven hinges together.
    vec2 crossSection=vec2(position.x*(mix(1.,.48+.30*smoothstep(0.,.15,r)+.57*sin(r*3.14159),spread)),position.y);
    crossSection.x+=index*mix(16.9,1.35*r,spread);
    crossSection.y+=3.*abs(index)*spread*(1.-r);
    float bow=sin(3.141592*r)*k;
    crossSection.x+=bow*spread*mix(5.,-3.,q)*s;
    crossSection.y+=r*spread*(radius-478.);
    float a=turn*spread;
    vec2 xy=mat2(cos(a),-sin(a),sin(a),cos(a))*crossSection;
    vec2 correction=rear-vec2(sin(turn),cos(turn))*radius;
    xy+=vec2(2.*s,3.*k)*(1.-r)*spread;
    xy+=q*spread*(correction*r+vec2(0.,7.)*(1.-r));
    xy+=q*(1.-spread)*vec2(0.,-55.*r);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(xy,position.z,1.);
    screen=gl_Position.xy/gl_Position.w;
  }
`;
const glassFragment=`
  varying vec3 point,n,viewN;
  varying vec2 screen;
  uniform float index,spread,time,white,sweep,entry;
  float gauss(float x,float w){return exp(-x*x/(w*w));}
  float hash(vec2 p){ return fract(52.982*fract(dot(p,vec2(.06711056,.00583715)))); }
  void main(){
    float h=clamp(point.y/478.,0.,1.);
    float q=clamp(-point.z/350.,0.,1.);
    float x=point.x/7.;
    vec3 N=normalize(n);
    float k=abs(index)/3.;
    float facing=abs(normalize(viewN).z);
    float side=sign(index);
    float dist=screen.x+.11*screen.y-sweep;
    float light=gauss(dist,.26);
    float flash=gauss(dist,.047);
    float atBase=gauss(h,.22);
    float low=gauss(h+.16*q-.21,.29);
    float glass=.29+.40*low+.068*h+.055*pow(q,4.)+.02*gauss(h,.081);
    float moving=.9*h+.35*q+.06*index-.11*time;
    glass+=.096*gauss(moving-.26,.09)+.055*gauss(moving-.51,.045);
    glass+=.116*gauss(h-.94,.2)+.056*light+.032*flash;
    vec3 blue=vec3(.61,.716,.983);
    vec3 face=glass*mix(blue,vec3(1.,.958,.94),low);
    face+=vec3(.085,.046,.036)*gauss(h-.4,.49);
    face+=vec3(.014,.044,.10)*(1.-facing);
    // Reflections of long softboxes on the polished glass edge
    float strip=.5+.5*cos(7.2*h+3.*x+.9*index-.65*time);
    float edgeLight=.47+.28*strip+.14*low+.13*light+.09*flash;
    vec3 edge=mix(vec3(.71,.789,1.),vec3(1.16,1.13,1.16),.45+.52*strip)*edgeLight;
    edge+=.10*gauss(x+.2,.44)+.07*gauss(h-.91,.06);
    float near=smoothstep(.22,.91,N.z);
    float bevel=smoothstep(.055,.68,abs(N.z))*(1.-smoothstep(.74,1.,abs(N.z)));
    float outside=smoothstep(.012,.8,abs(N.y));
    vec3 col=mix(face,edge,near);
    col+=vec3(.42,.50,.65)*bevel+.39*outside;
    col+=vec3(.42,.5,.67)*(gauss(q-1.,.014)+gauss(1.-h,.006));
    col=mix(col,vec3(.91,.868,.854),.49*atBase);
    // Subtle dispersive reflections on alternating tips
    float warmth=(index< -2.5||index>1.5||abs(index+1.)<.1)?1.:0.;
    float accent=gauss(h-.952,.056)*gauss(q,.12);
    vec3 hue=mix(vec3(-.19,.09,.30),vec3(.55,.16,-.186),warmth);
    col+=(k==0.?vec3(-.08,-.08,-.08):hue)*accent*(.6+.48*near)+vec3(-.025,.13,.23)*gauss(h-.763,.137)*near;
    col+=vec3(.13,.19,.26)*gauss(h+.32*q-.32*time+.21*index+.07,.086)*(.35+light);
    col+=vec3(.43,.53,.67)*flash*(bevel+outside+near*.41);
    // Paired silver rules set into the outer glass covers.
    float cover=(1.-smoothstep(.12,.68,spread))*step(2.5,abs(index));
    float border=min(min(h,1.-h)*478.,min(q,1.-q)*350.);
    face=col*(.59+.20*h)+vec3(.006,.036,.092);
    face+=vec3(.55,.66,.82)*(.7*gauss(border-18.,1.65)+.49*gauss(border-24.,.84));
    face+=.26*gauss(h-.083,.006)+.22*gauss(h-.065,.004);
    col=mix(col,face,cover*(1.-near)*(1.-outside));
    col*=.64+.36*entry;
    col*=.92+.08*spread;
    col*=1.-.17*gauss(h,.065)-.065*gauss(h-.23,.20);
    col+=.13*atBase*gauss(x,.47)*near;

    col+=.032*(hash(gl_FragCoord.xy)-.5);
    // Frosted silver resolves into a flat paper-white trademark.
    float silver=dot(col,vec3(.21,.72,.07));
    col=mix(col,vec3(silver),smoothstep(0.,.62,white));
    col=mix(col,vec3(1.),smoothstep(.22,1.,white));
    gl_FragColor=vec4(col,1.);
  }
`;

// Chamfered panes with denser subdivisions along the hinge and bevels.
function pane(){
  const geom=new THREE.BufferGeometry(), pos=[], normals=[], tri=[];
  const width=[7,239,175],rad=4.5;
  const inner=width.map(w=>w-rad);
  const axes=width.map((w,i)=>{
    const result=[],m=[5,42,16][i];
    for(let j=0;j<6;j++) result.push(-w+rad*j/6);
    for(let j=0;j<=m;j++) result.push((w-rad)*(2*j/m-1));
    for(let j=1;j<=6;j++) result.push(w-rad+rad*j/6);
    return result;
  });
  for(let i=0;i<3;i++)for(const side of [-1,1]){
    const u=(i+1)%3,v=(i+2)%3, row=axes[u].length;
    for(let b=0;b<axes[v].length;b++)for(let a=0;a<row;a++){
      const p=[0,0,0];p[i]=width[i]*side;p[u]=axes[u][a];p[v]=axes[v][b];
      const mid=p.map((x,j)=>Math.max(-inner[j],Math.min(x,inner[j])));
      const n=p.map((x,j)=>x-mid[j]),L=Math.hypot(...n);
      for(let j=0;j<3;j++){
        normals.push(n[j]/L);
        pos.push(mid[j]+rad*n[j]/L+[0,239,-175][j]);
      }
      const z=pos.length/3-1;
      if(a&&b){
        const verts=[z-row-1,z-row,z,z-row-1,z,z-1];
        tri.push(...(side>0?verts:verts.reverse()));
      }
    }
  }
  geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geom.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geom.setIndex(tri); return geom;
}
const geometry=pane();
const tips=[[0,478,0,321],[210,422,111,315],[365,316,222,245],[480,152,348,160]];
const uniforms={time:{value:0},sweep:{value:0},entry:{value:0},white:{value:0}};
for(let i=0;i<leaves;i++){
  const index=i-3, s=Math.sign(index),[x,y,a,b]=tips[Math.abs(index)];
  const mat=new THREE.ShaderMaterial({uniforms:{...uniforms,index:{value:index},spread:{value:0},
    turn:{value:s*Math.atan2(x,y)},radius:{value:Math.hypot(x,y)},rear:{value:new THREE.Vector2(a*s,b)}},
    side:THREE.DoubleSide,vertexShader:glassVertex,fragmentShader:glassFragment});
  const mesh=new THREE.Mesh(geometry,mat);
  mesh.frustumCulled=false;
  spine.add(mesh);
}


// Vector lettering avoids a font dependency in offline renders.
const alphabet={
 R:[.76,'M0 1V0H.365 C.88 0 .88 .561 .365 .561H.003 M.37 .562L.733 1'],
 I:[0,'M0 0V1'],
 G:[.925,'M.851 .126 A.502 .514 0 1 0 .913 .792 V.53H.52'],
 M:[.999,'M0 1V0H.013L.499 .72L.986 0H.999V1'],
 O:[1,'M.5 -.013A.5 .513 0 1 0 .5 1.013A.5 .513 0 1 0 .5 -.013'],
 S:[.678,'M.635 .122 C.418 -.104 .028 -.03 .028 .218C.028 .56 .672 .394 .672 .75C.672 1.04 .266 1.115 0 .868'],
 T:[.84,'M0 0H.84 M.42 0V1'],
 U:[.804,'M0 0V.597 C0 1.15 .804 1.15 .804 .597V0'],
 D:[.845,'M0 0H.303 C1.006 0 1.006 1 .303 1H0Z']
};
// Optical spacing under the T crossbar, in the same units as glyph widths.
const kerning={ST:-.15,TU:-.065};
const word=[];
let total=0,previous='';
for(const ch of 'RIGMO STUDIO'){
  total+=kerning[previous+ch]??0;
  previous=ch;
  if(ch===' '){total+=.43;continue}
  const [width,path]=alphabet[ch],glyph=new Path2D();
  glyph.addPath(new Path2D(path),new DOMMatrix().translate(total,0));
  word.push(glyph);total+=width+.356;
}
total-=.356;
function lettering(t){
  const start=2.96,end=4.24;
  if(t<=start)return;
  const f=out(t,start,end,2.65);
  const size=52*(1+.037*out(t,end,5.04,3.6,.055));
  ctx.save();ctx.translate(W*.5,744);ctx.scale(size,size);
  ctx.translate(-total*.5,-.5);

  // Sweep a continuous feather across the whole line, including the space.
  // The margins cover the tilted gradient and the outermost stroke caps.
  const width=.90*total;
  const front=mix(-.20,total+width+.20,f);
  const grad=ctx.createLinearGradient(front-width,0,front,.82);
  grad.addColorStop(0,'white');
  grad.addColorStop(.14,'rgba(249,252,255,.95)');
  grad.addColorStop(.38,'rgba(219,235,255,.72)');
  grad.addColorStop(.63,'rgba(187,214,255,.37)');
  grad.addColorStop(.84,'rgba(152,190,246,.10)');
  grad.addColorStop(1,'rgba(152,190,246,0)');
  ctx.strokeStyle=f>=1?'white':grad;
  ctx.lineCap='square';ctx.lineJoin='round';
  for(let i=0;i<word.length;i++){
    ctx.lineWidth=i<5?.115:.078;
    ctx.stroke(word[i]);
  }
  ctx.restore();
}
const halo=document.createElement('canvas'),hc=halo.getContext('2d');
function glow(x,y,r,colors){
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  for(const [where,c] of colors)g.addColorStop(where,c);
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
}
function size(w=1920){
  const h=Math.round(w*9/16);
  canvas.width=w;canvas.height=h;
  renderer.setSize(w,h,false);
  halo.width=w/4;halo.height=h/4;
}
function draw(t){
  const u=canvas.width/W;
  const enter=out(t,.14,2.13,4.35);
  const face=out(t,.73,2.35,3.45,.095);
  const wipe=out(t,.06,2.46,2.8);
  const fade=out(t,2.42,3.32,2.85,.09);
  const lock=out(t,2.44,3.50,3.5,.08);
  const power=out(t,.06,1.36,3.3)*(1-fade);
  const scale=mix(.76,1,enter)*(1-.104*lock);
  uniforms.time.value=t;
  uniforms.white.value=fade;
  uniforms.entry.value=out(t,.21,1.5,2.8);
  // The reflection trails the background light as the book enters the frame.
  uniforms.sweep.value=mix(-1.48,1.48,out(t,.50,2.34,2.55));
  // Orient the whole bound volume in 3-D while the covers travel.
  book.rotation.order='YXZ';
  book.rotation.y=(-1.092+.16*enter)*(1-face);
  book.rotation.x=.245*(1-face);
  book.rotation.z=(-.184+.104*enter)*(1-face);
  book.scale.setScalar(scale);
  book.position.set(-58*(1-face),mix(-829,60,enter)+8*Math.sin(Math.PI*enter)-18*lock,0);
  spine.children.forEach((mesh,i)=>{
    const m=Math.abs(i-3);
    const delay=(3-m)*.072+(i>3?.032:0);
    mesh.material.uniforms.spread.value=out(t,.75+delay,2.24+delay,3.4,.10);
  });
  ctx.setTransform(u,0,0,u,0,0);
  ctx.globalAlpha=1;ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);
  if(t<.025)return;
  ctx.globalAlpha=power;
  ctx.fillStyle='#010115';ctx.fillRect(0,0,W,H);
  const lightX=W*mix(-.22,1.02,wipe);
  glow(lightX,H*1.18,W*.93,[[0,'#0057cb'],[.27,'#002685'],[.55,'#000939'],[1,'rgba(0,0,21,0)']]);
  ctx.globalAlpha=power*(1-out(t,1.03,2.58,2.45,.12))*.54;
  ctx.save();ctx.translate(lightX,H*.96);ctx.rotate(.32);ctx.scale(.78,1.52);
  const wash=ctx.createRadialGradient(0,0,0,0,0,780);
  wash.addColorStop(0,'#d8f6ff');wash.addColorStop(.20,'#5eafff');
  wash.addColorStop(.48,'rgba(24,86,211,.85)');wash.addColorStop(1,'rgba(0,24,112,0)');
  ctx.fillStyle=wash;ctx.fillRect(-780,-780,1560,1560);ctx.restore();
  ctx.globalAlpha=out(t,.24,.82,2.8);
  renderer.render(scene,camera);
  ctx.drawImage(renderer.domElement,0,0,W,H);
  if(fade<1){
    hc.clearRect(0,0,halo.width,halo.height);
    hc.drawImage(renderer.domElement,0,0,halo.width,halo.height);
    ctx.save();ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha*=1-fade;
    for(const [w,a] of [[5,.082],[21,.052],[68,.047]]){
      ctx.filter='blur('+w*u+'px)';ctx.globalAlpha*=a;
      ctx.drawImage(halo,0,0,W,H);ctx.globalAlpha/=a;
    }
    ctx.restore();
  }
  ctx.globalAlpha=power*.22*out(t,.68,1.86);
  glow(W/2,H*.68,152,[[0,'rgba(255,250,244,.48)'],[.16,'rgba(160,192,255,.23)'],[1,'rgba(51,92,255,0)']]);
  ctx.globalAlpha=1;
  lettering(t);
}
size(Math.min(1920,Math.ceil(innerWidth*devicePixelRatio/16)*16));
let request;
function play(){
  cancelAnimationFrame(request);
  let start;
  function frame(now){
    start??=now;
    const t=Math.min(DURATION,(now-start)*.001);draw(t);
    if(t<DURATION)request=requestAnimationFrame(frame);
  }
  request=requestAnimationFrame(frame);
}
window.rigmo={draw,size,play,duration:DURATION};
if(location.hash!=='#render'){
  renderer.compile(scene,camera);
  window.addEventListener('click',play);
  window.addEventListener('keydown',e=>{if(['Space','KeyR','Enter'].includes(e.code))play()});
  play();
}
