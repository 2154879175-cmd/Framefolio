import {privateStorage} from "@/lib/private-storage";
import {getOwnerApiAccess} from "@/lib/admin-auth";
import {networkCredits} from "@/lib/tmdb";
import {key,nodes,studio} from "@/lib/studio";
import type {Studio} from "@/lib/discovery";
export async function POST(req:Request){
  const access=await getOwnerApiAccess();
  if(!access.ok)return new Response(null,{status:access.status});
  if(req.headers.get("origin")!==new URL(req.url).origin||req.headers.get("content-type")!=="application/json")return new Response(null,{status:403});
  const body=await req.json() as Studio & {lookup?:number};
  const films=await nodes(await studio());
  if(body.lookup&&films.some(f=>f.id===body.lookup))return Response.json(await networkCredits(body.lookup));
  const strings=(v:string[])=>Array.isArray(v)&&v.every(x=>typeof x==="string");
  if(!Array.isArray(body.issues)||!body.credits||JSON.stringify(body).length>500000||
    !body.issues.every(i=>i&&strings([i.number,i.title,i.intro,i.end,i.color])&&/^#[a-f0-9]{6}$/i.test(i.color)&&typeof i.published==="boolean"&&
      Array.isArray(i.items)&&i.items.every(item=>Number.isSafeInteger(item.id)&&typeof item.note==="string")&&
      (!i.published||i.title.trim()&&i.items.length&&i.items.every(item=>films.some(f=>f.id===item.id))))||
    !Object.entries(body.credits).every(([id,c])=>/^\d+$/.test(id)&&strings(c.writers)&&strings(c.themes)&&typeof c.series==="string"&&Object.keys(c).every(k=>["writers","themes","series"].includes(k))))
    return new Response(null,{status:400});
  await privateStorage().put(key,JSON.stringify({issues:body.issues,credits:body.credits}));
  return new Response(null,{status:204});
}
