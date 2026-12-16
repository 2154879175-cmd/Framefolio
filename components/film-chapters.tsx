import {chapterLabels,sourceLink,type Chapter} from "@/lib/chapters";
import {cached} from "@/lib/media";

export function FilmChapters({items=[]}:{items?:Chapter[]}) {
  return items.map((item,index)=>{
    const link=sourceLink(item.url);
    const content=<>
      {item.title.trim() && <h3 className="chapter-title">{item.title}</h3>}
      {item.image && <figure className="my-6">
        <img className="w-full rounded-tl-3xl rounded-br-3xl" loading="lazy" src={cached(item.image)} alt={item.caption || item.title || chapterLabels[item.kind]}/>
        {item.caption && <figcaption className="mt-2 text-sm italic">{item.caption}</figcaption>}
      </figure>}
      <p className="mt-5 whitespace-pre-line text-lg leading-loose">{item.body}</p>
      {link && <a className="inline-block mt-5 text-sm underline underline-offset-4" href={link} target="_blank" rel="noopener noreferrer">
        来源 / Source · {item.source.trim() || new URL(link).hostname} ↗
      </a>}
    </>;
    return <section id={"chapter-"+item.id} className="journal-section film-chapter" key={item.id}>
      <h2 className="journal-eyebrow"><span>{String(index+1).padStart(2,"0")}</span> {chapterLabels[item.kind]}</h2>
      {item.intro?.trim() && <p className="mt-4 text-lg leading-loose">{item.intro}</p>}
      {item.spoiler ? <details className="journal-spoilers mt-4"><summary>本章含剧透，点击展开或收起 / Chapter spoilers · Toggle</summary>{content}</details> : content}
    </section>;
  });
}
