"use client";

import { useRef, useState, type FormEvent } from "react";
import { ConfirmDialog, Dialog } from "@/components/dialog";
import { Field, FormError, SmallButton } from "@/components/ui";
import { MAX_CARD_TITLE, MAX_DESCRIPTION, type Card } from "@/lib/board-model";

type Props = {
  card: Card;
  onSave: (card: Card) => void;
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

export function CardDialog({ card, onSave, onDelete, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState<"delete" | "discard" | null>(null);
  // The card as it was when this opened. A save in the background can refresh `card`.
  const [original] = useState(card);
  const form = useRef<HTMLFormElement>(null);

  /** Asks first if there are unsaved edits. */
  function canClose() {
    if (!form.current) return true;
    const fields = readFields(form.current);
    const edited =
      fields.title !== original.title ||
      fields.description !== original.description ||
      fields.dueDate !== original.dueDate;
    if (edited) setAsking("discard");
    return !edited;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = readFields(event.currentTarget);
    if (!fields.title) return setError("Give the card a title.");
    onSave({ id: card.id, ...fields });
    onClose();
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
          <FormError message={error} />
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
      </Dialog>
      {asking === "delete" && (
        <ConfirmDialog
          title="Delete this card?"
          confirmLabel="Delete card"
          onConfirm={onDelete}
          onClose={() => setAsking(null)}
        >
          “{original.title}” will be deleted. This can&apos;t be undone.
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
          Your edits to this card haven&apos;t been saved.
        </ConfirmDialog>
      )}
    </>
  );
}
