export const chapterLabels = {
  people: "人物关系 / Characters",
  production: "创作背景 / Production",
  craft: "视听分析 / Image & sound",
  essay: "专题 / Feature",
};

export type Chapter = {
  spoiler?:boolean;
  intro?:string;
  id: string;
  kind: keyof typeof chapterLabels;
  title: string;
  body: string;
  image: string;
  caption: string;
  source: string;
  url: string;
};

export function sourceLink(value: string) {
  try {
    const url = new URL(value);
    if (["http:", "https:"].includes(url.protocol) && !url.username && !url.password) return url.href;
  } catch { /* Unfinished draft link */ }
  return null;
}

export function moveChapter(items: Chapter[], index: number, step: number) {
  const next = items.slice();
  const target = index + step;
  if (items[index] && items[target]) [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function parseChapters(value: unknown, publish: boolean, validImage: (src:unknown)=>boolean): Chapter[] | string {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 8) return "最多八章 / Up to eight chapters";
  const result: Chapter[] = [];
  const ids = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object") return "章节无效 / Invalid chapter";
    const {id,kind,title,body,image,caption,source,url} = item;
    const {intro,spoiler}=item;
    if ((intro!==undefined && (typeof intro!=="string" || intro.length>360)) ||
        (spoiler!==undefined && typeof spoiler!=="boolean")) return "请检查导语和剧透选项 / Invalid chapter intro or spoiler";
    const fields = [id,kind,title,body,image,caption,source,url];
    const limits = [64,20,120,3000,200,180,180,600];
    if (fields.some((field,i)=>typeof field !== "string" || field.length > limits[i]) ||
        !/^[a-zA-Z0-9_-]+$/.test(id) || ids.has(id) ||
        !Object.hasOwn(chapterLabels,kind) || (image && !validImage(image)))
      return "请检查章节内容 / Invalid chapter fields";
    const number = result.length + 1;
    if (publish && !body.trim()) return "请填写第 "+number+" 章正文 / Add text to chapter "+number;
    if (publish && (url.trim() || source.trim()) && !sourceLink(url))
      return "请检查第 "+number+" 章来源网址 / Check source URL in chapter "+number;
    ids.add(id);
    result.push({id,kind,title,body,image,caption,source,url,...(intro!==undefined?{intro}:{}),...(spoiler!==undefined?{spoiler}:{})});
  }
  return result;
}
