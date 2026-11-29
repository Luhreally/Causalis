// Build by hand (town mode, U12; the round's gap audit: "building by hand covers only the civic kinds: no homes on a lot
// you choose, no furniture or decor, no picker for 'raise where'"). Three things, each the town's own and none its world's:
//
//   A home on a lot you pick. A lot of the town's plan that lies open (no home of the town's on it, no building standing
//   or going up over it, its ground not in ash: the fabric's own open runs) can be given a home by your hand: a site of
//   the place's own (host/place.ts PlaceHandWork), worked as a building asked for is when it is taken in hand, by a crew of
//   its willing grown (none too low in mood to heed an order) who bring its timber in from outside the town and build it
//   in at a site's rate. It goes up at the level of the town's homes about it, and takes its level's months of a crew of
//   four. Done, it houses those without a roof first, then the most crowded, as many as its level holds. The world's
//   count of homes and of households is not changed by it: the home is the town's own plan, kept with the place, out of
//   its world's hash; where the town raises a home of its own there later it is the town's, and where one of its buildings
//   comes over it its households are rehomed as any cleared are.
//   Things for a home or a building (FURNISH): a bed, a chair by the hearth, a rug, a hanging, a shrine, a long table. Each
//   takes what the town holds of its stores as it is given (wool, hides, cloth, pottery) and what its land gives outside
//   the town (timber, stone) brought in by its crew, and two hands. Made, each is worth a little to the mood of those whose
//   home it is or who work there, read at their day's turn (host/place.ts moodTerms: COND.homeThings, COND.workThings), and
//   a bed is a bed more under a home's roof (its room). The town's stores are its land's share again at the month's
//   matching (the place never changes its land's totals), so what a thing takes of them is felt within the month.
//   A picker: the lots a raise fits (a home, or a building the town could be asked to raise now, on lots in step with its
//   size as sim/town/asks.ts sitedProblem has it), asked once as it opens; the view lights them, and a tap on one opens that
//   raise there. Every lot not lit says why.
//
// Each order is the town's own, kept in it only (bridge PLACE_KEPT_ORDERS): `place.raise`, `place.furnish` and
// `place.handwork`, asked by the page in place of a command, and written in its ledger as every order is (U9). In a town
// run by its head, a home raised or a thing made by you is yours (its desk gives it back, U7).
import { YEAR, type World } from "../kernel/index.ts";
import { CIVICS, GOODS, HOLDS, HOME_LEVELS, civic } from "../rules/index.ts";
import { CIVIC_LOTS, WORK_SHARE, sitedProblem, townsOf } from "../sim/index.ts";
import {
  placeFurnishRef,
  placeLotRef,
  placePickRef,
  type PlaceInspectFurnish,
  type PlaceInspectLot,
  type PlaceInspectPick,
} from "../bridge/index.ts";
import type { QueryHandler } from "./host.ts";
import { townOffers } from "./inspect/asks.ts";
import {
  ACT,
  BEDS_MOST,
  BOUND_SITE,
  FURNISH,
  FURNISH_HANDS,
  FURNISH_MOST,
  HAND_MOST,
  HOME_HANDS,
  handHomeNeed,
  handThingNeed,
  placeFurnishProblem,
  placeFurnishable,
  placeHandAt,
  placeHandFurnish,
  placeHandHands,
  placeHandHome,
  placeHandLevel,
  placeHandRaise,
  placeHandThings,
  placeHomeProblem,
  placesOf,
  type Place,
} from "./place.ts";
import { lotWords } from "./placeplan.ts";

/** The most lots of a town its picker reads, from its square out: as many as its view draws at the most (est.). */
export const PICK_LOTS = 4096;
/** Ticks of work in a day of one at their work share (a tick is ten minutes). */
const WORK_TICKS_DAY = 144 * WORK_SHARE;
const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;
/** Days a work takes at so many hands working their usual hours (at the least: their loads fetched are besides). */
const daysOf = (need: number, hands: number): number =>
  Math.max(1, Math.ceil(need / 1000 / (Math.max(1, hands) * WORK_TICKS_DAY)));
/** A home of a level, in words: "a house". */
const homeWord = (level: number): string => {
  const w = HOME_LEVELS[level] ?? "home";
  return `${/^[aeiou]/.test(w) ? "an" : "a"} ${w}`;
};
/** What a thing takes of the town's stores, in words ("3 wool"), and of its land ("30 kg of timber"). */
function takesWords(k: number): string {
  const x = FURNISH[k]!,
    parts = x.goods.map(([g, n]) => `${n} ${GOODS[g]!.name}`);
  if (x.kg > 0) parts.push(`${x.kg} kg of ${x.key === "shrine" ? "stone" : "timber"} brought in`);
  return parts.join(", ");
}

/** U12. What a home raised by your hand on a lot would be, said before the key (null: none can be raised there). */
export function homeOffer(
  world: World,
  place: Place,
  lot: number,
): PlaceInspectLot["raiseHere"][number] | null {
  if (placeHomeProblem(world, place, lot)) return null;
  const level = placeHandLevel(world, place, lot);
  return {
    what: "home",
    icon: "🏠",
    name: "A home, by your hand",
    note: `${cap(homeWord(level))} for ${HOLDS[level] ?? 5}, as the homes about it: ${HOME_HANDS} of the town's willing grown build it over about ${daysOf(handHomeNeed(level), HOME_HANDS)} days, and those without a roof move in first`,
    at: lot,
    lots: 1,
    clears: 0,
  };
}

/** U12. What a lot's page tells of its hand: the work going up there by it, and its things (absent: neither). */
export function lotHand(
  world: World,
  place: Place,
  lot: number,
): Pick<PlaceInspectLot, "hand" | "furnish"> {
  const out: { hand?: PlaceInspectLot["hand"]; furnish?: PlaceInspectLot["furnish"] } = {},
    x = placeHandAt(place, lot);
  if (x) {
    const p = place.people;
    let crew = 0,
      busy = 0;
    for (let i = 0; i < p.n; i++)
      if (p.bound[i] === BOUND_SITE && p.work[i] === lot) {
        crew++;
        if (p.act[i] === ACT.build || p.act[i] === ACT.stuff) busy++;
      }
    const share = Math.max(0, Math.min(1, x.ticks / x.need)),
      what = x.what < 0 ? homeWord(x.level) : (FURNISH[x.what]?.name ?? "a thing").toLowerCase();
    out.hand = {
      words:
        x.hands <= 0
          ? `${cap(what)} going up by your hand, ${Math.round(share * 100)} in 100 done: stopped by your order`
          : `${cap(what)} going up by your hand, ${Math.round(share * 100)} in 100 done: a crew of ${x.hands}, ${busy} at it now, about ${daysOf(x.need - x.ticks, x.hands)} days more`,
      share,
      hands: x.hands,
      crew,
      busy,
      stopped: x.hands <= 0,
      home: x.what < 0,
      goOn: x.what < 0 ? HOME_HANDS : FURNISH_HANDS,
    };
  }
  const as = placeFurnishable(world, place, lot);
  if (as) {
    const { made, going } = placeHandThings(place, lot),
      worth = Math.min(
        FURNISH_MOST,
        made.reduce((n, k) => n + (FURNISH[k]?.worth ?? 0), 0),
      );
    out.furnish = {
      words: made.length
        ? `Its things: ${made.map((k) => FURNISH[k]!.name.toLowerCase()).join(", ")}${worth ? ` (+${worth} to the mood of those who ${as === "home" ? "live" : "work"} here)` : ""}${going.length ? `; ${many(going.length, "more")} being made` : ""}`
        : going.length
          ? `${many(going.length, "thing")} being made for it by your hand`
          : `Nothing made for it by your hand yet`,
      ref: placeFurnishRef(place.town, lot),
    };
  }
  return out;
}

/** U12. A home's or a building's things (its page): what is made, what is being made, and what can be made. */
export function placeFurnishPage(world: World, place: Place, lot: number): PlaceInspectFurnish {
  const as = placeFurnishable(world, place, lot),
    { made, going } = placeHandThings(place, lot),
    x = placeHandAt(place, lot),
    worth = Math.min(
      FURNISH_MOST,
      made.reduce((n, k) => n + (FURNISH[k]?.worth ?? 0), 0),
    ),
    beds = made.filter((k) => k === 0).length,
    whose = as === "hall" ? "who work here" : "who live here";
  return {
    kind: "furnish",
    ref: placeFurnishRef(place.town, lot),
    lotRef: placeLotRef(place.town, lot),
    lot,
    name: `${cap(lotWords(place, lot))}: its things`,
    icon: as === "hall" ? "🏢" : "🏠",
    sub: as
      ? `${many(made.length, "thing")} made by your hand${going.length ? `, ${going.length} being made` : ""}`
      : "Nothing stands here to furnish",
    made: made.map((k) => ({
      icon: FURNISH[k]!.icon,
      name: FURNISH[k]!.name,
      words:
        k === 0
          ? "A bed more under its roof: one fewer of them sleeps on the floor"
          : `+${FURNISH[k]!.worth} to the mood of those ${whose}`,
    })),
    going: going.map((k, n) => {
      const first = n === 0 && x?.what === k,
        share = first ? Math.max(0, Math.min(1, x.ticks / x.need)) : 0;
      return {
        icon: FURNISH[k]!.icon,
        name: FURNISH[k]!.name,
        share,
        words: first
          ? x.hands > 0
            ? `${Math.round(share * 100)} in 100 done, a crew of ${x.hands}`
            : `${Math.round(share * 100)} in 100 done: stopped by your order`
          : "Waits its turn: one thing is made at a time here",
      };
    }),
    can: as
      ? FURNISH.map((f, k) => ({ f, k }))
          .filter(({ f }) => (as === "home" ? f.home : f.hall))
          .map(({ f, k }) => {
            const why = placeFurnishProblem(world, place, lot, k);
            return {
              key: f.key,
              icon: f.icon,
              name: f.name,
              words: `${cap(f.words)}${f.worth ? `: +${f.worth} to the mood of those ${whose}` : ""}`,
              takes: `Takes ${takesWords(k)}; ${FURNISH_HANDS} hands, about ${daysOf(handThingNeed(k), FURNISH_HANDS) <= 1 ? "a day" : `${daysOf(handThingNeed(k), FURNISH_HANDS)} days`}`,
              why: why ? cap(why) : null,
            };
          })
      : [],
    worth: as
      ? `${worth ? `Together +${worth}` : "Nothing yet"} to the mood of those ${whose} (at most +${FURNISH_MOST}), read at each one's day's turn${beds ? `; ${many(beds, "bed")} more under its roof` : ""}.`
      : "",
    words: as
      ? `What it takes of the town's stores is taken as you give the order; its timber or stone its crew bring in from outside the town, a load at a time. At the month's turn the stores are its land's share again, as they always are. One thing is made here at a time; one of each, and up to ${BEDS_MOST} beds.`
      : placeHandAt(place, lot)?.what === -1
        ? "The home is still going up: its things can be made once it stands."
        : "Nothing stands here to furnish: a home, or a building of the town's, can be.",
  };
}

/** The households whose homes are on each lot (households, not people), read once for a picker. */
function homesOn(place: Place): Map<number, number> {
  const out = new Map<number, number>(),
    h = place.houses;
  for (let k = 0; k < h.n; k++)
    if (h.members[k]! > 0 && h.home[k]! >= 0) out.set(h.home[k]!, (out.get(h.home[k]!) ?? 0) + 1);
  return out;
}

/** U12. The picker of the lots a raise fits (a home, or a building's kind), read once as it opens. */
export function placePick(world: World, place: Place, what: string): PlaceInspectPick {
  const f = townsOf(world).get(place.town),
    home = what === "home",
    lots = home ? 1 : ((CIVIC_LOTS as Readonly<Record<string, number>>)[what] ?? 0),
    name = home ? "a home" : CIVICS.some((c) => c.kind === what) ? civic(what as never).name : what,
    year = Math.floor(place.t / YEAR),
    whys: string[] = [],
    fits: number[] = [],
    code = (why: string): string => {
      let k = whys.indexOf(why);
      if (k < 0) k = whys.push(why) - 1;
      return String.fromCharCode(97 + Math.min(25, k));
    };
  let none: string | null = null,
    note = "";
  if (!f || !lots) none = "The town has no plan of lots to raise it on.";
  else if (!home) {
    const o = townOffers(world, place.town);
    if (!o) none = "The town cannot be asked anything now.";
    else if (o.shut) none = cap(o.shut);
    else {
      const r = o.raises.find((x) => x.what === what);
      if (!r)
        none = `${cap(name)} cannot be raised now: ${o.no.find((x) => x.name.toLowerCase() === name.toLowerCase())?.why ?? "the town does not lack it, or its land does not know it"}.`;
      else note = r.note;
    }
  }
  let lit = "";
  if (!none && f) {
    const n = Math.min(f.next, PICK_LOTS),
      on = homesOn(place);
    for (let lot = 0; lot < n; lot++) {
      const at = Math.floor(lot / lots) * lots;
      let why: string | null;
      if (home) why = placeHomeProblem(world, place, lot);
      else {
        why = sitedProblem(f, what, at, year);
        // (Not over a home going up by your hand: it would be cleared before it stood.)
        if (!why)
          for (let q = at; q < at + lots && !why; q++)
            if (placeHandAt(place, q)) why = "a home is going up there by your hand";
      }
      lit += why ? code(why) : ".";
      if (!why && lot === at) {
        let clears = 0;
        for (let q = at; q < at + lots; q++) clears += on.get(q) ?? 0;
        fits.push(at, clears);
      }
    }
    if (!fits.length)
      none = home
        ? "No lot of the town lies open now: every one has a home or a building on it, or lies in ash. A home falls empty, or a building falls, and its lot opens."
        : `${cap(name)} fits on no lots of the town now.`;
  }
  const level = home && fits.length ? placeHandLevel(world, place, fits[0]!) : 0,
    count = fits.length / 2;
  return {
    kind: "pick",
    ref: placePickRef(place.town, what),
    name: `Where to raise ${name}`,
    icon: home ? "🏠" : "🏗️",
    sub: none ? "Nowhere now" : `${many(count, "place")} lit on the town`,
    what,
    raise: name,
    lots,
    fits,
    lit,
    whys: whys.map(cap),
    words: home
      ? `Lit: every lot of the town that lies open (no home, no building, no ash on it). A home goes up there at the level of the homes about it (${homeWord(level)} for ${HOLDS[level] ?? 5} by the nearest), built by ${HOME_HANDS} of the town's willing grown who bring its timber in from outside the town, over about ${daysOf(handHomeNeed(level), HOME_HANDS)} days. Those without a roof move in first, then the most crowded.`
      : `Lit: every place ${name} fits, on ${many(lots, "lot")} of one block in step with its size, under no other building: green where it clears no home, amber where it clears homes (said before you raise it). ${note ? `${cap(note)}.` : ""}`,
    none,
  };
}

/**
 * U12. The town's own orders by hand, kept in it only (bridge PLACE_KEPT_ORDERS), asked by its page in place of a command:
 * - `place.raise`: { ref: the town, lot, hands?: 1 … HAND_MOST } a home raised there;
 * - `place.furnish`: { ref, lot, thing: FURNISH's key } a thing made for what stands there;
 * - `place.handwork`: { ref, lot, hands: 0 (stopped) … HAND_MOST } the crew at the work by your hand there.
 * Each answers { ok: true } or { error: why not }. In a town run by its head, a raise or a thing given is yours (U7).
 */
export function placeHandQueries(): Readonly<Record<string, QueryHandler>> {
  const placeOf = (world: World, args: unknown) => {
    const a = args as { ref?: unknown; lot?: unknown } | null,
      place = typeof a?.ref === "string" ? placesOf(world)?.get(a.ref) : undefined;
    if (!place) return { error: "no town is kept" };
    if (typeof a?.lot !== "number" || !Number.isInteger(a.lot))
      return { error: "lot must be one of its lots" };
    return { place, lot: a.lot };
  };
  const answer = (why: string | null, place: Place, lot: number) => {
    if (why) return { error: why };
    // (Yours, in a town its head runs: its desk lists it, with Give back.)
    const s = place.steward,
      key = `hand:${lot}`;
    if (place.mode === 2 && s && !s.let.includes(key)) s.let.push(key);
    return { ok: true as const };
  };
  return {
    "place.raise": (world, args) => {
      const at = placeOf(world, args);
      if ("error" in at) return at;
      const hands = (args as { hands?: unknown }).hands;
      return answer(
        placeHandRaise(
          world,
          at.place,
          at.lot,
          typeof hands === "number" ? Math.max(1, Math.min(HAND_MOST, hands)) : HOME_HANDS,
        ),
        at.place,
        at.lot,
      );
    },
    "place.furnish": (world, args) => {
      const at = placeOf(world, args);
      if ("error" in at) return at;
      const k = FURNISH.findIndex((x) => x.key === (args as { thing?: unknown }).thing);
      if (k < 0) return { error: "not a thing the town can make by hand" };
      return answer(placeHandFurnish(world, at.place, at.lot, k), at.place, at.lot);
    },
    "place.handwork": (world, args) => {
      const at = placeOf(world, args);
      if ("error" in at) return at;
      const hands = (args as { hands?: unknown }).hands;
      if (typeof hands !== "number" || !Number.isInteger(hands) || hands < 0 || hands > HAND_MOST)
        return { error: `hands must be 0 to ${HAND_MOST}` };
      const why = placeHandHands(world, at.place, at.lot, hands);
      return why ? { error: why } : { ok: true };
    },
  };
}

/** U12. A home raised by hand standing on a lot, in words, for what reads it (the ledger, the desk; null: none). */
export function handHomeWords(place: Place, lot: number): string | null {
  const level = placeHandHome(place, lot);
  return level < 0 ? null : `${homeWord(level)} on lot ${lot}, raised by your hand`;
}
