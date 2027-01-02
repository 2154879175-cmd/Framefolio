export type MovieStatus = "draft" | "published";

export type FrameNote = {path:string;caption:string;analysis:string;spoiler:boolean};
export type Editorial = {
  frameNotes?:FrameNote[];
  reviewIntro?:string;
  teaser?:string;
  chapters?: import("./chapters").Chapter[];
  question?: string;
  guide?: string;
  highlights?: string;
  background: string;
  sources: string;
  illustration: string;
  ai: boolean;
  suggested: boolean;
};
export type Copy = Pick<Movie, "rating"|"watchedOn"|"shortReview"|"longReview"|"containsSpoilers"|"overview"|"posterPath"|"stills"|"editorial">;
export type StudioMovie = Movie & { revision:number; draft:Copy|null; history:{time:string; copy:Copy}[] };
export type Card = Pick<Movie,"director"|"runtime"|"id"|"slug"|"title"|"originalTitle"|"posterPath"|"releaseDate"|"rating"> & {genreText?:string;excerpt?:string;suggested:boolean;teaser:string;hasEssay:boolean};
export type Movie = {
  editorial: Editorial;
  id: number;
  tmdbId: number;
  slug: string;
  title: string;
  originalTitle: string;
  releaseDate: string | null;
  countries: string[];
  runtime: number | null;
  overview: string;
  posterPath: string | null;
  stills: string[];
  director: string;
  cast: string[];
  genres: { id: number; name: string }[];
  rating: number | null;
  watchedOn: string | null;
  shortReview: string;
  longReview: string;
  containsSpoilers: boolean;
  status: "draft" | "published";
  createdAt: string;
  updatedAt: string;
};

export type MovieListFilters = {
  decade?:string; region?:string; length?:string;
  query?: string;
  genre?: string;
  ratingMin?: number;
  sort?: "watched" | "rating" | "release";
  page?: number;
};

export type MovieListResult = {
  movies: Card[];
  page: number;
  totalPages: number;
  total: number;
};

export type TmdbSearchResult = {
  id: number;
  title: string;
  originalTitle: string;
  releaseDate: string | null;
  overview: string;
  posterPath: string | null;
};

export type MovieUpdate = Copy & {status: MovieStatus; revision:number; action:"auto"|"save"|"withdraw"|"publish"};
