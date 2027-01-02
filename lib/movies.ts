import { env } from "cloudflare:workers";
import type { Copy, StudioMovie, Movie, MovieListFilters, MovieListResult, MovieUpdate } from "@/lib/types";
import { getTmdbFilmImages, type TmdbMovieSnapshot } from "@/lib/tmdb";

const PAGE_SIZE = 24;

type MovieRow = {
  id: number;
  tmdb_id: number;
  slug: string;
  title: string;
  original_title: string;
  release_date: string | null;
  countries_json: string;
  runtime: number | null;
  overview: string;
  poster_path: string | null;
  editorial_json:string;
  history_json:string;
  draft_json:string|null;
  revision:number;
  stills_json: string;
  director: string;
  cast_json: string;
  rating: number | null;
  watched_on: string | null;
  short_review: string;
  long_review: string;
  contains_spoilers: number;
  status: "draft" | "published";
  created_at: string;
  updated_at: string;
};

type GenreRow = { movie_id: number; tmdb_genre_id: number; name: string };

function db() {
  if (!env.DB) throw new Error("DB_UNAVAILABLE");
  return env.DB;
}

function jsonArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function toMovie(row: MovieRow, genres: GenreRow[] = []): Movie {
  const [body, disclosure] = row.long_review.split(/\n+写作说明：(?=本篇为 AI)/);
  const assisted = Boolean(disclosure);
  return {
    editorial: {background:"", illustration:"", sources:disclosure?.split("参考阅读：")[1] ?? "", ai:assisted, suggested:assisted, ...JSON.parse(row.editorial_json)},
    id: row.id,
    tmdbId: row.tmdb_id,
    slug: row.slug,
    title: row.title,
    originalTitle: row.original_title,
    releaseDate: row.release_date,
    countries: jsonArray(row.countries_json),
    runtime: row.runtime,
    overview: row.overview,
    posterPath: row.poster_path,
    stills: jsonArray(row.stills_json),
    director: row.director,
    cast: jsonArray(row.cast_json),
    genres: genres.map((genre) => ({ id: genre.tmdb_genre_id, name: genre.name })),
    rating: row.rating,
    watchedOn: row.watched_on,
    shortReview: row.short_review,
    longReview: body,
    containsSpoilers: Boolean(row.contains_spoilers),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function attachGenres(rows: MovieRow[]) {
  if (!rows.length) return [];
  const placeholders = rows.map(() => "?").join(",");
  const genres = await db()
    .prepare(`SELECT movie_id, tmdb_genre_id, name FROM movie_genres WHERE movie_id IN (${placeholders}) ORDER BY name`)
    .bind(...rows.map((row) => row.id))
    .all<GenreRow>();
  const genreRows = genres.results ?? [];
  return rows.map((row) => toMovie(row, genreRows.filter((genre) => genre.movie_id === row.id)));
}

export async function listPublishedMovies(filters: MovieListFilters = {}): Promise<MovieListResult> {
  const clauses = ["m.status = 'published'"];
  const bindings: unknown[] = [];

  if (filters.query?.trim()) {
    clauses.push("(m.title LIKE ? OR m.original_title LIKE ? OR m.director LIKE ? OR EXISTS (SELECT 1 FROM json_each(m.cast_json) WHERE value LIKE ?))");
    const query = `%${filters.query.trim()}%`;
    bindings.push(query, query, query, query);
  }
  if (filters.genre?.trim()) {
    clauses.push("EXISTS (SELECT 1 FROM movie_genres mg WHERE mg.movie_id = m.id AND mg.name = ?)");
    bindings.push(filters.genre.trim());
  }
  if (filters.ratingMin && filters.ratingMin >= 1) {
    clauses.push("m.rating >= ?");
    bindings.push(filters.ratingMin);
  }

  if(filters.decade && /^\d{3}0$/.test(filters.decade)){
    clauses.push("substr(m.release_date,1,3)=?");
    bindings.push(filters.decade.slice(0,3));
  }
  if(filters.region){
    clauses.push("EXISTS (SELECT 1 FROM json_each(m.countries_json) WHERE value=?)");
    bindings.push(filters.region);
  }
  if(filters.length==="short")clauses.push("m.runtime>0 AND m.runtime<90");
  if(filters.length==="medium")clauses.push("m.runtime BETWEEN 90 AND 120");
  if(filters.length==="long")clauses.push("m.runtime>120");

  const orderBy = filters.sort === "rating"
    ? "m.rating DESC, m.updated_at DESC"
    : filters.sort === "release"
      ? "m.release_date DESC, m.updated_at DESC"
      : "COALESCE(m.watched_on, m.created_at) DESC, m.updated_at DESC";
  const page = Math.max(1, Math.floor(filters.page || 1));
  const where = clauses.join(" AND ");

  const [countResult, rowsResult] = await Promise.all([
    db().prepare(`SELECT COUNT(*) AS total FROM movies m WHERE ${where}`).bind(...bindings).first<{ total: number }>(),
    db().prepare(`SELECT id,slug,title,director,runtime,original_title AS originalTitle,poster_path AS posterPath,release_date AS releaseDate,rating,
      (SELECT group_concat(name,' · ') FROM movie_genres WHERE movie_id=m.id) AS genreText, substr(short_review,1,70) AS excerpt, length(long_review)>0 AS hasEssay, coalesce(json_extract(editorial_json,'$.teaser'),'') AS teaser,
      coalesce(json_extract(editorial_json,'$.suggested'),tmdb_id IN (489999,411088,1949,1339713)) AS suggested FROM movies m WHERE ${where} ORDER BY ${orderBy}, id DESC LIMIT ? OFFSET ?`)
      .bind(...bindings, PAGE_SIZE, (page - 1) * PAGE_SIZE)
      .all<Omit<import("@/lib/types").Card,"suggested"|"hasEssay"> & {suggested:number;hasEssay:number}>(),
  ]);

  const total = Number(countResult?.total ?? 0);
  return {
    movies: rowsResult.results.map(row=>({...row,hasEssay:Boolean(row.hasEssay),suggested:Boolean(row.suggested)})),
    page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    total,
  };
}

export async function listGenres() {
  const result = await db().prepare(
    "SELECT DISTINCT mg.name FROM movie_genres mg JOIN movies m ON m.id = mg.movie_id WHERE m.status = 'published' ORDER BY mg.name",
  ).all<{ name: string }>();
  return (result.results ?? []).map((row) => row.name);
}

export async function getPublishedMovie(slug: string) {
  const row = await db().prepare("SELECT * FROM movies WHERE slug = ? AND status = 'published'").bind(slug).first<MovieRow>();
  if (!row) return null;
  return (await attachGenres([row]))[0] ?? null;
}

export async function listAdminMovies() {
  const result = await db().prepare(
    "SELECT id,title,original_title AS originalTitle,poster_path AS posterPath,release_date AS releaseDate,rating,status,draft_json IS NOT NULL AS pending FROM movies ORDER BY CASE status WHEN 'draft' THEN 0 ELSE 1 END, updated_at DESC",
  ).all<import("@/lib/types").Card & {pending:number;status:string}>();
  return result.results;
}

export async function getAdminMovie(id: number): Promise<StudioMovie|null> {
  const row = await db().prepare("SELECT * FROM movies WHERE id = ?").bind(id).first<MovieRow>();
  if (!row) return null;
  return {...(await attachGenres([row]))[0],revision:row.revision,draft:JSON.parse(row.draft_json || "null"), history:JSON.parse(row.history_json)};
}

export async function createMovieFromSnapshot(snapshot: TmdbMovieSnapshot) {
  const existing = await db().prepare("SELECT id, stills_json FROM movies WHERE tmdb_id = ?").bind(snapshot.tmdbId).first<{ id: number; stills_json: string }>();
  if (existing) {
    if (!jsonArray(existing.stills_json).length && snapshot.stills.length) {
      await db().prepare("UPDATE movies SET stills_json = ? WHERE id = ? AND stills_json = '[]'").bind(JSON.stringify(snapshot.stills), existing.id).run();
    }
    return { duplicate: true as const, id: existing.id };
  }

  const now = new Date().toISOString();
  const statements = [
    db().prepare(`INSERT INTO movies (
      tmdb_id, slug, title, original_title, release_date, countries_json, runtime, overview,
      poster_path, director, cast_json, stills_json, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?)`)
      .bind(
        snapshot.tmdbId,
        snapshot.slug,
        snapshot.title,
        snapshot.originalTitle,
        snapshot.releaseDate,
        JSON.stringify(snapshot.countries),
        snapshot.runtime,
        snapshot.overview,
        snapshot.posterPath,
        snapshot.director,
        JSON.stringify(snapshot.cast),
        JSON.stringify(snapshot.stills),
        now,
        now,
      ),
    ...snapshot.genres.map((genre) => db().prepare(
      "INSERT INTO movie_genres (movie_id, tmdb_genre_id, name) SELECT id, ?, ? FROM movies WHERE tmdb_id = ?",
    ).bind(genre.id, genre.name, snapshot.tmdbId)),
  ];

  await db().batch(statements);
  const inserted = await db().prepare("SELECT id FROM movies WHERE tmdb_id = ?").bind(snapshot.tmdbId).first<{ id: number }>();
  if (!inserted) throw new Error("MOVIE_CREATE_FAILED");
  return { duplicate: false as const, id: inserted.id };
}

export async function updateMovie(id: number, update: MovieUpdate) {
  const movie = await getAdminMovie(id);
  if (!movie || (update.revision !== undefined && movie.revision !== update.revision)) return false;
  const {rating, watchedOn, shortReview, longReview, containsSpoilers, overview, posterPath, stills, editorial} = movie;
  const live: Copy = {rating, watchedOn, shortReview, longReview, containsSpoilers, overview, posterPath, stills, editorial};
  const {status, action, revision, ...fields} = update;
  const copy = {...live,...fields};
  const publishing = status === "published";
  const time = new Date().toISOString();
  const history = movie.history;
  if (action !== "auto") {
    const previous = publishing ? live : movie.draft ?? live;
    if (JSON.stringify(previous)!==JSON.stringify(history[0]?.copy)) history.unshift({time,copy:previous});
    if (action==="save" && JSON.stringify(copy)!==JSON.stringify(previous)) history.unshift({time,copy});
  }
  const versions=JSON.stringify(history.slice(0,8));
  const statement = publishing
    ? db().prepare(`UPDATE movies SET rating=?, watched_on=?, short_review=?, long_review=?, contains_spoilers=?,
        overview=?,poster_path=?,stills_json=?,editorial_json=?,status='published',updated_at=?,draft_json=NULL,
        history_json=?,revision=revision+1 WHERE id=? AND revision=?`)
      .bind(copy.rating,copy.watchedOn,copy.shortReview,copy.longReview,+copy.containsSpoilers,copy.overview,copy.posterPath,
        JSON.stringify(copy.stills),JSON.stringify(copy.editorial),time,versions,id,movie.revision)
    : db().prepare(`UPDATE movies SET draft_json=?,history_json=?,status=?,revision=revision+1 WHERE id=? AND revision=?`)
      .bind(JSON.stringify(copy),versions,action==="withdraw"?"draft":movie.status,id,movie.revision);
  const changed = Boolean((await statement.run()).meta.changes);
  if (changed && publishing) await fillMissingFilmImages(id);
  return changed;
}

export async function deleteMovie(id: number) {
  const results = await db().batch([
    db().prepare("DELETE FROM movie_genres WHERE movie_id = ?").bind(id),
    db().prepare("DELETE FROM movies WHERE id = ?").bind(id),
  ]);
  return Number(results[1]?.meta.changes ?? 0) > 0;
}

async function fillMissingFilmImages(id: number) {
  const row = await db().prepare("SELECT tmdb_id, stills_json FROM movies WHERE id = ?").bind(id).first<{ tmdb_id: number; stills_json: string }>();
  if (!row || jsonArray(row.stills_json).length) return;
  try {
    const images = await getTmdbFilmImages(row.tmdb_id);
    if (images.length) await db().prepare("UPDATE movies SET stills_json = ? WHERE id = ? AND stills_json = '[]'").bind(JSON.stringify(images), id).run();
  } catch {
    // Image outages must not discard a saved review. The next publication retries.
  }
}

export async function filmTitles(){
  const rows=await db().prepare("SELECT slug,title AS localTitle,coalesce(nullif(original_title,''),title) AS title FROM movies WHERE status='published' ORDER BY release_date DESC,id DESC LIMIT 60").all<{slug:string;title:string;localTitle:string}>();
  return rows.results;
}

export async function archiveOptions(){
  const {results}=await db().prepare("SELECT DISTINCT substr(release_date,1,3) prefix, c.value region FROM movies LEFT JOIN json_each(countries_json) c WHERE status='published'").all<{prefix:string;region:string}>();
  return {
    regions:[...new Set(results.map(r=>r.region).filter(Boolean))].sort(),
    decades:[...new Set(results.filter(r=>/^\d{3}$/.test(r.prefix)).map(r=>r.prefix+"0"))].sort().reverse()
  };
}
export async function surprise(){
  return db().prepare("SELECT slug FROM movies WHERE status='published' ORDER BY random() LIMIT 1").first<{slug:string}>();
}
