import type { ReactNode } from "react";
import { LogoMark } from "@/components/logo";
import { APP_NAME } from "@/lib/brand";

// The logo at full size: three lists hanging from the top of the page. The form is in the
// longest one. On small screens it's the only one there's room for.
export function AuthScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="tone tone-yellow grid min-h-dvh gap-6 px-4 pb-8 sm:px-10 md:grid-cols-[minmax(0,27rem)_1fr] lg:grid-cols-[27rem_1fr_1fr] lg:gap-8 lg:pb-[12vh]">
      <main className="surface mx-auto flex w-full max-w-md flex-col self-start md:self-stretch rounded-b-panel px-6 pt-8 pb-10 sm:px-10 sm:pt-10">
        <p className="flex items-center gap-2.5 text-lg font-semibold tracking-[-0.02em]">
          <LogoMark className="size-4.5" />
          {APP_NAME}
        </p>
        <h1 className="mt-14 mb-8 text-3xl font-semibold tracking-[-0.025em] text-balance md:mt-auto md:pt-16">
          {title}
        </h1>
        {children}
      </main>
      <div aria-hidden="true" className="hidden h-[57vh] rounded-b-panel bg-white/60 md:block" />
      <div aria-hidden="true" className="hidden h-[31vh] rounded-b-panel bg-white/60 lg:block" />
    </div>
  );
}
