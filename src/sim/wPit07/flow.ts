import * as T from 'three';
import { Kit, V, rng } from './kit';
import type { XYZ } from './plan';

const gravity = 9.81;
const tint = { pump: 0xa9875e, dose: 0xffd966, outlet: 0xbbd2cf, weir: 0xacd3c8 };
type Flow = keyof typeof tint;

// Continuous around the circumference. Use time of flight as the longitudinal
// coordinate so surface features accelerate with the stream as it falls.
const field = `
  float hash3(vec3 p){
    p=fract(p*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yxz+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float noise3(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec3 e=vec3(1.,0.,0.);
    return mix(mix(mix(hash3(i),hash3(i+e.xyy),f.x),
                   mix(hash3(i+e.yxy),hash3(i+e.xxy),f.x),f.y),
               mix(mix(hash3(i+e.yyx),hash3(i+e.xyx),f.x),
                   mix(hash3(i+e.yxx),hash3(i+1.),f.x),f.y),f.z);
  }
`;
const output = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

export function jet(k: Kit, a: XYZ, b: XYZ, radius: number, kind: Flow) {
  const pump = kind === 'pump', dose = kind === 'dose', weir = kind === 'weir';
  const origin = V(a), end = V(b);
  const run = end.clone().sub(origin).setY(0);
  const drop = a[1] - b[1], flight = Math.sqrt(2 * drop / gravity);
  const side = new T.Vector3(-run.z, 0, run.x).normalize();
  const random = rng(74 + Math.round(b[0] * 154 + b[2] * 73));
  const uniforms = {
    jetTime: { value: 0 },
    seed: { value: random() * 31 },
    flight: { value: flight },
    tint: { value: new T.Color(tint[kind]) },
    muddy: { value: +pump },
    dosing: { value: +dose },
    lowHead: { value: +weir },
  };

  function section(t: number) {
    const center = origin.clone().addScaledVector(run, t);
    center.y -= drop * t * t;
    const tangent = run.clone().setY(-2 * drop * t);
    const up = side.clone().cross(tangent).normalize();
    // Q = area * speed. The V-notch releases a shallow widening sheet.
    const r = radius * Math.sqrt(run.length() / tangent.length());
    const width = weir ? r * (1 + 0.54 * t * t) : r;
    const height = weir ? r * 0.29 / (1 + 0.54 * t * t) : r;
    return { center, tangent, up, width, height };
  }

  const rings = dose ? 44 : 88, sides = dose ? 24 : 56;
  const vertices: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
  for (let i = 0; i <= rings; i++) {
    // Carry the tail just under the receiving surface to hide the open end.
    const t = i / rings * (dose ? 1 : weir ? 1.22 : 1.08);
    const { center, up, width, height } = section(t);
    for (let j = 0; j < sides; j++) {
      const theta = 2 * Math.PI * j / sides;
      const x = Math.cos(theta), y = Math.sin(theta);
      const offset = side.clone().multiplyScalar(x * width).addScaledVector(up, y * height);
      vertices.push(...offset.add(center).toArray());
      normals.push(...side.clone().multiplyScalar(x / width).addScaledVector(up, y / height).normalize().toArray());
      uvs.push(t, theta);
      if (i === rings) continue;
      const p = i * sides + j, q = i * sides + (j + 1) % sides;
      indices.push(p, p + sides, q, q, p + sides, q + sides);
    }
  }
  const body = new T.BufferGeometry();
  body.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  body.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  body.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  body.setIndex(indices);
  const stream = k.mesh(body, new T.ShaderMaterial({
    transparent: true,
    uniforms: { ...uniforms, radius: { value: radius } },
    vertexShader: `
      uniform float jetTime,flight,seed,radius,dosing,lowHead;
      varying vec3 eyePos, outward, parcel;
      varying float t;
      ${field}
      void main(){
        t=uv.x;
        vec2 roundDir=vec2(cos(uv.y),sin(uv.y));
        parcel=vec3(roundDir, t-jetTime/flight);
        float roll=noise3(parcel*vec3(2.1,2.1,8.)+seed)-.5;
        float rib=noise3(parcel*vec3(5.5,5.5,23.)+seed*2.+roll*.87)-.5;
        float chop=noise3(parcel*vec3(11.,11.,39.)+seed+rib)-.5;
        float strength=smoothstep(0.,.14,t)*(.14+.52*t)*(1.-.66*dosing-.8*lowHead);
        vec3 p=position+normal*(radius*strength*(roll+.55*rib+.31*chop));
        outward=normalMatrix*normal;
        eyePos=(modelViewMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*vec4(eyePos,1.);
      }`,
    fragmentShader: `
      uniform float seed,muddy,dosing,lowHead;
      uniform vec3 tint;
      varying vec3 eyePos, outward, parcel;
      varying float t;
      ${field}
      void main(){
        vec2 ring=normalize(parcel.xy);
        vec3 p=vec3(ring,parcel.z);
        float folds=noise3(p*vec3(2.1,2.1,8.)+seed);
        p.xy+=vec2(-ring.y,ring.x)*(folds-.5)*(.12+.49*t);
        float strand=noise3(p*vec3(8.,8.,27.)+seed+folds*.9);
        float fine=noise3(p*vec3(29.,29.,81.)+strand+seed);
        vec3 n=normalize(mix(normalize(outward),normalize(cross(dFdx(eyePos),dFdy(eyePos))),.58));
        vec3 view=normalize(-eyePos);
        vec3 ray=reflect(-view,n)*mat3(viewMatrix);
        float rim=pow(1.-clamp(dot(n,view),0.,1.),3.);
        float sky=smoothstep(-.2,.5,ray.y+strand*.48-.24);
        float gleam=smoothstep(.57,.87,.42*strand+.58*fine);
        vec3 liquid=tint*(.20+folds*.33+.48*strand+.15*fine);
        liquid*=1.-.57*(1.-muddy)*(1.-dosing);
        // PAC first touches the upper left of the mine stream, then disperses.
        float d=max(t-.17,0.);
        float azimuth=2.09+d*1.8+(strand-.5)*(.12+1.7*d);
        float spread=.15+.98*d;
        float gap=length(ring-vec2(cos(azimuth),sin(azimuth)));
        float pac=muddy*smoothstep(.14,.18,t)*(1.-smoothstep(.19,.56,t))*
                  (1.-smoothstep(.02,spread,gap));
        liquid=mix(liquid,vec3(1.,.68,.08),pac*.86);
        float air=smoothstep(.46,.87,.31*folds+.44*strand+.25*fine+.23*t);
        air*=(.22+.75*smoothstep(.06,.96,t))*(1.-dosing)*(.94-.36*muddy);
        liquid=mix(liquid,vec3(.84,.91,.89),air);
        float sheen=(.012+.37*rim+sky*(.025+.28*strand))*(1.-.56*dosing);
        liquid=mix(liquid,vec3(.78,.89,.97),sheen)+vec3(.87,.93,.96)*gleam*(.14+.64*sky);
        gl_FragColor=vec4(liquid,min(.99,.75+.14*muddy+.18*dosing+.2*air+.14*rim));
        ${output}
      }`,
  }), 0, 0, 0);
  stream.name = 'Kucuran ' + kind;
  stream.castShadow = false;
  if (dose) return;

  // Individual parcels peel away from the stream or rebound at impact.
  // Bake release conditions once. The film clock alone determines every frame.
  const start: number[] = [], velocity: number[] = [], life: number[] = [];
  const rebound = weir ? 190 : 460, count = rebound + (weir ? 58 : 244);
  const forward = run.clone().normalize();
  for (let j = 0; j < count; j++) {
    const theta = 2 * Math.PI * random();
    const radial = side.clone().multiplyScalar(Math.cos(theta));
    let point: T.Vector3, speed: T.Vector3;
    if (j < rebound) {
      radial.addScaledVector(forward, Math.sin(theta));
      point = end.clone().addScaledVector(radial, radius * (.36 + random() * .87));
      point.y += .006;
      speed = radial.multiplyScalar(.28 + random() * 1.14).addScaledVector(forward, .47);
      speed.y = (.36 + random() ** 1.5 * 1.88) * (weir ? .48 : 1);
    } else {
      const t = weir ? .5 + random() * .46 : .12 + random() * .77;
      const { center, tangent, up, width, height } = section(t);
      point = center.addScaledVector(radial, width).addScaledVector(up, Math.sin(theta) * height);
      radial.addScaledVector(up, Math.sin(theta));
      speed = tangent.multiplyScalar((.94 + random() * .1) / flight).addScaledVector(radial, .1 + .62 * random());
    }
    const h = Math.max(0, point.y - end.y);
    const duration = (speed.y + Math.sqrt(speed.y ** 2 + 2 * gravity * h)) / gravity;
    start.push(...point.sub(end).toArray());
    velocity.push(...speed.toArray());
    life.push(random(), Math.max(.012, duration), radius * (.011 + random() ** 2 * .048), random());
  }
  const spray = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(2, 2);
  spray.setIndex(quad.index);
  spray.setAttribute('position', quad.attributes.position);
  spray.setAttribute('launch', new T.InstancedBufferAttribute(new Float32Array(start), 3));
  spray.setAttribute('speed', new T.InstancedBufferAttribute(new Float32Array(velocity), 3));
  spray.setAttribute('life', new T.InstancedBufferAttribute(new Float32Array(life), 4));
  spray.instanceCount = count;
  spray.boundingSphere = new T.Sphere(origin.clone().sub(end).multiplyScalar(.5), origin.distanceTo(end) * .5 + 1);
  const drops = k.mesh(spray, new T.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `
      uniform float jetTime;
      attribute vec3 launch,speed;
      attribute vec4 life;
      varying vec2 st;
      varying float opacity;
      void main(){
        float age=fract(life.x+jetTime/(life.y+.048+.13*life.w))*(life.y+.048+.13*life.w);
        float u=age/life.y;
        opacity=smoothstep(0.,.13,u)*(1.-smoothstep(.77,1.,u))*(.52+.38*life.w);
        vec3 gravity=vec3(0.,-9.81,0.);
        vec3 p=launch+age*(speed+.5*gravity*age);
        vec4 pos=modelViewMatrix*vec4(p,1.);
        vec2 v=(modelViewMatrix*vec4(speed+gravity*age,0.)).xy;
        vec2 dir=v/max(.0001,length(v));
        st=position.xy;
        pos.xy+=(dir*st.y*(1.+min(length(v)*.55,3.))+vec2(dir.y,-dir.x)*st.x)*life.z;
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying vec2 st;
      varying float opacity;
      void main(){
        float r2=dot(st,st);
        float a=opacity*(1.-smoothstep(.34,1.,r2));
        if(a<.01) discard;
        vec3 color=mix(tint,vec3(.97,1.,.99),.53+.24*r2+.23*st.x);
        gl_FragColor=vec4(color,a);
        ${output}
      }`,
  }), ...b);
  drops.name = 'Percikan ' + kind;
  drops.castShadow = false;
  drops.renderOrder = 2;

  const foam = k.mesh(new T.PlaneGeometry(radius * 11, radius * 15, 88, 120).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { ...uniforms, radius: { value: radius } },
      vertexShader: `
        uniform float jetTime,radius,seed,lowHead;
        varying vec2 st;
        ${field}
        void main(){
          st=(uv-.5)*vec2(11.,15.)+vec2(0.,2.);
          vec3 p=position;
          float r=length(st);
          float crest=noise3(vec3(st*2.4,jetTime*6.4+seed));
          float eddy=noise3(vec3(st*5.6,jetTime*9.+seed));
          float surge=1.-smoothstep(.65,1.97,r+.23*crest);
          p.y+=radius*surge*(.08+.68*crest*crest+.26*eddy)*(1.-.56*lowHead);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader: `
        varying vec2 st;
        uniform float jetTime,seed,muddy,lowHead;
        ${field}
        void main(){
          float t=jetTime;
          vec2 p=st;
          float r=length(p);
          // Turbulent boil at the point of entry, carried downstream into lace.
          vec2 drift=p-vec2(0.,t*2.9);
          float curl=noise3(vec3(drift*.83,seed+t*1.8));
          float cells=noise3(vec3(drift*2.5+1.6*curl,seed+t*1.28));
          float bubbles=noise3(vec3(drift*8.7+cells*1.7,seed+t*1.6));
          float tail=max(0.,p.y);
          vec2 q=vec2(p.x+.55*(curl-.5),p.y-.65*tail);
          float edge=length(q)+1.19*(curl-.5)+.64*(cells-.5)+.3*(bubbles-.5);
          float boil=1.-smoothstep(.34,1.68,edge);
          float lace=1.-smoothstep(.018,.18,abs(cells+.25*bubbles-.6));
          float froth=boil+(.24+.7*lace)*(1.-smoothstep(.68,3.,edge))*(1.-boil);
          float ripple=cos(10.*length(p-vec2(0.,.14*tail))-t*10.4+seed+curl*3.7+cells);
          float wave=smoothstep(.55,1.,ripple)*smoothstep(.86,1.52,r)*(1.-smoothstep(2.,5.,r));
          float fade=1.-smoothstep(4.1,5.32,length(p*vec2(1.,p.y>0. ? .57 : 1.)));
          float alpha=(froth*(.54+.36*bubbles+.19*cells)+.19*wave)*fade*(1.-.13*muddy-.12*lowHead);
          vec3 col=mix(vec3(.31,.5,.52),vec3(.96,.98,.93),clamp(froth+.31*bubbles,0.,1.));
          col+=muddy*vec3(.05,-.035,-.116);
          gl_FragColor=vec4(col,min(.95,alpha));
          ${output}
        }`,
    }), b[0], b[1] + .007, b[2] - radius * 2);
  foam.name = 'Buih ' + kind;
  foam.castShadow = false;
  foam.renderOrder = 1;
}

