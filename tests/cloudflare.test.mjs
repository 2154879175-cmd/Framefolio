import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readdirSync,readFileSync} from "node:fs";
import {prepare,verify} from "../cloudflare/archive.mjs";
test("migration preserves full private rows and refuses a populated target",()=>{
  const db=new DatabaseSync(":memory:");
  for(const name of readdirSync("drizzle").filter(n=>n.endsWith(".sql")).sort())db.exec(readFileSync("drizzle/"+name,"utf8"));
  db.exec("INSERT INTO movies(tmdb_id,slug,title,original_title,created_at,updated_at) VALUES(3,'film','电影','Film','t','t')");
  const film=db.prepare("SELECT * FROM movies").get();
  const data={version:1,movies:[{...film,rating:8.7,long_review:"长评\n'quotes';",draft_json:'{"draft":true}'}],genres:[{movie_id:1,tmdb_genre_id:2,name:"剧情"}],
    diary:[{tmdb_id:3,film:'{"title":"电影"}',shelf:"watched",rating:null,watched_on:null,updated_at:"now"}]};
  assert.throws(()=>prepare({...data,diary:undefined}));
  const sql=prepare(data);
  db.exec("BEGIN");
  assert.throws(()=>db.exec(sql));
  db.exec("ROLLBACK; DELETE FROM movies;");
  db.exec(sql);verify(db,data);
  assert.throws(()=>db.exec(sql));
  db.close();
});
