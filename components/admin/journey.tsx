"use client";
import {useEffect,useState} from "react";
import type {Entry} from "@/lib/diary";
import {cinemaDNA} from "@/lib/cinema-dna";
import world from "@/data/world.json";

const day=86400000;
function dates(year:number){
  const first=Date.UTC(year,0,1);
  return Array.from({length:(Date.UTC(year+1,0,1)-first)/day},(_,i)=>new Date(first+i*day).toISOString().slice(0,10));
}
export function Journey({films}:{films:Entry[]}){
  const [places,setPlaces]=useState<Record<number,string[]>>({});
  const [busy,setBusy]=useState(false);
  const [message,show]=useState("");
  const [pick,select]=useState("");
  const [group,choose]=useState<Entry[]>([]);
  const years=[...new Set([String(new Date().getFullYear()),...films.flatMap(f=>f.watchedOn?[f.watchedOn.slice(0,4)]:[])])].sort().reverse();
  const [year,setYear]=useState(years[0]);
  const inYear=(y:string)=>films.filter(f=>f.watchedOn?.startsWith(y+"-"));
  const list=inYear(year),stats=cinemaDNA(list),last=cinemaDNA(inYear(String(Number(year)-1)));
  const top=list.filter(f=>f.rating!==null).sort((a,b)=>b.rating!-a.rating!)[0];
  const countries=(f:Entry)=>places[f.tmdbId]??f.countries??[];
  const missing=films.filter(f=>!countries(f).length);
  async function fill(){
    setBusy(true);
    let done=0;
    for(const f of missing){
      try{
        const response=await fetch("/api/admin/diary",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"countries",tmdbId:f.tmdbId})});
        if(!response.ok)throw Error();
        const {countries}=await response.json() as {countries:string[]};
        setPlaces(old=>({...old,[f.tmdbId]:countries}));
        show("已查询 / Checked "+(++done)+" / "+missing.length);
      }catch{show("查询中断，已保存进度 / Paused, retry");break}
    }
    setBusy(false);
  }
  const map=new Map<string,Entry[]>();
  for(const f of films)for(const code of new Set(countries(f)))map.set(code,[...(map.get(code)??[]),f]);
  const open=(name:string,items:Entry[])=>{select(name);choose(items)};
  const days=dates(Number(year));
  const keywords=stats.genres.slice(0,3).map(g=>g.name).join(" · ");
  const report=[
    ["已看 / Films",String(list.length)],["已知时长 / Known minutes",stats.missing.runtime.length===list.length?"—":String(stats.minutes)],
    ["年度最高分 / Top film",top?top.title+" · "+top.rating!.toFixed(1):"—"],
    ["常看导演 / Director",stats.directors[0]?.name],["常看演员 / Actor",stats.actors[0]?.name],
    ["关键词 / Genres",keywords],["常看类型变化 / Genre trend",last.genres.length&&stats.genres.length?last.genres[0].name+" → "+stats.genres[0].name:"—"]
  ];
  function poster(){
    const c=document.createElement("canvas");c.width=1080;c.height=1500;
    const ctx=c.getContext("2d")!;
    ctx.fillStyle="#332839";ctx.fillRect(0,0,1080,1500);
    ctx.strokeStyle="#cdb5cb";ctx.strokeRect(42,42,996,1416);ctx.fillStyle="#cdb5cb";
    for(let i=0;i<22;i++)ctx.fillRect(78+i*43,80,24,16);
    ctx.fillStyle="#eee1ca";ctx.font="italic 110px Georgia";ctx.fillText(year+" / Framefolio",85,235,900);
    report.forEach(([k,v],i)=>{
      ctx.font="30px KaiTi,serif";ctx.fillStyle="#cdb5cb";ctx.fillText(k,90,350+i*155);
      ctx.font="50px KaiTi,serif";ctx.fillStyle="#fff7ed";ctx.fillText(v||"—",90,416+i*155,900);
    });
    const a=document.createElement("a");a.download="Framefolio-"+year+".png";a.href=c.toDataURL();a.click();
  }
  useEffect(()=>{if(pick)(document.getElementById("journey-list") as HTMLDialogElement)?.showModal()},[pick]);
  return <>
    <section className="my-5"><h2>制片足迹 / Production map</h2>
      <p>合拍片分别计入各地 · 缺失 / Missing {missing.length} · Natural Earth</p>
      {missing.length>0&&<button disabled={busy} onClick={fill}>补全制片地区 / Fetch from TMDB</button>} <span role="status">{message}</span>
      <svg viewBox="0 0 1080 540" className="my-4 w-full" aria-label="制片国家与地区 / Production regions">
        {world.map(([code,name,d],i)=>{
          const items=map.get(code);
          return <path key={i} d={d} stroke="#fffaf5" fill={items?"#624471":"#e7dfe6"} style={{cursor:items?"pointer":"default"}} onClick={()=>items&&open(name,items)}><title>{name} · {items?.length||0}</title></path>;
        })}
      </svg>
      <div className="flex flex-wrap gap-2">{[...map].sort((a,b)=>b[1].length-a[1].length).map(([code,items])=><button key={code} onClick={()=>open(code,items)}>{world.find(w=>w[0]===code)?.[1]} {code} · {items.length}</button>)}</div>
      <h2 className="mt-8">年代时间轴 / Release timeline</h2>
      <div className="flex flex-wrap gap-2">{cinemaDNA(films).decades.map(g=><button key={g.name} onClick={()=>open(g.name,films.filter(f=>f.releaseDate?.startsWith(g.name.slice(0,3))))}>{g.name} · {g.count}</button>)}</div>
    </section>
    <section className="mb-5"><h2>年度手记 / Year in film　<select aria-label="年度 / Year" value={year} onChange={e=>setYear(e.target.value)}>{years.map(y=><option key={y}>{y}</option>)}</select></h2>
      <p>仅计已填观影日期的影片 · 未注明日期 / Undated {films.filter(f=>!f.watchedOn).length}</p>
      <div className="overflow-x-auto"><div className="heat">
        {days.map((d,i)=>{
          const items=list.filter(f=>f.watchedOn===d);
          return <button key={d} title={d+" · "+items.length} aria-label={d+" · "+items.length} disabled={!items.length}
            style={{gridRow:i===0?new Date(d).getUTCDay()+1:undefined,background:items.length?"hsl(278 25% "+Math.max(25,78-items.length*14)+"%)":"#eee7ef"}}
            onClick={()=>open(d,items)}/>;
        })}
      </div></div>
      {list.length?<><dl>{report.map(([k,v])=><div key={k} className="flex flex-wrap justify-between gap-2 border-b py-3"><dt>{k}</dt><dd>{v||"—"}</dd></div>)}</dl>
        <button className="mt-4" onClick={poster}>导出海报 / Save PNG</button> <button onClick={()=>open(year,list)}>查看影片 / View films</button></>:<p>本年暂无记录 / No dated films this year</p>}
    </section>
    <dialog className="film-list" id="journey-list" onClose={()=>select("")}><form method="dialog"><button>关闭 / Close</button></form><h2>{pick}</h2>{group.map(f=><p key={f.tmdbId}>{f.title} · {f.rating?.toFixed(1)??"—"}</p>)}</dialog>
  </>;
}
