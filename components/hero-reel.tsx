"use client";
import {useEffect,useState} from "react";
import {ChevronLeft,ChevronRight,Pause,Play} from "lucide-react";

const slides=["/empty-cinema.png","/film-stills/157336-1.jpg","/film-stills/489999-2.jpg","/film-stills/1949-1.jpg"];

export function HeroReel(){
  const [index,setIndex]=useState(0);
  const [paused,pause]=useState(false);
  const [hidden,hide]=useState(false);
  const [reduce,limit]=useState(true);
  useEffect(()=>{
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    const update=()=>limit(media.matches);
    const visibility=()=>hide(document.hidden);
    update();visibility();
    media.addEventListener("change",update);
    document.addEventListener("visibilitychange",visibility);
    return ()=>{
      media.removeEventListener("change",update);
      document.removeEventListener("visibilitychange",visibility);
    };
  },[]);
  const move=(step:number)=>setIndex(i=>(i+step+slides.length)%slides.length);
  return <div className="reel" data-paused={paused||hidden||reduce}>
    <div className="reel-images" aria-hidden="true">
      {slides.map((src,i)=><img key={src} src={src} alt="" fetchPriority={i===0?"high":"low"}
        className={index===i?"current":""} onError={e=>{e.currentTarget.onerror=null;if(i && e.currentTarget.getAttribute("src")!==slides[0])e.currentTarget.src=slides[0]}}/>)}
    </div>
    <div className="reel-controls" role="group" aria-label="Cover slideshow">
      <button aria-label="Previous slide" onClick={()=>move(-1)}><ChevronLeft/></button>
      <span aria-live={paused||reduce?"polite":"off"}>0{index+1} / 0{slides.length}</span>
      <div className="reel-track"><i key={index} onAnimationEnd={()=>{if(!hidden&&!paused&&!reduce)move(1)}}/></div>
      {!reduce&&<button aria-label={paused?"Play slideshow":"Pause slideshow"} onClick={()=>pause(!paused)}>{paused?<Play/>:<Pause/>}</button>}
      <button aria-label="Next slide" onClick={()=>move(1)}><ChevronRight/></button>
    </div>
  </div>;
}
