import {requireOwner} from "@/lib/admin-auth";
import {Diary} from "@/components/admin/diary";
export const dynamic="force-dynamic";
export const metadata={title:"观影片单 / Diary",robots:{index:false}};
export default async function Page(){
  await requireOwner("/admin/diary");
  return <main className="editor-ui mx-auto max-w-6xl px-5 py-10">
    <a href="/admin">← 返回管理后台 / Admin</a>
    <p className="journal-eyebrow mt-10">Framefolio · 仅自己可见 / Private</p>
    <h1 className="mt-3 text-4xl">观影片单 / Film diary</h1>
    <a className="my-5 inline-block border-b py-2 text-lg" href="/admin/dna">观影偏好 / Cinema DNA</a>　<a href="/admin/tonight">今晚看什么 / Tonight’s Film</a>　<a href="/admin/studio">专题策展 / Studio</a>
      <Diary/>
  </main>;
}
