"use client";
import {useEffect,useRef,useState} from "react";
import {Menu,X} from "lucide-react";
export function SiteHeader({overlay=false}:{overlay?:boolean}){
  const links=[["/","首页","Home"],["/#film-archive","电影墙","Archive"],["/admin/diary","片单","Diary"],["/admin/dna","偏好","Cinema DNA"],["/atlas","关系图","Film Atlas"],["/exhibits","专题","Exhibits"],["/about","关于","About"],["/admin","管理","Admin"]];

  const [open,toggle]=useState(false);
  const [active,select]=useState("");
  const bar=useRef<HTMLElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    const el=bar.current!;
    let last=scrollY;
    const archive=document.getElementById("film-archive");
    function update(){
      const y=Math.max(0,scrollY);
      const path=location.pathname;
      select(archive&&archive.getBoundingClientRect().top<innerHeight*.55?"/#film-archive":path.startsWith("/movie/")?"/#film-archive":path);
      el.classList.toggle("solid",y>36);
      if(y<85||Math.abs(y-last)>6){
        el.classList.toggle("away",y>85&&y>last);
        last=y;
      }
    }
    function close(e:Event){if(!el.contains(e.target as Node))toggle(false)}
    update();
    window.addEventListener("scroll",update,{passive:true});
    document.addEventListener("pointerdown",close);
    document.addEventListener("focusin",close);
    return ()=>{window.removeEventListener("scroll",update);document.removeEventListener("pointerdown",close);document.removeEventListener("focusin",close)};
  },[]);
  return <header ref={bar} data-open={open} className={"site-header mast "+(overlay?"site-header-overlay":"paper")}
    onKeyDown={e=>{if(e.key==="Escape"){toggle(false);trigger.current?.focus()}}}>
    <div className="mast-inner">
      <a href="/" className="wordmark">framefolio<span>.</span></a>
      <button ref={trigger} className="menu-toggle" aria-controls="site-links" aria-expanded={open} onClick={()=>toggle(!open)}>
        {overlay?"Menu":"菜单 / Menu"}{open?<X size={20}/>:<Menu size={20}/>}
      </button>
      <nav id="site-links" aria-label="Main navigation">{links.map(([url,cn,en])=><a key={url} onClick={()=>toggle(false)} aria-current={active===url?"page":undefined} href={url}>{overlay?en:cn+" / "+en}</a>)}</nav>
    </div>
  </header>
}
