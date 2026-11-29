// Town to town (town mode, U15): a town's neighbours are its world's (the other towns of its land, the greatest town of each
// land bordering it, the market towns of the lands its land trades with), each standing to it as the world reckons it (their
// realms at war, rivals, bound; a land held by force or torn from theirs; their lands' trade; their lands' crews at feud),
// none invented; raiders the world sends are seen coming up the road and met, the town's alarm and its people's doings, the
// answers its own orders, the end the world's own tally; a brawl at the market comes only with those of a town it stands
// against; a killing of a feud between two towns' crews is carried as a grudge against the other; the pages say who, what,
// cost and effect, never how. Worked at the day's turn and the hour only; the world entered hashes as never entered; turned
// off, the town is as before U15.
import assert from "node:assert/strict";
import { test } from "node:test";
import { placeAreaQueries } from "../../src/host/placeareas.ts";
import { DAY, HOUR, YEAR, loadWorld, saveWorld, type World } from "../../src/kernel/index.ts";
import {
  AT,
  HAP,
  RIVAL_AT,
  THOUGHT,
  THOUGHTS,
  TOWN_HOOKS,
  WRONG,
  advancePlace,
  enterPlace,
  marketLot,
  placeDigest,
  placeIndexOf,
  type Place,
} from "../../src/host/place.ts";
import {
  ANSWERED,
  feudsRead,
  frayNow,
  neighbourOfLand,
  neighboursOf,
  placeFrayNow,
  placeFrayPage,
  placeNeighbours,
  placeRaidNow,
  placeRaidPage,
  placeTownsOn,
  raidNow,
  townVisits,
} from "../../src/host/placeneighbours.ts";
import { gateArrivals, gateOn } from "../../src/host/placegate.ts";
import { placeAbout, placeFights } from "../../src/host/placefight.ts";
import { placeVisits } from "../../src/host/placevisitors.ts";
import { logSheet, placeNotices, townsRef as townsRefOf } from "../../src/host/placeplan.ts";
import { placeInspect } from "../../src/host/placeinspect.ts";
import {
  RIVALRY,
  diplomacyOf,
  homePlanet,
  marketsOf,
  politiesOf,
  populationContext,
  townsOf,
  warsOf,
} from "../../src/sim/index.ts";
import {
  placeFrayRef,
  placeNeighboursRef,
  placeRaidRef,
  type PlaceInspectFight,
  type PlaceInspectNeighbours,
  type PlaceInspectRaid,
} from "../../src/bridge/index.ts";
import { PLACE_UNIVERSE, noTown, placeWorld, townWhere } from "./worlds.ts";

const copy = (w: World): World =>
  loadWorld(
    JSON.parse(JSON.stringify(saveWorld(w, "r", { universe: PLACE_UNIVERSE.name }))),
    (s) => PLACE_UNIVERSE.build(s),
    "r",
  ).world;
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
const live = (w: World, p: Place, hours: number): void => {
  for (let h = 0; h < hours; h++) {
    w.runTo(w.now + HOUR);
    advancePlace(w, p);
  }
};
const NEVER_HOW = /tick|code|draw|hash|reckoning|cache|stream/i;
const words = (x: unknown): string => JSON.stringify(x);
const thoughtsOf = (p: Place, k: number, kind: number): number[] => {
  const out: number[] = [];
  for (let q = 0; q < THOUGHTS; q++) {
    const v = p.people.thought[k * THOUGHTS + q]!;
    if (v >>> 24 === kind) out.push(((v >>> 16) & 255) - 128);
  }
  return out;
};
/** The held towns of a world with fabric, the most peopled first (at most `most`). */
const heldTowns = (w: World, most = 60) => {
  const ctx = populationContext(w);
  return ctx.settlements
    .all()
    .filter((s) => ctx.settlements.held(s.ref) && townsOf(w).get(s.ref) && s.population >= 100)
    .sort((a, b) => b.population - a.population || (a.ref < b.ref ? -1 : 1))
    .slice(0, most);
};

/** A town as its neighbours are read of it, unentered (its ref and its land: all the reading asks of it). */
const bare = (s: { ref: string; cell: number }): Place =>
  ({ town: s.ref, cell: s.cell }) as unknown as Place;

test("a town's neighbours are its world's, each standing as the world reckons it, none invented", (t) => {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 600, least: 100 }) ?? noTown(t, "of a hundred");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!,
    list = neighboursOf(w, place),
    g = homePlanet(w).generated as unknown as {
      grid: { offsets: Int32Array; neighbours: Int32Array };
    },
    borders = new Set<number>();
  for (let k = g.grid.offsets[s.cell]!; k < g.grid.offsets[s.cell + 1]!; k++)
    borders.add(g.grid.neighbours[k]!);
  const flowsWith = (c: number) =>
    marketsOf(w)
      .flows.filter((f) => (f.from === s.cell && f.to === c) || (f.to === s.cell && f.from === c))
      .reduce((a, f) => a + f.count, 0);
  const realms = politiesOf(w),
    R = realms.of(s.cell);
  t.diagnostic(`${s.name}: ${list.map((n) => `${n.name} (${n.by}, ${n.standing})`).join("; ")}`);
  assert.ok(list.length > 0, "a town has neighbours");
  assert.equal(new Set(list.map((n) => n.ref)).size, list.length, "each once");
  for (const n of list) {
    assert.notEqual(n.ref, s.ref, "not itself");
    // Where it lies is the world's.
    if (n.by === "land") assert.equal(n.cell, s.cell, `${n.name}: of its own land`);
    if (n.by === "border") assert.ok(borders.has(n.cell), `${n.name}: of a bordering land`);
    if (n.by === "road") assert.ok(flowsWith(n.cell) >= 0.5, `${n.name}: its land trades with it`);
    // How it stands is the world's: each thing between them, read again here.
    const Q = realms.of(n.cell),
      kinds = new Set(n.between.map((b) => b.kind));
    assert.equal(n.standing, n.between[0]?.kind ?? "peace", "the gravest first");
    const war = R && Q && R !== Q ? warsOf(w).between(R.ref, Q.ref) : undefined;
    assert.equal(kinds.has("war"), !!war, `${n.name}: at war only where their realms are`);
    const rel = R && Q && R !== Q ? diplomacyOf(w).get(R.ref, Q.ref) : undefined;
    assert.equal(
      kinds.has("rivals"),
      !!rel && rel.opinion < RIVALRY,
      `${n.name}: rivals only where their realms are`,
    );
    assert.equal(kinds.has("realm"), !!R && R === Q, `${n.name}: of one realm`);
    assert.equal(
      kinds.has("trade"),
      flowsWith(n.cell) >= 0.5,
      `${n.name}: trading as their lands do`,
    );
    if (kinds.has("feud")) {
      assert.ok(R && R === Q, "a feud of crews is within one realm's underworld");
      for (const b of n.between.filter((x) => x.kind === "feud"))
        assert.ok(/^(mob|gfed):/.test(b.ref ?? ""), "a feud's page is its group's or federation's");
    }
    // Its realms' regard as held, as the world's: at war the worst, else their opinion, a feud as low as rivals.
    if (war) assert.equal(n.base, -100);
    else if (rel && !kinds.has("feud")) assert.equal(n.base, Math.round(100 * rel.opinion));
  }
  // Its page: each a row; opened on one, what stands between them; never how.
  const page = placeInspect(w, s.ref, placeNeighboursRef(s.ref)) as PlaceInspectNeighbours;
  assert.equal(page.kind, "neighbours");
  assert.equal(page.neighbours.length, list.length);
  assert.ok(page.unknown.length >= 2, "what the world does not tell, said");
  assert.ok(!/undefined|NaN/.test(words(page)), words(page));
  assert.ok(
    ![page.words, ...page.neighbours.flatMap((n) => [n.regard, n.where])].some((x) =>
      NEVER_HOW.test(x),
    ),
  );
  const one = placeNeighbours(w, place, placeNeighboursRef(s.ref, list[0]!.ref));
  // (Under the ref asked: the inspector keeps only the page of the ref it asked for.)
  assert.equal(one.ref, placeNeighboursRef(s.ref, list[0]!.ref), "its page under the ref asked");
  assert.equal(one.opened?.ref, list[0]!.ref, "opened on one");
  assert.ok(one.opened!.between.length >= 1 && one.opened!.regard.length > 10);
  // Across the world's towns: what stands between them is said only where the world reckons it.
  const tally = new Map<string, number>();
  for (const x of heldTowns(w0, 30))
    for (const n of neighboursOf(w0, bare(x)))
      tally.set(n.standing, (tally.get(n.standing) ?? 0) + 1);
  t.diagnostic(
    `standings across thirty towns: ${[...tally].map(([k, v]) => `${k} ${v}`).join(", ")}`,
  );
});

test("raiders the world sends are seen coming and met: the alarm, what each did, the answers, the world's own tally", (t) => {
  const w0 = placeWorld(150),
    year = Math.floor(w0.now / YEAR);
  // (Of the world's towns, one whose gate has raiders this year: those risen in its land against the realm that holds it.)
  const s = heldTowns(w0, 400).find((x) =>
    gateArrivals(w0, x.ref, x.cell, year).some((a) => a.kind === "raiders"),
  );
  if (!s) {
    t.skip(
      `no town of this world has raiders at its gate in year ${year}: no land of it is risen against its holder`,
    );
    return;
  }
  const w = copy(w0),
    place = enterPlace(w, s.ref)!,
    raid = gateArrivals(w, s.ref, s.cell, year).find((a) => a.kind === "raiders")!,
    at = raid.day * DAY + raid.hour * HOUR;
  t.diagnostic(`${s.name}: ${raid.count} raiders from ${raid.from}, day ${raid.day % 365}`);
  // (Its gate shut and the town under arms by order, as it comes.)
  w.runTo(w.submit("place.gate", { town: s.ref, shut: true }).t);
  w.runTo(w.submit("place.respond", { town: s.ref, what: "muster", on: true }).t);
  live(w, place, Math.ceil((at - place.t) / HOUR));
  // Seen coming up the road as they come, drawn at the town's edge.
  assert.ok(
    placeVisits(w, place).some((v) => v.kind === "raiders" && v.turned && v.until > place.t),
    "on the road",
  );
  // (U16's areas loaded, U17: while they are at the gate the 🏠 key keeps the young indoors while they are, and reads so.)
  const at0 = raidMet(w, place, at);
  assert.ok(at0, "met at its hour");
  const page0 = placeInspect(w, s.ref, placeRaidRef(s.ref, at0!.party)) as PlaceInspectRaid;
  assert.equal(page0.state, "at");
  const indoors = page0.answers.find((a) => a.key === "indoors")!;
  assert.deepEqual(indoors.order, {
    type: "place.keep",
    args: { who: "young", area: -1, while: "raid" },
  });
  assert.equal(indoors.why, null);
  assert.equal(indoors.on, false, "none are kept before it is pressed");
  assert.deepEqual(
    placeAreaQueries()["place.keep"]!(w, { ref: s.ref, ...indoors.order!.args }),
    { ok: true },
    "the key's order is one the town takes",
  );
  const kept = placeInspect(w, s.ref, placeRaidRef(s.ref, at0!.party)) as PlaceInspectRaid;
  assert.equal(
    kept.answers.find((a) => a.key === "indoors")!.on,
    true,
    "kept indoors, the key reads so",
  );
  live(w, place, 2);
  const r = place.towns?.raids.find((x) => x.t >= at - HOUR);
  assert.ok(r, "met at its hour");
  assert.ok(r!.answers & ANSWERED.gate && r!.answers & ANSWERED.arms, "its answers as they stood");
  assert.ok(
    place.log.some((x) => x.what === HAP.raid && x.t === r!.t && x.b === raid.count),
    "told",
  );
  // Those who saw them did by their nature; all afraid.
  for (let q = 0; q + 7 < r!.seen.length; q += 8) {
    const k = placeIndexOf(place, r!.seen[q]!);
    if (k >= 0)
      assert.ok(
        thoughtsOf(place, k, THOUGHT.raided).some((v) => v < 0),
        "afraid",
      );
  }
  // Its page: the alarm, the answers its own orders, the world's tally.
  const page = placeInspect(w, s.ref, placeRaidRef(s.ref, r!.party)) as PlaceInspectRaid;
  assert.equal(page.kind, "raid");
  assert.equal(page.state, "over");
  assert.deepEqual(
    page.answers.map((a) => a.key),
    ["gate", "arms", "walls", "indoors"],
  );
  assert.ok(page.answers.find((a) => a.key === "gate")!.on);
  // (Gone: the young let go of, and nothing to keep them indoors from.)
  const over = page.answers.find((a) => a.key === "indoors")!;
  assert.equal(over.on, false, "let go once it is over");
  assert.equal(over.order, null);
  assert.ok(over.why);
  const ev = w.events.get(raid.ref as never)?.data as { dead?: [number, number] } | undefined;
  if (ev?.dead)
    assert.ok(
      page.cost.some((c) => c.startsWith(`${ev.dead![1]} of those who rose fell`)),
      "the world's own count",
    );
  assert.ok(![...page.alarm, ...page.went, ...page.cost].some((c) => NEVER_HOW.test(c)));
  assert.ok(!/undefined|NaN/.test(words(page)));
  // Its line in the Log opens its page.
  const row = logSheet(w, place).rows.find((x) => x.what === HAP.raid);
  if (row) assert.equal(row.ref, placeRaidRef(s.ref, r!.party));
});

test("raiders brought to the gate: those about do by their nature, the alarm drawn by the gate, its page said", (t) => {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 600, least: 150 }) ?? noTown(t, "of a hundred and fifty");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!;
  live(w, place, 11);
  assert.ok(placeRaidNow(w, place), "brought");
  const r = place.towns!.raids.at(-1)!,
    does = new Set<number>();
  for (let q = 0; q + 7 < r.seen.length; q += 8) does.add(r.seen[q + 1]!);
  t.diagnostic(`${r.seen.length / 8} saw them; doings ${[...does].join(",")}`);
  assert.ok(r.seen.length >= 8, "some saw them come");
  const drawn = placeFights(w, place).find((f) => f.raid);
  assert.ok(drawn, "drawn by the gate");
  assert.equal(drawn!.raid!.visit, r.party);
  assert.ok(
    townVisits(w, place).some((v) => v.id === r.party && v.kind === "raiders"),
    "on the road",
  );
  const page = placeRaidPage(w, place, placeRaidRef(s.ref, r.party))!;
  assert.ok(page.seen.length >= 1 && page.alarm.length >= 2);
  assert.ok(!/undefined|NaN/.test(words(page)));
});

test("a brawl at the market comes only with those of a town it stands against; its page, its case, the regard deepened", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, (p) => marketLot(p) !== null, { near: 600, least: 150 }) ??
      noTown(t, "with a market");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!,
    list = neighboursOf(w, place),
    lot = marketLot(place)!,
    p = place.people;
  // (Its grown about brought to the market, and every one of them hating the folk of the town come: only its standing can bar it.)
  const bring = () => {
    for (let i = 0; i < p.n; i++)
      if (placeAbout(place, i)) {
        p.at[i] = p.to[i] = lot;
        p.eta[i] = p.trip[i] = 0;
      }
  };
  const caravan = (cell: number) => ({
    day: Math.floor(place.t / DAY),
    hour: 12,
    kind: "caravan" as const,
    count: 4,
    from: "x",
    why: "bringing goods",
    ref: null,
    land: cell,
  });
  live(w, place, 12);
  const calm = list.find(
    (n) => !["war", "feud", "rivals"].includes(n.standing) && n.cell !== s.cell,
  );
  if (calm) {
    bring();
    const k = neighbourOfLand(w, place, calm.cell);
    assert.ok(k, "the town of the caravan's land");
    place.towns ??= {
      names: [],
      called: [],
      deep: [],
      grudge: [],
      due: [],
      raids: [],
      frays: [],
      read: -1,
    };
    for (let d = 0; d < 5; d++) {
      assert.equal(
        frayNow(w, place, caravan(calm.cell), `x${d}`),
        null,
        `none with ${calm.name}, ${calm.standing}`,
      );
      live(w, place, 24);
      bring();
    }
  } else t.diagnostic("no neighbour it stands calmly with");
  const against = list.find((n) => ["war", "feud", "rivals"].includes(n.standing));
  if (against) {
    bring();
    const f = frayNow(w, place, caravan(against.cell), "y0");
    t.diagnostic(
      `with ${against.name} (${against.standing}): ${f ? `${f.pairs.length} pairs` : "none came to blows"}`,
    );
    for (const q of f?.pairs ?? []) {
      const i = placeIndexOf(place, q.a);
      if (i < 0) continue;
      assert.ok(q.b < 0, "the other one come");
    }
  } else
    t.diagnostic(
      "no neighbour it stands against in this world's reckoning: the forced brawl alone",
    );
  // Forced (the look tools'): pairs at blows at the market, each with those who saw it, told, judged as such, its page.
  // (An hour on, so its lines are its own.)
  live(w, place, 1);
  const was = place.towns?.frays.length ?? 0;
  assert.ok(placeFrayNow(w, place), "brought");
  const fr = place.towns!.frays.at(-1)!;
  assert.equal(place.towns!.frays.length, was + 1, "kept");
  assert.equal(fr.lot, lot, "at the market");
  assert.ok(fr.pairs.length >= 1 && fr.pairs.every((q) => q.b < 0 && q.lot === lot));
  assert.ok(place.towns!.deep[fr.town]! < 0, "the town's regard of their folk deepened");
  const lines = place.log.filter((x) => x.what === HAP.fray && x.t === fr.t);
  assert.equal(lines.length, fr.pairs.length, "a line each");
  for (const q of fr.pairs)
    if (q.verdict >= 0) {
      const j = place.log.find((x) => x.what === HAP.judged && x.id === q.a && x.t === fr.t)!;
      assert.equal(j.b >> 4, WRONG.fray, "judged as blows at the market");
    }
  const page = placeFrayPage(w, place, placeFrayRef(s.ref, fr.t)) as PlaceInspectFight;
  assert.equal(page.kind, "fight");
  assert.equal(page.lot, lot);
  assert.ok(page.two.length === fr.pairs.length * 2, "each pair: one of the town, one come");
  assert.ok(page.went.length >= 2 && page.cost.length >= 3);
  assert.ok(!/undefined|NaN/.test(words(page)), words(page));
  assert.ok(![...page.went, ...page.cost, page.court.words].some((c) => NEVER_HOW.test(c)));
  // Drawn: each pair a fight, the one come among those at the gate.
  const drawn = placeFights(w, place).filter((x) => x.visitor?.visit === fr.party);
  assert.equal(drawn.length, fr.pairs.length, "each pair drawn");
  const visits = placeVisits(w, place);
  for (const d of drawn)
    assert.ok(
      visits.some((v) => v.id === d.visitor!.visit),
      "the one come drawn",
    );
  const row = logSheet(w, place).rows.find((x) => x.what === HAP.fray);
  if (row) assert.ok(row.ref?.startsWith("plcmb:"), "the Log's line opens it");
  // Kept in its save.
  const again = copy(w);
  assert.equal(placeDigest(enterPlace(again, s.ref)!), placeDigest(place));
});

test("two brawls at the market begun in one hour each open their own page, from the street, the Log and the alert", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, (p) => marketLot(p) !== null, { near: 600, least: 150 }) ??
      noTown(t, "with a market");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!;
  live(w, place, 12);
  assert.ok(placeFrayNow(w, place), "the first brought");
  if (!placeFrayNow(w, place)) {
    t.skip("no second two of the grown free to come to the market this hour");
    return;
  }
  const two = place.towns!.frays.filter((q) => q.t === place.t);
  assert.equal(two.length, 2, "two begun in one hour");
  assert.notEqual(two[0]!.party, two[1]!.party, "each its own party");
  // (None at blows in both.)
  const firstOnes = new Set(two[0]!.pairs.map((q) => q.a));
  assert.ok(
    two[1]!.pairs.every((q) => !firstOnes.has(q.a)),
    "one is in one brawl an hour",
  );
  const pageOf = (ref: string) => placeFrayPage(w, place, ref) as PlaceInspectFight;
  for (const f of two) {
    const ref = placeFrayRef(s.ref, f.t, 0, f.party),
      page = pageOf(ref);
    assert.equal(page.ref, ref, "its own page");
    assert.deepEqual(
      new Set(page.two.filter((x) => x.id > 0).map((x) => x.id)),
      new Set(f.pairs.map((q) => q.a)),
      "those of the town in it, and none of the other's",
    );
    // From the street: each pair drawn opens its own brawl.
    for (const d of placeFights(w, place).filter((x) => x.visitor?.visit === f.party))
      assert.equal(pageOf(d.ref).ref.split("|")[1], f.party, "a pair drawn opens its brawl");
    // From the Log: each line opens its own.
    for (const x of place.log.filter(
      (q) => q.what === HAP.fray && q.t === f.t && firstOnes.has(q.id) === (f === two[0]),
    ))
      assert.equal(townsRefOf(place, x)?.split("|")[1], f.party, "its Log line opens it");
    // From the alert.
    const n = placeNotices(w, place).find((q) => q.key === `fray${f.t}.${f.party}`);
    assert.equal(n?.ref, placeFrayRef(s.ref, f.t, 0, f.party), "its alert opens it");
  }
  // A ref written before the party was named opens the first begun then.
  const old = `plcmb:${s.ref}:${two[0]!.t}:0`,
    was = pageOf(old);
  assert.equal(was.ref, old, "its page under the ref asked (the inspector keeps no other)");
  assert.deepEqual(
    new Set(was.two.filter((x) => x.id > 0).map((x) => x.id)),
    new Set(two[0]!.pairs.map((q) => q.a)),
    "the first begun then",
  );
});

test("a killing of a feud between two towns' crews is carried against the other town by the kin of the one killed", (t) => {
  const w0 = placeWorld(150);
  let found: { s: ReturnType<typeof heldTowns>[number]; ref: string } | null = null;
  for (const x of heldTowns(w0, 120)) {
    const n = neighboursOf(w0, bare(x)).find((q) => q.standing === "feud");
    if (n) {
      found = { s: x, ref: n.between.find((b) => b.kind === "feud")!.ref! };
      break;
    }
  }
  if (!found) {
    t.skip("no town of this world has a neighbour whose crews or gangs are at feud with its own");
    return;
  }
  const w = copy(w0),
    place = enterPlace(w, found.s.ref)!,
    p = place.people,
    // (One of the town with kin, killed by the crew at feud: their kin carry it.)
    victim = [...Array(p.n).keys()].find((i) => p.mate[i] && placeIndexOf(place, p.mate[i]!) >= 0)!,
    mate = placeIndexOf(place, p.mate[victim]!),
    id = p.id[victim]!;
  place.kills = {
    year: Math.floor(place.t / YEAR),
    left: [],
    due: [],
    spare: 0,
    seen: [
      {
        t: place.t,
        a: 0,
        b: id,
        lot: AT.square,
        len: 30,
        end: 4,
        down: id,
        stopped: 30,
        seen: [],
        verdict: -1,
        year: Math.floor(place.t / YEAR),
        j: 0,
        how: 4,
        known: false,
        taken: 0,
        group: `the crew|${found.ref}`,
        near: 0,
        heard: 0,
      },
    ],
  };
  feudsRead(w, place);
  const k = place.towns!.names.findIndex((r) =>
    neighboursOf(w, place).some((n) => n.ref === r && n.standing === "feud"),
  );
  assert.ok(k >= 0 && place.towns!.deep[k]! < 0, "the town's regard of the other's folk deepened");
  const g = place.towns!.grudge;
  let grudge = 0;
  for (let q = 0; q + 2 < g.length; q += 3)
    if (g[q] === p.id[mate] && g[q + 1] === k) grudge = g[q + 2]!;
  assert.ok(grudge < RIVAL_AT, `their kin's grudge against that town (${grudge})`);
});

test("worked at the day's turn and the hour only; the world entered hashes as never entered; turned off, as before", (t) => {
  const w0 = placeWorld(150),
    s = townWhere(w0, () => true, { near: 600, least: 150 }) ?? noTown(t, "of a hundred and fifty");
  if (!s) return;
  const quiet = copy(w0),
    w = copy(w0),
    place = enterPlace(w, s.ref)!;
  const day = TOWN_HOOKS.day!,
    due = TOWN_HOOKS.due!;
  let days = 0,
    reads = 0,
    idle = 0;
  TOWN_HOOKS.day = (wd, pl) => {
    days++;
    day(wd, pl);
  };
  TOWN_HOOKS.due = (wd, pl) => {
    reads++;
    if (!pl.towns?.due.length) idle++;
    due(wd, pl);
  };
  try {
    live(w, place, 10 * 24);
  } finally {
    TOWN_HOOKS.day = day;
    TOWN_HOOKS.due = due;
  }
  t.diagnostic(`${days} day turns, ${reads} readings`);
  assert.ok(days >= 9 && days <= 11, "once a day");
  assert.equal(idle, 0, "the waiting read only while any waits");
  // (And a raid brought, then lived on: still the world never entered.)
  placeRaidNow(w, place);
  live(w, place, 6);
  quiet.runTo(w.now);
  assert.equal(JSON.stringify(w.domainHashes()), JSON.stringify(quiet.domainHashes()));
  // Turned off: nothing of town to town is lived, and the place is as one before U15.
  const a = copy(w0),
    b = copy(w0),
    pa = enterPlace(a, s.ref)!;
  placeTownsOn(false);
  try {
    const pb = enterPlace(b, s.ref)!;
    assert.equal(placeRaidNow(b, pb), false, "none brought");
    live(b, pb, 3 * 24);
    assert.equal(pb.towns, undefined, "nothing kept");
    assert.ok(!pb.log.some((x) => x.what === HAP.raid || x.what === HAP.fray));
    assert.equal(TOWN_HOOKS.day, null);
  } finally {
    placeTownsOn(true);
  }
  live(a, pa, 1);
  assert.ok(TOWN_HOOKS.day, "on again");
  // (Its day's parties at the gate are read as before: those to come, the same.)
  assert.deepEqual(
    gateOn(a, s.ref, s.cell, Math.floor(pa.t / DAY)).map((x) => x.kind),
    gateOn(b, s.ref, s.cell, Math.floor(pa.t / DAY)).map((x) => x.kind),
  );
});
