"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Shuffle } from "lucide-react";
import { InfiniteImageField } from "@/components/ui/infinite-image-field";
import { LogoMark } from "@/components/site/logo-mark";
import { GitHubStar } from "@/components/site/github-star";
import type { Category } from "@/lib/wallpapers";

function useTileSize() {
  const [size, setSize] = useState({ w: 280, h: 176, gap: 16 });

  useEffect(() => {
    const calc = () => {
      const vw = window.innerWidth;
      if (vw < 640) {
        const tw = Math.round(Math.min(170, Math.max(118, vw * 0.4)));
        setSize({ w: tw, h: Math.round(tw * 1.18), gap: 10 });
      } else if (vw < 1024) {
        setSize({ w: 236, h: 148, gap: 14 });
      } else {
        const tw = Math.round(Math.min(320, Math.max(250, vw * 0.19)));
        setSize({ w: tw, h: Math.round(tw * 0.63), gap: 18 });
      }
    };
    calc();
    let raf = 0;
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(calc);
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return size;
}

export function LandingHero({
  images,
  categories,
  total,
}: {
  images: string[];
  categories: Category[];
  total: number;
}) {
  const { w, h, gap } = useTileSize();
  const [touch, setTouch] = useState(false);
  const [tileImages, setTileImages] = useState(images);

  useEffect(() => {
    const narrow = window.matchMedia("(max-width: 640px)").matches;
    setTouch(window.matchMedia("(hover: none)").matches);
    // Phones only need the 360px variants: a third of the bytes, same look.
    if (narrow) setTileImages(images.map((src) => src.replace("/thumbs/", "/thumbs/s/")));
  }, [images]);

  const chips = useMemo(() => categories.slice(0, 24), [categories]);

  return (
    <section className="relative isolate flex h-[100svh] min-h-[560px] w-full flex-col overflow-hidden bg-[#08080a]">
      {/* The infinite field */}
      <div className="absolute inset-0 -z-10">
        <InfiniteImageField
          images={tileImages}
          imageWidth={w}
          imageHeight={h}
          gap={gap}
          borderRadius={10}
          maxSpeed={touch ? 0.55 : 2.4}
          smoothing={0.05}
          autoDrift
          opacity={0.92}
        />
      </div>

      {/* Legibility scrims */}
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(120%_90%_at_50%_10%,transparent_0%,rgba(8,8,10,0.35)_55%,rgba(8,8,10,0.86)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[62%] bg-gradient-to-t from-[#08080a] via-[#08080a]/85 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-40 bg-gradient-to-b from-[#08080a]/90 to-transparent" />
      <div
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.055] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />

      {/* Top bar */}
      <header className="relative z-10 flex items-center justify-between px-5 py-4 sm:px-8 sm:py-6">
        <Link href="/" className="group flex items-center gap-2.5" aria-label="Infinitile home">
          <LogoMark />
          <span className="text-[15px] font-medium tracking-[-0.01em] text-white">
            Infinitile
          </span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <GitHubStar />
          <Link
            href="/browse"
            className="group inline-flex h-9 items-center gap-2 rounded-full border border-white/15 bg-white/5 pl-4 pr-3 text-[13px] font-medium text-white backdrop-blur-md transition-colors hover:bg-white/12"
          >
            Browse
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </header>

      {/* Bottom-anchored hero content */}
      <div className="relative z-10 mt-auto px-5 pb-6 sm:px-8 sm:pb-8">
        <div className="max-w-4xl">
          <p className="mono-label mb-4 flex items-center gap-2 text-white/45">
            <span className="inline-block size-1.5 rounded-full bg-[var(--brand)]" />
            Endless wallpaper library
          </p>

          <h1 className="text-[clamp(3.4rem,13vw,9.5rem)] font-medium leading-[0.84] tracking-[-0.05em] text-white">
            Infinitile
          </h1>

          <p className="mt-5 max-w-[48ch] text-[15px] leading-relaxed text-white/55 sm:text-base">
            Infinite wallpapers — {total.toLocaleString()} in the library across
            {" "}
            {categories.length} collections, plus live feeds from Wallhaven,
            Unsplash, Pexels and Pixabay. Move your cursor and the wall never
            ends.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/browse"
              className="group inline-flex h-12 items-center gap-2.5 rounded-full bg-white pl-6 pr-5 text-[14px] font-medium text-[#08080a] transition-transform duration-300 hover:-translate-y-0.5"
            >
              Browse wallpapers
              <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
            <Link
              href="/browse?random=1"
              className="inline-flex h-12 items-center gap-2.5 rounded-full border border-white/15 bg-white/5 px-5 text-[14px] font-medium text-white/85 backdrop-blur-md transition-colors hover:bg-white/10"
            >
              <Shuffle className="size-4" />
              Surprise me
            </Link>
          </div>
        </div>

        <p className="mono-label pointer-events-none absolute bottom-8 right-8 hidden text-white/25 lg:block">
          Cursor pans the field
        </p>
      </div>

      {/* Collection chips */}
      <div className="relative z-10 border-t border-white/10 bg-[#08080a]/40 backdrop-blur-md">
        <span className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-[#08080a] via-[#08080a]/70 to-transparent" />
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto px-5 py-3 pr-20 sm:px-8">
          <span className="mono-label shrink-0 pr-1 text-white/30">Collections</span>
          {chips.map((c) => (
            <Link
              key={c.slug}
              href={`/browse?c=${encodeURIComponent(c.slug)}`}
              className="group shrink-0 rounded-full border border-white/10 px-3 py-1.5 text-[12px] text-white/55 transition-colors hover:border-white/25 hover:text-white"
            >
              {c.name}
              <span className="ml-1.5 text-white/25 group-hover:text-white/45">{c.count}</span>
            </Link>
          ))}
          <Link
            href="/browse"
            className="ml-1 shrink-0 text-[12px] text-white/40 underline-offset-4 hover:text-white hover:underline"
          >
            all {categories.length}
          </Link>
        </div>
      </div>
    </section>
  );
}
