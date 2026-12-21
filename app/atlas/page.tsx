import {nodes,studio} from "@/lib/studio";
import {Atlas} from "@/components/atlas";
import {SiteHeader} from "@/components/site-header";
export const dynamic="force-dynamic";
export default async function Page(){
  return <><SiteHeader/><main className="folio"><h1>电影关系图 / Film Atlas</h1><Atlas films={await nodes(await studio())}/></main></>
}
