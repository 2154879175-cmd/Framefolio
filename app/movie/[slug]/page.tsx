import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {FilmArticle} from "@/components/film-article";
import { getPublishedMovie } from "@/lib/movies";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const movie = await getPublishedMovie((await params).slug);
  return movie ? { title: movie.title, description: movie.shortReview || movie.overview } : { title: "电影未找到 · Film not found" };
}
export default async function MovieDetail({ params }: { params: Promise<{ slug: string }> }) {
  const movie = await getPublishedMovie((await params).slug);
  if (!movie) notFound();
  return <FilmArticle movie={movie}/>;
}
