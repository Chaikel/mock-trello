"use client";

import {
  useOptimistic,
  useState,
  useTransition,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from "react";
import { ConfirmDialog, Dialog } from "@/components/dialog";
import { FormError, SmallButton } from "@/components/ui";
import {
  MAX_EMAIL,
  ROLE_NAME,
  SHARED_ROLES,
  type Board,
  type Member,
  type SentInvite,
  type SharedRole,
  type Sharing,
} from "@/lib/board-model";
import { call } from "@/lib/call-action";
import { cancelInvite, changeRole, leaveBoard, removeMember, sendInvite } from "../actions";

type Props = { board: Board; sharing: Sharing };

export function ShareButton({ board, sharing }: Props) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [removing, setRemoving] = useState<Member | null>(null);
  const isOwner = board.role === "owner";

  return (
    <>
      <SmallButton look="quiet" onClick={() => setOpen(true)}>
        {isOwner ? "Share" : "People"}
      </SmallButton>
      {open && (
        <Dialog title={isOwner ? "Share board" : "People"} onClose={() => setOpen(false)}>
          {isOwner && <InviteForm boardId={board.id} />}
          <ul
            aria-label="People on this board"
            className="divide-y divide-hairline border-t border-b border-t-ink border-b-hairline"
          >
            <Person label={sharing.owner} note={isOwner ? "You" : undefined}>
              <RoleText>{ROLE_NAME.owner}</RoleText>
            </Person>
            {sharing.members.map((member) =>
              isOwner ? (
                <MemberRow
                  key={member.id}
                  boardId={board.id}
                  member={member}
                  onRemove={() => setRemoving(member)}
                />
              ) : (
                <Person key={member.id} label={member.label} note={member.isYou ? "You" : undefined}>
                  <RoleText>{ROLE_NAME[member.role]}</RoleText>
                </Person>
              ),
            )}
            {sharing.invites.map((invite) => (
              <InviteRow key={invite.id} boardId={board.id} invite={invite} />
            ))}
          </ul>
          <div className="mt-6 flex justify-between gap-2">
            {!isOwner && (
              <SmallButton look="quietDanger" className="-ml-4" onClick={() => setLeaving(true)}>
                Leave board
              </SmallButton>
            )}
            <SmallButton look="quiet" className="ml-auto" onClick={() => setOpen(false)}>
              Close
            </SmallButton>
          </div>
        </Dialog>
      )}
      {removing && (
        <ConfirmDialog
          title="Remove this person?"
          confirmLabel="Remove"
          onConfirm={async () => {
            const message = await call(removeMember(board.id, removing.id));
            if (message) return message;
            setRemoving(null);
          }}
          onClose={() => setRemoving(null)}
        >
          {removing.label} will no longer be able to open “{board.title}”. Their cards and changes
          stay.
        </ConfirmDialog>
      )}
      {leaving && (
        <ConfirmDialog
          title="Leave this board?"
          confirmLabel="Leave board"
          onConfirm={() => call(leaveBoard(board.id))}
          onClose={() => setLeaving(false)}
        >
          You won&apos;t be able to open “{board.title}” unless {sharing.owner} invites you again.
        </ConfirmDialog>
      )}
    </>
  );
}

function InviteForm({ boardId }: { boardId: string }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<SharedRole>("editor");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setSent(null);
    const address = email.trim();
    if (!address) return setError("Enter an email address.");
    startTransition(async () => {
      const message = await call(sendInvite(boardId, { email: address, role }));
      if (message) return setError(message);
      setEmail("");
      setSent(`Invited ${address}. They'll see it on their Boards page.`);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="mb-8">
      <label htmlFor="invite-email" className="mb-2 block text-sm font-medium">
        Email
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id="invite-email"
          type="email"
          autoFocus
          autoComplete="off"
          maxLength={MAX_EMAIL}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-describedby="invite-hint"
          className="h-10 min-w-0 flex-1 basis-full rounded-[3px] border border-line bg-white px-3 text-base hover:border-ink sm:basis-0 sm:text-sm"
        />
        <RoleSelect
          look="field"
          aria-label="Role"
          value={role}
          onChange={(event) => setRole(event.target.value as SharedRole)}
        />
        <SmallButton type="submit" disabled={pending}>
          {pending ? "Inviting…" : "Invite"}
        </SmallButton>
      </div>
      <p id="invite-hint" className="mt-3 text-sm text-muted">
        Editors can change lists and cards. Viewers can only look.
      </p>
      <div className="mt-2 empty:hidden">
        <FormError message={error} />
        <p role="status" className="text-sm font-medium break-words">
          {sent}
        </p>
      </div>
    </form>
  );
}

const roleSelectStyles = {
  field: "flex-1 border border-line bg-white px-2 hover:border-ink sm:flex-none",
  quiet: "-ml-1 bg-transparent font-medium hover:bg-ink/6",
};

type RoleSelectProps = ComponentProps<"select"> & { look: keyof typeof roleSelectStyles };

function RoleSelect({ look, ...props }: RoleSelectProps) {
  return (
    <select
      className={`h-10 cursor-pointer rounded-[3px] text-base sm:text-sm ${roleSelectStyles[look]}`}
      {...props}
    >
      {SHARED_ROLES.map((role) => (
        <option key={role} value={role}>
          {ROLE_NAME[role]}
        </option>
      ))}
    </select>
  );
}

type PersonProps = {
  label: string;
  note?: string;
  waiting?: boolean;
  wrap?: boolean;
  error?: string | null;
  children: ReactNode;
};

function Person({
  label,
  note,
  waiting = false,
  wrap = false,
  error = null,
  children,
}: PersonProps) {
  return (
    <li className="flex min-h-16 flex-wrap items-center gap-x-3 py-2 sm:flex-nowrap">
      <span
        aria-hidden="true"
        className={`grid size-9 shrink-0 place-items-center rounded-[3px] text-sm font-semibold uppercase ${waiting ? "border border-dashed border-line text-muted" : "bg-ink text-white"}`}
      >
        {label.charAt(0)}
      </span>
      <div className="min-w-0 flex-1 basis-40 text-sm">
        <p className="font-medium [overflow-wrap:anywhere]">{label}</p>
        {note && <p className="text-muted">{note}</p>}
        <FormError message={error} />
      </div>
      {/* On phones, a member's controls go under their email so it has room. */}
      <div
        className={`flex items-center justify-between gap-2 ${wrap ? "w-full pl-12 sm:w-auto sm:pl-0" : ""}`}
      >
        {children}
      </div>
    </li>
  );
}

function RoleText({ children }: { children: ReactNode }) {
  return <span className="shrink-0 text-sm text-muted">{children}</span>;
}

type MemberRowProps = { boardId: string; member: Member; onRemove: () => void };

function MemberRow({ boardId, member, onRemove }: MemberRowProps) {
  // Shows the new role while it saves, and goes back if it couldn't be saved.
  const [role, setRole] = useOptimistic(member.role);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function change(next: SharedRole) {
    setError(null);
    startTransition(async () => {
      setRole(next);
      setError(await call(changeRole(boardId, member.id, next)));
    });
  }

  return (
    <Person wrap label={member.label} error={error}>
      <RoleSelect
        look="quiet"
        aria-label={`Role for ${member.label}`}
        value={role}
        disabled={pending}
        onChange={(event) => change(event.target.value as SharedRole)}
      />
      <SmallButton
        look="quiet"
        className="-mr-3 px-3"
        aria-label={`Remove ${member.label}`}
        onClick={onRemove}
      >
        Remove
      </SmallButton>
    </Person>
  );
}

function InviteRow({ boardId, invite }: { boardId: string; invite: SentInvite }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <Person
      waiting
      label={invite.email}
      note={`Invited as ${invite.role === "editor" ? "an editor" : "a viewer"}`}
      error={error}
    >
      <SmallButton
        look="quiet"
        className="-mr-3 px-3"
        disabled={pending}
        aria-label={`Cancel invitation for ${invite.email}`}
        onClick={() =>
          startTransition(async () => setError(await call(cancelInvite(boardId, invite.id))))
        }
      >
        Cancel
      </SmallButton>
    </Person>
  );
}
