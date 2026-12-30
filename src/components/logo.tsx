import Link from "next/link";
import { APP_NAME } from "@/lib/brand";

/** Three lists hanging from the same line. Takes its color from the text around it. */
export function LogoMark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <g fill="currentColor">
        <rect width="5" height="20" rx="1.5" />
        <rect x="7.5" width="5" height="13" rx="1.5" />
        <rect x="15" width="5" height="7" rx="1.5" />
      </g>
    </svg>
  );
}

/** The mark and the app's name. `compact` leaves the name out on phones. */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      className="flex shrink-0 items-center gap-2.5 rounded-md text-lg font-semibold tracking-[-0.02em]"
    >
      <LogoMark className="size-4.5" />
      <span className={compact ? "max-sm:sr-only" : ""}>{APP_NAME}</span>
    </Link>
  );
}
