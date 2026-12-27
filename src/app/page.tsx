import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LogOutButton } from "@/components/log-out-button";
import { Screen } from "@/components/ui";
import { auth } from "@/lib/auth";

// Check the session before sending anything, so logged-out visitors are redirected.
export const instant = false;

export default async function HomePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  return (
    <Screen title="You're logged in">
      <p className="mb-8 break-words text-muted">{session.user.email}</p>
      <LogOutButton />
    </Screen>
  );
}
