export function cached(url:string){
  const prefix="https://image.tmdb.org/t/p/";
  return url.startsWith(prefix)?"/api/artwork?file="+encodeURIComponent(url.slice(prefix.length)):url;
}
