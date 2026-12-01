// Raids fought in the town (town mode, U17): those under arms formed into squads of neighbours, eight at the most, each
// led; posted where you say, and read where they go; raiders met at the walls by the squads at the gate or the walls, those
// fighting in full for the fight only, thirty at the most; how many of the town fall the world's count, who falls by where
// each stands; the young kept indoors while raiders are at the gate, let go once it is over; the pages say who, what, cost
// and effect, never how. The world entered hashes as never entered; turned off, the town is as before U17.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, HOUR, YEAR, loadWorld, saveWorld, type World } from "../../src/kernel/index.ts";
import { lifeOf, populationContext, townsOf } from "../../src/sim/index.ts";
import {
  ACT,
  AREA_INDOORS,
  AT,
  HAP,
  PLACE_FIGHT_WAYS as W,
  RAID_FIGHTERS,
  RAID_HOOKS,
  TIER,
  WHY,
  advancePlace,
  enterPlace,
  placeDangerOn,
  placeDigest,
  placeFighting,
  placeIndexOf,
  placeKeptOf,
  type Place,
} from "../../src/host/place.ts";
import {
  SQUAD_MOST,
  STOOD,
  fallOrder,
  placeRaidFightOn,
  placeSquadQueries,
  placeSquadsPage,
  squadsOf,
  wallsToll,
} from "../../src/host/placesquads.ts";
import { placeRaidNow, placeRaidPage } from "../../src/host/placeneighbours.ts";
import { placeAreaQueries } from "../../src/host/placeareas.ts";
import { placeFights } from "../../src/host/placefight.ts";
import { placeInspect } from "../../src/host/placeinspect.ts";
import { logSheet, placeNotices, placePlan, whyWords } from "../../src/host/placeplan.ts";
import { gateArrivals } from "../../src/host/placegate.ts";
import {
  placeRaidRef,
  placeSquadsRef,
  type PlaceInspectSquads,
  type VillagePlan,
} from "../../src/bridge/index.ts";
import { PLACE_UNIVERSE, noTown, placeWorld, townWhere } from "./worlds.ts";

const copy = (w: World): World =>
  loadWorld(
    JSON.parse(JSON.stringify(saveWorld(w, "r", { universe: PLACE_UNIVERSE.name }))),
    (s) => PLACE_UNIVERSE.build(s),
    "r",
  ).world;
const live = (w: World, p: Place, hours: number): void => {
  for (let h = 0; h < hours; h++) {
    w.runTo(w.now + HOUR);
    advancePlace(w, p);
  }
};
/** The place lived on by the tick's own steps till its clock passes a moment (at most `most` hours). */
// (The fall at the walls is met at the turn of the place's clock after its moment: so a moment and one turn more.)
const liveTo = (w: World, p: Place, t: number, most = 48): void => {
  for (let h = 0; h < most && p.t < t; h++) {
    w.runTo(w.now + Math.min(HOUR, Math.max(60, t - p.t + 10)));
    advancePlace(w, p);
  }
};
/** The place lived on ten minutes at a time, three hours at the most, till the raid due from `at` is at its gate. */
const raidMet = (w: World, p: Place, at: number) => {
  for (let k = 0; k < 18; k++) {
    const r = p.towns?.raids.find((x) => x.t >= at - HOUR && x.t <= p.t);
    if (r) return r;
    w.runTo(w.now + 600);
    advancePlace(w, p);
  }
  return p.towns?.raids.find((x) => x.t >= at - HOUR);
};
const NEVER_HOW = /tick|code|draw|hash|reckoning|cache|stream/i;
const words = (x: unknown): string => JSON.stringify(x);
const Q = placeSquadQueries();
const ask = (w: World, type: string, args: Record<string, unknown>) =>
  Q[type]!(w, args) as { ok?: true; error?: string };
/** A town of a hundred and fifty, entered and stood to arms, lived on a few hours so its squads stand. */
function armed(t: {
  skip: (why: string) => void;
}): { w: World; s: { ref: string }; place: Place } | null {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 600, least: 150 }) ?? noTown(t, "of a hundred and fifty");
  if (!s) return null;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!;
  w.runTo(w.submit("place.respond", { town: s.ref, what: "muster", on: true }).t);
  live(w, place, 11);
  return { w, s, place };
}

test("those under arms are formed into squads of neighbours, each led; posted where you say, and stand there", (t) => {
  const got = armed(t);
  if (!got) return;
  const { w, s, place } = got,
    p = place.people;
  let under = 0;
  for (let i = 0; i < p.n; i++) if (W.armed(place, i)) under++;
  const list = squadsOf(w, place, true);
  t.diagnostic(
    `${under} under arms, ${list.length} squads: ${list.map((q) => q.of.length).join(", ")}`,
  );
  assert.ok(under > 0, "some stand to arms");
  assert.equal(
    list.reduce((a, q) => a + q.of.length, 0),
    under,
    "each under arms in a squad",
  );
  for (const q of list) {
    assert.ok(q.of.length >= 1 && q.of.length <= SQUAD_MOST, "eight at the most");
    assert.equal(q.of[0], q.lead, "its leader first");
    assert.ok(
      q.of.every((i) => W.armed(place, i)),
      "all of it under arms",
    );
  }
  // (Shared out as evenly as can be.)
  const sizes = list.map((q) => q.of.length);
  assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1, "as evenly as can be");
  // Its page: each squad, who leads it, where it stands.
  const page = placeInspect(w, s.ref, placeSquadsRef(s.ref)) as PlaceInspectSquads;
  assert.equal(page.kind, "squads");
  assert.equal(page.squads.length, list.length);
  assert.equal(page.under, under);
  assert.equal(page.muster, null, "the town stands to arms already");
  assert.ok(page.posts.some((x) => x.key === "gate") && page.posts.some((x) => x.key === "walls"));
  assert.ok(!/undefined|NaN/.test(words(page)), words(page));
  // (Its words, not its people's names: a name is of the world's own tongue, and first light's on the release's rules has
  // a Drawen among the town's under arms.)
  const said = words(page).replace(/"name":"[^"]*"/g, "");
  assert.ok(
    !NEVER_HOW.test(said),
    said.match(/.{0,60}(tick|code|draw|hash|reckoning|cache|stream).{0,60}/i)?.[0],
  );
  // Posted at the walls: those of it standing to arms in their working hours stand there.
  const q0 = page.squads[0]!;
  assert.deepEqual(ask(w, "place.squad", { ref: s.ref, lead: q0.lead.id, at: AT.walls }), {
    ok: true,
  });
  assert.deepEqual(place.squads?.posts, [q0.lead.id, AT.walls]);
  assert.equal(
    (placeInspect(w, s.ref, placeSquadsRef(s.ref)) as PlaceInspectSquads).squads[0]!.postKey,
    "walls",
  );
  assert.ok(RAID_HOOKS.posts?.(w, place)?.get(q0.lead.id) === AT.walls, "read where they go");
  assert.equal(
    (placeInspect(w, s.ref, q0.lead.ref) as { squad?: { words: string } | null }).squad?.words,
    "Under arms, leading their squad, at the walls",
    "their page says their squad and where it stands",
  );
  let atWalls = 0;
  for (let h = 0; h < 30 && !atWalls; h++) {
    live(w, place, 1);
    for (const m of q0.members) {
      const i = placeIndexOf(place, m.id);
      if (i >= 0 && p.act[i] === ACT.guard && p.to[i] === AT.walls) atWalls++;
    }
  }
  assert.ok(atWalls > 0, "those of it under arms go to the walls");
  const one = q0.members
    .map((m) => placeIndexOf(place, m.id))
    .find((i) => i >= 0 && p.why[i] === WHY.arms);
  if (one !== undefined)
    assert.match(
      whyWords(w, place, one),
      /squad, at the walls/,
      "their page says where their squad stands",
    );
  // Another made to lead it: the post goes with it.
  const other = q0.members.find((m) => m.id !== q0.lead.id);
  if (other) {
    assert.deepEqual(ask(w, "place.squadLead", { ref: s.ref, person: other.id }), { ok: true });
    const now = squadsOf(w, place, true).find((x) => x.of.some((i) => p.id[i] === other.id))!;
    assert.equal(p.id[now.lead], other.id, "led by the one made to");
    assert.equal(now.post, AT.walls, "its post went with it");
  }
  // (Errors said, not thrown.)
  assert.ok(ask(w, "place.squad", { ref: s.ref, lead: -5, at: AT.walls }).error);
  assert.ok(ask(w, "place.squad", { ref: s.ref, lead: page.squads[0]!.lead.id, at: "x" }).error);
  // Back with the rest: nothing ordered, nothing kept.
  for (const q of squadsOf(w, place, true))
    ask(w, "place.squad", { ref: s.ref, lead: p.id[q.lead], at: null });
  assert.equal(place.squads?.posts.length ?? 0, 0);
});

test("raiders met at the walls: the squads at the gate fight, in full for the fight only; who falls by where each stands", (t) => {
  const got = armed(t);
  if (!got) return;
  const { w, s, place } = got,
    p = place.people;
  assert.ok(placeRaidNow(w, place, 2), "brought");
  const r = place.towns!.raids.at(-1)!,
    g = r.fight;
  assert.ok(g, "fought at the walls");
  t.diagnostic(
    `${g!.fighters.length} fought in ${g!.squads.length / 3} squads for ${Math.round(g!.len / 60)} min; ${g!.fell.length} fall`,
  );
  assert.ok(g!.fighters.length >= 1 && g!.fighters.length <= RAID_FIGHTERS, "thirty at the most");
  assert.ok(
    g!.fighters.every((id) => W.armed(place, placeIndexOf(place, id))),
    "those who fight stand to arms",
  );
  assert.equal(g!.told, false, "the world told no count of a raid brought");
  assert.equal(g!.toll, 2);
  assert.equal(g!.fell.length, Math.min(2, g!.toll));
  // (Who falls: those at the walls first; each of the years its land's risings draw from.)
  const order = fallOrder(w, place, r, g!.fighters);
  assert.deepEqual(
    order.slice(0, g!.fell.length).map((x) => x.id),
    g!.fell,
  );
  for (let k = 1; k < order.length; k++)
    assert.ok(order[k - 1]!.stood <= order[k]!.stood, "by where each stood");
  if (g!.fighters.length >= 2)
    assert.ok(
      g!.fell.every((id) => g!.fighters.includes(id)),
      "those at the walls first",
    );
  for (const id of g!.fell) assert.ok(placeFighting(w, place, placeIndexOf(place, id)));
  assert.equal(STOOD[0], "walls");
  // (Drawn, whoever else the town's drawing holds: each who fights, at the fewest it draws.)
  const plan = {
    ref: s.ref,
    name: "x",
    homes: [...new Set(place.houses.home)]
      .slice(0, 12)
      .map((lot) => ({ x: lot, z: 0, yaw: 0, household: null, lot })),
    people: [],
  } as unknown as VillagePlan;
  const drawnIds = new Set(placePlan(w, plan, place, 24).placed!);
  assert.ok(
    g!.fighters.every((id) => drawnIds.has(id)),
    "each who fights drawn, however few the town draws",
  );
  // A danger while they are at the gate: the young kept indoors while it lasts.
  assert.ok(placeDangerOn(place, "raid"));
  const page0 = placeRaidPage(w, place, placeRaidRef(s.ref, r.party))!,
    indoors = page0.answers.find((a) => a.key === "indoors")!;
  assert.deepEqual(indoors.order, {
    type: "place.keep",
    args: { who: "young", area: -1, while: "raid" },
  });
  assert.deepEqual(placeAreaQueries()["place.keep"]!(w, { ref: s.ref, ...indoors.order!.args }), {
    ok: true,
  });
  const young: number[] = [];
  for (let i = 0; i < p.n; i++)
    if ((place.t / DAY - p.born[i]!) / 365 < lifeOf(w).adulthood) young.push(i);
  if (young.length)
    assert.ok(
      young.every((i) => place.areas!.keep[placeKeptOf(w, place, i)]?.area === AREA_INDOORS),
      "the young kept indoors",
    );
  assert.ok(
    placeNotices(w, place).some((n) => n.key.startsWith("raid") && !n.act),
    "the alert's key gone once they are kept so",
  );
  // The fighters to the gate from the alarm, in full, while it lasts; blows drawn there.
  // (Two turns of the place's clock: raised into full at the first, at the gate's call from the second.)
  for (let k = 0; k < 2; k++) {
    w.runTo(w.now + 600);
    advancePlace(w, place);
  }
  const fighting = RAID_HOOKS.fighting?.(place);
  assert.ok(fighting && fighting.size === g!.fighters.length, "those who fight, while it lasts");
  let full = 0,
    toGate = 0;
  for (const id of g!.fighters) {
    const i = placeIndexOf(place, id);
    if (i < 0) continue;
    if ((p.tier[i]! & 3) === TIER.full) full++;
    if (
      p.act[i] === ACT.guard &&
      p.why[i] === WHY.raid &&
      (p.to[i] === AT.square || p.at[i] === AT.square)
    )
      toGate++;
  }
  assert.equal(full, g!.fighters.length, "in full for the fight");
  assert.equal(toGate, g!.fighters.length, "at the gate");
  const drawn = placeFights(w, place).find((f) => f.walls);
  assert.ok(drawn, "drawn at the walls");
  assert.equal(drawn!.walls!.fighters.length, g!.fighters.length);
  assert.equal(
    drawn!.walls!.fighters.filter((x) => x.falls).length,
    g!.fell.filter((id) => g!.fighters.includes(id)).length,
  );
  const during = placeRaidPage(w, place, placeRaidRef(s.ref, r.party))!;
  assert.ok(
    during.walls && during.walls.squads.length >= 1 && during.walls.fell.length === 0,
    "who falls told once it is over",
  );
  // Over: those who fell are gone, told as fallen there; the rest let go of full within the hour; the danger past.
  liveTo(w, place, g!.at + g!.len + 700);
  assert.ok(g!.done, "over");
  for (const id of g!.fell) assert.ok(placeIndexOf(place, id) < 0, "fallen");
  const fell = place.log.filter((x) => x.what === HAP.fell && g!.fell.includes(x.id));
  assert.equal(fell.length, g!.fell.length, "each told");
  assert.match(place.wars[fell[0]!.a] ?? "", /^the fight at the gate against the raiders from /);
  assert.equal(RAID_HOOKS.fighting?.(place) ?? null, null, "none fight now");
  live(w, place, 2);
  assert.ok(!placeDangerOn(place, "raid"), "the danger past");
  if (young.length)
    assert.ok(
      young.every((i) => placeIndexOf(place, p.id[i]!) < 0 || placeKeptOf(w, place, i) < 0),
      "the young let go once it is over",
    );
  let still = 0;
  for (const id of g!.fighters) {
    const i = placeIndexOf(place, id);
    if (i >= 0 && (p.tier[i]! & 3) === TIER.full) still++;
  }
  t.diagnostic(`${still} of those who fought still in full two hours on (by other cause)`);
  assert.ok(
    still < g!.fighters.length - g!.fell.length || g!.fighters.length <= g!.fell.length,
    "full for the fight only",
  );
  // Its page: who fell, each where they stood; the squads that met them; the rest as before.
  const page = placeInspect(w, s.ref, placeRaidRef(s.ref, r.party)) as ReturnType<
    typeof placeRaidPage
  > &
    object;
  assert.equal(page.kind, "raid");
  assert.equal(page.walls!.fell.length, g!.fell.length);
  assert.ok(page.walls!.fell.every((f) => /^Fell /.test(f.words)));
  assert.ok(page.walls!.words.some((x) => /by where each stood/.test(x)));
  const after = page.answers.find((a) => a.key === "indoors")!;
  assert.equal(after.order, null, "nothing to keep them indoors from now");
  assert.ok(after.why);
  assert.ok(!/undefined|NaN/.test(words(page)), words(page));
  assert.ok(![...page.walls!.words, ...page.cost, ...page.went].some((x) => NEVER_HOW.test(x)));
  // (A tap on one who fought opens the raid's page by the fight's own ref, hours on as well.)
  live(w, place, 6);
  const tapped = placeInspect(w, s.ref, `${placeRaidRef(s.ref, r.party)}|walls`) as ReturnType<
    typeof placeRaidPage
  > &
    object;
  assert.equal(tapped?.kind, "raid", "the fight's own ref opens the raid's page");
  assert.equal(tapped.walls?.fell.length, g!.fell.length);
  // (Its line in the Log, of those who fell, opens the raid's page.)
  const row = logSheet(w, place).rows.find((x) => x.what === HAP.fell);
  if (row) assert.equal(row.ref, placeRaidRef(s.ref, r.party));
});

test("the world's own raid: how many of the town fall is the world's count, who by where each stands", (t) => {
  const w0 = placeWorld(150),
    year = Math.floor(w0.now / YEAR),
    ctx = populationContext(w0);
  const s = ctx.settlements
    .all()
    .filter((x) => ctx.settlements.held(x.ref) && townsOf(w0).get(x.ref) && x.population >= 100)
    .sort((a, b) => b.population - a.population || (a.ref < b.ref ? -1 : 1))
    .slice(0, 400)
    .find((x) => gateArrivals(w0, x.ref, x.cell, year).some((a) => a.kind === "raiders"));
  if (!s) {
    t.skip(`no town of this world has raiders at its gate in year ${year}`);
    return;
  }
  const w = copy(w0),
    place = enterPlace(w, s.ref)!,
    raid = gateArrivals(w, s.ref, s.cell, year).find((a) => a.kind === "raiders")!,
    at = raid.day * DAY + raid.hour * HOUR;
  w.runTo(w.submit("place.respond", { town: s.ref, what: "muster", on: true }).t);
  live(w, place, Math.ceil((at - place.t) / HOUR));
  const r = raidMet(w, place, at);
  assert.ok(r, "met at its hour");
  const g = r!.fight;
  const want = wallsToll(w, place, r!);
  t.diagnostic(
    `${s.name}: ${raid.count} raiders; the world counts ${want.toll} of the town; ${g?.fighters.length ?? 0} fought, ${g?.fell.length ?? 0} fell`,
  );
  assert.ok(want.told, "the world told its count");
  if (!g) {
    assert.equal(want.toll, 0, "no fight kept only where none fought and none falls");
    return;
  }
  assert.equal(g.told, true);
  assert.equal(g.toll, want.toll, "the world's count");
  let eligible = 0;
  for (let i = 0; i < place.people.n; i++) if (placeFighting(w, place, i)) eligible++;
  assert.equal(g.fell.length, Math.min(g.toll, eligible), "so many fall");
  liveTo(w, place, g.at + g.len + 700);
  assert.ok(g.done);
  for (const id of g.fell) assert.ok(placeIndexOf(place, id) < 0, "fallen");
  const page = placeRaidPage(w, place, placeRaidRef(s.ref, r!.party))!;
  assert.ok(
    page.cost.some((c) => c.includes(`of whom ${g.toll} were of this town`)),
    "said as the world counts it",
  );
  assert.ok(!/undefined|NaN/.test(words(page)));
});

test("the world entered hashes as never entered; turned off, as before U17; a raid none meets, as before", (t) => {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 600, least: 150 }) ?? noTown(t, "of a hundred and fifty");
  if (!s) return;
  // (Fought at the walls, then lived on: still the world never entered.)
  const quiet = copy(w0),
    w = copy(w0),
    place = enterPlace(w, s.ref)!;
  w.runTo(w.submit("place.respond", { town: s.ref, what: "muster", on: true }).t);
  quiet.runTo(quiet.submit("place.respond", { town: s.ref, what: "muster", on: true }).t);
  live(w, place, 11);
  placeRaidNow(w, place, 1);
  live(w, place, 3);
  assert.ok(place.towns!.raids.at(-1)!.fight?.done, "fought");
  quiet.runTo(w.now);
  assert.equal(JSON.stringify(w.domainHashes()), JSON.stringify(quiet.domainHashes()));
  // Turned off: no squad read, no fight at the walls; a raid none meets the same on and off.
  const a = copy(w0),
    b = copy(w0),
    pa = enterPlace(a, s.ref)!;
  live(a, pa, 11);
  placeRaidNow(a, pa);
  live(a, pa, 24);
  placeRaidFightOn(false);
  try {
    assert.equal(RAID_HOOKS.posts, null);
    assert.equal(RAID_HOOKS.fighting, null);
    const pb = enterPlace(b, s.ref)!;
    live(b, pb, 11);
    placeRaidNow(b, pb);
    assert.equal(pb.towns!.raids.at(-1)!.fight, undefined, "none fought");
    assert.ok(ask(b, "place.squad", { ref: s.ref, lead: 1, at: AT.walls }).error, "no squad kept");
    live(b, pb, 24);
    assert.equal(
      placeDigest(pb),
      placeDigest(pa),
      "none stood to arms: a raid the same, on or off",
    );
    // (Stood to arms and raided, off: none fights, none falls.)
    const c = copy(w0),
      pc = enterPlace(c, s.ref)!;
    c.runTo(c.submit("place.respond", { town: s.ref, what: "muster", on: true }).t);
    live(c, pc, 11);
    placeRaidNow(c, pc, 3);
    assert.equal(pc.towns!.raids.at(-1)!.fight, undefined);
    live(c, pc, 2);
    assert.ok(!pc.log.some((x) => x.what === HAP.fell));
  } finally {
    placeRaidFightOn(true);
  }
  assert.ok(RAID_HOOKS.fighting, "on again");
  // (The squads' page where none stands to arms: the call to arms.)
  const none = placeSquadsPage(a, pa);
  if (!none.squads.length) assert.ok(none.muster?.order, "the call to arms where none stand to it");
  assert.ok(!/undefined|NaN/.test(words(none)));
});
