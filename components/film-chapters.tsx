import {chapterLabels,sourceLink,type Chapter} from "@/lib/chapters";
import {cached} from "@/lib/media";

export function FilmChapters({items=[]}:{items?:Chapter[]}) {
  return items.map((item,index)=>{
    const link=sourceLink(item.url);
    return <section className="journal-section film-chapter" key={item.id}>
      <h2 className="journal-eyebrow">
        <span>{String(index+1).padStart(2,"0")}</span> {chapterLabels[item.kind]}
        {item.title.trim() && <strong>{item.title}</strong>}
      </h2>
      {item.image && <figure className="my-6">
        <img className="w-full rounded-tl-3xl rounded-br-3xl" loading="lazy" src={cached(item.image)} alt={item.caption || item.title || chapterLabels[item.kind]}/>
        {item.caption && <figcaption className="mt-2 text-sm italic">{item.caption}</figcaption>}
      </figure>}
      <p className="mt-5 whitespace-pre-line text-lg leading-loose">{item.body}</p>
      {link && <a className="inline-block mt-5 text-sm underline underline-offset-4" href={link} target="_blank" rel="noopener noreferrer">
        来源 / Source · {item.source.trim() || new URL(link).hostname} ↗
      </a>}
    </section>;
  });
}
