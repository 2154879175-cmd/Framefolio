"use client";
import {useState} from "react";
export function Backups(){
  const [items,set]=useState<{key:string;time:string}[]>([]);
  const [message,report]=useState("");
  const [busy,lock]=useState(false);
  const api="/api/admin/backups";
  async function refresh(){
    const res=await fetch(api,{cache:"no-store"});
    if(!res.ok)throw Error();
    set(await res.json() as typeof items);
  }
  async function snapshot(restore?:string){
    if(restore&&!confirm("将覆盖全部电影、草稿及备份内的片单，恢复前会自动备份当前内容。继续？ / Replace all films, drafts and backed-up diary after a safety backup?"))return;
    lock(true);report("处理中 / Working…");
    try{
      const res=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({restore})});
      if(!res.ok)throw Error();
      if(restore){location.reload();return}
      await refresh();report("备份已保存 / Backup saved");
    }catch{report("操作失败，请重试 / Failed. Retry.")}
    finally{lock(false)}
  }
  return <details className="studio" onToggle={e=>{if(e.currentTarget.open)refresh().catch(()=>report("备份不可用 / Unavailable"))}}>
    <summary>私有备份 / Private backups</summary>
    <p className="my-3">含私人片单、全部电影、草稿、版本和图片地址。请勿公开下载文件。 / Includes drafts, history and image links. Keep files private.</p>
    <button disabled={busy} onClick={()=>snapshot()}>创建备份 / Back up now</button> <span role="status">{message}</span>
    {items.map(item=><div className="mt-3 flex items-center gap-4 flex-wrap" key={item.key}>
      <time>{new Date(item.time).toLocaleString()}</time>
      <a className="underline" href={api+"?key="+encodeURIComponent(item.key)}>下载 / Download</a>
      <button disabled={busy} onClick={()=>snapshot(item.key)}>恢复 / Restore</button>
    </div>)}
  </details>
}
