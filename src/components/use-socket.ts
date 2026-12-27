import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  BEAT_MS,
  CLOSE_LOGGED_OUT,
  CLOSE_NO_ACCESS,
  LIVE_PATH,
  type ClientMessage,
  type ServerMessage,
} from "@/lib/live-protocol";

/** Short drops aren't worth mentioning. */
const OFFLINE_AFTER_MS = 2500;
const MAX_RETRY_MS = 15_000;
/** Lets someone who left or logged out get away before the page is loaded again. */
const REFUSED_AFTER_MS = 700;

type Handlers = {
  onMessage: (message: ServerMessage) => void;
  onLost?: () => void;
  /** Called when the login or the access to the board has ended. */
  onRefused: () => void;
};

/** Stays connected to a board, or to your notifications if `boardId` is null. */
export function useSocket(boardId: string | null, handlers: Handlers) {
  const [offline, setOffline] = useState(false);
  const socket = useRef<WebSocket | null>(null);
  const onMessage = useEffectEvent(handlers.onMessage);
  const onLost = useEffectEvent(() => handlers.onLost?.());
  const onRefused = useEffectEvent(handlers.onRefused);

  useEffect(() => {
    let stopped = false;
    let tries = 0;
    let lastHeard = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let notice: ReturnType<typeof setTimeout> | undefined;
    let refused: ReturnType<typeof setTimeout> | undefined;

    function connect() {
      clearTimeout(retry);
      notice ??= setTimeout(() => setOffline(true), OFFLINE_AFTER_MS);
      const url = new URL(LIVE_PATH, window.location.href);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      if (boardId) url.searchParams.set("board", boardId);
      const current = new WebSocket(url);
      socket.current = current;
      lastHeard = Date.now();

      current.onmessage = ({ data }) => {
        if (socket.current !== current) return;
        lastHeard = Date.now();
        // Being told anything means being let in.
        tries = 0;
        clearTimeout(notice);
        notice = undefined;
        setOffline(false);
        onMessage(JSON.parse(data) as ServerMessage);
      };
      current.onclose = ({ code }) => lost(current, code);
    }

    function lost(which: WebSocket, code?: number) {
      if (stopped || socket.current !== which) return;
      socket.current = null;
      onLost();
      notice ??= setTimeout(() => setOffline(true), OFFLINE_AFTER_MS);
      let wait = Math.min(500 * 2 ** tries++, MAX_RETRY_MS) * (0.5 + Math.random() / 2);
      if (code === CLOSE_LOGGED_OUT || code === CLOSE_NO_ACCESS) {
        refused = setTimeout(onRefused, REFUSED_AFTER_MS);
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
      if (!document.hidden) wake();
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
      clearTimeout(refused);
      clearInterval(watch);
      window.removeEventListener("online", wake);
      window.removeEventListener("offline", disconnected);
      document.removeEventListener("visibilitychange", visibility);
      socket.current?.close();
      socket.current = null;
    };
  }, [boardId]);

  function tell(message: ClientMessage) {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(message));
  }

  return { tell, offline };
}
