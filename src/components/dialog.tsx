"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { FormError, SmallButton } from "@/components/ui";

type DialogProps = {
  title: string;
  onClose: () => void;
  /** Called when the user tries to dismiss it. Return false to keep it open. */
  canClose?: () => boolean;
  children: ReactNode;
};

/** Opens when rendered. Stop rendering it to close it. */
export function Dialog({ title, onClose, canClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    // Next.js keeps pages mounted after you leave them, so close it here too.
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        // A dialog opened from inside this one handles its own keys.
        if ((event.target as Element).closest("dialog") !== event.currentTarget) return;
        // Browsers can ignore a cancelled "cancel" event, so stop the key itself.
        if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
        if (canClose && !canClose()) event.preventDefault();
      }}
      onCancel={(event) => {
        // React also passes on events from a dialog opened inside this one.
        if (event.target !== event.currentTarget) return;
        // Other ways to dismiss, such as the back gesture on Android.
        if (canClose && !canClose()) event.preventDefault();
      }}
      onClose={(event) => {
        // The event arrives late, so check the dialog wasn't reopened meanwhile.
        if (!event.currentTarget.open) onClose();
      }}
      className="surface m-auto w-[calc(100%-2rem)] max-w-lg rounded-panel p-6 shadow-float backdrop:bg-black/35 sm:p-8"
    >
      <h2 id={titleId} className="mb-6 text-2xl font-semibold tracking-[-0.02em] text-balance [overflow-wrap:anywhere]">
        {title}
      </h2>
      {children}
    </dialog>
  );
}

type ConfirmDialogProps = {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** Can return a message if it didn't work. */
  onConfirm: () => void | Promise<string | null | void>;
  onClose: () => void;
};

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setPending(true);
    setError((await onConfirm()) ?? null);
    setPending(false);
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <p className="mb-6 leading-relaxed break-words">{children}</p>
      <FormError message={error} />
      <div className="mt-6 flex justify-end gap-2">
        <SmallButton look="quiet" onClick={onClose} autoFocus>
          {cancelLabel}
        </SmallButton>
        <SmallButton look="danger" onClick={confirm} disabled={pending}>
          {confirmLabel}
        </SmallButton>
      </div>
    </Dialog>
  );
}
