// A great city's buildings past its lots drawn are drawn as themselves on its sprawl's blocks (owner: towns scale without
// glitching; low detail looks like high detail): its smithies, workshops and mills there were drawn nowhere, 4,653 of them
// in 326 towns of first light at 600 past the 8,000 lots a desk draws, their lots left bare among its homes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { EARTH } from "../../src/host/planet.ts";
import { townSite } from "../../src/host/village.ts";
import { townPlan } from "../../src/host/town.ts";
import { populationContext, townsOf } from "../../src/sim/index.ts";
import { BLOCK_LOTS } from "../../src/bridge/index.ts";
import { TownParts, farOf, townCivics, townScene } from "../../src/view/index.ts";
import { universeWorld } from "../host/worlds.ts";

const world = universeWorld(EARTH, "sorrel 260 ~size small ~sky small", 160),
  ctx = populationContext(world),
  towns = townsOf(world),
  // (Its greatest towns drawn with few lots, so that most of each, and its buildings, lie past those drawn.)
  great = ctx.settlements
    .all()
    .filter((s) => s.population > 0 && towns.get(s.ref))
    .sort((a, b) => b.population - a.population)
    .slice(0, 8)
    .map((s) => {
      const site = townSite(world, s.ref)!;
      return { f: towns.get(s.ref)!, plan: townPlan(world, s.ref, site.axis, 120, site.water)! };
    })
    .filter(({ plan }) => plan.whole > plan.lots);

test("every building standing on a great city's lots past those drawn is handed to its view, and drawn there on its own lots", () => {
  let handed = 0,
    drawn = 0;
  for (const { f, plan } of great) {
    const past = f.civics.filter(
      (c) =>
        c.fell === null &&
        c.at + c.lots > plan.lots &&
        c.at + c.lots <= f.next &&
        c.kind !== "fusion" &&
        c.kind !== "vats",
    );
    // (Handed to the view, each on the lots it truly stands on.)
    const given = new Set((plan.farCivics ?? []).map((c) => `${c.kind}@${c.at}`));
    for (const c of past)
      assert.ok(given.has(`${c.kind}@${c.at}`), `${plan.family}: ${c.kind} at ${c.at} not handed`);
    handed += past.length;
    const now = world.now,
      scene = townScene(plan, world.now),
      far = farOf(scene);
    if (!far) continue;
    // (Each among the sprawl's laid blocks drawn there, and no home on its lots: they are the building's.)
    for (const c of plan.farCivics ?? []) {
      const lo = Math.max(c.at, far.from),
        hi = c.at + c.lots;
      if (hi > far.from + far.count) continue;
      let laid = true;
      for (let p = lo; p < hi; p++) laid &&= !!far.laid[Math.floor(p / BLOCK_LOTS) - far.first];
      if (!laid || c.at < (plan.ash ?? 0)) continue;
      assert.ok(
        far.works.some((w) => w.c.at === c.at && w.c.kind === c.kind),
        `${c.kind} at ${c.at} not laid on the sprawl`,
      );
      for (let p = lo; p < hi; p++)
        assert.equal(far.level[p - far.from], -1, `a home on ${c.kind}'s lot ${p}`);
      drawn++;
    }
    // (And put among the town's buildings: more parts than its drawn ones alone, where one of them has begun.)
    const parts = (p: TownParts) =>
        [...p.groups.values()].reduce((n, g) => n + g.data.length / 7, 0),
      all = new TownParts(),
      near = new TownParts();
    townCivics(scene, now, all);
    townCivics({ ...scene, far: null }, now, near);
    if (far.works.length)
      assert.ok(parts(all) > parts(near), "the sprawl's buildings drew nothing");
  }
  assert.ok(handed > 0 && drawn > 0, `${handed} handed, ${drawn} drawn`);
});
