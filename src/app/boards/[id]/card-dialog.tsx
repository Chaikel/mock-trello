"use client";

import { useState, type FormEvent } from "react";
import { Dialog } from "@/components/dialog";
import { Field, FormError, SmallButton } from "@/components/ui";
import { MAX_CARD_TITLE, MAX_DESCRIPTION, type Card } from "@/lib/board-model";

type Props = {
  card: Card;
  onSave: (card: Card) => void;
  onDelete: () => void;
  onClose: () => void;
};

export function CardDialog({ card, onSave, onDelete, onClose }: Props) {
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title")).trim();
    if (!title) return setError("Give the card a title.");
    onSave({
      id: card.id,
      title,
      description: String(data.get("description")).trim(),
      dueDate: String(data.get("dueDate")) || null,
    });
    onClose();
  }

  return (
    <Dialog title="Edit card" onClose={onClose}>
      <form onSubmit={submit} className="space-y-6">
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
          <SmallButton look="quietDanger" className="-ml-4" onClick={onDelete}>
            Delete card
          </SmallButton>
          <div className="flex gap-2">
            <SmallButton look="quiet" onClick={onClose}>
              Cancel
            </SmallButton>
            <SmallButton type="submit">Save</SmallButton>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
