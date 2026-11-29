// A town's gate on its own page (town mode, P2): who has come this year and who is to come, as host/placegate.ts reads them
// off its world, each on its day with what sent them a tap away; and its gate's order, shut to newcomers or open.
//
// U11, the gate seen and answered (the round's gap audit: "visitors are never seen; there is no barter, and no admitting
// or refusing each party"). Each party a page of its own, the gate's opened on it: where it is now (to come, in the town,
// gone on, turned away), read off the place's clock and its day's turn; an answer by word, before it comes (let in, turned
// away, or left to the gate's order: host/place.ts answerGate, read at its day's turn and where a newcomer comes); and a
// caravan's goods each way at its land's market's prices (sim/economy markets), beside what the town holds of each. No deal
// is struck at the gate: no command of the world's trades with a caravan, and none is made here. What its land trades is
// the world's, and comes into the town's stores at the day's turn as before. And `place.visits`, the day's parties for the
// view to draw passing (view/gatefolk.ts): asked at the day's turn and after an answer, never a frame.
import { DAY, HOUR, type World } from "../kernel/index.ts";
import {
  PLACE_AT,
  placeGateRef,
  placeLotRef,
  type PlaceGateBarter,
  type PlaceGateGoods,
  type PlaceGateParty,
  type PlaceGateState,
  type PlaceInspectGate,
  type PlaceVisit,
} from "../bridge/index.ts";
import { COIN_A_UNIT, G, GOODS } from "../rules/index.ts";
import { loreOf, marketsOf } from "../sim/index.ts";
import type { QueryHandler } from "./host.ts";
import { goodCoin, goodName } from "./inspect/board.ts";
import { coinWords } from "./inspect/living.ts";
import {
  GATE_ASKS,
  GATE_ICON,
  GATE_STAY_HOURS,
  GATE_TURNED_HOURS,
  GATE_WHO,
  gateAnswerable,
  gateArrivals,
  gateKey,
  gateLine,
  gateOn,
  type GateArrival,
  type GateGoods,
} from "./placegate.ts";
import {
  ANSWER,
  GATE_ANSWERED,
  GATE_TURNED,
  HAP,
  MICRO,
  answerGate,
  gateShut,
  marketLot,
  placeStocks,
  placesOf,
  type Place,
} from "./place.ts";
import { byOrder, placeDay } from "./placeplan.ts";
import { townVisits } from "./placeneighbours.ts";

/** The most told on its page: those come lately, then those to come. */
const GATE_PAST = 12,
  GATE_AHEAD = 8;
/** The most of a party drawn passing (the view keeps a dozen at most in all): a caravan's drovers, an envoy and their own. */
const DRAWN_MOST: Readonly<Record<string, number>> = { caravan: 4, envoy: 2 };
const DRAWN_ASKING = 4;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const clock = (t: number): string =>
  `${String(Math.floor((((t % DAY) + DAY) % DAY) / HOUR)).padStart(2, "0")}:${String(
    Math.floor((((t % HOUR) + HOUR) % HOUR) / 60),
  ).padStart(2, "0")}`;

/** A party's own name among its day's (U11): its day and its place among those of the day, "<day>.<k>". */
const partyId = (x: GateArrival, k: number): string => `${x.day}.${k}`;
/** A party by its name, of its day's (null: none such). */
function partyOf(world: World, place: Place, id: string): GateArrival | null {
  const m = /^(\d+)\.(\d+)$/.exec(id);
  if (!m) return null;
  return gateOn(world, place.town, place.cell, Number(m[1]))[Number(m[2])] ?? null;
}

/** A party by its name in words, as the ledger tells an answer of it (U11; null: none such). */
export function partyAsked(
  world: World,
  place: Place,
  id: string,
): { who: string; from: string; asks: boolean } | null {
  const x = partyOf(world, place, id);
  return x ? { who: GATE_WHO[x.kind](x.count), from: x.from, asks: GATE_ASKS.has(x.kind) } : null;
}

/**
 * Where a party is (U11): turned away at the gate (as its log told it at its day's turn, else as its answer or its gate's
 * order would), when it comes to the gate and when it has gone; and its answer by word.
 */
function partyNow(
  world: World,
  place: Place,
  x: GateArrival,
): { turned: boolean; at: number; until: number; answer: number | null } {
  const answer = place.answers?.get(gateKey(x)) ?? null,
    at = x.day * DAY + x.hour * HOUR,
    k = x.day * DAY <= place.t ? (place.gates?.indexOf(gateLine(x)) ?? -1) : -1,
    line =
      k < 0
        ? undefined
        : place.log.find(
            (y) => y.what === HAP.gate && y.a === k && Math.floor(y.t / DAY) === x.day,
          ),
    turned = line
      ? !!(line.b & GATE_TURNED)
      : answer === ANSWER.away ||
        (answer === null && gateShut(world, place) && GATE_ASKS.has(x.kind));
  return {
    turned,
    at,
    until: at + (turned ? GATE_TURNED_HOURS : GATE_STAY_HOURS[x.kind]) * HOUR,
    answer,
  };
}

/** Where a party is now, and in words. */
function stateOf(
  place: Place,
  x: GateArrival,
  n: ReturnType<typeof partyNow>,
): { state: PlaceGateState; words: string } {
  const t = place.t,
    today = Math.floor(t / DAY) === x.day,
    where =
      x.kind === "caravan"
        ? "at the market"
        : x.kind === "envoy"
          ? "at the court"
          : "at the square";
  if (x.kind === "raiders")
    return t < n.at
      ? { state: "coming", words: "To come: raiders are fought, not asked" }
      : { state: "gone", words: "Fell on those posted here" };
  if (t < n.at)
    return {
      state: "coming",
      words: today ? `Comes at ${clock(n.at)}` : `Comes ${placeDay(n.at)}, at ${clock(n.at)}`,
    };
  if (t < n.until)
    return n.turned
      ? { state: "turning", words: `Being turned away at the gate, gone by ${clock(n.until)}` }
      : { state: "in", words: `In the town ${where} till ${clock(n.until)}` };
  if (n.turned) return { state: "turned", words: "Turned away at the gate" };
  return {
    state: GATE_ASKS.has(x.kind) ? "taken" : "gone",
    words: GATE_ASKS.has(x.kind)
      ? "Let in to live in the town"
      : x.kind === "caravan"
        ? "Traded at the market and went on"
        : "Was heard at the court and went on",
  };
}

/** What each answer does for a party of its kind, in words (U11). */
function answerWords(world: World, place: Place, x: GateArrival): PlaceGateParty["answers"] {
  const asks = GATE_ASKS.has(x.kind),
    shut = gateShut(world, place);
  return {
    in: asks
      ? `They are taken in whatever the gate's order, and as many of the newcomers its land brings next come to live in the town${shut ? ", though the gate is shut" : ""}.`
      : x.kind === "caravan"
        ? "They come in and trade at the market, as they would."
        : "They come in and are heard at the court, as they would.",
    away: asks
      ? "They go on to another of its land's towns, and as many of the newcomers its land brings next are turned away with them."
      : x.kind === "caravan"
        ? "They do not come in. Its land's trade is the world's and goes on as it does: the town's stores take in what its land brings all the same."
        : "They are not heard in the town. The realms' dealings are the world's and go on as they do.",
    order: asks
      ? shut
        ? `Left to the gate's order: it is shut to newcomers ${byOrder(place, "gate")}, so they are turned away.`
        : "Left to the gate's order: it is open, so they are taken in."
      : "Left to the gate's order: it turns away only those asking to live in the town, so they come in.",
  };
}

/** A unit of a good in coin at a land's market (sim/economy's price: a coin is a day's bread, a unit a month's food). */
export function unitCoin(world: World, price: number, good: number): number {
  return good === G.grain ? COIN_A_UNIT * goodCoin(world, price, good) : price * COIN_A_UNIT;
}

/**
 * A caravan's goods each way at the town's land's market prices (U11), beside what the town holds of each: what it brings,
 * and what it would take back (null: no market there). Read only.
 */
export function gateBarter(world: World, place: Place, x: GateArrival): PlaceGateBarter | null {
  const m = marketsOf(world).get(place.cell);
  if (!m || x.kind !== "caravan") return null;
  const held = placeStocks(place),
    coined = !!loreOf(world).get(place.cell, "currency"),
    rows = (list: readonly GateGoods[] | undefined): PlaceGateGoods[] =>
      (list ?? []).map((g) => {
        const price = unitCoin(world, m.price[g.good]!, g.good),
          has = held[g.good]! / MICRO,
          food = !!GOODS[g.good]?.food;
        return {
          good: g.good,
          name: cap(goodName(world, g.good, m)),
          n: g.n,
          unit: food ? "months' food" : "units",
          price,
          coin: g.n * price,
          held: has,
          words: `${amount(g.n, food)} at ${coinWords(price)} coin a ${food ? "month's food" : "unit"} (${coinWords(g.n * price)} coin) · the town holds ${amount(has, food)}`,
        };
      }),
    brings = rows(x.goods),
    wants = rows(x.wants),
    worth = (r: readonly PlaceGateGoods[]) => r.reduce((a, b) => a + b.coin, 0);
  return {
    brings,
    wants,
    worth: `What they bring is worth ${coinWords(worth(brings))} coin at the town's market prices${wants.length ? `, and what they would take back ${coinWords(worth(wants))} coin` : ""}.`,
    words: `No deal is struck at the gate. The town's own market decides what it buys and sells, at these prices${coined ? "" : " (its land keeps no coin: they are what each is worth in a day's bread)"}; what its land trades comes into its stores at each day's turn (Stocks: came today).`,
  };
}
const amount = (n: number, food: boolean): string =>
  `${n >= 10 ? Math.round(n) : Math.round(n * 10) / 10} ${food ? "months' food" : n === 1 ? "unit" : "units"}`;

/** A party of the gate's page (U11): who, from where, where it is, its answer and what each would do, its barter. */
function party(world: World, place: Place, x: GateArrival, id: string): PlaceGateParty {
  const n = partyNow(world, place, x),
    s = stateOf(place, x, n),
    answerable = gateAnswerable(x.kind) && place.t < n.at;
  return {
    id,
    ref: placeGateRef(place.town, id),
    kind: x.kind,
    icon: GATE_ICON[x.kind],
    who: GATE_WHO[x.kind](x.count),
    words: `From ${x.from}, ${x.why}`,
    when: `${cap(placeDay(n.at))}, ${clock(n.at)}`,
    state: s.state,
    stateWords: s.words,
    answer: n.answer === ANSWER.in ? "in" : n.answer === ANSWER.away ? "away" : null,
    answerable,
    notWhy: answerable
      ? null
      : !gateAnswerable(x.kind)
        ? "Raiders are not asked at the gate: they are fought."
        : "They have come in already: an answer is given before a party comes.",
    answers: answerWords(world, place, x),
    barter: x.kind === "caravan" && s.state === "in" ? gateBarter(world, place, x) : null,
    barterLater:
      x.kind === "caravan" && s.state !== "in"
        ? "What they bring and what they want, at the town's market prices, is shown while they are in the town."
        : null,
    eventRef: x.ref,
  };
}

/** A town's gate (P2), and opened on one of its parties (U11: a ref after its bar). */
export function placeGate(world: World, place: Place, ref?: string): PlaceInspectGate {
  const year = Math.floor(place.t / (365 * DAY)),
    now = place.t,
    today = Math.floor(now / DAY),
    shut = gateShut(world, place),
    all = gateArrivals(world, place.town, place.cell, year),
    at = (x: (typeof all)[number]) => x.day * DAY + x.hour * HOUR,
    // (Come once the place's clock has passed their day's turn, where its log tells them.)
    came = (x: (typeof all)[number]) => x.day * DAY <= now,
    past = all.filter(came).slice(-GATE_PAST),
    ahead = all.filter((x) => !came(x)).slice(0, GATE_AHEAD),
    // (Turned away or taken in as its log told it on their day, whatever its gate's order is now.)
    turned = new Set<string>(),
    answered = new Set<string>();
  let away = 0;
  for (const x of place.log)
    if (x.what === HAP.gate && x.b & (GATE_TURNED | GATE_ANSWERED)) {
      const key = `${place.gates?.[x.a] ?? ""}#${Math.floor(x.t / DAY)}`;
      if (x.b & GATE_ANSWERED) answered.add(key);
      if (!(x.b & GATE_TURNED)) continue;
      turned.add(key);
      if (Math.floor(x.t / (365 * DAY)) === year) away += x.b & (GATE_TURNED - 1);
    }
  // (Each party's name: its place among its day's. A day's are all of one year's list, in its order.)
  const ids = new Map<GateArrival, string>(),
    byDay = new Map<number, number>();
  for (const x of all) {
    const k = byDay.get(x.day) ?? 0;
    byDay.set(x.day, k + 1);
    ids.set(x, partyId(x, k));
  }
  const asked = all.filter((x) => GATE_ASKS.has(x.kind)),
    askers = asked.reduce((a, x) => a + x.count, 0),
    bar = ref ? ref.indexOf("|") : -1,
    opened = bar >= 0 ? partyOf(world, place, ref!.slice(bar + 1)) : null;
  return {
    kind: "gate",
    ref: placeGateRef(place.town),
    lotRef: placeLotRef(place.town, PLACE_AT.square),
    name: "At the gate",
    icon: "🚪",
    shut,
    orderWords: `${away ? `${away} turned away at its gate this year. ` : ""}${
      shut
        ? `Its gate is shut to newcomers ${byOrder(place, "gate")}: those who come asking to live in it are turned away, and go on to another of its land's towns. It grows only by its own births till it is opened.`
        : "Its gate is open: those who come asking to live in it are taken in, as its land's count brings them."
    }`,
    arrivals: [...past, ...ahead].map((x) => {
      const p = came(x),
        key = gateKey(x),
        out = turned.has(key),
        id = ids.get(x) ?? null,
        n = x.day === today && x.kind !== "raiders" ? partyNow(world, place, x) : null;
      return {
        when: `${cap(placeDay(at(x)))}, ${String(x.hour).padStart(2, "0")}:00`,
        icon: GATE_ICON[x.kind],
        who: GATE_WHO[x.kind](x.count),
        words: `${p ? "came" : "to come"} from ${x.from}, ${x.why}${
          out
            ? answered.has(key)
              ? "; turned away by your word"
              : "; turned away, its gate shut"
            : ""
        }`,
        ref: x.ref,
        past: p,
        asks: GATE_ASKS.has(x.kind),
        // (U11: its own page, where it is now, and its answer.)
        party: id ? placeGateRef(place.town, id) : null,
        today: x.day === today,
        state: n ? stateOf(place, x, n).words : null,
        answer: (() => {
          const a = place.answers?.get(key);
          return a === ANSWER.in ? "in" : a === ANSWER.away ? "away" : null;
        })(),
      };
    }),
    words: all.length
      ? `This year ${all.length} ${all.length === 1 ? "comes" : "come"} to its gate, as its world sends them: its land's trade, those its world moved into its land (${askers} asking to live in the town, at its share of its land's people), envoys to its court, raiders.`
      : "No one comes to its gate this year: its land traded with no other, no one moved into it, and no envoy or raider came.",
    party: opened ? party(world, place, opened, ref!.slice(bar + 1)) : null,
  };
}

/**
 * The parties of a town's day for its view to draw passing (U11: view/gatefolk.ts), the day before's too: when each
 * comes to the gate and when it has gone, where it goes (a caravan the market place, the rest the square), whether it is
 * turned away at the gate or taken in to live, and how many of it are drawn. And raiders (U15: host/placeneighbours.ts),
 * seen coming up the road to the town's edge and no further.
 */
export function placeVisits(world: World, place: Place): PlaceVisit[] {
  const today = Math.floor(place.t / DAY),
    market = marketLot(place),
    out: PlaceVisit[] = [];
  for (const day of [today - 1, today, today + 1])
    gateOn(world, place.town, place.cell, day).forEach((x, k) => {
      if (!gateAnswerable(x.kind)) return;
      const n = partyNow(world, place, x),
        asks = GATE_ASKS.has(x.kind);
      if (n.until <= place.t - HOUR) return;
      out.push({
        id: partyId(x, k),
        ref: placeGateRef(place.town, partyId(x, k)),
        kind: x.kind,
        icon: GATE_ICON[x.kind],
        who: GATE_WHO[x.kind](x.count),
        drawn: Math.max(1, Math.min(x.count, DRAWN_MOST[x.kind] ?? DRAWN_ASKING)),
        at: n.at,
        until: n.until,
        lot: x.kind === "caravan" && market !== null ? market : PLACE_AT.square,
        turned: n.turned,
        taken: asks && !n.turned,
      });
    });
  return out.concat(townVisits(world, place));
}

/**
 * The gate's askings (U11):
 * - `place.answer`: { ref: the town, party: its name on the gate's page ("<day>.<k>"), answer: "in" | "away" | null }, the
 *   town's own order, kept in it only (bridge PLACE_KEPT_ORDERS): { ok: true } or { error: why not }.
 * - `place.visits`: { ref }: the day's parties for its view (placeVisits), or null where no town is kept.
 */
export function placeGateQueries(): Readonly<Record<string, QueryHandler>> {
  return {
    "place.answer": (world, args) => {
      const a = args as { ref?: unknown; party?: unknown; answer?: unknown } | null,
        place = typeof a?.ref === "string" ? placesOf(world)?.get(a.ref) : undefined;
      if (!place) return { error: "no town is kept" };
      const x = typeof a?.party === "string" ? partyOf(world, place, a.party) : null;
      if (!x) return { error: "no such party comes to its gate" };
      const answer = a?.answer === "in" ? ANSWER.in : a?.answer === "away" ? ANSWER.away : null;
      if (answer === null && a?.answer !== null) return { error: "answer is in, away, or null" };
      const not = answerGate(world, place, x, answer);
      return not ? { error: not.charAt(0).toLowerCase() + not.slice(1) } : { ok: true };
    },
    "place.visits": (world, args) => {
      // (Of the place kept, as it stands: asking makes none, and brings none to the moment.)
      const a = args as { ref?: unknown } | null,
        place = typeof a?.ref === "string" ? placesOf(world)?.get(a.ref) : undefined;
      return place ? placeVisits(world, place) : null;
    },
  };
}
