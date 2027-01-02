import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";

import { genreLabels } from "@/lib/genre-labels";

export function FilterForm({
  genres,titles,options,
  values,
}: {
  genres: string[]; titles:{title:string;localTitle:string}[]; options:{regions:string[];decades:string[]};
  values: { decade:string;region:string;length:string;query: string; genre: string; rating: string; sort: string };
}) {
  return (
    <form action="/#film-archive" className="grid gap-3 border-y border-white/15 py-5 sm:grid-cols-2 xl:grid-cols-[minmax(240px,1fr)_auto_auto_auto]">
      <label className="relative block">
        <span className="sr-only">Search by title, director or cast</span>
        <Search aria-hidden="true" className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
        <Input name="q" list="film-suggestions" autoComplete="off" defaultValue={values.query} placeholder="Title, director or cast" className="h-11 border-white/20 bg-transparent pl-10" />
        <datalist id="film-suggestions">{[...new Set(titles.flatMap(f=>[f.title,f.localTitle]))].map(v=><option key={v} value={v}/>)}</datalist>
      </label>
      <NativeSelect aria-label="Genre" name="genre" defaultValue={values.genre} className="h-11 w-full min-w-36 border-white/20">
        <NativeSelectOption value="">All genres</NativeSelectOption>
        {genres.map((genre) => <NativeSelectOption value={genre} key={genre}>{genreLabels[genre] ?? genre}</NativeSelectOption>)}
      </NativeSelect>
      <NativeSelect aria-label="Minimum rating" name="rating" defaultValue={values.rating} className="h-11 w-full min-w-36 border-white/20">
        <NativeSelectOption value="">All ratings</NativeSelectOption>
        <NativeSelectOption value="9">9.0 & above</NativeSelectOption>
        <NativeSelectOption value="8">8.0 & above</NativeSelectOption>
        <NativeSelectOption value="7">7.0 & above</NativeSelectOption>
        <NativeSelectOption value="6">6.0 & above</NativeSelectOption>
      </NativeSelect>
      {(["decade","region","length"] as const).map(field=><NativeSelect key={field} aria-label={field} name={field} defaultValue={values[field]} className="h-11 w-full min-w-0">
        <NativeSelectOption value="">{field==="decade"?"All decades":field==="region"?"All regions":"Any runtime"}</NativeSelectOption>
        {field==="length"?[["short","Under 90 min"],["medium","90–120 min"],["long","Over 120 min"]].map(([k,v])=><NativeSelectOption value={k} key={k}>{v}</NativeSelectOption>):
          options[field==="decade"?"decades":"regions"].map(v=><NativeSelectOption key={v} value={v}>{v}{field==="decade"?"s":""}</NativeSelectOption>)}
      </NativeSelect>)}
      <div className="flex gap-3 sm:col-span-2">
        <NativeSelect aria-label="Sort films" name="sort" defaultValue={values.sort} className="h-11 w-full min-w-36 border-white/20">
          <NativeSelectOption value="watched">Recently watched</NativeSelectOption>
          <NativeSelectOption value="rating">Highest rated</NativeSelectOption>
          <NativeSelectOption value="release">Latest releases</NativeSelectOption>
        </NativeSelect>
        <Button type="submit" className="h-11 px-5">Apply</Button>
      </div>
    </form>
  );
}
