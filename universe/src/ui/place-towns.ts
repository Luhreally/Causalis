// Town to town's pages (town mode, U15): its neighbours, a row each (how it stands, where it lies, what the town's people
// think of its folk), a tap opening one on what stands between them, each a key to its own page, and the raids and brawls
// at the market met; and a raid's page: who and whence, where it stands, the alarm and what the town's people did (a row
// each, a key to their page), the answers open to the town (its own orders, each a key that says what it does, greyed with
// why where it cannot be given), how it went and what it cost. Laid as What now?'s rows are (each a row, its keys under
// it, every key a fingertip and worded), in the inspector's body; it asks for nothing itself.
import type { PlaceInspectNeighbours, PlaceInspectRaid, PlaceNeighbour } from "../bridge/index.ts";
import { el } from "./why.ts";

type Go = (g: { id: number | null; lot: number | null }) => void;

/** A row of words, and under it its keys: Open ▸ a page, and 🎯 Go to a place. */
function row(
  cls: string,
  words: string,
  sub: string | null,
  open: ((ref: string) => void) | null,
  ref: string | null,
  what: string,
  go: (() => void) | null = null,
): HTMLElement {
  const r = el("div", `place-tip ${cls}`);
  r.append(el("p", "place-tip-words", words));
  if (sub) r.append(el("p", "place-insp-why", sub));
  if ((ref && open) || go) {
    const k = el("div", "place-tip-keys");
    if (go) {
      const b = el("button", "place-tip-go", "🎯 Go to");
      b.setAttribute("aria-label", `Go to it: ${what}`);
      b.onclick = go;
      k.append(b);
    }
    if (ref && open) {
      const b = el("button", "place-tip-open", "Open ▸");
      b.setAttribute("aria-label", `Open ${what}`);
      b.dataset.ref = ref;
      b.onclick = () => open(ref);
      k.append(b);
    }
    r.append(k);
  }
  return r;
}

/** The neighbours' page's body: the list, or one of them opened. */
export function neighboursEl(
  x: PlaceInspectNeighbours,
  open: (ref: string) => void,
): HTMLElement[] {
  if (x.opened) return neighbourEl(x, x.opened, open);
  const out: HTMLElement[] = [el("p", "place-insp-why", x.words)];
  if (!x.neighbours.length)
    out.push(el("p", "place-insp-why", "No peopled town lies near it, by land or by road."));
  else {
    const list = el("div", "place-tips place-nb-list");
    for (const n of x.neighbours) {
      const r = row(
        "place-nb-row",
        `${n.icon} ${n.name}: ${n.standingWords}`,
        `${n.where}. ${n.regard}`,
        open,
        n.page,
        `${n.name}: what stands between them`,
      );
      r.dataset.standing = n.standing;
      list.append(r);
    }
    out.push(list);
  }
  out.push(...metEl(x.met, open, "Raids and brawls it has met"));
  out.push(el("h3", "place-insp-sub place-insp-section", "What the world does not tell"));
  const ul = el("ul", "place-insp-life place-nb-unknown");
  for (const w of x.unknown) ul.append(el("li", "", w));
  out.push(ul);
  return out;
}

/** One neighbour opened: where it lies, how it stands, each thing between them a row with its page, what it met. */
function neighbourEl(
  x: PlaceInspectNeighbours,
  n: PlaceNeighbour,
  open: (ref: string) => void,
): HTMLElement[] {
  const out: HTMLElement[] = [
    el("p", "place-tip-words place-nb-standing", `${n.icon} ${n.standingWords}`),
    el("p", "place-insp-why", `${n.where}.`),
    el("p", "place-insp-why place-nb-regard", n.regard),
    el("h3", "place-insp-sub place-insp-section", "What stands between them"),
  ];
  const list = el("div", "place-tips place-nb-between");
  for (const b of n.between)
    list.append(row("place-nb-thing", `${b.icon} ${b.words}`, null, open, b.ref, "its page"));
  out.push(list);
  out.push(...metEl(n.met, open, `Raids and brawls of ${n.name}`));
  const town = el("button", "place-insp-order place-nb-town", `${n.name}'s own page ▸`);
  town.onclick = () => open(n.ref);
  const all = el("button", "place-insp-order place-nb-all", "All its neighbours ▸");
  // (The list: the page's ref without the one opened.)
  all.onclick = () => open(x.ref.split("|")[0]!);
  out.push(town, all);
  return out;
}

function metEl(
  met: readonly { words: string; ref: string }[],
  open: (ref: string) => void,
  label: string,
): HTMLElement[] {
  const out: HTMLElement[] = [el("h3", "place-insp-sub place-insp-section", label)];
  if (!met.length) {
    out.push(el("p", "place-insp-why", "None yet, since the town was kept so."));
    return out;
  }
  const list = el("div", "place-tips place-nb-met");
  for (const m of met) list.append(row("place-nb-met-row", m.words, null, open, m.ref, "its page"));
  out.push(list);
  return out;
}

/** A raid's page's body. */
export function raidEl(
  x: PlaceInspectRaid,
  open: (ref: string) => void,
  go: Go,
  order: ((type: string, args: Record<string, unknown>) => void) | null,
): HTMLElement[] {
  const out: HTMLElement[] = [
    el("p", "place-insp-why place-raid-state", x.stateWords),
    el("p", "place-insp-why", x.who),
  ];
  out.push(
    row("place-raid-from", `🧭 ${x.from.words}`, null, open, x.from.ref, "the town they are of"),
    row("place-raid-where", `📍 ${x.where}, ${x.when}`, null, null, null, "where they come", () =>
      go({ id: null, lot: x.lot }),
    ),
  );
  out.push(el("h3", "place-insp-sub place-insp-section", "The alarm"));
  const alarm = el("ul", "place-insp-life place-raid-alarm");
  for (const w of x.alarm) alarm.append(el("li", "", w));
  out.push(alarm);
  if (x.seen.length) {
    const list = el("div", "place-tips place-raid-seen");
    for (const s of x.seen) {
      const r = row(
        "place-fight-witness",
        `${s.icon} ${s.name}`,
        `${s.does}. ${s.felt}`,
        open,
        s.ref,
        `their page: ${s.name}`,
      );
      r.dataset.id = String(s.id);
      list.append(r);
    }
    out.push(list);
  }
  // The answers open to the town: its own orders.
  out.push(el("h3", "place-insp-sub place-insp-section", "Your answers"));
  if (x.answerable || !order)
    out.push(
      el(
        "p",
        "place-insp-why",
        x.answerable ?? "The town is watched: no answer is given it from here.",
      ),
    );
  const keys = el("div", "place-tips place-raid-answers");
  for (const a of x.answers) {
    const r = el("div", "place-tip place-raid-answer");
    r.dataset.answer = a.key;
    r.append(el("p", "place-tip-words", `${a.icon} ${a.label}${a.on ? " ✓" : ""}`));
    r.append(el("p", "place-insp-why", a.why ?? a.words));
    const k = el("div", "place-tip-keys"),
      give = a.on ? a.undo : a.order,
      b = el(
        "button",
        "place-insp-order place-raid-key",
        a.on ? (a.undo ? "Take it back" : "Stands") : a.order ? "Give it" : "Not yet",
      );
    b.setAttribute("aria-pressed", String(a.on));
    b.setAttribute("aria-label", `${a.label}: ${a.why ?? a.words}`);
    if (!give || !order || x.answerable) b.disabled = true;
    else b.onclick = () => order(give.type, give.args);
    k.append(b);
    r.append(k);
    keys.append(r);
  }
  out.push(keys);
  if (x.went.length) {
    out.push(el("h3", "place-insp-sub place-insp-section", "How it went"));
    const went = el("ul", "place-insp-life place-raid-went");
    for (const w of x.went) went.append(el("li", "", w));
    out.push(went);
  }
  if (x.cost.length) {
    out.push(el("h3", "place-insp-sub place-insp-section", "What it cost"));
    const cost = el("ul", "place-insp-life place-raid-cost");
    for (const w of x.cost) cost.append(el("li", "", w));
    out.push(cost);
  }
  if (x.eventRef) {
    const why = el("button", "place-insp-order place-raid-why", "What the world tells of it ▸");
    why.onclick = () => open(x.eventRef!);
    out.push(why);
  }
  const all = el("button", "place-insp-order place-raid-all", "The town's neighbours ▸");
  all.onclick = () => open(x.neighbours);
  out.push(all);
  return out;
}
