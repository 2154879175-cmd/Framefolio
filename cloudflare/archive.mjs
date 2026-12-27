// Read a private Sites backup locally. No network calls or record contents in logs.
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from "node:fs";
import {DatabaseSync} from "node:sqlite";
import assert from "node:assert/strict";

const tables={movies:"movies",movie_genres:"genres",diary:"diary"};
const order={movies:"id",movie_genres:"movie_id,tmdb_genre_id",diary:"tmdb_id"};
const marker="initial-archive-2026-10-02";
function schema(){
  const db=new DatabaseSync(":memory:");
  for(const name of readdirSync("drizzle").filter(n=>n.endsWith(".sql")).sort())
    db.exec(readFileSync("drizzle/"+name,"utf8"));
  return db;
}
function literal(value){
  if(value===null)return "NULL";
  if(typeof value==="number"&&Number.isFinite(value))return String(value);
  if(typeof value!=="string"||value.includes("\0"))throw Error("Invalid field");
  return "CAST(X'"+Buffer.from(value).toString("hex")+"' AS TEXT)";
}
export function prepare(data){
  if(data.version!==1||!Object.values(tables).every(k=>Array.isArray(data[k]))||!data.movies.length||!data.diary.length)
    throw Error("Expected a complete private backup with both movies and diary");
  const db=schema();
  const statements=[
    "CREATE TABLE framefolio_import_guard (id INTEGER PRIMARY KEY CHECK(id=1));",
    "INSERT INTO framefolio_import_guard SELECT 1+(SELECT count(*) FROM movies)+(SELECT count(*) FROM diary)+(SELECT count(*) FROM archive_imports);"
  ];
  for(const [table,key] of Object.entries(tables)){
    const fields=db.prepare("PRAGMA table_info("+table+")").all().map(c=>c.name);
    for(const record of data[key]){
      if(Object.keys(record).length!==fields.length||!fields.every(f=>Object.hasOwn(record,f)))throw Error("Unexpected schema in "+table);
      const sql="INSERT INTO "+table+" ("+fields.join(",")+") VALUES ("+fields.map(f=>literal(record[f])).join(",")+");";
      if(Buffer.byteLength(sql)>99000)throw Error("Large row exceeds D1 statement budget in "+table);
      statements.push(sql);
    }
  }
  statements.push("INSERT INTO archive_imports VALUES ('"+marker+"');");
  const sql=statements.join("\n");
  db.exec(sql);
  verify(db,data);
  db.close();
  return sql;
}
export function verify(db,data){
  assert.equal(db.prepare("PRAGMA foreign_key_check").all().length,0);
  assert.ok(db.prepare("SELECT 1 FROM archive_imports WHERE id=?").get(marker));
  for(const [table,key] of Object.entries(tables)){
    const rows=db.prepare("SELECT * FROM "+table+" ORDER BY "+order[table]).all();
    const normalize=r=>JSON.stringify(r,Object.keys(r).sort());
    const originals=new Set(data[key].map(normalize));
    if(rows.length!==data[key].length||rows.some(r=>!originals.has(normalize(r))))throw Error("Record mismatch in "+table);
  }
}
if(process.argv[1]?.endsWith("archive.mjs")){
  try{
    const data=JSON.parse(readFileSync(process.argv[2],"utf8").replace(/^\uFEFF/,""));
    const sql=prepare(data);
    if(process.argv[3]){
      const db=schema();
      db.exec("BEGIN; PRAGMA defer_foreign_keys=ON;"+readFileSync(process.argv[3],"utf8")+";COMMIT;");
      verify(db,data);
      db.close();
    }else{
      mkdirSync("private-migration",{recursive:true});
      writeFileSync("private-migration/import.sql",sql,{flag:"wx",mode:0o600});
    }
    console.log("Verified",data.movies.length,"films,",data.genres.length,"genre links,",data.diary.length,"diary records");
  }catch{console.error("Backup validation failed or destination exists. This verifier only reads local files.");process.exitCode=1}
}
