// A town run by its own head (town mode; asked 2026-11-25: "an auto management ... mode"). Its head is one of its own
// people: a key figure of its realm who lives in it where there is one (its ruler, an heir, a keeper: host/leaders.ts),
// else the eldest of those who lead in it, else its eldest grown. Each hour of its clock the head looks the town over by
// the very readings its sheets show and decides on orders: the same commands a player gives (sim/town/managed.ts),
// handed to the page to give by the path its own orders take (app/townplace.ts), so they reach the world by the one
// ruled way and nothing is counted twice. Each follows from a force that can be stated, and is told in the town's log
// under the head's name with that force and its number.
//
// What moves the head, and by what measure (nothing here is a table of the head's own):
//   What threatens. A town may be held to an answer its world's peoples come to by loss (rules/lessons.ts: a fire
//     watch, the sick kept apart, grain put by). Its land keeps what each cause has cost it, faded with the years
//     (sim/lore), and the world's own rule says how readily a people so pressed takes an answer up, against what the
//     answer asks of them (takeUpChance). The head takes it up as their land's people would, by that rule: the press
//     weighed by their own temper (host/place.ts placeTemper: one who bears hardship boldly is pressed less by fire and
//     sickness; one who sets store by plenty, more by hunger), against a draw that is the head's own for that answer,
//     the same on every day. So the order is kept while the loss is fresh enough to press this head, and let go when
//     it has faded.
//   A siege. While one lies about the town no one goes out to its fields (host/place.ts), so standing to arms takes no
//     hand from them: the head calls the town to arms for as long as the siege lies, and stands it down when it lifts.
//   The gate under a siege. For the same reason whoever is let in to live in the town while a siege lies eats from
//     stores no hand can fill: the head shuts its gate to newcomers (place.gate, as the gate's page gives it) for as long
//     as the siege lies, and opens it when it lifts. No other force a town knows of speaks for a shut gate (one turned
//     away goes on to another of its land's towns, and the town grows only by its own births), so it is never shut else.
//   Those without a roof. Where a household lives in the square and no building is opened to them, the head opens the
//     one the fewest work at. And where a home can be raised for them (its world says the town has not homes enough
//     for its people: sim/town/asks.ts firstProblem), the head asks the town to put its homes first, by the asking its
//     world knows (town.ask, as the god game's ask sheet gives it), when the town is fed as a site is taken in hand
//     (below): homes put first take hands from its fields for six years.
//   What is going up. A crew at a site all its working day raises it sooner than the town's month does (the month
//     counts a third of its people's time as work: WORK_SHARE), and eats half again as much. So the head takes a site in
//     hand while its land's food meets all its needs and no one in the town has gone a day in want, and gives it back
//     when its land runs short. The crew is of the hands the town's own answer to the asking spares (siteMostHands),
//     all of them under a head who sets no store by plenty, down to half under one who does, never fewer than its
//     month puts to it.
//   What it lacks. While its land is fed and no one is in want, as for a site, the head asks the town to raise the
//     first of what it lacks: the Build sheet's own list, the likeliest wanted first (host/inspect/asks.ts townOffers),
//     by the asking its Raise key gives. One asking at a time, and seldom: by the world's own rule a town asked within
//     twelve years takes the next asking less gladly, each one counted (sim/town/asks.ts answerOf), so the head asks
//     only of a town not asked within them and with nothing it was asked for still going up; homes put first for those
//     without a roof come before any building. An asking is weighed at the day's turn (and when the head is given the
//     town), not each hour: what a town lacks is read off its year, not its hour.
//   Work by your hand (U12: a home raised on a lot you picked, a thing made for a building). The head raises nothing by
//     hand of their own: no force a town knows of picks a lot, and the town's asking (above) is how its homes are put
//     first. What you gave by hand while the town was yours is the head's to see to once they run it, as a site in hand
//     is: its crew kept at it while its land is fed and no one is in want, stopped while its land runs short (the crew eats
//     half again as much). One you give while they run it is yours: their desk lists it, and Give back hands it to them.
//   Idle hands. Whoever stands at their work with nothing to work is told what to turn to when that happens: their own
//     trade still first, so no one changes trade and its land is told nothing; then the two other trades a year of which
//     is worth most in their land now (its wages, as the world reckons them); and building, where a site is in hand.
// The head holds no food back and forbids no good. In a place a mouth eats what its land's reckoning counts it to eat,
// no more in plenty, so food held back only moves a hunger earlier; and what the market will not let go, its own
// makers at home cannot have either. No force a town knows of speaks for either order, so none is given.
//
// The player may overrule any of it. The head remembers what it ordered (`did`); where the town's orders no longer say
// what the head set once it was given, someone else has spoken, and the head leaves that matter alone from then on
// (`let`) for as long as it stewards, and says so. (Of an asking, what stands is the town's last asking of its kind, a
// building or what it puts first: another asked after it is another's word.) A matter is given back to the head one at
// a time from its desk (host/placedesk.ts, stewardGiveBack): the head takes it as it stands, says so, and decides it
// again from its next look. Choosing the steward anew gives everything back to it.
//
// What the head would decide at its next look, things staying as they are, is read by the very same weighing on a copy
// of its memory (stewardWould): its desk says it, and nothing is decided, told or handed over by asking.
//
// Its memory is kept with the place (host/place.ts Place.steward), in the save and out of the world's hash; its one draw
// is keyed on the place's own stream. Nothing of it runs in a town run by hand or watched.
import { DAY, HOUR, YEAR, type World } from "../kernel/index.ts";
import { CIVICS, LESSON_RESPONSE, OCC, takeUpChance } from "../rules/index.ts";
import {
  MANAGED_TRADES,
  PRIO_FIRE_OWN,
  PRIO_KINDS,
  asksOf,
  lessonsOf,
  lifeOf,
  populationContext,
  pressIn,
} from "../sim/index.ts";
import type { StewardOrder } from "../bridge/index.ts";
import {
  ACT,
  HAP,
  PLACE_HOOKS,
  WHY,
  leans,
  ordersOf,
  placeNote,
  placePrio,
  placeSites,
  placeTemper,
  placeHandAt,
  HOME_HANDS,
  FURNISH_HANDS,
  stewardDraw,
  type Place,
  type PlaceHap,
  type PlaceSiteRead,
  type Steward,
} from "./place.ts";
import { lotWords, placeWho, siteOf } from "./placeplan.ts";
import { townOffers } from "./inspect/asks.ts";

/** What the head decides on: said in its log's line by its number. */
export const DECIDED = {
  keep: 1,
  letGo: 2,
  arms: 3,
  standDown: 4,
  shelter: 5,
  site: 6,
  giveBack: 7,
  idle: 8,
  yielded: 9,
  taken: 10,
  shut: 11,
  open: 12,
  homes: 13,
  raise: 14,
  handed: 15,
  /** U12: work by your hand put to again, or stopped. */
  handGo: 16,
  handStop: 17,
} as const;
/** The answers a head can hold its town to, with the cause each answers and what the order is called. */
export const ANSWERS = [
  { what: "firebreaks", cause: "fire", name: "a fire watch", of: "fire" },
  { what: "quarantine", cause: "sickness", name: "the sick kept apart", of: "sickness" },
  { what: "granaries", cause: "famine", name: "grain put by", of: "hunger" },
] as const;
/** A day or more in want (ticks of lack, host/place.ts: a tick is ten minutes). */
export const IN_WANT = DAY / 600;
/** An order handed over and not yet standing in the town's orders a day after: given up, and decided afresh. */
const GIVEN_UP = DAY;
/** The years within which an asking makes a town take the next less gladly (sim/town/asks.ts answerOf: "asked"). */
export const ASKED_YEARS = 12;
/** What a town can be asked to raise, by its number in a line of the head's log: its walls, then each of its buildings. */
const RAISES: readonly string[] = ["walls", ...CIVICS.map((c) => c.kind)];
/** What a thing to raise is called in the head's line. */
export const raiseWords = (what: string | undefined): string =>
  what === "walls" ? "its walls" : (CIVICS.find((c) => c.kind === what)?.name ?? "a building");
/**
 * The matters the head speaks of, said in a few words, for the line that says it leaves one to the player or takes it up
 * again (by its number among them: so the newer last, and none of the older moved).
 */
export const MATTER_WORDS: Record<string, string> = {
  respond: "what the town is held to",
  shelter: "the building opened to the homeless",
  site: "a site",
  prio: "one of the town's work",
  gate: "the gate",
  homes: "homes put first for those without a roof",
  raise: "what the town is asked to raise",
  hand: "a work by your hand",
  // (U16: who keeps to an area.)
  area: "who keeps to an area",
};

/**
 * The town's head: one of its realm's key figures living in it; else the eldest who leads in it; else its eldest grown.
 * Its rank says which (2, 1, 0): its desk says why them by it.
 */
export function stewardHead(
  world: World,
  place: Place,
): { i: number; id: number; name: string; ref: string; rank: number } | null {
  const p = place.people,
    grown = lifeOf(world).adulthood;
  let best = -1,
    rank = -1;
  for (let i = 0; i < p.n; i++) {
    const occ = p.sexOcc[i]! & 15;
    if (occ === OCC.dependent || (place.t / DAY - p.born[i]!) / 365 < grown) continue;
    const r = place.figId.includes(p.id[i]!) ? 2 : occ === OCC.leader ? 1 : 0;
    if (
      best < 0 ||
      r > rank ||
      (r === rank &&
        (p.born[i]! < p.born[best]! || (p.born[i] === p.born[best] && p.id[i]! < p.id[best]!)))
    ) {
      best = i;
      rank = r;
    }
  }
  return best < 0 ? null : { i: best, id: p.id[best]!, rank, ...placeWho(world, place)(best) };
}

/** A head's temper in two words, as far as it bears on what they order. */
export function temperWords(place: Place, i: number): string {
  const t = placeTemper(place, i);
  return `${t.bold >= 0.5 ? "bold" : "cautious"}, ${t.thrifty >= 0.5 ? "thrifty" : "open-handed"}`;
}

/** How hard what a cause has cost the town's land presses its head (0 … 1): the land's own memory, weighed by their temper. */
export function stewardPress(world: World, place: Place, head: number, cause: string): number {
  const land = populationContext(world).provinces.get(place.cell)?.ref,
    press = land ? pressIn(lessonsOf(world)?.get(land), cause, Math.floor(place.t / YEAR)) : 0,
    t = placeTemper(place, head);
  return Math.min(1, press * leans(cause === "famine" ? t.thrifty : 1 - t.bold));
}

/**
 * The head given the town (`on`), its memory begun afresh; or the town taken from them, their memory let go with what
 * they had yet to give (the orders they gave stand, as a player's do, until another is given).
 */
export function stewardTaken(world: World, place: Place, on: boolean): void {
  if (!on) {
    place.steward = undefined;
    return;
  }
  place.steward = { n: 0, did: {}, let: [], orders: [] };
  const head = stewardHead(world, place);
  if (head) placeNote(place, HAP.steward, head.id, DECIDED.taken);
  stewardLooks(world, place, true);
}

/**
 * What a matter of the head's stands at now, as the head would set it: what the town's orders say of it, and of an
 * asking the town's last of its kind (its what and its number among the town's askings; "" none).
 */
function standing(
  world: World,
  place: Place,
  sites: readonly PlaceSiteRead[],
): (key: string) => string {
  const orders = ordersOf(world, place.town);
  return (key) => {
    const [kind, of] = key.split(":");
    if (kind === "respond") return orders?.held.includes(of as never) ? "1" : "0";
    if (kind === "shelter") return String(orders?.shelter ?? -1);
    if (kind === "site") {
      const x = sites.find((q) => q.n === Number(of));
      return x?.inHand ? String(x.hands) : "0";
    }
    if (kind === "prio") return (placePrio(world, place, Number(of)) ?? []).join("");
    if (kind === "gate") return orders?.gate === 0 ? "1" : "0";
    // (Work by your hand at a lot, U12: the hands at it.)
    if (kind === "hand") return String(placeHandAt(place, Number(of))?.hands ?? 0);
    if (kind === "homes" || kind === "raise") {
      const list = asksOf(world).ofTown(place.town),
        want = kind === "homes" ? "first" : "raise";
      for (let k = list.length - 1; k >= 0; k--)
        if (list[k]!.kind === want) return `${list[k]!.what}:${list[k]!.n}`;
      return "";
    }
    return "";
  };
}

/** What the head reads as it looks the town over: each force with its number (its desk shows them, host/placedesk.ts). */
export type StewardReading = {
  /** Each answer: how hard its cause presses the head, the chance they take it up by, their own draw; and how it stands. */
  readonly answers: readonly {
    readonly what: string;
    readonly name: string;
    readonly of: string;
    readonly press: number;
    readonly chance: number;
    readonly draw: number;
    readonly keeps: boolean;
    readonly on: boolean;
  }[];
  readonly sieged: boolean;
  readonly gateShut: boolean;
  /** Those without a roof, and their households; the building opened to them by order (-1: none). */
  readonly roofless: number;
  readonly rooflessHouses: number;
  readonly shelter: number;
  /** Its land's food against its needs (thousandths), and how many have gone a day or more in want. */
  readonly fedNow: number;
  readonly inWant: number;
  readonly idle: number;
  /** Sites going up, and of them in hand. */
  readonly sites: number;
  readonly inHand: number;
  /** When the town was last asked anything (its clock; null: never), and whether anything it was asked for is going up. */
  readonly askedAt: number | null;
  readonly going: boolean;
  /** Whether an asking is weighed at this look (the day's turn, or the town just given the head). */
  readonly asking: boolean;
};

/**
 * The head's weighing of the town at `now`, on the memory given (`s`): what it decides goes into that memory, and each
 * line it would tell is said by `say`. The place itself and the world are only read. Its readings are returned.
 */
function weigh(
  world: World,
  place: Place,
  s: Steward,
  head: NonNullable<ReturnType<typeof stewardHead>>,
  now: number,
  asking: boolean,
  say: (what: number, a: number, b: number) => void,
): StewardReading {
  const p = place.people,
    orders = ordersOf(world, place.town),
    sites = placeSites(world, place),
    stands = standing(world, place, sites);
  /** Whether a matter is still there to speak of (a site going up, one of its people living). */
  const there = (key: string): boolean => {
    const [kind, of] = key.split(":");
    if (kind === "site") return sites.some((q) => q.n === Number(of));
    if (kind === "prio") return (living ??= new Set(p.id.subarray(0, p.n))).has(Number(of));
    if (kind === "hand") return !!placeHandAt(place, Number(of));
    return true;
  };
  let living: Set<number> | null = null;
  // (A work by your hand that is done, U12: nothing of it is left to take over or give back.)
  if (s.let.some((k) => k.startsWith("hand:")))
    s.let = s.let.filter((k) => !k.startsWith("hand:") || there(k));
  // What was handed over and stands now is given; what has waited a day is given up (it could not be taken).
  s.orders = s.orders.filter((o) => {
    if (stands(o.key) === s.did[o.key]) return false;
    if (now - o.t < GIVEN_UP) return true;
    delete s.did[o.key];
    return false;
  });
  const waiting = new Set(s.orders.map((o) => o.key));
  // What no longer stands as the head set it, once given, has been spoken for by another: left alone from now on.
  for (const key of Object.keys(s.did)) {
    if (waiting.has(key)) continue;
    if (!there(key)) delete s.did[key];
    else if (stands(key) !== s.did[key]) {
      delete s.did[key];
      if (!s.let.includes(key)) {
        s.let.push(key);
        say(DECIDED.yielded, Object.keys(MATTER_WORDS).indexOf(key.split(":")[0]!), 0);
      }
    }
  }
  const free = (key: string) => !s.let.includes(key) && !waiting.has(key),
    give = (key: string, type: string, args: Record<string, unknown>, set: string, why: string) => {
      s.orders.push({ n: ++s.n, t: now, type, args, key, why });
      s.did[key] = set;
    },
    temper = placeTemper(place, head.i);

  // What threatens: an answer kept while what its cause has cost the land presses this head past their own draw.
  const answers: StewardReading["answers"][number][] = [];
  ANSWERS.forEach((x, k) => {
    const key = `respond:${x.what}`,
      r = LESSON_RESPONSE.get(x.what);
    if (!r) return;
    const press = stewardPress(world, place, head.i, x.cause),
      chance = takeUpChance(press, r.asks),
      draw = stewardDraw(world, place, head.id, k),
      keeps = chance > draw,
      on = stands(key) === "1";
    answers.push({ what: x.what, name: x.name, of: x.of, press, chance, draw, keeps, on });
    if (!free(key)) return;
    if (keeps && !on) {
      say(DECIDED.keep, k, Math.round(press * 100));
      give(key, "place.respond", { what: x.what, on: true }, "1", `${x.of} presses its head`);
    } else if (!keeps && on && s.did[key] === "1") {
      say(DECIDED.letGo, k, Math.round(press * 100));
      give(key, "place.respond", { what: x.what, on: false }, "0", `${x.of} presses no longer`);
    }
  });
  // A siege: to arms while it lies, no hand being taken from fields no one can go out to; and the gate shut to newcomers,
  // whom no hand can feed from them.
  const sieged = !!place.matched.sieged,
    gateShut = stands("gate") === "1";
  if (free("respond:muster")) {
    const on = stands("respond:muster") === "1";
    if (sieged && !on) {
      say(DECIDED.arms, 0, 0);
      give("respond:muster", "place.respond", { what: "muster", on: true }, "1", "a siege");
    } else if (!sieged && on && s.did["respond:muster"] === "1") {
      say(DECIDED.standDown, 0, 0);
      give(
        "respond:muster",
        "place.respond",
        { what: "muster", on: false },
        "0",
        "the siege lifted",
      );
    }
  }
  if (free("gate")) {
    if (sieged && !gateShut) {
      say(DECIDED.shut, 0, 0);
      give("gate", "place.gate", { shut: true }, "1", "a siege");
    } else if (!sieged && gateShut && s.did.gate === "1") {
      say(DECIDED.open, 0, 0);
      give("gate", "place.gate", { shut: null }, "0", "the siege lifted");
    }
  }
  // Those without a roof, and who works where.
  const h = place.houses,
    grown = lifeOf(world).adulthood,
    working = new Map<number, number>(),
    idle: number[] = [];
  let roofless = 0,
    rooflessHouses = 0,
    inWant = 0;
  for (let k = 0; k < h.n; k++)
    if (h.members[k]! > 0 && h.lost[k]! >= 0 && h.home[k]! < 0) {
      roofless += h.members[k]!;
      rooflessHouses++;
    }
  for (let i = 0; i < p.n; i++) {
    if (p.lack[i]! >= IN_WANT) inWant++;
    working.set(p.work[i]!, (working.get(p.work[i]!) ?? 0) + 1);
    if (
      p.act[i] === ACT.wait &&
      p.why[i] === WHY.noStuff &&
      (MANAGED_TRADES as readonly number[]).includes(p.sexOcc[i]! & 15) &&
      (now / DAY - p.born[i]!) / 365 >= grown
    )
      idle.push(i);
  }
  if (roofless > 0 && free("shelter") && (orders?.shelter ?? -1) < 0) {
    let best = -1;
    for (let b = 1; b < place.bldgs.lot.length; b++) {
      if (place.bldgs.site[b] || place.bldgs.lot[b]! < 0) continue;
      const n = working.get(place.bldgs.lot[b]!) ?? 0;
      if (best < 0 || n < (working.get(place.bldgs.lot[best]!) ?? 0)) best = b;
    }
    if (best > 0) {
      const lot = place.bldgs.lot[best]!;
      say(DECIDED.shelter, Math.min(roofless, 60_000), lot);
      give("shelter", "place.shelter", { lot }, String(lot), `${roofless} without a roof`);
    }
  }
  // What is going up: in hand while its land is fed and no one is in want, given back when its land runs short.
  const fedNow = place.matched.fedNow ?? 1000,
    fed = fedNow >= 1000;
  let inHand = false,
    held = 0;
  for (const x of sites) {
    const key = `site:${x.n}`;
    if (x.inHand) {
      inHand = true;
      held++;
    }
    if (!free(key) || x.raised || x.stopped || x.most < 1) continue;
    if (!x.inHand && fed && inWant === 0) {
      const hands = Math.max(
        Math.min(x.most, Math.max(1, x.hands)),
        Math.min(x.most, Math.round(x.most * Math.min(1, leans(1 - temper.thrifty)))),
      );
      say(DECIDED.site, hands, x.lot);
      give(key, "place.site", { ask: x.n, hands }, String(hands), "its land is fed");
      inHand = true;
    } else if (x.inHand && !fed && s.did[key] !== undefined) {
      say(DECIDED.giveBack, Math.round(fedNow / 10), x.lot);
      give(key, "place.site", { ask: x.n, hands: null }, "0", "its land runs short");
    }
  }
  // Work by your hand (U12): kept at while its land is fed and no one is in want, as a site in hand is; stopped while its
  // land runs short. (Of the first at each lot: one is worked at a time there.)
  for (const x of place.hand?.work ?? []) {
    const key = `hand:${x.lot}`;
    if (!free(key) || placeHandAt(place, x.lot) !== x) continue;
    if (x.hands <= 0 && fed && inWant === 0) {
      const hands = x.what < 0 ? HOME_HANDS : FURNISH_HANDS;
      say(DECIDED.handGo, hands, x.lot);
      give(key, "place.handwork", { lot: x.lot, hands }, String(hands), "its land is fed");
    } else if (x.hands > 0 && !fed) {
      say(DECIDED.handStop, Math.round(fedNow / 10), x.lot);
      give(key, "place.handwork", { lot: x.lot, hands: 0 }, "0", "its land runs short");
    }
  }
  // What it lacks, and homes for those without a roof: one asking at a time, of a town fed and not asked within the
  // years an asking weighs on the next; read at the day's turn. (Its asks are a few a town at most: read whole.)
  const asks = asksOf(world).ofTown(place.town);
  let askedAt: number | null = null,
    going = false;
  for (const a of asks) {
    if (askedAt === null || a.t > askedAt) askedAt = a.t;
    if (a.work && a.work.done === null && !a.work.left) going = true;
  }
  if (
    asking &&
    fed &&
    inWant === 0 &&
    !going &&
    (askedAt === null || now - askedAt >= ASKED_YEARS * YEAR) &&
    (free("homes") || free("raise"))
  ) {
    const o = townOffers(world, place.town);
    if (o && !o.shut) {
      if (roofless > 0 && free("homes") && o.firsts.some((f) => f.what === "homes")) {
        say(DECIDED.homes, Math.min(roofless, 60_000), 0);
        give(
          "homes",
          "town.ask",
          { kind: "first", what: "homes" },
          `homes:${asks.length}`,
          `${roofless} without a roof, and its land is fed`,
        );
      } else if (free("raise") && o.raises.length) {
        const what = o.raises[0]!.what;
        say(DECIDED.raise, Math.max(0, RAISES.indexOf(what)), 0);
        give(
          "raise",
          "town.ask",
          { kind: "raise", what },
          `${what}:${asks.length}`,
          "its land is fed, and the town lacks it",
        );
      }
    }
  }
  // Idle hands: what each who stands with nothing to work turns to, by what a year of each trade is worth there now.
  const ranked = MANAGED_TRADES.map((occ, k) => ({ k, occ, wage: place.matched.wage[occ] ?? 0 }));
  let told = 0,
    first = -1;
  for (const i of idle) {
    const id = p.id[i]!,
      key = `prio:${id}`,
      own = p.sexOcc[i]! & 15;
    if (!free(key) || placePrio(world, place, id)) continue;
    const rest = ranked
      .filter((x) => x.occ !== own && x.wage > 0)
      .sort((a, b) => b.wage - a.wage || a.k - b.k);
    if (!rest.length) continue;
    const kinds: number[] = PRIO_KINDS.map((k) => (k === "fire" ? PRIO_FIRE_OWN : 0));
    kinds[(MANAGED_TRADES as readonly number[]).indexOf(own)] = 3;
    rest.slice(0, 2).forEach((x, n) => (kinds[x.k] = 2 - n));
    if (inHand) kinds[PRIO_KINDS.indexOf("building")] = 2;
    if (first < 0) first = rest[0]!.occ;
    give(key, "place.prio", { person: id, kinds }, kinds.join(""), "idle for want of stuff");
    told++;
  }
  if (told) say(DECIDED.idle, Math.min(told, 60_000), first);
  return {
    answers,
    sieged,
    gateShut,
    roofless,
    rooflessHouses,
    shelter: orders?.shelter ?? -1,
    fedNow,
    inWant,
    idle: idle.length,
    sites: sites.filter((x) => !x.raised).length,
    inHand: held,
    askedAt,
    going,
    asking,
  };
}

/**
 * The head looks the town over and decides: on every hour of its clock while it stewards (host/place.ts advancePlace),
 * and once when it is given the town. What it decides waits in its memory, numbered, to be given by the page. An asking
 * of the town is weighed only where `asking` (the day's turn, and the town just given them).
 */
export function stewardLooks(world: World, place: Place, asking = false): void {
  const s = place.steward,
    head = stewardHead(world, place);
  if (!s || !head) return;
  weigh(world, place, s, head, place.t, asking, (what, a, b) =>
    placeNote(place, HAP.steward, head.id, what + 256 * a, b),
  );
}

/**
 * What its head would decide at their next look (the next hour of the town's clock), the town staying as it is: the
 * very weighing of stewardLooks on a copy of their memory, so nothing of the place or of their memory is changed, no
 * line told and no order handed over. Its lines as the log would tell them, the orders it would add, and its readings.
 * Null: the town is not run by its head, or it has none.
 */
export function stewardWould(
  world: World,
  place: Place,
): {
  readonly at: number;
  readonly lines: readonly PlaceHap[];
  readonly orders: Steward["orders"];
  readonly reading: StewardReading;
} | null {
  const s = place.steward,
    head = stewardHead(world, place);
  if (!s || !head || place.mode !== 2) return null;
  const at = (Math.floor(place.t / HOUR) + 1) * HOUR,
    copy = structuredClone(s),
    lines: PlaceHap[] = [];
  const reading = weigh(world, place, copy, head, at, at % DAY === 0, (what, a, b) =>
    lines.push({ t: at, what: HAP.steward, id: head.id, a: what + 256 * a, b }),
  );
  return { at, lines, orders: copy.orders.filter((o) => o.n > s.n), reading };
}

/**
 * Matters the player took over given back to the head (its desk's Give back): out of what they leave to the player, and
 * held by the head as they stand now (where anything stands: an order on, a crew, a building opened, an asking), so the
 * head decides each again from their next look as their forces say. Told in the log under the head's name, a line for
 * each kind of matter. How many were given back.
 */
export function stewardGiveBack(world: World, place: Place, keys: readonly string[]): number {
  const s = place.steward;
  if (!s || place.mode !== 2) return 0;
  const back = keys.filter((k, n) => s.let.includes(k) && keys.indexOf(k) === n);
  if (!back.length) return 0;
  const stands = standing(world, place, placeSites(world, place)),
    head = stewardHead(world, place),
    told = new Set<string>();
  s.let = s.let.filter((k) => !back.includes(k));
  for (const key of back) {
    const now = stands(key),
      kind = key.split(":")[0]!;
    if (now !== "" && now !== "0" && now !== "-1") s.did[key] = now;
    if (head && !told.has(kind)) {
      told.add(kind);
      placeNote(
        place,
        HAP.steward,
        head.id,
        DECIDED.handed + 256 * Math.max(0, Object.keys(MATTER_WORDS).indexOf(kind)),
      );
    }
  }
  return back.length;
}

/**
 * The orders its head has decided on that have yet to be handed to the page, after the one numbered `after` (the last
 * the page gave): each handed over once, and kept until it is seen standing in the town's orders (or given up a day on).
 */
export function stewardOrders(place: Place, after = 0): StewardOrder[] {
  const s = place.steward;
  if (!s) return [];
  const from = Math.max(after, s.handed ?? 0),
    out = s.orders
      .filter((o) => o.n > from)
      .map(({ type, args, key, why, n }) => ({ type, args, key, why, n }));
  if (out.length) s.handed = out.at(-1)!.n;
  return out;
}

/** Whether a matter stands as the head set it (host/place.ts: "by its head's order" where it does). */
export function headsMatter(place: Place, key: string): boolean {
  const s = place.steward;
  return !!s && place.mode === 2 && s.did[key] !== undefined && !s.let.includes(key);
}

const TURN_WORDS: Record<number, string> = {
  [OCC.farmer]: "the fields",
  [OCC.herder]: "the herds",
  [OCC.crafter]: "a craft",
  [OCC.trader]: "hauling",
};

/** What the head decided, said for the town's log: the order, and the force it was given for. */
export function stewardTold(place: Place, x: PlaceHap): string {
  const what = x.a & 255,
    a = Math.floor(x.a / 256),
    answer = ANSWERS[a],
    lot = () => siteOf(lotWords(place, x.b));
  switch (what) {
    case DECIDED.taken:
      return "took the running of the town in hand, as its head";
    case DECIDED.keep:
      return `ordered ${answer?.name ?? "an answer"} kept, as the town's head: what ${answer?.of ?? "it"} has cost its land presses them ${x.b} in a hundred, enough for what it takes from the fields`;
    case DECIDED.letGo:
      return `let the order for ${answer?.name ?? "an answer"} go, as the town's head: what ${answer?.of ?? "it"} has cost its land presses them ${x.b} in a hundred now, too little for what it takes from the fields`;
    case DECIDED.arms:
      return "called the town to arms, as its head: a siege lies about it, and no hand can go out to its fields";
    case DECIDED.standDown:
      return "stood the town down from arms, as its head: the siege is lifted";
    case DECIDED.shut:
      return "shut the town's gate to newcomers, as its head: a siege lies about it, no hand can go out to its fields, and whoever came in would eat from its stores";
    case DECIDED.open:
      return "opened the town's gate to newcomers again, as its head: the siege is lifted";
    case DECIDED.shelter:
      return `opened ${lot()} to those without a home, as the town's head: ${a === 1 ? "one of the town had" : `${a} of the town had`} no roof, and the fewest work there`;
    case DECIDED.homes:
      return `asked the town to put its homes first, as its head: ${a === 1 ? "one of the town had" : `${a} of the town had`} no roof, its land's food meets its needs, and no one is in want`;
    case DECIDED.raise:
      return `asked the town to raise ${raiseWords(RAISES[a])}, as its head: it lacks it, its land's food meets its needs, no one is in want, and it has not been asked anything for ${ASKED_YEARS} years`;
    case DECIDED.site:
      return `took ${lot()} in hand with a crew of ${a}, as the town's head: its land's food meets its needs, no one is in want, and a crew at it all day raises it sooner than the town's month`;
    case DECIDED.giveBack:
      return `gave ${lot()} back to the town's month, as its head: its land's food meets ${a} in a hundred of its needs, and a crew eats half again as much`;
    case DECIDED.idle:
      return `told ${a === 1 ? "one who" : `${a} who`} stood at their work with nothing to work what to turn to when that happens, as the town's head: their own work first, then ${TURN_WORDS[x.b] ?? "other work"}, where a year's work is worth most now`;
    case DECIDED.handGo:
      return `put ${a === 1 ? "one" : a} back to the work by your hand at ${lotWords(place, x.b)}, as the town's head: its land's food meets its needs, and no one is in want`;
    case DECIDED.handStop:
      return `stopped the work by your hand at ${lotWords(place, x.b)}, as the town's head: its land's food meets ${a} in a hundred of its needs, and a crew eats half again as much`;
    case DECIDED.yielded:
      return `leaves ${Object.values(MATTER_WORDS)[a] ?? "a matter"} to you from now on, as the town's head: you gave another order for it`;
    case DECIDED.handed:
      return `takes up ${Object.values(MATTER_WORDS)[a] ?? "a matter"} again, as the town's head: you gave it back to them, and they will see to it from their next look`;
    default:
      return "gave an order, as the town's head";
  }
}

PLACE_HOOKS.look = (world, place) => {
  if (place.t % HOUR === 0) stewardLooks(world, place, place.t % DAY === 0);
};
PLACE_HOOKS.told = stewardTold;
PLACE_HOOKS.heads = headsMatter;
