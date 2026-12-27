import {privateStorage} from "@/lib/private-storage";
import {env} from "cloudflare:workers";
import {cached} from "./media";
import {coverInfo} from "./tmdb";
import frames from "@/data/archive/stills.json";

const key="private/home-covers.json";
type Pin={id:number;title?:string;director?:string;image?:string};
const local:Record<number,string>={
  157336:"Christopher Nolan",122917:"Peter Jackson",1949:"David Fincher",
  489999:"Aneesh Chaganty",411088:"Oriol Paulo",1339713:"Curry Barker"
};
export async function pins(){
  const file=await privateStorage()?.get(key);
  return file?file.json<Pin[]>():[];
}
export async function savePins(ids:number[]){

  const data=await Promise.all(ids.map(async id=>{
    const film=await env.DB!.prepare("SELECT tmdb_id FROM movies WHERE id=? AND status='published'").bind(id).first<{tmdb_id:number}>();
    if(!film)return null;
    return {id,...await coverInfo(film.tmdb_id).catch(()=>({}))};
  }));
  if(data.includes(null))return false;
  await privateStorage().put(key,JSON.stringify(data));
  return true;
}
export async function covers(){
  const selected=await pins().catch(()=>[]);
  const order=selected.map(p=>p.id);
  const rows=await env.DB!.prepare(`SELECT id,tmdb_id,slug,original_title,director,release_date,stills_json
    FROM movies WHERE status='published' ORDER BY CASE id WHEN ? THEN 0 WHEN ? THEN 1 WHEN ? THEN 2 WHEN ? THEN 3 ELSE 4 END,updated_at DESC,id DESC LIMIT 24`)
    .bind(...[0,1,2,3].map(i=>order[i]??-1)).all<{id:number;tmdb_id:number;slug:string;original_title:string;director:string;release_date:string;stills_json:string}>();
  return rows.results.flatMap(row=>{
    const pin=selected.find(p=>p.id===row.id);
    const id=row.tmdb_id;
    const saved=(frames as Record<string,{path:string}[]>)[id]?.[0]?.path;
    const image=local[id]?"/film-stills/"+id+"-1.jpg":pin?.image||JSON.parse(row.stills_json||"[]")?.[0]||saved;
    if(typeof image!=="string"||!/^((https:\/\/image\.tmdb\.org\/t\/p\/w780\/)|\/film-stills\/)[\w.-]+$/.test(image))return [];
    return [{image:cached(image),slug:row.slug,title:pin?.title||row.original_title,
      director:pin?.director||local[id]||row.director,year:row.release_date?.slice(0,4)}];
  }).slice(0,4);
}
