// Build by hand (town mode, U12): a home raised on a lot you pick, built over time by the town's own willing grown and
// housing those without a roof, the world's own homes and households untouched; the lots a raise is offered on, each on
// open ground of the town's plan, off its water, off its streets, over no other lot; things made for a home or a building,
// what they take of the town's stores and what they give a mood at the day's turn, with the Why line; nothing set,
// nothing changed; the ledger writing each; a home raised while its head runs the town is yours on its desk.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, HOUR, loadWorld, saveWorld, type Ref, type World } from "../../src/kernel/index.ts";
import { homesOf, housingOf, populationContext, townsOf } from "../../src/sim/index.ts";
import {
  BOUND_SITE,
  COND,
  FURNISH,
  HAP,
  MICRO,
  PlaceStore,
  advancePlace,
  enterPlace,
  placeDigest,
  placeHandAt,
  placeHandHome,
  placeHomeProblem,
  placeIndexOf,
  placeMoodTerms,
  placeStocks,
  type Place,
} from "../../src/host/place.ts";
import { placeHandQueries, placePick } from "../../src/host/placehand.ts";
import { inspectLot, inspectPerson, placeInspect } from "../../src/host/placeinspect.ts";
import { placeWhy } from "../../src/host/placewhy.ts";
import { placeOrdered } from "../../src/host/placepast.ts";
import { placePlan } from "../../src/host/placeplan.ts";
import { placeDesk } from "../../src/host/placedesk.ts";
import { GLOSSARY, HELP, helpTopic } from "../../src/host/placehelp.ts";
import { stewardGiveBack, stewardTaken } from "../../src/host/steward.ts";
import { townSite } from "../../src/host/village.ts";
import { townOffers } from "../../src/host/inspect/asks.ts";
import { townPlan } from "../../src/host/town.ts";
import {
  placeFurnishRef,
  placePickRef,
  townLots,
  type PlaceInspectFurnish,
  type VillagePlan,
} from "../../src/bridge/index.ts";
import { PLACE_UNIVERSE, noTown, placeWorld, townWhere } from "./worlds.ts";

const copy = (w: World): World =>
  loadWorld(
    JSON.parse(JSON.stringify(saveWorld(w, "r", { universe: PLACE_UNIVERSE.name }))),
    (s) => PLACE_UNIVERSE.build(s),
    "r",
  ).world;
/** The place lived on so many hours, an hour at a time, as the page watches it (`until`: stopped once it holds). */
function hours(w: World, place: Place, n: number, until?: () => boolean): number {
  for (let k = 0; k < n; k++) {
    w.runTo(w.now + HOUR);
    advancePlace(w, place);
    if (until?.()) return k + 1;
  }
  return n;
}
const Q = placeHandQueries();
const ask = (w: World, type: string, args: Record<string, unknown>) =>
  Q[type]!(w, args) as { ok?: true; error?: string };
/** Lots a home may be raised on now (the picker's places: one lot each). */
const openLots = (w: World, place: Place): number[] =>
  placePick(w, place, "home").fits.filter((_, k) => k % 2 === 0);

test("a home raised on a lot you pick goes up by the town's own hands and houses those without a roof; the world's own counts are untouched", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, (place, w) => openLots(w, place).length > 0, { near: 400, least: 120 }) ??
      noTown(t, "with an open lot");
  if (!s) return;
  const town: string = s.ref,
    w = copy(w0),
    quiet = copy(w0),
    place = enterPlace(w, town)!,
    pick = placePick(w, place, "home"),
    lot = pick.fits[0]!,
    h = place.houses;
  assert.equal(pick.kind, "pick");
  assert.equal(pick.ref, placePickRef(town, "home"));
  assert.equal(pick.lit.length, Math.min(townsOf(w).get(town as Ref)!.next, 4096));
  assert.equal(pick.lit[lot], ".", "its lot lit");
  // (Every lot not lit says why, in words.)
  for (const c of pick.lit) if (c !== ".") assert.ok(pick.whys[c.charCodeAt(0) - 97]!.length > 8);
  // (The lot's page offers it, with its words before the key.)
  const page = inspectLot(w, place, lot),
    offer = page.raiseHere.find((r) => r.what === "home");
  assert.ok(offer, "a home offered on its lot's page");
  assert.match(offer!.note, /willing grown build it over about \d+ days/);
  // (One without a roof, as a strike leaves them: the first to move in. Where the town has none, one is made so here.)
  let roofless = -1;
  for (let k = 0; k < h.n && roofless < 0; k++)
    if (h.members[k]! > 0 && h.home[k]! < 0) roofless = k;
  if (roofless < 0) {
    let least = Infinity;
    for (let k = 0; k < h.n; k++)
      if (h.members[k]! > 0 && h.members[k]! < least) {
        least = h.members[k]!;
        roofless = k;
      }
    h.home[roofless] = -1;
    h.lost[roofless] = Math.floor(place.t / DAY);
    t.diagnostic(
      `no one without a roof: household ${roofless} (${least}) put out, as a strike would`,
    );
  }
  const homesBefore = homesOf(townsOf(w).get(town as Ref)!),
    bedsBefore = housingOf(townsOf(w).get(town as Ref)!),
    peopleBefore = populationContext(w).settlements.get(town as Ref)!.population;
  // Raised: a site of the town's own, its crew put to it.
  assert.deepEqual(ask(w, "place.raise", { ref: town, lot, hands: 12 }), { ok: true });
  assert.ok(placeHandAt(place, lot), "going up");
  assert.ok(placeHomeProblem(w, place, lot), "its lot no longer open to another");
  assert.match(ask(w, "place.raise", { ref: town, lot }).error ?? "", /going up there/);
  hours(w, place, 30);
  const p = place.people,
    crew = [...Array(p.n).keys()].filter((i) => p.bound[i] === BOUND_SITE && p.work[i] === lot);
  assert.ok(crew.length >= 1, `a crew at it: ${crew.length}`);
  assert.ok(placeHandAt(place, lot)!.ticks > 0, "worked on");
  // (Its page says how far it has got, and its people why they are there.)
  const going = inspectLot(w, place, lot).hand!;
  assert.ok(going.share > 0 && going.crew >= 1, going.words);
  // Built over time: done, it stands, and those without a roof live there. (The household put out again after each day's
  // turn, where the town housed it elsewhere: a roofless household waiting through the day the home comes to stand.)
  let took = 0,
    before: number[] = [];
  for (; took < 24 * 200 && placeHandHome(place, lot) < 0; took++) {
    before = [];
    for (let k = 0; k < h.n; k++) if (h.members[k]! > 0 && h.home[k]! < 0) before.push(k);
    w.runTo(w.now + HOUR);
    advancePlace(w, place);
    if (place.t % DAY === 0 && placeHandHome(place, lot) < 0 && h.home[roofless]! >= 0) {
      h.home[roofless] = -1;
      h.lost[roofless] = Math.floor(place.t / DAY);
    }
  }
  assert.ok(placeHandHome(place, lot) >= 0, `built within ${Math.round(took / 24)} days`);
  t.diagnostic(`a home on lot ${lot} built in ${Math.round(took / 24)} days by ${crew.length}`);
  const moved = before.filter((k) => h.home[k] === lot);
  assert.ok(
    !before.length || moved.length > 0,
    `those without a roof the hour it stood moved in first (${before.join(",")} → ${moved.join(",")})`,
  );
  assert.ok(before.includes(roofless), "the household put out among them");
  assert.ok(place.log.some((x) => x.what === HAP.handHome && x.a === lot));
  assert.ok(place.log.some((x) => x.what === HAP.handRaised && x.a === lot));
  assert.equal(
    [...Array(p.n).keys()].filter((i) => p.bound[i] === BOUND_SITE && p.work[i] === lot).length,
    0,
    "its crew gone back to their own work",
  );
  // (It lasts the day's turns, and a save; drawn in the plan on its lot as the town's own homes are.)
  hours(w, place, 30);
  assert.ok(placeHandHome(place, lot) >= 0);
  const site = townSite(w, town as Ref)!,
    t0 = townPlan(w, town as Ref, site.axis, townsOf(w).get(town as Ref)!.next, site.water)!,
    drawn = placePlan(
      w,
      { name: "T", homes: [], people: [], town: t0 } as unknown as VillagePlan,
      place,
      60,
    );
  assert.ok(
    drawn.town!.runs.some((r) => r[0] === 0 && r[1] === lot && r[2] === lot + 1),
    "a run of one home on its lot",
  );
  for (const r of drawn.town!.runs)
    if (r !== drawn.town!.runs.find((q) => q[1] === lot))
      assert.ok(!(r[1]! <= lot && lot < r[2]!), "no other run on its lot");
  assert.ok(
    drawn.homes.some((x) => x.lot === lot),
    "its household drawn at it",
  );
  const from = new PlaceStore(),
    into = new PlaceStore();
  from.places.push(place);
  into.load(JSON.parse(JSON.stringify(from.save())));
  assert.equal(placeDigest(into.places[0]!), placeDigest(place), "kept through a save");
  // The world's own homes, beds and people are the world never entered.
  quiet.runTo(w.now);
  assert.equal(homesOf(townsOf(w).get(town as Ref)!), homesOf(townsOf(quiet).get(town as Ref)!));
  assert.equal(
    housingOf(townsOf(w).get(town as Ref)!),
    housingOf(townsOf(quiet).get(town as Ref)!),
  );
  assert.equal(
    populationContext(w).settlements.get(town as Ref)!.population,
    populationContext(quiet).settlements.get(town as Ref)!.population,
  );
  assert.equal(JSON.stringify(w.domainHashes()), JSON.stringify(quiet.domainHashes()));
  t.diagnostic(
    `homes ${homesBefore} → ${homesOf(townsOf(w).get(town as Ref)!)}, beds ${bedsBefore}, people ${Math.round(peopleBefore)}: as the world's`,
  );
});

/** Two rectangles (a centre, a heading, a width and a depth) overlap (by their separating axes), beyond `eps` metres. */
function overlap(
  a: { x: number; z: number; yaw: number; w: number; d: number },
  b: { x: number; z: number; yaw: number; w: number; d: number },
  eps = 0.05,
): boolean {
  const axes = [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2];
  for (const t of axes) {
    const ux = Math.cos(t),
      uz = -Math.sin(t),
      half = (r: typeof a) => {
        const c = Math.cos(r.yaw - t),
          s = Math.sin(r.yaw - t);
        return (Math.abs(c) * r.w + Math.abs(s) * r.d) / 2;
      },
      gap = Math.abs((b.x - a.x) * ux + (b.z - a.z) * uz);
    if (gap >= half(a) + half(b) - eps) return false;
  }
  return true;
}

test("the lots a raise is offered on fit: open, off the town's water and streets, over no other lot, on two towns", (t) => {
  const w0 = placeWorld(150),
    ctx = populationContext(w0),
    towns = ctx.settlements
      .all()
      .filter((s) => ctx.settlements.held(s.ref) && townsOf(w0).get(s.ref) && s.population >= 120)
      .sort(
        (a, b) =>
          Math.abs(a.population - 500) - Math.abs(b.population - 500) || (a.ref < b.ref ? -1 : 1),
      ),
    w = copy(w0);
  let read = 0;
  for (const s of towns.slice(0, 40)) {
    if (read >= 2) break;
    const place = enterPlace(w, s.ref);
    if (!place) continue;
    const f = townsOf(w).get(s.ref)!,
      t0 = performance.now(),
      home = placePick(w, place, "home"),
      ms = performance.now() - t0;
    if (!home.fits.length) continue;
    const site = townSite(w, s.ref)!,
      plan = townPlan(w, s.ref, site.axis, f.next, site.water)!,
      lots = townLots(
        plan.family,
        plan.seed,
        plan.axis,
        plan.lots,
        plan.water,
        plan.site ?? null,
        plan.lotSize ?? 1,
      ),
      W = lots.m.LOT_W,
      D = lots.m.LOT_D,
      boxOf = (q: number) => ({ x: lots.x[q]!, z: lots.z[q]!, yaw: lots.yaw[q]!, w: W, d: D });
    const check = (what: string, at: number, n: number) => {
      for (let q = at; q < at + n; q++) {
        if (q >= lots.x.length) continue;
        const b = boxOf(q);
        // (Off its water: no corner within the round its blocks are laid about.)
        if (plan.water)
          for (const [u, v] of [
            [-W / 2, -D / 2],
            [W / 2, -D / 2],
            [-W / 2, D / 2],
            [W / 2, D / 2],
          ] as const) {
            const cx = b.x + u * Math.cos(b.yaw) + v * Math.sin(b.yaw),
              cz = b.z - u * Math.sin(b.yaw) + v * Math.cos(b.yaw);
            assert.ok(
              Math.hypot(cx - plan.water.x, cz - plan.water.z) > plan.water.r,
              `${what} on lot ${q} of ${s.ref}: off its water`,
            );
          }
        // (Within its block, whose streets run about it: no street through it.)
        const blk = Math.floor(q / 8),
          block = {
            x: lots.blocks.x[blk]!,
            z: lots.blocks.z[blk]!,
            yaw: lots.blocks.yaw[blk]!,
            w: 4 * W,
            d: 2 * D,
          };
        assert.ok(
          Math.hypot(b.x - block.x, b.z - block.z) <= Math.hypot(1.5 * W, 0.5 * D) + 0.01,
          `${what} on lot ${q}: within its block`,
        );
        for (let o = 0; o < lots.blocks.x.length && o * 8 < lots.x.length; o++)
          if (o !== blk)
            assert.ok(
              !overlap(block, {
                x: lots.blocks.x[o]!,
                z: lots.blocks.z[o]!,
                yaw: lots.blocks.yaw[o]!,
                w: 4 * W,
                d: 2 * D,
              }),
              `${what} on lot ${q}: its block over no other, so no street runs through it`,
            );
        // (Over no other lot of the town: theirs and its own are side by side.)
        for (let o = 0; o < lots.x.length; o++)
          if (o !== q) assert.ok(!overlap(b, boxOf(o)), `${what} on lot ${q} over lot ${o}`);
      }
    };
    for (let k = 0; k < home.fits.length; k += 2) {
      const at = home.fits[k]!;
      assert.equal(placeHomeProblem(w, place, at), null);
      check("a home", at, 1);
    }
    // (A building the town could be asked for now: on lots of one block in step with its size.)
    const o = placePick(w, place, townOffers(w, s.ref)?.raises[0]?.what ?? "smithy");
    if (!o.none)
      for (let k = 0; k < o.fits.length; k += 2) {
        assert.equal(o.fits[k]! % o.lots, 0);
        check(o.raise, o.fits[k]!, o.lots);
      }
    t.diagnostic(
      `${s.ref}: ${home.fits.length / 2} open lots lit for a home of ${home.lit.length} (asked in ${ms.toFixed(2)} ms, once as it opens); ${o.none ?? `${o.fits.length / 2} places for ${o.raise}`}`,
    );
    read++;
  }
  if (read < 2) noTown(t, "pair with open lots");
});

test("a thing made for a home takes the town's stores, is made by its hands, and adds to comfort at the day's turn, with its Why line", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(
        w0,
        (place) => {
          const held = placeStocks(place);
          return FURNISH.some(
            (x) => x.home && x.worth > 0 && x.goods.every(([g, n]) => held[g]! >= n * MICRO),
          );
        },
        { near: 600, least: 150 },
      ) ?? noTown(t, "holding what a thing for a home takes");
  if (!s) return;
  const town: string = s.ref,
    w = copy(w0),
    place = enterPlace(w, town)!,
    p = place.people,
    h = place.houses;
  // (A home a household lives in, grown among it.)
  let i = -1;
  for (let j = 0; j < p.n && i < 0; j++)
    if (h.home[p.house[j]!]! >= 0 && h.members[p.house[j]!]! > 0) i = j;
  assert.ok(i >= 0);
  const id = p.id[i]!,
    lot = h.home[p.house[i]!]!,
    held = placeStocks(place),
    k = FURNISH.findIndex(
      (x) => x.home && x.worth > 0 && x.goods.every(([g, n]) => held[g]! >= n * MICRO),
    ),
    thing = FURNISH[k]!;
  // (Its page lists what can be made, with what each takes.)
  const page = placeInspect(w, town, placeFurnishRef(town, lot)) as PlaceInspectFurnish;
  assert.equal(page.kind, "furnish");
  assert.ok(page.can.some((c) => c.key === thing.key && c.why === null && /Takes /.test(c.takes)));
  assert.ok(!page.can.some((c) => c.key === "table"), "a long table is a building's, not a home's");
  assert.equal(
    placeMoodTerms(w, place, i).some((x) => x.cond === COND.homeThings),
    false,
    "nothing made, nothing read",
  );
  // Given: what it takes of the stores taken at once.
  assert.deepEqual(ask(w, "place.furnish", { ref: town, lot, thing: thing.key }), { ok: true });
  const after = placeStocks(place);
  for (const [g, n] of thing.goods)
    assert.equal(held[g]! - after[g]!, n * MICRO, "its stores' cost taken");
  assert.match(
    ask(w, "place.furnish", { ref: town, lot, thing: thing.key }).error ?? "",
    /already/,
  );
  // Made by its hands: within a few days.
  const took = hours(w, place, 24 * 10, () => !placeHandAt(place, lot));
  assert.ok(!placeHandAt(place, lot), `made within ${took} hours`);
  assert.ok(place.log.some((x) => x.what === HAP.handMade && x.a === lot && x.b === k));
  // (Read at the day's turn: none in the day it was made, its worth from the next.)
  const made = Math.floor(place.t / DAY);
  if (Math.floor(place.t / DAY) === made && place.t % DAY !== 0)
    assert.equal(
      placeMoodTerms(w, place, i).some((x) => x.cond === COND.homeThings),
      false,
      "not till the day's turn",
    );
  hours(w, place, 26);
  const term = placeMoodTerms(w, place, placeIndexOf(place, id)).find(
    (x) => x.cond === COND.homeThings,
  );
  assert.ok(term, "read at the day's turn");
  assert.equal(term!.size, thing.worth);
  // (Their page says why: Mood lists it, and Why tells it, however little it weighs.)
  const x = inspectPerson(w, place, id)!,
    line = x.thoughts.find((q) => /home's things, made by your hand/.test(q.words));
  assert.ok(line && line.size === thing.worth, "on their Mood tab");
  const why = placeWhy(w, place, id, x)!;
  assert.ok(
    why.steps.some((q) => /home's things, made by your hand/.test(q.words)),
    "on their Why page",
  );
  // (And on its page, and inside it.)
  const now = placeInspect(w, town, placeFurnishRef(town, lot)) as PlaceInspectFurnish;
  assert.ok(now.made.some((m) => m.name === thing.name));
  assert.match(now.worth, new RegExp(`\\+${thing.worth}`));
  t.diagnostic(`${thing.name} made for lot ${lot} in ${took} hours: +${term!.size} to ${x.name}`);
});

test("nothing set, nothing changes; a refused order sets nothing; the ledger writes each raise and thing", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, (place, w) => openLots(w, place).length > 0, { near: 300, least: 100 }) ??
      noTown(t, "with an open lot");
  if (!s) return;
  const a = copy(w0),
    b = copy(w0),
    pa = enterPlace(a, s.ref)!,
    pb = enterPlace(b, s.ref)!;
  assert.equal(placeDigest(pa), placeDigest(pb), "entered alike");
  // (Refused: no such lot, a lot not open, no such thing. None leaves anything kept.)
  const town: string = s.ref,
    home = pb.houses.home.find((x) => x >= 0)!;
  assert.ok(ask(b, "place.raise", { ref: town, lot: -5 }).error);
  assert.ok(ask(b, "place.raise", { ref: town, lot: home }).error, "not over a home");
  assert.ok(ask(b, "place.furnish", { ref: town, lot: home, thing: "throne" }).error);
  assert.ok(ask(b, "place.handwork", { ref: town, lot: home, hands: 2 }).error);
  assert.equal(pb.hand, undefined, "nothing kept");
  hours(a, pa, 30);
  hours(b, pb, 30);
  assert.equal(placeDigest(pa), placeDigest(pb), "lived alike");
  // The ledger: each raise, thing and crew in words.
  const lot = openLots(b, pb)[0]!;
  assert.match(
    placeOrdered(b, pb, "place.raise", { lot, hands: 4 }).words,
    new RegExp(`Raised a home on lot ${lot} by your hand`),
  );
  assert.match(
    placeOrdered(b, pb, "place.furnish", { lot: home, thing: "rug" }).words,
    /Had a rug made for .+ by your hand/,
  );
  assert.match(
    placeOrdered(b, pb, "place.handwork", { lot, hands: 0 }).words,
    /Stopped the work by your hand/,
  );
  assert.equal(pb.ledger?.length, 3);
});

test("the words: the picker's page and a building's things each their own help, and each new word a line", () => {
  for (const topic of ["page:pick", "page:furnish"]) {
    assert.equal(helpTopic(topic), topic);
    assert.ok(HELP[topic]!.what.length > 20 && HELP[topic]!.what.length < 260);
  }
  for (const key of ["byhand", "lit", "openlot", "things"]) {
    const g = GLOSSARY.find((x) => x.key === key);
    assert.ok(g && g.line.length > 20 && g.line.length <= 170, key);
  }
});

test("a home raised by you while its head runs the town is yours on its desk, and Give back hands it to them", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, (place, w) => openLots(w, place).length > 0, { near: 300, least: 100 }) ??
      noTown(t, "with an open lot");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!,
    town: string = s.ref,
    lot = openLots(w, place)[0]!;
  place.mode = 2;
  stewardTaken(w, place, true);
  if (!place.steward) return void t.skip("no head to run it");
  assert.deepEqual(ask(w, "place.raise", { ref: town, lot }), { ok: true });
  assert.ok(place.steward.let.includes(`hand:${lot}`), "yours");
  const desk = placeDesk(w, place);
  if (desk.running) {
    const mine = desk.yours.find((y) => y.keys.includes(`hand:${lot}`));
    assert.ok(mine && /raising a home on lot/i.test(mine.words), mine?.words);
    assert.ok(desk.weighs.some((x) => x.key === "hand"));
  }
  assert.equal(stewardGiveBack(w, place, [`hand:${lot}`]), 1);
  assert.ok(!place.steward.let.includes(`hand:${lot}`), "given back");
  // (The head holds it as it stands: its crew kept as it is till the head weighs it otherwise.)
  assert.ok(placeHandAt(place, lot), "still going up, the head's now");
});
