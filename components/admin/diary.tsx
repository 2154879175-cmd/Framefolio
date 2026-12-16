"use client";
import {useEffect,useState} from "react";
import type {Entry,Film} from "@/lib/diary";
import type {TmdbSearchResult} from "@/lib/types";
import {cached} from "@/lib/media";

const api="/api/admin/diary";
const shelves={watched:"看过 / Watched",planned:"想看 / Watchlist",pending:"待确认 / Check"};
function poster(path:string|null){
  return path?<img loading="lazy" alt="" className="w-full rounded-lg aspect-[2/3] object-cover" src={cached("https://image.tmdb.org/t/p/w342"+path)}/>:<div className="aspect-[2/3] rounded-lg bg-[#ded4e2]"/>;
}
async function entries(){
  const res=await fetch(api,{cache:"no-store"});
  if(!res.ok)throw Error("请重新登录 / Sign in again");
  return await res.json() as Entry[];
}
export function Diary(){
  const [all,set]=useState<Entry[]>([]);
  const [shelf,tab]=useState<Entry["shelf"]>("watched");
  const [query,filter]=useState("");
  const [genre,select]=useState("");
  const [unrated,toggle]=useState(false);
  const [limit,more]=useState(24);
  const [busy,lock]=useState(false);
  const [message,report]=useState("加载中 / Loading…");
  const [text,input]=useState("");
  const [matches,show]=useState<{query:string;list:TmdbSearchResult[];id:number}[]>([]);
  const [file,stage]=useState<Film[]>([]);
  const [edit,open]=useState<Entry|null>(null);
  useEffect(()=>{entries().then(data=>{set(data);report("")}).catch(e=>report(String(e)))},[]);
  const ids=new Set(all.map(m=>m.tmdbId));
  const filtered=all.filter(m=>m.shelf===shelf&&(!genre||m.genres.includes(genre))&&(!unrated||m.rating===null)&&
    [m.title,m.originalTitle,m.director,...m.cast,m.releaseDate].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  function changeTab(next:Entry["shelf"]){
    tab(next);filter("");select("");toggle(false);more(24);
  }
  async function post(body:object){
    const r=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const data=await r.json() as {error?:string;added?:number};
    if(!r.ok)throw Error(data.error||"保存失败，请重新登录 / Sign in and retry");
    return data.added??0;
  }
  async function run(task:()=>Promise<void>){
    lock(true);report("处理中 / Working…");
    try{await task()}catch(e){report(String(e))}
    finally{lock(false)}
  }
  async function lookup(){
    const lines=Array.from(new Set(text.split(/\r?\n/).map(x=>x.trim().replace(/^《(.+)》$/,"$1").replace(/\t+/g," ")).filter(Boolean)));
    if(lines.length>30)throw Error("每批最多 30 行 / 30 titles per batch");
    show([]);
    for(const q of lines){
      const r=await fetch("/api/admin/tmdb/search?q="+encodeURIComponent(q));
      if(!r.ok)throw Error("查询中断，原片名仍保留 / Retry search");
      const list=(await r.json() as {results:TmdbSearchResult[]}).results;
      show(prev=>[...prev,{query:q,list,id:list.length===1?list[0].id:0}]);
    }
    report("请核对上映年份后添加 / Check release years before adding");
  }
  const selected=Array.from(new Set(matches.map(m=>m.id).filter(id=>id&&!ids.has(id))));
  async function add(fromFile:boolean){
    let count=0;
    try{
      if(fromFile)count=await post({action:"import",films:file,shelf});
      else for(const tmdbId of selected)count+=await post({action:"add",tmdbId,shelf});
    }finally{set(await entries())}
    if(fromFile)stage([]);
    else show(matches.filter(m=>!m.id));
    changeTab(shelf);
    report("新增 / Added "+count+" · "+shelves[shelf]+" · 已有记录不覆盖 / Existing entries preserved");
  }
  async function update(m:Entry,remove=false){
    if(remove&&!confirm("仅从私人片单移除？ / Remove from diary only?"))return;
    await post({action:remove?"remove":"edit",tmdbId:m.tmdbId,shelf:m.shelf,rating:m.rating,watchedOn:m.watchedOn});
    set(await entries());open(null);report("已保存 / Saved");
    if(m.shelf!==shelf)changeTab(m.shelf);
  }
  return <div className="studio mt-6">
    <fieldset disabled={busy} className="min-w-0">
      <div className="flex flex-wrap gap-3">
        {(["watched","planned","pending"] as const).map(k=><button key={k} className={shelf===k?"ink":""} aria-pressed={shelf===k} onClick={()=>changeTab(k)}>{shelves[k]} · {all.filter(m=>m.shelf===k).length}</button>)}
      </div>
      {shelf==="pending"?<p className="my-5">以下为候选版本，尚未计入看过。版本不符时移除候选，再到「看过」添加正确片名。 / Check each match. Remove incorrect suggestions and add the correct film under Watched.</p>:<details>
        <summary>＋ 添加电影 / Add films · {shelves[shelf]}</summary>
        <label>片名或片名加年份，每行一部，可粘贴两列表格 / Title and optional year, one per line
          <textarea rows={3} placeholder={"星际穿越 2014\nThe Matrix 1999"} value={text} onChange={e=>{input(e.target.value);show([])}}/>
        </label>
        <button disabled={!text.trim()} onClick={()=>run(lookup)}>搜索 / Search TMDB</button>
        {matches.map((m,i)=>{
          const film=m.list.find(x=>x.id===m.id);
          return <div key={m.query} className="grid grid-cols-[60px_minmax(0,1fr)] gap-4 items-center my-3">
            <div>{poster(film?.posterPath??null)}</div>
            <label>{m.query} {film&&ids.has(m.id)?"· 已收录 / In diary":""}
              <select value={m.id} onChange={e=>show(matches.map((item,n)=>i===n?{...item,id:Number(e.target.value)}:item))}>
                <option value={0}>{m.list.length?"选择版本或跳过 / Select or skip":"无结果 / No results"}</option>
                {m.list.map(x=><option value={x.id} key={x.id}>{x.title} · {x.releaseDate?.slice(0,4)} · {x.originalTitle}</option>)}
              </select>
            </label>
          </div>
        })}
        {!!selected.length&&<button className="ink" onClick={()=>run(()=>add(false))}>添加 {selected.length} 部至 / Add to {shelves[shelf]}</button>}
        <label>导入已匹配的片单 / Import Framefolio JSON
          <input type="file" accept=".json" onChange={e=>{
            const f=e.target.files?.[0];stage([]);
            if(f)void run(async()=>{
              const data=JSON.parse(await f.text());
              if(!Array.isArray(data))throw Error("格式错误 / Invalid file");
              stage(data);report("");
            })
          }}/>
        </label>
        {!!file.length&&<button className="ink" onClick={()=>run(()=>add(true))}>导入 {file.length} 条至 / Import to {shelves[shelf]}</button>}
      </details>}
      <div className="grid sm:grid-cols-[2fr_1fr_auto] gap-x-4 items-center">
        <input type="search" aria-label="搜索片单 / Filter diary" placeholder="片名、导演、主演或年份 / Search diary" value={query} onChange={e=>{filter(e.target.value);more(24)}}/>
        <select aria-label="类型 / Genre" value={genre} onChange={e=>select(e.target.value)}>
          <option value="">全部类型 / All genres</option>
          {Array.from(new Set(all.flatMap(x=>x.genres))).sort().map(g=><option key={g}>{g}</option>)}
        </select>
        {shelf==="watched"&&<label><input type="checkbox" checked={unrated} onChange={e=>toggle(e.target.checked)}/> 未评分 / Unrated</label>}
      </div>
      <p className="my-4 text-sm">{filtered.length} 部 / films · 私人评分不改变公开影评 / Ratings stay private</p>
      {!filtered.length&&!message&&<p>暂无匹配记录 / No matching films</p>}
      <div className="grid gap-5 lg:grid-cols-2">
        {filtered.slice(0,limit).map(m=><article key={m.tmdbId} className="grid grid-cols-[25%_minmax(0,1fr)] gap-4 p-4 bg-[#fffcf8] rounded-tr-3xl rounded-bl-3xl shadow-sm">
          <div>{poster(m.posterPath)}</div>
          <div className="min-w-0 break-words">
            {m.shelf==="pending"&&<small>原条目 / Original · {m.note}</small>}
            <h2 className="text-xl">{m.title}</h2>
            <p className="text-sm text-[#77657e]">{m.releaseDate?.slice(0,4)} · {m.genres.join(" / ")} {m.runtime?m.runtime+" min":""}</p>
            <p className="my-2 text-sm">导演 / Director　{m.director}</p>
            <p className="text-sm">主演 / Cast　{m.cast.slice(0,4).join("、")}</p>
            <div className="mt-3 flex gap-2 flex-wrap items-center">
              {m.rating!==null&&<strong>{m.rating.toFixed(1)} / 10</strong>}
              {m.watchedOn}
              {m.shelf==="pending"?<>
                {m.tmdbId>0&&<button className="ink" onClick={()=>run(()=>update({...m,shelf:"watched"}))}>确认看过 / Confirm</button>}
                <button onClick={()=>run(()=>update(m,true))}>移除 / Remove</button>
              </>:<button onClick={()=>open({...m})}>编辑 / Edit</button>}
              {m.shelf==="planned"&&<button onClick={()=>run(()=>update({...m,shelf:"watched"}))}>看过了 / Watched</button>}
            </div>
          </div>
        </article>)}
      </div>
      {filtered.length>limit&&<button className="my-6" onClick={()=>more(limit+24)}>更多 / More</button>}
    </fieldset>
    {edit&&<div className="fixed inset-0 z-40 grid place-items-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={edit.title}>
      <form className="bg-[#fffaf5] rounded-2xl w-full max-w-lg p-6 max-h-[85vh] overflow-auto" onSubmit={e=>{
        e.preventDefault();
        if(edit.shelf==="planned"&&(edit.rating!==null||edit.watchedOn)&&!confirm("移至想看会清除日期与个人评分，继续？ / Clear date and rating?"))return;
        void run(()=>update(edit.shelf==="planned"?{...edit,rating:null,watchedOn:null}:edit))
      }}>
        <fieldset disabled={busy}>
          <h2 className="text-2xl">{edit.title}</h2>
          <p>{edit.originalTitle} · {edit.releaseDate}</p>
          <label>状态 / Status<select value={edit.shelf} onChange={e=>open({...edit,shelf:e.target.value as Entry["shelf"]})}>
            <option value="watched">{shelves.watched}</option><option value="planned">{shelves.planned}</option>
          </select></label>
          {edit.shelf==="watched"&&<>
            <label>个人评分，可留空 / Rating · optional<input type="number" step="0.1" min="1" max="10" value={edit.rating??""} onChange={e=>open({...edit,rating:e.target.value?Number(e.target.value):null})}/></label>
            <label>观影日期，可留空 / Date · optional<input type="date" value={edit.watchedOn??""} onChange={e=>open({...edit,watchedOn:e.target.value||null})}/></label>
          </>}
          <div className="flex flex-wrap gap-2">
            <button className="ink">保存 / Save</button>
            <button type="button" onClick={()=>open(null)}>取消 / Cancel</button>
            <button type="button" onClick={()=>run(()=>update(edit,true))}>移除 / Remove</button>
          </div>
        </fieldset>
      </form>
    </div>}
    {message&&<p role="status" className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[#473752] text-white p-3 text-sm cursor-pointer" onClick={()=>report("")}>{message}</p>}
  </div>;
}
