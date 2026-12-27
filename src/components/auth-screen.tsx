import type { ReactNode } from "react";
import { DeskIllustration } from "@/components/desk-illustration";
import { LogoMark } from "@/components/logo";
import { Screen } from "@/components/ui";
import { APP_NAME } from "@/lib/brand";

// Picture and name beside the form; on small screens they become a band on top.
export function AuthScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col lg:grid lg:grid-cols-2">
      <header className="flex items-center justify-between gap-6 bg-accent px-6 py-5 text-white lg:sticky lg:top-0 lg:h-dvh lg:flex-col lg:items-stretch lg:justify-start lg:gap-10 lg:p-12">
        <p className="flex items-center gap-3 text-2xl font-medium tracking-[-0.03em] lg:gap-5 lg:text-5xl">
          <LogoMark className="size-6 lg:size-11" />
          {APP_NAME}
        </p>
        <DeskIllustration crop="top-row" className="h-14 lg:hidden" />
        <DeskIllustration className="hidden min-h-0 w-full flex-1 lg:block" />
      </header>
      <Screen title={title} className="flex-1">
        {children}
      </Screen>
    </div>
  );
}
