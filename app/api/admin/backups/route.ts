import {privateStorage} from "@/lib/private-storage";
import {env} from "cloudflare:workers";
import {getOwnerApiAccess} from "@/lib/admin-auth";

const prefix="private/archive/";
const headers={"Cache-Control":"private, no-store"};
const valid=(name:string)=>/^private\/archive\/\d{13}-[\da-f-]{36}\.json$/.test(name);

export async function GET(req:Request){
  const access=await getOwnerApiAccess();
  if(!access.ok)return new Response(null,{status:access.status});
  const bucket=privateStorage();
  if(!bucket)return new Response(null,{status:503});
  const key=new URL(req.url).searchParams.get("key");
  if(!key){
    const {objects}=await bucket.list({prefix});
    return Response.json(objects.map(o=>({key:o.key,time:o.uploaded})).reverse(),{headers});
  }
  const item=valid(key)&&await bucket.get(key);
  if(!item)return new Response(null,{status:404});
  return new Response(item.body,{headers:{...headers,"Content-Type":"application/json","Content-Disposition":"attachment; filename=framefolio-backup-"+key.slice(prefix.length)}});
}

export async function POST(req:Request){
  const access=await getOwnerApiAccess();
  if(!access.ok)return new Response(null,{status:access.status});
  const db=env.DB,bucket=privateStorage();
  if(!bucket||!db)return new Response(null,{status:503});
  if(req.headers.get("Content-Type")!=="application/json")return new Response(null,{status:415});
  const {restore}=await req.json() as {restore?:string};
  const [movies,genres,diary]=await db.batch([db.prepare("SELECT * FROM movies"),db.prepare("SELECT * FROM movie_genres"),db.prepare("SELECT * FROM diary")]);
  const key=prefix+Date.now()+"-"+crypto.randomUUID()+".json";
  await bucket.put(key,JSON.stringify({version:1,diary:diary.results,movies:movies.results,genres:genres.results}));
  if(restore){
    const saved=valid(restore)&&await bucket.get(restore);
    if(!saved)return new Response(null,{status:404});
    type Row=Record<string,string|number|null>;
    const data=await saved.json<{version:number;movies:Row[];diary?:Row[];genres:Row[]}>();
    if(data.version!==1 || (!data.movies.length && !data.diary?.length))return new Response(null,{status:422});
    const insert=(table:string,row:Row)=>{
      const fields=Object.keys(row);
      if(!fields.every(field=>/^[a-z_]+$/.test(field)))throw Error("Invalid fields");
      return db.prepare("INSERT INTO "+table+" ("+fields.join(",")+") VALUES ("+fields.map(()=>"?").join(",")+")").bind(...Object.values(row));
    };
    // Only restore server-created snapshots. One atomic batch, with a fresh edit token.
    await db.batch([db.prepare("DELETE FROM movie_genres"),db.prepare("DELETE FROM movies"),
      ...data.movies.map(row=>insert("movies",{...row,revision:Date.now()})),
      ...data.genres.map(row=>insert("movie_genres",row)),
      ...(data.diary?[db.prepare("DELETE FROM diary"),db.prepare("INSERT INTO diary (tmdb_id,film,shelf,rating,watched_on,updated_at) SELECT json_extract(value,'$.tmdb_id'),json_extract(value,'$.film'),json_extract(value,'$.shelf'),json_extract(value,'$.rating'),json_extract(value,'$.watched_on'),json_extract(value,'$.updated_at') FROM json_each(?)").bind(JSON.stringify(data.diary))]:[])]);
  }
  return Response.json({key},{headers});
}
