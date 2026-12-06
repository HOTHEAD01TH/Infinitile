import type { Wallpaper } from "./wallpapers";
import { getProvider } from "./providers";

/** A wallpaper that may come from a remote API instead of this repo. */
export type MediaItem = Wallpaper & {
  /** remote: grid thumbnail */
  tu?: string;
  /** remote: large preview, already sized by the provider */
  pv?: string;
  /** remote: original file */
  u?: string;
  /** remote: attribution / source page */
  page?: string;
  /** remote: author */
  a?: string;
  /** remote: provider slug */
  src?: string;
};

export type RemoteResult = {
  items: MediaItem[];
  hasMore: boolean;
  total?: number;
  note?: string;
};

const PER_PAGE = 24;
const UA = "Infinitile/1.0 (+wallpaper browser)";

export class ProviderError extends Error {
  code: "needs_key" | "rate_limited" | "failed" | "unknown_provider";
  status: number;
  constructor(code: ProviderError["code"], message?: string, status = 0) {
    super(message ?? code);
    this.code = code;
    this.status = status;
  }
}

async function getJson(url: string, headers: Record<string, string> = {}) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json", ...headers },
    next: { revalidate: 900 },
  });
  if (!res.ok) {
    let detail = "";
    try {
      detail = (await res.text()).replace(/\s+/g, " ").slice(0, 180);
    } catch {
      /* ignore */
    }
    const code = res.status === 429 ? "rate_limited" : "failed";
    throw new ProviderError(code, detail || `${res.status} ${res.statusText}`, res.status);
  }
  return res.json();
}

/**
 * Openverse rarely ships a usable thumbnail endpoint, so derive a small image
 * straight from the host's own CDN rules and only fall back to our resizer.
 */
const proxyImage = (url: string, w: number) =>
  `/api/online/file?u=${encodeURIComponent(url)}&w=${w}`;

/** Wikimedia only serves a fixed set of thumbnail widths (500 and 1280 are in it). */
function wikimediaThumb(u: URL, width: 500 | 1280): string | null {
  if (!u.hostname.endsWith("upload.wikimedia.org")) return null;
  const parts = u.pathname.split("/");
  const file = parts.at(-1) ?? "";
  const dir = parts.slice(0, -1).join("/");
  if (!file || !dir.includes("/commons/") || dir.includes("/thumb/")) return null;
  return `${u.origin}${dir.replace("/commons/", "/commons/thumb/")}/${file}/${width}px-${file}`;
}

function openverseThumb(url: string): string {
  try {
    const u = new URL(url);
    const wm = wikimediaThumb(u, 500);
    if (wm) return wm;
    if (u.hostname.endsWith("staticflickr.com")) return proxyImage(url, 640);
  } catch {
    /* fall through to the proxy */
  }
  return proxyImage(url, 640);
}

function openversePreview(url: string): string {
  try {
    const u = new URL(url);
    const wm = wikimediaThumb(u, 1280);
    if (wm) return wm;
    if (u.hostname.endsWith("staticflickr.com")) {
      return `${u.origin}${u.pathname.replace(/_[a-z]?\.jpg$/i, "_b.jpg")}`;
    }
  } catch {
    /* fall through to the proxy */
  }
  return proxyImage(url, 1600);
}

const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

/* ----------------------------- wallhaven ----------------------------- */

type WallhavenItem = {
  id: string;
  url: string;
  path: string;
  resolution: string;
  file_size: number;
  dimension_x: number;
  dimension_y: number;
  colors?: string[];
  thumbs: { large: string; original: string; small: string };
};

async function wallhaven(q: string, page: number): Promise<RemoteResult> {
  const params = new URLSearchParams({
    categories: "111",
    purity: "100",
    atleast: "1920x1080",
    page: String(page),
  });
  if (q) {
    params.set("q", q);
    params.set("sorting", "relevance");
    params.set("order", "desc");
  } else {
    params.set("sorting", "toplist");
    params.set("topRange", "1M");
  }
  const json = await getJson(`https://wallhaven.cc/api/v1/search?${params}`);
  const data = (json.data ?? []) as WallhavenItem[];
  const meta = (json.meta ?? {}) as { current_page?: number; last_page?: number };
  return {
    items: data.map((d) => ({
      id: -hash(d.id),
      c: "wallhaven",
      f: `wallhaven-${d.id}.jpg`,
      t: 0,
      w: d.dimension_x,
      h: d.dimension_y,
      s: d.file_size,
      p: d.colors?.[0] ?? "#161616",
      tu: d.thumbs.large,
      pv: d.thumbs.original,
      u: d.path,
      page: d.url,
      src: "wallhaven",
    })),
    hasMore: num(meta.current_page) < num(meta.last_page),
  };
}

/* ------------------------------ picsum ------------------------------- */

type PicsumItem = {
  id: string;
  author: string;
  width: number;
  height: number;
  url: string;
  download_url: string;
};

async function picsum(_q: string, page: number): Promise<RemoteResult> {
  const json = (await getJson(
    `https://picsum.photos/v2/list?page=${page}&limit=${PER_PAGE}`,
  )) as PicsumItem[];
  const items = Array.isArray(json) ? json : [];
  return {
    items: items.map((d) => ({
      id: -hash(`picsum${d.id}`),
      c: "picsum",
      f: `${d.author} #${d.id}.jpg`,
      t: 0,
      w: d.width,
      h: d.height,
      s: 0,
      p: "#161616",
      a: d.author,
      tu: `https://picsum.photos/id/${d.id}/480/300`,
      pv: `https://picsum.photos/id/${d.id}/1600/1000`,
      u: d.download_url,
      page: d.url,
      src: "picsum",
    })),
    hasMore: items.length === PER_PAGE,
    note: "Lorem Picsum serves a fixed curated set — pages are sequential, search is off.",
  };
}

/* ----------------------------- openverse ----------------------------- */

type OpenverseItem = {
  id: string;
  title?: string;
  creator?: string;
  url: string;
  thumbnail?: string;
  width?: number;
  height?: number;
  foreign_landing_url?: string;
};

async function openverse(q: string, page: number): Promise<RemoteResult> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: "20",
    mature: "false",
    size: "large",
  });
  params.set("q", q || "landscape wallpaper");
  const json = (await getJson(`https://api.openverse.org/v1/images/?${params}`)) as {
    results?: OpenverseItem[];
    page_count?: number;
    page?: number;
    result_count?: number;
  };
  const items = json.results ?? [];
  return {
    items: items.map((d) => ({
      id: -hash(`openverse${d.id}`),
      c: "openverse",
      f: `${(d.title || d.id).replace(/[^\w]+/g, "-").slice(0, 60)}.jpg`,
      t: 0,
      w: num(d.width),
      h: num(d.height),
      s: 0,
      p: "#161616",
      a: d.creator,
      tu: openverseThumb(d.url),
      pv: openversePreview(d.url),
      u: d.url,
      page: d.foreign_landing_url,
      src: "openverse",
    })),
    hasMore: num(json.page) < num(json.page_count),
    total: json.result_count,
  };
}

/* ------------------------------ unsplash ----------------------------- */

type UnsplashItem = {
  id: string;
  width: number;
  height: number;
  color?: string;
  alt_description?: string | null;
  description?: string | null;
  urls: { raw: string; full: string; regular: string; small: string };
  user?: { name?: string };
  links?: { html?: string };
};

async function unsplash(q: string, page: number): Promise<RemoteResult> {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) throw new ProviderError("needs_key", "UNSPLASH_ACCESS_KEY is not set");
  const base = q
    ? `https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&orientation=landscape`
    : `https://api.unsplash.com/photos?order_by=popular&orientation=landscape`;
  const json = (await getJson(`${base}&page=${page}&per_page=${PER_PAGE}`, {
    Authorization: `Client-ID ${key}`,
  })) as { results?: UnsplashItem[]; total?: number; total_pages?: number };
  const items = json.results ?? [];
  return {
    items: items.map((d) => ({
      id: -hash(`unsplash${d.id}`),
      c: "unsplash",
      f: `${d.id}.jpg`,
      t: 0,
      w: d.width,
      h: d.height,
      s: 0,
      p: d.color ?? "#161616",
      a: d.user?.name,
      tu: d.urls.small,
      pv: d.urls.regular,
      u: d.urls.full,
      page: d.links?.html,
      src: "unsplash",
    })),
    hasMore: page < num(json.total_pages, page + 1),
    total: json.total,
  };
}

/* ------------------------------- pexels ------------------------------ */

type PexelsItem = {
  id: number;
  width: number;
  height: number;
  avg_color?: string;
  photographer?: string;
  url?: string;
  src: { original: string; large2x: string; medium: string; tiny: string };
};

async function pexels(q: string, page: number): Promise<RemoteResult> {
  const key = process.env.PEXELS_API_KEY;
  if (!key) throw new ProviderError("needs_key", "PEXELS_API_KEY is not set");
  const base = q
    ? `https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&orientation=landscape`
    : `https://api.pexels.com/v1/curated?`;
  const json = (await getJson(`${base}&page=${page}&per_page=${PER_PAGE}`, {
    Authorization: key,
  })) as { photos?: PexelsItem[]; total_results?: number; next_page?: string };
  const items = json.photos ?? [];
  return {
    items: items.map((d) => ({
      id: -hash(`pexels${d.id}`),
      c: "pexels",
      f: `pexels-${d.id}.jpg`,
      t: 0,
      w: d.width,
      h: d.height,
      s: 0,
      p: d.avg_color ?? "#161616",
      a: d.photographer,
      tu: d.src.medium,
      pv: d.src.large2x,
      u: d.src.original,
      page: d.url,
      src: "pexels",
    })),
    hasMore: Boolean(json.next_page),
    total: json.total_results,
  };
}

/* ------------------------------ pixabay ------------------------------ */

type PixabayItem = {
  id: number;
  pageURL: string;
  webformatURL: string;
  largeImageURL: string;
  imageWidth: number;
  imageHeight: number;
  user?: string;
};

async function pixabay(q: string, page: number): Promise<RemoteResult> {
  const key = process.env.PIXABAY_API_KEY;
  if (!key) throw new ProviderError("needs_key", "PIXABAY_API_KEY is not set");
  const params = new URLSearchParams({
    key,
    image_type: "photo",
    orientation: "horizontal",
    safesearch: "true",
    per_page: String(PER_PAGE),
    page: String(page),
    q: q || "wallpaper landscape",
  });
  const json = (await getJson(`https://pixabay.com/api/?${params}`)) as {
    hits?: PixabayItem[];
    totalHits?: number;
  };
  const items = json.hits ?? [];
  return {
    items: items.map((d) => ({
      id: -hash(`pixabay${d.id}`),
      c: "pixabay",
      f: `pixabay-${d.id}.jpg`,
      t: 0,
      w: d.imageWidth,
      h: d.imageHeight,
      s: 0,
      p: "#161616",
      a: d.user,
      tu: d.webformatURL,
      pv: d.largeImageURL,
      u: d.largeImageURL,
      page: d.pageURL,
      src: "pixabay",
    })),
    hasMore: page * PER_PAGE < num(json.totalHits),
    total: json.totalHits,
  };
}

/* ------------------------------ registry ----------------------------- */

const SEARCHERS: Record<string, (q: string, page: number) => Promise<RemoteResult>> = {
  wallhaven,
  picsum,
  openverse,
  unsplash,
  pexels,
  pixabay,
};

function hash(value: string) {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0;
  return Math.abs(h) % 2_000_000_000 || 1;
}

export async function searchProvider(
  slug: string,
  query: string,
  page: number,
): Promise<RemoteResult> {
  const provider = getProvider(slug);
  const searcher = SEARCHERS[slug];
  if (!provider || !searcher) throw new ProviderError("unknown_provider");
  if (provider.keyName && !process.env[provider.keyName]) {
    throw new ProviderError("needs_key", `${provider.keyName} is not set`);
  }
  const safePage = Math.max(1, Math.min(200, Math.round(page) || 1));
  try {
    return await searcher(query.slice(0, 120), safePage);
  } catch (err) {
    if (
      err instanceof ProviderError &&
      (err.status === 401 || err.status === 403) &&
      !provider.keyName
    ) {
      throw new ProviderError("failed", `${provider.name} rejected the request: ${err.message}`, err.status);
    }
    throw err;
  }
}
