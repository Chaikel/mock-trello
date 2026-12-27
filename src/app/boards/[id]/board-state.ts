import { applyChange, applyEvent, type Board, type BoardEvent, type Change } from "@/lib/board-model";

// What's on screen: the board as last saved by anyone, plus your changes still being saved.

type Pending = {
  key: number;
  change: Change;
  /** Set once it's saved. It stays until `saved` has caught up with it. */
  version?: number;
};

export type BoardState = {
  saved: Board;
  pending: Pending[];
  /** Saved events that can't be applied yet, because of a hold or a missing one before them. */
  waiting: BoardEvent[];
  /** The newest version known to exist. */
  latest: number;
  /** While you're dragging, the board stays still underneath. */
  held: boolean;
};

export type BoardAction =
  | { type: "start"; key: number; change: Change }
  | { type: "finish"; key: number; version: number | null; by: string }
  | { type: "event"; event: BoardEvent }
  | { type: "sync"; board: Board }
  | { type: "latest"; version: number }
  | { type: "hold"; held: boolean };

export const startState = (board: Board): BoardState => ({
  saved: board,
  pending: [],
  waiting: [],
  latest: board.version,
  held: false,
});

/** Applies the waiting events that directly follow the saved board. */
function catchUp(state: BoardState): BoardState {
  if (state.held) return state;
  let { saved } = state;
  const waiting = state.waiting.toSorted((a, b) => a.version - b.version);
  while (waiting.length) {
    if (waiting[0].version > saved.version) {
      const next = waiting[0].version === saved.version + 1 && applyEvent(saved, waiting[0]);
      if (!next) break;
      saved = next;
    }
    waiting.shift();
  }
  return {
    ...state,
    saved,
    waiting,
    latest: Math.max(state.latest, saved.version),
    pending: state.pending.filter((item) => !item.version || item.version > saved.version),
  };
}

function receive(state: BoardState, event: BoardEvent): BoardState {
  const known =
    event.version <= state.saved.version ||
    state.waiting.some((other) => other.version === event.version);
  if (known) return state;
  return {
    ...state,
    waiting: [...state.waiting, event],
    latest: Math.max(state.latest, event.version),
  };
}

export function boardReducer(state: BoardState, action: BoardAction): BoardState {
  switch (action.type) {
    case "start": {
      const { key, change } = action;
      return { ...state, pending: [...state.pending, { key, change }] };
    }
    case "finish": {
      const { key, version, by } = action;
      const item = state.pending.find((other) => other.key === key);
      if (!item) return state;
      if (version === null) {
        return { ...state, pending: state.pending.filter((other) => other !== item) };
      }
      const pending = state.pending.map((other) => (other === item ? { ...item, version } : other));
      const event: BoardEvent = { type: "change", version, by, change: item.change };
      return catchUp(receive({ ...state, pending }, event));
    }
    case "event":
      return catchUp(receive(state, action.event));
    case "sync":
      // A slow response can carry a board older than the one already on screen.
      if (action.board.version < state.saved.version) return state;
      return catchUp({ ...state, saved: action.board });
    case "latest":
      return { ...state, latest: Math.max(state.latest, action.version) };
    case "hold":
      return catchUp({ ...state, held: action.held });
  }
}

export const onScreen = (state: BoardState) =>
  state.pending.reduce((board, item) => applyChange(board, item.change), state.saved);

/** True if something was missed that has to be loaded from the server. */
export const isBehind = (state: BoardState) => !state.held && state.latest > state.saved.version;

/** True if a held event removes this card or list. */
export function isDeletedByWaiting(state: BoardState, id: string) {
  const { lists } = onScreen(catchUp({ ...state, held: false }));
  return !lists.some((list) => list.id === id || list.cards.some((card) => card.id === id));
}
