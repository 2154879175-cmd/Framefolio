"use client";
import {ChapterEditor} from "./chapter-editor";
import {useState,useRef,useEffect} from "react";
import type {Copy,StudioMovie,MovieUpdate} from "@/lib/types";
import {cached} from "@/lib/media";
import frames from "@/data/archive/stills.json";

export function EditMovieForm({movie:m}:{movie:StudioMovie}){
  const {rating,watchedOn,shortReview,longReview,containsSpoilers,overview,posterPath,stills,editorial}=m;
  const original={rating,watchedOn,shortReview,longReview,containsSpoilers,overview,posterPath,stills,editorial};
  const [copy,set]=useState<Copy>(m.draft??original);
  const [message,report]=useState(m.draft?"已载入修订稿 / Draft loaded":"准备就绪 / Ready");
  const [busy,lock]=useState(false);
  const [preview,show]=useState(0);
  const [gallery,load]=useState<{posters:string[];stills:string[]}>({posters:[],stills:[]});
  const [notice,notify]=useState("");
  const [target,select]=useState("0");
  const rev=useRef(m.revision), dirty=useRef(false), saving=useRef(false);
  const api="/api/admin/movies/"+m.id;
  const info=copy.editorial;
  const words=(copy.shortReview+copy.longReview).replace(/\s/g,"").length;
  const fallback=(frames as Record<string,{path:string}[]>)[String(m.tmdbId)]?.map(f=>f.path)??[];
  const strip=copy.stills.length?copy.stills:fallback;

  function change(patch:Partial<Copy>){
    dirty.current=true;
    set({...copy,...patch});
    report("等待保存 / Unsaved");
  }
  function arrange(paths:string[]){
    const frameNotes=info.frameNotes?.filter(note=>paths.includes(note.path));
    if(frameNotes?.length!==info.frameNotes?.length && !confirm("更换图片会移除原图解读，继续？ / Replace image and remove its notes?"))return;
    change({stills:paths,editorial:{...info,frameNotes}});
  }
  function meta(patch:Partial<Copy["editorial"]>){change({editorial:{...info,...patch}})}
  async function save(action:MovieUpdate["action"],width=0){
    if(saving.current)return;
    if(action==="withdraw"&&!confirm("撤下公开文章并保留草稿？ / Unpublish and keep draft?"))return;
    saving.current=true;lock(true);report("保存中 / Saving…");
    try{
      const res=await fetch(api,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({...copy,action,revision:rev.current,status:action==="publish"?"published":"draft"})});
      if(!res.ok)throw Error((await res.json() as {error:string}).error);
      rev.current++;dirty.current=false;
      report("已保存 / Saved · "+new Date().toLocaleTimeString());
      if(width)show(width);
      if(action!=="auto"&&!width)location.reload();
    }catch(e){report("未保存 / Not saved · "+String(e))}
    finally{saving.current=false;lock(false)}
  }
  useEffect(()=>{
    if(!dirty.current)return;
    const timer=setTimeout(()=>void save("auto"),1600);
    return ()=>clearTimeout(timer);
  },[copy]);
  useEffect(()=>{
    function warn(e:BeforeUnloadEvent){if(dirty.current){e.preventDefault();e.returnValue=true}}
    window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[]);
  async function pictures(){
    notify("正在获取 / Loading…");
    try{
      const res=await fetch(api+"/artwork");
      if(!res.ok)throw Error();
      const data=await res.json() as typeof gallery;
      load(data);notify(data.stills.length || data.posters.length?"":"暂无图片 / No images");
    }catch{notify("获取失败，请重试 / Retry TMDB")}
  }
  async function remove(){
    if(!confirm("永久删除电影和所有版本？ / Delete film and revisions?"))return;
    lock(true);
    try{
      if(!(await fetch(api,{method:"DELETE"})).ok)throw Error();
      dirty.current=false;location.href="/admin";
    }catch{report("删除失败 / Delete failed");lock(false)}
  }
  return <fieldset className="studio min-w-0" disabled={busy}>
    <div className="studio-bar">
      <small aria-live="polite">{message}</small>
      <button onClick={()=>save("save")}>存稿 / Save</button>
      <button className="ink" onClick={()=>save("publish")}>发布 / Publish</button>
    </div>
    <p className="text-sm my-4">{words} 字 / characters · 约 {Math.max(1,Math.ceil(words/400))} 分钟 / min
      {m.status==="published" && " · 存稿不影响公开版 / Live copy unchanged"}</p>
    <div className="flex gap-2 flex-wrap">
      <button onClick={()=>save("auto",1200)}>桌面预览 / Desktop</button>
      <button onClick={()=>save("auto",390)}>手机预览 / Mobile</button>
    </div>
    {preview>0 && <div className="fixed inset-0 z-50 bg-[#ede6f2] p-3 flex flex-col items-center gap-3">
      <div><button onClick={()=>show(preview===390?1200:390)}>切换尺寸 / Resize</button> <button onClick={()=>show(0)}>返回编辑 / Close</button></div>
      <iframe className="flex-1 max-w-full" width={preview} title="预览 / Preview" src={"/admin/movies/"+m.id+"/preview?v="+rev.current}/>
    </div>}
    <details>
      <summary>无剧透导读 / Before watching</summary>
      <p className="mt-3 text-sm">公开后显示在短评前，请避开反转与结局。留空即可隐藏。 / Shown before reviews. Avoid spoilers. Blank fields stay hidden.</p>
      <label>首页英文导读，请勿剧透 / Archive teaser · English only<textarea rows={2} maxLength={160} value={info.teaser??""} onChange={e=>meta({teaser:e.target.value})}/></label>
      <label>核心问题 / Central question · {info.question?.length ?? 0}/120
        <textarea rows={2} maxLength={120} value={info.question ?? ""} onChange={e=>meta({question:e.target.value})}/>
      </label>
      <label>观影导读 / Introduction · {info.guide?.length ?? 0}/1200
        <textarea rows={5} maxLength={1200} value={info.guide ?? ""} onChange={e=>meta({guide:e.target.value})}/>
      </label>
      <label>看点，每行一条 / Watch for · One per line · {info.highlights?.length ?? 0}/800
        <textarea rows={4} maxLength={800} value={info.highlights ?? ""} onChange={e=>meta({highlights:e.target.value})}/>
      </label>
    </details>
    <section>
      <h3>01　观影手记 / Review</h3>
      <div className="grid sm:grid-cols-2 gap-x-4">
        <label>评分 / Rating<input type="number" min="1" max="10" step="0.1" value={copy.rating??""} onChange={e=>change({rating:e.target.value?Number(e.target.value):null})}/></label>
        <label>观影日期 / Watched<input type="date" value={copy.watchedOn??""} onChange={e=>change({watchedOn:e.target.value||null})}/></label>
      </div>
      <label><input type="checkbox" checked={info.ai} onChange={e=>meta({ai:e.target.checked})}/> AI 辅助撰写 / AI-assisted</label>
      <label><input type="checkbox" checked={info.suggested} onChange={e=>{
        if(e.target.checked||confirm("确认这是你的个人评分？ / Confirm personal rating?"))meta({suggested:e.target.checked})
      }}/> 建议评分 / Suggested rating</label>
      <label>短评 / Short review · {copy.shortReview.length}/500<textarea rows={3} maxLength={500} value={copy.shortReview} onChange={e=>change({shortReview:e.target.value})}/></label>
      <label>长评无剧透导语，始终可见 / Always visible · Spoiler-free lead<textarea rows={2} maxLength={360} value={info.reviewIntro??""} onChange={e=>meta({reviewIntro:e.target.value})}/></label>
      <label>长评 / Full review<textarea rows={12} maxLength={20000} value={copy.longReview} onChange={e=>change({longReview:e.target.value})}/></label>
      <label><input type="checkbox" checked={copy.containsSpoilers} onChange={e=>change({containsSpoilers:e.target.checked})}/> 折叠剧透 / Hide spoilers</label>
    </section>
    <details><summary>02　影片资料 / Film notes</summary>
      <label>剧情简介 / Synopsis<textarea rows={5} maxLength={6000} value={copy.overview} onChange={e=>change({overview:e.target.value})}/></label>
      <label>创作背景 / Background<textarea rows={5} maxLength={6000} value={info.background} onChange={e=>meta({background:e.target.value})}/></label>
      <label>参考阅读 / Sources · 每行一条 / One per line<textarea rows={4} maxLength={4000} value={info.sources} onChange={e=>meta({sources:e.target.value})}/></label>
    </details>
    <ChapterEditor items={info.chapters ?? []} images={[...strip,...gallery.stills]}
      notice={notice} loadImages={pictures} onChange={chapters=>meta({chapters})}/>
    <details><summary>03　画面编辑 / Artwork</summary>
      <div className="flex gap-2 my-4 flex-wrap">{[copy.posterPath?"https://image.tmdb.org/t/p/w342"+copy.posterPath:"",...strip,info.illustration].map((url,i)=>url?<img className="h-16 rounded" src={cached(url)} key={i} alt={String(i)}/>:null)}</div>
      <button onClick={pictures}>加载图库 / Load TMDB</button> {notice}
      <label>选择位置，再点击图片 / Select slot, then image
        <select value={target} onChange={e=>select(e.target.value)}>
          <option value="poster">海报 / Cover</option>
          {Array.from({length:10},(_,i)=><option key={i} disabled={i>strip.length} value={i}>胶卷 / Frame {i+1}</option>)}
          <option value="article">长评配图 / Illustration</option>
        </select>
      </label>
      <div className="grid grid-cols-3 gap-2 my-3">{(target==="poster"?gallery.posters:Array.from(new Set([...strip,...gallery.stills]))).map((url,i)=>
        <button key={url} onClick={()=>{
          if(target==="poster")change({posterPath:url});
          else if(target==="article")meta({illustration:url});
          else {const next=[...strip];const idx=next.indexOf(url);if(idx>=0)next[idx]=next[+target];next[+target]=url;arrange(next.filter(Boolean))}
        }}><img src={cached(target==="poster"?"https://image.tmdb.org/t/p/w342"+url:url)} loading="lazy" alt={"画面 / Image "+(i+1)}/></button>)}</div>
      {strip.map((path,i)=>{
        const note=info.frameNotes?.find(n=>n.path===path)??{path,caption:"",analysis:"",spoiler:false};
        function annotate(patch:Partial<typeof note>){
          meta({frameNotes:[...(info.frameNotes??[]).filter(n=>n.path!==path),{...note,...patch}]});
        }
        function move(step:number){
          const paths=[...strip];
          [paths[i],paths[i+step]]=[paths[i+step],paths[i]];
          arrange(paths);
        }
        return <fieldset key={path} className="min-w-0 my-6 border-t pt-4">
          <legend>画面 / Frame 0{i+1}</legend>
          <img loading="lazy" className="w-full max-w-xs rounded-lg mb-3" src={cached(path)} alt={"画面 / Frame "+(i+1)}/>
          <button disabled={!i} onClick={()=>move(-1)}>← 前移 / Earlier</button>{" "}
          <button disabled={i===strip.length-1} onClick={()=>move(1)}>后移 / Later →</button>
          <label>图注 / Caption<input maxLength={150} value={note.caption} onChange={e=>annotate({caption:e.target.value})}/></label>
          <label>镜头解读 / Close reading<textarea rows={3} maxLength={1000} value={note.analysis} onChange={e=>annotate({analysis:e.target.value})}/></label>
          <label><input type="checkbox" checked={note.spoiler} onChange={e=>annotate({spoiler:e.target.checked})}/> 折叠图注和解读 / Hide spoilers</label>
        </fieldset>;
      })}
      {info.illustration && <button onClick={()=>meta({illustration:""})}>移除长评配图 / Remove illustration</button>}
    </details>
    <details><summary>04　版本记录 / Versions · {m.history.length}</summary>
      <p>手动存稿和发布保留最近 8 个版本。恢复后需重新发布。 / Last 8 checkpoints. Restore to draft only.</p>
      {[{time:m.updatedAt,copy:original},...m.history].map((v,i)=><button key={i} className="block my-2" onClick={()=>{if(confirm("用此版本替换当前草稿？ / Replace draft?"))change(v.copy)}}>
        恢复 / Restore · {i===0?"原版 / Original":new Date(v.time).toLocaleString()} · {(v.copy.shortReview||v.copy.longReview).slice(0,22)}
      </button>)}
    </details>
    <div className="flex gap-3 flex-wrap">{m.status==="published"&&<button onClick={()=>save("withdraw")}>撤回 / Unpublish</button>}
    <button className="text-red-800" onClick={remove}>删除 / Delete</button></div>
  </fieldset>
}
