"use client";
import {useState} from "react";

export function CoverPicker({films,ids}:{films:{id:number;title:string}[];ids:number[]}){
  const [status,setStatus]=useState("");
  const [busy,setBusy]=useState(false);
  return <details className="my-6 border-y py-4">
    <summary className="cursor-pointer">精选封面 / Featured covers</summary>
    <p className="my-3">按顺序选择，空位自动补充有剧照的已发布影片。 / Empty slots use published films with stills.</p>
    <form className="grid gap-3" onSubmit={async e=>{
      e.preventDefault();
      const values=new FormData(e.currentTarget).getAll("film").map(Number).filter(Boolean);
      if(new Set(values).size!==values.length)return setStatus("请勿重复选择 / Choose distinct films");
      setBusy(true);
      try{
        const res=await fetch("/api/admin/covers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(values)});
        if(!res.ok)throw Error();
        setStatus("已保存 / Saved");
      }catch{setStatus("未保存，请重试 / Save failed, retry")}
      finally{setBusy(false)}
    }}>
      {[0,1,2,3].map(i=><label key={i}>封面 / Cover {i+1}
        <select disabled={busy} name="film" className="ml-2 max-w-[60%] border p-2" defaultValue={ids[i]||0} onChange={()=>setStatus("")}>
          <option value="0">自动 / Auto</option>
          {films.map(f=><option key={f.id} value={f.id}>{f.title}</option>)}
        </select>
      </label>)}
      <button className="w-fit rounded-full bg-zinc-900 px-5 py-2 text-white" disabled={busy}>{busy?"保存中 / Saving":"保存 / Save"}</button>
      <span role="status">{status}</span>
    </form>
  </details>
}
