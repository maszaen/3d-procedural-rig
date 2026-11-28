import { CAST, POSES, SOUNDS, type Gesture, type Sound } from './cast';
import { EXPRESSIONS, type Expression } from '../sim/face';
import exampleData from './peron.scene.json';
import type { MapId } from '../sim/world';
import type { Settings } from '../sim/engine';
import type { HeadSpec, LimbName, LimbSpec } from '../sim/rig';

export const FPS = 24;
export type V3 = [number, number, number];
export interface Placement { x: number; z: number; y?:number; heading: number }
export type Overrides = Partial<Record<LimbName,LimbSpec>> & {head?:HeadSpec};
export interface Acting { pose: Gesture; expression: Expression; left: number; right: number; head: number; overrides?:Overrides }
export interface Actor extends Placement, Acting { id: string; character: string; name: string }
interface Key { id: string; frame: number }
export interface Move extends Key, Placement { kind:'move'; actor:string }
export interface PoseKey extends Key, Acting { kind:'pose'; actor:string }
export type Lens = Pick<Settings,'projection'|'roll'|'aperture'|'focusDist'|'autoFocus'|'aspect'|'letterbox'|'exposure'>;
export interface Cut extends Key { kind:'camera'; label:string; eye:V3; target:V3; fov:number; lens?:Lens }
export interface Cue extends Key { kind:'sound'; sound:Sound; gain:number }
export type SceneKey = Move | PoseKey | Cut | Cue;
export interface Film { version:1; map:MapId; title:string; duration:number; actors:Actor[]; keys:SceneKey[] }
export const rest: Acting = {pose:'idle',expression:'neutral',left:0,right:0,head:0};
export const startCamera = {label:'Wide',eye:[3.2,2.25,5.7] as V3,target:[0,1.03,0] as V3,fov:36};
export const id = () => crypto.randomUUID();
export function emptyFilm(map:MapId='town'): Film {
  return {version:1,map,title:'Scene baru',duration:288,actors:[],keys:[]};
}
export function example(): Film { return structuredClone(exampleData) as Film; }
export function lane(k:SceneKey) {return 'actor' in k ? k.actor+'/'+k.kind : k.kind;}
export function keyOrder(a:SceneKey,b:SceneKey){return a.frame-b.frame || a.id.localeCompare(b.id);}
export function cameraAt(film:Film,frame:number) {
  let active:Cut|undefined;
  for(const k of film.keys)if(k.kind==='camera'&&k.frame<=frame&&(!active||k.frame>active.frame))active=k;
  return active ?? startCamera as Omit<Cut,'kind'|'id'|'frame'>;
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
      else throw Error('Jenis track tidak dikenal.');
    }
    const slot=lane(key)+'@'+key.frame;
    if(slots.has(slot))fail('Sudah ada keyframe pada track dan frame ini.');
    slots.add(slot);return key;
  }).sort(keyOrder);
  return {version:1,map:pick(s.map??'town',['town','arena'] as const),title:str(s.title),duration,actors,keys};
}
