"use client";

import { useState, type FormEvent } from "react";
import { ConfirmDialog, Dialog } from "@/components/dialog";
import { FormError, SmallButton } from "@/components/ui";
import type { Board, BoardColor } from "@/lib/board-model";
import { deleteBoard } from "../actions";
import { BoardFields, readBoardFields } from "../board-fields";

type Props = {
  board: Board;
  onSave: (fields: { title: string; color: BoardColor }) => void;
};

export function BoardSettings({ board, onSave }: Props) {
  const [open, setOpen] = useState<"settings" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setOpen(null);
    setError(null);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = readBoardFields(event.currentTarget);
    if (!fields.title) return setError("Give the board a name.");
    onSave(fields);
    close();
  }

  return (
    <>
      <SmallButton look="quiet" onClick={() => setOpen("settings")}>
        Settings
      </SmallButton>
      {open === "settings" && (
        <Dialog title="Board settings" onClose={close}>
          <form onSubmit={submit} className="space-y-6">
            <BoardFields title={board.title} color={board.color} />
            <FormError message={error} />
            <div className="flex flex-wrap justify-between gap-2">
              <SmallButton look="quietDanger" className="-ml-4" onClick={() => setOpen("delete")}>
                Delete board
              </SmallButton>
              <div className="flex gap-2">
                <SmallButton look="quiet" onClick={close}>
                  Cancel
                </SmallButton>
                <SmallButton type="submit">Save</SmallButton>
              </div>
            </div>
          </form>
        </Dialog>
      )}
      {open === "delete" && (
        <ConfirmDialog
          title="Delete this board?"
          confirmLabel="Delete board"
          onConfirm={() => deleteBoard(board.id)}
          onClose={close}
        >
          “{board.title}” and everything on it will be deleted. This can&apos;t be undone.
        </ConfirmDialog>
      )}
    </>
  );
}
