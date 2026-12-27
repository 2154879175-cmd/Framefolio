import app from "./index.js";
import { timingSafeEqual, createHash } from "node:crypto";

const digest = value => createHash("sha256").update(value).digest();
const cookie = "__Host-framefolio";
const privateHeaders = {"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"};
function redirect(path, token=""){
  return new Response(null,{status:303,headers:{...privateHeaders,Location:path,
    "Set-Cookie":cookie+"="+token+"; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age="+(token?43200:0)}});
}
function login(failed=false){
  return new Response(`<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Framefolio · 站主登录</title><style>body{margin:12vh auto;padding:2rem;max-width:28rem;background:#f7f5ef;color:#392d42;font:18px Georgia,KaiTi,serif}input,button{box-sizing:border-box;width:100%;padding:1rem;border-radius:12px;margin:1rem 0;font:inherit}button{color:white;background:#44324b;cursor:pointer}a{color:inherit}</style>
    <a href="/">Framefolio</a><h1>站主登录 / Sign in</h1>
    <form method="post"><label>管理口令 / Owner key<input name="key" type="password" autocomplete="current-password" required></label>
    ${failed?"登录失败 / Invalid key":""}<button>进入后台 / Continue</button></form></html>`,
    {status:failed?401:200,headers:{...privateHeaders,"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'"}});
}
export default {
  async fetch(req,env,ctx){
    const url=new URL(req.url);
    const path=url.pathname;
    const now=Date.now();
    const headers=new Headers(req.headers);
    for(const name of [...headers.keys()]){
      if(name.startsWith("oai-")||name.startsWith("x-middleware-"))headers.delete(name);
    }
    if(!["GET","HEAD","OPTIONS"].includes(req.method)&&req.headers.get("Origin")!==url.origin)
      return new Response(null,{status:403});
    const token=req.headers.get("Cookie")?.match(/(?:^|;\s*)__Host-framefolio=([a-f0-9-]{36})(?:;|$)/)?.[1];
    const ready=env.OWNER_KEY?.length>=32&&env.OWNER_EMAIL;
    if(path==="/signin-with-chatgpt"){
      if(!ready)return new Response("Admin unavailable",{status:503});
      if(req.method!=="POST")return login();
      const key=(await req.formData()).get("key");
      if(typeof key!=="string"||!timingSafeEqual(digest(key),digest(env.OWNER_KEY)))return login(true);
      const session=crypto.randomUUID();
      await env.DB.batch([env.DB.prepare("DELETE FROM owner_sessions WHERE expires<=?").bind(now),
        env.DB.prepare("INSERT INTO owner_sessions VALUES(?,?)").bind(digest(session+env.OWNER_KEY).toString("hex"),now+43200000)]);
      return redirect("/admin",session);
    }
    if(path==="/signout-with-chatgpt"){
      if(token&&ready)await env.DB.prepare("DELETE FROM owner_sessions WHERE id=?").bind(digest(token+env.OWNER_KEY).toString("hex")).run();
      return redirect("/");
    }
    const owner=ready&&token&&await env.DB.prepare("SELECT 1 FROM owner_sessions WHERE id=? AND expires>?").bind(digest(token+env.OWNER_KEY).toString("hex"),now).first();
    if(owner){
      headers.set("oai-authenticated-user-id","owner");
      headers.set("oai-authenticated-user-email",env.OWNER_EMAIL);
    }
    headers.delete("cookie");
    const result=await app.fetch(new Request(req,{headers}),env,ctx);
    if(!owner&&!/^\/(api\/)?admin/.test(path))return result;
    const response=new Response(result.body,result);
    response.headers.set("Cache-Control","private, no-store");
    response.headers.set("X-Frame-Options","DENY");
    return response;
  }
};
