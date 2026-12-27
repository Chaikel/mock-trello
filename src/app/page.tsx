import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOutButton } from "@/components/log-out-button";
import { Logo } from "@/components/logo";
import { RefreshOnFocus } from "@/components/refresh-on-focus";
import { COLOR_CLASS, ROLE_NAME } from "@/lib/board-model";
import { getBoards, getUser } from "@/lib/boards";
import { getUnreadCount } from "@/lib/notifications";
import { getInvitations } from "@/lib/sharing";
import { Invitations } from "./boards/invitations";
import { NewBoard } from "./boards/new-board";
import { Bell } from "./notifications/bell";

export const metadata: Metadata = { title: "Boards" };

// Check the session before sending anything, so logged-out visitors are redirected.
export const instant = false;

export default async function HomePage() {
  const user = await getUser();
  if (!user) redirect("/login");
  const [boards, invitations, unread] = await Promise.all([
    getBoards(),
    getInvitations(),
    getUnreadCount(),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-5 pb-20 sm:px-10">
      <RefreshOnFocus />
      <header className="flex h-20 items-center justify-between gap-4">
        <Logo />
        <div className="flex min-w-0 items-center gap-2">
          <p className="hidden truncate text-sm text-muted sm:block">{user.email}</p>
          <Bell unread={unread} refreshPage />
          <LogOutButton />
        </div>
      </header>

      <main>
        <div className="mt-10 mb-10 flex flex-wrap items-end justify-between gap-6 sm:mt-16">
          <h1 className="text-6xl font-bold tracking-[-0.05em] sm:text-8xl">Boards</h1>
          <NewBoard />
        </div>

        <Invitations invitations={invitations} />

        {boards.length === 0 ? (
          invitations.length === 0 && (
            <p className="border-t border-ink pt-6 text-muted">
              You don&apos;t have any boards yet. Create one to start adding tasks.
            </p>
          )
        ) : (
          <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {boards.map((board) => {
              const total = board.cardCounts.reduce((sum, count) => sum + count, 0);
              return (
                <li key={board.id} className="min-w-0">
                  <Link href={`/boards/${board.id}`} className="group block rounded-[3px]">
                    <BoardMap color={COLOR_CLASS[board.color]} cardCounts={board.cardCounts} />
                    <h2 className="mt-4 text-xl font-semibold tracking-[-0.02em] break-words underline-offset-4 group-hover:underline">
                      {board.title}
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      {total} {total === 1 ? "card" : "cards"}
                      {board.shared && <> · {ROLE_NAME[board.shared.role]}</>}
                    </p>
                    {board.shared && (
                      <p className="truncate text-sm text-muted">Shared by {board.shared.owner}</p>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}

// A small map of the board: one column per list, one block per card.
function BoardMap({ color, cardCounts }: { color: string; cardCounts: number[] }) {
  return (
    <div
      aria-hidden="true"
      className={`flex aspect-[16/10] gap-2 overflow-hidden rounded-[3px] p-5 ${color}`}
    >
      {cardCounts.slice(0, 6).map((count, column) => (
        <div
          key={column}
          className="max-w-20 flex-1 space-y-2 transition-transform duration-300 ease-out group-hover:-translate-y-1"
          style={{ transitionDelay: `${column * 30}ms` }}
        >
          <div className="h-1 rounded-full bg-paper" />
          {Array.from({ length: Math.min(count, 7) }, (_, card) => (
            <div key={card} className="h-5 rounded-[2px] bg-paper" />
          ))}
        </div>
      ))}
    </div>
  );
}
