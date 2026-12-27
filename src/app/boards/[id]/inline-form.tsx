"use client";

import { useEffect, useRef, useState } from "react";
import { SmallButton } from "@/components/ui";

type Props = {
  label: string;
  placeholder: string;
  maxLength: number;
  onAdd: (text: string) => void;
};

/** A quiet button that turns into a text box. It stays open to add several in a row. */
export function InlineForm({ label, placeholder, maxLength, onAdd }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [added, setAdded] = useState(0);
  const form = useRef<HTMLFormElement>(null);

  // What was just added can push the form off screen.
  useEffect(() => {
    if (added) form.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [added]);

  function add() {
    if (!text.trim()) return;
    onAdd(text.trim());
    setText("");
    setAdded((count) => count + 1);
  }

  function close() {
    setOpen(false);
    setText("");
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="-ml-3 h-11 w-[calc(100%+0.75rem)] rounded-[3px] px-3 text-left text-sm font-medium text-muted transition-colors hover:bg-ink/6 hover:text-ink"
      >
        + {label}
      </button>
    );
  }

  return (
    <form
      ref={form}
      className="scroll-mx-5 sm:scroll-mx-10"
      onSubmit={(event) => {
        event.preventDefault();
        add();
      }}
      onBlur={(event) => {
        if (!text.trim() && !event.currentTarget.contains(event.relatedTarget)) close();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
    >
      <textarea
        autoFocus
        rows={2}
        aria-label={placeholder}
        placeholder={placeholder}
        maxLength={maxLength}
        value={text}
        onChange={(event) => setText(event.target.value.replace(/\n/g, " "))}
        onKeyDown={(event) => {
          // isComposing: Enter is confirming a Japanese, Chinese or Korean word.
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            add();
          }
        }}
        className="block w-full resize-none rounded-[3px] border border-line bg-white p-3 text-base sm:text-sm"
      />
      <div className="mt-2 flex gap-1">
        <SmallButton type="submit">{label}</SmallButton>
        <SmallButton look="quiet" onClick={close}>
          Cancel
        </SmallButton>
      </div>
    </form>
  );
}
