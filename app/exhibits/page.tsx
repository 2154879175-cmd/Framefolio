import {nodes,studio} from "@/lib/studio";
import {visible} from "@/lib/discovery";
import {SiteHeader} from "@/components/site-header";
export const dynamic="force-dynamic";
export default async function Page(){
  const data=await studio(),films=await nodes(data);
  const issues=visible(data.issues,films);
  return <><SiteHeader/><main className="folio"><h1>专题展览 / Exhibits</h1>
    {!issues.length&&<p>首期策划中 / First exhibition in preparation</p>}
    {issues.map((issue,i)=><article key={i} className="issue" style={{borderColor:issue.color}}>
      <header style={{backgroundColor:issue.color,backgroundImage:"linear-gradient(90deg,#15121cde,#15121c44),url("+films.find(f=>f.id===issue.items[0].id)!.image+")"}}>
        <p>第 {issue.number} 期 / Issue {issue.number}</p><h2>{issue.title}</h2></header>
      <p>{issue.intro}</p>{issue.items.map(({id,note})=>{
        const film=films.find(f=>f.id===id)!;
        return <section key={id}><img src={film.image} loading="lazy" alt={film.title}/><a href={"/movie/"+film.slug}>{film.title} · {film.year}</a><p>{note}</p></section>
      })}<footer>{issue.end}</footer></article>)}</main></>
}
