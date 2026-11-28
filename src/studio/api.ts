import { CAST, POSES, SOUNDS } from './cast';
import { EXPRESSIONS } from '../sim/face';
import type { StudioSession } from './session';
import type { StudioStage } from './stage';
import { FPS } from './scene';
import { FILMS } from './films';

export function studioAPI(s:StudioSession,stage:StudioStage){
  return {
    fps:FPS,characters:structuredClone(CAST),poses:[...POSES],expressions:[...EXPRESSIONS],sounds:{...SOUNDS},
    getScene:()=>s.getScene(),loadScene:s.loadScene.bind(s),newScene:()=>s.newScene(),films:FILMS.map(({id,title,place})=>({id,title,place})),loadFilm:(id:string)=>s.loadFilm(id),recordLine:s.recordLine.bind(s),
    editScene:s.editScene.bind(s),spawn:s.spawn.bind(s),removeActor:s.removeActor.bind(s),renameActor:s.renameActor.bind(s),
    stateOf:stage.stateOf.bind(stage),recordMove:s.recordMove.bind(s),recordPose:s.recordPose.bind(s),
    recordJump:s.recordJump.bind(s),recordRagdoll:s.recordRagdoll.bind(s),
    recordBakedRagdoll:stage.recordBakedRagdoll.bind(stage),bakeRagdollKey:stage.bakeRagdollKey.bind(stage),
    recordCamera:s.recordCamera.bind(s),cameraValues:()=>stage.cameraValues(),addSound:s.addSound.bind(s),
    moveKey:s.moveKey.bind(s),deleteKey:s.deleteKey.bind(s),selectActor:s.selectActor.bind(s),
    seek:s.seek.bind(s),getFrame:()=>s.frame,play:()=>s.play(),pause:()=>s.pause(),isPlaying:()=>s.playing,
    setMode:(m:'free'|'directed')=>{if(m!=='free'&&m!=='directed')throw Error('Mode tidak dikenal.');s.setMode(m);},
    undo:()=>s.undo(),redo:()=>s.redo()
  };
}
declare global {interface Window {sceneStudio?:ReturnType<typeof studioAPI>}}

