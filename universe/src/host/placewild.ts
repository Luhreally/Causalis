// The wild about a town (town mode): the beasts of its land that are not its own, as a person of the town would know
// them. Which of the world's own kinds live on its land now and how each stands in the web of eating (what hunts, what is
// hunted, what lives on the kills), what each eats and what eats it, where it keeps, and how many its land holds against
// what it first held: all read off the world as its land's page reads them (host/inspect/herds.ts, sim/ecology). A
// reading: nothing is kept, and asking moves nothing. What each beast is at this hour, and why, is its view's (the wild's
// day: view/wildday.ts), told on the same card beside this.
import { type World } from "../kernel/index.ts";
import { livingIn, type Species } from "../gen/index.ts";
import { herdsOf, populationContext, wildsOf } from "../sim/index.ts";
import {
  placeWildRef,
  placeWildsRef,
  type PlaceInspectWild,
  type PlaceInspectWilds,
  type PlaceWildKind,
  type PlaceWildRole,
} from "../bridge/index.ts";
import { type Place } from "./place.ts";
import { eatenLine, eatsLine, fullName, holdsWords, livesLine } from "./inspect/herds.ts";
import type { Line } from "../bridge/index.ts";

const text = (line: Line): string =>
  line.map((x) => (typeof x === "string" ? x : x.text)).join("");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** How a kind stands in the web of eating (null: it is not of the wild seen about a town on foot). */
function roleOf(s: Species): PlaceWildRole | null {
  switch (s.niche) {
    case "hunter":
    case "small hunter":
      return "hunter";
    case "scavenger":
      return "follower";
    case "grazer":
    case "browser":
    case "great beast":
    case "seed-eater":
      return "prey";
    default:
      return null;
  }
}
const ROLE_WORDS: Readonly<Record<PlaceWildRole, string>> = {
  hunter: "Hunts",
  prey: "Hunted",
  follower: "Lives on kills",
};
const NICHE_WORDS: Readonly<Record<string, string>> = {
  hunter: "A hunter: it runs the land's game down",
  "small hunter": "A small hunter: it takes the small game of the ground and the fields",
  scavenger: "It lives on what the hunters kill and leave",
  grazer: "A grazer of the open ground, in herds",
  browser: "A browser of leaves and shoots, in small bands",
  "great beast": "A great beast, few on any land",
  "seed-eater": "Small game: it lives on seed and what the fields leave",
};
const ORDER: readonly string[] = [
  "hunter",
  "small hunter",
  "scavenger",
  "great beast",
  "grazer",
  "browser",
  "seed-eater",
];

/** The kinds of a town's land seen about it, as its plan has them (host/village.ts faunaOf): living, not hunted out. */
function kindsOf(world: World, cell: number): Species[] {
  const ctx = populationContext(world),
    w = wildsOf(ctx, cell);
  return livingIn(ctx.generated.life, cell)
    .filter((s) => !w.lost.includes(s.index) && s.body !== null && roleOf(s) !== null)
    .sort(
      (a, b) => ORDER.indexOf(a.niche) - ORDER.indexOf(b.niche) || a.name.localeCompare(b.name),
    );
}

/** How much of a kind its land holds against what it first did (its level of the web's: sim/ecology Wilds), 0 and up. */
function stockOf(world: World, cell: number, s: Species): number {
  const w = wildsOf(populationContext(world), cell);
  return s.niche === "hunter"
    ? w.hunters
    : s.niche === "small hunter"
      ? w.lesser
      : s.niche === "scavenger"
        ? w.carrion
        : s.niche === "seed-eater"
          ? w.small
          : w.wild;
}
function stockWords(k: number): string {
  const pct = Math.round(k * 100);
  return pct >= 98 && pct <= 102
    ? "As many as this land first held"
    : pct > 102
      ? `More than this land first held (${pct} in a hundred): what eats it is fewer`
      : pct >= 8
        ? `${pct} in a hundred of what this land first held`
        : "Almost none left on this land";
}

/** What a kind hunts on a land, and what hunts it there: each by its kind's role, of those that live there. */
function webOf(kinds: readonly Species[], s: Species): { hunts: Species[]; by: Species[] } {
  const of = (...niches: string[]) => kinds.filter((k) => niches.includes(k.niche));
  switch (s.niche) {
    case "hunter":
      return { hunts: of("grazer", "browser", "great beast"), by: [] };
    case "small hunter":
      return { hunts: of("seed-eater"), by: [] };
    case "scavenger":
      return { hunts: [], by: [] };
    case "seed-eater":
      return { hunts: [], by: of("small hunter") };
    default:
      return { hunts: [], by: of("hunter") };
  }
}

function kindRow(world: World, place: Place, kinds: readonly Species[], s: Species): PlaceWildKind {
  const role = roleOf(s)!,
    web = webOf(kinds, s);
  return {
    ref: placeWildRef(place.town, s.ref),
    spec: s.ref,
    name: cap(s.name),
    role,
    roleWords: ROLE_WORDS[role],
    words:
      role === "hunter"
        ? web.hunts.length
          ? `Hunts the ${web.hunts.map((k) => k.name).join(", the ")}`
          : "Hunts; nothing it hunts is left here"
        : role === "follower"
          ? "Lives on what the hunters leave"
          : web.by.length
            ? `Hunted by the ${web.by.map((k) => k.name).join(", the ")}`
            : "Nothing of the wild hunts it here now",
    holds: stockWords(stockOf(world, place.cell, s)),
  };
}

/** The wild about a town, listed: every kind of its land seen about it, what hunts first. */
export function placeWilds(world: World, place: Place): PlaceInspectWilds {
  const kinds = kindsOf(world, place.cell),
    rows = kinds.map((s) => kindRow(world, place, kinds, s)),
    hunters = rows.filter((r) => r.role === "hunter").length,
    prey = rows.filter((r) => r.role === "prey").length;
  return {
    kind: "wilds",
    ref: placeWildsRef(place.town),
    name: "The wild about it",
    icon: "🐾",
    sub: rows.length
      ? `${hunters} ${hunters === 1 ? "kind hunts" : "kinds hunt"} · ${prey} ${prey === 1 ? "is" : "are"} hunted`
      : "No beasts of the wild live on its land now",
    kinds: rows,
    words:
      "On the ground each wears a mark: red under what hunts, green under what is hunted. Tap any beast for its card.",
  };
}

/** One kind of the wild about a town, on its card: what it is, what it eats, what hunts it, where it keeps, how many. */
export function placeWild(world: World, place: Place, spec: string): PlaceInspectWild | null {
  const ctx = populationContext(world),
    cell = place.cell,
    kinds = kindsOf(world, cell),
    s = kinds.find((k) => k.ref === spec);
  if (!s) return null;
  const role = roleOf(s)!,
    web = webOf(kinds, s),
    known = herdsOf(world)?.beastOn(cell),
    herd = s.niche === "grazer" || s.niche === "browser" || s.niche === "great beast",
    link = (k: Species) => ({ name: cap(k.name), ref: placeWildRef(place.town, k.ref) });
  return {
    kind: "wild",
    ref: placeWildRef(place.town, s.ref),
    spec: s.ref,
    name: cap(s.name),
    icon: role === "hunter" ? "🔴" : role === "prey" ? "🟢" : "⚪",
    role,
    roleWords: ROLE_WORDS[role],
    sub: `${ROLE_WORDS[role]} · wild on this land`,
    what: `${NICHE_WORDS[s.niche] ?? "A beast of this land"}. Full grown it weighs about ${Math.round(s.size)} kg.`,
    eats:
      s.niche === "hunter" && web.hunts.length
        ? `It hunts the ${web.hunts.map((k) => k.name).join(" and the ")} of this land.`
        : s.niche === "scavenger"
          ? "It lives on what the hunters kill and leave, and on the herds' own dead."
          : text(eatsLine(world, s, cell)),
    hunts: web.hunts.map(link),
    hunted:
      role === "prey" && s.niche === "seed-eater"
        ? web.by.length
          ? "The small hunters of this land take it about the fields' edges."
          : "Nothing of the wild hunts it here now."
        : text(eatenLine(world, s, cell)),
    by: web.by.map(link),
    lives: text([livesLine(world, s, cell)]),
    holds: herd ? holdsWords(world, cell) : stockWords(stockOf(world, cell, s)),
    stock: stockWords(stockOf(world, cell, s)),
    // (A beast of this kind the town came to know by name, if one is at large on its land.)
    known:
      known && ctx.generated.life.species[known.species]?.ref === s.ref
        ? { name: fullName(known), ref: `beast:${known.id}` }
        : null,
    listRef: placeWildsRef(place.town),
  };
}
