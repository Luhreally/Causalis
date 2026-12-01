// node tools/ship-probe.ts <earth|alien> <file.save | years> [every=100]: each greatest realm's way to a ship (Live a Line's stars):
// what it lacks, its machines, tools, coal and grain in store, the grain a gift carries. Off a save, or a new world run so many years
// and read every so many.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { YEAR, loadWorld, rulesetId, seedFromText, type World } from "../src/kernel/index.ts";
import { ALIEN, EARTH } from "../src/host/planet.ts";
import { G } from "../src/rules/index.ts";
import {
  giftOf,
  marketsOf,
  politiesOf,
  populationContext,
  realmName,
  shipVerbs,
  voyagePath,
  voyageReach,
} from "../src/sim/index.ts";

const [universe = "earth", file = "", every = "100", pressing = ""] = process.argv.slice(2),
  press = pressing === "press",
  U = universe === "earth" ? EARTH : ALIEN,
  run = /^\d+$/.test(file),
  doc = run
    ? null
    : (JSON.parse(gunzipSync(readFileSync(file)).toString("utf8")) as Parameters<
        typeof loadWorld
      >[0]),
  world: World = doc
    ? loadWorld(doc, (s) => U.build(s), rulesetId(U.build(seedFromText(doc.seed)), U.version), {
        allowRulesetChange: true,
      }).world
    : U.build(seedFromText(universe === "earth" ? "first light" : "alien 7")),
  ctx = populationContext(world),
  markets = marketsOf(world);
const sum = (cells: readonly number[], g: number) =>
  cells.reduce((s, c) => s + Math.max(0, markets.get(c)?.stock[g] ?? 0), 0);
const k = (n: number) =>
  n >= 1e6
    ? `${(n / 1e6).toFixed(1)}M`
    : n >= 1e3
      ? `${(n / 1e3).toFixed(0)}k`
      : `${Math.round(n)}`;
const read = () => {
  console.log(`=== year ${Math.floor(world.now / YEAR)}`);
  for (const p of politiesOf(world)
    .living()
    .sort((a, b) => b.members.length - a.members.length)
    .slice(0, 12)) {
    const r = voyageReach(ctx, p);
    console.log(
      `${realmName(p)} lands ${p.members.length}: machines ${k(sum(p.members, G.machines))} tools ${k(sum(p.members, G.tools))} coal ${k(sum(p.members, G.coal))} grain ${k(sum(p.members, G.grain))} gift ${k(giftOf(ctx, p))}; wants ${r.wants.join("; ") || "none"}`,
    );
  }
  // (The greatest realm's words toward a ship, each pressed that can be, and its way read again.)
  const p = politiesOf(world)
    .living()
    .sort((a, b) => b.members.length - a.members.length)[0];
  if (!p || !press) return;
  const way = () => {
    const w = voyagePath(ctx, p);
    return `${w.done}/${w.of}`;
  };
  console.log(`  ${realmName(p)} way ${way()}`);
  for (let round = 0; round < 6; round++) {
    const verbs = shipVerbs(ctx, p);
    let did = 0;
    for (const v of verbs) {
      console.log(
        `   ${v.icon} ${v.label} | costs ${v.cost} | does ${v.effect}${v.why ? ` | NOT: ${v.why}` : ""}`,
      );
      if (v.why) continue;
      try {
        world.submit("reign.ship", { realm: p.ref, ruler: p.ruler.name, ...v.args });
        world.runTo(world.now + 1);
        did++;
        console.log(`     pressed: way ${way()}`);
      } catch (e) {
        console.log(`     REFUSED: ${String(e)}`);
      }
      break;
    }
    if (!did) break;
  }
};
if (!run) read();
else
  for (let y = 0; y < Number(file); y++) {
    const t0 = performance.now();
    world.runTo((Math.floor(world.now / YEAR) + 1) * YEAR);
    if ((y + 1) % Number(every) === 0) {
      console.log(`(year took ${(performance.now() - t0).toFixed(0)} ms)`);
      read();
    }
  }
