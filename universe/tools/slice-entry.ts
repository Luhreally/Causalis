// What tools/slice.ts runs in a slowed browser tab: the app's world, simulated alone
// (no drawing), year by year, timing each year with the tab's own clock.
//
// Between years it does what the app's worker does with the time a year leaves over at its pace of a year a second
// (host/host.ts: the universe's idle): the work the world will need done early, a unit at a time, a village's sites
// and a followed people's own world read (sim/space/far-read.ts). Left undone, a year that needs one waits on its making
// (year 12 of first light: a far world made, 1.8 s of the year in a tab slowed twice), which the app never waits on. It
// changes nothing of the world (its hashes are the same either way), and it is not counted in any year.
import { YEAR, seedFromText } from "../src/kernel/index.ts";
import { EARTH } from "../src/host/planet.ts";

/** A year's time at the world's pace: what a year takes beyond it is the world falling behind; what it leaves, spare. */
const PACE_MS = 1000;

export function run(
  years: number,
  seed = "first light",
): { perYear: number[]; built: number; spare: number } {
  const t0 = performance.now(),
    world = EARTH.build(seedFromText(seed)),
    built = performance.now() - t0,
    perYear: number[] = [];
  let spare = 0;
  for (let y = 1; y <= years; y++) {
    const start = performance.now();
    world.runTo(y * YEAR);
    const end = performance.now();
    perYear.push(end - start);
    // (The rest of the year's second, as the worker spends it: a unit begun runs to its end.)
    while (performance.now() < start + PACE_MS && EARTH.idle?.(world, false)) continue;
    spare += performance.now() - end;
  }
  return { perYear, built, spare };
}
