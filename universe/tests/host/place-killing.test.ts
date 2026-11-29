// Killings inside the town (town mode, U14): a town's killings in a year are its land's reckoning at the town's share of its
// land's people (host/killings.ts killedOf, as its lines and its court have them), each on a day and an hour of its own; who
// kills and who dies follows from the people (a brawl between two who hate, a long grudge, one long in want who robs, the
// land's underworld by its reckoning's draw); each is fought where it happens with those near seeing it, the one killed
// dying of it (its household grieving, a burial, the town's own dead in its land's count), fear in the street, the case at
// the town's court; the pages say who, what, why, who saw it, what it cost and what came of it. Worked at the day's turn and
// at the killing only; the world's hash is the world never entered; turned off, the town is as before U14.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, HOUR, YEAR, loadWorld, saveWorld, type World } from "../../src/kernel/index.ts";
import {
  ACT,
  AT,
  DUE,
  HAP,
  KILL_HOOKS,
  KILL_HOW,
  PLACE_FIGHT_WAYS,
  REASON_WORDS,
  THOUGHT,
  THOUGHTS,
  TIES,
  WRONG,
  advancePlace,
  enterPlace,
  placeDigest,
  placeIndexOf,
  placeMourned,
  placeOwn,
  placeTemper,
  type Place,
} from "../../src/host/place.ts";
import {
  occasionOf,
  placeArmsOf,
  placeCourt,
  placeKill,
  placeKillingPage,
  placeKillingWhen,
  placeKillingsOf,
  placeKillingsOfYear,
  placeKillingsOn,
} from "../../src/host/placekilling.ts";
import { placeFights } from "../../src/host/placefight.ts";
import { logSheet, placePlan } from "../../src/host/placeplan.ts";
import { inspectPerson, placeInspect } from "../../src/host/placeinspect.ts";
import { killedOf } from "../../src/host/killings.ts";
import { deathNotesOf, populationContext } from "../../src/sim/index.ts";
import {
  PLACE_ACT,
  placeCourtRef,
  placeKillingRef,
  placePersonRef,
  type PlaceFight,
  type PlaceFrame,
  type PlaceInspectDead,
  type PlaceInspectKilling,
  type VillagePlan,
} from "../../src/bridge/index.ts";
import { ACTIVITY, type Moment, type Presence } from "../../src/view/index.ts";
import { PlaceBodies } from "../../src/view/placefolk.ts";
import { PlaceFightScene } from "../../src/view/placefight.ts";
import { FOODS, OCC } from "../../src/rules/index.ts";
import { PLACE_UNIVERSE, noTown, placeWorld, townWhere } from "./worlds.ts";

const copy = (w: World): World =>
  loadWorld(
    JSON.parse(JSON.stringify(saveWorld(w, "r", { universe: PLACE_UNIVERSE.name }))),
    (s) => PLACE_UNIVERSE.build(s),
    "r",
  ).world;
const live = (w: World, p: Place, hours: number): void => {
  for (let h = 0; h < hours; h++) {
    w.runTo(w.now + HOUR);
    advancePlace(w, p);
  }
};
const W = PLACE_FIGHT_WAYS;
/** A land's killing reckoned for the year, so many a year in a town of `pop` (a test's own, as its land might reckon it). */
const reckon = (w: World, cell: number, year: number, perYear: number, pop: number, gangs = 0) =>
  deathNotesOf(w)!.addKilling({
    year,
    years: 1,
    cell,
    per: (perYear / pop) * 1e6,
    control: 0,
    gangs,
    street: gangs ? 400 : 0,
    badge: 0,
    racket: false,
    squad: false,
    war: null,
    holder: null,
    crew: null,
    feds: [gangs ? "ev:0:1|Red Hand" : null, gangs ? "ev:0:2|Grey Lane" : null],
  });
/** Every one's ties let go of (what they think of anyone, nothing): so only the grudges a test sets are any. */
const untieAll = (p: Place): void => {
  p.people.tie.fill(0);
  p.people.regard.fill(0);
};
const grudge = (p: Place, i: number, j: number, r: number): void => {
  p.people.tie[i * TIES] = p.people.id[j]!;
  p.people.regard[i * TIES] = r;
};
const thoughtsOf = (p: Place, k: number, kind: number): number[] => {
  const out: number[] = [];
  for (let q = 0; q < THOUGHTS; q++) {
    const v = p.people.thought[k * THOUGHTS + q]!;
    if (v >>> 24 === kind) out.push(((v >>> 16) & 255) - 128);
  }
  return out;
};
const ageOf = (w: World, p: Place, k: number) => (w.now / DAY - p.people.born[k]!) / 365;
const grownOf = (w: World, p: Place) => {
  const out: number[] = [];
  for (let k = 0; k < p.people.n; k++)
    if (W.grown(w, p, k) && ageOf(w, p, k) >= 18 && p.people.act[k] !== ACT.held) out.push(k);
  return out;
};

test("a town's killings in a year are its land's at the town's share, each on a day of its own, lived as they come", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, () => true, { near: 400, least: 250 }) ?? noTown(t, "of two hundred and fifty");
  if (!s) return;
  const year = Math.floor(w0.now / YEAR);
  // (A violent year: some hundred and twenty killed in a town of its size, so that a few come in the days lived.)
  reckon(w0, s.cell, year, 120, s.population);
  const quiet = copy(w0),
    w = copy(w0),
    place = enterPlace(w, s.ref)!,
    pop = populationContext(w).settlements.get(s.ref)!.population,
    n = placeKillingsOfYear(w, place, year);
  // One count: the land's rate at the town's people, by the very reading its lines die of (host/roster.ts).
  const kept = deathNotesOf(w)!.killingAt(s.cell, year)!;
  assert.equal(n, killedOf(kept.per / 1e6, pop, s.ref, year));
  assert.ok(n >= 100 && n <= 140, `${n} a year`);
  // Each on a day of the year and an hour of the day.
  const days = Array.from({ length: n }, (_, j) => placeKillingWhen(s.ref, year, j));
  for (const d of days) {
    assert.ok(d.day >= 0 && d.day < 365, `day ${d.day}`);
    assert.ok(d.hour >= 8 && d.hour < 21, `hour ${d.hour}`);
  }
  // (The hooks counted: once a day at its turn; the waiting read only while any waits.)
  const day = KILL_HOOKS.day!,
    due = KILL_HOOKS.due!;
  let days0 = 0,
    reads = 0,
    idle = 0;
  KILL_HOOKS.day = (wd, pl) => {
    days0++;
    day(wd, pl);
  };
  KILL_HOOKS.due = (wd, pl) => {
    reads++;
    if (!pl.kills?.due.length) idle++;
    due(wd, pl);
  };
  const from = Math.floor(place.t / DAY),
    deadWas = placeOwn(place).died,
    LIVED = 20;
  try {
    live(w, place, LIVED * 24);
  } finally {
    KILL_HOOKS.day = day;
    KILL_HOOKS.due = due;
  }
  const to = Math.floor(place.t / DAY),
    first = year * 365,
    // (Those whose day came while it was lived: the first day's from its turn on, as entering at its turn has it.)
    meant = days.filter((d) => first + d.day >= from + 1 && first + d.day < to).length,
    meantLoose = days.filter((d) => first + d.day >= from && first + d.day <= to).length,
    lines = place.log.filter((x) => x.what === HAP.killed),
    killed = place.kills?.seen ?? [];
  t.diagnostic(
    `${n} a year; ${meant}–${meantLoose} due in days ${from}–${to}; ${lines.length} killed (${killed.map((x) => `${x.how}${x.known ? "k" : "u"}${x.taken}`).join(",")}); ${days0} day turns, ${reads} readings`,
  );
  assert.ok(days0 >= LIVED - 1 && days0 <= LIVED + 1, "once a day");
  assert.equal(idle, 0, "the waiting read only while any waits");
  assert.ok(reads <= LIVED * 144, "at most once a tick");
  assert.ok(lines.length >= meant && lines.length <= meantLoose, "as many as came due, each lived");
  assert.equal(killed.length, lines.length, "each kept");
  // The town's own dead count them, and the deaths in their time they stand for are spared (vitalDay).
  assert.ok(placeOwn(place).died - deadWas >= lines.length);
  for (const x of killed) {
    // The one killed is gone; mourned; their household grieving; buried the next morning, or waiting for it.
    assert.equal(placeIndexOf(place, x.b), -1, "the one killed is gone");
    assert.ok(placeMourned(place, x.b), "kept for their page");
    const buried =
      place.log.some((l) => l.what === HAP.buried && l.t > x.t) ||
      place.due.some((v, k) => k % 4 === 1 && v === DUE.bury && place.due[k + 1] === x.b);
    assert.ok(buried, "buried, or to be");
    // The case: the one who killed, known, brought where the court reaches (or taken); unknown, none.
    if (x.verdict >= 0) {
      assert.ok(x.known);
      const judged = place.log.find((l) => l.what === HAP.judged && l.id === x.a && l.t === x.t)!;
      assert.equal(judged.b >> 4, WRONG.killing, "judged as a killing");
      assert.equal(judged.a, x.b, "of the one killed");
    }
    if (!x.known) assert.equal(x.verdict, -1, "no one brought");
    if (x.taken) assert.ok(x.verdict >= 0, "taken in the act: brought");
    assert.ok(x.near + x.heard > 0, "fear in the street");
    // Its page, the court's, the Log's line, the dead one's page.
    const ref = placeKillingRef(s.ref, x.year, x.j),
      page = placeInspect(w, s.ref, ref) as PlaceInspectKilling;
    assert.equal(page.kind, "killing");
    assert.ok(page.why.length >= 2 && page.went.length >= 1 && page.cost.length >= 2);
    assert.ok(!/undefined|NaN/.test(JSON.stringify(page)), JSON.stringify(page));
    assert.ok(
      [...page.why, ...page.went, ...page.cost, page.case.words].every(
        (c) => !/tick|code|draw|hash|reckoning/i.test(c),
      ),
      "never how",
    );
    assert.ok(
      placeCourt(w, place).killings.some((k) => k.ref === ref),
      "on the court's page",
    );
    const row = logSheet(w, place).rows.find((r) => r.what === HAP.killed && r.t === x.t);
    if (row) assert.equal(row.ref, ref, "the Log's line opens it");
    const dead = placeInspect(w, s.ref, placePersonRef(s.ref, x.b)) as PlaceInspectDead;
    assert.equal(dead.kind, "dead");
    assert.equal(dead.killing?.ref, ref, "the dead one's page leads to it");
  }
  // Out of the world's hash: the world entered, its people killed, is the world never entered.
  quiet.runTo(w.now);
  assert.equal(JSON.stringify(w.domainHashes()), JSON.stringify(quiet.domainHashes()));
  // Kept in its save: loaded, the same place.
  const again = copy(w),
    there = enterPlace(again, s.ref)!;
  assert.equal(placeDigest(there), placeDigest(place));
});

test("who kills and who dies follows from the people: a deep grudge, a brawl between two who hate, want, the land's gangs", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, () => true, { near: 400, least: 250 }) ?? noTown(t, "of two hundred and fifty");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!,
    p = place.people,
    grown = grownOf(w, place);
  untieAll(place);
  p.lack.fill(0);
  if (place.fights) place.fights.due = [];
  // (Its quarrels alone: none but those set here, no one in want.)
  // (The fiercest and the mildest of its grown, by their temper and the arms they have to hand: a world's people may run
  // bolder or milder than another's.)
  const fierce = (k: number) => placeTemper(place, k).bold * (0.4 + 0.6 * placeArmsOf(place, k)),
    ranked = [...grown].sort((x, y) => fierce(y) - fierce(x) || x - y),
    a = ranked[0]!,
    b = ranked.find((k) => k !== a && !W.kin(place, k, a))!,
    c = ranked.at(-1)!;
  t.diagnostic(`fiercest ${fierce(a).toFixed(2)}, mildest ${fierce(c).toFixed(2)}`);
  assert.ok(fierce(a) > fierce(c), "some fiercer than others");
  // A deep grudge held by the fiercest: they kill the one they hate, where it runs deep enough to before the land's own.
  grudge(place, a, b, -95);
  const o = occasionOf(w, place, 0)!;
  assert.equal(o.by, p.id[a]);
  if (o.how === KILL_HOW.feud) assert.equal(o.of, p.id[b]);
  else
    assert.ok(
      0.95 * fierce(a) < 0.2,
      "of the land's underworld only where the grudge's killing is too mild",
    );
  // The same grudge held by the mildest: the fiercest's is the killing (a hate, a temper, arms to hand).
  const v = grown.find((k) => k !== a && k !== b && k !== c && !W.kin(place, k, c))!;
  grudge(place, c, v, -95);
  const o2 = occasionOf(w, place, 0)!;
  assert.notEqual(o2.by, p.id[c], "not the mildest");
  // Arms to hand: the watch's, a hunter's, a herder's or maker's, little else.
  for (const k of grown) {
    const arms = placeArmsOf(place, k),
      occ = p.sexOcc[k]! & 15;
    if (W.armed(place, k)) assert.equal(arms, 1);
    else if (occ === OCC.forager) assert.equal(arms, 0.6);
    else if (occ === OCC.farmer) assert.equal(arms, 0.15);
  }
  // A brawl set for today between two who hate each other: it is the killing, the hotter.
  untieAll(place);
  grudge(place, a, b, -90);
  grudge(place, b, a, -90);
  (place.fights ??= { due: [], seen: [] }).due.push(
    p.id[a]!,
    p.id[b]!,
    Math.floor(place.t / DAY) * DAY + 12 * HOUR,
  );
  const o3 = occasionOf(w, place, 0)!;
  if (1.5 * 0.9 * fierce(a) >= 0.2) {
    assert.equal(o3.how, KILL_HOW.fight, "a brawl turned deadly");
    assert.ok(o3.by === p.id[a] || o3.by === p.id[b]);
  }
  place.fights.due = [];
  // One long in want with nothing at home, a fuller household next door: a theft gone wrong (one bold and little bidden
  // enough to rob at the risk of it).
  untieAll(place);
  const F = FOODS.length,
    thief = grown.find((k) => {
      const T = placeTemper(place, k),
        h = p.house[k]!;
      return (
        h > 0 &&
        place.houses.members[h - 1]! > 0 &&
        T.bold * (1 - T.bidden) * (0.4 + 0.6 * placeArmsOf(place, k)) >= 0.25
      );
    });
  if (thief !== undefined) {
    const h = p.house[thief]!;
    p.lack[thief] = 10 * 144;
    place.houses.pantry.fill(0, h * F, (h + 1) * F);
    place.houses.pantry.fill(1e9, (h - 1) * F, h * F);
    if (h + 1 < place.houses.n) place.houses.pantry.fill(0, (h + 1) * F, (h + 2) * F);
    const o4 = occasionOf(w, place, 0);
    t.diagnostic(`theft: ${JSON.stringify(o4)}`);
    assert.equal(o4?.how, KILL_HOW.theft, "a theft gone wrong");
    assert.equal(o4!.by, p.id[thief]);
    assert.equal(p.house[placeIndexOf(place, o4!.of)], h - 1, "of the household robbed");
    p.lack[thief] = 0;
  }
  // No quarrel deep enough, and a land of gangs: of its streets' gangs, the young and bold.
  untieAll(place);
  const year = Math.floor(place.t / YEAR);
  reckon(w, s.cell, year, 5, s.population, 3);
  const o5 = occasionOf(w, place, 0)!;
  t.diagnostic(`gangs: ${JSON.stringify(o5)}`);
  assert.equal(o5.how, KILL_HOW.street);
  const by = placeIndexOf(place, o5.by),
    of = placeIndexOf(place, o5.of);
  assert.ok(ageOf(w, place, by) >= 16 && ageOf(w, place, by) < 55, "young");
  // (The boldest of the young, as fit to run with it.)
  assert.ok(
    placeTemper(place, by).bold >=
      Math.min(...grownOf(w, place).map((k) => placeTemper(place, k).bold)),
  );
  assert.ok(!W.kin(place, by, of), "not their own");
});

test("a killing: those near see it by their nature and ties, the one killed lies dead, the case, mourning, fear, the page", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, () => true, { near: 400, least: 250 }) ?? noTown(t, "of two hundred and fifty");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!,
    p = place.people,
    grown = grownOf(w, place);
  untieAll(place);
  // The one who kills, bold; the one killed, with kin in their household; about them a bold stranger who runs in, a
  // timid one, and the kin. Everyone else asleep.
  const a = grown.find((k) => placeTemper(place, k).bold >= 0.6 && !W.armed(place, k))!,
    b = grown.find(
      (k) =>
        k !== a &&
        !W.kin(place, k, a) &&
        grown.some((q) => q !== k && q !== a && p.house[q] === p.house[k]),
    )!,
    kin = grown.find((q) => q !== b && p.house[q] === p.house[b])!,
    lot = place.houses.home[p.house[b]!]!,
    stranger = (want: (bold: number) => boolean, not: number[]) =>
      grown.find(
        (k) =>
          ![a, b, kin, ...not].includes(k) &&
          !W.kin(place, k, a) &&
          !W.kin(place, k, b) &&
          !W.armed(place, k) &&
          placeTemper(place, k).bidden < 0.5 &&
          want(placeTemper(place, k).bold),
      ),
    brave = stranger((x) => x >= 0.8, []),
    timid = stranger((x) => x < 0.3, [brave ?? -1]);
  // (A people that lives each alone, a household of one each, as alien:first light's do, has no kin of one home to the one
  // killed: those who go to them cannot be read there.)
  if (b === undefined || kin === undefined) {
    t.skip("no household of two grown: its people live each alone");
    return;
  }
  assert.ok(a !== undefined);
  for (let k = 0; k < p.n; k++) {
    p.act[k] = ACT.sleep;
    p.eta[k] = 0;
  }
  const on = [
    a,
    b,
    kin,
    ...(brave !== undefined ? [brave] : []),
    ...(timid !== undefined ? [timid] : []),
  ];
  for (const k of on) {
    p.act[k] = ACT.idle;
    p.at[k] = p.to[k] = lot;
    p.eta[k] = p.trip[k] = 0;
  }
  grudge(place, a, b, -95);
  const ids = {
      a: p.id[a]!,
      b: p.id[b]!,
      kin: p.id[kin]!,
      brave: brave !== undefined ? p.id[brave]! : 0,
      timid: timid !== undefined ? p.id[timid]! : 0,
    },
    asleep = grown.find((k) => !on.includes(k))!,
    asleepId = p.id[asleep]!,
    log = place.log.length,
    year = Math.floor(place.t / YEAR);
  t.diagnostic(
    `killer ${ids.a}, killed ${ids.b}, kin ${ids.kin}, brave ${ids.brave}, timid ${ids.timid}`,
  );
  // (Worked once, here: the place's tick never asked.)
  const x = placeKill(w, place, a, b, KILL_HOW.feud, 0);
  const did = new Map<number, number>();
  for (let k = 0; k + 7 < x.seen.length; k += 8) did.set(x.seen[k]!, x.seen[k + 1]!);
  // Those who saw it: the kin goes to the one struck down; the timid stranger runs; the brave runs in.
  assert.equal(did.size, on.length - 2, "those about saw it, the sleeping none");
  assert.equal(did.get(ids.kin), 6, "kin go to the one killed (tend)");
  if (ids.timid) assert.equal(did.get(ids.timid), 0, "the timid run");
  if (ids.brave) assert.equal(did.get(ids.brave), 3, "the brave run in");
  // The one killed: gone, told as killed by one the town knows; mourned; their household grieving; buried tomorrow.
  assert.equal(placeIndexOf(place, ids.b), -1);
  const line = place.log.slice(log).find((l) => l.what === HAP.killed)!;
  assert.equal(line.id, ids.b);
  assert.equal(line.a, ids.a, "known by those who saw it");
  assert.equal(line.b, KILL_HOW.feud);
  assert.ok(placeMourned(place, ids.b));
  assert.ok(place.due.some((v, k) => k % 4 === 1 && v === DUE.bury && place.due[k + 1] === ids.b));
  assert.equal(place.kills!.spare, 1, "a death in their time spared for it");
  // What each made of it: the kin's grief and the worst of the one who killed; the timid's horror; the sleeping, fear.
  const at = (id: number) => placeIndexOf(place, id),
    ka = at(ids.a);
  assert.ok(thoughtsOf(place, at(ids.kin), THOUGHT.sawKilled)[0]! <= -15, "grief");
  assert.ok(W.opinion(place, at(ids.kin), ka) <= -10, "the worst of the one who killed");
  if (ids.timid)
    assert.ok(thoughtsOf(place, at(ids.timid), THOUGHT.sawKilled)[0]! <= -10, "horror");
  assert.ok(
    thoughtsOf(place, at(asleepId), THOUGHT.dread).length === 1,
    "fear in the street, heard of",
  );
  assert.equal(thoughtsOf(place, at(asleepId), THOUGHT.dread)[0]! < 0, true);
  assert.equal(REASON_WORDS.length, 10);
  // The case: the brave held them there where they came in time, or the court brought them as far as it reaches.
  if (x.taken) assert.ok(x.verdict >= 0, "taken: brought");
  if (x.verdict >= 0) {
    const judged = place.log.slice(log).find((l) => l.what === HAP.judged)!;
    assert.equal(judged.id, ids.a);
    assert.equal(judged.b >> 4, WRONG.killing);
  }
  // The page: who, where, why, who saw it, what it cost, the case.
  const ref = placeKillingRef(s.ref, year, 0),
    page = placeKillingPage(w, place, ref)!;
  assert.equal(page.kind, "killing");
  assert.equal(page.two.length, 2);
  assert.match(page.why[0]!, /grudge/);
  assert.equal(page.seen.length, did.size);
  assert.ok(page.seen.some((s) => /struck down/.test(s.does)));
  assert.ok(page.cost.some((c) => /Fear in the street/.test(c)));
  assert.ok(page.case.words.length > 30);
  assert.ok(page.case.witnesses.every((w) => w.ref));
  assert.ok(!/undefined|NaN/.test(JSON.stringify(page)), JSON.stringify(page));
  // The killer's page names it; the witnesses' too; the court lists it; the view is told of it.
  assert.ok(inspectPerson(w, place, ids.a)!.fights?.some((f) => f.ref === ref));
  assert.ok(placeKillingsOf(w, place, ids.kin).some((f) => f.ref === ref));
  const court = placeInspect(w, s.ref, placeCourtRef(s.ref));
  assert.equal(court?.kind, "court");
  const drawn = placeFights(w, place).find((f) => f.ref === ref)!;
  assert.equal(drawn.end, "dead");
  assert.equal(drawn.down, ids.b);
  assert.equal(drawn.lot, lot);
  // Drawn by the town's view whoever else is (its plan draws only a share of a great town): the one who killed, the one
  // killed as the town keeps its dead (their sex, years and home), and those who saw it, in a plan of 24 of four homes.
  {
    const homes = [...new Set(place.houses.home)]
        .slice(0, 4)
        .map((lot) => ({ x: lot, z: 0, yaw: 0, household: null, lot })),
      small = placePlan(
        w,
        { ref: s.ref, name: s.name, homes, people: [] } as unknown as VillagePlan,
        place,
        24,
      ),
      held = small.placed!;
    for (const id of [ids.a, ids.b, ...did.keys()]) assert.ok(held.includes(id), `${id} drawn`);
    assert.equal(new Set(held).size, held.length, "none drawn twice");
    const dead = small.people[held.indexOf(ids.b)]!,
      m = placeMourned(place, ids.b)!;
    assert.equal(dead.ref, placePersonRef(s.ref, ids.b));
    assert.equal(dead.sex, m.sexOcc >> 4);
    assert.ok(Math.abs(dead.age - (m.t / DAY - m.born) / 365) < 1e-6, "their own years");
    assert.ok(dead.home >= 0 && dead.home < homes.length);
    assert.ok(dead.name.length > 0 && !/undefined|NaN/.test(JSON.stringify(dead)));
  }
  // Out of sight: met nowhere by the late evening, none saw it, no one knows who.
  const c = grownOf(w, place).find((k) => k !== ka)!,
    d = grownOf(w, place).find((k) => k !== ka && k !== c && !W.kin(place, k, c))!,
    unseen = placeKill(w, place, c, d, KILL_HOW.feud, 1, true);
  assert.equal(unseen.lot, AT.none);
  assert.equal(unseen.known, false);
  assert.equal(unseen.verdict, -1);
  assert.equal(
    place.log.find((l) => l.what === HAP.killed && l.id === unseen.b)!.a,
    0,
    "a hand unknown",
  );
  assert.match(placeKillingPage(w, place, placeKillingRef(s.ref, year, 1))!.case.words, /open/);
});

test("turned off: no one killed in the town, as before U14", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, () => true, { near: 400, least: 250 }) ?? noTown(t, "of two hundred and fifty");
  if (!s) return;
  const plain = copy(w0),
    year = Math.floor(w0.now / YEAR);
  reckon(w0, s.cell, year, 60, s.population);
  // (The same land reckoned to kill none this year, for the town as it was before U14.)
  reckon(plain, s.cell, year, 0, s.population);
  placeKillingsOn(false);
  let off: Place | null = null;
  try {
    const w = copy(w0);
    off = enterPlace(w, s.ref)!;
    live(w, off, 8 * 24);
  } finally {
    placeKillingsOn(true);
  }
  assert.equal(off!.kills, undefined, "none kept");
  assert.ok(!off!.log.some((x) => x.what === HAP.killed));
  // (The same town where its land reckons none, killings on: no killing kept, as off; its digest the same as off's.)
  const on = enterPlace(plain, s.ref)!;
  live(plain, on, 8 * 24);
  assert.equal(on.kills, undefined);
  assert.equal(placeDigest(off!), placeDigest(on));
});

test("a killing drawn where it happens: the one killed falls and lies, the one who killed runs, kin go to them, all gone after", (ctx) => {
  const N = 30,
    FPS = 60,
    plan: VillagePlan = {
      ref: "town:0:5",
      name: "Walkham",
      population: 90,
      market: false,
      hand: false,
      districts: null,
      biome: 8,
      seed: 4,
      homes: Array.from({ length: 12 }, (_, k) => {
        const a = k * 2.399963,
          r = 16 + 8.5 * Math.sqrt(k);
        return { x: r * Math.cos(a), z: r * Math.sin(a), yaw: a, household: null };
      }),
      fields: [],
      pasture: { x: -300, z: 0, r: 90 },
      wild: 400,
      water: null,
      house: { walls: "wattle", roof: "thatch", form: "round", pitch: 45, design: null },
      body: null,
      road: { x: 600, z: 800 },
      placed: Array.from({ length: N }, (_, i) => i),
      people: Array.from({ length: N }, (_, i) => ({
        ref: `plc:town:0:5:${i}`,
        name: `Person ${i}`,
        home: i % 12,
        age: 30,
        occupation: OCC.farmer,
        child: false,
      })) as VillagePlan["people"],
    },
    frame = (t: number, gone: number[]) =>
      ({
        town: plan.ref,
        t,
        season: 0.5,
        warmth: 15,
        tick: 600,
        people: N,
        kept: N,
        households: 12,
        // (The one killed gone from the place: as its frame tells one gone since the plan was read.)
        at: Array.from({ length: N }, (_, i) => (gone.includes(i) ? AT.none : 0)),
        to: new Array<number>(N).fill(0),
        eta: new Array<number>(N).fill(0),
        trip: new Array<number>(N).fill(0),
        act: new Array<number>(N).fill(PLACE_ACT.idle),
        hunger: new Array<number>(N).fill(0),
        tired: new Array<number>(N).fill(0),
        carries: new Array<boolean>(N).fill(false),
        why: new Array<string>(N).fill(""),
        bubble: new Array<string>(N).fill(""),
        talk: new Array<number>(N).fill(-1),
        warm: new Array<boolean>(N).fill(false),
        doing: [],
        notices: [],
        managed: false,
        unsettled: 0,
        month: 0,
        sites: [],
      }) as PlaceFrame,
    still = (): Moment => ({
      x: 0,
      z: 0,
      yaw: 0,
      activity: ACTIVITY.home,
      task: null,
      hidden: false,
      hunger: 0,
      tiredness: 0,
      carry: null,
      why: null,
    });
  const body = new PlaceBodies(plan, (lot) =>
      lot === 0 ? { x: 0, z: 0 } : { x: 30 * lot, z: 40 },
    ),
    scene = new PlaceFightScene(plan, body),
    presence = new Map<string, Presence>(),
    killing: PlaceFight = {
      ref: "plckl:town:0:5:150:0",
      at: 36_000,
      len: 40,
      lot: 0,
      a: 10,
      b: 11,
      down: 11,
      end: "dead",
      stopped: 40,
      seen: [
        { id: 12, does: "tend", after: 3, to: 0 },
        { id: 13, does: "watch", after: 4, to: 0 },
        { id: 14, does: "back", after: 2, to: 0 },
        { id: 15, does: "flee", after: 2, to: 1 },
      ],
      words: "Person 11 is killed in the square",
      killing: { taken: false },
    };
  let frames = 0,
    posing = 0,
    lay = 0,
    ran = 0,
    tended = Infinity;
  const signs = new Set<string>();
  scene.set([killing]);
  body.after = (drawn, pres, clock) => {
    const t0 = performance.now();
    scene.pose(drawn, pres, clock);
    if (!scene.on) return;
    posing += performance.now() - t0;
    frames++;
    for (const [, x] of scene.figures) signs.add(x.sign);
    if (body.downed.has(11)) lay++;
    const a = drawn[10]!.moment,
      b = drawn[11]!.moment,
      k = drawn[12]!.moment;
    ran = Math.max(ran, Math.hypot(a.x - b.x, a.z - b.z));
    if (body.downed.has(11)) tended = Math.min(tended, Math.hypot(k.x - b.x, k.z - b.z));
    for (const d of drawn)
      assert.ok(
        Number.isFinite(d.moment.x) && Number.isFinite(d.moment.z) && Number.isFinite(d.size),
      );
  };
  let t = 35_940;
  for (let f = 0; f < 50 * FPS; f++) {
    t += 60 / FPS;
    // (Gone from the place from the moment it happened.)
    body.frame = frame(Math.floor(t / 600) * 600, t >= 36_000 ? [11] : []);
    body.at(t);
    const drawn = plan.people.map(() => ({ moment: still(), size: 1, stride: 0 }));
    body.pose(drawn, presence, f / FPS);
  }
  ctx.diagnostic(
    `${frames} frames, ${(posing / Math.max(1, frames)).toFixed(4)} ms each; lay ${lay} frames; the one who killed ran ${ran.toFixed(1)} m; kin ${tended.toFixed(2)} m from the one killed; signs ${[...signs].join("")}`,
  );
  assert.ok(frames > 60, "drawn a while");
  assert.ok(lay > 4 * FPS, "the one killed lies a good while");
  assert.ok(ran > 10, "the one who killed runs from it");
  assert.ok(tended < 2.5, "kin by the one killed");
  for (const s of ["🔪", "😢", "👀", "😨", "😱"]) assert.ok(signs.has(s), `the sign ${s}`);
  assert.ok(!scene.on && scene.figures.size === 0 && !body.downed.has(11), "gone again after");
  assert.ok(posing / Math.max(1, frames) < 0.3, "within the frame's share");
});
