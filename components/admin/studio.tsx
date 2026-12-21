"use client";
import {useState} from "react";
import type {NodeFilm,Studio,Issue} from "@/lib/discovery";
export function Editor({initial,films}:{initial:Studio;films:NodeFilm[]}){
  const [data,set]=useState(initial),[index,choose]=useState(0),[id,focus]=useState(films[0]?.id);
  const [status,msg]=useState(""),[busy,lock]=useState(false);
  const issue=data.issues[index];
  const credit=data.credits[id]??{writers:[],themes:[],series:""};
  function change(value:Partial<Issue>){
    set({...data,issues:data.issues.map((item,i)=>index===i?{...item,...value}:item)});msg("");
  }
  function update(value:Partial<typeof credit>){
    set({...data,credits:{...data.credits,[id]:{...credit,...value}}});msg("");
  }
  async function send(lookup=false){
    lock(true);
    try{
      const r=await fetch("/api/admin/studio",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(lookup?{lookup:id}:data)});
      if(!r.ok)throw Error();
      if(lookup)update(await r.json() as Partial<typeof credit>);
      msg(lookup?"已获取，请保存 / Ready to save":"已保存 / Saved");
    }catch{msg("操作失败，请检查发布影片后重试 / Check films and retry")}
    finally{lock(false)}
  }
  return <main className="folio"><a href="/admin">管理后台 / Admin</a><h1>专题策展 / Studio</h1>
    <fieldset disabled={busy}>
      <section><select aria-label="专题 / Issue" value={index} onChange={e=>choose(+e.target.value)}>{data.issues.map((v,i)=><option key={i} value={i}>{v.number} · {v.title}</option>)}</select>
      <button onClick={()=>{choose(data.issues.length);set({...data,issues:[...data.issues,{title:"新专题",number:String(data.issues.length+1),color:"#54415b",intro:"",end:"",items:[],published:false}]})}}>新增专题 / New</button>
      <label>期号 / Issue<input value={issue.number} onChange={e=>change({number:e.target.value})}/></label>
      <label>标题 / Title<input value={issue.title} onChange={e=>change({title:e.target.value})}/></label>
      <label>配色 / Color<input type="color" value={issue.color} onChange={e=>change({color:e.target.value})}/></label>
      <label>前言 / Introduction<textarea value={issue.intro} onChange={e=>change({intro:e.target.value})}/></label>
      <p>首部影片的剧照用作封面 / First film sets the cover</p>
      {issue.items.map((item,i)=><div key={item.id}>
        <strong>{films.find(f=>f.id===item.id)?.title||"已撤回 / Withdrawn"}</strong>
        <button disabled={!i} onClick={()=>{const items=[...issue.items];items.splice(i,1);items.splice(i-1,0,item);change({items})}}>上移 / Up</button>
        <button onClick={()=>change({items:issue.items.filter(x=>x!==item)})}>移出 / Remove</button>
        <textarea aria-label="关联分析 / Connection" placeholder="关联分析 / Connection" value={item.note} onChange={e=>change({items:issue.items.map(x=>x===item?{...x,note:e.target.value}:x)})}/>
      </div>)}
      <select aria-label="加入影片 / Add film" value="" onChange={e=>change({items:[...issue.items,{id:+e.target.value,note:""}]})}>
        <option disabled value="">加入影片 / Add film</option>{films.filter(f=>!issue.items.some(x=>x.id===f.id)).map(f=><option key={f.id} value={f.id}>{f.title}</option>)}</select>
      <label>结语 / Closing<textarea value={issue.end} onChange={e=>change({end:e.target.value})}/></label>
      <label><input type="checkbox" checked={issue.published} onChange={e=>change({published:e.target.checked})}/> 公开专题 / Publish issue</label></section>
      {!!films.length&&<section><h2>公开关系图资料 / Public Atlas</h2>
        <select aria-label="影片 / Film" value={id} onChange={e=>focus(+e.target.value)}>{films.map(f=><option key={f.id} value={f.id}>{f.title}</option>)}</select>
        <button onClick={()=>send(true)}>读取编剧和系列 / Fetch credits</button>
        <label>编剧 / Writers<input value={credit.writers.join(",")} onChange={e=>update({writers:e.target.value.split(/[,，]/)})}/></label>
        <label>系列 / Series<input value={credit.series} onChange={e=>update({series:e.target.value})}/></label>
        <label>主题（逗号分隔）/ Themes<input value={credit.themes.join(",")} onChange={e=>update({themes:e.target.value.split(/[,，]/)})}/></label>
      </section>}
      <button onClick={()=>send()}>保存全部 / Save all</button> <span role="status">{status}</span>
    </fieldset></main>;
}
