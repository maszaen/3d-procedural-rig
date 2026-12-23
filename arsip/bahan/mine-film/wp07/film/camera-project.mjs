import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
process.chdir(path.dirname(fileURLToPath(import.meta.url)));
const film = fs.readFileSync('film.js', 'utf8');
const program = `
import {at,inlet,pacYaw,local,outletPoint as G,armPoint as S,crossings} from '../../../src/sim/wPit07/plan';
import * as T from 'three';
import {parseRigmoJson,serializeRigmoFile,createDefaultCamera,CAM_PALETTE} from '../../../src/studio/rigmoFormat';
import {evaluateActiveShot} from '../../../src/studio/cameraEval';
import {focalFromFov} from '../../../src/sim/cameraRig';
import {cuts,fps} from './time.json';
const assert={equal:(a,b)=>{if(a!==b)throw Error("fps")}};
${film.slice(film.indexOf('const C ='),film.indexOf('let last ='))}
const file = parseRigmoJson(${JSON.stringify(fs.readFileSync("../W.Pit-07.rigmo","utf8"))});
const p = file.projects[0], cine=p.cinematography;
file.title=p.title='W.Pit 07 · Kamera film 45 detik';
file.activeProjectId=p.id='wp07_film_cameras';
p.summary='Kamera film Roxy. Efek air dan dunia makro S08 dirender terpisah di film.js.';
p.duration=cuts.at(-1);
p.workArea=[0,p.duration];
const labels=['Sump di dasar pit','Pompa ponton','Jalur pipa','Delapan kolam','Instalasi PAC','Serbuk dan drum','Injeksi PAC','Flok · dunia terpisah','Saluran antarkolam','Kolam jernih','Pintu air','Tiga kucuran','SPARING','Sungai'];
cine.cameras=travel.map(([convert,a,b,c,d,fov],i)=>{
  const id='wp07_movie_'+String(i+1).padStart(2,'0');
  const name='S'+id.slice(-2)+' · '+labels[i];
  const cam=createDefaultCamera(id,name,CAM_PALETTE[i%CAM_PALETTE.length],convert(...a),convert(...b),focalFromFov(fov));
  cam.focal=focalFromFov(fov);
  cam.smoothness=0;cam.aperture=16;
  const m=(i===5?.11:.51)/3;
  cam.transformKeys=[[a,b],[c,d]].map(([eye,target],j)=>({
    id:id+'_pose_'+j,frame:j?cuts[i+1]-1:cuts[i],eye:convert(...eye),target:convert(...target),
    aimMode:'point',actorId:null,actorBone:'chest',followOffset:[0,0,0],followLocal:false,
    smoothness:0,trackSmoothness:0,curve:{preset:'custom',bezier:[1/3,m,2/3,1-m]}
  }));
  cine.cuts.push({id:id+'_cut',frame:cuts[i],cameraId:id,label:name});
  return cam;
});
const data=serializeRigmoFile(file), parsed=parseRigmoJson(data).projects[0];
assert.equal(parsed.fps,fps);
let worst=0;
for(let n=0;n<parsed.duration;n++){
  ${film.slice(film.indexOf('const i = cuts.findLastIndex'),film.indexOf('  let aim ='))}
  const pose=evaluateActiveShot(parsed.cinematography,n);
  const delta=Math.max(from.lerp(end,v).distanceTo(V(pose.eye)),p.lerp(q,v).distanceTo(V(pose.target)),Math.abs(fov-pose.fov));
  if(!(delta<1e-5))throw Error(JSON.stringify({n,delta,pose}));
  worst=Math.max(worst,delta);
}
console.log('Rigmo round trip',parsed.duration,parsed.fps,cine.cuts.length,'max deviation',worst);
document.body.textContent=JSON.stringify({worst,data});
`;
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const result=await build({stdin:{contents:program,resolveDir:process.cwd()},write:false,bundle:true});
const page=path.resolve('../test/camera-check.html');
fs.mkdirSync(path.dirname(page),{recursive:true});
fs.writeFileSync(page,'<body><script>window.onerror=(m,u,l)=>document.body.textContent=m+" line "+l</script><script>'+result.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>');
const html=execFileSync('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--user-data-dir='+path.resolve('../test/.cameraChrome'),'--dump-dom',pathToFileURL(page).href],{encoding:'utf8',maxBuffer:15000000,windowsHide:true,stdio:['ignore','pipe','ignore']});
const payload=html.split('<body>')[1].split('</body>')[0];
if(!payload.startsWith('{'))throw Error(payload.slice(0,1200));
const {worst,data}=JSON.parse(payload);
console.log('camera verification',worst,JSON.parse(data).projects[0].cinematography.cuts.length);
fs.writeFileSync('W.Pit-07-Kamera.rigmo',data);

