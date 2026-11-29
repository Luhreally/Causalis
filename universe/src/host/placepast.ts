// History and your hand (town mode, U9; the round's gap audit: "no history ... no graph of people, food, mood or the sick
// over time, and no ledger of what your orders did"). A town's numbers as each day's turn of its clock read them (host/
// place.ts pastDay: its people, the days its food lasts, their mood on average, its sick and hurt, those without a roof,
// the day's births and deaths), drawn over the last thirty days, the last year, or all it keeps; and its ledger, each
// order given it with its day and what it was, in words, yours or its head's.
//
// An order is written into the ledger as it is given (the page's own path for every order, app/townplace.ts, asks
// place.ordered once the world has taken the command), never in a tick. Where a number of the history moved in the days
// after an order, its line says so, as it stood before and as it stood after: never why. The town's numbers move for
// many reasons at once, and a ledger cannot show one order was the cause.
//
// Both are the place's own view's memory (Place.past, Place.ledger): kept with it and in its save, out of its world's
// hash and out of its digest. Reading the page changes nothing.
import { DAY, HOUR, type World } from "../kernel/index.ts";
import {
  PLACE_HISTORY_RANGES,
  placeHistoryRef,
  type PlaceHistoryChart,
  type PlaceHistoryOrder,
  type PlaceHistoryRange,
  type PlaceInspectHistory,
} from "../bridge/index.ts";
import { GOODS } from "../rules/index.ts";
import { MANAGED_TRADES, STORES } from "../sim/index.ts";
import type { QueryHandler } from "./host.ts";
import {
  FURNISH,
  PAST,
  enterPlace,
  placeIndexOf,
  placeSites,
  type Place,
  type PlaceOrderLine,
} from "./place.ts";
import { lotWords, placeWho, siteOf } from "./placeplan.ts";
import { raiseWords, stewardHead } from "./steward.ts";
import { OWN_NAMES, hoursWords, isHours, prioWords } from "./placehours.ts";
import { digWords } from "./placestandins.ts";
import { partyAsked } from "./placevisitors.ts";
import { areaOrderWords } from "./placeareas.ts";
import { squadOrderWords } from "./placesquads.ts";

/** The most orders a town's ledger keeps: the oldest let go first. */
export const LEDGER_MOST = 60;
/** The days after an order its line looks to, at most, for how a number moved. */
export const AFTER_DAYS = 10;
/** The days each range draws (all: as many as are kept). */
const RANGE_DAYS: Readonly<Record<PlaceHistoryRange, number>> = {
  "30": 30,
  year: 365,
  all: Infinity,
};
const RANGE_WORDS: Readonly<Record<PlaceHistoryRange, string>> = {
  "30": "30 days",
  year: "A year",
  all: "All",
};

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** A time of the town's day, "15:00". */
const clock = (t: number): string => {
  const s = ((t % DAY) + DAY) % DAY;
  return `${String(Math.floor(s / HOUR)).padStart(2, "0")}:${String(Math.floor((s % HOUR) / 60)).padStart(2, "0")}`;
};
/** A day of the town's clock in words: "day 41 of year 150". */
const dayWords = (d: number): string =>
  `day ${(((d % 365) + 365) % 365) + 1} of year ${Math.floor(d / 365)}`;
/** When an order was given, from now: "Today at 15:00", "Yesterday at 09:00", "Day 41 of year 150, at 09:00". */
const when = (now: number, t: number): string => {
  const days = Math.floor(now / DAY) - Math.floor(t / DAY);
  return days <= 0
    ? `Today at ${clock(t)}`
    : days === 1
      ? `Yesterday at ${clock(t)}`
      : `${cap(dayWords(Math.floor(t / DAY)))}, at ${clock(t)}`;
};
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

/** The orders that are of one of the town (their args' `person`): one given to many of them is counted. */
const PERSON_ORDERS: ReadonlySet<string> = new Set([
  "place.assign",
  "place.prio",
  "place.draft",
  "place.free",
  // (The town's own, U10.)
  "place.hours",
  "place.own",
  "place.healer",
  // (Kept to an area, U16, those picked.)
  "place.keep",
]);
/** The answers a town may be held to, in words. */
const ANSWER_WORDS: Readonly<Record<string, string>> = {
  firebreaks: "a fire watch",
  quarantine: "the sick kept apart",
  granaries: "grain put by",
  muster: "standing to arms",
};
/** The trades an order puts hands to (MANAGED_TRADES' order), in words. */
const TRADE_WORDS = ["the fields", "the herds", "crafts", "hauling"] as const;

/**
 * An order in words, as the ledger keeps it: what it was (of one person, by name), its words for many ("#" for how many;
 * null where it is of no one), and the number of PAST_KEYS its line may say how it moved after (null: none of them).
 */
export function orderWords(
  world: World,
  place: Place,
  type: string,
  args: Record<string, unknown>,
): { words: string; many: string | null; of: number | null } {
  const num = (x: unknown): number | null => (typeof x === "number" ? x : null),
    good = (g: unknown): string => GOODS[num(g) ?? -1]?.name ?? "a good",
    lot = (l: unknown): string => {
      const n = num(l);
      return n === null ? "the square" : lotWords(place, n);
    },
    person = num(args.person),
    i = person === null ? -1 : placeIndexOf(place, person),
    name = i >= 0 ? placeWho(world, place)(i).name : "one of the town",
    say = (words: string, of: number | null, more: string | null = null) => ({
      words,
      many: more,
      of,
    });
  switch (type) {
    case "place.work": {
      const shares = Array.isArray(args.shares) ? (args.shares as number[]) : null;
      return shares
        ? say(
            `Shared out the town's hands: ${shares.map((x, k) => `${TRADE_WORDS[k] ?? "work"} ${Math.round(x / 10)}%`).join(", ")}`,
            PAST.food,
          )
        : say("Let the town share out its hands by itself again", PAST.food);
    }
    case "place.hold": {
      const m = num(args.months) ?? 0;
      return say(
        m > 0
          ? `Held ${many(m, "month")} of food back in the granary`
          : "Held no food back in the granary",
        PAST.food,
      );
    }
    case "place.forbid":
      return say(
        args.on
          ? `Kept ${good(args.good)} in the market: none of it let go`
          : `Let ${good(args.good)} go from the market again`,
        PAST.food,
      );
    case "place.bill": {
      const until = num(args.until);
      return say(
        until === null
          ? `Struck out the bill for ${good(args.good)}`
          : until === 0
            ? `Billed ${good(args.good)}: make none`
            : `Billed ${good(args.good)}: keep ${until} made${args.first ? ", before every other bill" : ""}`,
        PAST.food,
      );
    }
    case "place.refuse": {
      const store = STORES[num(args.store) ?? -1] ?? "store";
      return say(
        args.on
          ? `Told the ${store} to take no ${good(args.good)}`
          : `Let the ${store} take ${good(args.good)} again`,
        PAST.food,
      );
    }
    case "place.shut":
      return say(
        args.on ? `Stopped the work at ${lot(args.lot)}` : `Set ${lot(args.lot)} to work again`,
        PAST.food,
      );
    case "place.house":
      return say(`Housed a household at ${lot(args.lot)}`, PAST.bare);
    case "place.respond": {
      const what = ANSWER_WORDS[String(args.what)] ?? "an answer",
        of =
          args.what === "quarantine"
            ? PAST.sick
            : args.what === "granaries"
              ? PAST.food
              : PAST.hurt;
      return say(args.on ? `Held the town to ${what}` : `Let ${what} go`, of);
    }
    case "place.zone":
      return say(
        args.zone === "meet"
          ? `Made ${lot(args.lot)} a meeting place`
          : args.zone === "clear"
            ? `Zoned ${lot(args.lot)} to be kept clear`
            : `Took the zone off ${lot(args.lot)}`,
        PAST.mood,
      );
    case "place.post":
      return say(
        args.lot === null || args.lot === undefined
          ? "Set the guard's post back to the square"
          : `Set the guard's post at ${lot(args.lot)}`,
        PAST.hurt,
      );
    case "place.free":
      return say(`Freed ${name}`, PAST.mood, "Freed # people");
    case "place.draft": {
      const at = num(args.at),
        where = at === -9 ? "with the rest under arms" : `at ${lot(at)}`;
      return at === null
        ? say(`Stood ${name} down`, PAST.hurt, "Stood # people down")
        : say(`Drafted ${name} ${where}`, PAST.hurt, `Drafted # people ${where}`);
    }
    case "place.assign": {
      const trade = num(args.trade),
        post = num(args.post),
        k = trade === null ? -1 : (MANAGED_TRADES as readonly number[]).indexOf(trade),
        to =
          post !== null && post >= 0
            ? `to work at ${lot(post)}`
            : k >= 0
              ? `to ${TRADE_WORDS[k]}`
              : null;
      return to
        ? say(`Put ${name} ${to}`, PAST.food, `Put # people ${to}`)
        : say(
            `Let ${name} choose their own work again`,
            PAST.food,
            "Let # people choose their own work again",
          );
    }
    case "place.prio":
      return args.kinds === null
        ? say(
            `Cleared ${name}'s work priorities`,
            PAST.food,
            "Cleared the work priorities of # people",
          )
        : say(`Set ${name}'s work priorities`, PAST.food, "Set the work priorities of # people");
    // (The town's own, kept in it only: U10.)
    case "place.hours": {
      const hours = isHours(args.hours) ? args.hours : null;
      return hours && /[wfs]/.test(hours)
        ? say(
            `Set ${name}'s hours: ${hoursWords(hours)
              .replace(/\.$/, "")
              .replace(/^./, (c) => c.toLowerCase())}`,
            PAST.mood,
            "Set the hours of # people",
          )
        : say(
            `Let ${name} keep their own hours again`,
            PAST.mood,
            "Let # people keep their own hours again",
          );
    }
    case "place.own": {
      // (U18 added training and teaching: what they move is its people's mood, as cooking's.)
      const kind =
          args.kind === "cooking" || args.kind === "training" || args.kind === "teaching"
            ? args.kind
            : "healing",
        words = OWN_NAMES[kind].toLowerCase(),
        to = num(args.to),
        of = kind === "healing" ? PAST.hurt : PAST.mood;
      return to === null
        ? say(
            `Let ${name} take up ${words} as they would again`,
            of,
            `Let # people take up ${words} as they would again`,
          )
        : say(
            `Set ${name}'s ${words} ${prioWords(to)}`,
            of,
            `Set the ${words} of # people ${prioWords(to)}`,
          );
    }
    case "place.healer":
      return say(`Made ${name} the town's healer`, PAST.hurt);
    case "place.gate":
      return say(
        args.shut ? "Shut the gate to newcomers" : "Opened the gate to newcomers",
        PAST.people,
      );
    case "place.answer": {
      // (A party at the gate answered by word, U11: who they were, as the gate's page named them.)
      const p = typeof args.party === "string" ? partyAsked(world, place, args.party) : null,
        who = p
          ? `${p.who.charAt(0).toLowerCase()}${p.who.slice(1)} from ${p.from}`
          : "a party at the gate";
      return say(
        args.answer === "in"
          ? `Let in ${who}`
          : args.answer === "away"
            ? `Turned away ${who} at the gate`
            : `Left ${who} to the gate's order`,
        p?.asks ? PAST.people : null,
      );
    }
    case "place.shelter":
      return say(
        typeof args.lot === "number"
          ? `Opened ${lot(args.lot)} to those without a roof`
          : "Closed the building opened to those without a roof",
        PAST.bare,
      );
    case "place.site": {
      const n = num(args.ask),
        at = placeSites(world, place).find((x) => x.n === n)?.lot,
        site = at === undefined ? "a site" : siteOf(lotWords(place, at)),
        hands = num(args.hands);
      return say(
        hands === null
          ? `Gave ${site} back to the town's month`
          : `Took ${site} in hand, with a crew of ${hands}`,
        PAST.food,
      );
    }
    // (By your hand, U12: a home on a lot you picked, a thing made for a home or building, the hands at either.)
    case "place.raise":
      return say(
        `Raised a home on lot ${num(args.lot) ?? "?"} by your hand${num(args.hands) !== null ? `, with a crew of ${num(args.hands)}` : ""}`,
        PAST.bare,
      );
    case "place.furnish": {
      const thing = FURNISH.find((x) => x.key === args.thing);
      return say(
        `Had ${thing ? thing.name.toLowerCase() : "a thing"} made for ${lot(args.lot)} by your hand`,
        PAST.mood,
      );
    }
    case "place.handwork":
      return say(
        num(args.hands) === 0
          ? `Stopped the work by your hand at ${lot(args.lot)}`
          : `Put a crew of ${num(args.hands) ?? "?"} to the work by your hand at ${lot(args.lot)}`,
        null,
      );
    // (A lode of its land taken in hand, its crew, or given up: U18.)
    case "place.dig": {
      const what = digWords(world, args.kind),
        hands = num(args.hands);
      return say(
        args.drop
          ? `Gave up the dig at its land's lode of ${what}`
          : hands === 0
            ? `Stopped the dig at its land's lode of ${what}`
            : `Put a crew of ${hands ?? "?"} to dig its land's lode of ${what}`,
        null,
      );
    }
    // (Allowed areas, U16: an area named and its lots, who keeps to one.)
    case "place.area":
    case "place.keep": {
      const x = areaOrderWords(world, place, type, args);
      return say(x.words, PAST.mood, x.many);
    }
    // (Squads, U17: where one stands, and who leads it.)
    case "place.squad":
    case "place.squadLead":
      return say(squadOrderWords(world, place, type, args), PAST.died);
    case "town.ask":
      return args.kind === "first"
        ? say(
            `Asked the town to put ${args.what === "homes" ? "its homes" : String(args.what ?? "it")} first`,
            PAST.bare,
          )
        : say(`Asked the town to raise ${raiseWords(String(args.what))}`, null);
    default:
      return say("Gave an order", null);
  }
}

/**
 * An order given a town written into its ledger (U9), at the moment it is given: yours, or its head's (`head`, with their
 * name as they are now). One given to many (`ids`: whom) is one line. An order of the same kind as the line before, the
 * same day and by the same hand, to another of the town (a priority set for one after another down the grid) is folded
 * into that line, counted. The oldest let go past LEDGER_MOST. Kept with the place, out of its world's hash.
 */
export function placeOrdered(
  world: World,
  place: Place,
  type: string,
  args: Record<string, unknown>,
  head = false,
  ids: readonly number[] = [],
): PlaceOrderLine {
  const said = orderWords(world, place, type, args),
    by = head ? 1 : 0,
    whom = PERSON_ORDERS.has(type)
      ? [...new Set(ids.length ? ids : typeof args.person === "number" ? [args.person] : [])]
      : [],
    ledger = (place.ledger ??= []),
    last = ledger.at(-1);
  if (
    last &&
    said.many &&
    last.type === type &&
    last.by === by &&
    last.many === said.many &&
    Math.floor(last.t / DAY) === Math.floor(place.t / DAY)
  ) {
    const all = [...new Set([...(last.ids ?? []), ...whom])].slice(0, 200);
    last.t = place.t;
    last.ids = all;
    last.n = all.length;
    last.words = all.length === 1 ? said.words : said.many.replace("#", String(all.length));
    return last;
  }
  const line: PlaceOrderLine = {
    t: place.t,
    by,
    type,
    words: whom.length > 1 && said.many ? said.many.replace("#", String(whom.length)) : said.words,
    ...(head ? { head: stewardHead(world, place)?.name ?? "its head" } : {}),
    ...(said.of !== null ? { of: said.of } : {}),
    ...(whom.length ? { n: whom.length, ids: whom.slice(0, 200) } : {}),
    ...(said.many ? { many: said.many } : {}),
  };
  ledger.push(line);
  if (ledger.length > LEDGER_MOST) ledger.splice(0, ledger.length - LEDGER_MOST);
  return line;
}

/** What each number is called in a ledger's line, and how its value is said there. */
const AFTER_NAMES: Readonly<Record<number, string>> = {
  [PAST.people]: "People",
  [PAST.food]: "Days of food",
  [PAST.mood]: "Mood on average",
  [PAST.sick]: "The sick",
  [PAST.hurt]: "The hurt",
  [PAST.bare]: "Those without a roof",
};
const valueOf = (of: number, v: number): number => (of === PAST.food ? v / 10 : v);
const valueWords = (of: number, v: number): string => {
  const x = valueOf(of, v);
  return of === PAST.mood
    ? `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(Math.round(x))}`
    : `${Math.round(x)}`;
};

/**
 * How a number of its history stood at an order's day's turn and as it stood within AFTER_DAYS after, in a line: as it
 * moved, never why (null: no reading on or before its day, or none come after it yet).
 */
function afterOf(place: Place, line: PlaceOrderLine): string | null {
  const days = place.past?.days,
    of = line.of;
  if (!days || of === undefined) return null;
  const col = days[0]!,
    d = Math.floor(line.t / DAY);
  let a = -1,
    b = -1;
  for (let k = col.length - 1; k >= 0; k--) {
    if (b < 0 && col[k]! <= d + AFTER_DAYS && col[k]! > d) b = k;
    if (col[k]! <= d) {
      a = k;
      break;
    }
  }
  if (a < 0 || b <= a) return null;
  const n = col[b]! - d,
    v = days[of]!;
  return `${AFTER_NAMES[of] ?? "It"} ${valueWords(of, v[a]!)} → ${valueWords(of, v[b]!)} in the ${n === 1 ? "day" : `${n} days`} after.`;
}

/** The charts of a town's history (U9), each its lines' numbers (PAST's) and names, its words and its unit. */
const CHARTS: readonly {
  readonly key: string;
  readonly label: string;
  readonly words: string;
  readonly unit: string;
  readonly zero: boolean;
  readonly lines: readonly (readonly [number, string])[];
}[] = [
  {
    key: "people",
    label: "People",
    words: "Everyone who lives in the town.",
    unit: "people",
    zero: true,
    lines: [[PAST.people, "People"]],
  },
  {
    key: "food",
    label: "Days of food",
    words:
      "How long the food in its stores and pantries would feed everyone, at a unit a person a month.",
    unit: "days of food",
    zero: true,
    lines: [[PAST.food, "Days of food"]],
  },
  {
    key: "mood",
    label: "Mood on average",
    words: "Everyone's mood, from −100 to +100, on average.",
    unit: "mood, −100 to +100",
    zero: false,
    lines: [[PAST.mood, "Mood"]],
  },
  {
    key: "ill",
    label: "Sick and hurt",
    words: "Those lying sick, and those lying hurt.",
    unit: "people abed",
    zero: true,
    lines: [
      [PAST.sick, "Sick"],
      [PAST.hurt, "Hurt"],
    ],
  },
  {
    key: "bare",
    label: "Without a roof",
    words: "Those of households with no home, out in the square.",
    unit: "people without a roof",
    zero: true,
    lines: [[PAST.bare, "Without a roof"]],
  },
  {
    key: "vital",
    label: "Births and deaths",
    words: "Born in the town, and dead of it.",
    unit: "births and deaths",
    zero: true,
    lines: [
      [PAST.born, "Births"],
      [PAST.died, "Deaths"],
    ],
  },
];

/** The range a history page's ref asks for (after its bar; none, or one it does not know: the thirty days). */
const rangeOf = (ref: string): PlaceHistoryRange => {
  const bar = ref.lastIndexOf("|"),
    r = bar >= 0 ? ref.slice(bar + 1) : "";
  return (PLACE_HISTORY_RANGES as readonly string[]).includes(r) ? (r as PlaceHistoryRange) : "30";
};

/**
 * A town's history page (U9): each number a chart over the range its ref asks (the last thirty days; the last year; all it
 * keeps, day by day while its days reach back as far as its weeks, else week by week), with its last value said; and its
 * ledger, the latest order first, each with how a number moved after it. Read off the place as it is: nothing changes.
 */
export function placeHistory(place: Place, ref: string): PlaceInspectHistory {
  const range = rangeOf(ref),
    today = Math.floor(place.t / DAY),
    past = place.past,
    days = past?.days,
    weeks = past?.weeks,
    // (All it keeps: its weeks, where they reach back before its days do.)
    byWeek =
      range === "all" &&
      !!weeks &&
      !!days &&
      weeks[0]!.length > 1 &&
      (days[0]!.length === 0 || weeks[0]![0]! < days[0]![0]!),
    rows = byWeek ? weeks! : days,
    from = today - RANGE_DAYS[range],
    col = rows?.[0] ?? [];
  let start = col.length;
  while (start > 0 && col[start - 1]! > from) start--;
  const charts: PlaceHistoryChart[] = CHARTS.map((c) => {
    const lines = c.lines.map(([of, name]) => ({
        name,
        points: col.slice(start).map((x, k) => ({ x, y: valueOf(of, rows![of]![start + k]!) })),
      })),
      lastOf = (k: number) => lines[k]!.points.at(-1)?.y,
      one = lastOf(0),
      per = byWeek ? "in the week" : "the day gone";
    const last =
      one === undefined
        ? "none yet"
        : c.key === "people"
          ? many(Math.round(one), "person", "people")
          : c.key === "food"
            ? many(Math.round(one), "day")
            : c.key === "mood"
              ? `${valueWords(PAST.mood, one)} of −100 to +100`
              : c.key === "ill"
                ? `${Math.round(one)} sick, ${Math.round(lastOf(1) ?? 0)} hurt`
                : c.key === "bare"
                  ? many(Math.round(one), "person", "people")
                  : `${many(Math.round(one), "birth")}, ${many(Math.round(lastOf(1) ?? 0), "death")} ${per}`;
    return {
      key: c.key,
      label: c.key === "vital" ? `Births and deaths, ${byWeek ? "a week" : "a day"}` : c.label,
      words: c.words,
      unit: c.unit,
      last,
      zero: c.zero,
      lines,
    };
  });
  const drawn = col.length - start,
    first = col[0];
  return {
    kind: "history",
    ref,
    name: "History",
    icon: "📈",
    sub:
      first === undefined
        ? "Read at each day's turn of the town's clock"
        : `Read at each day's turn since ${dayWords(first)}`,
    range,
    ranges: PLACE_HISTORY_RANGES.map((r) => ({
      key: r,
      words: RANGE_WORDS[r],
      ref: placeHistoryRef(place.town, r),
    })),
    today,
    step: byWeek ? "week" : "day",
    charts,
    few:
      drawn < 2
        ? "Not enough days yet: a reading is kept at each day's turn of the town's clock while it is entered."
        : null,
    orders: (place.ledger ?? [])
      .slice()
      .reverse()
      .map((l): PlaceHistoryOrder => ({
        when: when(place.t, l.t),
        day: Math.floor(l.t / DAY),
        by: l.by === 1 ? `🏛 ${l.head ?? "Its head"}, the head` : "✋ You",
        head: l.by === 1,
        words: l.words,
        after: afterOf(place, l),
      })),
  };
}

/**
 * `place.ordered`: { ref: the town, type and args: the order's command as it was given, head: whether its head gave it,
 * ids: whom, where one order went to many }. Asked by the page once the world has taken the command (app/townplace.ts):
 * the ledger's line, or null where no town is kept.
 */
export function placePastQueries(): Readonly<Record<string, QueryHandler>> {
  return {
    "place.ordered": (world, args) => {
      const a = args as {
        ref?: unknown;
        type?: unknown;
        args?: unknown;
        head?: unknown;
        ids?: unknown;
      };
      if (typeof a?.ref !== "string" || typeof a.type !== "string") return null;
      const place = enterPlace(world, a.ref);
      if (!place) return null;
      const given = a.args && typeof a.args === "object" ? (a.args as Record<string, unknown>) : {},
        ids = Array.isArray(a.ids)
          ? a.ids.filter((x): x is number => typeof x === "number" && Number.isInteger(x))
          : [];
      return placeOrdered(world, place, a.type, given, a.head === true, ids);
    },
  };
}
