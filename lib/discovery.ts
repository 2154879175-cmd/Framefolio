export type NodeFilm={id:number;title:string;slug:string;year:string;director:string;cast:string[];genres:string[];image:string;writers:string[];series:string;themes:string[]};
export type Issue={number:string;title:string;intro:string;end:string;color:string;published:boolean;items:{id:number;note:string}[]};
export type Studio={issues:Issue[];credits:Record<number,{writers:string[];series:string;themes:string[]}>};
export const seeds=()=>["时间的解剖","完美犯罪","屏幕之内","伟大的代价"].map((title,i)=>({title,number:String(i+1).padStart(2,"0"),intro:"",end:"",color:"#574261",published:false,items:[]} as Issue));
export function connection(a:NodeFilm,b:NodeFilm){
  const same=(list:string[],other:string[])=>list.filter(v=>v&&other.includes(v));
  const groups:[string,string[],number][]=[
    ["系列 / Series",same([a.series],[b.series]),5],["导演 / Director",same([a.director],[b.director]),4],
    ["编剧 / Writer",same(a.writers,b.writers),3],["主演 / Cast",same(a.cast,b.cast),2],
    ["主题 / Theme",same(a.themes,b.themes),3],["类型 / Genre",same(a.genres,b.genres),1]];
  return {score:groups.reduce((s,[,v,w])=>s+v.length*w,0),reasons:groups.filter(([,v])=>v.length).map(([k,v])=>k+" · "+v.join("、"))};
}
export function visible(issues:Issue[],films:NodeFilm[]){
  return issues.filter(i=>i.published&&i.items.length&&i.items.every(item=>films.some(f=>f.id===item.id)));
}

