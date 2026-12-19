import { CAST, POSES, SOUNDS, type Gesture, type Sound } from './cast';
import { EXPRESSIONS, speechSeconds, type Expression } from '../sim/face';
import type { MapId } from '../sim/world';
import type { Settings } from '../sim/engine';
import type { HeadSpec, LimbName, LimbSpec } from '../sim/rig';
import type { BakedPoseFrame, BakedRagdollClip, Q4Tuple, V3Tuple } from '../sim/ragdollBaker';
import type { RestOrientation } from '../sim/ragdoll';
import type { HorseCoatId } from '../sim/horseModel';
import type { DismountVariant } from '../sim/horseRider';

export const FPS = 24;
export type V3 = [number, number, number];
export interface Placement { x: number; z: number; y?:number; heading: number }
export type Overrides = Partial<Record<LimbName,LimbSpec>> & {head?:HeadSpec};
/** Barang kecil di tangan kanan aktor. */
export type HandProp = 'apple' | 'coin' | 'brush';
export interface Acting { pose: Gesture; expression: Expression; left: number; right: number; head: number; overrides?:Overrides;
  /** duduk: tinggi permukaan dudukan (m di atas tanah); kosong/0 = berdiri */
  seat?: number;
  /** barang di tangan kanan */
  prop?: HandProp;
  /** angguk/tunduk kepala (derajat, − = menunduk) */
  pitch?: number }
export interface Actor extends Placement, Acting { id: string; character: string; name: string }
/** Aktor Kuda 3D prosedural di panggung film Rigmo Max (terhubung penuh ke HorseLocomotion + HorseRagdoll + HorseMountController!). */
export interface HorseActor extends Placement {
  id: string;
  name: string;
  coat: HorseCoatId;
  /** Bila diisi, aktor manusia ini langsung duduk mantap di pelana pada frame 0. */
  initialRider?: string;
  /** perlengkapan & rambut (kosong = standar) */
  tack?: import('../sim/horseCustomization').HorseTackConfig;
  hair?: import('../sim/horseCustomization').HorseHairConfig;
  /** aset kuda asal (bawaan / custom) */
  asset?: string;
}
interface Key { id: string; frame: number }
export interface Move extends Key, Placement { kind:'move'; actor:string; path?: import("./actorPath").ActorPath; editedPath?: boolean; /** melangkah menyamping/mundur dengan hadap badan terkunci ke `heading` */ strafe?:boolean }
export interface PoseKey extends Key, Acting { kind:'pose'; actor:string }
/** Lompatan prosedural ringan di timeline (tidak perlu di-bake). */
export interface JumpKey extends Key { kind:'jump'; actor:string; height?:number; power?:number; toX?:number; toZ?:number }
/** Ragdoll di timeline film: mendukung `baked` (BakedRagdollClip) untuk evaluasi O(1) instan saat scrubbing! */
export interface RagdollKey extends Key {
  kind:'ragdoll';
  actor:string;
  impulse:V3;
  hitPointOffset?:V3;
  includeRevive:boolean;
  /** detik tergeletak sebelum bangkit otomatis (default 0.75) */
  reviveDelay?:number;
  fatal?:boolean;
  baked?:BakedRagdollClip;
}
/** Perintah gerak kuda prosedural di timeline film (Walk / Trot / Canter / Gallop / Stop). */
export interface HorseMoveKey extends Key {
  kind: 'horseMove';
  horse: string;
  x: number;
  z: number;
  /** Target kecepatan kuda (m/s): ~1.8 Walk, ~3.8 Trot, ~6.8 Canter, ~11.5 Gallop, 0 = berhenti. */
  speed: number;
  /** Bila true, gunakan perintah kecepatan langsung (`setVelocityCommand`) sampai titik tujuan tanpa rem awal. */
  directVelocity?: boolean;
  /** Bila true, picu animasi memacu kuda (`Rein Snap + Heel Spur`) pada penunggang. */
  spur?: boolean;
  /** Kecepatan saat melewati titik ini (>0 = waypoint lintasan; kuda tidak mengerem penuh). */
  exitSpeed?: number;
  /** Lintasan lanjutan [x, z, kecepatan, kecepatan lewat] — kuda mengambil titik berikutnya begitu melewati titik ini. */
  path?: Array<[number, number, number, number]>;
}
/** Aksi spesial kuda di timeline film: berdiri Ferrari (`rear`), lompat (`jump`), rem Western Sliding Stop (`slidingStop`), atau crash 14-partikel (`ragdoll`). */
export interface HorseActionKey extends Key {
  kind: 'horseAction';
  horse: string;
  action: 'rear' | 'jump' | 'slidingStop' | 'ragdoll' | 'stop';
  normalX?: number;
  normalZ?: number;
}
/** Perintah aktor manusia naik ke kuda (Standing Stirrup Mount / Running Two-Hand Vault Mount). */
export interface MountKey extends Key {
  kind: 'mount';
  actor: string;
  horse: string;
  mode: 'standing' | 'running' | 'immediate';
}
/** Perintah aktor manusia turun dari kuda (Rear Vault-Off / Front Scissor Slide / Moving Canter / Gallop Ragdoll). */
export interface DismountKey extends Key {
  kind: 'dismount';
  actor: string;
  horse: string;
  variant?: DismountVariant;
  hasThrottle?: boolean;
  isBraking?: boolean;
}
export type Lens = Pick<Settings,'projection'|'roll'|'aperture'|'focusDist'|'autoFocus'|'aspect'|'letterbox'|'exposure'>;
/** Kamera bisa diam (cut) atau bergerak mulus ke `to` sampai cut berikutnya (dolly, crane, push-in). */
export interface Shot { eye:V3; target:V3; fov:number }
export interface Cut extends Key, Shot { kind:'camera'; label:string; lens?:Lens; to?:Shot }
export interface Cue extends Key { kind:'sound'; sound:Sound; gain:number; /** aktor/kuda sumber suara (spasial) */ from?:string }
/** Klip suara dialog (path relatif terhadap folder `public/`). */
export interface LineVoice { src:string; duration:number; gain?:number; levels?:number[] }
/** Satu baris dialog: subtitle + gerak mulut, + suara opsional (`voice`). */
export interface Line extends Key { kind:'line'; actor:string; text:string; voice?:LineVoice; /** durasi ucapan (s) untuk dialog tanpa audio */ dur?:number; /** false = jangan tampil di subtitle bawaan (mis. narasi dengan caption per kata buatan overlay) */ caption?:boolean }
export type SceneKey =
  | Move
  | PoseKey
  | JumpKey
  | RagdollKey
  | HorseMoveKey
  | HorseActionKey
  | MountKey
  | DismountKey
  | Cut
  | Cue
  | Line;
export interface Film { version:1; map:MapId; title:string; duration:number; actors:Actor[]; horses?:HorseActor[]; keys:SceneKey[] }
export const rest: Acting = {pose:'idle',expression:'neutral',left:0,right:0,head:0};
export const startCamera = {label:'Wide',eye:[3.2,2.25,5.7] as V3,target:[0,1.03,0] as V3,fov:36};
export const id = () => crypto.randomUUID();
export function emptyFilm(map:MapId='town'): Film {
  return {version:1,map,title:'Scene baru',duration:288,actors:[],keys:[]};
}
/** Lama subtitle tampil: durasi ucapan + jeda baca. */
export function lineFrames(text:string, voiceDuration?:number){
  if(voiceDuration&&voiceDuration>0)return Math.max(1,Math.round((voiceDuration+0.25)*FPS));
  return Math.round((speechSeconds(text)+0.7)*FPS);
}
/** Durasi rentang segmen ragdoll di timeline (menggunakan durasi pasti bila sudah di-bake). */
export function ragdollFrames(k:RagdollKey){
  return k.baked ? Math.max(1, k.baked.durationFrames) : Math.round((k.includeRevive ? 3.4 : 1.8) * FPS);
}
export function linesAt(film:Film,frame:number){
  return film.keys.filter((k):k is Line=>k.kind==='line'&&k.caption!==false&&k.frame<=frame&&frame<k.frame+lineFrames(k.text,k.voice?.duration??k.dur)).sort(keyOrder);
}
export function lane(k:SceneKey) {
  if(k.kind==='jump'||k.kind==='ragdoll') return k.actor+'/stunt';
  if(k.kind==='mount'||k.kind==='dismount') return k.actor+'/ride';
  if(k.kind==='horseMove'||k.kind==='horseAction') return k.horse+'/'+k.kind;
  return 'actor' in k ? k.actor+'/'+k.kind : k.kind;
}
export function keyOrder(a:SceneKey,b:SceneKey){return a.frame-b.frame || a.id.localeCompare(b.id);}
export function cameraAt(film:Film,frame:number) {
  let active:Cut|undefined;
  for(const k of film.keys)if(k.kind==='camera'&&k.frame<=frame&&(!active||k.frame>active.frame))active=k;
  return active ?? startCamera as Omit<Cut,'kind'|'id'|'frame'>;
}
const ease=(t:number)=>t<.5?4*t*t*t:1-(-2*t+2)**3/2;
/** Posisi kamera pada frame pecahan; cut dengan `to` bergerak ease in-out sampai cut berikutnya. */
export function shotAt(film:Film,frame:number):Shot {
  const cut=cameraAt(film,Math.floor(frame)) as Partial<Cut>&Shot;
  if(!cut.to||cut.frame===undefined)return cut;
  const next=film.keys.filter(k=>k.kind==='camera'&&k.frame>cut.frame!).reduce((a,k)=>Math.min(a,k.frame),film.duration);
  const t=ease(Math.max(0,Math.min(1,(frame-cut.frame)/Math.max(1,next-cut.frame))));
  const mix=(a:V3,b:V3)=>a.map((v,i)=>v+(b[i]-v)*t) as V3;
  return {eye:mix(cut.eye,cut.to.eye),target:mix(cut.target,cut.to.target),fov:cut.fov+(cut.to.fov-cut.fov)*t};
}
export function actorAt(film:Film, actor:Actor, frame:number) {
  const moves=film.keys.filter((k):k is Move=>k.kind==='move' && k.actor===actor.id).sort(keyOrder);
  let from:Placement=actor, start=0, distance=0, strength=0, speed=0;
  let x=actor.x,z=actor.z,heading=actor.heading;
  for(const to of moves) {
    const dx=to.x-from.x, dz=to.z-from.z, length=Math.hypot(dx,dz);
    if(frame<to.frame) {
      const t=(frame-start)/(to.frame-start);
      x=from.x+t*dx; z=from.z+t*dz;
      const turn=((to.heading-from.heading+540)%360+360)%360-180;
      heading=from.heading+t*turn;
      distance+=t*length;
      speed=length*FPS/(to.frame-start);
      strength=Math.min(1,speed/0.8,(frame-start)/3,(to.frame-frame)/3);
      break;
    }
    if(to.frame>start) distance+=length;
    from=to; start=to.frame; x=to.x; z=to.z; heading=to.heading;
  }
  const pose=film.keys.filter((k):k is PoseKey=>k.kind==='pose' && k.actor===actor.id && k.frame<=frame).sort(keyOrder).pop() ?? actor;
  return {x,z,y:from.y,heading,pose:pose.pose,expression:pose.expression,left:pose.left,right:pose.right,head:pose.head,overrides:pose.overrides,distance,strength,speed};
}

// Hanya data scene yang dibaca dari file dan penyimpanan browser.
export function parseFilm(raw:unknown): Film {
  const fail=(msg:string):never=>{throw new Error('Scene tidak valid. '+msg);};
  const obj=(v:unknown):Record<string,unknown>=>v!==null && typeof v==='object' && !Array.isArray(v)?v as Record<string,unknown>:fail('Objek diperlukan.');
  const str=(v:unknown)=>typeof v==='string' && v.trim().length>0 && v.length<=120?v:fail('Nama atau ID kosong/terlalu panjang.');
  const num=(v:unknown,min:number,max:number)=>typeof v==='number' && Number.isFinite(v) && v>=min && v<=max?v:fail('Angka di luar rentang.');
  const int=(v:unknown,min:number,max:number)=>Number.isInteger(v)?num(v,min,max):fail('Frame harus bilangan bulat.');
  const pick=<T extends string>(v:unknown,items:readonly T[]):T=>items.includes(v as T)?v as T:fail('Pilihan tidak dikenal.');
  const vec=(v:unknown):V3=>Array.isArray(v)&&v.length===3?[num(v[0],-500,500),num(v[1],-500,500),num(v[2],-500,500)]:fail('Koordinat kamera diperlukan.');
  const place=(a:Record<string,unknown>):Placement=>({x:num(a.x,-500,500),z:num(a.z,-500,500),...(a.y===undefined?{}:{y:num(a.y,-50,120)}),heading:num(a.heading,-360,360)});
  const overrides=(value:unknown):Overrides=>{
    const src=obj(value),out:Overrides={};
    for(const name of ['leftArm','rightArm','leftLeg','rightLeg','head'] as const){
      if(src[name]===undefined)continue;
      const p=obj(src[name]), spec:LimbSpec & HeadSpec={};
      for(const k of ['pitch','yaw','roll','abduct','flex','footPitch','weight','blendTime'] as const){
        if(p[k]!==undefined)spec[k]=num(p[k],k==='weight'||k==='blendTime'?0:-360,k==='weight'?1:360);
      }
      if(p.space!==undefined)spec.space=pick(p.space,['world','body'] as const);
      if(p.target!==undefined)spec.target=vec(p.target);
      if(p.lookAt!==undefined)spec.lookAt=vec(p.lookAt);
      out[name]=spec;
    }
    return out;
  };
  const acting=(a:Record<string,unknown>):Acting=>({pose:pick(a.pose,POSES),expression:pick(a.expression,EXPRESSIONS),left:num(a.left,-100,170),right:num(a.right,-100,170),head:num(a.head,-95,95),...(a.overrides===undefined?{}:{overrides:overrides(a.overrides)})});
  const s=obj(raw);
  if(s.version!==1)fail('Versi format tidak dikenal.');
  const duration=int(s.duration,24,14400);
  if(!Array.isArray(s.actors)||s.actors.length>60||!Array.isArray(s.keys)||s.keys.length>12000)throw Error('Daftar karakter atau keyframe tidak valid.');
  const actors=s.actors.map((v):Actor=>{const a=obj(v);return {id:str(a.id),character:pick(a.character,['jody',...CAST.map(c=>c.id)]),name:str(a.name),...place(a),...acting(a)};});
  const actorsById=new Set(actors.map(a=>a.id));
  if(actorsById.size!==actors.length)fail('ID aktor ganda.');
  const ids=new Set<string>(), slots=new Set<string>();
  const keys=s.keys.map((v):SceneKey=>{
    const k=obj(v),base={id:str(k.id),frame:int(k.frame,0,duration)};
    if(ids.has(base.id))fail('ID keyframe ganda.'); ids.add(base.id);
    let key:SceneKey;
    if(k.kind==='camera') {
      const eye=vec(k.eye), target=vec(k.target);
      if(Math.hypot(...eye.map((n,i)=>n-target[i]))<0.05)fail('Kamera harus berjarak dari target.');
      key={...base,kind:'camera',label:str(k.label),eye,target,fov:num(k.fov,12,85)};
      if(k.to!==undefined){
        const t=obj(k.to),toEye=vec(t.eye),toTarget=vec(t.target);
        if(Math.hypot(...toEye.map((n,i)=>n-toTarget[i]))<0.05)fail('Kamera harus berjarak dari target.');
        key.to={eye:toEye,target:toTarget,fov:num(t.fov,12,85)};
      }
      if(k.lens!==undefined){
        const l=obj(k.lens);
        if(typeof l.autoFocus!=='boolean'||typeof l.letterbox!=='boolean')throw Error('Opsi lensa tidak valid.');
        key.lens={projection:pick(l.projection,['perspective','orthographic'] as const),roll:num(l.roll,-360,360),
          aperture:num(l.aperture,0,200),focusDist:num(l.focusDist,0,2000),autoFocus:l.autoFocus,
          aspect:pick(l.aspect,['window','2.39:1','21:9','16:9','4:3','1:1','9:16'] as const),letterbox:l.letterbox,exposure:num(l.exposure,-3,3)};
      }
    } else if(k.kind==='sound') key={...base,kind:'sound',sound:pick(k.sound,Object.keys(SOUNDS) as Sound[]),gain:num(k.gain,0,1)};
    else {
      const actor=str(k.actor);if(!actorsById.has(actor))fail('Aktor tidak ditemukan.');
      if(k.kind==='move')key={...base,kind:'move',actor,...place(k)};
      else if(k.kind==='pose')key={...base,kind:'pose',actor,...acting(k)};
      else if(k.kind==='line'){
        const text=typeof k.text==='string'?k.text.trim():'';
        if(!text||text.length>240)fail('Dialog kosong atau lebih dari 240 huruf.');
        const lk:Line={...base,kind:'line',actor,text};
        key=lk;
        if(k.voice!==undefined){
          const v=obj(k.voice);
          const src=typeof v.src==='string'&&/^[\w\-./]+\.(wav|mp3|ogg)$/i.test(v.src)&&!v.src.includes('..')?v.src:fail('Path suara tidak valid.');
          const levels=Array.isArray(v.levels)?v.levels.map(n=>num(n,0,3)):undefined;
          lk.voice={src,duration:num(v.duration,0.05,120),...(v.gain===undefined?{}:{gain:num(v.gain,0,4)}),...(levels?{levels}:{})};
        }
      }
      else if(k.kind==='jump'){
        key={
          ...base,
          kind:'jump',
          actor,
          ...(k.height===undefined?{}:{height:num(k.height,0.05,12)}),
          ...(k.power===undefined?{}:{power:num(k.power,0,1)}),
          ...(k.toX===undefined?{}:{toX:num(k.toX,-500,500)}),
          ...(k.toZ===undefined?{}:{toZ:num(k.toZ,-500,500)}),
        };
      }
      else if(k.kind==='ragdoll'){
        const v3=(v:unknown):V3Tuple=>Array.isArray(v)&&v.length===3?[num(v[0],-1000,1000),num(v[1],-1000,1000),num(v[2],-1000,1000)]:fail('Vektor 3D ragdoll tidak valid.');
        const q4=(v:unknown):Q4Tuple=>Array.isArray(v)&&v.length===4?[num(v[0],-2,2),num(v[1],-2,2),num(v[2],-2,2),num(v[3],-2,2)]:fail('Kuaternion ragdoll tidak valid.');
        let baked:BakedRagdollClip|undefined;
        if(k.baked!==undefined){
          const b=obj(k.baked);
          const ep=obj(b.endPlacement);
          const rawFrames=b.frames;
          if(!Array.isArray(rawFrames)||rawFrames.length===0||rawFrames.length>14401)throw Error('Scene tidak valid. Frame bake ragdoll tidak valid.');
          const frames:BakedPoseFrame[]=rawFrames.map((rawF:unknown)=>{
            const f=obj(rawF);
            return {
              pelvis:v3(f.pelvis),
              torsoQ:q4(f.torsoQ),
              headQ:q4(f.headQ),
              kneeL:v3(f.kneeL),
              kneeR:v3(f.kneeR),
              ankleL:v3(f.ankleL),
              ankleR:v3(f.ankleR),
              toeL:v3(f.toeL),
              toeR:v3(f.toeR),
              elbowL:v3(f.elbowL),
              elbowR:v3(f.elbowR),
              handL:v3(f.handL),
              handR:v3(f.handR),
              groundY:num(f.groundY,-50,120),
            };
          });
          baked={
            fps:int(b.fps,1,240),
            durationFrames:int(b.durationFrames,0,14400),
            settleFrame:int(b.settleFrame,0,14400),
            restOrientation:pick(b.restOrientation,['prone','supine','side'] as readonly RestOrientation[]),
            includedRevive:typeof b.includedRevive==='boolean'?b.includedRevive:false,
            endPlacement:{
              x:num(ep.x,-500,500),
              z:num(ep.z,-500,500),
              y:num(ep.y??0,-50,120),
              heading:num(ep.heading,-360,360),
            },
            frames,
          };
        }
        key={
          ...base,
          kind:'ragdoll',
          actor,
          impulse:vec(k.impulse),
          ...(k.hitPointOffset===undefined?{}:{hitPointOffset:vec(k.hitPointOffset)}),
          includeRevive:typeof k.includeRevive==='boolean'?k.includeRevive:true,
          ...(typeof k.fatal==='boolean'?{fatal:k.fatal}:{}),
          ...(baked?{baked}:{}),
        };
      }
      else throw Error('Jenis track tidak dikenal.');
    }
    const slot=lane(key)+'@'+key.frame;
    if(slots.has(slot))fail('Sudah ada keyframe pada track dan frame ini.');
    slots.add(slot);return key;
  }).sort(keyOrder);
  return {version:1,map:pick(s.map??'town',['town','arena'] as const),title:str(s.title),duration,actors,keys};
}
