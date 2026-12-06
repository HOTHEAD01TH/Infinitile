import sharp from "sharp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Only fetch from the CDNs these wallpaper APIs actually serve from. */
const ALLOWED = [
  "wallhaven.cc",
  "picsum.photos",
  "openverse.org",
  "images.unsplash.com",
  "plus.unsplash.com",
  "images.pexels.com",
  "cdn.pixabay.com",
  "pixabay.com",
  "staticflickr.com",
  "live.staticflickr.com",
  "upload.wikimedia.org",
  "commons.wikimedia.org",
  "images.metmuseum.org",
];

const MAX_BYTES = 60 * 1024 * 1024;
const MAX_DIM = 7680;

function hostAllowed(host: string) {
  return ALLOWED.some((d) => host === d || host.endsWith(`.${d}`));
}

const clampDim = (v: string | null) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), MAX_DIM) : 0;
};

const safeName = (v: string | null, fallback: string) => {
  const cleaned = (v ?? "")
    .replace(/[^\w\-. ]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 70);
  return cleaned || fallback;
};

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const raw = sp.get("u");
  if (!raw) return new Response("Missing u", { status: 400 });

  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return new Response("Bad url", { status: 400 });
  }
  if (target.protocol !== "https:" || !hostAllowed(target.hostname)) {
    return new Response("Host not allowed", { status: 403 });
  }

  const download = sp.get("download") === "1";
  const w = clampDim(sp.get("w"));
  const h = clampDim(sp.get("h"));
  const format = sp.get("format") === "jpeg" || download ? "jpeg" : "webp";
  const fitParam = sp.get("fit");
  const fit = fitParam === "contain" || fitParam === "inside" ? fitParam : "cover";

  const base = safeName(sp.get("name"), path_basename(target));
  const filename = download ? `${base}-infinitile.${format === "jpeg" ? "jpg" : "webp"}` : base;
  const disposition = `${download ? "attachment" : "inline"}; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`;

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      headers: { "User-Agent": "Infinitile/1.0", Accept: "image/*" },
      next: { revalidate: 86400 },
    });
  } catch {
    return new Response("Upstream fetch failed", { status: 502 });
  }
  if (!upstream.ok) return new Response("Upstream error", { status: 502 });

  const declared = Number(upstream.headers.get("content-length") ?? 0);
  if (declared && declared > MAX_BYTES) return new Response("Image too large", { status: 413 });

  let input: Buffer;
  try {
    input = Buffer.from(await upstream.arrayBuffer());
  } catch {
    return new Response("Upstream read failed", { status: 502 });
  }
  if (input.byteLength > MAX_BYTES) return new Response("Image too large", { status: 413 });

  // Pass originals straight through when no size was asked for.
  if (!w && !h) {
    const type = upstream.headers.get("content-type") ?? "application/octet-stream";
    return new Response(new Uint8Array(input), {
      headers: {
        "Content-Type": type,
        "Content-Length": String(input.byteLength),
        "Content-Disposition": disposition,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  }

  try {
    const out = await sharp(input, { failOn: "none", limitInputPixels: false })
      .rotate()
      .resize({ width: w || undefined, height: h || undefined, fit, withoutEnlargement: true })
      .toFormat(format === "jpeg" ? "jpeg" : "webp", { quality: download ? 92 : 80 })
      .toBuffer();

    return new Response(new Uint8Array(out), {
      headers: {
        "Content-Type": format === "jpeg" ? "image/jpeg" : "image/webp",
        "Content-Length": String(out.byteLength),
        "Content-Disposition": disposition,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return new Response("Could not process image", { status: 422 });
  }
}

function path_basename(url: URL) {
  const name = url.pathname.split("/").filter(Boolean).pop() ?? "wallpaper";
  return safeName(decodeURIComponent(name).replace(/\.[a-z0-9]+$/i, ""), "wallpaper");
}
