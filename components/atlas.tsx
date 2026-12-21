"use client";
import {useState,useRef} from "react";
import {connection,type NodeFilm} from "@/lib/discovery";

export function Atlas({films}:{films:NodeFilm[]}){
  const [root,set]=useState(films[0]),[q,search]=useState(""),[filter,mode]=useState("");
  const [zoom,scale]=useState(1),[offset,pan]=useState([0,0]);
  const drag=useRef<number[]>([]);
  if(!root)return <p>暂无影片 / No films</p>;
  const links=films.filter(f=>f!==root).map(f=>({f,...connection(root,f)})).filter(x=>x.score&&x.reasons.some(r=>r.startsWith(filter))).sort((a,b)=>b.score-a.score);
  function reset(){pan([0,0]);scale(1)}
  function focus(f:NodeFilm){set(f);search("");reset()}
  const shown=links.slice(0,8);
  const node=(f:NodeFilm,x:number,y:number)=><g transform={"translate("+x+" "+y+")"} role="button" tabIndex={0} aria-label={f.title} onKeyDown={e=>{if(e.key==="Enter")focus(f)}} onClick={()=>focus(f)}>
    <circle r="44" fill={f===root?"#493256":"#eadfee"}/><text textAnchor="middle" y="5" fill={f===root?"white":"#392844"} fontSize="14">{f.title.slice(0,5)}</text><title>{f.title}</title></g>;
  return <>
    <input aria-label="搜索 / Search" placeholder="搜索片名、导演、演员 / Search" value={q} onChange={e=>search(e.target.value)}/>
    {q&&<div>{films.filter(f=>[f.title,f.director,...f.cast,f.slug].join(" ").toLowerCase().includes(q.toLowerCase())).map(f=><button key={f.id} onClick={()=>focus(f)}>{f.title}</button>)}</div>}
    <section><h2><a href={"/movie/"+root.slug}>{root.title} · {root.year}</a></h2>
      <select value={filter} aria-label="关系 / Links" onChange={e=>mode(e.target.value)}>{["全部 / All","导演 / Director","主演 / Cast","系列 / Series","编剧 / Writer","主题 / Theme","类型 / Genre"].map((s,i)=><option key={s} value={i?s:""}>{s}</option>)}</select>
      <div className="hidden sm:block"><button onClick={()=>scale(Math.min(3,zoom+.25))}>＋</button><button onClick={()=>scale(Math.max(.5,zoom-.25))}>−</button><button onClick={reset}>复位 / Reset</button>
      <svg className="w-full max-h-[480px] touch-none" viewBox="-350 -240 700 480"
        onPointerDown={e=>{if(e.target!==e.currentTarget)return;e.currentTarget.setPointerCapture(e.pointerId);drag.current=[e.clientX,e.clientY,...offset]}}
        onLostPointerCapture={()=>drag.current=[]}
        onPointerMove={e=>{const [x,y,a,b]=drag.current;if(x!==undefined){const k=1/(e.currentTarget.getScreenCTM()?.a||1);pan([a+(e.clientX-x)*k,b+(e.clientY-y)*k])}}}>
        <g transform={"translate("+offset.join(" ")+") scale("+zoom+")"}>{shown.map(({f,score},i)=>{
          const a=i*2*Math.PI/shown.length,x=250*Math.cos(a),y=175*Math.sin(a);
          return <g key={f.id}><line x2={x} y2={y} stroke="#bdaac7" strokeWidth={Math.min(score,8)}/>{node(f,x,y)}</g>
        })}{node(root,0,0)}</g>
      </svg></div>
      {root.series&&<div>系列年表 / Timeline · {root.series}{films.filter(f=>f.series===root.series).map(f=><button key={f.id} onClick={()=>focus(f)}>{f.year} · {f.title}</button>)}</div>}
      <h3>关联程度 / Connection strength</h3>
      {!links.length&&<p>暂无关联 / No connections</p>}
      {links.map(({f,reasons,score})=><div key={f.id} className="border-t py-3"><button onClick={()=>focus(f)}>{f.title} · {score}</button> {reasons.join(" · ")}</div>)}
    </section>
  </>;
}
