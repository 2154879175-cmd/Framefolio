"use client";

import {useEffect, useRef} from "react";

function tint(root:HTMLElement, poster:HTMLImageElement){
  try {
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=16;
    const ctx=canvas.getContext("2d");
    if(!ctx)return;
    ctx.drawImage(poster,0,0,16,16);
    const pixels=ctx.getImageData(0,0,16,16).data;
    let red=0,green=0,blue=0,total=0;
    for(let i=0;i<pixels.length;i+=4){
      const [r,g,b]=[pixels[i],pixels[i+1],pixels[i+2]];
      const weight=Math.max(r,g,b)-Math.min(r,g,b);
      if(weight<25)continue;
      red+=r*weight;green+=g*weight;blue+=b*weight;total+=weight;
    }
    if(!total)return;
    // Keep every channel under 96 for white text and light paper.
    const peak=Math.max(red,green,blue);
    root.style.setProperty("--ink","rgb("+[red,green,blue].map(v=>Math.round(20+75*v/peak)).join(",")+")");
  }catch{ /* Cross-origin redirects retain the journal palette. */ }
}

export function JournalReader(){
  const bar=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const line=bar.current!;
    const root=line.closest<HTMLElement>(".movie-journal")!;
    const nav=root.querySelector<HTMLElement>("#contents")!;
    const poster=root.querySelector<HTMLImageElement>(".journal-poster img");
    const paint=()=>poster&&tint(root,poster);
    if(poster?.complete)paint();
    else poster?.addEventListener("load",paint);
    const parts=Array.from(nav.querySelectorAll("a")).map(a=>({a,node:document.getElementById(a.hash.slice(1))}))
      .filter(item=>item.node).sort((a,b)=>a.node!.offsetTop-b.node!.offsetTop);
    let active:HTMLAnchorElement|undefined;
    let frame=0;
    function update(){
      frame=0;
      const distance=document.documentElement.scrollHeight-innerHeight;
      const ratio=distance>0?Math.max(0,Math.min(1,scrollY/distance)):1;
      line.style.transform="scaleX("+ratio+")";
      let next=parts[0]?.a;
      for(const part of parts){
        if(part.node!.getBoundingClientRect().top<=nav.offsetHeight+56||ratio>=.999)next=part.a;
      }
      if(active===next)return;
      active?.removeAttribute("aria-current");
      active=next;
      active?.setAttribute("aria-current","location");
      if(active)nav.scrollLeft=active.offsetLeft-(nav.clientWidth-active.offsetWidth)/2;
    }
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(update)};
    const observer=new ResizeObserver(schedule);
    observer.observe(root);
    window.addEventListener("scroll",schedule,{passive:true});
    window.addEventListener("resize",schedule);
    update();
    return ()=>{
      observer.disconnect();
      window.removeEventListener("scroll",schedule);
      window.removeEventListener("resize",schedule);
      poster?.removeEventListener("load",paint);
      cancelAnimationFrame(frame);
    };
  },[]);
  return <div className="journal-progress" aria-hidden="true" ref={bar}/>;
}

