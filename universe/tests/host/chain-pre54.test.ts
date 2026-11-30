// Earth's pages stay as they were through Phase 54 (novel elements): every page and chain a world's
// own chemistry could touch — tools and their chains from the ground, a land's stuff, clay and stone,
// its ground and deposits, realms' arms and their designs, the workshops of the greatest towns, every
// substance, reaction and principle, the guide to matter, the camps' crafts — digested on the Earth
// seed before the change. On Earth the world's chemistry is the Sun's own, so none of it may move.
// (PRE54_RECORD=1 prints the digests to record.)
import { test } from "node:test";
import assert from "node:assert/strict";
import { type World } from "../../src/kernel/index.ts";
import { isProvinceWorld } from "../../src/gen/index.ts";
import { PRINCIPLES, REACTIONS, SUBSTANCES } from "../../src/rules/index.ts";
import {
  HEAT_TREE,
  LATE_TREE,
  LAW_TREE,
  MEANS_TREE,
  SIGNAL_TREE,
} from "../../src/rules/principles.ts";
import { designsOf, homePlanet, politiesOf, populationContext } from "../../src/sim/index.ts";
import { EARTH } from "../../src/host/planet.ts";
import {
  armsMade,
  hostWords,
  landClay,
  landStone,
  toolMade,
  townStuff,
} from "../../src/host/chain.ts";
import { groundBlocks } from "../../src/host/inspect/ground.ts";
import { campCraft } from "../../src/host/camp.ts";
import { landCamps } from "../../src/host/land.ts";
import { campRef } from "../../src/host/inspect/camp.ts";
import { pageOf } from "../../src/host/inspect/index.ts";
import type { VillagePlan } from "../../src/bridge/index.ts";
import { universeWorld } from "./worlds.ts";

/**
 * The kinds' own roads (Phase 56), by name: each of the sixteen rows that were kind-bodied, none of
 * Earth's own, and all after them in the table.
 */
const KIND_ROWS = new Set([
  "diamond-grit",
  "pitch-ware",
  "cold-hammering",
  "carbide-blades",
  "sun-engines",
  "graphite-dynamos",
  "made-oxygen",
  "acid-leaching",
  "sulfur-concrete",
  "ice-ware",
  "ice-working",
  "heat-engines",
  "ground-dynamos",
  "cold-chemistry",
  "polymer-wire",
  "star-iron",
]);

/**
 * The digests taken before Phase 54, by what they cover. Re-recorded with Phase 55 M224b: Earth's
 * history moved with its deaths from its first battle on (every land of a realm sends men, and the
 * fallen are those the foe's arms strike down), and so did its towns, realms and pages.
 * Re-recorded for cohesion combat (earth-7): the surviving lands, realms, crafts and
 * discoveries change with the new campaigns. The matter guide and early camps stay identical.
 * Principles re-recorded for Phase 66: seven of them (electronics, guidance, stations, habitats, the
 * nuclear and fusion drives, the long sleep) now name what they open the way to past our ages; the
 * rest read as they did. Re-recorded for signals: thirteen (writing, philosophy, factories, electricity,
 * electronics, sea-works and the kinds' engines and dynamos) name the signal steps they open the way to;
 * every other word reads as it did.
 * Re-recorded for lessons (2026-11-12): a people's losses remembered and answered move its history
 * from the first years, and with it the towns, realms and their pages; and a smithy's page tells a
 * tool forged there, though its town has works. The guide to matter stays identical. With signals and
 * lessons together (the integration of 2026-11-12) the principles read both: signals' words on lessons' history.
 * Re-recorded for lessons' second step (2026-11-12): a battle's tactics, a host fed from behind it and a people's losses pressing
 * its finding move Earth's history from its first losses on, and with it the tools, towns, realms, workshops and pages of 700.
 * Substances, the guide to matter and the early camps stay identical.
 * Re-recorded for how realms are held (2026-11-13): who bears arms, who decides, how word moves and how a realm binds itself, and
 * what realms learn of rule from what befell them and others, move Earth's history from its first realms on (word across a border
 * carries learning the faster or the slower), and with it the early camps at 40 and every page of 700. The guide to matter stays.
 * Re-recorded for evidence (2026-11-14): no lesson of rule is written down; each realm's fortune is measured and what it believes of
 * its four numbers is what its evidence supports, its own and others', which moves Earth's history from its first realms on, and
 * with it every page of 700. Substances, the guide to matter and the early camps stay identical.
 * And again that day: a realm gone holds no event of history back for its kept evidence, and a war is told lost or won only
 * where its peace says so, which moves what history keeps and tells.
 * Re-recorded for a realm's money and its fears (2026-11-14): each realm's fear of how another is held moves its regard for it, how
 * it is held and its host from the first realms that meet, and debt sold and holdings abroad from the first seats that know banking;
 * so Earth's history moves from its first realms on, and with it the early camps at 40 and every page of 700. The guide to matter stays.
 * Re-recorded for the two together (2026-11-15): the money and its fears on the learned rule, what a people holds abroad counted
 * in its measured wealth and how wealth is owned learned as how a realm is held is. The guide to matter stays.
 */
// (Re-recorded once the six rounds were merged and calibrated, 2026-11-16: the world at 300 is another history, so its
// tools, stuff, ground, arms, workshops and camps are other ones, and the principles, substances and reactions pages are
// the merged rounds' (new principles and matter). No page's words for an unchanged world were meant to move.)
// (Re-recorded for the release pass, earth-26, 2026-11-29: lands break from their realms only as far as they have the means,
// beaten rulers swear oaths, a land's villages are lived in and its towns build one year in three; Earth's history moves from
// its first realms and towns on, and with it the early camps and every page of 700. The guide to matter stays.)
const BEFORE: Record<string, string> = {
  // (Re-recorded on pop-fix's rules, dc6dce93: Earth at 700 holds 470 million where it held 170, so every page that reads its
  // lands, towns and realms moved. Its twelve greatest towns hold 1.3 to 1.6 million where they held 0.47 to 0.67, and grew
  // past the 8000 lots a plan draws before their smiths came (Drashaien's smithy in 490 at lot 24952; the old greatest
  // towns' in 311 and 312, within them): their works stand past what is drawn, so the workshops read are their kilns and a
  // few workshops, 39801 letters where 562681 were. Substances, reactions and principles say who knows them.
  // Re-recorded on the final pop-fix, 10d336ac (2026-11-30): its war retune (557425cb, hatred and covetousness lower in a war's
  // will) and a river watering its valley's fields at any rain move Earth's wars and harvests from the first realms on, and with
  // them every page but the guide; its workshops read 55960 letters.)
  tools: "40e5472d:14965",
  stuff: "ebae40a0:13233",
  ground: "b02272f9:84962",
  deposits: "f429c739:97868",
  arms: "cbb9c0bc:23941",
  designs: "965ff0f8:31948",
  workshops: "77991951:55960",
  substances: "9f04d9d3:139194",
  reactions: "e4b06555:72037",
  // (Its pages no longer list what only a people of the water could find: F1, canBeFoundHere.)
  principles: "fb24d767:176504",
  guide: "ced49326:17137",
  camps: "d1107960:491685",
};

/**
 * What the digest reads of a page: its words. The pictures (`portrait`, `thumb`) are new in Phase 54
 * M223, and so are the links to elements (`elem:`) and the element rows' refs: each names words the
 * page already had, so a link reads as its text and an element's ref is left out. What a substance
 * can do (Phase 65) is two new blocks on its page: every other word of the page stays.
 */
const NEW_BLOCKS: ReadonlySet<unknown> = new Set(["What it can do", "What it would do here"]);
const WORDS = (key: string, value: unknown): unknown => {
  // (A page's art, 2026-11-13, is pictures too: its tabs' glyphs and its banner are drawn of it, and say no word.)
  if (key === "portrait" || key === "thumb" || key === "art") return undefined;
  if (Array.isArray(value))
    return value.filter((x) => !NEW_BLOCKS.has((x as { title?: unknown } | null)?.title));
  if (key === "ref" && typeof value === "string" && value.startsWith("elem:")) return undefined;
  // (A link is a span, {text, ref}: only a span reads as its text; an element's row keeps its cells.)
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const { text, ref } = value as { text?: unknown; ref?: unknown };
    if (typeof text === "string" && typeof ref === "string" && ref.startsWith("elem:")) return text;
  }
  return value;
};

/** FNV-1a over a text, with its length. */
function digest(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${h.toString(16)}:${text.length}`;
}

/** The n most peopled lands of a world, the most first. */
function lands(world: World, n: number): number[] {
  return populationContext(world)
    .provinces.all()
    .map((p) => ({ cell: p.cell, people: p.total() }))
    .sort((a, b) => b.people - a.people || a.cell - b.cell)
    .slice(0, n)
    .map((x) => x.cell);
}

const world = universeWorld(EARTH, "first light", 700);
const early = universeWorld(EARTH, "first light", 40);
const page = (ref: string) => pageOf(world, ref);
const q = <T>(type: string, args: unknown = {}) => EARTH.queries[type]!(world, args) as T;

const top = lands(world, 20),
  g = homePlanet(world).generated,
  fine = isProvinceWorld(g) ? g.fine : g,
  realms = politiesOf(world)
    .living()
    .filter((p) => designsOf(world).of(p.ref))
    .slice(0, 12),
  towns = q<{ ref: string }[]>("towns.map").slice(0, 12);

const CATEGORIES: Record<string, () => unknown> = {
  tools: () => top.map((c) => toolMade(world, c, `pre54:${c}`, 700, false)),
  stuff: () => top.map((c) => [townStuff(world, c, 700), landClay(world, c), landStone(world, c)]),
  ground: () => top.map((c) => groundBlocks(world, c)),
  // (Every deposit's page: the most peopled lands may hold none.)
  deposits: () => fine.deposits.map((d) => page(d.ref)),
  arms: () =>
    realms.map((p) => {
      const parts = designsOf(world).of(p.ref)!.parts;
      return [
        hostWords(world, p.ref, parts),
        parts.map((part) => armsMade(world, p.ref, part, 700)),
      ];
    }),
  designs: () => realms.map((p) => page(designsOf(world).of(p.ref)!.ref)),
  workshops: () =>
    towns.flatMap((t) => {
      const plan = q<VillagePlan>("village.plan", { ref: t.ref });
      return (plan.town?.civics ?? [])
        .filter((c) => ["smithy", "kiln", "workshop", "factory"].includes(c.kind))
        .map((c) => page(`bldg:${t.ref}:${c.at}:${c.start}`));
    }),
  substances: () => SUBSTANCES.map((s) => page(`subst:${s.id}`)),
  reactions: () => REACTIONS.map((r) => page(`rxn:${r.id}`)),
  // (Earth's own: the kinds' principles, Phase 56, are none of Earth's; those past our ages, Phase 66, came after, and so did signals.)
  principles: () =>
    PRINCIPLES.filter(
      (p) =>
        !KIND_ROWS.has(p.id) &&
        !HEAT_TREE.some((l) => l.id === p.id) &&
        !LAW_TREE.some((l) => l.id === p.id) &&
        !SIGNAL_TREE.some((l) => l.id === p.id) &&
        !LATE_TREE.some((l) => l.id === p.id) &&
        !MEANS_TREE.some((l) => l.id === p.id),
    ).map((p) => page(`prin:${p.id}`)),
  guide: () => page("world:matter"),
  camps: () =>
    lands(early, 10).flatMap((c) =>
      landCamps(early, c).map((camp) => [
        campCraft(early, c, camp.tile),
        pageOf(early, campRef(c, camp.id)),
      ]),
    ),
};

for (const [name, of] of Object.entries(CATEGORIES)) {
  test(`Earth's ${name} as before Phase 54`, () => {
    const text = JSON.stringify(of(), WORDS);
    assert.ok(text.length > 100, `${name}: something to digest (${text.length} letters)`);
    if (process.env.PRE54_RECORD) {
      console.log(`  ${JSON.stringify(name)}: ${JSON.stringify(digest(text))},`);
      return;
    }
    assert.equal(digest(text), BEFORE[name], `${name} changed`);
  });
}
