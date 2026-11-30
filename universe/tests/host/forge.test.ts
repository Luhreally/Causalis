import { test } from "node:test";
import assert from "node:assert/strict";
import { EARTH } from "../../src/host/planet.ts";
import { landStone } from "../../src/host/chain.ts";
import { METALS, ORES, SUBSTANCE, SUBSTANCES } from "../../src/rules/index.ts";
import { forgedMetal, populationContext, toolMetal } from "../../src/sim/index.ts";
import {
  dayTold,
  furnaceOf,
  lifeParts,
  rackNow,
  townDay,
  villageSolids,
} from "../../src/view/index.ts";
import type { Line, PageModel, VillagePlan } from "../../src/bridge/index.ts";
import { universeWorld } from "./worlds.ts";

// Phase 51 M213: things seen being made — the furnace by the diggings where a town smelts its own
// ore, the copper carried to the yard and from it to the forge, and the day's tools hung on the
// rack before the smithy, each tapped to its page and traced from the ground to the rack. The
// first light's world at 300: its towns work copper, some of their own ore.
const world = universeWorld(EARTH, "first light", 300);
const ask = <T>(type: string, args: unknown = {}) => EARTH.queries[type]!(world, args) as T;
const DAY = 86_400,
  HOUR = 3_600;
const words = (l: Line) => l.map((s) => (typeof s === "string" ? s : s.text)).join("");
const refsOf = (lines: readonly Line[]): string[] =>
  lines.flatMap((l) => l.flatMap((s) => (typeof s === "string" || !s.ref ? [] : [s.ref])));
const map = ask<{ ref: string }[]>("towns.map"),
  planOf = (t: { ref: string }) => ask<VillagePlan>("village.plan", { ref: t.ref, folk: 220 }),
  plans = map.slice(0, 40).map(planOf);
// The greatest town that digs its own copper ore and smelts it, its smiths forging copper (one of bog
// iron may be greater, and one whose land has learned bronze casts it with tin, though its tools be
// copper still: which town that is moves with history, and at 300 the first such is past the first forty).
const copperSmelter = (p: VillagePlan) =>
  p.works?.mine?.what === "ore" &&
  !!p.stuff?.ore &&
  (p.stuff.ore.yields ?? "copper") === "copper" &&
  forgedMetal(populationContext(world), p.cell!) === "copper";
const smelting = plans.find(copperSmelter) ?? map.slice(40, 200).map(planOf).find(copperSmelter)!;
const days = Array.from({ length: 8 }, (_, d) => 300 * 365 + 120 + d);

test("a town that digs its own ore smelts it at the furnace by its diggings, its smiths at the forge with the copper", () => {
  assert.ok(smelting, "a town smelting its own ore");
  assert.ok(furnaceOf(smelting.works!.mine), "its furnace stands by its diggings");
  const ground = villageSolids(smelting),
    ore = smelting.stuff!.ore!.name;
  let worked = 0;
  for (const day of days) {
    const roles = townDay(smelting, day, ground).roles,
      smelters = roles.flatMap((r, i) => (r.kind === "smelt" ? [i] : [])),
      smiths = roles.flatMap((r, i) => (r.kind === "smith" ? [i] : [])),
      miners = roles.flatMap((r, i) => (r.kind === "mine" ? [i] : []));
    if (!smiths.length) continue;
    // One of its diggers at the furnace each working day: charged, the bellows worked, the copper drawn.
    assert.equal(smelters.length, 1, `day ${day}: one at the furnace`);
    // (Unless a going holds the one the day drew there from morning to evening, as a round with the town's watch: the furnace
    // stands cold that day. The town's watch and its houses' guards are history's, drawn from its people since the rounds.)
    // (Held: five hours and more of the working day at what the going has them at, a round broken by their bread at noon.)
    let away = 0;
    for (const part of lifeParts(smelting, smelters[0]!, day, ground))
      for (const st of part.stays)
        if (!st.own) away += Math.max(0, Math.min(st.to, 17 * HOUR) - Math.max(st.from, 7 * HOUR));
    const held = away >= 5 * HOUR;
    if (held) continue;
    worked++;
    const told = dayTold(smelting, smelters[0]!, day)
      .map((l) => l.words)
      .join(" | ");
    assert.match(told, new RegExp(`Charging the furnace with ${ore} and charcoal of`), told);
    assert.match(told, /working the bellows/i);
    assert.match(told, /drawing the copper from the furnace/i);
    // (Those a going takes off in the working day aside, as the one at the furnace is: a smith of first light's at 300 cast
    // his sickle and went to guard a family's house before he hung it, on the rules of named-once, 2026-11-28.)
    const goneOff = (i: number) =>
      lifeParts(smelting, i, day, ground).some((part) =>
        part.stays.some(
          (st) => !st.own && Math.min(st.to, 17 * HOUR) > Math.max(st.from, 7 * HOUR),
        ),
      );
    // (And a digger who spent the working day watching the court, whose sittings the town's people watch: on pop-fix's rules,
    // dc6dce93, one of its diggers spent day 109623 watching the ruler's court of Wogockar, from 8:30 to 14:00.)
    // (Nor one the town's justice holds, locked in its cell, shut in the pit or in the stocks: on the final pop-fix, 10d336ac,
    // one of its diggers was locked in the town's cell until 302 on one of the eight days.)
    const atCourt = (i: number) =>
      dayTold(smelting, i, day).some((l) =>
        /^Watching .*court|^Locked in the town's cell|^Shut in the pit|^In the stocks/.test(
          l.words,
        ),
      );
    // Its diggers heap the ore by the furnace, for it.
    for (const i of miners.filter((i) => !goneOff(i) && !atCourt(i)).slice(0, 2))
      assert.match(
        dayTold(smelting, i, day)
          .map((l) => l.words)
          .join(" | "),
        /heaping it by the furnace/i,
      );
    // Its smiths take copper, not ore, to the forge, and hang what they make on the rack.
    for (const i of smiths.filter((i) => !goneOff(i)).slice(0, 2)) {
      const theirs = dayTold(smelting, i, day)
        .map((l) => l.words)
        .join(" | ");
      // (Their errand told in one line, its steps run on: "Taking copper to melt; casting …".)
      assert.match(theirs, /Taking copper to melt/, theirs);
      assert.match(theirs, /casting a copper [a-z ]+, hammering its edge hard/i, theirs);
      assert.match(theirs, /hanging the new [a-z ]+ on the rack by /i, theirs);
    }
  }
  assert.ok(worked >= 4, `${worked} working days`);
});

test("the day's tools are hung on the rack as they are made, each one's page tracing it from the ground", () => {
  const ground = villageSolids(smelting),
    day = days.find((d) => townDay(smelting, d, ground).roles.some((r) => r.kind === "smith"))!,
    at = (h: number) => rackNow(smelting, ground, day * DAY + h * HOUR)!;
  assert.equal(at(5).hung.length, 0, "nothing on it before the day's work");
  assert.ok(at(11).hung.length > 0, "tools on it by the late morning");
  assert.ok(at(16).hung.length >= at(11).hung.length, "more as the day goes");
  const roles = townDay(smelting, day, ground).roles;
  for (const h of at(16).hung) {
    assert.equal(roles[h.index]!.kind, "smith", "hung by one at the forge today");
    const p = smelting.people[h.index]!,
      page = ask<PageModel>("page", {
        ref: `made:${smelting.ref}:${day}:smith:${p.trade!.seat}:${h.n}:${h.form}`,
      }),
      blocks = page.tabs.flatMap((t) => t.blocks),
      facts = blocks.find((b) => b.type === "facts"),
      chain = blocks.find((b) => b.type === "list" && b.title === "From the ground to the rack");
    assert.equal(page.title, `A copper ${h.form}`);
    // Its picture (Phase 54 M223): a copper tool, cast in its mould, of its form, fresh from the bench.
    assert.ok(
      page.portrait?.kind === "thing" &&
        page.portrait.made === "cast" &&
        page.portrait.form === h.form &&
        page.portrait.worn === 0,
      `${page.title} pictured as a cast ${h.form}`,
    );
    // Made by the very smith who hung it, at their trade so many years.
    assert.ok(facts?.type === "facts");
    const by = facts.rows.find((r) => r.label === "By")!;
    assert.ok(
      words(typeof by.value === "string" ? [by.value] : by.value).startsWith(
        `${p.name}, a smith of`,
      ),
      `${p.name} made it`,
    );
    assert.ok(chain?.type === "list");
    const refs = refsOf(chain.items.map((i) => i.line));
    assert.ok(
      refs.some((r) => r.startsWith("subst:")),
      "its ore's page",
    );
    assert.ok(
      refs.some((r) => r.startsWith("rxn:")),
      "its smelting's page",
    );
  }
  // Cleared overnight, taken to market.
  assert.equal(rackNow(smelting, ground, (day + 1) * DAY + 5 * HOUR)!.hung.length, 0);
});

test("a town's tools and ore are drawn in their own stuff, and a smithy with nothing forged stands idle", () => {
  const ctx = populationContext(world);
  for (const p of plans) {
    const s = p.stuff!,
      // (Its tools are headed with what its land's crafters made most of; its smiths forge the
      // best metal any were headed with — Phase 52 M217.)
      tools = toolMetal(ctx, p.cell!);
    if (tools === "stone")
      assert.deepEqual(
        s.tool.colour,
        landStone(world, p.cell!).stone.colour,
        `${p.name}: its stone`,
      );
    else
      assert.deepEqual(
        s.tool.colour,
        METALS[tools as keyof typeof METALS].colour,
        `${p.name}: its ${tools}`,
      );
    if (p.metal === "stone") assert.equal(s.metal, null, `${p.name}: its smiths forge nothing`);
    else
      assert.deepEqual(
        s.metal?.colour,
        METALS[p.metal as keyof typeof METALS].colour,
        `${p.name}: its smiths forge ${p.metal}`,
      );
    // Its own ore (copper's, or since Phase 52 tin's or iron's) in its mineral's colour.
    if (s.ore) {
      const ore = Object.values(ORES[s.ore.yields ?? "copper"] ?? {}).find(
        (o) => o.name === s.ore!.name,
      );
      assert.ok(ore, `${p.name}: ${s.ore.name} an ore of ${s.ore.yields}`);
      assert.deepEqual(s.ore.colour, SUBSTANCES[SUBSTANCE[ore.mineral]!]!.colour, s.ore.name);
    }
  }
  // Its smiths named, but nothing forged in its land this year: none at the anvil.
  const idle = plans.find(
    (p) => p.metal === "stone" && p.people.some((x) => x.trade?.kind === "smith"),
  );
  assert.ok(idle, "a town keeping smiths with nothing forged");
  const ground = villageSolids(idle);
  for (const day of days)
    assert.ok(
      !townDay(idle, day, ground).roles.some((r) => r.kind === "smith"),
      `${idle.name}: no one forging on day ${day}`,
    );
});
