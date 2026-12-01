// A world with people (Phase 1): the home planet, and a first people in the
// province that suits them best — warm enough, watered, rich in what can be
// gathered — whose choice is itself a recorded decision the explainer can open.
import { seatsBy } from "../space/far-read.ts";
import { installMotion } from "../planet/motion.ts";
import { installCrops } from "../ecology/crops.ts";
import { installExchange } from "../ecology/exchange.ts";
import { installStands } from "../ecology/stands.ts";
import { installDiet } from "./diet.ts";
import { installFires } from "../planet/fires.ts";
import { installFloods } from "../planet/floods.ts";
import { installStorms } from "../planet/storms.ts";
import { installRivers } from "../planet/rivers.ts";
import { installStrains } from "../health/strains.ts";
import { installTaboos } from "../belief/taboo.ts";
import { installLineage } from "../ecology/lineage.ts";
import {
  World,
  YEAR,
  apportion,
  hashString,
  seedName,
  type Ref,
  type Rng,
  type Seed,
} from "../../kernel/index.ts";
import { BIOME, cellRef, type HomeWorld } from "../../gen/index.ts";
import {
  FEMALE,
  G,
  LOW_SEAS_REACH,
  MALE,
  OCC,
  PEOPLING_PLENTY,
  peoplingMade,
  type LifeHistory,
  type Medium,
} from "../../rules/index.ts";
import { peopleLife } from "./life.ts";
import { seatKnown } from "./entered.ts";
import { MarketStore } from "../economy/market.ts";
import { EnergyStore } from "../economy/energy.ts";
import { installMoney } from "../money/money.ts";
import { installCommerce } from "../trade/trade.ts";
import { installSociety } from "../society/society.ts";
import { installUnderworld } from "../order/underworld.ts";
import { installGroups } from "../order/groups.ts";
import { installInstitutions } from "../order/institutions.ts";
import { installGroupHand } from "../order/grouphand.ts";
import { installNotables } from "../notable/notables.ts";
import { installFaithHeads } from "../belief/heads.ts";
import { installSentences } from "../order/sentences.ts";
import { installIdeas } from "../ideas/ideas.ts";
import { installWorks } from "../ideas/works.ts";
import { installPilgrims } from "../ideas/pilgrims.ts";
import { installAbroad } from "../culture/abroad.ts";
import "../notable/heads.ts";
import { installEconomy } from "../economy/systems.ts";
import { installCanals } from "../economy/canals.ts";
import { installActs } from "../acts/acts.ts";
import { installGreatActs } from "../acts/great.ts";
import { clusterOf } from "../space/voyages.ts";
import { installHand } from "../hand/hand.ts";
import {
  CultureStore,
  bodyWays,
  cradleWays,
  driftedWays,
  landShift,
  landWays,
  type Ways,
} from "../culture/culture.ts";
import { foundLanguages, installLanguages } from "../culture/languages.ts";
import { installAir } from "../climate/air.ts";
import { installSpace } from "../space/space.ts";
import { installPolities } from "../polity/polity.ts";
import { installBelief } from "../belief/belief.ts";
import { installLore } from "../lore/lore.ts";
import { installLetters } from "../lore/letters.ts";
import { installCultureSweep } from "../culture/sweep.ts";
import { installLessons } from "../lore/lessons.ts";
import { installDiplomacy } from "../diplomacy/diplomacy.ts";
import { installWar } from "../war/war.ts";
import { installOrder } from "../order/order.ts";
import { installCities } from "../city/city.ts";
import { installTowns } from "../town/fabric.ts";
import { installAsks } from "../town/asks.ts";
import { installManaged } from "../town/managed.ts";
import { installLost } from "../lore/lost.ts";
import { installRights } from "../lore/rights.ts";
import { installMaterials } from "../lore/materials.ts";
import { installLocalActs } from "../acts/local.ts";
import { installPossession } from "../hand/possess.ts";
import { installLife } from "../hand/life.ts";
import { installPeopleActs } from "../acts/peoples.ts";
import { installPersonActs } from "../acts/person.ts";
import { installDisasters } from "../acts/disasters.ts";
import { installWild } from "../acts/wild.ts";
import { installSwitches } from "../acts/switches.ts";
import { installWaysActs } from "../acts/ways.ts";
import { installNatureActs } from "../acts/natures.ts";
import { installBrushes } from "../acts/brush.ts";
import { installOrderActs } from "../order/acts.ts";
import { installReign } from "../order/reign.ts";
import { installRoles } from "../court/roles.ts";
import { installGodHand } from "../order/godhand.ts";
import { installShipwork } from "../order/shipwork.ts";
import { installHealth, installHealthActs } from "../health/health.ts";
import { installSummon } from "../space/summon.ts";
import { installFrontier } from "../frontier/install.ts";
import { installMix } from "./mix.ts";
import { installHeredity } from "./heredity.ts";
import { installCarried } from "./carried.ts";
import { installCredit, installCreditActs } from "../credit/credit.ts";
import { installFinance } from "../finance/finance.ts";
import { installStrife, installStrifeActs } from "../strife/strife.ts";
import { installCharters } from "../order/charter.ts";
import { installCourts } from "../court/court.ts";
import { installDesigns } from "../design/design.ts";
import { installEcology } from "../ecology/ecology.ts";
import { installSeas } from "../ecology/seas.ts";
import { installWoods } from "../ecology/woods.ts";
import { installHerds } from "../ecology/herds.ts";
import { installDroving } from "../ecology/droving.ts";
import { installLodes } from "../economy/worked.ts";
import { makePlanetWorld, homePlanet, type PlanetWorldOptions } from "../planet/store.ts";
import { Province, capacity, livable, row } from "./model.ts";
import { HistoryStore, PopulationStore, SettlementStore } from "./stores.ts";
import {
  POPULATION_EVENTS,
  installPopulation,
  populationContext,
  provinceCapacity,
} from "./systems.ts";

/** A population pyramid for a young people: shares of each age band. */
const PYRAMID = [0.16, 0.13, 0.12, 0.1, 0.17, 0.13, 0.09, 0.05, 0.03, 0.02];

/** The fewest the first people can be. */
export const FIRST_PEOPLE = 240;
/**
 * When the chronicle opens on the cradle, its people have lived there for ages and
 * filled close to half of what its wild feeds.
 */
export const CRADLE_FULLNESS = 0.45;

/** The province the first people live in: where their lineage rose to thought (gen/biosphere.ts). */
export function chooseHome(g: HomeWorld): number {
  if (!g.life.people) throw new Error("no land fit for people on this world");
  return g.life.people.cell;
}

/**
 * What a peopled world's history keeps: everything for twenty years; for ever, the
 * chronicle (what mattered enough to be told: a famine, a war, a town founded) and all
 * it cites, whatever its own weight; and what the stores still hold — the roads, the
 * lore, each land's belief and ways, the moves within living memory, and every memory
 * of anyone met. An ordinary dry year no famine followed is let go, so history grows
 * with what mattered, not with every year.
 */
export const PEOPLED_RETENTION = {
  window: 20 * YEAR,
  chronicle: 4,
  // The tombstones of what was forgotten, for a long lifetime: while anyone lives who could have been told of it. (Kept two
  // centuries, they were a quarter of a million in a world at 1,500, 47 MB of its memory and a share of its save, for what
  // nothing kept still cites: what a store cites it pins.)
  tombstones: 80 * YEAR,
  // And the chronicle thins with age: after four centuries only what mattered more, after
  // twelve only the greatest (reckoned every quarter-millennium).
  aging: {
    every: 250 * YEAR,
    steps: [
      { after: 400 * YEAR, chronicle: 5 },
      { after: 1200 * YEAR, chronicle: 6 },
    ],
  },
} as const;

export type PopulationWorldOptions = PlanetWorldOptions & {
  /**
   * Where the chronicle opens: "cradle", the first people in one province (Phase 1's
   * slice); or "spread", after a generated prehistory in which foraging bands have
   * spread across the land around the cradle (docs/architecture §7: prehistory is
   * generated, not ticked).
   */
  readonly start?: "cradle" | "spread";
};

/** The generated prehistory: how far the bands have spread, and how thinly. */
export const SPREAD = {
  /** Steps across the land from the cradle (between provinces): as far as land reaches. */
  rings: 1000,
  /** A step between provinces, in the steps of the fine grid their ways drift by. */
  stride: 3.2,
  /** Of what a province's wild food could feed, the share its bands number. */
  density: 0.05,
  /** The fewest people a band's province holds. */
  least: 20,
} as const;

/** Set a province's people: a young people's pyramid, the grown foraging. */
function people(p: Province, n: number, life: LifeHistory, grown: number = OCC.forager): void {
  apportion(n, PYRAMID).forEach((k, b) => {
    const [women, men] = apportion(k, [1, 1]);
    const occupation = life.bands[b]! >= life.adulthood ? grown : OCC.dependent;
    p.counts.set(row(FEMALE, b), occupation, women!);
    p.counts.set(row(MALE, b), occupation, men!);
  });
}

/**
 * Every place the bands reached from `from` in their own medium (land, shore or the
 * shallow seas): its cell, its steps away, and the place they came from. They cross a
 * strait of the other medium (water for a land people, land for a people of the water)
 * `reach` provinces wide — one, or more while the seas are low (Phase 28) — at a step
 * for each and one more.
 */
function landAround(
  g: HomeWorld,
  from: number,
  rings: number,
  medium: Medium,
  reach = 1,
): [number, number, number][] {
  const dist = new Map<number, number>([[from, 0]]),
    parent = new Map<number, number>([[from, from]]),
    queue = [from],
    habitable = (n: number) => livable(g, n, medium),
    // A land people crosses a strait of water; a people of the water swims a reach of
    // barren deep sea or goes round a neck of land; one of the shore, either.
    crossable = (n: number) => medium !== "land" || g.tectonics.elevation[n]! <= 0;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i]!,
      d = dist.get(c)!;
    if (d >= rings) continue;
    const next: [number, number][] = [];
    for (let k = g.grid.offsets[c]!; k < g.grid.offsets[c + 1]!; k++) {
      const n = g.grid.neighbours[k]!;
      if (dist.has(n)) continue;
      if (habitable(n)) next.push([n, d + 1]);
      else if (crossable(n)) {
        // Over the strait: the land beyond it, as far over as the bands could cross.
        let over = [n];
        const seen = new Set(over);
        for (let w = 1; w <= reach && over.length > 0; w++) {
          const further: number[] = [];
          for (const s of over)
            for (let j = g.grid.offsets[s]!; j < g.grid.offsets[s + 1]!; j++) {
              const m = g.grid.neighbours[j]!;
              if (!dist.has(m) && habitable(m)) next.push([m, d + 1 + w]);
              else if (w < reach && !seen.has(m) && !habitable(m) && crossable(m)) {
                seen.add(m);
                further.push(m);
              }
            }
          over = further;
        }
      }
    }
    for (const [n, far] of next.sort((a, b) => a[0] - b[0] || a[1] - b[1]))
      if (!dist.has(n) && far <= rings) {
        dist.set(n, far);
        parent.set(n, c);
        queue.push(n);
      }
  }
  return queue.map((c) => [c, dist.get(c)!, parent.get(c)!]);
}

/** The generated prehistory: where the people rose, the lands their bands reached and how many lived in each. */
export type Spread = {
  readonly home: number;
  readonly medium: Medium;
  /** Each land reached, in the order the bands came: its cell, its steps away, the land they came from. */
  readonly lands: readonly (readonly [number, number, number])[];
  /** How many lived in each at the chronicle's opening. */
  readonly sizes: readonly number[];
};

/**
 * The bands' spread from the cradle over the land before the chronicle (pure): the lands they
 * reached, nearest first, and how thickly they lived there — as the acts laid on the peopling
 * made it (Phase 28): further over the straits while the seas were low, the more or the fewer
 * in a kind age or a hard one.
 */
export function spreadOf(g: HomeWorld, text: string): Spread {
  const home = chooseHome(g),
    medium = g.life.people?.body.medium ?? "land",
    made = peoplingMade(text),
    appetite = peopleLife(g).appetite,
    density = SPREAD.density * (made.age ? PEOPLING_PLENTY[made.age] : 1),
    lands = landAround(g, home, SPREAD.rings, medium, made.seasLow ? LOW_SEAS_REACH : 1),
    sizes = lands.map(([c]) =>
      Math.max(SPREAD.least, Math.round((capacity(g, c, medium).forage * density) / appetite)),
    );
  return { home, medium, lands, sizes };
}

/**
 * Each land's ways and speech at the chronicle's opening (pure but for the draws, which are
 * keyed): drifted from those of the land its bands came from, the more the further they went —
 * kin peoples live near each other, and speak alike. `from` is what they came with.
 */
export function openingWays(
  source: { readonly rng: Rng },
  lands: Spread["lands"],
  cradle: Ways,
  from: Ref | null,
  stride: number = SPREAD.stride,
  /** The world they spread over: each land they came to draws their ways as the one they left did not (absent: none does). */
  g?: HomeWorld,
): Map<number, Ways> {
  const ways = new Map<number, Ways>([[cradle.cell, cradle]]),
    ring = new Map(lands.map(([cell, r]) => [cell, r])),
    medium = g?.life.people?.body.medium ?? "land",
    appetite = g ? peopleLife(g).appetite : 1,
    body = g ? bodyWays(g.life.people?.body) : null;
  for (const [cell, r, back] of lands)
    if (cell !== cradle.cell) {
      // (What their body and the land they left make of them: their ways are drawn back to it as they go.)
      const left = g && body ? landWays(g, back, medium, appetite) : null;
      ways.set(
        cell,
        driftedWays(
          source,
          ways.get(back)!,
          cell,
          (r - ring.get(back)!) * stride,
          from,
          g ? landShift(g, back, cell, medium, appetite) : undefined,
          left ? left.map((x, k) => 0.5 + body![k]! + x) : undefined,
        ),
      );
    }
  return ways;
}

/**
 * The ways the first people rose with: as their body and their cradle make them, where the world is given (keyed on the
 * world's name: its acts change them only through what they change).
 */
export function firstWays(home: number, text: string, from: Ref | null, g?: HomeWorld): Ways {
  const lean = g
    ? (() => {
        const body = bodyWays(g.life.people?.body),
          land = landWays(g, home, g.life.people?.body.medium ?? "land", peopleLife(g).appetite);
        return body.map((x, k) => x + land[k]!);
      })()
    : undefined;
  return cradleWays(home, hashString(`culture ${seedName(text)}`), from, lean);
}

/** The most of what a land feeds, sown and gathered, that a settled people read from afar is seated at. */
const SETTLED_FULL = 0.5;

/**
 * A people read from another star seated on its world (a world entered, rules/far.ts): as many as were read, in the
 * lands nearest their cradle (the spread's own order, the cradle first). The rest of their world, where they are too
 * few to fill it, lies open before them. Any other people's spread is as it falls.
 */
function readSpread(
  g: HomeWorld,
  s: Spread,
  far: HomeWorld["far"],
): Pick<Spread, "lands" | "sizes"> {
  if (!far || far.people === undefined) return s;
  // What each land holds at the most. Bands, as the land feeds them wild. A people read past its camps is a settled
  // one: where they are many, each land's share of them by what it feeds sown and gathered, and never more than a
  // part of that (SETTLED_FULL: a land filled to its last field starves in its first poor year).
  let most: readonly number[] = s.sizes;
  if (far.stage !== "camps") {
    const appetite = peopleLife(g).appetite,
      feeds = s.lands.map(([c]) => {
        const k = capacity(g, c, s.medium);
        return (k.farm + k.forage) / appetite;
      }),
      all = feeds.reduce((a, b) => a + b, 0),
      share = Math.min(SETTLED_FULL, far.people / Math.max(1, all));
    most = feeds.map((f, i) => Math.max(s.sizes[i]!, Math.round(f * share)));
  }
  // (Land by land outward until all who were read have a land; the last holds who is left, where they are a band.)
  const sizes: number[] = [];
  let left = Math.max(SPREAD.least, far.people);
  for (let n = 0; n < s.lands.length && left >= SPREAD.least; n++) {
    const here = Math.min(most[n]!, left);
    sizes.push(here);
    left -= here;
  }
  return { lands: s.lands.slice(0, sizes.length), sizes };
}

/** The lands a world's people open its chronicle on (a world entered: the lands its people were seated on). Pure. */
export function seatedCells(g: HomeWorld, text: string): number[] {
  return readSpread(g, spreadOf(g, text), g.far).lands.map(([cell]) => cell);
}
/**
 * How many a world entered can seat its people on at the most, however many were read: every land of their spread at
 * its part of what it feeds (readSpread). Pure.
 */
export function seatsAtMost(g: HomeWorld, text: string): number {
  if (!g.far) return 0;
  return readSpread(g, spreadOf(g, text), {
    ...g.far,
    people: Number.MAX_SAFE_INTEGER,
  }).sizes.reduce((a, b) => a + b, 0);
}
seatsBy(seatedCells, seatsAtMost);

export function makePopulationWorld(seed: Seed, options: PopulationWorldOptions = {}): World {
  const world = makePlanetWorld(seed, { retention: PEOPLED_RETENTION, ...options });
  const provinces = world.register(new PopulationStore()),
    history = world.register(new HistoryStore());
  world.register(new SettlementStore());
  const markets = world.register(new MarketStore());
  world.register(new EnergyStore());
  world.addPinner(() => provinces.pinned());
  world.addPinner(() => markets.pinned());
  world.addPinner(() => history.pinned());
  installPopulation(world);
  installEconomy(world);
  // (Canals a realm digs where the trade saved is more than the work: economy/canals.ts.)
  installCanals(world, () => populationContext(world));
  // The god's acts on provinces; inspiration grants the next way of life a people lacks.
  installActs(
    world,
    homePlanet(world).generated.grid.count,
    (cell) => (provinces.get(cell)?.total() ?? 0) > 0,
    (cell, event) => {
      // The next way of life the land allows: sowing where a wild grain grows near (or a
      // garden where the soil holds one), herding where a beast that can be tamed lives
      // near, then smelting.
      const p = provinces.get(cell)!,
        life = homePlanet(world).generated.life,
        grid = homePlanet(world).generated.grid,
        near = (of: Int16Array) => {
          if (of[cell]! >= 0) return true;
          for (let k = grid.offsets[cell]!; k < grid.offsets[cell + 1]!; k++)
            if (of[grid.neighbours[k]!]! >= 0) return true;
          return false;
        };
      if (
        !p.knowsCultivation &&
        (near(life.seedGrass) || provinceCapacity(populationContext(world), cell).farm > 0)
      ) {
        p.knowsCultivation = true;
        p.cultivation = event;
        return "cultivation";
      }
      if (p.knowsCultivation && !p.herding && near(life.herdBeast)) {
        p.herding = event;
        return "herding";
      }
      const m = markets.of(cell);
      if (!m.metalworking) {
        m.metalworking = event;
        return "metalworking";
      }
      return null;
    },
  );

  // The great acts: on the whole world, and on its star or another within reach.
  installGreatActs(
    world,
    homePlanet(world).generated.planet.ref as Ref,
    (ref) =>
      ref === homePlanet(world).generated.star.ref || clusterOf(world).some((s) => s.ref === ref),
  );
  installHand(world);
  installPolities(world, () => populationContext(world));
  installBelief(world, () => populationContext(world));
  installLetters(world, () => populationContext(world));
  installCultureSweep(world, () => populationContext(world));
  installLore(world, () => populationContext(world));
  installRights(world, () => populationContext(world));
  installLessons(world, () => populationContext(world));
  installLost(world, () => populationContext(world));
  installMaterials(world, () => populationContext(world));
  installDiplomacy(world, () => populationContext(world));
  installWar(world, () => populationContext(world));
  installOrder(world, () => populationContext(world));
  installHealth(world, () => populationContext(world));
  installTaboos(world, () => populationContext(world));
  installStrains(world, () => populationContext(world));
  installCredit(world, () => populationContext(world));
  installFinance(world, () => populationContext(world));
  installMoney(world, () => populationContext(world));
  installCommerce(world, () => populationContext(world));
  installSociety(world, () => populationContext(world));
  // (The underworld: protection, smuggling, the street and the badge, sim/order/underworld.ts.)
  installUnderworld(world, () => populationContext(world));
  // (Groups: the general layer of collective action, sim/order/groups.ts.)
  installGroups(world, () => populationContext(world));
  installInstitutions(world, () => populationContext(world));
  // (Notable people: who a people notice, their kind read off what they did, sim/notable/notables.ts.)
  installNotables(world, () => populationContext(world));
  // (A faith's head and the faith against a ruler; those a court sentences and holds: 2026-11-22.)
  installFaithHeads(world, () => populationContext(world));
  installSentences(world, () => populationContext(world));
  // (Things of the mind: schools of thought, sim/ideas.)
  installIdeas(world, () => populationContext(world));
  installWorks(world, () => populationContext(world));
  installPilgrims(world, () => populationContext(world));
  // (Peoples abroad: who of another people lives in a land, sim/culture/abroad.ts.)
  installAbroad(world, () => populationContext(world));
  installStrife(world, () => populationContext(world));
  // (What a realm writes down of its rule, and does with it: sim/order/charter.ts.)
  installCharters(world, () => populationContext(world));
  installCourts(world, () => populationContext(world));
  installCities(world, () => populationContext(world));
  installTowns(world, () => populationContext(world));
  installLocalActs(world, () => populationContext(world));
  installAsks(world, () => populationContext(world));
  // (A town managed by one who has entered it: town mode. Nothing kept until an order is given.)
  installManaged(world, () => populationContext(world));
  installPossession(world, () => populationContext(world));
  installLife(world, () => populationContext(world));
  installPeopleActs(world, () => populationContext(world));
  installPersonActs(world, () => populationContext(world));
  installDisasters(world, () => populationContext(world));
  installWild(world, () => populationContext(world));
  installSwitches(world);
  installWoods(world, () => populationContext(world));
  installHerds(world, () => populationContext(world));
  installDroving(world, () => populationContext(world));
  installLineage(world, () => populationContext(world));
  installLodes(world, () => populationContext(world));
  installWaysActs(world, () => populationContext(world));
  installNatureActs(world, () => populationContext(world));
  installBrushes(world, () => populationContext(world));
  installOrderActs(world, () => populationContext(world));
  installReign(world, () => populationContext(world));
  installGroupHand(world, () => populationContext(world));
  installRoles(world, () => populationContext(world));
  installGodHand(world, () => populationContext(world));
  // (A ruler's words toward a ship, Live a Line's stars: none runs unless given.)
  installShipwork(world, () => populationContext(world));
  installHealthActs(world, () => populationContext(world));
  installCreditActs(world, () => populationContext(world));
  installStrifeActs(world, () => populationContext(world));
  installDesigns(world, () => populationContext(world));
  installEcology(world, () => populationContext(world));
  // (The open sea's stock, shared by the lands on each reach of it: sim/ecology/seas.ts.)
  installSeas(world, () => populationContext(world));
  installLanguages(world, () => populationContext(world));
  installAir(world, () => populationContext(world));
  installMotion(world);
  // (The sweep, Nature lane: crops tamed and carried, kinds of want, the fires below, rivers in flood.)
  installCrops(world, () => populationContext(world));
  installExchange(world, () => populationContext(world));
  installStands(world);
  installDiet(world, () => populationContext(world));
  installFires(world, () => populationContext(world));
  installFloods(world, () => populationContext(world));
  installStorms(world, () => populationContext(world));
  installRivers(world);
  installSpace(world, () => populationContext(world));
  installSummon(world, () => populationContext(world));
  installFrontier(world, () => populationContext(world));
  // (More than one people on a world: shares by people on the lands that hold them. Nothing on a world of one.)
  installMix(world, () => populationContext(world));
  installHeredity(world, () => populationContext(world));
  installCarried(world);

  const g = homePlanet(world).generated;
  if (!g.life.people) {
    // No lineage rose to thought here: a world to watch — its seas, its weather, its wild
    // — with no one in it.
    const culture = world.register(new CultureStore());
    world.addPinner(() => culture.pinned());
    return world;
  }
  const home = chooseHome(g),
    medium = g.life.people?.body.medium ?? "land",
    cap = capacity(g, home, medium),
    apes = g.life.species[g.life.people!.species]!,
    grass = g.life.seedGrass[home]!,
    // As many as the wild feeds, by the appetite of their bodies.
    appetite = peopleLife(g).appetite,
    first = Math.max(FIRST_PEOPLE, Math.round((CRADLE_FULLNESS * cap.forage) / appetite));
  const decision = world.decisions.record({
    rule: "people.origin",
    subject: g.planet.ref as Ref,
    outcome: { cell: home },
    score: cap.forage / Math.max(1, cap.areaKm2),
    threshold: 0,
    factors: [
      {
        name: `where the ${apes.name} arose`,
        value: 1,
        contribution: 1,
        source: { ref: apes.ref as Ref, role: "trigger", weight: 1 },
      },
      {
        name: "beasts to hunt",
        value: g.life.diversity[home]!,
        contribution: 0.5,
        source: { ref: cellRef(0, home), role: "enabler", weight: 1 },
      },
      {
        name: "wild grain to gather",
        value: grass >= 0 ? g.life.species[grass]!.seed : 0,
        contribution: grass >= 0 ? 0.4 : 0,
        source:
          grass >= 0
            ? { ref: g.life.species[grass]!.ref as Ref, role: "enabler", weight: 1 }
            : null,
      },
      {
        name: "fresh water",
        value: g.water.river[home] ?? 0,
        contribution: g.water.river[home] ? 0.5 : 0,
        source: null,
      },
    ],
  });
  const origin = world.events.emit({
    type: POPULATION_EVENTS.origin.type,
    place: cellRef(0, home),
    causes: [{ ref: decision, role: "trigger", weight: 1 }],
    data: { people: first },
  });
  const culture = world.register(new CultureStore());
  world.addPinner(() => culture.pinned());
  // (Keyed on the world's name: the acts laid on its dawn change its ways only through what they
  // change of its people and land.)
  const cradle = firstWays(home, seed.text, origin, g);
  culture.set(cradle);
  if (options.start !== "spread") {
    people(provinces.add(new Province(home, 0, origin)), first, peopleLife(g));
    foundLanguages(world, [[home, home]], origin);
    // They bring half a year's food.
    markets.of(home).move("carriedIn", G.wild, first * 6);
    return world;
  }
  // The ages before the chronicle: bands spread from the cradle across the land.
  const { lands, sizes } = readSpread(g, spreadOf(g, seed.text), g.far),
    // (A settled people read from afar: its grown at its fields, a year's bread in its stores.)
    settled = !!g.far && g.far.stage !== "camps" && g.far.people !== undefined;
  const spread = world.events.emit({
    type: POPULATION_EVENTS.spread.type,
    place: cellRef(0, home),
    causes: [{ ref: origin, role: "trigger", weight: 1 }],
    data: { provinces: lands.length, people: sizes.reduce((a, b) => a + b, 0) },
  });
  const ways = openingWays(world, lands, cradle, spread, homePlanet(world).generated.stride, g);
  lands.forEach(([cell], i) => {
    people(
      provinces.add(new Province(cell, 0, cell === home ? origin : spread)),
      sizes[i]!,
      peopleLife(g),
      settled && capacity(g, cell, medium).farm > 0 ? OCC.farmer : OCC.forager,
    );
    if (settled) markets.of(cell).move("carriedIn", G.grain, sizes[i]! * 12);
    else markets.of(cell).move("carriedIn", G.wild, sizes[i]! * 6);
    if (cell !== home) culture.set(ways.get(cell)!);
  });
  foundLanguages(
    world,
    lands.map(([cell, , from]) => [cell, from]),
    spread,
  );
  // (A world of another star entered: its lands open knowing what its people were read to have.)
  if (g.far) seatKnown(populationContext(world), home, g.far, spread);
  return world;
}
