import { CAST, type Sound } from './cast';
import type { BakedRagdollClip } from '../sim/ragdollBaker';
import { FILMS } from './films';
import { emptyFilm, FPS, id, lane, parseFilm, rest, type Acting, type Actor, type Cut, type Film, type Placement, type SceneKey, type V3 } from './scene';

const STORAGE = '3dsim.rig.timeline.v2';
export class StudioSession {
  film: Film;
  frame = 0;
  playing = false;
  mode: 'free'|'directed' = 'free';
  seekVersion = 0;
  defaultPlacement?:()=>Placement;
  muted = false;
  selected = '';
  keyId = '';
  saveStatus = 'Tersimpan lokal';
  revision = 0;
  private version = 0;
  private listeners = new Set<()=>void>();
  private past: Film[] = [];
  private future: Film[] = [];
  private start = 0;
  private audio?: AudioContext;
  private voices = new Set<OscillatorNode>();
  constructor(initial:Film=emptyFilm()) {
    this.film=initial;
    try {
      const saved=localStorage.getItem(STORAGE);
      if(saved) this.film=parseFilm(JSON.parse(saved));
    } catch { this.saveStatus='Simpanan lokal tidak terbaca'; }
    this.selected=this.film.actors[0]?.id ?? '';
  }
  subscribe=(f:()=>void)=>{this.listeners.add(f);return ()=>{this.listeners.delete(f);};};
  snapshot=()=>this.version;
  private notify(){this.version++;for(const f of this.listeners)f();}
  get canUndo(){return !!this.past.length;}
  get canRedo(){return !!this.future.length;}
  private install(film:Film) {
    this.playing=false; this.silence(); this.film=film; this.revision++;
    this.frame=Math.min(film.duration,this.frame);
    if(!film.actors.some(a=>a.id===this.selected))this.selected=film.actors[0]?.id ?? '';
    if(!film.keys.some(k=>k.id===this.keyId))this.keyId='';
    try {localStorage.setItem(STORAGE,JSON.stringify(film));this.saveStatus='Tersimpan lokal';}
    catch {this.saveStatus='Belum tersimpan · ekspor JSON';}
    this.notify();
  }
  private commit(next:Film){
    const valid=parseFilm(next);
    this.past.push(this.film);if(this.past.length>50)this.past.shift();
    this.future=[];this.install(valid);
  }
  undo(){const prev=this.past.pop();if(prev){this.future.push(this.film);this.install(prev);}}
  redo(){const next=this.future.pop();if(next){this.past.push(this.film);this.install(next);}}
  getScene(){return structuredClone(this.film);}
  loadScene(data:unknown){const valid=parseFilm(data);this.frame=0;this.keyId='';this.selected=valid.actors[0]?.id??'';this.seekVersion++;this.commit(valid);}
  newScene(){this.setMode('free');this.loadScene(emptyFilm(this.film.map));}
  loadFilm(id:string){const f=FILMS.find(f=>f.id===id);if(!f)throw Error('Scene tidak dikenal.');this.loadScene(f.build());this.setMode('directed');}
  editScene(data:Partial<Pick<Film,'title'|'duration'|'map'>>){this.commit({...this.film,...data});}
  spawn(character:string, position?: Partial<Placement>) {
    const look=CAST.find(c=>c.id===character);if(!look)throw Error('Karakter tidak dikenal.');
    const actor:Actor={id:id(),character,name:look.name,...rest,x:0,z:0,heading:0,...this.defaultPlacement?.(),...position};
    this.commit({...this.film,actors:[...this.film.actors,actor]});this.selectActor(actor.id);return actor.id;
  }
  removeActor(actor:string){this.commit({...this.film,actors:this.film.actors.filter(a=>a.id!==actor),keys:this.film.keys.filter(k=>!('actor'in k && k.actor===actor))});}
  renameActor(actor:string,name:string){this.commit({...this.film,actors:this.film.actors.map(a=>a.id===actor?{...a,name}:a)});}
  selectActor(actor:string){if(!this.film.actors.some(a=>a.id===actor))return;this.selected=actor;this.keyId='';this.notify();}
  selectKey(key:string){const k=this.film.keys.find(k=>k.id===key);if(!k)return;this.keyId=key;if('actor'in k)this.selected=k.actor;this.seek(k.frame);}
  private put(key:SceneKey){
    const old=this.film.keys.find(k=>lane(k)===lane(key)&&k.frame===key.frame);
    const entry={...key,id:old?.id??key.id};
    this.commit({...this.film,keys:[...this.film.keys.filter(k=>k.id!==entry.id),entry]});
    this.selectKey(entry.id);return entry.id;
  }
  recordMove(actor:string,value:Placement,frame=this.frame){return this.put({kind:'move',id:id(),actor,frame,x:value.x,z:value.z,y:value.y,heading:value.heading});}
  recordPose(actor:string,value:Acting,frame=this.frame){
    const {pose,expression,left,right,head,overrides}=value;
    return this.put({kind:'pose',id:id(),actor,frame,pose,expression,left,right,head,overrides});
  }
  recordCamera(value:Pick<Cut,'label'|'eye'|'target'|'fov'|'lens'>,frame=this.frame){
    const {label,eye,target,fov,lens}=value;return this.put({kind:'camera',id:id(),frame,label,eye,target,fov,lens});
  }
  recordLine(actor:string,text:string,frame=this.frame){return this.put({kind:'line',id:id(),actor,frame,text});}
  recordJump(actor:string,opts:{height?:number;power?:number;toX?:number;toZ?:number}={},frame=this.frame){
    return this.put({kind:'jump',id:id(),actor,frame,...opts});
  }
  recordRagdoll(
    actor:string,
    opts:{impulse:V3;hitPointOffset?:V3;includeRevive?:boolean;fatal?:boolean;baked?:BakedRagdollClip},
    frame=this.frame
  ){
    return this.put({
      kind:'ragdoll',
      id:id(),
      actor,
      frame,
      impulse:opts.impulse,
      ...(opts.hitPointOffset?{hitPointOffset:opts.hitPointOffset}:{}),
      includeRevive:opts.includeRevive??true,
      ...(opts.fatal!==undefined?{fatal:opts.fatal}:{}),
      ...(opts.baked?{baked:opts.baked}:{}),
    });
  }
  /** Frame pecahan saat diputar, agar gerak kamera halus di atas 24 fps. */
  get exactFrame(){return this.playing?Math.min(this.film.duration,(performance.now()-this.start)*FPS/1000):this.frame;}
  addSound(sound:Sound,gain=0.6,frame=this.frame){return this.put({kind:'sound',id:id(),frame,sound,gain});}
  updateKey(key:SceneKey){this.commit({...this.film,keys:this.film.keys.map(k=>k.id===key.id?key:k)});this.selectKey(key.id);}
  moveKey(key:string,frame:number){const k=this.film.keys.find(k=>k.id===key);if(k)this.updateKey({...k,frame});}
  deleteKey(key:string){this.commit({...this.film,keys:this.film.keys.filter(k=>k.id!==key)});}
  seek(frame:number){
    if(!Number.isFinite(frame))throw Error('Frame tidak valid.');
    this.playing=false;this.silence();this.seekVersion++;this.frame=Math.max(0,Math.min(this.film.duration,Math.round(frame)));this.notify();
  }
  setMode(mode:'free'|'directed'){this.mode=mode;this.pause();}
  play(){
    if(this.playing)return;
    if(this.frame>=this.film.duration)this.frame=0;
    if(!this.muted && typeof AudioContext!=='undefined'){this.audio??=new AudioContext();void this.audio.resume().catch(()=>{});}
    this.start=performance.now()-1000*this.frame/FPS;this.playing=true;
    this.cues(this.frame-1,this.frame);this.notify();
  }
  pause(){this.playing=false;this.silence();this.notify();}
  tick(now:number){
    if(!this.playing)return;
    const next=Math.min(this.film.duration,Math.floor((now-this.start)*FPS/1000));
    if(next<=this.frame)return;
    this.cues(this.frame,next);this.frame=next;
    if(next===this.film.duration)this.playing=false;
    this.notify();
  }
  toggleMute(){this.muted=!this.muted;if(this.muted)this.silence();else if(this.playing && typeof AudioContext!=='undefined'){this.audio??=new AudioContext();void this.audio.resume().catch(()=>{});}this.notify();}
  private cues(from:number,to:number){
    if(this.muted||!this.audio)return;
    const ctx=this.audio;
    for(const k of this.film.keys){
      if(k.kind!=='sound'||k.frame<=from||k.frame>to)continue;
      const notes=k.sound==='bell'?[740,988]:k.sound==='whistle'?[1480]:k.sound==='click'?[130,67]:[300];
      notes.forEach((hz,i)=>{
        const osc=ctx.createOscillator(), gain=ctx.createGain();
        const dur=k.sound==='click'?0.045:k.sound==='tap'?0.11:0.38;
        const t=ctx.currentTime+i*dur*0.63;
        osc.type=k.sound==='click'?'sawtooth':k.sound==='whistle'?'triangle':'sine';
        osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(hz*(k.sound==='tap'?0.42:0.98),t+dur);
        gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(k.gain*0.15,t+0.008);gain.gain.exponentialRampToValueAtTime(0.0001,t+dur);
        osc.connect(gain);gain.connect(ctx.destination);this.voices.add(osc);
        osc.onended=()=>{osc.disconnect();gain.disconnect();this.voices.delete(osc);};
        osc.start(t);osc.stop(t+dur+0.01);
      });
    }
  }
  private silence(){for(const osc of this.voices)osc.stop();this.voices.clear();}
  dispose(){this.playing=false;this.silence();if(this.audio)void this.audio.close();this.audio=undefined;}
}
