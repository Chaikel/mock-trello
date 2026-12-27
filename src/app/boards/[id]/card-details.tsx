import { Dialog } from "@/components/dialog";
import { SmallButton } from "@/components/ui";
import type { Card } from "@/lib/board-model";
import { DueDate } from "./card-item";

/** A card as viewers see it, with nothing to edit. */
export function CardDetails({ card, onClose }: { card: Card; onClose: () => void }) {
  return (
    <Dialog title={card.title} onClose={onClose}>
      <div className="space-y-4">
        {card.dueDate && (
          <p className="text-sm text-muted">
            <DueDate date={card.dueDate} />
          </p>
        )}
        {card.description ? (
          <p className="leading-relaxed break-words whitespace-pre-wrap">{card.description}</p>
        ) : (
          <p className="text-muted">This card has no description.</p>
        )}
      </div>
      <div className="mt-8 flex justify-end">
        <SmallButton look="quiet" onClick={onClose}>
          Close
        </SmallButton>
      </div>
    </Dialog>
  );
}
