// Allowed areas (town mode, U16): a few named areas, each a set of the town's lots, and a group kept to one; read where one
// picks where to go, so their goals stay inside it over days, those for company at its nearest lot, the rest at home, and
// work outside it not done, their page saying why. Indoors (their own home) kept for the young while a fire burns, let go
// of as it is out. Nothing set, nothing changed; the world's hash the same; the ledger writes each setting; the pages say
// it; a keeping set while its head runs the town is yours on its desk, and given back it is let go.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, HOUR, loadWorld, saveWorld, type World } from "../../src/kernel/index.ts";
import { OCC } from "../../src/rules/index.ts";
import { lifeOf } from "../../src/sim/index.ts";
import {
  ACT,
  AREA_INDOORS,
  AT,
  PlaceStore,
  WHY,
  advancePlace,
  enterPlace,
  placeDigest,
  placeIndexOf,
  placesOf,
  type Place,
} from "../../src/host/place.ts";
import { placeAreaQueries, placeAreasPage } from "../../src/host/placeareas.ts";
import { inspectPerson } from "../../src/host/placeinspect.ts";
import { placeOrdered } from "../../src/host/placepast.ts";
import { peopleSheet, placeNotices, whyWords } from "../../src/host/placeplan.ts";
import { placeDesk } from "../../src/host/placedesk.ts";
import { GLOSSARY, HELP, helpTopic, placeTownPages } from "../../src/host/placehelp.ts";
import { placeModeQueries } from "../../src/host/placewatch.ts";
import { stewardTaken } from "../../src/host/steward.ts";
import { PLACE_KEPT_ORDERS, placeAreasRef } from "../../src/bridge/index.ts";
import { PLACE_UNIVERSE, noTown, placeWorld, townWhere } from "./worlds.ts";

const copy = (w: World): World =>
  loadWorld(
    JSON.parse(JSON.stringify(saveWorld(w, "r", { universe: PLACE_UNIVERSE.name }))),
    (s) => PLACE_UNIVERSE.build(s),
    "r",
  ).world;
/** The place lived on so many hours, an hour at a time, as the page watches it; `each` asked after every hour. */
function hours(w: World, place: Place, n: number, each?: () => void): void {
  for (let k = 0; k < n; k++) {
    w.runTo(w.now + HOUR);
    advancePlace(w, place);
    each?.();
  }
}
const Q = placeAreaQueries();
const ask = (w: World, type: string, args: Record<string, unknown>) =>
  Q[type]!(w, args) as { ok?: true; area?: number; error?: string };
/** Those of a place not yet grown, by their place among its people. */
const isYoung = (w: World, place: Place, i: number): boolean =>
  (place.t / DAY - place.people.born[i]!) / 365 < lifeOf(w).adulthood;
const youngOf = (w: World, place: Place): number[] => {
  const out: number[] = [];
  for (let i = 0; i < place.people.n; i++) if (isYoung(w, place, i)) out.push(i);
  return out;
};
/** A few lots of a town's homes (none of them the homes of `not`'s households): an area away from the square. */
const someHomes = (place: Place, not: readonly number[], n = 6): number[] => {
  const theirs = new Set(not.map((i) => place.houses.home[place.people.house[i]!]!)),
    out: number[] = [];
  for (const lot of place.houses.home)
    if (lot >= 0 && !theirs.has(lot) && !out.includes(lot) && out.length < n) out.push(lot);
  return out;
};
/** Whether one is where their area lets them, or going there: its lots, or their own home (or not kept: under arms, held). */
const keptIn = (place: Place, i: number, lots: ReadonlySet<number>): boolean => {
  const p = place.people,
    home = place.houses.home[p.house[i]!]!;
  if (
    p.act[i] === ACT.guard ||
    p.why[i] === WHY.held ||
    p.why[i] === WHY.labour ||
    p.why[i] === WHY.broke
  )
    return true;
  const ok = (lot: number) => lot === home || lots.has(lot);
  return ok(p.to[i]!) && (p.eta[i]! > 0 || ok(p.at[i]!));
};
// (Eight young, and three home lots with none of them in it for an area to lie away from them: on the release's rules
// first light's town nearest three hundred with eight young has young in every home.)
const town = (t: { skip: (why: string) => void }) =>
  townWhere(
    placeWorld(150),
    (place, w) => {
      const young = youngOf(w, place);
      return young.length >= 8 && someHomes(place, young).length >= 3;
    },
    { near: 300, least: 120 },
  ) ?? noTown(t, "with eight young and homes without them");

test("the young kept to an area keep to it over days: company at its nearest lot, the square never; their page says why", (t) => {
  const s = town(t);
  if (!s) return;
  const w0 = placeWorld(150),
    w = copy(w0),
    quiet = copy(w0),
    place = enterPlace(w, s.ref)!,
    other = enterPlace(quiet, s.ref)!,
    young = youngOf(w, place),
    lots = someHomes(place, young),
    set = new Set(lots);
  // (A world whose every home lot has one of the young in it, as alien first light's, where each lives alone: no area
  // lies away from them to keep them to.)
  if (lots.length < 3) {
    t.skip(`no home lot without one of the young in it: ${lots.length} of them`);
    return;
  }
  const made = ask(w, "place.area", { ref: s.ref, name: "The Hall's yard", lots });
  assert.deepEqual(made, { ok: true, area: 0 });
  assert.deepEqual(ask(w, "place.keep", { ref: s.ref, who: "young", area: 0 }), { ok: true });
  // Three days, hour by hour: every one of the young where their area lets them, or going there.
  let kept = 0,
    away = 0,
    outside = 0,
    company = 0,
    grownOut = 0;
  const ids = young.map((i) => place.people.id[i]!);
  hours(w, place, 72, () => {
    // (The grown are not kept: they go where they would, outside it too.)
    for (let i = 0; i < place.people.n; i++)
      if (!isYoung(w, place, i) && !keptIn(place, i, set)) grownOut++;
    for (const id of ids) {
      const i = placeIndexOf(place, id);
      // (One come of age meanwhile is kept no longer.)
      if (i < 0 || !isYoung(w, place, i)) continue;
      if (!keptIn(place, i, set)) outside++;
      if (place.people.why[i] === WHY.kept) kept++;
      if (place.people.act[i] === ACT.visit && set.has(place.people.at[i]!)) company++;
    }
  });
  hours(quiet, other, 72, () => {
    for (const id of ids) {
      const i = placeIndexOf(other, id);
      if (i >= 0 && !keptIn(other, i, set)) away++;
    }
  });
  t.diagnostic(
    `${young.length} young: ${kept} hours kept from somewhere, ${company} keeping company in the area; unkept, ${away} hours outside it`,
  );
  assert.equal(outside, 0, "none of the young outside their area");
  assert.ok(away > 0, "unkept, the young go outside it: the keeping fired");
  assert.ok(kept > 0, "some kept from where they meant to go");
  // Their page: kept by your order, the area named, and what it kept them from.
  const one = ids
    .map((id) => placeIndexOf(place, id))
    .find((i) => i >= 0 && place.people.why[i] === WHY.kept);
  if (one !== undefined) {
    assert.match(
      whyWords(w, place, one),
      /^Kept to The Hall's yard by your order: .+ lies outside it/,
    );
    const page = inspectPerson(w, place, place.people.id[one]!)!;
    assert.match(
      page.kept!.words,
      /^Kept to The Hall's yard by your order \(the young are kept so\)/,
    );
    assert.equal(page.kept!.ref, placeAreasRef(s.ref));
  }
  // The People sheet: each row's area, and who keeps to which.
  const sheet = peopleSheet(w, place, null, 60);
  assert.match(sheet.kept ?? "", /^The young kept to The Hall's yard, by your order/);
  assert.deepEqual(sheet.areas, [{ k: 0, name: "The Hall's yard" }]);
  const row = sheet.rows.find((r) => r.young);
  if (row) assert.equal(row.kept, "The Hall's yard");
  assert.ok(grownOut > 0, "the grown go where they would");
});

test("everyone kept to an area off the fields: work outside it is not done, and their page says so", (t) => {
  const s = town(t);
  if (!s) return;
  const w = copy(placeWorld(150)),
    place = enterPlace(w, s.ref)!,
    lots = someHomes(place, [], 12),
    p = place.people,
    farmer = [...Array(p.n).keys()].find((i) => (p.sexOcc[i]! & 15) === OCC.farmer);
  if (farmer === undefined) return void t.skip("no farmer in the town");
  ask(w, "place.area", { ref: s.ref, name: "Home streets", lots });
  assert.deepEqual(ask(w, "place.keep", { ref: s.ref, who: "all", area: 0 }), { ok: true });
  const id = p.id[farmer]!;
  let atFields = 0,
    notDone = "";
  hours(w, place, 30, () => {
    for (let i = 0; i < p.n; i++)
      if (p.at[i] === AT.fields && p.eta[i] === 0 && p.why[i] !== WHY.labour) atFields++;
    const i = placeIndexOf(place, id);
    if (i >= 0 && p.why[i] === WHY.kept && p.work[i] === AT.fields) notDone = whyWords(w, place, i);
  });
  assert.equal(atFields, 0, "no one at the fields");
  if (notDone) assert.match(notDone, /their work at the fields lies outside it, so it is not done/);
  const i = placeIndexOf(place, id);
  if (i >= 0) {
    const page = inspectPerson(w, place, id)!;
    assert.match(page.kept!.words, /^Kept to Home streets by your order \(everyone is kept so\)/);
  }
});

test("the young kept indoors while a fire burns: at home through it, and let go as it is out", (t) => {
  const s = town(t);
  if (!s) return;
  const w = copy(placeWorld(150)),
    place = enterPlace(w, s.ref)!,
    young = youngOf(w, place).map((i) => place.people.id[i]!);
  // (No fire: the keeping for one is refused, and nothing is kept.)
  assert.match(
    ask(w, "place.keep", { ref: s.ref, who: "young", area: AREA_INDOORS, while: "fire" }).error ??
      "",
    /no fire burns/,
  );
  assert.equal(place.areas, undefined);
  // A fire, as a strike leaves one: burning for six hours at a home's lot. Its alert's key keeps the young indoors.
  const lot = place.houses.home.find((x) => x >= 0)!;
  place.fire = [lot, place.t + 6 * HOUR, 0];
  const alert = placeNotices(w, place).find((n) => n.key.startsWith("fire"));
  assert.ok(alert?.act, "the fire's alert has its key");
  assert.equal(alert!.act!.words, "Keep the young indoors");
  assert.deepEqual(ask(w, "place.keep", { ref: s.ref, ...alert!.act!.args }), { ok: true });
  assert.equal(
    placeNotices(w, place).find((n) => n.key.startsWith("fire"))?.act,
    undefined,
    "kept: no key now",
  );
  let out = 0;
  hours(w, place, 5, () => {
    for (const id of young) {
      const i = placeIndexOf(place, id);
      // (Indoors: their own home and nowhere else; one held or broken down is not kept.)
      if (i >= 0 && isYoung(w, place, i) && !keptIn(place, i, new Set())) out++;
    }
  });
  assert.equal(out, 0, "the young at home, or going home, while it burns");
  const page = placeAreasPage(w, place);
  assert.match(
    page.areas
      .find((a) => a.k === AREA_INDOORS)!
      .kept.map((x) => `${x.words}, ${x.while}`)
      .join(),
    /The young, while the fire burns/,
  );
  // Out, and the day's turn past: let go of, and the young go about again (a day and more after, for a day's light).
  let back = 0;
  hours(w, place, 54, () => {
    if (place.areas) return;
    for (const id of young) {
      const i = placeIndexOf(place, id);
      if (i >= 0 && place.people.to[i] !== place.houses.home[place.people.house[i]!]) back++;
    }
  });
  assert.equal(place.areas, undefined, "let go of at the day's turn after it is out");
  assert.ok(back > 0, "the young go about again");
});

test("nothing set changes nothing; one set and let go leaves nothing; refused orders set nothing; the world's hash is the same", (t) => {
  const s = town(t);
  if (!s) return;
  const w0 = placeWorld(150),
    a = copy(w0),
    b = copy(w0),
    pa = enterPlace(a, s.ref)!,
    pb = enterPlace(b, s.ref)!;
  assert.equal(placeDigest(pa), placeDigest(pb), "entered alike");
  // (Refused: a lot past the town, no such area, one gone from it, not a danger.)
  assert.ok(ask(b, "place.area", { ref: s.ref, lots: "all" }).error);
  assert.ok(ask(b, "place.area", { ref: s.ref, area: 3, lots: [] }).error);
  assert.ok(ask(b, "place.keep", { ref: s.ref, who: "young", area: 2 }).error);
  assert.ok(ask(b, "place.keep", { ref: s.ref, person: 987_654_321, area: AREA_INDOORS }).error);
  assert.ok(
    ask(b, "place.keep", { ref: s.ref, who: "young", area: AREA_INDOORS, while: "flood" }).error,
  );
  assert.equal(pb.areas, undefined, "nothing kept");
  // (An area named and let go, as a player would change their mind, no one kept to it: nothing of it left.)
  ask(b, "place.area", { ref: s.ref, name: "A", lots: [AT.square] });
  ask(b, "place.keep", { ref: s.ref, who: "all", area: null });
  ask(b, "place.area", { ref: s.ref, area: 0, lots: null });
  assert.equal(pb.areas, undefined, "let go of whole");
  hours(a, pa, 30);
  hours(b, pb, 30);
  assert.equal(placeDigest(pa), placeDigest(pb), "lived alike");
  // Set for real, and lived: the world is the world never entered (the place is no part of its hash).
  const c = copy(w0),
    quiet = copy(w0),
    pc = enterPlace(c, s.ref)!;
  ask(c, "place.area", { ref: s.ref, name: "B", lots: someHomes(pc, []) });
  ask(c, "place.keep", { ref: s.ref, who: "young", area: 0 });
  hours(c, pc, 30);
  quiet.runTo(c.now);
  assert.equal(JSON.stringify(c.domainHashes()), JSON.stringify(quiet.domainHashes()));
});

test("kept through a save; an old save loads with none; the ledger writes each setting", (t) => {
  const s = town(t);
  if (!s) return;
  const w = copy(placeWorld(150)),
    place = enterPlace(w, s.ref)!,
    lots = someHomes(place, []),
    one = place.people.id[0]!;
  ask(w, "place.area", { ref: s.ref, name: "The Hall's yard", lots });
  ask(w, "place.keep", { ref: s.ref, who: "young", area: 0 });
  ask(w, "place.keep", { ref: s.ref, person: one, area: AREA_INDOORS });
  const back = copy(w),
    kept = placesOf(back)!.get(s.ref)!;
  assert.deepEqual(kept.areas, place.areas);
  assert.notEqual(kept.areas, place.areas, "a copy");
  assert.equal(placeDigest(kept), placeDigest(place));
  // A save from before U16: none kept, its digest as one with none set.
  const from = new PlaceStore();
  from.places.push(place);
  const saved = JSON.parse(JSON.stringify(from.save())) as { places: Record<string, unknown>[] };
  assert.ok("areas" in saved.places[0]!);
  delete saved.places[0]!.areas;
  const into = new PlaceStore();
  into.load(saved);
  assert.equal(into.places[0]!.areas, undefined);
  assert.equal(placeDigest(into.places[0]!), placeDigest({ ...place, areas: undefined }));
  // The ledger: each in words.
  assert.match(
    placeOrdered(w, place, "place.area", { name: "The Hall's yard", lots }).words,
    new RegExp(`^Named an area The Hall's yard, of ${lots.length} lots`),
  );
  assert.match(
    placeOrdered(w, place, "place.area", { area: 0, name: "The Hall's yard", lots: [1, 2] }).words,
    /^Set the lots of The Hall's yard: 2 lots/,
  );
  assert.match(
    placeOrdered(w, place, "place.keep", { who: "young", area: 0 }).words,
    /^Kept the young to The Hall's yard/,
  );
  assert.match(
    placeOrdered(w, place, "place.keep", { who: "young", area: AREA_INDOORS, while: "fire" }).words,
    /^Kept the young indoors while the fire burns/,
  );
  assert.match(
    placeOrdered(w, place, "place.keep", { who: "young", area: null }).words,
    /^Let the young go from their area/,
  );
  const many = placeOrdered(w, place, "place.keep", { person: one, area: 0 }, false, [
    one,
    place.people.id[1]!,
  ]);
  assert.match(many.words, /^Kept 2 to The Hall's yard/);
  assert.equal(place.ledger?.length, 6);
  assert.ok(PLACE_KEPT_ORDERS.has("place.area") && PLACE_KEPT_ORDERS.has("place.keep"));
});

test("the pages: the areas page, its help and words, the town's pages; under its head a keeping is yours, and given back it is let go", (t) => {
  const s = town(t);
  if (!s) return;
  const w = copy(placeWorld(150)),
    place = enterPlace(w, s.ref)!,
    none = placeAreasPage(w, place);
  assert.equal(none.kind, "areas");
  assert.equal(none.ref, placeAreasRef(s.ref));
  assert.equal(none.sub, "None set: everyone goes where they would");
  assert.deepEqual(
    none.areas.map((a) => a.name),
    ["Indoors"],
  );
  assert.deepEqual(
    none.groups.map((g) => g.who),
    ["all", "young", "old", "sick"],
  );
  assert.equal(none.danger, null);
  ask(w, "place.area", { ref: s.ref, name: "  The   Hall's yard  ", lots: someHomes(place, []) });
  ask(w, "place.keep", { ref: s.ref, who: "old", area: 0 });
  const x = placeAreasPage(w, place),
    hall = x.areas[0]!;
  assert.equal(hall.name, "The Hall's yard", "its name as given, its spaces tidied");
  assert.match(hall.lotsWords, /and \d+ more lots$/);
  assert.deepEqual(
    hall.kept.map((k) => k.words),
    ["The old"],
  );
  assert.match(x.sub, /^1 area, 1 group kept to one/);
  for (const words of [x.words, hall.lotsWords, ...x.areas.map((a) => a.lotsWords)])
    assert.ok(!/undefined|NaN|\[object/.test(words), words);
  // Its help, its words, the town's pages.
  assert.equal(helpTopic("page:areas"), "page:areas");
  assert.ok(HELP["page:areas"]!.what.length > 40);
  for (const key of ["area", "indoors"]) {
    const g = GLOSSARY.find((y) => y.key === key);
    assert.ok(g && g.line.length > 20 && g.line.length <= 170, key);
  }
  assert.ok(placeTownPages(s.ref).pages.some((p) => p.ref === placeAreasRef(s.ref)));
  // Under its head: a keeping set is yours on its desk; given back, they let it go and the ledger says so.
  place.mode = 2;
  stewardTaken(w, place, true);
  if (!place.steward) return void t.skip("no head to run it");
  assert.deepEqual(ask(w, "place.keep", { ref: s.ref, who: "young", area: AREA_INDOORS }), {
    ok: true,
  });
  assert.ok(place.steward.let.includes("area:young"), "yours");
  assert.match(placeAreasPage(w, place).head ?? "", /a keeping you set is yours/);
  const desk = placeDesk(w, place);
  if (desk.running) {
    const mine = desk.yours.find((y) => y.keys.includes("area:young"));
    assert.equal(mine?.words, "The young kept indoors");
    assert.match(
      desk.weighs.find((y) => y.key === "areas")?.words ?? "",
      /no force they weigh speaks for keeping anyone to an area/,
    );
  }
  const n = placeModeQueries()["place.giveback"]!(w, { ref: s.ref, keys: ["area:young"] });
  assert.equal(n, 1);
  assert.ok(!place.areas!.keep.some((k) => k.who === "young"), "let go");
  assert.ok(
    place.areas!.keep.some((k) => k.who === "old"),
    "the old still kept",
  );
  const line = place.ledger!.at(-1)!;
  assert.equal(line.by, 1, "the head's");
  assert.match(line.words, /^Let the young go from their area/);
});
