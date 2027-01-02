import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { SourceTextModule, SyntheticModule } from 'node:vm';
import { DatabaseSync } from 'node:sqlite';

async function fixture() {
  const database = new DatabaseSync(':memory:');
  database.exec(readFileSync('drizzle/0000_productive_vivisector.sql', 'utf8'));
  database.exec(readFileSync('drizzle/0001_lively_magdalene.sql', 'utf8'));
  database.exec(readFileSync('drizzle/0003_empty_stick.sql', 'utf8'));
  database.exec(readFileSync('drizzle/0005_studio.sql','utf8'));
  database.exec(readFileSync('drizzle/0006_diary.sql','utf8'));
  let imageResult = ['https://image.tmdb.org/t/p/w780/new.jpg'];
  let imageCalls = 0;
  const db = { prepare(sql) {
    let values = [];
    return { bind(...args) { values = args; return this; },
      async first() { return database.prepare(sql).get(...values) ?? null; },
      async all() { return { results: database.prepare(sql).all(...values) }; },
      async run() { const result = database.prepare(sql).run(...values); return { meta: { changes: Number(result.changes) } }; },
    };
  }, async batch(statements) { return Promise.all(statements.map(statement => statement.run())); } };
  const dependencies = {
    'cloudflare:workers': new SyntheticModule(['env'], function () { this.setExport('env', { DB: db }); }),
    '@/lib/tmdb': new SyntheticModule(['getTmdbFilmImages'], function () {
      this.setExport('getTmdbFilmImages', async () => { imageCalls++; if (imageResult instanceof Error) throw imageResult; return imageResult; });
    }),
  };
  const module = new SourceTextModule(stripTypeScriptTypes(readFileSync('lib/movies.ts', 'utf8')));
  await module.link(name => dependencies[name]);
  await module.evaluate();
  return { db, database, api: module.namespace, failImages() { imageResult = new Error('TMDB unavailable'); }, imageCalls: () => imageCalls };
}
const snapshot = (stills = []) => ({ tmdbId: 99999, slug: 'test-film', title: '测试电影', originalTitle: 'Test film', releaseDate: '2020-01-01', countries: [], runtime: 90, overview: '', posterPath: null, director: '', cast: [], genres: [], stills });
const review = { rating: 8.5, watchedOn: null, shortReview: 'Keep this review.', longReview: '', containsSpoilers: false, status: 'published' };

test('new and duplicate imports preserve image snapshots and existing notes', async () => {
  const f = await fixture();
  try {
    const created = await f.api.createMovieFromSnapshot(snapshot(['first.jpg']));
    await f.api.updateMovie(created.id, review);
    const duplicate = await f.api.createMovieFromSnapshot(snapshot(['replacement.jpg']));
    assert.equal(duplicate.id, created.id);
    assert.equal(duplicate.duplicate, true);
    const film = await f.api.getAdminMovie(created.id);
    assert.deepEqual(film.stills, ['first.jpg']);
    assert.equal(film.shortReview, review.shortReview);
    assert.equal(f.imageCalls(), 0);
  } finally { f.database.close(); }
});
test('publication fills missing frames and does not fetch again after saving them', async () => {
  const f = await fixture();
  try {
    const { id } = await f.api.createMovieFromSnapshot(snapshot());
    await f.api.updateMovie(id, review);
    assert.equal((await f.api.getAdminMovie(id)).stills.length, 1);
    await f.api.updateMovie(id, review);
    assert.equal(f.imageCalls(), 1);
  } finally { f.database.close(); }
});
test('image service failure preserves published review and permits a later retry', async () => {
  const f = await fixture();
  try {
    const { id } = await f.api.createMovieFromSnapshot(snapshot());
    f.failImages();
    assert.equal(await f.api.updateMovie(id, review), true);
    assert.equal((await f.api.getPublishedMovie('test-film')).shortReview, review.shortReview);
    assert.deepEqual((await f.api.getAdminMovie(id)).stills, []);
    await f.api.updateMovie(id, review);
    assert.equal(f.imageCalls(), 2);
  } finally { f.database.close(); }
});

test('studio revisions stay private, reject stale edits and preserve publication history',async()=>{
 const f=await fixture();
 try{
  const {id}=await f.api.createMovieFromSnapshot(snapshot());
  await f.api.updateMovie(id,review);
  const change={...review,action:'auto',status:'draft',shortReview:'private',revision:1};
  assert.ok(await f.api.updateMovie(id,change));
  assert.equal(await f.api.updateMovie(id,change),false);
  assert.equal((await f.api.getAdminMovie(id)).draft.shortReview,'private');
  assert.ok(!JSON.stringify(await f.api.getPublishedMovie('test-film')).includes('private'));
  assert.ok(!JSON.stringify(await f.api.listPublishedMovies()).includes('Review'));
  await f.api.updateMovie(id,{...change,status:'published',action:'publish',revision:2});
  const film=await f.api.getAdminMovie(id);
  assert.equal(film.history[0].copy.shortReview,review.shortReview);
  assert.equal(film.draft,null);
  await f.api.updateMovie(id,{...film.history[0].copy,status:'draft',action:'withdraw',revision:3});
  assert.equal(await f.api.getPublishedMovie('test-film'),null);
  assert.equal((await f.api.getAdminMovie(id)).draft.shortReview,review.shortReview);
 }finally{f.database.close()}
});

test('private backups enforce owner access, restore films and keep rollback copy', async()=>{
 const f=await fixture();
 const objects=new Map();
 const bucket={
   put:async(key,value)=>objects.set(key,value),
   get:async key=>objects.has(key)?{json:async()=>JSON.parse(objects.get(key))}:null
 };
 let owner=false;
 const mod=new SourceTextModule(stripTypeScriptTypes(readFileSync('app/api/admin/backups/route.ts','utf8')));
 await mod.link(name=>name==='@/lib/private-storage'?new SyntheticModule(['privateStorage'],function(){this.setExport('privateStorage',()=>bucket)}):name==='cloudflare:workers'
   ?new SyntheticModule(['env'],function(){this.setExport('env',{DB:{...f.db,batch:async stmts=>Promise.all(stmts.map((s,i)=>stmts.length===3?s.all():s.run()))},BUCKET:bucket})})
   :new SyntheticModule(['getOwnerApiAccess'],function(){this.setExport('getOwnerApiAccess',async()=>({ok:owner,status:403}))}));
 await mod.evaluate();
 const post=restore=>mod.namespace.POST(new Request('https://example.org',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({restore})}));
 try{
  assert.equal((await post()).status,403);
  assert.equal(objects.size,0);
  owner=true;
  const {id}=await f.api.createMovieFromSnapshot({...snapshot(),genres:[{id:1,name:'Drama'}]});
  await f.api.updateMovie(id,review);
  const {key}=await (await post()).json();
  await f.api.deleteMovie(id);
  assert.equal((await post(key)).status,200);
  assert.equal(objects.size,2);
  assert.equal((await f.api.getAdminMovie(id)).genres[0].name,'Drama');
  assert.equal((await f.api.getPublishedMovie('test-film')).shortReview,review.shortReview);
 } finally {f.database.close()}
});
test('legacy AI notes preserve sources separate from the essay',async()=>{
 const f=await fixture();
 try {
  const legacy=JSON.parse(readFileSync('data/archive/reviews.json','utf8'));
  for(const item of legacy){
    const {id}=await f.api.createMovieFromSnapshot({...snapshot(),slug:item.slug,tmdbId:item.tmdbId});
    f.database.prepare("UPDATE movies SET long_review=?,status='published' WHERE id=?").run(item.longReview,id);
    const movie=await f.api.getPublishedMovie(item.slug);
    assert.ok(movie.editorial.ai && movie.editorial.suggested);
    assert.match(movie.editorial.sources,/https:/);
    assert.ok(!movie.longReview.includes('写作说明'));
  }
 } finally {f.database.close()}
});

test('guide is opt-in, stays private until publication and survives revision history',async()=>{
  const f=await fixture();
  try {
    const {id}=await f.api.createMovieFromSnapshot({...snapshot(),overview:"TMDB original"});
    await f.api.updateMovie(id,review);
    const before=await f.api.getPublishedMovie("test-film");
    assert.equal(before.editorial.question,undefined);
    const editorial={...before.editorial,question:"Q?",guide:"Introduction",highlights:"A\nB"};
    await f.api.updateMovie(id,{...review,status:"draft",action:"auto",editorial});
    assert.deepEqual(await f.api.getPublishedMovie("test-film"),before);
    const draft=(await f.api.getAdminMovie(id)).draft;
    assert.deepEqual(draft.editorial,editorial);
    await f.api.updateMovie(id,{...draft,status:"published",action:"publish"});
    const live=await f.api.getPublishedMovie("test-film");
    assert.deepEqual(live.editorial,editorial);
    assert.equal(live.overview,before.overview);
    assert.equal(live.shortReview,before.shortReview);
    await f.api.updateMovie(id,{...review,editorial:before.editorial});
    assert.deepEqual((await f.api.getAdminMovie(id)).history[0].copy.editorial,editorial);
  } finally { f.database.close() }
});

const chapter = {id:"a",kind:"craft",title:"画面",body:"Example",image:"https://image.tmdb.org/t/p/w780/a.jpg",caption:"Frame",source:"Example",url:"https://example.org/"};
test("chapter ordering, URL validation and incomplete drafts", async()=>{
  const {moveChapter,parseChapters,sourceLink}=await import("../lib/chapters.ts");
  const items=[chapter,{...chapter,id:"b",kind:"people"}];
  const moved=moveChapter(items,1,-1);
  assert.equal(moved[0].id,"b");
  assert.equal(items[0].id,"a");
  assert.deepEqual(parseChapters(moved,true,()=>true),moved);
  assert.equal(typeof parseChapters(moved,true,()=>false),"string");
  assert.equal(typeof parseChapters([chapter,chapter],true,()=>true),"string");
  const incomplete=[{...chapter,url:"https://"}];
  assert.deepEqual(parseChapters(incomplete,false,()=>true),incomplete);
  assert.equal(typeof parseChapters(incomplete,true,()=>true),"string");
  assert.equal(sourceLink("javascript:alert(1)"),null);
  assert.equal(sourceLink(chapter.url),chapter.url);
});
test("chapter data follows private drafts, publication, reorder and restoration",async()=>{
  const f=await fixture();
  try {
    const {id}=await f.api.createMovieFromSnapshot(snapshot());
    await f.api.updateMovie(id,review);
    const live=await f.api.getPublishedMovie("test-film");
    const chapters=[chapter,{...chapter,id:"b",title:"背景",kind:"production",image:"",caption:""}];
    const editorial={...live.editorial,chapters};
    await f.api.updateMovie(id,{...review,editorial,status:"draft",action:"save"});
    assert.deepEqual(await f.api.getPublishedMovie("test-film"),live);
    const draft=(await f.api.getAdminMovie(id)).draft;
    assert.deepEqual(draft.editorial.chapters,chapters);
    await f.api.updateMovie(id,{...draft,status:"published",action:"publish"});
    await f.api.updateMovie(id,{...review,editorial:{...editorial,chapters:[...chapters].reverse()}});
    const prior=(await f.api.getAdminMovie(id)).history[0].copy;
    assert.deepEqual(prior.editorial.chapters,chapters);
    await f.api.updateMovie(id,{...prior,status:"draft",action:"auto"});
    assert.deepEqual((await f.api.getAdminMovie(id)).draft.editorial.chapters,chapters);
    assert.equal((await f.api.getPublishedMovie("test-film")).editorial.chapters[0].id,"b");
  } finally {f.database.close()}
});

test("diary requires ownership and keeps ratings optional, private and duplicate-safe",async()=>{
 const f=await fixture();
 let owner=false;
 const diary=await import('../lib/diary.ts');
 const mod=new SourceTextModule(stripTypeScriptTypes(readFileSync('app/api/admin/diary/route.ts','utf8')));
 const bindings={
   'cloudflare:workers':{env:{DB:f.db}},
   '@/lib/admin-auth':{getOwnerApiAccess:async()=>({ok:owner,status:403})},
   '@/lib/diary':diary,
   '@/lib/tmdb':{getTmdbMovieSnapshot:async()=>({...snapshot(),countryCodes:['CN']})}
 };
 await mod.link(name=>new SyntheticModule(Object.keys(bindings[name]),function(){
   for(const [key,val] of Object.entries(bindings[name]))this.setExport(key,val);
 }));
 await mod.evaluate();
 const {GET,POST}=mod.namespace;
 const post=body=>POST(new Request('https://example.org',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}));
 try{
   const list={action:'import',films:[snapshot()],shelf:'watched'};
   assert.equal((await GET()).status,403);
   assert.equal((await post(list)).status,403);
   owner=true;
   assert.equal((await (await post(list)).json()).added,1);
   const [entry]=await (await GET()).json();
   assert.equal(entry.rating,null);
   assert.equal(entry.watchedOn,null);
   const edit={...entry,action:'edit',rating:8.6,watchedOn:'2026-12-01'};
   assert.equal((await post(edit)).status,200);
   assert.equal((await post({...edit,rating:8.66})).status,400);
   assert.equal((await post({...entry,action:'countries'})).status,200);
   const [enriched]=await (await GET()).json();
   assert.deepEqual(enriched.countries,['CN']);
   assert.equal(enriched.rating,8.6);
   assert.equal(enriched.watchedOn,edit.watchedOn);
   assert.equal((await post({...edit,action:'watched'})).status,409);
   assert.equal((await (await post(list)).json()).added,0);
   assert.equal((await (await GET()).json())[0].rating,8.6);
   assert.equal((await f.api.listPublishedMovies()).total,0);
   assert.equal((await post({...entry,action:'remove'})).status,200);
   assert.equal((await post({...entry,action:'add',shelf:'planned'})).status,200);
   assert.equal((await (await GET()).json())[0].shelf,'planned');
   assert.equal((await post({...edit,action:'watched',rating:null})).status,200);
   const [seen]=await (await GET()).json();
   assert.equal(seen.rating,null);
   assert.equal(seen.watchedOn,edit.watchedOn);
   assert.equal((await post({...entry,action:'edit'})).status,200);
   assert.equal((await (await GET()).json())[0].shelf,'watched');
 }finally{f.database.close()}
});

test("archive includes only the public teaser and essay flag; notes follow the image after reorder",async()=>{
  const f=await fixture();
  try{
    const stills=["https://image.tmdb.org/t/p/w780/a.jpg","https://image.tmdb.org/t/p/w780/b.jpg"];
    const {id}=await f.api.createMovieFromSnapshot(snapshot(stills));
    const editorial={...(await f.api.getAdminMovie(id)).editorial,teaser:"Where do we look first?",reviewIntro:"Safe lead",
      chapters:[{...chapter,spoiler:true,intro:"Lead"}],
      frameNotes:[{path:stills[0],caption:"Caption",analysis:"Hidden analysis",spoiler:true}]};
    await f.api.updateMovie(id,{...review,editorial,stills:[...stills].reverse(),containsSpoilers:true,longReview:"Hidden ending"});
    await f.api.updateMovie(id,{...review,action:"auto",status:"draft",editorial:{...editorial,teaser:"Unpublished"}});
    const page=await f.api.listPublishedMovies();
    assert.equal(page.movies[0].teaser,editorial.teaser);
    assert.equal(page.movies[0].hasEssay,true);
    assert.doesNotMatch(JSON.stringify(page),/Hidden|Caption|Safe lead|Unpublished|shortReview|longReview/);
    const film=await f.api.getPublishedMovie("test-film");
    assert.equal(film.editorial.frameNotes[0].path,film.stills[1]);
    assert.equal(film.editorial.chapters[0].spoiler,true);
    assert.ok(film.containsSpoilers);
  }finally{f.database.close()}
});
test("legacy chapters and spoiler introductions validate separately",async()=>{
  const {parseChapters}=await import("../lib/chapters.ts");
  const value={...chapter,spoiler:true,intro:"Opening"};
  assert.deepEqual(parseChapters([chapter],true,()=>true),[chapter]);
  assert.deepEqual(parseChapters([value],true,()=>true),[value]);
  for(const bad of [{spoiler:"false"},{intro:"x".repeat(361)}])
    assert.equal(typeof parseChapters([{...value,...bad}],true,()=>true),"string");
});
test("combined wall filters and random selection only use published films",async()=>{
 const f=await fixture();
 try{
   const {id}=await f.api.createMovieFromSnapshot({...snapshot(),director:"Director A",cast:["Actor B"],countries:["France"],runtime:120});
   assert.equal(await f.api.surprise(),null);
   assert.deepEqual((await f.api.archiveOptions()).regions,[]);
   await f.api.updateMovie(id,review);
   for(const query of ["actor b","Director A","Test Film","测试"]){
     assert.equal((await f.api.listPublishedMovies({query,region:"France",length:"medium",decade:"2020"})).total,1);
   }
   assert.equal((await f.api.listPublishedMovies({length:"long"})).total,0);
   assert.deepEqual((await f.api.archiveOptions()).decades,["2020"]);
   assert.equal((await f.api.surprise()).slug,"test-film");
 }finally{f.database.close()}
});
