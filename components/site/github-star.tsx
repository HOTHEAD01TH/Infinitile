"use client";

import { useEffect, useState } from "react";
import { cn } from "cn";

export const GITHUB_REPO = "HOTHEAD01TH/Infinitile";
export const GITHUB_URL = `https://github.com/${GITHUB_REPO}`;

/** Official GitHub mark (16×16, currentColor). */
export function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={cn("size-4", className)} fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

const formatStars = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n);

export function GitHubStar({ className }: { className?: string }) {
  const [stars, setStars] = useState<number | null>(null);

  // Unauthenticated public endpoint (CORS-friendly), so the repo stays static.
  useEffect(() => {
    let cancelled = false;
    fetch(`https://api.github.com/repos/${GITHUB_REPO}`, {
      headers: { Accept: "application/vnd.github+json" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { stargazers_count?: number } | null) => {
        if (!cancelled && typeof data?.stargazers_count === "number") {
          setStars(data.stargazers_count);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <a
      href={GITHUB_URL}
      target="_blank"
      rel="noreferrer"
      aria-label="Star Infinitile on GitHub"
      className={cn(
        "group/gh inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] pl-2.5 pr-2 text-[13px] font-medium text-white/85 backdrop-blur-md transition-colors hover:border-white/30 hover:bg-white/[0.13] hover:text-white",
        className,
      )}
    >
      <GitHubMark className="size-4 shrink-0 transition-transform duration-300 group-hover/gh:-rotate-12" />
      <span className="flex items-center gap-1.5">
        <svg viewBox="0 0 16 16" aria-hidden className="size-3 fill-current opacity-70">
          <path d="M8 1.15l1.84 4.29 4.63.4-3.5 3.06 1.04 4.53L8 11.1l-4.01 2.33 1.04-4.53-3.5-3.06 4.63-.4L8 1.15Z" />
        </svg>
        <span className="hidden min-[420px]:inline">Star on GitHub</span>
      </span>
      {stars !== null && stars > 0 && (
        <span className="inline-flex items-center rounded-full bg-black/45 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-white/70">
          {formatStars(stars)}
        </span>
      )}
    </a>
  );
}
