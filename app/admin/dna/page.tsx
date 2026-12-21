import {requireOwner} from "@/lib/admin-auth";
import {CinemaDNA} from "@/components/admin/cinema-dna";

export const dynamic="force-dynamic";
export const metadata={title:"观影偏好 / Cinema DNA",robots:{index:false}};

export default async function Page(){
  await requireOwner("/admin/dna");
  return <main className="dna editor-ui mx-auto max-w-6xl px-5 py-10">
    <a href="/admin/diary">返回观影片单 / Film diary</a>
    <header className="my-9">
      <p className="journal-eyebrow">仅自己可见 / Private</p>
      <h1 className="my-4 text-4xl sm:text-6xl">观影偏好 / <i>Cinema DNA</i></h1>
      <p>仅统计已看影片，均分仅计个人评分。 / Watched films only. Averages exclude unrated films.</p>
    </header>
    <CinemaDNA/>
  </main>;
}

