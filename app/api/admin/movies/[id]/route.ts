import { NextResponse } from "next/server";
import {parseChapters} from "@/lib/chapters";
import { deleteMovie, updateMovie } from "@/lib/movies";
import { getOwnerApiAccess } from "@/lib/admin-auth";
import type { MovieUpdate } from "@/lib/types";

function movieId(value: string) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function validateUpdate(value: unknown): MovieUpdate | string {
  if (!value || typeof value !== "object") return "提交内容无效。 / Invalid submission.";
  const body = value as Record<string, unknown>;
  const status = body.status;
  const rating = body.rating === null || body.rating === "" ? null : Number(body.rating);
  const watchedOn = body.watchedOn === null || body.watchedOn === "" ? null : String(body.watchedOn);
  const shortReview = typeof body.shortReview === "string" ? body.shortReview.trim() : "";
  const longReview = typeof body.longReview === "string" ? body.longReview.trim() : "";

  if (status !== "draft" && status !== "published") return "记录状态无效。 / Invalid entry status.";
  if (rating !== null && (!Number.isFinite(rating) || !Number.isInteger(rating * 10) || rating < 1 || rating > 10)) return "评分必须是 1.0 到 10.0 之间的数值，最多保留一位小数。 / Rating must be 1.0–10.0 with at most one decimal place.";
  if (watchedOn && !/^\d{4}-\d{2}-\d{2}$/.test(watchedOn)) return "观影日期格式无效。 / Invalid viewing date.";
  if (shortReview.length > 500) return "短评不能超过 500 字。 / Short reviews cannot exceed 500 characters.";
  if (longReview.length > 20000) return "长评不能超过 20000 字。 / Full reviews cannot exceed 20,000 characters.";
  if (status === "published" && rating === null) return "发布前请填写 1 到 10 分的评分。 / Add a rating from 1 to 10 before publishing.";
  if (status === "published" && !shortReview && !longReview) return "发布前请至少填写短评或长评。 / Add a short or full review before publishing.";

  const {action,revision,overview,posterPath,stills,editorial}=body as Partial<MovieUpdate>;
  if (!action || !["publish","auto","save","withdraw"].includes(action) || (action==="publish")!==(status==="published")
      || typeof revision!=="number" || !Number.isSafeInteger(revision) || typeof overview!=="string" || overview.length>6000
      || !editorial || typeof editorial.ai!=="boolean" || typeof editorial.suggested!=="boolean"
      || typeof editorial.background!=="string" || editorial.background.length>6000
      || typeof editorial.sources!=="string" || editorial.sources.length>4000)
    return "请检查编辑内容 / Invalid editorial fields";
  const valid=(src:unknown)=>typeof src==="string" && src.length<200 && /^(https:\/\/image\.tmdb\.org\/t\/p\/w780|\/film-stills)\/[\w-]+\.(jpg|png|webp)$/.test(src);
  if ((posterPath!==null && (typeof posterPath!=="string" || !/^\/[\w-]+\.(jpg|png|webp)$/.test(posterPath)))
    || !Array.isArray(stills) || stills.length>10 || !stills.every(valid)
    || (editorial.illustration!=="" && !valid(editorial.illustration))) return "请检查图片地址 / Invalid images";
  const {background,sources,ai,suggested,illustration,question="",guide="",highlights=""}=editorial;
  if (typeof question !== "string" || question.length > 120 ||
      typeof guide !== "string" || guide.length > 1200 ||
      typeof highlights !== "string" || highlights.length > 800)
    return "导读格式或长度有误 / Invalid guide format or length";
  const {reviewIntro="",teaser="",frameNotes=[]}=editorial;
  if(typeof reviewIntro!=="string" || reviewIntro.length>360 || typeof teaser!=="string" || teaser.length>160 ||
    !Array.isArray(frameNotes) || frameNotes.length>10 || frameNotes.some(n=>!n||!valid(n.path)||
      typeof n.caption!=="string"||n.caption.length>150||typeof n.analysis!=="string"||n.analysis.length>1000||
      typeof n.spoiler!=="boolean")) return "请检查导语和画面解读 / Invalid intro or frame notes";
  const notes=frameNotes.map(({path,caption,analysis,spoiler})=>({path,caption,analysis,spoiler}));
  const chapters = parseChapters(editorial.chapters, status === "published", valid);
  if (typeof chapters === "string") return chapters;
  return { action,revision,overview,posterPath,stills,editorial:{reviewIntro,teaser,frameNotes:notes,chapters,question,guide,highlights,background,sources,ai,suggested,illustration},rating, watchedOn, shortReview, longReview, containsSpoilers: body.containsSpoilers === true, status };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await getOwnerApiAccess();
  if (!access.ok) return NextResponse.json({ error: access.message }, { status: access.status });
  const id = movieId((await params).id);
  if (!id) return NextResponse.json({ error: "电影编号无效。 / Invalid film ID." }, { status: 400 });
  const update = validateUpdate(await request.json().catch(() => null));
  if (typeof update === "string") return NextResponse.json({ error: update }, { status: 400 });
  const changed = await updateMovie(id, update);
  return changed ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "记录已更改，请复制未保存内容后刷新 / Conflict. Copy changes before reloading." }, { status: 409 });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await getOwnerApiAccess();
  if (!access.ok) return NextResponse.json({ error: access.message }, { status: access.status });
  const id = movieId((await params).id);
  if (!id) return NextResponse.json({ error: "电影编号无效。 / Invalid film ID." }, { status: 400 });
  const deleted = await deleteMovie(id);
  return deleted ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "没有找到这部电影。 / Film not found." }, { status: 404 });
}
