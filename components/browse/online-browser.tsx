"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, KeyRound, Loader2, RotateCw } from "lucide-react";
import { WallpaperLightbox } from "@/components/browse/lightbox";
import { getProvider } from "@/lib/providers";
import { dims, thumbOf, title } from "@/lib/media";
import type { MediaItem } from "@/lib/online";

type Feed = {
  items: MediaItem[];
  page: number;
  hasMore: boolean;
  loading: boolean;
  error?: "needs_key" | "rate_limited" | "failed" | "unknown_provider";
  message?: string;
  total?: number;
  note?: string;
};

const EMPTY: Feed = { items: [], page: 0, hasMore: true, loading: true };
const NO_FAVORITES = new Set<number>();

export function OnlineBrowser({
  provider,
  query,
  onCount,
}: {
  provider: string;
  query: string;
  onCount: (count: number) => void;
}) {
  const [feed, setFeed] = useState<Feed>(EMPTY);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const pushedRef = useRef(false);
  const sentinel = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const meta = getProvider(provider);
  const onCountRef = useRef(onCount);
  onCountRef.current = onCount;

  const load = useCallback(
    async (page: number, replace: boolean) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setFeed((prev) => ({
        ...(replace ? EMPTY : prev),
        loading: true,
        error: undefined,
      }));

      try {
        const params = new URLSearchParams({ p: provider, page: String(page) });
        if (query.trim()) params.set("q", query.trim());
        const res = await fetch(`/api/online?${params}`, { signal: ctrl.signal });
        const data = (await res.json()) as {
          items?: MediaItem[];
          hasMore?: boolean;
          total?: number;
          note?: string;
          error?: Feed["error"];
          message?: string;
        };
        if (ctrl.signal.aborted) return;

        setFeed((prev) => {
          const items = replace ? (data.items ?? []) : [...prev.items, ...(data.items ?? [])];
          onCountRef.current(items.length);
          return {
            items,
            page,
            hasMore: Boolean(data.hasMore) && (data.items?.length ?? 0) > 0,
            loading: false,
            error: data.error,
            message: data.message,
            total: data.total,
            note: data.note,
          };
        });
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        setFeed((prev) => ({
          ...prev,
          loading: false,
          error: "failed",
          message: "Could not reach the provider.",
        }));
      }
    },
    [provider, query],
  );

  // New provider or search term → start again from page one.
  useEffect(() => {
    setFeed(EMPTY);
    void load(1, true);
    return () => abortRef.current?.abort();
  }, [load]);

  // Infinite scroll: append the next page when the sentinel appears.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || feed.loading || !feed.hasMore) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void load(feed.page + 1, false);
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [feed.page, feed.loading, feed.hasMore, load]);

  // Browser back closes the preview instead of leaving the dashboard.
  useEffect(() => {
    const onPop = () => {
      if (openIndex != null) {
        pushedRef.current = false;
        setOpenIndex(null);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [openIndex]);

  const openAt = (index: number, item: MediaItem) => {
    setOpenIndex(index);
    if (!pushedRef.current && item.page) {
      window.history.pushState({ infinitivePreview: item.id }, "", location.href);
      pushedRef.current = true;
    }
  };

  const close = () => {
    if (pushedRef.current) {
      pushedRef.current = false;
      window.history.back();
      return;
    }
    setOpenIndex(null);
  };

  const headline =
    feed.total != null
      ? `${feed.items.length.toLocaleString()} of ${feed.total.toLocaleString()}`
      : `${feed.items.length.toLocaleString()} loaded`;

  return (
    <div>
      {/* Provider strip */}
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-emerald-400/80" />
          <span className="text-[12px] font-medium text-white/80">Live feed</span>
        </span>
        <span className="mono-label text-white/30">{headline}</span>
        {feed.loading && <Loader2 className="size-3 animate-spin text-white/30" />}
        <span className="ml-auto flex items-center gap-3">
          <a
            href={meta?.docs}
            target="_blank"
            rel="noreferrer"
            className="mono-label text-white/25 underline-offset-4 hover:text-white/60 hover:underline"
          >
            {meta?.license ?? "Source"} ↗
          </a>
          <button
            onClick={() => void load(1, true)}
            aria-label="Refresh results"
            className="text-white/35 transition-colors hover:text-white"
          >
            <RotateCw className="size-3.5" />
          </button>
        </span>
      </div>

      {feed.error ? (
        <div className="mx-auto max-w-md rounded-xl border border-white/[0.08] bg-white/[0.02] px-5 py-8 text-center">
          <div className="mx-auto grid size-11 place-items-center rounded-full border border-white/10 bg-white/[0.03]">
            {feed.error === "needs_key" ? (
              <KeyRound className="size-4.5 text-white/45" />
            ) : (
              <AlertTriangle className="size-4.5 text-amber-400/70" />
            )}
          </div>
          <p className="mt-3 text-[14px] text-white/85">
            {feed.error === "needs_key"
              ? `${meta?.name ?? "This source"} needs a free API key`
              : feed.error === "rate_limited"
                ? "The provider is rate-limiting us"
                : "This source did not answer"}
          </p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-white/45">
            {feed.error === "needs_key" ? (
              <>
                Create a key at{" "}
                <a
                  href={meta?.docs}
                  target="_blank"
                  rel="noreferrer"
                  className="text-white/70 underline underline-offset-4"
                >
                  {meta?.docs?.replace("https://", "")}
                </a>{" "}
                then add{" "}
                <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[11.5px] text-white/80">
                  {meta?.keyName}
                </code>{" "}
                to <code className="font-mono text-[11.5px] text-white/70">.env.local</code> and
                restart the app.
              </>
            ) : (
              feed.message ?? "Try again in a moment, or pick another collection."
            )}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button
              onClick={() => void load(1, true)}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-white/15 px-4 text-[13px] text-white/75 transition-colors hover:bg-white/[0.06] hover:text-white"
            >
              <RotateCw className="size-3.5" /> Retry
            </button>
            {feed.error === "needs_key" && (
              <a
                href={meta?.docs}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center rounded-md bg-white px-4 text-[13px] font-medium text-[#08080a] hover:bg-white/90"
              >
                Get a key
              </a>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {feed.items.map((item, i) => (
              <button
                key={item.id}
                type="button"
                onClick={() => openAt(i, item)}
                className="group relative isolate aspect-[16/10] overflow-hidden rounded-lg border border-white/[0.055] bg-muted text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/70"
                aria-label={`Preview ${title(item)}`}
              >
                <img
                  src={thumbOf(item)}
                  alt={title(item)}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                  style={{ backgroundColor: item.p }}
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent px-2.5 pb-2 pt-9 opacity-0 transition-opacity group-hover:opacity-100">
                  <p className="truncate text-[11px] font-medium text-white/90">{title(item)}</p>
                  <p className="mono-label mt-0.5 truncate text-[10px] text-white/40">
                    {dims(item)}
                    {(item as { a?: string }).a ? ` · ${(item as { a?: string }).a}` : ""}
                  </p>
                </div>
              </button>
            ))}

            {feed.loading &&
              feed.items.length === 0 &&
              Array.from({ length: 10 }).map((_, i) => (
                <div
                  key={`sk-${i}`}
                  className="aspect-[16/10] animate-pulse rounded-lg border border-white/[0.05] bg-white/[0.04]"
                />
              ))}
          </div>

          {feed.note && feed.items.length > 0 && (
            <p className="mono-label mt-4 text-white/20">{feed.note}</p>
          )}

          {feed.hasMore ? (
            <div
              ref={sentinel}
              className="flex h-24 items-center justify-center gap-2 text-white/30"
            >
              <Loader2 className="size-4 animate-spin" />
              <span className="mono-label">Loading more</span>
            </div>
          ) : (
            feed.items.length > 0 && (
              <p className="mono-label py-14 text-center text-white/20">
                End of the live feed · {feed.items.length.toLocaleString()} pictures
              </p>
            )
          )}
        </>
      )}

      {openIndex != null && feed.items[openIndex] && (
        <WallpaperLightbox
          items={feed.items}
          index={openIndex}
          onIndexChange={setOpenIndex}
          onClose={close}
          favorites={NO_FAVORITES}
          onToggleFavorite={() => {}}
        />
      )}
    </div>
  );
}
