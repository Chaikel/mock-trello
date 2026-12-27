import { useEffect } from "react";
import { countLabel } from "@/lib/notification-model";

// The space after it is an en space, so a board named "(3) things" isn't mistaken for it.
const COUNT = /^\(\d+\+?\)\u2002/;

/** Puts the count in front of the page's title, and keeps it there when the title changes. */
export function useTitleCount(count: number) {
  useEffect(() => {
    const prefix = count ? `(${countLabel(count)})\u2002` : "";
    const apply = () => {
      const title = prefix + document.title.replace(COUNT, "");
      if (document.title !== title) document.title = title;
    };
    apply();
    const watch = new MutationObserver(apply);
    watch.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => {
      watch.disconnect();
      document.title = document.title.replace(COUNT, "");
    };
  }, [count]);
}
