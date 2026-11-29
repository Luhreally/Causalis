// A fight in the street's page (town mode, U13): the two, each a tap from their page, and how each came out of it; where
// and when, with Go to; how it went; who saw it, a row each with what they did, what they made of it and what they are to
// the two, each a tap from their page; what it cost; the case before the town's justice. Laid as What now?'s rows are
// (each a row, its keys under it, every key a fingertip), in the inspector's body; asks for nothing itself.
// A killing's page (U14) is laid the same, with why as the town knows it after where and when, and its case at the town's
// court (who bore witness, each a tap from their page; the one brought); and the town's court's page, its killings first.
import type { PlaceInspectCourt, PlaceInspectFight, PlaceInspectKilling } from "../bridge/index.ts";
import { el } from "./why.ts";

/** The page's body, a list of its parts (a fight's, or a killing's). */
export function fightEl(
  x: PlaceInspectFight | PlaceInspectKilling,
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
  const killing = x.kind === "killing",
    two = el("div", "place-tips place-fight-two");
  for (const t of x.two) {
    const row = el("div", "place-tip place-fight-one"),
      dead = killing && t.ref === x.deadRef;
    row.append(
      el("p", "place-tip-words", `${killing ? (dead ? "🕯️" : "🔪") : "👊"} ${t.name}`),
      el("p", "place-insp-why", t.words),
    );
    // (The one killed is gone from the street: their page only. One come from another town, U15: their town's.)
    row.append(keys(t.name, t.ref, dead || t.id < 0 ? null : { id: t.id, lot: null }));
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
  if (x.lot !== null)
    where.append(
      keys(killing ? "where it happened" : "where they fought", null, { id: null, lot: x.lot }),
    );
  out.push(where);
  if (killing) {
    out.push(el("h3", "place-insp-sub place-insp-section", "Why, as the town knows it"));
    const why = el("ul", "place-insp-life place-killing-why");
    for (const w of x.why) why.append(el("li", "", w));
    out.push(why);
  }
  out.push(el("h3", "place-insp-sub place-insp-section", "How it went"));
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
  if (killing) {
    // The case at the town's court: what its justice is and what came of it; those who bore witness, each a key.
    out.push(el("h3", "place-insp-sub place-insp-section", "The case"));
    const court = el("div", "place-tip place-fight-court place-killing-case");
    court.append(el("p", "place-tip-words", `⚖️ ${x.case.words}`));
    if (x.case.ref) court.append(keys("the one brought", x.case.ref, null));
    out.push(court);
    if (x.case.witnesses.length) {
      const list = el("div", "place-tips place-killing-witnesses");
      for (const w of x.case.witnesses) {
        const row = el("div", "place-tip");
        row.append(
          el("p", "place-tip-words", `🗣️ ${w.name}, a witness`),
          keys(w.name, w.ref, null),
        );
        list.append(row);
      }
      out.push(list);
    }
    return out;
  }
  const court = el("div", "place-tip place-fight-court");
  court.append(el("p", "place-tip-words", `⚖️ ${x.court.words}`));
  if (x.court.ref) court.append(keys("the one brought", x.court.ref, null));
  out.push(court);
  return out;
}

/** The town's court's page (U14): what its justice is; its killings, each a key to its page; its other cases of late. */
export function courtEl(x: PlaceInspectCourt, open: (ref: string) => void): HTMLElement[] {
  const out: HTMLElement[] = [el("p", "place-insp-why", x.words)],
    row = (words: string, ref: string | null, what: string): HTMLElement => {
      const r = el("div", "place-tip");
      r.append(el("p", "place-tip-words", words));
      if (ref) {
        const k = el("div", "place-tip-keys"),
          b = el("button", "place-tip-open place-court-open", "Open ▸");
        b.setAttribute("aria-label", `Open ${what}: ${words}`);
        b.dataset.ref = ref;
        b.onclick = () => open(ref);
        k.append(b);
        r.append(k);
      }
      return r;
    };
  out.push(el("h3", "place-insp-sub place-insp-section", "Killings"));
  if (x.killings.length) {
    const list = el("div", "place-tips place-court-killings");
    for (const k of x.killings) list.append(row(k.words, k.ref, "the killing's page"));
    out.push(list);
  } else
    out.push(el("p", "place-insp-why", "No one has been killed in the town since it was kept so."));
  out.push(el("h3", "place-insp-sub place-insp-section", "Its other cases of late"));
  if (x.cases.length) {
    const list = el("div", "place-tips place-court-cases");
    for (const c of x.cases) list.append(row(c.words, c.ref, "the page of the one brought"));
    out.push(list);
  } else out.push(el("p", "place-insp-why", "No one has been brought before it lately."));
  out.push(
    el(
      "p",
      "place-insp-why",
      x.held
        ? `${x.held} held by its justice now, or at labour for it: their names are on The bound's page.`
        : "No one is held by its justice now.",
    ),
  );
  return out;
}
