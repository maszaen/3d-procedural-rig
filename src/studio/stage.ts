import { Engine, FIXED_DT } from '../sim/engine';
import { Locomotion } from '../sim/locomotion';
import { Rig, type LimbName } from '../sim/rig';
import { StickmanView } from '../sim/view';
import { CAST } from './cast';
import { Wardrobe, disposeTree } from './models';
import { StudioSession } from './session';
import { cameraAt, emptyFilm, FPS, rest, type Actor, type Acting, type Cut, type Line, type Move, type Overrides, type Placement, type PoseKey, type V3, shotAt } from './scene';

type Body = Pick<Engine,'loco'|'rig'|'view'>;
const limbs:LimbName[]=['leftArm','rightArm','leftLeg','rightLeg'];
function placement(l:Locomotion):Placement {
  return {x:l.x,z:l.z,y:l.groundS.value,heading:((l.heading*180/Math.PI+180)%360+360)%360-180};
}
function livePose(r:Rig):Acting {
  const overrides:Overrides={};
  for(const name of limbs){
    const o=r.ovr[name];if(o.spec&&o.target>0)overrides[name]={...o.spec,weight:o.target};
  }
  if(r.headOvr.spec&&r.headOvr.target>0)overrides.head={...r.headOvr.spec,weight:r.headOvr.target};
  return {...rest,expression:r.face.expression,overrides};
}
/** Pose gestur, lalu override per anggota tubuh di atasnya. `at` = detik scene untuk tween ekspresi. */
function setPose(r:Rig,p:Acting,at?:number){
  const blend=.32;
  r.clearAll(blend);r.face.setExpression(p.expression,1,at);
  const arm=(name:LimbName,pitch:number,abduct=12,flex=20)=>r.setLimb(name,{pitch,abduct,flex,blendTime:blend});
  // Target tangan dalam ruang badan: x ke kiri karakter, y tinggi dari tanah, z ke depan.
  const hand=(name:LimbName,x:number,y:number,z:number)=>r.setLimb(name,{target:[x,y,z],space:'body',blendTime:blend});
  if(p.left)arm('leftArm',p.left);if(p.right)arm('rightArm',p.right);
  switch(p.pose){
    case 'wave':arm('rightArm',148+p.right,25,37);break;
    case 'point':arm('rightArm',84+p.right,13,9);break;
    case 'listen':arm('leftArm',32+p.left,16,101);break;
    case 'cheer':arm('leftArm',145+p.left,25);arm('rightArm',155+p.right,25);break;
    case 'fold':arm('leftArm',36+p.left,5,98);arm('rightArm',38+p.right,5,98);break;
    case 'hips':hand('leftArm',.2,.93,.01);hand('rightArm',-.2,.93,.01);break;
    case 'draw':hand('rightArm',-.21,.84,.07);arm('leftArm',12,14,25);break;
    case 'tip':hand('rightArm',-.16,1.68,.16);break;
    case 'talk':arm('rightArm',28+p.right,10,72);arm('leftArm',14+p.left,10,40);break;
    case 'shrug':arm('leftArm',18,40,82);arm('rightArm',18,40,82);break;
    case 'handsUp':hand('leftArm',.36,1.74,.04);hand('rightArm',-.36,1.74,.04);break;
    case 'hold':hand('leftArm',.11,1.06,.27);hand('rightArm',-.11,1.06,.27);break;
  }
  if(p.head)r.setHead({yaw:p.head,blendTime:blend});
  if(p.overrides){
    for(const name of limbs)if(p.overrides[name])r.setLimb(name,{blendTime:blend,...p.overrides[name]!});
    if(p.overrides.head)r.setHead({blendTime:blend,...p.overrides.head});
  }
}

interface Performer extends Body {
  spec:Actor; wardrobe?:Wardrobe; moves:Move[]; poses:PoseKey[]; lines:Line[];
  frame:number; live?:boolean; signature:string; commands:Map<number,Move>; gestures:Map<number,Acting>;
}
export class StudioStage {
  readonly session:StudioSession;
  private original:Body;
  private originalCamera;
  private originalSettings;
  private actors=new Map<string,Performer>();
  private revision=-1;
  private frame=-1;
  private mode='';
  private map;
  private cut?:ReturnType<typeof cameraAt>;
  private seekVersion=-1;
  constructor(readonly engine:Engine){
    const e=engine;
    this.original={loco:e.loco,rig:e.rig,view:e.view};
    this.originalSettings=e.getSettings();this.originalCamera=this.cameraValues();this.map=e.settings.map;
    const film=emptyFilm(this.map);
    film.actors.push({id:'jody',name:'Jody',character:'jody',...placement(e.loco),...livePose(e.rig)});
    film.keys.push({kind:'camera',id:'opening',frame:0,label:'Sudut awal',...this.originalCamera});
    this.session=new StudioSession(film);
    this.session.defaultPlacement=()=>({...placement(e.loco),x:e.loco.x+0.65,z:e.loco.z+0.32});
    if(this.session.film===film){
      this.sync(false);
      this.actors.get('jody')!.frame=0;
    }
    this.beforeFrame(performance.now());
    e.timeline=this;
  }
  cameraValues(){
    const c=this.engine.cam;
    const {projection,roll,aperture,focusDist,autoFocus,aspect,letterbox,exposure}=this.engine.getSettings();
    return {eye:c.camera.position.toArray() as V3,target:c.sTarget.toArray() as V3,fov:c.fov,
      lens:{projection,roll,aperture,focusDist,autoFocus,aspect,letterbox,exposure}};
  }
  currentPlacement(){return placement(this.engine.loco);}
  currentPose(){return livePose(this.engine.rig);}
  stateOf(actor:string){
    this.beforeFrame(performance.now());
    const a=this.actors.get(actor);if(!a)throw Error('Aktor tidak ditemukan.');
    return {...placement(a.loco),...livePose(a.rig)};
  }
  private bind(body:Body){
    const e=this.engine;if(e.loco===body.loco&&e.rig===body.rig&&e.view===body.view)return;
    e.director.cancel();e.loco=e.director.loco=body.loco;e.rig=e.director.rig=body.rig;e.view=body.view;
    e.world.targetMarker.visible=false;
  }
  private rebuild(a:Performer){
    const e=this.engine,nav=e.loco.nav, start=a.moves.find(k=>k.frame===0)??a.spec;
    a.loco=new Locomotion(e.terrain);a.loco.nav=nav;
    a.loco.reset(start.x,start.z,start.heading*Math.PI/180,start.y);
    a.view.face.invalidate();
    a.rig=new Rig(a.loco);a.rig.face.setScript(a.lines.map(l=>({text:l.text,start:l.frame/FPS})));setPose(a.rig,a.gestures.get(0)??a.spec);
    a.rig.update(1,0);a.frame=0;
  }
  private sample(a:Performer,frame:number){
    if(frame<a.frame||a.frame<0)this.rebuild(a);
    for(let f=a.frame;f<frame;f++){
      const to=a.commands.get(f);
      if(to){
        const l=a.loco,dist=Math.hypot(to.x-l.x,to.z-l.z);
        if(dist>.025)l.moveTo(to.x,to.z,dist*FPS/(to.frame-f)*1.14,false,to.y);
        else l.stopCommand();
        l.faceTo(to.heading*Math.PI/180);
      }
      for(let tick=1;tick<=5;tick++){
        a.loco.step(FIXED_DT);a.rig.update(FIXED_DT,(f+tick/5)/FPS);
      }
      const p=a.gestures.get(f+1);if(p){setPose(a.rig,p,(f+1)/FPS);a.rig.update(FIXED_DT,(f+1)/FPS);}
    }
    a.frame=frame;
  }
  private sync(mapChanged:boolean){
    const s=this.session,e=this.engine;
    for(const [id,a] of this.actors){
      if(s.film.actors.find(x=>x.id===id)?.character===a.spec.character)continue;
      if(a.view!==this.original.view){e.scene.remove(a.view.group);disposeTree(a.view.group);}
      this.actors.delete(id);
    }
    for(const spec of s.film.actors){
      let a=this.actors.get(spec.id);
      const moves=s.film.keys.filter((k):k is Move=>k.kind==='move'&&k.actor===spec.id).sort((a,b)=>a.frame-b.frame);
      const poses=s.film.keys.filter((k):k is PoseKey=>k.kind==='pose'&&k.actor===spec.id).sort((a,b)=>a.frame-b.frame);
      const lines=s.film.keys.filter((k):k is Line=>k.kind==='line'&&k.actor===spec.id).sort((a,b)=>a.frame-b.frame);
      const signature=JSON.stringify([spec,moves,poses,lines]);
      if(!a){
        const initial=spec.id==='jody'&&spec.character==='jody';
        const view=initial?this.original.view:new StickmanView(),look=CAST.find(c=>c.id===spec.character);
        const wardrobe=look?new Wardrobe(look,view):undefined;
        if(!initial)e.scene.add(view.group);
        a={spec,view,wardrobe,loco:this.original.loco,rig:this.original.rig,frame:-1,signature:'',moves,poses,lines,commands:new Map(),gestures:new Map()};
        this.actors.set(spec.id,a);
      }
      if(signature!==a.signature||mapChanged){
        a.spec=spec;a.moves=moves;a.poses=poses;a.lines=lines;a.signature=signature;a.frame=-1;
        a.gestures=new Map(poses.map(k=>[k.frame,k]));a.commands.clear();
        let prev=0;for(const k of moves){if(k.frame>prev)a.commands.set(prev,k);prev=k.frame;}
      }
    }
    this.original.view.group.visible=[...this.actors.values()].some(a=>a.view===this.original.view);
    this.revision=s.revision;
  }
  beforeFrame(now:number){
    const s=this.session,e=this.engine;s.tick(now);
    if(e.settings.map!==this.map && s.film.map===this.map)s.editScene({map:e.settings.map});
    if(s.film.map!==e.settings.map)e.set({map:s.film.map});
    const mapChanged=this.map!==e.settings.map;this.map=e.settings.map;
    if(this.revision!==s.revision||mapChanged)this.sync(mapChanged);
    const sample=this.frame!==s.frame||s.seekVersion!==this.seekVersion||s.mode==='directed'&&this.mode!=='directed';
    for(const a of this.actors.values()){
      if(sample&&a.live){a.frame=-1;a.live=false;}
      if(sample||a.frame<0)this.sample(a,s.frame);
      if(a.spec.id===s.selected){
        this.bind(a);
        if(!this.drivesActor()){
          if(!a.live && (this.mode!==''||this.session.film.actors[0]?.id!=='jody')){
            a.loco.faceTo(null);a.loco.stopCommand();
          }
          a.live=true;
        }
        continue;
      }
      a.view.apply(a.loco,a.rig);a.wardrobe?.update(a.rig);
      a.view.group.position.y=a.loco.groundS.value*(1-a.view.group.scale.y);
    }
    if(!this.actors.size)this.bind(this.original);
    this.engine.terrain.refY=e.loco.groundS.value;
    if(s.mode==='free'&&this.mode==='directed'){this.cut=undefined;e.loco.faceTo(null);}
    if(this.mode!==s.mode&&s.mode==='directed')e.director.cancel();
    this.frame=s.frame;this.mode=s.mode;this.seekVersion=s.seekVersion;
  }
  drivesActor(){return this.session.playing||this.session.mode==='directed';}
  afterPose(){
    const a=this.actors.get(this.session.selected);
    if(a){a.wardrobe?.update(a.rig);a.view.group.position.y=a.loco.groundS.value*(1-a.view.group.scale.y);}
  }
  private aim(shot:Pick<Cut,'eye'|'target'|'fov'|'lens'>){
    const e=this.engine,c=e.cam;
    e.set({follow:false,projection:'perspective',roll:0,aperture:0,...shot.lens,fov:shot.fov});
    c.placeSpectator(shot.eye,shot.target);
  }
  beforeCamera(){
    const s=this.session,e=this.engine;
    if(s.mode!=='directed'){this.cut=undefined;return;}
    const active=cameraAt(s.film,s.frame);
    if(this.cut!==active){this.aim(active);this.cut=active;}
    if('to' in active&&active.to){
      // Gerak kamera dihitung tiap frame render dari waktu putar, bukan per 24 fps.
      const shot=shotAt(s.film,s.exactFrame);
      e.cam.placeSpectator(shot.eye,shot.target);
      if(Math.abs(e.settings.fov-shot.fov)>.01)e.set({fov:shot.fov});
      if(!e.settings.autoFocus&&active.lens)e.settings.focusDist=Math.hypot(...shot.eye.map((v,i)=>v-shot.target[i]));
    }
  }
  focusActor(){
    const e=this.engine;this.session.setMode('free');e.set({follow:true,distance:3.3});
    e.cam.sTarget.set(e.loco.x,e.loco.groundS.value+1.05,e.loco.z);
    e.cam.setAngles(e.loco.heading+0.24,0.13,3.3,true);
  }
  dispose(){
    const e=this.engine;e.timeline=null;this.session.dispose();
    const nav=e.loco.nav;
    this.bind(this.original);this.original.view.group.visible=true;
    this.original.loco.terrain=e.terrain;this.original.loco.nav=nav;
    for(const a of this.actors.values())if(a.view!==this.original.view){e.scene.remove(a.view.group);disposeTree(a.view.group);}
    this.aim(this.originalCamera);e.set(this.originalSettings);
  }
}

