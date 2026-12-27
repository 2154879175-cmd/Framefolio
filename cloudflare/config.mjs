import fs from "node:fs";
// Workers Builds can use the existing production binding without dashboard variables.
const id=process.env.D1_DATABASE_ID ?? "51310edf-d5b9-4a31-8699-89b8850705b2";
if(!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id||""))throw Error("D1_DATABASE_ID required");
const dir="dist/server/";
const built=JSON.parse(fs.readFileSync(dir+"wrangler.json"));
fs.copyFileSync("cloudflare/entry.mjs",dir+"entry.mjs");
fs.writeFileSync(dir+"cloudflare.json",JSON.stringify({
  name:"framefolio",main:"entry.mjs",workers_dev:true,preview_urls:false,
  compatibility_date:built.compatibility_date,compatibility_flags:["nodejs_compat"],
  no_bundle:true,rules:built.rules,assets:{directory:"../client",binding:"ASSETS"},
  d1_databases:[{binding:"DB",database_name:"framefolio",database_id:id,migrations_dir:"../../drizzle"}]
},null,2));
