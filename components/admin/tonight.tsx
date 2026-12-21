"use client";
import {useEffect,useState} from "react";
import type {Entry} from "@/lib/diary";
import {cinemaDNA} from "@/lib/cinema-dna";
const moods=[["喜剧","动画","家庭"],["犯罪","惊悚","悬疑"],["剧情","爱情"],["冒险","科幻","动作"]];
export function Tonight(){
  const [all,set]=useState<Entry[]>([]),[status,msg]=useState("加载中 / Loading"),[genre,g]=useState(""),[mood,m]=useState(-1),[time,t]=useState(0),[index,next]=useState(0),[planned,toggle]=useState(true);
  useEffect(()=>{fetch("/api/admin/diary",{cache:"no-store"}).then(async r=>{if(!r.ok)throw Error();set(await r.json());msg("")}).catch(()=>msg("读取失败 / Reload"))},[]);
  const stats=cinemaDNA(all);
  const matches=all.filter(f=>f.shelf!=="pending"&&(!planned||f.shelf==="planned")&&(!genre||f.genres.includes(genre))&&(!time||f.runtime&&f.runtime<=time)&&(mood<0||f.genres.some(v=>moods[mood].includes(v))))
    .map(f=>({f,best:stats.genres.filter(r=>f.genres.includes(r.name)&&r.rated).sort((a,b)=>b.average!-a.average!)[0]}))
    .sort((a,b)=>(b.best?.average??0)-(a.best?.average??0));
  const current=matches[index%matches.length];
  async function mark(f:Entry){
    const watchedOn=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Shanghai"}).format(new Date());
    const updated={...f,shelf:"watched" as const,watchedOn};
    try{
      const r=await fetch("/api/admin/diary",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"watched",tmdbId:f.tmdbId,shelf:"watched",watchedOn,rating:null})});
      if(!r.ok)throw Error();
      set(all.map(v=>v===f?updated:v));msg("已记录 / Saved");
    }catch{msg("未保存，请重试 / Retry")}
  }
  return <section>
    <select aria-label="心情 / Mood" onChange={e=>m(+e.target.value)}>{["心情 / Mood","轻松 / Light","紧张 / Tense","感性 / Tender","冒险 / Adventure"].map((s,i)=><option key={s} value={i-1}>{s}</option>)}</select>
    <select aria-label="时间 / Time" onChange={e=>t(+e.target.value)}>{[0,90,120,150,180].map(n=><option key={n} value={n}>{n?"≤ "+n+" min":"不限时 / Any length"}</option>)}</select>
    <select aria-label="类型 / Genre" onChange={e=>g(e.target.value)}><option value="">类型 / Genre</option>{[...new Set(all.flatMap(f=>f.genres))].map(v=><option key={v}>{v}</option>)}</select>
    <label><input type="checkbox" checked={planned} onChange={e=>toggle(e.target.checked)}/> 只看想看 / Watchlist only</label>
    <p role="status">{status}</p>
    {current?<><h2>{current.f.title}</h2><p>{current.f.genres.join(" · ")} · {current.f.runtime||"—"} min · {current.f.director}</p>
      <p>{current.best?"历史类型均分 / Genre mean · "+current.best.name+" "+current.best.average!.toFixed(1):"按片单筛选匹配 / Matches your filters"}</p>
      <button disabled={matches.length<2} onClick={()=>next(index+1)}>换一部 / Another</button>
      {current.f.shelf==="planned"&&<button onClick={()=>mark(current.f)}>标记今天看过 / Watched today</button>}</>:!status&&<p>没有匹配影片，请放宽筛选 / Try another filter</p>}
  </section>;
}
