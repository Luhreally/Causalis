import { test } from "node:test";
import assert from "node:assert/strict";
import type { GenesisPlan } from "../../src/bridge/index.ts";
import {
  MEADOW_STEP,
  followBeast,
  followedLife,
  meadowAge,
  meadowCounts,
  meadowLineages,
  meadowProspered,
  meadowProsperedWords,
  newMeadow,
  stepMeadow,
  touchMeadow,
  type MeadowState,
} from "../../src/view/index.ts";
import { lifeAct, livesMade } from "../../src/rules/index.ts";

// Phase 27 M155: an age's living world, played — its beasts grazing, browsing, hunting, bearing
// young and dying; its lineages coming and going with the ages; the god's hand on it, and what
// fared best under it. Pure: a made-up beginning of four ages.

const body = (size: number, moves = "walk") => ({
  symmetry: "bilateral" as const,
  segments: 1 as const,
  legs: 4 as const,
  fins: 0 as const,
  wings: 0 as const,
  covering: "fur",
  size,
  moves,
  eats: "grass",
  level: 2,
  neck: 0.4,
  tail: 0.3,
  features: [],
  warm: true,
});
let n = 0;
const lineage = (
  name: string,
  niche: string,
  size: number,
  arose: number,
  died: number | null,
) => ({
  ref: `spec:0:${n++}`,
  name,
  niche,
  arose,
  died,
  size,
  level: niche.includes("hunt") ? 3 : 2,
  body: body(size, niche === "swimmer" ? "swim" : "walk"),
  words: `a ${niche}`,
});
const age = (index: number, kind = "quiet") => ({
  index,
  from: 400 - index * 50,
  to: 350 - index * 50,
  kind,
  seaLevel: 0,
  warmth: 1,
  forests: true,
});
const PLAN = {
  seed: "meadow test",
  name: "meadow test",
  worldAge: 4500,
  rungs: [],
  drop: null,
  acts: {
    ages: [],
    dawn: null,
    lives: [],
    peopling: { seasLow: false, age: null, cradle: null },
  },
  peopling: null,
  ages: [age(0), age(1), age(2), age(3, "impact")],
  lineages: [
    lineage("grey ox", "grazer", 300, 1, null),
    lineage("dun deer", "browser", 90, 1, 1),
    lineage("red cat", "hunter", 150, 1, null),
    lineage("pale hare", "seed-eater", 3, 2, null),
    lineage("spotted hyena", "scavenger", 20, 2, null),
    lineage("green fern", "seed grass", 0, 1, null),
    lineage("blue carp", "swimmer", 10, 2, null),
  ].map((l) => (l.niche === "seed grass" ? { ...l, body: null } : l)),
  people: null,
} as unknown as GenesisPlan;

const run = (s: MeadowState, seconds: number, each?: (s: MeadowState) => void) => {
  for (let i = 0; i < seconds / MEADOW_STEP; i++) {
    stepMeadow(s);
    each?.(s);
  }
};

test("an age's living world holds the beasts of its living lineages, none before life came ashore", () => {
  assert.deepEqual(meadowLineages(PLAN, 0), []);
  assert.deepEqual(meadowLineages(PLAN, 1), [0, 1, 2], "no plant walks the land");
  assert.deepEqual(
    meadowLineages(PLAN, 2),
    [0, 2, 3, 4, 6],
    "the deer died out in age 2's beginning",
  );
  const bare = newMeadow(PLAN, 0);
  assert.equal(bare.beasts.length, 0);
  assert.ok(bare.grass.every((g) => g === 0) && bare.shrubs.length === 0, "the land bare");
  const m = newMeadow(PLAN, 1);
  assert.deepEqual(
    m.kinds.map((k) => [k.name, k.feed]),
    [
      ["grey ox", "graze"],
      ["dun deer", "browse"],
      ["red cat", "hunt"],
    ],
  );
  assert.ok(m.beasts.length >= 12 && m.shrubs.length > 0);
  assert.match(meadowCounts(m), /^grey ox \d+ · dun deer \d+ · red cat \d+$/);
  // The same land, the same lives.
  const a = newMeadow(PLAN, 1),
    b = newMeadow(PLAN, 1);
  run(a, 20);
  run(b, 20);
  assert.deepEqual(
    a.beasts.map((x) => [x.id, x.x, x.z, x.energy]),
    b.beasts.map((x) => [x.id, x.x, x.z, x.energy]),
  );
});

test("its beasts graze, browse, hunt and flee, bear young and die", () => {
  const m = newMeadow(PLAN, 1),
    seen = new Set<string>();
  run(m, 90, (s) => {
    for (const b of s.beasts) seen.add(`${s.kinds[b.kind]!.feed}:${b.doing}`);
  });
  for (const doing of ["graze:grazing", "browse:browsing", "hunt:chasing", "graze:fleeing"])
    assert.ok(seen.has(doing), `${doing} (seen ${[...seen].join(", ")})`);
  assert.ok(m.born > 0, "young borne");
  assert.ok(m.taken > 0, "some taken by the hunters");
  assert.ok(m.died >= m.taken);
  assert.ok(
    m.grass.some((g) => g < 0.5),
    "the grass eaten down where they grazed",
  );
});

test("as the ages pass, the lineages that died out fall and the newly arisen walk in", () => {
  let m = newMeadow(PLAN, 1);
  run(m, 5);
  m = meadowAge(m, PLAN, 2);
  const deer = m.kinds.findIndex((k) => k.name === "dun deer");
  assert.ok(m.kinds[deer]!.gone, "the deer gone");
  const hares = m.kinds.findIndex((k) => k.name === "pale hare");
  assert.ok(hares >= 0 && m.beasts.some((b) => b.kind === hares && b.doing === "coming"));
  run(m, 20);
  assert.equal(
    m.beasts.filter((b) => m.kinds[b.kind]!.name === "dun deer").length,
    0,
    "no deer left",
  );
  assert.ok(m.beasts.some((b) => m.kinds[b.kind]!.name === "pale hare" && b.doing !== "coming"));
  // An age of a great impact: many fall at once; a gone lineage with none left let go.
  const before = m.beasts.length;
  m = meadowAge(m, PLAN, 3);
  run(m, 1);
  assert.ok(m.beasts.length < before * 0.8, `${before} → ${m.beasts.length}`);
  assert.ok(!m.kinds.some((k) => k.name === "dun deer"), "the deer's kind let go");
  assert.ok(
    m.beasts.every((b) => m.kinds[b.kind]),
    "every beast of a kind still kept",
  );
});

test("the god's hand: what fares best against the land left alone, and the act it lays", () => {
  const touched = newMeadow(PLAN, 2),
    alone = newMeadow(PLAN, 2);
  run(touched, 10);
  run(alone, 10);
  assert.equal(meadowProspered(touched, alone), null, "untouched, nothing fared better");
  assert.match(meadowProsperedWords(touched, alone).words, /as they would have been/);
  touchMeadow(touched, "green");
  assert.ok(touched.lush > 0);
  run(touched, 60);
  run(alone, 60);
  const { way, words } = meadowProsperedWords(touched, alone);
  assert.equal(way, "grazers", words);
  assert.match(words, /grazers and seed-eaters of age 3 fared best — \d+ of them/);
  // Laid on the seed, and read back from it.
  const seed = `meadow test ~${lifeAct(2, way!)}`;
  assert.deepEqual([...livesMade(seed, 4)], [[2, "grazers"]]);
  assert.deepEqual(
    [...livesMade("x ~life 9 grazers ~life 2 kings", 4)],
    [],
    "only the ages it has, and its ways",
  );
});

test("a beast followed: its life told, and how it ended", () => {
  const m = newMeadow(PLAN, 2);
  const cat = m.beasts.find((b) => m.kinds[b.kind]!.name === "red cat")!;
  followBeast(m, cat.id);
  assert.ok(cat.marked && m.beasts.filter((b) => b.marked).length === 1);
  assert.match(followedLife(m), /^The red cat you follow is \w+/);
  // Gone: how.
  m.beasts = m.beasts.filter((b) => b.id !== cat.id);
  m.fate = { how: "taken", by: "red cat", at: m.t };
  assert.match(followedLife(m), /^The one you followed was taken by a red cat/);
  followBeast(m, null);
  assert.equal(followedLife(m), "");
});

test("a long watch: the hunters bear young only where game is plenty, the pool keeps its swimmers, the few left of a lineage are joined by more", () => {
  const m = newMeadow(PLAN, 2),
    away: number[] = [],
    longest: number[] = [];
  let mostCats = 0;
  run(m, 600, (s) => {
    const cats = s.beasts.filter((b) => s.kinds[b.kind]!.feed === "hunt").length;
    mostCats = Math.max(mostCats, cats);
    if (Math.floor(s.t) === Math.floor(s.t - MEADOW_STEP)) return;
    s.kinds.forEach((_, i) => {
      away[i] = s.beasts.some((b) => b.kind === i) ? 0 : (away[i] ?? 0) + 1;
      longest[i] = Math.max(longest[i] ?? 0, away[i]!);
    });
  });
  for (const [i, k] of m.kinds.entries())
    if (!k.gone)
      assert.ok(longest[i]! < 60, `${k.name} gone from the land ${longest[i]} s at most`);
  assert.ok(
    m.beasts.some((b) => m.kinds[b.kind]!.feed !== "hunt" && m.kinds[b.kind]!.feed !== "swim"),
    "the eaten not eaten out",
  );
  assert.ok(mostCats <= 8, `hunters ${mostCats} at most`);
});

test("the food of the beast held lies where its mouth finds it, nearest first; a swimmer's is the water about it", async () => {
  const { heldFood, holdMeadow, meadowHeld } = await import("../../src/view/index.ts");
  const m = newMeadow(PLAN, 2, "food");
  const of = (niche: string) => {
    const k = m.kinds.findIndex((x) => x.niche === niche),
      b = m.beasts.find((x) => x.kind === k && x.doing !== "coming")!;
    m.hand = null;
    holdMeadow(m, b.id);
    return { b, spots: heldFood(m) };
  };
  // (A grazer: the grass green enough to be worth the walk, nearest first.)
  const ox = of("grazer");
  assert.ok(ox.spots.length > 0, "grass marked for the grazer");
  assert.ok(ox.spots.every((s) => !s.prey));
  assert.ok(
    ox.spots.every((s, i) => i === 0 || s.d >= ox.spots[i - 1]!.d),
    "nearest first",
  );
  const cols = Math.round(140 / 5);
  for (const s of ox.spots) {
    const i = Math.floor((s.z + 45) / 5) * cols + Math.floor((s.x + 70) / 5);
    assert.ok(m.grass[i]! >= 0.3, `the cell marked is green (${m.grass[i]})`);
  }
  // (A hunter: what it could spring on, and any kill.)
  const cat = of("hunter");
  assert.ok(
    cat.spots.some((s) => s.prey),
    `its prey marked for the hunter (${m.beasts.map((x) => `${m.kinds[x.kind]!.name}@${Math.round(Math.hypot(x.x - cat.b.x, x.z - cat.b.z))}`).join(" ")})`,
  );
  for (const s of cat.spots.filter((x) => x.prey)) {
    const q = m.beasts.find((x) => Math.abs(x.x - s.x) < 1e-9 && Math.abs(x.z - s.z) < 1e-9)!;
    assert.notEqual(
      m.kinds[q.kind]!.feed,
      "hunt",
      "it does not mark its own kind of hunter as prey",
    );
  }
  // (A swimmer: none marked; its food is the water.)
  const carp = of("swimmer");
  assert.equal(carp.spots.length, 0);
  assert.equal(meadowHeld(m)!.k.feed, "swim");
});

test("a call brings beasts of other kinds that neither hunt it nor are hunted by it to keep with it; never a hunter", async () => {
  const { holdMeadow, meadowHeld, kinWalkIn } = await import("../../src/view/index.ts");
  const m = newMeadow(PLAN, 2, "friends");
  const kindOf = (niche: string) => m.kinds.findIndex((x) => x.niche === niche);
  const ox = m.beasts.find((x) => x.kind === kindOf("grazer") && x.doing !== "coming")!;
  holdMeadow(m, ox.id);
  // (Its own kind away, a hare and a cat beside it, grown.)
  for (const o of m.beasts) if (o !== ox && o.kind === ox.kind) o.x = ox.x + 200;
  const hare = kinWalkIn(m, kindOf("seed-eater"), ox.x + 4, ox.z),
    cat = kinWalkIn(m, kindOf("hunter"), ox.x - 4, ox.z);
  assert.ok(m.kinds[hare.kind] && m.kinds[cat.kind], "a hare and a cat in this meadow's kinds");
  for (const [o, dx] of [
    [hare, 4],
    [cat, -4],
  ] as const) {
    o.x = ox.x + dx;
    o.z = ox.z;
    o.age = m.kinds[o.kind]!.grown + 1;
    o.doing = "walking";
  }
  const h = meadowHeld(m)!.h;
  h.act = "call";
  stepMeadow(m);
  assert.ok(h.friends >= 1, `a friend kept with it (${h.friends})`);
  assert.ok(h.pack.includes(hare.id), "the hare keeps with it");
  assert.ok(!h.pack.includes(cat.id), "never the cat that would eat it");
  // (Its own fill its pack apart: a friend keeps with it beside a full pack of its own.)
  const own = m.beasts.filter((o) => o !== ox && o.kind === ox.kind).slice(0, 4);
  for (const o of own) {
    o.x = ox.x + 2;
    o.z = ox.z + 2;
    o.age = m.kinds[o.kind]!.grown + 1;
    o.doing = "walking";
  }
  h.pack = [];
  const fox = kinWalkIn(m, kindOf("scavenger"), ox.x, ox.z + 4);
  fox.x = ox.x;
  fox.z = ox.z + 4;
  fox.age = m.kinds[fox.kind]!.grown + 1;
  fox.doing = "walking";
  h.act = "call";
  stepMeadow(m);
  assert.ok(
    own.length < 4 || own.every((o) => h.pack.includes(o.id)),
    `its own keep with it (${h.pack.length})`,
  );
  assert.ok(
    h.pack.some((id) => m.beasts.find((x) => x.id === id)?.kind !== ox.kind),
    "and one of another kind beside them",
  );
});

test("the patch a held grazer heads for stays marked till reached, eaten out, or clearly worse", async () => {
  const { heldFood, holdMeadow, meadowHeld } = await import("../../src/view/index.ts");
  const m = newMeadow(PLAN, 2, "aim");
  const k = m.kinds.findIndex((x) => x.niche === "grazer"),
    ox = m.beasts.find((x) => x.kind === k && x.doing !== "coming")!;
  holdMeadow(m, ox.id);
  const h = meadowHeld(m)!.h,
    cols = Math.round(140 / 5),
    cellOf = (x: number, z: number) => Math.floor((z + 45) / 5) * cols + Math.floor((x + 70) / 5);
  const far = {
    ...heldFood(m)
      .filter((s) => s.d > 6)
      .sort((a, b) => b.d - a.d)[0]!,
  };
  // (The stick toward it: it is taken as the patch it goes for.)
  h.mx = (far.x - ox.x) / far.d;
  h.mz = (far.z - ox.z) / far.d;
  const seen = heldFood(m);
  assert.notEqual(h.aim, null, "a patch ahead is the one it goes for");
  const to = seen.find((s) => cellOf(s.x, s.z) === h.aim)!;
  assert.ok(to, "and it is marked");
  far.x = to.x;
  far.z = to.z;
  // (Others come to graze there, and the grass elsewhere greens: a little worse, still marked.)
  const rival = m.beasts.find((x) => x !== ox && m.kinds[x.kind]!.feed === "graze")!;
  rival.x = far.x;
  rival.z = far.z;
  rival.doing = "grazing";
  assert.ok(
    heldFood(m).some((s) => s.x === far.x && s.z === far.z),
    "still marked with one other at it",
  );
  // (Eaten out: dropped.)
  m.grass[cellOf(far.x, far.z)] = 0.05;
  heldFood(m);
  assert.notEqual(h.aim, cellOf(far.x, far.z), "eaten out, no longer the one");
});

test("a held beast back at its home and still spends half as much", async () => {
  const { holdMeadow, meadowHeld } = await import("../../src/view/index.ts");
  const spent = (home: boolean) => {
    const m = newMeadow(PLAN, 2, "home");
    const k = m.kinds.findIndex((x) => x.niche === "grazer"),
      ox = m.beasts.find((x) => x.kind === k && x.doing !== "coming")!;
    holdMeadow(m, ox.id);
    const h = meadowHeld(m)!.h;
    h.home = home ? { x: ox.x, z: ox.z } : null;
    // (Kept off the grass, so that it does not eat meanwhile.)
    m.grass.fill(0);
    const was = ox.energy;
    for (let i = 0; i < 20; i++) stepMeadow(m);
    return was - ox.energy;
  };
  const away = spent(false),
    home = spent(true);
  assert.ok(
    home < away * 0.7,
    `at home it spends less (${home.toFixed(4)} against ${away.toFixed(4)})`,
  );
});

test("a line earns a mixed pack through gestures, including refusal and retry", async () => {
  const { holdMeadow, kinWalkIn } = await import("../../src/view/index.ts");
  const m = newMeadow(PLAN, 2, "friends");
  const ox = m.beasts.find((x) => m.kinds[x.kind]!.niche === "grazer")!;
  const hare = kinWalkIn(
    m,
    m.kinds.findIndex((k) => k.niche === "seed-eater"),
    ox.x + 3,
    ox.z,
  );
  const h = holdMeadow(m, ox.id)!;
  h.displayRequired = true;
  Object.assign(hare, {
    x: ox.x + 3,
    z: ox.z,
    age: m.kinds[hare.kind]!.grown + 1,
    doing: "walking",
  });
  for (const fail of [true, false]) {
    h.focus = hare.id;
    h.act = "call";
    stepMeadow(m);
    assert.equal(h.display?.id, hare.id);
    assert.equal(h.friends, 0);
    for (let i = 0; i < (fail ? 2 : 3); i++) {
      const show = h.display!;
      show.response = (show.cue + Number(fail)) % 3;
      stepMeadow(m);
    }
    assert.equal(h.display, undefined);
    assert.equal(h.pack.includes(hare.id), !fail);
  }
  assert.equal(h.friends, 1);
});
test("sea habitat excludes future species and suppresses terrestrial parts", async () => {
  const { habitatBody, seaLife } = await import("../../src/app/line-habitat.ts");
  const lines = [
    lineage("early", "swimmer", 1, 0, 1),
    lineage("late", "swimmer", 1, 2, null),
    lineage("bird", "hunter", 1, 0, null),
  ];
  assert.deepEqual(seaLife(lines, 0), [lines[0]]);
  assert.deepEqual(seaLife(lines, 3), [lines[1]]);
  const parent = { ...body(3, "fly"), wings: 2, features: ["beak", "horn"] };
  const fish = habitatBody(parent, true),
    shore = habitatBody(parent, false, true);
  assert.equal(fish.moves, "swim");
  assert.equal(fish.legs + fish.wings, 0);
  assert.ok(fish.fins);
  assert.equal(shore.moves, "walk");
  assert.equal(shore.wings + shore.fins, 0);
  assert.equal(parent.wings, 2);
});
