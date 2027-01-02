"use client";
import {useEffect,useState} from "react";
import {flushSync} from "react-dom";
import {Grid2X2,Newspaper,List,Shuffle} from "lucide-react";

const modes=[["Gallery",Grid2X2],["Magazine",Newspaper],["Index",List]] as const;
const storage="framefolio.layout";
export function WallTools(){
  const [mode,setMode]=useState("Gallery");
  function apply(value:string){
    const main=document.getElementById("film-archive");
    if(main)main.dataset.layout=value;
    setMode(value);
  }
  useEffect(()=>{
    const main=document.getElementById("film-archive")!;
    try{
      const saved=localStorage.getItem(storage);
      if(saved&&modes.some(([name])=>name===saved))apply(saved);
      const back=JSON.parse(sessionStorage.getItem("wall-position")||"null");
      if(back&&location.hash==="#"+back.id&&location.search===back.search){
        requestAnimationFrame(()=>scrollTo({top:back.y,behavior:"instant"}));
        sessionStorage.removeItem("wall-position");
      }
    }catch{/* Storage can be unavailable. */}
    const remember=(e:MouseEvent)=>{
      const card=(e.target as Element).closest("article");
      if(!card||!card.id.startsWith("card-"))return;
      try{sessionStorage.setItem("wall-position",JSON.stringify({id:card.id,y:scrollY,search:location.search}))}catch{}
    };
    const hover=matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)");
    const move=(e:PointerEvent)=>{
      const poster=(e.target as Element).closest<HTMLElement>(".archive-poster");
      if(!poster||!hover.matches||e.pointerType!=="mouse")return;
      const box=poster.getBoundingClientRect();
      const x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height;
      poster.style.setProperty("--glow",x*100+"% "+y*100+"%");
      poster.style.transform="perspective(850px) rotateX("+(0.5-y)*9+"deg) rotateY("+(x-0.5)*10+"deg)";
    };
    const reset=(e:PointerEvent)=>{
      const poster=(e.target as Element).closest<HTMLElement>(".archive-poster");
      if(poster&&!poster.contains(e.relatedTarget as Node|null))poster.style.transform="";
    };
    main.addEventListener("click",remember);
    main.addEventListener("pointermove",move);
    main.addEventListener("pointerout",reset);
    return ()=>{
      main.removeEventListener("click",remember);
      main.removeEventListener("pointermove",move);
      main.removeEventListener("pointerout",reset);
    };
  },[]);
  function change(name:string){
    if(mode===name)return;
    try{localStorage.setItem(storage,name)}catch{}
    if(document.startViewTransition&&!matchMedia("(prefers-reduced-motion:reduce)").matches)
      document.startViewTransition(()=>flushSync(()=>apply(name)));
    else apply(name);
  }
  return <div className="wall-tools">
    <div role="group" aria-label="Archive layout">{modes.map(([name,Icon])=>
      <button key={name} aria-pressed={name===mode} onClick={()=>change(name)}><Icon size={15}/>{name}</button>)}</div>
    <a href="/random"><Shuffle size={16}/>Surprise me</a>
  </div>;
}
