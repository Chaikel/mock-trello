"use client";

import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState, type SyntheticEvent } from "react";
import { MAX_CARD_TITLE, MAX_NAME, type List } from "@/lib/board-model";
import { CardItem } from "./card-item";
import { InlineForm } from "./inline-form";
import { useTrace } from "./live-marks";

type Props = {
  list: List;
  /** False for viewers, who see the list without its controls. */
  canEdit: boolean;
  /** True while a list, rather than a card, is being dragged. */
  movingList: boolean;
  onRename: (title: string) => void;
  onDelete: () => void;
  onAddCard: (title: string) => void;
  onOpenCard: (id: string) => void;
};

const iconButton =
  "grid size-8 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-ink/10 hover:text-ink";

// Keeps typing and selecting text in the name box from dragging the list.
const stop = (event: SyntheticEvent) => event.stopPropagation();

export function ListColumn({
  list,
  canEdit,
  movingList,
  onRename,
  onDelete,
  onAddCard,
  onOpenCard,
}: Props) {
  const [renaming, setRenaming] = useState(false);
  // After Enter or Escape, focus goes back to the name. Clicking away leaves it alone.
  const [refocus, setRefocus] = useState(false);
  const trace = useTrace(list.id);
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: list.id,
    data: { type: "list", listId: list.id },
    disabled: !canEdit,
  });

  function stopRenaming(byKeyboard: boolean) {
    setRenaming(false);
    setRefocus(byKeyboard);
  }

  function rename(title: string, byKeyboard: boolean) {
    stopRenaming(byKeyboard);
    if (title.trim() && title.trim() !== list.title) onRename(title.trim());
  }

  return (
    <li
      ref={setNodeRef}
      data-glide={list.id}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`list relative flex max-h-full w-[82vw] max-w-72 shrink-0 snap-center flex-col sm:w-72 sm:snap-align-none ${isDragging ? "z-10 rounded-control bg-paper opacity-80" : ""}`}
    >
      {trace && (
        <span
          key={trace.key}
          data-look={trace.look}
          title={trace.person.name}
          style={{ background: trace.color }}
          className="trace absolute inset-x-3 top-0 h-1 rounded-full ring-2 ring-white"
        />
      )}
      <div
        {...listeners}
        className={`flex items-center py-1.5 pl-3 ${canEdit ? "cursor-grab select-none" : ""}`}
      >
        {!canEdit ? (
          <h2 className="flex min-h-9 min-w-0 flex-1 items-center gap-2 font-semibold">
            <ListName list={list} />
          </h2>
        ) : renaming ? (
          <input
            autoFocus
            aria-label="List name"
            defaultValue={list.title}
            maxLength={MAX_NAME}
            onFocus={(event) => event.currentTarget.select()}
            onBlur={(event) => rename(event.currentTarget.value, false)}
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                // Otherwise the same key press also clicks the name once it has focus.
                event.preventDefault();
                rename(event.currentTarget.value, true);
              }
              if (event.key === "Escape") stopRenaming(true);
            }}
            onMouseDown={stop}
            onTouchStart={stop}
            className="on-tone -ml-2 h-9 min-w-0 flex-1 rounded-lg px-2 text-base font-semibold"
          />
        ) : (
          <h2 className="min-w-0 flex-1">
            <button
              type="button"
              autoFocus={refocus}
              title="Rename list"
              onClick={() => setRenaming(true)}
              className="flex min-h-9 w-full cursor-[inherit] items-center gap-2 rounded-lg text-left font-semibold"
            >
              <ListName list={list} />
            </button>
          </h2>
        )}
        {canEdit && (
          <div className="list-tools flex shrink-0">
            <button
              type="button"
              ref={setActivatorNodeRef}
              {...attributes}
              aria-label={`Move list ${list.title}`}
              title="Move list"
              className={`${iconButton} cursor-grab`}
            >
              <svg viewBox="0 0 10 16" className="h-4" fill="currentColor" aria-hidden="true">
                {[2, 8, 14].map((y) => (
                  <g key={y}>
                    <circle cx="2" cy={y} r="1.4" />
                    <circle cx="8" cy={y} r="1.4" />
                  </g>
                ))}
              </svg>
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Delete list ${list.title}`}
              title="Delete list"
              className={iconButton}
            >
              <svg viewBox="0 0 12 12" className="h-3" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                <path d="M1 1l10 10M11 1L1 11" />
              </svg>
            </button>
          </div>
        )}
      </div>

      <SortableContext items={list.cards.map((card) => card.id)} strategy={verticalListSortingStrategy}>
        {/* The padding leaves room for focus outlines and people's initials, which scrolling would cut off. */}
        <ul className="-mx-1.5 min-h-3 space-y-2 overflow-y-auto p-1.5">
          {list.cards.map((card) => (
            <CardItem
              key={card.id}
              card={card}
              listId={list.id}
              canEdit={canEdit}
              disabled={movingList}
              onOpen={() => onOpenCard(card.id)}
            />
          ))}
        </ul>
      </SortableContext>

      {canEdit && (
        <div className="shrink-0 pt-0.5 pb-1">
          <InlineForm
            label="Add card"
            placeholder="What needs doing?"
            maxLength={MAX_CARD_TITLE}
            onAdd={onAddCard}
          />
        </div>
      )}
    </li>
  );
}

function ListName({ list }: { list: List }) {
  return (
    <>
      <span className="min-w-0 break-words">{list.title}</span>
      <span className="text-sm font-normal text-muted tabular-nums">{list.cards.length}</span>
    </>
  );
}
