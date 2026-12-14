import {env} from "cloudflare:workers";

export async function GET(request: Request) {
  const file=new URL(request.url).searchParams.get("file") || "";
  if(!/^w(342|500|780)\/[\w-]{1,90}\.(jpg|webp|png)$/.test(file)) return new Response(null,{status:404});
  const key="images/"+file;
  const source="https://image.tmdb.org/t/p/"+file;
  const headers={"Content-Type":file.endsWith(".jpg")?"image/jpeg":"image/"+file.split(".").pop(),"Cache-Control":"public,max-age=604800,immutable","X-Content-Type-Options":"nosniff"};
  try {
    const hit=await env.BUCKET?.get(key);
    if(hit) return new Response(hit.body,{headers});
    const response=await fetch(source,{signal:AbortSignal.timeout(6000),redirect:"error"});
    if(!response.ok || !response.headers.get("Content-Type")?.startsWith("image/")) return Response.redirect(source,302);
    const bytes=await response.arrayBuffer();
    if(bytes.byteLength<5000000) await env.BUCKET?.put(key,bytes).catch(()=>null);
    return new Response(bytes,{headers});
  } catch {return Response.redirect(source,302);}
}
