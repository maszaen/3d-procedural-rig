import { useRef, useState, type PointerEvent } from 'react';
import { GESTURES, SOUNDS } from './cast';
import { FPS, lane, lineFrames, ragdollFrames, type SceneKey } from './scene';
import type { StudioSession } from './session';

export const timecode=(f:number)=>[Math.floor(f/(60*FPS)),Math.floor(f/FPS)%60,f%FPS].map(n=>String(n).padStart(2,'0')).join(':');
export const kindName={move:'Gerak',pose:'Pose',line:'Dialog',stunt:'Stunt',camera:'Kamera',sound:'Suara'};
export function keyName(k:SceneKey){
  if(k.kind==='line')return '“'+k.text+'”';
  if(k.kind==='camera')return k.label;
  if(k.kind==='sound')return SOUNDS[k.sound];
  if(k.kind==='pose')return GESTURES[k.pose];
  if(k.kind==='jump')return k.height?`Lompat ${k.height}m`:'Lompat';
  if(k.kind==='ragdoll')return k.baked?`Ragdoll Baked (${k.baked.restOrientation})`:'Ragdoll (Live)';
  return 'Posisi';
}
type Drag={id:string; x:number; from:number; width:number; to:number};
export default function Timeline({s,report}:{s:StudioSession;report:(err:unknown)=>void}){
  const [ghost,setGhost]=useState<{id:string;frame:number}|null>(null);
  const drag=useRef<Drag|null>(null);
  const [zoom,setZoom]=useState(1);
  const duration=s.film.duration, at=(f:number)=>100*f/duration+'%';
  const rows=[
    {id:'camera',label:'Kamera',sub:'Cut',type:'camera'},
    {id:'sound',label:'Suara',sub:'Efek',type:'sound'},
    ...s.film.actors.flatMap(a=>(['move','pose','line','stunt'] as const).map(kind=>({id:a.id+'/'+kind,label:a.name,sub:kindName[kind],type:kind}))),
  ];
  const rulerStep=Math.max(1,Math.ceil(duration/FPS/(12*zoom)))*FPS;
  const ticks=Array.from({length:Math.ceil(duration/rulerStep)},(_,i)=>i*rulerStep);
  function scrub(e:PointerEvent<HTMLElement>){
    const b=e.currentTarget.getBoundingClientRect();s.seek((e.clientX-b.left)*duration/b.width);
  }
  function keyDown(e:PointerEvent<HTMLButtonElement>,k:SceneKey){
    e.stopPropagation();if(e.button!==0)return;
    e.currentTarget.setPointerCapture(e.pointerId);s.selectKey(k.id);
    drag.current={id:k.id,x:e.clientX,from:k.frame,width:e.currentTarget.parentElement!.clientWidth,to:k.frame};
  }
  function keyMove(e:PointerEvent<HTMLButtonElement>){
    const d=drag.current;if(!d||d.id!==e.currentTarget.dataset.key)return;
    d.to=Math.min(duration,Math.max(0,Math.round(d.from+(e.clientX-d.x)*duration/d.width)));
    setGhost({id:d.id,frame:d.to});
  }
  function keyUp(){
    const d=drag.current;drag.current=null;setGhost(null);
    if(d&&d.from!==d.to)try{s.moveKey(d.id,d.to);}catch(err){report(err);}
  }
  return <section className="timeline" aria-label="Timeline">
    <div className="tl-tools"><h2>Timeline</h2><div className="transport">
      <button aria-label="Ke awal" onClick={()=>s.seek(0)}>Ⅰ◀</button>
      <button aria-label="Mundur satu frame" onClick={()=>s.seek(s.frame-1)}>‹</button>
      <button className="play" aria-label={s.playing?'Jeda':'Putar'} onClick={()=>s.playing?s.pause():s.play()}>{s.playing?'Ⅱ':'▶'}</button>
      <button aria-label="Maju satu frame" onClick={()=>s.seek(s.frame+1)}>›</button>
    </div><output>{timecode(ghost?.frame??s.frame)}</output><span className="fps">24 fps</span>
    <button className="sound-toggle" aria-pressed={!s.muted} onClick={()=>s.toggleMute()}>{s.muted?'Suara mati':'Suara aktif'}</button>
    <label className="tl-zoom">Zoom <select value={zoom} onChange={e=>setZoom(+e.target.value)}>{[1,2,4,8].map(x=><option key={x} value={x}>{x}×</option>)}</select></label></div>
    <div className="tl-scroll"><div className="tl-sheet" style={{width:zoom*100+'%'}}>
    <div className="tl-row ruler"><div className="track-label">TRACK <span>FRAME</span></div>
      <div className="track-body" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);scrub(e);}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))scrub(e);}}>
      {ticks.map(f=><span key={f} className="tick" style={{left:at(f)}}>{f/FPS}s</span>)}
      <i className="needle" style={{left:at(s.frame)}}/></div></div>
    {rows.map(row=>{
      const keys=s.film.keys.filter(k=>lane(k)===row.id).sort((a,b)=>a.frame-b.frame);
      return <div key={row.id} className={'tl-row '+row.type}><div className="track-label"><i/>{row.label}<small>{row.sub}</small></div>
      <div className="track-body" onPointerDown={e=>{if(e.target===e.currentTarget)scrub(e);}}>
      {keys.map((k,i)=>{
        const frame=ghost?.id===k.id?ghost.frame:k.frame, segment=k.kind==='camera'||k.kind==='line'||k.kind==='ragdoll';
        const rawSpan=k.kind==='line'?lineFrames(k.text,k.voice?.duration??k.dur):k.kind==='ragdoll'?ragdollFrames(k):Infinity;
        const span=Math.min(rawSpan,(keys[i+1]?.frame??duration)-frame);
        return <button key={k.id} data-key={k.id} aria-label={keyName(k)+' · frame '+k.frame} title={keyName(k)+' · '+k.frame+' f'}
          className={'tl-key '+(segment?'segment ':'marker ')+(s.keyId===k.id?'chosen':'')}
          style={{left:at(frame),width:segment?at(Math.max(0,span)):undefined}}
          onPointerDown={e=>keyDown(e,k)} onPointerMove={keyMove} onPointerUp={keyUp}
          onPointerCancel={()=>{drag.current=null;setGhost(null);}}
          onClick={e=>{if(e.detail===0)s.selectKey(k.id);}}
          onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();
            try{s.moveKey(k.id,Math.max(0,Math.min(duration,k.frame+(e.key==='ArrowLeft'?-1:1))));}catch(err){report(err);}}}}>
          {k.kind==='camera'?k.label:k.kind==='line'?k.text:k.kind==='ragdoll'?(k.baked?`Baked · ${k.baked.restOrientation}`:'Ragdoll'):<span/>}</button>;
      })}<i className="needle" style={{left:at(ghost?.frame??s.frame)}}/></div></div>;
    })}
    </div></div>
  </section>;
}

