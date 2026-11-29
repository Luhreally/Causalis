// Fights seen on the street (town mode, U13): blows decided at the day's turn are put off to that day's hour the two are
// together, and fought there; those near enough to see it are chosen from the town's people by where they are, and each
// does by their own nature and ties (the timid with no tie run, the less bold step back, the rest watch, kin and the bold
// step in to part them, the dutiful run for the watch where one is kept); each who saw it remembers it, and thinks the
// worse of one or both; the case before the town's justice names how many saw it; the page says who, what, where, how it
// ended and what it cost. The reaction is worked only at a fight, never in a tick; the world's hash is the world never
// entered; and with fights not seen, blows are told at the day's turn as before U13.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, HOUR, loadWorld, saveWorld, type World } from "../../src/kernel/index.ts";
import {
  ACT,
  AT,
  FIGHT_HOOKS,
  HAP,
  PLACE_FIGHT_WAYS,
  THOUGHT,
  THOUGHTS,
  TIES,
  advancePlace,
  enterPlace,
  placeDigest,
  placeIndexOf,
  placeTemper,
  type Place,
} from "../../src/host/place.ts";
import {
  FIGHT_END,
  fight,
  placeFightPage,
  placeFightQueries,
  placeFights,
  placeFightsOf,
  placeFightsSeen,
} from "../../src/host/placefight.ts";
import { logSheet, placePlan } from "../../src/host/placeplan.ts";
import { placeChronicle } from "../../src/host/placestory.ts";
import { inspectPerson, placeInspect } from "../../src/host/placeinspect.ts";
import {
  PLACE_ACT,
  placeFightRef,
  type PlaceFight,
  type PlaceFrame,
  type PlaceInspectFight,
  type VillagePlan,
} from "../../src/bridge/index.ts";
import { ACTIVITY, type Moment, type Presence } from "../../src/view/index.ts";
import { PlaceBodies } from "../../src/view/placefolk.ts";
import { PlaceFightScene } from "../../src/view/placefight.ts";
import { OCC } from "../../src/rules/index.ts";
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
const W = PLACE_FIGHT_WAYS;
/** Those of a place grown, none of whose ties or kin take in any of `not`. */
const strangers = (w: World, p: Place, not: number[]): number[] => {
  const out: number[] = [];
  for (let k = 0; k < p.people.n; k++)
    if (
      !not.includes(k) &&
      W.grown(w, p, k) &&
      (w.now / DAY - p.people.born[k]!) / 365 >= 18 &&
      not.every((x) => !W.kin(p, k, x))
    )
      out.push(k);
  return out;
};
/** One's ties let go of (what they think of anyone, nothing). */
const untie = (p: Place, k: number): void => {
  p.people.tie.fill(0, k * TIES, (k + 1) * TIES);
  p.people.regard.fill(0, k * TIES, (k + 1) * TIES);
};
const sawOf = (p: Place, k: number): number[] => {
  const out: number[] = [];
  for (let q = 0; q < THOUGHTS; q++) {
    const v = p.people.thought[k * THOUGHTS + q]!;
    if (v >>> 24 === THOUGHT.saw) out.push(((v >>> 16) & 255) - 128);
  }
  return out;
};

test("a fight's onlookers chosen from those near, each by their nature and ties; remembered; the case and the page", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, () => true, { near: 600, least: 250 }) ?? noTown(t, "of two hundred and fifty");
  if (!s) return;
  const w = copy(w0),
    place = enterPlace(w, s.ref)!,
    p = place.people;
  // Two grown fighters of one home, and, about them, onlookers picked by their nature: kin of the first bold enough to
  // step in, a stranger bold past stepping in, a timid stranger, a shocked one, a watcher. Everyone else asleep.
  const grown: number[] = [];
  for (let k = 0; k < p.n; k++)
    if (W.grown(w, place, k) && (w.now / DAY - p.born[k]!) / 365 >= 18) grown.push(k);
  const a = grown.find((k) => grown.some((j) => j !== k && p.house[j] === p.house[k])),
    b = a === undefined ? undefined : grown.find((k) => k !== a && p.house[k] === p.house[a]);
  // (A people that lives each alone, a household of one each, as alien:first light's do (613 people, 613 households),
  // has no two of one home to set at each other: kin parting them cannot be read there.)
  if (a === undefined || b === undefined) {
    t.skip("no household of two grown: its people live each alone");
    return;
  }
  const lot = place.houses.home[p.house[a]!]!;
  const pick = (want: (bold: number, bidden: number) => boolean, not: number[]) =>
    strangers(w, place, [a, b, ...not]).find((k) => {
      const T = placeTemper(place, k);
      // (None standing to arms, and none dutiful enough to run for the watch: each does only as their boldness has it.)
      return (
        want(T.bold, T.bidden) && T.bidden < 0.5 && !W.armed(place, k) && p.house[k] !== p.house[a]
      );
    });
  const bold = pick((x) => x >= 0.8, []),
    timid = pick((x) => x < 0.3, [bold ?? -1]),
    shocked = pick((x) => x >= 0.3 && x < 0.5, [bold ?? -1, timid ?? -1]),
    watcher = pick((x) => x >= 0.5 && x < 0.8, [bold ?? -1, timid ?? -1, shocked ?? -1]),
    kin = grown.find(
      (k) =>
        k !== a &&
        k !== b &&
        W.kin(place, k, a) &&
        placeTemper(place, k).bold >= 0.4 &&
        !W.armed(place, k),
    );
  t.diagnostic(
    `fighters ${a}, ${b} at lot ${lot}; bold ${bold}, timid ${timid}, shocked ${shocked}, watcher ${watcher}, kin ${kin}`,
  );
  const on = [bold, timid, shocked, watcher].filter((k): k is number => k !== undefined);
  for (let k = 0; k < p.n; k++) {
    p.act[k] = ACT.sleep;
    p.eta[k] = 0;
  }
  for (const k of [a, b, ...on, ...(kin !== undefined ? [kin] : [])]) {
    p.act[k] = ACT.idle;
    p.at[k] = p.to[k] = lot;
    p.eta[k] = p.trip[k] = 0;
  }
  for (const k of [a, b, ...on]) untie(place, k);
  const before = kin !== undefined ? W.opinion(place, kin, b) : 0,
    log = place.log.length;
  // (Worked once, here: the place's tick never asked.)
  const f = fight(w, place, a, b);
  const seen = new Map<number, string>();
  const DOES = ["flee", "back", "watch", "part", "run", "guard"];
  for (let k = 0; k + 7 < f.seen.length; k += 8)
    seen.set(placeIndexOf(place, f.seen[k]!), DOES[f.seen[k + 1]!]!);
  // Only those about, at hand: the sleeping town saw nothing.
  assert.equal(seen.size, on.length + (kin !== undefined ? 1 : 0), JSON.stringify([...seen]));
  for (const k of seen.keys()) assert.notEqual(p.act[k], ACT.sleep);
  if (bold !== undefined) assert.equal(seen.get(bold), "part", "the boldest steps in");
  if (timid !== undefined)
    assert.equal(seen.get(timid), "flee", "the timid, no tie to either, runs");
  if (shocked !== undefined) assert.equal(seen.get(shocked), "back", "the less bold steps back");
  if (watcher !== undefined) assert.equal(seen.get(watcher), "watch", "the rest stand to watch");
  if (kin !== undefined && (bold === undefined || placeTemper(place, kin).bold >= 0.4))
    assert.ok(
      seen.get(kin) === "part" || seen.get(kin) === "back" || seen.get(kin) === "watch",
      `kin ${seen.get(kin)}`,
    );
  // How it ended: one stepped in, so parted (no one knocked down) where they came in time; told in the log so.
  const brawl = place.log.slice(log).find((x) => x.what === HAP.brawl)!;
  assert.ok(brawl, "told in the log");
  assert.equal(brawl.id, p.id[a]);
  assert.equal(brawl.a, p.id[b]);
  if (f.end === FIGHT_END.parted) {
    assert.equal(brawl.b, 2);
    assert.equal(f.down, 0);
  }
  assert.ok(brawl.b >= 1 && brawl.b <= 5, `ended ${brawl.b}`);
  // Remembered: each who saw it, by nature and tie; the two as blows always were.
  for (const k of seen.keys()) assert.equal(sawOf(place, k).length, 1, `${k} remembers it`);
  if (timid !== undefined) assert.ok(sawOf(place, timid)[0]! < 0, "fear");
  if (kin !== undefined) {
    assert.ok(sawOf(place, kin)[0]! < 0, "afraid for their own");
    if (!W.kin(place, kin, b))
      assert.ok(W.opinion(place, kin, b) < before, "the worse of the other");
  }
  // The case, and the page: who saw it and what each did, what it cost.
  const ref = placeFightRef(place.town, f.t, f.a, f.b),
    page = placeInspect(w, s.ref, ref) as PlaceInspectFight;
  assert.equal(page.kind, "fight");
  assert.equal(page.ref, ref);
  assert.equal(page.two.length, 2);
  assert.equal(page.seen.length, seen.size);
  assert.ok(page.kept && page.lot === lot);
  for (const x of page.seen) assert.ok(x.name && x.does && /mood/.test(x.felt), JSON.stringify(x));
  assert.ok(page.went.length >= 2 && page.cost.length >= 2, JSON.stringify(page));
  if (f.verdict >= 0) assert.match(page.court.words, new RegExp(`before ${seen.size} who saw it`));
  assert.ok(!/undefined|NaN/.test(JSON.stringify(page)), JSON.stringify(page));
  assert.ok(
    page.cost.every((c) => !/tick|code|draw|hash/i.test(c)),
    "never how",
  );
  // The person's page names it; the log's line opens it and goes to where they fought; the view is told it.
  assert.ok(inspectPerson(w, place, p.id[a]!)!.fights?.some((x) => x.ref === ref));
  if (watcher !== undefined)
    assert.ok(placeFightsOf(w, place, p.id[watcher]!).some((x) => x.ref === ref));
  const row = logSheet(w, place).rows.find((r) => r.what === HAP.brawl && r.t === f.t)!;
  assert.equal(row.ref, ref);
  assert.ok(row.go.some((g) => g.lot === lot));
  const told = placeFightQueries()["place.fights"]!(w, { ref: s.ref }) as ReturnType<
    typeof placeFights
  >;
  assert.ok(told.some((x) => x.ref === ref && x.lot === lot && x.seen.length === seen.size));
  // Drawn by the town's view whoever else is (its plan draws only a share of a great town): the two and those who saw it
  // are in a plan of 24 people of four homes, after those it draws first, who keep their places.
  const homes = [...new Set(place.houses.home)]
      .slice(0, 4)
      .map((lot) => ({ x: lot, z: 0, yaw: 0, household: null, lot })),
    small = placePlan(
      w,
      { ref: s.ref, name: s.name, homes, people: [] } as unknown as VillagePlan,
      place,
      24,
    ),
    held = small.placed!;
  for (const id of [f.a, f.b, ...[...seen.keys()].map((k) => p.id[k]!)])
    assert.ok(held.includes(id), `${id} drawn`);
  assert.equal(new Set(held).size, held.length, "none drawn twice");
  for (const q of small.people) assert.ok(q.home >= 0 && q.home < homes.length);
  // Out of sight: the other of the two struck, where they met nowhere, and none saw it.
  const unseen = fight(w, place, b, a, true);
  assert.equal(unseen.lot, AT.none);
  assert.equal(unseen.seen.length, 0);
  assert.equal(place.log.at(-1)!.what === HAP.brawl || place.log.at(-1)!.what === HAP.judged, true);
  assert.equal(
    (
      placeFightPage(
        w,
        place,
        placeFightRef(place.town, unseen.t, unseen.a, unseen.b),
      ) as PlaceInspectFight
    ).name,
    "Blows out of sight",
  );
});

test("on a real town: blows put off to the hour the two meet, worked only then; out of the hash; turned off, as before", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, () => true, { near: 600, least: 250 }) ?? noTown(t, "of two hundred and fifty");
  if (!s) return;
  const quiet = copy(w0),
    w = copy(w0),
    place = enterPlace(w, s.ref)!,
    p = place.people;
  // (Hot tempers set at each other, so that blows come within the days lived: each in one pair only, as a second pair
  // would write over the first's tie; of one home first, where two meet most days, and of one work after, where among
  // hundreds two seldom do.)
  let set = 0;
  const hot = (k: number) => placeTemper(place, k).bold >= 0.65 && W.grown(w, place, k),
    paired = new Set<number>();
  for (const home of [true, false])
    for (let i = 0; i < p.n && set < 12; i++) {
      if (paired.has(i) || !hot(i)) continue;
      for (let j = i + 1; j < p.n; j++)
        if (
          !paired.has(j) &&
          hot(j) &&
          (home ? p.house[j] === p.house[i] : p.work[i] !== 0 && p.work[j] === p.work[i])
        ) {
          p.tie[i * TIES] = p.id[j]!;
          p.regard[i * TIES] = -90;
          p.tie[j * TIES] = p.id[i]!;
          p.regard[j * TIES] = -90;
          paired.add(i).add(j);
          set++;
          break;
        }
    }
  t.diagnostic(`${set} hot pairs set at each other`);
  // (The hooks counted: blows taken at the day's turn, and the waiting fights read only while any waits.)
  const blows = FIGHT_HOOKS.blows!,
    due = FIGHT_HOOKS.due!;
  let took = 0,
    read = 0,
    idle = 0;
  FIGHT_HOOKS.blows = (wd, pl, i, j) => {
    took++;
    return blows(wd, pl, i, j);
  };
  FIGHT_HOOKS.due = (wd, pl) => {
    read++;
    if (!pl.fights?.due.length) idle++;
    due(wd, pl);
  };
  try {
    live(w, place, 16 * 24);
  } finally {
    FIGHT_HOOKS.blows = blows;
    FIGHT_HOOKS.due = due;
  }
  const fought = place.fights?.seen ?? [],
    lines = place.log.filter((x) => x.what === HAP.brawl);
  t.diagnostic(
    `${fought.length} fought (${fought.filter((x) => x.lot === AT.none).length} unseen), ${took} put off, ${read} readings, ${lines.length} lines; seen by ${fought.map((x) => x.seen.length / 8).join(",")}`,
  );
  assert.ok(took > 0, "blows came in the days lived");
  assert.equal(idle, 0, "the waiting fights read only while any waits");
  assert.ok(read <= 16 * 144, "at most once a tick");
  // Each put off fought once, as a line of the log (none still waiting past its evening).
  assert.ok(fought.length + (place.fights?.due.length ?? 0) / 3 >= Math.min(took, 30) - 1);
  for (const x of fought) {
    const hour = (x.t % DAY) / HOUR;
    assert.ok(hour >= 9 && (hour < 22 || x.lot === AT.none), `fought at ${hour}`);
    assert.ok(
      lines.some((l) => l.t === x.t && l.id === x.a),
      "told in the log",
    );
    assert.ok(x.seen.length / 8 <= 12, "a dozen at most");
    for (let k = 0; k + 7 < x.seen.length; k += 8) {
      const i = placeIndexOf(place, x.seen[k]!),
        does = x.seen[k + 1]!;
      if (i < 0) continue;
      const T = placeTemper(place, i),
        child = !W.grown(w, place, i) || (x.t / DAY - p.born[i]!) / 365 < 15;
      // (Their nature as it decided: the timid run or step back, never step in; those who step in, bold enough. A child
      // runs, steps back or gawks, whatever their nature.)
      if (does === 0) assert.ok(T.bold < 0.3 || child, "a flight's nature");
      if (does === 3) assert.ok(T.bold >= 0.4 && !child, "a parting's nature");
      if (does === 1) assert.ok(T.bold < 0.5 || child, "a step back's nature");
    }
  }
  // Out of the world's hash: the world entered, its fights seen, is the world never entered.
  quiet.runTo(w.now);
  assert.equal(JSON.stringify(w.domainHashes()), JSON.stringify(quiet.domainHashes()));
  // Kept in its save: loaded, the same place, and run on the same.
  const again = copy(w),
    there = enterPlace(again, s.ref)!;
  assert.equal(placeDigest(there), placeDigest(place));
  // The chronicle's beat of a fight opens its page.
  const x = fought.find((q) => q.lot !== AT.none);
  if (x) {
    const day = Math.floor(x.t / DAY),
      beats = placeChronicle(w, place, day).beats.filter((b) => b.icon === "👊");
    for (const b of beats) assert.match(b.ref ?? "", /^plcbr:/);
  }
});

test("fights not seen: blows told and judged at the day's turn, as before U13", (t) => {
  const w0 = placeWorld(150),
    s =
      townWhere(w0, () => true, { near: 600, least: 250 }) ?? noTown(t, "of two hundred and fifty");
  if (!s) return;
  placeFightsSeen(false);
  try {
    const w = copy(w0),
      place = enterPlace(w, s.ref)!,
      p = place.people;
    for (let i = 0, set = 0; i < p.n && set < 6; i++) {
      if (placeTemper(place, i).bold < 0.65) continue;
      for (let j = i + 1; j < p.n; j++)
        if (placeTemper(place, j).bold >= 0.65 && p.house[j] === p.house[i]) {
          p.tie[i * TIES] = p.id[j]!;
          p.regard[i * TIES] = -90;
          p.tie[j * TIES] = p.id[i]!;
          p.regard[j * TIES] = -90;
          set++;
          break;
        }
    }
    live(w, place, 8 * 24);
    assert.equal(place.fights, undefined, "none kept");
    for (const x of place.log.filter((y) => y.what === HAP.brawl)) {
      assert.equal(x.b, 0, "told as before");
      assert.equal(x.t % DAY, 0, "at the day's turn");
    }
  } finally {
    placeFightsSeen(true);
  }
});

test("a fight drawn where it is fought: the two close and trade blows, those who saw it each about it as they did, gone again after; nothing done with none on", (ctx) => {
  const N = 30,
    FPS = 60,
    plan: VillagePlan = {
      ref: "town:0:5",
      name: "Walkham",
      population: 90,
      market: false,
      hand: false,
      districts: null,
      biome: 8,
      seed: 4,
      homes: Array.from({ length: 12 }, (_, k) => {
        const a = k * 2.399963,
          r = 16 + 8.5 * Math.sqrt(k);
        return { x: r * Math.cos(a), z: r * Math.sin(a), yaw: a, household: null };
      }),
      fields: [],
      pasture: { x: -300, z: 0, r: 90 },
      wild: 400,
      water: null,
      house: { walls: "wattle", roof: "thatch", form: "round", pitch: 45, design: null },
      body: null,
      road: { x: 600, z: 800 },
      placed: Array.from({ length: N }, (_, i) => i),
      people: Array.from({ length: N }, (_, i) => ({
        ref: `plc:town:0:5:${i}`,
        name: `Person ${i}`,
        home: i % 12,
        age: 30,
        occupation: OCC.farmer,
        child: false,
      })) as VillagePlan["people"],
    },
    frame = (t: number) =>
      ({
        town: plan.ref,
        t,
        season: 0.5,
        warmth: 15,
        tick: 600,
        people: N,
        kept: N,
        households: 12,
        at: new Array<number>(N).fill(0),
        to: new Array<number>(N).fill(0),
        eta: new Array<number>(N).fill(0),
        trip: new Array<number>(N).fill(0),
        act: new Array<number>(N).fill(PLACE_ACT.idle),
        hunger: new Array<number>(N).fill(0),
        tired: new Array<number>(N).fill(0),
        carries: new Array<boolean>(N).fill(false),
        why: new Array<string>(N).fill(""),
        bubble: new Array<string>(N).fill(""),
        talk: new Array<number>(N).fill(-1),
        warm: new Array<boolean>(N).fill(false),
        doing: [],
        notices: [],
        managed: false,
        unsettled: 0,
        month: 0,
        sites: [],
      }) as PlaceFrame,
    still = (): Moment => ({
      x: 0,
      z: 0,
      yaw: 0,
      activity: ACTIVITY.home,
      task: null,
      hidden: false,
      hunger: 0,
      tiredness: 0,
      carry: null,
      why: null,
    });
  // (Everyone stood about the market square, lot 0; ten and eleven at blows there at 10:00, six who saw it.)
  const body = new PlaceBodies(plan, (lot) =>
      lot === 0 ? { x: 0, z: 0 } : { x: 30 * lot, z: 40 },
    ),
    scene = new PlaceFightScene(plan, body),
    presence = new Map<string, Presence>(),
    fight: PlaceFight = {
      ref: "plcbr:town:0:5:36000:10:11",
      at: 36_000,
      len: 120,
      lot: 0,
      a: 10,
      b: 11,
      down: 0,
      end: "parted",
      stopped: 70,
      seen: [
        { id: 12, does: "watch", after: 3, to: 0 },
        { id: 13, does: "watch", after: 4, to: 0 },
        { id: 14, does: "back", after: 2, to: 0 },
        { id: 15, does: "flee", after: 2, to: 1 },
        { id: 16, does: "part", after: 1, to: 0 },
        { id: 17, does: "run", after: 5, to: 2 },
      ],
      words: "Person 10 came to blows with Person 11",
    };
  let begun = 0,
    posing = 0,
    frames = 0,
    most = 0,
    idle = 0,
    closest = Infinity;
  const signs = new Set<string>();
  scene.onBegin = () => begun++;
  scene.set([fight]);
  body.after = (drawn, pres, clock) => {
    if (
      !scene.on &&
      !scene.fights.some((f) => f.at <= body.drawnAt && f.at + 3 * 3600 > body.drawnAt)
    ) {
      idle++;
      return;
    }
    const t0 = performance.now();
    scene.pose(drawn, pres, clock);
    const ms = performance.now() - t0;
    if (scene.on) {
      posing += ms;
      most = Math.max(most, ms);
      frames++;
      for (const [, x] of scene.figures) signs.add(x.sign);
      const a = drawn[10]!.moment,
        b = drawn[11]!.moment;
      closest = Math.min(closest, Math.hypot(a.x - b.x, a.z - b.z));
      for (const d of drawn)
        assert.ok(
          Number.isFinite(d.moment.x) && Number.isFinite(d.moment.z) && Number.isFinite(d.size),
        );
    }
  };
  // (Watched at a minute a second from 9:59 for forty seconds of the screen.)
  let t = 35_940;
  for (let f = 0; f < 40 * FPS; f++) {
    t += 60 / FPS;
    body.frame = frame(Math.floor(t / 600) * 600);
    body.at(t);
    const drawn = plan.people.map(() => ({ moment: still(), size: 1, stride: 0 }));
    body.pose(drawn, presence, f / FPS);
  }
  const each = posing / Math.max(1, frames);
  ctx.diagnostic(
    `drawn ${frames} frames: ${each.toFixed(4)} ms a frame to pose (most ${most.toFixed(3)}), ${idle} frames with none on; signs ${[...signs].join("")}; the two ${closest.toFixed(2)} m apart at the closest`,
  );
  assert.equal(begun, 1, "begun once, as the town's clock passed it");
  assert.ok(frames > 60, "drawn a while");
  assert.ok(!scene.on && scene.figures.size === 0, "gone again after");
  for (const s of ["💢", "👀", "😨", "😱", "✋", "🏃"]) assert.ok(signs.has(s), `the sign ${s}`);
  assert.ok(closest < 2, "the two close to blows");
  assert.ok(idle > 0, "the frames before it began: nothing done");
  assert.ok(each < 0.3, `within the frame's share (${each.toFixed(4)} ms)`);
});
