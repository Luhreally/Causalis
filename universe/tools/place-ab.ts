// A town entered, run on two trees side by side (asked 2026-11-26: N7's tick cost won back "with identical behaviour"):
// on a save given, the town nearest so many people put to work by an order, entered, and watched an hour at a time for
// so many days, as a page watches it. Each tree's run says what a tick cost (its first three days, "cold", right after
// entering; the three after, "warm"; and each of the first eight days), and what the place came to: its digest (every
// column of its people, its households, buildings, stocks, sites and log: host/place.ts placeDigest) and a hash of its
// log as told. The two must come to the same, byte for byte; it fails where they do not.
//   node tools/place-ab.ts --save file.save --a <tree>/universe [--b <tree>/universe] [--people 5492] [--days 30]
//     [--runs 1] [--mode managed|steward|watch] [--tell]
// One tree alone (no --b) is run and said. Each run is a process of its own, so neither tree's code warms the other's.
// The tiers measured (asked 2026-11-26: "compare one town all-full against the same town tiered"):
//   node tools/place-ab.ts --save file.save --a <tree>/universe --tiers [--runs 4] [--days 30]
// Switches each tree reads, where it has what they turn off: PLACE_FIGHTS=off (U13), PLACE_KILLINGS=off (U14),
// PLACE_TOWNS=off (U15), PLACE_RAIDFIGHT=off (U17); and PLACE_RAID=<n> (U17): the town stood to arms, and raiders
// brought to its gate at the tenth hour of each of the warm days (days four to six) and once on the second, n of the town
// falling at its walls in each where the tree fights there (a raid on, to measure what fighting it costs).
// runs the town on one tree followed in tiers and followed all in full, from as many days as --runs (the town entered
// on each of them, three days apart), and says the means and spread of what each came to: its food, its births and
// deaths, its people, what it made, good by good; and the tiered less the full, day by day of entering, against the
// spread of the full from one day to the next.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";

const argv = process.argv.slice(2),
  arg = (name: string) => {
    const at = argv.indexOf(name);
    return at >= 0 ? argv[at + 1] : undefined;
  };

if (argv[0] === "--child") {
  // One run, in a process of its own: its tree's modules, its save.
  const [, root, saveIn, want0, days0, mode, tiers0, from0] = argv as string[];
  const at = (p: string) => import(pathToFileURL(root + p).href);
  const k = await at("/src/kernel/index.ts"),
    h = await at("/src/host/planet.ts"),
    sim = await at("/src/sim/index.ts"),
    place = await at("/src/host/place.ts");
  const doc = JSON.parse(gunzipSync(readFileSync(saveIn!)).toString("utf8")),
    id = k.rulesetId(h.EARTH.build(k.seedFromText(doc.seed)), h.EARTH.version),
    want = Number(want0),
    days = Number(days0),
    w = k.loadWorld(doc, (s: unknown) => h.EARTH.build(s), id, { allowRulesetChange: true }).world,
    ctx = sim.populationContext(w),
    town = ctx.settlements
      .all()
      .filter(
        (s: { ref: string; population: number }) => ctx.settlements.held(s.ref) && s.population > 0,
      )
      .reduce((a: { population: number }, b: { population: number }) =>
        Math.abs(b.population - want) < Math.abs(a.population - want) ? b : a,
      );
  w.runTo(w.submit("place.work", { town: town.ref, shares: [600, 100, 200, 100] }).t);
  // (Entered so many days on, for the tiers' measure; and followed all in full where asked.)
  // (PLACE_FROM: days more before entering, for every run: to watch a year's turn, when its land's count brings it its
  // births and deaths to be lived over the year to come.)
  const from = Number(from0 ?? 0) + Number(process.env.PLACE_FROM ?? 0);
  if (from > 0) w.runTo(w.now + from * k.DAY);
  if (tiers0 === "off") place.placeTiered?.(false);
  // (PLACE_FIGHTS=off: fights not seen in the street, blows told at the day's turn as before U13. A tree before U13 has
  // no such module, and runs so anyway.)
  if (process.env.PLACE_FIGHTS === "off")
    await at("/src/host/placefight.ts").then(
      (m: { placeFightsSeen?: (on: boolean) => void }) => m.placeFightsSeen?.(false),
      () => undefined,
    );
  // (PLACE_KILLINGS=off: no one killed in the town, as before U14. A tree before U14 has no such module, and runs so anyway.)
  if (process.env.PLACE_KILLINGS === "off")
    await at("/src/host/placekilling.ts").then(
      (m: { placeKillingsOn?: (on: boolean) => void }) => m.placeKillingsOn?.(false),
      () => undefined,
    );
  // (PLACE_TOWNS=off: nothing of town to town lived in the town (raiders' alarm, brawls at the market, feuds' grudges), as
  // before U15. A tree before U15 has no such module, and runs so anyway.)
  if (process.env.PLACE_TOWNS === "off")
    await at("/src/host/placeneighbours.ts").then(
      (m: { placeTownsOn?: (on: boolean) => void }) => m.placeTownsOn?.(false),
      () => undefined,
    );
  // (PLACE_RAIDFIGHT=off: no squads and no fight at the walls, as before U17. A tree before U17 has no such module, and
  // runs so anyway.)
  if (process.env.PLACE_RAIDFIGHT === "off")
    await at("/src/host/placesquads.ts").then(
      (m: { placeRaidFightOn?: (on: boolean) => void }) => m.placeRaidFightOn?.(false),
      () => undefined,
    );
  // (PLACE_RAID=<n>: a raid on, U17. The town stood to arms before it is entered, so it has squads to meet them.)
  const raidFall = process.env.PLACE_RAID !== undefined ? Number(process.env.PLACE_RAID) : null,
    towns =
      raidFall !== null
        ? ((await at("/src/host/placeneighbours.ts").catch(() => null)) as {
            placeRaidNow?: (w: unknown, p: unknown, fall?: number) => boolean;
          } | null)
        : null;
  if (raidFall !== null)
    w.runTo(w.submit("place.respond", { town: town.ref, what: "muster", on: true }).t);
  // (Strides set otherwise: PLACE_STRIDES=light,folk.)
  if (process.env.PLACE_STRIDES)
    place.placeStrides?.(...process.env.PLACE_STRIDES.split(",").map(Number));
  const t0 = performance.now(),
    p = place.enterPlace(w, town.ref),
    enter = performance.now() - t0;
  if (mode === "steward") p.mode = 2;
  if (mode === "watch") p.mode = 1;
  const spans: number[] = [],
    daily: number[] = [];
  let ticks = 0,
    ms = 0,
    dayMs = 0,
    worst = 0;
  // (What it made, good by good: its day's ledger, taken as each day turns.)
  const made: number[] = new Array<number>(p.madeDay.length).fill(0);
  let was: number[] = [...p.madeDay];
  for (let hr = 0; hr < days * 24; hr++) {
    // (PLACE_PINS=1: one of its people looked at each hour, for two, as a player tapping about the town would: raised
    // into full at once, mid-stride, and let go of after. Measures that a raise counts nothing twice.)
    if (process.env.PLACE_PINS && tiers0 !== "off")
      place.placePin(p, p.people.id[(hr * 7919) % p.people.n], p.t + 2 * k.HOUR);
    // (PLACE_RAID: raiders at the gate at the tenth hour of each warm day; and once on the second, among the cold, so a
    // raid's first coming, which no town meets twice in a sitting, is told with the cold and not the warm.)
    if (towns?.placeRaidNow && (hr === 30 || hr === 82 || hr === 106 || hr === 130))
      towns.placeRaidNow(w, p, raidFall!);
    w.runTo(w.now + k.HOUR);
    const t1 = performance.now();
    ticks += place.advancePlace(w, p);
    const took = performance.now() - t1;
    ms += took;
    dayMs += took;
    if (hr < 24) worst = Math.max(worst, took);
    const now: number[] = [...p.madeDay];
    if (now.reduce((a, b) => a + b, 0) < was.reduce((a, b) => a + b, 0))
      for (let g = 0; g < made.length; g++) made[g]! += was[g]!;
    was = now;
    if (hr % 24 === 23 && daily.length < 8) {
      daily.push(dayMs / 144);
      dayMs = 0;
    }
    if (hr === 71 || hr === 143) {
      spans.push(ms / Math.max(1, ticks));
      ticks = 0;
      ms = 0;
    }
  }
  console.log(
    JSON.stringify({
      town: town.population,
      kept: p.people.n,
      enter,
      worst,
      cold: spans[0] ?? null,
      warm: spans[1] ?? null,
      daily,
      made: made.map((x, g) => x + was[g]!),
      // (Its food held, of the three foods: units.)
      food: (await at("/src/rules/goods.ts")).FOODS.map((g: number) =>
        place.placeHeld(p, g),
      ).reduce((a: number, b: number) => a + b, 0),
      born: p.log.filter((x: { what: number }) => x.what === place.HAP.born).length,
      died: p.log.filter((x: { what: number }) => place.hapIsDeath?.(x.what)).length,
      tiers: place.TIER
        ? [0, 1, 2].map(
            (t) =>
              p.people.tier.subarray(0, p.people.n).filter((x: number) => (x & 3) === t).length,
          )
        : [],
      digest: place.placeDigest(p),
      // (Its digest with its dead remembered left out (R1): what its people did, whatever was kept of those who died.)
      bare: place.placeDigest({ ...p, mourned: undefined }),
      log: createHash("sha1").update(JSON.stringify(p.log)).digest("hex").slice(0, 16),
      lines: p.log.length,
      // (What befell it, kind by kind, and what its place came to: --tell says them.)
      happened: Object.fromEntries(
        Object.entries(place.HAP as Record<string, number>)
          .map(([name, what]) => [
            name,
            p.log.filter((x: { what: number }) => x.what === what).length,
          ])
          .filter(([, n]) => (n as number) > 0),
      ),
      end: p.people.n,
      // (Their mean age, years.)
      age: (() => {
        let sum = 0;
        for (let i = 0; i < p.people.n; i++) sum += p.t / k.DAY / 365 - p.people.born[i] / 365;
        return sum / Math.max(1, p.people.n);
      })(),
      bytes: (() => {
        const st = new place.PlaceStore();
        st.places.push(p);
        return JSON.stringify(st.save()).length;
      })(),
    }),
  );
  process.exit(0);
}

const save = arg("--save"),
  a = arg("--a"),
  b = arg("--b"),
  people = arg("--people") ?? "5492",
  days = arg("--days") ?? "30",
  runs = Number(arg("--runs") ?? 1),
  mode = arg("--mode") ?? "managed";
if (!save || !a) throw new Error("--save file.save --a <tree>/universe [--b <tree>/universe]");
type Run = {
  town: number;
  kept: number;
  enter: number;
  worst: number;
  cold: number | null;
  warm: number | null;
  daily: number[];
  digest: string;
  bare: string;
  log: string;
  lines: number;
  happened: Record<string, number>;
  end: number;
  age: number;
  bytes: number;
  made: number[];
  food: number;
  born: number;
  died: number;
  tiers: number[];
};
const self = fileURLToPath(import.meta.url),
  // (--off: all in full, for a tree with tiers set against one without.)
  run = (root: string, tiers = argv.includes("--off") ? "off" : "on", from = 0): Run => {
    const r = spawnSync(
      process.execPath,
      [self, "--child", root, save, people, days, mode, tiers, String(from)],
      {
        encoding: "utf8",
        maxBuffer: 1 << 24,
      },
    );
    if (r.status !== 0) throw new Error(`${root}: ${r.stderr}`);
    return JSON.parse(r.stdout.trim().split("\n").at(-1)!) as Run;
  },
  said = (x: number | null) => (x === null ? "-" : x.toFixed(3));
if (argv.includes("--tiers")) {
  // The same town on one tree, in tiers and all in full, entered on each of `runs` days three apart.
  const on: Run[] = [],
    off: Run[] = [];
  for (let k = 0; k < runs; k++) {
    on.push(run(a, "on", 3 * k));
    off.push(run(a, "off", 3 * k));
    const t = on.at(-1)!,
      f = off.at(-1)!;
    console.log(
      `from day ${3 * k}: tiered warm ${said(t.warm)} ms (full ${t.tiers[0]}, light ${t.tiers[1]}, folk ${t.tiers[2]}), all in full ${said(f.warm)} ms; people ${t.end} / ${f.end}, born ${t.born} / ${f.born}, died ${t.died} / ${f.died}, food ${t.food.toFixed(0)} / ${f.food.toFixed(0)}`,
    );
  }
  const stat = (xs: number[]) => {
      const m = xs.reduce((s, x) => s + x, 0) / xs.length,
        sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, xs.length - 1));
      return { m, sd };
    },
    // (A count of happenings, a few a month, is told within where it differs by no more than chance would make it: twice
    // the spread of so many happenings drawn by chance, Poisson's.)
    row = (name: string, get: (r: Run) => number, counted = false) => {
      const t = stat(on.map(get)),
        f = stat(off.map(get)),
        d = stat(on.map((r, k) => get(r) - get(off[k]!)));
      const within =
        Math.abs(d.m) <=
        Math.max(
          2 * f.sd,
          (2 * d.sd) / Math.sqrt(on.length),
          0.02 * Math.abs(f.m),
          1,
          counted ? 2 * Math.sqrt((t.m + f.m) / on.length) : 0,
        );
      console.log(
        `${name.padEnd(14)} tiered ${t.m.toFixed(1)} ± ${t.sd.toFixed(1)}   all in full ${f.m.toFixed(1)} ± ${f.sd.toFixed(1)}   tiered less full ${d.m.toFixed(1)} ± ${d.sd.toFixed(1)}  ${within ? "within" : "OUTSIDE"}`,
      );
      return within;
    };
  let ok = true;
  ok = row("warm ms/tick", (r) => r.warm ?? 0) || true;
  ok = row("cold ms/tick", (r) => r.cold ?? 0) || true;
  ok = row("saved KB", (r) => r.bytes / 1024) || true;
  ok = row("people", (r) => r.end) && ok;
  ok = row("born", (r) => r.born) && ok;
  ok = row("died", (r) => r.died) && ok;
  ok = row("mean age", (r) => r.age) && ok;
  ok = row("food held", (r) => r.food) && ok;
  const goods = on[0]!.made.length,
    named = ((await import(pathToFileURL(a + "/src/rules/goods.ts").href)).GOODS ?? []) as {
      name?: string;
    }[];
  for (let g = 0; g < goods; g++)
    if (on.some((r) => r.made[g]! > 0) || off.some((r) => r.made[g]! > 0))
      ok = row(`made: ${named[g]?.name ?? g}`, (r) => r.made[g]! / 1e6) && ok;
  // (What befell it, kind by kind: hurts, sicknesses, breaks, quarrels and the rest, drawn at their turns.)
  const kinds = [...new Set([...on, ...off].flatMap((r) => Object.keys(r.happened)))].sort();
  for (const k of kinds) ok = row(`befell: ${k}`, (r) => r.happened[k] ?? 0, true) && ok;
  console.log(ok ? "the tiers agree with all in full" : "the tiers do NOT agree with all in full");
  process.exit(ok ? 0 : 1);
}
const results = new Map<string, Run[]>();
for (let k = 0; k < runs; k++)
  for (const root of b ? [a, b] : [a]) {
    const r = run(root);
    (results.get(root) ?? results.set(root, []).get(root)!).push(r);
    console.log(
      (argv.includes("--tell")
        ? `${root}: ${r.end} people at the end, its place ${(r.bytes / 1024).toFixed(0)} KB saved; befell: ${Object.entries(
            r.happened,
          )
            .map(([k, n]) => `${k} ${n}`)
            .join(", ")}
`
        : "") +
        `${root}: town of ${r.town}, kept ${r.kept} (${mode}); entered in ${r.enter.toFixed(0)} ms; first day's worst hour ${r.worst.toFixed(0)} ms; cold ${said(r.cold)} ms, warm ${said(r.warm)} ms a tick; days ${r.daily.map((x) => x.toFixed(2)).join(" ")}; after ${days} days digest ${r.digest} (without its dead remembered ${r.bare}), log ${r.log} (${r.lines} lines)`,
    );
  }
if (b) {
  const ra = results.get(a)!,
    rb = results.get(b)!,
    same = [...ra, ...rb].every((r) => r.digest === ra[0]!.digest && r.log === ra[0]!.log),
    // (Alike but for its dead remembered: what was done the same, only what was kept of those who died added.)
    bare = [...ra, ...rb].every((r) => r.bare === ra[0]!.bare && r.log === ra[0]!.log),
    mean = (list: Run[], key: "cold" | "warm") =>
      list.reduce((s, r) => s + (r[key] ?? 0), 0) / list.length;
  console.log(
    `a: cold ${mean(ra, "cold").toFixed(3)}, warm ${mean(ra, "warm").toFixed(3)} ms; b: cold ${mean(rb, "cold").toFixed(3)}, warm ${mean(rb, "warm").toFixed(3)} ms (means of ${runs})`,
  );
  console.log(
    same
      ? "the same: digests and logs alike"
      : bare
        ? "the same but for its dead remembered: digests with them left out alike, and logs alike"
        : "NOT the same",
  );
  process.exit(same || bare ? 0 : 1);
}
