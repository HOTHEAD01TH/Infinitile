"use client";

import Link from "next/link";
import { Globe2, Grid2x2, Heart, KeyRound, LayoutGrid, Shuffle, Sparkles } from "lucide-react";
import { cn } from "cn";
import type { Category } from "@/lib/wallpapers";
import { humanTotal } from "@/lib/media";
import { PROVIDERS } from "@/lib/providers";
import { LogoMark } from "@/components/site/logo-mark";

export type SidebarNavProps = {
  categories: Category[];
  active: string | null;
  onSelect: (slug: string | null) => void;
  onFavorites: () => void;
  onlyFavorites: boolean;
  favoritesCount: number;
  total: number;
  totalBytes: number;
  onRandom: () => void;
  onNavigate?: () => void;
  source: string | null;
  onSource: (slug: string | null) => void;
};

export function SidebarNav({
  categories,
  active,
  onSelect,
  onFavorites,
  onlyFavorites,
  favoritesCount,
  total,
  totalBytes,
  onRandom,
  onNavigate,
  source,
  onSource,
}: SidebarNavProps) {
  const pick = (slug: string | null) => {
    onSelect(slug);
    onNavigate?.();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between px-4 pb-3 pt-5">
        <Link
          href="/"
          onClick={onNavigate}
          className="group flex items-center gap-2.5"
          aria-label="Infinitile home"
        >
          <LogoMark className="h-6 w-6" />
          <span className="text-[14px] font-medium tracking-tight">Infinitile</span>
        </Link>
        <span className="mono-label text-white/25">v1</span>
      </div>

      <div className="px-3 pb-2">
        <button
          onClick={() => {
            onRandom();
            onNavigate?.();
          }}
          className="flex w-full items-center gap-2.5 rounded-md border border-white/10 bg-white/[0.03] px-3 py-2 text-[13px] text-white/70 transition-colors hover:border-white/20 hover:text-white"
        >
          <Shuffle className="size-3.5 text-[var(--brand)]" />
          Surprise me
          <span className="mono-label ml-auto text-white/25">R</span>
        </button>
      </div>

      <nav className="px-2 pb-1">
        <p className="mono-label px-2 pb-1.5 pt-3 text-white/25">Library</p>
        <button
          onClick={() => pick(null)}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-[13px] transition-colors",
            !onlyFavorites && !active && !source
              ? "bg-white/[0.07] text-white"
              : "text-white/55 hover:bg-white/[0.04] hover:text-white/90",
          )}
        >
          <LayoutGrid className="size-4 opacity-70" />
          All wallpapers
          <span className="ml-auto font-mono text-[11px] text-white/30">
            {total.toLocaleString()}
          </span>
        </button>
        <button
          onClick={() => {
            onFavorites();
            onNavigate?.();
          }}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-[13px] transition-colors",
            onlyFavorites
              ? "bg-white/[0.07] text-white"
              : "text-white/55 hover:bg-white/[0.04] hover:text-white/90",
          )}
        >
          <Heart
            className={cn("size-4", onlyFavorites ? "text-[var(--brand)]" : "opacity-70")}
          />
          Favorites
          <span className="ml-auto font-mono text-[11px] text-white/30">{favoritesCount}</span>
        </button>
      </nav>

      <div className="mt-1 border-t border-white/[0.06] px-2 pb-1 pt-2">
        <div className="flex items-baseline justify-between px-2 pb-1.5">
          <p className="mono-label text-white/25">Live sources</p>
          <p className="mono-label text-white/20">API</p>
        </div>
        {PROVIDERS.map((p) => {
          const isActive = source === p.slug;
          const needsKey = Boolean(p.keyName);
          return (
            <button
              key={p.slug}
              onClick={() => {
                onSource(p.slug);
                onNavigate?.();
              }}
              title={p.blurb}
              className={cn(
                "group relative flex w-full items-center gap-2 rounded-md px-2 py-[7px] text-left text-[13px] transition-colors",
                isActive
                  ? "bg-white/[0.07] text-white"
                  : "text-white/50 hover:bg-white/[0.04] hover:text-white/90",
              )}
            >
              {isActive && (
                <span className="absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded-full bg-emerald-400" />
              )}
              <Globe2 className="size-3.5 opacity-50 transition-opacity group-hover:opacity-80" />
              <span className="truncate">{p.name}</span>
              {needsKey && (
                <KeyRound className="ml-auto size-3 shrink-0 text-white/20" aria-label="Needs an API key" />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-1 flex items-baseline justify-between border-t border-white/[0.06] px-4 pb-2 pt-3">
        <p className="mono-label text-white/25">Collections</p>
        <p className="mono-label text-white/20">{categories.length}</p>
      </div>

      <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4">
        {categories.map((c) => {
          const isActive = active === c.slug && !onlyFavorites;
          return (
            <button
              key={c.slug}
              onClick={() => pick(c.slug)}
              className={cn(
                "group relative flex w-full items-center gap-2 rounded-md px-2 py-[7px] text-left text-[13px] transition-colors",
                isActive
                  ? "bg-white/[0.07] text-white"
                  : "text-white/50 hover:bg-white/[0.04] hover:text-white/90",
              )}
            >
              {isActive && (
                <span className="absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded-full bg-[var(--brand)]" />
              )}
              <Grid2x2 className="size-3.5 opacity-0 transition-opacity group-hover:opacity-40" />
              <span className="truncate">{c.name}</span>
              <span className="ml-auto font-mono text-[11px] text-white/25">{c.count}</span>
            </button>
          );
        })}
      </div>

      <div className="border-t border-white/[0.07] px-4 py-3">
        <div className="flex items-center gap-1.5 text-white/30">
          <Sparkles className="size-3" />
          <span className="mono-label">
            {total.toLocaleString()} files · {humanTotal(totalBytes)}
          </span>
        </div>
      </div>
    </div>
  );
}
