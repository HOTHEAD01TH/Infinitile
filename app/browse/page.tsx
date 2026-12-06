import type { Metadata } from "next";
import { getManifest } from "@/lib/wallpapers";
import { BrowseShell } from "@/components/browse/browse-shell";

export const metadata: Metadata = {
  title: "Browse — Infinitile",
  description:
    "Browse every Infinitile collection, preview wallpapers at full resolution and download the size that fits your screen.",
};

export default async function BrowsePage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; w?: string }>;
}) {
  const sp = await searchParams;
  const manifest = getManifest();

  const requested = sp.c && manifest.categories.some((c) => c.slug === sp.c) ? sp.c : null;
  const w = Number(sp.w);
  const initialWallpaper = Number.isFinite(w) && w > 0 ? Math.round(w) : null;
  const totalBytes = manifest.items.reduce((sum, i) => sum + (i.s || 0), 0);

  return (
    <BrowseShell
      items={manifest.items}
      categories={manifest.categories}
      totalBytes={totalBytes}
      initialCategory={requested}
      initialWallpaper={initialWallpaper}
    />
  );
}
