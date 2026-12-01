// A ruler's word toward a ship (Live a Line's stars, asked 2026-12-01: "each lack gets a verb the ruler can press that really
// closes it in the world by an existing act ... Every verb says what, who, cost and effect before it's pressed"). What a realm
// lacks to send a ship (space/voyages.ts voyagePath) is closed by its ruler's word, each paid for in the world's own stuff:
//   · a craft its seat lacks, brought from a land of its own that knows it (scholars sent, kept on the road in grain), sent
//     for from a realm that knows it (a gift of grain as an envoy's, half where the two are sworn), taken by spies from one
//     that will not give it (a share of its wealth, and their regard), or found by its own learned where no one knows it (a
//     tenth of its wealth, its lands' unrest);
//   · the programme's next first in orbit, flown now on its machines, as its own programme flies it (space/space.ts), the
//     year's dice its ruler's will;
//   · machines: its works turned to the ship, the tools and coal in its stores made machines by the machine-makers' own
//     recipe (rules/goods.ts), its lands sorer for the hands taken; or machines bought of the realm that has most, for grain
//     at their worth, at half where the two are sworn.
// Nothing here runs unless a ruler gives the word: a world where none is given runs exactly as it did.
import { defineEventType, yearOfMoment, type Ref, type World } from "../../kernel/index.ts";
import { cellRef } from "../../gen/index.ts";
import { DEBRIS, G, GOODS, PRINCIPLES, RECIPES } from "../../rules/index.ts";
import { marketsOf, type PopulationContext } from "../population/systems.ts";
import { politiesOf, realmName, type Polity } from "../polity/polity.ts";
import { diplomacyOf } from "../diplomacy/diplomacy.ts";
import { warsOf } from "../war/war.ts";
import { giveLore, knows, openTo } from "../lore/lore.ts";
import {
  COLONY_SHARE,
  CREW_TONNES,
  MACHINES_PER_COST,
  SATELLITE_TONNES,
  SPACE_EVENTS,
  STATION_TONNES,
  debrisNow,
  launcherOfRealm,
  machinesOfRealm,
  spaceOf,
  spendMachines,
} from "../space/space.ts";
import {
  STARSHIP_MACHINES,
  sailOnWord,
  sailProblem,
  voyagePath,
  voyageReach,
  type VoyageStep,
} from "../space/voyages.ts";
import { giftOf, rulerProblem } from "./reign.ts";
import { spareOf } from "../war/bonds.ts";

export const SHIPWORK_EVENTS = {
  /** A ruler's word toward a ship: a craft brought, a first flown, machines made or bought. */
  did: defineEventType("reign.ship", 5),
};

/** How a ruler may close a lack. */
export const SHIP_WORDS = [
  "bring",
  "send",
  "take",
  "find",
  "fly",
  "works",
  "buy",
  "make",
  "bend",
  "sail",
] as const;
export type ShipWord = (typeof SHIP_WORDS)[number];

/** What each costs and does, for its words. */
export const SHIPWORK = {
  /** The share of a gift's grain that keeps a realm's own scholars on the road to its seat. */
  bringShare: 0.5,
  /** The share of a gift sworn realms ask for a craft. */
  swornShare: 0.5,
  /** The share of a realm's made wealth its spies cost. */
  takeWealth: 0.05,
  /** Their regard, where they find out (always). */
  takeRegard: -0.3,
  /** The share of a realm's made wealth its learned cost, finding a craft no one knows. */
  findWealth: 0.1,
  /** The unrest it adds in each of its lands (0 … 1). */
  findUnrest: 0.05,
  /** The share of its tools and coal its works may turn to the ship at a word: the rest its own lands' still. */
  worksShare: 0.5,
  /** The unrest each tenth of a ship's machines made by its works adds in each land. */
  worksUnrest: 0.03,
  /** The share of the seller's machines it will part with. */
  sellShare: 0.25,
  /** Machines made in its own works for grain: so many times their worth (the coal, tools and hands bought). */
  makePrice: 2,
  /** The unrest that adds in each of its lands. */
  makeUnrest: 0.04,
  /**
   * The whole realm bent to the ship: its people's years of toil, not its stores, make the machines. A word makes up to
   * this share of all a ship's machines (less, where less is lacking), …
   */
  bendShare: 0.25,
  /** … at this share of its made wealth spent, and this much unrest in each land, for a full share (less for less). */
  bendWealth: 0.15,
  bendUnrest: 0.12,
  /** No land sorer than this is bent again: its people would rise first. */
  bendMost: 0.6,
} as const;

/** A ruler's word toward a ship, as the stars page shows it before it is pressed. */
export type ShipVerb = {
  /** The want it closes (voyages.ts VoyageStep key), or "ship": nothing lacking, the ship itself sent. */
  readonly key: VoyageStep["key"] | "ship";
  readonly word: ShipWord;
  readonly icon: string;
  /** What, and who: "Send for the craft of steel from the league of Varn". */
  readonly label: string;
  /** What it costs. */
  readonly cost: string;
  /** What it does: the want closed, or how far. */
  readonly effect: string;
  /** Null: it can be done; else why not. */
  readonly why: string | null;
  /** The command's own args, its realm and ruler aside. */
  readonly args: { readonly word: ShipWord; readonly craft?: string; readonly from?: string };
};

export type ShipArgs = {
  readonly realm: Ref;
  readonly ruler: string;
  readonly word: ShipWord;
  readonly craft?: string;
  readonly from?: Ref;
};

const byId = new Map(PRINCIPLES.map((p) => [p.id, p]));
const nameOf = (id: string) => byId.get(id)?.name.toLowerCase() ?? id.replace(/-/g, " ");
const n = (x: number) => Math.round(x).toLocaleString("en");

/** A realm's goods in store but food, at their worth in grain: its made wealth. */
function wealthOf(ctx: PopulationContext, p: Polity): number {
  const markets = marketsOf(ctx.world);
  let w = 0;
  for (const c of p.members) {
    const m = markets.get(c);
    if (!m) continue;
    for (let g = 0; g < GOODS.length; g++)
      if (!GOODS[g]!.food) w += Math.max(0, m.stock[g]!) * GOODS[g]!.value;
  }
  return w;
}

/** Spend a share of a realm's made wealth, each good alike (but one, where asked). */
function spendWealth(ctx: PopulationContext, p: Polity, share: number, but = -1): void {
  const markets = marketsOf(ctx.world);
  for (const c of p.members) {
    const m = markets.get(c);
    if (!m) continue;
    for (let g = 0; g < GOODS.length; g++)
      if (!GOODS[g]!.food && g !== but)
        m.take("used", g, Math.floor(Math.max(0, m.stock[g]!) * share));
  }
}

/** Its lands the sorer, by so much each. */
function stir(world: World, p: Polity, by: number, cause: Ref): void {
  const realms = politiesOf(world);
  for (const c of p.members) {
    const d = realms.discontent(c);
    realms.setDiscontent(c, { level: Math.min(1, d.level + by), cause });
  }
}

/** A good in store across a realm's lands. */
function heldOf(ctx: PopulationContext, p: Polity, good: number): number {
  const markets = marketsOf(ctx.world);
  let s = 0;
  for (const c of p.members) s += Math.max(0, markets.get(c)?.stock[good] ?? 0);
  return s;
}

/** Take a good from a realm's lands, the richest first. */
function takeFrom(ctx: PopulationContext, p: Polity, good: number, much: number): number {
  const markets = marketsOf(ctx.world),
    lands = [...p.members].sort(
      (a, b) => (markets.get(b)?.stock[good] ?? 0) - (markets.get(a)?.stock[good] ?? 0) || a - b,
    );
  let left = Math.floor(much);
  for (const c of lands) {
    if (left <= 0) break;
    const m = markets.get(c);
    if (m) left -= m.take("used", good, Math.min(left, Math.max(0, Math.floor(m.stock[good]!))));
  }
  return Math.floor(much) - left;
}

/** The machines a ship asks, in store (a ship takes a share of what a realm holds). */
const shipNeeds = () => STARSHIP_MACHINES / COLONY_SHARE;

/** A realm's way to a craft its seat lacks: from its own land, a realm that knows it, or its own learned. */
function craftVerb(
  ctx: PopulationContext,
  p: Polity,
  key: VoyageStep["key"],
  id: string,
): ShipVerb {
  const { world } = ctx,
    realms = politiesOf(world),
    open = openTo(ctx, p.seat).some((x) => x.id === id),
    gift = giftOf(ctx, p),
    craft = nameOf(id),
    blocked = open
      ? null
      : `Your seat cannot take up ${craft} yet: its world's matter, its people's bodies or what it knows first forbid it`;
  // Its own lands first.
  const own = p.members.find((c) => c !== p.seat && knows(ctx, c, id));
  if (own !== undefined) {
    const grain = Math.floor(gift * SHIPWORK.bringShare);
    return {
      key,
      word: "bring",
      icon: "📚",
      label: `Bring the craft of ${craft} to your seat from a land of your own that knows it`,
      cost: `${n(grain)} grain to keep its scholars on the road`,
      effect: `your seat knows ${craft} at once`,
      why: blocked,
      args: { word: "bring", craft: id },
    };
  }
  // Then a realm that knows it: the one that likes it best.
  const diplomacy = diplomacyOf(world),
    wars = warsOf(world),
    knowers: Polity[] = [];
  for (const r of realms.living())
    if (r.ref !== p.ref && r.members.some((c) => knows(ctx, c, id))) knowers.push(r);
  if (knowers.length) {
    const scored = knowers
      .map((r) => {
        const regard = diplomacy.get(p.ref, r.ref),
          war = !!wars.between(p.ref, r.ref);
        return { r, regard, war, score: war || !regard ? -2 : regard.pact ? 2 : regard.opinion };
      })
      .sort((a, b) => b.score - a.score || (a.r.ref < b.r.ref ? -1 : 1));
    const best = scored[0]!;
    if (!best.war && best.regard) {
      const sworn = !!best.regard.pact,
        grain = Math.floor(gift * (sworn ? SHIPWORK.swornShare : 1));
      return {
        key,
        word: "send",
        icon: sworn ? "🤝" : "🎁",
        label: `Send for the craft of ${craft} from ${realmName(best.r)}`,
        cost: `a gift of ${n(grain)} grain to them${sworn ? " (half a gift: you are sworn to each other)" : ""}`,
        effect: `your seat knows ${craft} at once, and they think the better of you`,
        why:
          blocked ?? (gift < 1 ? "Your people eat all they make: you have no grain to send" : null),
        args: { word: "send", craft: id, from: best.r.ref },
      };
    }
    const wealth = wealthOf(ctx, p) * SHIPWORK.takeWealth;
    return {
      key,
      word: "take",
      icon: "🕵️",
      label: `Send spies to take the craft of ${craft} from ${realmName(best.r)}`,
      cost: `${n(wealth)} grain's worth of your realm's goods to pay them${best.regard ? `, and ${realmName(best.r)}'s regard when they learn of it` : ""}`,
      effect: `your seat knows ${craft} at once`,
      why: blocked ?? (wealth < 1 ? "Your realm has nothing to pay spies with" : null),
      args: { word: "take", craft: id, from: best.r.ref },
    };
  }
  // No one knows it: its own learned set to finding it.
  const wealth = wealthOf(ctx, p) * SHIPWORK.findWealth;
  return {
    key,
    word: "find",
    icon: "🔬",
    label: `Set your realm's learned to finding the craft of ${craft}`,
    cost: `${n(wealth)} grain's worth of your realm's goods (a tenth), and ${Math.round(100 * SHIPWORK.findUnrest)} more in a hundred of unrest in each of its lands`,
    effect: `your seat knows ${craft} at once, the first of its world to`,
    why: blocked ?? (wealth < 1 ? "Your realm has nothing to keep its learned with" : null),
    args: { word: "find", craft: id },
  };
}

/** The programme's next first, and what flying it costs now. */
function flight(ctx: PopulationContext, p: Polity) {
  const prog = spaceOf(ctx.world).of(p.ref),
    k = (id: string) => knows(ctx, p.seat, id),
    next = !prog?.satellite
      ? k("orbital-flight")
        ? "satellite"
        : null
      : !prog.crew
        ? k("life-support")
          ? "crew"
          : null
        : !prog.station && k("stations")
          ? "station"
          : null;
  if (!next) return null;
  const launcher = launcherOfRealm(ctx, p),
    debris = debrisNow(ctx, yearOfMoment(ctx.world.now)),
    tonnes =
      next === "satellite" ? SATELLITE_TONNES : next === "crew" ? CREW_TONNES : STATION_TONNES,
    cost = launcher ? launcher.cost * tonnes * MACHINES_PER_COST * debris.costs : Infinity;
  return { next, launcher, debris, cost } as const;
}

const FIRSTS = {
  satellite: "its first satellite",
  crew: "its first crew in orbit",
  station: "its station",
};

/** The verbs that would close what a realm lacks to send a ship, as its ruler may give them now. */
export function shipVerbs(ctx: PopulationContext, p: Polity): ShipVerb[] {
  // (Nothing lacking: the ship itself sent now, without waiting on the year its realm would choose.)
  if (!voyageReach(ctx, p, 1).wants.length)
    return [
      {
        key: "ship",
        word: "sail",
        icon: "🚀",
        label: "Send your realm's ship to the stars now",
        cost: `the ${n(STARSHIP_MACHINES)} machines a ship takes, and ${n(500)} of its people from its most crowded land`,
        effect:
          "a ship of yours sails at once, for the star you asked for if it is still free, else the one its realm would choose",
        why: sailProblem(ctx, p),
        args: { word: "sail" },
      },
    ];
  const path = voyagePath(ctx, p),
    out: ShipVerb[] = [];
  for (const step of path.steps) {
    if (step.craft) out.push(craftVerb(ctx, p, step.key, step.craft));
    if (step.key === "station") {
      const f = flight(ctx, p);
      if (f) {
        const machines = machinesOfRealm(ctx, p);
        out.push({
          key: "station",
          word: "fly",
          icon: "🛰️",
          label: `Fly ${FIRSTS[f.next]} now`,
          cost: f.launcher ? `${n(f.cost)} machines from its lands' stores` : "—",
          effect:
            f.next === "station"
              ? "a station kept in orbit: that want closed"
              : `${f.next === "satellite" ? "its first satellite in orbit" : FIRSTS[f.next]}, a step on the way to a station`,
          why: !f.launcher
            ? "Its seat can build no launcher yet: its engines cannot lift a craft to orbit"
            : f.debris.loss > DEBRIS.dare
              ? "So much is aloft that a craft sent up would more likely than not be lost: the sky must clear"
              : machines < f.cost
                ? `It has ${n(machines)} machines: the flight asks ${n(f.cost)}. Turn its works to machines first`
                : null,
          args: { word: "fly" },
        });
      }
    }
    if (step.key === "machines") {
      const have = machinesOfRealm(ctx, p),
        short = Math.max(0, Math.ceil(shipNeeds() - have)),
        pct = (m: number) =>
          Math.min(100, Math.floor((100 * m * COLONY_SHARE) / STARSHIP_MACHINES));
      // Its works turned to the ship.
      const w = worksPlan(ctx, p, short);
      out.push({
        key: "machines",
        word: "works",
        icon: "🏭",
        label: "Turn your realm's works to machines for the ship",
        cost: w.made
          ? `${n(w.tools)} tools and ${n(w.coal)} coal (no more than half its stores), and ${Math.round(100 * w.unrest)} more in a hundred of unrest in each of its lands for the hands taken from other work`
          : "—",
        effect: `${n(w.made)} machines made: a ship's machines ${pct(have)}% → ${pct(have + w.made)}%`,
        why: w.why,
        args: { word: "works" },
      });
      // Or bought of the realms it meets, a share of each one's.
      const b = buyPlan(ctx, p, short),
        top = b.lots[0];
      out.push({
        key: "machines",
        word: "buy",
        icon: "⚖️",
        label: top
          ? `Buy machines of the realms you meet (${b.lots.length === 1 ? realmName(top.from) : `${b.lots.length} realms, the most of ${realmName(top.from)}`})`
          : "Buy machines of the realms you meet",
        cost: b.made
          ? `${n(b.grain)} of its spare grain at their worth${b.sworn ? " (half from those sworn to you)" : ""}`
          : "—",
        effect: `${n(b.made)} machines brought to your seat: a ship's machines ${pct(have)}% → ${pct(have + b.made)}%`,
        why: b.why,
        args: { word: "buy" },
      });
      // Or the whole realm bent to it, its people's toil the cost: a share of all a ship asks, a word.
      const d = bendPlan(ctx, p, short);
      out.push({
        key: "machines",
        word: "bend",
        icon: "⚒️",
        label: "Bend your whole realm to the ship's machines",
        cost: d.made
          ? `${Math.round(100 * d.wealth)} in a hundred of its made wealth (its machines aside), and ${Math.round(100 * d.unrest)} more in a hundred of unrest in each of its lands: its people's years of toil taken from all else`
          : "—",
        effect: `${n(d.made)} machines made: a ship's machines ${pct(have)}% → ${pct(have + d.made)}%`,
        why: d.why,
        args: { word: "bend" },
      });
      // Or made in its own works, its grain paying for the coal, tools and hands they lack.
      const m = makePlan(ctx, p, Math.max(0, short - w.made));
      out.push({
        key: "machines",
        word: "make",
        icon: "⚙️",
        label: "Pay for machines made in your realm's works with its grain",
        cost: m.made
          ? `${n(m.grain)} of its spare grain (twice their worth: the coal, tools and hands its works lack bought with it), and ${Math.round(100 * SHIPWORK.makeUnrest)} more in a hundred of unrest in each of its lands`
          : "—",
        effect: `${n(m.made)} machines made: a ship's machines ${pct(have)}% → ${pct(have + m.made)}%`,
        why: m.why,
        args: { word: "make" },
      });
    }
  }
  return out;
}

/** Its works' year turned to machines: so many made, of so many tools and so much coal, so much the sorer. */
function worksPlan(ctx: PopulationContext, p: Polity, short: number) {
  const known = (id: string) => p.members.some((c) => knows(ctx, c, id)),
    recipe = known("factories")
      ? RECIPES.find((r) => r.id === "machine-making")
      : known("sea-works")
        ? RECIPES.find((r) => r.id === "current-machines")
        : undefined;
  const none = { made: 0, tools: 0, coal: 0, unrest: 0 };
  if (!recipe)
    return {
      ...none,
      why: "No land of your realm knows the making of machines in works (factories) yet",
    };
  const per = recipe.output[1],
    ins = new Map(recipe.inputs.map(([g, k]) => [g, k])),
    batches = Math.min(
      Math.ceil(short / per),
      ...[...ins].map(([g, k]) => Math.floor((heldOf(ctx, p, g) * SHIPWORK.worksShare) / k)),
    );
  if (batches < 1)
    return {
      ...none,
      why: `Its stores hold too few ${[...ins.keys()].map((g) => GOODS[g]!.name).join(" and ")} to make machines of`,
    };
  const made = batches * per;
  return {
    made,
    tools: batches * (ins.get(G.tools) ?? 0),
    coal: batches * (ins.get(G.coal) ?? 0),
    unrest: Math.min(0.3, (SHIPWORK.worksUnrest * 10 * made) / shipNeeds()),
    why: null as string | null,
    recipe,
    batches,
  };
}

/** Machines bought of the realms met and at peace, a share of each one's, the sworn (at half) and the richest first. */
function buyPlan(ctx: PopulationContext, p: Polity, short: number) {
  const diplomacy = diplomacyOf(ctx.world),
    wars = warsOf(ctx.world),
    sellers: { from: Polity; has: number; price: number }[] = [];
  for (const r of politiesOf(ctx.world).living()) {
    if (r.ref === p.ref || !diplomacy.get(p.ref, r.ref) || wars.between(p.ref, r.ref)) continue;
    const has = Math.floor(machinesOfRealm(ctx, r) * SHIPWORK.sellShare);
    if (has < 1) continue;
    const sworn = !!diplomacy.get(p.ref, r.ref)?.pact;
    sellers.push({
      from: r,
      has,
      price: GOODS[G.machines]!.value * (sworn ? SHIPWORK.swornShare : 1),
    });
  }
  sellers.sort((a, b) => a.price - b.price || b.has - a.has || (a.from.ref < b.from.ref ? -1 : 1));
  let purse = spareOf(ctx, p),
    left = short,
    grain = 0;
  const lots: { from: Polity; n: number; grain: number }[] = [];
  for (const s of sellers) {
    if (left < 1 || purse < s.price) break;
    const k = Math.floor(Math.min(left, s.has, purse / s.price));
    if (k < 1) continue;
    const g = Math.ceil(k * s.price);
    lots.push({ from: s.from, n: k, grain: g });
    left -= k;
    purse -= g;
    grain += g;
  }
  const made = short - left,
    sworn = lots.some((l) => l.grain < l.n * GOODS[G.machines]!.value);
  if (!sellers.length)
    return {
      lots,
      made: 0,
      grain: 0,
      sworn,
      why: "No realm you have met and are at peace with has machines to sell",
    };
  if (made < 1)
    return {
      lots,
      made: 0,
      grain: 0,
      sworn,
      why: "Its people eat all the grain they have: none is spare to pay with (beyond three years' bread)",
    };
  return { lots, made, grain, sworn, why: null as string | null };
}

/** The whole realm bent to a ship's machines: up to a share of all it asks a word, at its wealth and its lands' peace. */
function bendPlan(ctx: PopulationContext, p: Polity, short: number) {
  const known = (id: string) => p.members.some((c) => knows(ctx, c, id)),
    none = { made: 0, wealth: 0, unrest: 0 };
  if (!known("factories") && !known("sea-works"))
    return {
      ...none,
      why: "No land of your realm knows the making of machines in works (factories) yet",
    };
  const realms = politiesOf(ctx.world);
  if (p.members.some((c) => realms.discontent(c).level > SHIPWORK.bendMost))
    return {
      ...none,
      why: "Its lands are too sore to be bent again: let their unrest ease first",
    };
  const made = Math.min(short, Math.ceil(shipNeeds() * SHIPWORK.bendShare));
  if (made < 1) return { ...none, why: "It lacks no machines" };
  const part = made / (shipNeeds() * SHIPWORK.bendShare);
  return {
    made,
    wealth: SHIPWORK.bendWealth * part,
    unrest: SHIPWORK.bendUnrest * part,
    why: null as string | null,
  };
}

/** Machines made in a realm's own works, its grain paying twice their worth: so many, for so much grain. */
function makePlan(ctx: PopulationContext, p: Polity, short: number) {
  const known = (id: string) => p.members.some((c) => knows(ctx, c, id));
  if (!known("factories") && !known("sea-works"))
    return {
      made: 0,
      grain: 0,
      why: "No land of your realm knows the making of machines in works (factories) yet",
    };
  const price = GOODS[G.machines]!.value * SHIPWORK.makePrice,
    purse = spareOf(ctx, p),
    made = Math.floor(Math.min(short, purse / price));
  if (made < 1)
    return {
      made: 0,
      grain: 0,
      why: "Its people eat all the grain they have: none is spare to pay with (beyond three years' bread)",
    };
  return { made, grain: Math.ceil(made * price), why: null as string | null };
}

/** Why a ruler's word toward a ship cannot be given (null: it can). */
export function shipProblem(ctx: PopulationContext, args: unknown): string | null {
  const bad = rulerProblem(ctx.world, args);
  if (bad) return bad;
  const a = args as Partial<ShipArgs>,
    p = politiesOf(ctx.world).get(a.realm!)!;
  if (!(SHIP_WORDS as readonly unknown[]).includes(a.word)) return "there is no such word";
  const v = shipVerbs(ctx, p).find(
    (x) => x.word === a.word && (a.craft === undefined || x.args.craft === a.craft),
  );
  if (!v) return "your realm does not lack that now";
  return v.why;
}

/** Teach a peopled world its rulers' words toward a ship: "reign.ship". */
export function installShipwork(world: World, ctx: () => PopulationContext): void {
  world.defineCommand({
    type: "reign.ship",
    validate: (args) => shipProblem(ctx(), args),
    apply: (command, t) => {
      const c = ctx(),
        a = command.args as ShipArgs,
        p = politiesOf(world).get(a.realm)!,
        v = shipVerbs(c, p).find(
          (x) => x.word === a.word && (a.craft === undefined || x.args.craft === a.craft),
        )!,
        from = v.args.from ? politiesOf(world).get(v.args.from as Ref) : undefined,
        year = yearOfMoment(t),
        markets = marketsOf(world),
        emit = (data: Record<string, unknown>) =>
          world.events.emit({
            type: SHIPWORK_EVENTS.did.type,
            subjects: [p.ref, ...(from ? [from.ref] : [])],
            place: c.provinces.get(p.seat)?.ref ?? cellRef(0, p.seat),
            causes: [{ ref: command.id, role: "agent", weight: 1 }],
            data: { by: p.ruler.name, realm: realmName(p), word: a.word, ...data },
          });
      switch (v.word) {
        case "bring":
        case "send":
        case "take":
        case "find": {
          const id = v.args.craft!,
            pr = openTo(c, p.seat).find((x) => x.id === id)!,
            gift = giftOf(c, p);
          if (v.word === "bring") takeFrom(c, p, G.grain, gift * SHIPWORK.bringShare);
          if (v.word === "send" && from) {
            const sworn = !!diplomacyOf(world).get(p.ref, from.ref)?.pact,
              grain = takeFrom(c, p, G.grain, gift * (sworn ? SHIPWORK.swornShare : 1));
            markets.of(from.seat).move("in", G.grain, grain);
          }
          if (v.word === "take") spendWealth(c, p, SHIPWORK.takeWealth);
          if (v.word === "find") spendWealth(c, p, SHIPWORK.findWealth);
          const event = emit({ craft: id, ...(from ? { from: realmName(from) } : {}) });
          giveLore(c, p.seat, pr, event);
          if (v.word === "send" && from)
            diplomacyOf(world).remember(p.ref, from.ref, {
              name: "a gift they sent for a craft",
              value: 0.1,
              year,
              source: event,
            });
          if (v.word === "take" && from && diplomacyOf(world).get(p.ref, from.ref))
            diplomacyOf(world).remember(from.ref, p.ref, {
              name: "a craft they stole",
              value: SHIPWORK.takeRegard,
              year,
              source: event,
            });
          if (v.word === "find") stir(world, p, SHIPWORK.findUnrest, event);
          return;
        }
        case "fly": {
          const f = flight(c, p)!,
            store = spaceOf(world),
            prog = store.program(p.ref);
          spendMachines(c, p, f.cost);
          const event = world.events.emit({
            type: SPACE_EVENTS[f.next].type,
            importance: store.first[f.next] ? 4 : 6,
            place: cellRef(0, p.seat),
            subjects: [p.ref],
            causes: [{ ref: command.id, role: "agent", weight: 1 }],
            data: {
              realm: p.town,
              speed: Math.round(f.launcher!.speed * 10) / 10,
              engine: f.launcher!.propulsion.id,
              stages: f.launcher!.stages,
              cost: Math.round(f.cost),
              year,
            },
          });
          prog[f.next] = event;
          prog.launches++;
          if (!store.first[f.next]) store.first[f.next] = event;
          return;
        }
        case "works": {
          const w = worksPlan(c, p, Math.max(0, Math.ceil(shipNeeds() - machinesOfRealm(c, p))));
          if (!w.made) return;
          for (const [g, k] of w.recipe!.inputs) takeFrom(c, p, g, w.batches! * k);
          markets.of(p.seat).move("made", G.machines, w.made);
          const event = emit({ machines: w.made });
          stir(world, p, w.unrest, event);
          return;
        }
        case "buy": {
          const b = buyPlan(c, p, Math.max(0, Math.ceil(shipNeeds() - machinesOfRealm(c, p))));
          let got = 0,
            paid = 0;
          for (const l of b.lots) {
            const g = takeFrom(c, p, G.grain, l.grain),
              m = takeFrom(c, l.from, G.machines, l.n);
            markets.of(l.from.seat).move("in", G.grain, g);
            markets.of(p.seat).move("in", G.machines, m);
            got += m;
            paid += g;
          }
          emit({
            machines: got,
            grain: paid,
            from: b.lots.length === 1 ? realmName(b.lots[0]!.from) : `${b.lots.length} realms`,
          });
          return;
        }
        case "sail": {
          sailOnWord(c, p, command.id);
          return;
        }
        case "bend": {
          const d = bendPlan(c, p, Math.max(0, Math.ceil(shipNeeds() - machinesOfRealm(c, p))));
          if (!d.made) return;
          // (Its machines for the ship aside: the rest of its made wealth goes to the toil.)
          spendWealth(c, p, d.wealth, G.machines);
          markets.of(p.seat).move("made", G.machines, d.made);
          const event = emit({ machines: d.made });
          stir(world, p, d.unrest, event);
          return;
        }
        case "make": {
          const m = makePlan(c, p, Math.max(0, Math.ceil(shipNeeds() - machinesOfRealm(c, p))));
          if (!m.made) return;
          takeFrom(c, p, G.grain, m.grain);
          markets.of(p.seat).move("made", G.machines, m.made);
          const event = emit({ machines: m.made, grain: m.grain });
          stir(world, p, SHIPWORK.makeUnrest, event);
          return;
        }
      }
    },
  });
}
