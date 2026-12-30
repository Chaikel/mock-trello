"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Card } from "@/lib/board-model";
import { CardMarks } from "./live-marks";
import { Initial, useAssignees } from "./people";
import { useToday } from "./use-browser";

const face = "on-tone rounded-control p-3 text-left text-[0.9375rem] leading-snug";

const MAX_INITIALS = 3;

export function CardFace({ card }: { card: Card }) {
  const assignees = useAssignees(card.assignees);
  return (
    <>
      {/* The padding keeps clear of the initial that can appear in the corner. */}
      <p className="pr-2 break-words whitespace-pre-wrap">{card.title}</p>
      {(card.dueDate || card.description || card.commentCount > 0 || assignees.length > 0) && (
        <div className="mt-2.5 flex min-h-6 items-center gap-2.5 text-xs text-muted">
          {card.dueDate && <DueDate date={card.dueDate} />}
          {card.description && (
            <svg viewBox="0 0 14 10" className="w-3.5" role="img" aria-label="Has a description">
              <path d="M0 1h14M0 5h14M0 9h8" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          )}
          {card.commentCount > 0 && (
            <span className="flex items-center gap-1 tabular-nums">
              <svg viewBox="0 0 14 13" className="w-3.5" fill="none" aria-hidden="true">
                <path d="M1 1h12v8H6l-3 3V9H1z" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              {card.commentCount}
              <span className="sr-only">{card.commentCount === 1 ? "comment" : "comments"}</span>
            </span>
          )}
          {assignees.length > 0 && (
            <span
              className="ml-auto flex items-center gap-1"
              title={assignees.map((person) => person.name).join(", ")}
            >
              <span className="sr-only">
                Assigned to {assignees.map((person) => person.name).join(", ")}
              </span>
              {assignees.slice(0, MAX_INITIALS).map((person) => (
                <Initial key={person.id} name={person.name} size="small" />
              ))}
              {assignees.length > MAX_INITIALS && (
                <span aria-hidden="true" className="ml-1">
                  +{assignees.length - MAX_INITIALS}
                </span>
              )}
            </span>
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
      <li data-glide={card.id}>
        <button
          type="button"
          onClick={onOpen}
          className={`${face} card relative block w-full`}
        >
          <CardFace card={card} />
          <CardMarks cardId={card.id} />
        </button>
      </li>
    );
  }

  return (
    <li data-glide={card.id}>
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
        className={`${face} card relative cursor-pointer select-none ${isDragging ? "opacity-35" : ""}`}
      >
        <CardFace card={card} />
        <CardMarks cardId={card.id} />
      </div>
    </li>
  );
}

/** The copy that follows the pointer. */
export function DraggedCard({ card }: { card: Card }) {
  return (
    <div className={`${face} rotate-[1.5deg] cursor-grabbing shadow-float`}>
      <CardFace card={card} />
    </div>
  );
}
