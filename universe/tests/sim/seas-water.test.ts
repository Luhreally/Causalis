// A people of the water live in their reach (sim/ecology/seas.ts): what it gives for good is what their own lands' wild feeds of
// it, not the shore's reckoning of a reach's open sea. A people taking a tenth of what their waters feed leave them near whole.
import { test } from "node:test";
import assert from "node:assert/strict";
import { YEAR, seedFromText } from "../../src/kernel/index.ts";
import { ALIEN } from "../../src/host/planet.ts";
import { populationContext, seaYield, seasOf } from "../../src/sim/index.ts";

test("a people of the water, fishing their reach lightly, keep it near whole and eat of it as of an untouched sea", () => {
  const world = ALIEN.build(seedFromText("harrow 348"));
  world.runTo(5 * YEAR);
  const ctx = populationContext(world);
  assert.equal(ctx.medium, "water", "harrow 348 is a world of a people of the water");
  const seas = [...seasOf(world)!.all()];
  assert.ok(seas.length > 0, "their reaches are fished");
  for (const s of seas) {
    assert.ok(
      s.pressed < 0.2,
      `reach ${s.reach} pressed ${s.pressed}, against what their lands' wild feeds`,
    );
    assert.ok(s.stock > 0.95, `reach ${s.reach} at ${s.stock}`);
  }
  for (const p of ctx.provinces.all())
    if (p.total())
      assert.ok(
        seaYield(ctx, p.cell) > 0.95,
        `land ${p.cell} eats ${seaYield(ctx, p.cell)} of its sea`,
      );
});
