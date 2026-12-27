import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getBoard, getUser } from "@/lib/boards";
import { BoardView } from "./board-view";

// Check who is asking before sending anything.
export const instant = false;

async function loadBoard(params: PageProps<"/boards/[id]">["params"]) {
  const { id } = await params;
  if (!(await getUser())) redirect("/login");
  return (await getBoard(id)) ?? notFound();
}

export async function generateMetadata({ params }: PageProps<"/boards/[id]">): Promise<Metadata> {
  return { title: (await loadBoard(params)).title };
}

export default async function BoardPage({ params }: PageProps<"/boards/[id]">) {
  const board = await loadBoard(params);
  return <BoardView key={board.id} board={board} />;
}
