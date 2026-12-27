"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Active,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type Over,
} from "@dnd-kit/core";
import { horizontalListSortingStrategy, SortableContext } from "@dnd-kit/sortable";
import Link from "next/link";
import { useState } from "react";
import { ConfirmDialog } from "@/components/dialog";
import { Logo } from "@/components/logo";
import { SmallButton } from "@/components/ui";
import {
  COLOR_CLASS,
  MAX_NAME,
  moveCard,
  type Board,
  type List,
  type Sharing,
} from "@/lib/board-model";
import { BoardSettings } from "./board-settings";
import { CardDetails } from "./card-details";
import { CardDialog } from "./card-dialog";
import { DraggedCard } from "./card-item";
import { findCollisions, isList, keyboardCoordinates } from "./drag";
import { InlineForm } from "./inline-form";
import { ListColumn } from "./list-column";
import { ShareButton } from "./share-dialog";
import { PeopleContext } from "./people";
import { newId, useBoard } from "./use-board";
import { useReducedMotion } from "./use-browser";

export function BoardView({ board: fromServer, sharing }: { board: Board; sharing: Sharing }) {
  const { board, change, error, clearError } = useBoard(fromServer);
  // While a card is dragged, the lists as they'd be if it were dropped now.
  const [preview, setPreview] = useState<List[] | null>(null);
  const [dragging, setDragging] = useState<{ id: string; type: "card" | "list" } | null>(null);
  const [openCardId, setOpenCardId] = useState<string | null>(null);
  const [deletingListId, setDeletingListId] = useState<string | null>(null);
  const reducedMotion = useReducedMotion();
  const canEdit = board.role !== "viewer";

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A short press, so a swipe still scrolls.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: keyboardCoordinates,
      scrollBehavior: "auto",
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
    }),
  );

  const lists = preview ?? board.lists;
  const cards = lists.flatMap((list) => list.cards);
  const draggedCard = dragging?.type === "card" && cards.find((card) => card.id === dragging.id);
  const openCard = cards.find((card) => card.id === openCardId);
  const deletingList = board.lists.find((list) => list.id === deletingListId);
  const listOf = (cardId: unknown) =>
    lists.find((list) => list.cards.some((card) => card.id === cardId));

  function dragOver({ active, over }: DragOverEvent) {
    if (!over || isList(active)) return;
    const from = listOf(active.id);
    const to = isList(over) ? lists.find((list) => list.id === over.id) : listOf(over.id);
    if (!from || !to || from === to) return;
    const overIndex = to.cards.findIndex((card) => card.id === over.id);
    const activeTop = active.rect.current.translated?.top ?? 0;
    const below = activeTop > over.rect.top + over.rect.height / 2;
    const index = overIndex === -1 ? to.cards.length : overIndex + (below ? 1 : 0);
    setPreview(moveCard(lists, String(active.id), to.id, index));
  }

  function dragEnd({ active, over }: DragEndEvent) {
    setDragging(null);
    setPreview(null);
    if (!over) return;
    const id = String(active.id);

    if (isList(active)) {
      const index = lists.findIndex((list) => list.id === over.id);
      if (index !== -1 && lists[index].id !== id) change({ type: "moveList", id, index });
      return;
    }

    const list = listOf(id);
    if (!list) return;
    const overIndex = list.cards.findIndex((card) => card.id === over.id);
    const index = overIndex === -1 ? list.cards.findIndex((card) => card.id === id) : overIndex;
    const before = board.lists.find((l) => l.id === list.id);
    if (before?.cards[index]?.id === id) return;
    change({ type: "moveCard", id, listId: list.id, index });
  }

  function dragCancel() {
    setDragging(null);
    setPreview(null);
  }

  function nameOf(item: Active | Over) {
    if (isList(item)) return `list ${lists.find((list) => list.id === item.id)?.title}`;
    return `card ${cards.find((card) => card.id === item.id)?.title}`;
  }
  function placeOf(over: Over) {
    if (isList(over)) return nameOf(over);
    const list = listOf(over.id);
    const position = (list?.cards.findIndex((card) => card.id === over.id) ?? 0) + 1;
    return `position ${position} in list ${list?.title}`;
  }
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active)} is over ${placeOf(over)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `Dropped ${nameOf(active)} at ${placeOf(over)}.` : `Dropped ${nameOf(active)}.`,
    onDragCancel: ({ active }) => `Move cancelled. ${nameOf(active)} is back where it was.`,
  };

  return (
    <PeopleContext value={sharing.people}>
      <div className="flex h-dvh flex-col">
        <div className={`h-2 shrink-0 ${COLOR_CLASS[board.color]}`} />
        <header className="shrink-0 px-5 pt-5 pb-6 sm:px-10 sm:pt-6 sm:pb-8">
          <div className="flex h-10 items-center justify-between">
            <div className="flex items-center gap-6">
              <Logo />
              <Link href="/" className="rounded-[3px] text-sm font-medium text-muted hover:text-ink">
                ← Boards
              </Link>
            </div>
            <div className="flex items-center gap-1">
              {!canEdit && <p className="mr-2 hidden text-sm text-muted sm:block">View only</p>}
              <ShareButton board={board} sharing={sharing} />
              {board.role === "owner" && (
                <BoardSettings
                  board={board}
                  onSave={(fields) => change({ type: "updateBoard", ...fields })}
                />
              )}
            </div>
          </div>
          <h1 className="mt-4 line-clamp-2 text-4xl font-bold tracking-[-0.045em] break-words sm:text-6xl sm:leading-[1.05]">
            {board.title}
          </h1>
        </header>

        <main
          className={`min-h-0 flex-1 overflow-x-auto px-5 pb-6 sm:px-10 ${dragging ? "" : "snap-x snap-mandatory sm:snap-none"}`}
        >
          <DndContext
            id={`board-${board.id}`}
            sensors={sensors}
            collisionDetection={findCollisions}
            accessibility={{
              announcements,
              screenReaderInstructions: {
                draggable:
                  "Press Space to pick up, the arrow keys to move, Space again to drop, or Escape to cancel. On a card, press Enter to open it.",
              },
            }}
            onDragStart={({ active }) =>
              setDragging({ id: String(active.id), type: isList(active) ? "list" : "card" })
            }
            onDragOver={dragOver}
            onDragEnd={dragEnd}
            onDragCancel={dragCancel}
          >
            <SortableContext
              items={lists.map((list) => list.id)}
              strategy={horizontalListSortingStrategy}
            >
              <ul className="flex h-full w-max items-start gap-6">
                {lists.map((list) => (
                  <ListColumn
                    key={list.id}
                    list={list}
                    canEdit={canEdit}
                    movingList={dragging?.type === "list"}
                    onRename={(title) => change({ type: "renameList", id: list.id, title })}
                    onDelete={() => {
                      if (list.cards.length) setDeletingListId(list.id);
                      else change({ type: "deleteList", id: list.id, cardCount: 0 });
                    }}
                    onAddCard={(title) =>
                      change({ type: "addCard", id: newId(), listId: list.id, title })
                    }
                    onOpenCard={(id) => {
                      clearError();
                      setOpenCardId(id);
                    }}
                  />
                ))}
                {canEdit && (
                  <li className="w-[82vw] max-w-72 shrink-0 snap-center border-t-2 border-hairline pt-2 sm:w-72">
                    <InlineForm
                      label="Add list"
                      placeholder="List name"
                      maxLength={MAX_NAME}
                      onAdd={(title) => change({ type: "addList", id: newId(), title })}
                    />
                  </li>
                )}
              </ul>
            </SortableContext>
            <DragOverlay dropAnimation={reducedMotion ? null : undefined}>
              {draggedCard && <DraggedCard card={draggedCard} />}
            </DragOverlay>
          </DndContext>
        </main>

        <div role="alert">
          {error && (
            <div className="fixed inset-x-4 bottom-4 z-20 mx-auto flex max-w-lg items-center justify-between gap-4 rounded-[3px] bg-ink py-2 pr-2 pl-4 text-sm text-white">
              <p>{error}</p>
              <SmallButton look="quiet" className="text-white hover:bg-white/15" onClick={clearError}>
                Dismiss
              </SmallButton>
            </div>
          )}
        </div>

        {openCard && !canEdit && (
          <CardDetails
            key={openCard.id}
            boardId={board.id}
            card={openCard}
            onClose={() => setOpenCardId(null)}
          />
        )}
        {openCard && canEdit && (
          <CardDialog
            key={openCard.id}
            boardId={board.id}
            role={board.role}
            card={openCard}
            saveError={error}
            onSave={(fields) => change({ type: "updateCard", ...fields })}
            onAssign={(personId, assign) =>
              change({ type: assign ? "assignCard" : "unassignCard", id: openCard.id, personId })
            }
            onDelete={() => {
              setOpenCardId(null);
              change({ type: "deleteCard", id: openCard.id });
            }}
            onClose={() => setOpenCardId(null)}
          />
        )}
        {deletingList && canEdit && (
          <ConfirmDialog
            title="Delete this list?"
            confirmLabel="Delete list"
            onConfirm={() => {
              setDeletingListId(null);
              change({
                type: "deleteList",
                id: deletingList.id,
                cardCount: deletingList.cards.length,
              });
            }}
            onClose={() => setDeletingListId(null)}
          >
            “{deletingList.title}” and its{" "}
            {deletingList.cards.length === 1 ? "card" : `${deletingList.cards.length} cards`} will be
            deleted. This can&apos;t be undone.
          </ConfirmDialog>
        )}
      </div>
    </PeopleContext>
  );
}
