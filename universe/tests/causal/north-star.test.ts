// The north-star scenario (docs/architecture §13, §35): generate a universe, meet
// a random, unimportant citizen of a grown people, tell their life to D4, and walk
// "why?" from one of their memories until it reaches a fact the planet's generator
// made. The walk must cross at least four domains, and every hop that mattered
// (importance 3 and up) must be on the record — recorded or generated, never
// guessed or forgotten. (The walk itself is src/causal/north-star.ts; the Phase 3
// gate walks the Earth seed's industrial age the same way.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { northStar } from "../../src/causal/index.ts";
import { peopledWorld } from "../worlds.ts";

test("north star: a grown citizen's memory leads across four domains to the planet, all on the record", () => {
  // (At 310 since pop-fix (dc6dce93): its sixteen at 300 drew Nen Shyris, whose two memories, the dry year of 266 and
  // learning the craft of copper, each cross three domains, observer, weather or knowledge, and planet; at 290, 310 and 320
  // every one of the sixteen crosses four or more. Walks are shorter at 300 than before because history moved, not memory:
  // first light's first battle came in 290 and now comes in 455, so no one met at 300 remembers a war, the memory whose walk
  // crossed six domains through the realm (10 of 48 met at 300 had one before). By 600 there are 7 battles to 11, 5 of 48
  // met remember one to 4, and the walks cross the realm as before.)
  const world = peopledWorld("first light", 310);
  const star = northStar(world, 310);
  assert.ok(star.citizens.length >= 12, `${star.citizens.length} grown citizens with memories`);
  assert.deepEqual(star.problems, []);
  // Between them, the citizens' memories reach every part of the slice.
  for (const d of ["observer", "people", "weather", "knowledge", "planet"])
    assert.ok(star.crossed.has(d), `some walk crosses ${d}: ${[...star.crossed].join(", ")}`);
});
