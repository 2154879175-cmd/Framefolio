import {env} from "cloudflare:workers";

// Keep the original bucket for Sites. Standalone Workers store private JSON in D1.
export function privateStorage(){
  if(env.BUCKET)return env.BUCKET;
  const db=env.DB!;
  return {
    async put(key:string,value:string){
      const parts=value.match(/[\s\S]{1,50000}/gu)??[""];
      await db.batch([
        db.prepare("INSERT OR REPLACE INTO private_documents VALUES(?,?)").bind(key,Date.now()),
        db.prepare("DELETE FROM private_chunks WHERE id=?").bind(key),
        ...parts.map((part,i)=>db.prepare("INSERT INTO private_chunks VALUES(?,?,?)").bind(key,i,part))
      ]);
    },
    async get(key:string){
      const {results}=await db.prepare("SELECT body FROM private_chunks WHERE id=? ORDER BY part").bind(key).all<{body:string}>();
      if(!results.length)return null;
      const body=results.map(r=>r.body).join("");
      return {body,json:async<T>()=>JSON.parse(body) as T};
    },
    async list({prefix}:{prefix:string}){
      const rows=await db.prepare("SELECT id,uploaded FROM private_documents WHERE id LIKE ? ORDER BY id").bind(prefix+"%").all<{id:string;uploaded:number}>();
      return {objects:rows.results.map(r=>({key:r.id,uploaded:new Date(r.uploaded)}))};
    }
  };
}
