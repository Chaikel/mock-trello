import Link from "next/link";
import { Screen, textLink } from "@/components/ui";

export default function BoardNotFound() {
  return (
    <Screen title="Board not found">
      <p className="leading-relaxed">
        It may have been deleted, or the link may be wrong.{" "}
        <Link href="/" className={textLink}>
          Go to your boards
        </Link>
      </p>
    </Screen>
  );
}
