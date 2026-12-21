"use client";

import {Journey} from "./journey";
import {useEffect,useState} from "react";
import {cinemaDNA,favorites,type Group} from "@/lib/cinema-dna";
import {genreLabels} from "@/lib/genre-labels";

type Stats=ReturnType<typeof cinemaDNA>;
const gaps={runtime:"片长 / Runtime",date:"观影日期 / Watch date",year:"上映年份 / Release year",genre:"类型 / Genre",director:"导演 / Director",cast:"主演 / Cast"};
const format=(n:number|null)=>n===null?"—":(Math.round(n*10)/10).toFixed(1);

function Radar({rows,total}:{rows:Group[];total:number}){
  const axes=rows.slice(0,6);
  if(axes.length<3)return <p>至少需要三种类型 / Three genres needed</p>;
  function point(i:number,r:number){
    const angle=2*Math.PI*i/axes.length;
    return [160+r*Math.sin(angle),135-r*Math.cos(angle)];
  }
  const shape=(radius:(g:Group)=>number)=>axes.map((g,i)=>point(i,radius(g)).join(",")).join(" ");
  return <svg className="mx-auto w-full max-w-sm" viewBox="0 0 320 270" role="img" aria-label="常看类型占已看影片比例 / Genre shares">
    {[25,50,75,100].map(r=><polygon key={r} points={shape(()=>r)} fill="none" stroke="#d9ccde"/>)}
    {axes.map((g,i)=>{
      const [x,y]=point(i,100),[tx,ty]=point(i,122);
      return <g key={g.name}><line x1="160" y1="135" x2={x} y2={y} stroke="#d9ccde"/>
        <text x={tx} y={ty+4} textAnchor="middle" fontSize="13" fill="#49374f">{g.name.slice(0,4)}</text></g>;
    })}
    <polygon points={shape(g=>100*g.count/total)} fill="#89609955" stroke="#704882" strokeWidth="2"/>
    {axes.map((g,i)=>{
      const [x,y]=point(i,100*g.count/total);
      return <circle key={g.name} cx={x} cy={y} r="4" fill="#704882"><title>{g.name} · {Math.round(g.count/total*100)}%</title></circle>;
    })}
  </svg>;
}

function Bars({rows,max}:{rows:{name:string;count:number}[];max:number}){
  return <ul>{rows.map(r=><li className="dna-bar" key={r.name}>
    <span>{r.name}</span><div><div style={{width:100*r.count/Math.max(1,max)+"%"}}/></div><b>{r.count}</b>
  </li>)}</ul>;
}

function Ranking({rows,title,genres=false}:{rows:Group[];title:string;genres?:boolean}){
  const [best,choose]=useState(false);
  const list=best?favorites(rows):rows;
  return <section>
    <h2>{title}</h2>
    <div className="flex flex-wrap gap-2 my-4">
      <button aria-pressed={!best} onClick={()=>choose(false)}>最常看 / Most watched</button>
      <button aria-pressed={best} onClick={()=>choose(true)}>最喜欢 / Highest rated</button>
    </div>
    <p>最喜欢榜需至少两部已评分作品。 / Minimum two ratings for highest rated.</p>
    {!list.length?<p className="my-5">暂无符合条件的记录 / No qualifying entries</p>:
    <div className="max-h-96 overflow-auto"><table>
      <thead><tr><th>{genres?"类型 / Genre":"姓名 / Name"}</th><th>看过 / Seen</th><th>已评 / Rated</th><th>均分 / Avg</th></tr></thead>
      <tbody>{list.map(r=><tr key={r.name}><td>{r.name}{genres&&genreLabels[r.name]&&" / "+genreLabels[r.name]}</td>
        <td>{r.count}</td><td>{r.rated}</td><td>{format(r.average)}</td></tr>)}</tbody>
    </table></div>}
  </section>;
}

export function CinemaDNA(){
  const [films,setFilms]=useState<import("@/lib/diary").Entry[]|null>(null);
  const data=films&&cinemaDNA(films);
  const [failed,fail]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    fetch("/api/admin/diary",{cache:"no-store",signal:controller.signal})
      .then(async res=>{
        if(!res.ok)throw Error();
        setFilms(await res.json());
      }).catch(()=>{if(!controller.signal.aborted)fail(true)});
    return ()=>controller.abort();
  },[]);
  if(failed)return <p role="alert">读取失败 / Unable to load　<button onClick={()=>location.reload()}>重试 / Retry</button></p>;
  if(!data)return <p role="status">加载中 / Loading…</p>;
  if(!data.total)return <a href="/admin/diary">还没有已看记录，去添加 / Add your first watched film</a>;
  const {total,minutes,missing,distribution,genres}=data;
  return <>
    <dl className="dna-summary">
      {[["看过 / Watched",total],["已知时长 / Known time",missing.runtime.length===total?"—":Math.floor(minutes/60)+"h "+minutes%60+"m"],
        ["已评 / Rated",data.rated],["未评 / Unrated",total-data.rated],["个人均分 / Mean",format(data.average)]].map(([name,value])=>
          <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
    </dl>
    <div className="dna-grid">
      <section><h2>偏好雷达 / Genre radar</h2>
        <p>常看类型占比，外圈为 100%，一部可含多种类型。 / Share of watched films by genre. Genres overlap.</p>
        <Radar rows={genres} total={total}/>
      </section>
      <section><h2>评分分布 / Ratings</h2>
        <Bars rows={distribution.map((count,i)=>({count,name:i===9?"10":(i+1)+"–"+(i+1)+".9"}))} max={Math.max(...distribution)}/>
      </section>
      <Ranking rows={genres} title="类型均分 / Genres" genres/>
      <section><h2>上映年代 / Release decades</h2>
        {data.decades.length?<Bars rows={data.decades} max={Math.max(...data.decades.map(g=>g.count))}/>:<p>缺少上映年份 / Years unavailable</p>}
      </section>
      <Ranking rows={data.directors} title="导演 / Directors"/>
      <Ranking rows={data.actors} title="主演 / Cast"/>
    </div>
    <Journey films={films!.filter(f=>f.shelf==="watched")}/>
    <section><h2>缺失资料 / Missing data</h2>
      {(Object.keys(gaps) as (keyof typeof gaps)[]).map(key=><details key={key}>
        <summary>{gaps[key]} · {missing[key].length}</summary>
        <p>{missing[key].map(f=>f.title).join("、")||"完整 / Complete"}</p>
      </details>)}
      <a href="/admin/diary">管理片单 / Edit diary</a>
    </section>
  </>;
}
