// The wild about a town (town mode, host/placewild.ts): its list and a kind's card are read off the world as its land's
// own page reads it (what lives there, what hunts what, how many against what the land first held), every link of a card
// opens a card, the list is among the town's own pages, and asking for any of it moves nothing: the place's digest and
// the world's chain are the same before and after.
import assert from "node:assert/strict";
import { test } from "node:test";
import { livingIn } from "../../src/gen/index.ts";
import { populationContext, wildsOf } from "../../src/sim/index.ts";
import { enterPlace, placeDigest, placesOf } from "../../src/host/place.ts";
import { placeInspect } from "../../src/host/placeinspect.ts";
import {
  placeTownRef,
  placeWildOf,
  placeWildRef,
  placeWildsRef,
  type PlaceInspectTown,
  type PlaceInspectWild,
  type PlaceInspectWilds,
} from "../../src/bridge/index.ts";
import { noTown, placeWorld, townWhere } from "./worlds.ts";

/** A town whose land has both what hunts and what is hunted. */
const wildTown = (w: ReturnType<typeof placeWorld>) =>
  townWhere(w, (place, world) => {
    const ctx = populationContext(world),
      wilds = wildsOf(ctx, place.cell),
      live = livingIn(ctx.generated.life, place.cell).filter(
        (s) => !wilds.lost.includes(s.index) && s.body !== null,
      );
    return live.some((s) => s.niche === "hunter") && live.some((s) => s.niche === "grazer");
  });

test("the wild about a town is listed off its land: what hunts, what is hunted, each with its card", (t) => {
  const w = placeWorld(150),
    town = wildTown(w) ?? noTown(t, "has both hunters and game on its land");
  if (!town) return;
  const place = enterPlace(w, town.ref)!,
    ctx = populationContext(w),
    wilds = wildsOf(ctx, town.cell),
    live = livingIn(ctx.generated.life, town.cell).filter(
      (s) => !wilds.lost.includes(s.index) && s.body !== null,
    ),
    list = placeInspect(w, town.ref, placeWildsRef(town.ref)) as PlaceInspectWilds;
  assert.equal(list.kind, "wilds");
  assert.equal(list.ref, placeWildsRef(town.ref));
  // (Every kind of the land that goes on foot about a town is listed, and no other.)
  const listed = new Set(list.kinds.map((k) => k.spec));
  for (const s of live)
    assert.equal(
      listed.has(s.ref),
      ["hunter", "small hunter", "scavenger", "grazer", "browser", "great beast", "seed-eater"].includes(
        s.niche,
      ),
      `${s.name} (${s.niche})`,
    );
  assert.ok(list.kinds.some((k) => k.role === "hunter") && list.kinds.some((k) => k.role === "prey"));
  // (What hunts is listed before what is hunted.)
  assert.equal(list.kinds[0]!.role, "hunter");
  for (const k of list.kinds) {
    const s = live.find((x) => x.ref === k.spec)!,
      card = placeInspect(w, town.ref, k.ref) as PlaceInspectWild;
    assert.equal(card.kind, "wild", k.name);
    assert.equal(card.ref, k.ref);
    assert.equal(card.role, k.role);
    assert.match(card.what, new RegExp(`${Math.round(s.size)} kg`));
    assert.ok(card.eats.length > 8 && card.hunted.length > 8 && card.lives.length > 8, k.name);
    assert.equal(card.listRef, list.ref);
    // (A hunter's card names what it hunts here, a hunted kind's what hunts it; each link opens a card of this town.)
    if (s.niche === "hunter") {
      assert.ok(card.hunts.length > 0, `${k.name} hunts something here`);
      assert.match(k.words, /^Hunts the /);
    }
    if (s.niche === "grazer") {
      assert.ok(card.by.length > 0, `${k.name} is hunted by something here`);
      assert.match(card.hunted, /It is hunted by/);
    }
    for (const x of [...card.hunts, ...card.by]) {
      const other = placeInspect(w, town.ref, x.ref) as PlaceInspectWild;
      assert.equal(other.kind, "wild", `${x.name}, from ${k.name}'s card`);
    }
    // (Opened on a beast seen: the same card; its hour is its view's.)
    const on = placeWildRef(town.ref, k.spec, 900000);
    assert.deepEqual(placeWildOf(on), { spec: k.spec, beast: 900000 });
    assert.deepEqual(
      { ...(placeInspect(w, town.ref, on) as PlaceInspectWild) },
      { ...card, ref: on },
      "the same species details with the tapped individual reference preserved",
    );
  }
  // (How many: the hunters by their own number, as the land's page counts them.)
  const hunter = list.kinds.find((k) => k.role === "hunter")!;
  assert.match(hunter.holds, /this land first held|none left/);
  // (No words of how to harm anything: what, who, how many.)
  const said = JSON.stringify([list, ...list.kinds.map((k) => placeInspect(w, town.ref, k.ref))]);
  assert.doesNotMatch(said, /\b(trap|snare|poison|bait|kill it|how to)\b/i);
  // (A kind not of this land has no card here.)
  assert.equal(placeInspect(w, town.ref, placeWildRef(town.ref, "spec:0:999999")), null);
});

test("the list is among the town's own pages, and reading any of it moves nothing", (t) => {
  const w = placeWorld(150),
    town = wildTown(w) ?? noTown(t, "has both hunters and game on its land");
  if (!town) return;
  enterPlace(w, town.ref);
  const pages = placeInspect(w, town.ref, placeTownRef(town.ref)) as PlaceInspectTown;
  assert.ok(
    pages.pages.some((p) => p.ref === placeWildsRef(town.ref)),
    "The wild about it is a tap from the town's pages",
  );
  const digest = () => placeDigest(placesOf(w)!.get(town.ref)!),
    chain = () => w.checkpoints().at(-1)!.chain,
    before = [digest(), chain(), w.now];
  const list = placeInspect(w, town.ref, placeWildsRef(town.ref)) as PlaceInspectWilds;
  for (const k of list.kinds) placeInspect(w, town.ref, k.ref);
  assert.deepEqual([digest(), chain(), w.now], before);
});
