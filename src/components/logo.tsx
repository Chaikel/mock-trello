import Link from "next/link";
import { APP_NAME } from "@/lib/brand";

/** Three lists lined up along the top. Takes its color from the text around it. */
export function LogoMark({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <path d="M0 0h5v20H0zM7.5 0h5v13h-5zM15 0h5v7h-5z" fill="currentColor" />
    </svg>
  );
}

/** The mark and the app's name, in a lighter weight than page titles. */
export function Logo() {
  return (
    <Link
      href="/"
      className="flex shrink-0 items-center gap-2.5 rounded-[3px] text-lg font-medium tracking-[-0.02em]"
    >
      <LogoMark className="size-5 text-accent" />
      {APP_NAME}
    </Link>
  );
}
