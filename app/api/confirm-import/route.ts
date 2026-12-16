import {env} from "cloudflare:workers";
export async function POST(request:Request){
  const bytes=await request.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  if(hash!=="043f24502748d328b2e9862019a44896384d582a96c947d61c10be1fd43c9543")return new Response(null,{status:403});
  const db=env.DB!;
  const [before,update,,after]=await db.batch([
    db.prepare("SELECT shelf,count(*) AS total,count(rating) AS rated,count(watched_on) AS dated FROM diary GROUP BY shelf"),
    db.prepare("UPDATE diary SET shelf='watched' WHERE shelf='pending' AND NOT EXISTS (SELECT 1 FROM archive_imports WHERE id='diary-confirm-once')"),
    db.prepare("INSERT OR IGNORE INTO archive_imports(id) VALUES ('diary-confirm-once')"),
    db.prepare("SELECT shelf,count(*) AS total,count(rating) AS rated,count(watched_on) AS dated FROM diary GROUP BY shelf")
  ]);
  return Response.json({before:before.results,changed:update.meta.changes,after:after.results});
}
