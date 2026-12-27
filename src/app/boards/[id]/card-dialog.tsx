"use client";

import { useRef, useState, type FormEvent } from "react";
import { ConfirmDialog, Dialog } from "@/components/dialog";
import { Field, FormError, SmallButton } from "@/components/ui";
import { MAX_CARD_TITLE, MAX_DESCRIPTION, type Card, type CardFields, type Role } from "@/lib/board-model";
import { Comments, hasUnsentComment } from "./comments";
import { AssigneePicker } from "./people";

type Props = {
  boardId: string;
  role: Role;
  card: Card;
  /** Why the last change to the board wasn't saved. */
  saveError: string | null;
  onSave: (fields: CardFields) => void;
  onAssign: (personId: string, assign: boolean) => void;
  onDelete: () => void;
  onClose: () => void;
};

function readFields(form: HTMLFormElement) {
  const data = new FormData(form);
  return {
    title: String(data.get("title")).trim(),
    description: String(data.get("description")).trim(),
    dueDate: String(data.get("dueDate")) || null,
  };
}

export function CardDialog({
  boardId,
  role,
  card,
  saveError,
  onSave,
  onAssign,
  onDelete,
  onClose,
}: Props) {
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState<"delete" | "discard" | null>(null);
  // The card as it was when this opened. A save in the background can refresh `card`.
  const [original, setOriginal] = useState<CardFields>(card);
  const form = useRef<HTMLFormElement>(null);
  const comments = useRef<HTMLDivElement>(null);

  const unsent = () => comments.current !== null && hasUnsentComment(comments.current);

  /** Asks first if there are unsaved edits. */
  function canClose() {
    if (!form.current) return true;
    const fields = readFields(form.current);
    const edited =
      fields.title !== original.title ||
      fields.description !== original.description ||
      fields.dueDate !== original.dueDate ||
      unsent();
    if (edited) setAsking("discard");
    return !edited;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = readFields(event.currentTarget);
    if (!fields.title) return setError("Give the card a title.");
    const saved = { id: card.id, ...fields };
    // Someone else may have edited the card meanwhile. Keep what they changed in
    // any field that wasn't touched here.
    onSave({
      id: card.id,
      title: fields.title === original.title ? card.title : fields.title,
      description:
        fields.description === original.description ? card.description : fields.description,
      dueDate: fields.dueDate === original.dueDate ? card.dueDate : fields.dueDate,
    });
    // The card is saved, but a comment still being written would be lost.
    if (unsent()) {
      setOriginal(saved);
      setAsking("discard");
    } else {
      onClose();
    }
  }

  return (
    <>
      <Dialog title="Edit card" onClose={onClose} canClose={canClose}>
        <form ref={form} onSubmit={submit} className="space-y-6">
          <Field
            label="Title"
            name="title"
            defaultValue={card.title}
            maxLength={MAX_CARD_TITLE}
            autoComplete="off"
          />
          <div>
            <label htmlFor="description" className="mb-2 block text-sm font-medium">
              Description
            </label>
            <textarea
              id="description"
              name="description"
              rows={5}
              defaultValue={card.description}
              maxLength={MAX_DESCRIPTION}
              className="block w-full resize-y rounded-[3px] border border-line bg-white p-3.5 text-base hover:border-ink"
            />
          </div>
          <Field
            label="Due date"
            name="dueDate"
            type="date"
            defaultValue={card.dueDate ?? ""}
            max="9999-12-31"
            required={false}
          />
          <AssigneePicker assignees={card.assignees} onToggle={onAssign} />
          <FormError message={error ?? saveError} />
          <div className="flex flex-wrap justify-between gap-2">
            <SmallButton look="quietDanger" className="-ml-4" onClick={() => setAsking("delete")}>
              Delete card
            </SmallButton>
            <div className="flex gap-2">
              <SmallButton look="quiet" onClick={() => canClose() && onClose()}>
                Cancel
              </SmallButton>
              <SmallButton type="submit">Save</SmallButton>
            </div>
          </div>
        </form>
        <div ref={comments}>
          <Comments boardId={boardId} cardId={card.id} role={role} />
        </div>
      </Dialog>
      {asking === "delete" && (
        <ConfirmDialog
          title="Delete this card?"
          confirmLabel="Delete card"
          onConfirm={onDelete}
          onClose={() => setAsking(null)}
        >
          “{original.title}”{card.commentCount > 0 && " and its comments"} will be deleted. This
          can&apos;t be undone.
        </ConfirmDialog>
      )}
      {asking === "discard" && (
        <ConfirmDialog
          title="Discard your changes?"
          confirmLabel="Discard changes"
          cancelLabel="Keep editing"
          onConfirm={onClose}
          onClose={() => setAsking(null)}
        >
          You have edits or a comment on this card that haven&apos;t been saved.
        </ConfirmDialog>
      )}
    </>
  );
}
