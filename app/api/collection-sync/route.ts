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
  const guard="NOT EXISTS (SELECT 1 FROM archive_imports WHERE id='collection-sync-v2')";
  const result=await db.batch([check,
    db.prepare(`UPDATE diary SET shelf='watched' WHERE tmdb_id IN (?,?,?,?,?,?) AND ${guard}`).bind(...ids),
    db.prepare("INSERT OR IGNORE INTO archive_imports(id) VALUES ('collection-sync-v2')"),check,
    db.prepare("SELECT shelf,count(*) total FROM diary GROUP BY shelf")]);
  return Response.json({before:result[0].results,after:result.at(-2)?.results,counts:result.at(-1)?.results});
}
