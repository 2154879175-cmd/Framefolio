import type {Entry} from "./diary";

export type Group={name:string;count:number;rated:number;average:number|null};

function score(f:Entry){
  return typeof f.rating==="number" && f.rating>=1 && f.rating<=10 ? f.rating : null;
}
function names(values:string[]){
  return [...new Set(values.map(v=>v.trim()).filter(Boolean))];
}
function decade(f:Entry){
  const year=Number(f.releaseDate?.slice(0,4));
  return year>=1880 && year<=9999 ? Math.floor(year/10)*10+"s" : "";
}
function groups(films:Entry[],keys:(film:Entry)=>string[]):Group[]{
  const map=new Map<string,{count:number;rated:number;sum:number}>();
  for(const film of films){
    for(const name of names(keys(film))){
      const item=map.get(name)??{count:0,rated:0,sum:0};
      item.count++;
      const rating=score(film);
      if(rating!==null){item.rated++;item.sum+=Math.round(rating*10)}
      map.set(name,item);
    }
  }
  return Array.from(map,([name,g])=>({name,count:g.count,rated:g.rated,average:g.rated?g.sum/(10*g.rated):null}))
    .sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,"zh"));
}

export function favorites(rows:Group[]){
  return rows.filter(r=>r.rated>=2).sort((a,b)=>b.average!-a.average!||b.rated-a.rated);
}

export function cinemaDNA(entries:Entry[]){
  const films=entries.filter(f=>f.shelf==="watched");
  const scores=films.map(score).filter((n):n is number=>n!==null);
  const distribution=Array<number>(10).fill(0);
  for(const n of scores)distribution[Math.floor(n)-1]++;
  const missing={
    runtime:films.filter(f=>!(Number(f.runtime)>0)),
    date:films.filter(f=>!f.watchedOn),
    year:films.filter(f=>!decade(f)),
    genre:films.filter(f=>!names(f.genres).length),
    director:films.filter(f=>!f.director.trim()),
    cast:films.filter(f=>!names(f.cast).length),
  };
  return {
    total:films.length,rated:scores.length,distribution,missing,
    minutes:films.reduce((n,f)=>n+Math.max(0,f.runtime??0),0),
    average:scores.length?scores.reduce((n,s)=>n+Math.round(s*10),0)/(10*scores.length):null,
    genres:groups(films,f=>f.genres),
    decades:groups(films,f=>[decade(f)]).sort((a,b)=>a.name.localeCompare(b.name)),
    directors:groups(films,f=>[f.director]),
    actors:groups(films,f=>f.cast)
  };
}

