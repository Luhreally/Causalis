// A people of the water live under the sea, which keeps off their star's hard light and particles as a sky of air does: no dose
// of their sky, storm of their star or burst near it lays more on their deaths at home (population/systems.ts underStar,
// frontier/hooks.ts frontierSky). Harrow 348's sky lets more through than Earth's: its dose and its storms read on a land people.
import { test } from "node:test";
import assert from "node:assert/strict";
import { YEAR, seedFromText } from "../../src/kernel/index.ts";
import { ALIEN } from "../../src/host/planet.ts";
import { populationContext } from "../../src/sim/index.ts";
import { frontierSky } from "../../src/sim/frontier/hooks.ts";
import { homeSky } from "../../src/sim/planet/motion.ts";

test("a people of the water's home lands are sheltered from their sky by the sea over them", () => {
  const world = ALIEN.build(seedFromText("harrow 348"));
  let harsh = 0;
  for (let y = 1; y <= 20; y++) {
    world.runTo(y * YEAR);
    const ctx = populationContext(world);
    assert.equal(ctx.medium, "water");
    if (homeSky(world) > 1.001) harsh++;
    for (const p of ctx.provinces.all()) if (p.total()) assert.equal(frontierSky(ctx, p.cell), 1);
  }
  assert.ok(harsh > 0, "its sky lets more through than Earth's in some of these years");
});
