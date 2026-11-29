// A land's hands go a share of the way to the work its wages ask each year, all of it where it went hungry; and those who work
// its fields live by them, so its town draws only the rest (asked 2026-11-28: first light's farmers swung by a tenth of their
// grown every year in most of its great lands, and their 47 villages stood empty every other year while a million farmed).
import { test } from "node:test";
import assert from "node:assert/strict";
import { YEAR, seedFromText } from "../../src/kernel/index.ts";
import { OCC } from "../../src/rules/index.ts";
import { adults, makePopulationWorld, populationContext } from "../../src/sim/index.ts";
import { FAMINE, WORK_TAKEN_UP, workShift } from "../../src/sim/population/systems.ts";
import type { Province } from "../../src/sim/population/model.ts";

test("a land goes a share of the way to its work's shares in a year, and all of it where it went hungry", () => {
  const land = (leanest: number) => ({ leanest }) as unknown as Province;
  assert.ok(WORK_TAKEN_UP > 0 && WORK_TAKEN_UP < 1);
  assert.equal(workShift(land(1000)), WORK_TAKEN_UP);
  assert.equal(workShift(land(FAMINE)), WORK_TAKEN_UP, "seven-tenths fed is lean, not hungry");
  assert.equal(workShift(land(FAMINE - 1)), 1);
});

test("a land's farmers do not swing back and forth, and its villages hold those who work its fields", () => {
  const world = makePopulationWorld(seedFromText("juniper"), { start: "spread" }),
    ctx = populationContext(world),
    shares = new Map<number, number[]>();
  let lands = 0,
    emptyWhileFarmed = 0;
  for (let y = 100; y <= 160; y++) {
    world.runTo(y * YEAR);
    for (const p of ctx.provinces.all()) {
      const grown = adults(p, ctx.life);
      if (grown < 1000) continue;
      let a = shares.get(p.cell);
      if (!a) shares.set(p.cell, (a = []));
      a[y - 100] = p.occupation(OCC.farmer) / grown;
      // (A land whose fields are worked by more than its villages' share of a village each: none of them stands empty.)
      const villages = ctx.settlements.inProvince(p.cell),
        field = p.occupation(OCC.farmer) + p.occupation(OCC.herder);
      if (villages.length > 1 && field > 500 * villages.length) {
        lands++;
        if (villages.some((v) => v.population <= 0)) emptyWhileFarmed++;
      }
    }
  }
  let swinging = 0,
    weighed = 0;
  for (const a of shares.values()) {
    if (a.length < 61 || a.some((x) => x === undefined)) continue;
    weighed++;
    let turns = 0;
    for (let i = 2; i < a.length; i++) {
      const d1 = a[i - 1]! - a[i - 2]!,
        d2 = a[i]! - a[i - 1]!;
      if (d1 * d2 < 0 && Math.abs(d1) > 0.02 && Math.abs(d2) > 0.02) turns++;
    }
    if (turns >= 20) swinging++;
  }
  assert.ok(weighed > 0, "lands of a thousand grown to weigh");
  assert.equal(swinging, 0, `of ${weighed} lands`);
  assert.equal(emptyWhileFarmed, 0, `of ${lands} land-years`);
});
