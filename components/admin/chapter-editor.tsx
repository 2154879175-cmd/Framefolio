import {chapterLabels, moveChapter, type Chapter} from "@/lib/chapters";
import {cached} from "@/lib/media";

type Props = {
  items: Chapter[];
  images: string[];
  loadImages: ()=>void;
  notice: string;
  onChange: (items:Chapter[])=>void;
};

export function ChapterEditor({items,images,loadImages,notice,onChange}:Props) {
  function add(kind:Chapter["kind"]) {
    onChange([...items,{id:crypto.randomUUID(),kind,title:"",body:"",image:"",caption:"",source:"",url:""}]);
  }
  return <details>
    <summary>深度介绍 / In depth · {items.length}/8</summary>
    <p className="text-sm my-4">勾选剧透后，仅展示类别和导语。 / Only the category and introduction stay visible for spoilers.</p>
    {items.map((item,i)=>{
      function patch(fields:Partial<Chapter>) {
        onChange(items.map(current=>current.id===item.id?{...current,...fields}:current));
      }
      return <fieldset className="min-w-0 border-t border-[#d8ccda] py-4" key={item.id}>
        <legend className="px-2">{i+1} · {chapterLabels[item.kind]}</legend>
        <div className="flex flex-wrap gap-2">
          <button disabled={!i} onClick={()=>onChange(moveChapter(items,i,-1))}>↑ 上移 / Up</button>
          <button disabled={i===items.length-1} onClick={()=>onChange(moveChapter(items,i,1))}>↓ 下移 / Down</button>
          <button onClick={()=>{if(confirm("移除本章及配图？ / Remove chapter?")) onChange(items.filter(c=>c.id!==item.id))}}>移除 / Remove</button>
        </div>
        <label><input type="checkbox" checked={!!item.spoiler} onChange={e=>patch({spoiler:e.target.checked})}/> 本章含剧透 / Hide spoilers</label>
        <label>无剧透导语 / Spoiler-free introduction<textarea rows={2} maxLength={360} value={item.intro??""} onChange={e=>patch({intro:e.target.value})}/></label>
        <label>标题 / Title<input placeholder={chapterLabels[item.kind]} maxLength={120} value={item.title} onChange={e=>patch({title:e.target.value})}/></label>
        <label>正文 / Text · {item.body.length}/3000<textarea rows={6} maxLength={3000} value={item.body} onChange={e=>patch({body:e.target.value})}/></label>
        <details>
          <summary>章节配图 / Illustration {item.image && "✓"}</summary>
          <button className="my-3" onClick={loadImages}>加载图库 / Load TMDB</button> {notice}
          <div className="grid grid-cols-3 gap-2">
            {Array.from(new Set([item.image,...images].filter(Boolean))).map((url,n)=>
              <button key={url} aria-pressed={item.image===url} onClick={()=>patch({image:url})}>
                <img src={cached(url)} loading="lazy" alt={"剧照 / Still "+(n+1)}/>
              </button>)}
          </div>
          {item.image && <>
            <label>图注 / Caption<input maxLength={180} value={item.caption} onChange={e=>patch({caption:e.target.value})}/></label>
            <button onClick={()=>patch({image:"",caption:""})}>移除配图 / Clear image</button>
          </>}
        </details>
        <label>来源标题 / Source title<input value={item.source} maxLength={180} onChange={e=>patch({source:e.target.value})}/></label>
        <label>来源链接 / Source URL<input type="url" placeholder="https://" value={item.url} maxLength={600} onChange={e=>patch({url:e.target.value})}/></label>
      </fieldset>;
    })}
    <div className="flex flex-wrap gap-2">
      {(Object.keys(chapterLabels) as Chapter["kind"][]).map(kind=>
        <button key={kind} disabled={items.length>=8} onClick={()=>add(kind)}>＋ {chapterLabels[kind]}</button>)}
    </div>
  </details>;
}
