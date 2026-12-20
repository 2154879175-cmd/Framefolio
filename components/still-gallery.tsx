"use client";

import {useRef,useState} from "react";
import {ChevronLeft,ChevronRight,X} from "lucide-react";
import {FilmFrame} from "./film-frame";

export function StillGallery({paths,title}:{paths:string[];title:string}){
  const modal=useRef<HTMLDialogElement>(null);
  const [index,setIndex]=useState(0);
  const start=useRef<{x:number;y:number}|null>(null);
  const move=(step:number)=>setIndex(i=>(i+step+paths.length)%paths.length);
  const label=(i:number)=>title+" · 剧照 / Still "+(i+1);
  return <>
    <div className="film-strip" style={{gridTemplateColumns:"repeat("+paths.length+",minmax(0,1fr))"}}>
      {paths.map((path,i)=><button key={path} type="button" className="film-strip-frame" aria-haspopup="dialog"
        aria-label={"放大 / Enlarge "+label(i)} onClick={()=>{setIndex(i);modal.current?.showModal()}}>
        <FilmFrame src={path} alt={label(i)}/><span aria-hidden="true">0{i+1}</span>
      </button>)}
    </div>
    <dialog className="still-viewer" ref={modal} aria-label="剧照画廊 / Film stills"
      onKeyDown={e=>{
        if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();move(e.key==="ArrowLeft"?-1:1)}
      }}>
      <button type="button" className="still-close" aria-label="关闭 / Close" onClick={()=>modal.current?.close()}><X/></button>
      <div className="still-stage" onTouchStart={e=>{
        const t=e.touches[0];
        start.current=e.touches.length===1?{x:t.clientX,y:t.clientY}:null;
      }} onTouchCancel={()=>start.current=null} onTouchEnd={e=>{
        const origin=start.current;
        start.current=null;
        if(!origin)return;
        const t=e.changedTouches[0],dx=t.clientX-origin.x;
        if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(t.clientY-origin.y)*1.5)move(dx<0?1:-1);
      }}>
        <FilmFrame key={paths[index]} src={paths[index]} alt={label(index)}/>
      </div>
      <div className="still-actions">
        {paths.length>1&&<button type="button" aria-label="上一张 / Previous" onClick={()=>move(-1)}><ChevronLeft/></button>}
        <span aria-live="polite">剧照 / Still · {index+1} / {paths.length}</span>
        {paths.length>1&&<button type="button" aria-label="下一张 / Next" onClick={()=>move(1)}><ChevronRight/></button>}
      </div>
    </dialog>
  </>;
}

