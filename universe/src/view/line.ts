// A line lived (Live a Line, asked 2026-11-27): one cell of a world's first seas played by hand, and its line after it.
// What it can do is read off the world it lives in, never a stat of its own: it swims through its world's liquid as a cell
// does there (a body a few micrometres long meets its liquid's viscosity, not its weight: the Reynolds number tells how),
// lives by light only where its world's life has a pigment that the light reaching its seas can drive, takes in other
// cells only once a nucleus and a skeleton within have arisen on its world, and stays together as many cells only once its
// world's cells first did. It divides when what it has gathered is twice what it is worth (its size to the 1.5, as every
// cell of the drop: view/drop.ts worth), and the player chooses which of its two or three daughters to live on in: each a
// draw keyed on the world, the saga, the generation and the child, so the same choices give the same line. The deep clock
// comes to each step of the dawn as the line earns it (its goals met: view/line-goals.ts), never by time or by how many
// generations pass; and a way the world never allowed never opens.
//
// Pure and no part of history: nothing here is read by the world, and the saga it makes is kept beside it, never hashed
// (host/saga.ts). Its page's part is app/line.ts, fetched only when the mode is entered.
import { finish, hashString, mix } from "../kernel/index.ts";
import { reynolds } from "../rules/index.ts";
// (What a line's cells carry into its first body: the rule, for the line's pages to show it coming.)
export { cellLegacy, type CellCarried } from "../rules/index.ts";
import type { DropKind } from "../bridge/index.ts";
import { FIELD_H, gap, worth, type DropState } from "./drop.ts";

type Way = DropKind["way"];

// —— The drop's own numbers and small rules, as view/drop.ts has them, copied here so that the god game's page need not
// export them for this mode's chunk (each export it carries costs its first chunks). tests/view/drop-copies.test.ts holds
// each to drop.ts's, so they cannot drift apart.
/** The most lives a drop holds. */
export const MOST = 240;
/** How fast each kind moves (µm a second) and what it spends to keep alive, by its size. */
export const SPEED: Readonly<Record<Way, number>> = {
  eater: 14,
  light: 3,
  hunter: 7,
  colony: 4,
  rock: 3,
};
export const UPKEEP: Readonly<Record<Way, number>> = {
  eater: 0.03,
  light: 0.025,
  hunter: 0.01,
  colony: 0.02,
  rock: 0.025,
};
/** What a light-eater makes of full light, a second, by its own worth. */
export const SUN: Readonly<Record<Way, number>> = {
  eater: 0,
  light: 0.16,
  hunter: 0,
  colony: 0.05,
  rock: 0,
};
/** What a rock-eater makes of its grain's chemistry, a second, by its own worth; how far beyond its grain it reaches (µm). */
export const ROCK = 0.11;
export const ROCK_REACH = 22;
/** A mote's worth to the cell that eats it; what a hunter makes of a cell it takes in, by its worth. */
export const MOTE = 1.5;
export const DIGEST = 1.6;
/** How far each kind's daughters may drift from it, a generation (size, speed). */
export const DRIFT: Readonly<Record<Way, number>> = {
  eater: 0.03,
  light: 0.07,
  hunter: 0.05,
  colony: 0.04,
  rock: 0.03,
};
export function normal(rnd: () => number): number {
  return (rnd() + rnd() + rnd() - 1.5) * 2;
}
export function lightAt(s: DropState, y: number): number {
  return s.habitat === "soil" ? s.light : s.light * (1 - 0.6 * (y / FIELD_H));
}
export function wrap(v: number, size: number): number {
  return v < 0 ? v + size : v >= size ? v - size : v;
}
export function gapY(s: DropState, a: number, b: number): number {
  return s.habitat === "soil" ? gap(a, b, FIELD_H) : b - a;
}
export function placeY(s: DropState, y: number): number {
  return s.habitat === "soil" ? wrap(y, FIELD_H) : Math.min(FIELD_H - 0.5, Math.max(0.5, y));
}

export type CellWay = "eater" | "light" | "hunter" | "colony" | "rock";

/** What the host tells of a world for its line to be lived (host/saga.ts lineFactsOf). */
export type LineFacts = {
  readonly digest: string;
  /** Its world's kind ("rocky", "methane"…) and its life's family (water, ammonia, oil, methane). */
  readonly kind: string;
  readonly family: string;
  /** Its seas' liquid: its substance (rules/matter.ts) and its name. */
  readonly liquid: string;
  readonly liquidName: string;
  /** What its life catches light with, and what the skins of its cells are (rules/biochem.ts). */
  readonly pigment: string;
  readonly membrane: string;
  /** Its pull, Earth's 1. */
  readonly gravity: number;
  /** The line asked to be lived (a tree-of-life node), and the steps of the dawn its forebears went through. */
  readonly line: {
    readonly ref: string;
    readonly name: string;
    readonly light: boolean;
    readonly nucleus: boolean;
    readonly together: boolean;
  } | null;
};

/** A step of the dawn (the genesis plan's): when it came, millions of years ago. */
export type LineRung = {
  readonly id: string;
  readonly name: string;
  readonly at: number;
  readonly words: string;
};

/** A cell of the line: its size across (µm), its drive (µm a second in water), and the ways it has taken up. */
export type Traits = {
  readonly size: number;
  readonly speed: number;
  /** What its line first lived by: what floats ("eater"), or the chemistry of a rock grain ("rock"). */
  readonly base: "eater" | "rock";
  readonly nucleus: boolean;
  readonly light: boolean;
  readonly together: boolean;
  /** The parts it has grown (absent: none). */
  readonly parts?: Parts;
};

/** The way a cell of these traits lives in the drop (and is drawn as): the last way it took up. */
/**
 * A body's size tier by its weight (kg), each a hundred times the last: what a player grows through, told as words. The
 * tier's floor (kg) with it, so the next is a hundred times it.
 */
export const TIERS: readonly { readonly from: number; readonly words: string }[] = [
  { from: 0, words: "a speck" },
  { from: 0.001, words: "small" },
  { from: 0.1, words: "middling" },
  { from: 10, words: "large" },
  { from: 1000, words: "great" },
];
export function sizeTier(kg: number): { tier: number; words: string; next: number | null } {
  let tier = 0;
  for (let i = 0; i < TIERS.length; i++) if (kg >= TIERS[i]!.from) tier = i;
  return { tier, words: TIERS[tier]!.words, next: TIERS[tier + 1]?.from ?? null };
}

export function wayOf(t: Traits): CellWay {
  return t.together ? "colony" : t.nucleus ? "hunter" : t.light ? "light" : t.base;
}

// —— Its liquid ————————————————————————————————————————————————————————————————————————————————————————————————————

/**
 * How thick each world's liquid is to a cell (viscosity, Pa·s) and how dense (kg/m³), near where its seas lie liquid:
 * water at 20 °C 1.0 mPa·s; dilute sulfuric acid some 2.5; ammonia water near its freezing some 0.4 (pure liquid ammonia
 * 0.27 at −33 °C); a light crude oil some 8; liquid methane and ethane near 95 K some 0.16 (handbook figures).
 */
export const MEDIUM: Readonly<Record<string, { readonly mu: number; readonly rho: number }>> = {
  water: { mu: 1.0e-3, rho: 1000 },
  "acid-water": { mu: 2.5e-3, rho: 1300 },
  "ammonia-water": { mu: 4.0e-4, rho: 750 },
  crude: { mu: 8.0e-3, rho: 860 },
  methane: { mu: 1.6e-4, rho: 450 },
};
const WATER = MEDIUM.water!;

export function mediumOf(f: Pick<LineFacts, "liquid">): { mu: number; rho: number } {
  return MEDIUM[f.liquid] ?? WATER;
}

/**
 * How fast a cell goes in its world's liquid (µm a second). A swimmer this small meets only viscous drag (Stokes: 6πμrv),
 * so the power it can spend on swimming, v times that, gives v as one over the root of the viscosity: twice as fast in a
 * liquid a quarter as thick.
 */
export function swimSpeed(t: Traits, f: Pick<LineFacts, "liquid">): number {
  const k = Math.sqrt(WATER.mu / mediumOf(f).mu);
  return t.speed * Math.min(2.5, Math.max(0.3, k)) * partEffects(t).speed;
}

/** The Reynolds number of a cell going at its speed: under one, inertia is nothing to it (it stops when it stops pushing). */
export function reynoldsOf(t: Traits, f: Pick<LineFacts, "liquid">): number {
  const m = mediumOf(f);
  return reynolds(m.rho, swimSpeed(t, f) * 1e-6, t.size * 1e-6, m.mu);
}

/** A small number in words, as a page gives it ("0.00003"). */
export function smallWords(x: number): string {
  if (x >= 0.01) return x.toFixed(2);
  const digits = Math.max(1, -Math.floor(Math.log10(x)));
  return x.toFixed(Math.min(12, digits));
}

// —— What the world allows ————————————————————————————————————————————————————————————————————————————————————————

export type Gate = {
  readonly allowed: boolean;
  readonly open: boolean;
  readonly at: number | null;
  readonly why: string;
};
export type Gates = {
  readonly light: Gate;
  readonly nucleus: Gate;
  readonly together: Gate;
  readonly bodies: Gate;
};

const rungOf = (rungs: readonly LineRung[], id: string) => rungs.find((r) => r.id === id) ?? null;

/** When, in words: "3.41 billion years ago". */
export function myWords(my: number): string {
  if (my <= 0) return "the first year";
  if (my >= 1000) return `${(my / 1000).toFixed(2)} billion years ago`;
  if (my >= 10) return `${Math.round(my)} million years ago`;
  return `${my.toFixed(1)} million years ago`;
}

/**
 * What the world lets a line of it take up, and whether its clock has come to it: light where its life has a pigment the
 * light reaching its seas drives (methane life's lives where too little reaches: none), a nucleus, cells together, bodies,
 * each only where its own dawn came to it and no earlier than the date it did.
 */
export function cellGates(
  f: Pick<LineFacts, "pigment" | "liquidName">,
  rungs: readonly LineRung[],
  my: number,
  light: number,
): Gates {
  const gate = (id: string, allowed: boolean, never: string, what: string): Gate => {
    const r = rungOf(rungs, id);
    if (!r || !allowed)
      return { allowed: false, open: false, at: r?.at ?? null, why: !r ? never : what };
    const open = my <= r.at;
    return {
      allowed: true,
      open,
      at: r.at,
      why: open ? "" : `no cell of this world has it yet: it comes ${myWords(r.at)}`,
    };
  };
  const pigment = f.pigment !== "polyimine" && light >= 0.08;
  return {
    light: gate(
      "light",
      pigment,
      "life on this world never learned to live by light",
      f.pigment === "polyimine"
        ? `too little light reaches seas of ${f.liquidName} for a pigment to live by`
        : "too little light reaches these waters to live by",
    ),
    nucleus: gate("nucleus", true, "no cell of this world ever grew a nucleus", ""),
    together: gate("together", true, "the cells of this world never stayed together", ""),
    bodies: gate("bodies", true, "no body ever grew of this world's cells", ""),
  };
}

// —— The deep clock, earned: it comes to each step of the dawn as the line earns it (view/line-goals.ts) —————————————

/** The cell's stage: from the world's first cells to its first bodies (millions of years ago). */
export function cellSpan(rungs: readonly LineRung[]): { from: number; to: number } {
  const from = rungOf(rungs, "cells")?.at ?? rungs[0]?.at ?? 3800,
    to = rungOf(rungs, "bodies")?.at ?? rungOf(rungs, "together")?.at ?? 0;
  return { from, to: Math.min(from, to) };
}

/** Whether the cell's stage is done: the line together, and its clock come to the first bodies. */
export function cellDone(my: number, rungs: readonly LineRung[], t: Traits): boolean {
  return t.together && my <= cellSpan(rungs).to;
}

// —— Daughters ——————————————————————————————————————————————————————————————————————————————————————————————————

/** A keyed draw in [0, 1): of the world, the saga, the generation, the child and the draw's own slot. */
export function lineDraw(
  digest: string,
  saga: number,
  gen: number,
  child: number,
  k: number,
): number {
  let h = hashString(`line ${digest}`);
  h = mix(h, saga);
  h = mix(h, gen);
  h = mix(h, child);
  h = mix(h, k);
  return finish(h, 5) / 4294967296;
}
const normalOf = (u: (k: number) => number, k: number) => (u(k) + u(k + 1) + u(k + 2) - 1.5) * 2;

// —— Its parts ——————————————————————————————————————————————————————————————————————————————————————————————————————
// (2026-11-28, the owner's "fun pizaz": a daughter's change shown as a part one can see.) Each part's worth and its cost
// come from what a cell is at its size in its liquid: at a Reynolds number far under one a swimmer's speed is its thrust
// against its drag (Stokes: drag = 6πμrv), so a longer whip of a flagellum pushes harder and a spike or a thick wall
// drags; every part is made and kept of what the cell gathers, so each costs to keep. A part a world's chemistry cannot
// make never comes: an eyespot needs a pigment its light can drive; a spike of mineral, or a poison that dissolves, needs
// a liquid that carries them (water, or water with acid or ammonia in it, not oil or liquid methane).

export type PartId =
  "flagellum" | "cilia" | "spike" | "wall" | "toxin" | "eyespot" | "mouth" | "filter";
/** A cell's parts, each at a level (1 or 2; absent: none). */
export type Parts = Readonly<Partial<Record<PartId, number>>>;

/** Each part: its name, what it does for a level of it (speed and upkeep as factors), and its words. */
export const PARTS: Readonly<
  Record<
    PartId,
    {
      readonly name: string;
      readonly speed: number;
      readonly upkeep: number;
      readonly does: string;
    }
  >
> = {
  flagellum: {
    name: "a flagellum",
    speed: 0.3,
    upkeep: 0.15,
    does: "a whip it beats to push itself on: faster",
  },
  cilia: {
    name: "cilia",
    speed: 0.05,
    upkeep: 0.08,
    does: "a fringe of tiny oars: its darts last longer",
  },
  spike: {
    name: "spikes",
    speed: -0.08,
    upkeep: 0.06,
    does: "spines of mineral: a hunter takes longer to swallow it",
  },
  wall: {
    name: "a tougher wall",
    speed: -0.06,
    upkeep: 0.12,
    does: "a thicker skin: harder to wrap and swallow",
  },
  toxin: {
    name: "a toxin",
    speed: 0,
    upkeep: 0.2,
    does: "a poison in its skin: a hunter that grips it lets go",
  },
  eyespot: {
    name: "an eyespot",
    speed: 0,
    upkeep: 0.05,
    does: "a patch of pigment that feels the light: it sees further",
  },
  mouth: {
    name: "a bigger mouth",
    speed: -0.03,
    upkeep: 0.05,
    does: "it takes in food from further off, and larger cells",
  },
  filter: {
    name: "a filter",
    speed: -0.12,
    upkeep: 0.1,
    does: "a sieve: it catches specks from about it as it goes",
  },
};
const PART_IDS = Object.keys(PARTS) as PartId[];
const POLAR = new Set(["water", "acid-water", "ammonia-water"]);

/** The parts a world's chemistry can make, for a cell (a mouth that takes in cells only once it has a nucleus). */
export function partsAllowed(f: Pick<LineFacts, "liquid" | "pigment">, _t?: Traits): PartId[] {
  return PART_IDS.filter((p) => {
    if (p === "eyespot") return !!f.pigment && f.pigment !== "polyimine";
    if (p === "spike" || p === "toxin") return POLAR.has(f.liquid);
    return true;
  });
}

/** What a cell's parts come to: its speed and upkeep as factors, how long it takes to swallow, its reach and sight. */
export function partEffects(t: Pick<Traits, "parts">): {
  speed: number;
  upkeep: number;
  engulf: number;
  reach: number;
  sight: number;
  dart: number;
  toxin: boolean;
  prey: number;
} {
  const p = t.parts ?? {},
    n = (id: PartId) => p[id] ?? 0;
  let speed = 1,
    upkeep = 1;
  for (const id of PART_IDS) {
    speed *= 1 + PARTS[id].speed * n(id);
    upkeep += PARTS[id].upkeep * n(id);
  }
  return {
    speed: Math.max(0.3, speed),
    upkeep,
    engulf: 1 + 0.5 * n("wall") + 0.35 * n("spike"),
    reach: 1.2 * n("mouth") + 1.5 * n("filter"),
    sight: 1 + 0.25 * n("eyespot"),
    dart: 1 + 0.5 * n("cilia"),
    toxin: n("toxin") > 0,
    prey: 0.5 + 0.1 * n("mouth"),
  };
}

/** A part gained or lost by a daughter, in words with what it does and costs. */
function partWords(id: PartId, level: number, gained: boolean): string {
  const d = PARTS[id],
    sp = Math.round(d.speed * 100),
    up = Math.round(d.upkeep * 100);
  if (!gained)
    return `It lost ${d.name}: ${up}% cheaper to keep${sp ? `, ${sp > 0 ? `${sp}% slower` : `${-sp}% faster`}` : ""}`;
  return `${level > 1 ? "Its" : "It grew"} ${level > 1 ? `${d.name.replace(/^an? /, "")} grew larger` : d.name}: ${d.does}${sp ? `; ${sp > 0 ? `${sp}% faster` : `${-sp}% slower`} through its liquid's drag` : ""}; ${up}% more to keep`;
}

export type Daughter = {
  readonly graft?: PartId;
  readonly traits: Traits;
  /** The part it gained or lost against its mother (null: none). */
  readonly part: { readonly id: PartId; readonly gained: boolean } | null;
  /** Whether it carries a part of its mother's mate (a cell with a nucleus may mate before it divides). */
  readonly mate?: boolean;
  /** What it took up that its mother had not (null: none). */
  readonly took: "light" | "nucleus" | "together" | null;
  /** How it differs, each with what it does: from what the drop and the world are. */
  readonly reasons: readonly string[];
};

/** The first cell of a line: the first small cells of its world's drop (on their grain where the rock fed them). */
export function firstTraits(
  kind: { readonly size: number; readonly way: string },
  pace = 1,
): Traits {
  const base = kind.way === "rock" ? "rock" : "eater";
  return {
    size: kind.size,
    speed: SPEED[base] * pace,
    base,
    nucleus: false,
    light: false,
    together: false,
  };
}

/**
 * A cell's daughters as it divides: two, a little unlike it (each its size and drive drawn about its mother's by its way's
 * own drift), and a third where the clock has opened a way its world allows that the line has not yet taken up: a nucleus
 * first (the cells that took in others), then light (a light-eater taken in and kept), then staying together.
 */
export function daughtersOf(
  mother: Traits,
  digest: string,
  saga: number,
  gen: number,
  gates: Gates,
  liquid: Pick<LineFacts, "liquid" | "pigment">,
  mated = false,
): Daughter[] {
  const way = wayOf(mother),
    out: Daughter[] = [];
  const took: Daughter["took"] =
    gates.nucleus.open && !mother.nucleus
      ? "nucleus"
      : gates.light.open && !mother.light
        ? "light"
        : gates.together.open && !mother.together && mother.nucleus
          ? "together"
          : null;
  const many = took ? 3 : 2;
  const make = (child: number, got: Daughter["took"]) => {
    const u = (k: number) => lineDraw(digest, saga, gen, child, k),
      drift = DRIFT[way],
      // (The two plain daughters lean apart, one larger and one smaller, as two draws seldom fall the same way.)
      lean = child === 0 ? 0.6 : child === 1 ? -0.6 : 0,
      size0 = mother.size * Math.exp(drift * (normalOf(u, 0) + lean)),
      speed0 = mother.speed * Math.exp(0.08 * normalOf(u, 3) - lean * 0.04);
    let t: Traits = {
      ...mother,
      size: Math.round(Math.min(120, Math.max(1, size0)) * 100) / 100,
      speed: Math.round(Math.min(40, Math.max(0.5, speed0)) * 100) / 100,
    };
    // (Each plain daughter changes one part, gained or lost, by its own draws: the two seldom the same.)
    let part: Daughter["part"] = null;
    if (child < 2) {
      const allowed = partsAllowed(liquid, t).filter((p) => (t.parts?.[p] ?? 0) < 2),
        have = PART_IDS.filter((p) => (t.parts?.[p] ?? 0) > 0),
        lose = have.length > 0 && (u(8) < 0.2 || !allowed.length);
      if (lose) {
        const id = have[Math.floor(u(9) * have.length)]!,
          level = (t.parts?.[id] ?? 1) - 1,
          next = { ...t.parts };
        if (level > 0) next[id] = level;
        else delete next[id];
        t = { ...t, parts: next };
        part = { id, gained: false };
      } else if (allowed.length) {
        const id = allowed[(Math.floor(u(9) * allowed.length) + child * 3) % allowed.length]!;
        t = { ...t, parts: { ...t.parts, [id]: (t.parts?.[id] ?? 0) + 1 } };
        part = { id, gained: true };
      }
    }
    // (What it took up changes what it is: a cell with a nucleus is some ten times as wide as one without; one that kept a
    // light-eater half again; cells together several times the one.)
    if (got === "nucleus")
      t = {
        ...t,
        nucleus: true,
        size: Math.round(t.size * (3 + 2 * u(6)) * 100) / 100,
        speed: t.speed * 0.6,
      };
    else if (got === "light")
      t = { ...t, light: true, size: Math.round(t.size * (1.3 + 0.4 * u(6)) * 100) / 100 };
    else if (got === "together")
      t = {
        ...t,
        together: true,
        size: Math.round(t.size * (2.5 + 1.5 * u(6)) * 100) / 100,
        speed: t.speed * 0.7,
      };
    const why = reasonsOf(mother, { ...t, parts: mother.parts }, got, liquid);
    out.push({
      traits: t,
      took: got,
      part,
      reasons: part
        ? [
            partWords(part.id, t.parts?.[part.id] ?? 0, part.gained),
            ...why.filter((w) => w !== "Much as its mother was"),
          ]
        : why,
    });
  };
  for (let child = 0; child < many; child++) make(child, child === 2 ? took : null);
  if (mated) {
    // (Her mother's mate's own part, mixed into her: one of those its world allows that her mother has not, by its draws.)
    const u = (k: number) => lineDraw(digest, saga, gen, 3, k),
      allowed = partsAllowed(liquid).filter((p) => (mother.parts?.[p] ?? 0) < 2),
      id = allowed[Math.floor(u(9) * allowed.length)];
    if (id) {
      const t: Traits = {
        ...mother,
        size: Math.round(mother.size * Math.exp(DRIFT[way] * normalOf(u, 0)) * 100) / 100,
        parts: { ...mother.parts, [id]: (mother.parts?.[id] ?? 0) + 1 },
      };
      out.push({
        traits: t,
        took: null,
        part: { id, gained: true },
        mate: true,
        reasons: [
          `From her mother's mate: ${partWords(id, t.parts?.[id] ?? 1, true).replace(/^It grew |^Its /, "")}`,
          ...reasonsOf(mother, { ...t, parts: mother.parts }, null, liquid).filter(
            (w) => w !== "Much as its mother was",
          ),
        ],
      });
    }
  }
  // (Light and cells together both open to a line with a nucleus: both offered, the light-eater not first and only. The
  // one together last, after her mate's, so a line chosen before keeps its daughters where they were.)
  if (took === "light" && gates.together.open && !mother.together && mother.nucleus)
    make(4, "together");
  return out;
}

/** Why a daughter is as it is, against its mother, in plain words, each change with what it does. */
export function reasonsOf(
  mother: Traits,
  t: Traits,
  took: Daughter["took"],
  liquid: Pick<LineFacts, "liquid" | "pigment">,
): string[] {
  const out: string[] = [];
  if (took === "nucleus")
    out.push(
      "It grew a nucleus and a skeleton within: it can take in cells under half its size, and is some ten times as wide",
    );
  if (took === "light")
    out.push(
      `It took in a light-eater and kept it alive inside: it can live by light (${liquid.pigment}) near the surface`,
    );
  if (took === "together")
    out.push("Its daughters stay together: many cells living as one, the way a body begins");
  const dw = t.size / mother.size - 1;
  if (!took && Math.abs(dw) >= 0.01)
    out.push(
      dw > 0
        ? `${Math.round(dw * 100)}% larger: a hunting cell must be over ${Math.round(t.size * 2)} µm to take it in; it costs more to keep, and needs more to divide`
        : `${Math.round(-dw * 100)}% smaller: it divides sooner on less, but more hunting cells can take it in`,
    );
  const ds = t.speed / mother.speed - 1;
  if (Math.abs(ds) >= 0.01)
    out.push(
      ds > 0
        ? `${Math.round(ds * 100)}% faster: it reaches food sooner, but every bit of speed costs as its square against the drag of ${MEDIUM_WORDS[liquid.liquid] ?? "its water"}`
        : `${Math.round(-ds * 100)}% slower: it spends less to keep going`,
    );
  if (!out.length) out.push("Much as its mother was");
  return out;
}

const MEDIUM_WORDS: Readonly<Record<string, string>> = {
  water: "the water",
  "acid-water": "the acid water",
  "ammonia-water": "the ammonia water",
  crude: "the oil",
  methane: "the liquid methane",
};

/**
 * The line as its choices made it: the first cell, then each generation's daughter chosen. The same world, saga and
 * choices give the same line (each generation's gates as the clock stood when it divided).
 */
export function lineAt(
  first: Traits,
  digest: string,
  saga: number,
  gens: readonly {
    readonly pick: number;
    readonly my: number;
    readonly graft?: PartId;
    readonly mated?: boolean;
  }[],
  gatesAt: (my: number) => Gates,
  liquid: Pick<LineFacts, "liquid" | "pigment">,
): Traits[] {
  const out = [first];
  gens.forEach((g, i) => {
    const d = daughtersOf(out[i]!, digest, saga, i, gatesAt(g.my), liquid, !!g.mated);
    const traits = d[Math.max(0, Math.min(d.length - 1, g.pick))]!.traits;
    out.push(
      g.graft
        ? {
            ...traits,
            parts: { ...traits.parts, [g.graft]: Math.min(2, (traits.parts?.[g.graft] ?? 0) + 1) },
          }
        : traits,
    );
  });
  return out;
}

// —— What can be done now ———————————————————————————————————————————————————————————————————————————————————————————

export type CellOffer = {
  readonly act: "divide" | "dart" | "engulf" | "bask";
  readonly icon: string;
  readonly label: string;
  readonly can: boolean;
  /** What it would do, or why it cannot be done. */
  readonly words: string;
};

/** What the cell held can do, in its four places: divide, dart, take in, live by light. */
export function cellOffers(o: {
  readonly t: Traits;
  readonly gates: Gates;
  readonly energy: number;
  /** The cell nearest that it could take in, by name (null: none near enough). */
  readonly prey: string | null;
  readonly basking: boolean;
  readonly light: number;
  /** A mate has been called and is coming. */
  readonly mating?: boolean;
}): CellOffer[] {
  const w = worth(o.t.size),
    full = Math.max(0, Math.min(1, (o.energy - w) / w)),
    { t, gates } = o,
    // (A cell with a nucleus can mate: it calls one of its kind, and its young mix the two.)
    mate = t.nucleus && !o.mating;
  return [
    {
      act: "divide",
      icon: mate ? "💞" : "➗",
      label: mate ? "Mate" : o.mating ? "Waiting" : "Divide",
      can: full >= 1 && !o.mating,
      words: o.mating
        ? "Your mate is coming to you"
        : full >= 1
          ? mate
            ? "Call a mate of your kind: your young will mix the two of you"
            : "You have gathered enough: divide, and choose a daughter"
          : `Eat to grow: ${Math.floor(full * 100)}% of the way to ${mate ? "mating" : "dividing"}`,
    },
    {
      act: "dart",
      icon: "💨",
      label: "Dart",
      can: o.energy > w * 0.05,
      words: "A burst of speed for a moment: it costs five times as much",
    },
    {
      act: "engulf",
      icon: "🫧",
      label: "Take in",
      can: t.nucleus && !!o.prey,
      words: t.nucleus
        ? o.prey
          ? `Take in the ${o.prey}`
          : "None near small enough: under half your size"
        : gates.nucleus.allowed
          ? gates.nucleus.open
            ? "Only a cell with a nucleus can take in another: choose a daughter that grew one"
            : `Only a cell with a nucleus can take in another: ${gates.nucleus.why}`
          : `Only a cell with a nucleus can take in another: ${gates.nucleus.why}`,
    },
    {
      act: "bask",
      icon: "☀️",
      label: o.basking ? "Stop" : "Bask",
      can: t.light && o.light > 0.02,
      words: t.light
        ? o.basking
          ? "Stop basking, and swim at your own speed"
          : o.light > 0.02
            ? "Hold still and live by light: brighter toward the surface"
            : "No light reaches here"
        : gates.light.allowed
          ? gates.light.open
            ? "Your line cannot live by light: choose a daughter that took in a light-eater"
            : `Your line cannot live by light: ${gates.light.why}`
          : `Your line cannot live by light: ${gates.light.why}`,
    },
  ];
}

// —— The guide: its lessons, and what to do now —————————————————————————————————————————————————————————————————

export type LessonId =
  | "steer"
  | "eat"
  | "goals"
  | "dare"
  | "divide"
  | "choose"
  | "page"
  | "wake"
  | "move"
  | "young"
  | "pack"
  | "build"
  | "home"
  | "now"
  | "hunt"
  | "seed"
  | "neighbours"
  | "others"
  | "sow"
  | "story"
  | "rule"
  | "ask"
  | "ride"
  | "land"
  | "settle"
  | "village"
  | "realm";

/** The stage a lesson is of: the guide shows the next of the stage the line is in. */
export type LessonStage = "cell" | "body" | "band" | "stars";

/** The guide's lessons in their order: each ticks itself off as it is done. `show` is what its Show me points at. */
export const LESSONS: readonly {
  readonly id: LessonId;
  readonly stage: LessonStage;
  readonly title: string;
  readonly words: string;
  readonly show: string;
}[] = [
  {
    id: "steer",
    stage: "cell",
    title: "Steer your cell",
    words:
      "Put a thumb down on the left half of the screen and drag the way to go (on a keyboard: W A S D or the arrows). Your cell goes as far as you push and stops the moment you let go: at its size the water holds it like honey.",
    show: ".line-stick-hint",
  },
  {
    id: "eat",
    stage: "cell",
    title: "Eat what floats",
    words:
      "The pale specks are bits of food. Swim into them to take them in: each one brings you nearer to dividing (the bar under your name).",
    show: ".line-strip",
  },
  {
    id: "goals",
    stage: "cell",
    title: "Earn your line's next step",
    words:
      "The bar at the top is your line's way on: the next step of your world's dawn, and the goals that earn it (🍽️ eat, 🧭 explore, 📏 grow, 💨 escape…), each ticked as you meet it. Meet them all and the step comes at once: nothing waits on time. Press the bar for the whole list.",
    show: ".line-clock",
  },
  {
    id: "divide",
    stage: "cell",
    title: "Divide when you are full",
    words:
      "When the bar is full, press Divide. Your cell splits, and its daughters are each a little unlike it.",
    show: ".line-act-0",
  },
  {
    id: "choose",
    stage: "cell",
    title: "Choose a daughter",
    words:
      "You live on in the daughter you choose. Each card says how it differs and what that does here: larger cells are safer but cost more, faster ones reach food sooner but spend more.",
    show: ".line-pick",
  },
  {
    id: "dare",
    stage: "cell",
    title: "Meet a generation's dare",
    words:
      "Every generation brings its own dare (the 🎲 at the end of the bar) and something that befalls the water: a bloom, a lean spell, a hunter drifting in. Meet the dare and you are fed for it; it counts toward a step's own dare goal.",
    show: ".line-chip.dare",
  },
  {
    id: "page",
    stage: "cell",
    title: "Read your cell's page",
    words:
      "Press your cell's name at the top to read what it is: its size, how its world's liquid feels to it, its line so far. Back and Forward walk the pages.",
    show: ".line-name",
  },
  {
    id: "wake",
    stage: "cell",
    title: "Wake to your world",
    words:
      "Press Wake when you are done. Your world comes back exactly as you left it: nothing played here changes it. Your line is kept, to go on with later.",
    show: ".line-wake",
  },
  {
    id: "move",
    stage: "body",
    title: "Live as your body",
    words:
      "Drag on the left half of the screen to go. Eat what your way eats, and keep clear of what would eat you: the bar under its name fills as it is fed and grown.",
    show: ".line-strip",
  },
  {
    id: "young",
    stage: "body",
    title: "Have young, and choose one",
    words:
      "When the bar is full, court one of its kind with the key at the right. Choose among your young: your line goes on in the one you choose, an age later.",
    show: ".line-act-0",
  },
  {
    id: "pack",
    stage: "body",
    title: "Keep a pack",
    words:
      "Press 📣 Call: those of your kind that hear it come, and up to four keep with you as your pack, walking after you (and two of other kinds that neither hunt you nor are hunted by you may keep with you too). A hunter singles out one alone, not one among many eyes. Your pack shows beside your name.",
    show: ".line-strip",
  },
  {
    id: "home",
    stage: "body",
    title: "Your home",
    words:
      "The nest you make when you court is your home, kept while you live: 🏠 and how far it lies show beside your name. Come back to it and keep still a moment to rest there: you spend half as much, and your young there are safer, your eyes on them. A hunter near it while you are away is told: go back. A line that keeps a home makes a band that keeps watch at its camp.",
    show: ".line-strip",
  },
  {
    id: "now",
    stage: "body",
    title: "Earn each age, to now",
    words:
      "The bar at the top lists this age's goals (meals, exploring, escaping a hunter, young). Once they are met, the young you choose carries your line into the next age at once. At now, your world's people live in bands: lead one.",
    show: ".line-name",
  },
  {
    id: "hunt",
    stage: "band",
    title: "Feed your band",
    words:
      "Drag to look about: the ring on the ground is where you look. Put it on a beast and press 🏹 Hunt. A band well fed has children; at night, 🌙 Sleep passes the night.",
    show: ".line-act-0",
  },
  {
    id: "seed",
    stage: "band",
    title: "See the seed come up",
    words:
      "Press 🌾 Seed: the gatherers bring the grass's seed, and drop some by the fire. Walk on with 🚶, and come back to the old camp four days or more later: it may have come up.",
    show: ".line-act-2",
  },
  {
    id: "others",
    stage: "stars",
    title: "Meet the peoples among your stars",
    words:
      "Other realms race yours to the stars. Tap the goals bar at the top, then 👋 The peoples among your stars: greet them, send them a gift, offer a pact, or go to war, then let a year pass to see what came of it.",
    show: ".line-clock",
  },
  {
    id: "neighbours",
    stage: "band",
    title: "Meet your neighbours",
    words:
      "Other bands camp about yours. Tap the goals bar at the top, then 🤝 The bands about yours: 🍖 feast one (two days of food) and they are friends, who share meat when you run low; or ⚔️ raid one and take its food if your grown outnumber theirs. Foes raid back by night.",
    show: ".line-clock",
  },
  {
    id: "sow",
    stage: "band",
    title: "Teach your land to sow",
    words:
      "The bar at the top lists what a band that settles has done: a kill brought home, a child born, the seed come up. Once all are ticked, press 🌱 Sow: your land sows.",
    show: ".line-act-3",
  },
  {
    id: "village",
    stage: "band",
    title: "Settle your band",
    words:
      "Walk your band to its grain and camp there. 🏠 Raise three homes by it, a day's work each, and 🌾 Reap the grain once it ripens. Then 🏘️ Settle: the years go on to meet your band, and its land's first village is founded.",
    show: ".line-act-1",
  },
  {
    id: "build",
    stage: "band",
    title: "Grow your village",
    words:
      "Once your village is founded, press 🏗️ Build and choose what it raises next: 🏠 a home (room for four more, and a child comes a day sooner when the store is full), 🌾 a field (half a day of food as seed, then three days of food every three days), or 🏛️ its leaders' hall, which its rise needs. Grow it by three, raise the hall, and 👑 Rise.",
    show: ".line-acts",
  },
  {
    id: "realm",
    stage: "band",
    title: "Lead its rise",
    words:
      "Its village founded: bring home kills, keep it growing, and 🏛️ raise its leaders' hall. Then 👑 Rise: the years go on to meet it, until a realm holds its land, and its years are yours to rule.",
    show: ".line-act-1",
  },
  {
    id: "story",
    stage: "band",
    title: "Read your line's story",
    words:
      "Press your band's name at the top: your line's story, from its cell to its village, its realm and its stars.",
    show: ".line-name",
  },
  {
    id: "rule",
    stage: "band",
    title: "Rule your realm's year",
    words:
      "Once a realm holds your line's land: in your line's story, Its year. Choose one thing for your realm to do (build, court, a law, fight or make peace), each with what it costs, then let the year pass and see what it came to. Rule it three ways over three years, and its stars open.",
    show: ".line-name",
  },
  {
    id: "ask",
    stage: "stars",
    title: "Choose where your ship goes",
    words:
      "On the map of the stars, press a star in your realm's reach, see the world a ship would come down on there, and send your realm's next ship to it. The realm still sails in its own time.",
    show: ".line-star-map",
  },
  {
    id: "ride",
    stage: "stars",
    title: "Ride aboard your ship",
    words:
      "Let the years pass until your ship sails, then ride aboard it between the stars: its people born and dying on the way, their food and their mood, and what befalls them, as it happens.",
    show: ".line-link-go",
  },
  {
    id: "land",
    stage: "stars",
    title: "See your people come down",
    words:
      "Ride on, or go straight to its landing: the world it comes down on, and its first colony there.",
    show: ".line-link-go",
  },
  {
    id: "settle",
    stage: "stars",
    title: "Settle three worlds",
    words: "Send ship after ship: each world your realm settles is your line's, at another star.",
    show: ".line-star-map",
  },
];

/** What the stage holds now, as the guide reads it. */
export type CellNow = {
  readonly moved: boolean;
  readonly ate: number;
  readonly energy: number;
  readonly t: Traits;
  readonly choosing: boolean;
  /** The nearest food: how far (µm) and which way across the screen (-1 left … 1 right; null: none near). */
  readonly food: { readonly d: number; readonly dx: number; readonly dy: number } | null;
  /** A hunting cell near that could take it in (µm away; null: none). */
  readonly threat: number | null;
  readonly gates: Gates;
  readonly my: number;
  readonly rungs: readonly LineRung[];
  readonly basking: boolean;
  readonly light: number;
  /**
   * A goal of the step that is a place to go, not yet met (the lit water above, from a vent below), and how far that way
   * it is (µm across the screen and down it; null: none open, or already there).
   */
  readonly toward?: { readonly words: string; readonly dx: number; readonly dy: number } | null;
  /** The nearest smaller cell it could take in (a cell with a nucleus; null: none near, or none it can take). */
  readonly prey?: { readonly d: number; readonly dx: number; readonly dy: number } | null;
};

const side = (dx: number, dy: number) =>
  Math.abs(dx) > Math.abs(dy)
    ? dx > 0
      ? "to your right"
      : "to your left"
    : dy > 0
      ? "below you"
      : "above you";

/** Across (µm) a cell is fed more by a smaller cell taken in than by specks: what to do next says so. */
const BIG_CELL = 6;

/** What to do next, read from the stage as it stands (it changes nothing). */
export function whatNow(n: CellNow): string {
  if (n.choosing)
    return "Choose the daughter to live on in: read what each card says it would do here, then press it.";
  if (n.threat !== null)
    return `A hunting cell over twice your size is ${Math.round(n.threat)} µm away: swim off, or press Dart to get clear.`;
  const w = worth(n.t.size),
    // (With a nucleus, a full cell mates: the key says Mate, not Divide.)
    mates = n.t.nucleus,
    way = mates ? "mating" : "dividing",
    // (Floored: 100% is said only when Divide can be pressed.)
    toFull = Math.floor(Math.max(0, Math.min(1, (n.energy - w) / w)) * 100);
  if (n.energy >= 2 * w)
    return mates
      ? "You are full: press 💞 Mate. One of your kind comes to you, and you choose among your young."
      : "You are full: press Divide.";
  if (!n.moved) return "Drag on the left half of the screen to swim (or W A S D).";
  // (A place the step asks for, when the cell is not starving: the arrow at the drop's edge points the way.)
  if (n.toward && n.energy >= 0.6 * w)
    return `${n.toward.words}: ${Math.round(Math.hypot(n.toward.dx, n.toward.dy))} µm ${side(n.toward.dx, n.toward.dy)}, where the arrow points. It counts toward your next step${n.food ? ", and there is food on the way" : ""}.`;
  if (n.t.light && !n.basking && n.light > 0.3)
    return "You can live by light here: press Bask and hold still near the surface.";
  const g = n.gates;
  if (g.nucleus.open && !n.t.nucleus)
    return "Cells with a nucleus have arisen: when you next divide, a daughter may grow one, and take in other cells.";
  if (g.light.open && !n.t.light)
    return "Cells that live by light have arisen: when you next divide, a daughter may take one in and keep it.";
  if (g.together.open && !n.t.together && n.t.nucleus)
    return "Cells have begun to stay together: choose such a daughter, the way to a body.";
  // (A cell grown large with a nucleus spends more than specks bring: what feeds it is a smaller cell taken in. A 9.4 µm
  // cell was told to swim into specks for five minutes and came no nearer dividing, 2026-12-01, the play tool.)
  if (n.prey && n.t.nucleus && (n.t.size >= BIG_CELL || !n.food))
    return `A smaller cell ${side(n.prey.dx, n.prey.dy)}, ${Math.round(n.prey.d)} µm off: swim to it and press 🫧 Take in. A speck is little to a cell your size; a cell taken in feeds it far more. ${toFull}% of the way to ${way}.`;
  if (n.food)
    return `Food ${side(n.food.dx, n.food.dy)}, ${Math.round(n.food.d)} µm off: swim into it.${n.t.nucleus && n.t.size >= BIG_CELL ? " A speck is little to a cell your size: smaller cells, taken in, feed it far more." : ""} ${toFull}% of the way to ${way}.`;
  const next = n.rungs.filter((r) => r.at < n.my).sort((a, b) => b.at - a.at)[0];
  return `No food near: swim to find more.${next ? ` Next in your world's dawn: ${next.name.toLowerCase()}, ${myWords(next.at)}.` : ""}`;
}
