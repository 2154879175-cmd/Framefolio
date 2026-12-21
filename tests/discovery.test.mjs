import test from "node:test";
import assert from "node:assert/strict";
import {connection,visible,seeds} from "../lib/discovery.ts";
test("drafts and exhibits containing withdrawn films stay private",()=>{
 const films=[{id:1}], issue={...seeds()[0],items:[{id:1}]};
 assert.equal(seeds().length,4);
 assert.deepEqual(visible([...seeds(),issue],films),[]);
 issue.published=true;
 assert.equal(visible([issue],films).length,1);
 assert.deepEqual(visible([issue],[]),[]);
});
test("atlas scores each kind of relationship, ignoring blank names",()=>{
 const node={series:"S",director:"D",cast:["A"],writers:["W"],themes:["T"],genres:["G"]};
 assert.equal(connection(node,node).score,18);
 assert.equal(connection(node,node).reasons.length,6);
 assert.equal(connection(node,{series:"",director:"",cast:[],writers:[],themes:[],genres:[]}).score,0);
});
