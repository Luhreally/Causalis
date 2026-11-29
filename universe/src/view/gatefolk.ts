// Those come to a town's gate, seen passing (town mode, U11; the round's gap audit: "visitors are never seen"). A party the
// host's place tells of (bridge/place.ts PlaceVisit: when it comes to the gate and when it has gone, where it goes) is drawn
// coming in along the town's road, from a little beyond its edge, by its own streets (view/ground.ts route, as its walkers
// go) to the square, or a caravan to its market's door; standing there, a few steps apart, for its business; and going out
// the way it came. One turned away walks to the town's edge and back; those taken in to live in it go in among its homes
// from the square, drawn going out where they stand as the town's own are when they go in at a door.
//
// Nothing of it is the place's: where they are is reckoned here from the party's times and the town's plan alone, never in
// the place's tick and never asked of the host a frame. A dozen at most are drawn in all (the first parties of the day the
// first), each way found once a party and kept while the plan stands. Their walk is at a traveller's pace by the town's
// own clock, as its people's walks are, and those who come only to its edge wait there; their legs by the screen's clock.
import {
  streetDoor,
  townLots,
  type PlaceVisit,
  type TownLots,
  type VillagePlan,
} from "../bridge/index.ts";
import { keepOut, route, villageGround } from "./ground.ts";

type Point = { x: number; z: number };

/** The most of those come to the gate drawn at once. */
export const GATE_FOLK_MOST = 12;
/** A traveller's pace (m/s by the town's clock, est.: a walk at the end of a day's road; a caravan's beasts no faster). */
const PACE = 1.1;
/** The least a walk in or out takes (seconds of the town's clock: a minute, so none is seen to jump). */
const LEAST_WALK = 60;
/** How far beyond the town's edge a party is first seen on its road (m). */
const ROAD_OUT = 30;
/** How far behind the one before each walks (m). */
const FILE = 1.8;
/** How near a wall one keeps (m: as the place's own people, view/placefolk.ts REACH). */
const REACH = 0.5;
/** How long one coming up on the road, or going in among the homes, takes to be drawn whole or gone (s of the town's clock). */
const GROW = 240;
/** How far apart those of a party stand at their business (m). */
const APART = 1.6;

/** One of those come to the gate as drawn now: where, facing, walking or standing, how much of them, and of which party. */
export type GateFolkPose = {
  x: number;
  z: number;
  yaw: number;
  walking: boolean;
  /** What their arms and legs are about where they stand (U15: "brawl", one come at blows at the market; null: nothing). */
  task: string | null;
  /** How much of them is drawn (0 gone … 1 whole). */
  size: number;
  /** Their party's place in the list set, its kind, and who they are in it. */
  visit: number;
  kind: string;
  k: number;
};

type Way = { readonly points: Point[]; readonly lengths: number[]; readonly whole: number };

const wayOf = (points: Point[]): Way => {
  const lengths: number[] = [];
  let whole = 0;
  for (let k = 0; k + 1 < points.length; k++) {
    const d = Math.hypot(points[k + 1]!.x - points[k]!.x, points[k + 1]!.z - points[k]!.z);
    lengths.push(d);
    whole += d;
  }
  return { points, lengths, whole };
};

/** Where a way has one who has gone `s` metres of it, and which way it runs there. */
function along(w: Way, s: number, out: { x: number; z: number; yaw: number }): void {
  let left = Math.max(0, Math.min(w.whole, s)),
    leg = 0;
  while (leg + 1 < w.lengths.length && left > w.lengths[leg]!) left -= w.lengths[leg++]!;
  const a = w.points[leg]!,
    b = w.points[Math.min(leg + 1, w.points.length - 1)]!,
    share = w.lengths[leg]! > 0 ? Math.min(1, left / w.lengths[leg]!) : 1;
  out.x = a.x + (b.x - a.x) * share;
  out.z = a.z + (b.z - a.z) * share;
  if (b.x !== a.x || b.z !== a.z) out.yaw = Math.atan2(b.x - a.x, b.z - a.z);
}

/**
 * Where the town's road comes in at its edge (m), where it is first seen on it, and a little within it (U15: where raiders
 * stand at its edge, and where the town gathers against them): each clear of every wall and of the water.
 */
export function gateOf(plan: VillagePlan): { edge: Point; out: Point; within: Point } {
  const ground = villageGround(plan),
    r = plan.road,
    far = Math.hypot(r.x, r.z) || 1,
    ux = r.x / far,
    uz = r.z / far,
    edge = ground.homesReach,
    out = { x: ux * Math.min(far, edge + ROAD_OUT), z: uz * Math.min(far, edge + ROAD_OUT) },
    gate = { x: ux * (edge + 2), z: uz * (edge + 2) },
    within = { x: ux * Math.max(4, edge - 8), z: uz * Math.max(4, edge - 8) };
  keepOut(ground, out, REACH);
  keepOut(ground, gate, REACH);
  keepOut(ground, within, REACH);
  return { edge: gate, out, within };
}

export class GateFolk {
  private readonly plan: VillagePlan;
  private visits: readonly PlaceVisit[] = [];
  /** Each party's ways, one for each of it drawn, by its name (kept while the plan stands). */
  private readonly ways = new Map<string, Way[]>();
  private lots: TownLots | null | undefined;
  private readonly at = { x: 0, z: 0, yaw: 0 };

  constructor(plan: VillagePlan) {
    this.plan = plan;
  }

  /** The parties told (asked at the day's turn, and after an answer). */
  set(visits: readonly PlaceVisit[]): void {
    this.visits = visits;
    const ids = new Set(visits.map((v) => `${v.id}|${v.turned ? 1 : 0}|${v.lot}`));
    for (const k of [...this.ways.keys()]) if (!ids.has(k)) this.ways.delete(k);
  }

  /** The parties as last told. */
  get told(): readonly PlaceVisit[] {
    return this.visits;
  }

  /** Where the road comes in at the town's edge, and where on it a party is first seen (m). */
  private road(): { edge: Point; out: Point } {
    return gateOf(this.plan);
  }

  /** Where a lot's door stands on its street (bridge/streets.ts streetDoor), as the place's own people go to it. */
  private door(lot: number): Point | null {
    if (this.lots === undefined) {
      const town = this.plan.town;
      this.lots = town
        ? townLots(
            town.family,
            town.seed,
            town.axis,
            town.lots,
            town.water,
            town.site ?? null,
            town.lotSize ?? 1,
          )
        : null;
    }
    const lots = this.lots;
    if (!lots || lot < 0 || lot >= lots.x.length) return null;
    return streetDoor(
      { x: lots.x[lot]!, z: lots.z[lot]!, yaw: lots.yaw[lot]! },
      0,
      undefined,
      this.plan.town?.lotSize ?? 1,
    );
  }

  /**
   * A party's ways, one for each of it drawn: from where it is first seen on the road, by the streets, to its own spot at
   * its business (the square, its market's door; one turned away, the town's edge), each spot a few steps from the next
   * and clear of every wall and of the water.
   */
  private waysOf(v: PlaceVisit, n: number): Way[] {
    const key = `${v.id}|${v.turned ? 1 : 0}|${v.lot}`,
      kept = this.ways.get(key);
    if (kept && kept.length >= n) return kept;
    const ground = villageGround(this.plan),
      { edge, out } = this.road(),
      door = v.lot >= 0 ? this.door(v.lot) : null,
      // (At the square, a little in from its middle on the road's side: its well and hall stand at the middle.)
      to = v.turned
        ? edge
        : (door ?? {
            x: (edge.x / (Math.hypot(edge.x, edge.z) || 1)) * 8,
            z: (edge.z / (Math.hypot(edge.x, edge.z) || 1)) * 8,
          }),
      across = Math.atan2(to.z - out.z, to.x - out.x) + Math.PI / 2,
      ways: Way[] = [];
    let main: Point[];
    try {
      main = route(ground, out, to, ground.reach ?? REACH);
    } catch {
      main = [out, to];
    }
    if (main.length < 2) main = [out, to];
    for (let k = 0; k < n; k++) {
      // (Each its own spot: side by side across the way they came, a step apart.)
      const side = (k - (n - 1) / 2) * APART,
        spot = { x: to.x + side * Math.cos(across), z: to.z + side * Math.sin(across) };
      keepOut(ground, spot, REACH);
      ways.push(wayOf([...main, spot]));
    }
    this.ways.set(key, ways);
    return ways;
  }

  /**
   * Those come to the gate drawn at the town's moment `t`, into `out` (kept from frame to frame): how many. The parties
   * first come the first drawn, a dozen at the most.
   */
  pose(t: number, out: GateFolkPose[]): number {
    let n = 0;
    this.visits.forEach((v, visit) => {
      if (n >= GATE_FOLK_MOST || t < v.at || t >= v.until) return;
      const many = Math.min(v.drawn, GATE_FOLK_MOST - n),
        ways = this.waysOf(v, many),
        whole = ways[0]?.whole ?? 0,
        // (At a traveller's pace, never more than a share of its time in the town: the rest spent at its business.)
        span = Math.min(
          Math.max(LEAST_WALK, whole / PACE),
          Math.max(LEAST_WALK, (v.until - v.at) / 2.5),
        ),
        speed = whole / span,
        lag = speed > 0 ? FILE / speed : 0;
      for (let k = 0; k < many; k++) {
        const w = ways[k]!,
          since = t - v.at - k * lag,
          // (Going out the way they came, the last of them gone as the party is; those taken in go in where they stand.)
          leave = v.until - span - (many - 1 - k) * lag,
          goneIn = v.taken && !v.turned;
        if (since < 0) continue;
        let s: number,
          walking: boolean,
          size = Math.min(1, since / GROW);
        if (t < leave || goneIn) {
          s = Math.min(w.whole, since * speed);
          walking = s < w.whole;
          if (goneIn) size = Math.min(size, Math.max(0, (v.until - t) / GROW));
        } else {
          s = Math.max(0, w.whole - (t - leave) * speed);
          walking = s > 0;
          size = Math.min(size, Math.max(0, (v.until - t) / GROW), 1);
        }
        if (size <= 0) continue;
        const at = this.at;
        along(w, s, at);
        const p = (out[n] ??= {
          x: 0,
          z: 0,
          yaw: 0,
          walking: false,
          task: null,
          size: 0,
          visit: 0,
          kind: "",
          k: 0,
        });
        p.x = at.x;
        p.z = at.z;
        // (Walking out, the other way; standing, facing the way they came in by.)
        p.yaw = t >= leave && !goneIn && walking ? at.yaw + Math.PI : at.yaw;
        p.walking = walking;
        p.task = null;
        p.size = size;
        p.visit = visit;
        p.kind = v.kind;
        p.k = k;
        n++;
      }
    });
    return n;
  }
}
