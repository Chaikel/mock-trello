"use client";

import { createContext, useContext, type CSSProperties } from "react";
import type { Person } from "@/lib/board-model";
import type { Presence } from "@/lib/live-protocol";
import { PeopleContext } from "./people";
import type { Trace } from "./use-live";

// Color means someone is here now, or just did something. Everywhere else, people
// are ink. An initial always comes with the color, which can't be told apart by all.

const COLORS = 8;
const MAX_SHOWN = 4;

type Live = { others: Presence[]; traces: Record<string, Trace> };
export const LiveContext = createContext<Live>({ others: [], traces: {} });

/** Goes by the order people joined, so everyone sees the same person in the same color. */
function personColor(people: Person[], id: string) {
  const index = people.findIndex((person) => person.id === id);
  return `var(--person-${(Math.max(index, 0) % COLORS) + 1})`;
}

export function useTrace(id: string) {
  const people = useContext(PeopleContext);
  const trace = useContext(LiveContext).traces[id];
  const person = trace && people.find((other) => other.id === trace.by);
  return person ? { ...trace, person, color: personColor(people, person.id) } : null;
}

/** The people who have a card open right now. */
export function useOpenedBy(cardId: string) {
  const people = useContext(PeopleContext);
  return useContext(LiveContext)
    .others.filter((other) => other.cards.includes(cardId))
    .flatMap(({ id }) => {
      const person = people.find((other) => other.id === id);
      return person ? [{ ...person, color: personColor(people, id) }] : [];
    });
}

type TabProps = { name: string; color: string; className?: string };

function Tab({ name, color, className = "" }: TabProps) {
  return (
    <span
      aria-hidden="true"
      style={{ background: color }}
      className={`grid size-4.5 place-items-center text-[0.625rem] font-semibold text-white uppercase ${className}`}
    >
      {name.charAt(0)}
    </span>
  );
}

/** Goes inside a card's box, which must be `relative`. */
export function CardMarks({ cardId }: { cardId: string }) {
  const trace = useTrace(cardId);
  const openedBy = useOpenedBy(cardId);
  const names = openedBy.map((person) => person.name).join(", ");
  return (
    <>
      {trace && (
        <span
          key={trace.key}
          data-look={trace.look}
          style={{ "--person": trace.color } as CSSProperties}
          className="trace pointer-events-none absolute -inset-px"
        >
          <span aria-hidden="true" className="trace-edge absolute inset-y-0 left-0 w-[3px]" />
          {!openedBy.some((person) => person.id === trace.person.id) && (
            <Tab
              name={trace.person.name}
              color={trace.color}
              className="absolute top-0 right-0 rounded-tr-[3px]"
            />
          )}
        </span>
      )}
      {openedBy.length > 0 && (
        <span
          title={`Open now: ${names}`}
          className="mark-in pointer-events-none absolute -inset-px rounded-[3px] border-[1.5px]"
          style={{ borderColor: openedBy[0].color }}
        >
          <span className="absolute -top-px -right-px flex overflow-hidden rounded-tr-[3px]">
            {openedBy.slice(0, MAX_SHOWN).map((person) => (
              <Tab key={person.id} name={person.name} color={person.color} />
            ))}
          </span>
          <span className="sr-only">Open now: {names}</span>
        </span>
      )}
    </>
  );
}

/** The other people looking at the board. */
export function PeopleHere() {
  const people = useContext(PeopleContext);
  const { others } = useContext(LiveContext);
  const here = people.filter((person) => others.some((other) => other.id === person.id));
  if (!here.length) return null;
  const names = here.map((person) => person.name).join(", ");
  return (
    <div className="flex items-center gap-1" title={`Here now: ${names}`}>
      <span className="sr-only">Here now: {names}</span>
      {here.slice(0, MAX_SHOWN).map((person) => (
        <span
          key={person.id}
          aria-hidden="true"
          style={{ background: personColor(people, person.id) }}
          className="mark-in grid size-7 shrink-0 place-items-center rounded-[3px] text-xs font-semibold text-white uppercase"
        >
          {person.name.charAt(0)}
        </span>
      ))}
      {here.length > MAX_SHOWN && (
        <span aria-hidden="true" className="ml-1 text-sm text-muted tabular-nums">
          +{here.length - MAX_SHOWN}
        </span>
      )}
    </div>
  );
}
