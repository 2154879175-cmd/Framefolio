import {getPublishedMovie} from "@/lib/movies";
import {getTmdbFilmImages} from "@/lib/tmdb";

export async function GET(_:Request,{params}:{params:Promise<{slug:string}>}){
  const movie=await getPublishedMovie((await params).slug);
  if(!movie)return Response.json([],{status:404});
  try{
    const frames=await getTmdbFilmImages(movie.tmdbId);
    return Response.json(frames,{headers:{"Cache-Control":"public, max-age=86400"}});
  }catch{return Response.json([],{status:503})}
}
