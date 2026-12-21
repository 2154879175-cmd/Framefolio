export type Film = {
  countries?:string[]; note?:string; tmdbId:number; title:string; originalTitle:string; releaseDate:string|null; posterPath:string|null;
  director:string; cast:string[]; genres:string[]; runtime:number|null;
};
export type Entry = Film & {shelf:"watched"|"planned"|"pending"; rating:number|null; watchedOn:string|null};

export function validFilm(v:Film) {
  const names=(list:string[])=>Array.isArray(list)&&list.length<=50&&list.every(x=>typeof x==="string"&&x.length<=300);
  return v && Number.isSafeInteger(v.tmdbId) && v.tmdbId>0 && typeof v.title==="string" && v.title.trim() &&
    [v.title,v.originalTitle,v.director].every(x=>typeof x==="string"&&x.length<=700) &&
    (v.posterPath===null||typeof v.posterPath==="string"&&/^\/[\w-]+\.(jpg|webp|png)$/.test(v.posterPath)) &&
    (v.releaseDate===null||typeof v.releaseDate==="string"&&v.releaseDate.length<=10) &&
    (v.runtime===null||Number.isInteger(v.runtime)) && (v.countries===undefined||names(v.countries)) && names(v.cast) && names(v.genres);
}

export function validEntry({shelf,rating,watchedOn}:Entry) {
  if (shelf==="planned") return watchedOn===null && rating===null;
  return shelf==="watched" &&
    (rating===null || typeof rating==="number" && rating>=1 && rating<=10 && Number.isInteger(rating*10)) &&
    (watchedOn===null || typeof watchedOn==="string" && /^\d{4}-\d{2}-\d{2}$/.test(watchedOn) &&
      Number.isFinite(Date.parse(watchedOn)) && new Date(watchedOn).toISOString().slice(0,10)===watchedOn);
}
