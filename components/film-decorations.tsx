import {StillGallery} from "./still-gallery";
import type {FrameNote} from "@/lib/types";
import { FilmFrame } from "@/components/film-frame";
import frames from "@/data/archive/stills.json";

const archiveFrames: Record<string, { path: string; source: string; tmdbPath: string }[]> = frames;

export function FilmStrip({ slug, tmdbId, title, stills, notes=[] }: { slug?:string; notes?:FrameNote[]; tmdbId?: number; title?: string; stills?: string[] }) {
  const images = tmdbId ? archiveFrames[String(tmdbId)] ?? [] : [archiveFrames["157336"]?.[0], archiveFrames["1949"]?.[0], archiveFrames["489999"]?.[0]].filter(Boolean);
  const paths = stills?.length ? stills.slice(0, 10) : images.map(image => image.path);
  if (!paths.length && !slug) return null;
  return (
    <figure className="film-strip-figure">
      {title ? <StillGallery paths={paths} title={title} slug={slug} notes={notes} originals={images.map(x=>x.tmdbPath)}/> : <div className="film-strip" style={{gridTemplateColumns:"repeat("+paths.length+",minmax(0,1fr))"}}>
        {paths.map((path, index) => <div className="film-strip-frame" key={path}><FilmFrame key={paths[index] ?? index} src={paths[index]} alt={title ? `${title} · 电影画面 / Film frame ${index + 1}` : "电影画面 / Film frame"} /><span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span></div>)}
      </div>}
      <figcaption><span>画面拾遗 / Frames that stay</span><span>TMDB · 35mm inspired</span></figcaption>
      {paths.map((path,i)=>{
        const note=notes.find(n=>n.path===path);
        if(!note || !(note.caption.trim()||note.analysis.trim()))return null;
        const body=<>{note.caption && <strong>{note.caption}</strong>}{note.analysis && <p>{note.analysis}</p>}</>;
        return <div className="frame-note" key={path}>
          <span>{"0".concat(String(i+1)).slice(-2)}</span>
          {note.spoiler?<details className="journal-spoilers"><summary>解读含剧透 / Frame spoilers</summary>{body}</details>:<div>{body}</div>}
        </div>;
      })}
    </figure>
  );
}

export function OrbitDecoration() {
  return (
    <svg className="orbit-decoration" viewBox="0 0 240 260" fill="none" aria-hidden="true">
      <circle cx="110" cy="125" r="44" fill="currentColor" opacity=".1" />
      <ellipse cx="115" cy="125" rx="97" ry="58" transform="rotate(-35 115 125)" stroke="currentColor" strokeWidth=".8" strokeDasharray="2 5" />
      <ellipse cx="115" cy="125" rx="62" ry="106" transform="rotate(-25 115 125)" stroke="currentColor" strokeWidth=".7" />
      <path d="M110 10v233M20 125h200" stroke="currentColor" strokeWidth=".5" opacity=".4" />
      <circle cx="167" cy="49" r="14" fill="currentColor" opacity=".18" /><circle cx="29" cy="156" r="4" fill="currentColor" /><circle cx="171" cy="207" r="3" fill="currentColor" />
      <path d="m193 100 3-11 3 11 11 3-11 3-3 11-3-11-11-3zm-134 86 2-7 2 7 7 2-7 2-2 7-2-7-7-2z" fill="currentColor" />
    </svg>
  );
}

export function CinemaSketch() {
  return <img src="/decorations/cinema-projector.png" alt="" aria-hidden="true" className="cinema-sketch" loading="lazy" width={1328} height={1200} />;
}
