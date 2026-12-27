"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Dialog } from "@/components/dialog";
import { FormError, SmallButton } from "@/components/ui";
import { NETWORK_ERROR } from "@/lib/auth-client";
import { createBoard } from "./actions";
import { BoardFields, readBoardFields } from "./board-fields";

export function NewBoard() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = readBoardFields(event.currentTarget);
    if (!fields.title) return setError("Give the board a name.");
    setError(null);
    startTransition(async () => {
      // When it works, the server sends us to the new board.
      const message = await createBoard(fields).catch((e) => {
        if (e instanceof TypeError) return NETWORK_ERROR;
        throw e;
      });
      if (message) setError(message);
    });
  }

  function close() {
    setOpen(false);
    setError(null);
  }

  return (
    <>
      <SmallButton onClick={() => setOpen(true)}>New board</SmallButton>
      {open && (
        <Dialog title="New board" onClose={close}>
          <form onSubmit={submit} className="space-y-6">
            <BoardFields />
            <FormError message={error} />
            <div className="flex justify-end gap-2">
              <SmallButton look="quiet" onClick={close}>
                Cancel
              </SmallButton>
              <SmallButton type="submit" disabled={pending}>
                {pending ? "Creating…" : "Create board"}
              </SmallButton>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
