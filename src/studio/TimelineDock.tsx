import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Engine } from '../sim/engine';
import { CAST, GESTURES, SOUNDS, type Gesture, type Sound } from './cast';
import { StudioStage } from './stage';
import { studioAPI } from './api';
import Timeline, { keyName } from './Timeline';
import { rest } from './scene';
import './dock.css';

export function TimelineDock({engine}:{engine:Engine}){
  const [stage,setStage]=useState<StudioStage|null>(null);
  useEffect(()=>{
    const t=new StudioStage(engine);setStage(t);window.sceneStudio=studioAPI(t.session,t);
    return ()=>{delete window.sceneStudio;t.dispose();};
  },[engine]);
  return stage?<Dock stage={stage}/>:null;
}
function Dock({stage}:{stage:StudioStage}){
  const s=stage.session;useSyncExternalStore(s.subscribe,s.snapshot);
  const [panel,setPanel]=useState<''|'cast'|'file'|'key'>(''),[error,setError]=useState('');
  const [sound,setSound]=useState<Sound>('bell'),[gain,setGain]=useState(.65),[gesture,setGesture]=useState<Gesture>('wave');
  const [shot,setShot]=useState('Cut baru'),[height,setHeight]=useState(238);
  const dialog=useRef<HTMLDialogElement>(null),file=useRef<HTMLInputElement>(null);
  const actor=s.film.actors.find(x=>x.id===s.selected),key=s.film.keys.find(k=>k.id===s.keyId);
  function report(e:unknown){setError(e instanceof Error?e.message:String(e));}
  function run(fn:()=>void){try{fn();setError('');}catch(e){report(e);}}
  useEffect(()=>{
    const d=dialog.current;if(!d)return;if(panel&&!d.open)d.showModal();if(!panel&&d.open)d.close();
  },[panel]);
  const open=(p:typeof panel)=>{setError('');s.pause();setPanel(p);};
  function exportFile(){
    const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(s.getScene(),null,2)],{type:'application/json'}));
    a.href=url;a.download=s.film.title.replace(/[^\p{L}\p{N} _.-]/gu,'')+'.scene.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <section className="rig-dock" aria-label="Editor timeline" style={{height}}>
    <div className="dock-resize" role="separator" aria-label="Ubah tinggi timeline" onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))setHeight(Math.max(150,Math.min(innerHeight*.68,innerHeight-e.clientY)));}}/>
    <div className="dock-tools">
      <button className="scene-file" onClick={()=>open('file')}>{s.film.title} ⌄</button>
      <div className="dock-modes">{(['free','directed'] as const).map(m=><button key={m} aria-pressed={s.mode===m} onClick={()=>s.setMode(m)}>{m==='free'?'Bebas':'Directed'}</button>)}</div>
      <select aria-label="Aktor aktif" value={s.selected} onChange={e=>s.selectActor(e.target.value)}>{!actor&&<option value="">Pilih aktor</option>}{s.film.actors.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select>
      <button onClick={()=>open('cast')}>＋ Karakter</button>
      <button disabled={!actor} onClick={()=>stage.focusActor()}>Fokus</button>
      <button disabled={!actor} onClick={()=>run(()=>s.recordMove(s.selected,stage.currentPlacement()))}>◇ Posisi</button>
      <button disabled={!actor} onClick={()=>run(()=>s.recordPose(s.selected,stage.currentPose()))}>◇ Pose rig</button>
      <button onClick={()=>open('key')}>Keyframe…</button>
      <div className="dock-history"><button disabled={!s.canUndo} onClick={()=>s.undo()} aria-label="Undo">↶</button><button disabled={!s.canRedo} onClick={()=>s.redo()} aria-label="Redo">↷</button></div>
    </div>
    <Timeline s={s} report={report}/>
    {error&&!panel&&<div role="alert" className="dock-alert">{error}<button onClick={()=>setError('')}>×</button></div>}
    <dialog ref={dialog} onClose={()=>setPanel('')} onCancel={()=>setPanel('')} onClick={e=>{if(e.target===e.currentTarget)setPanel('');}}>
    <div className="dock-dialog-body"><header><h2>{panel==='cast'?'Pilih karakter':panel==='file'?'Scene':'Keyframe · F '+s.frame}</h2><button aria-label="Tutup" onClick={()=>setPanel('')}>×</button></header>
    {panel==='cast'&&<div className="wardrobe-list">{CAST.map(c=><button key={c.id} onClick={()=>run(()=>{s.setMode('free');s.spawn(c.id);stage.beforeFrame(performance.now());stage.focusActor();setPanel('');})}>
      <i style={{background:'linear-gradient(115deg,'+c.shirt+' 0 55%,'+c.trim+' 55% 73%,'+c.pants+' 73%)'}}/>
      <span><b>{c.name}</b> · {c.role}<small>{c.outfit}</small></span></button>)}</div>}
    {panel==='file'&&<><label>Judul<input key={s.film.title} defaultValue={s.film.title} onBlur={e=>{if(e.target.value!==s.film.title)run(()=>s.editScene({title:e.target.value}));}}/></label>
      <label>Durasi (frame)<input key={s.film.duration} type="number" min="24" max="14400" defaultValue={s.film.duration} onBlur={e=>{if(+e.target.value!==s.film.duration)run(()=>s.editScene({duration:+e.target.value}));}}/></label>
      <p>{s.film.map.toUpperCase()} · {s.saveStatus}</p>
      <div className="dock-buttons"><button onClick={()=>run(()=>{s.newScene();setPanel('');})}>Scene kosong</button>
      <button onClick={()=>run(()=>{s.loadExample();setPanel('');})}>Contoh · Stasiun kota</button><button onClick={()=>file.current?.click()}>Impor JSON</button><button onClick={exportFile}>Ekspor JSON</button></div></>}
    {panel==='key'&&<>
      {actor&&<><label>Pose {actor.name}<select value={gesture} onChange={e=>setGesture(e.target.value as Gesture)}>{Object.entries(GESTURES).map(([v,title])=><option value={v} key={v}>{title}</option>)}</select>
      <button onClick={()=>run(()=>{s.recordPose(actor.id,{...rest,pose:gesture,expression:stage.engine.rig.face.expression});setPanel('');})}>Catat pose</button></label></>}
      <label>Nama cut<input aria-label="Nama cut" value={shot} maxLength={120} onChange={e=>setShot(e.target.value)}/><button onClick={()=>run(()=>{s.recordCamera({...stage.cameraValues(),label:shot});setPanel('');})}>Catat kamera</button></label>
      <label>Efek suara<select value={sound} onChange={e=>setSound(e.target.value as Sound)}>{Object.entries(SOUNDS).map(([v,title])=><option value={v} key={v}>{title}</option>)}</select>
        <input aria-label="Volume" type="range" min="0" max="1" step=".01" value={gain} onChange={e=>setGain(+e.target.value)}/><button onClick={()=>run(()=>{s.addSound(sound,gain);setPanel('');})}>Catat suara</button></label>
      {key&&<div className="key-edit"><b>{keyName(key)}</b><label>Frame<input type="number" key={key.id+'-'+key.frame} defaultValue={key.frame} onBlur={e=>{if(+e.target.value!==key.frame)run(()=>s.moveKey(key.id,+e.target.value));}}/></label><button onClick={()=>run(()=>{s.deleteKey(key.id);setPanel('');})}>Hapus keyframe</button></div>}
      {actor&&<details><summary>Detail aktor</summary><label>Nama<input key={actor.id} defaultValue={actor.name} onBlur={e=>{if(e.target.value!==actor.name)run(()=>s.renameActor(actor.id,e.target.value));}}/></label><button onClick={()=>run(()=>{s.removeActor(actor.id);setPanel('');})}>Hapus aktor dan track</button></details>}
    </>}{error&&<p role="alert">{error}</p>}</div></dialog>
    <input type="file" hidden ref={file} accept=".json" onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;try{s.loadScene(JSON.parse(await f.text()));s.setMode('directed');setPanel('');setError('');}catch(err){report(err);}}}/>
  </section>;
}

