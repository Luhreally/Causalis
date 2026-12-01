// Live a Line's progress earned (the owner, 2026-11-28: "it depends on certain levels of progressions to proceed"): each
// stage a few steps, each step a few goals met by what the line does, its world's dawn come to the step at once; no step
// its world's chemistry forbids; and inside a step, each generation its own dare and happening, keyed draws, so the same
// line plays the same and two generations seldom play alike.
import { test } from "node:test";
import assert from "node:assert/strict";
import { seedFromText } from "../../src/kernel/index.ts";
import { EARTHLIKE, OPEN } from "../../src/rules/index.ts";
import { generateHomeWorld, treeOfLife } from "../../src/gen/index.ts";
import { cellGates, daughtersOf, type LineRung } from "../../src/view/line.ts";
import {
  allMet,
  bandGoals,
  bodyChapters,
  bodyDare,
  bodyGoals,
  bodyHap,
  cellDare,
  cellGoals,
  cellHap,
  cellStepAt,
  cellSteps,
  chapterAt,
  have,
  met,
  realmGoals,
  through,
} from "../../src/view/line-goals.ts";

const RUNGS: LineRung[] = [
  { id: "replicators", name: "The first replicators", at: 3900, words: "" },
  { id: "cells", name: "The first cells", at: 3800, words: "" },
  { id: "light", name: "Light", at: 3400, words: "" },
  { id: "air", name: "The air", at: 2400, words: "" },
  { id: "nucleus", name: "The nucleus", at: 2000, words: "" },
  { id: "together", name: "Cells together", at: 1200, words: "" },
  { id: "bodies", name: "The first bodies", at: 600, words: "" },
  { id: "radiation", name: "The great radiation", at: 545, words: "the sea filled" },
  { id: "ashore", name: "Life comes ashore", at: 398, words: "plants left the water" },
];
const CHLORO = { pigment: "chlorophyll", liquidName: "water" };
const CTX = {
  digest: "d1",
  saga: 3,
  size: 2,
  light: false,
  nucleus: false,
  hunters: false,
  soil: false,
  parts: true,
};

test("a cell's steps are its world's dawn in order, the first bodies last, and none its world forbids", () => {
  const steps = cellSteps(RUNGS, cellGates(CHLORO, RUNGS, 0, 1));
  assert.deepEqual(
    steps.map((s) => s.id),
    ["light", "nucleus", "together", "bodies"],
  );
  assert.equal(steps.at(-1)!.at, 600);
  // (Methane life's light: too little reaches its seas for any pigment to live by. No step toward light there.)
  const dark = cellSteps(
    RUNGS,
    cellGates({ pigment: "polyimine", liquidName: "methane" }, RUNGS, 0, 1),
  );
  assert.deepEqual(
    dark.map((s) => s.id),
    ["nucleus", "together", "bodies"],
  );
  // (The step a clock stands at: the first not yet come.)
  assert.equal(cellStepAt(steps, 3800), 0);
  assert.equal(cellStepAt(steps, 3400), 1);
  assert.equal(cellStepAt(steps, 1200), 3);
  assert.equal(cellStepAt(steps, 600), 4);
});

test("a step's goals are keyed draws: three, its key among them, the same for the same line, unlike for another", () => {
  const steps = cellSteps(RUNGS, cellGates(CHLORO, RUNGS, 0, 1));
  for (const [i, st] of steps.entries()) {
    const a = cellGoals(st, i, CTX),
      b = cellGoals(st, i, CTX);
    assert.deepEqual(a, b, `${st.id}: the same line draws the same goals`);
    assert.equal(a.length, 3, `${st.id}: three goals`);
    assert.equal(new Set(a.map((g) => g.id)).size, 3, `${st.id}: each its own`);
    for (const g of a)
      assert.ok(g.need > 0 && g.words && g.why, `${st.id}: ${g.id} said and reasoned`);
  }
  assert.equal(cellGoals(steps[1]!, 1, CTX)[0]!.id, "grow", "a nucleus is earned by growing");
  assert.equal(
    cellGoals(steps[2]!, 2, CTX)[0]!.id,
    "nucleus",
    "cells together need a nucleus first",
  );
  assert.equal(
    cellGoals(steps[3]!, 3, CTX)[0]!.id,
    "together",
    "the first bodies need cells together",
  );
  // (A soil's film has no lit water above: its light step asks for food instead.)
  assert.equal(cellGoals(steps[0]!, 0, { ...CTX, soil: true })[0]!.id, "eat");
  // (Goals of what the line can do: no basking without light, no mating or escape without a nucleus or a hunter; taking
  // in only where the step asks for a nucleus first, so the line has one by then.)
  const all = new Set<string>();
  for (let saga = 0; saga < 40; saga++)
    for (const [i, st] of steps.entries())
      for (const g of cellGoals(st, i, { ...CTX, saga })) {
        all.add(g.id);
        if (g.id === "engulf") assert.equal(st.id, "together");
      }
  assert.ok(!all.has("bask") && !all.has("mate") && !all.has("flee"), [...all].join(" "));
  assert.ok(all.size >= 6, `goals vary from line to line: ${[...all].join(" ")}`);
  const other = steps.map((st, i) =>
    cellGoals(st, i, { ...CTX, saga: 4 })
      .map((g) => g.id)
      .join(),
  );
  const mine = steps.map((st, i) =>
    cellGoals(st, i, CTX)
      .map((g) => g.id)
      .join(),
  );
  assert.notDeepEqual(other, mine, "another line draws other goals");
});

test("a step is met by its counts and states, partly met counted partly", () => {
  const steps = cellSteps(RUNGS, cellGates(CHLORO, RUNGS, 0, 1)),
    gs = cellGoals(steps[1]!, 1, CTX),
    t: Record<string, number> = {};
  assert.equal(through(gs, t), 0);
  assert.ok(!allMet(gs, t));
  for (const g of gs) t[g.id] = g.need / 2;
  assert.ok(Math.abs(through(gs, t) - 0.5) < 1e-9);
  for (const g of gs) t[g.id] = g.need * 3;
  assert.ok(allMet(gs, t) && gs.every((g) => met(g, t) && have(g, t) === g.need));
  assert.equal(through(gs, t), 1, "counts past a goal's need count only to it");
});

test("each generation has its own dare and happening: keyed, fitted to what can be done, rarely the same twice running", () => {
  const o = { light: true, nucleus: true, hunters: true, soil: false };
  assert.equal(cellHap("d1", 3, 0, o).id, "calm", "the first generation is a calm one");
  let same = 0,
    last = "";
  const kinds = new Set<string>();
  for (let gen = 1; gen < 60; gen++) {
    const hap = cellHap("d1", 3, gen, o),
      dare = cellDare("d1", 3, gen, hap, o);
    assert.deepEqual(cellHap("d1", 3, gen, o), hap);
    assert.deepEqual(cellDare("d1", 3, gen, hap, o), dare);
    if (hap.id === "hunter") assert.equal(dare.id, "flee", "a hunter come: escape it");
    const key = `${hap.id} ${dare.id}`;
    if (key === last) same++;
    last = key;
    kinds.add(hap.id);
  }
  assert.ok(kinds.size >= 5, [...kinds].join(" "));
  assert.ok(same < 12, `${same} generations played as the one before`);
  // (Nothing it cannot do: with no nucleus, no swarm to take in; with no light, no clouds; with no hunter, none comes.)
  for (let gen = 1; gen < 60; gen++) {
    const plain = { light: false, nucleus: false, hunters: false, soil: false },
      hap = cellHap("d1", 3, gen, plain);
    assert.ok(["calm", "bloom", "lean"].includes(hap.id), hap.id);
    assert.ok(!["engulf", "bask", "flee"].includes(cellDare("d1", 3, gen, hap, plain).id));
  }
});

test("a body's ages are chapters from its first bodies to now, none shorter than 20 million years, on real worlds", () => {
  const chs = bodyChapters(RUNGS, 600, []);
  assert.deepEqual(
    chs.map((c) => c.to),
    [545, 398, 300, 200, 100, 0],
  );
  assert.equal(chs[0]!.from, 600);
  for (let i = 1; i < chs.length; i++) assert.equal(chs[i]!.from, chs[i - 1]!.to);
  assert.equal(chapterAt(chs, 600), 0);
  assert.equal(chapterAt(chs, 545), 1);
  assert.equal(chapterAt(chs, 0), chs.length);
  for (const [i, n] of ["first light", "kestrel", "ember", "tide 41"].entries()) {
    const g = generateHomeWorld(seedFromText(n), i % 2 ? OPEN : EARTHLIKE);
    if (!g.life.species.length) continue;
    const tree = treeOfLife(g),
      at = tree.rungs.find((r) => r.id === "bodies")!.at,
      cs = bodyChapters(tree.rungs, at, []);
    assert.ok(cs.length >= 4 && cs.length <= 8, `${n}: ${cs.length} chapters`);
    assert.equal(cs.at(-1)!.to, 0, `${n}: the last comes to now`);
    for (const c of cs) assert.ok(c.from - c.to >= 20 - 1e-9, `${n}: ${c.from} → ${c.to}`);
  }
});

test("a body's goals: two of what it can do, young last; its dares and seasons keyed", () => {
  const o = { digest: "d1", saga: 3, hunted: true, hunts: false, calls: true, sea: false };
  for (let i = 0; i < 6; i++) {
    const gs = bodyGoals(i, o);
    assert.equal(gs.length, 3);
    assert.equal(gs.at(-1)!.id, "young", "young of its own carries it on");
    assert.ok(!gs.some((g) => g.id === "kill"), "no prey for one that does not hunt");
    assert.deepEqual(bodyGoals(i, o), gs);
  }
  const seasons = new Set<string>();
  for (let gen = 1; gen < 40; gen++) {
    const hap = bodyHap("d1", 3, gen, o),
      dare = bodyDare("d1", 3, gen, hap, o);
    seasons.add(hap.id);
    if (hap.id === "hunter") assert.equal(dare.id, "escape");
    assert.ok(dare.need > 0 && dare.words);
  }
  assert.ok(seasons.size >= 3, [...seasons].join(" "));
});

test("a line with a nucleus where light and cells together are both open is offered both, its earlier picks kept", () => {
  const mother = {
      size: 8,
      speed: 4,
      base: "eater" as const,
      nucleus: true,
      light: false,
      together: false,
    },
    gates = cellGates(CHLORO, RUNGS, 1100, 1),
    ds = daughtersOf(mother, "d1", 3, 5, gates, { liquid: "water", pigment: "chlorophyll" });
  assert.deepEqual(
    ds.map((d) => d.took),
    [null, null, "light", "together"],
  );
  const early = daughtersOf(mother, "d1", 3, 5, cellGates(CHLORO, RUNGS, 1500, 1), {
    liquid: "water",
    pigment: "chlorophyll",
  });
  assert.deepEqual(
    early.map((d) => d.took),
    [null, null, "light"],
    "before cells together: as before",
  );
  assert.deepEqual(early[2]!.traits, ds[2]!.traits, "the light daughter as she was");
});

test("the band's goals before sowing, and the realm's before its stars", () => {
  assert.deepEqual(
    bandGoals(true).map((g) => g.id),
    ["hunt", "born", "met", "seed", "sprout"],
  );
  assert.deepEqual(
    bandGoals(false).map((g) => g.id),
    ["hunt", "born", "met"],
    "no seed where no wild grain grows",
  );
  const r = realmGoals();
  assert.ok(!allMet(r, { word: 1, kinds: 2, years: 3 }));
  assert.ok(allMet(r, { word: 3, kinds: 3, years: 3 }));
});
