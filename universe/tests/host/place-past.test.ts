// History and your hand (town mode, U9): a town's numbers read at each day's turn of its clock (its people, its days of
// food, their mood on average, its sick and hurt, those without a roof, the day's births and deaths), kept in a ring of
// days and a coarser one of weeks, each capped; in its save, and an old save without them loads with them empty; out of
// its world's hash and out of its digest. Its ledger: each order given it with its day and what it was, in words, yours
// or its head's, one line for one order given many; and the History page that draws them reads only.
import assert from "node:assert/strict";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { DAY, HOUR, loadWorld, packList, saveWorld, type World } from "../../src/kernel/index.ts";
import {
  PAST,
  PAST_DAYS,
  PAST_KEYS,
  PAST_WEEKS,
  PLACE_TICK,
  PlaceStore,
  advancePlace,
  enterPlace,
  placeDigest,
  placesOf,
  type Place,
} from "../../src/host/place.ts";
import { placeInspect } from "../../src/host/placeinspect.ts";
import { LEDGER_MOST, placeOrdered, placePastQueries } from "../../src/host/placepast.ts";
import { placeHistoryRef, type PlaceInspectHistory } from "../../src/bridge/index.ts";
import { PLACE_UNIVERSE, noTown, placeWorld, townWhere } from "./worlds.ts";

const copy = (w: World): World =>
  loadWorld(
    JSON.parse(JSON.stringify(saveWorld(w, "r", { universe: PLACE_UNIVERSE.name }))),
    (s) => PLACE_UNIVERSE.build(s),
    "r",
  ).world;
/**
 * The place gone on with to just past the next turn of a day (`days`: so many turns), the turn's tick lived. (A place whose
 * clock stands at a day's turn has that turn's tick still to live: the next turn is that one.)
 */
function toTurn(w: World, place: Place, days = 1): void {
  const turn = (Math.ceil(place.t / DAY) + days - 1) * DAY;
  while (w.now < turn + PLACE_TICK) {
    w.runTo(Math.min(turn + PLACE_TICK, w.now + 6 * HOUR));
    advancePlace(w, place);
  }
}
/** What the place keeps of its view's memory, to be found again unchanged. */
const memory = (place: Place): string =>
  `${placeDigest(place)}|${JSON.stringify(place.past)}|${JSON.stringify(place.ledger)}|${place.log.length}`;

test("a town's numbers are read at each day's turn, out of its world's hash and its digest", (t) => {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 400, least: 100 }) ?? noTown(t, "of a hundred");
  if (!s) return;
  const town: string = s.ref,
    w = copy(w0),
    quiet = copy(w0),
    place = enterPlace(w, town)!;
  // (A town is made a day back of now and lived to it, U9's readings with it: a day's turn may have been passed already.)
  const had = place.past?.days[0]!.length ?? 0;
  // Day by day: one reading at each turn, of that day, and none between.
  for (let d = 1; d <= 4; d++) {
    toTurn(w, place);
    const days = place.past!.days;
    assert.equal(days.length, PAST_KEYS.length);
    assert.equal(days[0]!.length, had + d, `a reading at each turn (${d})`);
    assert.equal(days[0]!.at(-1), Math.floor(place.t / DAY), "of the day just turned");
    for (const c of days) assert.equal(c.length, had + d, "every number read each time");
    const at = (k: number) => days[k]!.at(-1)!;
    // (Read at the turn's tick, before its own deaths: as many as the town holds, give or take that tick's.)
    assert.ok(Math.abs(at(PAST.people) - place.people.n) <= 3, "its people");
    assert.ok(at(PAST.food) >= 0, "its days of food");
    assert.ok(at(PAST.mood) >= -100 && at(PAST.mood) <= 100, "a mood on average");
    assert.ok(at(PAST.sick) + at(PAST.hurt) <= at(PAST.people), "its sick and hurt among them");
    assert.ok(at(PAST.bare) >= 0 && at(PAST.bare) <= at(PAST.people));
    assert.ok(at(PAST.born) >= 0 && at(PAST.died) >= 0);
    // (Between turns nothing more is read.)
    w.runTo(w.now + 6 * HOUR);
    advancePlace(w, place);
    assert.equal(place.past!.days[0]!.length, had + d, "none between the turns");
  }
  // (The days of food as the Stocks sheet reckons them: a unit of food is one person's for a month.)
  assert.deepEqual(
    place.past!.days[0],
    place.past!.days[0]!.map((_, k) => place.past!.days[0]![0]! + k),
    "a day each, in order",
  );
  t.diagnostic(
    `${town}: ${PAST_KEYS.map((k, i) => `${k} ${place.past!.days[i]!.join(",")}`).join("; ")}`,
  );
  // Its week so far, one row: its numbers as at its latest day, its births and deaths of all its days.
  const weeks = place.past!.weeks,
    days = place.past!.days,
    weekOf = (d: number) => Math.floor(d / 7);
  assert.equal(weeks[0]!.length, new Set(days[0]!.map(weekOf)).size, "a row a week");
  const lastWeek = weekOf(days[0]!.at(-1)!),
    inIt = days[0]!.map((d, k) => (weekOf(d) === lastWeek ? k : -1)).filter((k) => k >= 0);
  assert.equal(
    weeks[PAST.born]!.at(-1),
    inIt.reduce((n, k) => n + days[PAST.born]![k]!, 0),
  );
  assert.equal(weeks[PAST.people]!.at(-1), days[PAST.people]!.at(-1));
  // Out of the world's hash: the world entered and lived is the world never entered.
  quiet.runTo(w.now);
  assert.equal(JSON.stringify(w.domainHashes()), JSON.stringify(quiet.domainHashes()));
  // And out of the place's digest (tools/place-ab.ts reads it): the same with them as without.
  assert.equal(placeDigest(place), placeDigest({ ...place, past: undefined, ledger: undefined }));
});

test("the rings are capped: two years of days, ten years of weeks, the oldest let go", (t) => {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 400, least: 100 }) ?? noTown(t, "of a hundred");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!,
    // (The day of its next turn: full rings of days and weeks gone before it.)
    today = Math.ceil(place.t / DAY),
    days = PAST_KEYS.map((_, k) =>
      Array.from({ length: PAST_DAYS }, (_, i) => (k === 0 ? today - PAST_DAYS + i : 5)),
    ),
    weeks = PAST_KEYS.map((_, k) =>
      Array.from({ length: PAST_WEEKS }, (_, i) =>
        k === 0 ? (Math.floor(today / 7) - PAST_WEEKS + i) * 7 : 5,
      ),
    );
  place.past = { days, weeks };
  toTurn(w, place);
  const p = place.past!;
  for (const c of p.days) assert.equal(c.length, PAST_DAYS, "days capped");
  for (const c of p.weeks) assert.equal(c.length, PAST_WEEKS, "weeks capped");
  assert.equal(p.days[0]!.at(-1), today, "the newest kept");
  assert.equal(p.days[0]![0], today - PAST_DAYS + 1, "the oldest let go");
  // The ledger too.
  for (let k = 0; k < LEDGER_MOST + 15; k++)
    placeOrdered(w, place, "place.hold", { months: k % 2 ? 1 : 2 });
  assert.equal(place.ledger!.length, LEDGER_MOST, "the ledger capped");
});

test("kept through a save; a save from before them loads with none; how many bytes two years add", (t) => {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 400, least: 100 }) ?? noTown(t, "of a hundred");
  if (!s) return;
  const town: string = s.ref,
    w = copy(w0),
    place = enterPlace(w, town)!;
  toTurn(w, place, 2);
  placeOrdered(w, place, "place.gate", { shut: true });
  const back = copy(w),
    kept = placesOf(back)!.get(town)!;
  assert.deepEqual(kept.past, place.past, "its history kept");
  assert.deepEqual(kept.ledger, place.ledger, "its ledger kept");
  assert.equal(placeDigest(kept), placeDigest(place));
  // (Copies, not the same lists: a place gone on with from the save does not move the one it was saved from.)
  assert.notEqual(kept.past!.days[0], place.past!.days[0]);
  // A save from before U9: neither kept, and it loads with them empty, its digest as it was.
  const from = new PlaceStore();
  from.places.push(place);
  const saved = JSON.parse(JSON.stringify(from.save())) as { places: Record<string, unknown>[] };
  assert.ok("past" in saved.places[0]! && "ledger" in saved.places[0]!);
  delete saved.places[0]!.past;
  delete saved.places[0]!.ledger;
  const into = new PlaceStore();
  into.load(saved);
  const old = into.places[0]!;
  assert.equal(old.past, undefined);
  assert.equal(old.ledger, undefined);
  assert.equal(placeDigest(old), placeDigest(place));
  // (Nor does one whose lists do not read whole: none kept, nothing broken.)
  const bad = new PlaceStore();
  bad.load({ places: [{ ...saved.places[0]!, past: { days: [[1, 2]], weeks: [] } }] });
  assert.equal(bad.places[0]!.past, undefined);
  // Its bytes: two years of days and their weeks, of numbers as a town's move, packed as a save packs a place's.
  let x = 300,
    f = 400,
    m = 20;
  const rows = PAST_KEYS.map(() => [] as number[]),
    weeks = PAST_KEYS.map(() => [] as number[]);
  for (let d = 0; d < PAST_DAYS; d++) {
    x += (d * 7) % 5 === 0 ? 1 : 0;
    f = Math.max(0, f + ((d * 13) % 9) - 4);
    m = Math.max(-100, Math.min(100, m + ((d * 11) % 5) - 2));
    const row = [
      54_000 + d,
      x,
      f,
      m,
      (d * 3) % 4,
      d % 3 === 0 ? 1 : 0,
      0,
      d % 9 === 0 ? 1 : 0,
      d % 11 === 0 ? 1 : 0,
    ];
    row.forEach((v, k) => rows[k]!.push(v));
    if (d % 7 === 0) row.forEach((v, k) => weeks[k]!.push(v));
  }
  const two = { ...place, past: { days: rows, weeks } },
    a = new PlaceStore(),
    b = new PlaceStore();
  a.places.push(two);
  b.places.push({ ...place, past: undefined, ledger: undefined });
  const size = (st: PlaceStore) => {
      const text = JSON.stringify(packList([st.save()]));
      return { text: text.length, gz: gzipSync(text).length };
    },
    sa = size(a),
    sb = size(b);
  t.diagnostic(
    `two years of a town's history adds ${sa.text - sb.text} bytes to its save packed (${sa.gz - sb.gz} gzipped); a ledger of ${LEDGER_MOST} orders at most besides`,
  );
  assert.ok(sa.text - sb.text < 24_000, "two years kept small");
});

test("an order given is written into the ledger with its day and its words, yours or the head's", (t) => {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 400, least: 100 }) ?? noTown(t, "of a hundred");
  if (!s) return;
  const town: string = s.ref,
    w = copy(w0),
    place = enterPlace(w, town)!,
    ask = placePastQueries()["place.ordered"]!;
  // (A reading at the day's turn first: the day the order is given has its numbers as they stood.)
  toTurn(w, place);
  const day = Math.floor(place.t / DAY);
  // As the page asks it once the world has taken the command.
  w.runTo(w.submit("place.gate", { town, shut: true }).t);
  const line = ask(w, { ref: town, type: "place.gate", args: { shut: true } }) as {
    t: number;
    words: string;
    by: number;
  };
  assert.equal(line.words, "Shut the gate to newcomers");
  assert.equal(Math.floor(line.t / DAY), day, "with its day");
  assert.equal(line.by, 0, "yours");
  // Its head's, marked as theirs.
  ask(w, { ref: town, type: "place.respond", args: { what: "firebreaks", on: true }, head: true });
  assert.equal(place.ledger!.at(-1)!.by, 1);
  assert.equal(place.ledger!.at(-1)!.words, "Held the town to a fire watch");
  assert.ok(place.ledger!.at(-1)!.head, "the head's name kept with it");
  // One order given to many: one line, counted.
  const ids = [0, 1, 2].map((i) => place.people.id[i]!);
  ask(w, { ref: town, type: "place.draft", args: { person: ids[0], at: -4 }, ids });
  assert.match(place.ledger!.at(-1)!.words, /^Drafted 3 people at the walls/);
  assert.equal(place.ledger!.at(-1)!.n, 3);
  // One after another down the grid, the same day: folded into one line.
  for (const id of ids)
    ask(w, { ref: town, type: "place.prio", args: { person: id, kinds: [3, 0, 0, 0, 0, 0] } });
  assert.equal(place.ledger!.at(-1)!.words, "Set the work priorities of 3 people");
  const lines = place.ledger!.length;
  // Each kind of order told in words.
  for (const [type, args, words] of [
    ["place.bill", { good: 0, until: 20 }, /^Billed .+: keep 20 made$/],
    ["place.hold", { months: 2 }, /^Held 2 months of food back in the granary$/],
    ["place.gate", { shut: null }, /^Opened the gate to newcomers$/],
    ["town.ask", { kind: "raise", what: "walls" }, /^Asked the town to raise its walls$/],
    ["place.respond", { what: "quarantine", on: false }, /^Let the sick kept apart go$/],
  ] as const) {
    ask(w, { ref: town, type, args });
    assert.match(place.ledger!.at(-1)!.words, words, type);
  }
  assert.equal(place.ledger!.length, lines + 5, "a line each");
  // On the History page, the latest first, with its day; and how a number moved in the days after, never why.
  toTurn(w, place, 3);
  const x = placeInspect(w, town, placeHistoryRef(town)) as PlaceInspectHistory;
  assert.equal(x.orders.length, place.ledger!.length);
  assert.equal(x.orders.at(-1)!.words, "Shut the gate to newcomers");
  assert.equal(x.orders.at(-1)!.day, day);
  assert.match(x.orders.at(-1)!.by, /You/);
  assert.match(x.orders.find((o) => o.head)!.by, /head/);
  const gate = x.orders.at(-1)!;
  assert.match(
    gate.after ?? "",
    /^People \d+ → \d+ in the \d+ days? after\.$/,
    gate.after ?? "none",
  );
  for (const o of x.orders)
    assert.ok(!/because|caused|due to/i.test(o.after ?? ""), "no cause claimed");
  t.diagnostic(
    x.orders
      .map((o) => `${o.when} · ${o.by}: ${o.words}${o.after ? ` (${o.after})` : ""}`)
      .join(" | "),
  );
});

test("the History page draws each number over the range asked, and reads only", (t) => {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 400, least: 100 }) ?? noTown(t, "of a hundred");
  if (!s) return;
  const town: string = s.ref,
    w = copy(w0),
    place = enterPlace(w, town)!,
    first = placeInspect(w, town, placeHistoryRef(town)) as PlaceInspectHistory;
  assert.equal(first.kind, "history");
  assert.ok(first.few, "says it has too little to draw yet");
  toTurn(w, place, 3);
  placeOrdered(w, place, "place.gate", { shut: true });
  // (Readings older than the year, to tell the ranges apart.)
  const p = place.past!,
    today = Math.floor(place.t / DAY);
  for (let d = 400; d >= 4; d--) {
    p.days[0]!.unshift(today - d);
    for (let k = 1; k < PAST_KEYS.length; k++) p.days[k]!.unshift(k === PAST.people ? 100 : 1);
  }
  const before = memory(place);
  for (const [range, most] of [
    [undefined, 30],
    ["30", 30],
    ["year", 365],
    ["all", 405],
  ] as const) {
    const ref = placeHistoryRef(town, range),
      x = placeInspect(w, town, ref) as PlaceInspectHistory;
    assert.equal(x.ref, ref, "its ref the one asked by");
    assert.equal(x.range, range ?? "30");
    assert.deepEqual(
      x.ranges.map((r) => r.key),
      ["30", "year", "all"],
    );
    assert.equal(x.few, null);
    assert.deepEqual(
      x.charts.map((c) => c.key),
      ["people", "food", "mood", "ill", "bare", "vital"],
    );
    for (const c of x.charts) {
      assert.ok(c.label && c.unit && c.last && c.words, `${c.key}: said in words`);
      for (const l of c.lines) {
        assert.ok(l.points.length >= 2 && l.points.length <= most, `${c.key} over ${range}`);
        assert.ok(l.points.every((q) => q.x > today - most && q.x <= today));
      }
    }
    assert.equal(x.charts[1]!.lines[0]!.points.at(-1)!.y, p.days[PAST.food]!.at(-1)! / 10);
    t.diagnostic(`${range ?? "none"}: ${x.charts.map((c) => `${c.label} ${c.last}`).join("; ")}`);
  }
  assert.equal(
    memory(place),
    before,
    "read only: the place, its history and its ledger as they were",
  );
});
