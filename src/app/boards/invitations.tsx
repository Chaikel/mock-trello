"use client";

import { useState, useTransition } from "react";
import { FormError, SmallButton } from "@/components/ui";
import { COLOR_CLASS, type Invitation } from "@/lib/board-model";
import { call } from "@/lib/call-action";
import { acceptInvite, declineInvite } from "./actions";

/** Rendered even when empty, so the result of the last answer stays on screen. */
export function Invitations({ invitations }: { invitations: Invitation[] }) {
  const [result, setResult] = useState<string | null>(null);

  return (
    <>
      {invitations.length > 0 && (
        <section aria-labelledby="invitations" className="mb-14">
          <h2 id="invitations" className="mb-3 text-sm font-medium">
            Invitations
          </h2>
          <ul className="divide-y divide-hairline border-t border-b border-t-ink border-b-hairline">
            {invitations.map((invitation) => (
              <InvitationRow key={invitation.id} invitation={invitation} onAnswer={setResult} />
            ))}
          </ul>
        </section>
      )}
      <p role="status" className={result ? "mb-8 text-sm text-muted" : "sr-only"}>
        {result}
      </p>
    </>
  );
}

type RowProps = { invitation: Invitation; onAnswer: (result: string | null) => void };

function InvitationRow({ invitation, onAnswer }: RowProps) {
  const { id, role, from, board } = invitation;
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function answer(action: typeof acceptInvite, done: string) {
    setError(null);
    onAnswer(null);
    startTransition(async () => {
      const message = await call(action(id));
      if (message) setError(message);
      else onAnswer(done);
    });
  }

  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-4 py-5">
      <div aria-hidden="true" className={`size-11 shrink-0 rounded-[3px] ${COLOR_CLASS[board.color]}`} />
      <div className="min-w-0 flex-1 basis-56">
        <h3 className="text-xl font-semibold tracking-[-0.02em] break-words">{board.title}</h3>
        <p className="mt-0.5 text-sm break-words text-muted">
          {from} invited you as {role === "editor" ? "an editor" : "a viewer"}
        </p>
        <FormError message={error} />
      </div>
      <div className="flex gap-2">
        <SmallButton
          disabled={pending}
          aria-label={`Accept invitation to ${board.title}`}
          onClick={() => answer(acceptInvite, `You joined “${board.title}”.`)}
        >
          Accept
        </SmallButton>
        <SmallButton
          look="quiet"
          disabled={pending}
          aria-label={`Decline invitation to ${board.title}`}
          onClick={() => answer(declineInvite, `You declined “${board.title}”.`)}
        >
          Decline
        </SmallButton>
      </div>
    </li>
  );
}
