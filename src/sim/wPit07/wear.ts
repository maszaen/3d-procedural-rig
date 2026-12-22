import * as T from 'three';

// World-space staining keeps waterlines aligned across block joints.
const aging = {
  concrete: `float damp=1.-smoothstep(-3.49,-2.98,wpPoint.y+.54*(dirt-.49)+.14*(run-.5));
 vec3 wet=mix(vec3(.045,.088,.031),vec3(.186,.198,.103),grain);
 diffuseColor.rgb=mix(diffuseColor.rgb*(.64+.58*grain),wet,damp*.74);
 diffuseColor.rgb*=1.-.32*smoothstep(.66,.76,run)*smoothstep(.42,.71,dirt);
 vec2 stoneUV=vec2(.87*wpPoint.x-.41*wpPoint.z,wpPoint.y);
 float nearby=1.-smoothstep(3.,10.,distance(wpPoint,cameraPosition));
 float grit=grime(stoneUV*182.)+.48*grime(stoneUV*94.);
 float pits=smoothstep(.77,.94,grime(stoneUV*92.+.14*chip));
 diffuseColor.rgb*=1.+nearby*(.34*(grit-.74)-.31*pits);`,
  pvc: `float band=1.-smoothstep(-2.40,-2.01,wpPoint.y+.25*dirt);
 diffuseColor.rgb*=1.-(.41*band+.22)*smoothstep(.26,.72,dirt+.39*(chip-.5));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.148,.074),.52*smoothstep(.49,.62,run*chip));`,
  tank: `float lime=smoothstep(.63,.89,.44*grain+.26*run+.3*dirt)*.41;
 float scuff=step(.677,dirt*.26+chip*.48+grain*.26)*.11;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.935,.862,.721),lime+scuff);
 diffuseColor.rgb*=.92+.126*grain-.19*step(.85,run)*(1.-smoothstep(.01,.72,wpPoint.y));`,
  basket: `float residue=(1.-smoothstep(.24,.98,wpPoint.y+.37*dirt-.18))*smoothstep(.16,.74,dirt+.28*run);
 diffuseColor.rgb=mix(diffuseColor.rgb*(.62+.61*grain),vec3(.092,.046,.013),.49*residue+.31*smoothstep(.63,.94,run));`,
};
export function wear(mat: T.MeshStandardMaterial, kind: keyof typeof aging) {
  mat.customProgramCacheKey = () => 'wp07_' + kind;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 wpPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 wpPoint=(modelMatrix*vec4(position,1.)).xyz;`,
      );
    shader.fragmentShader =
      `
 varying vec3 wpPoint;
 float dustSeed(vec2 a){
 vec3 p=fract(vec3(a.xyx)*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+31.32);
 return fract((p.x+p.y)*p.z);}
 float grime(vec2 xy){
 vec2 i=floor(xy),f=fract(xy);f=f*f*(3.-2.*f);
 return mix(mix(dustSeed(i),dustSeed(i+vec2(1.,0.)),f.x),mix(dustSeed(i+vec2(0.,1.)),dustSeed(i+1.),f.x),f.y);}
 ` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
 vec2 loc=vec2(wpPoint.x+.73*wpPoint.z,wpPoint.y+.11*wpPoint.z-.08*wpPoint.x);
 float grain=grime(loc*71.);
 float dirt=.55*grime(loc*6.3)+.29*grime(loc*22.1)+.16*grain;
 float chip=grime(loc*207.);
 float run=grime(vec2(loc.x*39.,wpPoint.y*2.81)+.26*chip);
 ${aging[kind]}`,
      );
  };
  return mat;
}
