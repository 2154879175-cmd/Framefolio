"use client";
import {useEffect,useRef,useState} from "react";
import {Pause,Play} from "lucide-react";

export function Opening(){
  const title=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    const heading=title.current!;
    const hero=heading.closest<HTMLElement>(".archive-hero")!;
    try{
      if(!sessionStorage.getItem("framefolio-opening")&&!location.hash){
        hero.classList.add("premiere");
        sessionStorage.setItem("framefolio-opening","1");
      }
    }catch{/* Storage can be disabled. */}
    const motion=matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)");
    function move(e:PointerEvent){
      if(!motion.matches||e.pointerType!=="mouse")return;
      const box=hero.getBoundingClientRect();
      hero.style.setProperty("--shift",((e.clientX-box.left)/box.width-.5)*12+"px");
      hero.style.setProperty("--lift",((e.clientY-box.top)/box.height-.5)*10+"px");
    }
    const reset=()=>{hero.style.removeProperty("--shift");hero.style.removeProperty("--lift")};
    hero.addEventListener("pointermove",move);
    hero.addEventListener("pointerleave",reset);
    return ()=>{hero.removeEventListener("pointermove",move);hero.removeEventListener("pointerleave",reset)};
  },[]);
  return <>
    <div className="projection" aria-hidden="true">
      <svg viewBox="0 0 320 270" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path className="finder" d="M16 53V18H51 M269 18H304V53 M304 217V252H269 M51 252H16V217"/>
        <g transform="rotate(-24 154 135)">
          <ellipse cx="154" cy="135" rx="138" ry="74" strokeDasharray="3 5"/>
          <g className="satellite"><path fill="currentColor" d="M292 122Q292 135 305 135Q292 135 292 148Q292 135 279 135Q292 135 292 122"/></g>
        </g>
        <path fill="currentColor" stroke="none" opacity=".24" d="M181 146L320 94V218L181 166Z"/>
        {[105,151].map(x=><g key={x} transform={"translate("+x+" 106)"}>
          <g className="spool"><circle r="22"/><circle r="3"/>
            {[0,72,144,216,288].map(a=><circle key={a} transform={"rotate("+a+")"} cy="-13" r="5"/>)}
          </g></g>)}
        <path d="M89 131H163V184H89Z M163 148L181 138V174L163 164Z M119 184L103 212 M134 184L150 212 M99 144H128 M99 150H114"/>
        {Array.from({length:17},(_,i)=><circle key={i} className="mote" cx={208+i*6} cy={160+(i*17%21-10)*(1+i/7)} r=".9" style={{animationDelay:-i*.7+"s"}}/>)}
      </svg>
    </div>
    <h1 ref={title} className="opening" aria-label="Films stay. Stories unfold.">
      {["Films stay.","Stories unfold."].map((line,j)=><span key={line} aria-hidden="true">
        {[...line].map((letter,i)=><i key={i} style={{animationDelay:(j*210+i*32)+"ms"}}>{letter===" "?" ":letter}</i>)}
      </span>)}
    </h1>
  </>;
}

export function Marquee({titles}:{titles:{slug:string;title:string}[]}){
  const [paused,set]=useState(false);
  if(!titles.length)return null;
  const copies=Math.max(2,Math.ceil(12/titles.length));
  return <aside className="marquee" aria-label="Published films" data-paused={paused}>
    <button aria-label={paused?"Play film titles":"Pause film titles"} onClick={()=>set(!paused)}>
      {paused?<Play size={16}/>:<Pause size={16}/>}
    </button>
    <div className="title-window"><div className="title-track" style={{animationDuration:Math.max(32,titles.length*copies*3.6)+"s"}}>
      {[0,1].map(group=><div key={group}>{Array.from({length:copies},(_,i)=>titles.map(f=>
        <a key={i+f.slug} aria-hidden={!!(group||i)} tabIndex={group||i?-1:0} href={"/movie/"+f.slug}>{f.title}</a>))}</div>)}
    </div></div>
  </aside>
}
