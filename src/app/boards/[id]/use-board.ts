import { useReducer, useRef, useState } from "react";
import { NETWORK_ERROR } from "@/lib/auth-client";
import { applyChange, type Board, type Change } from "@/lib/board-model";
import { saveChange } from "../actions";

type Pending = { key: number; change: Change };
type State = { saved: Board; pending: Pending[] };
type Action =
  | { type: "start"; item: Pending }
  | { type: "finish"; item: Pending; ok: boolean }
  | { type: "sync"; board: Board };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "start":
      return { ...state, pending: [...state.pending, action.item] };
    case "finish":
      return {
        saved: action.ok ? applyChange(state.saved, action.item.change) : state.saved,
        pending: state.pending.filter((item) => item.key !== action.item.key),
      };
    case "sync":
      return { ...state, saved: action.board };
  }
}

/**
 * Shows changes at once and saves them in the background. The board on screen is
 * the last saved one plus the changes still being saved, so a change that fails
 * drops out without disturbing the others.
 */
export function useBoard(fromServer: Board) {
  const [state, dispatch] = useReducer(reducer, { saved: fromServer, pending: [] });
  const [error, setError] = useState<string | null>(null);
  const [synced, setSynced] = useState(fromServer);
  const nextKey = useRef(0);

  if (synced !== fromServer) {
    setSynced(fromServer);
    dispatch({ type: "sync", board: fromServer });
  }

  async function change(change: Change) {
    const item = { key: nextKey.current++, change };
    setError(null);
    dispatch({ type: "start", item });
    let message: string | null;
    try {
      message = await saveChange(fromServer.id, change);
    } catch {
      message = NETWORK_ERROR;
    }
    dispatch({ type: "finish", item, ok: message === null });
    if (message) setError(message);
  }

  const board = state.pending.reduce((b, item) => applyChange(b, item.change), state.saved);
  return { board, change, error, clearError: () => setError(null) };
}

/** Made in the browser so a new card can be moved or edited before it's saved. */
export function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
