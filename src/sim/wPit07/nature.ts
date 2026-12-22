import * as T from 'three';
import { rng } from './kit';

// Seamless fractal soil relief. The same grain drives the colour and bump response.
export function laterite() {
  const size = 2048, random = rng(21983);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(size,size);
  const height = new Float32Array(size*size);
  for (let n=4;n<=1024;n*=2) {
    const grid = Float32Array.from({length:n*n},()=>random()-.5);
    const scale = n / size;
    for(let y=0;y<size;y++){
      const v=y*scale, iy=v|0, lo=iy*n, hi=((iy+1)%n)*n;
      const f=v-iy, b=f*f*(3-2*f);
      for(let x=0;x<size;x++){
        const u=x*scale, ix=u|0, j=(ix+1)%n, s=u-ix, a=s*s*(3-2*s);
        height[y*size+x]+=((grid[lo+ix]*(1-a)+grid[lo+j]*a)*(1-b)+(grid[hi+ix]*(1-a)+grid[hi+j]*a)*b)*(n<128?22:30);
      }
    }
  }
  for(let i=0;i<height.length;i++){
    const v=204+height[i]+(random()-.5)*42;
    image.data[i*4]=v;
    image.data[i*4+1]=v;
    image.data[i*4+2]=v;
    image.data[i*4+3]=255;
  }
  g.putImageData(image,0,0);
  for(let i=0;i<28500;i++){
    const r=0.6+random()**5*9, x=random()*size,y=random()*size;
    const v=130+random()*110, a=random()*Math.PI;
    for(let j=0;j<2;j++){
      g.beginPath();
      g.ellipse(x+j*r*.24,y-j*r*.35,r,r*(.48+.39*random()),a,0,Math.PI*2);
      g.fillStyle=j?'rgba('+v+','+v+','+v+',.86)':'rgba(45,32,24,.46)';
      g.fill();
    }
  }
  const tile = new T.CanvasTexture(canvas);
  tile.wrapS=tile.wrapT=T.RepeatWrapping;
  tile.anisotropy=4;
  const mat = new T.MeshStandardMaterial({map:tile,bumpMap:tile,bumpScale:.052,roughness:.93,vertexColors:true});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 wp=vMapUv;
      float fine=texture2D(map,wp).r;
      float stratum=texture2D(map,mat2(.38,.21,-.21,.38)*wp).r;
      float clay=texture2D(map,wp*.073+stratum*.043).r;
      float grit=texture2D(map,wp*3.824).r;
      float value=.83+(fine-.8)*.86+(stratum-.8)*1.02+(clay-.8)*1.28+(grit-.8)*.41;
      diffuseColor.rgb*=clamp(value,.19,1.34)*mix(vec3(.86,.91,.98),vec3(1.13,1.02,.89),smoothstep(.63,.98,clay));
    `);
  };
  return mat;
}

// A spray of branching stems and individual tapered leaves. Alpha testing keeps
// the outline open even when several crowns overlap in a high-angle shot.
export function canopySpray(){
  const r = rng(1312), canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const g=canvas.getContext('2d')!;
  function leaf(x:number,y:number,a:number,size:number,v:number){
    g.save();g.translate(x,y);g.rotate(a);g.scale(size,size);
    g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(.38,-.51,1,0);g.quadraticCurveTo(.52,.42,0,0);
    g.fillStyle='rgb('+v+','+v+','+(.83*v)+')';g.fill();
    g.beginPath();g.moveTo(0,0);g.lineTo(.88,0);g.strokeStyle='#f8ffd580';g.lineWidth=.021;g.stroke();
    g.restore();
  }
  for(let i=0;i<70;i++){
    const ang=i*2.4,rad=365*Math.sqrt(r()),x=512+Math.cos(ang)*rad,y=511+Math.sin(ang)*rad;
    g.strokeStyle='#756c41';g.lineWidth=4;
    g.beginPath();g.moveTo(512,515);g.lineTo(x,y);g.stroke();
    for(let j=0;j<42;j++){
      const a=ang+(r()-.5)*5.7,d=110*r();
      leaf(x+Math.cos(a)*d,y+Math.sin(a)*d,a,18+r()*51,115+r()*90+d*.42);
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshStandardMaterial({map,alphaTest:.39,side:T.DoubleSide,roughness:.87,vertexColors:true});
  const xyz:number[]=[],uv:number[]=[],rgb:number[]=[],idx:number[]=[];
  for(let j=0;j<13;j++){
    const a=j*2.4, h=j/12*1.35-.39, radius=Math.sqrt(1-h*h);
    const n=new T.Vector3(Math.cos(a)*radius,h,Math.sin(a)*radius);
    const right=new T.Vector3(-Math.sin(a),0,Math.cos(a));
    const up=new T.Vector3().crossVectors(right,n);
    for(const [s,t] of [[-1,-1],[-1,1],[1,1],[1,-1]]){
      const p=n.clone().multiplyScalar(.81).addScaledVector(right,s*.81).addScaledVector(up,t*.79);
      xyz.push(p.x,p.y,p.z);uv.push((1+s)/2,(1+t)/2);
      const v=.74+.62*(p.y+.3);
      rgb.push(v*1.1,v,v*.92);
    }
    const k=j*4;idx.push(k,k+1,k+2,k,k+2,k+3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(idx);geo.computeVertexNormals();
  return {mat,geo};
}
