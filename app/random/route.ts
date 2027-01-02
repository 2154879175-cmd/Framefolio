import {surprise} from "@/lib/movies";
export const dynamic="force-dynamic";
export async function GET(){
  const film=await surprise();
  return new Response(null,{status:302,headers:{Location:film?"/movie/"+film.slug:"/#film-archive","Cache-Control":"no-store"}});
}
