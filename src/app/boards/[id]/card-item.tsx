"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Card } from "@/lib/board-model";
import { useToday } from "./use-browser";

const face = "rounded-[3px] border bg-white p-3 text-left text-sm leading-snug";

export function CardFace({ card }: { card: Card }) {
  return (
    <>
      <p className="break-words whitespace-pre-wrap">{card.title}</p>
      {(card.dueDate || card.description) && (
        <div className="mt-2.5 flex items-center gap-2 text-xs text-muted">
          {card.dueDate && <DueDate date={card.dueDate} />}
          {card.description && (
            <svg viewBox="0 0 14 10" className="w-3.5" role="img" aria-label="Has a description">
              <path d="M0 1h14M0 5h14M0 9h8" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          )}
        </div>
      )}
    </>
  );
}

export function DueDate({ date }: { date: string }) {
  const today = useToday();
  const label = new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: today && date.slice(0, 4) !== today.slice(0, 4) ? "numeric" : undefined,
  });
  if (today && date < today) {
    return <span className="font-semibold text-danger">Was due {label}</span>;
  }
  if (date === today) return <span className="font-semibold text-accent">Due today</span>;
  return <span>Due {label}</span>;
}

type Props = {
  card: Card;
  listId: string;
  /** False for viewers, who can open a card but not move it. */
  canEdit: boolean;
  disabled: boolean;
  onOpen: () => void;
};

export function CardItem({ card, listId, canEdit, disabled, onOpen }: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    data: { type: "card", listId },
    disabled: canEdit ? { droppable: disabled } : true,
  });

  if (!canEdit) {
    return (
      <li>
        <button
          type="button"
          onClick={onOpen}
          className={`${face} block w-full border-hairline hover:border-ink`}
        >
          <CardFace card={card} />
        </button>
      </li>
    );
  }

  return (
    <li>
      <div
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        aria-roledescription="card"
        onClick={onOpen}
        onKeyDown={(event) => {
          // Space picks the card up; Enter opens it, unless it's being moved.
          if (event.key === "Enter" && !isDragging) {
            // Otherwise the same key press also submits the form that opens.
            event.preventDefault();
            onOpen();
          } else {
            listeners?.onKeyDown?.(event);
          }
        }}
        style={{ transform: CSS.Translate.toString(transform), transition }}
        className={`${face} cursor-pointer select-none hover:border-ink ${isDragging ? "border-dashed border-line opacity-40" : "border-hairline"}`}
      >
        <CardFace card={card} />
      </div>
    </li>
  );
}

/** The copy that follows the pointer. */
export function DraggedCard({ card }: { card: Card }) {
  return (
    <div className={`${face} rotate-2 cursor-grabbing border-ink shadow-[4px_4px_0_var(--color-ink)]`}>
      <CardFace card={card} />
    </div>
  );
}
