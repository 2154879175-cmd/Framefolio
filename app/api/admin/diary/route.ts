import {env} from "cloudflare:workers";
import {getOwnerApiAccess} from "@/lib/admin-auth";
import {getTmdbMovieSnapshot} from "@/lib/tmdb";
import {validEntry,validFilm,type Entry,type Film} from "@/lib/diary";

const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(){
  const access=await getOwnerApiAccess();
  if(!access.ok)return reply({},access.status);
  const list=await env.DB!.prepare("SELECT film,shelf,rating,watched_on AS watchedOn FROM diary ORDER BY coalesce(watched_on, '') DESC,updated_at DESC,tmdb_id").all<Entry & {film:string}>();
  return reply(list.results.map(({film,...rest})=>({...JSON.parse(film),...rest})));
}
export async function POST(req:Request){
  const access=await getOwnerApiAccess();
  if(!access.ok)return reply({},access.status);
  if(req.headers.get("content-type")!=="application/json")return reply({},415);
  const body=await req.json().catch(()=>null) as (Entry & {action:string;films:Film[]})|null;
  if(!body)return reply({},400);
  const db=env.DB!;
  const {action,tmdbId,shelf,rating,watchedOn}=body;
  const now=new Date().toISOString();
  if(action==="import"||action==="add"){
    if(shelf!=="planned"&&shelf!=="watched")return reply({},400);
    let films=body.films;
    if(action==="add"){
      if(!Number.isSafeInteger(tmdbId)||tmdbId<1)return reply({},400);
      try {
        const m=await getTmdbMovieSnapshot(tmdbId);
        films=[{...m,countries:m.countryCodes,genres:m.genres.map(g=>g.name)}];
      }catch{return reply({error:"TMDB 暂不可用，请重试 / Retry later"},502)}
    }
    if(!Array.isArray(films)||!films.length||films.length>600||!films.every(validFilm))return reply({error:"片单格式无效 / Invalid list"},400);
    const rows=films.map(({tmdbId,title,originalTitle,releaseDate,posterPath,director,cast,genres,runtime,countries})=>
      [tmdbId,JSON.stringify({tmdbId,title,originalTitle,releaseDate,posterPath,director,cast,genres,runtime,countries})]);
    const result=await db.prepare(`INSERT OR IGNORE INTO diary (tmdb_id,film,shelf,updated_at)
      SELECT json_extract(value,'$[0]'), json_extract(value,'$[1]'), ?, ? FROM json_each(?)`)
      .bind(shelf,now,JSON.stringify(rows)).run();
    return reply({added:result.meta.changes});
  }
  if(!Number.isSafeInteger(tmdbId))return reply({},400);
  if(action==="watched"&&shelf==="watched"&&watchedOn&&validEntry(body)){
    const result=await db.prepare("UPDATE diary SET shelf='watched',watched_on=?,updated_at=? WHERE tmdb_id=? AND shelf='planned'").bind(watchedOn,now,tmdbId).run();
    return reply({},result.meta.changes?200:409);
  }
  if(action==="countries"){
    const row=await db.prepare("SELECT film FROM diary WHERE tmdb_id=?").bind(tmdbId).first<{film:string}>();
    if(!row)return reply({},404);
    try{
      const countries=(await getTmdbMovieSnapshot(tmdbId)).countryCodes??[];
      await db.prepare("UPDATE diary SET film=json_set(film,'$.countries',json(?)) WHERE tmdb_id=? AND film=?").bind(JSON.stringify(countries),tmdbId,row.film).run();
      return reply({countries});
    }catch{return reply({},502)}
  }
  if(action==="remove"){
    await db.prepare("DELETE FROM diary WHERE tmdb_id=?").bind(tmdbId).run();
    return reply({ok:true});
  }
  if(action!=="edit"||!validEntry(body))return reply({error:"请检查评分或日期 / Check rating or date"},400);
  const r=await db.prepare("UPDATE diary SET shelf=?,rating=?,watched_on=?,updated_at=? WHERE tmdb_id=?")
    .bind(shelf,rating,watchedOn,now,tmdbId).run();
  return reply({},r.meta.changes?200:404);
}
