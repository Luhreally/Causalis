import { test } from "node:test";
import assert from "node:assert/strict";
import { claimHabitat, flight, fly, newPost, develop } from "../../src/app/line-outpost.ts";
test("lander checks drift, descent and pad on touchdown", () => {
  for (const [x, vx, vy, done] of [
    [220, 0, 10, "Landed"],
    [120, 0, 10, "Missed pad"],
    [220, 30, 20, "Hard landing"],
    [220, 0, 38, "Hard landing"],
  ] as const) {
    const f = { ...flight(), x, vx, vy, y: 172 };
    fly(f, 0, 0, false, 0.01);
    assert.equal(f.done, done);
  }
});
test("survey, extract and build from a reloaded outpost", () => {
  const p = newPost();
  assert.equal(develop(p, 0, "", false), "Land first");
  p.landed = true;
  for (let i = 0; i < 3; i++) {
    develop(p, i, "", i === 1);
    develop(p, i, "", i === 1);
  }
  assert.equal(p.ore, 6);
  assert.equal(p.water, 6);
  assert.match(develop(p, 0, "Grove", false), /air plant/);
  develop(p, 0, "Air plant", false);
  develop(p, 1, "Grove", false);
  const q = structuredClone(p);
  develop(q, 2, "Habitat", false);
  assert.ok(claimHabitat(q));
  assert.equal(claimHabitat(structuredClone(q)), false);
  assert.equal(q.sites[2], "Habitat");
  assert.equal(q.ore, 2);
  assert.equal(q.water, 3);
  assert.match(develop(q, 2, "Habitat", false), /already/);
});

test("all three hulls can land using only on/off thrust and directional buttons", () => {
  for (let h = 0; h < 3; h++) {
    const f = flight();
    for (let i = 0; i < 500 && !f.done; i++) {
      const error = 220 - f.x - f.vx * 0.55;
      fly(f, h, Math.abs(error) < 6 ? 0 : Math.sign(error), f.vy > (f.x < 180 ? 13 : 22), 1 / 30);
    }
    assert.equal(f.done, "Landed");
    assert.ok(f.fuel > 0);
  }
});
