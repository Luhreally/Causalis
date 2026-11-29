// Schedules and the town's own kinds of work (town mode, U10): each of a town's people may be given their hours (at work,
// free, asleep, or as they would) and their healing and cooking set (who is its healer, who cooks at each hearth), kept
// with the place in the town only, out of its world's hash. Unset, the town decides exactly as it did; set, they are read
// at a person's turn and where the town chooses its healer and its cooks. Make healer puts one to tend; the ledger writes
// each order in words; a save keeps them and an old save loads with none.
import assert from "node:assert/strict";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { DAY, HOUR, loadWorld, packList, saveWorld, type World } from "../../src/kernel/index.ts";
import { OCC } from "../../src/rules/index.ts";
import { lifeOf } from "../../src/sim/index.ts";
import {
  ACT,
  HOURS,
  OWN,
  PLACE_TICK,
  PlaceStore,
  WHY,
  advancePlace,
  enterPlace,
  hourAt,
  hoursOf,
  ownOf,
  ownRank,
  placeCook,
  placeDayOf,
  placeDayStrip,
  placeDigest,
  placeHealer,
  placeIndexOf,
  placePin,
  placesOf,
  type Place,
} from "../../src/host/place.ts";
import {
  healerNot,
  hoursWords,
  makeHealer,
  placeHoursQueries,
  setPlaceHours,
  setPlaceOwn,
} from "../../src/host/placehours.ts";
import { placeOrdered } from "../../src/host/placepast.ts";
import { whyWords, workSheet } from "../../src/host/placeplan.ts";
import { inspectPerson } from "../../src/host/placeinspect.ts";
import { GLOSSARY, HELP } from "../../src/host/placehelp.ts";
import { PLACE_UNIVERSE, noTown, placeWorld, townWhere } from "./worlds.ts";

const copy = (w: World): World =>
  loadWorld(
    JSON.parse(JSON.stringify(saveWorld(w, "r", { universe: PLACE_UNIVERSE.name }))),
    (s) => PLACE_UNIVERSE.build(s),
    "r",
  ).world;
/** The place lived on so many ticks, a tick at a time, as the page watches it; `each` asked after every one. */
function live(w: World, place: Place, ticks: number, each?: () => void): void {
  for (let k = 0; k < ticks; k++) {
    w.runTo(w.now + PLACE_TICK);
    advancePlace(w, place);
    each?.();
  }
}
/** The place lived on so many hours, an hour at a time. */
function hours(w: World, place: Place, n: number): void {
  for (let k = 0; k < n; k++) {
    w.runTo(w.now + HOUR);
    advancePlace(w, place);
  }
}
const grownAt = (w: World, place: Place, i: number) =>
  (place.t / DAY - place.people.born[i]!) / 365 >= lifeOf(w).adulthood;
/** One of the town's grown hands at a trade, well, held by no order, not its healer (-1: none). */
function handOf(w: World, place: Place, not: readonly number[] = []): number {
  const p = place.people;
  for (let i = 0; i < p.n; i++) {
    const o = p.sexOcc[i]! & 15;
    if (o !== OCC.farmer && o !== OCC.herder && o !== OCC.crafter && o !== OCC.trader) continue;
    if (p.health[i] || p.ill[i] || p.bound[i] || p.id[i] === place.healer) continue;
    if (!grownAt(w, place, i) || not.includes(p.id[i]!)) continue;
    return i;
  }
  return -1;
}
/** A day of hours from runs of [from, to, sign] (to past from; the rest as they would). */
function day(...runs: (readonly [number, number, string])[]): string {
  const out = [..."........................"];
  for (const [a, b, c] of runs) for (let h = a; h < b; h++) out[((h % 24) + 24) % 24] = c;
  return out.join("");
}

test("unset, the town decides as it did; set for no one of it, the same; out of the world's hash", (t) => {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 300, least: 100 }) ?? noTown(t, "of a hundred");
  if (!s) return;
  const a = copy(w0),
    b = copy(w0),
    pa = enterPlace(a, s.ref)!,
    pb = enterPlace(b, s.ref)!;
  assert.equal(placeDigest(pa), placeDigest(pb), "entered alike");
  // (Hours and the town's own work set for one who is none of the town: every turn asks, and finds none set for them.)
  setPlaceHours(pb, 987_654_321, "s".repeat(24));
  pb.own = new Map([[987_654_321, (1 << (3 * OWN.healing)) | (4 << (3 * OWN.cooking))]]);
  // (And set for one of it, then let go: nothing of it left.)
  const one = pb.people.id[0]!;
  setPlaceHours(pb, one, day([0, 24, "w"]));
  setPlaceHours(pb, one, null);
  assert.equal(pb.hours!.size, 1, "only the stranger's left");
  hours(a, pa, 50);
  hours(b, pb, 50);
  // (Those of no one of it let go of at the day's turn.)
  assert.equal(pb.hours, undefined, "let go of at the day's turn");
  assert.equal(pb.own, undefined);
  assert.equal(placeDigest(pa), placeDigest(pb), "lived alike");
  // Set for real, and lived: the world is the world never entered (the place is no part of its hash).
  const c = copy(w0),
    quiet = copy(w0),
    pc = enterPlace(c, s.ref)!,
    i = handOf(c, pc);
  assert.ok(i >= 0, "a hand of the town");
  setPlaceHours(pc, pc.people.id[i]!, day([22, 30, "s"], [9, 13, "f"]));
  setPlaceOwn(pc, pc.people.id[i]!, OWN.cooking, 3);
  hours(c, pc, 30);
  quiet.runTo(c.now);
  assert.equal(JSON.stringify(c.domainHashes()), JSON.stringify(quiet.domainHashes()));
});

test("hours set make one sleep, be free and work in those hours, and are read at their turn", (t) => {
  const w0 = placeWorld(150),
    // (A town with an hour lit after its working day, for the hours of work it would not otherwise give.)
    s =
      townWhere(
        w0,
        (place, w) => {
          const i = handOf(w, place);
          return i >= 0 && placeDayStrip(w, place, i).includes("play");
        },
        { near: 300, least: 100 },
      ) ?? noTown(t, "with an hour lit after its working day");
  if (!s) return;
  const a = copy(w0),
    b = copy(w0),
    pa = enterPlace(a, s.ref)!,
    pb = enterPlace(b, s.ref)!,
    i0 = handOf(b, pb),
    id = pb.people.id[i0]!,
    // (Followed at a stride too: one hand of the town not looked to in full.)
    j0 = handOf(b, pb, [id]),
    jd = j0 >= 0 ? pb.people.id[j0]! : -1;
  // (Each followed in full on both, so each tick is a turn of theirs.)
  for (const p of [pa, pb]) placePin(p, id, -1);
  // (To the start of the next day: one whole day of their hours lived.)
  const start = (Math.floor(pb.t / DAY) + 1) * DAY;
  hours(a, pa, Math.round((start - pa.t) / HOUR));
  hours(b, pb, Math.round((start - pb.t) / HOUR));
  const d = placeDayOf(b, pb, pb.t + HOUR),
    from = Math.ceil(d.from),
    sleep = [from + 1, from + 3] as const,
    free = [from + 3, from + 5] as const,
    // (The hours lit after their working day, as their day unset has them: at play.)
    lit = placeDayStrip(b, pb, placeIndexOf(pb, id)).flatMap((x, h) =>
      x === "play" && h >= free[1] ? [h] : [],
    ),
    rest = d.rest !== null,
    set = day(
      [sleep[0], sleep[1], "s"],
      [free[0], free[1], "f"],
      ...lit.map((h) => [h, h + 1, "w"] as const),
    );
  setPlaceHours(pb, id, set);
  if (jd >= 0) setPlaceHours(pb, jd, day([sleep[0], sleep[1], "s"]));
  assert.equal(hoursOf(pb, id), set);
  const tally = {
      sleptA: 0,
      sleptB: 0,
      sleepN: 0,
      freeA: 0,
      freeB: 0,
      freeN: 0,
      workA: 0,
      workB: 0,
      workN: 0,
    },
    folk = { slept: 0, n: 0 },
    at = (p: Place, who: number) => placeIndexOf(p, who),
    working = (p: Place, k: number) =>
      p.people.act[k] === ACT.work || p.people.act[k] === ACT.carry || p.people.act[k] === ACT.haul;
  let why = "";
  for (let k = 0; k < 144; k++) {
    live(a, pa, 1);
    live(b, pb, 1);
    const h = hourAt(pb.t - PLACE_TICK / 2),
      ka = at(pa, id),
      kb = at(pb, id);
    if (ka < 0 || kb < 0) break;
    // (The first tick of each run let go of: one at work walks home first.)
    const into = (r: readonly [number, number]) =>
      h >= r[0] && h < r[1] && !(h === r[0] && pb.t % HOUR < 2 * PLACE_TICK);
    if (into(sleep)) {
      tally.sleepN++;
      if (pa.people.act[ka] === ACT.sleep) tally.sleptA++;
      if (pb.people.act[kb] === ACT.sleep) tally.sleptB++;
      if (pb.people.why[kb] === WHY.hours && !why) why = whyWords(b, pb, kb);
      const kj = jd >= 0 ? at(pb, jd) : -1;
      if (kj >= 0) {
        folk.n++;
        if (pb.people.act[kj] === ACT.sleep || pb.people.eta[kj]) folk.slept++;
      }
    }
    if (into(free)) {
      tally.freeN++;
      if (working(pa, ka)) tally.freeA++;
      if (!working(pb, kb)) tally.freeB++;
    }
    if (lit.includes(h)) {
      tally.workN++;
      if (working(pa, ka)) tally.workA++;
      if (working(pb, kb) || pb.people.eta[kb]) tally.workB++;
    }
  }
  t.diagnostic(JSON.stringify({ tally, folk, lit, from }));
  assert.ok(tally.sleepN > 0 && tally.freeN > 0, "the hours were lived");
  assert.ok(tally.sleptB >= 0.7 * tally.sleepN, "asleep in the hours set for sleep");
  assert.ok(tally.freeB >= 0.7 * tally.freeN, "at no work in the hours set free");
  // (Unset, in their working day, they work; on a day of rest there is none to compare with.)
  if (!rest) {
    assert.ok(tally.sleptA <= 0.3 * tally.sleepN, "and not, unset, in their working day");
    assert.ok(tally.freeA > tally.freeN - tally.freeB, "where unset they work");
  }
  if (tally.workN > 0) assert.ok(tally.workB > tally.workA, "at work in the lit hours set for it");
  if (folk.n > 0)
    assert.ok(folk.slept >= 0.5 * folk.n, "one followed at a stride sleeps in theirs too");
  assert.match(why, /Their hours, as you set them, say asleep/);
  // Their page says them; their day shows them.
  const x = inspectPerson(b, pb, id)!;
  assert.ok(x.kind === "person");
  if (x.kind === "person") {
    assert.equal(x.hours, set);
    assert.match(x.hoursWords, /^Asleep|^Free|^Work/);
    assert.equal(x.day[sleep[0]], "home");
    assert.equal(x.day[free[0]], "play");
  }
});

test("the town's own healing says who its healer is; cooking, who cooks; Make healer puts one to tend", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, (place) => !!place.matched.healer, { near: 300, least: 100 }) ??
      noTown(t, "whose land knows herb-lore");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!;
  hours(w, place, 2);
  const was = placeHealer(place).i;
  assert.ok(was >= 0, "a healer chosen");
  // Healing set first for another: the town chooses again, and it is them.
  const i = handOf(w, place),
    id = place.people.id[i]!;
  setPlaceOwn(place, id, OWN.healing, 3);
  assert.equal(ownOf(place, id, OWN.healing), 3);
  hours(w, place, 1);
  assert.equal(place.healer, id, "the one set first is its healer");
  // Never: never its healer.
  setPlaceOwn(place, id, OWN.healing, 0);
  hours(w, place, 1);
  assert.notEqual(place.healer, id, "one set to never is not");
  assert.ok(place.healer !== undefined, "another is");
  // Make healer: first, and its healer at once, and kept so.
  const j = handOf(w, place, [id, place.healer!]),
    jd = place.people.id[j]!;
  assert.equal(healerNot(w, place, j), null);
  const ask = placeHoursQueries();
  assert.deepEqual(ask["place.healer"]!(w, { ref: s.ref, person: jd }), { ok: true });
  assert.equal(place.healer, jd);
  assert.equal(ownOf(place, jd, OWN.healing), 3);
  hours(w, place, 6);
  assert.equal(place.healer, jd, "kept its healer");
  // (And put to tend: one of the town lying abed at home with a wound dressed that festers, by day, and they go to it.
  // By its own light: on a world whose sun stands elsewhere at ten its healer is still asleep, and a dressed wound does
  // not wake them. So from ten, on to an hour they are awake.)
  hours(w, place, (34 - hourAt(place.t)) % 24);
  for (let k = 0; k < 24 && place.people.act[placeIndexOf(place, jd)] === ACT.sleep; k++)
    hours(w, place, 1);
  const q = handOf(w, place, [jd]);
  assert.ok(
    q >= 0 && place.houses.home[place.people.house[q]!]! >= 0,
    "one of the town with a home",
  );
  place.people.health[q] = 1;
  place.people.ill[q] = 3 * 144;
  // (A wound dressed, festering: FESTER_DRESSED with a load of ten.)
  place.people.fester[q] = 128 | 10;
  let tended = 0;
  live(w, place, 18, () => {
    const h = placeIndexOf(place, jd);
    if (h >= 0 && place.people.why[h] === WHY.tend) tended++;
  });
  assert.ok(tended > 0, `the healer made went to the hurt (${tended} ticks)`);
  // A child cannot be made it, nor one abed; their page says why.
  const child = [...Array(place.people.n).keys()].find((k) => !grownAt(w, place, k))!;
  const no = ask["place.healer"]!(w, { ref: s.ref, person: place.people.id[child] }) as {
    error?: string;
  };
  assert.match(no.error ?? "", /child|trade/i);
  assert.equal(place.healer, jd, "and it moves no one");
  const xi = inspectPerson(w, place, jd)!;
  assert.ok(xi.kind === "person" && xi.healer && xi.own[0] === 3);
  // On the grid: its own columns and what each row has set.
  const g = workSheet(w, place).grid;
  assert.deepEqual(
    g.own.map((x) => x.key),
    // (U18 added training and teaching.)
    ["healing", "cooking", "training", "teaching"],
  );
  const row = g.rows.find((r) => r.id === jd);
  if (row) assert.ok(row.healer && row.own[0] === 3);
  // Cooking: in a household of two grown or more, the one set first cooks from the next day's turn.
  const p = place.people;
  let h = -1,
    other = -1;
  for (let k = 0; k < p.n && h < 0; k++) {
    if (!grownAt(w, place, k) || p.health[k]) continue;
    const cook = placeCook(w, place, p.house[k]!);
    if (cook && cook !== p.id[k]) {
      h = p.house[k]!;
      other = k;
    }
  }
  if (h < 0) return void t.diagnostic("no household of two grown to cook");
  const cid = p.id[other]!;
  setPlaceOwn(place, cid, OWN.cooking, 3);
  const turn = (Math.floor(place.t / DAY) + 1) * DAY;
  hours(w, place, Math.ceil((turn - place.t) / HOUR) + 1);
  assert.equal(
    placeCook(w, place, p.house[placeIndexOf(place, cid)]!),
    cid,
    "the one set first cooks",
  );
  // Hunting is none of them: the town has nothing of it to steer.
  assert.ok(!g.own.some((x) => (x.key as string) === "hunting"));
});

test("kept through a save, out of the hash; an old save loads with none; the bytes of fifty people's hours", (t) => {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 300, least: 100 }) ?? noTown(t, "of a hundred");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!,
    ids = [0, 1, 2].map((k) => place.people.id[k]!);
  setPlaceHours(place, ids[0]!, day([22, 30, "s"], [8, 16, "w"], [16, 20, "f"]));
  setPlaceHours(place, ids[1]!, day([0, 24, "f"]));
  setPlaceOwn(place, ids[1]!, OWN.healing, 1);
  setPlaceOwn(place, ids[2]!, OWN.cooking, 0);
  const back = copy(w),
    kept = placesOf(back)!.get(s.ref)!;
  assert.equal(hoursOf(kept, ids[0]!), hoursOf(place, ids[0]!));
  assert.equal(hoursOf(kept, ids[1]!), "f".repeat(24));
  assert.equal(ownOf(kept, ids[1]!, OWN.healing), 1);
  assert.equal(ownOf(kept, ids[2]!, OWN.cooking), 0);
  assert.equal(ownOf(kept, ids[2]!, OWN.healing), null);
  assert.equal(placeDigest(kept), placeDigest(place));
  assert.notEqual(
    kept.hours!.get(ids[0]!),
    place.hours!.get(ids[0]!),
    "copies, not the same lists",
  );
  // A save from before U10: neither kept, and it loads with none, its digest as one with none set.
  const from = new PlaceStore();
  from.places.push(place);
  const saved = JSON.parse(JSON.stringify(from.save())) as { places: Record<string, unknown>[] };
  assert.ok("hours" in saved.places[0]! && "own" in saved.places[0]!);
  delete saved.places[0]!.hours;
  delete saved.places[0]!.own;
  const into = new PlaceStore();
  into.load(saved);
  const old = into.places[0]!;
  assert.equal(old.hours, undefined);
  assert.equal(old.own, undefined);
  assert.equal(placeDigest(old), placeDigest({ ...place, hours: undefined, own: undefined }));
  // Its bytes: fifty of its people with a day of hours each, and their own work set, packed as a save packs a place.
  const fifty = { ...place, hours: new Map<number, Uint8Array>(), own: new Map<number, number>() };
  for (let k = 0; k < Math.min(50, place.people.n); k++) {
    setPlaceHours(
      fifty,
      place.people.id[k]!,
      day([22, 30, "s"], [8 + (k % 3), 16, "w"], [16, 20, "f"]),
    );
    setPlaceOwn(fifty, place.people.id[k]!, k % 2 ? OWN.cooking : OWN.healing, k % 4);
  }
  const a = new PlaceStore(),
    b = new PlaceStore();
  a.places.push(fifty);
  b.places.push({ ...place, hours: undefined, own: undefined });
  const size = (st: PlaceStore) => {
      const text = JSON.stringify(packList([st.save()]));
      return { text: text.length, gz: gzipSync(text).length };
    },
    sa = size(a),
    sb = size(b);
  t.diagnostic(
    `fifty people's hours and own work add ${sa.text - sb.text} bytes to its save packed (${sa.gz - sb.gz} gzipped)`,
  );
  assert.ok(sa.text - sb.text < 4000, "kept small");
});

test("the ledger writes each of the town's own orders in words; help and the glossary name them", (t) => {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 300, least: 100 }) ?? noTown(t, "of a hundred");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!,
    who = [0, 1, 2].map((k) => place.people.id[k]!);
  const line = placeOrdered(w, place, "place.hours", {
    person: who[0],
    hours: day([22, 30, "s"], [8, 16, "w"]),
  });
  assert.match(line.words, /^Set .+'s hours: work 08:00–16:00, asleep 22:00–06:00; as they would/);
  assert.match(
    placeOrdered(w, place, "place.hours", { person: who[0], hours: null }).words,
    /^Let .+ keep their own hours again$/,
  );
  assert.match(
    placeOrdered(w, place, "place.own", { person: who[1], kind: "healing", to: 3 }).words,
    /^Set .+'s healing first$/,
  );
  assert.match(
    placeOrdered(w, place, "place.own", { person: who[1], kind: "cooking", to: null }).words,
    /^Let .+ take up cooking as they would again$/,
  );
  assert.match(
    placeOrdered(w, place, "place.healer", { person: who[2] }).words,
    /^Made .+ the town's healer$/,
  );
  // One given to many: one line, counted.
  const many = placeOrdered(
    w,
    place,
    "place.hours",
    { person: who[0], hours: day([0, 8, "s"]) },
    false,
    who,
  );
  assert.equal(many.words, "Set the hours of 3 people");
  assert.equal(many.n, 3);
  // Their words.
  assert.equal(hoursWords(null), "None set: they keep the town's day as they would.");
  assert.equal(hoursWords("f".repeat(24)), "Free all day.");
  assert.ok(
    GLOSSARY.some((g) => g.key === "schedule") && GLOSSARY.some((g) => g.key === "ownwork"),
  );
  assert.ok(HELP["tab:work"]!.can.some((c) => /Make healer/.test(c)));
  assert.ok(HELP["sheet:work"]!.numbers.some(([k]) => /Healing and Cooking/.test(k)));
  // (Asked as the page asks: a day not of hours, or a kind not the town's, refused and nothing set.)
  const ask = placeHoursQueries();
  assert.ok(
    "error" in (ask["place.hours"]!(w, { ref: s.ref, person: who[0], hours: "zzz" }) as object),
  );
  assert.ok(
    "error" in
      (ask["place.own"]!(w, { ref: s.ref, person: who[0], kind: "hunting", to: 3 }) as object),
  );
  assert.deepEqual(ask["place.hours"]!(w, { ref: s.ref, person: who[0], hours: "w".repeat(24) }), {
    ok: true,
  });
  assert.equal(hoursOf(place, who[0]!), "w".repeat(24));
  assert.equal(HOURS.work, 1);
  // (Ranked as the town chooses by them: first over second over third over as they would, and never below all.)
  for (const [to, rank] of [
    [3, 3],
    [2, 2],
    [1, 1],
    [null, 0],
    [0, -1],
  ] as const) {
    setPlaceOwn(place, who[2]!, OWN.cooking, to);
    assert.equal(ownRank(place.own?.get(who[2]!), OWN.cooking), rank, `cooking ${to}`);
    assert.equal(ownOf(place, who[2]!, OWN.cooking), to);
  }
});
