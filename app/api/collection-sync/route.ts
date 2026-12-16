import {env} from "cloudflare:workers";
import type {Film} from "@/lib/diary";
export async function POST(request:Request){
  const bytes=await request.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  if(hash!=="62d0550829018276d4d7e264592fccb173479aeb1e0ba8e197fc7435fea20d2b")return new Response(null,{status:403});
  const {films}=JSON.parse(new TextDecoder().decode(bytes)) as {films:Film[]};
  const db=env.DB!;
  const ids=films.map(m=>m.tmdbId);
  const check=db.prepare("SELECT tmdb_id,shelf,rating IS NOT NULL AS rated,watched_on IS NOT NULL AS dated FROM diary WHERE tmdb_id IN (?,?,?,?,?,?,-4,-5)").bind(...ids);
  const guard="NOT EXISTS (SELECT 1 FROM archive_imports WHERE id='collection-sync-v1')";
  const result=await db.batch([check,
    ...films.slice(4).map((m,i)=>db.prepare(`UPDATE diary SET tmdb_id=?,film=?,shelf='watched'
      WHERE tmdb_id=? AND json_extract(film,'$.originalTitle')='待补充片名' AND json_extract(film,'$.title') LIKE '复仇者联盟%' AND NOT EXISTS(SELECT 1 FROM diary WHERE tmdb_id=?) AND ${guard}`)
      .bind(m.tmdbId,JSON.stringify(m),-4-i,m.tmdbId)),
    ...films.map((m,i)=>db.prepare(`INSERT OR IGNORE INTO diary (tmdb_id,film,shelf,updated_at) SELECT ?,?,?,? WHERE ${guard}`).bind(m.tmdbId,JSON.stringify(m),"watched",new Date().toISOString())),
    db.prepare(`UPDATE diary SET shelf='watched' WHERE tmdb_id IN (?,?,?,?,?,?) AND ${guard}`).bind(...ids),
    db.prepare("INSERT OR IGNORE INTO archive_imports(id) VALUES ('collection-sync-v1')"),check,
    db.prepare("SELECT shelf,count(*) total FROM diary GROUP BY shelf")]);
  return Response.json({before:result[0].results,after:result.at(-2)?.results,counts:result.at(-1)?.results});
}
