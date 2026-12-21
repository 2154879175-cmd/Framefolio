export function SiteHeader({overlay=false}:{overlay?:boolean}){
  const links=[["/","首页","Home"],["/#film-archive","电影墙","Archive"],["/admin/diary","片单","Diary"],["/admin/dna","偏好","Cinema DNA"],["/atlas","关系图","Film Atlas"],["/exhibits","专题","Exhibits"],["/about","关于","About"],["/admin","管理","Admin"]];
  return <header className={"site-header border-b "+(overlay?"site-header-overlay absolute inset-x-0 top-0 z-10":"")}>
    <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-3 px-5 py-5 sm:px-8 lg:px-12">
      <a href="/" className="text-3xl font-semibold tracking-tight">framefolio<span className="text-violet-300">.</span></a>
      <nav aria-label="Main navigation" className="flex max-w-full gap-5 overflow-x-auto whitespace-nowrap py-2 text-sm">{links.map(([url,cn,en])=><a key={url} href={url}>{overlay?en:cn+" / "+en}</a>)}</nav>
    </div>
  </header>
}
