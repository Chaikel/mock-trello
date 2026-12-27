// Shapes, limits and changes shared by the browser and the server.

export const BOARD_COLORS = ["yellow", "coral", "sky", "cobalt", "ink"] as const;
export type BoardColor = (typeof BOARD_COLORS)[number];

export const COLOR_CLASS: Record<BoardColor, string> = {
  yellow: "bg-sun",
  coral: "bg-coral",
  sky: "bg-sky",
  cobalt: "bg-accent",
  ink: "bg-ink",
};

export const MAX_NAME = 80;
export const MAX_CARD_TITLE = 300;
export const MAX_DESCRIPTION = 5000;

export type Card = { id: string; title: string; description: string; dueDate: string | null };
export type List = { id: string; title: string; cards: Card[] };
export type Board = { id: string; title: string; color: BoardColor; lists: List[] };

export type Change =
  | { type: "updateBoard"; title: string; color: BoardColor }
  | { type: "addList"; id: string; title: string }
  | { type: "renameList"; id: string; title: string }
  | { type: "moveList"; id: string; index: number }
  // cardCount is how many cards the user could see, so unseen ones aren't deleted.
  | { type: "deleteList"; id: string; cardCount: number }
  | { type: "addCard"; id: string; listId: string; title: string }
  | ({ type: "updateCard" } & Card)
  | { type: "moveCard"; id: string; listId: string; index: number }
  | { type: "deleteCard"; id: string };

/** Puts `item` at `index`, counting positions as if it weren't in the array yet. */
export function insertAt<T>(items: T[], item: T, index: number) {
  return [...items.slice(0, index), item, ...items.slice(index)];
}

export function moveCard(lists: List[], id: string, listId: string, index: number) {
  const card = lists.flatMap((list) => list.cards).find((c) => c.id === id);
  if (!card || !lists.some((list) => list.id === listId)) return lists;
  return lists.map((list) => {
    const rest = list.cards.filter((c) => c.id !== id);
    if (list.id === listId) return { ...list, cards: insertAt(rest, card, index) };
    return rest.length === list.cards.length ? list : { ...list, cards: rest };
  });
}

export function moveList(lists: List[], id: string, index: number) {
  const list = lists.find((l) => l.id === id);
  if (!list) return lists;
  return insertAt(lists.filter((l) => l.id !== id), list, index);
}

/**
 * Applies a change to a board on screen. Applying one twice has no further
 * effect, so a change can be replayed over data that already includes it.
 */
export function applyChange(board: Board, change: Change): Board {
  const { lists } = board;
  switch (change.type) {
    case "updateBoard":
      return { ...board, title: change.title, color: change.color };
    case "addList":
      if (lists.some((list) => list.id === change.id)) return board;
      return { ...board, lists: [...lists, { id: change.id, title: change.title, cards: [] }] };
    case "renameList":
      return {
        ...board,
        lists: lists.map((l) => (l.id === change.id ? { ...l, title: change.title } : l)),
      };
    case "moveList":
      return { ...board, lists: moveList(lists, change.id, change.index) };
    case "deleteList":
      return { ...board, lists: lists.filter((list) => list.id !== change.id) };
    case "addCard": {
      if (lists.some((list) => list.cards.some((card) => card.id === change.id))) return board;
      const card = { id: change.id, title: change.title, description: "", dueDate: null };
      return {
        ...board,
        lists: lists.map((l) => (l.id === change.listId ? { ...l, cards: [...l.cards, card] } : l)),
      };
    }
    case "updateCard": {
      const { id, title, description, dueDate } = change;
      return {
        ...board,
        lists: lists.map((list) => ({
          ...list,
          cards: list.cards.map((c) => (c.id === id ? { id, title, description, dueDate } : c)),
        })),
      };
    }
    case "moveCard":
      return { ...board, lists: moveCard(lists, change.id, change.listId, change.index) };
    case "deleteCard":
      return {
        ...board,
        lists: lists.map((l) => ({ ...l, cards: l.cards.filter((c) => c.id !== change.id) })),
      };
  }
}
