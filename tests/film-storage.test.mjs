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
 await mod.link(name=>name==='cloudflare:workers'
   ?new SyntheticModule(['env'],function(){this.setExport('env',{DB:{...f.db,batch:async stmts=>Promise.all(stmts.map((s,i)=>stmts.length===2?s.all():s.run()))},BUCKET:bucket})})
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
