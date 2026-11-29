// A fight in the street's page (town mode, U13): the two, each a tap from their page, and how each came out of it; where
// and when, with Go to; how it went; who saw it, a row each with what they did, what they made of it and what they are to
// the two, each a tap from their page; what it cost; the case before the town's justice. Laid as What now?'s rows are
// (each a row, its keys under it, every key a fingertip), in the inspector's body; asks for nothing itself.
import type { PlaceInspectFight } from "../bridge/index.ts";
import { el } from "./why.ts";

/** The page's body, a list of its parts. */
export function fightEl(
  x: PlaceInspectFight,
  open: (ref: string) => void,
  go: (g: { id: number | null; lot: number | null }) => void,
): HTMLElement[] {
  const out: HTMLElement[] = [];
  const keys = (
    words: string,
    ref: string | null,
    to: { id: number | null; lot: number | null } | null,
  ): HTMLElement => {
    const k = el("div", "place-tip-keys");
    if (to) {
      const b = el("button", "place-tip-go", "🎯 Go to");
      b.setAttribute("aria-label", `Go to it: ${words}`);
      b.onclick = () => go(to);
      k.append(b);
    }
    if (ref) {
      const b = el("button", "place-tip-open", "Open ▸");
      b.setAttribute("aria-label", `Open their page: ${words}`);
      b.onclick = () => open(ref);
      k.append(b);
    }
    return k;
  };
  // The two.
  const two = el("div", "place-tips place-fight-two");
  for (const t of x.two) {
    const row = el("div", "place-tip place-fight-one");
    row.append(el("p", "place-tip-words", `👊 ${t.name}`), el("p", "place-insp-why", t.words));
    row.append(keys(t.name, t.ref, { id: t.id, lot: null }));
    two.append(row);
  }
  out.push(two);
  // Where and when, and how it went.
  const where = el("div", "place-tip place-fight-where");
  where.append(
    el(
      "p",
      "place-tip-words",
      `📍 ${x.where.charAt(0).toUpperCase()}${x.where.slice(1)}, ${x.when}`,
    ),
  );
  if (x.lot !== null) where.append(keys("where they fought", null, { id: null, lot: x.lot }));
  out.push(where, el("h3", "place-insp-sub place-insp-section", "How it went"));
  const went = el("ul", "place-insp-life place-fight-went");
  for (const w of x.went) went.append(el("li", "", w));
  out.push(went, el("h3", "place-insp-sub place-insp-section", "Who saw it"));
  if (!x.seen.length)
    out.push(
      el(
        "p",
        "place-insp-why",
        x.kept
          ? "No one: none of the town was near enough to see it."
          : "The town kept no account of who saw it.",
      ),
    );
  else {
    const seen = el("div", "place-tips place-fight-seen");
    for (const s of x.seen) {
      const row = el("div", "place-tip place-fight-witness");
      row.dataset.id = String(s.id);
      row.append(
        el("p", "place-tip-words", `${s.icon} ${s.name}${s.tie ? `, ${s.tie}` : ""}`),
        el("p", "place-insp-why", `${s.does}. ${s.felt}`),
      );
      row.append(keys(s.name, s.ref, null));
      seen.append(row);
    }
    out.push(seen);
  }
  out.push(el("h3", "place-insp-sub place-insp-section", "What it cost"));
  const cost = el("ul", "place-insp-life place-fight-cost");
  for (const c of x.cost) cost.append(el("li", "", c));
  out.push(cost);
  const court = el("div", "place-tip place-fight-court");
  court.append(el("p", "place-tip-words", `⚖️ ${x.court.words}`));
  if (x.court.ref) court.append(keys("the one brought", x.court.ref, null));
  out.push(court);
  return out;
}
