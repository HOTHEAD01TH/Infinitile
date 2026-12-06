"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Download, Heart, Loader2, Play } from "lucide-react";
import { cn } from "cn";
import {
  DOWNLOAD_TARGETS,
  aspect,
  dims,
  downloadUrl,
  humanBytes,
  isRemote,
  thumbOf,
  title,
} from "@/lib/media";
import type { Wallpaper } from "@/lib/wallpapers";

const PAGE = 72;

type CardProps = {
  item: Wallpaper;
  favorite: boolean;
  onOpen: (item: Wallpaper) => void;
  onToggleFavorite: (id: number) => void;
  uniform: boolean;
};

const Card = memo(function Card({ item, favorite, onOpen, onToggleFavorite, uniform }: CardProps) {
  const ratio = uniform ? 16 / 10 : aspect(item);
  const remote = isRemote(item);

  return (
    <div
      className={cn(
        "group relative isolate overflow-hidden rounded-lg border border-white/[0.055] bg-muted",
        uniform ? "" : "mb-2.5 break-inside-avoid",
      )}
      style={{ aspectRatio: String(ratio), contentVisibility: "auto", containIntrinsicSize: "auto 280px" }}
    >
      <img
        src={thumbOf(item)}
        srcSet={
          remote
            ? undefined
            : `/thumbs/s/${item.id}.webp 360w, /thumbs/${item.id}.webp 720w`
        }
        sizes={
          remote
            ? undefined
            : "(max-width: 640px) 46vw, (max-width: 1024px) 31vw, (max-width: 1536px) 24vw, 18vw"
        }
        alt={title(item)}
        width={item.w || undefined}
        height={item.h || undefined}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out will-change-transform group-hover:scale-[1.035]"
        style={{ backgroundColor: item.p }}
      />

      {/* click target */}
      <button
        type="button"
        onClick={() => onOpen(item)}
        className="absolute inset-0 z-10 cursor-zoom-in outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70"
        aria-label={`Preview ${title(item)}`}
      />

      {/* info */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] bg-gradient-to-t from-black/80 via-black/20 to-transparent px-2.5 pb-2 pt-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100">
        <p className="truncate text-[11px] font-medium leading-tight text-white/90">{title(item)}</p>
        <p className="mono-label mt-0.5 text-[10px] text-white/40">
          {dims(item)} · {humanBytes(item.s)}
        </p>
      </div>

      {/* actions */}
      <div className="absolute right-1.5 top-1.5 z-20 flex gap-1 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
        {!remote && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(item.id);
            }}
            aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
            aria-pressed={favorite}
            className={cn(
              "grid size-7 place-items-center rounded-full bg-black/45 text-white/80 backdrop-blur-md transition-colors hover:bg-black/70 hover:text-white",
              favorite && "text-[var(--brand)]",
            )}
          >
            <Heart className={cn("size-3.5", favorite && "fill-current")} />
          </button>
        )}
        <a
          href={downloadUrl(item, DOWNLOAD_TARGETS[0])}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Download ${title(item)}`}
          className="grid size-7 place-items-center rounded-full bg-black/45 text-white/80 backdrop-blur-md transition-colors hover:bg-black/70 hover:text-white"
        >
          <Download className="size-3.5" />
        </a>
      </div>

      {item.t === 1 && (
        <span className="absolute left-1.5 top-1.5 z-[5] inline-flex items-center gap-1 rounded-full bg-black/55 px-1.5 py-0.5 text-[10px] text-white/85 backdrop-blur-md">
          <Play className="size-2.5 fill-current" /> video
        </span>
      )}

      {favorite && !remote && (
        <span className="absolute bottom-1.5 right-1.5 z-[5] grid size-5 place-items-center rounded-full bg-black/45 text-[var(--brand)] opacity-100 backdrop-blur-md transition-opacity group-hover:opacity-0">
          <Heart className="size-3 fill-current" />
        </span>
      )}
    </div>
  );
});

export function WallpaperGrid({
  items,
  favorites,
  onOpen,
  onToggleFavorite,
  mode,
  resetKey,
}: {
  items: Wallpaper[];
  favorites: Set<number>;
  onOpen: (item: Wallpaper) => void;
  onToggleFavorite: (id: number) => void;
  mode: "masonry" | "grid";
  resetKey: string;
}) {
  const [limit, setLimit] = useState(PAGE);
  const sentinel = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setLimit(PAGE);
  }, [resetKey]);

  const loadMore = useCallback(() => {
    setLimit((l) => (l >= items.length ? l : l + PAGE));
  }, [items.length]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMore();
      },
      { rootMargin: "1200px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore]);

  const shown = items.length > limit ? items.slice(0, limit) : items;

  return (
    <>
      <div
        className={cn(
          mode === "masonry"
            ? "columns-2 gap-2.5 sm:columns-3 xl:columns-4 2xl:columns-5"
            : "grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5",
        )}
      >
        {shown.map((item) => (
          <Card
            key={item.id}
            item={item}
            favorite={favorites.has(item.id)}
            onOpen={onOpen}
            onToggleFavorite={onToggleFavorite}
            uniform={mode === "grid"}
          />
        ))}
      </div>

      {limit < items.length ? (
        <div ref={sentinel} className="flex h-24 items-center justify-center gap-2 text-white/30">
          <Loader2 className="size-4 animate-spin" />
          <span className="mono-label">Loading more</span>
        </div>
      ) : (
        <p className="py-14 text-center mono-label text-white/20">
          End of the wall · {items.length.toLocaleString()} pieces
        </p>
      )}
    </>
  );
}
