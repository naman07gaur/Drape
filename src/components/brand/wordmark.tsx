import Link from "next/link";
import { cn } from "@/lib/cn";

export function Wordmark({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "text-display text-ink text-[1.65rem] leading-none tracking-[0.18em]",
        className,
      )}
      aria-label="DRAPE home"
    >
      DRAPE
    </Link>
  );
}
