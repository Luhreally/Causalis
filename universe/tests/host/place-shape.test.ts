// Town mode, a place's one shape (asked 2026-11-29: tick and tierWorth were deoptimized at their `place.pins` read some 400
// times in a week, the place taking fields on and letting them go mid-tick): a place made, kept and loaded has every field
// it may come to hold from the first, in one order, and keeps them all its life, those it does not hold undefined.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, HOUR, loadWorld, saveWorld, type World } from "../../src/kernel/index.ts";
import { populationContext, townsOf, type Settlement } from "../../src/sim/index.ts";
import { advancePlace, enterPlace, placePin } from "../../src/host/place.ts";
import { PLACE_UNIVERSE, placeWorld } from "./worlds.ts";

const base = (): World => placeWorld(150);
const copy = (w: World): World => {
  const doc = JSON.parse(JSON.stringify(saveWorld(w, "r", { universe: PLACE_UNIVERSE.name })));
  return loadWorld(doc, (s) => PLACE_UNIVERSE.build(s), "r").world;
};
const near = (w: World, people: number): Settlement => {
  const ctx = populationContext(w);
  return ctx.settlements
    .all()
    .filter((s) => ctx.settlements.held(s.ref) && townsOf(w).get(s.ref) && s.population > 0)
    .sort((a, b) => b.population - a.population || (a.ref < b.ref ? -1 : 1))
    .reduce((a, b) => (Math.abs(b.population - people) < Math.abs(a.population - people) ? b : a));
};

test("a place has every field it may hold from the first, and keeps them, pinned or let go, made or loaded", () => {
  const w = copy(base()),
    s = near(w, 900),
    place = enterPlace(w, s.ref)!,
    keys = Object.keys(place);
  // (Those it may come to hold are there from the first, undefined till it does.)
  for (const k of ["mode", "pins", "deep", "fights", "areas", "standins"])
    assert.ok(keys.includes(k), `${k} from the first`);
  assert.equal(place.pins, undefined);
  // One followed by word and let go of again, and a day lived over: none of its fields come or go.
  placePin(place, place.people.id[0]!, -1);
  assert.deepEqual(Object.keys(place), keys);
  placePin(place, place.people.id[0]!, null);
  assert.equal(place.pins, undefined);
  assert.deepEqual(Object.keys(place), keys);
  placePin(place, place.people.id[1]!, place.t + 2 * HOUR);
  for (let h = 0; h < 30; h++) {
    w.runTo(w.now + HOUR);
    advancePlace(w, place);
    assert.deepEqual(Object.keys(place), keys, `at hour ${h}`);
  }
  // (Its pin's time run out at the day's turn: let go of, and the field kept, undefined.)
  assert.equal(place.pins, undefined);
  // Kept and loaded: the same fields in the same order.
  w.runTo(w.now + DAY);
  const v = copy(w),
    again = enterPlace(v, s.ref)!;
  assert.equal(again.entered, place.entered, "the place kept, not one made anew");
  assert.deepEqual(Object.keys(again), keys);
});
