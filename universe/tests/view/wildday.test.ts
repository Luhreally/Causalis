// The wild's day about a town entered (view/wildday.ts): a band's runs are a pure function of the town, the band and the
// day; a band that has killed does not go out the day after; what a beast is said to be at is what is drawn of it (a herd
// run at runs, and is said to; what was brought down lies where the run ended, and the band about it); and by the
// screen's own clock, as the town is seen without the mode, nothing of it is drawn.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { VillagePlan } from "../../src/bridge/index.ts";
import {
  WILD_DAY,
  beastsAt,
  defaultBody,
  faunaOf,
  wildBandAt,
  wildBandsOf,
  wildBandPresent,
  wildFled,
  wildHunts,
  wildRound,
  wildSaidOf,
  wildTargetsOf,
  type BeastNow,
} from "../../src/view/index.ts";

const DAY = 86_400,
  TOWN = "town:0:7",
  BAND = "spec:0:9#0";

const plan: VillagePlan = {
  ref: TOWN,
  name: "Herdwick",
  population: 120,
  market: false,
  hand: false,
  districts: null,
  biome: 8,
  seed: 5,
  homes: [{ x: 20, z: 0, yaw: 0, household: null }],
  fields: [{ x: 160, z: 20, w: 40, d: 25, yaw: 0 }],
  pasture: { x: -200, z: 0, r: 90 },
  wild: 320,
  water: { x: 0, z: -700 },
  house: { walls: "wattle", roof: "thatch", form: "long", pitch: 45, design: null },
  body: null,
  road: { x: 0, z: 1100 },
  people: [],
  fauna: {
    wild: [
      {
        ref: "spec:0:3",
        name: "grey ox",
        niche: "grazer",
        size: 480,
        wool: false,
        stock: 0.9,
        body: defaultBody("grazer", 480, false),
      },
      {
        ref: "spec:0:9",
        name: "spotted bear",
        niche: "hunter",
        size: 280,
        wool: false,
        stock: 0.6,
        body: defaultBody("hunter", 280, false),
      },
      {
        ref: "spec:0:69",
        name: "spotted hyena",
        niche: "scavenger",
        size: 50,
        wool: false,
        stock: 0.5,
        body: { ...defaultBody("scavenger", 50, false), eats: "carrion" },
      },
    ],
    flock: null,
    raided: false,
  },
} as unknown as VillagePlan;

test("a band's runs are the same whenever they are asked, at dawn or at dusk", () => {
  const a = wildHunts(TOWN, BAND, 54_000, 54_200),
    b = wildHunts(TOWN, BAND, 54_000, 54_200);
  assert.deepEqual(a, b);
  assert.ok(a.length > 80, `${a.length} runs in 200 days`);
  for (const h of a) {
    const hour = (h.at - h.day * DAY) / 3600;
    assert.ok((hour >= 5 && hour <= 6.75) || (hour >= 17.25 && hour <= 19), `a run at ${hour}`);
  }
  // (Another band of the same town goes out by its own days.)
  assert.notDeepEqual(
    wildHunts(TOWN, "spec:0:9#1", 54_000, 54_040).map((h) => h.at),
    a.filter((h) => h.day <= 54_040).map((h) => h.at),
  );
});

test("a band that has killed feeds, and does not go out the day after; one that has not is hungry", () => {
  let kills = 0,
    runs = 0;
  for (let epoch = 3000; epoch < 3060; epoch++) {
    const round = wildRound(TOWN, BAND, epoch);
    assert.equal(round.length, WILD_DAY.epoch);
    assert.ok(round[0], "it goes out on the day its count begins anew");
    round.forEach((h, k) => {
      if (!h) return;
      runs++;
      if (!h.kill) return;
      kills++;
      if (k + 1 < round.length) assert.equal(round[k + 1], null, "fed, it does not go out");
      const next = round.slice(k + 2).find((x) => x);
      if (next) assert.ok(next.hungry >= 2, `it goes out ${next.hungry} days after it fed`);
    });
  }
  const share = kills / runs;
  assert.ok(share > 0.22 && share < 0.38, `${kills} kills of ${runs} runs`);
});

test("a band's hour: on its way, creeping up, running, then at its kill or lying up; told with why", () => {
  const h = wildHunts(TOWN, BAND, 54_000, 54_100).find((x) => x.kill)!,
    miss = wildHunts(TOWN, BAND, 54_000, 54_100).find((x) => !x.kill)!;
  assert.equal(wildBandAt(TOWN, BAND, h.at - 2 * 3600).state, "prowl");
  assert.equal(wildBandAt(TOWN, BAND, h.at - 600).state, "stalk");
  assert.equal(wildBandAt(TOWN, BAND, h.at + 60).state, "rush");
  assert.equal(wildBandAt(TOWN, BAND, h.at + WILD_DAY.rush + 600).state, "feed");
  assert.equal(wildBandAt(TOWN, BAND, h.at + WILD_DAY.rush + WILD_DAY.feed + 600).state, "fed");
  assert.equal(wildBandAt(TOWN, BAND, miss.at + WILD_DAY.rush + 600).state, "missed");
  // (Through one run its round goes on and never back; the round after begins where it ended.)
  let phi = -1;
  for (let t = h.at - WILD_DAY.prowl + 1; t < h.at + WILD_DAY.rush; t += 120) {
    const now = wildBandAt(TOWN, BAND, t);
    assert.equal(now.cycle, h.day);
    assert.ok(now.phi >= phi, `phi ${now.phi} after ${phi}`);
    phi = now.phi;
  }
  assert.equal(wildBandAt(TOWN, BAND, h.at + WILD_DAY.rush + 1).cycle, h.day);
  assert.ok(wildBandAt(TOWN, BAND, h.at + WILD_DAY.rush + 1).phi >= 0.84);
  // (A herd run at is away at the run's end and back on its ground some hours after.)
  assert.equal(wildFled(h, h.at - 1), 0);
  assert.ok(wildFled(h, h.at + WILD_DAY.rush) > 0.99);
  assert.equal(wildFled(h, h.at + WILD_DAY.rush + WILD_DAY.back + 1), 0);
});

test("drawn by the wild's day: the herd runs as the band runs at it, the kill lies still, and each is said so", () => {
  const fauna = faunaOf(plan, 80, 1, false),
    bands = wildBandsOf(fauna),
    band = bands[0]!,
    out: BeastNow[] = [];
  assert.ok(band, "a band of the hunters is laid out");
  assert.equal(band.name, "spotted bear");
  assert.equal(band.prey.name, "grey ox");
  const h = wildHunts(TOWN, band.band, 54_000, 54_100).find((x) => x.kill)!,
    at = (t: number) => {
      const n = beastsAt(fauna, 100, out, t, TOWN);
      return out.slice(0, n).map((b) => ({ ...b, pose: { ...b.pose } }));
    },
    said = (b: BeastNow, t: number) => wildSaidOf(fauna, b, t, TOWN)!,
    hunter = (list: BeastNow[]) => list.find((b) => b.id === 900000 + band.pack * 100)!,
    ox = (list: BeastNow[]) =>
      list.find((b) => !b.dead && b.id < 800000 && b.herd === wildTargetsOf(fauna)[band.pack])!;

  // (Creeping up: the band low, the herd's heads up; said so, with why.)
  const stalk = at(h.at - 600);
  assert.ok(hunter(stalk).pose.crouch > 0);
  assert.match(said(hunter(stalk), h.at - 600).now, /Creeping up on the grey ox herd/);
  assert.match(said(hunter(stalk), h.at - 600).why, /Hungry/);
  assert.match(said(ox(stalk), h.at - 600).now, /Wary/);
  assert.match(said(ox(stalk), h.at - 600).why, /spotted bear are creeping up/);
  // (The run: both at the run, each said so; what hunts whom is told by their lineages.)
  const run = at(h.at + WILD_DAY.rush * 0.5);
  assert.equal(hunter(run).pose.gait, 2);
  assert.equal(ox(run).pose.gait, 2);
  assert.match(said(hunter(run), h.at + 60).now, /Running at the grey ox herd/);
  assert.match(said(ox(run), h.at + 60).now, /Running from the spotted bear/);
  assert.deepEqual(said(ox(run), h.at + 60).with, ["spec:0:9"]);
  assert.deepEqual(said(hunter(run), h.at + 60).with, ["spec:0:3"]);
  assert.equal(said(hunter(run), h.at + 60).role, "hunter");
  assert.equal(said(ox(run), h.at + 60).role, "prey");
  // (Brought down: one lies where the run ended, still from then on, the band about it with its heads down.)
  const fed = at(h.at + WILD_DAY.rush + 1200),
    later = at(h.at + WILD_DAY.rush + 7200),
    down = fed.find((b) => b.dead)!,
    still = later.find((b) => b.dead)!;
  assert.ok(down && still, "what was brought down lies there");
  assert.equal(fauna.species[down.species]!.name, "grey ox");
  assert.ok(Math.hypot(down.x - still.x, down.z - still.z) < 0.01, "it lies still");
  assert.ok(
    Math.hypot(hunter(fed).x - down.x, hunter(fed).z - down.z) < 12,
    "the band is about its kill",
  );
  assert.equal(hunter(fed).pose.head, 1);
  assert.match(said(hunter(fed), h.at + WILD_DAY.rush + 1200).now, /Feeding/);
  assert.match(said(down, h.at + WILD_DAY.rush + 1200).now, /brought down/);
  assert.match(said(ox(fed), h.at + WILD_DAY.rush + 1200).now, /Coming back/);
  assert.match(said(ox(fed), h.at + WILD_DAY.rush + 1200).why, /brought one of it down/);
  // (Eaten: gone the day after.)
  assert.equal(
    at(h.at + WILD_DAY.rush + WILD_DAY.carcass + 60).some((b) => b.dead),
    false,
  );
  // (A run that fails brings none down.)
  const miss = wildHunts(TOWN, band.band, 54_000, 54_100).find((x) => !x.kill)!;
  assert.equal(
    at(miss.at + WILD_DAY.rush + 1200).some((b) => b.dead && b.id >= 800000),
    false,
  );
  // (By night a herd of the wild lies up, and is said to.)
  const night = h.day * DAY + 1.5 * 3600;
  if (wildBandAt(TOWN, band.band, night).state !== "stalk") {
    const lying = at(night);
    assert.ok(ox(lying).pose.crouch > 0.5, "lying by night");
    assert.match(said(ox(lying), night).now, /Lying up for the night|Coming back/);
  }
});

test("by the screen's own clock, as a town not entered is seen, nothing of the wild's day is drawn", () => {
  const fauna = faunaOf(plan, 80, 1, false),
    a: BeastNow[] = [],
    b: BeastNow[] = [],
    h = wildHunts(TOWN, wildBandsOf(fauna)[0]!.band, 54_000, 54_100).find((x) => x.kill)!,
    t = h.at + WILD_DAY.rush + 1200;
  // (No town named: the same beasts in the same places as before there was a wild's day, none brought down.)
  const n = beastsAt(fauna, 100, a, t),
    m = beastsAt(fauna, 100, b, t, null);
  assert.equal(n, m);
  assert.equal(
    a.slice(0, n).some((x) => x.id >= 800000 && x.id < 900000),
    false,
  );
  assert.deepEqual(
    a.slice(0, n).map((x) => [x.id, x.x, x.z]),
    b.slice(0, m).map((x) => [x.id, x.x, x.z]),
  );
});

test("a hunt belongs in the local log only while its herd is passing through", () => {
  const band = wildBandsOf(faunaOf(plan, 80, 1, false))[0]!;
  const migrant = { ...band, pass: { rank: 0.5, width: 0.15, way: [1, 0] as const } };
  const days = Array.from({ length: 365 }, (_, d) => d * 86_400);
  assert.ok(days.some(t => wildBandPresent(migrant, t)));
  assert.ok(days.some(t => !wildBandPresent(migrant, t)));
  assert.ok(days.every(t => wildBandPresent({ ...band, pass: undefined }, t)));
  assert.ok(days.every(t => wildBandPresent({ ...migrant, pass: { ...migrant.pass, still: true } }, t)));
});
