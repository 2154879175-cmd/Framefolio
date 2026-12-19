import {getOwnerApiAccess} from "@/lib/admin-auth";
import {savePins} from "@/lib/covers";

export async function POST(req:Request){
  const access=await getOwnerApiAccess();
  if(!access.ok)return new Response(null,{status:access.status});
  if(req.headers.get("origin")!==new URL(req.url).origin || !req.headers.get("content-type")?.startsWith("application/json"))return new Response(null,{status:403});
  const ids=await req.json().catch(()=>null);
  if(!Array.isArray(ids)||ids.length>4||new Set(ids).size!==ids.length||!ids.every(id=>Number.isSafeInteger(id)&&id>0))return new Response(null,{status:400});
  return new Response(null,{status:await savePins(ids)?204:409});
}
