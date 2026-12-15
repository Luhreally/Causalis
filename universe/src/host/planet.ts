// The planet universes: "earth" (the earthlike prior) and "alien" (the open prior).
// The globe view's frame carries the planet's fields once — they do not change
// until people change them — and the page colours them by whichever lens is on.
import type { SwitchStore } from "../sim/index.ts";
import {
  underworldOf,
  brushPreview,
  actsOf,
  agentName,
  airOf,
  beliefOf,
  BLESSING,
  capacity,
  citiesOf,
  civilizationsNear,
  cultureOf,
  DEITIES,
  designsOf,
  diplomacyOf,
  hostOf as hostMen,
  frontier,
  grainLost,
  handOf,
  homePlanet,
  interestsOf,
  LANGUAGE_EVENTS,
  languagesOf,
  loreOf,
  makePopulationWorld,
  marketGoodRef,
  marketsOf,
  opposedTo,
  PERSON_TRAITS,
  PIOUS_BLESSING,
  politiesOf,
  siegeOf,
  populationContext,
  powerOf,
  farReadNext,
  prepareSites,
  rainShift,
  realmName,
  regionOf,
  siteGround,
  relationRef,
  sitesReady,
  smokeIn,
  spaceOf,
  starSitesOf,
  starWarsOf,
  tameNow,
  USES,
  warsOf,
  STRIKE_YEARS,
  wildsOf,
  WAR_EVENTS,
  laneLawOf,
  laneMapOf,
  lessonsOf,
  useIn,
  orderOf,
  HOLD_EVENTS,
  worldLaws,
} from "../sim/index.ts";
import {
  GROUP_KINDS,
  FOODS,
  G,
  GOODS,
  OCCUPATIONS,
  depositProcessOn,
  designWords,
  roleWord,
} from "../rules/index.ts";
import {
  BIOME_NAMES,
  BOUNDARY,
  livingIn,
  DEPOSIT_KINDS,
  WATER,
  cellRef,
  CLUSTER_LY,
  clusterStars,
  foreignPlanets,
  makeGalaxy,
  offworldSite,
  type GalaxyStar,
  refineRegion,
  tongueLikeness,
  tongueName,
  generateHomeWorld,
  provinceWorld,
  type HomeWorld,
  type Region,
  type Tongue,
  spotRef,
  starAgeGyr,
  type ProvinceWorld,
  worldChemistry,
  depositMaking,
} from "../gen/index.ts";
import { EARTHLIKE, OPEN, landsOf, makingsOf, skyOf, type Prior } from "../rules/index.ts";
import {
  Rng,
  YEAR,
  finish,
  hashString,
  mix,
  parseRef,
  rulesetId,
  seedFromText,
  yearOfMoment,
  type Ref,
  type Seed,
  type World,
} from "../kernel/index.ts";
import {
  groupWords,
  folkRef,
  governmentWords,
  principleName,
  standingWords,
  kept,
  landWords,
  observer,
  priceWords,
  waysRef,
  waysWords,
  why,
} from "../causal/index.ts";
import type {
  ClusterPlan,
  ClusterStar,
  HostKinds,
  SkyState,
  StarPage,
  SystemPlan,
  WarsMap,
  GenesisPlan,
  SeedLife,
  WarRaid,
  StrikeEntry,
  WrittenAsk,
} from "../bridge/index.ts";
import { floraPack } from "../bridge/index.ts";

/** The most garrisons the globe shows at the seats of realms at peace (Phase 12 M110). */
const GARRISONS = 48;
import { glanceSeed, readSeed } from "./can.ts";
import type { Universe } from "./host.ts";
import { OBSERVE_QUERIES } from "./observe.ts";
import { banksNext } from "./sites.ts";
import { PAGE_QUERIES } from "./pages.ts";
import { KIN_QUERIES } from "./kin.ts";
import {
  alertsOf,
  answersOf,
  breakdownOf,
  pageOf,
  placeOf,
  stageOf,
  tipOf,
  worldFirstsNow,
  type Counted,
} from "./inspect/index.ts";
import { linesWere } from "./inspect/townlife.ts";
import { annalsIndex, annalsRead, runTold } from "./inspect/annals.ts";
import { believesAny } from "./inspect/lessons.ts";
import {
  toldBase,
  toldForget,
  toldGone,
  toldList,
  toldWarm,
  toldWays,
  yearTold,
} from "./inspect/told.ts";
import { ANNALS_SEARCH_QUERIES } from "./inspect/annals-search.ts";
import { askedKey, townOffers } from "./inspect/asks.ts";
import { MAP_QUERIES } from "./map.ts";
import { POSSESS_QUERIES } from "./possess.ts";
import { LIFE_QUERIES } from "./life.ts";
import { REIGN_QUERIES } from "./reign.ts";
import { townPlan } from "./town.ts";
import { FILLING_QUERIES } from "./filling.ts";
import { TRADE_QUERIES } from "./trade.ts";
import { NATION_QUERIES } from "./nations.ts";
import { STAR_LENS_QUERIES } from "./starlens.ts";
import { TOUR_QUERIES } from "./tour.ts";
import {
  COLONY_QUERIES,
  colonyGrowth,
  colonyMoments,
  colonyLook,
  installColonyTowns,
  sealedPlan,
} from "./colony.ts";
import { STARFIGHT_QUERIES } from "./starfight.ts";
import { HOME_QUERIES, homePlanReader, planDrawn } from "./home.ts";
import { LEADER_QUERIES, withFigures } from "./leaders.ts";
import { BAR_QUERIES } from "./bar.ts";
import { writtenIndex, writtenRead } from "./inspect/written.ts";
import { WEALTH_QUERIES } from "./wealth.ts";
import { installYears } from "./years.ts";
import { installPlaces, settleOf } from "./place.ts";
import { installSaga, sagaQueries } from "./saga.ts";
import { placeQueries } from "./placeplan.ts";
import { placeModeQueries } from "./placewatch.ts";
import { placeStoryQueries } from "./placestory.ts";
import { placeInspectQueries } from "./placeinspect.ts";
import { placePastQueries } from "./placepast.ts";
import { placeHoursQueries } from "./placehours.ts";
import { placeHandQueries } from "./placehand.ts";
import { placeAreaQueries } from "./placeareas.ts";
import { placeSquadQueries } from "./placesquads.ts";
import { placeStandinQueries } from "./placestandins.ts";
import { placeGateQueries } from "./placevisitors.ts";
// (Fights seen on the street, U13: loading it is what puts blows off to the hour the two meet.)
import { placeFightQueries } from "./placefight.ts";
// (Killings in the town, U14: loading it is what has the town's share of its land's killings lived in it.)
import { placeKillingQueries } from "./placekilling.ts";
import { placeTownQueries } from "./placeneighbours.ts";
import { placeOverlayQueries } from "./placeoverlay.ts";
import { HELD_QUERIES } from "./held.ts";
import { SEARCH_QUERIES } from "./search.ts";
import { takenWordsOf, type NamesArg } from "./names.ts";
import { realmColor, faithColor, languageColor } from "./colors.ts";
import { hostKinds, realmArms } from "./arms.ts";
import { landHeart, villagePlan } from "./village.ts";
import { withWounds, woundedTowns } from "./wounds.ts";
import { landPlan } from "./land.ts";
import { campNear } from "./camp.ts";
import { NATIVES_QUERIES, folkOfTown, folkTownPlan } from "./natives.ts";
import { jumpPlan } from "./lanes.ts";
import { LANDFALL_QUERIES } from "./landfall.ts";
import { battleNear, battleOutcome } from "./battle.ts";
import { battleRoll } from "./roll.ts";
import { armBorne } from "./inspect/arm.ts";
import { landTitle } from "./inspect/names.ts";
import { campaignOf, warsOfAge } from "./campaign.ts";
import { landReadings } from "./lenses.ts";
import { UNDERWORLD_QUERIES } from "./inspect/underworld.ts";
import { STREET_FIGHT_QUERIES } from "./inspect/streetfight.ts";
import { SEA_FIGHT_QUERIES } from "./inspect/seafight.ts";
import { genesisOf } from "./genesis.ts";
import { TRAIT_LOOK } from "./inspect/folk.ts";
import { actsMap, landSky, paletteLand } from "./acts.ts";
import { fireShadow } from "./inspect/fire.ts";
import { tilesUnderWoods, woodsFrame, woodsMap } from "./inspect/woods.ts";
import { landFlora } from "./flora.ts";
import { warmthMap } from "./inspect/warmth.ts";
import { landHerds } from "./inspect/herds.ts";
import { FAR_QUERIES } from "./far.ts";
import { ENTER_QUERIES } from "./enter.ts";
import { groundMap, spotGround } from "./inspect/ground.ts";
import { worldGlobe } from "./worlds.ts";
import { foreignGlobe, foreignSystem, galaxyPlan, starPage, starsNear } from "./galaxy.ts";
import { peoplesSky, visitsNow } from "./peoples.ts";
import { mirrorsOfSky } from "./past.ts";
import { peopleFigure } from "./folk.ts";
import {
  kindOn,
  liquidOn,
  lifelessWhy,
  seedKind,
  spotBiome,
  spotSwing,
  spotWarmth,
} from "./kinds.ts";
import { lookMeta } from "./biochem.ts";
import { knownWorld, unknownCells } from "./known.ts";

/** The home world's own ring, where it has one (rules/rings.ts): its edges in its radii, and what it is of. */
function homeRing(g: HomeWorld): { ring?: NonNullable<SystemPlan["bodies"][number]["ring"]> } {
  const r = g.system.bodies.find((b) => b.kind === "home")?.ring;
  return r ? { ring: { inner: r.inner, outer: r.outer, at: r.at, ice: r.ice } } : {};
}

const BOUNDARY_WORDS = ["none", "converging", "spreading", "sliding"];

/** The newest strikes from the air the world remembers, newest first: the sheet's rows, asked only
 *  while it is open (a long war's hundreds would be words no one reads, sent for nothing). */
const STRIKE_ROWS = 40;
function strikeList(world: World): StrikeEntry[] {
  const wars = warsOf(world),
    realms = politiesOf(world),
    ctx = populationContext(world),
    year = Math.floor(world.now / YEAR),
    named = (ref: string) => {
      const r = realms.get(ref as Ref);
      return r ? realmName(r) : "a realm gone";
    },
    all = wars.allStrikes(),
    out: StrikeEntry[] = [];
  for (let k = all.length - 1; k >= 0 && out.length < STRIKE_ROWS; k--) {
    const s = all[k]!,
      war = wars.get(s.war),
      by = war ? (s.side === 0 ? war.attacker : war.defender) : null,
      on = war ? (s.side === 0 ? war.defender : war.attacker) : null,
      town = ctx.settlements.get(s.town);
    out.push({
      event: s.event,
      kind: s.great ? "great" : s.kind === "rocket" ? "rocket" : "raid",
      year: s.year,
      town: s.town,
      name: town?.name ?? "a town gone",
      by: by ? named(by) : "a realm gone",
      on: on ? named(on) : "a realm gone",
      war: s.war,
      flyers: s.flyers,
      dead: s.dead,
      homes: s.homes,
      watchable: !!town && town.population > 0 && year - s.year < STRIKE_YEARS,
    });
  }
  return out;
}

function globeFrame(world: World) {
  // The globe shows the world as generated (the fine grid); each cell carries its province.
  const pw = homePlanet(world).generated,
    g = pw.fine,
    n = g.grid.count,
    deposit = new Int16Array(n).fill(-1);
  for (const d of g.deposits) deposit[d.cell] = DEPOSIT_KINDS.indexOf(d.kind);
  return {
    key: homePlanet(world).surfaceKey,
    meta: {
      surfaceKey: homePlanet(world).surfaceKey,
      frequency: g.grid.frequency,
      plates: g.tectonics.plates.map((p) => ({ continental: p.continental })),
      depositKinds: DEPOSIT_KINDS,
      biomeNames: BIOME_NAMES,
      // (Its kind, for the colours of its seas and land: Phase 56.)
      kind: kindOn(g),
      ...liquidOn(g),
      // (Its life's colours, where they are not Earth's green: Phase 57.)
      ...lookMeta(g),
      // (Its own ring, where a moon of its was torn: drawn about its globe.)
      ...homeRing(pw),
      // (A people of the water's lands are its sea, not its ground: what their lenses paint.)
      ...(pw.life.people?.body.medium === "water" ? { undersea: true } : {}),
    },
    arrays: {
      elevation: Float32Array.from(g.tectonics.elevation),
      temperature: Float32Array.from(g.climate.temperature),
      precipitation: Float32Array.from(g.climate.precipitation),
      biome: Uint8Array.from(g.climate.biome),
      plate: Uint8Array.from(g.tectonics.plate),
      river: Uint8Array.from(g.water.river),
      lake: Uint8Array.from(g.water.lake),
      deposit: Uint8Array.from(deposit, (v) => (v < 0 ? 255 : v)),
      province: Int32Array.from(pw.provinceOf),
      diversity: Uint8Array.from(g.life.diversity),
    },
  };
}

/** A province's region: the same one its villages are sited on (a pure function of the world). */
// (A home's page opened from afar reads its town as the view would: Lives L6.)
homePlanReader((world, town) => {
  const folkHere = folkOfTown(world, town);
  if (folkHere) return planDrawn(world, folkTownPlan(world, folkHere, 8, 120));
  return planDrawn(
    world,
    withFigures(
      world,
      withWounds(world, sealedPlan(world, villagePlan(world, town as Ref, undefined, 120))),
    ),
  );
});

export function region(world: World, province: number): Region {
  const g = homePlanet(world).generated;
  if (
    !Number.isInteger(province) ||
    province < 0 ||
    (province >= g.grid.count && !siteGround(world, province))
  )
    throw new Error(`no province ${province}`);
  return regionOf(populationContext(world), province);
}

function regionFrame(world: World, focus: string | null) {
  const pw = homePlanet(world).generated,
    g = pw.fine,
    center = focus ? parseRef(focus as Ref).b : 0,
    r = region(world, center),
    ground = siteGround(world, center),
    middle = pw.centre[center]!,
    deposit = new Uint8Array(r.size * r.size).fill(255);
  for (const d of r.deposits) deposit[d.tile] = DEPOSIT_KINDS.indexOf(g.deposits[d.deposit]!.kind);
  // A land of another body (Phase 64): its own world's ground, and how warm each tile of it is.
  if (ground)
    return {
      key: `${r.ref}:${homePlanet(world).surfaceKey}`,
      meta: {
        ref: r.ref,
        surfaceKey: `${r.ref}:${homePlanet(world).surfaceKey}`,
        center,
        size: r.size,
        tileKm: r.tileKm,
        lat: (ground.world.grid.lat[ground.hall]! * 180) / Math.PI,
        lon: (ground.world.grid.lon[ground.hall]! * 180) / Math.PI,
        colony: colonyLook(world, center),
      },
      arrays: {
        elevation: Float32Array.from(r.elevation),
        biome: Uint8Array.from(r.biome),
        water: Uint8Array.from(r.water),
        fertility: new Uint8Array(r.size * r.size),
        deposit,
        warm: Float32Array.from(r.temperature),
      } as Record<string, Float32Array | Uint8Array | Int32Array>,
    };
  // (Its woods as they stand now: E1. Its map is sent again when they have moved a twentieth.)
  const woods = tilesUnderWoods(world, center, r.biome, r.water, r.precipitation, r.size);
  return {
    key: `${r.ref}:${homePlanet(world).surfaceKey}:${woods.key}`,
    meta: {
      ref: r.ref,
      surfaceKey: `${r.ref}:${homePlanet(world).surfaceKey}`,
      woods: woods.key,
      woodsRatio: woods.ratio,
      woodsParched: woods.parched,
      // (A people of the water's: what grows on their land is on its seabed. view/flora.ts.)
      ...(populationContext(world).medium === "water" ? { floraUndersea: true } : {}),
      center,
      size: r.size,
      tileKm: r.tileKm,
      lat: (g.grid.lat[middle]! * 180) / Math.PI,
      lon: (g.grid.lon[middle]! * 180) / Math.PI,
      kind: kindOn(g),
      ...liquidOn(g),
      ...lookMeta(g),
    },
    arrays: {
      elevation: Float32Array.from(r.elevation),
      biome: woods.biome,
      water: Uint8Array.from(r.water),
      fertility: Uint8Array.from(r.fertility, (f) => Math.round(f * 255)),
      deposit,
      // Each tile's spot of the globe's grid: what the globe shows there is shown here too (M95).
      parent: Int32Array.from(r.parent),
      // (What grows on each tile, read from its warmth, rain, height, water, soil and woods: bridge/biome.ts.)
      flora: floraPack(landFlora(world, center, r, woods)),
    },
  };
}

const WATER_WORDS = ["", "the sea", "a river", "a lake"];

export function tile(world: World, center: number, t: number) {
  const g = homePlanet(world).generated.fine,
    r = region(world, center);
  if (!Number.isInteger(t) || t < 0 || t >= r.size * r.size) throw new Error(`no tile ${t}`);
  const d = r.deposits.find((x) => x.tile === t),
    deposit = d ? g.deposits[d.deposit]! : null;
  return {
    tile: t,
    x: t % r.size,
    y: Math.floor(t / r.size),
    tileKm: r.tileKm,
    elevation: r.elevation[t]!,
    // (In true degrees, and its seas its liquid's: Phase 56.)
    temperature: spotWarmth(g, r.temperature[t]!),
    precipitation: r.precipitation[t]!,
    biome: spotBiome(g, BIOME_NAMES[r.biome[t]!]!),
    water: WATER_WORDS[r.water[t]!],
    fertility: r.fertility[t]!,
    // Its ground (Phase 15 M124): the rock under it, the soil over it. (A colony's has no spot of the
    // home world's under it: Phase 64.)
    ground: siteGround(world, center) ? null : spotGround(world, r.parent[t]!, r.biome[t]!),
    parent: siteGround(world, center) ? null : spotRef(0, r.parent[t]!),
    deposit: deposit
      ? {
          ref: deposit.ref,
          kind: deposit.kind,
          richness: deposit.richness,
          process: deposit.process,
        }
      : null,
    sea: r.water[t] === WATER.sea,
  };
}

export function province(world: World, cell: number) {
  const ctx = populationContext(world),
    p = ctx.provinces.get(cell);
  if (!p) return null;
  return {
    cell,
    ref: p.ref,
    people: p.total(),
    byOccupation: OCCUPATIONS.map((name, o) => ({ name, count: p.occupation(o) })).filter(
      (x) => x.count > 0,
    ),
    fed: p.fed,
    food: marketsOf(world).get(cell)?.food(FOODS) ?? 0,
    farming: p.knowsCultivation,
    settledYear: p.settledYear,
    arrival: p.arrival,
    cultivation: p.cultivation,
    villages: ctx.settlements.seenIn(cell).length,
    folk: folkRef(cell),
    ways: waysOf(world, cell),
    realm: realmOf(world, cell),
    faith: faithOf(world, cell),
    // What lives wild there (not those hunted out of it): the lineages that can be tamed
    // or sown first.
    wild: livingIn(homePlanet(world).generated.life, cell)
      .filter((s) => !wildsOf(ctx, cell).lost.includes(s.index))
      .sort(
        (a, b) =>
          Number(tameNow(world, b)) - Number(tameNow(world, a)) ||
          // (And its hunters before the rest.)
          Number(b.niche === "hunter") - Number(a.niche === "hunter") ||
          (a.name < b.name ? -1 : 1),
      )
      .map((s) => ({ name: s.name, ref: s.ref, tame: tameNow(world, s), niche: s.niche })),
    herding: p.herding,
    // Its living world: the wild, the forest and the soil against what they were.
    ecology: (() => {
      const w = wildsOf(ctx, cell),
        g = homePlanet(world).generated;
      return {
        wild: w.wild,
        forest: w.forest,
        soil: w.soil,
        firstForest: w.firstForest,
        thinned: w.thinned,
        cleared: w.cleared,
        worn: w.worn,
        lost: w.lost.map((i) => ({
          name: g.life.species[i]!.name,
          ref: g.life.species[i]!.ref,
          niche: g.life.species[i]!.niche,
        })),
        // Its hunters (M77): the lineage, how many against what the game once kept, and
        // whether they take from the flocks.
        hunters:
          w.hunter >= 0 && !w.lost.includes(w.hunter)
            ? {
                name: g.life.species[w.hunter]!.name,
                ref: g.life.species[w.hunter]!.ref,
                stock: w.hunters,
              }
            : null,
        flocksTaken: w.flocksTaken,
        // The web's other levels (M84): its small game, small hunters, scavengers, fish.
        small: w.small,
        lesser:
          w.lesserOf >= 0 && !w.lost.includes(w.lesserOf)
            ? {
                name: g.life.species[w.lesserOf]!.name,
                ref: g.life.species[w.lesserOf]!.ref,
                stock: w.lesser,
              }
            : null,
        scavengers:
          w.scavengerOf >= 0 && !w.lost.includes(w.scavengerOf)
            ? {
                name: g.life.species[w.scavengerOf]!.name,
                ref: g.life.species[w.scavengerOf]!.ref,
                stock: w.carrion,
              }
            : null,
        fish: w.fish < 0 ? null : w.fish,
        grainLost: grainLost(w),
        multiplied: w.multiplied,
        grainEaten: w.grainEaten,
        fishFew: w.fishFew,
      };
    })(),
    // Their works and power: what drives their crafts, the fuel and machines they make.
    industry: (() => {
      const m = marketsOf(world).get(cell),
        last = m?.years.at(-1)?.ledger[0],
        d = designsOf(world).worksOf(p.ref);
      return {
        power: powerOf(ctx, cell),
        works: d ? { words: designWords(d.parts), ref: d.ref } : null,
        coal: last?.[G.coal] ?? 0,
        oil: last?.[G.oil] ?? 0,
        machines: last?.[G.machines] ?? 0,
        mine: m?.mine ?? null,
        well: m?.well ?? null,
        factory: m?.works ?? null,
        // (Its works stopped by a rocket's fall: W3.)
        idle:
          m && m.idleUntil > yearOfMoment(world.now)
            ? `Struck, and at a stand until year ${m.idleUntil}: it makes no machines, and nothing here runs by them.`
            : null,
        // The smoke in their air, and how the warming has moved their rain.
        smoke: smokeIn(ctx, cell),
        smoked: airOf(world).smokeOf(cell),
        rain: rainShift(ctx, cell),
        shifted: airOf(world).shiftOf(cell),
      };
    })(),
    // How they build, with the design that explains it (once one has been realized).
    house: (() => {
      const d = designsOf(world).of(p.ref);
      return d ? { words: designWords(d.parts), ref: d.ref } : null;
    })(),
    lore: loreOf(world)
      .of(cell)
      .reverse()
      .map(([id, k]) => ({ id, name: principleName(id, world), year: k.year, event: k.event })),
    years: ctx.history.yearsOf(cell).slice(-12),
  };
}

/** A province's market: each good's price, stock and year, with the ref that explains it. */
export function market(world: World, cell: number) {
  const ctx = populationContext(world),
    markets = marketsOf(world),
    m = markets.get(cell),
    p = ctx.provinces.get(cell);
  if (!m || !p) return null;
  const last = m.years.at(-1),
    line = (l: number, g: number) => last?.ledger[l]![g] ?? 0,
    town = ctx.settlements.seenIn(cell).find((s) => s.market);
  return {
    cell,
    year: last?.year ?? null,
    goods: GOODS.map((g, i) => ({
      id: g.id,
      name: g.name,
      ref: marketGoodRef(cell, i),
      ratio: m.price[i]! / g.value,
      words: priceWords(m.price[i]! / g.value),
      stock: m.stock[i]!,
      made: line(0, i),
      used: line(1, i),
      into: line(2, i),
      out: line(3, i),
    })).filter((g) => g.stock > 0 || g.made > 0 || g.used > 0 || g.into > 0),
    foodMonths: p.total() ? m.food(FOODS) / p.total() : 0,
    cover: {
      tools: m.toolCover / 10,
      clothing: m.clothingCover / 10,
      pottery: m.potteryCover / 10,
    },
    metalworking: m.metalworking,
    town: town ? { ref: town.ref, name: town.name, population: town.population } : null,
    trade: markets.flows
      .filter((f) => f.from === cell || f.to === cell)
      .map((f) => ({
        good: GOODS[f.good]!.name,
        count: f.count,
        out: f.from === cell,
        with: landWords(world, cellRef(0, f.from === cell ? f.to : f.from)),
      })),
  };
}

/** A province's years, for charts: its people, how well they ate, what food and tools cost. */
export function provinceHistory(world: World, cell: number) {
  const ctx = populationContext(world),
    m = marketsOf(world).get(cell);
  return {
    cell,
    people: folkRef(cell),
    years: ctx.history.yearsOf(cell).map((y) => ({
      year: y.year,
      population: y.population,
      fed: y.fed / 10,
    })),
    prices: (m?.series ?? []).map((y) => ({
      year: y.year,
      food: y.food / 1000,
      tools: y.tools / 1000,
    })),
  };
}

/** What history holds as mattering most, newest first, in words, with the world's people by year. */
export function chronicle(world: World, limit: number, types?: readonly string[]) {
  const ctx = populationContext(world),
    byYear = new Map<number, number>();
  for (const p of ctx.provinces.all())
    for (const y of ctx.history.yearsOf(p.cell))
      byYear.set(y.year, (byYear.get(y.year) ?? 0) + y.population);
  // What mattered most; or, asked for kinds of event, every one of those kinds held.
  const events = world.events
    .all()
    .filter((e) => (types ? types.includes(e.type) : e.importance >= 4))
    .slice(-limit)
    .reverse()
    .map((e) => ({
      ref: e.id,
      type: e.type,
      year: yearOfMoment(e.t),
      importance: e.importance,
      claim: why(world, e.id).claim,
    }));
  return {
    events,
    population: [...byYear.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([year, people]) => ({ year, people })),
  };
}

/** What a land believes, as the inspector shows it. */
export function faithOf(world: World, cell: number) {
  const store = beliefOf(world),
    b = store.of(cell),
    f = b.faith ? store.get(b.faith) : undefined;
  return f
    ? { ref: f.ref, name: f.name, deity: DEITIES[f.tenet], since: b.since, event: b.event }
    : null;
}

/** The realm a land belongs to, as the inspector shows it. */
export function realmOf(world: World, cell: number) {
  const realms = politiesOf(world),
    p = realms.of(cell);
  if (!p) return null;
  const grievance = realms.discontent(cell);
  return {
    ref: p.ref,
    name: realmName(p),
    lands: p.members.length,
    seat: p.seat === cell,
    government: governmentWords(p),
    ruler: p.ruler.name,
    since: p.ruler.since,
    grievance: grievance.level,
    cause: grievance.cause,
    tithe: Math.round(p.tribute * 100),
    // What its host fights with.
    host: (() => {
      const d = designsOf(world).of(p.ref);
      return d ? { words: designWords(d.parts), ref: d.ref } : null;
    })(),
    // Who holds sway, and what each most wants (with what it rests on).
    interests: interestsOf(populationContext(world), p, world.now)
      .filter((i) => i.sway >= 0.01)
      .sort((a, b) => b.sway - a.sway)
      .map((i) => {
        const top = [...i.demands].sort((a, b) => b.strength - a.strength)[0];
        return {
          group: i.group,
          sway: i.sway,
          want: top ? top.name : null,
          source: top?.source ?? null,
        };
      }),
    wars: warsOf(world)
      .fighting(p.ref)
      .map((w) => {
        const other = realms.get(w.attacker === p.ref ? w.defender : w.attacker)!;
        return {
          ref: w.ref,
          name: realmName(other),
          since: w.declared,
          attacking: w.attacker === p.ref,
        };
      }),
    neighbours: diplomacyOf(world)
      .of(p.ref)
      .map((r) => {
        const other = realms.get(r.a === p.ref ? r.b : r.a)!;
        return {
          ref: relationRef(r.a, r.b),
          name: realmName(other),
          standing: standingWords(r.opinion, !!r.pact),
          opinion: r.opinion,
        };
      })
      .sort((x, y) => y.opinion - x.opinion),
  };
}

/** A realm as a colour: its own hue, keyed by its ref. */

/** A people's ways and speech, for the inspector. */
export function waysOf(world: World, cell: number) {
  const w = cultureOf(world).get(cell);
  if (!w) return null;
  const store = languagesOf(world),
    l = store.of(cell),
    since = store.since(cell),
    shifted = since ? world.events.get(since) : undefined;
  return {
    ref: waysRef(cell),
    words: waysWords(w),
    kept: kept(w.tongue, populationContext(world).culture),
    // Names as their speech would give them.
    sounds: [7001, 7002, 7003].map((k) => tongueName(w.tongue, k)),
    language: l
      ? {
          ref: l.ref,
          name: l.name,
          family: store.familyName(l),
          first: l.family === l.index,
          dead: l.died !== null,
          // How like the language's common speech theirs is, in parts of a hundred.
          like: Math.round(100 * tongueLikeness(w.tongue, l.standard)),
          // When they took it up in place of another (the event), if they did.
          took:
            shifted?.type === LANGUAGE_EVENTS.shifted.type
              ? { event: shifted.id, year: yearOfMoment(shifted.t) }
              : null,
        }
      : null,
  };
}

/** A tongue as a colour: alike tongues, alike colours (each sound pulls the hue its own way). */
function tongueColor(t: Tongue): [number, number, number] {
  const fields = [t.onsets, t.vowels, t.codas, t.endings],
    c: [number, number, number] = [0, 0, 0];
  let bits = 0;
  fields.forEach((mask, f) => {
    for (let i = 0; i < 24; i++)
      if ((mask >>> i) & 1) {
        bits++;
        const h = finish(mix(0x7a11 + f, i), 5);
        c[0] += h & 0xff;
        c[1] += (h >>> 8) & 0xff;
        c[2] += (h >>> 16) & 0xff;
      }
  });
  // Spread the averages away from grey so neighbouring tongues read apart.
  return c.map((v) =>
    Math.max(0, Math.min(1, 0.5 + ((v / Math.max(1, bits) - 127.5) / 127.5) * 4)),
  ) as [number, number, number];
}

export function summary(g: HomeWorld) {
  const s = g.star,
    p = g.planet;
  return {
    prior: g.prior,
    star: {
      ref: s.ref,
      spectral: s.spectral,
      mass: s.mass,
      luminosity: s.luminosity,
      ageGyr: starAgeGyr(s),
    },
    planet: {
      ref: p.ref,
      mass: p.mass,
      gravity: p.gravity,
      orbitAu: p.orbitAu,
      yearDays: p.yearDays,
      dayHours: p.dayHours,
      // (One face held to its star, rules/locked.ts: it has no day.)
      locked: p.locked === true,
      tilt: p.tilt,
      meanTemperature: p.meanTemperature,
      oceanFraction: p.oceanFraction,
      plates: g.tectonics.plates.length,
    },
    deposits: g.deposits.length,
    cells: g.grid.count,
  };
}

/** A spot of the fine grid the observer picked on the globe, and the province it is part of. */
export function cell(pw: ProvinceWorld, c: number) {
  const g = pw.fine;
  if (!Number.isInteger(c) || c < 0 || c >= g.grid.count) throw new Error(`no place ${c}`);
  const t = g.tectonics,
    plate = t.plates[t.plate[c]!]!,
    d = g.deposits.find((x) => x.cell === c),
    chem = worldChemistry(pw);
  return {
    cell: c,
    province: pw.provinceOf[c]!,
    ref: spotRef(0, c),
    lat: (g.grid.lat[c]! * 180) / Math.PI,
    lon: (g.grid.lon[c]! * 180) / Math.PI,
    elevation: t.elevation[c]!,
    temperature: spotWarmth(g, g.climate.temperature[c]!),
    seasonality: spotSwing(g, g.climate.seasonality[c]!),
    precipitation: g.climate.precipitation[c]!,
    biome: spotBiome(g, BIOME_NAMES[g.climate.biome[c]!]!),
    plate: { ref: plate.ref, index: plate.index, continental: plate.continental },
    boundary: t.toBoundary[c]! <= 3 ? BOUNDARY_WORDS[t.boundary[c]!] : "none",
    river: g.water.river[c] === 1,
    lake: g.water.lake[c] === 1,
    // Phase 54: a world of its own chemistry names its own ores (on Earth, the very words).
    deposit: d
      ? {
          ref: d.ref,
          kind: roleWord(chem, d.kind),
          richness: d.richness,
          process: depositMaking(g, d),
        }
      : null,
  };
}

/** A town: its people, founding, market, the god's shrine and spring, and its city's quarters. */
export function settlementFacts(world: World, ref: string) {
  const s = populationContext(world).settlements.get(ref as Ref);
  if (!s) throw new Error(`no settlement ${ref}`);
  return {
    ref: s.ref,
    name: s.name,
    cell: s.cell,
    tile: s.tile,
    population: s.population,
    founded: s.founded,
    event: s.event,
    market: s.market,
    shrine: s.shrine ?? null,
    spring: s.spring ?? null,
    city: (() => {
      const c = citiesOf(world).get(s.ref);
      if (!c) return null;
      const quarters = USES.map((name, use) => ({
        name,
        blocks: c.uses.filter((u) => u === use).length,
      })).filter((q) => q.blocks && q.name !== "open");
      return { founded: c.founded, event: c.event, paved: c.paved, quarters };
    })(),
  };
}

/** Whether life arose on a home world, and a people; where none did, why, in a few words. */
export function seedLife(g: HomeWorld): SeedLife {
  const living = g.life.species.length > 0,
    peopled = !!g.life.people,
    t = Math.round(g.planet.meanTemperature);
  return {
    living,
    peopled,
    world: {
      star: g.star.spectral,
      kelvin: Math.round(g.star.temperature),
      gravity: Math.round(g.planet.gravity * 100) / 100,
      warmth: t,
      seas: Math.round(g.planet.oceanFraction * 100) / 100,
      ...seedKind(g),
    },
    // (Why none took hold, its seas its liquid's: Phase 56.)
    // (B4: a world whose living things are read from its numbers says why none of them rose.)
    words: peopled
      ? ""
      : living
        ? g.life.noPeople
          ? `life arose on it, but no people rose from it: ${g.life.noPeople}`
          : "life arose on it, but no people rose from it"
        : lifelessWhy(g),
  };
}

const RULES_FREQUENCY = 4;

function planetUniverse(name: string, prior: Prior): Universe {
  // (A world of its own chemistry's history changed with Phase 54 M222: its own ores, heats and arms.
  // Every world's changed with Phase 66, past its first years: ages past ours. And with F1: arms by what
  // they do, so worlds with no furnace have blades and guns of their own stuff. And with F2 and F3: heat, not
  // fire; no lists by kind. And with F4: rocky worlds read as any other, each turning aside where its numbers
  // shut the first way. And with W2: past its engines, wings, and war from the air; what the tree's roots
  // know crosses the sea. And with W3: past its rocketry, loads thrown. And with E1: woods that move, long ages of rain,
  // lodes that run out. And with Z1: herds that go somewhere, beasts people know, herds taken in war, a tree that goes on. And
  // with the lessons' second step: lessons of war and want that change how a people fights and stores, and how each realm is held
  // (who bears arms, who decides, how word moves, how it binds itself) moving with what befell it and others. And with a realm's
  // money and its fears: debt sold and refused, how wealth is owned, and each realm's fear of another's way, which its regard for
  // others, how it is held and its host read. And with the
  // lessons' third step: no lesson of rule written down; each realm's fortune measured year by year, and what it believes of each
  // of its numbers the association its evidence supports, its own and others' it could see. And with the round after: births that
  // answer to what a land has put by to see its reaping in; followed peoples read no further than their own worlds let them come;
  // a settler's upkeep reckoned from its own world's warmth and air; a methane world's wire lighting its homes; strife that reads
  // how wealth is held, debt owed to strangers and the lean month, and leaves what those who rose would have. And with the six
  // rounds after that: energy and the ground as stocks, a people's mind, money and the state, the planet in motion, lives read
  // whole, peoples among the stars alive in history, and order: powers, wants learned, elections, councils, spies, lands held
  // by force and the ground a battle is fought on. And with the sweep after: houses and who a ruler must pay, what a people
  // believes and makes, sieges and navies, cycles and cartels, a nature that moves in play, the galaxy's hazards, everyday
  // life and its institutions, what a stuff can do, the roofless, the underworld and the groups that form where a stake pays. And
  // with the release pass: a land breaks from its realm only as far as it has the means to, a land that throws off its holder
  // goes back to its own where it stands beside it, a beaten ruler's oath is held to by the beating, and a lordship of one town
  // long bound is taken in; and a town short of homes builds one year in three, with three years' hands.)
  const version = name === "alien" ? "alien-30" : `${name}-26`,
    make = (seed: Seed, frequency?: number) => {
      // The chronicle opens after a generated prehistory: bands across the land.
      const lands = landsOf(seed.text),
        world = makePopulationWorld(seed, {
          prior,
          start: "spread",
          ...(frequency ? { frequency } : {}),
          ...(lands ? { lands } : {}),
        });
      observer(world);
      // (Its colonies' towns as the eye reads them: Phase 64, nothing history holds.)
      installColonyTowns(world);
      // (Its realms' and lands' years, as they were, for the charts: read, no part of the rules.)
      installYears(world);
      // (Its towns entered, kept in detail: nothing of them until one is entered, no part of the rules. host/place.ts.)
      installPlaces(world);
      // (Its lines lived, Live a Line: nothing until one is, no part of the rules. host/saga.ts.)
      installSaga(world);
      return world;
    };
  let rules: string | null = null;
  return {
    name,
    version,
    defaultView: "globe",
    // The hand laid on a town is told who of it was of each thing going on there, by name, read now, before its people are
    // the hand's: the hand keeps it, and a save with it (host/inspect/townlife.ts). Whoever lays it, from whatever page.
    told: (world, type, args) => {
      // (A managed town's settling: what it did by its orders, as its place has kept it. Town mode.)
      if (type === "place.settle") {
        const town = (args as { town?: unknown } | null)?.town;
        return (typeof town === "string" ? settleOf(world, town) : null) ?? undefined;
      }
      if (type !== "hand.lay" || !args || typeof args !== "object" || "was" in args)
        return undefined;
      const village = (args as { village?: unknown }).village;
      if (typeof village !== "string" || !populationContext(world).settlements.get(village as Ref))
        return undefined;
      const was = linesWere(world, village);
      return was.length ? { ...args, was } : undefined;
    },
    // A farming land with no village yet will found one soon: work out its village sites early.
    idle: (world, still) => {
      const ctx = populationContext(world),
        next = ctx.provinces
          .all()
          .find(
            (p) =>
              p.knowsCultivation &&
              !ctx.settlements.seenIn(p.cell).length &&
              !sitesReady(ctx, p.cell),
          );
      // (Then each land's towns' banks, a land at a time: read before a town's page or its head's waits on every land's
      // map (host/sites.ts banksNext). And what each followed people's own world lets it come to, one people at a time:
      // read before a year of history has to wait on a far world's making. sim/space/far-read.ts. And while the world
      // stands still, one more land's heart.)
      if (!next) return banksNext(world) || farReadNext(world) || (still && warmHeart(world));
      prepareSites(ctx, next.cell);
      return true;
    },
    // Whether life arises on a seed's world (asked 2026-10-24: a world never seen "where the world
    // supports life"; one in ten freezes over lifeless): its home world made, and nothing more.
    life: (seed) => seedLife(generateHomeWorld(seed, prior)),
    lifeIn: (world) => seedLife(homePlanet(world).generated.fine),
    // What a seed's world allows of each age (Phase 65: "Can it?"): its home world made, and nothing run.
    reading: (seed) => {
      const fine = generateHomeWorld(seed, prior);
      return readSeed(fine, provinceWorld(fine, landsOf(seed.text)), seed, name, seedLife(fine));
    },
    glance: (seed, target) => glanceSeed(seed, prior, target),
    // (The same whatever the seed or the size: a few lands' world tells it for a fraction of the work.)
    ruleset: () => (rules ??= rulesetId(make(seedFromText("rules"), RULES_FREQUENCY), version)),
    build: (seed) => make(seed),
    frames: {
      globe: (world) => globeFrame(world),
      region: (world, interest) => regionFrame(world, interest.focus),
    },
    frameKey: (world, { view, focus }) => {
      const surface = homePlanet(world).surfaceKey;
      if (view === "globe") return surface;
      if (view !== "region") return undefined;
      const center = focus ? parseRef(focus as Ref).b : 0;
      const base = `${region(world, center).ref}:${surface}`;
      return siteGround(world, center) ? base : `${base}:${woodsFrame(world, center).key}`;
    },
    queries: {
      "brush.preview": (world, args) => {
        const { cells, provinces, atRisk, towns, seeded, spared } = brushPreview(
          populationContext(world),
          args,
        );
        return { cells, provinces, atRisk, towns, seeded, spared };
      },
      "brush.state": (world) => {
        const home = homePlanet(world),
          g = home.generated;
        return {
          count: home.brushStrokes().length,
          key: home.surfaceKey,
          centres: [...g.centre],
          ores: DEPOSIT_KINDS,
          realms: politiesOf(world)
            .living()
            .map((r) => ({ ref: r.ref, name: realmName(r) })),
          strokes: home.brushStrokes().slice(-16),
        };
      },
      "planet.summary": (world) => summary(homePlanet(world).generated.fine),
      /**
       * How fast this world runs on this device, and where its years' work goes (C3, asked 2026-11-12:
       * "to have even more control of performance and speed"): kept from the first time it is asked,
       * by system, its years a minute of work, and what it holds that costs it.
       */
      "speed.tally": (world) => speedTally(world),
      /** Who has learned what from what cost them (the lessons): each land and realm with a lesson, the most learned first. */
      "lessons.held": (world) => lessonsHeld(world),
      /** What a land knows, or a realm at its seat: the principles its lore holds (for the gates: words of means it has not are a defect). */
      "lessons.knows": (world, args) => {
        const ref = (args as { ref: string }).ref,
          cell = ref.startsWith("cell:0:")
            ? Number(ref.slice(7))
            : (politiesOf(world).get(ref as Ref)?.seat ?? null);
        return cell === null
          ? []
          : loreOf(world)
              .of(cell)
              .map(([id]) => id);
      },
      /** The living realms that learned of rule (sim/order/holds.ts): how many lessons each keeps, how many from another's fate, and the year of the last such told. */
      "holds.taught": (world) =>
        politiesOf(world)
          .living()
          .flatMap((p) => {
            const taught = orderOf(world)?.of(p.ref)?.taught ?? [],
              seen = taught.filter((x) => x.of),
              // (The last another's fate it told as a lesson, the Years say so; many are weighed and not told.)
              told = seen.find(
                (x) => x.event && world.events.get(x.event)?.type === HOLD_EVENTS.lesson.type,
              );
            return taught.length
              ? [
                  {
                    ref: p.ref,
                    taught: taught.length,
                    seen: seen.length,
                    year: told?.year ?? null,
                    // (Whether what it has seen leans it any way: its Learned tab draws its beliefs, else says it saw too little.)
                    believes: believesAny(world, p),
                  },
                ]
              : [];
          }),
      /** Each lesson some people of the world has taken up, and the year the first did. */
      "lessons.firsts": (world) =>
        (lessonsOf(world)?.firsts ?? []).map(([lesson, year]) => ({ lesson, year })),
      /** The stars within the cluster's reach of home. */
      "galaxy.cluster": (world): ClusterPlan => {
        const rng = new Rng(world.seed);
        return {
          radius: skyOf(world.seed.text)?.radius ?? CLUSTER_LY,
          stars: clusterOf(world).map((s) => clusterStar(s, rng)),
          // (Places in `stars`: the lanes' list has the home star first.)
          ...(laneLawOf(world).open
            ? {
                lanes: laneMapOf(world).lanes.map(
                  (l) => [l.a - 1, l.b - 1] as readonly [number, number],
                ),
              }
            : {}),
        };
      },
      /** The first jump (Phase 68). */
      "lanes.jump": (world) => jumpPlan(world),
      /** Arms past the greatest fire (W6). */
      ...FAR_QUERIES,
      /** Any star of the galaxy (the cluster's or beyond), and its worlds. */
      "galaxy.star": (world, args): StarPage => starPage(world, (args as { ref: string }).ref),
      // Another star's own system, to look at as the home star's is (M95).
      "galaxy.system": (world, args): SystemPlan =>
        foreignSystem(world, (args as { ref: string }).ref),
      /** The galaxy's shape, and the stars about a spot of it (M80). */
      "galaxy.plan": (world) => galaxyPlan(world),
      "galaxy.near": (world, args) => {
        const a = args as { x: number; y: number };
        return starsNear(world, a.x, a.y);
      },
      /** Visitors from another star at the home world's lands now (Phase 18 M134). */
      "peoples.visits": (world) => visitsNow(world),
      /** The peoples among the stars alone (M136), for another star's system while it is shown. */
      "peoples.sky": (world) => peoplesSky(world) ?? null,
      /** Who has reached the sky, and the colonies on the system's bodies. */
      "space.state": (world): SkyState => {
        const g = homePlanet(world).generated,
          ctx = populationContext(world),
          realms = politiesOf(world),
          space = spaceOf(world),
          year = (e: Ref | null) => (e ? Math.floor((world.events.get(e)?.t ?? 0) / YEAR) : null),
          founders = new Map<number, { realm: Ref; event: Ref; year: number }>();
        for (const p of space.all())
          for (const c of p.colonies)
            founders.set(c.cell, { realm: p.realm, event: c.event, year: c.year });
        const named = (ref: Ref | null) => {
          const r = ref ? realms.get(ref) : undefined;
          return r ? r.town : null;
        };
        return {
          // Every realm with anything in the sky: a satellite, a station, a colony.
          programs: space
            .all()
            .filter((p) => p.satellite || p.station || p.colonies.length)
            .map((p) => ({
              realm: p.realm,
              name: named(p.realm) ?? "a fallen realm",
              satellite: year(p.satellite),
              crew: year(p.crew),
              station: year(p.station),
              colonies: p.colonies.length,
            })),
          colonies: ctx.provinces
            .all()
            .filter((p) => (offworldSite(g, p.cell)?.body ?? -1) >= 0 && p.total() > 0)
            .map((p) => {
              const site = offworldSite(g, p.cell)!,
                f = founders.get(p.cell);
              return {
                cell: p.cell,
                body: site.body,
                site: site.site,
                people: p.total(),
                fed: p.fed,
                realm: named(realms.of(p.cell)?.ref ?? null),
                founder: named(f?.realm ?? null),
                founded: f?.year ?? p.settledYear,
                event: f?.event ?? p.arrival,
              };
            }),
          fleets: (() => {
            // Where each enemy lies: another people's star, or the star of a colony broken away.
            const civs = new Map(
                civilizationsNear(world, yearOfMoment(world.now)).map((c) => [
                  c.ref as string,
                  c.star,
                ]),
              ),
              colonies = new Map<string, string>();
            for (const [cell, s] of starSitesOf(world)?.all() ?? []) {
              const holder = realms.of(cell);
              if (holder) colonies.set(holder.ref, s.star);
            }
            return starWarsOf(world)
              .all()
              .map((w) => ({
                realm: named(w.realm) ?? w.realm,
                enemy: named(w.enemy) ?? w.enemy,
                realmRef: w.realm,
                enemyRef: w.enemy,
                strength: Math.round(w.strength * 10) / 10,
                star: civs.get(w.enemy) ?? colonies.get(w.enemy) ?? null,
                sailed: w.sailed,
                arrives: w.arrives,
                won: w.won,
                event: w.event,
              }));
          })(),
          ships: (starSitesOf(world)?.all() ?? []).map(([cell, s]) => ({
            cell,
            star: s.star,
            distance: s.distance,
            departed: s.departed,
            arrives: s.arrives,
            arrived: s.arrived !== null,
            people: ctx.provinces.get(cell)?.total() ?? 0,
            realm: named(realms.of(cell)?.ref ?? null),
            voyage: s.voyage,
          })),
          peoples: peoplesSky(world),
          ...mirrorsOfSky(world),
        };
      },
      /** The home star's system: the star, and every planet and moon with its orbit and ground. */
      // A body of the star's system made whole, to look at in depth (M81).
      "world.globe": (world, args) => {
        // A world of the home star's (by its ref), or of another star's (its place outward).
        const a = args as { ref?: string; star?: string; index?: number };
        return a.star !== undefined
          ? foreignGlobe(world, a.star, a.index ?? 0)
          : worldGlobe(world, a.ref ?? "");
      },
      "planet.system": (world): SystemPlan => {
        const g = homePlanet(world).generated,
          bodies = g.system.bodies;
        return {
          star: {
            ref: g.star.ref,
            spectral: g.star.spectral,
            mass: g.star.mass,
            luminosity: g.star.luminosity,
            temperature: g.star.temperature,
            ageGyr: starAgeGyr(g.star),
          },
          frostLine: g.system.frostLine,
          ...(g.laws && g.laws.gravity !== 1 ? { gravityLaw: g.laws.gravity } : {}),
          bodies: bodies.map((b) => ({
            ref: b.ref,
            designation: b.designation,
            kind: b.kind,
            around: bodies.findIndex((p) => p.ref === b.orbit.around),
            a: b.orbit.a,
            e: b.orbit.e,
            periapsis: b.orbit.periapsis,
            phase: b.orbit.phase,
            periodDays: b.orbit.periodDays,
            mass: b.mass,
            radius: b.radius,
            gravity: b.gravity,
            escape: b.escape,
            temperature: b.temperature,
            pressure: b.pressure,
            air: b.air,
            water: b.water,
            radiation: b.radiation,
            because: b.because,
            ...(b.ring
              ? {
                  ring: {
                    inner: b.ring.inner,
                    outer: b.ring.outer,
                    at: b.ring.at,
                    ice: b.ring.ice,
                  },
                }
              : {}),
          })),
        };
      },
      /** The air: its carbon, how much warmer the world is, and the event of the latest warming. */
      "planet.air": (world) => {
        const a = airOf(world).air;
        return { carbon: a.carbon, warming: a.warming, warmer: a.lastWarmer };
      },
      cell: (world, args) => cell(homePlanet(world).generated, (args as { cell: number }).cell),
      tile: (world, args) => {
        const a = args as { center: number; tile: number };
        return tile(world, a.center, a.tile);
      },
      // The wars of the year on the globe (M87): each side in its colour, where its host
      // marches from and for, and the battles fought lately.
      // The god's acts where they fall, for the globe to play them; a land as the palette
      // sees it (Phase 12 M106).
      "acts.map": (world) => actsMap(world),
      /** A land's sky (Phase 30 M162): its climate, this year's rain, the god's acts on it. */
      "land.sky": (world, args) => landSky(world, (args as { cell: number }).cell),
      // What a town can be asked, and whether what it was asked has moved (H1).
      "town.offers": (world, args) =>
        townOffers(world, (args as { ref: string }).ref, (args as { all?: boolean }).all === true),
      "town.asked": (world, args) => askedKey(world, (args as { ref: string }).ref),
      "woods.map": (world) => woodsMap(world),
      // (Every land's crime, for the underworld lens's crime view: asked only while it is shown.)
      ...UNDERWORLD_QUERIES,
      ...STREET_FIGHT_QUERIES,
      ...SEA_FIGHT_QUERIES,
      // (How far the god's warming has turned the world's ground: the globe draws its biomes by it.)
      "climate.warmth": (world, args) =>
        warmthMap(world, (args as { have?: number } | undefined)?.have),
      // A land's creatures, as its map draws them (Z1): read, never told back.
      "land.herds": (world, args) => landHerds(world, (args as { cell: number }).cell),
      // Every land's chief rock, for the Ground lens (Phase 15 M124).
      "ground.map": (world) => groundMap(world),
      "palette.land": (world, args) => paletteLand(world, (args as { cell: number }).cell),
      "wars.map": (world): WarsMap => {
        const pw = homePlanet(world).generated,
          grid = pw.fine.grid,
          realms = politiesOf(world),
          year = Math.floor(world.now / (365 * 86_400)),
          spot = (cell: number) => pw.centre[cell] ?? -1,
          near = (a: number, b: number) => {
            const p = grid.positions;
            return (
              p[a * 3]! * p[b * 3]! + p[a * 3 + 1]! * p[b * 3 + 1]! + p[a * 3 + 2]! * p[b * 3 + 2]!
            );
          },
          ctx = populationContext(world),
          // What its host is made of: its design's parts (M110), by their ids.
          hostOf = (ref: Ref): HostKinds | null => hostKinds(world, ref),
          side = (ref: Ref) => {
            const r = realms.get(ref)!;
            return {
              ref,
              name: realmName(r),
              color: realmColor(ref),
              // (Its counter's: the men it fields, and its arms.)
              fields: Math.round(hostMen(ctx, r)),
              arms: realmArms(world, ref),
              host: hostOf(ref),
            };
          };
        // (Its strikes from the air of the last two years: W2.)
        const raidsByWar = new Map<string, WarRaid[]>(),
          struck = warsOf(world).allStrikes();
        for (let k = struck.length - 1; k >= 0 && struck[k]!.year >= year - 2; k--) {
          const s = struck[k]!,
            list = raidsByWar.get(s.war) ?? [];
          list.push({
            town: s.town,
            name: ctx.settlements.get(s.town)?.name ?? "a town",
            year: s.year,
            side: s.side,
            flyers: s.flyers,
            dead: s.dead,
            homes: s.homes,
            event: s.event,
            cell: s.cell,
            // (Its way on the globe from the land it left to the land it fell on, each at its point of the globe's grid. Until
            // 2026-11-30 the lands' own numbers were taken for points: on the final pop-fix, 10d336ac, first light's rockets of
            // 450 from land 1679 to 3523 were drawn between two unrelated points, and gate 75 found none where they fell.)
            ...(s.kind === "rocket" &&
            s.from !== undefined &&
            spot(s.from) >= 0 &&
            spot(s.cell) >= 0
              ? { rocket: { from: spot(s.from), to: spot(s.cell) } }
              : {}),
            ...(s.great ? { great: true } : {}),
          });
          raidsByWar.set(s.war, list);
        }
        const wars = warsOf(world)
          .hot()
          .filter(
            (w) =>
              (w.ended === null || w.ended >= year - 1) &&
              realms.get(w.attacker) &&
              realms.get(w.defender),
          )
          .flatMap((w) => {
            const to = spot(w.prize);
            if (to < 0) return [];
            // The host sets out from the attacker's land nearest what it wants.
            let from = -1,
              best = -Infinity;
            for (const m of realms.get(w.attacker)!.members) {
              const s = spot(m);
              if (s < 0 || m === w.prize) continue;
              const k = near(s, to);
              if (k > best) {
                best = k;
                from = s;
              }
            }
            if (from < 0) return [];
            // Where it fights next, as things stand (M203): the land its attacker wants most now,
            // as history will choose it at the turn; and its land nearest that, where it musters.
            const a = realms.get(w.attacker)!,
              d = realms.get(w.defender)!,
              nextCell =
                w.ended === null && a.ended === null && d.ended === null
                  ? frontier(ctx, a, d)[0]
                  : undefined,
              next = nextCell === undefined ? null : spot(nextCell);
            let muster = from;
            if (next !== null && next >= 0) {
              let near0 = -Infinity;
              for (const m of a.members) {
                const s = spot(m);
                if (s < 0 || m === nextCell) continue;
                const k = near(s, next);
                if (k > near0) {
                  near0 = k;
                  muster = s;
                }
              }
            }
            const cells = new Map<number, number>();
            for (const c of [w.prize, nextCell, a.seat, d.seat, ...w.battles.map((b) => b.land)])
              if (c !== undefined && spot(c) >= 0) cells.set(spot(c), c);
            for (const m of a.members)
              if (spot(m) === muster || spot(m) === from) cells.set(spot(m), m);
            return [
              {
                ref: w.ref,
                attacker: side(w.attacker),
                defender: side(w.defender),
                from,
                to,
                next: next !== null && next >= 0 ? next : null,
                muster,
                seats: { attacker: spot(a.seat), defender: spot(d.seat) },
                places: [...cells].map(([s, c]) => ({ spot: s, name: landTitle(world, c, true) })),
                declared: w.declared,
                ended: w.ended,
                // (A seat is besieged by a victory there while its realm still holds it.)
                // (Where the world keeps the siege itself, that is it: a seat or a walled land, with how it stands. sim/war/siege.ts.)
                ...(() => {
                  const laid = w.ended === null ? siegeOf(world, w.ref) : null;
                  return laid && realms.of(laid.land)?.ref === w.defender
                    ? {
                        siegeNow: {
                          spot: spot(laid.land),
                          name: landTitle(world, laid.land, true),
                          since: laid.since,
                          months: Math.round(laid.months),
                          breach: Math.round(laid.breach * 100),
                          dead: laid.campDead + laid.townDead,
                        },
                      }
                    : {};
                })(),
                siege: (() => {
                  const laid = w.ended === null ? siegeOf(world, w.ref) : null;
                  if (laid && realms.of(laid.land)?.ref === w.defender) return spot(laid.land);
                  const seat = realms.get(w.defender)?.seat;
                  return w.ended === null &&
                    seat !== undefined &&
                    w.battles.some((b) => b.land === seat && b.won) &&
                    realms.of(seat)?.ref === w.defender
                    ? spot(seat)
                    : null;
                })(),
                battles: w.battles
                  .filter((b) => b.year >= year - 2)
                  .map((b) => ({
                    spot: spot(b.land),
                    year: b.year,
                    won: b.won,
                    ...(b.combat ? { rout: b.combat.rout } : {}),
                    fallen: b.fallen[0] + b.fallen[1],
                    ...(b.wounded ? { wounded: b.wounded[0] + b.wounded[1] } : {}),
                    event: b.event,
                    outcome: battleOutcome(world, b),
                    seat: b.seat ?? false,
                  })),
                ...(raidsByWar.has(w.ref) ? { raids: raidsByWar.get(w.ref)! } : {}),
              },
            ];
          });
        // The realms at peace, their garrisons at their seats (M110): the greatest first.
        const fighting = new Set(
            wars.flatMap((w) => (w.ended === null ? [w.attacker.ref, w.defender.ref] : [])),
          ),
          garrisons = realms
            .living()
            .filter((r) => !fighting.has(r.ref) && spot(r.seat) >= 0)
            .map((r) => ({ r, fields: Math.round(hostMen(ctx, r)) }))
            .sort((a, b) => b.fields - a.fields || (a.r.ref < b.r.ref ? -1 : 1))
            .slice(0, GARRISONS)
            .map(({ r, fields }) => ({
              realm: r.ref,
              name: realmName(r),
              color: realmColor(r.ref),
              spot: spot(r.seat),
              fields,
              host: hostOf(r.ref),
            }));
        // (Soldiers a seat has sent into a crime group's towns stand there too: escalation, sim/order/underworld.)
        const under = underworldOf(world);
        if (under)
          for (const r of realms.living())
            for (const o of under.of(r.ref)?.ops ?? [])
              if (o.ended === null)
                for (const c of o.lands)
                  if (spot(c) >= 0)
                    garrisons.push({
                      realm: r.ref,
                      name: `${realmName(r)}, sent against ${groupWords(o.name, GROUP_KINDS[o.kind])}`,
                      color: realmColor(r.ref),
                      spot: spot(c),
                      fields: Math.round(o.soldiers / Math.max(1, o.lands.length)),
                      host: hostOf(r.ref),
                    });
        return { year, garrisons, wars, body: peopleFigure(ctx.generated) };
      },
      // A world's beginning, for the genesis (M89): its deep ages, every lineage with the
      // age it arose and died in and its body, and the people that rose to thought; played on
      // a deep clock (Phase 24), and asked of a seed's text with acts laid on its dawn, the
      // world remade from them.
      genesis: (world, args): GenesisPlan =>
        genesisOf(world, (args as { seed?: string } | undefined)?.seed),
      // What its people know of their world, for the map to leave the rest dark (signals: host/known.ts).
      "known.lands": (world) => {
        // (A world no people stand on is no one's to know: nothing is left dark.)
        if (
          !homePlanet(world).generated.life.people ||
          !populationContext(world).provinces.all().length
        )
          return { share: 0, land: 0, by: "none", unknown: [] as number[], peopled: false };
        const k = knownWorld(world);
        return {
          share: k.share,
          land: k.land,
          by: k.by,
          unknown: unknownCells(world),
          peopled: true,
        };
      },
      "people.map": (world) => {
        const g = homePlanet(world).generated,
          medium = g.life.people?.body.medium ?? "land",
          markets = marketsOf(world),
          // (The deeper lenses' readings: unrest, strength, wealth, knowledge, growth — M108.)
          readings = landReadings(world);
        // The lands of the home world (lands on other bodies are shown with the sky).
        return populationContext(world)
          .provinces.all()
          .filter((p) => !offworldSite(g, p.cell))
          .map((p) => {
            const m = markets.get(p.cell),
              last = m?.years.at(-1);
            return {
              cell: p.cell,
              // The spot at its middle, to turn the globe to it or pick it.
              centre: g.centre[p.cell]!,
              people: p.total(),
              density: (100 * p.total()) / Math.max(1, capacity(g, p.cell, medium).areaKm2),
              farming: p.knowsCultivation,
              food: m ? m.price[G.grain]! / GOODS[G.grain]!.value : 1,
              faith: (() => {
                const b = beliefOf(world).of(p.cell);
                return b.faith ? faithColor(b.faith) : null;
              })(),
              realm: (() => {
                const r = politiesOf(world).of(p.cell);
                return r ? realmColor(r.ref) : null;
              })(),
              tongue: (() => {
                const l = languagesOf(world).of(p.cell);
                if (l) return languageColor(l.family, l.index);
                const w = cultureOf(world).get(p.cell);
                return w ? tongueColor(w.tongue) : null;
              })(),
              trade: last
                ? last.ledger[2]!.reduce((a, b) => a + b, 0) +
                  last.ledger[3]!.reduce((a, b) => a + b, 0)
                : 0,
              ...readings(p.cell),
            };
          });
      },
      market: (world, args) => market(world, (args as { cell: number }).cell),
      "province.history": (world, args) => provinceHistory(world, (args as { cell: number }).cell),
      chronicle: (world, args) => {
        const a = (args ?? {}) as { limit?: number; types?: string[] };
        return chronicle(world, a.limit ?? 60, a.types);
      },
      "village.plan": villagePlanQuery,
      // (A town entered and kept in detail: its people for the plan's, and where they are. host/placeplan.ts.)
      ...placeQueries(villagePlanQuery),
      ...sagaQueries(),
      ...placeModeQueries(),
      ...placeStoryQueries(),
      ...placeInspectQueries(),
      ...placePastQueries(),
      // (Hours and the town's own work, U10: kept with the place, asked by its page in place of a command.)
      ...placeHoursQueries(),
      // (Building by hand, U12: a home on a lot you pick, things for a home or building; kept with the place.)
      ...placeHandQueries(),
      // (Allowed areas, U16: an area named and its lots, who keeps to one; kept with the place.)
      ...placeAreaQueries(),
      // (Squads, U17: where each stands and who leads it; kept with the place.)
      ...placeSquadQueries(),
      // (A lode taken in hand, its crew, or given up, U18: kept with the place, out of its world's hash.)
      ...placeStandinQueries(),
      // (The gate answered, and its parties for the view, U11: kept with the place, out of its world's hash.)
      ...placeGateQueries(),
      // (A town's fights for the view, U13: asked when its frame says one more was fought.)
      ...placeFightQueries(),
      // (A killing brought to now, U14: the look tools' only.)
      ...placeKillingQueries(),
      // (Raiders and a brawl at the market brought to now, U15: the look tools' only.)
      ...placeTownQueries(),
      ...placeOverlayQueries(),
      /** The towns whose levy comes home wounded this year, the most borne first (Phase 55 M226; the look tools). */
      "village.wounded": (world, args) =>
        woundedTowns(
          world,
          Math.max(
            1,
            Math.min(60, Math.round((args as { most?: number } | undefined)?.most ?? 20)),
          ),
        ),
      /** A land's heart (Phase 40 M204): the town its battles are fought before, or null. */
      "land.heart": (world, args) => landHeart(world, (args as { cell: number }).cell),
      /** Ready a land's region before it is asked for (a pure cache: the world is untouched). */
      "region.prepare": (world, args) => {
        region(world, (args as { cell: number }).cell);
        return true;
      },
      /** Where the god's hand rests, if anywhere. */
      hand: (world) => {
        const w = handOf(world).resting;
        if (!w) return null;
        return {
          village: w.village,
          name: populationContext(world).settlements.get(w.village)?.name ?? "",
          people: w.agents.length,
          since: yearOfMoment(w.laid),
          event: w.event,
        };
      },
      /** Which of the hand's people is known by a name (the one it was laid from, Phase 54); null: none. */
      "hand.named": (world, args) => {
        const name = (args as { name: string }).name;
        return handOf(world).resting?.agents.find((a) => a.name === name)?.id ?? null;
      },
      /** One of the people under the hand: who they are, whether blessed, and what they are remembered for. */
      agent: (world, args) => {
        const w = handOf(world).resting,
          id = (args as { id: number }).id,
          a = w?.agents.find((x) => x.id === id);
        if (!w || !a) return null;
        const ctx = populationContext(world),
          year = yearOfMoment(world.now);
        return {
          id,
          name: agentName(ctx, a, ctx.settlements.get(w.village)!),
          age: year - a.birthYear,
          blessedUntil:
            a.blessedUntil !== undefined && a.blessedUntil > year ? a.blessedUntil : null,
          // (How long the god's blessing would keep them: the pious the longer.)
          blessing: Math.round(BLESSING * (a.traits?.includes("pious") ? PIOUS_BLESSING : 1)),
          // (What they are like, for the god's hand to give or take: Phase 14 M118.)
          traits: PERSON_TRAITS.map((t) => ({
            id: t,
            ...TRAIT_LOOK[t],
            has: a.traits?.includes(t) ?? false,
            // (Not to be given while they are its opposite: hardy and frail.)
            barred: a.traits?.some((x) => x === opposedTo(t)) ?? false,
          })),
          deeds: (w.notables ?? [])
            .filter((n) => n.agent === id)
            .map((n) => ({ event: n.deed, claim: why(world, n.deed).claim })),
          // (The wounds they carry, for the god's healing: how many.)
          struck: a.struck ?? [],
        };
      },
      /** The god's acts on a province, newest first, each with the event that records it. */
      acts: (world, args) => {
        const cell = (args as { cell: number }).cell;
        return actsOf(world)
          .all()
          .filter((a) => a.cell === cell)
          .map((a) => ({
            kind: a.kind,
            sign: a.sign,
            event: a.event,
            from: yearOfMoment(a.from),
            until: yearOfMoment(a.until),
            active: a.from <= world.now && world.now < a.until,
            claim: why(world, a.event).claim,
          }))
          .reverse();
      },
      province: (world, args) => province(world, (args as { cell: number }).cell),
      settlements: (world, args) =>
        populationContext(world)
          .settlements.seenIn((args as { cell: number }).cell)
          .map((s) => ({
            ref: s.ref,
            name: s.name,
            tile: s.tile,
            population: s.population,
            founded: s.founded,
          })),
      settlement: (world, args) => settlementFacts(world, (args as { ref: string }).ref),
      // A land's towns as the land draws them, each from its fabric, and its roads (M150).
      "towns.land": (world, args) => {
        const a = args as { cell: number; most?: number };
        return landPlan(world, a.cell, a.most);
      },
      // A camp of a land's bands seen near (Phase 29 M160).
      "camp.near": (world, args) => {
        const a = args as { cell: number; id: number };
        return campNear(world, a.cell, a.id);
      },
      // A battle seen near (Phase 37 M183): its hosts, its ground, what came of it.
      "battle.near": (world, args) => battleNear(world, (args as { event: string }).event),
      // How near the world stands to the greatest fire, its panel's reading (W5).
      "fire.shadow": (world) => (world.hasStore("war.fire") ? fireShadow(world) : null),
      // Where a strike from the air fell (W2).
      "raid.where": (world, args) => {
        const e = world.events.get((args as { event: string }).event as Ref);
        return e && e.type === WAR_EVENTS.strike.type ? { town: e.subjects[0]! } : null;
      },
      // Who fought a battle, figure by figure (Phase 55 M225): its line holders and the people met
      // first, then the rest of its levy named for the roll.
      "battle.roll": (world, args) => {
        const a = args as { event: string; most?: number };
        return battleRoll(world, a.event, a.most);
      },
      // What a man of a battle's roll bore there and who made it (Phase 55 M228): his card's words.
      "arms.borne": (world, args) => {
        const a = args as { event: string; side: 0 | 1; who: string; names?: NamesArg };
        return armBorne(world, a.event, a.side === 1 ? 1 : 0, a.who, a.names);
      },
      // A war's course, to be watched unfolding on the globe (Phase 38 M193).
      "war.campaign": (world, args) => campaignOf(world, (args as { ref: string }).ref),
      // The wars of an age, watched unfolding together (M194).
      "wars.age": (world, args) =>
        warsOfAge(world, (args ?? {}) as { from?: number; to?: number; most?: number }),
      ...OBSERVE_QUERIES,
      // A card's family and body, and the people's body plan (Phase 55 wave 5).
      ...KIN_QUERIES,
      ...PAGE_QUERIES,
      // Every thing's page, and where it is to be seen (Phase 10 M91). (Called through, not
      // spread: the pages read this module's builders, so they load after it.)
      page: (world, args) => {
        // (As the people where one stands call things, where asked: Phase 58.)
        const a = args as { ref: string; names?: NamesArg };
        return pageOf(world, a.ref, a.names);
      },
      // The political map's names, the diplomacy and war lenses, the top bar's numbers (M96).
      ...MAP_QUERIES,
      ...SEARCH_QUERIES,
      // One of a town's people possessed (Phase 60): the small world about him, stepped ahead.
      ...POSSESS_QUERIES,
      ...LIFE_QUERIES,
      ...REIGN_QUERIES,
      ...COLONY_QUERIES,
      ...FILLING_QUERIES,
      ...TRADE_QUERIES,
      ...NATION_QUERIES,
      ...TOUR_QUERIES,
      ...STAR_LENS_QUERIES,
      ...NATIVES_QUERIES,
      ...ENTER_QUERIES,
      ...LANDFALL_QUERIES,
      // The fights among the stars as the record has them (Phase 67).
      ...STARFIGHT_QUERIES,
      // A realm's key figures and every realm's wealth (Lives L1, L2).
      ...HOME_QUERIES,
      ...LEADER_QUERIES,
      ...BAR_QUERIES,
      "written.index": (world) => writtenIndex(world),
      "written.read": (world, args) => writtenRead(world, args as WrittenAsk),
      ...WEALTH_QUERIES,
      // Every strike from the air, newest first, each a tap from being played again (2026-11-11).
      "strike.list": (world) => strikeList(world),
      // (How many it keeps: all the corner's button asks while the sheet is shut.)
      "strike.count": (world) => ({ n: warsOf(world).allStrikes().length }),
      // What the player has turned off of what the world does by itself (2026-11-11).
      "world.switches": (world) => ({
        off: world.hasStore("acts.switches")
          ? [...world.store<SwitchStore>("acts.switches").off]
          : [],
      }),
      /** A colony's town at a few years of its growth, as it stood: for a film of it. */
      "colony.growth": (world, args) => {
        const a = args as { cell: number; frames: number; axis: number; most: number };
        return colonyGrowth(world, a.cell, colonyMoments(world, a.cell, a.frames), (ref, fabric) =>
          townPlan(world, ref, a.axis, a.most, null, fabric),
        );
      },
      // A soldier or a beast possessed, and a battle the god fought (Phase 61).
      ...HELD_QUERIES,
      place: (world, args) => placeOf(world, (args as { ref: string }).ref),
      // A thing in a few words, for a tooltip (Phase 10 M93).
      tip: (world, args) => {
        const a = args as { ref: string; lens?: string; names?: NamesArg };
        return tipOf(world, a.ref, a.lens, a.names);
      },
      // What stands now and asks to be looked at; what the top bar's numbers are made of (M96, M97).
      alerts: (world) => alertsOf(world),
      "world.breakdown": (world, args) => breakdownOf(world, (args as { what: Counted }).what),
      // Every word one people took from another with a thing, and from whom (Phase 58).
      "names.taken": (world) => takenWordsOf(world),
      // The world's stage, and its firsts the earliest first (Phase 31 M167, M168).
      "world.stage": (world) => stageOf(world),
      "world.firsts": (world) => worldFirstsNow(world),
      // The years as a scroll, and what a run of them came to, from one reading (A1).
      "annals.index": (world) => annalsIndex(world),
      "annals.read": (world, args) => annalsRead(world, (args as { years: number[] }).years),
      // The whole log searched, a page at a time, and the world's names as a person types (2026-11-16).
      ...ANNALS_SEARCH_QUERIES,
      "annals.run": (world, args) => {
        const a = args as { from: number; to: number };
        return runTold(world, a.from, a.to);
      },
      // A year told, of the world or of a realm, or a run of years: read when its page asks (bridge/told.ts).
      "told.read": (world, args) =>
        yearTold(
          world,
          args as { year: number; to?: number; realm?: string | null; lead?: boolean },
        ),
      "told.ways": (world, args) =>
        toldWays(world, args as { ref: string; year: number; realm?: string | null }),
      "told.warm": (world, args) => {
        const a = args as { year: number; to: number };
        return toldWarm(world, a.year, a.to);
      },
      "told.base": (world) => toldBase(world),
      // A realm's or an alliance's last years, each its headline: read when its tab is opened.
      "told.list": (world, args) => toldList(world, args as { subject: string; most?: number }),
      "told.gone": (world, args) => toldGone(world, (args as { year: number }).year),
      // (Its page shut: what was kept for it is let go.)
      "told.forget": (world) => toldForget(world),
      // What the god's hand may answer a great happening with (Phase 11 M100).
      "event.answers": (world, args) => {
        const a = args as { ref: string; watch: string };
        return answersOf(world, a.ref, a.watch);
      },
      // Realms' arms, for everything that names them (Phase 11 M102): null for what is no realm.
      arms: (world, args) => (args as { refs: string[] }).refs.map((r) => realmArms(world, r)),
      // The world's deposits where they lie on the globe (fine cells), each with its province.
      deposits: (world) =>
        homePlanet(world).generated.fine.deposits.map((d) => ({
          ref: d.ref,
          kind: d.kind,
          cell: d.cell,
          province: homePlanet(world).generated.provinceOf[d.cell]!,
          richness: d.richness,
        })),
    },
  };
}

/** The cluster's stars for a world (a pure function of its seed, kept while the world is the same). */
const CLUSTERS = new Map<string, GalaxyStar[]>();
export function clusterOf(world: World): GalaxyStar[] {
  const key = world.seed.text;
  let stars = CLUSTERS.get(key);
  if (!stars) {
    if (CLUSTERS.size > 8) CLUSTERS.clear();
    const rng = new Rng(world.seed);
    // (As far out as the seed's sky reaches: the usual 50 light-years, or its making's.)
    CLUSTERS.set(
      key,
      (stars = clusterStars(
        rng,
        makeGalaxy(rng, worldLaws(world)?.burn),
        skyOf(world.seed.text)?.radius,
      )),
    );
  }
  return stars;
}

export function clusterStar(s: GalaxyStar, rng: Rng): ClusterStar {
  const worlds = foreignPlanets(rng, s);
  return {
    ref: s.ref,
    x: s.x,
    y: s.y,
    z: s.z,
    distance: s.distance,
    spectral: s.spectral,
    mass: s.mass,
    luminosity: s.luminosity,
    temperature: s.temperature,
    ageGyr: s.ageGyr,
    remnant: s.remnant,
    planets: worlds.length,
    seas: worlds.filter((w) => w.water === "seas").length,
  };
}

export const EARTH = planetUniverse("earth", EARTHLIKE);
export const ALIEN = planetUniverse("alien", OPEN);

/** Where a world's work has gone since it was first asked, and what it holds. */
const TALLIES = new WeakMap<World, { readonly from: number; readonly clockFrom: number }>();
/** What each of a world's busiest works is, in words (by its order key's name). */
const WORK_WORDS: Readonly<Record<string, string>> = {
  population: "people's lives",
  hand: "the god's hand",
  weather: "weather",
  ecology: "woods and wild life",
  woods: "woods",
  herds: "herds",
  economy: "markets and trade",
  climate: "climate",
  lodes: "lodes",
  knowledge: "discoveries",
  lore: "lore",
  culture: "ways and tongues",
  polity: "realms",
  belief: "faiths",
  war: "wars",
  diplomacy: "dealings between realms",
  order: "rule and rights",
  health: "sickness",
  credit: "debts",
  strife: "strife",
  city: "cities",
  town: "towns",
  wild: "beasts",
  design: "arms and designs",
  space: "the sky and the stars",
  checkpoint: "keeping its history",
  history: "keeping its history",
  commands: "your commands",
};
function speedTally(world: World): {
  readonly years: number;
  readonly workMs: number;
  readonly yearsAMinute: number | null;
  readonly works: readonly { readonly name: string; readonly share: number }[];
  readonly lands: number;
  readonly realms: number;
  readonly towns: number;
  readonly wars: number;
  readonly size: string;
  readonly sky: string;
} {
  const s = world.scheduler;
  if (!s.tally) {
    s.tally = { clock: () => performance.now(), ms: new Map() };
    TALLIES.set(world, { from: world.now, clockFrom: performance.now() });
  }
  const since = TALLIES.get(world) ?? { from: world.now, clockFrom: performance.now() },
    years = (world.now - since.from) / YEAR,
    byName = new Map<string, number>();
  let workMs = 0;
  for (const [key, ms] of s.tally.ms) {
    workMs += ms;
    // ("070.floods" is the floods: the works of one kind together.)
    const name = key.replace(/^\d+\./, "").split(/[.:]/)[0]!;
    byName.set(name, (byName.get(name) ?? 0) + ms);
  }
  const ctx = populationContext(world),
    m = makingsOf(world.seed.text);
  return {
    years: Math.round(years * 10) / 10,
    workMs: Math.round(workMs),
    yearsAMinute: years >= 1 && workMs > 0 ? Math.round((years / workMs) * 60000) : null,
    works: [...byName]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, ms]) => ({ name: WORK_WORDS[name] ?? name, share: workMs ? ms / workMs : 0 })),
    lands: ctx.provinces.all().filter((p) => p.total() > 0).length,
    realms: politiesOf(world)
      .all()
      .filter((p) => p.ended === null).length,
    towns: ctx.settlements.all().length,
    wars: warsOf(world)
      .all()
      .filter((w) => w.ended === null).length,
    size: m.size ?? "standard",
    sky: m.sky ?? "standard",
  };
}

/** Each land and realm that leans on a lesson now: its ref, how many, and what its causes have cost it in all. */
function lessonsHeld(
  world: World,
): { ref: string; lessons: string[]; taken: number[]; lost: number }[] {
  const store = lessonsOf(world),
    year = Math.floor(world.now / YEAR),
    out: { ref: string; lessons: string[]; taken: number[]; lost: number }[] = [];
  for (const [ref, h] of store?.holders ?? []) {
    const lessons = [...h.uses.keys()].filter((id) => useIn(h, id, year) > 0).sort();
    if (!lessons.length) continue;
    let lost = 0;
    for (const m of h.causes.values()) lost += m.lost;
    out.push({
      ref,
      lessons,
      taken: lessons.map((id) => h.uses.get(id)!.taken),
      lost: Math.round(lost),
    });
  }
  return out.sort(
    (a, b) => b.lessons.length - a.lessons.length || b.lost - a.lost || (a.ref < b.ref ? -1 : 1),
  );
}

/** A town's plan as its view asks for it (`village.plan`; a place's plan is laid over it: host/placeplan.ts). */
function villagePlanQuery(world: World, args: unknown): unknown {
  const a = args as { ref: string; families?: number; folk?: number; figures?: boolean };
  // (A town of a people of another world, read off it: Phase 69.)
  const folkHere = folkOfTown(world, a.ref);
  if (folkHere)
    return planDrawn(
      world,
      folkTownPlan(
        world,
        folkHere,
        a.families ? Math.max(1, Math.min(16, Math.round(a.families))) : 8,
        a.folk ? Math.max(0, Math.min(480, Math.round(a.folk))) : 0,
        (args as { at?: number }).at,
      ),
    );
  // (Their wounds laid over them, their days away with the levy, those a strike killed this
  // year: Phase 55 M226 — read from the record, the world untouched.)
  const drawn = withWounds(
    world,
    // (A colony's: its own world's sky and ground, Phase 64.)
    sealedPlan(
      world,
      villagePlan(
        world,
        a.ref as Ref,
        a.families ? Math.max(1, Math.min(16, Math.round(a.families))) : undefined,
        a.folk ? Math.max(0, Math.min(480, Math.round(a.folk))) : 0,
      ),
    ),
  );
  // (Its key figures, for the page that asks: Lives L1.)
  return planDrawn(world, a.figures ? withFigures(world, drawn) : drawn);
}

/**
 * One more land's heart read while the world stands still (host idle), a land a turn, in the provinces' order: where its towns'
 * squares stand is found once, and kept (sites.ts townBankOf), so that no page waits on a land's map being refined for it
 * (a second and more of a phone's for each). False once every land of this world has been read.
 */
const HEARTS_READ = new Map<string, number>();
function warmHeart(world: World): boolean {
  const lands = populationContext(world).provinces.all(),
    key = world.seed.text,
    at = HEARTS_READ.get(key) ?? 0;
  if (at >= lands.length) return false;
  if (HEARTS_READ.size > 8 && !HEARTS_READ.has(key)) HEARTS_READ.clear();
  HEARTS_READ.set(key, at + 1);
  landHeart(world, lands[at]!.cell);
  return true;
}
