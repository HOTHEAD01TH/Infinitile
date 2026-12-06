"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Heart,
  Loader2,
  Maximize2,
  X,
} from "lucide-react";
import { cn } from "cn";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DOWNLOAD_TARGETS,
  categoryLabel,
  dims,
  downloadUrl,
  humanBytes,
  isRemote,
  previewOf,
  shareLink,
  title,
} from "@/lib/media";
import type { Wallpaper } from "@/lib/wallpapers";
import { getProvider } from "@/lib/providers";

export function WallpaperLightbox({
  items,
  index,
  onIndexChange,
  onClose,
  favorites,
  onToggleFavorite,
}: {
  items: Wallpaper[];
  index: number;
  onIndexChange: (i: number) => void;
  onClose: () => void;
  favorites: Set<number>;
  onToggleFavorite: (id: number) => void;
}) {
  const item = items[index];
  const [loaded, setLoaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [target, setTarget] = useState(DOWNLOAD_TARGETS[1]);
  const [targetsOpen, setTargetsOpen] = useState(false);
  const touchX = useRef<number | null>(null);

  const remote = item ? isRemote(item) : false;
  const provider = useMemo(() => (remote ? getProvider(item.c) : undefined), [remote, item?.c]);
  const open = Boolean(item);

  useEffect(() => {
    setLoaded(false);
    setTargetsOpen(false);
  }, [index]);

  // Keep the grid behind the preview from scrolling on touch devices.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const step = useCallback(
    (dir: 1 | -1) => {
      if (!items.length) return;
      setTargetsOpen(false);
      onIndexChange((index + dir + items.length) % items.length);
    },
    [index, items.length, onIndexChange],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        step(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        step(-1);
      } else if (e.key.toLowerCase() === "f" && item && !remote) {
        onToggleFavorite(item.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, step, item, onToggleFavorite, remote]);

  if (!item) return null;

  const favorite = favorites.has(item.id);

  const copyLink = async () => {
    const text = shareLink(item);
    const flash = () => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    };
    try {
      await navigator.clipboard.writeText(text);
      flash();
      return;
    } catch {
      /* fall back to the legacy path below */
    }
    try {
      const field = document.createElement("textarea");
      field.value = text;
      field.setAttribute("readonly", "");
      field.style.cssText = "position:fixed;top:-1000px;opacity:0";
      document.body.appendChild(field);
      field.select();
      document.execCommand("copy");
      field.remove();
      flash();
    } catch {
      /* clipboard blocked — ignore */
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="top-0! left-0! flex! h-[100dvh] w-screen! max-w-none! translate-x-0! translate-y-0! flex-col! gap-0! rounded-none! border-0! bg-[#07070a]/96 p-0! shadow-none! backdrop-blur-2xl sm:max-w-none! data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100"
      >
        <DialogTitle className="sr-only">{title(item)}</DialogTitle>
        <DialogDescription className="sr-only">
          Full resolution preview of {title(item)} in {categoryLabel(item.c)}.
        </DialogDescription>

        {/* Top bar */}
        <header className="flex shrink-0 items-center gap-3 border-b border-white/[0.07] px-3 py-2.5 sm:px-5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-white/90">{title(item)}</p>
            <p className="mono-label mt-0.5 truncate text-[10px] text-white/35">
              {categoryLabel(item.c)}
              {(item as { a?: string }).a ? ` · ${(item as { a?: string }).a}` : ""} ·{" "}
              {dims(item)}
              {item.s ? ` · ${humanBytes(item.s)}` : ""}
            </p>
          </div>
          <span className="mono-label hidden text-white/25 sm:block">
            {index + 1} / {items.length}
          </span>
          <button
            onClick={onClose}
            aria-label="Close preview"
            className="grid size-8 shrink-0 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </header>

        {/* Stage */}
        <div
          className="relative min-h-0 flex-1 overflow-hidden"
          onTouchStart={(e) => {
            touchX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const start = touchX.current;
            touchX.current = null;
            if (start == null) return;
            const delta = (e.changedTouches[0]?.clientX ?? start) - start;
            if (Math.abs(delta) > 55) step(delta < 0 ? 1 : -1);
          }}
        >
          {!loaded && (
            <div className="absolute inset-0 grid place-items-center">
              <Loader2 className="size-5 animate-spin text-white/25" />
            </div>
          )}

          <div className="absolute inset-0 flex items-center justify-center p-2 sm:p-8">
            {item.t === 1 ? (
              <video
                key={item.id}
                src={`/api/img/${item.id}`}
                autoPlay
                loop
                muted
                playsInline
                controls
                onLoadedData={() => setLoaded(true)}
                className="max-h-full max-w-full rounded-md bg-black"
              />
            ) : (
              <img
                key={`${item.id}-${index}`}
                src={previewOf(item, 1800)}
                alt={title(item)}
                decoding="async"
                onLoad={() => setLoaded(true)}
                onError={() => setLoaded(true)}
                className={cn(
                  "max-h-full max-w-full select-none rounded-md object-contain shadow-[0_20px_80px_-20px_rgba(0,0,0,0.9)] transition-opacity duration-300",
                  loaded ? "opacity-100" : "opacity-0",
                )}
                style={{ backgroundColor: item.p }}
                draggable={false}
              />
            )}
          </div>

          <button
            onClick={() => step(-1)}
            aria-label="Previous wallpaper"
            className="absolute left-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white/70 backdrop-blur-md transition hover:bg-black/70 hover:text-white sm:left-4 sm:size-11"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            onClick={() => step(1)}
            aria-label="Next wallpaper"
            className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white/70 backdrop-blur-md transition hover:bg-black/70 hover:text-white sm:right-4 sm:size-11"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>

        {/* Bottom rail — mirrors the top bar so the preview is framed on both sides */}
        <footer className="relative z-20 flex shrink-0 justify-center border-t border-white/[0.07] bg-[#07070a]/90 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md">
          <div className="relative flex items-center gap-1.5 rounded-2xl border border-white/[0.12] bg-[#0e0e12]/85 p-1.5 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.95)] backdrop-blur-xl">
            {targetsOpen && (
                            <>
                              <div className="fixed inset-0 z-40" onClick={() => setTargetsOpen(false)} />
                              <div className="absolute bottom-full left-1/2 z-50 mb-3 w-[min(17rem,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-xl border border-white/10 bg-[#131318] p-1 shadow-[0_28px_70px_-16px_rgba(0,0,0,0.95)]">
                                <p className="mono-label px-2.5 pb-1 pt-2 text-white/25">Download size</p>
                                {DOWNLOAD_TARGETS.map((t) => (
                                  <a
                                    key={t.key}
                                    href={downloadUrl(item, t)}
                                    onClick={() => setTargetsOpen(false)}
                                    className={cn(
                                      "flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] transition-colors hover:bg-white/[0.07]",
                                      t.key === target.key ? "text-white" : "text-white/65",
                                    )}
                                  >
                                    <span className="flex-1">{t.label}</span>
                                    <span className="mono-label text-white/30">{t.hint}</span>
                                    {t.key === target.key && <Check className="size-3.5 text-[var(--brand)]" />}
                                  </a>
                                ))}
                              </div>
                            </>
                          )}
            {/* Download + size picker */}
            <div className="relative flex">
              <a
                href={downloadUrl(item, target)}
                className="flex h-10 items-center gap-2 rounded-l-xl bg-white pl-3.5 pr-3 text-[12.5px] font-medium text-[#08080a] transition-colors hover:bg-white/90"
              >
                <Download className="size-4" />
                <span className="hidden min-[380px]:inline">Download</span>
                <span className="hidden text-[11px] font-normal text-black/45 md:inline">
                  {target.hint}
                </span>
              </a>
              <button
                onClick={() => setTargetsOpen((v) => !v)}
                aria-label="Choose resolution"
                aria-expanded={targetsOpen}
                className="grid h-10 w-9 place-items-center rounded-r-xl border-l border-black/10 bg-white text-[#08080a] transition-colors hover:bg-white/90"
              >
                <ChevronRight
                  className={cn(
                    "size-4 transition-transform",
                    targetsOpen ? "-rotate-90" : "rotate-90",
                  )}
                />
              </button>

            </div>

            <span className="mx-0.5 h-6 w-px shrink-0 bg-white/10" />

            {!remote && (
              <button
                onClick={() => onToggleFavorite(item.id)}
                aria-pressed={favorite}
                aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
                title={favorite ? "Saved" : "Save"}
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-xl transition-colors",
                  favorite
                    ? "bg-[var(--brand)]/15 text-[var(--brand)]"
                    : "text-white/65 hover:bg-white/10 hover:text-white",
                )}
              >
                <Heart className={cn("size-4", favorite && "fill-current")} />
              </button>
            )}

            <button
              onClick={copyLink}
              aria-label="Copy link"
              title="Copy link"
              className="grid size-10 shrink-0 place-items-center rounded-xl text-white/65 transition-colors hover:bg-white/10 hover:text-white"
            >
              {copied ? <Check className="size-4 text-emerald-400" /> : <ExternalLink className="size-4" />}
            </button>

            <a
              href={remote ? (item as { u?: string }).u : `/api/img/${item.id}`}
              target="_blank"
              rel="noreferrer"
              aria-label="Open the full size file"
              title="Open full size"
              className="grid size-10 shrink-0 place-items-center rounded-xl text-white/65 transition-colors hover:bg-white/10 hover:text-white"
            >
              <Maximize2 className="size-4" />
            </a>

            {remote && (item as { page?: string }).page && (
              <a
                href={(item as { page?: string }).page}
                target="_blank"
                rel="noreferrer"
                aria-label={`Open on ${provider?.name ?? "the source"}`}
                title={provider?.name ? `Open on ${provider.name}` : "Open source"}
                className="grid size-10 shrink-0 place-items-center rounded-xl text-white/65 transition-colors hover:bg-white/10 hover:text-white"
              >
                <ArrowUpRight className="size-4" />
              </a>
            )}

            <span className="mx-0.5 hidden h-6 w-px shrink-0 bg-white/10 sm:block" />

            <div className="hidden items-center sm:flex">
              <button
                onClick={() => step(-1)}
                aria-label="Previous wallpaper"
                className="grid size-10 place-items-center rounded-xl text-white/55 transition-colors hover:bg-white/10 hover:text-white"
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="mono-label px-1 text-white/25">
                {index + 1}/{items.length}
              </span>
              <button
                onClick={() => step(1)}
                aria-label="Next wallpaper"
                className="grid size-10 place-items-center rounded-xl text-white/55 transition-colors hover:bg-white/10 hover:text-white"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
