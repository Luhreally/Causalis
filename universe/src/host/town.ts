// A town's plan for the view (Phase 23 M149): its fabric as the bridge carries it — the family
// of its streets, its runs, its buildings, its walls — with the looks of the designs its homes
// stand in (the design of each run, the oldest in their own), how long each level takes to
// raise, and whether its streets are paved. Looked at, never lived.
import { YEAR, hashString, yearOfMoment, type Ref, type World } from "../kernel/index.ts";
import { COVER } from "../gen/index.ts";
import { HOME_MONTHS, lotScale, rockOf, roofPitch, strikeHurt } from "../rules/index.ts";
import {
  CHANGE,
  DISASTER_EVENTS,
  WAR_EVENTS,
  LOCAL_ACT_EVENTS,
  citiesOf,
  designsOf,
  houseFor,
  loreOf,
  populationContext,
  siteGround,
  townsOf,
  plainCivic,
  CARE_ROW,
  CARE_STORE,
  societyStore,
  type Fabric,
} from "../sim/index.ts";
import {
  HOLD_LOTS,
  SPREAD,
  holdLay,
  townLots,
  struckYear,
  type TownCivic,
  type TownDesign,
  type TownPlan,
  type TownStrike,
  type TownWater,
} from "../bridge/index.ts";
import { kindOf } from "./kinds.ts";
import { homePlanet, lessonUse } from "../sim/index.ts";
import { townSiteOf, type RoadEnd } from "./sites.ts";
import { townRank } from "./rank.ts";
import { townFormOf } from "./form.ts";
import { landEra } from "./village.ts";

/** How a people pass over their ground, where it isn't on foot (R1): as their law and homes read them. */
function waysOf(world: World): { ways?: "swim" | "tunnel" } {
  const body = homePlanet(world).generated.life.people?.body;
  if (body?.medium === "water") return { ways: "swim" };
  // (A hive as its law and homes read it; those that dig.)
  const hive = (body?.social ?? 0) >= 0.9 && (body?.size ?? 100) < 100;
  return hive && body?.manipulators === "mandibles" ? { ways: "tunnel" } : {};
}
import { worldLook } from "./biochem.ts";
import { askedOfCivic, askedOfWalls, firstOfPlan } from "./inspect/asks.ts";
import { shutFor } from "./inspect/lost.ts";
import { colonyRemade, colonyTownCell } from "./colony.ts";
import { peopleFigure } from "./folk.ts";

/** What a land's signals put in its towns (signals: rules/signals.ts): a wire, a mast, and screens lit in its windows. */
function signalsOfTown(world: World, cell: number): { signals?: NonNullable<TownPlan["signals"]> } {
  const lore = loreOf(world),
    knows = (id: string) => !!lore.get(cell, id);
  if (!knows("telegraph")) return {};
  const screens = knows("pocket-machines")
    ? 0.6
    : knows("networks")
      ? 0.4
      : knows("computing")
        ? 0.12
        : 0;
  const phones = knows("pocket-machines") ? 0.35 : knows("hand-sets") ? 0.04 : 0;
  return { signals: { wire: true, mast: knows("radio"), screens, phones } };
}

/** What carries a land's power by wire (rules/energy.ts carriers): the wired sources a world's people may come to know. */
export const WIRED_LORE = [
  "electricity",
  "sea-electricity",
  "graphite-dynamos",
  "ground-dynamos",
  "polymer-wire",
] as const;

/** From how many people a town of the modern age lays its wires under its streets rather than on poles. */
export const BURIED_FROM = 200_000;

/**
 * A town's networks (2026-11-22: TownPlan.nets): water led under its streets and drains beside it where its land knows sanitation
 * and its townspeople are drained (sim/society/care.ts drained); its power on wires where its land knows a wired source of it, on
 * poles, or under its streets in a great town of the modern age (BURIED_FROM). None for a people of the water: the sea about them is their
 * water and carries off what they cast out.
 */
export function netsOfTown(
  world: World,
  cell: number,
  population: number,
): { nets?: NonNullable<TownPlan["nets"]> } {
  const body = homePlanet(world).generated.life.people?.body;
  if (body?.medium === "water") return {};
  const lore = loreOf(world),
    knows = (id: string) => !!lore.get(cell, id),
    drained = (societyStore(world, CARE_STORE)?.at(cell, CARE_ROW.drained) ?? 0) > 0,
    wired = WIRED_LORE.some(knows),
    mains = knows("sanitation") && drained;
  if (!mains && !wired) return {};
  return {
    nets: {
      mains,
      drains: mains,
      // (Laid under the street where ground is dear enough to pay for the digging: a great town of the modern age.)
      power: wired
        ? landEra(world, cell) === "modern" && population >= BURIED_FROM
          ? "buried"
          : "lines"
        : null,
    },
  };
}

/** How long what struck a town is told to its plan: its homes burn a day, and lie in ruin years. */
const STRUCK_SHOWN = 2 * YEAR;

/**
 * What struck a town these two years past, oldest first (Phase 42 M201): fire sent on it, the
 * ground shaken or fire fallen from the sky on its land (`land`: its province's ref).
 */
export function strikesOn(
  world: World,
  ref: Ref,
  land: Ref | null,
  /** Those after this moment only (as told: these two years past). */
  since = world.now - STRUCK_SHOWN,
): TownStrike[] {
  const events = world.events,
    out: TownStrike[] = [],
    // (A quake's or a fallen fire's dead are its land's: the town's share of them, by its people.)
    ctx = populationContext(world),
    v = ctx.settlements.get(ref),
    all = v ? (ctx.provinces.get(v.cell)?.total() ?? 0) : 0,
    share = v && all > 0 ? Math.min(1, v.population / all) : 0;
  for (let i = events.count - 1; i >= 0 && events.at(i).t > since; i--) {
    const e = events.at(i),
      kind =
        e.type === LOCAL_ACT_EVENTS.fire.type && e.subjects[0] === ref
          ? "fire"
          : land !== null && e.place === land && e.type === DISASTER_EVENTS.quake.type
            ? "quake"
            : land !== null && e.place === land && e.type === DISASTER_EVENTS.meteor.type
              ? "meteor"
              : e.type === WAR_EVENTS.strike.type && e.subjects[0] === ref
                ? "raid"
                : null;
    if (!kind) continue;
    const data = e.data as {
        lot?: unknown;
        homes?: unknown;
        dead?: unknown;
        a?: string;
        flyers?: number;
        span?: number;
        speed?: number;
        rocket?: boolean;
        great?: boolean;
      } | null,
      lot = data?.lot,
      told = typeof data?.dead === "number" ? data.dead : 0,
      dead = kind === "fire" || kind === "raid" ? told : Math.round(told * share),
      // (A fire tells how many of its homes it brought down; a quake or fire from the sky, how
      // many of each town's.)
      homes =
        kind === "fire" || kind === "raid"
          ? data?.homes
          : typeof data?.homes === "object" && data.homes !== null
            ? ((data.homes as Record<string, unknown>)[ref] ?? 0)
            : undefined;
    out.push({
      kind,
      at: e.t,
      lot: typeof lot === "number" ? lot : -1,
      homes: typeof homes === "number" ? homes : -1,
      event: e.id,
      ...(kind === "raid"
        ? {
            raid: {
              by: data?.a ?? "",
              flyers: data?.flyers ?? 1,
              span: data?.span ?? 20,
              speed: data?.speed ?? 46,
              ...(data?.rocket ? { rocket: true } : {}),
              ...(data?.great ? { great: true } : {}),
            },
          }
        : {}),
      ...(dead > 0 ? { dead, hurt: strikeHurt(kind, dead) } : {}),
    });
  }
  return out.reverse();
}

/**
 * The plan of a town's fabric, its streets running along `axis` (null: it has none yet), out to
 * `most` lots from its square (a great city's far lots are its sprawl, seen from afar), laid about
 * its `water`.
 */
/**
 * The works past our ages of a town greater than what is drawn of it (Phase 66): they rose at its edge as it
 * spread, far past the lots the eye is given, and a town that runs on them should be seen to. Drawn spread along
 * the rim of what is drawn, clear of what stands there; each keeps the lot it truly stands on, for its page.
 */
export function rimWorks(f: Fabric, lots: number): TownCivic[] {
  // (Numbered among all that ever rose out there, fallen too, and a fixed stride apart: one rising or falling
  // moves none of the others.)
  const far = f.civics.filter(
    (c) => (c.kind === "fusion" || c.kind === "vats") && c.at + c.lots > lots,
  );
  if (!far.length) return [];
  const taken = f.civics
      .filter((c) => c.at + c.lots <= lots)
      .map((c) => [c.at, c.at + c.lots] as [number, number]),
    stride = Math.max(1, Math.floor(lots * 0.015)),
    out: TownCivic[] = [];
  far.forEach((c, i) => {
    if (c.fell !== null) return;
    let at = Math.floor((lots - 1 - (i % 20) * stride - c.lots) / c.lots) * c.lots;
    while (at >= 0 && taken.some(([a, b]) => a < at + c.lots && at < b)) at -= c.lots;
    if (at < 0) return;
    taken.push([at, at + c.lots]);
    out.push({ ...plainCivic(c), at, truly: c.at });
  });
  return out;
}

/** How many times ours a world's people lay their towns' lots (rules/stature.ts lotScale: TownPlan.lotSize). */
export function townLotSize(world: World): number {
  return lotScale(peopleFigure(populationContext(world).generated));
}

export function townPlan(
  world: World,
  ref: Ref,
  axis: number,
  most = Infinity,
  water: TownWater | null = null,
  /** Its fabric, if it is read of another than the one that stands now (a colony as it stood: Phase 64). */
  fabric?: Fabric,
  /** Its land's roads, where they are reckoned already (host/sites.ts roadEnds). */
  ends?: readonly RoadEnd[],
): TownPlan | null {
  const f = fabric ?? townsOf(world).get(ref);
  if (!f) return null;
  // (Its streets grown from its ground and its roads in: a colony's halls, and a town read of another's fabric, as of old.)
  const site = fabric || colonyTownCell(ref) !== null ? null : townSiteOf(world, ref, f, ends);
  if (site?.roads.length) axis = site.roads[0]!.bearing;
  const lots = Math.min(f.next, most);
  // (Who its buildings belong to: read where its streets are, the same towns.)
  const rank = site ? townRank(world, ref, f, lots) : null;
  const ctx = populationContext(world),
    s = ctx.settlements.get(ref),
    cell = s?.cell ?? 0,
    land = ctx.provinces.get(cell),
    rain = ctx.generated.climate.precipitation[cell] ?? 0,
    // Every design its land has housed itself in, oldest first (each run is in one of them).
    realized = land
      ? designsOf(world)
          .list()
          .filter((d) => d.kind === "house" && d.owner === land.ref)
      : [],
    // (And every one since: a worn home is rebuilt in its land's design of the day.)
    sinces = [
      ...new Set([
        ...f.changes.filter((c) => c[0] <= 1).map((c) => c[6]),
        ...realized.map((d) => d.since),
      ]),
    ].sort((a, b) => a - b),
    designs: TownDesign[] = sinces.map((since) => {
      // (A town read of no land of this world, a people's of another: whoever reads it says how they house themselves.)
      const parts =
          realized.find((d) => d.since === since)?.parts ?? (land ? houseFor(ctx, cell) : []),
        part = (role: string) => parts.find((p) => p.role === role)?.id ?? "",
        roof = part("roof");
      return {
        since,
        walls: part("walls"),
        roof,
        form: part("form"),
        pitch: roofPitch(roof, rain),
      };
    });
  let year = 0;
  for (const c of f.changes) year = Math.max(year, c[4]);
  for (const c of f.civics) year = Math.max(year, c.start, c.fell ?? 0);
  const struck = strikesOn(world, ref, land?.ref ?? null),
    // (What the greatest fire brought down stood until it came: W5.)
    greats = struck.filter((k) => k.raid?.great),
    thrownAt = (fell: number | null) => {
      const k = fell === null ? undefined : greats.find((g) => struckYear(g) === fell);
      return k ? { thrown: k.at + (k.raid!.rocket ? SPREAD.rocketFrom : SPREAD.raidFrom) } : {};
    };
  // (Where its strongholds and seats stand, laid once here off its first HOLD_LOTS lots, so that every view of it on every
  // device reads one place: bridge/holdplaces.ts.)
  const seed = hashString(`town ${ref}`),
    // (Its lots laid to its people's measure: rules/stature.ts lotScale.)
    lotSize = townLotSize(world),
    holds = rank?.holds?.length
      ? holdLay(
          { site: site ?? undefined, water },
          rank.holds,
          townLots(f.family, seed, axis, Math.min(f.next, HOLD_LOTS), water, site, lotSize),
          f.civics.filter((c) => c.fell === null),
        )
      : null;
  return {
    family: f.family,
    ...(site ? { site } : {}),
    ...(rank ? { rank: holds ? { ...rank, holds } : rank } : {}),
    // (Its form: what moving, building and holding ground cost its people here.)
    ...(() => {
      const form = site ? townFormOf(world, ref, f, rank)?.form : undefined;
      return form ? { form } : {};
    })(),
    ...(lotSize !== 1 ? { lotSize } : {}),
    seed,
    axis,
    lots,
    whole: f.next,
    runs: f.changes
      .filter((c) => c[1] < lots)
      // (Lots in ash read as any razed lot does.)
      .map((c) => [
        c[0] === CHANGE.burned ? CHANGE.razed : c[0],
        c[1],
        Math.min(c[2], lots),
        ...c.slice(3),
      ]),
    // (And those of its lots past the drawn, whose homes the view stands on its own blocks grown on: view/town.ts farOf.)
    ...(f.next > lots
      ? {
          beyond: f.changes
            .filter((c) => c[2] > lots)
            .map((c) => [
              c[0] === CHANGE.burned ? CHANGE.razed : c[0],
              Math.max(c[1], lots),
              c[2],
              ...c.slice(3),
            ]),
        }
      : {}),
    civics: [
      ...f.civics
        .filter((c) => c.at + c.lots <= lots)
        .map((c) => ({
          ...plainCivic(c),
          ...thrownAt(c.fell),
          ...askedOfCivic(world, ref, c),
          ...(c.fell === null && shutFor(world, cell, c.kind) ? { shut: true } : {}),
        })),
      ...rimWorks(f, lots),
    ],
    // (Those standing past the drawn, on their own lots in its sprawl: a great city's smithies, workshops and mills, 4,653
    // of them in 326 towns of first light at 600 past the 8,000 lots a desk draws, were drawn nowhere.)
    ...(() => {
      const far = f.civics.filter(
        (c) =>
          c.fell === null &&
          c.at + c.lots > lots &&
          c.at + c.lots <= f.next &&
          c.kind !== "fusion" &&
          c.kind !== "vats",
      );
      return far.length
        ? {
            farCivics: far.map((c) => ({
              ...plainCivic(c),
              ...(shutFor(world, cell, c.kind) ? { shut: true } : {}),
            })),
          }
        : {};
    })(),
    // (Walls raised about more lots than are drawn, a great city's, are drawn out in its sprawl: bridge/town.ts wallsOut.)
    walls: f.walls
      ? {
          start: f.walls.start,
          end: f.walls.end,
          reach: f.walls.reach,
          ...askedOfWalls(world, ref),
        }
      : null,
    months: HOME_MONTHS,
    designs,
    paved: !!citiesOf(world).get(ref)?.paved || colonyTownCell(ref) !== null,
    water,
    year: Math.min(year, yearOfMoment(world.now)),
    // (What struck it lately: Phase 42 M201.)
    ...(struck.length ? { struck } : {}),
    // (Its homes braced as its people have learned from the quakes: the lessons.)
    ...(() => {
      const w = land ? lessonUse(world, land.ref, "braced-frames", yearOfMoment(world.now)) : 0;
      return w > 0 ? { braced: Math.round(w * 100) / 100 } : {};
    })(),
    ...firstOfPlan(world, ref),
    // (What its land's signals put in it: signals.)
    ...signalsOfTown(world, cell),
    ...netsOfTown(world, cell, s?.population ?? 0),
    // (Its reach, past what is drawn: what the eye has to clear of its sprawl.)
    ...(() => {
      const ash = f.changes.reduce(
        (to, c) => (c[0] === CHANGE.burned && c[6] > 0 ? Math.max(to, c[2]) : to),
        0,
      );
      return ash > 0 ? { ash } : {};
    })(),
    // (A colony's: its halls, on its own world's ground, Phase 64; no home world's colours.)
    ...(() => {
      const ground = colonyTownCell(ref) === null ? null : siteGround(world, cell);
      // (On a world fully remade its people are out from under their halls: Phase 66.)
      if (ground && colonyRemade(world, cell) >= 1) return {};
      return ground
        ? {
            sealed: {
              rock: rockOf(
                ground.body.kind,
                ground.body.air,
                ground.world.tint,
                ground.world.temperature[ground.hall] ?? 0,
              ),
              icy: ground.world.cover[ground.hall] === COVER.ice,
            },
          }
        : {
            // (Its world's kind, for its yards' colours: Phase 56.)
            ...(kindOf(world) === "rocky" ? {} : { kind: kindOf(world) }),
            ...waysOf(world),
            // (Its life's colours, for its yards' grass: Phase 57.)
            ...worldLook(world),
          };
    })(),
  };
}
