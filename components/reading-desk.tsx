"use client";
import {useEffect,useRef,useState} from "react";

const defaults={size:20,spacing:1.95,width:680,paper:"cream"};
const fields=[["size","字号 / Size",16,30,1],["spacing","行距 / Leading",1.5,2.6,.05],["width","栏宽 / Width",340,760,20]] as const;
function load<T>(key:string,fallback:T):T{
  try{return JSON.parse(localStorage.getItem(key)||"null")??fallback}catch{return fallback}
}
function save(key:string,value:unknown){
  try{localStorage.setItem(key,JSON.stringify(value))}catch{}
}
export function ReadingDesk({slug}:{slug:string}){
  const [prefs,set]=useState(defaults);
  const [reading,toggle]=useState(false);
  const [resume,bookmark]=useState(-1);
  const box=useRef<HTMLDivElement>(null);
  const key="edition."+slug;
  useEffect(()=>{
    set(load("edition.style",defaults));
    const root=box.current!.closest("section")!;
    const paragraphs=Array.from(root.querySelectorAll<HTMLElement>(".prose-review p"));
    const saved=load(key,-1);
    if(paragraphs[saved])bookmark(saved);
    const marks=load<Record<string,string>>(key+".marks",{});
    const buttons=paragraphs.map((p,i)=>{
      const btn=document.createElement("button");
      btn.className="margin-note";
      const paint=()=>{
        p.classList.toggle("marked",typeof marks[i]==="string");
        btn.textContent=typeof marks[i]==="string"?"✎ "+(marks[i]||"已高亮 / Highlighted"):"+ 批注 / Note";
      };
      btn.onclick=()=>{
        const value=prompt("批注仅存本机，留空高亮，输入 - 移除 / Local note, blank to highlight, - to remove",marks[i]||"");
        if(value===null)return;
        if(value.trim()==="-")delete marks[i];else marks[i]=value;
        paint();save(key+".marks",marks);
      };
      paint();p.parentNode!.insertBefore(btn,p.nextSibling);return btn;
    });
    const remember=()=>{
      const i=paragraphs.findIndex(p=>{
        const r=p.getBoundingClientRect();
        return r.height&&r.bottom>110&&r.top<innerHeight*.7;
      });
      if(i>=0){save(key,i);bookmark(prev=>prev<0?i:prev)}
    };
    let timer=0;
    const schedule=()=>{clearTimeout(timer);timer=window.setTimeout(remember,250)};
    window.addEventListener("scroll",schedule);
    window.addEventListener("pagehide",remember);
    return ()=>{
      buttons.forEach(b=>b.remove());clearTimeout(timer);
      window.removeEventListener("scroll",schedule);
      window.removeEventListener("pagehide",remember);
    };
  },[key]);
  useEffect(()=>{
    const root=box.current!.closest("section")!;
    root.dataset.paper=reading?prefs.paper:"";
    root.style.setProperty("--measure",prefs.width+"px");
    root.style.setProperty("--type",prefs.size+"px");
    root.style.setProperty("--leading",String(prefs.spacing));
  },[prefs,reading]);
  function change(values:Partial<typeof defaults>){
    const next={...prefs,...values};set(next);save("edition.style",next);
  }
  return <div ref={box} className="reading-desk">
    <button aria-pressed={reading} onClick={()=>toggle(!reading)}>{reading?"退出阅读 / Exit":"阅读模式 / Read"}</button>
    {resume>=0&&<button onClick={()=>{
      const p=box.current!.closest("section")!.querySelectorAll<HTMLElement>(".prose-review p")[resume];
      if(p?.offsetHeight)p.scrollIntoView({block:"center"});
      else box.current!.closest("section")!.querySelector("summary")?.focus();
    }}>续读 / Resume · {resume+1}</button>}
    {reading&&<details><summary>排版 / Style</summary>
      {fields.map(([field,label,min,max,step])=><label key={field}>{label}
        <input type="range" min={min} max={max} step={step} value={prefs[field]} onChange={e=>change({[field]:+e.target.value})}/>
      </label>)}
      <select aria-label="背景 / Paper" value={prefs.paper} onChange={e=>change({paper:e.target.value})}>
        <option value="cream">米纸 / Cream</option><option value="mist">雾绿 / Mist</option><option value="night">夜读 / Night</option>
      </select>
    </details>}
  </div>;
}
