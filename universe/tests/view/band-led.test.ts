import {
  advance,
  resolveCamp,
  depart,
  settlement,
  recoverCamp,
  campCentre,
  metresLeft,
  type Settlement,
  commandRaid,
  direct,
  muster,
  onGround,
  raidScene,
  siteFor,
  type Raid,
} from "../../src/app/line-raid.ts";
// Live a Line's tribe (S6): a band led. Fed well three days running it has a child; seed dug from the grass and eaten by
// the fire is dropped there, and comes up where the band camps again days after, if a wild grain grows in its land. The
// hand sends the hunters after a beast and walks the band on, and is told why where it cannot. A band not led lives as it
// always did (tests/view/band.test.ts).
import { sendWorker } from "../../src/view/band.ts";
import { meadowCellAt } from "../../src/view/meadow.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import type { GenesisPlan } from "../../src/bridge/index.ts";
import {
  BAND_DAY,
  MEADOW_STEP,
  bandHour,
  bandQuarry,
  newBand,
  newMeadow,
  stepBand,
  stepMeadow,
  type BandState,
  type MeadowState,
} from "../../src/view/index.ts";
import {
  freshTracks,
  nearestGame,
  LedBand,
  orderHunt,
  orderWalk,
} from "../../src/view/band-led.ts";

const body = (size: number, moves = "walk") => ({
  symmetry: "bilateral" as const,
  segments: 1 as const,
  legs: 4 as const,
  fins: 0 as const,
  wings: 0 as const,
  covering: "fur",
  size,
  moves,
  eats: "grass",
  level: 2,
  neck: 0.4,
  tail: 0.3,
  features: [],
  warm: true,
});
let n = 0;
const lineage = (
  name: string,
  niche: string,
  size: number,
  arose: number,
  died: number | null,
) => ({
  ref: `spec:0:${n++}`,
  name,
  niche,
  arose,
  died,
  size,
  level: niche.includes("hunt") ? 3 : 2,
  body: body(size, niche === "swimmer" ? "swim" : "walk"),
  words: `a ${niche}`,
});
const age = (index: number) => ({
  index,
  from: 400 - index * 50,
  to: 350 - index * 50,
  kind: "quiet",
  seaLevel: 0,
  warmth: 1,
  forests: true,
});
const PLAN = {
  seed: "band test",
  name: "band test",
  worldAge: 4500,
  rungs: [],
  drop: null,
  acts: {
    ages: [],
    dawn: null,
    lives: [],
    peopling: { seasLow: false, age: null, cradle: null },
  },
  peopling: null,
  ages: [age(0), age(1), age(2)],
  lineages: [
    lineage("grey ox", "grazer", 300, 1, null),
    lineage("dun deer", "browser", 90, 1, null),
    lineage("red cat", "hunter", 150, 1, null),
    lineage("pale hare", "seed-eater", 3, 2, null),
  ],
  people: null,
} as unknown as GenesisPlan;

/** Led bands step through their hand (view/band-led.ts LedBand.step); others as ever. */
const hands = new WeakMap<BandState, LedBand>();
const stepOf = (b: BandState, m: MeadowState) => {
  const l = hands.get(b);
  if (l) l.step(b, m);
  else stepBand(b, m);
};
const lead = (b: BandState, grain: boolean): LedBand => {
  const l = new LedBand(b, grain);
  hands.set(b, l);
  return l;
};
const live = (b: BandState, m: MeadowState, days: number, each?: () => void) => {
  for (let i = 0; i < (days * BAND_DAY) / MEADOW_STEP; i++) {
    stepMeadow(m);
    stepOf(b, m);
    each?.();
  }
};
/** On to the next morning's hour (h). */
const until = (b: BandState, m: MeadowState, hour: number) => {
  for (let i = 0; i < BAND_DAY / MEADOW_STEP && Math.abs(bandHour(b) - hour) > 0.1; i++) {
    stepMeadow(m);
    stepOf(b, m);
  }
};

test("a band led and fed well has children; the same band not led is as it was", () => {
  const m = newMeadow(PLAN, 2, PLAN.seed),
    b = newBand(m, 14, "the Ana", PLAN.seed),
    l = lead(b, true);
  // (Its store kept full, as a hand that feeds it well would: three nights running full, a child.)
  live(b, m, 7, () => (b.food = Math.max(b.food, 6.5)));
  assert.ok(l.born >= 2, `${l.born} born`);
  assert.equal(b.people.length, 14 + l.born);
  assert.ok(b.people.filter((p) => p.kin === "child").length >= 2 + l.born);
  // (Never past twice what it was.)
  live(b, m, 30, () => (b.food = Math.max(b.food, 6.5)));
  assert.ok(b.people.length <= 28);
  // (Starved, the weakest lost.)
  const before = b.people.length;
  live(b, m, 4, () => (b.food = 0));
  assert.ok(l.lost >= 1 && b.people.length === before - l.lost, `${l.lost} lost`);
  // (Not led, the same land and seed: none born, none lost.)
  const m2 = newMeadow(PLAN, 2, PLAN.seed),
    b2 = newBand(m2, 14, "the Ana", PLAN.seed);
  live(b2, m2, 7, () => (b2.food = Math.max(b2.food, 6.5)));
  assert.equal(b2.people.length, 14);
});

test("seed dropped by the fire comes up where the band camps again days after, if a wild grain grows there", () => {
  for (const grain of [true, false]) {
    const m = newMeadow(PLAN, 2, PLAN.seed),
      b = newBand(m, 14, "the Ana", PLAN.seed),
      l = lead(b, grain);
    l.grass = true;
    /** Come to their ground (walking on, they are let arrive), on to the next morning. */
    const morning = () => {
      for (let k = 0; k < 6; k++) {
        until(b, m, 8);
        if (!b.going) return;
        live(b, m, 0.3);
      }
    };
    live(b, m, 1.5);
    const old = l.seed.find((s) => s.n >= 3);
    assert.ok(old, `seed dropped: ${JSON.stringify(l.seed)}`);
    // (Walked on, some way off; lived there some days; walked back to the old camp.)
    morning();
    if (Math.hypot(b.camp.x - old.x, b.camp.z - old.z) < 30)
      assert.equal(orderWalk(b, l, old.x + 60, old.z), null);
    live(b, m, 1.2);
    live(b, m, 4.5);
    morning();
    if (!l.sprouted && Math.hypot(b.camp.x - old.x, b.camp.z - old.z) >= 10)
      assert.equal(orderWalk(b, l, old.x, old.z), null);
    live(b, m, 1.2);
    live(b, m, 1);
    assert.equal(
      !!l.sprouted,
      grain,
      `${grain ? "" : "no "}grain come up: ${JSON.stringify(l.sprouted)}`,
    );
    if (grain) assert.ok(Math.hypot(l.sprouted!.x - old.x, l.sprouted!.z - old.z) < 8);
  }
});

test("the hunters sent after a beast they could take, by day; the band walked on by day; why not where not", () => {
  const m = newMeadow(PLAN, 2, PLAN.seed),
    b = newBand(m, 14, "the Ana", PLAN.seed);
  const l = lead(b, true);
  until(b, m, 22);
  const q = m.beasts.find((x) => bandQuarry(m, x))!;
  assert.match(orderHunt(b, m, q.id)!, /by day/);
  until(b, m, 9);
  assert.match(orderWalk(b, l, b.camp.x + 2, b.camp.z)!, /camped/);
  const near = m.beasts.find(
    (x) => bandQuarry(m, x) && Math.hypot(x.x - b.camp.x, x.z - b.camp.z) < 60,
  );
  if (near && !b.kill) {
    assert.equal(orderHunt(b, m, near.id), null);
    assert.equal(b.quarry, near.id);
  }
  const great = m.beasts.find((x) => !bandQuarry(m, x));
  if (great && !b.kill) assert.match(orderHunt(b, m, great.id)!, /too great|too far/);
  // (Told to walk on, it packs up at the next first light and comes to that ground.)
  const to = { x: b.camp.x + 40, z: b.camp.z };
  assert.equal(orderWalk(b, l, to.x, to.z), null);
  live(b, m, 1.5);
  assert.ok(
    Math.hypot(b.camp.x - to.x, b.camp.z - to.z) < 14,
    `camped at ${JSON.stringify(b.camp)}, not by ${JSON.stringify(to)}`,
  );
});

test("a band settling by its grain stays there, raises its homes by daylight on clear ground, and reaps its first harvest", () => {
  const m = newMeadow(PLAN, 2, PLAN.seed),
    b = newBand(m, 14, "the Ana", PLAN.seed),
    l = lead(b, true);
  // (Its grain come up where it camps: settled by it from now.)
  l.sprouted = { x: b.camp.x + 4, z: b.camp.z };
  l.settling = true;
  until(b, m, 8);
  assert.ok(l.settledAt(b), "settled by its grain");
  const camp = { ...b.camp };
  assert.match(l.reap(b) ?? "", /ripens in/);
  for (let k = 0; k < 3; k++) {
    assert.equal(l.raise(b, m), null, `home ${k + 1} begun`);
    assert.match(l.raise(b, m) ?? "", /being raised/);
    live(b, m, 1.2, () => (b.food = Math.max(b.food, 3)));
    until(b, m, 8);
  }
  assert.deepEqual(l.homesDone(), { done: 3, of: 3 });
  assert.match(l.raise(b, m) ?? "", /stand/);
  // (Stayed where it settled, every day of it.)
  assert.deepEqual(b.camp, camp);
  // (One thing to a piece of ground: no home on another, a shelter, a shrub, the pond.)
  for (const h of l.homes) {
    for (const o of l.homes) if (o !== h) assert.ok(Math.hypot(o.x - h.x, o.z - h.z) >= o.r + h.r);
    for (const s of b.shelters) assert.ok(Math.hypot(s.x - h.x, s.z - h.z) >= h.r + 3.4 * b.spread);
    for (const s of m.shrubs) assert.ok(Math.hypot(s.x - h.x, s.z - h.z) >= s.r + h.r);
    if (m.pond) assert.ok(Math.hypot(m.pond.x - h.x, m.pond.z - h.z) >= m.pond.r + h.r);
  }
  // (Ripe three days after it was sown, reaped by day: a full store.)
  for (let k = 0; k < 4 && (l.ripeIn(b) ?? 0) > 0; k++) live(b, m, 1);
  until(b, m, 10);
  const food = b.food;
  assert.equal(l.reap(b), null);
  assert.ok(b.food >= food + 5.9 && l.field!.reaped);
  assert.match(l.reap(b) ?? "", /harvest is in/);
  // (Its village founded, rising: its leaders' hall, larger than a home, two days' work, on ground of its own.)
  l.settling = false;
  l.rising = true;
  assert.equal(l.raise(b, m, true), null);
  live(b, m, 1.2, () => (b.food = Math.max(b.food, 3)));
  assert.ok(l.hallBuilt() > 0.4 && l.hallBuilt() < 1, `${l.hallBuilt()}`);
  live(b, m, 1.2, () => (b.food = Math.max(b.food, 3)));
  until(b, m, 8);
  assert.equal(l.hallBuilt(), 1);
  assert.deepEqual(l.homesDone(), { done: 3, of: 3 });
  const hall = l.homes.find((h) => h.hall)!;
  assert.ok(hall.r > l.homes[0]!.r);
  for (const h of l.homes)
    if (h !== hall) assert.ok(Math.hypot(h.x - hall.x, h.z - hall.z) >= h.r + hall.r);
  assert.match(l.raise(b, m, true) ?? "", /hall stands/);
  assert.deepEqual(b.camp, camp);
});

test("its village founded, it grows by choice: more homes on clear ground, fields sown by day that feed it every few days", () => {
  const m = newMeadow(PLAN, 2, PLAN.seed),
    b = newBand(m, 14, "the Ana", PLAN.seed),
    l = lead(b, true);
  l.sprouted = { x: b.camp.x + 4, z: b.camp.z };
  l.rising = true;
  until(b, m, 8);
  assert.ok(l.settledAt(b));
  // (Its first three homes, then three more: the fourth beyond is refused.)
  for (let k = 0; k < 6; k++) {
    assert.equal(l.raise(b, m), null, `home ${k + 1} begun`);
    live(b, m, 1.2, () => (b.food = Math.max(b.food, 3)));
    until(b, m, 8);
  }
  assert.equal(l.grown().homes, 3);
  assert.match(l.raise(b, m) ?? "", /no more homes/);
  // (A field by day, seed out of its store; none by night.)
  until(b, m, 10);
  b.food = 4;
  assert.equal(l.sowField(b, m), null);
  assert.equal(b.food, 3.5);
  assert.equal(l.grown().fields, 1);
  const f = l.fields[0]!;
  for (const h of l.homes) assert.ok(Math.hypot(h.x - f.x, h.z - f.z) >= h.r + f.r);
  // (Ripe three days on: reaped by the band itself, food stored, sown again.)
  const before = f.yields;
  live(b, m, 3.2, () => (b.food = Math.max(b.food, 3)));
  assert.ok(f.yields > before, "reaped and sown again");
  until(b, m, 22);
  assert.match(l.sowField(b, m) ?? "", /by day|no clear ground|sown/);
});

test("a village begun at by the god's hand has its grain, its homes and its harvest, and can grow", () => {
  const m = newMeadow(PLAN, 2, PLAN.seed),
    b = newBand(m, 14, "the Ana", PLAN.seed),
    l = lead(b, true);
  l.rising = true;
  assert.equal(l.settledAt(b), false, "no grain by it, before");
  l.settledByHand(b, m);
  assert.ok(l.settledAt(b));
  assert.deepEqual(l.homesDone(), { done: 3, of: 3 });
  assert.equal(l.raising, -1);
  assert.equal(l.raise(b, m), null, "a fourth home begun, its village growing");
});

test("fresh tracks respect herd limits, camp reach, tame stock and repeat orders", () => {
  const m = newMeadow(PLAN, 2, PLAN.seed),
    b = newBand(m, 14, "the Ana", PLAN.seed, 8);
  m.beasts = [];
  assert.equal(freshTracks(b, m), true);
  const q = nearestGame(b, m)!;
  assert.ok(q);
  assert.equal(freshTracks(b, m), false);
  q.x = b.camp.x + 65;
  assert.equal(nearestGame(b, m, q, 16), null);
  q.x = b.camp.x;
  assert.equal(orderHunt(b, m, q.id), null);
  b.chase = 8;
  assert.equal(orderHunt(b, m, q.id), null);
  assert.equal(b.chase, 8);
  assert.equal(b.tries, 1);
  b.quarry = -1;
  for (const k of m.kinds) k.tame = true;
  assert.equal(nearestGame(b, m), null);
  assert.equal(freshTracks(b, m), false);
});
test("a land without game supports daily trips, with time and supply costs and no fake kills", () => {
  const m = newMeadow(PLAN, 2, PLAN.seed),
    b = newBand(m, 14, "the Ana", PLAN.seed, 8),
    l = lead(b, true);
  for (const k of m.kinds) k.tame = true;
  b.food = 0.5;
  assert.match(l.forage(b, true)!, /Pack/);
  assert.equal(l.forage(b, false), null);
  live(b, m, 1 / 24);
  assert.equal(l.pendingMeals, 0);
  live(b, m, 1.1 / 24);
  assert.equal(l.pendingMeals, 1);
  assert.equal(l.trips, 1);
  assert.equal(b.kills, 0);
  assert.match(l.forage(b, false)!, /per day/);
  b.day++;
  b.clock = (BAND_DAY * 14) / 24;
  assert.match(l.forage(b, true)!, /earlier/);
  b.clock = BAND_DAY / 3;
  const before = b.food;
  assert.equal(l.forage(b, true), null);
  assert.equal(b.food, before - 1);
  live(b, m, 5.1 / 24);
  assert.equal(l.trips, 2);
  assert.ok(b.food > before + 2);
});

test("fishing reserves pond food once and brings the crew home without a hunt", () => {
  const m = newMeadow(PLAN, 2, PLAN.seed),
    b = newBand(m, 14, "the Ana", PLAN.seed, 8),
    l = lead(b, true);
  const p = m.pond!;
  b.camp.x = p.x - p.r - 10;
  b.camp.z = p.z;
  const k = m.kinds[m.beasts[0]!.kind]!;
  m.kinds[m.beasts[0]!.kind] = { ...k, feed: "swim", tame: false };
  p.food = 0.2;
  assert.match(l.fish(b, m)!, /recover/);
  p.food = 1;
  assert.equal(l.fish(b, m), null);
  assert.equal(p.food, 0.7);
  assert.ok(l.party?.ids.length);
  assert.ok(l.forage(b, false));
  live(b, m, 4.1 / 24);
  assert.ok(l.party?.returning);
  live(b, m, 3.1 / 24);
  assert.equal(l.party, null);
  assert.equal(l.fishing, false);
  assert.equal(l.trips, 1);
});

test("direct orders harvest real grass and only pay once back in camp", () => {
  const m = newMeadow(PLAN, 2, PLAN.seed),
    b = newBand(m, 14, "the Ana", PLAN.seed, 8);
  const p = b.people.find((p) => p.kin === "grown" && !p.hunter)!;
  b.people = [p];
  const x = b.camp.x + 12,
    z = b.camp.z,
    c = meadowCellAt(x, z);
  m.grass[c] = 0;
  assert.match(sendWorker(b, m, p, x, z)!, /Sparse/);
  m.grass[c] = 1;
  assert.equal(sendWorker(b, m, p, x, z), null);
  for (let i = 0; i < 1200 && !p.carrying; i++) stepBand(b, m);
  assert.equal(p.carrying, "food");
  assert.equal(b.gathered, 0);
  assert.ok(Math.abs(m.grass[c]! - 0.75) < 0.001);
  for (let i = 0; i < 1200 && p.order; i++) stepBand(b, m);
  assert.equal(p.order, undefined);
  assert.equal(b.gathered, 1);
});
test("recall on the way out never grants food", () => {
  const m = newMeadow(PLAN, 2, PLAN.seed),
    b = newBand(m, 14, "the Ana", PLAN.seed, 8);
  const p = b.people.find((p) => p.kin === "grown" && !p.hunter)!;
  b.people = [p];
  const x = b.camp.x + 12,
    z = b.camp.z;
  m.grass[meadowCellAt(x, z)] = 1;
  assert.equal(sendWorker(b, m, p, x, z), null);
  p.order!.back = true;
  for (let i = 0; i < 1200 && p.order; i++) stepBand(b, m);
  assert.equal(p.order, undefined);
  assert.equal(b.gathered, 0);
});

test("feeding a wild herd takes two days and protects it from hunters", () => {
  const m = newMeadow(PLAN, 2, PLAN.seed),
    b = newBand(m, 14, "the Ana", PLAN.seed, 8),
    l = lead(b, true);
  const q = m.beasts[0]!;
  q.x = b.camp.x;
  q.z = b.camp.z;
  m.kinds[q.kind] = { ...m.kinds[q.kind]!, feed: "graze", tame: false };
  b.food = 3;
  assert.equal(l.tend(b, m, q.id), null);
  assert.match(l.tend(b, m, q.id)!, /tomorrow/);
  b.day++;
  b.quarry = q.id;
  assert.equal(l.tend(b, m, q.id), null);
  assert.equal(b.food, 2);
  assert.equal(b.quarry, -1);
  assert.equal(m.kinds[q.kind]!.tame, true);
});
test("manual building refuses overlapping sites and spends seed only on success", () => {
  const m = newMeadow(PLAN, 2, PLAN.seed),
    b = newBand(m, 14, "the Ana", PLAN.seed, 8),
    l = lead(b, true);
  l.sprouted = { x: b.camp.x + 4, z: b.camp.z };
  l.rising = true;
  b.food = 5;
  assert.ok(l.sowField(b, m, b.camp));
  assert.equal(b.food, 5);
  let placed = false;
  for (let i = 0; i < 30 && !placed; i++) {
    const site = { x: b.camp.x + Math.sin(i) * 24, z: b.camp.z + Math.cos(i) * 24 };
    if (l.sowField(b, m, site)) continue;
    placed = true;
    assert.equal(l.fields[0]!.x, site.x);
    assert.ok(l.raise(b, m, false, site));
  }
  assert.ok(placed);
  assert.ok(b.food < 5);
});

test("raid positions use the meadow and leave camp state untouched through a reload", () => {
  const m = newMeadow(PLAN, 2, PLAN.seed),
    b = newBand(m, 14, "the Ana", PLAN.seed),
    before = structuredClone(b.people);
  const r: Raid = muster("camp", "rush", 5, 4, 1);
  r.site = siteFor(b, m);
  const target = r.units.findIndex((p) => !p.ours);
  direct(r, onGround(r.site, r.units[target]!));
  assert.equal(r.focus, target);
  for (let i = 0; i < 60; i++) advance(r, 1 / 30);
  const restored = structuredClone(r);
  assert.deepEqual(raidScene(r, b, []), raidScene(restored, b, []));
  assert.deepEqual(b.people, before);
  commandRaid(restored, 3);
  assert.equal(restored.end, "retreat");
});
test("night attackers can breach camp or be repelled", () => {
  for (const breach of [true, false]) {
    const r: Raid = muster("camp", "rush", 6, 2, 1);
    r.defending = true;
    r.alarm = true;
    commandRaid(r, 1);
    if (breach) Object.assign(r.units.at(-1)!, { x: 32, y: 145 });
    for (let i = 0; i < 750 && !r.end; i++) advance(r, 1 / 30);
    assert.equal(r.end, breach ? "defeat" : "won");
    assert.equal(r.loot, false);
  }
});

test("four fixed camps survive travel, scouting, return and recovery", () => {
  const m = newMeadow(PLAN, 2, PLAN.seed),
    b = newBand(m, 14, "Ana", PLAN.seed);
  const camps: Settlement[] = [];
  for (let i = 0; i < 4; i++) {
    const c = settlement(b, m, camps, 10),
      p = campCentre(c);
    assert.ok(camps.every((x) => Math.hypot(campCentre(x).x - p.x, campCentre(x).z - p.z) > 18));
    camps.push(c);
    const r: Raid = muster("camp", "rush", 5, c.guards, 1);
    r.site = c.site;
    depart(r, b.camp, m.pond, undefined, true);
    for (let j = 0; j < 550; j++) advance(r, 1 / 30);
    assert.equal(metresLeft(r), 0);
    assert.ok(r.units.every((u) => u.hp === u.max));
    const saved = structuredClone(r);
    commandRaid(saved, 3);
    for (let j = 0; j < 550 && !saved.end; j++) advance(saved, 1 / 30);
    assert.equal(saved.end, "cancel");
    commandRaid(r, 0);
    assert.equal(r.march, undefined);
    assert.deepEqual(raidScene(r, b, []).marks.cache, p);
    r.end = "won";
    for (const u of r.units) if (!u.ours) u.hp = 0;
    assert.equal(resolveCamp(c, r), 3);
    assert.equal(resolveCamp(c, r), 0);
    assert.equal(c.guards, 1);
    recoverCamp(c, 10, b.day + 2);
    assert.equal(c.guards, 3);
    assert.equal(c.food, 1);
    assert.deepEqual(campCentre(c), p);
  }
});
