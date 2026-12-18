// Lore (docs/architecture §22): what each land knows of the principles. A land
// finds a principle when it knows what the principle needs and the people who
// would find it are there — crafters at the wheel, farmers at the plough, leaders
// at the reckoning of seasons — pushed by what presses them (a famine) and allowed
// by what the land holds (a river, the sea, hills, an ore within reach). Finding
// is a recorded decision whose factors cite those drivers. What one land knows its
// neighbours learn, the more readily with alike speech, a road between them and a
// realm in common, faster once writing is known. The older roots — sowing and
// smelting copper — are known by the systems that found them. A land's lore sums
// into effects the owning systems read: yields, keeping, crafts, carrying, health,
// a realm's reach, written law.
import {
  YEAR,
  defineEventType,
  dmath,
  defineStream,
  yearOfMoment,
  type CauseRef,
  type Factor,
  Hasher,
  type Ref,
  type SimTime,
  type StateStore,
  type World,
} from "../../kernel/index.ts";
import {
  cellRef,
  functionsOf,
  keptKey,
  meansNumbers,
  meansOfWorld,
  seamRef,
  surfaceOre,
  tongueLikeness,
  type HomeWorld,
} from "../../gen/index.ts";
import {
  EFFECTS,
  LESSON_CAUSE,
  METAL_ROOTS,
  OCC,
  PRINCIPLES,
  PRINCIPLE_INDEX,
  SMELTING,
  affordsPrinciple,
  causesAnswered,
  pushOf,
  liftingEngine,
  matterShuts,
  needsMet,
  reachIn,
  turnsAside,
  type Effect,
  type Principle,
  HOLD,
  GRANT_HOLD,
  adultHazard,
  grantPull,
  lockHold,
  timePreference,
  PRINCIPLE_DEPTH,
  WAY,
  inquiryOf,
  inquiryShare,
  joinedBy,
  measuresOf,
  wordPace,
  substrateOf,
  type SubstrateFacts,
} from "../../rules/index.ts";
import { ORG } from "../../rules/index.ts";
import { orgInquiryOf } from "../order/groups-kept.ts";

/** Each effect's place in a land's totals. */
const EFFECT_INDEX: ReadonlyMap<string, number> = new Map(EFFECTS.map((e, i) => [e, i]));
import type { PopulationContext } from "../population/systems.ts";
import { marketGoodRef, type MarketStore } from "../economy/market.ts";
import { oreKnown } from "../economy/heat.ts";
import { cultureOf } from "../culture/culture.ts";
import { politiesOf } from "../polity/polity.ts";
import { lessonsOf, pressIn } from "./lessons-store.ts";
import { laneLawOf } from "../space/lanes.ts";
import { holdOf } from "../order/holds.ts";
import { holdsAgain, lostOf, RETAKE_AFTER } from "./lost-store.ts";
import { lettersOf } from "./letters.ts";
import { grantOf, tallyLore } from "./rights.ts";
import type { MaterialsStore } from "./materials.ts";
import type { HealthStore } from "../health/health.ts";
import { richestFuelMj } from "../economy/energy.ts";

export const LORE_EVENTS = {
  found: defineEventType("lore.found", 5),
  learned: defineEventType("lore.learned", 2),
};

const FIND = defineStream("lore.find");
/**
 * The pace of finding: a principle's rate is how readily one people well placed to
 * find it would, and a peopled continent holds many peoples. This keeps the tree
 * unfolding over centuries rather than decades.
 */
export const LORE_PACE = 0.02;
/** How readily a land learns what a neighbour knows, in a year, before speech and roads. */
export const LEARNING = 0.03;
/**
 * Across the sea, from those a land's ships trade with: what is carried is shown as well as told, so tongues matter
 * less (at least this alike: traders always find words), and the more it lacks the more lies in front of it to copy:
 * so much more readily for each principle it is behind. (Est: at most a principle a year, as any land, so sixty
 * behind is a century or so: as fast as a people have ever caught up.)
 */
export const CARRIED_LIKE = 0.5,
  CARRIED_BEHIND = 0.25;
/**
 * Many hands: a land of ninety thousand at a craft finds it twice as readily as one of
 * fifty, one of near a million three times — each tenfold more adds only as much again.
 * Small early lands are barely touched; the great lands of the age of iron and steam no
 * longer wait on the luck of a few.
 */
export const MANY_HANDS = 10_000;
const LEARN = defineStream("lore.learn");

export type Known = { readonly year: number; readonly event: Ref };

export class LoreStore implements StateStore {
  readonly name = "lore.known";
  /** Saved packed by column (kernel/pack.ts). */
  readonly packed = true;
  private readonly known = new Map<number, Map<string, Known>>();
  /** Each land's effects, summed from what it knows (derived; rebuilt as lore grows). */
  private readonly totals = new Map<number, Float64Array>();
  /** How many lands know each principle (derived). */
  private readonly lands = new Map<string, number>();
  /**
   * What each land may yet come to by what it knows alone, as last read (see `openKept`): a cache, never saved, let go
   * on loading.
   */
  private readonly opens = new Map<
    number,
    {
      readonly known: ReadonlyMap<string, Known> | undefined;
      readonly size: number;
      readonly flags: number;
      readonly means: unknown;
      readonly list: readonly Principle[];
    }
  >();
  /**
   * What `make` gives for a land, kept while all it reads stands: what the land knows (its map and that map's size: a land
   * that forgets is given a new map, see `forget`), `flags` (what the older systems know for it) and its world's `means`.
   */
  openKept(
    cell: number,
    known: ReadonlyMap<string, Known> | undefined,
    flags: number,
    means: unknown,
    make: () => readonly Principle[],
  ): readonly Principle[] {
    const had = this.opens.get(cell),
      size = known?.size ?? 0;
    if (
      had &&
      had.known === known &&
      had.size === size &&
      had.flags === flags &&
      had.means === means
    )
      return had.list;
    const list = make();
    this.opens.set(cell, { known, size, flags, means, list });
    return list;
  }
  /**
   * Every learning and every forgetting folded in as it happens, so a checkpoint hashes one
   * digest, not every land's whole knowledge every year.
   */
  private digest = "";
  private count = 0;

  /**
   * The land last asked of and what it knows (NaN: none): a land is asked of many principles in turn, hundreds of thousands
   * of asks a year. Let go wherever a land's map is made, replaced or let go.
   */
  private lastCell = NaN;
  private lastKnown: Map<string, Known> | undefined = undefined;

  get(cell: number, id: string): Known | undefined {
    // (By its number where it is a principle: one map asked, the same for every land, and the land's list read.)
    const i = PRINCIPLE_INDEX.get(id);
    if (i !== undefined) {
      if (cell !== this.lastAtCell) {
        this.lastAt = this.byIndex.get(cell);
        this.lastAtCell = cell;
      }
      return this.lastAt?.[i];
    }
    if (cell !== this.lastCell) {
      this.lastKnown = this.known.get(cell);
      this.lastCell = cell;
    }
    return this.lastKnown?.get(id);
  }

  /**
   * What a land knows by principle number (PRINCIPLE_INDEX; `principleAt`): the same entries `known` holds, a list a land, for
   * the readers asked of every land a month or a year (`get` by name is a land's map asked; this, its list read).
   */
  private readonly byIndex = new Map<number, (Known | undefined)[]>();
  /**
   * How many principles one land knows that another does not: as asking `get` of each in turn, both lands' lists read once
   * (asked by turns of two lands, `get` read each land's list afresh at every ask).
   */
  lacking(knower: number, of: number): number {
    const theirs = this.byIndex.get(knower);
    if (!theirs) return 0;
    const mine = this.byIndex.get(of);
    let c = 0;
    for (let i = 0; i < theirs.length; i++) if (theirs[i] && !mine?.[i]) c++;
    return c;
  }
  private lastAtCell = NaN;
  private lastAt: (Known | undefined)[] | undefined = undefined;
  at(cell: number, i: number): Known | undefined {
    if (cell !== this.lastAtCell) {
      this.lastAt = this.byIndex.get(cell);
      this.lastAtCell = cell;
    }
    return this.lastAt?.[i];
  }
  private putAt(cell: number, id: string, k: Known | undefined): void {
    const i = PRINCIPLE_INDEX.get(id);
    if (i === undefined) return;
    let list = this.byIndex.get(cell);
    if (!list) {
      if (!k) return;
      this.byIndex.set(
        cell,
        (list = new Array<Known | undefined>(PRINCIPLES.length).fill(undefined)),
      );
      this.lastAtCell = NaN;
    }
    list[i] = k;
  }

  /** What a land knows, in the order it came to know it (roots excluded). */
  of(cell: number): [string, Known][] {
    return [...(this.known.get(cell)?.entries() ?? [])].sort(
      (a, b) => a[1].year - b[1].year || (a[0] < b[0] ? -1 : 1),
    );
  }

  /** What a land knows, in no order: for a reading that only asks what and when (signals: host/known.ts). */
  entries(cell: number): Iterable<[string, Known]> {
    return this.known.get(cell)?.entries() ?? [];
  }

  /**
   * What a land knows, as kept (undefined: nothing). It grows as a land learns; where it forgets (K1) the land's map is a new
   * one, and a load makes each land's anew: a reading may keep what it derives of it by this map while its size stands
   * (economy/energy.ts).
   */
  knownOf(cell: number): ReadonlyMap<string, Known> | undefined {
    return this.known.get(cell);
  }

  /** The lands that know anything. */
  cells(): IterableIterator<number> {
    return this.known.keys();
  }

  /**
   * What other systems read off what a land knows and its world as made, as last read (see `readOff`): a cache, never saved,
   * let go on loading.
   */
  private readonly read = new Map<
    string,
    Map<
      number,
      {
        readonly known: ReadonlyMap<string, Known>;
        readonly size: number;
        readonly stamp: string;
        readonly value: unknown;
      }
    >
  >();
  /**
   * What `make` gives for a land, kept while the land knows what it knows (its map and that map's size, as `openKept`): for a
   * reading of nothing but what it knows and its world as made. A land that knows nothing is read each time. `stamp`: what
   * else it reads, as a key that changes with it (a reading of the land's ground as it now stands gives the ground's key:
   * kept past a change of its ground, a world that went on read its fields as they were, one loaded from a save as they are).
   */
  readOff<T>(cell: number, name: string, make: () => T, stamp = ""): T {
    const known = this.known.get(cell);
    if (!known) return make();
    let by = this.read.get(name);
    if (!by) this.read.set(name, (by = new Map()));
    const had = by.get(cell);
    if (had && had.known === known && had.size === known.size && had.stamp === stamp)
      return had.value as T;
    const value = make();
    by.set(cell, { known, size: known.size, stamp, value });
    return value;
  }
  learn(cell: number, id: string, k: Known, p: Principle): void {
    let m = this.known.get(cell);
    if (!m) {
      this.known.set(cell, (m = new Map()));
      this.lastCell = NaN;
    }
    if (!m.has(id)) this.lands.set(id, (this.lands.get(id) ?? 0) + 1);
    m.set(id, k);
    this.putAt(cell, id, k);
    this.digest = new Hasher().string(this.digest).int(cell).string(id).value(k).hex();
    this.count++;
    const t = this.totals.get(cell) ?? new Float64Array(EFFECTS.length);
    EFFECTS.forEach((e, i) => (t[i] = t[i]! + (p.effects[e] ?? 0)));
    this.totals.set(cell, t);
    this.lastTotalsCell = NaN;
  }

  /**
   * A land no longer knows a principle (K1). Its totals are summed again from what it still knows, in the order a save
   * reads them back, so a craft gone takes exactly what it brought.
   */
  forget(cell: number, id: string): void {
    const m = this.known.get(cell);
    if (!m?.delete(id)) return;
    this.lastCell = NaN;
    this.putAt(cell, id, undefined);
    this.lands.set(id, (this.lands.get(id) ?? 1) - 1);
    this.digest = new Hasher().string(this.digest).int(cell).string("-").string(id).hex();
    this.count++;
    if (!m.size) {
      this.known.delete(cell);
      this.byIndex.delete(cell);
      this.lastAtCell = NaN;
      this.totals.delete(cell);
      this.lastTotalsCell = NaN;
      return;
    }
    // (A new map for what it knows now: a reading keeps what it derives by the map and its size (knownOf), and a land that
    // forgets one thing and learns another would stand at the same size.)
    this.known.set(cell, new Map(m));
    const t = new Float64Array(EFFECTS.length);
    for (const [known] of this.of(cell)) {
      const p = PRINCIPLES[PRINCIPLE_INDEX.get(known)!]!;
      EFFECTS.forEach((e, i) => (t[i] = t[i]! + (p.effects[e] ?? 0)));
    }
    this.totals.set(cell, t);
    this.lastTotalsCell = NaN;
  }

  /** How many principles a land knows. */
  sizeOf(cell: number): number {
    return this.known.get(cell)?.size ?? 0;
  }

  /** How many lands know a principle. */
  landsKnowing(id: string): number {
    return this.lands.get(id) ?? 0;
  }

  /** The lands that know a principle (lowest first): walks every land, for what happens rarely. */
  knowers(id: string): number[] {
    const out: number[] = [];
    for (const [cell, m] of this.known) if (m.has(id)) out.push(cell);
    return out.sort((a, b) => a - b);
  }

  /** A land's total of an effect. */
  effect(cell: number, e: Effect): number {
    if (cell !== this.lastTotalsCell) {
      this.lastTotals = this.totals.get(cell);
      this.lastTotalsCell = cell;
    }
    return this.lastTotals?.[EFFECT_INDEX.get(e)!] ?? 0;
  }
  /** The land last asked of its totals, and them (NaN: none), as `get` keeps its map: let go wherever its totals are set. */
  private lastTotalsCell = NaN;
  private lastTotals: Float64Array | undefined = undefined;

  pinned(): Ref[] {
    const refs: Ref[] = [];
    for (const m of this.known.values()) for (const k of m.values()) refs.push(k.event);
    return refs;
  }

  hashInto(h: Hasher): void {
    h.string(this.digest).int(this.count);
  }

  /**
   * A land's totals as loading sums them: what it knows in the order a save keeps it (`of`), each effect added in turn.
   */
  private summedAsSaved(cell: number): Float64Array {
    const t = new Float64Array(EFFECTS.length);
    for (const [id] of this.of(cell)) {
      const p = PRINCIPLES[PRINCIPLE_INDEX.get(id)!]!;
      EFFECTS.forEach((e, i) => (t[i] = t[i]! + (p.effects[e] ?? 0)));
    }
    return t;
  }

  /**
   * (`summed`: the totals of the few lands where they are not what loading would sum. A land's totals are summed as it
   * learns, and a land that learned two things in a year need not have learned them in the order a save keeps them in:
   * the same numbers added in another order can differ in their last place. By first light's year 1,500 four lands' did,
   * and the world loaded from a save went another way from the next year's trade on. Those lands' totals are kept as they
   * stand; a save from before has none, and its lands are summed as they always were.)
   */
  save(): unknown {
    const summed: number[][] = [];
    for (const cell of [...this.totals.keys()].sort((a, b) => a - b)) {
      const now = this.totals.get(cell)!,
        loaded = this.summedAsSaved(cell);
      if (now.some((x, i) => !Object.is(x, loaded[i]))) summed.push([cell, ...now]);
    }
    return {
      known: [...this.known.keys()].sort((a, b) => a - b).map((c) => [c, this.of(c)]),
      digest: this.digest,
      count: this.count,
      ...(summed.length ? { summed } : {}),
    };
  }

  load(state: unknown): void {
    this.known.clear();
    this.lastCell = NaN;
    this.byIndex.clear();
    this.lastAtCell = NaN;
    this.totals.clear();
    this.lastTotalsCell = NaN;
    this.lands.clear();
    this.opens.clear();
    this.read.clear();
    const byId = new Map(PRINCIPLES.map((p) => [p.id, p]));
    const s = state as {
      known: [number, [string, Known][]][];
      digest?: string;
      count?: number;
      summed?: number[][];
    };
    for (const [cell, list] of s.known)
      for (const [id, k] of list) this.learn(cell, id, k, byId.get(id)!);
    for (const [cell, ...xs] of s.summed ?? [])
      if (this.totals.has(cell!)) this.totals.set(cell!, Float64Array.from(xs));
    this.lastTotalsCell = NaN;
    // The fold goes on from where it stood (the order it was learned in, not the save's).
    if (s.digest !== undefined) {
      this.digest = s.digest;
      this.count = s.count ?? this.count;
    }
  }
}

export function loreOf(world: World): LoreStore {
  return world.store<LoreStore>("lore.known");
}

/** Whether a land knows a principle: the roots by the older systems, the rest by its lore. */
/** What else makes a land's inquiry the readier (its learned: sim/lore/academy.ts), each a factor (1: none). */
const INQUIRES: ((world: World, cell: number) => number)[] = [];
export function inquiresMore(f: (world: World, cell: number) => number): void {
  if (!INQUIRES.includes(f)) INQUIRES.push(f);
}

/** A principle's number (PRINCIPLE_INDEX), for `LoreStore.at` and `knowsAt`: one not among PRINCIPLES is an error where it is named. */
export function principleAt(id: string): number {
  const i = PRINCIPLE_INDEX.get(id);
  if (i === undefined) throw new Error(`no principle ${id}`);
  return i;
}

/** As `knows`, of a principle by its number (never a root: those are asked by name). */
export function knowsAt(ctx: PopulationContext, cell: number, i: number): boolean {
  return !!loreOf(ctx.world).at(cell, i);
}

export function knows(ctx: PopulationContext, cell: number, id: string): boolean {
  if (id === "cultivation") return !!ctx.provinces.get(cell)?.knowsCultivation;
  if (id === "metalworking")
    return !!ctx.world.store<MarketStore>("economy.markets").get(cell)?.metalworking;
  return !!loreOf(ctx.world).get(cell, id);
}

/** The land within two steps that holds an ore, if any: own land first. */
// Which land within two steps holds an ore: a pure function of the generated world and its ground as it stands, kept.
const ORE_NEAR = new Map<string, number | null>();
function oreNear(ctx: PopulationContext, cell: number, kind: string): number | null {
  const key = `${keptKey(ctx.generated)}:${cell}:${kind}`;
  if (ORE_NEAR.has(key)) return ORE_NEAR.get(key)!;
  if (ORE_NEAR.size > 100_000) ORE_NEAR.clear();
  const found = findOreNear(ctx, cell, kind);
  ORE_NEAR.set(key, found);
  return found;
}
function findOreNear(ctx: PopulationContext, cell: number, kind: string): number | null {
  const g = ctx.generated,
    has = (c: number) =>
      ctx.generated.deposits.some((d) => d.cell === c && d.kind === kind) || surfaceOre(g, c, kind);
  if (has(cell)) return cell;
  const near: number[] = [];
  for (let k = g.grid.offsets[cell]!; k < g.grid.offsets[cell + 1]!; k++) {
    const n = g.grid.neighbours[k]!;
    near.push(n);
    for (let j = g.grid.offsets[n]!; j < g.grid.offsets[n + 1]!; j++)
      near.push(g.grid.neighbours[j]!);
  }
  return [...new Set(near)].sort((a, b) => a - b).find(has) ?? null;
}

/**
 * Whether a land has an ore within reach to find a craft by, and what to cite (Phase 52 M216): a
 * metal's ore by the one rule its smelters go by — its own land's (1), else a neighbour's (0.5) —
 * else the metal itself held in its market, brought down a road or kept (0.5); salt, coal, oil and
 * the vents within two steps, as before. (Phase 54: only ore the furnace the finding would bring can
 * work — a bloomery's heat for iron.)
 */
export function oreDriver(
  ctx: PopulationContext,
  cell: number,
  kind: string,
  bringing?: string,
): { value: number; ref: Ref } | null {
  const smelt = SMELTING.find((s) => s.ore === kind);
  if (!smelt) {
    const c = oreNear(ctx, cell, kind);
    if (c === null) return null;
    // Coal and oil cite what laid them down: the field, or the age that buried it.
    const seam =
      kind === "coal" || kind === "oil" ? (seamRef(ctx.generated, c, kind) as Ref | null) : null;
    return { value: c === cell ? 1 : 0.5, ref: seam ?? cellRef(0, c) };
  }
  // (A people may come to know by what was there, though the lode be gone: the ages do not wait on a mine. E1.)
  const ore = oreKnown(ctx, cell, kind, bringing);
  if (ore) return { value: ore.cell === cell ? 1 : 0.5, ref: ore.ref };
  const markets = ctx.world.store<MarketStore>("economy.markets"),
    m = markets.get(cell);
  if (!m || (m.stock[smelt.good]! <= 0 && m.book("in", smelt.good) <= 0)) return null;
  const road = markets.flows.find((f) => f.to === cell && f.good === smelt.good);
  return {
    value: 0.5,
    ref: (road && markets.route(road.from, cell)) || marketGoodRef(cell, smelt.good),
  };
}

/**
 * Whether a world's matter allows a principle (Phase 66): what it asks of that matter is met, or it is
 * never found there, however much its people know. (Asked last, of those with all else in place.)
 */
export function matterAllows(g: HomeWorld, p: Principle): boolean {
  return !p.asks || !matterShuts(p, functionsOf(g));
}

/** Whether the laws of this universe allow a principle (Phase 68): shut, it comes to no one by any road. */
export function lawAllows(world: World, p: Principle): boolean {
  return p.law !== "lanes" || laneLawOf(world).open;
}

/** Each principle's causes it answers (rules/lessons.ts causesAnswered), by its effects. */
const ANSWERS: ReadonlyMap<string, readonly string[]> = new Map(
  PRINCIPLES.map((p) => [p.id, causesAnswered(p)]),
);

/**
 * What presses a land's finding (rules/lessons.ts pushOf), by cause: its own losses, and its realm's hosts'. Null where neither has
 * lost anything, so a world that has learned nothing finds as it did.
 */
function pressesOn(
  world: World,
  cell: number,
  realm: Ref | null,
  year: number,
): ((cause: string) => number) | null {
  const lessons = lessonsOf(world);
  if (!lessons || !lessons.holders.size) return null;
  const own = lessons.get(cellRef(0, cell)),
    hosts = realm ? lessons.get(realm) : undefined;
  if (!own?.causes.size && !hosts?.causes.size) return null;
  // (Each cause read once a land's year: every principle open to it asks again.)
  const known = new Map<string, number>();
  return (cause) => {
    let v = known.get(cause);
    if (v === undefined) {
      v = Math.max(pressIn(own, cause, year), pressIn(hosts, cause, year));
      known.set(cause, v);
    }
    return v;
  };
}

/**
 * What a land may find next: what it knows meets the principle's needs, and only what its people's body allows (no kilns without
 * fire, no wheels in the water), and what their world's heat, matter and laws allow (Phase 56, F2, Phase 66, 68). `here`: whether it
 * knows a principle.
 */
function openOf(
  ctx: PopulationContext,
  here: (id: string) => boolean,
  means = meansOfWorld(ctx.generated),
  lifts = liftingEngine(meansNumbers(ctx.generated)),
  /** Which rows are asked at all: those found by looking (a rate), unless said. */
  asked: (p: Principle) => boolean = (p) => p.rate > 0,
  /** The land asking, where its own stuffs are asked of too (materials.ts: a switch of crystal wants its crystal pure). */
  cell?: number,
): Principle[] {
  const reach = reachIn(means, here),
    made = cell !== undefined && (ctx.world.peek<MaterialsStore>("lore.materials") ?? null);
  // (What it knows already is asked first: late, a land knows nearly all of them, and each of the rest only reads.)
  return PRINCIPLES.filter(
    (p) =>
      asked(p) &&
      !here(p.id) &&
      needsMet(p, here) &&
      affordsPrinciple(p, ctx.medium, reach, means.wants) &&
      (!p.body?.lifts || (lifts !== null && here(lifts.id))) &&
      matterAllows(ctx.generated, p) &&
      lawAllows(ctx.world, p) &&
      (!made || made.allows(ctx, cell!, p.id)),
  );
}

/** What a land may find next (`openOf`), as its lore stands: for its page. Only reads. */
export function findableAt(ctx: PopulationContext, cell: number): Principle[] {
  return openOf(ctx, (id) => knows(ctx, cell, id), undefined, undefined, undefined, cell);
}

/** The lore's year: each land may find one principle and learn one from a neighbour. */
export function loreYear(ctx: PopulationContext, t: SimTime): void {
  const { world, generated: g } = ctx,
    store = loreOf(world),
    culture = cultureOf(world),
    markets = world.store<MarketStore>("economy.markets"),
    realms = politiesOf(world),
    year = yearOfMoment(t),
    means = meansOfWorld(g),
    // (The least engine that lifts a machine here: W2's, what a row that flies asks of a land.)
    lifts = liftingEngine(meansNumbers(g)),
    gone = lostOf(world),
    made = world.peek<MaterialsStore>("lore.materials") ?? null,
    letters = lettersOf(world),
    health = world.peek<HealthStore>("health.sickness") ?? null,
    // (Each realm's readers, and how much of them its seat's fastest word joins each of its lands to: rules/letters.ts.)
    realmReaders = new Map<string, number>(),
    realmJoin = new Map<string, number>(),
    // (Read only for a realm one of whose lands has something deep before it this year.)
    joinOf = (r: { readonly ref: string; readonly seat: number }): number => {
      let j = realmJoin.get(r.ref);
      if (j === undefined)
        realmJoin.set(
          r.ref,
          (j = joinedBy(wordPace((id) => knows(ctx, r.seat, id), ctx.medium).kmADay)),
        );
      return j;
    };
  if (letters)
    for (const prov of ctx.provinces.all()) {
      const r = realms.of(prov.cell);
      if (r)
        realmReaders.set(
          r.ref,
          (realmReaders.get(r.ref) ?? 0) + letters.of(prov.cell) * prov.total(),
        );
    }
  type Plan = {
    cell: number;
    p: Principle;
    found: boolean;
    factors: Factor[];
    causes: CauseRef[];
    by?: number;
    within?: boolean;
  };
  const plans: Plan[] = [];
  for (const prov of ctx.provinces.all()) {
    if (!prov.total()) continue;
    const cell = prov.cell,
      // (What it knows, as `knows` reads it, with the stores in hand: asked many times a land.)
      knownHere = store.knownOf(cell),
      here = (n: string) =>
        n === "cultivation"
          ? !!prov.knowsCultivation
          : n === "metalworking"
            ? !!markets.get(cell)?.metalworking
            : !!knownHere && knownHere.has(n),
      // (What this land has lost it takes up again only once it has the hands to hold it, or is what it was: K1. What only
      // having lived through a thing opens is open too, to be taught by those who did.)
      lostHere = gone.ofLand(cell),
      // (`openOf` in two parts. What stands while the land knows what it knows is kept by exactly that: what it does not yet
      // know, has the needs of, and its body, its world's heat and matter allow. Read afresh each year: what it has lost and
      // may not yet take up again, the law of the lanes, its stuffs. A land went through every principle every year for
      // them: the lore's year was 13 ms of a year over a world's fifteen centuries.)
      metal = !!markets.get(cell)?.metalworking,
      byKnowing = store.openKept(
        cell,
        knownHere,
        (prov.knowsCultivation ? 1 : 0) + (metal ? 2 : 0),
        means,
        () => {
          const reach = reachIn(means, here);
          return PRINCIPLES.filter(
            (p) =>
              (p.rate > 0 || p.seen !== undefined) &&
              !here(p.id) &&
              needsMet(p, here) &&
              affordsPrinciple(p, ctx.medium, reach, means.wants) &&
              (!p.body?.lifts || (lifts !== null && here(lifts.id))) &&
              matterAllows(g, p),
          );
        },
      ),
      open = byKnowing.length
        ? byKnowing.filter(
            (p) =>
              (!lostHere ||
                !lostHere.has(p.id) ||
                (year - lostHere.get(p.id)!.year >= RETAKE_AFTER &&
                  holdsAgain(ctx, prov, p, lostHere.get(p.id)!.then))) &&
              lawAllows(world, p) &&
              (!made || made.allows(ctx, cell, p.id)),
          )
        : byKnowing;
    if (!open.length) continue;
    // Finding: the first principle whose drivers carry it, in the tree's order.
    const famine = (() => {
        const e = prov.lastFamine ? world.events.get(prov.lastFamine) : undefined;
        return e && t - e.t <= 3 * YEAR ? e.id : null;
      })(),
      town = ctx.settlements.kept(cell).find((s) => s.market),
      coast = (() => {
        for (let k = g.grid.offsets[cell]!; k < g.grid.offsets[cell + 1]!; k++)
          if (g.tectonics.elevation[g.grid.neighbours[k]!]! <= 0) return true;
        return false;
      })();
    let found: Plan | null = null;
    // How readily its readers find (rules/letters.ts): its own and those its word joins it to in its realm, who have time to spare,
    // with what it can measure, as far as its ways look to the new.
    // (Read once, and only where something deep is open to it.)
    let readers = 0,
      inquiryRead = -1;
    const inquiryHere = (): number => {
      if (inquiryRead >= 0) return inquiryRead;
      const working = prov.total() - prov.occupation(OCC.dependent),
        food =
          prov.occupation(OCC.forager) + prov.occupation(OCC.farmer) + prov.occupation(OCC.herder),
        spare = working > 0 ? Math.max(0, working - food) / working : 0,
        own = letters ? letters.of(cell) * prov.total() : 0,
        realmNow = realms.of(cell),
        joined = realmNow
          ? joinOf(realmNow) * Math.max(0, (realmReaders.get(realmNow.ref) ?? 0) - own)
          : 0,
        ways = culture.get(cell);
      readers = (own + joined) * (0.5 + 0.5 * spare);
      return (inquiryRead =
        inquiryOf(
          readers,
          measuresOf(here),
          ways?.traits[WAY.openness] ?? 0.5,
          ways?.traits[WAY.tradition] ?? 0.5,
        ) * INQUIRES.reduce((k, f) => k * f(world, cell), 1));
    };
    // (What has cost it presses it toward what would answer that: exactly 1 where nothing has.)
    const pressed = pressesOn(world, cell, realms.of(cell)?.ref ?? null, year),
      sinceHere = (id: string) => knownHere?.get(id)?.year,
      grant = grantOf(world, realms.of(cell)?.ref ?? null),
      pulled = grant ? grantPull(preferenceHere(ctx, cell)) : 1;
    // (What it has to find things with, read once a land and only where something is open to it: rules/substrate.ts.)
    let facts: SubstrateFacts | null = null;
    const factsHere = (): SubstrateFacts => {
      if (facts) return facts;
      const working = prov.total() - prov.occupation(OCC.dependent),
        food =
          prov.occupation(OCC.forager) + prov.occupation(OCC.farmer) + prov.occupation(OCC.herder);
      // (Its fuel at hand, read only when something an engine drives is open to it.)
      let fuel: number | undefined;
      return (facts = {
        reach: reachIn(means, here),
        get fuelMj() {
          return (fuel ??= richestFuelMj(ctx, cell));
        },
        spare: working > 0 ? Math.max(0, working - food) / working : 0,
        sickDead: health?.land(cell)?.dead ?? 0,
        readers: letters ? letters.of(cell) : 0,
      });
    };
    for (const p of open) {
      // (What only being there teaches is taught by those who were: lost.ts.)
      if (p.seen) continue;
      const d = p.drivers;
      if (d.river && !g.water.river[cell]) continue;
      if (d.coast && !coast) continue;
      if (d.hills && g.tectonics.elevation[cell]! < 600) continue;
      // (A stand-in for metal or coal, only by a land that wants it: F4.)
      if (!turnsAside(d, means, (kind) => oreDriver(ctx, cell, kind) !== null)) continue;
      const ore = d.ore ? oreDriver(ctx, cell, d.ore, p.id) : null;
      if (d.ore && ore === null) continue;
      const terms: [string, number, number, CauseRef | null][] = [
        ["crafters", d.crafters ?? 0, Math.min(1, prov.occupation(OCC.crafter) / 50), null],
        ["farmers", d.farmers ?? 0, Math.min(1, prov.occupation(OCC.farmer) / 400), null],
        ["herders", d.herders ?? 0, Math.min(1, prov.occupation(OCC.herder) / 60), null],
        ["traders", d.traders ?? 0, Math.min(1, prov.occupation(OCC.trader) / 30), null],
        ["leaders", d.leaders ?? 0, Math.min(1, prov.occupation(OCC.leader) / 20), null],
        [
          "a famine",
          d.famine ?? 0,
          famine ? 1 : 0,
          famine ? { ref: famine, role: "pressure", weight: 1 } : null,
        ],
        [
          "a market town",
          d.town ?? 0,
          town ? 1 : 0,
          town?.market ? { ref: town.market, role: "enabler", weight: 1 } : null,
        ],
      ];
      const drive = terms.reduce((s, [, w, v]) => s + w * v, 0),
        hands =
          (d.crafters ?? 0) * prov.occupation(OCC.crafter) +
          (d.farmers ?? 0) * prov.occupation(OCC.farmer) +
          (d.herders ?? 0) * prov.occupation(OCC.herder) +
          (d.traders ?? 0) * prov.occupation(OCC.trader) +
          (d.leaders ?? 0) * prov.occupation(OCC.leader),
        many = 1 + dmath.log10(1 + hands / MANY_HANDS),
        // (The deeper it lies, the more of it is found by those who read and measure than by those at its trade: rules/letters.ts.)
        asked = inquiryShare(PRINCIPLE_DEPTH.get(p.id) ?? 0),
        inquiry = asked > 0 ? inquiryHere() : 1,
        finding = (1 - asked) * many + asked * inquiry,
        answers = pressed ? ANSWERS.get(p.id)! : null,
        push = answers?.length ? pushOf(answers, pressed!) : 1,
        // (What it built on a rival way holds it back while it stands; its realm's grants pull its finders on: rules/patents.ts.)
        locked = lockHold(p, year, sinceHere),
        // (And by what it has to find it with: its ore's nearness, its fuel's heat, its spared hands, the sickness it has met.)
        sub = substrateOf(
          p,
          factsHere(),
          ore ? ore.value : null,
          p.body?.heat === undefined ? undefined : (means.wants[p.id] ?? p.body.heat),
        ),
        chance = p.rate * (0.2 + drive) * LORE_PACE * finding * push * locked * pulled * sub.k;
      if (!(world.rng.real(FIND, cell, t, PRINCIPLE_INDEX.get(p.id)!) < chance)) continue;
      const factors: Factor[] = terms
        .filter(([, w, v]) => w * v > 0)
        .map(([name, w, v, source]) => ({ name, value: v, contribution: w * v, source }));
      if ((1 - asked) * (many - 1) >= 0.1)
        factors.push({
          name: "many hands",
          value: Math.round(hands),
          contribution: (1 - asked) * (many - 1),
          source: null,
        });
      // (Readers at their measures, joined by word to the rest of their realm's: how much of the finding was theirs.)
      if (asked * inquiry >= 0.1)
        factors.push({
          name: "readers at their measures",
          value: Math.round(readers),
          contribution: asked * inquiry,
          source: null,
        });
      for (const part of sub.parts)
        factors.push({
          name: part.name,
          value: part.value,
          contribution: part.k - 1,
          source: null,
        });
      if (ore !== null)
        factors.push({
          name: `${d.ore} within reach`,
          value: ore.value,
          contribution: 0.5,
          source: { ref: ore.ref, role: "enabler", weight: 1 },
        });
      // (The losses that pressed it toward this, first: the most of them.)
      if (push > 1.01) {
        const worst = answers!.reduce((a, b) => (pressed!(b) > pressed!(a) ? b : a));
        factors.unshift({
          name: `pressed by its losses to ${LESSON_CAUSE.get(worst)!.words}`,
          value: Math.round(pressed!(worst) * 100) / 100,
          contribution: push - 1,
          source: null,
        });
      }
      found = {
        cell,
        p,
        found: true,
        factors: factors.slice(0, 6),
        causes: [],
        // (Inquiry's share of the finding, in hundredths, where it had any to speak of: a page says how it was found.)
        by: Math.round((100 * asked * inquiry) / finding),
      };
      break;
    }
    if (found) {
      plans.push(found);
      continue;
    }
    // Learning: the principle a neighbour knows that this land most readily takes up.
    const mine = culture.get(cell),
      // (Word from abroad comes the slower where it is watched: rules/holds.ts word.)
      ownRealm = realms.of(cell)?.ref ?? null,
      heard = 0.6 + 0.8 * holdOf(world, ownRealm, HOLD.word);
    let best: { p: Principle; from: number; chance: number } | null = null;
    // (By land, and across the sea from those its ships trade with: what is carried is told too.)
    const borders = g.grid.offsets[cell + 1]! - g.grid.offsets[cell]!,
      sea = markets.seaPartners(cell),
      // How many principles another knows that this land does not.
      lacks = (n: number) => store.lacking(n, cell);
    for (let k = 0; k < borders + sea.length; k++) {
      const n = k < borders ? g.grid.neighbours[g.grid.offsets[cell]! + k]! : sea[k - borders]!;
      if (!ctx.provinces.get(n)?.total()) continue;
      // Only a neighbour who knows something this land does not can teach it.
      if (!open.some((p) => store.get(n, p.id))) continue;
      const theirs = culture.get(n),
        carried = k >= borders,
        spoken = mine && theirs ? tongueLikeness(mine.tongue, theirs.tongue) : 0.5,
        like = carried ? Math.max(CARRIED_LIKE, spoken) : spoken,
        road = markets.route(cell, n) ? 2 : 1,
        // (Across a border, the more where learned societies at both ends write to each other: sim/order/groups.ts. Exactly 1
        // where neither holds one.)
        kin = realms.of(cell) && realms.of(cell) === realms.of(n) ? 1.5 : 1,
        corresponds = kin > 1 ? 0 : Math.min(orgInquiryOf(world, cell), orgInquiryOf(world, n)),
        ties = corresponds > 0 ? 1 + ORG.corresponds * corresponds : 1,
        written = 1 + Math.max(store.effect(cell, "learning"), store.effect(n, "learning")),
        behind = carried ? 1 + CARRIED_BEHIND * lacks(n) : 1;
      for (const p of open) {
        if (!store.get(n, p.id)) continue;
        // (What it built on a rival way holds it back; within a realm that grants, what is under a grant's term is taken up by
        // those who pay its holder only: rules/patents.ts.)
        const granted =
            kin > 1 && grant && year - store.get(n, p.id)!.year < grant.term ? 1 - GRANT_HOLD : 1,
          chance =
            LEARNING *
            like *
            like *
            road *
            kin *
            written *
            behind *
            (kin > 1 ? 1 : heard) *
            ties *
            granted *
            lockHold(p, year, sinceHere);
        if (!best || chance > best.chance || (chance === best.chance && n < best.from))
          best = { p, from: n, chance };
      }
    }
    if (best && world.rng.real(LEARN, cell, t, 0) < best.chance) {
      const road = markets.route(cell, best.from);
      plans.push({
        cell,
        p: best.p,
        found: false,
        within: !!realms.of(cell) && realms.of(cell) === realms.of(best.from),
        factors: [],
        causes: [
          { ref: store.get(best.from, best.p.id)!.event, role: "trigger", weight: 0.7 },
          ...(road ? [{ ref: road, role: "enabler" as const, weight: 0.3 }] : []),
        ],
      });
    }
  }
  for (const plan of plans) {
    const place = cellRef(0, plan.cell);
    // (Each realm's finding and learning from its own, for its grants: rights.ts.)
    tallyLore(world, realms.of(plan.cell)?.ref ?? null, plan.found, !!plan.within);
    let causes = plan.causes;
    if (plan.found) {
      const decision = world.decisions.record({
        rule: "lore.find",
        subject: place,
        outcome: { principle: plan.p.id },
        score: plan.p.rate,
        threshold: 0,
        factors: plan.factors,
      });
      causes = [{ ref: decision, role: "trigger", weight: 1 }];
    }
    const event = world.events.emit({
      type: plan.found ? LORE_EVENTS.found.type : LORE_EVENTS.learned.type,
      place,
      causes,
      data: { principle: plan.p.id, ...(plan.by && plan.by >= 5 ? { by: plan.by } : {}) },
    });
    store.learn(plan.cell, plan.p.id, { year, event }, plan.p);
    // Metal from the vents is a people of the water's metalworking; a kind's own metal root is
    // its land's (copper hammered cold, copper of blue vitriol: Phase 56).
    if (METAL_ROOTS.includes(plan.p.id)) markets.of(plan.cell).metalworking ??= event;
  }
}

/**
 * What a land could come to next, by the tree, its people's bodies, its world's matter and laws, whatever drives it or
 * not (2026-11-13: the god's gift of learning). The tree's order.
 */
export function openTo(
  ctx: PopulationContext,
  cell: number,
  known?: (id: string) => boolean,
): Principle[] {
  const { world, generated: g } = ctx,
    store = loreOf(world),
    markets = world.store<MarketStore>("economy.markets"),
    prov = ctx.provinces.get(cell),
    means = meansOfWorld(g),
    lifts = liftingEngine(meansNumbers(g)),
    here =
      known ??
      ((n: string) =>
        n === "cultivation"
          ? !!prov?.knowsCultivation
          : n === "metalworking"
            ? !!markets.get(cell)?.metalworking
            : !!store.get(cell, n)),
    reach = reachIn(means, here);
  return PRINCIPLES.filter(
    (p) =>
      affordsPrinciple(p, ctx.medium, reach, means.wants) &&
      !here(p.id) &&
      needsMet(p, here) &&
      (!p.body?.lifts || (lifts !== null && here(lifts.id))) &&
      matterAllows(g, p) &&
      lawAllows(world, p),
  );
}

/** What waiting is worth to a land's people (rules/thrift.ts). */
function preferenceHere(ctx: PopulationContext, cell: number): number {
  const prov = ctx.provinces.get(cell);
  return timePreference(adultHazard(ctx.life), prov ? prov.leanest / 1000 : 1);
}

/** A principle given a land outright, as learning it would (the god's gift): known from this year, by this event. */
export function giveLore(ctx: PopulationContext, cell: number, p: Principle, event: Ref): void {
  const year = yearOfMoment(ctx.world.now),
    market = ctx.world.store<MarketStore>("economy.markets").of(cell);
  // (Smelting is the older systems': a land knows it by its market, as `knows` reads it. Until 2026-11-19 the gift wrote it
  // in the lore, where no one reads it: the land still could not smelt, bronze and all that stands on it stayed shut, and
  // every age of learning after gave "smelting copper" again.)
  if (p.id === "metalworking") {
    market.metalworking ??= event;
    return;
  }
  loreOf(ctx.world).learn(cell, p.id, { year, event }, p);
  if (METAL_ROOTS.includes(p.id)) market.metalworking ??= event;
}

/** Teach a peopled world its lore. */
export function installLore(world: World, ctx: () => PopulationContext): LoreStore {
  const store = world.register(new LoreStore());
  world.addPinner(() => store.pinned());
  world.system({ key: "157.lore.year", every: YEAR, run: (t) => loreYear(ctx(), t) });
  return store;
}
