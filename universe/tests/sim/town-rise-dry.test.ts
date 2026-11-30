// A town wary of floods keeps its new homes off its flood ground (sim/town/sites.ts floodGround); the greatest fire lays all the
// ground it reaches in ash, that ground with the rest (TownBuilder.flatten). When its years in ash are up, the town rises on it
// again: no home of a wary town may rise on its flood ground, and every home it holds is counted where it stands.
import { test } from "node:test";
import assert from "node:assert/strict";
import { World, seedFromText, type Ref } from "../../src/kernel/index.ts";
import { HOLDS } from "../../src/rules/index.ts";
import {
  TownBuilder,
  TownStore,
  floodGround,
  housingOf,
  levelsOf,
  townSeed,
  Civics,
  Runs,
  type PopulationContext,
} from "../../src/sim/index.ts";

test("a wary town risen from the greatest fire's ash raises no home on its flood ground", () => {
  const world = new World(seedFromText("risen dry")),
    store = world.register(new TownStore()),
    ctx = { world } as unknown as PopulationContext;
  const f = store.add({
    town: "town:risen" as Ref,
    family: "grid",
    phase: 0,
    next: 0,
    homes: HOLDS.map(() => 0),
    open: [],
    aim: -1,
    raise: 0,
    passed: -1,
    changes: new Runs(),
    civics: new Civics(),
    walls: null,
    lean: 0,
    forsaken: null,
    emptied: -1,
    engines: -1,
    order: 0xfff,
    place: -1,
  });
  for (let y = 1; y <= 40; y++) {
    const b = new TownBuilder(ctx, y);
    b.settle(f);
    b.grow(f, y * 400, 2, 1, -1, true);
  }
  const seed = townSeed(f.town),
    flood = (p: number) => floodGround(seed, Math.floor(p / 8)),
    people = housingOf(f);
  new TownBuilder(ctx, 41).flatten(f, 0.5, 3);
  let ashen = 0;
  for (const c of f.changes)
    if (c[0] === 5) for (let p = c[1]; p < c[2]; p++) if (flood(p)) ashen++;
  assert.ok(ashen > 0, "the fire's ash lies over some of its flood ground");
  for (let y = 42; y <= 50; y++) {
    const b = new TownBuilder(ctx, y);
    b.settle(f);
    b.rise(f, people * 2, 2, 1, -1, true);
  }
  const levels = levelsOf(f, 0, f.next),
    counted = HOLDS.map(() => 0);
  let risen = 0;
  for (let p = 0; p < f.next; p++) {
    if (flood(p)) assert.equal(levels[p], -1, `a home risen on flood ground, lot ${p}`);
    if (levels[p]! >= 0) counted[levels[p]!]!++;
  }
  for (const c of f.changes) if (c[0] === 0 && c[3] >= 42) risen += c[2] - c[1];
  assert.ok(risen > 0, "homes rose from the ash");
  assert.deepEqual(counted, f.homes, "its homes as its lots tell them");
});
