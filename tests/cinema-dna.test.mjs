import test from "node:test";
import assert from "node:assert/strict";
import {cinemaDNA,favorites} from "../lib/cinema-dna.ts";

const film={shelf:"watched",director:"D",cast:["A","A"],genres:["Drama","Drama","Comedy"],releaseDate:"1999",runtime:101,rating:null};
test("private statistics exclude pending and planned entries",()=>{
  const result=cinemaDNA(["pending","planned"].map(shelf=>({...film,shelf,rating:9})));
  assert.equal(result.total,0);
  assert.equal(result.average,null);
  assert.deepEqual(result.genres,[]);
});
test("blank scores and missing data stay distinct from zero",()=>{
  const result=cinemaDNA([film,{...film,rating:9.9},{...film,rating:10,runtime:null,releaseDate:null,genres:[]}]);
  assert.equal(result.average,9.95);
  assert.equal(result.minutes,202);
  assert.equal(result.rated,2);
  assert.deepEqual(result.distribution.slice(8),[1,1]);
  assert.equal(result.genres[0].count,2);
  assert.equal(result.actors[0].count,3);
  assert.equal(result.decades[0].name,"1990s");
  assert.equal(result.missing.year.length,1);
  assert.equal(result.missing.genre.length,1);
  assert.equal(result.missing.date.length,3);
});
test("frequent collaborators and highest rated collaborators rank independently",()=>{
  const result=cinemaDNA([film,...[["D",6],["D",8],["B",9],["B",8],["C",10]].map(([director,rating])=>({...film,director,rating}))]);
  assert.equal(result.directors[0].name,"D");
  assert.deepEqual(favorites(result.directors).map(r=>r.name),["B","D"]);
});
