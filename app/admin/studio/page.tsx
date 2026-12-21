import {requireOwner} from "@/lib/admin-auth";
import {nodes,studio} from "@/lib/studio";
import {Editor} from "@/components/admin/studio";
export const dynamic="force-dynamic";
export default async function Page(){
  await requireOwner("/admin/studio");
  const data=await studio();
  return <Editor initial={data} films={await nodes(data)}/>;
}
