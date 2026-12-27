import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Board, BoardEvent, Person } from "@/lib/board-model";
import {
  BEAT_MS,
  CLOSE_LOGGED_OUT,
  CLOSE_NO_ACCESS,
  LIVE_PATH,
  type ClientMessage,
  type Presence,
  type ServerMessage,
} from "@/lib/live-protocol";
import { describeEvent, placeOf, summarize } from "./live-text";

/** Who last changed a card or list. It stays put while the tab is in the background. */
export type Trace = { by: string; key: number; look: "held" | "brief" | "long" };

const TRACE_MS = { brief: 2600, long: 7000 };
/** Short drops aren't worth mentioning. */
const OFFLINE_AFTER_MS = 2500;
const MAX_RETRY_MS = 15_000;
const ANNOUNCE_AFTER_MS = 1200;

type Options = {
  board: Board;
  people: Person[];
  openCardId: string | null;
  /** Applies an event. `mark` must run in the same update. */
  onEvent: (event: BoardEvent, mark: () => void) => void;
  /** Called on connecting, with the newest version there is. */
  onLatest: (version: number) => void;
};

export function useLive({ board, people, openCardId, onEvent, onLatest }: Options) {
  const router = useRouter();
  const [you, setYou] = useState<string | null>(null);
  const [here, setHere] = useState<Presence[]>([]);
  const [offline, setOffline] = useState(false);
  const [traces, setTraces] = useState<Record<string, Trace>>({});
  const [missed, setMissed] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  /** Who last edited each card, and how often its comments changed. */
  const [editors, setEditors] = useState<Record<string, string>>({});
  const [commentChanges, setCommentChanges] = useState<Record<string, number>>({});

  const socket = useRef<WebSocket | null>(null);
  const nextKey = useRef(0);
  const away = useRef(0);
  const news = useRef<{ text: string; name: string }[]>([]);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  function later(work: () => void, ms: number) {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      work();
    }, ms);
    timers.current.add(timer);
  }

  const tell = (message: ClientMessage) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(message));
  };

  function dropTraces(keys: Set<number>) {
    setTraces((all) => Object.fromEntries(Object.entries(all).filter(([, t]) => !keys.has(t.key))));
  }

  function announce(text: string, name: string) {
    news.current.push({ text, name });
    if (news.current.length > 1) return;
    later(() => {
      setAnnouncement(summarize(news.current));
      news.current = [];
    }, ANNOUNCE_AFTER_MS);
  }

  function receive(event: BoardEvent, yourId: string | null) {
    const name = people.find((person) => person.id === event.by)?.name ?? "Someone";
    const byYou = event.by === yourId;
    const place = placeOf(board, event);
    const text = describeEvent(board, event, name);

    onEvent(event, () => {
      if (event.type === "comments") {
        const { cardId } = event;
        setCommentChanges((all) => ({ ...all, [cardId]: (all[cardId] ?? 0) + 1 }));
      }
      if (byYou) return;
      if (event.type === "change" && event.change.type === "updateCard") {
        const { id } = event.change;
        setEditors((all) => ({ ...all, [id]: name }));
      }
      if (!place) return;
      const key = nextKey.current++;
      const look = document.hidden ? "held" : "brief";
      setTraces((all) => ({ ...all, [place]: { by: event.by, key, look } }));
      if (look === "brief") later(() => dropTraces(new Set([key])), TRACE_MS.brief);
    });

    if (byYou || !text) return;
    if (document.hidden) away.current++;
    announce(text, name);
  }

  /** On coming back to the tab: what changed meanwhile is still marked, and now fades. */
  function comeBack() {
    if (!away.current) return;
    const count = away.current;
    away.current = 0;
    setMissed(count);
    const keys = new Set<number>();
    const next = Object.fromEntries(
      Object.entries(traces).map(([id, trace]) => {
        if (trace.look !== "held") return [id, trace];
        const key = nextKey.current++;
        keys.add(key);
        return [id, { ...trace, key, look: "long" as const }];
      }),
    );
    setTraces(next);
    later(() => {
      dropTraces(keys);
      setMissed((current) => (current === count ? 0 : current));
    }, TRACE_MS.long);
  }

  const onReceive = useEffectEvent(receive);
  const onHello = useEffectEvent((version: number) => {
    onLatest(version);
    if (openCardId) tell({ type: "open", cardId: openCardId });
  });
  const onComeBack = useEffectEvent(comeBack);
  const onRefused = useEffectEvent(() => router.refresh());

  useEffect(() => {
    let stopped = false;
    let tries = 0;
    let lastHeard = 0;
    let yourId: string | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let notice: ReturnType<typeof setTimeout> | undefined;
    const pendingTimers = timers.current;

    function connect() {
      clearTimeout(retry);
      notice ??= setTimeout(() => setOffline(true), OFFLINE_AFTER_MS);
      const url = new URL(LIVE_PATH, window.location.href);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      url.searchParams.set("board", board.id);
      const current = new WebSocket(url);
      socket.current = current;
      lastHeard = Date.now();

      current.onmessage = ({ data }) => {
        if (socket.current !== current) return;
        lastHeard = Date.now();
        const message = JSON.parse(data) as ServerMessage;
        switch (message.type) {
          case "hello":
            tries = 0;
            clearTimeout(notice);
            notice = undefined;
            yourId = message.you;
            setYou(message.you);
            setHere(message.here);
            setOffline(false);
            onHello(message.version);
            return;
          case "here":
            return setHere(message.here);
          case "event":
            return onReceive(message.event, yourId);
        }
      };
      current.onclose = ({ code }) => lost(current, code);
    }

    function lost(which: WebSocket, code?: number) {
      if (stopped || socket.current !== which) return;
      socket.current = null;
      setHere([]);
      notice ??= setTimeout(() => setOffline(true), OFFLINE_AFTER_MS);
      let wait = Math.min(500 * 2 ** tries++, MAX_RETRY_MS) * (0.5 + Math.random() / 2);
      if (code === CLOSE_LOGGED_OUT || code === CLOSE_NO_ACCESS) {
        // The page says why. The wait lets someone who left or logged out get away first.
        later(onRefused, 700);
        wait = MAX_RETRY_MS;
      }
      retry = setTimeout(connect, wait);
    }

    /** Reconnects now if the connection is gone, or has gone quiet. */
    function wake() {
      const current = socket.current;
      if (current && Date.now() - lastHeard < BEAT_MS * 2) return;
      if (current) {
        socket.current = null;
        current.close();
      }
      connect();
    }
    function disconnected() {
      const current = socket.current;
      if (!current) return;
      lost(current);
      current.close();
    }
    function visibility() {
      if (document.hidden) return;
      wake();
      onComeBack();
    }

    connect();
    const watch = setInterval(() => {
      if (socket.current) wake();
    }, BEAT_MS);
    window.addEventListener("online", wake);
    window.addEventListener("offline", disconnected);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      stopped = true;
      clearTimeout(retry);
      clearTimeout(notice);
      clearInterval(watch);
      pendingTimers.forEach(clearTimeout);
      pendingTimers.clear();
      news.current = [];
      window.removeEventListener("online", wake);
      window.removeEventListener("offline", disconnected);
      document.removeEventListener("visibilitychange", visibility);
      socket.current?.close();
      socket.current = null;
    };
  }, [board.id]);

  const onOpenCard = useEffectEvent((cardId: string | null) => tell({ type: "open", cardId }));
  useEffect(() => onOpenCard(openCardId), [openCardId]);

  return {
    others: here.filter((person) => person.id !== you),
    offline,
    traces,
    missed,
    announcement,
    editors,
    commentChanges,
  };
}
