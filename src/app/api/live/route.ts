import type { NextRequest } from "next/server";
import { getLiveAccess } from "@/lib/boards";

/** Asked by the WebSocket server, with the cookies of whoever is connecting. */
export async function GET(request: NextRequest) {
  const boardId = request.nextUrl.searchParams.get("board") ?? "";
  return Response.json(await getLiveAccess(boardId), { headers: { "Cache-Control": "no-store" } });
}
