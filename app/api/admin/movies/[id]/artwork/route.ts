import {getOwnerApiAccess} from "@/lib/admin-auth";
import {artwork} from "@/lib/tmdb";
import {getAdminMovie} from "@/lib/movies";
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){
  const access=await getOwnerApiAccess();
  if(!access.ok)return new Response(null,{status:access.status});
  const movie=await getAdminMovie(Number((await params).id));
  if(!movie)return new Response(null,{status:404});
  try{return Response.json(await artwork(movie.tmdbId))}catch{return new Response(null,{status:503})}
}
