import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useSocket } from "@/components/use-socket";
import { describeNotice, type Notice, type Notices } from "@/lib/notification-model";
import type { Read } from "@/lib/notifications";
import { markRead } from "./actions";

/** Several at once load together. */
const GATHER_MS = 120;

type Options = {
  /** The count when the page was made, shown until the rest has loaded. */
  initialUnread: number;
  /** The card open on screen. What's said about it counts as read. */
  openCardId: string | null;
  /** Called when something changes after the first load. */
  onChange?: () => void;
};

const isCovered = (notice: Notice, read: Read) => {
  if (!notice.unread || notice.type === "invite") return false;
  if ("noticeId" in read) return notice.id === read.noticeId;
  if ("cardId" in read) return notice.card?.id === read.cardId;
  return notice.createdAt <= read.upTo;
};

/** Your notifications, kept up to date. */
export function useNotices({ initialUnread, openCardId, onChange }: Options) {
  const router = useRouter();
  const [data, setData] = useState<Notices | null>(null);
  const [failed, setFailed] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const latest = useRef<Notices | null>(null);
  /** Goes up with every load, so a slow answer can't replace a newer one. */
  const loads = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function show(next: Notices) {
    latest.current = next;
    setData(next);
  }

  /** Shows them as read at once, before the server has answered. */
  function withRead(all: Notices, read: Read): Notices {
    const covered = all.notices.filter((notice) => isCovered(notice, read)).length;
    if (!covered) return all;
    return {
      unread: Math.max(0, all.unread - covered),
      notices: all.notices.map((notice) =>
        isCovered(notice, read) ? { ...notice, unread: false } : notice,
      ),
    };
  }

  async function load() {
    const turn = ++loads.current;
    let next: Notices;
    try {
      const response = await fetch("/api/notifications");
      if (turn !== loads.current) return;
      // The page sends them to log in.
      if (response.status === 401) return router.refresh();
      if (!response.ok) throw new Error(`Loading notifications failed: ${response.status}`);
      next = (await response.json()) as Notices;
    } catch {
      if (turn === loads.current) setFailed(true);
      return;
    }
    if (turn !== loads.current) return;
    setFailed(false);

    const before = latest.current;
    if (openCardId && !document.hidden) {
      const seen = withRead(next, { cardId: openCardId });
      if (seen !== next) void markRead({ cardId: openCardId });
      next = seen;
    }
    show(next);
    if (!before) return;
    const known = new Set(before.notices.map((notice) => notice.id));
    const fresh = next.notices.filter((notice) => notice.unread && !known.has(notice.id));
    if (fresh.length === 1) setAnnouncement(`${describeNotice(fresh[0]).join("")}.`);
    else if (fresh.length > 1) setAnnouncement(`${fresh.length} new notifications.`);
    onChange?.();
  }

  async function read(what: Read) {
    // An answer already on its way would bring back the old state.
    loads.current++;
    if (latest.current) show(withRead(latest.current, what));
    try {
      await markRead(what);
    } catch {
      // Offline. Loading again puts back whatever wasn't saved.
    }
    await load();
  }

  useSocket(null, {
    onMessage: (message) => {
      if (message.type !== "notices") return;
      clearTimeout(timer.current);
      timer.current = setTimeout(load, GATHER_MS);
    },
    onRefused: () => router.refresh(),
  });

  /** Opening a card reads what was said about it, and so does coming back to it. */
  const readOpenCard = useEffectEvent(() => {
    if (!openCardId || document.hidden) return;
    if ((latest.current?.unread ?? initialUnread) > 0) void read({ cardId: openCardId });
  });
  useEffect(() => readOpenCard(), [openCardId]);
  useEffect(() => {
    const visibility = () => readOpenCard();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      clearTimeout(timer.current);
    };
  }, []);

  return {
    unread: data?.unread ?? initialUnread,
    notices: data?.notices ?? null,
    failed,
    announcement,
    load,
    read,
  };
}
