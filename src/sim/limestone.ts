/** Karst Timur — pelapisan batuan, speleotem, dan sungai bawah tanah.
 * Geometri statis dikelompokkan per permukaan agar bisa dipotong spatialChunks. */
import * as THREE from 'three';
import { watchPost } from './watchPost';
import { limestone, rockMaterial, sculptor } from './caveRock';
import { doorCell, nearDoor } from './karstLinks';
import { addLinks } from './karstLinksView';
import { riverGrid, addSpray } from './watershed';
import { sections, passages, center, left, HALL, FORK, bankX, pillars, COLS, MOUTH, BROW, smooth } from './karst';

const { abs, sin, cos, min, max, PI } = Math;
const lerp = (a: number, b: number, t: number) => a + t * (b - a);
const uAt = (i: number) => 2 * i / COLS - 1;

function decorations(surface: (x: number, z: number) => number) {
  const { random, formation, geometry } = sculptor(14973);
  pillars((r, u, radius) => {
    const x = bankX(r, u), y = r.y - 11;
    // Lipatan kalsit tumbuh menyatu di sepanjang pilar.
    for (let j=0; j<5; j++) {
      const a = 2*PI*j/5, z = r.z + .44*radius*sin(a);
      formation(x+.48*radius*cos(a),y,z,radius*(.25+random()*.17),r.h*1.23+13,'column');
    }
    formation(x, y, r.z, radius, r.h*1.29 + 14, 'column');
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      formation(x + cos(a)*radius*.83, y, r.z + sin(a)*radius*.83, radius * .42,
        14 + random()*r.h*.47, 'mound');
    }
  });
  for (const rows of passages) for (const r of rows) {
    if (r.z >= HALL && r.z < FORK && rows !== sections) continue;
    if (random() < .57) {
      const i = 3 + Math.floor(random() * (COLS - 5));
      const x = bankX(r, uAt(i)), y = r.roof[i];
      const length = min(13, r.h * (.14 + random()*.28));
      const size = .21 + length*.10;
      const open = rows !== sections || !nearDoor(x, r.z);
      formation(x, y+1, r.z, size, -length-1, 'stalactite', open);
      for (let n=0; n<3; n++) {
        const s = size * (.23 + random()*.27);
        formation(x+size*(random()-.5), y+.48, r.z+size*(random()-.5), s,
          -length*(.38+.52*random())-.5, 'stalactite', open);
      }
    }
    for (const side of [-1, 1]) {
      if (r.z >= HALL && r.z < FORK && side === 1) continue;
      const i = side < 0 ? 2 + Math.floor(random()*4) : COLS - 2 - Math.floor(random()*3);
      const x = bankX(r,uAt(i)), y = r.heights[i];
      const size = min(r.w * .112, .35 + random() * 1.75);
      const open = rows !== sections || !nearDoor(x, r.z);
      if (random() < .23) formation(x,y-.85,r.z,size*.41,1 + size*3.4,'mound',open);
      else if (random() < .6) formation(x,y-size*.73,r.z,size,size*1.34,'talus',open);
    }
  }
  // Runtuhan dari bibir gua. Blok besar menyatu dengan dinding, serpihan
  // lebih kecil makin jauh dari tebing. Sisakan pintu tengah yang lapang.
  for (const side of [-1,1]) {
    for (let i=0; i<170; i++) {
      const dist = random() ** 1.8;
      const z = 181 - 30 * dist;
      const x = MOUTH.x + side * (23 + random() * 34 - dist * 3);
      const size = (.36 + 4.8 * (1-dist) * random() ** 2) * (i % 4 ? .5 : 1.3);
      formation(x,surface(x,z)-size*.86,z,size,size*(1.3+random()),'talus');
    }
  }
  return geometry();
}

export function addKarst(group: THREE.Group, walkables: THREE.Object3D[], detail: THREE.Texture,
  water: THREE.Texture, surface: (x: number, z: number) => number, redrock = false) {
  const lamp = new THREE.Vector4(0, 0, 0, 0);
  group.userData.karstLamp = lamp;
  const stone = rockMaterial(detail,lamp);
  group.add(watchPost());
  function add(name: string, geo: THREE.BufferGeometry, material: THREE.Material = stone) {
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = 'Karst Timur · ' + name;
    group.add(mesh);
    return mesh;
  }
  for (const rows of passages) {
    const suffix = rows === center ? ' tengah' : rows === left ? ' kiri' : '';
    const n = rows.length - 1;
    const floor = add('Teras sungai'+suffix, riverGrid(COLS, n, (i,j) => {
      const r = rows[j], u = uAt(i);
      const wet = smooth((r.half + .24 - abs(u - r.channel)) / .26) * smooth(r.half*10);
      const path = rows === sections ? smooth((.28 - abs(u - .43)) / .25) : .38*(1-u*u);
      return limestone(bankX(r,u), r.heights[i], r.z, .63 + .32*path - .21*abs(u), wet);
    }));
    walkables.push(floor);
    add('Kubah karst'+suffix, riverGrid(COLS,n,(i,j) => {
      const r = rows[j], u = uAt(i);
      const reflected = smooth((r.half+.55-abs(u-r.channel))/.64) * smooth(r.half*8);
      return limestone(bankX(r,u), r.roof[i], r.z, .52 + .33*abs(u) + .25*sin(r.z*.078+u*6), reflected);
    }, rows === sections ? doorCell : undefined));
    const last = rows[n];
    add('Buntu'+suffix,riverGrid(COLS,12,(i,j) => {
      const u = uAt(i), v = j/12;
      return limestone(bankX(last,u),lerp(last.heights[i],last.roof[i],v),
        last.z + (1-u*u)*sin(PI*v)*(4+2*sin(i)),.58);
    }));
  }
  const n = sections.length-1;
  // Satu baris terrain dihilangkan. Tepi atas mengikuti grid tebing persis,
  // bibir bawah mengikuti kubah; rusuk mundur tidak menutup lorong.
  const first = sections[0];
  add('Bibir tebing',riverGrid(BROW,42,(i,j) => {
    const x = MOUTH.x - BROW + i*2, t = j/42, dx = x - MOUTH.x;
    const bottom = abs(dx) <= MOUTH.half ? first.roof[i-(BROW-MOUTH.half)/2] : surface(x,MOUTH.z);
    const y = lerp(bottom,surface(x,MOUTH.z+2),t);
    const ribs = 3.4*sin(x*.37+t*.8) + 1.6*cos(x*.71-2*t) + 1.3*sin(x*1.92+t*1.3);
    const beds = 1.3*sin(y*.38+x*.045) + .7*cos(y*.84+x*.053);
    const strength = smooth((BROW-abs(dx))/24) * smooth((surface(x,MOUTH.z+2)-bottom)/36);
    const envelope = Math.pow(max(0,sin(t*PI)),.56) * strength;
    const bulge = 9 + ribs + beds + 8*smooth((abs(dx)-16)/22) + 3*sin(x/18+t*4);
    const wall = limestone(x,y,MOUTH.z+2*t-envelope*bulge,
      (.21+.52*smooth(t*4))*(.75+.06*ribs+.06*beds));
    return wall;
  }));
  add('Kalsit dan runtuhan',decorations(surface));
  const flow = water.clone();
  flow.repeat.set(1,1);
  const spring = (298 - first.z)/2;
  const river = riverGrid(38,n-spring,(i,j) => {
    const r = sections[j+spring], v = i/19 - 1;
    const spray = smooth((r.z-842)/6) * (1-smooth((r.z-856)/12));
    const white = (.035 + .08 * sin(41*v + r.z*.13) ** 2) * spray + .022*abs(v)**6;
    // Tepi lembar air masuk ke kedua tebing, termasuk pada bagian terjun.
    const radius = min(.98-abs(r.channel),r.half + .14);
    const deep = .7 + .3*sin(r.z*.23+v*4);
    return [bankX(r,r.channel + radius*v),r.water,r.z,v*4.8,(r.z-r.water)*.26,
      .006 + white,.080*deep + white,.091*deep + white];
  });
  const waterMat = new THREE.MeshBasicMaterial({map:flow,vertexColors:true,side:THREE.DoubleSide,fog:false});
  const clock = { value: 0 };
  waterMat.onBeforeCompile = shader => {
    shader.uniforms.caveTime = clock;
    shader.vertexShader = 'varying vec3 streamP;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n streamP = position;');
    shader.fragmentShader = `
      varying vec3 streamP;
      uniform float caveTime;
      float hash2(vec2 p) {
        vec3 p3 = fract(p.xyx * vec3(.1031,.1030,.0973));
        p3 += dot(p3,p3.yzx + 33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float eddy(vec2 p) {
        vec2 i = floor(p), a = fract(p);
        a = a*a*(3.-2.*a);
        return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),a.x),
                   mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.,1.)),a.x),a.y);
      }
    ` +
      shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 eye = cameraPosition - streamP;
      vec3 normal = normalize(cross(dFdx(streamP),dFdy(streamP)));
      float fall = 1. - smoothstep(.26,.91,abs(normal.y));
      float t = caveTime;
      float x = streamP.x;
      float z = streamP.z - streamP.y;
      vec2 p = vec2(x,z);
      float lake = step(1416.,streamP.z)*step(502.,streamP.x) + smoothstep(1130.,1190.,streamP.z)*(1.-smoothstep(1260.,1310.,streamP.z));
      float speed = mix(1.34,.17,lake)+fall*7.;
      float swell = eddy(p*vec2(.43,.9)-vec2(.09,speed)*t);
      float wave = eddy(p*vec2(1.8,5.)+vec2(swell,swell*2.-t*speed*2.));
      float ripples = eddy(p*vec2(4.,16.)-vec2(t*.32,t*speed*4.+3.*wave));
      float glint = smoothstep(.68,.87,.54*ripples+.46*wave) * smoothstep(.28,.67,swell);
      float fresnel = pow(1.-abs(dot(normalize(eye),normal)),3.);
      float sheet = eddy(vec2(x*2.35+.73*wave,z*.38-t*5.));
      float foam = fall * (.1 + .55*smoothstep(.38,.89,sheet) + .28*ripples);
      float splash = smoothstep(849.,854.,streamP.z)*(1.-smoothstep(855.,865.,streamP.z));
      foam += splash * .66*smoothstep(.27,.85,wave*.52+ripples*.48);
      diffuseColor.rgb *= .48 + .43*wave + .44*swell;
      diffuseColor.rgb += vec3(.28,.49,.52) * (.30*glint + foam + fresnel*(.036+.086*wave));
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.006,.018,.027),1.-exp(-.015*max(0.,length(eye)-10.)));
    `);
  };
  add('Aliran',river,waterMat);
  // Permukaan datar menembus tepian batu di seluruh keliling cekungan.
  const shore = center.filter(r => r.z >= 1418 && r.z <= 1610);
  add('Danau Cermin',riverGrid(32,shore.length-1,(i,j) => {
    const r = shore[j], u = uAt(i);
    const x = bankX(r, r.channel + u*(r.half+.15));
    const glimmer = .79+.21*cos(x*.2+r.z*.1);
    return [x,r.water,r.z,x*.12,r.z*.12,.014,.084*glimmer,.075*glimmer];
  }),waterMat);
  const foot = sections[(854 - first.z)/2];
  const spray = addSpray(group,bankX(foot,foot.channel),foot.water,foot.z,foot.half*foot.w,370,.72);
  const links = addLinks(group,walkables,detail,water,lamp,surface,redrock);
  return { ...links, tick(seconds: number) {
    clock.value = seconds;
    flow.offset.y = -seconds*.43;
    spray(seconds);
    links.tick(seconds);
  } };
}
