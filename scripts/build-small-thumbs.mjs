// Derives 360px-wide variants from the existing 720px thumbs for mobile srcsets.
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "public", "thumbs");
const OUT = path.join(SRC, "s");

await fs.mkdir(OUT, { recursive: true });
const files = (await fs.readdir(SRC)).filter((f) => f.endsWith(".webp"));
let done = 0;
const t0 = Date.now();

const queue = files.slice();
async function worker() {
  for (;;) {
    const file = queue.pop();
    if (!file) return;
    const out = path.join(OUT, file);
    try {
      const stat = await fs.stat(out);
      if (stat.size > 0) continue;
    } catch {}
    try {
      const buf = await sharp(path.join(SRC, file))
        .resize({ width: 360, withoutEnlargement: true })
        .webp({ quality: 68, effort: 3 })
        .toBuffer();
      await fs.writeFile(out, buf);
    } catch (e) {
      console.warn("skip", file, String(e).slice(0, 80));
    }
    if (++done % 200 === 0) console.log(`  ${done}/${files.length}`);
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
console.log(`done ${done} new variants in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
