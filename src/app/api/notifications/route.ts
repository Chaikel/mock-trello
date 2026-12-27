import { getUser } from "@/lib/boards";
import { getNotices } from "@/lib/notifications";

/** Loads the panel. A server action would do, but those wait for each other. */
export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  if (!(await getUser())) return Response.json(null, { status: 401, headers });
  return Response.json(await getNotices(), { headers });
}
