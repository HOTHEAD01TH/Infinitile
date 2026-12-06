import { getManifest, thumbUrl } from "@/lib/wallpapers";
import { LandingHero } from "@/components/landing/hero";

export const dynamic = "force-static";

/** Pick a deterministic, varied sample: a couple of landscape pieces per collection. */
function sampleImages() {
  const { items } = getManifest();
  const byCat = new Map<string, typeof items>();
  for (const item of items) {
    if (item.t === 1 || !item.w || !item.h) continue;
    if (item.w / item.h < 1.05) continue; // landscape reads better as a tile
    const list = byCat.get(item.c) ?? [];
    if (list.length < 3) list.push(item);
    byCat.set(item.c, list);
  }

  const picked: number[] = [];
  const cats = [...byCat.keys()];
  for (let round = 0; round < 3; round++) {
    cats.forEach((cat, i) => {
      const list = byCat.get(cat);
      if (!list) return;
      const item = list[(round + i) % list.length];
      if (item && !picked.includes(item.id)) picked.push(item.id);
      if (picked.length >= 42) return;
    });
  }

  return picked.slice(0, 42).map(thumbUrl);
}

export default function Home() {
  const manifest = getManifest();
  return (
    <main>
      <LandingHero
        images={sampleImages()}
        categories={manifest.categories}
        total={manifest.total}
      />
    </main>
  );
}
