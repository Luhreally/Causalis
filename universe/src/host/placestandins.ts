// Stand-ins for research, digging and beasts (town mode, U18; the round's gap audit: "research, digging and beasts are
// read only. Lore and lodes are the world's; town-only stand-ins are possible: a keeper put to training, a lode taken in
// hand as a site, and pages that say what is the land's to decide"). Three things, each the town's own and none its
// world's (host/place.ts PlaceStandins keeps them, out of its world's hash):
//
//   Training. One of its keepers set to it (the town's own kind of work, as healing and cooking are: U10) works their
//   hours at the flock gentling its beasts to the halter, and wins nothing from it meanwhile. A beast trained walks beside
//   one of the crews fetching for a work by your hand, and carries a share of its own weight with them; it is lost to age
//   over its years of work. The beasts' page reads what training did. Its land's herds, how many and of what, are its
//   land's.
//   Study. The one set highest to teach, the most learned of as many, is its teacher: in their hours of work they teach
//   its young (of an age to learn and not yet grown) at its school, else its hall or temple, else their home, and do none
//   of their own work. At the day's turn each of its young is given hours at the kinds of work the teacher knows. What its
//   land comes to know, and its learned, are its land's.
//   The dig. A lode its land works can be taken in hand: a crew of its willing grown digs at the town's workings outside
//   it, at its land's own yield of a worker's year at the depth its land works it, and what they bring up is kept in the
//   town's own heap. The lode, what it holds, its depth and its giving out are its land's: a lode given out stops the dig.
//
// Each page that reads one of them (its beasts, below it, its works and orders) says plainly what is the town's to decide
// and what is its land's, so no one looks for a key that cannot be. The orders are the town's own (bridge
// PLACE_KEPT_ORDERS): `place.own` (training and teaching, as U10's), and `place.dig`, asked by the page in place of a
// command and written in its ledger (U9).
import { DAY, type World } from "../kernel/index.ts";
import { GOODS, LODE, OCC, roleWord } from "../rules/index.ts";
import { worldChemistry } from "../gen/index.ts";
import { homePlanet, lifeOf } from "../sim/index.ts";
import type { PlaceDecide } from "../bridge/index.ts";
import type { QueryHandler } from "./host.ts";
import {
  AT,
  BEAST_YEARS,
  BOUND_SITE,
  CLASS_MOST,
  DIG_HANDS,
  HAND_MOST,
  MICRO,
  OWN,
  ownOf,
  beastLoad,
  digYield,
  placeDigDrop,
  placeDigHands,
  placeDigProblem,
  placeDigTake,
  placeFlock,
  placeIndexOf,
  placePupils,
  placeSchool,
  placeTeacher,
  placeSkills,
  placeTrained,
  placeTrainers,
  placesOf,
  type Place,
} from "./place.ts";
import { lotWords, placeDay, placeWho } from "./placeplan.ts";

/** What a page says of who decides what: what is the town's to decide here, and what is its land's. */
type Decide = PlaceDecide;
const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;
/** A good's amount (millionths) in words: "1.24 copper". */
const amount = (g: number, v: number): string =>
  `${(v / MICRO).toLocaleString("en-US", { maximumFractionDigits: v >= 10 * MICRO ? 1 : 2 })} ${GOODS[g]?.name ?? "?"}`;

// —— Training ——————————————————————————————————————————————————————————————————————————————————————————————————

/** U18. What the beasts' page tells of training: its keepers set to it, what it did, and why it cannot be. */
export function beastsTraining(
  world: World,
  place: Place,
): {
  words: string;
  trainers: { name: string; ref: string }[];
  not: string | null;
  decide: Decide;
} {
  const flock = placeFlock(world, place),
    b = place.standins?.beasts,
    set = placeTrainers(place),
    who = placeWho(world, place),
    p = place.people,
    trainers: { name: string; ref: string }[] = [];
  for (const id of set ?? []) {
    const i = placeIndexOf(place, id);
    if (i >= 0 && (p.sexOcc[i]! & 15) === OCC.herder) trainers.push(who(i));
  }
  const not = !flock
    ? "Its land keeps no flock: there are no beasts to train."
    : flock.most <= 0
      ? "None of the town keeps its herds: no keeper can train them."
      : null;
  const n = placeTrained(place),
    kg = b?.kg ?? flock?.kg ?? 0,
    carry = Math.round(beastLoad(kg) / 1000),
    words = not
      ? not
      : [
          `${cap(many(n, "beast"))} of its ${flock!.name} trained to carry, of the ${flock!.most} its keepers lead. Each, ${kg} kg, carries ${carry} kg on a load fetched for a work by your hand, beside the one who fetches it, on as many of its crews' trips as there are beasts.`,
          trainers.length
            ? trainers.length === 1
              ? `${trainers[0]!.name} trains them in their hours of work, and wins nothing from the flock meanwhile.`
              : `${trainers.length} keepers train them in their hours of work, and win nothing from the flock meanwhile.`
            : "No keeper is set to train them: set one Training on Work's grid, or Train on a keeper below.",
          b && (b.made || b.carried)
            ? `Since ${placeDay(b.from)}: ${many(b.made, "beast")} trained, ${many(b.lost, "lost")} to age, ${b.carried.toLocaleString("en-US")} kg carried for its works.`
            : "",
          `A trained beast works some ${BEAST_YEARS} years.`,
        ]
          .filter(Boolean)
          .join(" ");
  return {
    words,
    trainers,
    not,
    decide: {
      town: [
        "Which of its keepers train its beasts (Training, on Work's grid, or Train below)",
        "What its trained beasts carry for: the works raised and made by your hand",
      ],
      land: [
        "Its flock, how many and of what kind, and what it gives",
        "What pulls and carries in its land, and what drives its works: what its land knows",
        "The wild beasts of its land, and which could be kept",
      ],
    },
  };
}

// —— The dig ———————————————————————————————————————————————————————————————————————————————————————————————————

/** Its land's lode of a kind, by its world's own name for it ("tin", or an alien world's own ore). */
function lodeName(world: World, kind: string): string {
  return roleWord(worldChemistry(homePlanet(world).generated), kind);
}
/** Those at its lode in hand now (its crew). */
function digCrew(place: Place): number {
  const p = place.people;
  let n = 0;
  for (let i = 0; i < p.n; i++) if (p.bound[i] === BOUND_SITE && p.work[i] === AT.fields) n++;
  return n;
}

/**
 * U18. What the page below the town tells of its lodes: each lode its land works with whether it can be taken in hand (and
 * why not), the one in hand (its crew, what it brought up, its depth, its giving out), the town's own heap, and who
 * decides what.
 */
export function belowStandins(
  world: World,
  place: Place,
  kinds: readonly string[],
): {
  take: { kind: string; name: string; can: string | null; hands: number }[];
  dig: {
    kind: string;
    name: string;
    hands: number;
    most: number;
    goOn: number;
    crew: number;
    stopped: boolean;
    out: number | null;
    words: string;
  } | null;
  heap: string | null;
  decide: Decide;
} {
  const d = place.standins?.dig,
    take = kinds
      .filter((k, n) => kinds.indexOf(k) === n && !!digYield(k))
      .map((kind) => ({
        kind,
        name: lodeName(world, kind),
        can: placeDigProblem(world, place, kind),
        hands: DIG_HANDS,
      })),
    heap = place.standins?.heap,
    held = heap ? heap.map((v, g) => (v > 0 ? amount(g, v) : "")).filter(Boolean) : [];
  let dig: ReturnType<typeof belowStandins>["dig"] = null;
  if (d) {
    const name = lodeName(world, d.kind),
      y = digYield(d.kind),
      crew = digCrew(place),
      // (What a master brings up in a day at it: a worker-year's yield of its land at that depth, over the year's days.)
      day = y ? Math.round((MICRO * y.year * (LODE.grades[d.tier] ?? 0)) / 365) : 0,
      depth = ["near the top", "deeper", "deep", "as deep as it goes"][d.tier] ?? "near the top";
    dig = {
      kind: d.kind,
      name,
      hands: d.hands,
      most: HAND_MOST,
      goOn: DIG_HANDS,
      crew,
      stopped: d.hands <= 0,
      out: d.out,
      words:
        d.out !== null
          ? `Its land's lode of ${name} gave out in the year ${d.out}: the dig stopped, and its crew went back to their own work. ${cap(amount(d.good, d.dug))} was brought up while it was in hand.`
          : d.hands <= 0
            ? `Stopped by your order: no crew at it. ${cap(amount(d.good, d.dug))} brought up since ${placeDay(d.t)}.`
            : `In hand since ${placeDay(d.t)}: ${crew} of the ${d.hands} given it at the town's workings now, worked ${depth} as its land works it; a master of crafts brings up about ${amount(d.good, day)} a day there, one new to it less. They do none of their own work meanwhile. ${cap(amount(d.good, d.dug))} brought up so far.`,
    };
  }
  return {
    take,
    dig,
    heap: held.length
      ? `Kept in the town's own heap: ${held.join(", ")}. It is the town's, out of its stores (they are its land's share again at each month's turn), and its land's market neither counts it nor sells it.`
      : null,
    decide: {
      town: [
        "Whether a lode its land works is dug by the town's own crew, how many, and when it stops (the town's own heap of what they bring up)",
        "Where a well is asked for (Build)",
      ],
      land: [
        "Its lodes: what lies there, how much each holds, how deep it is worked, and when it gives out",
        "What its land digs and smelts, and its rain and its waters",
      ],
    },
  };
}

// —— Study ———————————————————————————————————————————————————————————————————————————————————————————————————————

/** U18. What the page of its works and orders tells of study: its teacher, what they taught, the learned of it to pick. */
export function civicStudy(
  world: World,
  place: Place,
): {
  teacher: { id: number; name: string; ref: string } | null;
  words: string;
  learned: { id: number; name: string; ref: string; words: string; set: boolean }[];
  decide: Decide;
} {
  const p = place.people,
    who = placeWho(world, place),
    s = place.standins,
    ti = placeTeacher(world, place),
    pupils = placePupils(world, place).length,
    grown = lifeOf(world).adulthood,
    school = placeSchool(place),
    where =
      school >= 0
        ? `at ${lotWords(place, school)}`
        : "at their own home (the town has no school, hall or temple)";
  const st = s?.study,
    teacher = ti >= 0 ? { id: p.id[ti]!, ...who(ti) } : null,
    // (Its most learned grown, three of them, to be set to teach: the most hours of all kinds of work.)
    ranked: { i: number; h: number; top: string }[] = [];
  for (let i = 0; i < p.n; i++) {
    const o = p.sexOcc[i]! & 15;
    if (o === OCC.dependent || (place.t / DAY - p.born[i]!) / 365 < grown) continue;
    if (p.health[i] === 1 || p.health[i] === 2 || place.healer === p.id[i]) continue;
    const sk = placeSkills(world, place, i);
    let h = 0,
      top = 0;
    sk.forEach((x, k) => {
      h += x.hours;
      if (x.hours > sk[top]!.hours) top = k;
    });
    ranked.push({ i, h, top: `${sk[top]!.words} at ${SKILL_WORDS_OF[top] ?? "a work"}` });
  }
  ranked.sort((a, b) => b.h - a.h || p.id[a.i]! - p.id[b.i]!);
  const learned = ranked.slice(0, 3).map(({ i, h, top }) => ({
    id: p.id[i]!,
    ...who(i),
    words: `${h.toLocaleString("en-US")} h of work of all kinds; ${top}`,
    set: (ownOf(place, p.id[i]!, OWN.teaching) ?? 0) > 0,
  }));
  const words = teacher
    ? [
        `${teacher.name} teaches the town's young ${where} in their hours of work, and does none of their own meanwhile.`,
        `${cap(many(pupils, "child", "children"))} of an age to learn: ${pupils > CLASS_MOST ? `more than the ${CLASS_MOST} a schoolroom holds, so each learns the less` : "a schoolroom holds them all"}.`,
        `Each is given hours at the kinds of work the teacher knows, the more the better they know it, and never more than half the teacher's own; they come of age with them.`,
        st && st.given
          ? `Since ${placeDay(st.from)}: ${Math.round(st.given / 6).toLocaleString("en-US")} h given them over ${many(st.days, "day")} of lessons.`
          : "",
      ]
        .filter(Boolean)
        .join(" ")
    : `No teacher: the town's young learn only what their households teach them. Set one Teaching on Work's grid, or Teach below: the one set highest, the most learned of as many, teaches its ${many(pupils, "child", "children")} of an age to learn, and does none of their own work meanwhile.`;
  return {
    teacher,
    words,
    learned,
    decide: {
      town: [
        "Who teaches its young (Teaching, on Work's grid, or Teach here), and so what they come of age knowing",
        "What it raises and makes by your hand, its bills, its priorities and its standing orders",
      ],
      land: [
        "What its land comes to know next, and when: its lore is its land's, found by its own needs and its world's matter",
        "How many of its land are learned, and its houses of learning",
        "What the town is asked to raise is asked of its land (Build), and goes up by its land's month unless taken in hand",
      ],
    },
  };
}
/**
 * U18. What the town's teacher has given a child of it, said (null: grown, or none given): a child keeps no hours of work
 * but these, which they come of age with.
 */
export function childLessons(world: World, place: Place, i: number): string | null {
  const p = place.people;
  if ((p.sexOcc[i]! & 15) !== OCC.dependent) return null;
  const got = placeSkills(world, place, i)
    .map((x, k) => [x.hours, k] as const)
    .filter(([h]) => h > 0)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  if (!got.length) return null;
  return `Taught by the town's teacher: ${got.map(([h, k]) => `${h.toLocaleString("en-US")} h at ${SKILL_WORDS_OF[k] ?? "a work"}`).join(", ")}. They come of age with it, as skill at that work`;
}
/** What each kind of work is called (rules/life.ts SKILL_KINDS' order), as a phrase. */
const SKILL_WORDS_OF: readonly string[] = [
  "hunting",
  "the fields",
  "the herds",
  "crafts",
  "hauling",
  "leading",
  "building",
  "healing",
  "the fire watch",
  "cooking",
];

/**
 * U18. The town's own order of its lode, kept in it only (bridge PLACE_KEPT_ORDERS), asked by its page in place of a
 * command:
 * - `place.dig`: { ref: the town, kind: a lode's kind (rules/lodes.ts LODE_KINDS), hands?: 0 (stopped) … HAND_MOST } a
 *   lode of its land taken in hand (or its crew set, where it is in hand); { ref, kind, drop: true } the one in hand
 *   given up.
 * Answers { ok: true } or { error: why not }.
 */
export function placeStandinQueries(): Readonly<Record<string, QueryHandler>> {
  return {
    "place.dig": (world, args) => {
      const a = args as { ref?: unknown; kind?: unknown; hands?: unknown; drop?: unknown } | null,
        place = typeof a?.ref === "string" ? placesOf(world)?.get(a.ref) : undefined;
      if (!place) return { error: "no town is kept" };
      if (typeof a!.kind !== "string") return { error: "kind must be a lode's" };
      if (a!.drop === true) {
        if (place.standins?.dig?.kind !== a!.kind) return { error: "that lode is not in hand" };
        const why = placeDigDrop(world, place);
        return why ? { error: why } : { ok: true };
      }
      const hands = a!.hands;
      if (
        hands !== undefined &&
        (typeof hands !== "number" || !Number.isInteger(hands) || hands < 0 || hands > HAND_MOST)
      )
        return { error: `hands must be 0 to ${HAND_MOST}` };
      const d = place.standins?.dig,
        why =
          d && d.kind === a!.kind && d.out === null
            ? placeDigHands(world, place, typeof hands === "number" ? hands : d.hands)
            : placeDigTake(
                world,
                place,
                a!.kind,
                typeof hands === "number" && hands > 0 ? hands : DIG_HANDS,
              );
      return why ? { error: why } : { ok: true };
    },
  };
}

/** U18. A lode's kind in words, for what reads an order of it (the ledger). */
export function digWords(world: World, kind: unknown): string {
  return typeof kind === "string" && digYield(kind) ? lodeName(world, kind) : "a lode";
}
