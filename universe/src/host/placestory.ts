// Watch with a story (town mode, U8; the round's gap audit: "watch mode has no story"): a town watched told as its
// people's stories, read off what it keeps already. Its log says what befell whom and when (host/place.ts HAP); its
// people's ties say what each thinks of those they know, and the reasons one followed in full keeps (placeOpinion); a
// pairing promised waits among its dues. Of these, threads: a feud (blows, words, a theft, a judging between the same
// two), one in trouble (a breakdown, a term held), a courtship to a pairing and what came of it, a household's run of
// days, a sickness through a household, a rivalry at one workplace, a fine work made. Each is a short story: who, its
// last few beats with their days, and where it stands now.
//
// A day's chronicle is the day's most telling beats, the seldomest kind first (the watch's own measure: placeRarity), as
// the watched What now? picks; and what the eye follows next, by a kind of story, is the one its most telling thread of
// that kind is of now. All of it is read when asked, never in a tick, and nothing of it is kept: reading a town's stories
// changes nothing of it (tests/host/place-story.test.ts), and a town watched runs as one never entered.
import { DAY, HOUR, type World } from "../kernel/index.ts";
import {
  PLACE_FOLLOW,
  placeChronicleRef,
  placeFightRef,
  placeKillingRef,
  placePersonRef,
  type PlaceBeat,
  type PlaceChronicle,
  type PlaceFollowKind,
  type PlaceFollowed,
  type PlaceInspectChronicle,
  type PlaceThread,
  type PlaceThreadKind,
  type PlaceTold,
} from "../bridge/index.ts";
import { FEMALE } from "../rules/index.ts";
import { populationContext } from "../sim/index.ts";
import type { QueryHandler } from "./host.ts";
import {
  AT,
  DUE,
  HAP,
  OPINIONS,
  REASON,
  WRONG,
  enterPlace,
  hapIsDeath,
  hapRef,
  hapSubject,
  hapTold,
  placeIndexOf,
  placeMate,
  placeOpinion,
  placeTies,
  type Place,
  type PlaceHap,
} from "./place.ts";
import {
  lotWords,
  placeDay,
  placeHouseNames,
  placeNamed,
  placeRarity,
  placeWho,
  townsRef,
} from "./placeplan.ts";
import { ORDERED } from "./placewatch.ts";

/** A thread's beats told: its last so many. */
const BEATS_SHOWN = 4;
/** A day's chronicle: three told whatever they are, and a fourth and fifth only where they are as seldom as this. */
const CHRONICLE_LEAST = 3,
  CHRONICLE_MOST = 5,
  CHRONICLE_RARE = 0.9;
/** The threads a page lists, the most telling first; and those the eye may follow next, of a kind. */
const THREADS_SHOWN = 6,
  FOLLOW_MOST = 6;
/** Two at one workplace think so little of each other, at the most (the worse of the two): rivals (est.: a "poor terms"). */
const RIVALS_AT = -10,
  /** And so little, with nothing yet in the log between them: rivals still. */
  RIVALS_BARE = -25;
/** Two who cannot abide each other, both ways: words between them once are a feud (as RIVAL_AT of place.ts). */
const FEUD_AT = -20;

/** The happenings of a household's run of days (a sickness through it is a thread of its own). */
const FAMILY: ReadonlySet<number> = new Set([
  HAP.born,
  HAP.died,
  HAP.came,
  HAP.left,
  HAP.ofAge,
  HAP.homeless,
  HAP.rehoused,
  HAP.sheltered,
  HAP.paired,
  HAP.buried,
  HAP.starved,
  HAP.struckDead,
  HAP.fell,
  HAP.wounded,
  HAP.famine,
  HAP.plague,
  HAP.bled,
  HAP.festered,
  HAP.executed,
  HAP.killed,
]);
const SICKNESS: ReadonlySet<number> = new Set([HAP.sick, HAP.well, HAP.plague]);
/** Of two: words or blows, a theft and its catching, a judging of either (their `a` the other); a killing (U14). */
const FEUD: ReadonlySet<number> = new Set([
  HAP.quarrel,
  HAP.brawl,
  HAP.stole,
  HAP.caught,
  HAP.judged,
  HAP.killed,
]);
/** Of one alone, in trouble: broken down, judged for what they spoiled, let go, put to death. */
const TROUBLE: ReadonlySet<number> = new Set([HAP.broke, HAP.judged, HAP.freed, HAP.executed]);
/** Of one's work: a trade taken up, a hurt at it, a work made, a strange mood. */
const WORK: ReadonlySet<number> = new Set([
  HAP.trade,
  HAP.hurt,
  HAP.ofAge,
  HAP.madeWork,
  HAP.inspired,
]);

/** What a happening is, in a sign, for a line of the chronicle. */
const ICONS: Readonly<Record<number, string>> = {
  [HAP.born]: "👶",
  [HAP.came]: "🚶",
  [HAP.left]: "👋",
  [HAP.trade]: "⚒️",
  [HAP.sick]: "🤒",
  [HAP.hurt]: "🩹",
  [HAP.well]: "💚",
  [HAP.bare]: "🍞",
  [HAP.homeless]: "🏚️",
  [HAP.struckHurt]: "🩹",
  [HAP.wounded]: "🩸",
  [HAP.rehoused]: "🏠",
  [HAP.sheltered]: "⛺",
  [HAP.mending]: "🩹",
  [HAP.paired]: "💞",
  [HAP.buried]: "🪦",
  [HAP.ofAge]: "🎓",
  [HAP.quarrel]: "💢",
  [HAP.brawl]: "👊",
  [HAP.broke]: "😫",
  [HAP.judged]: "⚖️",
  [HAP.freed]: "🔓",
  [HAP.madeWork]: "🏺",
  [HAP.stole]: "💰",
  [HAP.parted]: "💔",
  [HAP.caught]: "🛡️",
  [HAP.gate]: "🚪",
  [HAP.inspired]: "✨",
  [HAP.killed]: "🔪",
  // (Raiders seen coming up the road, and blows at the market with those come from another town: U15.)
  [HAP.raid]: "🗡️",
  [HAP.fray]: "👊",
};
const iconOf = (what: number): string => ICONS[what] ?? (hapIsDeath(what) ? "⚰️" : "👁");
/** Each kind of thread, in a sign. */
const THREAD_ICON: Readonly<Record<PlaceThreadKind, string>> = {
  feud: "💢",
  trouble: "⚖️",
  love: "💞",
  family: "🏠",
  sickness: "🤒",
  work: "⚒️",
};
/** The threads each kind followed is told by. */
const KINDS_OF: Readonly<Record<PlaceFollowKind, readonly PlaceThreadKind[]>> = {
  drama: ["feud", "trouble"],
  love: ["love"],
  family: ["family", "sickness"],
  work: ["work"],
};

const cap = (s: string): string => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
const signed = (x: number): string => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(Math.round(x))}`;

/** When something befell, said for a beat: "Today", "Yesterday", "3 days ago", "Day 41 of year 150". */
function whenWords(place: Place, t: number): string {
  const d = Math.floor(t / DAY),
    today = Math.floor(place.t / DAY);
  if (d >= today) return "Today";
  if (d === today - 1) return "Yesterday";
  if (d > today - 7) return `${today - d} days ago`;
  return cap(placeDay(t));
}
/** The same, within a line: "today", "on day 41 of year 150". */
const whenIn = (place: Place, t: number): string => {
  const w = whenWords(place, t);
  return /^Day /.test(w) ? `on ${w.toLowerCase()}` : w.toLowerCase();
};

/** What a reading of a town's stories needs, made once for it. */
type Ctx = {
  readonly world: World;
  readonly place: Place;
  readonly who: ReturnType<typeof placeWho>;
  readonly named: ReturnType<typeof placeNamed>;
  readonly rare: (what: number) => number;
  readonly today: number;
  readonly house: (key: number) => string;
};
const ctxOf = (world: World, place: Place): Ctx => ({
  world,
  place,
  who: placeWho(world, place),
  named: placeNamed(world, place),
  rare: placeRarity(place),
  today: Math.floor(place.t / DAY),
  house: placeHouseNames(world, place),
});

/** One of the town by their number, as a thread names them: living or not. */
function oneOf(c: Ctx, id: number): PlaceThread["who"][number] {
  const i = placeIndexOf(c.place, id);
  if (i >= 0) {
    const w = c.who(i);
    return { id, name: w.name, ref: w.ref, living: true };
  }
  return {
    id,
    name: c.named(id) ?? "one of the town",
    ref: placePersonRef(c.place.town, id),
    living: false,
  };
}
/** Their words, as one of them: her, his. */
const sexOf = (c: Ctx, id: number): number => {
  const i = placeIndexOf(c.place, id);
  return i >= 0 ? c.place.people.sexOcc[i]! >> 4 : -1;
};
const pos = (c: Ctx, id: number): string =>
  sexOf(c, id) === FEMALE ? "her" : sexOf(c, id) < 0 ? "their" : "his";
const sub = (c: Ctx, id: number): string =>
  sexOf(c, id) === FEMALE ? "she" : sexOf(c, id) < 0 ? "they" : "he";

/** A beat of a thread being read: when, what (its kind; -1: a reason one keeps, not of the log), the line, whom of. */
type Beat = { t: number; what: number; words: string; id: number; k: number };
/** A thread being read: its beats, those it is of, and what else its kind keeps. */
type Draft = {
  kind: PlaceThreadKind;
  key: string;
  ids: number[];
  beats: Beat[];
  base: number;
  now: (c: Ctx, d: Draft) => string;
  why: (c: Ctx, d: Draft, id: number) => string;
  title: (c: Ctx, d: Draft) => string;
  lot?: number;
};

/** A line of the log, said as a beat: whom of, and what. */
function logBeat(c: Ctx, x: PlaceHap, k: number): Beat {
  const name = hapSubject(c.place, x) ?? c.named(x.id) ?? "One of the town";
  return { t: x.t, what: x.what, words: `${name} ${hapTold(c.place, x, c.named)}`, id: x.id, k };
}
/** The household a line of the log is of: its key (-1: none known). */
function houseOf(place: Place, x: PlaceHap): number {
  const i = placeIndexOf(place, x.id);
  if (i >= 0) return place.houses.key[place.people.house[i]!] ?? -1;
  return x.k ?? -1;
}
const pairKey = (a: number, b: number): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
/** The other of a two's thread. */
const otherOf = (d: Draft, id: number): number => (d.ids[0] === id ? d.ids[1]! : d.ids[0]!);

/** What one thinks of another, all told (null: one of them is gone). */
function thinks(place: Place, a: number, b: number): number | null {
  const i = placeIndexOf(place, a),
    j = placeIndexOf(place, b);
  return i >= 0 && j >= 0 ? placeOpinion(place, i, j).total : null;
}

/** U14. The page of the killing one of the town died of (kept). */
function killedRef(place: Place, id: number): string {
  const k = place.kills!.seen.find((q) => q.b === id)!;
  return placeKillingRef(place.town, k.year, k.j);
}

/** The short of what came last in a feud, for why it is followed. */
const FEUD_SHORT: Readonly<Record<number, string>> = {
  [HAP.brawl]: "came to blows",
  [HAP.judged]: "went before the town's justice",
  [HAP.stole]: "came to theft",
  [HAP.caught]: "ended in a theft caught by the watch",
  [HAP.quarrel]: "came to words",
  [HAP.killed]: "ended in a killing",
};
const TROUBLE_SHORT: Readonly<Record<number, string>> = {
  [HAP.broke]: "broke down",
  [HAP.judged]: "was brought before the town's justice",
  [HAP.freed]: "was let go at the end of the term",
};
const FAMILY_SHORT: Readonly<Record<number, string>> = {
  [HAP.born]: "had a child",
  [HAP.came]: "took in one come to the town",
  [HAP.left]: "saw one of its own leave the town",
  [HAP.ofAge]: "saw one of its own come of age",
  [HAP.homeless]: "lost its home",
  [HAP.rehoused]: "found a home again",
  [HAP.sheltered]: "was taken in under a roof",
  [HAP.paired]: "was joined by a pairing",
  [HAP.buried]: "buried one of its own",
  [HAP.wounded]: "had one come home wounded",
};

function feudDraft(a: number, b: number): Draft {
  return {
    kind: "feud",
    key: `feud:${pairKey(a, b)}`,
    ids: [a, b],
    beats: [],
    base: 0,
    title: (c, d) => `${oneOf(c, d.ids[0]!).name} and ${oneOf(c, d.ids[1]!).name}: a feud`,
    now: (c, d) => {
      const [a, b] = d.ids as [number, number],
        x = oneOf(c, a),
        y = oneOf(c, b);
      if (!x.living || !y.living)
        return `It ended with ${(x.living ? y : x).name} gone from the town.`;
      const ab = thinks(c.place, a, b)!,
        ba = thinks(c.place, b, a)!,
        how =
          ab <= -40 && ba <= -40
            ? "They cannot abide each other"
            : ab < 0 && ba < 0
              ? "Bad blood between them still"
              : ab < 0 || ba < 0
                ? "One of them holds it against the other still"
                : "Mended, or near it";
      return `${how}: ${x.name} thinks ${signed(ab)} of ${y.name}, and ${y.name} ${signed(ba)} of ${x.name}.`;
    },
    why: (c, d, id) => {
      const last = d.beats.at(-1)!;
      return `${pos(c, id)} feud with ${oneOf(c, otherOf(d, id)).name} ${FEUD_SHORT[last.what] ?? "came to words"} ${whenIn(c.place, last.t)}`;
    },
  };
}

function loveDraft(a: number, b: number): Draft {
  return {
    kind: "love",
    key: `love:${pairKey(a, b)}`,
    ids: [a, b],
    beats: [],
    base: 0,
    title: (c, d) => `${oneOf(c, d.ids[0]!).name} and ${oneOf(c, d.ids[1]!).name}: a pairing`,
    now: (c, d) => {
      const [a, b] = d.ids as [number, number],
        x = oneOf(c, a),
        y = oneOf(c, b),
        last = d.beats.at(-1);
      if (!x.living || !y.living) return `It ended with ${(x.living ? y : x).name}'s going.`;
      const due = promisedOn(c.place, a, b);
      if (due !== null && placeMate(c.place, placeIndexOf(c.place, a))?.promised) {
        const days = Math.max(0, Math.ceil((due - c.place.t) / DAY));
        return `Promised to each other: to be paired on ${placeDay(due)}, ${days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`}.`;
      }
      if (last?.what === HAP.parted)
        return "Parted: they could no longer abide each other, and live on under one roof.";
      const ab = thinks(c.place, a, b)!,
        ba = thinks(c.place, b, a)!,
        child = [...d.beats].reverse().find((x) => x.what === HAP.born);
      return `One household${child ? ", with a child born to them" : ""}: they think ${signed(ab)} and ${signed(ba)} of each other.`;
    },
    why: (c, d, id) => {
      const other = oneOf(c, otherOf(d, id)).name,
        last = d.beats.at(-1),
        due = promisedOn(c.place, d.ids[0]!, d.ids[1]!);
      if (!last && due !== null) {
        const days = Math.max(0, Math.ceil((due - c.place.t) / DAY));
        return `${sub(c, id)} is promised to ${other}, to be paired ${days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`}`;
      }
      if (!last) return `${sub(c, id)} and ${other} are close`;
      if (last.what === HAP.parted)
        return `${sub(c, id)} parted from ${other} ${whenIn(c.place, last.t)}`;
      if (last.what === HAP.born)
        return `${sub(c, id)} and ${other} had a child ${whenIn(c.place, last.t)}`;
      return `${sub(c, id)} and ${other} were paired ${whenIn(c.place, last.t)}`;
    },
  };
}
/** When two promised to each other are to be paired (its clock; null: not promised). */
function promisedOn(place: Place, a: number, b: number): number | null {
  const d = place.due;
  for (let k = 0; k + 3 < d.length; k += 4)
    if (
      d[k + 1] === DUE.pair &&
      ((d[k + 2] === a && d[k + 3] === b) || (d[k + 2] === b && d[k + 3] === a))
    )
      return d[k]!;
  return null;
}

function householdDraft(kind: "family" | "sickness", key: number): Draft {
  return {
    kind,
    key: `${kind}:${key}`,
    ids: [],
    beats: [],
    base: 0,
    title: (c) =>
      kind === "family"
        ? `The ${c.house(key)} household`
        : `Sickness in the ${c.house(key)} household`,
    now: (c, d) => {
      const h = c.place.houses.key.indexOf(key),
        n = h >= 0 ? (c.place.houses.members[h] ?? 0) : 0;
      if (kind === "sickness") {
        const last = new Map<number, number>();
        for (const b of d.beats) last.set(b.id, b.what);
        let abed = 0,
          well = 0,
          dead = 0;
        for (const [id, what] of last)
          if (what === HAP.plague || placeIndexOf(c.place, id) < 0) dead++;
          else if (what === HAP.well) well++;
          else abed++;
        const parts = [
          abed ? `${abed} sick now` : "",
          well ? `${well} well again` : "",
          dead ? `${dead} dead of it` : "",
        ].filter(Boolean);
        return `${cap(parts.join(", "))}.`;
      }
      if (!n) return "None of them is left in the town.";
      const home = c.place.houses.home[h]!,
        mourn = [...d.beats]
          .reverse()
          .find((b) => hapIsDeath(b.what) && c.today - Math.floor(b.t / DAY) < 7);
      return `${n === 1 ? "One of them" : `${n} of them`} under one roof at ${lotWords(c.place, home)}${mourn ? `, in mourning for ${c.named(mourn.id) ?? "one of their own"}` : ""}.`;
    },
    why: (c, d, id) => {
      if (kind === "sickness")
        return `sickness is in ${pos(c, id)} household: ${d.now(c, d).toLowerCase().replace(/\.$/, "")}`;
      const last = d.beats.at(-1)!;
      return `${pos(c, id)} household ${FAMILY_SHORT[last.what] ?? (hapIsDeath(last.what) ? "lost one of its own" : "had news")} ${whenIn(c.place, last.t)}`;
    },
  };
}

function troubleDraft(id: number): Draft {
  return {
    kind: "trouble",
    key: `trouble:${id}`,
    ids: [id],
    beats: [],
    base: 0,
    title: (c) => `${oneOf(c, id).name} in trouble`,
    now: (c, d) => {
      const i = placeIndexOf(c.place, id),
        last = d.beats.at(-1)!;
      if (i < 0)
        return last.what === HAP.executed
          ? "Put to death by the town's justice."
          : "Gone from the town.";
      if (last.what === HAP.freed) return "Free again, their term served.";
      return `Their mood is ${signed(c.place.people.mood[i]!)} now.`;
    },
    why: (c, d) => {
      const last = d.beats.at(-1)!;
      return `${sub(c, id)} ${TROUBLE_SHORT[last.what] ?? "was in trouble"} ${whenIn(c.place, last.t)}`;
    },
  };
}

function workDraft(id: number): Draft {
  return {
    kind: "work",
    key: `work:${id}`,
    ids: [id],
    beats: [],
    base: 0,
    title: (c) => `${oneOf(c, id).name}'s work`,
    now: (c, d) =>
      d.lot !== undefined && d.lot >= 0
        ? `What they made is kept at ${lotWords(c.place, d.lot)}.`
        : "Their work goes on.",
    why: (c, d) => {
      const last =
        [...d.beats].reverse().find((b) => b.what === HAP.madeWork || b.what === HAP.inspired) ??
        d.beats.at(-1)!;
      return last.what === HAP.inspired
        ? `${sub(c, id)} was seized by a strange mood ${whenIn(c.place, last.t)}`
        : `${sub(c, id)} made a work ${whenIn(c.place, last.t)}`;
    },
  };
}

function rivalDraft(a: number, b: number, lot: number): Draft {
  return {
    kind: "work",
    key: `rivals:${pairKey(a, b)}`,
    ids: [a, b],
    beats: [],
    base: 0,
    lot,
    title: (c, d) => `${oneOf(c, d.ids[0]!).name} and ${oneOf(c, d.ids[1]!).name}: rivals at work`,
    now: (c, d) => {
      const [a, b] = d.ids as [number, number],
        ab = thinks(c.place, a, b),
        ba = thinks(c.place, b, a);
      if (ab === null || ba === null) return "It ended with one of them gone from the town.";
      return `Both work at ${lotWords(c.place, lot)}: ${oneOf(c, a).name} thinks ${signed(ab)} of ${oneOf(c, b).name}, and ${oneOf(c, b).name} ${signed(ba)} of ${oneOf(c, a).name}.`;
    },
    why: (c, d, id) =>
      `${pos(c, id)} rivalry with ${oneOf(c, otherOf(d, id)).name} at ${lotWords(c.place, lot)}`,
  };
}

/** How telling a thread is: its beats, each as seldom as its kind comes, the nearer the more; and what else it holds. */
function weighed(c: Ctx, d: Draft): number {
  let w = d.base;
  for (const b of d.beats) {
    const age = Math.max(0, c.today - Math.floor(b.t / DAY));
    w += (b.what < 0 ? c.rare(HAP.quarrel) : c.rare(b.what)) / (1 + age / 2);
  }
  return w;
}

/** The drafts of a town's threads, and of each line of its log, the threads it is a beat of. */
function drafts(c: Ctx): { all: Draft[]; of: Map<number, Draft[]> } {
  const { place } = c,
    p = place.people,
    log = place.log,
    byKey = new Map<string, Draft>(),
    of = new Map<number, Draft[]>();
  const get = (key: string, make: () => Draft): Draft => {
    let d = byKey.get(key);
    if (!d) byKey.set(key, (d = make()));
    return d;
  };
  const beat = (d: Draft, b: Beat): void => {
    d.beats.push(b);
    if (b.k >= 0) {
      const list = of.get(b.k);
      if (list) list.push(d);
      else of.set(b.k, [d]);
    }
  };
  /** The two paired in the log (each's pair), for a child born to them. */
  const pairs = new Map<number, number>();
  for (let k = 0; k < log.length; k++) {
    const x = log[k]!;
    if (ORDERED.has(x.what)) continue;
    // Of two: a feud.
    const judgedOf = x.what === HAP.judged && x.a > 0;
    if (FEUD.has(x.what) && x.a > 0 && x.a !== x.id && (x.what !== HAP.judged || judgedOf)) {
      const b = x.a;
      beat(
        get(`feud:${pairKey(x.id, b)}`, () => feudDraft(Math.min(x.id, b), Math.max(x.id, b))),
        logBeat(c, x, k),
      );
      continue;
    }
    // One in trouble.
    if (TROUBLE.has(x.what)) {
      beat(
        get(`trouble:${x.id}`, () => troubleDraft(x.id)),
        logBeat(c, x, k),
      );
      continue;
    }
    // A pairing, its parting, a child born to it.
    if ((x.what === HAP.paired || x.what === HAP.parted) && x.a > 0) {
      if (x.what === HAP.paired) {
        pairs.set(x.id, x.a);
        pairs.set(x.a, x.id);
      }
      beat(
        get(`love:${pairKey(x.id, x.a)}`, () =>
          loveDraft(Math.min(x.id, x.a), Math.max(x.id, x.a)),
        ),
        logBeat(c, x, k),
      );
    }
    if (x.what === HAP.born && x.a > 0 && pairs.has(x.a)) {
      const ci = placeIndexOf(place, x.id),
        father = ci >= 0 ? p.father[ci]! : 0,
        mate = pairs.get(x.a)!;
      if (!father || father === mate) {
        const d = byKey.get(`love:${pairKey(x.a, mate)}`);
        if (d) beat(d, logBeat(c, x, k));
      }
    }
    // A household's run of days, and a sickness through it.
    const house = houseOf(place, x);
    if (house >= 0 && SICKNESS.has(x.what))
      beat(
        get(`sickness:${house}`, () => householdDraft("sickness", house)),
        logBeat(c, x, k),
      );
    if (house >= 0 && FAMILY.has(x.what))
      beat(
        get(`family:${house}`, () => householdDraft("family", house)),
        logBeat(c, x, k),
      );
    // One's work.
    if (WORK.has(x.what)) {
      const d = get(`work:${x.id}`, () => workDraft(x.id));
      if (x.what === HAP.madeWork || x.what === HAP.inspired) d.lot = x.a;
      beat(d, logBeat(c, x, k));
    }
  }
  // What one followed in full keeps of words with another: a beat of a feud between them, on its day.
  const today = c.today;
  for (const [id, deep] of place.deep ?? []) {
    const i = placeIndexOf(place, id);
    if (i < 0) continue;
    const whom = new Set<number>();
    for (let k = 0; k < OPINIONS; k++)
      if (deep.ops[k * 3] && deep.ops[k * 3 + 1]) whom.add(deep.ops[k * 3]!);
    for (const other of whom) {
      const j = placeIndexOf(place, other);
      if (j < 0) continue;
      for (const r of placeOpinion(place, i, j).reasons) {
        if (r.kind !== REASON.words) continue;
        const t = (today - r.days) * DAY,
          d = get(`feud:${pairKey(id, other)}`, () =>
            feudDraft(Math.min(id, other), Math.max(id, other)),
          );
        // (Both keep the words of one quarrel: told once a day.)
        if (d.beats.some((b) => b.what < 0 && Math.floor(b.t / DAY) === today - r.days)) continue;
        beat(d, {
          t,
          what: -1,
          words: `${c.who(i).name} had words with ${c.who(j).name}`,
          id,
          k: -1,
        });
      }
    }
  }
  // Two at one workplace who think little of each other: rivals, with what of their work and between them is told.
  const seen = new Set<string>();
  for (let i = 0; i < p.n; i++) {
    if (!p.work[i]) continue;
    for (const t of placeTies(place, i)) {
      if (t.how !== "work" || t.opinion > RIVALS_AT) continue;
      const a = p.id[i]!,
        b = p.id[t.j]!,
        key = pairKey(a, b);
      if (seen.has(key)) continue;
      seen.add(key);
      const back = placeOpinion(place, t.j, i).total,
        worst = Math.min(t.opinion, back),
        d = rivalDraft(Math.min(a, b), Math.max(a, b), p.work[i]!),
        mine = (x: Beat) => x.id === a || x.id === b;
      for (const w of [byKey.get(`work:${a}`), byKey.get(`work:${b}`), byKey.get(`feud:${key}`)])
        for (const x of w?.beats ?? []) if (mine(x)) d.beats.push(x);
      if (!d.beats.length && worst > RIVALS_BARE) continue;
      d.beats.sort((x, y) => x.t - y.t);
      // (The worse they think of each other, the more telling; less so with nothing yet told between them, so a story
      // the log tells comes before two at the fields who only dislike each other.)
      d.base = -worst / (d.beats.length ? 200 : 400);
      byKey.set(d.key, d);
    }
  }
  // Two promised to each other, not yet paired: a courtship, to its day.
  for (let i = 0; i < p.n; i++) {
    const m = placeMate(place, i);
    if (!m?.promised || !m.id || p.id[i]! > m.id) continue;
    const d = get(`love:${pairKey(p.id[i]!, m.id)}`, () =>
      loveDraft(Math.min(p.id[i]!, m.id), Math.max(p.id[i]!, m.id)),
    );
    const due = promisedOn(place, p.id[i]!, m.id);
    // (The nearer its day, the more telling: a pairing to come within the week.)
    d.base = Math.max(
      d.base,
      due === null ? 0.3 : 0.3 + 0.5 / (1 + Math.max(0, due - place.t) / (7 * DAY)),
    );
  }
  // Which are stories: a feud of more than a word, or of words between two who cannot abide each other; a household's
  // run of more than one thing; anything else told once.
  const all: Draft[] = [];
  for (const d of byKey.values()) {
    if (d.kind === "feud") {
      const serious = d.beats.some(
        (b) =>
          b.what === HAP.brawl ||
          b.what === HAP.stole ||
          b.what === HAP.caught ||
          b.what === HAP.judged ||
          b.what === HAP.killed,
      );
      if (!serious && d.beats.length < 2) {
        const [a, b] = d.ids as [number, number],
          ab = thinks(place, a, b),
          ba = thinks(place, b, a);
        if (ab === null || ba === null || ab > FEUD_AT || ba > FEUD_AT) continue;
      }
    }
    if (d.kind === "family" && d.beats.length < 2) continue;
    if (d.kind === "sickness" && !d.beats.some((b) => b.what === HAP.sick)) continue;
    if (
      d.key.startsWith("work:") &&
      !d.beats.some((b) => b.what === HAP.madeWork || b.what === HAP.inspired)
    )
      continue;
    d.beats.sort((x, y) => x.t - y.t);
    // (Those it is of: of two, the two; of a household, those its beats are of, the latest first.)
    if (!d.ids.length) {
      const ids: number[] = [];
      for (let k = d.beats.length - 1; k >= 0; k--) {
        const id = d.beats[k]!.id;
        if (id > 0 && !ids.includes(id)) ids.push(id);
      }
      d.ids = ids;
    }
    all.push(d);
  }
  // (A line of the log told as a beat of those threads only that are stories.)
  const kept = new Set(all);
  for (const [k, list] of of) {
    const left = list.filter((d) => kept.has(d));
    if (left.length) of.set(k, left);
    else of.delete(k);
  }
  return { all, of };
}

/** A draft told as a thread. */
function told(c: Ctx, d: Draft): PlaceThread {
  const who = d.ids.map((id) => oneOf(c, id)).sort((a, b) => Number(b.living) - Number(a.living)),
    subject = followedIn(c, d),
    beats: PlaceBeat[] = d.beats.slice(-BEATS_SHOWN).map((b) => ({
      t: b.t,
      when: whenWords(c.place, b.t),
      words: b.words,
    })),
    h =
      d.kind === "family" || d.kind === "sickness"
        ? c.place.houses.key.indexOf(Number(d.key.split(":")[1]))
        : -1;
  return {
    key: d.key,
    kind: d.kind,
    icon: THREAD_ICON[d.kind],
    title: d.title(c, d),
    who: who.slice(0, 4),
    beats,
    now: d.now(c, d),
    weight: Math.round(weighed(c, d) * 1000) / 1000,
    last: d.beats.at(-1)?.t ?? c.place.t,
    go:
      subject !== null
        ? { id: subject, lot: null }
        : h >= 0
          ? { id: null, lot: c.place.houses.home[h] ?? AT.square }
          : d.lot !== undefined && d.lot >= 0
            ? { id: null, lot: d.lot }
            : null,
  };
}
/** Whom of a thread the eye goes with: the one its latest beat is of, where they live; else the first of it living. */
function followedIn(c: Ctx, d: Draft): number | null {
  for (let k = d.beats.length - 1; k >= 0; k--) {
    const id = d.beats[k]!.id;
    if (d.ids.includes(id) && placeIndexOf(c.place, id) >= 0) return id;
  }
  for (const id of d.ids) if (placeIndexOf(c.place, id) >= 0) return id;
  return null;
}

/** The threads read for a place last, kept while nothing of what they are read off has moved (an hour of its clock). */
const READ = new WeakMap<Place, { key: string; c: Ctx; all: Draft[]; of: Map<number, Draft[]> }>();
function readOf(world: World, place: Place): { c: Ctx; all: Draft[]; of: Map<number, Draft[]> } {
  const key = `${place.log.length}|${place.log.at(-1)?.t ?? 0}|${Math.floor(place.t / HOUR)}|${place.due.length}|${place.people.n}`,
    was = READ.get(place);
  if (was && was.key === key && was.c.world === world) return was;
  const c = ctxOf(world, place),
    r = { key, c, ...drafts(c) };
  READ.set(place, r);
  return r;
}

/** A town's threads (U8), the most telling first: read off its log and ties as they stand, nothing of it changed. */
export function placeThreads(world: World, place: Place, most = THREADS_SHOWN): PlaceThread[] {
  const { c, all } = readOf(world, place);
  return all
    .map((d) => ({ d, w: weighed(c, d) }))
    .sort(
      (a, b) =>
        b.w - a.w ||
        (b.d.beats.at(-1)?.t ?? 0) - (a.d.beats.at(-1)?.t ?? 0) ||
        (a.d.key < b.d.key ? -1 : 1),
    )
    .slice(0, most)
    .map(({ d }) => told(c, d));
}

/**
 * Whom the eye may follow next for a kind of story (U8): of the threads of that kind, the most telling first, the one
 * each is of now, and why in words. Each once; those living only.
 */
export function placeFollow(world: World, place: Place, kind: PlaceFollowKind): PlaceFollowed[] {
  const { c, all } = readOf(world, place),
    kinds = KINDS_OF[kind],
    out: PlaceFollowed[] = [];
  const ranked = all
    .filter((d) => kinds.includes(d.kind))
    .map((d) => ({ d, w: weighed(c, d) }))
    .sort(
      (a, b) =>
        b.w - a.w ||
        (b.d.beats.at(-1)?.t ?? 0) - (a.d.beats.at(-1)?.t ?? 0) ||
        (a.d.key < b.d.key ? -1 : 1),
    );
  for (const { d } of ranked) {
    if (out.length >= FOLLOW_MOST) break;
    const id = followedIn(c, d);
    if (id === null || out.some((o) => o.id === id)) continue;
    const one = oneOf(c, id);
    out.push({
      id,
      name: one.name,
      ref: one.ref,
      why: d.why(c, d, id),
      thread: d.title(c, d),
      kind: d.kind,
    });
  }
  return out;
}

/** The name of the town a place is of. */
const townName = (world: World, place: Place): string =>
  populationContext(world).settlements.get(place.town)?.name ?? "the town";

/**
 * A day of a town told (U8): of what befell its people that day, each one's seldomest, the rarest first; three of them
 * whatever they are, a fourth and a fifth where they are as seldom as CHRONICLE_RARE. `day`: the day (of its clock), the
 * one before today unless asked. Each with the thread it is a beat of, its page and where the eye goes.
 */
export function placeChronicle(world: World, place: Place, day?: number): PlaceChronicle {
  const { c, of } = readOf(world, place),
    today = c.today,
    d = day ?? today - 1,
    log = place.log,
    best = new Map<string, { k: number; rare: number }>();
  for (let k = log.length - 1; k >= 0; k--) {
    const x = log[k]!,
      at = Math.floor(x.t / DAY);
    if (at > d) continue;
    if (at < d) break;
    if (ORDERED.has(x.what)) continue;
    // (One line a person, their seldomest of the day; those who came to the gate a line a party.)
    const who = x.what === HAP.gate || !x.id ? `g${k}` : `p${x.id}`,
      rare = c.rare(x.what),
      was = best.get(who);
    if (!was || rare > was.rare) best.set(who, { k, rare });
  }
  const ranked = [...best.values()].sort((a, b) => b.rare - a.rare || b.k - a.k),
    picked = ranked.filter(
      (b, n) => n < CHRONICLE_LEAST || (n < CHRONICLE_MOST && b.rare >= CHRONICLE_RARE),
    );
  const beats: PlaceTold[] = picked.map(({ k, rare }) => {
    const x = log[k]!,
      i = placeIndexOf(place, x.id),
      house = houseOf(place, x),
      h = house >= 0 ? place.houses.key.indexOf(house) : -1,
      named = i >= 0 || (x.id > 0 && c.named(x.id) !== null && x.what !== HAP.gate),
      thread = of.get(k)?.find((t) => t.kind !== "family" || of.get(k)!.length === 1);
    return {
      t: x.t,
      icon: iconOf(x.what),
      words: `${logBeat(c, x, k).words}.`,
      // (Blows, to their own page, U13: who saw them and what they cost. A killing, to its own, U14.)
      ref:
        x.what === HAP.brawl
          ? placeFightRef(place.town, x.t, x.id, x.a)
          : x.what === HAP.killed && place.kills?.seen.some((q) => q.b === x.id)
            ? killedRef(place, x.id)
            : (x.what === HAP.raid || x.what === HAP.fray) && townsRef(place, x)
              ? townsRef(place, x)!
              : i >= 0
                ? c.who(i).ref
                : named
                  ? placePersonRef(place.town, x.id)
                  : hapRef(place, x),
      go:
        i >= 0
          ? { id: x.id, lot: null }
          : h >= 0
            ? { id: null, lot: place.houses.home[h] ?? AT.square }
            : null,
      rare: Math.round(rare * 1000) / 1000,
      thread: thread ? thread.title(c, thread) : null,
    };
  });
  const name = townName(world, place),
    first = log.length ? Math.floor(log[0]!.t / DAY) : today - 1,
    said = d >= today ? "Today so far" : d === today - 1 ? "Yesterday" : cap(placeDay(d * DAY));
  return {
    day: d,
    title: `${said} in ${name}`,
    when: placeDay(d * DAY),
    beats,
    quiet: beats.length
      ? null
      : d >= today
        ? "Nothing out of the way has befallen anyone yet today."
        : "A quiet day: nothing out of the way befell anyone.",
    first,
  };
}

/** The chronicle's page (U8): a day told, the days either side a tap away, and the stories going on now. */
export function placeChroniclePage(
  world: World,
  place: Place,
  day?: number,
): PlaceInspectChronicle {
  const x = placeChronicle(world, place, day),
    today = Math.floor(place.t / DAY);
  return {
    kind: "chronicle",
    ref: placeChronicleRef(place.town, day),
    name: "Chronicle",
    icon: "📜",
    sub: `${x.title}: ${x.when}`,
    day: x.day,
    when: x.when,
    beats: x.beats,
    quiet: x.quiet,
    before: x.day - 1 >= x.first ? placeChronicleRef(place.town, x.day - 1) : null,
    after: x.day + 1 <= today ? placeChronicleRef(place.town, x.day + 1) : null,
    threads: placeThreads(world, place),
  };
}

/**
 * The page's askings of a town's stories (U8), each read when asked: `place.chronicle` a day told (the one before today
 * unless `day` says), `place.follow` whom the eye may follow next for a kind, `place.threads` the stories going on.
 */
export function placeStoryQueries(): Readonly<Record<string, QueryHandler>> {
  return {
    "place.chronicle": (world, args) => {
      const a = args as { ref: string; day?: unknown },
        place = enterPlace(world, a.ref);
      return place
        ? placeChronicle(
            world,
            place,
            typeof a.day === "number" && Number.isInteger(a.day) ? a.day : undefined,
          )
        : null;
    },
    "place.follow": (world, args) => {
      const a = args as { ref: string; kind?: unknown },
        place = enterPlace(world, a.ref);
      return place && (PLACE_FOLLOW as readonly unknown[]).includes(a.kind)
        ? placeFollow(world, place, a.kind as PlaceFollowKind)
        : [];
    },
    "place.threads": (world, args) => {
      const a = args as { ref: string },
        place = enterPlace(world, a.ref);
      return place ? placeThreads(world, place) : [];
    },
  };
}
