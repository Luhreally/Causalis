// Stand-ins for research, digging and beasts (town mode, U18): what is its land's to decide stays its land's, and the town
// has its own in their stead. A keeper set to training gentles its beasts to carry, and wins nothing from the flock
// meanwhile; a trained beast carries a share of its weight on a load fetched for a work by your hand. Its teacher teaches
// its young, who come of age with hours of the work the teacher knows. A lode its land works is dug by its own crew, what
// they bring up kept in its own heap. Unset, the town is exactly as it was; set, its world is untouched; the pages say
// what is the town's to decide and what is its land's; the ledger and a save keep it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, HOUR, loadWorld, saveWorld, type World } from "../../src/kernel/index.ts";
import { OCC } from "../../src/rules/index.ts";
import { lifeOf, lodesOf } from "../../src/sim/index.ts";
import {
  ACT,
  AT,
  BOUND_SITE,
  LESSON_MOST,
  MICRO,
  OWN,
  WHY,
  advancePlace,
  digYield,
  enterPlace,
  hoursAt,
  placeDigest,
  placeDigProblem,
  placeFlock,
  placeIndexOf,
  placePupils,
  placesOf,
  type Place,
} from "../../src/host/place.ts";
import { setPlaceOwn } from "../../src/host/placehours.ts";
import { placeBeasts } from "../../src/host/placebeasts.ts";
import { placeBelow } from "../../src/host/placebelow.ts";
import { placeCivic } from "../../src/host/placecivic.ts";
import { placeStandinQueries } from "../../src/host/placestandins.ts";
import { placeHandQueries, placePick } from "../../src/host/placehand.ts";
import { orderWords } from "../../src/host/placepast.ts";
import { workSheet } from "../../src/host/placeplan.ts";
import { inspectPerson } from "../../src/host/placeinspect.ts";
import { GLOSSARY, HELP } from "../../src/host/placehelp.ts";
import { PLACE_UNIVERSE, noTown, placeWorld, townWhere } from "./worlds.ts";

const copy = (w: World): World =>
  loadWorld(
    JSON.parse(JSON.stringify(saveWorld(w, "r", { universe: PLACE_UNIVERSE.name }))),
    (s) => PLACE_UNIVERSE.build(s),
    "r",
  ).world;
/** The place lived on so many hours, an hour at a time, as the page watches it; `each` asked after every one. */
function hours(w: World, place: Place, n: number, each?: () => void): void {
  for (let k = 0; k < n; k++) {
    w.runTo(w.now + HOUR);
    advancePlace(w, place);
    each?.();
  }
}
const grownAt = (w: World, place: Place, i: number) =>
  (place.t / DAY - place.people.born[i]!) / 365 >= lifeOf(w).adulthood;
/** Of a place's grown, one at a trade, well and held by no order, not its healer (-1: none); of a trade, where said. */
function handOf(w: World, place: Place, occ: number | null = null): number {
  const p = place.people;
  for (let i = 0; i < p.n; i++) {
    const o = p.sexOcc[i]! & 15;
    if (o !== OCC.farmer && o !== OCC.herder && o !== OCC.crafter && o !== OCC.trader) continue;
    if (occ !== null && o !== occ) continue;
    if (p.health[i] || p.ill[i] || p.bound[i] || p.id[i] === place.healer) continue;
    if (grownAt(w, place, i)) return i;
  }
  return -1;
}
/** The kinds of lode its land works that the town could take in hand now. */
const diggable = (w: World, place: Place): string[] =>
  [
    ...new Set(
      (lodesOf(w)?.all() ?? [])
        .filter((l) => l.cell === place.cell && l.dug > 0 && l.out === null && !!digYield(l.kind))
        .map((l) => l.kind),
    ),
  ].filter((k) => placeDigProblem(w, place, k) === null);
const Q = placeStandinQueries(),
  dig = (w: World, args: Record<string, unknown>) =>
    Q["place.dig"]!(w, args) as { ok?: true; error?: string };
/** The hours of the town's young at every kind of work, all told. */
const youngHours = (w: World, place: Place): number =>
  placePupils(w, place).reduce((n, i) => {
    for (let k = 0; k < 10; k++) n += hoursAt(place.people, i, k);
    return n;
  }, 0);

test("unset, the town is as it was; set for no one of it, the same; set, its world is untouched", (t) => {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 300, least: 100 }) ?? noTown(t, "of a hundred");
  if (!s) return;
  const a = copy(w0),
    b = copy(w0),
    pa = enterPlace(a, s.ref)!,
    pb = enterPlace(b, s.ref)!;
  assert.equal(placeDigest(pa), placeDigest(pb), "entered alike");
  // (Training and teaching set for one who is none of the town: every tick asks, and finds none of it.)
  pb.own = new Map([[987_654_321, (4 << (3 * OWN.training)) | (4 << (3 * OWN.teaching))]]);
  hours(a, pa, 50);
  hours(b, pb, 50);
  assert.equal(pb.own, undefined, "let go of at the day's turn");
  assert.equal(pb.standins, undefined, "nothing trained, taught or dug");
  assert.equal(placeDigest(pa), placeDigest(pb), "lived alike");
  // Set for real, and lived: the world is the world never entered (the place is no part of its hash).
  const c = copy(w0),
    quiet = copy(w0),
    pc = enterPlace(c, s.ref)!,
    i = handOf(c, pc);
  assert.ok(i >= 0, "a hand of the town");
  setPlaceOwn(pc, pc.people.id[i]!, OWN.teaching, 3);
  const k = handOf(c, pc, OCC.herder);
  if (k >= 0 && k !== i) setPlaceOwn(pc, pc.people.id[k]!, OWN.training, 3);
  const kind = diggable(c, pc)[0];
  if (kind) assert.equal(dig(c, { ref: s.ref, kind, hands: 3 }).error, undefined);
  hours(c, pc, 30);
  quiet.runTo(c.now);
  assert.equal(JSON.stringify(c.domainHashes()), JSON.stringify(quiet.domainHashes()));
});

test("a keeper set to training gentles its beasts, and a trained beast carries for a work by your hand", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(
        w0,
        (place, w) =>
          (placeFlock(w, place)?.most ?? 0) > 0 &&
          handOf(w, place, OCC.herder) >= 0 &&
          placePick(w, place, "home").fits.length > 0,
        { near: 400, least: 100 },
      ) ?? noTown(t, "with a flock its keepers lead, and an open lot");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!,
    p = place.people,
    i = handOf(w, place, OCC.herder),
    id = p.id[i]!;
  setPlaceOwn(place, id, OWN.training, 3);
  let training = 0;
  hours(w, place, 72, () => {
    const j = placeIndexOf(place, id);
    if (j >= 0 && p.why[j] === WHY.train && p.act[j] === ACT.work) training++;
  });
  assert.ok(training > 0, "out at the flock training, in their hours of work");
  const b = place.standins?.beasts;
  assert.ok(b && b.trained > 0 && b.kg > 0 && b.most > 0, "its beasts are being trained");
  assert.ok(b!.trained <= b!.most * MICRO);
  // Its page: who trains, and what is the town's to decide and what its land's.
  const page = placeBeasts(w, place);
  assert.ok(page.train.trainers.some((x) => x.ref === page.keepers[0]!.ref));
  assert.ok(page.keepers[0]!.training, "those set to train first");
  assert.equal(page.train.not, null);
  assert.ok(page.decide.town.length > 0 && page.decide.land.length > 0);
  assert.match(page.train.words, /trained to carry/);
  // On the grid: the column, for keepers only.
  const grid = workSheet(w, place).grid;
  assert.deepEqual(
    grid.own.map((x) => x.key),
    ["healing", "cooking", "training", "teaching"],
  );
  assert.deepEqual(grid.own[2]!.trades, [OCC.herder]);
  // Let go: back to the herds; the beasts it trained stay trained.
  const at = b!.trained;
  setPlaceOwn(place, id, OWN.training, null);
  hours(w, place, 24);
  assert.ok(place.standins!.beasts!.trained <= at, "none trained once let go");
  assert.notEqual(p.why[placeIndexOf(place, id)], WHY.train);
  // A trained beast carries for a work by your hand: the same home raised, with beasts trained and without.
  const withBeasts = copy(w),
    without = copy(w),
    pw = placesOf(withBeasts)!.get(s.ref)!,
    po = placesOf(without)!.get(s.ref)!,
    lot = placePick(withBeasts, pw, "home").fits[0]!;
  pw.standins!.beasts!.trained = 6 * MICRO;
  po.standins!.beasts!.trained = 0;
  const H = placeHandQueries();
  for (const [x, px] of [
    [withBeasts, pw],
    [without, po],
  ] as const)
    assert.equal(
      (H["place.raise"]!(x, { ref: s.ref, lot }) as { error?: string }).error,
      undefined,
    );
  hours(withBeasts, pw, 36);
  hours(without, po, 36);
  assert.ok(pw.standins!.beasts!.carried > 0, "its beasts carried");
  assert.equal(po.standins!.beasts!.carried, 0, "none carried with no beast trained");
  assert.ok(
    (pw.hand?.work[0]?.ticks ?? Infinity) >= (po.hand?.work[0]?.ticks ?? 0),
    "the work by hand as far on or further",
  );
  // Kept in the save, and the same once loaded.
  const again = copy(withBeasts);
  assert.equal(placeDigest(placesOf(again)!.get(s.ref)!), placeDigest(pw));
});

test("its teacher teaches its young, who learn the work the teacher knows, and no more than half of it", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, (place, w) => placePupils(w, place).length >= 3 && handOf(w, place) >= 0, {
        near: 300,
        least: 100,
      }) ?? noTown(t, "with young of an age to learn");
  if (!s) return;
  const w = copy(w0),
    quiet = copy(w0),
    place = enterPlace(w, s.ref)!,
    still = enterPlace(quiet, s.ref)!,
    p = place.people;
  // (The most learned of its grown who keep a trade: the one the civic page offers first.)
  const offered = placeCivic(w, place).study.learned;
  assert.ok(offered.length > 0, "its most learned offered to teach");
  const id = offered[0]!.id;
  setPlaceOwn(place, id, OWN.teaching, 3);
  let teaching = 0;
  const before = youngHours(w, place);
  hours(w, place, 72, () => {
    const j = placeIndexOf(place, id);
    if (j >= 0 && p.why[j] === WHY.teach && p.act[j] === ACT.visit) teaching++;
  });
  hours(quiet, still, 72);
  assert.equal(place.standins?.teacher, id, "the one set is its teacher");
  assert.ok(teaching > 0, "teaching in their hours of work");
  assert.ok((place.standins?.study?.given ?? 0) > 0, "lessons given");
  assert.ok(
    youngHours(w, place) > Math.max(before, youngHours(quiet, still)),
    "its young know more than they would",
  );
  // (Never past half the teacher's own hours of a kind, nor LESSON_MOST.)
  const ti = placeIndexOf(place, id);
  for (const j of placePupils(w, place))
    for (let k = 0; k < 10; k++)
      if ((p.sexOcc[j]! & 15) === OCC.dependent)
        assert.ok(
          hoursAt(p, j, k) <= Math.min(LESSON_MOST, Math.floor(hoursAt(p, ti, k) / 2)),
          "no more than the teacher could give",
        );
  // Their pages: the teacher's, a pupil's, the civic page's study and who decides what.
  const page = placeCivic(w, place);
  assert.equal(page.study.teacher?.id, id);
  assert.match(page.study.words, /teaches the town's young/);
  assert.ok(
    page.decide.land.some((x) => /comes to know/.test(x)),
    "lore is its land's",
  );
  const me = inspectPerson(w, place, id);
  assert.ok(me && me.kind === "person" && me.teacher && me.own[3] === 3);
  const pupil = placePupils(w, place).find((j) => (p.sexOcc[j]! & 15) === OCC.dependent);
  if (pupil !== undefined) {
    const x = inspectPerson(w, place, p.id[pupil]!);
    assert.ok(
      x && x.kind === "person" && x.lessons && /Taught by the town's teacher/.test(x.lessons),
    );
  }
  // Let go: no teacher; the next set is chosen at the next tick.
  setPlaceOwn(place, id, OWN.teaching, null);
  hours(w, place, 2);
  assert.equal(place.standins?.teacher, undefined);
  assert.equal(placeCivic(w, place).study.teacher, null);
});

test("a lode its land works is dug by the town's own crew, kept in its own heap; the lode is its land's", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, (place, w) => diggable(w, place).length > 0, { near: 400, least: 100 }) ??
      noTown(t, "whose land works a lode");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!,
    p = place.people,
    kind = diggable(w, place)[0]!;
  // Checked: a kind its land does not work, a crew out of bounds, a second lode; given, the first.
  assert.match(dig(w, { ref: s.ref, kind: "unobtainium" }).error ?? "", /works no lode/);
  assert.match(dig(w, { ref: s.ref, kind, hands: 99 }).error ?? "", /hands must be/);
  assert.equal(dig(w, { ref: s.ref, kind, hands: 3 }).error, undefined);
  assert.match(placeDigProblem(w, place, kind) ?? "", /in hand already/);
  const crew = () => {
    let n = 0;
    for (let i = 0; i < p.n; i++) if (p.bound[i] === BOUND_SITE && p.work[i] === AT.fields) n++;
    return n;
  };
  assert.equal(crew(), 3, "a crew of its willing grown");
  let digging = 0;
  hours(w, place, 72, () => {
    for (let i = 0; i < p.n; i++) if (p.why[i] === WHY.dig && p.act[i] === ACT.build) digging++;
  });
  assert.ok(digging > 0, "out at the town's workings, digging");
  const d = place.standins!.dig!;
  assert.ok(d.dug > 0 && d.ticks > 0, "brought up");
  assert.equal(place.standins!.heap![d.good], d.dug, "kept in the town's own heap");
  // Its page: the dig, its heap, and who decides what.
  const page = placeBelow(w, place);
  assert.equal(page.dig?.kind, kind);
  assert.equal(page.dig?.crew, 3);
  assert.ok(page.heap && /town's own heap/.test(page.heap));
  assert.ok(
    page.decide.land.some((x) => /lodes/.test(x)),
    "its lodes are its land's",
  );
  // Stopped: the crew at home; on again; given up: back to their own work, the heap the town's still.
  assert.equal(dig(w, { ref: s.ref, kind, hands: 0 }).error, undefined);
  hours(w, place, 3);
  for (let i = 0; i < p.n; i++)
    if (p.bound[i] === BOUND_SITE && p.work[i] === AT.fields) assert.notEqual(p.why[i], WHY.dig);
  const heap = place.standins!.heap![d.good]!;
  assert.equal(dig(w, { ref: s.ref, kind, hands: 2 }).error, undefined);
  assert.equal(crew(), 2);
  // Kept in the save, and the same once loaded.
  const again = copy(w);
  assert.equal(placeDigest(placesOf(again)!.get(s.ref)!), placeDigest(place));
  assert.equal(dig(w, { ref: s.ref, kind, drop: true }).error, undefined);
  assert.equal(crew(), 0, "its crew let go");
  assert.equal(place.standins!.dig, undefined);
  assert.equal(place.standins!.heap![d.good], heap, "what was brought up stays the town's");
  // The ledger says each order.
  assert.match(
    orderWords(w, place, "place.dig", { kind, hands: 3 }).words,
    /Put a crew of 3 to dig/,
  );
  assert.match(orderWords(w, place, "place.dig", { kind, drop: true }).words, /Gave up the dig/);
});

test("the pages and the guide say what is the town's to decide and what its land's", (t) => {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 300, least: 100 }) ?? noTown(t, "of a hundred");
  if (!s) return;
  const place = enterPlace(w0, s.ref)!;
  for (const page of [placeBeasts(w0, place), placeBelow(w0, place), placeCivic(w0, place)]) {
    assert.ok(page.decide.town.length >= 1, `${page.kind}: what is the town's`);
    assert.ok(page.decide.land.length >= 1, `${page.kind}: what is its land's`);
    for (const x of [...page.decide.town, ...page.decide.land]) assert.ok(x.length > 10);
  }
  for (const key of ["dig", "teacher", "training", "landsdecide"])
    assert.ok(
      GLOSSARY.some((g) => g.key === key),
      `${key} in the glossary`,
    );
  assert.match(HELP["page:below"]!.what, /land's to decide/);
  assert.match(HELP["page:beasts"]!.what, /land's to decide/);
  assert.match(orderWords(w0, place, "place.own", { kind: "training", to: 3 }).words, /training/);
  assert.match(orderWords(w0, place, "place.own", { kind: "teaching", to: 3 }).words, /teaching/);
});
