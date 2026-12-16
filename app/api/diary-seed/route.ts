import {env} from "cloudflare:workers";
import type {Film} from "@/lib/diary";

export async function POST(request:Request){
  const bytes=await request.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),x=>x.toString(16).padStart(2,"0")).join("");
  if(hash!=="ec6f7b7b4b25b54fa705e99911ca53bc4659ab2aba2c4c6419d355ae5f2495d9")return new Response(null,{status:403});
  const {sure,pending}=JSON.parse(new TextDecoder().decode(bytes)) as {sure:Film[];pending:Film[]};
  const rows=[...sure.map(m=>[m.tmdbId,JSON.stringify(m),"watched"]),...pending.map(m=>[m.tmdbId,JSON.stringify(m),"pending"])];
  const db=env.DB!;
  await db.batch([
    db.prepare(`INSERT OR IGNORE INTO diary (tmdb_id,film,shelf,updated_at)
      SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]'),?
      FROM json_each(?) WHERE NOT EXISTS (SELECT 1 FROM archive_imports WHERE id='diary-init')`)
      .bind(new Date().toISOString(),JSON.stringify(rows)),
    db.prepare("INSERT OR IGNORE INTO archive_imports(id) VALUES ('diary-init')")
  ]);
  return Response.json((await db.prepare("SELECT shelf,count(*) AS total,count(rating) AS rated,count(watched_on) AS dated FROM diary GROUP BY shelf").all()).results);
}
