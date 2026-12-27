// Moves cards and lists to their new places instead of letting them jump.

const DURATION = 320;
const EASING = "cubic-bezier(0.2, 0.8, 0.2, 1)";

type Place = { rect: DOMRect; within: string | null; withinRect: DOMRect | null };

function measure(root: HTMLElement) {
  const places = new Map<string, Place>();
  for (const element of root.querySelectorAll<HTMLElement>("[data-glide]")) {
    const list = element.parentElement?.closest<HTMLElement>("[data-glide]") ?? null;
    places.set(element.dataset.glide!, {
      rect: element.getBoundingClientRect(),
      within: list?.dataset.glide ?? null,
      withinRect: list?.getBoundingClientRect() ?? null,
    });
  }
  return places;
}

/** How tall each list's stack of cards is. */
const stackHeights = (root: HTMLElement) =>
  new Map(
    Array.from(root.querySelectorAll<HTMLElement>("[data-glide] > ul"), (stack) => [
      stack,
      stack.offsetHeight,
    ]),
  );

/** `update` must change the page before it returns. */
export function glide(root: HTMLElement | null, update: () => void) {
  const still =
    !root || document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still) return update();

  const before = measure(root);
  const heights = stackHeights(root);
  update();
  const after = measure(root);
  const timing = { duration: DURATION, easing: EASING };

  // The stack grows or shrinks along with its cards, so none are cut off on the way.
  for (const [stack, height] of stackHeights(root)) {
    const old = heights.get(stack);
    if (old === undefined || old === height) continue;
    stack.animate([{ height: `${old}px` }, { height: `${height}px` }], timing);
  }
  for (const element of root.querySelectorAll<HTMLElement>("[data-glide]")) {
    const id = element.dataset.glide!;
    const from = before.get(id);
    const to = after.get(id)!;
    if (!from) {
      element.animate([{ opacity: 0 }, { opacity: 1 }], timing);
      continue;
    }
    if (from.within !== to.within) {
      flyAcross(element, from.rect, to.rect);
      continue;
    }
    // A card moves with its list, so only its movement inside the list counts.
    const x = from.rect.x - to.rect.x - ((from.withinRect?.x ?? 0) - (to.withinRect?.x ?? 0));
    const y = from.rect.y - to.rect.y - ((from.withinRect?.y ?? 0) - (to.withinRect?.y ?? 0));
    if (Math.abs(x) < 1 && Math.abs(y) < 1) continue;
    element.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], timing);
  }
}

/** Lists cut off what's outside them, so a copy makes the trip from one to another. */
function flyAcross(element: HTMLElement, from: DOMRect, to: DOMRect) {
  const copy = document.createElement("div");
  copy.append(...Array.from(element.cloneNode(true).childNodes));
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  Object.assign(copy.style, {
    position: "fixed",
    zIndex: "10",
    left: `${to.x}px`,
    top: `${to.y}px`,
    width: `${to.width}px`,
    pointerEvents: "none",
  });
  // If it lands in a part of the list that's scrolled away, it fades out on the way.
  const visible = element.parentElement!.getBoundingClientRect();
  const lands = to.top < visible.bottom && to.bottom > visible.top;
  document.body.append(copy);
  element.animate([{ opacity: 0 }, { opacity: 0 }], DURATION);
  const flight = copy.animate(
    [
      { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)`, opacity: 1 },
      { transform: "none", opacity: lands ? 1 : 0 },
    ],
    { duration: DURATION, easing: EASING, fill: "forwards" },
  );
  const land = () => copy.remove();
  flight.finished.then(land, land);
}
