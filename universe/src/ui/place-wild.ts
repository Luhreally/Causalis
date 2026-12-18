// The wild about a town, on its pages (town mode): the list of its land's wild kinds, what hunts marked from what is
// hunted, and one kind's card. What the world says of a kind is the host's (host/placewild.ts); what the beast looked at
// is at this hour and why, and its band's runs of late, are its view's (the wild's day: view/wildday.ts), laid beside it
// here as the page's owner tells them (PlaceWildLive). Elements only: nothing here asks or orders.
import type { PlaceInspectWild, PlaceInspectWilds, PlaceWildRole } from "../bridge/index.ts";
import { el } from "./why.ts";
import { captioned } from "./place-hud.ts";

/** A run of a band, told. */
export type PlaceWildRun = {
  /** When ("Today 05:40"). */
  readonly when: string;
  /** What befell ("The spotted bear band ran at the grey tapir herd and brought one down: it had not fed for 3 days"). */
  readonly words: string;
  readonly kill: boolean;
};

/** What a wild page's view tells beside the world's reading of it. */
export type PlaceWildLive = {
  /** The beast the card is of, as it is now (null: none of its kind is seen about the town now). */
  readonly told: { readonly now: string; readonly why: string } | null;
  /** How many of the kind are seen about the town now. */
  readonly seen: number;
  /** The runs of late of its band, or of the bands that hunt it, latest first. */
  readonly runs: readonly PlaceWildRun[];
  /** Each kind of the list, by its lineage: how many are seen now, and what the nearest is at. */
  readonly kinds: Readonly<Record<string, { readonly seen: number; readonly now: string }>>;
};

const CHIP: Readonly<Record<PlaceWildRole, string>> = {
  hunter: "place-wild-chip hunter",
  prey: "place-wild-chip prey",
  follower: "place-wild-chip follower",
};

function chip(role: PlaceWildRole, words: string): HTMLElement {
  const c = el("span", CHIP[role], words);
  return c;
}

function runsEl(runs: readonly PlaceWildRun[], none: string): HTMLElement[] {
  if (!runs.length) return [el("p", "place-insp-why", none)];
  const list = el("div", "place-wild-runs");
  for (const r of runs) {
    const row = el("div", `place-wild-run${r.kill ? " kill" : ""}`);
    row.append(el("span", "place-wild-when", r.when), el("span", "place-wild-words", r.words));
    list.append(row);
  }
  return [list];
}

/** The list: each kind a row with its mark, what it hunts or is hunted by, how many, and what the nearest is at. */
export function wildsEl(
  x: PlaceInspectWilds,
  live: PlaceWildLive | null,
  open: (ref: string) => void,
  go: (spec: string) => void,
): HTMLElement[] {
  const out: HTMLElement[] = [],
    legend = el("p", "place-wild-legend");
  legend.append(
    chip("hunter", "Hunts"),
    chip("prey", "Hunted"),
    chip("follower", "Lives on kills"),
    el("span", "place-wild-legend-words", x.words),
  );
  out.push(legend);
  if (!x.kinds.length)
    out.push(
      el(
        "p",
        "place-insp-why",
        "No beasts of the wild live on this land now: hunted out, or it never held any.",
      ),
    );
  const box = el("div", "place-wild-list");
  for (const k of x.kinds) {
    const row = el("div", `place-wild-row ${k.role}`),
      b = el("button", "place-insp-person place-wild-kind"),
      seen = live?.kinds[k.spec],
      head = el("span", "place-wild-head");
    b.dataset.ref = k.ref;
    head.append(chip(k.role, k.roleWords), el("span", "place-row-name", `${k.name} ▸`));
    b.append(
      head,
      el("span", "place-row-what", k.words),
      el(
        "span",
        "place-row-what",
        seen && seen.seen > 0
          ? `${seen.seen} seen about the town now · ${seen.now}`
          : live
            ? "None seen about the town now"
            : k.holds,
      ),
    );
    b.onclick = () => open(k.ref);
    row.append(b);
    if (seen && seen.seen > 0) {
      const g = captioned(el("button", "place-insp-go place-wild-go"), "🎯", "Go to"),
        words = `Go to the nearest ${k.name.toLowerCase()}`;
      g.title = words;
      g.setAttribute("aria-label", words);
      g.onclick = () => go(k.spec);
      row.append(g);
    }
    box.append(row);
  }
  out.push(box);
  out.push(el("h3", "place-insp-sub place-insp-section", "Hunts of late"));
  out.push(
    ...runsEl(
      live?.runs ?? [],
      live
        ? "No band of hunters has run at anything about the town these three days."
        : "Each run is told here as it is seen.",
    ),
  );
  return out;
}

/** A kind's card: what the beast is at now and why, then what it is, eats, hunts and is hunted by, and its numbers. */
export function wildEl(
  x: PlaceInspectWild,
  live: PlaceWildLive | null,
  open: (ref: string) => void,
  go: (spec: string) => void,
  page: (ref: string) => void,
): HTMLElement[] {
  const out: HTMLElement[] = [],
    top = el("div", "place-wild-top");
  top.append(chip(x.role, x.roleWords));
  if (live && live.seen > 0) {
    const g = captioned(el("button", "place-insp-go place-wild-go"), "🎯", "Go to"),
      words = `Go to this ${x.name.toLowerCase()}`;
    g.title = words;
    g.setAttribute("aria-label", words);
    g.onclick = () => go(x.spec);
    top.append(
      el(
        "span",
        "place-wild-seen",
        `${live.seen} seen about the town now`,
      ),
      g,
    );
  } else top.append(el("span", "place-wild-seen", "None seen about the town now"));
  out.push(top);
  // (Now and why, first: what was asked of a beast tapped.)
  const now = el("div", "place-insp-facts place-wild-now");
  now.append(
    el("span", "place-insp-label", "Now"),
    el(
      "span",
      "place-insp-fact place-wild-now-words",
      live?.told ? `${live.told.now}.` : "Not about the town at this hour.",
    ),
    el("span", "place-insp-label", "Why"),
    el(
      "span",
      "place-insp-fact place-wild-why-words",
      live?.told
        ? `${live.told.why}.`
        : "Its kind comes and goes with the season and the hour; the list says which are here.",
    ),
  );
  out.push(now);
  const links = (
    label: string,
    words: string,
    refs: readonly { readonly name: string; readonly ref: string }[],
  ): void => {
    const box = el("div", "place-insp-facts place-wild-fact");
    box.append(el("span", "place-insp-label", label));
    const cell = el("span", "place-insp-fact");
    cell.append(el("span", undefined, words));
    for (const r of refs) {
      const b = el("button", "place-link place-wild-link", `${r.name} ▸`);
      b.dataset.ref = r.ref;
      b.onclick = () => open(r.ref);
      cell.append(b);
    }
    box.append(cell);
    out.push(box);
  };
  links("What", x.what, []);
  links("Eats", x.eats, x.hunts);
  links("Hunted by", x.hunted, x.by);
  links("Keeps", x.lives, []);
  links("Numbers", `${x.holds}.`, []);
  if (x.known) {
    const k = x.known,
      box = el("div", "place-insp-facts place-wild-fact"),
      b = el("button", "place-link place-wild-link", `${k.name} ▸`);
    b.onclick = () => page(k.ref);
    box.append(el("span", "place-insp-label", "Known"), b);
    out.push(box);
  }
  out.push(
    el(
      "h3",
      "place-insp-sub place-insp-section",
      x.role === "hunter" ? "Its band's runs of late" : "Runs at it of late",
    ),
  );
  out.push(
    ...runsEl(
      live?.runs ?? [],
      x.role === "hunter"
        ? "Its band has run at nothing about the town these three days."
        : x.role === "prey"
          ? "No band has run at its herd about the town these three days."
          : "It hunts nothing itself.",
    ),
  );
  const keys = el("div", "place-wild-keys"),
    list = el("button", "place-insp-order place-wild-all", "🐾 All the wild about it ▸"),
    kind = el("button", "place-insp-order place-wild-page", "Its kind's own page ▸");
  list.onclick = () => open(x.listRef);
  kind.onclick = () => page(x.spec);
  keys.append(list, kind);
  out.push(keys);
  return out;
}
