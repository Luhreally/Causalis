// The gate seen and answered (town mode, U11): its page lists the day's parties with where each is now, each a page of its
// own; a party answered by word before it comes (let in, turned away, or left to the gate's order) is kept with the place,
// read at its day's turn, where its line is told as answered, and where a newcomer comes, so many of those its land's count
// brings next turned away with a party turned away that asked to live in the town; an answer given and taken back changes
// nothing, the place's digest the same as its twin's never answered; the world's hash is the world never entered; the
// ledger writes each answer; a caravan's goods are priced at its land's market's own prices; and the view's parties of the
// day are told for drawing, raiders none of them.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, HOUR, YEAR, loadWorld, saveWorld, type World } from "../../src/kernel/index.ts";
import { COIN_A_UNIT, G } from "../../src/rules/index.ts";
import { marketsOf } from "../../src/sim/index.ts";
import { goodCoin } from "../../src/host/inspect/board.ts";
import {
  GATE_ASKS,
  gateArrivals,
  gateKey,
  gateLine,
  gateOn,
  type GateArrival,
} from "../../src/host/placegate.ts";
import {
  ANSWER,
  GATE_ANSWERED,
  GATE_TURNED,
  HAP,
  MICRO,
  advancePlace,
  answerGate,
  enterPlace,
  marketLot,
  placeDigest,
  placeStocks,
  type Place,
} from "../../src/host/place.ts";
import { placeInspect } from "../../src/host/placeinspect.ts";
import { placeOrdered } from "../../src/host/placepast.ts";
import {
  gateBarter,
  placeGateQueries,
  placeVisits,
  unitCoin,
} from "../../src/host/placevisitors.ts";
import {
  PLACE_AT,
  placeGateRef,
  type PlaceInspectGate,
  type PlaceVisit,
} from "../../src/bridge/index.ts";
import { PLACE_UNIVERSE, noTown, placeWorld, townWhere } from "./worlds.ts";

const copy = (w: World): World =>
  loadWorld(
    JSON.parse(JSON.stringify(saveWorld(w, "r", { universe: PLACE_UNIVERSE.name }))),
    (s) => PLACE_UNIVERSE.build(s),
    "r",
  ).world;
/** Past the year's turn: its year's parties read off the year gone whole (host/placegate.ts). */
const AT = 151 * YEAR + 2 * DAY,
  DAY0 = Math.floor(AT / DAY),
  /** The days lived. */
  DAYS = 40;
/** Those of a year who ask to live in the town, coming within the days lived, the first first. */
const askers = (w: World, town: string, cell: number): GateArrival[] =>
  gateArrivals(w, town, cell, Math.floor(DAY0 / 365)).filter(
    (x) => GATE_ASKS.has(x.kind) && x.day > DAY0 && x.day < DAY0 + DAYS - 5,
  );
const live = (w: World, p: Place, hours: number): void => {
  for (let h = 0; h < hours; h++) {
    w.runTo(w.now + HOUR);
    advancePlace(w, p);
  }
};
const answer = placeGateQueries()["place.answer"]!;

test("the gate's parties listed and answered: kept, read at their day's turn and where newcomers come; unset, nothing; out of the hash; in the ledger", (t) => {
  const w0 = placeWorld(151);
  w0.runTo(AT);
  const s =
    townWhere(w0, (place, w) => askers(w, place.town, place.cell).length > 0, {
      near: 600,
      least: 300,
    }) ?? noTown(t, "of three hundred with someone asking to live in it within a month");
  if (!s) return;
  const town: string = s.ref,
    quiet = copy(w0),
    wa = copy(w0),
    wb = copy(w0),
    wc = copy(w0),
    pa = enterPlace(wa, town)!,
    pb = enterPlace(wb, town)!,
    pc = enterPlace(wc, town)!,
    x = askers(wb, town, pb.cell)[0]!;
  // Its page: the day's parties first with where each is; each a page of its own, answerable before it comes.
  const page = placeInspect(wb, town, placeGateRef(town)) as PlaceInspectGate;
  assert.equal(page.kind, "gate");
  assert.equal(page.party, null);
  assert.ok(page.arrivals.length > 0);
  for (const a of page.arrivals) {
    assert.ok(a.when && a.who && a.words, JSON.stringify(a));
    assert.ok(a.party?.startsWith(placeGateRef(town)), "each a page of its own");
    if (a.today && a.who && !/raiders/.test(a.who))
      assert.ok(a.state, "today's say where they are");
  }
  // (A party's name: its day, and its place among its day's.)
  const id = `${x.day}.${gateOn(wb, town, pb.cell, x.day).indexOf(x)}`,
    own = (w: World) => (placeInspect(w, town, placeGateRef(town, id)) as PlaceInspectGate).party!,
    ahead = page.arrivals.filter((a) => !a.past);
  if (ahead.length < 8)
    assert.ok(
      ahead.some((a) => a.party === placeGateRef(town, id)),
      "the asking party listed among those to come",
    );
  assert.equal(own(wb).state, "coming");
  assert.equal(own(wb).answerable, true);
  assert.equal(own(wb).answer, null);
  assert.ok(!/undefined|NaN/.test(JSON.stringify(own(wb))), JSON.stringify(own(wb)));
  // Answered: kept with the place by its key; unset in its twin. Given and taken back: as never given.
  assert.deepEqual(answer(wb, { ref: town, party: id, answer: "away" }), { ok: true });
  assert.equal(pb.answers?.get(gateKey(x)), ANSWER.away);
  assert.equal(own(wb).answer, "away");
  assert.equal(pa.answers, undefined);
  assert.deepEqual(answer(wc, { ref: town, party: id, answer: "in" }), { ok: true });
  assert.deepEqual(answer(wc, { ref: town, party: id, answer: null }), { ok: true });
  assert.equal(pc.answers, undefined, "taken back: none kept");
  assert.ok("error" in (answer(wb, { ref: town, party: id, answer: "maybe" }) as object));
  // The ledger writes it, in words of whom.
  const line = placeOrdered(wb, pb, "place.answer", { party: id, answer: "away" });
  assert.ok(
    line.words.startsWith("Turned away ") && line.words.endsWith(`from ${x.from} at the gate`),
    line.words,
  );
  assert.match(placeOrdered(wb, pb, "place.answer", { party: id, answer: "in" }).words, /^Let in /);
  pb.ledger = undefined;
  // Lived on: at its day's turn its line is told turned away by word; its twin's as its open gate has it.
  for (const [w, p] of [
    [wa, pa],
    [wb, pb],
    [wc, pc],
  ] as const)
    live(w, p, DAYS * 24);
  const told = (p: Place) => {
    const k = p.gates?.indexOf(gateLine(x)) ?? -1;
    return p.log.find((y) => y.what === HAP.gate && y.a === k && Math.floor(y.t / DAY) === x.day);
  };
  assert.ok(told(pb) && told(pa), "told on its day in both");
  assert.equal(told(pb)!.b & (GATE_TURNED | GATE_ANSWERED), GATE_TURNED | GATE_ANSWERED);
  assert.equal(told(pb)!.b & (GATE_TURNED - 1), x.count);
  assert.equal(told(pa)!.b & GATE_ANSWERED, 0, "its twin's never answered");
  // Where newcomers come: as many of those its land's count brought after it turned away, as its twin took in.
  const after = (p: Place) =>
      p.log.filter((y) => y.what === HAP.came && Math.floor(y.t / DAY) >= x.day).length,
    away = (p: Place) =>
      p.log
        .filter(
          (y) =>
            y.what === HAP.gate &&
            y.b & GATE_TURNED &&
            !(y.b & GATE_ANSWERED) &&
            Math.floor(y.t / DAY) >= x.day,
        )
        .reduce((a, y) => a + (y.b & (GATE_TURNED - 1)), 0),
    owed = x.count - (pb.owe?.[0] ?? 0);
  t.diagnostic(
    `${x.kind} of ${x.count} on day ${x.day}: its twin took in ${after(pa)} after; turned away ${owed}`,
  );
  assert.equal(away(pa), 0, "its twin turned none away");
  assert.equal(away(pb), owed, "each turned away told");
  if (after(pa) > 0)
    assert.ok(owed > 0, `newcomers came to its twin after (${after(pa)}): some turned away`);
  // Unset: the twin answered and taken back is its twin never answered.
  assert.equal(placeDigest(pc), placeDigest(pa), "an answer taken back changes nothing");
  assert.notEqual(placeDigest(pb), placeDigest(pa));
  // Out of the world's hash: the world entered and answered is the world never entered.
  quiet.runTo(wb.now);
  assert.equal(JSON.stringify(wb.domainHashes()), JSON.stringify(quiet.domainHashes()));
  assert.equal(JSON.stringify(wa.domainHashes()), JSON.stringify(quiet.domainHashes()));
  // Come and gone: no answer now.
  assert.equal(own(wb).answerable, false);
  assert.match(answerGate(wb, pb, x, ANSWER.in) ?? "", /come in already/);
});

test("a caravan's goods at its land's market's prices; raiders asked nothing; the day's parties told for the view", (t) => {
  const w0 = placeWorld(151);
  w0.runTo(AT);
  const year = Math.floor(DAY0 / 365),
    s =
      townWhere(
        w0,
        (place, w) =>
          gateArrivals(w, place.town, place.cell, year).some(
            (x) => x.kind === "caravan" && (x.goods?.length ?? 0) > 0,
          ),
        { near: 600, least: 300 },
      ) ?? noTown(t, "of three hundred whose land trades");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!,
    all = gateArrivals(w, s.ref, place.cell, year),
    x = all.find((a) => a.kind === "caravan" && (a.goods?.length ?? 0) > 0)!,
    b = gateBarter(w, place, x)!,
    m = marketsOf(w).get(place.cell)!,
    held = placeStocks(place);
  assert.ok(b && b.brings.length > 0, "what it brings told");
  for (const g of [...b.brings, ...b.wants]) {
    const price = m.price[g.good]!;
    assert.equal(g.price, unitCoin(w, price, g.good), "its land's market's price, a unit");
    assert.equal(
      g.price,
      g.good === G.grain ? COIN_A_UNIT * goodCoin(w, price, g.good) : price * COIN_A_UNIT,
    );
    assert.ok(Math.abs(g.coin - g.n * g.price) < 1e-9, "as many as it brings at it");
    assert.equal(g.held, held[g.good]! / MICRO, "what the town holds of it");
    assert.ok(!/NaN|undefined/.test(g.words), g.words);
  }
  assert.deepEqual(
    b.brings.map((g) => g.good),
    x.goods!.map((g) => g.good),
  );
  assert.match(b.words, /No deal is struck at the gate/);
  // Raiders, where any come, are asked nothing.
  const raid = all.find((a) => a.kind === "raiders");
  if (raid) assert.match(answerGate(w, place, raid, ANSWER.away) ?? "", /fought/);
  // The view's: the day's parties but raiders, a caravan to the market's door where it has one, each its times.
  const visits: PlaceVisit[] = placeVisits(w, place),
    market = marketLot(place);
  for (const v of visits) {
    assert.notEqual(v.kind, "raiders");
    assert.ok(v.until > v.at && v.drawn >= 1 && v.drawn <= 4, JSON.stringify(v));
    assert.equal(v.lot, v.kind === "caravan" && market !== null ? market : PLACE_AT.square);
    assert.ok(v.ref.startsWith(placeGateRef(s.ref)));
  }
  assert.deepEqual(placeGateQueries()["place.visits"]!(w, { ref: s.ref }), visits);
});

test("a party turned away before the year's turn: as many of the newcomers its land's count brings across it are turned away, its twin taking them in", (t) => {
  // (Newcomers come mostly as a year's turn brings its land's count: a party of the year's last days, answered before it.)
  const at = 151 * YEAR - 6 * DAY,
    d0 = Math.floor(at / DAY),
    asking = (w: World, town: string, cell: number) =>
      gateArrivals(w, town, cell, 150).filter(
        (x) => GATE_ASKS.has(x.kind) && x.day > d0 && x.day < d0 + 6,
      ),
    w0 = placeWorld(150);
  w0.runTo(at);
  const s =
    townWhere(w0, (place, w) => asking(w, place.town, place.cell).length > 0, {
      near: 600,
      least: 300,
    }) ?? noTown(t, "of three hundred with someone asking to live in it before the year's turn");
  if (!s) return;
  const town: string = s.ref,
    wa = copy(w0),
    wb = copy(w0),
    pa = enterPlace(wa, town)!,
    pb = enterPlace(wb, town)!,
    x = asking(wb, town, pb.cell)[0]!,
    id = `${x.day}.${gateOn(wb, town, pb.cell, x.day).indexOf(x)}`;
  assert.deepEqual(answer(wb, { ref: town, party: id, answer: "away" }), { ok: true });
  live(wa, pa, 30 * 24);
  live(wb, pb, 30 * 24);
  const came = (p: Place) =>
      p.log.filter((y) => y.what === HAP.came && Math.floor(y.t / DAY) >= x.day).length,
    away = (p: Place) =>
      p.log
        .filter(
          (y) =>
            y.what === HAP.gate &&
            y.b & GATE_TURNED &&
            !(y.b & GATE_ANSWERED) &&
            Math.floor(y.t / DAY) >= x.day,
        )
        .reduce((a, y) => a + (y.b & (GATE_TURNED - 1)), 0),
    owed = x.count - (pb.owe?.[0] ?? 0);
  t.diagnostic(
    `${x.kind} of ${x.count} on day ${x.day}: its twin took in ${came(pa)} after; ${owed} turned away, ${came(pb)} taken in`,
  );
  // (A land whose count brings no one across the turn, as one did on quill 7, has no newcomer to turn away: the answer
  // is kept, and nothing of it can be read here.)
  if (came(pa) === 0) {
    t.skip("its land's count brought no newcomers across the turn");
    return;
  }
  assert.equal(owed, Math.min(x.count, owed), "no more turned away than the party");
  assert.ok(owed > 0, "some of them turned away with the party");
  assert.equal(away(pb), owed, "each turned away told");
  assert.equal(away(pa), 0, "its twin, its gate open, turned none away");
  assert.ok(came(pb) < came(pa), `the fewer taken in (${came(pb)} / ${came(pa)})`);
});
