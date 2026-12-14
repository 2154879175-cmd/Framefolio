import {requireOwner} from "@/lib/admin-auth";
import {getAdminMovie} from "@/lib/movies";
import {FilmArticle} from "@/components/film-article";
import {notFound} from "next/navigation";
export const dynamic="force-dynamic";
export const metadata={robots:{index:false,follow:false}};
export default async function Preview({params}:{params:Promise<{id:string}>}){
  await requireOwner("/admin");
  const movie=await getAdminMovie(Number((await params).id));
  if(!movie) notFound();
  return <FilmArticle movie={{...movie,...movie.draft}}/>;
}
