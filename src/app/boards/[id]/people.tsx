"use client";

import { createContext, useContext } from "react";
import type { Person } from "@/lib/board-model";

/** Everyone on the board, so cards can turn ids into names. */
export const PeopleContext = createContext<Person[]>([]);

/** The people a card is assigned to. Skips anyone who has just left the board. */
export function useAssignees(ids: string[]) {
  const people = useContext(PeopleContext);
  return ids.flatMap((id) => people.find((person) => person.id === id) ?? []);
}

const sizes = {
  small: "size-5 rounded-[2px] text-[0.625rem]",
  medium: "size-7 rounded-[3px] text-xs",
  large: "size-9 rounded-[3px] text-sm",
};

type InitialProps = { name: string; size: keyof typeof sizes; outlined?: boolean };

/** A square with someone's initial. The name itself should be nearby for screen readers. */
export function Initial({ name, size, outlined = false }: InitialProps) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center font-semibold uppercase ${sizes[size]} ${outlined ? "border border-dashed border-line text-muted" : "bg-ink text-white"}`}
    >
      {name.charAt(0)}
    </span>
  );
}

type PickerProps = { assignees: string[]; onToggle: (personId: string, assign: boolean) => void };

/** Saves each click at once, apart from the rest of the card. */
export function AssigneePicker({ assignees, onToggle }: PickerProps) {
  const people = useContext(PeopleContext);
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Assigned to</legend>
      <div className="flex flex-wrap gap-2">
        {people.map(({ id, name }) => {
          const assigned = assignees.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-pressed={assigned}
              onClick={() => onToggle(id, !assigned)}
              className={`flex h-10 max-w-full items-center gap-2 rounded-[3px] border pr-3 pl-1.5 text-sm transition-colors ${assigned ? "border-ink bg-white font-medium" : "border-hairline text-muted hover:border-ink hover:text-ink"}`}
            >
              <Initial name={name} size="medium" outlined={!assigned} />
              <span className="truncate">{name}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
