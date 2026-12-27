"use client";

import { useCallback, useEffect, useId, useState, useTransition, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/dialog";
import { FormError, SmallButton } from "@/components/ui";
import { NETWORK_ERROR } from "@/lib/auth-client";
import { MAX_COMMENT, type Comment, type Role } from "@/lib/board-model";
import { addComment, deleteComment, editComment, loadComments } from "../actions";
import { Initial } from "./people";

type Result = Awaited<ReturnType<typeof loadComments>>;
/** Runs an action and shows the comments it returns. Gives back a message if it failed. */
type Run = (action: Promise<Result>) => Promise<string | null>;

type Props = {
  boardId: string;
  cardId: string;
  role: Role;
  /** Goes up when anyone changes the comments, so they're loaded again. */
  changes: number;
};

export function Comments({ boardId, cardId, role, changes }: Props) {
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Comment | null>(null);
  const headingId = useId();
  const canWrite = role !== "viewer";

  const run: Run = useCallback(async (action) => {
    try {
      const result = await action;
      if (result.comments) setComments(result.comments);
      return result.error;
    } catch (error) {
      if (error instanceof TypeError) return NETWORK_ERROR;
      throw error;
    }
  }, []);

  useEffect(() => {
    const load = async () => setLoadError(await run(loadComments(boardId, cardId)));
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [boardId, cardId, run, changes]);

  return (
    <section aria-labelledby={headingId} className="mt-8 border-t border-ink pt-5">
      <h3 id={headingId} className="text-sm font-medium">
        Comments
        {comments && comments.length > 0 && (
          <span className="ml-2 font-normal text-muted tabular-nums">{comments.length}</span>
        )}
      </h3>
      <FormError message={loadError} />
      {!comments && !loadError && <p className="mt-3 text-sm text-muted">Loading…</p>}
      {comments?.length === 0 && <p className="mt-3 text-sm text-muted">No comments yet.</p>}
      {comments && comments.length > 0 && (
        <ul className="mt-2 divide-y divide-hairline">
          {comments.map((comment) => (
            <CommentRow
              key={comment.id}
              comment={comment}
              canEdit={canWrite && comment.isYours}
              canDelete={role === "owner" || (canWrite && comment.isYours)}
              onSave={(text) => run(editComment(boardId, cardId, comment.id, text))}
              onDelete={() => setDeleting(comment)}
            />
          ))}
        </ul>
      )}
      {canWrite && (
        <div className="mt-4">
          <CommentForm
            label="Add a comment"
            submitLabel="Comment"
            onSave={(text) => run(addComment(boardId, cardId, text))}
          />
        </div>
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete this comment?"
          confirmLabel="Delete comment"
          onConfirm={async () => {
            const message = await run(deleteComment(boardId, cardId, deleting.id));
            if (message) return message;
            setDeleting(null);
          }}
          onClose={() => setDeleting(null)}
        >
          {deleting.isYours ? "Your comment" : `The comment by ${deleting.author}`} will be deleted.
          This can&apos;t be undone.
        </ConfirmDialog>
      )}
    </section>
  );
}

function timeLabel(iso: string) {
  const date = new Date(iso);
  const thisYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: thisYear ? undefined : "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const textButton =
  "rounded-[3px] py-1 font-medium text-muted underline-offset-4 hover:text-ink hover:underline";

type RowProps = {
  comment: Comment;
  canEdit: boolean;
  canDelete: boolean;
  onSave: (text: string) => Promise<string | null>;
  onDelete: () => void;
};

function CommentRow({ comment, canEdit, canDelete, onSave, onDelete }: RowProps) {
  const [editing, setEditing] = useState(false);
  const { author, isYours, text, createdAt, edited } = comment;

  return (
    <li className="flex gap-3 py-4">
      <Initial name={author} size="medium" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="flex min-h-7 flex-wrap items-center gap-x-2">
          <span className="font-medium [overflow-wrap:anywhere]">{isYours ? "You" : author}</span>
          <span className="text-muted">
            <time dateTime={createdAt}>{timeLabel(createdAt)}</time>
            {edited && " · Edited"}
          </span>
        </p>
        {editing && canEdit ? (
          <div className="mt-2">
            <CommentForm
              label="Edit comment"
              submitLabel="Save comment"
              text={text}
              onSave={async (next) => {
                const message = await onSave(next);
                if (!message) setEditing(false);
                return message;
              }}
              onCancel={() => setEditing(false)}
            />
          </div>
        ) : (
          <>
            <p className="leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap">{text}</p>
            {(canEdit || canDelete) && (
              <div className="mt-1 flex gap-4">
                {canEdit && (
                  <button type="button" className={textButton} onClick={() => setEditing(true)}>
                    Edit
                  </button>
                )}
                {canDelete && (
                  <button type="button" className={textButton} onClick={onDelete}>
                    Delete
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </li>
  );
}

type FormProps = {
  label: string;
  submitLabel: string;
  text?: string;
  onSave: (text: string) => Promise<string | null>;
  onCancel?: () => void;
};

function CommentForm({ label, submitLabel, text = "", onSave, onCancel }: FormProps) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const next = String(new FormData(form).get("comment")).trim();
    if (!next) return setError("Write something first.");
    setError(null);
    startTransition(async () => {
      const message = await onSave(next);
      if (message) setError(message);
      else form.reset();
    });
  }

  return (
    <form onSubmit={submit}>
      {/* Not controlled, so hasUnsentComment can compare it with what it started as. */}
      <textarea
        name="comment"
        data-comment
        rows={2}
        aria-label={label}
        placeholder={onCancel ? undefined : label}
        autoFocus={Boolean(onCancel)}
        defaultValue={text}
        maxLength={MAX_COMMENT}
        readOnly={pending}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
        className="block field-sizing-content max-h-60 min-h-18 w-full resize-none rounded-[3px] border border-line bg-white p-3 text-base hover:border-ink sm:text-sm"
      />
      <FormError message={error} />
      <div className="mt-2 flex justify-end gap-2">
        {onCancel && (
          <SmallButton look="quiet" onClick={onCancel}>
            Cancel
          </SmallButton>
        )}
        <SmallButton type="submit" disabled={pending}>
          {submitLabel}
        </SmallButton>
      </div>
    </form>
  );
}

/** True if a comment box inside `element` holds text that hasn't been sent. */
export function hasUnsentComment(element: HTMLElement) {
  const boxes = element.querySelectorAll<HTMLTextAreaElement>("textarea[data-comment]");
  return Array.from(boxes).some((box) => box.value.trim() !== box.defaultValue.trim());
}
