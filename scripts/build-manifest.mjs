// Builds public/data/wallpapers.json + public/thumbs/*.webp from the category folders.
// Usage: node scripts/build-manifest.mjs [--force]
import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import sharp from "sharp";

const pexec = promisify(execFile);
const ROOT = process.cwd();
const THUMB_DIR = path.join(ROOT, "public", "thumbs");
const DATA_DIR = path.join(ROOT, "public", "data");
const FORCE = process.argv.includes("--force");

const SKIP_DIRS = new Set([
  ".git", ".github", ".next", "node_modules", "app", "components", "lib",
  "hooks", "public", "scripts", "data", "images", "artifacts", "videos",
  "svgs", "types", "styles", "assets",
]);

const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"]);
const VIDEO_EXT = new Set([".mp4", ".webm", ".mov"]);

const log = (...a) => console.log(...a);

async function listCategories() {
  const entries = await fs.readdir(ROOT, { withFileTypes: true });
  return entries
    .filter((e) => e.isDirectory() && !e.name.startsWith(".") && !SKIP_DIRS.has(e.name))
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b));
}

async function ffprobe(file) {
  const { stdout } = await pexec("ffprobe", [
    "-v", "error", "-select_streams", "v:0",
    "-show_entries", "stream=width,height,duration",
    "-of", "json", file,
  ]);
  const s = JSON.parse(stdout).streams?.[0] ?? {};
  return {
    w: Number(s.width) || 0,
    h: Number(s.height) || 0,
    duration: Number(s.duration) || 0,
  };
}

async function videoThumb(file, out) {
  // grab a frame one second in, falling back to the first frame on short clips
  const grab = (ss) =>
    pexec("ffmpeg", [
      "-y", "-v", "error", "-ss", String(ss), "-i", file,
      "-frames:v", "1", "-vf", "scale=640:-2", out,
    ]);
  try {
    await grab(1);
  } catch {
    await grab(0);
  }
}

async function run() {
  await fs.mkdir(THUMB_DIR, { recursive: true });
  await fs.mkdir(DATA_DIR, { recursive: true });

  const cats = await listCategories();
  const items = [];
  let done = 0;
  let failed = 0;
  const totalStart = Date.now();

  for (const cat of cats) {
    const dir = path.join(ROOT, cat);
    let files;
    try {
      files = (await fs.readdir(dir)).filter((f) => !f.startsWith(".")).sort();
    } catch {
      continue;
    }
    const media = files.filter((f) => {
      const ext = path.extname(f).toLowerCase();
      return IMAGE_EXT.has(ext) || VIDEO_EXT.has(ext);
    });

    for (const file of media) {
      const ext = path.extname(file).toLowerCase();
      const isVideo = VIDEO_EXT.has(ext);
      const abs = path.join(dir, file);
      const id = items.length;
      const thumbAbs = path.join(THUMB_DIR, `${id}.webp`);
      const entry = { id, c: cat, f: file, t: isVideo ? 1 : 0, w: 0, h: 0, s: 0, p: "#161616" };

      try {
        const stat = await fs.stat(abs);
        entry.s = stat.size;
        let hasThumb = false;
        if (!FORCE) {
          try {
            await fs.access(thumbAbs);
            hasThumb = true;
          } catch {}
        }

        if (isVideo) {
          const meta = await ffprobe(abs).catch(() => ({ w: 0, h: 0, duration: 0 }));
          entry.w = meta.w;
          entry.h = meta.h;
          entry.d = Math.round(meta.duration);
          if (!hasThumb) await videoThumb(abs, thumbAbs);
        } else {
          let meta = { width: 0, height: 0 };
          try {
            meta = await sharp(abs, { animated: false }).metadata();
          } catch {
            // fall back: let sharp/imagemagick-free path fail quietly
          }
          entry.w = meta.width || 0;
          entry.h = meta.height || 0;

          if (!hasThumb) {
            const buf = await sharp(abs, { failOn: "none", limitInputPixels: false })
              .rotate()
              .resize({ width: 720, height: 720, fit: "inside", withoutEnlargement: true })
              .webp({ quality: 72, effort: 4 })
              .toBuffer();
            await fs.writeFile(thumbAbs, buf);
          }
          try {
            const { data } = await sharp(abs, { failOn: "none", limitInputPixels: false })
              .rotate()
              .resize(1, 1, { fit: "cover" })
              .raw()
              .toBuffer({ resolveWithObject: true });
            entry.p = "#" + [data[0], data[1], data[2]].map((v) => v.toString(16).padStart(2, "0")).join("");
          } catch {}
        }
      } catch (err) {
        failed++;
        log("  ! failed:", cat + "/" + file, String(err?.message ?? err).slice(0, 120));
      }

      items.push(entry);
      done++;
      if (done % 50 === 0) {
        const secs = ((Date.now() - totalStart) / 1000).toFixed(0);
        log(`  ${done}/${cat} (${secs}s) last=${file}`);
      }
    }
  }

  const categories = cats
    .map((c) => ({
      slug: c,
      name: c.includes(".") ? c : c.replace(/[-_]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()),
      count: items.filter((i) => i.c === c).length,
    }))
    .filter((c) => c.count > 0);

  const manifest = {
    generatedAt: new Date().toISOString(),
    total: items.length,
    categories,
    items,
  };

  await fs.writeFile(path.join(DATA_DIR, "wallpapers.json"), JSON.stringify(manifest));
  log(`\nDone: ${items.length} wallpapers, ${categories.length} categories, ${failed} failures, ${((Date.now() - totalStart) / 1000).toFixed(0)}s`);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
