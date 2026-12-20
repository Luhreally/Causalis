// Flight to orbit (docs/architecture §25, Phase 5 M48–M49): a realm whose seat knows
// orbital flight builds the cheapest launcher its knowledge allows for the speed its own
// world asks (rules/launch.ts: the gravity well, the air, the rocket equation), and sends
// up its first satellite when its works can bear the cost and it has a reason to — a rival
// already in the sky, a war, its rulers' pride; its first crew once it can keep people
// alive up there; its first station once it can build halls in orbit. Each first is an
// event whose why reaches the world's pull and radius, the engine and the realm.
import {
  YEAR,
  defineEventType,
  defineStream,
  yearOfMoment,
  type CauseRef,
  type Factor,
  type Hasher,
  type Ref,
  type SimTime,
  type StateStore,
  type World,
} from "../../kernel/index.ts";
import {
  cellRef,
  worldKindOf,
  isProvinceWorld,
  offworldSite,
  worldLife,
  type SystemBody,
} from "../../gen/index.ts";
import {
  BANDS,
  CLEAR_SKY,
  DEBRIS,
  G,
  GOODS,
  KINDS,
  debrisOf,
  delivered,
  habitability,
  launcherFor,
  principle,
  routeTo,
  toOrbit,
  type Bodylike,
  type Debris,
  type Launcher,
} from "../../rules/index.ts";
import { homePlanet } from "../planet/store.ts";
import { politiesOf, type Polity } from "../polity/polity.ts";
import { knows, loreOf } from "../lore/lore.ts";
import { madeFrames } from "../lore/materials.ts";
import { warsOf } from "../war/war.ts";
import { cultureOf, driftedWays, landShift } from "../culture/culture.ts";
import { languagesOf } from "../culture/languages.ts";
import { COLS, Province, ROWS } from "../population/model.ts";
import { POPULATION_EVENTS, marketsOf, type PopulationContext } from "../population/systems.ts";

export const SPACE_EVENTS = {
  satellite: defineEventType("space.satellite", 5),
  crew: defineEventType("space.crew", 5),
  station: defineEventType("space.station", 4),
  colony: defineEventType("space.colony", 6),
  /** A launch program's craft lost to what earlier launches left aloft. */
  lost: defineEventType("space.launch-lost", 4),
  /** The dead things aloft begin to strike each other faster than the air clears them. */
  cascade: defineEventType("space.debris-cascade", 5),
};

/** The settlers of a first colony, grown people all. */
export const COLONISTS = 500;
/** The tonnes set down for each settler: the settler, the halls' share, the first year's needs. */
export const SETTLER_TONNES = 1;
/** The share of a realm's machines a colony may take: a founding is a realm's great work. */
export const COLONY_SHARE = 0.5;
/** Years between one colony a realm founds and its next. */
export const COLONY_GAP = 40;

const FLIGHT = defineStream("space.flight");

/** The tonnes a first launch program lifts, in all (the trials and the first satellite). */
export const SATELLITE_TONNES = 40;
/** A crewed program's tonnes; a station's. */
export const CREW_TONNES = 400;
export const STATION_TONNES = 1000;
/**
 * Machines a unit of launch cost takes (rules/launch.ts prices a tonne in frames and
 * propellant): a first satellite program on oil engines from a home-like world costs a
 * large industrial realm about a fiftieth of the machines it holds.
 */
export const MACHINES_PER_COST = 600;
/** The share of a realm's machines it can give a flight program in a year. */
export const PROGRAM_SHARE = 0.15;
/** The yearly chance a realm able to fly does, before its reasons. */
export const FLIGHT_PACE = 0.25;

/** A realm's flight: its firsts, and how many launches since. */
export type Program = {
  readonly realm: Ref;
  satellite: Ref | null;
  crew: Ref | null;
  station: Ref | null;
  launches: number;
  /** Its programs lost to what was aloft: each its year and the tonnes it lifted (absent where none was). */
  lost?: [number, number][];
  /** The colonies it founded: each its land, and the event. */
  colonies: { cell: number; event: Ref; year: number }[];
};

export class SpaceStore implements StateStore {
  readonly name = "space.flight";
  /** Saved packed by column (kernel/pack.ts). */
  readonly packed = true;
  private readonly programs = new Map<string, Program>();
  /** The world's firsts. */
  first: { satellite: Ref | null; crew: Ref | null; station: Ref | null; colony: Ref | null } = {
    satellite: null,
    crew: null,
    station: null,
    colony: null,
  };

  of(realm: Ref): Program | undefined {
    return this.programs.get(realm);
  }
  program(realm: Ref): Program {
    let p = this.programs.get(realm);
    if (!p)
      this.programs.set(
        realm,
        (p = { realm, satellite: null, crew: null, station: null, launches: 0, colonies: [] }),
      );
    return p;
  }
  all(): Program[] {
    return [...this.programs.values()].sort((a, b) => (a.realm < b.realm ? -1 : 1));
  }
  pinned(): Ref[] {
    const out: Ref[] = [];
    for (const p of this.programs.values())
      for (const r of [p.satellite, p.crew, p.station, ...p.colonies.map((c) => c.event)])
        if (r) out.push(r);
    return out;
  }
  hashInto(h: Hasher): void {
    h.value(this.all()).value(this.first);
  }
  save(): unknown {
    return { programs: this.all(), first: this.first };
  }
  load(state: unknown): void {
    const s = state as { programs: Program[]; first: SpaceStore["first"] };
    s.first.colony ??= null;
    this.programs.clear();
    for (const p of s.programs)
      this.programs.set(p.realm, {
        ...p,
        colonies: (p.colonies ?? []).map((c) => ({ ...c })),
        ...(p.lost?.length ? { lost: p.lost.map((l) => [l[0], l[1]] as [number, number]) } : {}),
      });
    this.first = { ...s.first };
  }
}

export function spaceOf(world: World): SpaceStore {
  return world.store<SpaceStore>("space.flight");
}

/** A realm's machines: what its lands hold in store. */
export function machinesOfRealm(ctx: PopulationContext, p: Polity): number {
  const markets = marketsOf(ctx.world);
  let n = 0;
  for (const c of p.members) n += markets.get(c)?.stock[G.machines] ?? 0;
  return n;
}

/** Spend machines from a realm's lands, the richest first, until the cost is met. */
export function spendMachines(ctx: PopulationContext, p: Polity, cost: number): void {
  const markets = marketsOf(ctx.world),
    lands = [...p.members].sort(
      (a, b) =>
        (markets.get(b)?.stock[G.machines] ?? 0) - (markets.get(a)?.stock[G.machines] ?? 0) ||
        a - b,
    );
  let left = Math.ceil(cost);
  for (const c of lands) {
    if (left <= 0) break;
    const m = markets.get(c);
    if (m) left -= m.take("used", G.machines, left);
  }
}

/** The launcher a realm's seat can build for its world's speed to orbit, if any. */
export function launcherOfRealm(ctx: PopulationContext, p: Polity): Launcher | null {
  const home = homePlanet(ctx.world).generated.system.bodies[0]!;
  return launcherFor(
    (id) => knows(ctx, p.seat, id),
    toOrbit(home).total,
    madeFrames(ctx.world, p.seat),
  );
}

/** The factors of a first flight: the pull it overcame, the engine, the reasons, the realm's works. */
function flightFactors(
  ctx: PopulationContext,
  p: Polity,
  launcher: Launcher,
  reasons: Factor[],
  machines: number,
  cost: number,
): Factor[] {
  const g = homePlanet(ctx.world).generated,
    home = g.system.bodies[0]!,
    up = toOrbit(home),
    lore = loreOf(ctx.world),
    engine = launcher.propulsion.needs.at(-1)!,
    engineKnown = lore.get(p.seat, engine);
  return [
    {
      name: `the speed to orbit: ${up.total.toFixed(1)} km/s, by the world's pull (${home.gravity.toFixed(2)} g) and girth`,
      value: up.total,
      contribution: 1,
      source: { ref: g.planet.ref as Ref, role: "constraint" as const, weight: 1 },
    },
    {
      name: `${launcher.propulsion.words} (${launcher.propulsion.exhaust} km/s of exhaust), ${launcher.stages} stage${launcher.stages > 1 ? "s" : ""}`,
      value: launcher.fraction,
      contribution: 0.8,
      source: engineKnown ? { ref: engineKnown.event, role: "enabler" as const, weight: 1 } : null,
    },
    ...reasons,
    {
      name: "machines enough to spare",
      value: machines / Math.max(1, cost),
      contribution: 0.4,
      source: { ref: p.ref, role: "agent" as const, weight: 1 },
    },
  ].slice(0, 6);
}

/** Every launch the world has made, with its year and the tonnes it lifted (a program's firsts, its colonies' settlers). */
export function liftsOf(world: World): { year: number; tonnes: number; event: Ref }[] {
  const out: { year: number; tonnes: number; event: Ref }[] = [],
    at = (ref: Ref | null, tonnes: number) => {
      const e = ref ? world.events.get(ref) : undefined;
      if (e) out.push({ year: yearOfMoment(e.t), tonnes, event: ref! });
    };
  for (const p of spaceOf(world).all()) {
    at(p.satellite, SATELLITE_TONNES);
    at(p.crew, CREW_TONNES);
    at(p.station, STATION_TONNES);
    for (const c of p.colonies)
      out.push({ year: c.year, tonnes: COLONISTS * SETTLER_TONNES, event: c.event });
    // (Programs lost on the way up left their tonnes aloft too: told by `lost`, each its year.)
    for (const l of p.lost ?? []) out.push({ year: l[0], tonnes: l[1], event: p.realm });
  }
  return out;
}

/** The weight of the home world's air (bar), which drags down what is left aloft. */
function homeAir(ctx: PopulationContext): number {
  const g = ctx.generated,
    home = g.system.bodies.find((b) => b.kind === "home");
  return home?.pressure ?? KINDS[worldKindOf(g)].body.pressure;
}

/** What the world's launches have left aloft in a year (rules/launch.ts debrisOf): a reading, never stored. */
export function debrisNow(ctx: PopulationContext, year: number): Debris {
  const lifts = liftsOf(ctx.world);
  return lifts.length ? debrisOf(lifts, year, homeAir(ctx)) : CLEAR_SKY;
}

/** The year's flights: each realm able to fly may send up its first, then more. */
export function spaceYear(ctx: PopulationContext, t: SimTime): void {
  const { world } = ctx,
    store = spaceOf(world),
    lore = loreOf(world),
    year = yearOfMoment(t),
    wars = warsOf(world),
    // (What earlier launches left aloft: read once for the year, and only where anything has flown.)
    lifts = liftsOf(world),
    air = lifts.length ? homeAir(ctx) : 1,
    debris = lifts.length ? debrisOf(lifts, year, air) : CLEAR_SKY;
  // The year the strikes first outrun the air: told once, by the launches that left the most.
  // (Last year's flights saw only what had flown before them.)
  if (
    debris.cascade &&
    !debrisOf(
      lifts.filter((l) => l.year < year - 1),
      year - 1,
      air,
    ).cascade
  ) {
    const most = [...lifts].sort((a, b) => b.tonnes - a.tonnes || a.year - b.year).slice(0, 3);
    world.events.emit({
      type: SPACE_EVENTS.cascade.type,
      importance: 5,
      subjects: [],
      place: null,
      causes: most.map((l, i) => ({
        ref: l.event,
        role: i === 0 ? ("trigger" as const) : ("enabler" as const),
        weight: i === 0 ? 0.5 : 0.25,
      })),
      data: {
        left: Math.round(debris.left),
        critical: Math.round(debris.critical),
        launches: lifts.length,
        loss: Math.round(debris.loss * 100),
        year,
      },
    });
  }
  for (const p of politiesOf(world).living()) {
    const seat = p.seat;
    if (!knows(ctx, seat, "orbital-flight")) continue;
    // The next first a realm can reach for.
    const nextOf = (prog: Program): "satellite" | "crew" | "station" | null =>
        !prog.satellite
          ? "satellite"
          : !prog.crew && knows(ctx, seat, "life-support")
            ? "crew"
            : !prog.station && prog.crew && knows(ctx, seat, "stations")
              ? "station"
              : null,
      had = store.of(p.ref);
    // (A realm with nothing before it asks for no launcher: late, nearly every realm has made its firsts, and each was
    // reckoned a launcher every year to find that out.)
    if (had && !nextOf(had)) continue;
    const launcher = launcherOfRealm(ctx, p);
    if (!launcher) continue;
    const prog = store.program(p.ref),
      next = nextOf(prog);
    if (!next) continue;
    const tonnes =
        next === "satellite" ? SATELLITE_TONNES : next === "crew" ? CREW_TONNES : STATION_TONNES,
      // (Dearer by the armour, watching and dodging a littered sky asks: exactly as it was under a clear one.)
      cost = launcher.cost * tonnes * MACHINES_PER_COST * debris.costs,
      machines = machinesOfRealm(ctx, p);
    if (machines * PROGRAM_SHARE < cost) continue;
    // (No realm sends its craft up to be lost more likely than not: the sky is left to clear.)
    if (debris.loss > DEBRIS.dare) continue;
    // Its reasons: a rival already in the sky, a war, and its rulers' will.
    const reasons: Factor[] = [],
      rival = store.first[next];
    if (rival)
      reasons.push({
        name: `another realm there first`,
        value: 1,
        contribution: 1,
        source: { ref: rival, role: "trigger", weight: 1 },
      });
    const war = wars.fighting(p.ref)[0];
    if (war)
      reasons.push({
        name: "a war",
        value: 1,
        contribution: 0.5,
        source: { ref: war.event, role: "pressure", weight: 1 },
      });
    const drive = reasons.reduce((s, f) => s + f.contribution, 0.3);
    if (
      !(
        world.rng.real(FLIGHT, seat, t, next === "satellite" ? 0 : next === "crew" ? 1 : 2) <
        FLIGHT_PACE * drive
      )
    )
      continue;
    spendMachines(ctx, p, cost);
    // Its craft lost to what is aloft: the machines are spent, its tonnes join the litter, and it must try again.
    if (debris.loss > 0 && world.rng.real(FLIGHT, seat, t, 7) < debris.loss) {
      const worst = [...lifts].sort((a, b) => b.tonnes - a.tonnes || a.year - b.year)[0]!;
      world.events.emit({
        type: SPACE_EVENTS.lost.type,
        importance: 4,
        place: `cell:0:${seat}` as Ref,
        subjects: [p.ref],
        causes: [{ ref: worst.event, role: "trigger", weight: 1 }],
        data: {
          realm: p.town,
          what: next,
          cost: Math.round(cost),
          loss: Math.round(debris.loss * 100),
          aloft: Math.round(debris.fragments),
          year,
        },
      });
      (prog.lost ??= []).push([year, tonnes]);
      prog.launches++;
      continue;
    }
    const known = lore.get(
      seat,
      next === "satellite" ? "orbital-flight" : next === "crew" ? "life-support" : "stations",
    );
    const decision = world.decisions.record({
      rule: `space.${next}`,
      subject: p.ref,
      outcome: {
        launcher: `${launcher.propulsion.id}/${launcher.frame.id}`,
        stages: launcher.stages,
      },
      score: drive,
      threshold: 0,
      factors: flightFactors(ctx, p, launcher, reasons, machines, cost),
    });
    const causes: CauseRef[] = [{ ref: decision, role: "trigger", weight: 1 }];
    if (known) causes.push({ ref: known.event, role: "enabler", weight: 0.8 });
    const event = world.events.emit({
      type: SPACE_EVENTS[next].type,
      importance: store.first[next] ? 4 : 6,
      place: `cell:0:${seat}` as Ref,
      subjects: [p.ref],
      causes,
      data: {
        realm: p.town,
        speed: Math.round(launcher.speed * 10) / 10,
        engine: launcher.propulsion.id,
        stages: launcher.stages,
        cost: Math.round(cost),
        year,
      },
    });
    prog[next] = event;
    prog.launches++;
    if (!store.first[next]) store.first[next] = event;
  }
  colonyYear(ctx, t);
  lateYear(ctx, t);
}

/** A body a realm could settle: its site, the cost of setting its settlers down, the halls' upkeep. */
type Prospect = { cell: number; body: SystemBody; cost: number; upkeep: number; route: number };

/** The bodies a realm's seat could settle now: livable for its people, within its drive's reach, a site free. */
export function prospects(ctx: PopulationContext, p: Polity): Prospect[] {
  const g = ctx.generated;
  if (!isProvinceWorld(g)) return [];
  const bodies = g.system.bodies,
    home = bodies[0]!,
    knowsHere = (id: string) => knows(ctx, p.seat, id),
    list: Bodylike[] = bodies.map((b) => ({
      around: bodies.findIndex((x) => x.ref === b.orbit.around),
      a: b.orbit.a,
      periodDays: b.orbit.periodDays,
      mass: b.mass,
      radius: b.radius,
      pressure: b.pressure,
    })),
    out: Prospect[] = [];
  g.offworld.sites.forEach((site, i) => {
    const cell = g.offworld.base + i;
    if (ctx.provinces.get(cell)?.total()) return;
    // One settled site on a body at a time is where a colony begins; its others fill from it.
    // (The sites kept for ships to other stars are not the home system's.)
    if (site.site > 0 || site.body < 0) return;
    const body = bodies[site.body]!,
      h = habitability(body, g.life.people?.body ?? null, home, worldLife(g));
    if (!h.livable) return;
    const route = routeTo(list, site.body, g.star.mass, g.laws?.gravity),
      way = delivered(knowsHere, toOrbit(home).total, route.speed);
    if (!way) return;
    out.push({
      cell,
      body,
      cost: way.cost * SETTLER_TONNES * COLONISTS * MACHINES_PER_COST,
      upkeep: h.upkeep,
      route: route.speed,
    });
  });
  // The cheapest to reach and keep first (ties to the lower land).
  return out.sort(
    (a, b) => a.cost * (1 + a.upkeep / 10) - b.cost * (1 + b.upkeep / 10) || a.cell - b.cell,
  );
}

/** A realm with a station and the knowledge of habitats sets its first settlers down on another body. */
function colonyYear(ctx: PopulationContext, t: SimTime): void {
  const { world } = ctx,
    store = spaceOf(world),
    year = yearOfMoment(t),
    realms = politiesOf(world);
  for (const p of realms.living()) {
    const prog = store.of(p.ref);
    if (!prog?.station || !knows(ctx, p.seat, "habitats") || !knows(ctx, p.seat, "transfer-flight"))
      continue;
    const last = prog.colonies.at(-1);
    if (last && year - last.year < COLONY_GAP) continue;
    // The settlers come from the realm's most crowded land, which must keep four times as many.
    const origin = p.members
      .map((c) => ctx.provinces.get(c))
      .filter((x): x is Province => x !== undefined && !offworldSite(ctx.generated, x.cell))
      .sort((a, b) => b.total() - a.total() || a.cell - b.cell)[0];
    if (!origin || origin.total() < COLONISTS * 5) continue;
    const seat = origin;
    const machines = machinesOfRealm(ctx, p),
      choice = prospects(ctx, p).find((x) => x.cost <= machines * COLONY_SHARE);
    if (!choice) continue;
    // A reason to go: a rival already there, crowding at home, and the rulers' will.
    const reasons: Factor[] = [],
      rival = store.first.colony;
    if (rival)
      reasons.push({
        name: "another realm's colony",
        value: 1,
        contribution: 1,
        source: { ref: rival, role: "trigger", weight: 1 },
      });
    if (seat.lastFamine)
      reasons.push({
        name: "hunger at home",
        value: 1,
        contribution: 0.5,
        source: { ref: seat.lastFamine, role: "pressure", weight: 1 },
      });
    const drive = reasons.reduce((s, f) => s + f.contribution, 0.3);
    if (!(world.rng.real(FLIGHT, p.seat, t, 3) < FLIGHT_PACE * drive)) continue;
    found(ctx, p, origin, choice, reasons, machines, year, t);
    // One founding a year in all the world (each the year's great voyage).
    return;
  }
}

/**
 * Settlers set down in a new land (a colony's halls, or a ship): grown people of the
 * sending land from each band and work as they are, their move recorded as a migration,
 * carrying every principle the realm's seat knows, sowing, their share of their land's
 * goods and a year of food, its ways and tongue as they left; a land of the realm.
 */
export function settle(
  ctx: PopulationContext,
  p: Polity,
  seat: Province,
  cell: number,
  decision: Ref,
  event: Ref,
  year: number,
): void {
  const { world, history } = ctx,
    lore = loreOf(world);
  // The settlers: grown people of the seat, drawn from each band and work as they are.
  const moved = new Array<number>(ROWS * COLS).fill(0),
    byOccupation = new Array<number>(COLS).fill(0);
  let pool = 0;
  for (let r = 0; r < ROWS; r++) {
    const band = r % BANDS;
    if (ctx.life.bands[band]! < ctx.life.adulthood || band > 6) continue;
    for (let o = 0; o < COLS; o++) pool += seat.counts.get(r, o);
  }
  let left = COLONISTS;
  for (let r = 0; r < ROWS && left > 0; r++) {
    const band = r % BANDS;
    if (ctx.life.bands[band]! < ctx.life.adulthood || band > 6) continue;
    for (let o = 0; o < COLS && left > 0; o++) {
      const n = Math.min(
        left,
        seat.counts.get(r, o),
        Math.ceil((seat.counts.get(r, o) * COLONISTS) / pool),
      );
      if (n <= 0) continue;
      moved[r * COLS + o] = n;
      byOccupation[o] = byOccupation[o]! + n;
      left -= n;
    }
  }
  const settlers = COLONISTS - left,
    // (A land its people died out on is a land still, with its record: those who come now are its people.)
    colony = ctx.provinces.get(cell) ?? ctx.provinces.add(new Province(cell, year, event));
  moved.forEach((n, i) => {
    if (!n) return;
    const r = Math.floor(i / COLS),
      o = i % COLS;
    seat.counts.add(r, o, -n);
    colony.counts.add(r, o, n);
  });
  history.addFlow({
    from: seat.cell,
    to: cell,
    year,
    count: settlers,
    byOccupation,
    decision,
    event,
  });
  world.events.emit({
    type: POPULATION_EVENTS.peopled.type,
    place: colony.ref,
    causes: [{ ref: event, role: "trigger", weight: 1 }],
    data: { people: settlers },
  });
  // They carry what they know: sowing, and every principle the seat knows.
  colony.knowsCultivation = true;
  colony.cultivation = seat.cultivation;
  colony.herding = seat.herding;
  for (const [id, k] of lore.of(p.seat))
    if (!lore.get(cell, id)) lore.learn(cell, id, k, principle(id));
  // A year of food and their share of the seat's goods.
  const markets = marketsOf(world),
    from = markets.of(seat.cell),
    to = markets.of(cell),
    people = Math.max(1, seat.total() + settlers);
  for (let good = 0; good < GOODS.length; good++)
    to.move(
      "carriedIn",
      good,
      from.move("carriedOut", good, Math.floor((from.stock[good]! * settlers) / people)),
    );
  to.move("carriedIn", G.grain, settlers * 12);
  if (from.metalworking) to.metalworking = from.metalworking;
  // Their ways and tongue, the seat's as they left it (the far world's ways drift from there).
  const culture = cultureOf(world),
    ways = culture.get(seat.cell);
  if (ways)
    culture.set(
      driftedWays(
        world,
        ways,
        cell,
        1,
        event,
        // (Halls sealed against another world draw their ways as the seat's land never did.)
        landShift(ctx.generated, seat.cell, cell, ctx.medium, ctx.life.appetite),
      ),
    );
  const langs = languagesOf(world),
    spoken = langs.of(seat.cell);
  if (spoken) langs.speak(cell, spoken.index, event);
  const realms = politiesOf(world),
    was = realms.of(cell);
  if (was?.ref !== p.ref) {
    if (was) realms.leave(was, cell);
    realms.join(p, cell);
  }
}

/** Set a colony down: settlers, their share of the seat's goods, its knowledge and ways, a place in the realm. */
function found(
  ctx: PopulationContext,
  p: Polity,
  seat: Province,
  choice: Prospect,
  reasons: Factor[],
  machines: number,
  year: number,
  t: SimTime,
): void {
  const { world, history } = ctx,
    store = spaceOf(world),
    lore = loreOf(world),
    habitsKnown = lore.get(p.seat, "habitats");
  spendMachines(ctx, p, choice.cost);
  const decision = world.decisions.record({
    rule: "space.colony",
    subject: p.ref,
    outcome: { cell: choice.cell, body: choice.body.designation },
    score: choice.cost,
    threshold: 0,
    factors: [
      {
        name: `${choice.body.designation}, livable in halls: ${choice.upkeep.toFixed(1)} machines a settler a year to keep`,
        value: choice.upkeep,
        contribution: 1,
        source: { ref: choice.body.ref, role: "enabler" as const, weight: 1 },
      },
      {
        name: `the way there: ${choice.route.toFixed(1)} km/s from the home world's orbit`,
        value: choice.route,
        contribution: 0.7,
        source: lore.get(p.seat, "transfer-flight")
          ? { ref: lore.get(p.seat, "transfer-flight")!.event, role: "enabler" as const, weight: 1 }
          : null,
      },
      ...reasons,
      {
        name: "machines enough to spare",
        value: machines / Math.max(1, choice.cost),
        contribution: 0.4,
        source: { ref: p.ref, role: "agent" as const, weight: 1 },
      },
    ].slice(0, 6),
  });
  const causes: CauseRef[] = [{ ref: decision, role: "trigger", weight: 1 }];
  if (habitsKnown) causes.push({ ref: habitsKnown.event, role: "enabler", weight: 0.8 });
  const event = world.events.emit({
    type: SPACE_EVENTS.colony.type,
    importance: store.first.colony ? 5 : 6,
    place: cellRef(0, choice.cell),
    subjects: [p.ref, cellRef(0, choice.cell), choice.body.ref],
    causes,
    data: { realm: p.town, body: choice.body.designation, settlers: COLONISTS, year },
  });
  settle(ctx, p, seat, choice.cell, decision, event, year);
  store.program(p.ref).colonies.push({ cell: choice.cell, event, year });
  if (!store.first.colony) store.first.colony = event;
}

export function installSpace(world: World, ctx: () => PopulationContext): SpaceStore {
  const store = world.register(new SpaceStore());
  world.addPinner(() => store.pinned());
  world.system({ key: "197.space.year", every: YEAR, run: (t) => spaceYear(ctx(), t) });
  installVoyages(world, ctx);
  // (A hand's ask of a realm's next ship, Live a Line's space: dormant till asked, asks.ts.)
  installSpaceAsks(
    world,
    (ref) => politiesOf(world).get(ref)?.ended === null,
    (ref) => clusterOf(world).some((s) => s.ref === ref),
  );
  installFilled(world);
  installContact(world, ctx);
  installFarReigns(world, ctx);
  installStarWars(world, ctx);
  installLanes(world, ctx);
  installPeoples(world, ctx);
  installTrade(world, ctx);
  installNations(world, ctx);
  installFarLife(world, ctx);
  const late = world.register(new LateStore());
  installSurface(world, late);
  world.addPinner(() => late.pinned());
  return store;
}

import { clusterOf, installVoyages } from "./voyages.ts";
import { installSpaceAsks } from "./asks.ts";
import { installFilled } from "./filled.ts";
import { installContact } from "./contact.ts";
import { installFarReigns } from "./far-reigns.ts";
import { installStarWars } from "./starwar.ts";
import { installLanes } from "./lane-visits.ts";
import { installPeoples } from "./peoples.ts";
import { installTrade } from "./trade.ts";
import { installNations } from "./nations.ts";
import { installFarLife } from "./farlife.ts";
import { installSurface, lateYear } from "./late.ts";
import { LateStore } from "./late-store.ts";
