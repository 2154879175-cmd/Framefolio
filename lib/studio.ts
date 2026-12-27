import {privateStorage} from "@/lib/private-storage";
import {env} from "cloudflare:workers";
import {cached} from "./media";
import {seeds,type Studio,type NodeFilm} from "./discovery";
import frames from "@/data/archive/stills.json";
export const key="private/film-studio.json";
export async function studio():Promise<Studio>{
  const file=await privateStorage().get(key);
  return file?file.json<Studio>():{issues:seeds(),credits:{}};
}
export async function nodes(data:Studio){
  const rows=await env.DB!.prepare(`SELECT tmdb_id id,title,slug,substr(release_date,1,4) year,director,cast_json actors,stills_json images,
    (SELECT json_group_array(name) FROM movie_genres WHERE movie_id=m.id) genres FROM movies m WHERE status='published' ORDER BY release_date,title`).all<{id:number;title:string;slug:string;year:string;director:string;actors:string;images:string;genres:string}>();
  return rows.results.map(({actors,images,genres,...f}):NodeFilm=>({
    ...f,year:f.year||"",cast:JSON.parse(actors),genres:JSON.parse(genres),
    image:cached(JSON.parse(images||"[]")[0]||(frames as Record<string,{path:string}[]>)[f.id]?.[0]?.path||"/empty-cinema.png"),
    ...(data.credits[f.id]??{writers:[],series:"",themes:[]})
  }));
}

