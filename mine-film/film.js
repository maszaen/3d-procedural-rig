import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mineGround,FLOOR_Y,buildGoldMineSite} from '../src/sim/goldMine.ts'
import {buildHaulTruck,buildExcavator} from '../src/sim/vehicles/vehicleModels.ts'
import {groundDetailTex,paintTex,steelTex,hazardStripe,concreteTex,diamondPlate} from '../src/sim/vehicles/textures.ts'
const cuts=[0,6,12,18,25,30,38,45]
const copy=[
['Pengelolaan air limbah tambang','Air hujan membawa tanah yang terkikis ke sump, kolam penampung di dasar pit.'],
['Pompa tambang','Dari atas ponton, pompa mengisap air keruh dan menyalurkannya ke pipa.'],
['Jalur pipa HDPE','Pipa HDPE menyalurkan air ke kolam pengendapan (settling pond).'],
['Pencampuran bahan kimia','Bubuk dari sak 25 kg dicampur dengan air di dalam drum biru.'],
['Penambahan larutan','Larutan dari drum dialirkan ke kolam untuk membantu proses pengendapan.'],
['Pengendapan','Partikel tersuspensi mengendap di dasar kolam. Air di atasnya menjadi lebih jernih.'],
['Aliran ke sungai warga','Air olahan hanya boleh dialirkan ke sungai setelah memenuhi baku mutu.']]
const out=document.querySelector('canvas'),ctx=out.getContext('2d'),preview=location.search==='?preview'
out.width=1920;out.height=1080
window.onerror=(msg,url,line,col,err)=>fetch('/error',{method:'POST',body:msg+err?.stack})
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
r.setSize(preview?960:1920,preview?540:1080)
r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
const V=(...a)=>new T.Vector3(...a),cam=new T.PerspectiveCamera(34,16/9,.035,650)
let s,pins,anim,seed,gaze,shot=-1
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const ink=0x213743,black=0x18242d,steel=0x91aab1,white=0xf6f5eb,gold=0xffac12,blue=0x0962dc,soil=0xac7757,sand=0xe1b489,mud=0x996842,aqua=0x267c79,green=0x43986b
function add(o,x,y,z,p=s){p.add(o);o.position.set(x,y,z);return o}
function mesh(geo,c,x,y,z,p){let o=add(new T.Mesh(geo,c.isMaterial?c:new T.MeshStandardMaterial({color:c,roughness:.64})),x,y,z,p);o.castShadow=o.receiveShadow=true;return o}
const box=(x,y,z,w,h,d,c,b=0,p)=>mesh(b?new RoundedBoxGeometry(w,h,d,2,b):new T.BoxGeometry(w,h,d),c,x,y,z,p)
const cyl=(x,y,z,r,h,c,p,top=r)=>mesh(new T.CylinderGeometry(top,r,h,40),c,x,y,z,p)
function rod(a,b,d,c,p){let v=V(...a),w=V(...b),o=cyl(...v.clone().lerp(w,.5).toArray(),d,v.distanceTo(w),c,p);o.quaternion.setFromUnitVectors(V(0,1,0),w.sub(v).normalize());return o}
function pipe(arr,d,c,p){let path=new T.CatmullRomCurve3(arr.map(a=>V(...a)));let o=mesh(new T.TubeGeometry(path,64,d,16),c,0,0,0,p);o.path=path;return o}
function rock(x,y,z,d,c){let o=mesh(new T.DodecahedronGeometry(d),c,x,y,z);o.scale.set(.7+rand(),.45+rand()*.5,.7+rand());o.rotation.y=rand()*6;return o}
function tree(x,y,z,h){
 let phase=Math.abs(Math.sin(x*12+z)),style=phase>.61
 cyl(x,y+h*.29,z,h*.045,h*.58,0x614234,undefined,h*.023)
 for(let j=0;j<7;j++){
 let a=j*2.4+phase*5,b=j===6?0:(style?.16:.23),u=x+Math.cos(a)*h*b,v=z+Math.sin(a)*h*b
 let Y=y+h*(j===6?.87:.51+j*.043)
 let c=[0x306c4d,0x317c59,0x45884e,0x408856,0x62a34e,0x65974b,0x8eb94b][j]
 if(j%2===0)rod([x,y+h*.32,z],[u,Y,v],h*.017,0x634730)
 let o=mesh(new T.DodecahedronGeometry(h*(style?.19:.24),1),new T.MeshStandardMaterial({flatShading:true,color:new T.Color(c).multiplyScalar(.67+phase*.48)}),u,Y,v)
 o.rotation.y=a;o.scale.y=style?1.32:.87}}

function label(str,x,y,z,w,h,bg=ink,fg=white){let a=document.createElement('canvas');a.width=768;a.height=256;let k=a.getContext('2d');k.fillStyle='#'+bg.toString(16).padStart(6,'0');k.fillRect(0,0,768,256);k.fillStyle='#'+fg.toString(16).padStart(6,'0');k.font='bold 148px Segoe UI';k.textAlign='center';k.fillText(str,384,176,680);let map=new T.CanvasTexture(a);map.colorSpace=T.SRGBColorSpace;return mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z)}
function water(x,y,z,w,d,col,ellipse=false){
 let geo=ellipse?new T.CircleGeometry(1,96):new T.PlaneGeometry(2,2)
 let mat=new T.ShaderMaterial({uniforms:{time:{value:0},tint:{value:new T.Color(col)},sz:{value:new T.Vector2(w,d)}},vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
 varying vec2 v;uniform float time;uniform vec3 tint;uniform vec2 sz;
 void main(){vec2 p=v*sz*7.;float t=time*2.;
 float a=sin(p.y*2.+sin(p.x*.91+t)+t)+sin(p.y*3.57-p.x*.46+sin(p.x*1.56-t)-t)+sin(p.y*.73+p.x*.56+t);
 vec3 col=tint*(.84+.058*a+.15*v.x)+vec3(.8,.94,1.)*(smoothstep(2.34,3.,a)*.43+.07*(1.-v.y));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`})
 let o=mesh(geo,mat,x,y,z);o.scale.set(w/2,d/2,1);o.rotation.x=-Math.PI/2;o.castShadow=false;anim.push(t=>mat.uniforms.time.value=t);return mat.uniforms.tint.value}
function ripples(x,y,z,d){for(let i=0;i<4;i++){let o=mesh(new T.RingGeometry(.965,1,64),new T.MeshBasicMaterial({color:0xfffbee,transparent:true}),x,y+.008,z);o.castShadow=false;o.rotation.x=-Math.PI/2;anim.push(t=>{let v=(t*.78+i/4)%1;o.scale.setScalar(d*(.12+v));o.material.opacity=(1-v)*.67})}}
function pour(x,y,z,end,d,col,dx=0){
 let pts=Array.from({length:10},(_,i)=>[x+dx*i/9,y-(y-end)*i*i/81,z])
 let jet=pipe(pts,d,col)
 jet.material.roughness=.21
 let tick={value:0}
 jet.material.onBeforeCompile=sh=>{
 sh.uniforms.runTime=tick
 sh.vertexShader="varying vec2 flowUV;\n"+sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nflowUV=uv;')
 sh.fragmentShader="uniform float runTime; varying vec2 flowUV;\n"+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float w=flowUV.x*22.-runTime*27.;float v=flowUV.y*6.283;
 float b=sin(v*13.+sin(w))+sin(v*7.-w*.4)+sin(v*22.+w*.73)+.6*sin(w);
 diffuseColor.rgb=diffuseColor.rgb*(.94+.065*b)+vec3(.34)*smoothstep(2.17,3.64,b);`)
 }
 anim.push(t=>tick.value=t)
 ripples(x+dx,end,z,d*7)
 for(let i=0;i<84;i++){let a=rand()*6.28,f=rand(),l=rand();let o=rock(0,0,0,d*(.06+l*.16),i%3?col:white)
 anim.push(t=>{let v=(t*2.6+f)%1;o.position.set(x+dx+Math.cos(a)*v*d*3,end+d*8*l*v*(1-v),z+Math.sin(a)*v*d*3)})}}
function pump(){
 box(0,.15,0,3.7,.3,1.6,ink,.05)
 for(let x of [-1.45,1.45])for(let z of [-.65,.65])box(x,.37,z,.22,.23,.22,steel,.025)
 box(-.57,1.03,0,2.26,1.17,1.24,tex(paintTex(0xe5a21b,.72)),.08)
 for(let i=0;i<10;i++)box(-1.47+i*.089,1.09,.627,.052,.72,.035,ink,.01)
 box(.09,1.09,.626,.63,.73,.05,ink,.03)
 for(let i=0;i<3;i++)rod([-.09+i*.17,1.26,.65],[-.09+i*.17,1.26,.68],.06,[green,white,0xe54927][i])
 box(.08,.96,.66,.4,.13,.02,steel)
 cyl(-1.18,1.86,-.22,.09,.6,ink);cyl(-1.18,2.14,-.22,.14,.07,steel)
 rod([.56,.91,0],[1.56,.91,0],.48,tex(paintTex(0x255985,.7)))
 for(let x of [.69,1.36])rod([x,.91,0],[x+.09,.91,0],.55,ink)
 for(let i=0;i<10;i++){let a=i*.628;rod([1.44,.91+.48*Math.sin(a),.48*Math.cos(a)],[1.5,.91+.48*Math.sin(a),.48*Math.cos(a)],.04,steel)}
 pipe([[1.54,.91,0],[2,.91,0],[2.42,.75,.48],[2.45,.48,.96],[2.77,-.91,2.56]],.19,black)
 pipe([[1.06,1.23,0],[1.06,1.8,0],[1.06,1.94,-.5],[1.06,1.1,-1.76],[1.06,-.14,-2.36],[1.06,-.14,-5]],.17,ink)
 for(let y of [1.47,1.58])cyl(1.06,y,0,.25,.08,steel)
 for(let z of [-3])rod([1.06,-.14,z],[1.06,-.14,z-.15],.206,blue)

 for(let x of [-1.76,.62])for(let z of [-.68,.68]){box(x,1,z,.066,1.5,.066,ink,.01);box(x,.29,z,.145,.16,.16,steel,.01)}
 for(let z of [-.68,.68])box(-.57,1.735,z,2.44,.07,.07,ink,.01)
 for(let x of [-1.76,.62])box(x,1.735,0,.07,.07,1.38,ink,.01)
 label('P–01',-.24,1.455,.625,.33,.13)
 box(-.55,.478,.66,2,.085,.02,tex(hazardStripe()))
 for(let x of [-1.62,-.5,.48])for(let y of [.61,1.53])rod([x,y,.61],[x,y,.645],.022,steel)
 for(let x of [-1.62,-.5,.48])box(x,.98,.625,.013,.82,.005,0x815729)
 for(let y of [.7,.8,.9,1,1.1,1.2,1.3,1.4])box(-1.708,y,0,.03,.043,.98,ink)
 for(let x of [1.64,1.73,1.91])rod([x,.91,0],[x+.046,.91,0],.212,steel)
 for(let j=0;j<19;j++){let path=new T.CatmullRomCurve3([[1.54,.91,0],[2,.91,0],[2.42,.75,.48],[2.45,.48,.96],[2.77,-.91,2.56]].map(v=>V(...v)))
 rod(path.getPoint(.25+j*.032).toArray(),path.getPoint(.258+j*.032).toArray(),.197,ink)}
 
 label('AUTO',.08,.965,.675,.3,.11,black,0x6ef9bd)
 {let o=cyl(-.48,1.667,0,.075,.1,0xff650b);o.material.emissive.setHex(0xff5400);anim.push(t=>o.material.emissiveIntensity=.35+1.75*Math.pow(Math.cos(4*t),6))}
}
function tex(map,color=0xffffff){return new T.MeshStandardMaterial({map,color,roughness:.71})}
function tile(map,n,m=n){let q=map.clone();q.repeat.set(n,m);q.needsUpdate=true;return q}
function ground(x,y,z,w,d,c){return box(x,y-.55,z,w,1.1,d,tex(tile(groundDetailTex(),w/5,d/5),c))}
function pack(x,y,z,fn,angle=0){
 let world=s;s=new T.Group();fn();let g=add(s,x,y,z,world);s=world;g.rotation.y=angle;return g
}
const smooth=u=>(u=Math.max(0,Math.min(1,u)),u*u*(3-2*u))
function mark(txt,pos,dx,dy,from=0,to=10){pins.push({txt,pos,dx,dy,from,to})}
function view(a,b,c,d){
 gaze=u=>{u=.45*u+.55*smooth(u);cam.position.copy(V(...a).lerp(V(...d),u));cam.lookAt(V(...b).lerp(V(...c),u))}}
function batch(n,geo,mat,init,run){
 let m=add(new T.InstancedMesh(geo,mat,n),0,0,0),obj=new T.Object3D()
 m.frustumCulled=false;let arr=Array.from({length:n},(_,i)=>init(i))
 function update(t){arr.forEach((v,j)=>{run(obj,v,t,j);obj.updateMatrix();m.setMatrixAt(j,obj.matrix)});m.instanceMatrix.needsUpdate=true}
 if(run.length>2)anim.push(update);else update(0)
 return m
}
import {Reflector} from 'three/examples/jsm/objects/Reflector.js'
import {buildFracturedRockGeo,makeRockVariantMat} from '../src/sim/vehicles/miningBlastAssets.ts'
function surface(x,y,z,w,h,color,reflection=true,river=false){
 const shader={
 uniforms:{color:{value:null},textureMatrix:{value:null},tDiffuse:{value:null},clock:{value:0},current:{value:river?1:0}},
 vertexShader:`uniform mat4 textureMatrix;
 varying vec4 tc; varying vec3 wp;
 void main(){
 tc=textureMatrix*vec4(position,1.);
 wp=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec4 tc;varying vec3 wp;uniform sampler2D tDiffuse;uniform float clock; uniform float current;uniform vec3 color;
 float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
 void main(){
 vec2 p=wp.xz-vec2(0.,clock*current*.96);vec2 d=vec2(.68,-.27)*clock;
 vec3 eye=normalize(cameraPosition-wp);
 float n=noise(p*vec2(1.6,3.)+d);
 float q=noise(p*vec2(4.,13.)-d*2.3+n*1.7);
 float b=noise(p*vec2(11.,26.)+d*3.7+q*1.55);
 vec2 slope=vec2(b-.5,q-.5)*.124+vec2(q-.5,n-.5)*.095;
 float f=pow(1.-clamp(eye.y,0.,1.),3.);
 float r=clamp(.066+f*.55+slope.y*.67, .02,.69);
 vec2 uv=tc.xy/tc.w+vec2(.25,.41)*slope;
 vec3 reflected=texture2D(tDiffuse,clamp(uv,vec2(.002),vec2(.998))).rgb;
 float cloudy=noise(p*.17+clock*.05)+.46*noise(p*.41-d*.12);
 vec3 water=color*(.76+.26*cloudy+.09*(n+q-1.));
 vec3 rgb=mix(water,reflected,r)+vec3(.69,.81,.91)*(.019+f*.09+.14*slope.y);
 float glint=smoothstep(1.6,1.96,q+b)*.6;
 gl_FragColor=vec4(rgb+glint,1.);
 #include <colorspace_fragment>
 }`}
 let o=new Reflector(new T.PlaneGeometry(w,h),{shader,color,textureWidth:preview?464:864,textureHeight:preview?260:486,multisample:0,clipBias:.0002})
 o.rotation.x=-Math.PI/2;add(o,x,y,z)
 const reflect=o.onBeforeRender
 o.onBeforeRender=function(renderer,scene,camera,...args){if(camera===cam&&reflection&&(shot!==2||(x<75?cam.position.x<58:cam.position.x>60)))reflect.call(o,renderer,scene,camera,...args)}
 anim.push(t=>o.material.uniforms.clock.value=t)
 return o.material.uniforms.color.value
}
function pontoon(){
 pump()
 const deck=tex(tile(diamondPlate(),5,3),0x9faeb2)
 box(0,-.089,0,4.84,.165,3.12,deck,.036)
 for(let z of [-1.18,1.18]){
 rod([-2.48,-.48,z],[2.48,-.48,z],.405,tex(tile(steelTex(true),5,1),0x657886))
 for(let x of [-2.43,-1.64,-.65,.65,1.64,2.43])rod([x-.035,-.48,z],[x+.035,-.48,z],.424,ink)
 box(0,-.16,z*1.33,4.9,.18,.06,tex(tile(hazardStripe(),6,1)))
 }
 for(let x of [-2.22,-1.05,0,1.05,2.22])box(x,-.27,0,.17,.26,2.31,ink,.013)
 for(let [a,b,z] of [[-2.31,1.64,1.48],[-2.31,.53,-1.48],[1.55,2.31,-1.48]])rail(a,b,z)
 pack(-2.31,0,0,()=>rail(-1.48,1.48,0),1.5708)
 for(let x of [-2.32,2.32])for(let z of [-1.36,1.36]){
 cyl(x,.11,z,.071,.27,ink);cyl(x,.232,z,.11,.05,steel)}
 mesh(new T.TorusGeometry(.27,.065,16,52),0xf15d17,-1.68,.66,1.54)
 for(let j=0;j<4;j++){let a=(j+.5)*Math.PI/2;let g=mesh(new T.TorusGeometry(.27,.068,12,12,.37),white,-1.68,.66,1.54);g.rotation.z=a}
 for(let k of [-1,1]){
 rod([k*1.7,.07,-.84],[k*1.7,.07,.84],.047,steel)
 pipe([[k*2.32,.2,-1.36],[k*4.2,.12,-3.7],[k*7.3,.76,-10.1]],.018,0x695c42)
 cyl(k*7.3,.68,-10.1,.073,.92,0x905530)
 cyl(k*7.3,1.12,-10.1,.076,.13,gold)}
 // Orange collars carrying the discharge line between float and bank
 for(let z of [-2.94,-3.85,-4.68]){
 rod([1.06,-.14,z-.32],[1.06,-.14,z+.32],.351,0xff801c)
 for(let a of [-.245,.245])rod([1.06,-.14,z+a-.026],[1.06,-.14,z+a+.026],.365,ink)}
 for(let j=0;j<6;j++)rod([-1.42+j*.14,1.615,.44],[-1.42+j*.14,1.615,-.32],.023,ink)
 rod([.28,1.67,-.53],[.28,2.08,-.53],.025,steel);cyl(.28,2.14,-.53,.065,.115,0xe74809)
}
// Elevations use the same datum as Gold Mine GM02. The shore is the intersection
// of a level water surface with graded, irregular banks cut out of the actual floor.
const level=FLOOR_Y-.96
const boundary=[[16,-12],[18,-17],[27,-18.3],[34,-17.4],[37.8,-14.2],[39.3,-5.8],[39,3],[38.1,9.6],[36.7,16.2],[33,23.4],[28.1,29],[22,31.1],[15,32.4],[10,31],[8.3,27],[9.1,22.6],[12.6,17.5],[12,11],[14.4,5.7],[14.9,-3.2]]
function shore(x,z){
 let dist=1e5,inside=false
 for(let j=0,k=boundary.length-1;j<boundary.length;k=j++){
 let [a,b]=boundary[k],[c,d]=boundary[j],u=c-a,v=d-b
 let t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)))
 dist=Math.min(dist,(x-a-u*t)**2+(z-b-v*t)**2)
 if((b>z)!=(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside}
 return (inside?-1:1)*Math.sqrt(dist)+.38*Math.sin(x*1.31+z*.68)+.17*Math.sin(x*3+z*4.6)+.078*Math.sin(x*14.2-z*6.5)
}
function ditch(x){return 25.4+Math.sin(x*.21)*1.14+.43*Math.sin(x*.62)+.047*x}
function branch(z){return 25.8+Math.sin(z*.49)*1.3+.2*Math.sin(z*2)}
function cutFloor(terrain){
 const geo=terrain.geometry,idx=geo.index,p=geo.attributes.position,uv=geo.attributes.uv,col=geo.attributes.color
 let keep=[]
 for(let j=0;j<idx.count;j+=3){
 let a=idx.getX(j),b=idx.getX(j+1),c=idx.getX(j+2),x=(p.getX(a)+p.getX(b)+p.getX(c))/3,z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3
 if(x>-50&&x<47.5&&z>-41.25&&z<40)continue
 if(shot!==1&&x>113.75&&x<182.5&&Math.abs(z)<28.75)continue
 keep.push(a,b,c)}
 geo.setIndex(keep)
 // Interpolate the parent mesh and its UVs at the perimeter to avoid cracks.
 let patch=new T.PlaneGeometry(97.5,81.25,624,520).rotateX(-Math.PI/2).translate(-1.25,0,-.625)
 let P=patch.attributes.position,U=patch.attributes.uv,C=new Float32Array(P.count*3)
 let stride=geo.parameters.widthSegments+1
 let wet=new T.Color(0x4f4036),clay=new T.Color(0x827060),cc=new T.Color()
 for(let j=0;j<P.count;j++){
 let x=P.getX(j),z=P.getZ(j),ix=(x+175)/1.25,iz=(z+145)/1.25,h0=0
 let k=Math.floor(ix)+stride*Math.floor(iz),fx=ix%1,fz=iz%1
 cc.setRGB(0,0,0);let u=0,v=0
 for(let n=0;n<4;n++){
 let a=k+(n%2)+(n>>1)*stride,wt=(n%2?fx:1-fx)*(n>>1?fz:1-fz)
 h0+=wt*p.getY(a);cc.r+=wt*col.getX(a);cc.g+=wt*col.getY(a);cc.b+=wt*col.getZ(a)
 u+=wt*uv.getX(a);v+=wt*uv.getY(a)}
 let h=h0
 if(x>2&&x<46&&z>-25&&z<38){
 let d=shore(x,z),bank=Math.min(0,Math.max(-4.45,(d-1.35)*.739))
 h+=bank
 if(d<3)cc.lerp(clay,.68*smooth((3-d)/2)).lerp(wet,smooth((d+2)/1.5)*smooth((2-d)/1.8))}
 let across=Math.abs(z-ditch(x)),north=Math.abs(x-branch(z))
 if(x<13&&x>-48&&across<2.6){
 let run=(x+48)/61
 h=Math.min(h,h0-(.41+run*.85)*smooth((2.27-across)/1.49)*smooth((x+48)/2))
 cc.lerp(wet,smooth((2.57-across)/1.26))}
 if(z< -12&&z> -40&&north<2.25){
 let run=(z+40)/28;h=Math.min(h,h0-(.48+.83*run)*smooth((1.94-north)/1.26)*smooth((z+40)/2))
 cc.lerp(wet,smooth((2.22-north)/1.29))}
 if(h<h0-.01)h+=.038*Math.sin(x*6+z*5.65)*Math.sin(z*13.27)
 P.setY(j,h);U.setXY(j,u,v);cc.toArray(C,j*3)
 }
 patch.setAttribute('color',new T.BufferAttribute(C,3));patch.computeVertexNormals()
 let bed=mesh(patch,terrain.material,0,0,0);bed.name='GoldMine • Sump & drains'
}
function runoff(a,b,north=false){
 let g=new T.PlaneGeometry(1,1,12,190),p=g.attributes.position
 for(let i=0;i<p.count;i++){
 let f=.5-p.getY(i),v=a+(b-a)*f,l=p.getX(i)*3.41,x=north?branch(v)+l:v,z=north?v:ditch(v)+l
 let h=mineGround(x,z)-.17-.8*f
 p.setXYZ(i,x,h,z)}
 g.computeVertexNormals()
 let mat=new T.ShaderMaterial({uniforms:{time:{value:0}},side:T.DoubleSide,
 vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 v;uniform float time;
 void main(){float a=(v.y*85.+time*3.8)+sin(v.x*14.)*.31;float b=sin(v.x*99.+sin(a))+.6*sin(a*5.1);
 gl_FragColor=vec4(vec3(.27,.164,.094)*(.89+.11*b)+smoothstep(1.32,1.62,b)*.23,1.);
 #include <colorspace_fragment>
 }`})
 mesh(g,mat,0,0,0);anim.push(t=>mat.uniforms.time.value=t)
}
function terrain(){
 let site=buildGoldMineSite(s);site.cutaway.setOn(false)
 s.remove(site.hemi,site.sun,site.sun.target,site.rim)
 cutFloor(site.terrainMesh)
 // Reserve the pipe corridor through the talus and the pond construction area.
 site.group.traverse(o=>{
 if(!o.isInstancedMesh)return
 let m=new T.Matrix4(),p=new T.Vector3()
 for(let j=0;j<o.count;j++){
 o.getMatrixAt(j,m);p.setFromMatrixPosition(m)
 if((p.x>39&&p.x<113&&Math.abs(p.z-1.06)<4.25)||(shot!==1&&p.x>113&&p.x<194&&Math.abs(p.z)<36))
 o.setMatrixAt(j,m.makeScale(0,0,0))}
 o.instanceMatrix.needsUpdate=true})
 let mats=site.rockMats
 for(let m=0;m<3;m++){
 let geo=buildFracturedRockGeo(34+m,.78,.67,.86,1)
 batch(370,geo,mats[m],j=>{
 let n=Math.floor(rand()*boundary.length),p=boundary[n],q=boundary[(n+1)%boundary.length],u=rand(),x=p[0]+(q[0]-p[0])*u+(rand()-.5)*4,z=p[1]+(q[1]-p[1])*u+(rand()-.5)*4
 let d=shore(x,z),y=FLOOR_Y+Math.min(0,(d-1.35)*.739)
 let size=.04+.58*Math.pow(rand(),4)
 if(x>35&&Math.abs(z-1.06)<1.1)size=0;if(j%4===0){x=rand()*43-36;z=ditch(x)+(rand()>.5?1:-1)*(1.91+rand());y=FLOOR_Y}
 return [x,y,z,size,rand()*6]},(o,[x,y,z,f,t])=>{o.position.set(x,y,z);o.rotation.set(t,t*2,t*.1);o.scale.set(f*1.45,f*.81,f)}).castShadow=true}
 surface(24,level,7,39,58,0x825b3b,true)
 runoff(-46,11);runoff(-39,-16,true)
 const truck=buildHaulTruck('HT 07'),exc=buildExcavator('EX 03')
 add(truck.root,-21,-15.5,-13).rotation.y=2.31
 add(exc.root,-39.4,-15.5,-.5).rotation.y=1.37
 exc.boom.rotation.x=-.64;exc.stick.rotation.x=2.51;exc.bucket.rotation.x=-1.68;exc.updateCylinders()
 for(let j=0;j<36;j++){let x=-44+rand()*6,z=rand()*17-10
 mesh(buildFracturedRockGeo(4+j,1+rand()*1.6,.62+rand()*1.18,1.16,1),mats[j%3],x,-15.6,z)}
 // Wheel tracks lead to the existing haul road.
 for(let d of [-1.76,1.76]){
 let a=[];for(let j=0;j<=60;j++){let v=j/60,x=-29+v*21+d*.77,z=-5-27*v+d*.61
 a.push([x,-15.559,z])}
 pipe(a,.094,0x473e39)}
 for(let j=0;j<14;j++){
 let x=44.5,z=j*1.9-13
 cyl(x,FLOOR_Y+.46,z,.065,.92,0xf0af31);cyl(x,FLOOR_Y+.73,z,.067,.106,ink)}
 if(shot===0){
 batch(2600,new T.BoxGeometry(.033,1.42,.033),new T.MeshBasicMaterial({color:0xe0ebf8,transparent:true,opacity:.5}),()=>[rand()*155-69,rand()*110-48,rand()],(o,[x,z,f],t)=>{let v=(t*.74+f)%1;o.position.set(x+v*8,28-v*(28-mineGround(x+v*8,z)),z);o.rotation.z=.18})}
 batch(shot===0?360:85,new T.RingGeometry(.965,1,36),new T.MeshBasicMaterial({color:0xe5d7c6,transparent:true,opacity:.26}),()=>[rand()*28+9,rand()*46-16,rand()],(o,[x,z,f],t)=>{let u=(f+t*.89)%1;o.position.set(x,level+.014,z);o.rotation.x=-Math.PI/2;o.scale.setScalar(shot===0?u*.49:u*.15)})
}
function hdpe(){
 let arr=[[38,-16.24,1.06],[38.9,-15.82,1.06],[39.56,-15.48,1.06]];for(let x=40.5;x<=117;x+=.5){
 let grade=(mineGround(x+.66,1.06)-mineGround(x-.66,1.06))/1.32
 let pad=Math.max(0,mineGround(x+.26,1.06)-mineGround(x,1.06))
 arr.push([x,(x>=102?0:mineGround(x,1.06))+.29+Math.max(.165*Math.abs(grade),pad),1.06])}
 arr.push([118,.29,1.06],[119,.32,1.06],[120.35,.32,1.06])
 let q=pipe(arr,.212,black);q.geometry.dispose();q.geometry=new T.TubeGeometry(q.path,328,.212,24)
 for(let z of [.856,1.264]){let line=arr.map(([x,y])=>V(x,y+.05,z));mesh(new T.TubeGeometry(new T.CatmullRomCurve3(line),330,.023,12),blue,0,0,0)}
 for(let j=0;j<25;j++){let v=(j+.6)/25,a=q.path.getPointAt(v),d=q.path.getTangentAt(v)
 rod(a.toArray(),a.clone().addScaledVector(d,.14).toArray(),.236,j%2?ink:blue)
 if(Math.abs(d.y)<.3&&a.x>40)box(a.x,a.y-.25,a.z,.26,.14,.85,steel,.02)}
 if(shot===2)for(let j=0;j<16;j++){
 let p=pack(0,0,0,()=>{for(let k of [-1,1])rod([-.6,0,k*.49],[0,0,0],.116,new T.MeshBasicMaterial({color:0xffda4d}))})
 anim.push(t=>{let v=(j/16+t*.285)%1;p.position.copy(q.path.getPointAt(v));p.position.y+=.68;p.rotation.z=Math.asin(q.path.getTangentAt(v).y);p.visible=v<.995})}
}


function rail(a,b,z,y=0){
 let n=Math.ceil((b-a)/1.55)
 for(let i=0;i<=n;i++){let x=a+i*(b-a)/n
 cyl(x,y+.52,z,.035,1.07,gold);cyl(x,y+.09,z,.069,.18,ink)}
 for(let h of [.55,1.05])rod([a,y+h,z],[b,y+h,z],.036,gold)
}
function sack(){
 // Flexible woven sack resting on a pivoted tipping tray. Local origin at the mouth.
 const g=new T.SphereGeometry(1,56,42),p=g.attributes.position
 for(let j=0;j<p.count;j++){
 let x=p.getX(j),y=p.getY(j),z=p.getZ(j),f=v=>Math.sign(v)*Math.pow(Math.abs(v),.56),u=(f(x)+1)*.5
 let w=.52+.48*smooth(u*5),k=.01*Math.sin(68*u+3*y)*(.4+Math.abs(x))
 p.setXYZ(j,-u*.94,f(y)*(.175+k)*w+.024*Math.sin(u*4),f(z)*.231*w)}
 g.computeVertexNormals()
 mesh(g,tex(groundDetailTex(),0xfffffc),0,0,0)
 box(-.92,0,0,.04,.014,.48,white,.004)
 box(-.5,-.208,0,1,.04,.54,steel,.008)
 for(let z of [-.25,.25]){box(-.52,-.125,z,.95,.13,.02,ink,.009);box(-.73,.018,z,.08,.4,.035,gold,.012)}
 box(-.73,.203,0,.08,.032,.52,gold,.01)
 label('25 kg',-.425,.029,.234,.39,.167,ink,white)
 for(let x of [-.211,-.632])box(x,.025,.23,.021,.165,.021,blue)
 box(-.028,.005,0,.083,.1,.158,white,.02)
}
function station(){
 // steel platform, guard rails and agitator
 box(-.36,.04,0,2.56,.08,1.92,tex(concreteTex()),.016)
 for(let x of [-.76,.57])for(let z of [-.54,.54]){
 box(x,.251,z,.086,.38,.086,ink,.006);box(x,.097,z,.18,.037,.18,steel,.008)}
 box(-.1,.441,0,1.75,.093,1.39,tex(diamondPlate()),.014)
 box(-.1,.437,.704,1.71,.073,.009,tex(tile(hazardStripe(),3,1)))
 for(let x of [-.79,.59])box(x,.498,0,.051,.029,1.34,gold,.007)
 for(let z of [-.43,0,.43])box(-1.18,.149,z,.72,.133,.079,0x8e643c,.009)
 for(let j=0;j<6;j++)box(-1.18,.244,-.5+j*.2,.79,.052,.173,0xba8550,.008)
 for(let k=0;k<2;k++){
 box(-1.22,.392+k*.221,.04,.584,.248,.928,tex(groundDetailTex(),0xfff6dc),.102)
 for(let z of [-.27,.27])box(-1.22,.52+k*.22,z,.482,.011,.046,blue,.006)
 }
 for(let k=0;k<5;k++)box(.17,2.16,-.1+.03*k,.115,.006,.012,steel,.002)
 pipe([[.191,1.929,-.15],[.207,1.932,-.43],[.235,1.71,-.591],[.246,.61,-.59],[.06,.51,-.65]],.012,black)
 box(-.224,2.05,-.48,.195,.172,.152,tex(paintTex(0xffa320,.65)),.018)
 for(let z of [-.38,.38]){
 rod([-.24,1.73,z],[-.39,1.48,z],.019,steel)
 rod([-.39,1.48,z],[-.54,.486,z],.021,steel)}
 
 // open head drum
 let prof=[[.01,.49],[.388,.49],[.424,.523],[.434,.583],[.418,.61],[.43,.82],[.441,.86],[.44,.895],[.426,.918],[.426,1.23],[.447,1.26],[.449,1.308],[.43,1.332],[.422,1.51],[.401,1.547],[.444,1.56],[.446,1.617],[.398,1.617],[.391,1.54],[.391,.53],[.01,.53]]
 let barrel=mesh(new T.LatheGeometry(prof.map(p=>new T.Vector2(...p)),80),tex(paintTex(0x095bcb,.25)),0,0,0);barrel.material.roughness=.33
 for(let y of [.588,.877,1.29,1.59])mesh(new T.TorusGeometry(y===.588?.43:.443,.009,10,76),0x023ea6,0,y,0).rotation.x=Math.PI/2
 label('MIX   01',0,1.092,.433,.381,.14,white,ink)
 for(let y of [.732,.798,1,1.16,1.38,1.45])box(.306,y,.305,.074,.01,.008,white).rotation.y=.78
 let tint=water(0,1.503,0,.8,.8,0x3abccc,true)
 // motor, bearings, mount and shaft
 box(.17,1.16,-.537,.082,1.34,.087,ink,.012)
 box(.17,1.835,-.27,.17,.065,.72,steel,.01)
 cyl(.17,1.981,-.04,.105,.26,ink)
 for(let j=0;j<14;j++){let a=j*Math.PI/7;box(.17+.109*Math.sin(a),1.98,-.04+.109*Math.cos(a),.025,.192,.018,blue,.004).rotation.y=a}
 cyl(.17,2.125,-.04,.126,.05,blue);cyl(.17,2.155,-.04,.083,.012,ink)
 cyl(.17,1.637,-.04,.016,.41,steel);cyl(.17,1.761,-.04,.045,.082,black)
 for(let z of [-.39,.39]){
 box(-.225,1.269,z,.046,1.555,.046,ink,.007)
 box(-.225,2.05,z,.105,.113,.069,gold,.007)
 rod([-.225,2.05,z-.14],[-.225,2.05,z+.14],.033,steel)}
 let tray=pack(-.225,2.05,0,()=>pack(.086,.236,0,sack))
 anim.push(t=>{let a=shot===3?smooth((t-.29)/1.32)*(1-smooth((t-4.02)/1.54)):0
 tray.rotation.z=-a*1.01
 tint.copy(new T.Color(0x3bbecd)).lerp(new T.Color(0xcdeeee),shot===3?smooth((t-1.31)/4):1)})
 if(shot===3){
 batch(1300,new T.IcosahedronGeometry(.007,0),new T.MeshBasicMaterial({color:0xfffbea}),()=>[1.24+rand()*2.68,rand()-.5,rand()-.5,rand()],(o,[start,x,z,q],t)=>{
 let v=(t-start)/.374,a=smooth((start-.29)/1.32)*1.01
 o.scale.setScalar(v<0||v>1?0:.53+q*.92)
 o.position.set(-.225+.086*Math.cos(a)+.236*Math.sin(a)+x*(.049+.087*v)+.022*v,2.05-.086*Math.sin(a)+.236*Math.cos(a)-(.547-.086*Math.sin(a)+.236*Math.cos(a))*v*v,z*(.104+.1*v))})}
 batch(380,new T.SphereGeometry(.008,6,4),new T.MeshBasicMaterial({color:0xfbffff}),()=>[rand()*6.28,.05+.322*rand(),rand()],(o,[a,d,l],t)=>{
 let v=a+t*(4.5-6*d),m=.69+.57*Math.sin(t*6+12*l)
 o.position.set(Math.cos(v)*d,1.505+.005*m,Math.sin(v)*d)
 o.scale.set(m*.68,.4*m,2*m);o.rotation.y=-v})
 // brass ball valve and delivery pipe
 rod([.39,.723,0],[1.42,.723,0],.054,steel)
 for(let x of [.45,.52,.81,.98,1.38])rod([x,.723,0],[x+.046,.723,0],.069,ink)
 rod([.86,.723,0],[.963,.723,0],.084,0xc39c51)
 cyl(.912,.823,0,.03,.116,ink)
 let valve=pack(.912,.889,0,()=>{box(.089,0,0,.286,.041,.063,0xf5391d,.013);cyl(0,.025,0,.02,.02,steel)})
 anim.push(t=>valve.rotation.y=shot===4?(1-smooth((t-.4)/.72))*Math.PI/2:shot<4?1.57:0)
 if(shot===4){
 let stream=pack(1.42,.723,0,()=>pour(0,0,0,-1.363,.047,0xbcecf4,.47))
 anim.push(t=>{let a=smooth((t-.72)/.57);stream.scale.set(Math.max(.001,Math.sqrt(a)),Math.max(.001,a),Math.max(.001,Math.sqrt(a)));stream.visible=a>.006
 stream.children.slice(1).forEach(o=>o.visible=a>.985)})
 }
}


function plant(i){
 if(i===5){section();return}
 if(i!==2&&i!==0)ground(98,0,0,36,95,sand)
 ground(116.6,0,0,5.6,65,0xbb8261)
 ground(131,0,-18,24,22,0xb4c477)
 ground(131,0,18,24,22,0xb4c477)
 ground(144,0,0,5,66,0xbac47b)
 for(let z of [-7.2,7.2]){
 box(130.55,-1.55,z,23.5,3.14,.48,tex(tile(concreteTex(),8,1)))
 rail(119,142,z)
 }
 for(let x of [119.22,141.81])box(x,-1.49,0,.45,3.09,14,tex(tile(concreteTex(),5,1)))
 surface(130.55,-.64,0,22.38,14,i===6?aqua:mud,i>1&&i<6)
 for(let j=0;j<66;j++){
 let x=115+rand()*31,z=-10-rand()*16;tree(x,0,z,2+rand()*5.3)}
 if(i<6){
 if(i!==2&&i!==0){rod([90,.32,1.06],[120.35,.32,1.06],.212,black)}
 for(let x of [115,118.74,119.32,120.26]){rod([x,.32,1.06],[x+.1,.32,1.06],.24,blue);if(x<120)box(x,.065,1.06,.31,.14,.94,steel)}
 pour(120.35,.32,1.06,-.64,.18,0xa97956,1.25)
 pack(118.38,0,3,station)
 for(let z of [-4,-.5,5.7]){cyl(118.88,.66,z,.063,1.32,gold);cyl(118.88,1.21,z,.068,.11,black)}
 if(i===3)view([120.23,2.95,7.78],[118.17,1.59,3],[118.39,1.61,3],[119.85,3.92,6.98])
 if(i===4){view([121.5,2.85,7.12],[119.29,.12,3],[119.94,-.51,3],[122.18,1.73,6.38]);mark('LARUTAN',[120.11,.12,3],175,-116,1.41,4.9)}
 }
 if(i===0||i===2||i===6)river(i)
}
function section(){
 // Front cut through the long axis of the basin, local datum at the waterline.
 let center=130.5
 pack(center,0,0,()=>{
 for(let x of [-11.36,11.36])box(x,-2.26,-3.5,.5,5,7,tex(tile(concreteTex(),1,2)))
 box(0,-2.22,-7.16,23,4.91,.34,tex(tile(concreteTex(),7,2)))
 box(0,-4.99,-3.5,23.22,.48,7,0x8b7664)
 for(let k=0;k<6;k++)box(0,-5.45-k*.46,-3.54,29,.46,7.12,k%2?0x895839:0xaa7552)
 rail(-11.2,11.2,-7.1,.19)
 let waterColor=water(0,-.64,-3.5,22.22,7,mud)
 let m=new T.ShaderMaterial({uniforms:{progress:{value:0}},vertexShader:'varying vec2 q; void main(){q=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
 varying vec2 q;uniform float progress;
 void main(){float y=q.y+.017*sin(q.x*26.+progress*6.)+.01*cos(q.x*65.);float a=smoothstep(1.0-progress*1.34,1.32-progress*1.34,y);
 vec3 c=mix(vec3(.53,.233,.08),vec3(.013,.46,.49),a)*(.51+.49*q.y);
 c+=.038*sin(q.x*29.+q.y*1.5+progress*3.)*q.y;
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`})
 mesh(new T.PlaneGeometry(22.22,4.113),m,0,-2.695,-6.77)
 for(let j=0;j<8;j++)box(0,-4.77,-.5-j*.83,22.2,.1,.85,0x794430)
 let veil=m.clone();veil.uniforms=m.uniforms;veil.transparent=true;veil.depthWrite=false;veil.fragmentShader=veil.fragmentShader.replace("vec4(c,1.)","vec4(c,.37)")
 mesh(new T.PlaneGeometry(22.22,4.11),veil,0,-2.695,.002)
 rod([-11.11,-.64,0],[11.11,-.64,0],.021,0xa4e6ef)
 let floor=box(0,-4.74,-3.33,22.22,.18,6.66,0x71422b)
 anim.push(t=>{let a=smooth((t-.6)/6.1);m.uniforms.progress.value=a;waterColor.copy(new T.Color(mud)).lerp(new T.Color(aqua),a)
 floor.scale.y=1+a*3})
 batch(2050,new T.DodecahedronGeometry(.047),new T.MeshLambertMaterial({color:0x7e472c}),()=>[rand()*21.64-10.82,-.77-rand()*3.85,-rand()*5.8-.09,rand()*6.28,.42+rand()*1.18,rand()],(o,[x,y,z,a,l,q],t)=>{
 let f=smooth((t-.22-q*.84)/(4.24+q*1.86)),d=y+(-4.71+.54*q-y)*f
 o.position.set(x+Math.sin(a+t*1.7)*.106*(1-f),d,z)
 o.scale.setScalar(l*(.76+.61*smooth(t*.72)));o.rotation.z=a+f*4})
 for(let j=0;j<39;j++)tree(-15+rand()*30,0,-12-rand()*14,1.1+rand()*4.5)
 ground(0,.02,-16,62,17,green);for(let j=0;j<23;j++){let o=rock(-39+j*3.5,-4,-39-rand()*6,7+rand()*7,0x509475);o.scale.set(1.5,.76,1)}
 for(let x of [-16,16])box(x,-2.53,-3.5,8.79,5.22,7,soil)
 rod([-15,.326,-3.7],[-10.2,.326,-3.7],.211,black)
 rod([-10.34,.326,-3.7],[-10.19,.326,-3.7],.222,blue)
 })
 view([133.6,2.79,23.9],[130,-2.93,-1],[130.5,-3.16,-1],[129,1.95,21.78])
 mark('PARTIKEL',[129,-1.91,-1],-146,-112,.12,2.57)
 mark('ENDAPAN',[127,-4.31,-1],-124,-134,4.73,7.98)
 mark('AIR LEBIH JERNIH',[135,-1.47,-1],-98,-100,5.44,7.98)
}
function river(i){
 // Receiving channel past the outlet, opposite bank and village.
 surface(152.2,-1.29,0,11.66,87,0x12695f,i===6,true)
 ground(182,-.2,0,48,116,0x95b75c);for(let j=0;j<36;j++)tree(171+j%3*2,-.2,j*1.7-32,3+2*Math.sin(j))
 ground(144.84,-.98,0,3.33,76,soil)
 const rocks=[0x826951,0x826b54,0x555458].map((v,i)=>makeRockVariantMat(v,'river'+i))
 for(let j=0;j<3;j++){
 batch(260,buildFracturedRockGeo(49+j,1,.89,.75,1),rocks[j],k=>{
 let x=k%2?146:158,z=rand()*51-25,size=.1+.81*Math.pow(rand(),2)
 if(Math.abs(z)<1.56&&x===146)size=0
 return [x+(rand()-.5)*1.83,-1.23,z,size,rand()*6]
 },(o,[x,y,z,f,t])=>{o.position.set(x,y,z);o.rotation.set(.18,t,.17);o.scale.set(f*1.17,f,f*1.33)}).castShadow=true}
 for(let x of [146,158]){
 batch(4300,new T.ConeGeometry(.028,.53,4).translate(0,.265,0),new T.MeshLambertMaterial({color:0x79984b}),()=>[x+(x>150?1:-1)*rand()*2,rand()*45-22,rand(),rand()],(o,[x,z,d,a])=>{
 o.position.set(x,x>150?-.205:0,z);o.scale.setScalar(Math.abs(z)<2&&x<150?0:d+.1);o.rotation.set(a-.5,d*4,a*.86-.53)})}
 for(let j=0;j<72;j++){
 let x=j%2?146:158,z=rand()*54-27
 if(Math.abs(z)<1.7&&x===146)continue
 rock(x+rand()-.5,-1.18,z,.3+rand()*.43,j%3?0x8c8169:0x747469)}
 for(let j=0;j<45;j++){
 let x=159+rand()*10,z=rand()*55-28
 if(x<161&&Math.abs(z)>6||z< -14||z>9)tree(x,-.27,z,2+rand()*5)
 if(z<-4||z>18)tree(143+rand()*2.8,0,z,1.6+rand()*4.5)}
 for(let z of [-12,-4,4,12])pack(165,-.2,z,()=>{
 box(0,1.55,0,4.3,3.1,5.6,z===-4?0xffdc9c:0xfff1cf,.025)
 for(let k of [-1,1]){
 box(1.16*k,3.58,0,2.79,.16,6.28,0xab4e2f).rotation.z=-k*.48
 box(-2.17,1.57,k*1.72,.13,1.32,1.05,ink)
 for(let j of [-1,1])box(-2.25,1.57,k*1.72+j*.23,.07,1.12,.36,0x629797)}
 for(let k of [-1,1]){box(-3.1,1.37,k*1.06,.1,2.72,.1,0x644737);box(-2.29,2.35,k*1.68,.17,.07,1.35,white)}
 box(-2.68,2.69,0,1.49,.12,2.51,0x9b5437).rotation.z=.14
 box(-2.19,1.07,0,.12,2.15,1.16,0x785540);box(-2.61,.13,0,.95,.26,1.65,steel)
 mesh(new T.CylinderGeometry(2.32,2.32,5.59,3),0xffefc3,0,1.98,0).rotation.x=Math.PI/2
 })
 if(i!==6)return
 rod([140.94,-.94,0],[146.66,-.94,0],.265,ink)
 for(let x of [146.53,140.9])rod([x,-.94,0],[x+.15,-.94,0],.285,steel)
 box(146.45,-.69,0,.35,1.66,2.2,tex(concreteTex()),.035)
 for(let z of [-1,1])box(146.92,-1.12,z,1.17,.77,.24,tex(concreteTex()))
 pour(146.68,-.94,0,-1.29,.212,0x79b9b6,1.07)
 // outlet monitoring cabinet
 for(let z of [-1.1,-1.64])box(145.32,.64,z,.08,1.4,.08,ink)
 box(145.32,1.43,-1.37,.46,.93,.89,white,.041)
 box(145.32,1.94,-1.37,.59,.09,1.01,ink,.02)
 box(145.561,1.54,-1.36,.034,.32,.59,ink)
 box(145.585,1.55,-1.36,.02,.21,.46,0x3dcd95)
 box(145.32,.084,-1.37,1.2,.18,1.38,tex(concreteTex()),.01)
 for(let k=0;k<4;k++)rod([145.55,1.23,-1.58+k*.13],[145.59,1.23,-1.58+k*.13],.03,k===2?green:ink)
 pipe([[145.31,1,-1.2],[145.37,.86,-1.17],[145.5,.6,-1.18],[145.48,.06,-1.18]],.037,ink)
 for(let h of [1.27,1.36,1.45,1.54])box(145.32,h,-.91,.27,.04,.035,ink)
 cyl(145.32,2.1,-1.37,.11,.24,0x27cf69)
 for(let j=0;j<22;j++){let x=147.89+rand()*9,f=rand()*29,o=box(x,-1.272,0,.028,.012,.27+rand()*.79,0x739d96,.006)
 anim.push(t=>o.position.z=(t*1.4+f)%29-14)}
 view([153.86,3.32,8.42],[146.5,-.31,0],[154.25,-.89,-2],[138.72,11.84,16.21])
 mark('TITIK PANTAU',[145.38,1.34,-1.37],-126,109,.04,2.76)
 mark('SUNGAI WARGA',[152,-1.29,0],156,-116,4.38,6.95)
}

function setup(i){
 if(s)s.traverse(o=>{if(o.isReflector)o.dispose();o.geometry?.dispose?.();o.material?.map?.dispose?.();o.material?.dispose?.()})
 shot=i;seed=37;s=new T.Scene();s.background=new T.Color(0xcce1ea);anim=[];pins=[]
 let sun=new T.DirectionalLight(0xffeed8,2.26)
 let scale=[132,11,60,3,5,14,22][i],target=V(...[[0,-7,0],[33,-15,0],[87,-5,0],[118,1,3],[119,1,3],[130,0,0],[150,0,0]][i])
 sun.position.copy(V(-6,11,5).multiplyScalar(scale*.35).add(target));sun.target.position.copy(target);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-scale,right:scale,top:scale,bottom:-scale,near:.05,far:scale*10});sun.shadow.normalBias=scale*.00055;sun.shadow.bias=-.00011
 s.add(new T.HemisphereLight(0xe5f5ff,0xffdcc8,1.82),sun,sun.target)
 s.fog=new T.FogExp2(0xcce1ea,[.0019,.02,.004,.056,.04,.013,.012][i])
 r.shadowMap.autoUpdate=i===3||i===4;r.shadowMap.needsUpdate=true
 if(i<=2){
 terrain();pack(33,-16.1,0,pontoon,-Math.PI/2);hdpe()
 ripples(31.09,level,2.64,.97)
 if(i===0){
 view([-29,106,134],[8,-19,8],[21,-20.1,11],[-6,40,63])
 mark('PIT',[-58,-7.5,-26],125,103,.21,1.98)
 mark('SUMP',[23,level,7],-134,-126,1.42,5.98)
 mark('SALURAN AIR',[26,-15.93,-26],139,100,3.06,5.85)}
 if(i===1){
 view([23.45,-11.85,8.81],[32.5,-16.1,.69],[32.57,-16.39,.72],[23.38,-11.52,3.7])
 mark('PONTON',[31.65,-16.19,-1.7],-129,-98,.33,2.74)
 mark('SELANG ISAP',[31.09,level,2.64],132,-122,3,5.86)}
 if(i===2){gaze=u=>{let v=.38*u+.62*smooth(u),x=43+v*84,y=mineGround(Math.min(x,104),1),h=-15.5+8*smooth((x-51)/18)+7.5*smooth((x-82)/20);cam.position.set(x-13,h+17+4*v,26);cam.lookAt(x,h-2,1)};mark('SETTLING POND',[126,-.65,1],-89,-150,4.5,6)}
 }
 if(i!==1)plant(i)
}
function draw(n){
 let time=n/24,i=cuts.findLastIndex(v=>time>=v),t=time-cuts[i],u=t/(cuts[i+1]-cuts[i])
 if(i!==shot)setup(i)
 gaze(u);anim.forEach(fn=>fn(t));r.render(s,cam)
 const g=ctx;g.drawImage(r.domElement,0,0,1920,1080)
 let shade=g.createLinearGradient(0,650,0,1080)
 shade.addColorStop(0,'rgba(6,21,34,0)');shade.addColorStop(.52,'rgba(5,24,38,.83)');shade.addColorStop(1,'#051726')
 g.fillStyle=shade;g.fillRect(0,650,1920,430)
 function text(str,x,y,size,bold=false,col='white'){g.fillStyle=col;g.font=(bold?'bold ':'')+size+'px "Segoe UI"';g.fillText(str,x,y)}
 let yellow='#ffce4b'
 g.fillStyle='#0a2535';g.beginPath();g.roundRect(84,63,310,60,8);g.fill()
 text('GOLD MINE',105,104,28,true,yellow);text('0'+(i+1)+'  /  07',278,104,25,true)
 g.fillStyle=yellow;g.fillRect(94,835,9,68)
 text(copy[i][0],131,896,74,true);text(copy[i][1],96,976,40,false,'#edf5fb')
 for(let j=0;j<7;j++){let x=96+j*249;g.fillStyle='#47606e';g.fillRect(x,1034,235,5);g.fillStyle=yellow;g.fillRect(x,1034,235*(j<i?1:j===i?u:0),5)}
 for(let {txt,pos,dx,dy,from,to} of pins){
 let a=smooth((t-from)*3)*smooth((to-t)*3);if(!a)continue
 let v=V(...pos).project(cam),x=960*(1+v.x),y=540*(1-v.y)
 g.globalAlpha=a;g.font='bold 29px Segoe UI';let w=g.measureText(txt).width+46
 let X=Math.max(70,Math.min(1850-w,x+dx-(dx<0?w:0))),Y=Math.max(142,Math.min(720,y+dy))
 g.strokeStyle='white';g.lineWidth=3;g.beginPath();g.moveTo(x,y);g.lineTo(X+(dx<0?w:0),Y);g.stroke()
 g.fillStyle=yellow;g.beginPath();g.arc(x,y,10,0,7);g.fill();g.stroke()
 g.fillStyle='#0a2535';g.beginPath();g.roundRect(X,Y-30,w,60,7);g.fill();text(txt,X+23,Y+10,29,true,'white')
 g.globalAlpha=1
 }
}
async function main(){
 if(!location.search){let start=performance.now();function play(){draw(Math.floor((performance.now()-start)*.024)%1080);requestAnimationFrame(play)}play();return}
 console.log(r.getContext().getParameter(r.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL))
 let list=preview?cuts.slice(0,-1).flatMap((v,j)=>[24*v,24*v+36,12*(v+cuts[j+1]),24*cuts[j+1]-18,24*cuts[j+1]-1]):Array.from({length:1080},(_,i)=>i)
 for(let n of list){
 if(location.hash && !location.hash.slice(1).split(',').includes(String(cuts.findLastIndex(v=>n/24>=v)+1)))continue
 draw(n)
 let body=await new Promise(resolve=>out.toBlob(resolve,'image/jpeg',.965))
 await fetch('/'+n,{method:'POST',body})}
 await fetch('/done')
}
main().catch(e=>fetch('/error',{method:'POST',body:e.stack}))

