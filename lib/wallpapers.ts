import fs from "node:fs";
import path from "node:path";

export type Wallpaper = {
  id: number;
  c: string; // category slug
  f: string; // file name inside the category folder
  t: 0 | 1; // 0 = image, 1 = video
  w: number;
  h: number;
  s: number; // bytes
  p: string; // placeholder colour
  d?: number; // video duration (seconds)
};

export type Category = { slug: string; name: string; count: number };

export type Manifest = {
  generatedAt: string;
  total: number;
  categories: Category[];
  items: Wallpaper[];
};

export const WALLPAPER_ROOT = process.cwd();

let cached: Manifest | null = null;

export function getManifest(): Manifest {
  if (cached) return cached;
  const file = path.join(WALLPAPER_ROOT, "public", "data", "wallpapers.json");
  const raw = fs.readFileSync(file, "utf8");
  cached = JSON.parse(raw) as Manifest;
  return cached;
}

export function thumbUrl(id: number) {
  return `/thumbs/${id}.webp`;
}

export function fullUrl(id: number) {
  return `/api/img/${id}`;
}

export const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
};

export function resolveFile(item: Wallpaper) {
  const abs = path.join(WALLPAPER_ROOT, item.c, item.f);
  // guard against path traversal from a tampered manifest
  if (!abs.startsWith(WALLPAPER_ROOT + path.sep)) return null;
  return abs;
}

export function humanBytes(bytes: number) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
