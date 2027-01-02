"use client";

import type {FrameNote} from '@/lib/types';
import {useEffect,useRef,useState} from "react";
import {ChevronLeft,ChevronRight,X} from "lucide-react";
import {FilmFrame} from "./film-frame";

export function StillGallery({paths:initial,title,slug,notes,originals}:{paths:string[];title:string;slug?:string;notes:FrameNote[];originals:string[]}){
  const [extra,setExtra]=useState<string[]>([]);
  const [visible,setVisible]=useState<string[]>([]);
  const [current,focus]=useState(0);
  const drag=useRef({x:0,left:0,active:false,moved:false});
  const strip=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!slug||initial.length>=10)return;
    const controller=new AbortController();
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(e=>e.isIntersecting))return;
      observer.disconnect();
      fetch("/api/movies/"+encodeURIComponent(slug)+"/frames",{signal:controller.signal})
        .then(r=>r.ok?r.json():[]).then(data=>{
          const keys=new Set([...initial,...(initial.some(p=>!p.startsWith('https://'))?originals:[])].map(p=>p.split("/").pop()));
          if(Array.isArray(data))setExtra(data.filter(p=>typeof p==="string"&&!keys.has(p.split("/").pop())));
        }).catch(()=>{});
    },{rootMargin:"450px"});
    observer.observe(strip.current!);
    return ()=>{controller.abort();observer.disconnect()};
  },[slug,initial,originals]);
  const all=[...initial,...extra].slice(0,10);
  const locked=(p:string)=>notes.some(n=>n.path===p&&n.spoiler)&&!visible.includes(p);
  const paths=all.filter(p=>!locked(p));
  const note=notes.find(n=>n.path===all[current]&&!n.spoiler);
  const modal=useRef<HTMLDialogElement>(null);
  const [index,setIndex]=useState(0);
  const start=useRef<{x:number;y:number}|null>(null);
  const move=(step:number)=>setIndex(i=>(i+step+paths.length)%paths.length);
  const label=(i:number)=>title+" · 剧照 / Still "+(i+1);
  return <>
    <div className="film-strip journal-reel" ref={strip}
      onPointerDown={e=>{
        drag.current={x:e.clientX,left:e.currentTarget.scrollLeft,active:e.pointerType==="mouse",moved:false};
      }}
      onPointerMove={e=>{
        const d=drag.current,dx=d.x-e.clientX;
        if(!d.active||!e.buttons||Math.abs(dx)<5&&!d.moved)return;
        d.moved=true;
        e.currentTarget.setPointerCapture(e.pointerId);
        e.currentTarget.scrollLeft=d.left+dx;
      }}
      onPointerUp={()=>drag.current.active=false} onPointerCancel={()=>drag.current.active=false}
      onScroll={e=>{
        const el=e.currentTarget;if(!el.children.length)return;
        focus(Math.min(all.length-1,Math.round(el.scrollLeft/(el.children[0].clientWidth+7))));
      }}>
      {all.map((path,i)=><button key={path} type="button" className="film-strip-frame"
        onMouseEnter={()=>focus(i)} onFocus={()=>focus(i)}
        aria-label={(locked(path)?"显示剧透 / Reveal ":"放大 / Enlarge ")+label(i)}
        onClick={e=>{
          if(e.detail&&drag.current.moved)return;
          if(locked(path)){setVisible([...visible,path]);return}
          setIndex(paths.indexOf(path));modal.current?.showModal()
        }}>
        {locked(path)?<b>剧透 · 点击显示<br/>Reveal spoiler</b>:<FilmFrame src={path} alt={label(i)}/>}
        <span aria-hidden="true">{String(i+1).padStart(2,"0")}</span>
      </button>)}
    </div>
    {!all.length?<p>暂无剧照 / No stills</p>:<p className="reel-caption">剧照 / Still · {current+1} / {all.length}　{note?.caption||note?.analysis||"拖动浏览，点击放大 / Slide or enlarge"}</p>}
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
        {paths[index]&&<FilmFrame key={paths[index]} src={paths[index]} alt={label(all.indexOf(paths[index]))}/> }
      </div>
      <div className="still-actions">
        {paths.length>1&&<button type="button" aria-label="上一张 / Previous" onClick={()=>move(-1)}><ChevronLeft/></button>}
        <span aria-live="polite">剧照 / Still · {index+1} / {paths.length}</span>
        {paths.length>1&&<button type="button" aria-label="下一张 / Next" onClick={()=>move(1)}><ChevronRight/></button>}
      </div>
    </dialog>
  </>;
}

