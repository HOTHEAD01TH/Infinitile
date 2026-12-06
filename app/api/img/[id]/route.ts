import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import sharp from "sharp";
import { MIME, getManifest, resolveFile } from "@/lib/wallpapers";
import type { Wallpaper } from "@/lib/wallpapers";
import { REMOTE_MEDIA, originalUrl } from "@/lib/media-base";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_DIM = 7680;

/** When this host has no originals, send the client to the media host. */
const serveRemote = (item: Pick<Wallpaper, "c" | "f">) =>
  new Response(null, {
    status: 307,
    headers: {
      Location: originalUrl(item as Wallpaper),
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });

function num(v: string | null) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), MAX_DIM) : 0;
}

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id: rawId } = await ctx.params;
  const id = Number(rawId);
  const item = getManifest().items.find((i) => i.id === id);
  if (!item) return new Response("Not found", { status: 404 });

  // Serverless hosts do not carry the originals; redirect to the media host.
  if (REMOTE_MEDIA) return serveRemote(item);

  const abs = resolveFile(item);
  if (!abs) return new Response("Not found", { status: 404 });
  try {
    await fsp.access(abs);
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const url = new URL(req.url);
  const sp = url.searchParams;
  const w = num(sp.get("w"));
  const h = num(sp.get("h"));
  const fitParam = sp.get("fit");
  const fit = fitParam === "contain" || fitParam === "inside" ? fitParam : "cover";
  const download = sp.get("download") === "1";
  const ext = path.extname(item.f).toLowerCase();
  const baseName = path
    .basename(item.f, path.extname(item.f))
    .replace(/[^\w\-]+/g, "-")
    .slice(0, 60) || `infinitile-${item.id}`;

  const outName = (suffix: string, extension: string) =>
    `${baseName}${suffix}-infinitile.${extension}`;

  const disposition = (filename: string) =>
    `${download ? "attachment" : "inline"}; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`;

  // No transform requested → stream the original file untouched.
  if ((!w && !h) || item.t === 1 || ext === ".gif") {
    const mime = MIME[ext] ?? "application/octet-stream";
    const stat = await fsp.stat(abs);
    const stream = Readable.toWeb(fs.createReadStream(abs)) as ReadableStream;
    return new Response(stream, {
      headers: {
        "Content-Type": mime,
        "Content-Length": String(stat.size),
        "Content-Disposition": disposition(
          download ? `${baseName}-infinitile${ext}` : item.f,
        ),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  }

  const format = sp.get("format") === "webp" || !download ? "webp" : "jpeg";
  let pipeline = sharp(abs, { failOn: "none", limitInputPixels: false }).rotate();

  const srcMeta = await pipeline.metadata();
  const srcW = srcMeta.width ?? item.w;
  const srcH = srcMeta.height ?? item.h;

  if (w || h) {
    pipeline = pipeline.resize({
      width: w || undefined,
      height: h || undefined,
      fit,
      withoutEnlargement: true,
      background: { r: 8, g: 8, b: 10, alpha: 1 },
    });
  }

  const quality = download ? 92 : 80;
  const buf =
    format === "jpeg"
      ? await pipeline.jpeg({ quality, mozjpeg: true, chromaSubsampling: "4:4:4" }).toBuffer()
      : await pipeline.webp({ quality, effort: 4 }).toBuffer();

  const suffix = `${w ? `-${w}x${h || Math.round((srcH / srcW) * w)}` : ""}`;
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": format === "jpeg" ? "image/jpeg" : "image/webp",
      "Content-Length": String(buf.byteLength),
      "Content-Disposition": disposition(
        download ? outName(suffix, format === "jpeg" ? "jpg" : "webp") : item.f,
      ),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Source-Px": `${srcW}x${srcH}`,
    },
  });
}
