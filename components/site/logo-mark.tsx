import { cn } from "cn";

/**
 * The Infinitile mark: four tiles, one of them brand-coloured.
 * The whole mark reacts to the parent's `group` hover, not just one corner.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 grid-cols-2 grid-rows-2 gap-[2px]",
        className ?? "h-7 w-7",
      )}
    >
      <span className="rounded-[2px] bg-white/85 transition-colors duration-300 group-hover:bg-[var(--brand)]" />
      <span className="rounded-[2px] bg-white/30 transition-colors duration-300 group-hover:bg-white/75" />
      <span className="rounded-[2px] bg-white/30 transition-colors duration-300 group-hover:bg-white/75" />
      <span className="rounded-[2px] bg-white/85 transition-colors duration-300 group-hover:bg-[var(--brand)]" />
    </span>
  );
}
