// A line's progress earned, not waited for (Live a Line, the owner's word 2026-11-28: "it depends on certain levels of
// progressions to proceed"). Each stage of a line is a few steps, and each step a few goals the player meets by what the
// line does: food eaten, a hunter escaped, a part grown, water explored, young had. A step met is the next of its
// world's own dawn come (the cell's), the next of its ages (the body's), the sowing (the band's), the stars (the realm's):
// the deep past is generated, not lived through, so its clock goes on to the step's own date the moment it is earned and
// never by the clock of the screen or by how many generations pass. A way the world's chemistry forbids is never a step:
// a world whose light no pigment can live by has no step toward light.
//
// Inside a step no two generations play the same: each has a dare of its own (a small goal with a reward), and a happening
// in its water or its land (a bloom, a lean spell, a hunter come near, a swarm of small cells), each a keyed draw of the
// world, the saga and the generation, so the same line plays the same. Pure and no part of history: fetched with the mode.
import { lineDraw, myWords, type Gates, type LineRung } from "./line.ts";

/** A goal of a step: what is counted, how many are needed, its words and why it is the way on. */
export type Goal = {
  readonly id: string;
  readonly icon: string;
  readonly need: number;
  /** "Eat 12 specks". */
  readonly words: string;
  /** Why it is the way on, from first principles, for its page. */
  readonly why: string;
  /** Its count's unit as the chips show it (absent: a plain count). */
  readonly unit?: string;
};

/** What has been done toward a step's goals: counts since it began, and states (a size now, a nucleus had: 1). */
export type Tally = Record<string, number>;

/** How far a goal has come (0 … its need). */
export function have(g: Goal, t: Readonly<Tally>): number {
  return Math.max(0, Math.min(g.need, t[g.id] ?? 0));
}
export function met(g: Goal, t: Readonly<Tally>): boolean {
  return (t[g.id] ?? 0) >= g.need - 1e-9;
}
/** The share of a step's goals done (each goal its own share, partly done counted partly). */
export function through(goals: readonly Goal[], t: Readonly<Tally>): number {
  if (!goals.length) return 1;
  let s = 0;
  for (const g of goals) s += g.need > 0 ? have(g, t) / g.need : 1;
  return s / goals.length;
}
export function allMet(goals: readonly Goal[], t: Readonly<Tally>): boolean {
  return goals.every((g) => met(g, t));
}
/** A goal's count as a chip shows it: "4/12", "3.1/3.4 µm". */
export function countWords(g: Goal, t: Readonly<Tally>): string {
  const h = have(g, t);
  if (g.unit === "µm")
    return g.need < 50
      ? `${h.toFixed(1)}/${g.need.toFixed(1)} µm`
      : `${Math.floor(h)}/${g.need} µm`;
  if (g.unit === "s") return `${Math.floor(h)}/${g.need} s`;
  if (g.unit) return `${Math.floor(h)}/${g.need} ${g.unit}`;
  return g.need === 1 ? (h >= 1 ? "done" : "not yet") : `${Math.floor(h)}/${g.need}`;
}

/** A keyed order of a list: the same world, saga and slot give the same order. */
function shuffled<T>(xs: readonly T[], u: (k: number) => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(u(i) * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

// —— The cell's stage: the steps of its world's dawn, each earned ——————————————————————————————————————————————————

export type CellStepId = "light" | "nucleus" | "together" | "bodies";
export type CellStep = {
  readonly id: CellStepId;
  readonly name: string;
  /** Its date in its world's dawn (millions of years ago): the line's clock comes to it when it is earned. */
  readonly at: number;
  /** What it brings, in a line. */
  readonly brings: string;
};

const BRINGS: Readonly<Record<CellStepId, string>> = {
  light:
    "Cells that live by light arise near the surface. A daughter of yours may take one in and keep it: then ☀️ Bask lives by light.",
  nucleus:
    "Cells with a nucleus arise, and hunting cells with them. A daughter of yours may grow one: then 🫧 Take in smaller cells, and 💞 mate.",
  together:
    "Cells begin to stay together. A daughter with a nucleus may keep her sisters about her: many cells living as one.",
  bodies: "Your world's first bodies: your line founds one of them.",
};

/**
 * The cell's steps on its world: the dawn's own between its first cells and its first bodies, in their order, each only
 * where its world allows it (light where a pigment its light drives can live: else no such step). The first bodies last.
 */
export function cellSteps(rungs: readonly LineRung[], gates: Gates): CellStep[] {
  const from = rungs.find((r) => r.id === "cells")?.at ?? rungs[0]?.at ?? 3800,
    bodies = rungs.find((r) => r.id === "bodies"),
    to = Math.min(from, bodies?.at ?? rungs.find((r) => r.id === "together")?.at ?? 0),
    out: CellStep[] = [];
  for (const r of [...rungs].sort((a, b) => b.at - a.at)) {
    if (r.at >= from || r.at < to) continue;
    if (r.id !== "light" && r.id !== "nucleus" && r.id !== "together") continue;
    if (!gates[r.id].allowed) continue;
    out.push({ id: r.id, name: r.name, at: r.at, brings: BRINGS[r.id] });
  }
  out.push({
    id: "bodies",
    name: bodies?.name ?? "The first bodies",
    at: to,
    brings: BRINGS.bodies,
  });
  return out;
}

/** The step the line is at by its clock: the first not yet come (its index; past the last: all come). */
export function cellStepAt(steps: readonly CellStep[], my: number): number {
  const i = steps.findIndex((s) => my > s.at + 1e-6);
  return i < 0 ? steps.length : i;
}

/** What the cell's goals are drawn knowing: the line now and its drop. */
export type CellGoalsOf = {
  readonly digest: string;
  readonly saga: number;
  /** Its size across now (µm). */
  readonly size: number;
  readonly light: boolean;
  readonly nucleus: boolean;
  /** A hunting cell of its drop could take it in now. */
  readonly hunters: boolean;
  /** Its drop is a soil's film (no lit water above). */
  readonly soil: boolean;
  /** Its food wells up at a vent below, far from the light (absent: shed from the lit water above). */
  readonly vent?: boolean;
  /** A part its world's chemistry can make is left to grow. */
  readonly parts: boolean;
};

const up = (x: number, k: number) => Math.ceil(x * k * 10) / 10;

/** The goals of a cell's step (`i`, its place among the steps): its key, from what brings the step about, and others drawn. */
export function cellGoals(step: CellStep, i: number, o: CellGoalsOf): Goal[] {
  const u = (k: number) => lineDraw(o.digest, o.saga, 700 + i, 0, k),
    keys: Goal[] = [];
  const eat = (n: number): Goal => ({
    id: "eat",
    icon: "🍽️",
    need: n,
    words: `Eat ${n} specks`,
    why: "A cell grows on what it takes in: every step of its line is paid for in food.",
  });
  const grow: Goal = {
    id: "grow",
    icon: "📏",
    need: up(o.size, step.id === "nucleus" ? 1.06 : 1.12),
    unit: "µm",
    words: `Grow to ${up(o.size, step.id === "nucleus" ? 1.06 : 1.12).toFixed(1)} µm across`,
    why: "Only a cell large enough can wrap another and keep it: choose the larger daughters.",
  };
  if (step.id === "light")
    keys.push(
      o.soil
        ? eat(14)
        : o.vent
          ? {
              id: "rise",
              icon: "🌤️",
              need: 1,
              words: "Swim up from the vent into the lit water",
              why: "Cells that live by light live where it reaches, far above the vent. A line that comes up among them is the line that may take one in.",
            }
          : {
              id: "lit",
              icon: "🌤️",
              need: 6,
              words: "Feed near the light: 6 specks in the upper water",
              why: "Cells that live by light live where it reaches. A line that feeds among them is the line that may take one in.",
            },
    );
  if (step.id === "nucleus") keys.push(grow);
  if (step.id === "together") {
    if (!o.nucleus)
      keys.push({
        id: "nucleus",
        icon: "✨",
        need: 1,
        words: "Grow a nucleus (choose the ✨ daughter)",
        why: "Only cells with a nucleus and a skeleton within can stay together as one: your line needs one first.",
      });
    keys.push(
      o.hunters
        ? {
            id: "flee",
            icon: "💨",
            need: 1,
            words: "Escape a hunting cell",
            why: "Hunting cells drive the hunted to stay together: a cluster is too large to swallow.",
          }
        : {
            id: "engulf",
            icon: "🫧",
            need: 2,
            words: "Take in 2 smaller cells",
            why: "A cell that hunts gathers enough to keep its daughters about it.",
          },
    );
  }
  if (step.id === "bodies")
    keys.push({
      id: "together",
      icon: "🧫",
      need: 1,
      words: "Stay together (choose the ✨ daughter)",
      why: "No body grows of a cell alone: its cells must stay together first.",
    });
  const pool: Goal[] = [
    eat(8 + 4 * i),
    {
      id: "roam",
      icon: "🧭",
      need: 300 + 150 * i,
      unit: "µm",
      words: `Explore: swim ${300 + 150 * i} µm`,
      why: "Food runs out where a line stays: a line that ranges finds more.",
    },
    ...(o.parts
      ? [
          {
            id: "part",
            icon: "🧩",
            need: 1,
            words: "Grow a new part (a 🧩 daughter)",
            why: "Each part is a way its world's physics allows a cell to do better: a whip to push, spines, a mouth.",
          },
        ]
      : []),
    ...(o.hunters
      ? [
          {
            id: "flee",
            icon: "💨",
            need: 1,
            words: "Escape a hunting cell",
            why: "A line goes on only through the cells the hunters miss.",
          },
        ]
      : []),
    ...(o.nucleus
      ? [
          {
            id: "engulf",
            icon: "🫧",
            need: 2,
            words: "Take in 2 smaller cells",
            why: "With a nucleus a cell can eat others: richer food than specks.",
          },
          {
            id: "mate",
            icon: "💞",
            need: 1,
            words: "Mate once",
            why: "Young that mix two parents carry parts neither had alone.",
          },
        ]
      : []),
    ...(o.light
      ? [
          {
            id: "bask",
            icon: "☀️",
            need: 12,
            unit: "s",
            words: "Live by light for 12 s",
            why: "A line that lives by light has food wherever the light reaches.",
          },
        ]
      : []),
    {
      id: "dare",
      icon: "🏅",
      need: 1,
      words: "Meet a generation's dare",
      why: "Each generation meets the drop as it finds it: a line that answers it does best.",
    },
  ];
  const out = [...keys];
  for (const g of shuffled(pool, u)) {
    if (out.length >= 3) break;
    if (!out.some((x) => x.id === g.id)) out.push(g);
  }
  return out;
}

/** A small goal of one generation's own, with what it gives when met. */
export type Dare = {
  readonly id: string;
  readonly icon: string;
  readonly need: number;
  readonly words: string;
  readonly unit?: string;
};

/** A happening in the drop for a while, of one generation's: its kind, its words, how long it lasts (s). */
export type DropHap = {
  readonly id: "bloom" | "lean" | "cloud" | "hunter" | "swarm" | "calm";
  readonly words: string;
  readonly secs: number;
};

/** The generation's happening in its drop (`gen`: the generation's number): a keyed draw of what could befall it. */
export function cellHap(
  digest: string,
  saga: number,
  gen: number,
  o: Pick<CellGoalsOf, "light" | "nucleus" | "hunters" | "soil">,
): DropHap {
  const u = (k: number) => lineDraw(digest, saga, 800 + gen, 1, k),
    can: DropHap[] = [
      { id: "bloom", words: "A bloom: food wells up thick for a while", secs: 40 },
      { id: "lean", words: "A lean spell: little food wells up for a while", secs: 30 },
      ...(o.light && !o.soil
        ? [
            {
              id: "cloud" as const,
              words: "Clouds over the water: less light for a while",
              secs: 30,
            },
          ]
        : []),
      ...(o.hunters
        ? [{ id: "hunter" as const, words: "A hunting cell drifts in, hungry", secs: 0 }]
        : []),
      ...(o.nucleus
        ? [
            {
              id: "swarm" as const,
              words: "A swarm of small cells drifts by: food for a cell that takes them in",
              secs: 0,
            },
          ]
        : []),
    ];
  // (The first generation is a calm one: the drop as it is, to learn it.)
  if (gen === 0 || u(0) < 0.3) return { id: "calm", words: "", secs: 0 };
  return can[Math.floor(u(1) * can.length)] ?? { id: "calm", words: "", secs: 0 };
}

/** The generation's dare: a small goal of its own, keyed, and fitted to its happening (a hunter come: escape it). */
export function cellDare(
  digest: string,
  saga: number,
  gen: number,
  hap: DropHap,
  o: Pick<CellGoalsOf, "light" | "nucleus" | "hunters">,
): Dare {
  if (hap.id === "hunter")
    return { id: "flee", icon: "💨", need: 1, words: "Escape the hunting cell" };
  if (hap.id === "swarm" && o.nucleus)
    return { id: "engulf", icon: "🫧", need: 2, words: "Take in 2 of the swarm" };
  if (hap.id === "cloud" && o.light)
    return { id: "eat", icon: "🍽️", need: 6, words: "Eat 6 specks while the light is gone" };
  const u = (k: number) => lineDraw(digest, saga, 800 + gen, 2, k),
    can: Dare[] = [
      { id: "clean", icon: "🎯", need: 5, words: "Eat 5 specks without darting" },
      {
        id: "roam",
        icon: "🧭",
        need: 200,
        unit: "µm",
        words: "Swim 200 µm from where you were born",
      },
      {
        id: "eat",
        icon: "🍽️",
        need: hap.id === "bloom" ? 12 : 8,
        words: `Eat ${hap.id === "bloom" ? 12 : 8} specks`,
      },
      ...(o.nucleus
        ? [{ id: "engulf", icon: "🫧", need: 1, words: "Take in a smaller cell" }]
        : []),
      ...(o.light ? [{ id: "bask", icon: "☀️", need: 8, unit: "s", words: "Bask for 8 s" }] : []),
    ];
  return can[Math.floor(u(0) * can.length)]!;
}

// —— The body's stage: the ages of its world, each earned ——————————————————————————————————————————————————————————

export type Chapter = {
  /** Millions of years ago: whence and whither (the line comes to `to` when it is earned). */
  readonly from: number;
  readonly to: number;
  readonly name: string;
  readonly brings: string;
};

const AGE_WORDS: Readonly<Record<string, string>> = {
  quiet: "a quiet age, its seas and lands settled",
  hothouse: "a hothouse age, the lowlands drowned in warm seas",
  icehouse: "an icehouse age, the seas drawn down into ice",
  "great volcanism": "an age of great volcanism, floods of lava",
  impact: "an age a great stone fell from the sky",
};

/**
 * The body's chapters on its world: from its first bodies to now, by the dawn's own last steps (the great radiation,
 * life ashore) and then the ages of its deep time a hundred million years at a time; none shorter than 20 million years.
 */
export function bodyChapters(
  rungs: readonly LineRung[],
  bodiesAt: number,
  ages: readonly { readonly from: number; readonly to: number; readonly kind: string }[],
): Chapter[] {
  const marks: { at: number; name: string; brings: string }[] = [];
  for (const id of ["radiation", "ashore"]) {
    const r = rungs.find((x) => x.id === id);
    if (r && r.at < bodiesAt - 20 && r.at > 20)
      marks.push({ at: r.at, name: r.name, brings: r.words });
  }
  for (const at of [300, 200, 100]) {
    if (at >= bodiesAt - 20) continue;
    const age = ages.find((a) => a.from >= at && a.to < at) ?? ages.find((a) => a.to === at - 25);
    const words = AGE_WORDS[age?.kind ?? "quiet"] ?? AGE_WORDS.quiet!;
    marks.push({
      at,
      name: `${myWords(at)[0]!.toUpperCase()}${myWords(at).slice(1)}`,
      brings: words,
    });
  }
  marks.push({
    at: 0,
    name: "Your world's own day",
    brings: "the world as it is now, its peoples in bands",
  });
  marks.sort((a, b) => b.at - a.at);
  // (None shorter than 20 million years: a mark too near the one before is passed over; now is always the last.)
  const kept: typeof marks = [];
  for (const m of marks) {
    const before = kept.at(-1)?.at ?? bodiesAt;
    if (m.at === 0) {
      if (kept.length && before < 20) kept.pop();
      kept.push(m);
    } else if (before - m.at >= 20) kept.push(m);
  }
  const out: Chapter[] = [];
  let from = bodiesAt;
  for (const m of kept) {
    out.push({ from, to: m.at, name: m.name, brings: m.brings });
    from = m.at;
  }
  return out;
}

/** The chapter the line is in by its clock (its index; past the last: all done). */
export function chapterAt(chs: readonly Chapter[], my: number): number {
  const i = chs.findIndex((c) => my > c.to + 1e-6);
  return i < 0 ? chs.length : i;
}

export type BodyGoalsOf = {
  readonly digest: string;
  readonly saga: number;
  /** Something about it hunts its kind. */
  readonly hunted: boolean;
  /** It springs on prey (a hunter's way). */
  readonly hunts: boolean;
  /** It may call its own. */
  readonly calls: boolean;
  /** It lives in the water (the sea's ages). */
  readonly sea: boolean;
};

/** A chapter's goals (`i`, its place): two drawn of what the body can do here, and young of its own last. */
export function bodyGoals(i: number, o: BodyGoalsOf): Goal[] {
  const u = (k: number) => lineDraw(o.digest, o.saga, 900 + i, 0, k),
    meals = 4 + 2 * i,
    range = Math.min(70, 35 + 8 * i);
  const pool: Goal[] = [
    {
      id: "meals",
      icon: "🍽️",
      need: meals,
      words: `Eat ${meals} meals`,
      why: "A body is built of what it eats: well fed, it has young to spare.",
    },
    {
      id: "range",
      icon: "🧭",
      need: range,
      unit: "m",
      words: `Explore: cross ${range} m of ground new to your line`,
      why: "A line that ranges finds the land's other food and other ways: new reaches are where new kinds begin.",
    },
    ...(o.hunted
      ? [
          {
            id: "escape",
            icon: "💨",
            need: 1,
            words: "Escape a hunter",
            why: "A line goes on through those the hunters miss: its young are theirs.",
          },
        ]
      : []),
    ...(o.hunts
      ? [
          {
            id: "kill",
            icon: "🐾",
            need: 1,
            words: "Take prey (🐾 Spring)",
            why: "A hunter lives by the kill: a line of hunters that misses starves.",
          },
        ]
      : []),
    ...(o.calls
      ? [
          {
            id: "pack",
            icon: "🐾",
            need: 2,
            words: "Keep a pack: 2 of your own with you (📣 Call)",
            why: "Kin that answer your call keep with you: a hunter singles out one alone, not one of many eyes.",
          },
        ]
      : []),
    // (After its first age: a home, where its first nest was made, to come back to and rest at.)
    ...(i >= 1
      ? [
          {
            id: "home",
            icon: "🏠",
            need: 1,
            words: "Rest at your home: back at your nest, still",
            why: "A home is where its young are safest and it spends least: a line that keeps one keeps its camp.",
          },
        ]
      : []),
    {
      id: "dare",
      icon: "🏅",
      need: 1,
      words: "Meet a generation's dare",
      why: "Each generation meets its age as it finds it: a line that answers it does best.",
    },
  ];
  const out = shuffled(pool, u).slice(0, 2);
  out.push({
    id: "young",
    icon: "🥚",
    need: 1,
    words: o.sea ? "Have young (💞 Court)" : "Have young (💞 Court)",
    why: "Your line goes on only in its young: the one you choose carries it into the next age.",
  });
  return out;
}

/** A happening in the body's age for a while, of one generation's. */
export type LandHap = {
  readonly id: "plenty" | "lean" | "hunter" | "calm";
  readonly words: string;
};

export function bodyHap(
  digest: string,
  saga: number,
  gen: number,
  o: Pick<BodyGoalsOf, "hunted" | "sea">,
): LandHap {
  const u = (k: number) => lineDraw(digest, saga, 950 + gen, 1, k),
    can: LandHap[] = [
      {
        id: "plenty",
        words: o.sea
          ? "A good season: the water thick with food"
          : "A good season: the grass grows thick",
      },
      {
        id: "lean",
        words: o.sea
          ? "A lean season: little food in the water"
          : "A dry season: the grass grows thin",
      },
      ...(o.hunted
        ? [{ id: "hunter" as const, words: "A hunter is about, hungry: keep watch" }]
        : []),
    ];
  if (gen === 0 || u(0) < 0.3) return { id: "calm", words: "" };
  return can[Math.floor(u(1) * can.length)]!;
}

export function bodyDare(
  digest: string,
  saga: number,
  gen: number,
  hap: LandHap,
  o: Pick<BodyGoalsOf, "hunts" | "calls" | "hunted">,
): Dare {
  if (hap.id === "hunter" && o.hunted)
    return { id: "escape", icon: "💨", need: 1, words: "Escape the hunter" };
  const u = (k: number) => lineDraw(digest, saga, 950 + gen, 2, k),
    can: Dare[] = [
      {
        id: "meals",
        icon: "🍽️",
        need: hap.id === "plenty" ? 4 : 3,
        words: `Eat ${hap.id === "plenty" ? 4 : 3} meals`,
      },
      { id: "range", icon: "🧭", need: 30, unit: "m", words: "Go 30 m from where you were born" },
      ...(o.hunts ? [{ id: "kill", icon: "🐾", need: 1, words: "Take prey" }] : []),
      ...(o.calls ? [{ id: "call", icon: "📣", need: 1, words: "Call your own" }] : []),
    ];
  return can[Math.floor(u(0) * can.length)]!;
}

// —— The band, the realm, the stars: their goals ————————————————————————————————————————————————————————————————

/** The band's goals: before its land may be taught to sow, what a band that settles has done. */
export function bandGoals(grain: boolean): Goal[] {
  return [
    {
      id: "hunt",
      icon: "🏹",
      need: 1,
      words: "Bring home a kill (🏹 Hunt)",
      why: "Meat carried home is what lets a band stay on a while in one place.",
    },
    {
      id: "born",
      icon: "👶",
      need: 1,
      words: "A child born (keep the band fed)",
      why: "A band long fed has children: a band that grows needs more than foraging gives.",
    },
    {
      id: "met",
      icon: "🤝",
      need: 1,
      words: "Meet a neighbouring band: feast or raid",
      why: "A band lives among others: friends share in lean days, foes are fed from. Tap this bar for the bands about yours.",
    },
    ...(grain
      ? [
          {
            id: "seed",
            icon: "🌾",
            need: 1,
            words: "Gather the grass's seed (🌾 Seed)",
            why: "Seed eaten by the fire is seed dropped there.",
          },
          {
            id: "sprout",
            icon: "🌱",
            need: 1,
            words: "See it come up at an old camp (🚶 Walk on, come back)",
            why: "Seed dropped where the band camped comes up in some days: seen, it can be sown.",
          },
        ]
      : []),
  ];
}

/**
 * A band settling (2026-11-30), its land taught to sow: camped by the grain that came up, its homes raised there, its first
 * harvest reaped. Then it settles, and the years go on to meet it: its land's first village.
 */
export function settleGoals(): Goal[] {
  return [
    {
      id: "camp",
      icon: "⛺",
      need: 1,
      words: "Camp by your grain (🚶 Walk on to it)",
      why: "A field is tended where it grows: those who sow stay by it.",
    },
    {
      id: "homes",
      icon: "🏠",
      need: 3,
      words: "Raise 3 homes by it (🏠 Raise)",
      why: "People who stay the year round need roofs that stand the year round.",
    },
    {
      id: "reap",
      icon: "🌾",
      need: 1,
      words: "Reap its first harvest (🌾 Reap)",
      why: "A harvest stored is food for the lean months: what lets a band stay put.",
    },
  ];
}

/**
 * Its village founded, its people rising to rule the lands about (2026-11-30): its hunters (its first fighting men) bring
 * home kills, it grows, and its leaders' hall is raised. Then it rises, and the years go on to meet it: a realm.
 */
export function riseGoals(): Goal[] {
  return [
    {
      id: "hunt",
      icon: "🏹",
      need: 2,
      words: "Bring home 2 kills (🏹 Hunt)",
      why: "Those who lead the hunt and share out its meat are those the others follow.",
    },
    {
      id: "grew",
      icon: "👶",
      need: 2,
      words: "2 children born in its village",
      why: "A people that grows has more than its own homes to rule.",
    },
    {
      id: "hall",
      icon: "🏛️",
      need: 1,
      words: "Raise its leaders' hall (🏗️ Build)",
      why: "Leaders meet, judge and keep what is owed in a hall of their own: where a seat of rule begins.",
    },
    {
      id: "grow",
      icon: "🏘️",
      need: 3,
      words: "Grow its village: 3 more homes or fields (🏗️ Build)",
      why: "A village grows by what its people raise: homes bring children sooner, fields feed them.",
    },
    {
      id: "bind",
      icon: "🤝",
      need: 1,
      words: "Bind one more neighbouring band to it: feast it or raid it",
      why: "A seat of rule is made among others: friends feasted stand by it, foes raided pay into it. Tap this bar for the bands about.",
    },
  ];
}

/** The realm's goals before it looks to the stars: words given, of kinds, years ruled. */
export function realmGoals(): Goal[] {
  return [
    {
      id: "word",
      icon: "🗣️",
      need: 1,
      words: "Give your council's word",
      why: "A realm does what its ruler says: say it.",
    },
    {
      id: "kinds",
      icon: "🏛️",
      need: 3,
      words: "Rule three ways: build, court, a law, war or peace",
      why: "A realm reaches the stars on what its towns build and its neighbours leave it to do.",
    },
    {
      id: "years",
      icon: "📅",
      need: 3,
      words: "Rule 3 years",
      why: "What a word does shows in the year it is given.",
    },
  ];
}

/** The stars' goals: a ship asked, sailed, ridden, come down, three worlds settled. */
export function starsGoals(): Goal[] {
  return [
    {
      id: "way",
      icon: "🛰️",
      need: 100,
      words: "Make its way to a ship (in a hundred)",
      why: "A ship comes of crafts its lands learn, its firsts in orbit and machines to spare; the stars page (📜) says what each waits on and what to do now.",
    },
    { id: "ask", icon: "🎯", need: 1, words: "Choose a star for your next ship", why: "" },
    { id: "sail", icon: "🚀", need: 1, words: "A ship of yours sails", why: "" },
    { id: "ride", icon: "🛸", need: 1, words: "Ride aboard it", why: "" },
    { id: "settle", icon: "🪐", need: 3, words: "Settle three worlds", why: "" },
    {
      id: "meet",
      icon: "👋",
      need: 1,
      words: "Meet a people among your stars: greet, gift, ally or fight",
      why: "Other realms of your world race yours to the stars: they are met by your ruler's word",
    },
    {
      id: "win",
      icon: "🏆",
      need: 1,
      words: "Win a realm over with a pact, or beat one in a war of yours",
      why: "Those you win over or beat no longer race you to the stars on their own terms",
    },
  ];
}
