// A town's plan as the view draws it (Phase 23 M149, asked for 2026-10-24: "i cant see the
// cities form and evolve and get that type of detail i got from the og causalisis"): its lots
// laid out about its square in the order it takes them — in blocks of eight, two rows of four
// back to back, streets between the blocks — on a grid, in rings about its heart, or in fingers
// along winding lanes, as its people lay out their towns; and what stands on each lot at a
// moment, read from its fabric's runs: open ground, a home rising (its footing, its frame, its
// walls, its roof) or standing at its level in the design it was raised in, the ruin of one
// fallen or burnt; its other buildings rising, standing, fallen; its walls. Shared by the host
// (its people's homes, where its fields begin) and the view (what is drawn).
import type { ColonyLook } from "./colony.ts";
import { MONTH, YEAR, finish, mix } from "../kernel/index.ts";
import type { GenesisPlan, MeadowPlan } from "./genesis.ts";
import type { FieldYear, GetAbout, VillagePlan } from "./village.ts";
import {
  grownBlocksSteps,
  wetGround,
  type GrownBlocks,
  type MainStreet,
  type MarketPlace,
  type TownSite,
} from "./sites.ts";
import type { TownForm } from "./form.ts";
import {
  WALLS_RING_MOST,
  wallLineOf,
  wallLong,
  wallMean,
  wallOff,
  wallWalk,
  type WallStretch,
} from "./wall.ts";
import type { TownRank } from "./rank.ts";

/** A lot: so many metres along its street, so many deep. */
export const LOT_W = 9;
export const LOT_D = 14;
/** The streets between blocks, and the square at a town's heart (its radius). */
export const STREET = 8;
export const SQUARE = 20;
/** A block: two rows of four lots, back to back. */
export const BLOCK_W = 4 * LOT_W;
export const BLOCK_D = 2 * LOT_D;
export const BLOCK_LOTS = 8;
/** No part of a block stands further than this from its middle (half its diagonal). */
export const BLOCK_REACH = Math.hypot(BLOCK_W / 2, BLOCK_D / 2);
/** How far a town's blocks keep from its water's edge (metres): a shore to walk along. */
export const SHORE = 10;

/**
 * A people's lots, streets, square and shore as they are laid to their measure (TownPlan.lotSize: rules/stature.ts lotScale):
 * ours above, `k` times over. Named as ours are, so a reader of one town says `const { LOT_W, LOT_D } = lots.m`.
 */
export type LotMeasure = {
  readonly k: number;
  readonly LOT_W: number;
  readonly LOT_D: number;
  readonly STREET: number;
  readonly SQUARE: number;
  readonly BLOCK_W: number;
  readonly BLOCK_D: number;
  readonly BLOCK_REACH: number;
  readonly SHORE: number;
};
const MEASURED = new Map<number, LotMeasure>();
/** The lots laid `k` times ours (1: ours). */
export function lotMeasure(k = 1): LotMeasure {
  let m = MEASURED.get(k);
  if (!m)
    MEASURED.set(
      k,
      (m = {
        k,
        LOT_W: LOT_W * k,
        LOT_D: LOT_D * k,
        STREET: STREET * k,
        SQUARE: SQUARE * k,
        BLOCK_W: BLOCK_W * k,
        BLOCK_D: BLOCK_D * k,
        BLOCK_REACH: BLOCK_REACH * k,
        SHORE: SHORE * k,
      }),
    );
  return m;
}
/** A town's lots as its people lay them. */
export const planMeasure = (plan: { readonly lotSize?: number } | null | undefined): LotMeasure =>
  lotMeasure(plan?.lotSize ?? 1);

export type TownFamily = "lanes" | "grid" | "rings";

/** A town's water — a lake, the sea's edge — beside it: its middle and reach (metres from its square). */
export type TownWater = { readonly x: number; readonly z: number; readonly r: number };

/**
 * What struck a town these two years past (Phase 42 M201): fire the god sent on it, the ground
 * shaken or fire fallen from the sky on its land — when; the lot of its plan a fire fell on (-1:
 * it took the town from its heart); and how many of its homes it brought down (-1: not told).
 */
export type TownStrike = {
  readonly kind: "fire" | "quake" | "meteor" | "raid";
  readonly at: number;
  readonly lot: number;
  readonly homes: number;
  readonly event: string;
  /** A strike from the air (W2): whose machines, how many, and what the numbers make of them. */
  readonly raid?: TownRaid;
  /** How many of its people it killed (Phase 43 M205: buried two days after; absent: none told). */
  readonly dead?: number;
  /** Its wounded who lived (Phase 55: its dead by the strike's ratio, rules/wounds.ts). */
  readonly hurt?: number;
};

/** A strike from the air as a town saw it (W2). */
export type TownRaid = {
  /** Whose: its name. */
  readonly by: string;
  /** How many came. */
  readonly flyers: number;
  /** Tip to tip (m), and how fast (m/s): from its world's air and pull. */
  readonly span: number;
  readonly speed: number;
  /** Rockets, not machines (W3): none to see but what comes down. */
  readonly rocket?: boolean;
  /** The greatest fire (W5): one, and what it does. */
  readonly great?: boolean;
};

/** One of a town's buildings besides its homes, as its fabric keeps it. */
export type TownCivic = {
  readonly kind: string;
  readonly at: number;
  readonly lots: number;
  readonly start: number;
  readonly end: number;
  readonly fell: number | null;
  /** The lot it truly stands on, where that lies past what is drawn and `at` is where it is drawn (Phase 66). */
  readonly truly?: number;
  /** The moment what brought it down reached it, where that was not a year's turn (W5, the greatest fire). */
  readonly thrown?: number;
  /** What it was asked to be, where a town was asked for it (H1). */
  readonly asked?: TownAsked;
  /** It stands and no one here now knows how to work it (K1): a smithy cold, a school shut. */
  readonly shut?: boolean;
};

/** A thing a town was asked to raise, as its plan was read (H1). */
export type TownAsked = {
  /** The page of its asking. */
  readonly ref: string;
  /** Its name, for those at work on it: "the granary". */
  readonly name: string;
  /** Asked, and finished or to be finished as things stood when the plan was read. */
  readonly began: number;
  readonly done: number;
  /** When the plan was read, and how far it had got then, 0 to 1. */
  readonly read: number;
  readonly share: number;
  readonly stopped: boolean;
  readonly left: boolean;
  /** How many at work, and those of them anyone can press (their pages). */
  readonly hands: number;
  readonly crew: readonly string[];
  /** The colour of what is heaped by it. */
  readonly heap: readonly [number, number, number];
};

/** What a town was asked to put first, while it stands (H1). */
export type TownFirst = {
  readonly what: string;
  /** How many in a hundred of those at work are at it. */
  readonly pull: number;
  readonly until: number;
  /** "Carrying stone to the walls": what they are at. */
  readonly doing: string;
  readonly page: string;
};

/** How far along a thing asked for is at moment t, 0 to 1 (H1): as its page says, between the plan's reading and when it will be done. */
export function askedGrown(a: TownAsked, t: number): number {
  if (t >= a.done && !a.stopped && !a.left) return 1;
  if (a.stopped || a.left || t <= a.read) return a.share;
  return Math.min(1, a.share + ((t - a.read) / Math.max(1, a.done - a.read)) * (1 - a.share));
}

/** How a design builds a home: its walls, its roof and its shape (realization ids), its roof's pitch. */
export type TownDesign = {
  readonly since: number;
  readonly walls: string;
  readonly roof: string;
  readonly form: string;
  readonly pitch: number;
};

export type TownPlan = {
  /** How its streets were laid before they were grown from its ground (a colony's halls, a plan read of no land). */
  readonly family: TownFamily;
  /** Its ground and its ways in, by which its streets are grown (absent: laid by `family`, as of old). */
  readonly site?: TownSite;
  /** Who its buildings belong to, as far as it shows (bridge/rank.ts; absent: not read). */
  readonly rank?: TownRank;
  /** What moving, building and holding ground cost its people here, as its form shows it (bridge/form.ts; absent: not read). */
  readonly form?: TownForm;
  /**
   * How many times ours its lots, streets and square are laid (rules/stature.ts lotScale: so that a home apart on one holds
   * its household lying down; absent: 1, ours). Its blocks are laid as much further apart: a big people's town spreads.
   */
  readonly lotSize?: number;
  /** For the plan's own turns and wanderings. */
  readonly seed: number;
  /** The heading of its streets (a grid's runs along its road). */
  readonly axis: number;
  /** Lots of its plan drawn: those ever taken, out to as many as the eye is given. */
  readonly lots: number;
  /** Lots of its plan ever taken (more than are drawn in a great city: its sprawl, seen far off). */
  readonly whole: number;
  /**
   * Its runs: [what, first lot, end lot, first year, last year, level, design] — what: 0 homes
   * built, 1 rebuilt higher, 2 fallen, 3 razed, 4 cleared for a building; design: the year the
   * design was realized (-1 before any). No two share a lot.
   */
  readonly runs: readonly (readonly number[])[];
  /**
   * The runs of its lots past those drawn (as `runs`, each begun no lower than `lots`; absent: none past them): what stands
   * on its sprawl, lot by lot, drawn on its own blocks grown on (view/town.ts farOf).
   */
  readonly beyond?: readonly (readonly number[])[];
  readonly civics: readonly TownCivic[];
  /**
   * Its buildings standing on its lots past those drawn, on the lots they truly stand on (absent: none): drawn as themselves
   * on its sprawl's blocks, which give them their lots (view/town.ts farOf). Its fusion works and vats are drawn at the rim
   * of what is drawn instead (host/town.ts rimWorks).
   */
  readonly farCivics?: readonly TownCivic[];
  readonly walls: {
    readonly start: number;
    readonly end: number;
    readonly reach: number;
    /** Asked for (H1). */
    readonly asked?: TownAsked;
  } | null;
  /** What it was asked to put first, while it stands (H1). */
  readonly first?: TownFirst;
  /** Months to raise a home of each level (hut, house, townhouse, tenement, block, high-rise). */
  readonly months: readonly number[];
  /** The designs its homes stand in, by the year each was realized. */
  readonly designs: readonly TownDesign[];
  /** Whether its streets are paved. */
  readonly paved: boolean;
  /** Its water: its blocks are laid about it, never in it (null: none beside it). */
  readonly water: TownWater | null;
  /** The year whose building it shows last (its runs' and buildings' latest). */
  readonly year: number;
  /** What struck it these two years past, oldest first (Phase 42 M201; absent: nothing). */
  readonly struck?: readonly TownStrike[];
  /** How far out the greatest fire's ash reaches while it lies, by lots, past those drawn as like as not (W5; absent: none). */
  readonly ash?: number;
  /** Its world's kind, where it is not rocky (Phase 56): its yards in its kind's colours. */
  readonly kind?: string;
  /**
   * The share of its homes framed against the ground's shaking, as its people have learned from the quakes that struck them
   * (the lessons; absent: none): their posts and a belt rail drawn on their walls.
   */
  readonly braced?: number;
  /** Its world's life's colours, where they are not Earth's green (Phase 57): its yards' grass. */
  readonly lifeLook?: string;
  /** How its people pass over the ground, where it isn't on foot (R1): through the water; by tunnel, the ground humped over them. */
  readonly ways?: "swim" | "tunnel";
  /**
   * Its halls on another body (Phase 64): each home a sealed pod or tower, its streets covered ways,
   * its ground that world's (`rock`, `ice`: what its yards and streets are laid on).
   */
  readonly sealed?: { readonly rock: readonly [number, number, number]; readonly icy: boolean };
  /**
   * What its land's signals put in it (signals: rules/signals.ts; absent: none): poles and a wire along its streets, a mast
   * over its square, and the share of its windows lit at night by a screen's cold light.
   */
  readonly signals?: {
    readonly wire: boolean;
    readonly mast: boolean;
    readonly screens: number;
    /** The share of its people about the town with a set in the hand. */
    readonly phones: number;
  };
  /**
   * Its water, drains and power as networks along its streets (2026-11-22; view/networks.ts; absent: none): water led under
   * them and drains beside it, where its land knows how and its townspeople are drained (sim/society/care.ts); its power on
   * wires, strung on poles or, in the modern age, laid under the street (null: none goes by wire).
   */
  readonly nets?: {
    readonly mains: boolean;
    readonly drains: boolean;
    readonly power: "lines" | "buried" | null;
  };
};

/** The most blocks of a town its networks are laid on in its view (view/networks.ts): those nearest where the eye looks. */
export const NET_BLOCKS = 320;

/** A small hash of whole numbers, for the plan's wanderings (not history's). */
function hash(a: number, b: number, c = 0): number {
  return (mix(mix(mix(0x2545f491, a), b), c) >>> 0) / 4294967296;
}

/** The greatest common divisor, for a step that visits every place of a ring once. */
function gcd(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return a;
}

/** A step about a ring of n places that visits each once, its turns spread (near the golden share). */
function spread(n: number): number {
  let step = Math.max(1, Math.round(n * 0.382));
  while (gcd(step, n) !== 1) step++;
  return step;
}

/** The turn of a block whose long side runs along (dx, dz). */
const heading = (dx: number, dz: number) => Math.atan2(-dz, dx);

/** Where a town's blocks stand, in the order it takes them: their middles and turns. */
export type TownBlocks = {
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly yaw: Float32Array;
  /** Its main streets, where its streets were grown from its ground (bridge/sites.ts; absent: laid by its family). */
  readonly mains?: readonly MainStreet[];
  /** Its market place, where ground was kept for one (bridge/sites.ts). */
  readonly place?: MarketPlace;
  /** The line of its walls its streets were grown about (bridge/wall.ts), and how many blocks it was raised about. */
  readonly wall?: { readonly blocks: number; readonly line: Float32Array };
};

/**
 * A town's blocks grown along its streets (bridge/sites.ts), kept for the towns last asked of: the land's map and the town's
 * own view ask the same town's again and again, at different counts (the first so many are the same at any count).
 */
const GROWN = new Map<string, GrownBlocks>();
function grownOf(
  seed: number,
  site: TownSite,
  count: number,
  water: TownWater | null,
  axis: number,
  k = 1,
): TownBlocks {
  const run = grownSteps(seed, site, count, water, axis, k);
  for (;;) {
    const step = run.next();
    if (step.done) return step.value;
  }
}
function* grownSteps(
  seed: number,
  site: TownSite,
  count: number,
  water: TownWater | null,
  axis: number,
  k = 1,
): Generator<void, TownBlocks, void> {
  const key = layoutKey("", seed, axis, water, site, k);
  let kept = GROWN.get(key);
  if (!kept || kept.x.length < count) {
    // (Grown a little past what is asked: a town asked of again is asked of a little larger. A people's lots laid k times
    // ours are grown as ours are on their ground taken k times smaller, and laid out again k times over: every measure of
    // the grower's is then theirs.)
    kept = yield* grownBlocksSteps(
      seed,
      k === 1 ? site : siteShrunk(site, 1 / k),
      Math.max(count, Math.ceil((kept?.x.length ?? 0) * 1.25)),
      water && k !== 1 ? { x: water.x / k, z: water.z / k, r: water.r / k } : water,
      axis,
    );
    if (k !== 1) kept = grownSpread(kept, k);
    GROWN.delete(key);
    GROWN.set(key, kept);
    if (GROWN.size > 96) GROWN.delete(GROWN.keys().next().value!);
  }
  return kept.x.length === count
    ? kept
    : ({
        x: kept.x.subarray(0, count),
        z: kept.z.subarray(0, count),
        yaw: kept.yaw.subarray(0, count),
        straight: kept.straight.subarray(0, count),
        mains: kept.mains,
        // (Kept open from the block it was taken at: a town drawn to fewer has none yet.)
        ...(kept.place && kept.place.at < count ? { place: kept.place } : {}),
        ...(kept.wall && kept.wall.blocks <= count ? { wall: kept.wall } : {}),
      } as TownBlocks);
}

/** A town's ground as a people's grower reads it for lots laid 1/f times ours: its water's map and its bank f times nearer, its streets f times as broad. */
function siteShrunk(site: TownSite, f: number): TownSite {
  return {
    ...site,
    ...(site.wet ? { wet: { ...site.wet, m: site.wet.m * f } } : {}),
    ...(site.bank ? { bank: { x: site.bank.x * f, z: site.bank.z * f } } : {}),
    ...(site.laid
      ? {
          laid: site.laid.map((l) => ({
            ...l,
            lane: l.lane * f,
            street: l.street * f,
            verge: l.verge * f,
          })),
        }
      : {}),
  };
}

/** Blocks grown on a ground taken k times smaller, laid out k times over. */
function grownSpread(g: GrownBlocks, k: number): GrownBlocks {
  const times = (a: Float32Array) => a.map((v) => v * k);
  return {
    ...g,
    x: times(g.x),
    z: times(g.z),
    mains: g.mains.map((m) => ({
      ...m,
      half: m.half * k,
      x: times(m.x),
      z: times(m.z),
      len: times(m.len),
    })),
    ...(g.place
      ? {
          place: {
            ...g.place,
            x: g.place.x * k,
            z: g.place.z * k,
            w: g.place.w * k,
            d: g.place.d * k,
          },
        }
      : {}),
    ...(g.wall ? { wall: { ...g.wall, line: times(g.wall.line) } } : {}),
  };
}

/** What a town's lots are laid by: the same for two plans whose lots stand in the same places. */
function layoutKey(
  family: string,
  seed: number,
  axis: number,
  water: TownWater | null,
  site: TownSite | null,
  k = 1,
): string {
  return `${site ? "" : family}|${seed}|${axis}|${water ? `${water.x},${water.z},${water.r}` : ""}|${site ? JSON.stringify(site) : ""}${k === 1 ? "" : `|${k}`}`;
}
/** What a plan's lots are laid by (TownLots.key): a scene may keep the lots it had while this is the same. */
export function lotsKey(plan: TownPlan): string {
  return layoutKey(
    plan.family,
    plan.seed,
    plan.axis,
    plan.water,
    plan.site ?? null,
    plan.lotSize ?? 1,
  );
}

/** Which of a town's blocks were measured out straight before they were built (null: laid by its family, as of old). */
export function measuredBlocks(blocks: TownBlocks): Uint8Array | null {
  return (blocks as { straight?: Uint8Array }).straight ?? null;
}

/**
 * The first `count` blocks of a town's plan (each the same whatever the count: a block never
 * moves), none laid in its water: the town grows round it, a shore kept along it.
 */
export function townBlocks(
  family: TownFamily,
  seed: number,
  axis: number,
  count: number,
  water: TownWater | null = null,
  site: TownSite | null = null,
  k = 1,
): TownBlocks {
  if (site) return grownOf(seed, site, count, water, axis, k);
  const { STREET, SQUARE, BLOCK_W, BLOCK_D, BLOCK_REACH, SHORE } = lotMeasure(k);
  const x = new Float32Array(count),
    z = new Float32Array(count),
    yaw = new Float32Array(count),
    ca = Math.cos(axis),
    sa = Math.sin(axis);
  let b = 0;
  const put = (bx: number, bz: number, turn: number) => {
    if (water && Math.hypot(bx - water.x, bz - water.z) < water.r + SHORE + BLOCK_REACH) return;
    x[b] = bx;
    z[b] = bz;
    yaw[b++] = turn;
  };
  for (let ring = 1; b < count; ring++) {
    if (family === "grid") {
      // Ring r of the grid about the square: 8r cells, taken in turns spread about it.
      const n = 8 * ring,
        step = spread(n),
        phase = Math.floor(hash(seed, ring) * n);
      for (let k = 0; k < n && b < count; k++) {
        const idx = (phase + k * step) % n,
          side = Math.floor(idx / (2 * ring)),
          t = idx % (2 * ring),
          [i, j] =
            side === 0
              ? [ring, -ring + t]
              : side === 1
                ? [ring - t, ring]
                : side === 2
                  ? [-ring, ring - t]
                  : [-ring + t, -ring],
          u = i * (BLOCK_W + STREET),
          v = j * (BLOCK_D + STREET);
        put(u * ca + v * sa, -u * sa + v * ca, axis);
      }
    } else if (family === "rings") {
      // Ring r about the heart: as many blocks as its round holds, their long sides along it.
      const radius = SQUARE + STREET + BLOCK_D / 2 + (ring - 1) * (BLOCK_D + STREET),
        n = Math.max(4, Math.floor((2 * Math.PI * radius) / (BLOCK_W + STREET))),
        step = spread(n),
        phase = hash(seed, ring);
      for (let k = 0; k < n && b < count; k++) {
        const a = axis + ((phase + ((k * step) % n)) / n) * 2 * Math.PI;
        put(radius * Math.cos(a), radius * Math.sin(a), heading(-Math.sin(a), Math.cos(a)));
      }
    } else {
      // Fingers along lanes winding out from the square: each block's long side down its lane,
      // a little askew, the lanes between them bending as they go.
      const reach = SQUARE + STREET + BLOCK_W / 2 + (ring - 1) * (BLOCK_W + STREET + 2),
        n = Math.max(5, Math.floor((2 * Math.PI * reach) / (BLOCK_D + STREET + 7))),
        step = spread(n),
        phase = hash(seed, ring),
        bend = (hash(seed, 7) - 0.5) * 0.5;
      for (let k = 0; k < n && b < count; k++) {
        const slot = (k * step) % n,
          a =
            axis +
            ((phase + slot + (hash(seed, ring, slot) - 0.5) * 0.35) / n) * 2 * Math.PI +
            bend * (ring - 1) * 0.12,
          r = reach + (hash(seed, ring, slot + 1000) - 0.5) * 6,
          turn = a + (hash(seed, ring, slot + 2000) - 0.5) * 0.3;
        put(r * Math.cos(a), r * Math.sin(a), heading(Math.cos(turn), Math.sin(turn)));
      }
    }
  }
  return { x, z, yaw };
}

/** Where a town's lots stand (metres from its square's middle) and how each is turned. */
export type TownLots = {
  /** What they are laid by (see lotsKey). */
  readonly key: string;
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly yaw: Float32Array;
  readonly blocks: TownBlocks;
  /** Their measure: how many times ours they are laid (TownPlan.lotSize). */
  readonly m: LotMeasure;
};

/**
 * The first `count` lots of a town's plan: lot j of a block, its column j mod 4, its row j div 4
 * (none in its water).
 */
/**
 * What townLots() of the same asks grows of its blocks grown ahead, a few score at a step (bridge/sites.ts grownBlocksSteps), and
 * kept as it keeps them: townLots then finds them grown (render/town.ts, a great city's far lots worked out over frames).
 */
export function* townLotsAhead(
  seed: number,
  axis: number,
  count: number,
  water: TownWater | null = null,
  site: TownSite | null = null,
  k = 1,
): Generator<void, void, void> {
  if (site) yield* grownSteps(seed, site, Math.ceil(count / BLOCK_LOTS), water, axis, k);
}

export function townLots(
  family: TownFamily,
  seed: number,
  axis: number,
  count: number,
  water: TownWater | null = null,
  site: TownSite | null = null,
  k = 1,
): TownLots {
  const m = lotMeasure(k),
    { LOT_W, LOT_D } = m,
    blocks = townBlocks(family, seed, axis, Math.ceil(count / BLOCK_LOTS), water, site, k),
    x = new Float32Array(count),
    z = new Float32Array(count),
    yaw = new Float32Array(count);
  for (let p = 0; p < count; p++) {
    const b = Math.floor(p / BLOCK_LOTS),
      j = p % BLOCK_LOTS,
      u = ((j % 4) - 1.5) * LOT_W,
      v = (Math.floor(j / 4) - 0.5) * LOT_D,
      t = blocks.yaw[b]!,
      c = Math.cos(t),
      s = Math.sin(t);
    x[p] = blocks.x[b]! + u * c + v * s;
    z[p] = blocks.z[b]! - u * s + v * c;
    // (The back row faces the other street.)
    yaw[p] = j < 4 ? t : t + Math.PI;
  }
  return { key: layoutKey(family, seed, axis, water, site, k), x, z, yaw, blocks, m };
}

/**
 * The footprint of lots [at, at + lots) of a block-aligned building: its middle, its turn, and
 * its length along the street and depth (a lot; a half row; a row; the whole block).
 */
export function footprint(
  lots: TownLots,
  at: number,
  count: number,
): { x: number; z: number; yaw: number; w: number; d: number } {
  const { LOT_W, LOT_D } = lots.m,
    b = Math.floor(at / BLOCK_LOTS),
    j = at % BLOCK_LOTS,
    rows = count > 4 ? 2 : 1,
    cols = Math.min(4, count),
    u = ((j % 4) + (cols - 1) / 2 - 1.5) * LOT_W,
    v = rows === 2 ? 0 : (Math.floor(j / 4) - 0.5) * LOT_D,
    t = lots.blocks.yaw[b] ?? 0,
    c = Math.cos(t),
    s = Math.sin(t),
    bx = lots.blocks.x[b] ?? 0,
    bz = lots.blocks.z[b] ?? 0;
  return {
    x: bx + u * c + v * s,
    z: bz - u * s + v * c,
    yaw: rows === 2 || j < 4 ? t : t + Math.PI,
    w: cols * LOT_W,
    d: rows * LOT_D,
  };
}

/** How far out a town's lots reach (to their far edge). */
export function townReach(lots: TownLots, count = lots.x.length): number {
  const { SQUARE, LOT_D } = lots.m;
  let r = SQUARE;
  for (let p = 0; p < count; p++) r = Math.max(r, Math.hypot(lots.x[p]!, lots.z[p]!) + LOT_D);
  return r;
}

/** The bearings a town's outline is read at. */
export const OUTLINE = 72;

/**
 * A town's outline: how far out its first `count` lots reach toward each of OUTLINE bearings (to their far edge; a bearing
 * no lot lies toward takes the lesser of its neighbours'). By this its sprawl past the lots drawn and its fields are laid:
 * no ring of one radius about it.
 */
export function outlineOf(lots: TownLots, count: number): Float32Array {
  const { SQUARE, LOT_D } = lots.m,
    out = new Float32Array(OUTLINE);
  for (let p = 0; p < count; p++) {
    const x = lots.x[p]!,
      z = lots.z[p]!,
      k = Math.floor(((Math.atan2(z, x) / (2 * Math.PI) + 1) % 1) * OUTLINE) % OUTLINE;
    out[k] = Math.max(out[k]!, Math.hypot(x, z) + LOT_D);
  }
  // (Bearings between its fingers that no lot lies toward: as far as the nearer-in of the two beside them, twice over.)
  for (let pass = 0; pass < 3; pass++)
    for (let k = 0; k < OUTLINE; k++)
      if (out[k]! <= 0) {
        const a = out[(k + OUTLINE - 1) % OUTLINE]!,
          b = out[(k + 1) % OUTLINE]!;
        out[k] = a > 0 && b > 0 ? Math.min(a, b) : Math.max(a, b);
      }
  for (let k = 0; k < OUTLINE; k++) if (out[k]! <= 0) out[k] = SQUARE + LOT_D;
  return out;
}

/** A town's outline toward a bearing (metres), between the bearings it is read at. */
export function outlineAt(outline: Float32Array, a: number): number {
  const f = ((((a / (2 * Math.PI)) % 1) + 1) % 1) * OUTLINE - 0.5,
    k = Math.floor(f),
    t = f - k;
  return outline[(k + OUTLINE) % OUTLINE]! * (1 - t) + outline[(k + 1 + OUTLINE) % OUTLINE]! * t;
}

/**
 * How far out a town's fields begin (metres from its square), and toward each bearing (`edgeAt`): past its lots as far as
 * all of them would reach (its lots read are `drawn` of `whole`), close in between its fingers and held off down them; past
 * a city's quarters without a fabric; past a village's ring of homes. One reading for its own view (host/village.ts) and its
 * land's (view/land.ts), so that each lays the same fields in the same places (the owner's rule, 2026-11-21: one field is
 * one thing, seen near or far).
 */
export function fieldEdge(o: {
  readonly lots: TownLots | null;
  readonly drawn: number;
  readonly whole: number;
  readonly city: boolean;
  readonly cityRim: number;
  readonly count: number;
  readonly spires: boolean;
}): { edge: number; edgeAt: (a: number) => number; outline: Float32Array | null } {
  const { lots } = o,
    scale = Math.sqrt(o.whole / Math.max(1, o.drawn)),
    edge = lots
      ? Math.min(o.spires ? 5200 : 2600, townReach(lots) * scale) + 30
      : o.city
        ? o.cityRim + 60
        : 16 + 8.5 * Math.sqrt(o.count) + 30,
    outline = lots ? outlineOf(lots, o.drawn) : null;
  return {
    edge,
    outline,
    edgeAt: (a) =>
      outline
        ? Math.min(
            edge,
            Math.max(
              outlineAt(outline, a - 0.12),
              outlineAt(outline, a),
              outlineAt(outline, a + 0.12),
            ) *
              scale +
              30,
          )
        : edge,
  };
}

/** How many fields a town of so many homes' worth of people sows (`count`: its people by fives, 4 … 160). */
export function fieldCount(count: number): number {
  return Math.max(6, Math.min(90, Math.round(count * 0.7)));
}

/**
 * A town's fields as they are meant to lie, before its ground is read (metres from its square, the nearest first): a fan
 * toward its good ground (`way`), twelve to a ring, each ring further out from its edge that way.
 */
export function fieldsMeant(
  seed: number,
  way: number,
  n: number,
  edgeAt: (a: number) => number,
): { x: number; z: number; w: number; d: number; yaw: number }[] {
  const u = (k: number) => finish(mix(seed, k), 13) / 4294967296,
    meant: { x: number; z: number; w: number; d: number; yaw: number }[] = [];
  for (let k = 0; k < n; k++) {
    const ring = Math.floor(k / 12),
      // (Each row of the fan from where its own way out is open: one row's fields never on the next's.)
      w = way + (((k % 12) - 5.5) / 12) * 2.6,
      a = w + (u(400 + k) - 0.5) * 0.15,
      rad = edgeAt(w) + 40 + ring * 45 + u(500 + k) * 12;
    meant.push({
      x: rad * Math.cos(a),
      z: rad * Math.sin(a),
      w: 34 + 10 * u(600 + k),
      d: 22 + 8 * u(700 + k),
      yaw: a,
    });
  }
  return meant;
}

/** What a lot holds. */
export const LOT = {
  /** Never taken, or open ground (cleared, weathered away). */
  open: 0,
  /** A home, rising or standing. */
  home: 1,
  /** A home let fall: empty, going to ruin. */
  fallen: 2,
  /** A home burnt or shaken down. */
  razed: 3,
} as const;

/**
 * What its runs say of each lot: what it holds, a home's level and design (an index into the
 * plan's designs), and when the change began and how long it takes (moments, seconds; a fall or
 * a burning takes none); and whether it is rebuilt — 1 higher (it stood a step lower before: the
 * runs keep no more), 2 worn and rebuilt in its place, as it stood.
 */
export type LotStates = {
  readonly what: Int8Array;
  readonly level: Int8Array;
  readonly design: Int16Array;
  readonly began: Float64Array;
  readonly takes: Float64Array;
  readonly raised: Uint8Array;
  /**
   * Of a home razed by what struck the town (Phase 42 M201): which of its strikes (-1: none — let
   * fall, or razed by no act it knows); `began` is then the moment it caught (or fell), and its
   * level and design those of the home that stood (as its nearest neighbour standing).
   */
  readonly struck: Int16Array;
  /** Whether it burned (a quake shakes most down unburnt). */
  readonly burns: Uint8Array;
};

/**
 * How what struck a town spreads (seconds): a fire from the lot it fell on to the farthest of its
 * homes in an hour and a half at most, a house to every three quarters of a minute; fire from the
 * sky over its homes in two minutes; a quake's homes falling within its forty seconds, one in four
 * catching fire from its hearths a few minutes after.
 */
export const SPREAD = {
  fire: 45,
  fireAll: 5400,
  meteorAll: 120,
  quakeAll: 40,
  quakeBurns: 0.25,
  /** A raid comes over at first light after the year's turn it was reckoned at, and how long its load takes to fall (seconds; view/raid.ts flies by them). */
  // (By day, so that it can be seen; the whole stream over in under a minute.)
  raidFrom: 10 * 3600,
  raidAll: 45,
  /** When a fall of rockets comes after its year's turn, in clear sky in the afternoon and apart from any raid, and how long it takes, the first to the last (W3; few and tight, one after another). */
  rocketFrom: 14 * 3600,
  rocketAll: 24,
};

/**
 * The moment the change of lot p in a run began: a year's work done through the year after it
 * (the fabric is reckoned at the year's turn), lot by lot through the run; a run of several
 * years spread through them.
 */
export function beganAt(run: readonly number[], p: number): number {
  const [what, from, to, start, end] = run as [number, number, number, number, number],
    n = Math.max(1, to - from),
    i = what === 2 ? to - 1 - p : p - from,
    share = (i + 0.5) / n;
  return (start + 1) * YEAR + share * ((end - start) * YEAR + 0.8 * YEAR);
}

/** What stands on each of a town's lots, from its plan's runs. */
export function lotStates(plan: TownPlan): LotStates {
  const n = plan.lots,
    what = new Int8Array(n),
    level = new Int8Array(n).fill(-1),
    design = new Int16Array(n),
    began = new Float64Array(n),
    takes = new Float64Array(n),
    raised = new Uint8Array(n),
    designOf = new Map(plan.designs.map((d, i) => [d.since, i]));
  for (const run of plan.runs) {
    const [kind, from, to, , , lv, since] = run as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    for (let p = Math.max(0, from); p < Math.min(to, n); p++) {
      began[p] = beganAt(run, p);
      if (kind === 0 || kind === 1) {
        what[p] = LOT.home;
        level[p] = lv;
        design[p] = designOf.get(since) ?? 0;
        takes[p] = (plan.months[lv] ?? 3) * MONTH;
        raised[p] = kind === 1 ? 1 : 0;
      } else {
        what[p] = kind === 2 ? LOT.fallen : kind === 3 ? LOT.razed : LOT.open;
        takes[p] = 0;
      }
    }
  }
  // (A run of homes long built may pass over a standing building's lots: they are the building's.)
  for (const c of plan.civics) {
    // (One the greatest fire is yet to reach has its lots as it stood: W5.)
    if (c.fell !== null && c.thrown === undefined) continue;
    for (let p = Math.max(0, c.at); p < Math.min(c.at + c.lots, n); p++) {
      what[p] = LOT.open;
      level[p] = -1;
      takes[p] = 0;
      raised[p] = 0;
    }
  }
  const struck = new Int16Array(n).fill(-1),
    burns = new Uint8Array(n);
  strikes(plan, what, level, design, began, struck, burns);
  return { what, level, design, began, takes, raised, struck, burns };
}

/** The year a strike's razing is reckoned in, as the fabric's: a moment at a year's turn (a raid's) is the year it ends. */
export const struckYear = (k: TownStrike) => Math.floor((k.at - 1) / YEAR);

/**
 * Each home razed in a year something struck the town (Phase 42 M201) given to its strike, each
 * strike's in the order it spread through them: when each caught or fell, whether it burned, and
 * what stood. The strikes of a year take theirs in the order they fell, each as many as it brought
 * down, as the fabric chose them — those nearest the lot a fire fell on, else from the heart out —
 * of those its earlier ones left (a strike that told no count: those lying nearer it than any other).
 */
function strikes(
  plan: TownPlan,
  what: Int8Array,
  level: Int8Array,
  design: Int16Array,
  began: Float64Array,
  struck: Int16Array,
  burns: Uint8Array,
): void {
  const list = plan.struck ?? [],
    n = what.length;
  if (!list.length) return;
  const theirs: number[][] = list.map(() => []),
    // (The razed lots of each year a strike fell in.)
    razed = new Map<number, Set<number>>(),
    // (What stood, where a run keeps it: all it made flat is gone, so no home stands beside it to tell: W5.)
    stood = new Int8Array(n);
  for (const run of plan.runs) {
    const [kind, lo, hi, start, end, lv] = run as [number, number, number, number, number, number];
    if (kind !== 3) continue;
    for (let p = Math.max(0, lo); p < Math.min(hi, n); p++) {
      if (what[p] !== LOT.razed) continue;
      stood[p] = lv;
      for (const k of list) {
        const year = struckYear(k);
        if (year < start || year > end) continue;
        let of = razed.get(year);
        if (!of) razed.set(year, (of = new Set()));
        of.add(p);
      }
    }
  }
  // (The greatest fire's first: rockets of the same year leave nothing standing in its ground to burn.)
  const great = (i: number) => (list[i]!.raid?.great ? 0 : 1),
    order = list
      .map((_, i) => i)
      .sort((a, b) => great(a) - great(b) || list[a]!.at - list[b]!.at || a - b),
    near = (k: TownStrike) => (a: number, b: number) =>
      Math.abs(a - Math.max(0, k.lot)) - Math.abs(b - Math.max(0, k.lot)) || a - b;
  for (const i of order) {
    const k = list[i]!,
      left = razed.get(struckYear(k));
    if (!left?.size || k.homes < 0) continue;
    // (The greatest fire's are all of that ground, not its homes alone.)
    const mine = [...left].sort(near(k)).slice(0, k.raid?.great ? left.size : k.homes);
    for (const p of mine) left.delete(p);
    theirs[i] = mine;
  }
  // (Those a strike that told no count has: the rest of its year's, each to the nearest of them.)
  for (const [year, left] of razed)
    for (const p of left) {
      let best = -1,
        far = Infinity;
      list.forEach((k, i) => {
        if (k.homes >= 0 || struckYear(k) !== year) return;
        const d = Math.abs(p - Math.max(0, k.lot));
        if (d < far) {
          far = d;
          best = i;
        }
      });
      if (best >= 0) theirs[best]!.push(p);
    }
  theirs.forEach((lots, i) => {
    const k = list[i]!,
      from = Math.max(0, k.lot);
    lots.sort((a, b) => Math.abs(a - from) - Math.abs(b - from) || a - b);
    const step =
      k.kind === "fire"
        ? Math.min(SPREAD.fire, SPREAD.fireAll / Math.max(1, lots.length))
        : k.kind === "raid"
          ? (k.raid?.rocket ? SPREAD.rocketAll : SPREAD.raidAll) / Math.max(1, lots.length)
          : (k.kind === "meteor" ? SPREAD.meteorAll : SPREAD.quakeAll) / Math.max(1, lots.length);
    lots.forEach((p, j) => {
      struck[p] = i;
      const burnt = k.kind !== "quake" || hash(p, Math.round(k.at), 7) < SPREAD.quakeBurns;
      burns[p] = burnt ? 1 : 0;
      began[p] =
        k.at +
        (k.kind === "raid" ? (k.raid?.rocket ? SPREAD.rocketFrom : SPREAD.raidFrom) : 0) +
        (j + hash(p, Math.round(k.at), 3)) * step;
      // (What stood there: as its run keeps it, or as the nearest home standing beside it.)
      if (stood[p]! > 0) {
        level[p] = stood[p]!;
        design[p] = Math.max(0, plan.designs.length - 1);
        return;
      }
      level[p] = 1;
      for (let d = 1; d <= 16; d++) {
        const q = what[p - d] === LOT.home ? p - d : what[p + d] === LOT.home ? p + d : -1;
        if (q < 0) continue;
        level[p] = level[q]!;
        design[p] = design[q]!;
        break;
      }
    });
  });
}

/** How far a change begun at `began`, taking `takes`, has come at moment t: 0 not begun, 1 done. */
export function progress(began: number, takes: number, t: number): number {
  if (t <= began) return 0;
  return takes <= 0 ? 1 : Math.min(1, (t - began) / takes);
}

/** The moments a building of a town was begun, done and fell (null: it stands). */
export function civicMoments(c: TownCivic): { began: number; done: number; fell: number | null } {
  if (c.asked)
    return {
      began: c.asked.began,
      done: c.asked.done,
      fell: c.fell === null ? null : (c.thrown ?? (c.fell + 1) * YEAR),
    };
  const began = (c.start + 1) * YEAR + hash(c.at, c.start) * 0.3 * YEAR;
  return {
    began,
    done: Math.max(began + MONTH, (c.end + 1) * YEAR),
    fell: c.fell === null ? null : (c.thrown ?? (c.fell + 1) * YEAR),
  };
}

/**
 * Which of a town's drawn blocks hold anything (1) — a home rising, standing or fallen, a
 * building or its ruin; the rest are open ground, walked across.
 */
export function blocksHeld(plan: TownPlan, states: LotStates): Uint8Array {
  const held = new Uint8Array(Math.ceil(plan.lots / BLOCK_LOTS));
  for (let p = 0; p < plan.lots; p++)
    if (states.what[p] !== LOT.open) held[Math.floor(p / BLOCK_LOTS)] = 1;
  for (const c of plan.civics) if (c.at < plan.lots) held[Math.floor(c.at / BLOCK_LOTS)] = 1;
  return held;
}

/** A length of a town's walls: its place about the ring, its middle, its turn (its length along it), how long. */
export type WallLength = {
  readonly k: number;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly len: number;
  /** A gate: a tower between two ways through, where the road runs out. */
  readonly gate: boolean;
  /** A round tower at its middle (where the line turns: TOWER_TURN). */
  readonly tower: boolean;
};

/** The level a town's tallest homes rise to: spires (view/town.ts TOP_LEVEL, the tallest drawn). */
export const SPIRE_LEVEL = 6;

/** Whether a town has come to raise spires: what its sprawl is then made of. */
export function hasSpires(plan: TownPlan): boolean {
  return plan.runs.some((r) => r[0]! <= 1 && r[5]! >= SPIRE_LEVEL);
}

/**
 * A great city's sprawl (null: none): from as far as its lots drawn reach out to as far as all its
 * lots would (metres).
 */
export function sprawlOf(plan: TownPlan, lots: TownLots): { r0: number; r1: number } | null {
  if (plan.whole <= plan.lots || plan.lots === 0 || !plan.designs.length) return null;
  const r0 = townReach(lots, plan.lots),
    // (Built up as spires are, it holds as many on far less: yet it has spread far past any other.)
    r1 = Math.min(hasSpires(plan) ? 5200 : 2600, r0 * Math.sqrt(plan.whole / plan.lots));
  return r1 > r0 + 20 ? { r0, r1 } : null;
}

/** The ways out through a great city's sprawl, kept clear of its roofs: its road both ways, and six more. */
export const AVENUES = 8;
/** Half an avenue's breadth (metres). */
export const AVENUE_HALF = 7;
/** How far past the lots drawn a great city's sprawl begins (metres: a street's breadth and more). */
export const SPRAWL_GAP = 16;

/** The way of avenue k out of a town (radians). */
export function avenueWay(plan: TownPlan, k: number): number {
  return plan.axis + (k / AVENUES) * 2 * Math.PI;
}

/**
 * How many times over the line about all its lots drawn a great city's walls run, raised about more lots than are drawn (1:
 * none): out into its sprawl as far as the lots they rang would reach, as the sprawl reckons its own reach from the lots
 * drawn to all of them.
 */
export function wallsOut(plan: TownPlan, lots: TownLots): number {
  const w = plan.walls;
  if (!w || w.reach <= plan.lots) return 1;
  const s = sprawlOf(plan, lots);
  if (!s) return 1;
  const from = Math.sqrt(plan.lots),
    to = Math.sqrt(plan.whole);
  return (
    1 +
    ((s.r1 / s.r0 - 1) * (Math.sqrt(Math.min(w.reach, plan.whole)) - from)) /
      Math.max(1e-9, to - from)
  );
}

/** A wall's thickness, a gate's tower's side, a round tower's breadth (metres). */
export const WALL_THICK = 2.4;
export const GATE_TOWER = 4;
export const WALL_TOWER = 5;

/**
 * The line of a town's walls, raised about its first `walled` lots (bridge/wall.ts: how far out it runs toward each of
 * WALL_BEARINGS bearings): the one its streets were grown about, where its ground was grown (TownBlocks.wall).
 */
export function wallLine(
  walled: number,
  lots: TownLots,
  water: TownWater | null = null,
  site: TownSite | null = null,
): Float32Array {
  const { BLOCK_W, BLOCK_D, SQUARE } = lots.m,
    blocks = Math.min(Math.ceil(walled / BLOCK_LOTS), Math.ceil(lots.x.length / BLOCK_LOTS)),
    grown = lots.blocks.wall;
  if (grown && grown.blocks === blocks) return grown.line;
  const place = lots.blocks.place;
  return wallLineOf(
    lots.blocks.x,
    lots.blocks.z,
    lots.blocks.yaw,
    blocks,
    BLOCK_W,
    BLOCK_D,
    // (Its market place within them, where it was kept before they were raised.)
    place && place.at < blocks ? [place] : [],
    SQUARE + 10,
    wallWet(water, site),
  );
}

/** Whether a point of a town's ground is water a wall can't stand in: its own lake or sea, its land's water as its map has it. */
export function wallWet(
  water: TownWater | null,
  site: TownSite | null,
): ((x: number, z: number) => boolean) | null {
  if (!water && !site?.wet) return null;
  return (x, z) =>
    (!!water && Math.hypot(x - water.x, z - water.z) < water.r + 2) || wetGround(site, x, z);
}

/** A town's walls as they are read: their line, its middling reach, how many lengths it is walked in, those standing. */
export type WallRing = {
  /** The line's middling reach (metres): how great the ring is. Where it runs is `line`. */
  readonly r: number;
  readonly line: Float32Array;
  readonly n: number;
  readonly lengths: WallLength[];
};

/**
 * How far a wall turns between one tower and the next (radians): past a turn its face can't be seen along from the last;
 * and how many lengths it runs straight between two at the most (some ninety metres: what is thrown from one reaches
 * half way to the next).
 */
export const TOWER_TURN = Math.PI / 6,
  TOWER_RUN = 4;

/**
 * A town's walls as they stand (null: it has none): along their line (wallLine) about the lots walled, a length every
 * twenty-odd metres, a gate where each road in crosses it (where it has none, each way its street runs out), a round
 * tower where the line has turned a twelfth of the way round since the last or run four lengths straight, so each sees
 * along the wall to the next —
 * none in its water, none where the town has since grown over their line, and none at all once it has grown over a third
 * of it (pulled down, a ring street where they stood).
 */
export function wallRing(plan: TownPlan, lots: TownLots, held: Uint8Array): WallRing | null {
  const w = plan.walls;
  if (!w) return null;
  const { BLOCK_W, BLOCK_D, BLOCK_REACH } = lots.m;
  // (Raised about more lots than are drawn, a great city's: about all those drawn, out into its sprawl: wallsOut.)
  const about = wallLine(Math.min(w.reach, plan.lots), lots, plan.water, plan.site ?? null),
    out = wallsOut(plan, lots),
    line = out === 1 ? about : about.map((v) => v * out),
    r = wallMean(line),
    long = wallLong(line),
    n = Math.max(16, Math.round(long / 22)),
    roads = plan.site?.roads.length
      ? plan.site.roads.map((x) => x.bearing)
      : [plan.axis, plan.axis + Math.PI],
    // (Walked from its first road in: a length's middle lies on it, its gate across the road.)
    walk = wallWalk(line, n, roads[0]!, 0.5),
    len = long / n + 0.8,
    bx = lots.blocks.x,
    bz = lots.blocks.z,
    near: number[] = [],
    wet = wallWet(plan.water, plan.site ?? null),
    // (Its strongholds' ground, as its host laid it (bridge/holdplaces.ts): the wall meets a stronghold and runs on past it.)
    holds = plan.rank?.holds?.flatMap((h) => h.places ?? []) ?? [];
  // (The blocks held about its line, which it may have been pulled down for.)
  for (let b = 0; b < Math.min(held.length, bx.length); b++)
    if (held[b] && Math.abs(wallOff(line, bx[b]!, bz[b]!)) < BLOCK_REACH + len) near.push(b);
  const built = (x: number, z: number) =>
    near.some((b) => {
      const dx = x - bx[b]!,
        dz = z - bz[b]!,
        t = lots.blocks.yaw[b]!,
        c = Math.cos(t),
        s = Math.sin(t);
      // (In the block's own frame: along its street, and across.)
      return (
        Math.abs(dx * c - dz * s) < BLOCK_W / 2 + 2 && Math.abs(dx * s + dz * c) < BLOCK_D / 2 + 2
      );
    });
  const standing: WallStretch[] = [];
  let dry = 0,
    over = 0;
  for (const l of walk) {
    const ux = Math.cos(l.yaw),
      uz = -Math.sin(l.yaw);
    if (wet && wet(l.x, l.z)) continue;
    dry++;
    let built_ = false;
    for (let f = -0.5; f <= 0.5 && !built_; f += 0.25)
      built_ = built(l.x + ux * f * len, l.z + uz * f * len);
    if (built_) over++;
    else if (!holds.some((p) => Math.hypot(p.x - l.x, p.z - l.z) < p.r + len / 2 + WALL_THICK))
      standing.push(l);
  }
  if (over * 3 > dry) return { r, line, n, lengths: [] };
  // (Grown out past them to three times what they rang, its streets grown about their line: they are pulled down, a ring street
  // where they stood. Asked 2026-11-16: "walls leave rings".)
  if (plan.site && plan.whole >= WALLS_RING_MOST * w.reach) return { r, line, n, lengths: [] };
  // A gate where each road crosses the line: at the length standing nearest it.
  const gates = new Set<number>();
  for (const road of roads) {
    let best = -1,
      off = (4 * 2 * Math.PI) / n;
    for (const l of standing) {
      const o = Math.abs(Math.atan2(Math.sin(l.a - road), Math.cos(l.a - road)));
      if (o < off) {
        off = o;
        best = l.k;
      }
    }
    gates.add(best);
  }
  // A tower where the line has turned TOWER_TURN since the last, or run TOWER_RUN lengths straight.
  const towers = new Set<number>();
  let turned = 0,
    run = 0;
  for (const l of walk) {
    turned += l.turn;
    if (turned >= TOWER_TURN || ++run >= TOWER_RUN) {
      turned = Math.max(0, turned - TOWER_TURN);
      run = 0;
      towers.add(l.k);
    }
  }
  return {
    r,
    line,
    n,
    lengths: standing.map((l) => ({
      k: l.k,
      x: l.x,
      z: l.z,
      yaw: l.yaw,
      len: l.len + 0.8,
      gate: gates.has(l.k),
      tower: towers.has(l.k),
    })),
  };
}

/**
 * A town of a land as the land draws it (Phase 25 M150): where it stands, how many it holds, and
 * its fabric's plan (null: none yet) — `key` changes when the plan does.
 */
export type LandTown = {
  readonly ref: string;
  readonly name: string;
  readonly tile: number;
  readonly population: number;
  readonly founded: number;
  readonly city: boolean;
  /** Whether its land sows (its fields about it). */
  readonly fields: boolean;
  readonly plan: TownPlan | null;
  readonly key: number;
  /** The way each realm beyond its land comes in to it, by its road in from that side (VillagePlan.ways). Absent: none. */
  readonly ways?: readonly {
    readonly realm: string;
    readonly bearing: number;
    readonly own?: true;
  }[];
  /**
   * What its fields are laid and sown by, as its own view's (VillagePlan): the way its good ground lies (radians), its
   * ground's biome, its people by fives. Absent: an old plan's, or a land that does not sow.
   */
  readonly sow?: { readonly way: number; readonly biome: number; readonly count: number };
};

/**
 * A road of a land (tiles of its map): between two of its towns, or out of it toward another
 * land (`b` null, `toward` that land's greatest town); trodden from `since`, paved from `paved`,
 * railed from `rails` (years; null: not yet).
 */
export type LandRoad = {
  readonly from: number;
  readonly to: number;
  readonly a: string;
  readonly b: string | null;
  readonly toward: string | null;
  readonly since: number;
  readonly paved: number | null;
  readonly rails: number | null;
  /** How busy it is: the carts (or wagons, trucks) on it at once (Phase 26 M153). */
  readonly traffic: number;
  /** Its page (R1). */
  readonly ref?: string;
  /** How it came to be, stage by stage (R1; absent: all at once, at its years). */
  readonly stages?: readonly RoadStage[];
  /** The gang on it this year, or the last to have been (R1; absent: none). */
  readonly works?: RoadWorks | null;
  /** Cut this year (R1; absent: whole). */
  readonly cut?: RoadCut | null;
  /** The pilgrims a year who go by it, the land they go to and what they hold (a faith's ref, a school's); absent: none. */
  readonly pilgrims?: {
    readonly n: number;
    readonly seat: number;
    readonly of: string;
    /** The colour of what they hold (its page's own), for the pennon they go under. */
    readonly color?: readonly [number, number, number];
  };
};

/** What a road is laid as (R1). */
export type RoadLay = "track" | "paved" | "rails";
/** One laying of a road, from the year its gang began to the year it finished (R1). */
export type RoadStage = { readonly what: RoadLay; readonly from: number; readonly until: number };
/** A gang at work on a road (R1): read off the world's record, never kept. */
export type RoadWorks = {
  readonly what: RoadLay;
  readonly from: number;
  readonly until: number;
  /** Laid afresh over what was there, not new. */
  readonly again: boolean;
  /** The years it stood idle, and why. */
  readonly stops: readonly {
    readonly from: number;
    readonly to: number;
    readonly why: string;
    readonly ref: string | null;
  }[];
  /** How many hands. */
  readonly hands: number;
  /** Past the age of engines: fewer hands, and machines. */
  readonly machines: boolean;
  /** What it is laid with, in its own colour. */
  readonly colour: readonly [number, number, number];
};
/** A road cut by a war or the ground's shaking (R1): how far along, for how long, why. */
export type RoadCut = {
  readonly from: number;
  readonly until: number;
  readonly at: number;
  readonly why: "war" | "quake";
  readonly ref: string | null;
};

/**
 * A sea lane of a land (Phase 26 M153): from the town its ships put out from, out across the sea
 * toward a land its goods have reached by ship (`dx`, `dz` the way, region units: x east, z
 * south), from the year they first went; and how many ships are on it at once.
 */
export type LandLane = {
  readonly from: number;
  readonly a: string;
  readonly toward: string | null;
  readonly dx: number;
  readonly dz: number;
  readonly since: number;
  readonly ships: number;
};

/** How far a land has come, for what its people carry their goods in. */
export type LandEra = "forage" | "farm" | "metal" | "industry" | "modern";

/**
 * A camp of a land's bands (Phase 28 M159): of its people who forage or herd and so live in no
 * village, those ranging about one of the land's good sites — where its villages are founded once
 * they come to farm — camped this season on a tile near it.
 */
export type LandCamp = {
  /** Its number among the land's camps (its range: the same from season to season). */
  readonly id: number;
  /** Where it is camped this season (a tile of the land's map), and its range's middle. */
  readonly tile: number;
  readonly home: number;
  /** How many camp there, in how many bands; whether they herd (their flocks about them). */
  readonly people: number;
  readonly bands: number;
  readonly herds: boolean;
  /** A camp of those who fled to this land (sim/war/held.ts), by one of its towns: whence, and from what. Absent: a band's. */
  readonly fled?: {
    readonly from: string;
    readonly why: string;
    /** More of them came this year or last: they are still on the road to it. */
    readonly coming?: true;
  };
};

/** A land's towns and roads, as the land draws them at moment `t`; and its bands' camps. */
export type LandPlan = {
  readonly t: number;
  readonly era: LandEra;
  /**
   * How its fields' crop stands, as its towns' own views see it (VillagePlan.life.fields, .house, .lifeLook, .past): the
   * year in them, what its people build with (how they bound their fields), its life's colours, its spires. Absent: none
   * sown, or an old plan's.
   */
  readonly sowing?: {
    readonly year: FieldYear;
    readonly walls: VillagePlan["house"]["walls"];
    readonly lifeLook?: string;
    readonly spires?: true;
  };
  /** How its people get about (R1; absent: as an old plan's, carts behind a beast). */
  readonly about?: GetAbout;
  readonly towns: readonly LandTown[];
  readonly roads: readonly LandRoad[];
  readonly lanes: readonly LandLane[];
  readonly camps: readonly LandCamp[];
  /** Its world's sky and ground, where it is a land of another body (Phase 64). */
  readonly colony?: ColonyLook;
  /** Built over from edge to edge (Phase 66): street and roof from shore to shore. */
  readonly covered?: true;
  /** A people of the water's: its towns stand on the seabed, and none ashore. */
  readonly undersea?: true;
  /** Those on an errand between two seats on its roads this year (each with their page, D1). */
  readonly envoys?: readonly {
    readonly ref: string;
    readonly name: string;
    readonly color: readonly [number, number, number];
  }[];
  /** The fires that have crossed it and whose scars still stand (N1): none, none at all. */
  readonly burns?: readonly LandBurn[];
};

/**
 * A wildfire on a land (N1), as the land draws it: its front going over each patch of ground it reached, and the scar it
 * left, all in the land's own units (as `tileMiddle` gives them). What changes frame to frame is set in batches, never a
 * mesh rebuilt: a plan's burns change only as a year's plans come.
 */
export type LandBurn = {
  /** The event that tells it, for its page. */
  readonly event: string;
  /** The moment it lit, and the moment the last of it burned out. */
  readonly from: number;
  readonly until: number;
  /** The moment what it burned has grown back: the scar fades over the last of its years. */
  readonly gone: number;
  /** Each patch of ground it reached, in the order it reached them: where, how wide, and when it came (a moment). */
  readonly spots: readonly {
    readonly x: number;
    readonly z: number;
    readonly r: number;
    readonly at: number;
  }[];
  /** How its flame and its smoke look on this world: what burns here. */
  readonly flame: readonly [number, number, number];
  readonly smoke: readonly [number, number, number];
};

/**
 * A camp of a land's bands seen near (Phase 29 M160): what one of its bands lives its day among —
 * the land's own beasts and grasses now (as a meadow is made from), the people's figure, how many
 * the band is, the world's hour.
 */
export type CampNear = {
  readonly cell: number;
  readonly camp: LandCamp;
  /** The land's name, and its people's as the world calls them. */
  readonly land: string;
  readonly people: string;
  readonly figure: NonNullable<GenesisPlan["people"]>["figure"] | null;
  /** The land's living lineages now, all of its one age (the present). */
  readonly plan: MeadowPlan;
  /** Their flocks, when they herd (indices among the plan's lineages). */
  readonly flocks: readonly number[];
  /** How many the band seen is, and the hour of the world's day (0 … 24). */
  readonly size: number;
  /** Each of them by name, in the land's tongue (Phase 29 M161). */
  readonly names: readonly string[];
  readonly hour: number;
  /** What they make their things of, and how (Phase 49 M211): from the ground the camp stands on. */
  readonly craft: CampCraft;
  /** A camp of a people of another world (Phase 69): whose, on which world, under what sky. */
  readonly native?: {
    readonly ref: string;
    readonly star: string;
    readonly index: number;
    readonly look: import("./colony.ts").ColonyLook;
  };
};

/**
 * What a band makes its things of, and how (Phase 49 M211, asked for 2026-10-25: "bring back og
 * causlaiss like primitve crafting"): from the ground its camp stands on and the land about it.
 */
export type CampCraft = {
  /**
   * The stone they knap: its name ("flint"), where they find it ("nodules in the chalk"), how keen
   * an edge it takes and how well it bears a blow (0 … 1), its colour; its substance's page.
   */
  readonly stone: {
    readonly name: string;
    readonly from: string;
    readonly keen: number;
    readonly tough: number;
    readonly colour: readonly [number, number, number];
    readonly ref?: string;
  };
  /** The wood of their shafts ("ash"), the fibre of their cord ("nettle"), what binds a point on. */
  readonly wood: string;
  readonly fibre: string;
  readonly binding: string;
  /** The earth they grind for colour ("red ochre"; null: none to hand), and its colour. */
  readonly pigment: {
    readonly name: string;
    readonly colour: readonly [number, number, number];
  } | null;
  /**
   * How they make fire: a bow drill, a stick spun in the hands, or a stone struck on pyrite; none
   * where nothing burns in the air (Phase 56).
   */
  readonly fire: "bow drill" | "hand drill" | "strike-a-light" | "none";
};
