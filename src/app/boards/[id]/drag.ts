import {
  closestCenter,
  pointerWithin,
  type Active,
  type ClientRect,
  type CollisionDetection,
  type KeyboardCoordinateGetter,
  type Over,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";

export const isList = (item: Active | Over) => item.data.current?.type === "list";

const middle = (rect: ClientRect) => rect.left + rect.width / 2;

/** Lists only land on lists. Cards land on a list, then on the nearest card in it. */
export const findCollisions: CollisionDetection = (args) => {
  const lists = args.droppableContainers.filter((c) => c.data.current?.type === "list");
  if (isList(args.active)) return closestCenter({ ...args, droppableContainers: lists });

  let listId = pointerWithin({ ...args, droppableContainers: lists })[0]?.id;
  if (listId === undefined) {
    // No list under the pointer, or no pointer at all: use the nearest column.
    let nearest = Infinity;
    for (const { id } of lists) {
      const rect = args.droppableRects.get(id);
      const distance = rect ? Math.abs(middle(rect) - middle(args.collisionRect)) : Infinity;
      if (distance < nearest) {
        nearest = distance;
        listId = id;
      }
    }
  }
  if (listId === undefined) return [];
  const cards = args.droppableContainers.filter(
    (c) => c.data.current?.type === "card" && c.data.current.listId === listId,
  );
  return cards.length ? closestCenter({ ...args, droppableContainers: cards }) : [{ id: listId }];
};

/** Left and right move a card to the next list; up and down move it past one card. */
export const keyboardCoordinates: KeyboardCoordinateGetter = (event, args) => {
  const { active, over, collisionRect, droppableContainers, droppableRects } = args.context;
  if (!active || isList(active)) return sortableKeyboardCoordinates(event, args);
  if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) return;
  event.preventDefault();
  if (!over || !collisionRect) return;

  const step = event.code === "ArrowDown" || event.code === "ArrowRight" ? 1 : -1;
  const sideways = event.code === "ArrowLeft" || event.code === "ArrowRight";
  const listId = over.data.current?.listId;
  const targets = droppableContainers
    .getEnabled()
    .filter(({ data }) =>
      sideways
        ? data.current?.type === "list"
        : data.current?.type === "card" && data.current.listId === listId,
    )
    .flatMap(({ id }) => {
      const rect = droppableRects.get(id);
      return rect ? [{ id, rect }] : [];
    })
    .sort((a, b) => (sideways ? a.rect.left - b.rect.left : a.rect.top - b.rect.top));

  const current = targets.findIndex(({ id }) => id === (sideways ? listId : over.id));
  const target = targets[current + step];
  if (current === -1 || !target) return;
  return {
    x: target.rect.left,
    y: sideways
      ? collisionRect.top
      : target.rect.top + (target.rect.height - collisionRect.height) / 2,
  };
};
