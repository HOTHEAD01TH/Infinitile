import type { Wallpaper } from "./wallpapers";
import { REMOTE_MEDIA, originalUrl } from "./media-base";

export type { Wallpaper };
export type { MediaItem } from "./online";
export type { ProviderMeta } from "./providers";

export const thumb = (id: number) => `/thumbs/${id}.webp`;

export const previewSrc = (id: number, width = 1600) =>
  // Without the originals on disk the 720px thumbnail is the best preview we can serve.
  REMOTE_MEDIA ? thumb(id) : `/api/img/${id}?w=${width}`;

/** Full-size source for the lightbox. */
export const fullOf = (item: Wallpaper) => originalUrl(item);

/** Anything coming from a remote wallpaper API instead of this repo. */
export const isRemote = (item: Wallpaper) => Boolean((item as { u?: string }).u);

/** Grid thumbnail for local or remote items. */
export const thumbOf = (item: Wallpaper) =>
  (item as { tu?: string }).tu ?? thumb(item.id);

/** Large preview for local or remote items. */
export const previewOf = (item: Wallpaper, width = 1600) =>
  (item as { pv?: string }).pv ?? previewSrc(item.id, width);

/** Attribution page (remote) or a shareable deep link (local). */
export const shareLink = (item: Wallpaper) =>
  (item as { page?: string }).page ??
  `${typeof location !== "undefined" ? location.origin : ""}/browse?w=${item.id}`;

export const title = (item: Wallpaper) =>
  item.f
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const aspect = (item: Wallpaper) =>
  item.w && item.h ? item.w / item.h : 16 / 10;

export const dims = (item: Wallpaper) =>
  item.w && item.h ? `${item.w}×${item.h}` : "—";

export function humanBytes(bytes: number) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function humanTotal(bytes: number) {
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

export type DownloadTarget = {
  key: string;
  label: string;
  hint: string;
  w?: number;
  h?: number;
};

export const DOWNLOAD_TARGETS: DownloadTarget[] = [
  { key: "original", label: "Original", hint: "untouched file" },
  { key: "uhd", label: "Widescreen", hint: "3840 × 2160", w: 3840, h: 2160 },
  { key: "laptop", label: "Laptop", hint: "2560 × 1600", w: 2560, h: 1600 },
  { key: "phone", label: "Phone", hint: "1170 × 2532", w: 1170, h: 2532 },
];

export function downloadUrl(item: Wallpaper, target: DownloadTarget) {
  const remote = (item as { u?: string }).u;
  if (remote) {
    const params = new URLSearchParams({
      u: remote,
      name: title(item).replace(/[^\w\- ]+/g, "").trim().slice(0, 60) || "infinitile",
      download: "1",
    });
    if (target.w && target.h) {
      params.set("w", String(target.w));
      params.set("h", String(target.h));
      params.set("fit", "cover");
      params.set("format", "jpeg");
    }
    return `/api/online/file?${params.toString()}`;
  }
  if (item.t === 1 || !target.w || !target.h) {
    // Remote media has no server-side resize path, so hand out the original.
    return REMOTE_MEDIA ? originalUrl(item) : `/api/img/${item.id}?download=1`;
  }
  if (REMOTE_MEDIA) return originalUrl(item);
  return `/api/img/${item.id}?w=${target.w}&h=${target.h}&fit=cover&format=jpeg&download=1`;
}

export const categoryLabel = (slug: string) => {
  if (slug.includes(".")) return slug; // e.g. m-26.jp keeps its own spelling
  return slug.replace(/[-_]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
};
