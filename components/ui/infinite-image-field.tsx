"use client";

import { cn } from "cn";
import { useCallback, useEffect, useRef } from "react";

export interface InfiniteImageFieldProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
  className?: string;
  images?: string[];
  imageWidth?: number;
  imageHeight?: number;
  gap?: number;
  maxSpeed?: number;
  smoothing?: number;
  borderRadius?: number;
  /** How each photo fills its tile. */
  fit?: "cover" | "contain" | "stretch";
  /** Keep the wall gliding when the pointer is away (used on touch screens). */
  autoDrift?: boolean;
  /** Base opacity of the tiles, 0–1. */
  opacity?: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const clampedR = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + clampedR, y);
  ctx.lineTo(x + w - clampedR, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + clampedR);
  ctx.lineTo(x + w, y + h - clampedR);
  ctx.quadraticCurveTo(x + w, y + h, x + w - clampedR, y + h);
  ctx.lineTo(x + clampedR, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - clampedR);
  ctx.lineTo(x, y + clampedR);
  ctx.quadraticCurveTo(x, y, x + clampedR, y);
  ctx.closePath();
}

export function InfiniteImageField({
  className,
  images = [],
  imageWidth = 200,
  imageHeight = 280,
  gap = 28,
  maxSpeed = 5,
  smoothing = 0.07,
  borderRadius = 0,
  fit = "cover",
  autoDrift = false,
  opacity = 1,
  ...rest
}: InfiniteImageFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const dimsRef = useRef({ w: 0, h: 0 });
  const camRef = useRef({ x: 0, y: 0 });
  const velRef = useRef({ x: 0, y: 0 });
  const mouseRef = useRef({ x: 0.5, y: 0.5 });
  const isInsideRef = useRef(false);
  const runningRef = useRef(true);
  const rafRef = useRef(0);
  const timeRef = useRef(0);
  const reduceRef = useRef(false);
  const tileCacheRef = useRef<{ key: string; map: Map<number, HTMLCanvasElement> }>({
    key: "",
    map: new Map(),
  });
  const propsRef = useRef({ imageWidth, imageHeight, gap, maxSpeed, smoothing, borderRadius, fit, autoDrift, opacity });

  propsRef.current = { imageWidth, imageHeight, gap, maxSpeed, smoothing, borderRadius, fit, autoDrift, opacity };

  // Decode the tiles once; the draw loop only ever touches ready bitmaps.
  useEffect(() => {
    let cancelled = false;
    const imgs = images.map((src) => {
      const img = new Image();
      img.decoding = "async";
      img.src = src;
      return img;
    });
    imagesRef.current = imgs;
    if (imgs[0]) {
      void imgs[0].decode?.().catch(() => {});
    }
    return () => {
      cancelled = true;
      if (cancelled) imagesRef.current = [];
    };
  }, [images]);

  /** Scale + round each photo once at tile size so the loop is pure blits. */
  const getTile = useCallback(
    (
      img: HTMLImageElement | undefined,
      idx: number,
      tw: number,
      th: number,
      radius: number,
      fitMode: "cover" | "contain" | "stretch",
    ) => {
      if (!img || !img.complete || img.naturalWidth === 0) return null;
      const scale = Math.min(window.devicePixelRatio || 1, 1.5);
      const key = `${tw}x${th}|${radius}|${fitMode}|${scale}`;
      const cache = tileCacheRef.current;
      if (cache.key !== key) {
        cache.key = key;
        cache.map.clear();
      }
      const hit = cache.map.get(idx);
      if (hit) return hit;

      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(tw * scale));
      c.height = Math.max(1, Math.round(th * scale));
      const g = c.getContext("2d");
      if (!g) return null;

      g.scale(scale, scale);
      drawRoundedRect(g, 0, 0, tw, th, radius);
      g.clip();

      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      if (fitMode === "stretch") {
        g.drawImage(img, 0, 0, tw, th);
      } else {
        const ratio =
          fitMode === "cover" ? Math.max(tw / iw, th / ih) : Math.min(tw / iw, th / ih);
        const dw = iw * ratio;
        const dh = ih * ratio;
        g.drawImage(img, (tw - dw) / 2, (th - dh) / 2, dw, dh);
      }

      cache.map.set(idx, c);
      return c;
    },
    [],
  );

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const p = propsRef.current;
    const { w: W, h: H } = dimsRef.current;
    const dtScale = 1;
    timeRef.current += 0.008 * dtScale;

    const cellW = p.imageWidth + p.gap;
    const cellH = p.imageHeight + p.gap;

    // Target velocity: pointer offset from centre, or a slow drift when idle.
    let tx = 0;
    let ty = 0;
    if (isInsideRef.current) {
      tx = (mouseRef.current.x - 0.5) * 2 * p.maxSpeed;
      ty = (mouseRef.current.y - 0.5) * 2 * p.maxSpeed;
    } else if (p.autoDrift) {
      const t = timeRef.current;
      tx = Math.sin(t * 0.9) * p.maxSpeed * 0.55 + Math.sin(t * 0.31) * p.maxSpeed * 0.35;
      ty = Math.cos(t * 0.63) * p.maxSpeed * 0.45 + Math.cos(t * 0.24) * p.maxSpeed * 0.3;
    }

    velRef.current.x += (tx - velRef.current.x) * p.smoothing;
    velRef.current.y += (ty - velRef.current.y) * p.smoothing;
    camRef.current.x += velRef.current.x;
    camRef.current.y += velRef.current.y;

    const camX = camRef.current.x;
    const camY = camRef.current.y;

    if (W > 0 && H > 0) {
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = p.opacity;

      const colMin = Math.floor((camX - W / 2) / cellW) - 1;
      const colMax = Math.ceil((camX + W / 2) / cellW) + 1;
      const rowMin = Math.floor((camY - H / 2) / cellH) - 1;
      const rowMax = Math.ceil((camY + H / 2) / cellH) + 1;

      const imgs = imagesRef.current;
      const numImages = imgs.length;

      if (numImages > 0) {
        for (let row = rowMin; row <= rowMax; row++) {
          for (let col = colMin; col <= colMax; col++) {
            const sx = col * cellW - camX + W / 2 - p.imageWidth / 2;
            const sy = row * cellH - camY + H / 2 - p.imageHeight / 2;

            const imgIdx = Math.abs(col * 7 + row * 13 + ((col * row * 3) | 0)) % numImages;
            const img = imgs[imgIdx];
            const tile = getTile(img, imgIdx, p.imageWidth, p.imageHeight, p.borderRadius, p.fit);

            if (tile) {
              // pre-scaled + pre-rounded bitmap: one blit per tile
              ctx.drawImage(tile, sx, sy, p.imageWidth, p.imageHeight);
            } else {
              drawRoundedRect(ctx, sx, sy, p.imageWidth, p.imageHeight, p.borderRadius);
              ctx.save();
              ctx.clip();
              ctx.fillStyle = "rgba(255,255,255,0.035)";
              ctx.fillRect(sx, sy, p.imageWidth, p.imageHeight);
              ctx.restore();
            }

            ctx.save();
            drawRoundedRect(ctx, sx, sy, p.imageWidth, p.imageHeight, p.borderRadius);
            ctx.strokeStyle = "rgba(255,255,255,0.07)";
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.restore();
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    if (runningRef.current && !reduceRef.current) rafRef.current = requestAnimationFrame(draw);
  }, [getTile]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let dprCap = reduce ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      dprCap = reduce ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      const rect = wrap.getBoundingClientRect();
      dimsRef.current = { w: rect.width, h: rect.height };
      canvas.width = Math.max(1, Math.round(rect.width * dprCap));
      canvas.height = Math.max(1, Math.round(rect.height * dprCap));
      canvas.style.width = `${rect.width}px`;
      canvas.style.height = `${rect.height}px`;
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.setTransform(dprCap, 0, 0, dprCap, 0, 0);
    };

    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      mouseRef.current = {
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height,
      };
      isInsideRef.current = e.pointerType === "mouse";
    };
    const onEnter = () => {
      isInsideRef.current = true;
    };
    const onLeave = () => {
      isInsideRef.current = false;
    };

    canvas.addEventListener("pointermove", onMove, { passive: true });
    canvas.addEventListener("pointerenter", onEnter);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointercancel", onLeave);

    // Stop the loop entirely while hidden or scrolled away — no idle CPU cost.
    const start = () => {
      if (runningRef.current) return;
      runningRef.current = true;
      rafRef.current = requestAnimationFrame(draw);
    };
    const stop = () => {
      runningRef.current = false;
      cancelAnimationFrame(rafRef.current);
    };

    const io = new IntersectionObserver(
      ([entry]) => (entry.isIntersecting ? start() : stop()),
      { rootMargin: "120px" },
    );
    io.observe(wrap);

    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);

    reduceRef.current = reduce;
    if (reduce) {
      // Static wall for reduced-motion users: paint once, repaint on resize.
      requestAnimationFrame(draw);
      const settle = [300, 900, 2000].map((ms) => setTimeout(() => requestAnimationFrame(draw), ms));
      const roStatic = new ResizeObserver(() => requestAnimationFrame(draw));
      roStatic.observe(wrap);
      return () => {
        settle.forEach(clearTimeout);
        roStatic.disconnect();
        ro.disconnect();
        io.disconnect();
        document.removeEventListener("visibilitychange", onVisibility);
        canvas.removeEventListener("pointermove", onMove);
      };
    }

    rafRef.current = requestAnimationFrame(draw);

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerenter", onEnter);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointercancel", onLeave);
    };
  }, [draw]);

  return (
    <div {...rest} ref={wrapRef} className={cn("relative h-full w-full overflow-hidden", className)}>
      <canvas ref={canvasRef} aria-hidden className="block h-full w-full bg-transparent" />
    </div>
  );
}
