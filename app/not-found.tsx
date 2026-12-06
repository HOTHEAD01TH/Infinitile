import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-md text-center">
        <p className="mono-label text-white/30">404</p>
        <h1 className="mt-3 text-4xl font-medium tracking-tight">Off the wall</h1>
        <p className="mt-3 text-[14px] leading-relaxed text-white/45">
          That tile does not exist. The rest of the library is still there,
          endless as ever.
        </p>
        <div className="mt-6 flex items-center justify-center gap-2">
          <Link
            href="/browse"
            className="inline-flex h-10 items-center rounded-full bg-white px-5 text-[13px] font-medium text-[#08080a] transition-transform hover:-translate-y-0.5"
          >
            Browse wallpapers
          </Link>
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-full border border-white/15 px-5 text-[13px] text-white/75 hover:bg-white/[0.06]"
          >
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
