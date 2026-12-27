import { useRouter } from "next/navigation";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { NETWORK_ERROR } from "@/lib/auth-client";
import type { Board, Change } from "@/lib/board-model";
import { saveChange } from "../actions";
import { boardReducer, isBehind, onScreen, startState } from "./board-state";

/**
 * Shows changes at once and saves them in the background. A change that fails
 * drops out without disturbing the others. Changes other people save arrive
 * through `dispatch`, and anything missed is loaded again.
 */
export function useBoard(fromServer: Board) {
  const router = useRouter();
  const [state, dispatch] = useReducer(boardReducer, fromServer, startState);
  const [error, setError] = useState<string | null>(null);
  const [synced, setSynced] = useState(fromServer);
  const nextKey = useRef(0);

  if (synced !== fromServer) {
    setSynced(fromServer);
    dispatch({ type: "sync", board: fromServer });
  }

  const behind = isBehind(state);
  const { version } = state.saved;
  useEffect(() => {
    if (!behind) return;
    const refresh = () => router.refresh();
    // A moment for a missing event to turn up by itself, then again if that didn't help.
    const soon = setTimeout(refresh, 200);
    const again = setInterval(refresh, 5000);
    return () => {
      clearTimeout(soon);
      clearInterval(again);
    };
  }, [behind, version, router]);

  async function change(change: Change) {
    const key = nextKey.current++;
    setError(null);
    dispatch({ type: "start", key, change });
    let result: Awaited<ReturnType<typeof saveChange>>;
    try {
      result = await saveChange(fromServer.id, change);
    } catch {
      result = { error: NETWORK_ERROR, version: null };
    }
    dispatch({ type: "finish", key, version: result.version, by: "" });
    if (result.error) setError(result.error);
  }

  const board = useMemo(() => onScreen(state), [state]);
  return { state, board, dispatch, change, error, setError };
}

/** Made in the browser so a new card can be moved or edited before it's saved. */
export function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
