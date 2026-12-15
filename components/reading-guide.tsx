import type {Editorial} from "@/lib/types";

export function ReadingGuide({info}:{info:Pick<Editorial,"question"|"guide"|"highlights">}) {
  const question = info.question?.trim();
  const guide = info.guide?.trim();
  const points = info.highlights?.split("\n").map(line=>line.trim()).filter(Boolean) ?? [];
  if (!question && !guide && !points.length) return null;

  return <section className="reading-guide" aria-labelledby="guide-title">
    <h2 id="guide-title">无剧透导读 / Before watching</h2>
    {question && <p className="guide-question">{question}</p>}
    {guide && <p className="guide-intro">{guide}</p>}
    {points.length > 0 && <>
      <h3>留意这些细节 / Watch for</h3>
      <ol>{points.map((point,index)=><li key={index}>
        <span aria-hidden="true">{String(index+1).padStart(2,"0")}</span>{point}
      </li>)}</ol>
    </>}
  </section>;
}
