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
        <div className="mt-8 mb-8 flex flex-wrap items-center justify-between gap-4 sm:mt-12">
          <h1 className="text-3xl font-semibold tracking-[-0.025em] sm:text-4xl">Boards</h1>
          <NewBoard />
        </div>

        <Invitations invitations={invitations} />

        {boards.length === 0 ? (
          invitations.length === 0 && (
            <p className="max-w-sm leading-relaxed text-muted">
              You don&apos;t have any boards yet. Create one to start adding tasks.
            </p>
          )
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {boards.map((board) => {
              const total = board.cardCounts.reduce((sum, count) => sum + count, 0);
              return (
                <li key={board.id} className="min-w-0">
                  <Link href={`/boards/${board.id}`} className="group block rounded-panel">
                    <div
                      className={`flex h-64 flex-col overflow-hidden rounded-panel px-5 pt-5 ${COLOR_CLASS[board.color]}`}
                    >
                      <h2 className="line-clamp-2 shrink-0 text-xl leading-snug font-semibold tracking-[-0.015em] break-words">
                        {board.title}
                      </h2>
                      <p className="mt-1 shrink-0 truncate text-sm text-muted">
                        {total} {total === 1 ? "card" : "cards"}
                        {board.shared &&
                          `, ${ROLE_NAME[board.shared.role].toLowerCase()}, shared by ${board.shared.owner}`}
                      </p>
                      <BoardMap cardCounts={board.cardCounts} />
                    </div>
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

// A small map of the board: one column per list, one block per card. It runs off the bottom.
function BoardMap({ cardCounts }: { cardCounts: number[] }) {
  return (
    <div
      aria-hidden="true"
      className="mt-6 flex min-h-0 flex-1 gap-2"
    >
      {cardCounts.slice(0, 6).map((count, column) => (
        <div
          key={column}
          className="max-w-20 flex-1 space-y-1.5 transition-transform duration-300 ease-out group-hover:-translate-y-1"
          style={{ transitionDelay: `${column * 30}ms` }}
        >
          <div className="mb-2.5 h-1 w-3/5 rounded-full bg-ink/45" />
          {Array.from({ length: Math.min(count, 7) }, (_, card) => (
            <div key={card} className="h-6 rounded-[5px] bg-white" />
          ))}
        </div>
      ))}
    </div>
  );
}
