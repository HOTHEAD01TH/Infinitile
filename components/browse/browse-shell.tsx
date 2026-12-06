"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  Check,
  Columns3,
  Grid2x2,
  Heart,
  Menu,
  Search,
  Shuffle,
  X,
} from "lucide-react";
import { cn } from "cn";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { SidebarNav } from "@/components/browse/sidebar";
import { OnlineBrowser } from "@/components/browse/online-browser";
import { WallpaperGrid } from "@/components/browse/wallpaper-grid";
import { WallpaperLightbox } from "@/components/browse/lightbox";
import { categoryLabel } from "@/lib/media";
import { providerName } from "@/lib/providers";
import type { Category, Wallpaper } from "@/lib/wallpapers";

type Sort = "curated" | "pixels" | "largest" | "name" | "random";

const SORTS: { key: Sort; label: string }[] = [
  { key: "curated", label: "Curated order" },
  { key: "pixels", label: "Highest resolution" },
  { key: "largest", label: "Largest file" },
  { key: "name", label: "Name A–Z" },
  { key: "random", label: "Shuffle" },
];

const FAV_KEY = "infinitile:favorites";

function shuffleSeeded(list: Wallpaper[], seed: number) {
  const out = list.slice();
  let s = seed || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function BrowseShell({
  items,
  categories,
  totalBytes,
  initialCategory,
  initialWallpaper,
}: {
  items: Wallpaper[];
  categories: Category[];
  totalBytes: number;
  initialCategory: string | null;
  initialWallpaper: number | null;
}) {
  const [category, setCategory] = useState<string | null>(initialCategory);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [sort, setSort] = useState<Sort>("curated");
  const [seed, setSeed] = useState(1);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [mode, setMode] = useState<"masonry" | "grid">("masonry");
  const [favorites, setFavorites] = useState<Set<number>>(() => new Set());
  const [menuOpen, setMenuOpen] = useState(false);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [pendingOpen, setPendingOpen] = useState<number | null>(null);
  const [sortOpen, setSortOpen] = useState(false);
  const [source, setSource] = useState<string | null>(null);
  const [remoteCount, setRemoteCount] = useState(0);
  const lastUrl = useRef("");
  const pushedPreview = useRef(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // Favorites live in localStorage; hydrate after mount to keep SSR markup stable.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(FAV_KEY);
      if (raw) setFavorites(new Set(JSON.parse(raw) as number[]));
    } catch {
      /* ignore */
    }
  }, []);

  const toggleFavorite = useCallback((id: number) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(FAV_KEY, JSON.stringify([...next]));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const filtered = useMemo(() => {
    let list = items;
    if (onlyFavorites) list = list.filter((i) => favorites.has(i.id));
    if (category) list = list.filter((i) => i.c === category);

    const q = deferredQuery.trim().toLowerCase();
    if (q) {
      const terms = q.split(/\s+/);
      list = list.filter((i) => {
        const hay = `${i.f} ${i.c}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      });
    }

    if (sort === "pixels") {
      list = list.slice().sort((a, b) => b.w * b.h - a.w * a.h);
    } else if (sort === "largest") {
      list = list.slice().sort((a, b) => b.s - a.s);
    } else if (sort === "name") {
      list = list.slice().sort((a, b) => a.f.localeCompare(b.f));
    } else if (sort === "random") {
      list = shuffleSeeded(list, seed);
    }
    return list;
  }, [items, category, deferredQuery, sort, seed, onlyFavorites, favorites]);

  const resetKey = `${category ?? "all"}|${deferredQuery}|${sort}|${seed}|${onlyFavorites}`;

  // Deep link: /browse?w=<id>
  useEffect(() => {
    if (!initialWallpaper) return;
    const idx = filtered.findIndex((i) => i.id === initialWallpaper);
    if (idx >= 0) setOpenIndex(idx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the address bar shareable without re-rendering the tree.
  const filteredRef = useRef(filtered);
  filteredRef.current = filtered;

  useEffect(() => {
    const params = new URLSearchParams();
    if (category) params.set("c", category);
    if (openIndex != null && filtered[openIndex]) params.set("w", String(filtered[openIndex].id));
    const qs = params.toString();
    const url = qs ? `/browse?${qs}` : "/browse";
    if (url === lastUrl.current) return;
    lastUrl.current = url;
    window.history.replaceState(null, "", url);
  }, [category, openIndex, filtered]);

  const selectCategory = useCallback((slug: string | null) => {
    setCategory(slug);
    setOnlyFavorites(false);
    setSource(null);
  }, []);

  const selectSource = useCallback((slug: string | null) => {
    setSource(slug);
    setCategory(null);
    setOnlyFavorites(false);
    setQuery("");
    setOpenIndex(null);
    setRemoteCount(0);
  }, []);

  // Opening a preview pushes a history entry so the browser back button closes
  // the preview instead of leaving the dashboard.
  const openPreview = useCallback(
    (index: number) => {
      setOpenIndex(index);
      const item = filteredRef.current[index];
      if (!item || pushedPreview.current) return;
      const params = new URLSearchParams();
      if (category) params.set("c", category);
      params.set("w", String(item.id));
      const url = `/browse?${params.toString()}`;
      window.history.pushState({ infinitilePreview: item.id }, "", url);
      lastUrl.current = url;
      pushedPreview.current = true;
    },
    [category],
  );

  const closePreview = useCallback(() => {
    if (pushedPreview.current) {
      pushedPreview.current = false;
      window.history.back();
      return;
    }
    setOpenIndex(null);
  }, []);

  useEffect(() => {
    const onPop = () => {
      pushedPreview.current = false;
      lastUrl.current = `${location.pathname}${location.search}`;
      const requested = Number(new URLSearchParams(location.search).get("w"));
      const idx =
        Number.isFinite(requested) && requested > 0
          ? filteredRef.current.findIndex((i) => i.id === requested)
          : -1;
      setOpenIndex(idx >= 0 ? idx : null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Resolve a queued "surprise me" pick once the filters have settled.
  useEffect(() => {
    if (pendingOpen == null) return;
    const idx = filtered.findIndex((i) => i.id === pendingOpen);
    if (idx >= 0) {
      setOpenIndex(idx);
      setPendingOpen(null);
    }
  }, [pendingOpen, filtered]);

  const openRandom = useCallback(() => {
    if (source) setSource(null);
    const pool = filtered.length ? filtered : items;
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const idx = filtered.findIndex((i) => i.id === pick.id);
    if (idx >= 0) {
      setOpenIndex(idx);
    } else {
      setCategory(null);
      setOnlyFavorites(false);
      setQuery("");
      setPendingOpen(pick.id);
    }
  }, [filtered, items, source]);

  // Shortcuts: "/" search, "r" random
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement)?.isContentEditable;
      if (typing) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key.toLowerCase() === "r") {
        e.preventDefault();
        openRandom();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openRandom]);

  const heading = source
    ? providerName(source)
    : onlyFavorites
      ? "Favorites"
      : category
        ? categoryLabel(category)
        : "All wallpapers";

  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="flex min-h-dvh bg-background">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-[252px] shrink-0 border-r border-white/[0.07] bg-[#0a0a0d] md:block">
        <SidebarNav
          categories={categories}
          active={category}
          onSelect={selectCategory}
          onFavorites={() => {
            setOnlyFavorites(true);
            setCategory(null);
            setSource(null);
          }}
          onlyFavorites={onlyFavorites}
          favoritesCount={favorites.size}
          total={items.length}
          totalBytes={totalBytes}
          onRandom={openRandom}
          source={source}
          onSource={selectSource}
        />
      </aside>

      {/* Mobile drawer */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="left"
          className="w-[284px] max-w-[86vw] border-r border-white/[0.07] bg-[#0a0a0d] p-0"
        >
          <SheetTitle className="sr-only">Collections</SheetTitle>
          <SheetDescription className="sr-only">
            Jump to a collection or view your favorites.
          </SheetDescription>
          <SidebarNav
            categories={categories}
            active={category}
            onSelect={selectCategory}
            onFavorites={() => {
              setOnlyFavorites(true);
              setCategory(null);
              setSource(null);
            }}
            onlyFavorites={onlyFavorites}
            favoritesCount={favorites.size}
            total={items.length}
            totalBytes={totalBytes}
            onRandom={openRandom}
            onNavigate={closeMenu}
            source={source}
            onSource={selectSource}
          />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#08080a]/85 backdrop-blur-xl">
          <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 sm:px-5">
            <button
              onClick={() => setMenuOpen(true)}
              aria-label="Open collections"
              className="grid size-10 shrink-0 place-items-center rounded-md border border-white/10 text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white md:size-8"
            >
              <Menu className="size-4" />
            </button>

            <div className="min-w-0">
              <h1 className="truncate text-[15px] font-medium tracking-tight">{heading}</h1>
              <p className="mono-label text-[10px] text-white/30">
                {source
                  ? `live · ${remoteCount.toLocaleString()} loaded`
                  : `${filtered.length.toLocaleString()} pieces`}
                {deferredQuery ? ` · “${deferredQuery}”` : ""}
              </p>
            </div>

            <div className="order-last flex w-full items-center gap-2 sm:order-none sm:ml-auto sm:w-auto">
              <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-white/30" />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={source ? `Search ${providerName(source)}` : "Search wallpapers"}
                  aria-label="Search wallpapers"
                  className="h-10 w-full rounded-md border border-white/10 bg-white/[0.03] pl-8 pr-8 text-[13px] text-white placeholder:text-white/30 focus:border-white/25 focus:outline-none sm:h-9"
                />
                {query ? (
                  <button
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="absolute right-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-white/35 hover:text-white"
                  >
                    <X className="size-3.5" />
                  </button>
                ) : (
                  <kbd className="mono-label pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-white/10 px-1 py-0.5 text-[9px] text-white/25 sm:block">
                    /
                  </kbd>
                )}
              </div>

              <div className={cn("relative", source && "hidden")}>
                <button
                  onClick={() => setSortOpen((v) => !v)}
                  aria-expanded={sortOpen}
                  aria-label="Sort wallpapers"
                  className="grid size-10 place-items-center rounded-md border border-white/10 text-white/65 transition-colors hover:bg-white/[0.06] hover:text-white sm:size-9"
                >
                  <ArrowUpDown className="size-3.5" />
                </button>
                {sortOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setSortOpen(false)} />
                    <div className="absolute right-0 top-11 z-50 w-52 rounded-lg border border-white/10 bg-[#0f0f13] p-1 shadow-2xl">
                      {SORTS.map((s) => (
                        <button
                          key={s.key}
                          onClick={() => {
                            setSort(s.key);
                            if (s.key === "random") setSeed(Math.floor(Math.random() * 1e6) + 1);
                            setSortOpen(false);
                          }}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-white/[0.06]",
                            sort === s.key ? "text-white" : "text-white/60",
                          )}
                        >
                          {s.label}
                          {sort === s.key && <Check className="size-3.5 text-[var(--brand)]" />}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <button
                onClick={() => setMode((m) => (m === "masonry" ? "grid" : "masonry"))}
                aria-label={mode === "masonry" ? "Switch to grid view" : "Switch to masonry view"}
                className={cn(
                  "hidden size-9 place-items-center rounded-md border border-white/10 text-white/65 transition-colors hover:bg-white/[0.06] hover:text-white sm:grid",
                  source && "sm:hidden",
                )}
              >
                {mode === "masonry" ? <Columns3 className="size-3.5" /> : <Grid2x2 className="size-3.5" />}
              </button>

              <button
                onClick={openRandom}
                aria-label="Surprise me"
                className="grid size-10 place-items-center rounded-md border border-white/10 text-white/65 transition-colors hover:border-[var(--brand)]/50 hover:text-[var(--brand)] sm:size-9"
              >
                <Shuffle className="size-3.5" />
              </button>
            </div>
          </div>

          {/* active filter pills */}
          {(category || onlyFavorites || query || source) && (
            <div className="flex items-center gap-2 overflow-x-auto px-3 pb-2.5 sm:px-5 no-scrollbar">
              {source && (
                <Pill onClear={() => selectSource(null)}>
                  <span className="size-1.5 rounded-full bg-emerald-400" /> {providerName(source)}
                </Pill>
              )}
              {onlyFavorites && (
                <Pill onClear={() => setOnlyFavorites(false)}>
                  <Heart className="size-3 fill-[var(--brand)] text-[var(--brand)]" /> Favorites
                </Pill>
              )}
              {category && (
                <Pill onClear={() => setCategory(null)}>{categoryLabel(category)}</Pill>
              )}
              {query && <Pill onClear={() => setQuery("")}>“{query}”</Pill>}
              <Link
                href="/"
                className="ml-auto shrink-0 text-[11px] text-white/30 underline-offset-4 hover:text-white/70 hover:underline"
              >
                Home
              </Link>
            </div>
          )}
        </header>

        <main className="flex-1 px-3 pb-6 pt-3 sm:px-5">
          {source ? (
            <OnlineBrowser provider={source} query={deferredQuery} onCount={setRemoteCount} />
          ) : filtered.length === 0 ? (
            <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-24 text-center">
              <div className="grid size-12 place-items-center rounded-full border border-white/10 bg-white/[0.03]">
                <Search className="size-5 text-white/30" />
              </div>
              <p className="text-[15px] text-white/80">
                {onlyFavorites ? "No favorites yet" : "Nothing matches that"}
              </p>
              <p className="text-[13px] leading-relaxed text-white/40">
                {onlyFavorites
                  ? "Tap the heart on any wallpaper to keep it here."
                  : "Try a different word, or clear the filters to see everything."}
              </p>
              <button
                onClick={() => {
                  setQuery("");
                  setCategory(null);
                  setOnlyFavorites(false);
                }}
                className="mt-1 h-9 rounded-md border border-white/15 px-4 text-[13px] text-white/75 transition-colors hover:bg-white/[0.06] hover:text-white"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <WallpaperGrid
              items={filtered}
              favorites={favorites}
              onOpen={(item) => {
                const idx = filtered.findIndex((i) => i.id === item.id);
                if (idx >= 0) openPreview(idx);
              }}
              onToggleFavorite={toggleFavorite}
              mode={mode}
              resetKey={resetKey}
            />
          )}
        </main>
      </div>

      {openIndex != null && filtered[openIndex] && (
        <WallpaperLightbox
          items={filtered}
          index={openIndex}
          onIndexChange={setOpenIndex}
          onClose={closePreview}
          favorites={favorites}
          onToggleFavorite={toggleFavorite}
        />
      )}
    </div>
  );
}

function Pill({ children, onClear }: { children: React.ReactNode; onClear: () => void }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] py-1 pl-2.5 pr-1 text-[11px] text-white/70">
      {children}
      <button
        onClick={onClear}
        aria-label="Remove filter"
        className="grid size-4 place-items-center rounded-full text-white/40 hover:bg-white/10 hover:text-white"
      >
        <X className="size-3" />
      </button>
    </span>
  );
}
