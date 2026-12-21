import {requireOwner} from "@/lib/admin-auth";
import {Tonight} from "@/components/admin/tonight";
export const dynamic="force-dynamic";
export default async function Page(){
  await requireOwner("/admin/tonight");
  return <main className="folio"><a href="/admin/diary">观影片单 / Diary</a><h1>今晚看什么 / Tonight’s Film</h1><Tonight/></main>;
}
