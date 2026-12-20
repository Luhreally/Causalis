import { test } from "node:test";
import assert from "node:assert/strict";
import { FIELD_H, FIELD_W, newDrop, stepDrop, worth, type DropState } from "../../src/view/drop.ts";
import { MOTE } from "../../src/view/line.ts";
import {
  CRUMB,
  aboutHeld,
  divideHeld,
  heldCell,
  holdDrop,
  stepHeld,
} from "../../src/view/drop-held.ts";
import {
  cellDone,
  cellGates,
  cellOffers,
  cellSpan,
  daughtersOf,
  firstTraits,
  lineAt,
  reynoldsOf,
  swimSpeed,
  whatNow,
  type LineRung,
  type Traits,
  sizeTier,
} from "../../src/view/line.ts";
import type { Block, DropKind } from "../../src/bridge/index.ts";

// Live a Line, S1: one cell of the first seas held by hand. What it can do is its world's; the same choices give the same
// line; a drop no hand is in lives exactly as it did.

type Drop = Extract<Block, { type: "drop" }>;
const KINDS: DropKind[] = [
  {
    ref: "a",
    name: "small cells",
    line: "",
    way: "eater",
    color: [1, 0.8, 0.4],
    size: 2,
    share: 0.6,
  },
  {
    ref: "b",
    name: "light-eaters",
    line: "",
    way: "light",
    color: [0.4, 0.9, 0.4],
    size: 5,
    share: 0.3,
  },
  {
    ref: "c",
    name: "hunting cells",
    line: "",
    way: "hunter",
    color: [0.8, 0.6, 1],
    size: 24,
    share: 0.05,
  },
  {
    ref: "d",
    name: "cells together",
    line: "",
    way: "colony",
    color: [0.4, 0.8, 0.6],
    size: 34,
    share: 0.05,
  },
];
const block = (over: Partial<Drop> = {}): Drop => ({
  type: "drop",
  habitat: "sea",
  seed: 7,
  light: 0.9,
  warmth: 20,
  food: 0.7,
  kinds: KINDS,
  ...over,
});
const RUNGS: LineRung[] = [
  { id: "cells", name: "The first cells", at: 3800, words: "" },
  { id: "light", name: "Light", at: 3400, words: "" },
  { id: "nucleus", name: "The nucleus", at: 2000, words: "" },
  { id: "together", name: "Cells together", at: 1200, words: "" },
  { id: "bodies", name: "The first bodies", at: 600, words: "" },
];
const WATER = { liquid: "water", pigment: "chlorophyll", liquidName: "water" };
const first = firstTraits(KINDS[0]!);

test("a cell's daughters are keyed draws: the same world, saga, generation and choice give the same daughters", () => {
  const gates = cellGates(WATER, RUNGS, 3700, 0.9),
    a = daughtersOf(first, "w1", 3, 0, gates, WATER),
    b = daughtersOf(first, "w1", 3, 0, gates, WATER),
    c = daughtersOf(first, "w1", 4, 0, gates, WATER),
    e = daughtersOf(first, "w2", 3, 0, gates, WATER);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c, "another saga draws other daughters");
  assert.notDeepEqual(a, e, "another world draws other daughters");
  assert.equal(a.length, 2, "two daughters while no new way is open");
  assert.ok(a[0]!.traits.size !== a[1]!.traits.size);
  for (const d of a) assert.ok(d.reasons.length > 0 && d.reasons.every((r) => r.length > 10));
  // The same choices give the same line, generation after generation.
  const gens = [
    { pick: 1, my: 3700 },
    { pick: 0, my: 3300 },
    { pick: 2, my: 1900 },
    { pick: 0, my: 1500 },
  ];
  const at = (my: number) => cellGates(WATER, RUNGS, my, 0.9),
    one = lineAt(first, "w1", 3, gens, at, WATER),
    two = lineAt(first, "w1", 3, gens, at, WATER);
  assert.deepEqual(one, two);
  assert.equal(one.length, 5);
  // By hand, generation by generation: the same as the line replayed.
  let t: Traits = first;
  gens.forEach((g, i) => {
    const ds = daughtersOf(t, "w1", 3, i, at(g.my), WATER);
    t = ds[Math.min(ds.length - 1, g.pick)]!.traits;
    assert.deepEqual(t, one[i + 1]);
  });
});

test("the ways a line takes up open no earlier than its world's own dates, and only where its world allows them", () => {
  const early = cellGates(WATER, RUNGS, 3700, 0.9);
  assert.ok(!early.light.open && early.light.allowed);
  assert.ok(!early.nucleus.open);
  assert.match(early.nucleus.why, /2\.00 billion years ago/);
  const later = cellGates(WATER, RUNGS, 1900, 0.9);
  assert.ok(later.light.open && later.nucleus.open && !later.together.open);
  // A methane world's life has no pigment light can drive in its seas: never light, whatever the date.
  const methane = cellGates(
    { pigment: "polyimine", liquidName: "liquid methane" },
    RUNGS,
    100,
    0.9,
  );
  assert.ok(!methane.light.allowed && !methane.light.open);
  assert.match(methane.light.why, /too little light/);
  // A world whose dawn never came to a step never opens it.
  const short = cellGates(
    WATER,
    RUNGS.filter((r) => r.id !== "nucleus"),
    100,
    0.9,
  );
  assert.ok(!short.nucleus.allowed && !short.nucleus.open);
  // A third daughter takes up what is open: the nucleus before light, light before staying together.
  const ds = daughtersOf(first, "w1", 1, 0, later, WATER);
  assert.equal(ds.length, 3);
  assert.equal(ds[2]!.took, "nucleus");
  assert.ok(
    ds[2]!.traits.size > first.size * 2.5,
    "a cell with a nucleus is several times as wide",
  );
  // Taking in, and basking, are greyed with their reasons until the line can.
  const offers = cellOffers({
    t: first,
    gates: early,
    energy: 0,
    prey: null,
    basking: false,
    light: 0.9,
  });
  assert.deepEqual(
    offers.map((o) => [o.act, o.can]),
    [
      ["divide", false],
      ["dart", false],
      ["engulf", false],
      ["bask", false],
    ],
  );
  assert.match(offers[2]!.words, /nucleus/);
  assert.match(offers[3]!.words, /light/);
});

test("a cell swims as its world's liquid lets it: faster in a thinner one, and at a Reynolds number far under one", () => {
  const water = swimSpeed(first, { liquid: "water" }),
    methane = swimSpeed(first, { liquid: "methane" }),
    oil = swimSpeed(first, { liquid: "crude" });
  assert.ok(methane > water * 2 && oil < water * 0.5, `${water} ${methane} ${oil}`);
  const re = reynoldsOf(first, { liquid: "water" });
  assert.ok(re > 1e-6 && re < 1e-3, `Re ${re}`);
});

test("the cell's stage is done only with its cells together and its clock come to the first bodies", () => {
  const span = cellSpan(RUNGS),
    together = { ...first, nucleus: true, together: true };
  assert.ok(!cellDone(span.to, RUNGS, first), "a cell alone grows no body");
  assert.ok(!cellDone(span.to + 5, RUNGS, together), "not before its world's first bodies");
  assert.ok(cellDone(span.to, RUNGS, together));
});

const run = (s: DropState, steps: number, f: (s: DropState) => void) => {
  for (let i = 0; i < steps; i++) f(s);
};

test("a drop no hand is in lives as before; the cell held goes only as far as it is pushed, and eats what it swims into", () => {
  // (A drop with a cell held runs its other lives by the same step: put aside, a drop is the drop.)
  const a = newDrop(block()),
    b = newDrop(block());
  run(a, 300, stepDrop);
  run(b, 300, stepDrop);
  assert.deepEqual(
    a.cells.map((c) => [c.id, c.x, c.y, c.energy]),
    b.cells.map((c) => [c.id, c.x, c.y, c.energy]),
  );
  const s = newDrop(block({ food: 0 }), [true, false, false, false]),
    h = holdDrop(s, first, swimSpeed(first, WATER), { x: 90, y: 60 }),
    c = heldCell(s, h)!;
  s.motes.length = 0;
  stepHeld(s, h);
  const still = { x: c.x, y: c.y };
  stepHeld(s, h);
  assert.deepEqual({ x: c.x, y: c.y }, still, "no push: it stays (it has no way on at its size)");
  h.mx = 1;
  h.my = 0;
  run(s, 30, (x) => stepHeld(x, h));
  assert.ok(c.x > still.x + 5 && Math.abs(c.y - still.y) < 1e-9, "pushed across, it goes across");
  h.mx = 0;
  const stopped = c.x;
  stepHeld(s, h);
  assert.equal(c.x, stopped, "let go, it stops at once");
  // Food in its way is taken in (each speck of a drop about a held cell a crumb: view/drop-held.ts CRUMB).
  const e0 = c.energy;
  s.motes.push({ x: c.x + 2, y: c.y, vx: 0, vy: 0 }, { x: c.x + 4, y: c.y, vx: 0, vy: 0 });
  h.mx = 1;
  run(s, 20, (x) => stepHeld(x, h));
  assert.equal(h.ate, 2);
  assert.ok(c.energy > e0 + 2 * MOTE * CRUMB * 0.8, `${e0} → ${c.energy}`);
  assert.ok(h.gained >= 2 * MOTE * CRUMB - 1e-9);
});

test("a hunting cell takes the cell held where it reaches it; divided, the hand goes on in the daughter chosen", () => {
  const s = newDrop(block(), [true, false, true, false]),
    h = holdDrop(s, first, swimSpeed(first, WATER), { x: 90, y: 60 }),
    c = heldCell(s, h)!;
  const hunter = s.cells.find((x) => x.way === "hunter")!;
  hunter.x = c.x;
  hunter.y = c.y;
  hunter.full = 0;
  hunter.speed = 0;
  // (Gripped, it is hurt and slowed, not taken at a touch; held the better part of a second, it is taken in.)
  stepHeld(s, h);
  assert.equal(h.ended, "");
  assert.ok(h.caught > 0 && h.hurt === 1);
  for (let i = 0; i < 40 && !h.ended; i++) {
    hunter.x = heldCell(s, h)?.x ?? hunter.x;
    hunter.y = heldCell(s, h)?.y ?? hunter.y;
    stepHeld(s, h);
  }
  assert.equal(h.ended, "taken");
  assert.ok(!heldCell(s, h));

  // Gripped and pulled free at once, by a dart: it lives, and the grip loosens.
  const f = newDrop(block(), [true, false, true, false]),
    fh = holdDrop(f, first, swimSpeed(first, WATER), { x: 90, y: 60 }),
    fc = heldCell(f, fh)!,
    fo = f.cells.find((x) => x.way === "hunter")!;
  fo.x = fc.x;
  fo.y = fc.y;
  fo.full = 0;
  fo.speed = 0;
  stepHeld(f, fh);
  assert.ok(fh.caught > 0);
  fh.act = "dart";
  fh.mx = 1;
  for (let i = 0; i < 60; i++) {
    fo.speed = 0;
    stepHeld(f, fh);
  }
  assert.equal(fh.ended, "", "pulled free, it lives");
  assert.ok(fh.caught < 0.3, `the grip loosens (${fh.caught})`);

  const t = newDrop(block(), [true, false, false, false]),
    g = holdDrop(t, first, swimSpeed(first, WATER), { x: 40, y: 40 }),
    m = heldCell(t, g)!;
  m.energy = 2.1 * worth(first.size);
  g.act = "divide";
  stepHeld(t, g);
  assert.ok(g.dividing);
  const gates = cellGates(WATER, RUNGS, 3700, 0.9),
    ds = daughtersOf(first, "w", 1, 0, gates, WATER),
    before = t.cells.length,
    e = m.energy;
  const next = divideHeld(
    t,
    g,
    ds.map((d) => d.traits),
    1,
    (x) => swimSpeed(x, WATER),
  )!;
  const n = heldCell(t, next)!;
  assert.equal(n.size, ds[1]!.traits.size);
  assert.equal(n.generation, m.generation + 1);
  assert.equal(t.cells.length, before + ds.length - 1, "one cell became its daughters");
  assert.ok(Math.abs(n.energy - e / ds.length) < 1e-9, "what it gathered shared among them");
  // The eye's drop wraps about the one held: it stands in the middle across.
  const seen = aboutHeld(t, next).cells.find((x) => x.id === next.id)!;
  assert.equal(seen.x, FIELD_W / 2);
  assert.ok(seen.y >= 0 && seen.y <= FIELD_H);
});

test("What now? reads the stage and says the next thing to do", () => {
  const gates = cellGates(WATER, RUNGS, 3700, 0.9),
    base = {
      moved: true,
      ate: 0,
      energy: 0,
      t: first,
      choosing: false,
      food: { d: 12, dx: -10, dy: 2 },
      threat: null,
      gates,
      my: 3700,
      rungs: RUNGS,
      basking: false,
      light: 0.9,
    };
  assert.match(whatNow({ ...base, moved: false, food: null }), /Drag/);
  assert.match(whatNow(base), /to your left/);
  assert.match(whatNow({ ...base, threat: 20 }), /Dart/);
  assert.match(whatNow({ ...base, energy: 2 * worth(first.size) }), /Divide/);
  assert.match(whatNow({ ...base, choosing: true }), /daughter/);
  assert.match(whatNow({ ...base, gates: cellGates(WATER, RUNGS, 1900, 0.9) }), /nucleus/);
  // (With a nucleus: a full cell mates, and a large one is pointed to a smaller cell to take in, not to specks.)
  const big = { ...first, nucleus: true, size: 9.4 },
    prey = { d: 30, dx: 25, dy: 3 };
  assert.match(whatNow({ ...base, t: big, energy: 2 * worth(big.size) }), /Mate/);
  assert.match(whatNow({ ...base, t: big, prey }), /Take in/);
  assert.match(whatNow({ ...base, t: big, prey }), /to your right/);
  assert.doesNotMatch(
    whatNow({ ...base, prey }),
    /Take in/,
    "a small cell is still pointed to its specks",
  );
  // (Never 100% short of full.)
  assert.doesNotMatch(whatNow({ ...base, energy: 1.999 * worth(first.size) }), /100%/);
});

test("a daughter's change is a part one can see, made of what its world allows, its worth and cost from its physics", async () => {
  const { PARTS, partEffects, partsAllowed } = await import("../../src/view/line.ts");
  // (What its chemistry cannot make never comes: no spine or poison in oil or liquid methane, no eyespot without a pigment light drives.)
  assert.ok(
    !partsAllowed({ liquid: "methane", pigment: "chlorophyll" }).some(
      (p) => p === "spike" || p === "toxin",
    ),
  );
  assert.ok(!partsAllowed({ liquid: "water", pigment: "polyimine" }).includes("eyespot"));
  assert.ok(
    partsAllowed({ liquid: "water", pigment: "chlorophyll" }).length === Object.keys(PARTS).length,
  );
  const methane = { liquid: "methane", pigment: "polyimine" } as const;
  let t = first;
  const seen = new Set<string>();
  for (let gen = 0; gen < 40; gen++) {
    const ds = daughtersOf(t, "w", 2, gen, cellGates(WATER, RUNGS, 3700, 0.9), methane);
    for (const d of ds.slice(0, 2)) {
      assert.ok(d.part, "each plain daughter changes a part");
      assert.ok(
        !["spike", "toxin", "eyespot"].includes(d.part!.id),
        `${d.part!.id} in liquid methane`,
      );
      seen.add(d.part!.id);
      assert.match(d.reasons[0]!, /grew|lost|larger/i);
    }
    assert.deepEqual(
      ds,
      daughtersOf(t, "w", 2, gen, cellGates(WATER, RUNGS, 3700, 0.9), methane),
      "the same draws",
    );
    t = ds[gen % 2]!.traits;
  }
  assert.ok(seen.size >= 4, `parts seen: ${[...seen].join(", ")}`);
  // (A whip pushes harder: faster, dearer to keep; a spine drags.)
  const fl = partEffects({ parts: { flagellum: 1 } }),
    sp = partEffects({ parts: { spike: 1 } });
  assert.ok(fl.speed > 1 && fl.upkeep > 1 && sp.speed < 1 && sp.engulf > 1);
  assert.ok(
    swimSpeed({ ...first, parts: { flagellum: 2 } }, WATER) > swimSpeed(first, WATER) * 1.5,
  );
});

test("a cell with a toxin is let go by the hunter that grips it", () => {
  const s = newDrop(block(), [true, false, true, false]),
    t = { ...first, parts: { toxin: 1 } },
    h = holdDrop(s, t, swimSpeed(t, WATER), { x: 90, y: 60 }),
    c = heldCell(s, h)!,
    o = s.cells.find((x) => x.way === "hunter")!;
  o.speed = 0;
  for (let i = 0; i < 60; i++) {
    o.x = c.x;
    o.y = c.y;
    stepHeld(s, h);
  }
  assert.equal(h.ended, "");
  assert.match(h.told?.words ?? "", /toxin/);
});

test("a cell with a nucleus calls a mate when it is full; the mate swims to it, and their young mix the two", () => {
  const s = newDrop(block(), [true, false, false, false]),
    t = { ...first, nucleus: true },
    h = holdDrop(s, t, swimSpeed(t, WATER), { x: 90, y: 60 }),
    c = heldCell(s, h)!;
  c.energy = 2.1 * worth(t.size);
  h.act = "divide";
  stepHeld(s, h);
  assert.ok(h.mate !== null && !h.dividing, "a mate called, not divided alone");
  for (let i = 0; i < 30 * 12 && !h.dividing; i++) stepHeld(s, h);
  assert.ok(h.dividing && h.mated, "the mate came, and the young are to be chosen");
  const gates = cellGates(WATER, RUNGS, 3700, 0.9),
    alone = daughtersOf(t, "w", 1, 0, gates, WATER),
    both = daughtersOf(t, "w", 1, 0, gates, WATER, true);
  assert.equal(both.length, alone.length + 1);
  assert.ok(both.at(-1)!.mate && both.at(-1)!.part?.gained);
  assert.deepEqual(
    both.slice(0, alone.length),
    alone,
    "the young of a mating are those of a division, and one more",
  );
  // (Without a nucleus, the same press divides it alone.)
  const s2 = newDrop(block(), [true, false, false, false]),
    h2 = holdDrop(s2, first, swimSpeed(first, WATER), { x: 90, y: 60 });
  heldCell(s2, h2)!.energy = 2.1 * worth(first.size);
  h2.act = "divide";
  stepHeld(s2, h2);
  assert.ok(h2.dividing && !h2.mated);
});

test("a body's size tier goes up a hundredfold a tier, and says the next", () => {
  assert.equal(sizeTier(0.0004).words, "a speck");
  assert.equal(sizeTier(0.004).words, "small");
  assert.equal(sizeTier(0.004).next, 0.1);
  assert.equal(sizeTier(0.1).words, "middling");
  assert.equal(sizeTier(50).words, "large");
  assert.deepEqual(sizeTier(5000), { tier: 4, words: "great", next: null });
});

test("with a cell held, no more eaters than the drop's water feeds, the hungriest gone first; the rest of the drop as it was", async () => {
  const { fedOnly, SUPPLY } = await import("../../src/view/drop-held.ts");
  const { UPKEEP } = await import("../../src/view/line.ts");
  const s = newDrop(block({ food: 0.4 })),
    eaters = () => s.cells.filter((c) => c.way === "eater"),
    others = s.cells.filter((c) => c.way !== "eater").map((c) => c.id),
    before = eaters().length;
  // (One starving: the first to go.)
  eaters()[0]!.energy = 0.01;
  const starving = eaters()[0]!.id;
  const gone = fedOnly(s),
    keeps = eaters().reduce((a, c) => a + (UPKEEP.eater + 0.002) * worth(c.size), 0),
    brings = 0.4 * (SUPPLY + 6) * MOTE * CRUMB;
  assert.ok(gone > 0 && before - gone === eaters().length, `${before} eaters, ${gone} gone`);
  assert.ok(
    keeps <= brings + 1e-9,
    `the keep of the ${eaters().length} kept, ${keeps.toFixed(2)} a second, is paid by the ${brings.toFixed(2)} the water brings`,
  );
  assert.ok(!eaters().some((c) => c.id === starving), "the hungriest went first");
  assert.deepEqual(
    s.cells.filter((c) => c.way !== "eater").map((c) => c.id),
    others,
    "its light-eaters and hunters untouched",
  );
  assert.equal(fedOnly(s), 0, "fed, none more go");
});

test("a speck an eater will reach first is drawn dim, and What now? sends the cell to one it can take", async () => {
  const { freeFoodOf } = await import("../../src/view/drop-held.ts");
  const s = newDrop(block({ food: 0 }), [true, false, false, false]),
    h = holdDrop(s, first, swimSpeed(first, WATER), { x: 90, y: 60 }),
    c = heldCell(s, h)!;
  s.cells = s.cells.filter((o) => o === c);
  s.motes.length = 0;
  // (Near it, a speck with an eater all but upon it; a little further, one no eater senses.)
  s.motes.push({ x: c.x + 6, y: c.y, vx: 0, vy: 0 }, { x: c.x, y: c.y + 14, vx: 0, vy: 0 });
  const rival = { ...c, id: 999, marked: false, x: c.x + 7, y: c.y, speed: 14, dividing: 0 };
  s.cells.push(rival);
  const f = freeFoodOf(s, c, h.speed)!;
  assert.ok(
    Math.abs(f.dy - 14) < 1e-9 && Math.abs(f.dx) < 1e-9,
    `the free speck below: ${JSON.stringify(f)}`,
  );
  const seen = aboutHeld(s, h).motes;
  assert.deepEqual(
    seen.map((m) => !!m.taken),
    [true, false],
    "the one the eater takes first is marked, the other not",
  );
  assert.equal(
    s.motes.filter((m) => m.taken).length,
    0,
    "the drop itself is not marked: only what is drawn",
  );
});

test("What now? points to a step's goal that is a place to go, when the cell is not starving", () => {
  const gates = cellGates(WATER, RUNGS, 3700, 0.9),
    base = {
      moved: true,
      ate: 0,
      energy: worth(first.size),
      t: first,
      choosing: false,
      food: { d: 12, dx: -10, dy: 2 },
      threat: null,
      gates,
      my: 3700,
      rungs: RUNGS,
      basking: false,
      light: 0.2,
      toward: { words: "Swim up into the lit water", dx: 0, dy: -70 },
    };
  assert.match(
    whatNow(base),
    /Swim up into the lit water: 70 µm above you, where the arrow points/,
  );
  assert.match(
    whatNow({ ...base, energy: 0.3 * worth(first.size) }),
    /to your left/,
    "starving: food first",
  );
  assert.match(whatNow({ ...base, toward: null }), /to your left/);
});

test("what a line's cells carry into its first body: each part's start, its way of feeding, its size", async () => {
  const { cellLegacy } = await import("../../src/view/line.ts");
  const l = cellLegacy({
    size: 4,
    base: "rock",
    light: false,
    parts: { eyespot: 1, flagellum: 2, spike: 1, toxin: 1, mouth: 1 },
  });
  assert.equal(l.eyes, 2);
  assert.ok(l.spines && l.stripes && (l.tail ?? 0) > 0.5 && (l.fins ?? 0) >= 2);
  assert.equal(l.diet, "flesh");
  assert.deepEqual(
    l.leans.slice(0, 1),
    ["sea crawler"],
    "a feeder at a rock grain leans to the floor",
  );
  assert.ok(l.massBy > 1, "a larger cell, a larger body");
  assert.ok(l.words.some((w) => /eyespot: eyes/.test(w)));
  const plain = cellLegacy({ size: 2.5, base: "eater", light: true });
  assert.equal(plain.eyes, undefined);
  assert.equal(plain.leans[0], "drifter", "one that ate the light drifts in it");
});

test("a purchased cell part replays across a saved division", () => {
  const at = (my: number) => cellGates(WATER, RUNGS, my, 0.9);
  const natural = lineAt(first, "w1", 3, [{ pick: 0, my: 3700 }], at, WATER)[1]!;
  const graft = lineAt(first, "w1", 3, [{ pick: 0, my: 3700, graft: "wall" }], at, WATER)[1]!;
  assert.equal(graft.parts?.wall, Math.min(2, (natural.parts?.wall ?? 0) + 1));
});
