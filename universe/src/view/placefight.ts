// A fight in a town's street, drawn where it happens (town mode, U13; asked 2026-11-29: "where i can see the reactions of
// shocked civillians too?"). The host says once, when two come to blows, where and who, how long it went on and how it
// ended, and what each who saw it did (bridge/placefight.ts PlaceFight, host/placefight.ts); here only how that is seen.
// The two and those who saw it are the town's own people, drawn as ever where the place has them (view/placefolk.ts),
// and posed over that for the fight's span, by the god game's street fight's pieces where they fit (its fists and boxer's
// shuffle, view/motion.ts "brawl"; its fallen lying where they fell, render/folk.ts downed; a crowd stood about the place,
// view/streetfight.ts crowdAbout's ring), and the town's own walks (view/ground.ts route, as its walkers and those come to
// its gate go):
//   - the two close on each other at the spot where the place has the first, an arm's length apart, facing, and trade
//     blows (a swing, the one struck staggering back a step) for its length; then are parted (stepped apart, those who
//     parted them between), or one is knocked down and lies a while, or both stand off spent;
//   - those who saw it, each a moment after it began, the bold soonest: the watchers come to stand about it facing it;
//     the shocked step back to stand further off; the timid run, home where it is near (going in at their door) or down
//     the street away from it; those who part them run in between, there as it ends; one runs for the watch, to its post,
//     and the watch comes at a run; a sign over each head says which (view's own: 👀 😨 😱 ✋ 🏃 🛡️, 💢 over the two);
//   - after, all go back to where the place has them by the streets, and are its again.
// A killing (U14: a fight whose end is "dead", host/placekilling.ts) is drawn the same, but that the one killed falls where
// they were struck and lies there, the place having them no more, till those about have stood a while (then they are borne
// off: gone from the street); the one who killed runs from it down the street, unless taken there (they stand till the
// watch has them); kin and friends of the one killed go to them where they lie (😢); a 🔪 over the one who killed.
// Town to town (U15: host/placeneighbours.ts). A pair of a brawl at the market whose other is one come from another town is
// drawn the same, the one come being one of those come to the gate drawn at the market (view/gatefolk.ts): posed here at
// their side of the spot, their fists up, while the blows last (visitorAt), and theirs again after. Raiders seen coming up
// the road are no fight: those who saw them do as each did by the town's gate, where its road comes in (gatefolk.ts
// gateOf): the timid run indoors or away down the street, the less bold keep back, the bold gather toward the gate and
// those under arms go to stand before it, all facing out at the raiders standing at the town's edge.
// Its span is shown on the screen's clock while the town's runs (a few seconds of blows, a few after), quicker at the
// faster paces; the clock stopped, all stand as they are. Nothing of it is the place's, and nothing is asked of the host
// a frame: each one's way is found once, as they set off. While no fight is on, nothing is done here at all.
import { placeSpread, type PlaceFight, type VillagePlan } from "../bridge/index.ts";
import { PULL, strideLength } from "./gait.ts";
import { clearAt, keepOut, route, villageGround } from "./ground.ts";
import { STRIDES } from "./motion.ts";
import { gateOf } from "./gatefolk.ts";
import type { PlaceBodies } from "./placefolk.ts";
import { PLACED_SIZE } from "./placefolk.ts";
import type { Presence } from "./presence.ts";
import { ACTIVITY, type Moment, type Task } from "./village.ts";

type Point = { x: number; z: number };
type Drawn = { moment: Moment; size: number; stride: number };

/** Seconds of the screen's clock: the two closing on each other; the blows, at the least and the most; after it. */
const CLOSE = 0.8,
  BLOWS_LEAST = 3.5,
  BLOWS_MOST = 9,
  AFTER = 4.5;
/** The host's seconds of a fight to one of the screen's, at the least (a fight of a few minutes seen in a few seconds). */
const HOST_TO_SCREEN = 30;
/** How long one knocked down lies (s), and a parting's or a standing off's step apart (s). */
const LIES = 3,
  APART_TAKES = 0.6;
/** A killing's after (s): those about stand the longer; the one killed lies till then, and is borne off over a second. */
const AFTER_KILLING = 9,
  BORNE = 1;
/** How far the one who killed runs from it (m), and how near those who go to the one killed kneel by them (m). */
const KILLER_RUNS = 22,
  BESIDE = 1.1;
/** An arm's length between the two (m, as the town draws its people: larger than life); how far apart parted, or spent. */
const ARM = 1.2,
  PARTED = 3.2,
  SPENT = 2.6;
/** A blow's beat (s), and how far the one struck staggers back (m). */
const BEAT = 1.1,
  STAGGER = 0.3;
/** The rings stood about it (m): the watchers', and the shocked's further off; and how near two may stand. */
const RING = 3.4,
  RING_BACK = 6.5,
  ROOM = 1.0;
/** How far the timid run down the street from it where home is not near (m), and how near home must be to run there. */
const RUN_OFF = 16,
  HOME_NEAR = 60;
/** Paces (m/s): a walk back, a run, and the fastest any is drawn going. */
const WALK = 1.4,
  RUN = 3,
  FASTEST = 6;
/** How near a wall one keeps (m: as the place's own people). */
const REACH = 0.5;
/** A hip, as the town draws its people (m): for a stride's length at a pace. */
const HIP = 0.85 * PLACED_SIZE;
/** A fight's scene begun no later than this after it began, by the town's clock (s). */
export const FIGHT_FRESH = 3 * 3600;
/** Its figures handed back after this at most (s of the scene). */
const LONGEST = 40;
/** One of the two first drawn further than this from where they fight (m), or not drawn (within): they come up there. */
const CLOSE_FROM = 6;
/** The town's seconds a screen's second past which a scene is played the faster: ten minutes a second, the usual pace. */
const USUAL_PACE = 600;

/** The sign over each who saw it, by what they did; and over the two. */
export const FIGHT_SIGNS: Readonly<Record<string, string>> = {
  fighter: "💢",
  killer: "🔪",
  tend: "😢",
  flee: "😱",
  back: "😨",
  watch: "👀",
  part: "✋",
  run: "🏃",
  guard: "🛡️",
};
/** What one is about as raiders come, said (U15). */
const RAID_ABOUT: Readonly<Record<string, string>> = {
  flee: "Running indoors from raiders",
  back: "Keeping back from raiders",
  watch: "Gathering at the gate against raiders",
  guard: "At the gate under arms",
};
/** What one is about, said (a moment's line). */
const ABOUT: Readonly<Record<string, string>> = {
  fighter: "Fighting in the street",
  flee: "Running from a fight",
  back: "Shocked by a fight",
  watch: "Watching a fight",
  part: "Parting two who fight",
  run: "Running for the watch",
  guard: "Come as the watch to a fight",
  killer: "Running from a killing",
  tend: "By one struck down",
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

/** One drawn in a fight's scene: the plan's index, what they are in it, where they go and when, and how they are drawn. */
type Fig = {
  readonly k: number;
  readonly role: string;
  /** Where they go (m), what they face there, and whether they go in at a door there. */
  goal: Point;
  face: Point;
  goIn: boolean;
  /** When they set off (scene seconds), how fast, and their way (found as they set off). */
  readonly setOff: number;
  speed: number;
  way: Way | null;
  /** Their way back to where the place has them, from when (found as they turn back). */
  back: Way | null;
  backFrom: number;
  /** Coming out again at a door where the place has them, after going in at one; and handed back to the place's drawing. */
  rising: boolean;
  done: boolean;
  /** As last drawn. */
  x: number;
  z: number;
  yaw: number;
  size: number;
  stride: number;
  /** Drawn yet (their first frame sets where they set off from). */
  seen: boolean;
};

type Scene = {
  readonly f: PlaceFight;
  /** Its seconds so far (the screen's, the faster at the faster paces). */
  s: number;
  /** The spot (m), the way from the first to the other (radians), and the two's places. */
  readonly spot: Point;
  readonly axis: number;
  readonly figs: Fig[];
  /** When the blows end (scene seconds), and when all turn back. */
  readonly ends: number;
  readonly backAt: number;
  /** The plan's index of the one knocked down (-1: none). */
  readonly down: number;
  /** A killing (U14): the one killed lies till the end, and is borne off; the one who killed runs unless taken. */
  readonly killing: boolean;
  readonly taken: boolean;
  /** U15: raiders seen coming (none fight); a pair's other one come from another town, drawn among the gate's. */
  readonly raid: boolean;
  readonly visitor: { readonly key: string; readonly pa: Point; readonly pb: Point } | null;
};

/**
 * A free spot on a ring about a spot: at its own angle, clear of the walls, the water and every other stood there (`placed`,
 * kept), turned a little at a time until one is.
 */
function ringAbout(
  ground: ReturnType<typeof villageGround>,
  spot: Point,
  placed: Point[],
  r: number,
  a0: number,
): Point {
  for (let turn = 0; turn < 12; turn++) {
    const a = a0 + (turn % 2 ? 1 : -1) * Math.ceil(turn / 2) * 0.32,
      p = { x: spot.x + Math.sin(a) * r, z: spot.z + Math.cos(a) * r };
    keepOut(ground, p, REACH);
    if (
      clearAt(ground, p, REACH * 0.9) &&
      placed.every((o) => Math.hypot(o.x - p.x, o.z - p.z) >= ROOM)
    ) {
      placed.push(p);
      return p;
    }
  }
  const p = { x: spot.x + Math.sin(a0) * r, z: spot.z + Math.cos(a0) * r };
  keepOut(ground, p, REACH);
  placed.push(p);
  return p;
}

const unit = (h: number) => (h >>> 0) / 4294967296;

export class PlaceFightScene {
  private readonly plan: VillagePlan;
  private readonly body: PlaceBodies;
  /** The plan's index of each of the place's people drawn, by their number. */
  private readonly index = new Map<number, number>();
  private told: readonly PlaceFight[] = [];
  private readonly begun = new Set<string>();
  private scenes: Scene[] = [];
  /** The fight each drawn in a scene is in, and their sign, by the plan's index (kept each frame a scene is on). */
  private readonly inScene = new Map<number, { ref: string; sign: string; fighter: boolean }>();
  private clockAt: number | null = null;
  private simAt: number | null = null;
  private pace = 0;
  private readonly at = { x: 0, z: 0, yaw: 0 };
  /** Called as a scene begins (the page: a town watched goes to it). */
  onBegin: ((f: PlaceFight) => void) | null = null;
  /** Whether a fight waits on the town drawn again with its people (app/townfight.ts): not begun here meanwhile. */
  waits: ((f: PlaceFight) => boolean) | null = null;

  constructor(plan: VillagePlan, body: PlaceBodies) {
    this.plan = plan;
    this.body = body;
    body.ids.forEach((id, k) => {
      if (id !== null) this.index.set(id, k);
    });
  }

  /** The fights told (asked when the frame says one more was fought). */
  set(fights: readonly PlaceFight[]): void {
    this.told = fights;
  }
  /** Whether any fight is drawn now. */
  get on(): boolean {
    return this.scenes.length > 0;
  }
  /** The fights as last told, and those drawn now (their pages). */
  get fights(): readonly PlaceFight[] {
    return this.told;
  }
  get drawing(): readonly { ref: string; figures: number; spot: Point }[] {
    return this.scenes.map((s) => ({
      ref: s.f.ref,
      figures: s.figs.filter((g) => !g.done).length,
      spot: s.spot,
    }));
  }
  /** The sign over one of the plan's people in a fight's scene now (null: none, or in none). */
  signOf(k: number): string | null {
    return this.inScene.get(k)?.sign ?? null;
  }
  /** The page of the fight one of the plan's people is fighting in now (null: none). */
  fightOf(k: number): string | null {
    const x = this.inScene.get(k);
    return x?.fighter ? x.ref : null;
  }
  /** Those drawn in a scene now, by the plan's index. */
  get figures(): ReadonlyMap<number, { ref: string; sign: string; fighter: boolean }> {
    return this.inScene;
  }

  /** The latest fight told (undefined: none). */
  get latest(): PlaceFight | undefined {
    let f: PlaceFight | undefined;
    for (const x of this.told) if (!f || x.at > f.at) f = x;
    return f;
  }

  /** The look tools: the latest fight told begun again now (the view's only: the place is untouched). */
  replay(t: number): boolean {
    const f = this.latest;
    if (!f) return false;
    this.scenes = this.scenes.filter((s) => s.f.ref !== f.ref);
    const again = { ...f, at: t };
    const scene = this.sceneOf(again);
    if (!scene) return false;
    this.begun.add(f.ref);
    this.scenes.push(scene);
    this.onBegin?.(again);
    return true;
  }

  /**
   * U15. Where one come from another town, at blows at the market, is drawn now (their party's name at the gate, their
   * place in it, and where the gate's drawing has them): at their side of the spot, fists up, while the blows last; null:
   * in no fight now (as the gate's drawing has them).
   */
  visitorAt(
    visit: string,
    k: number,
    base: { x: number; z: number; yaw: number },
  ): { x: number; z: number; yaw: number; task: string | null } | null {
    const key = `${visit}|${k}`;
    for (const sc of this.scenes) {
      const v = sc.visitor;
      if (!v || v.key !== key || sc.s >= sc.backAt) continue;
      const at = { x: 0, z: 0, yaw: 0 };
      this.fighterAt(sc, { role: "b" } as Fig, at);
      if (sc.s < CLOSE) {
        // (Closing on the one of the town from where they stood.)
        const q = Math.max(0, sc.s / CLOSE);
        return {
          x: base.x + (at.x - base.x) * q,
          z: base.z + (at.z - base.z) * q,
          yaw: at.yaw,
          task: null,
        };
      }
      return { x: at.x, z: at.z, yaw: at.yaw, task: sc.s < sc.ends ? "brawl" : null };
    }
    return null;
  }

  /**
   * U15. Raiders seen coming: those who saw them by the gate, where its road comes in, each doing as they did (the guard
   * before it, the bold gathered behind, the less bold keeping back, the timid running indoors), facing out at the town's
   * edge where the raiders stand.
   */
  private raidScene(f: PlaceFight): Scene | null {
    const ground = villageGround(this.plan),
      gate = gateOf(this.plan),
      spot = { ...gate.within },
      // (Toward the town's middle from the gate: those who gather stand on the town's side.)
      inward = Math.atan2(-spot.x, -spot.z),
      ends = CLOSE + BLOWS_MOST,
      figs: Fig[] = [],
      placed: Point[] = [spot],
      q = (BLOWS_MOST * 0.5) / 12;
    let front = 0,
      ring = 0;
    for (const s of f.seen) {
      const k = this.index.get(s.id);
      if (k === undefined) continue;
      const soon = 0.3 + Math.min(BLOWS_MOST * 0.5, s.after * q),
        fig = (role: string, goal: Point, speed: number, goIn = false) =>
          figs.push({
            k,
            role,
            goal,
            face: gate.edge,
            goIn,
            setOff: soon,
            speed,
            way: null,
            back: null,
            backFrom: 0,
            rising: false,
            done: false,
            x: 0,
            z: 0,
            yaw: 0,
            size: 1,
            stride: 0,
            seen: false,
          });
      if (s.does === "guard") {
        // (Before the gate, between the town and its edge, a step apart.)
        const a0 = inward + Math.PI + (front % 2 ? 1 : -1) * Math.ceil(front / 2) * 0.45;
        front++;
        fig("guard", ringAbout(ground, spot, placed, RING * 0.7, a0), RUN);
      } else if (s.does === "watch") {
        const a0 = inward + (ring % 2 ? 1 : -1) * Math.ceil(ring / 2) * 0.4;
        ring++;
        fig("watch", ringAbout(ground, spot, placed, RING, a0), WALK * 1.2);
      } else if (s.does === "flee") {
        const door = s.to !== -1 ? this.body.spot(k, s.to) : null,
          near = door && Math.hypot(door.x - spot.x, door.z - spot.z) <= HOME_NEAR * 2;
        if (door && near) fig("flee", door, RUN, true);
        else fig("flee", { x: Number.NaN, z: Number.NaN }, RUN);
      } else fig("back", { x: Number.NaN, z: Number.NaN }, WALK);
    }
    if (!figs.length) return null;
    return {
      f,
      s: 0,
      spot,
      axis: inward,
      figs,
      ends,
      backAt: ends + AFTER,
      down: -1,
      killing: false,
      taken: false,
      raid: true,
      visitor: null,
    };
  }

  /** A fight's scene laid out: its spot, the two's places, where each who saw it goes and when (null: none of it drawn). */
  private sceneOf(f: PlaceFight): Scene | null {
    if (f.raid) return this.raidScene(f);
    const ka = this.index.get(f.a),
      kb = f.visitor ? undefined : this.index.get(f.b),
      first = ka ?? kb;
    if (first === undefined) return null;
    const ground = villageGround(this.plan),
      spot = this.body.spot(first, f.lot);
    keepOut(ground, spot, REACH);
    const axis = unit(placeSpread(f.a, f.at)) * 2 * Math.PI,
      ux = Math.sin(axis),
      uz = Math.cos(axis),
      fightS = Math.max(BLOWS_LEAST, Math.min(BLOWS_MOST, f.len / HOST_TO_SCREEN)),
      ends = CLOSE + fightS,
      q = fightS / Math.max(1, f.len),
      figs: Fig[] = [],
      placed: Point[] = [],
      fig = (k: number, role: string, goal: Point, face: Point, setOff: number, speed: number) =>
        figs.push({
          k,
          role,
          goal,
          face,
          goIn: false,
          setOff,
          speed,
          way: null,
          back: null,
          backFrom: 0,
          rising: false,
          done: false,
          x: 0,
          z: 0,
          yaw: 0,
          size: 1,
          stride: 0,
          seen: false,
        });
    // (The two, an arm's length apart across the spot, each facing the other.)
    const pa = { x: spot.x - (ux * ARM) / 2, z: spot.z - (uz * ARM) / 2 },
      pb = { x: spot.x + (ux * ARM) / 2, z: spot.z + (uz * ARM) / 2 };
    keepOut(ground, pa, REACH);
    keepOut(ground, pb, REACH);
    if (ka !== undefined) fig(ka, "a", pa, pb, 0, RUN);
    if (kb !== undefined) fig(kb, "b", pb, pa, 0, RUN);
    placed.push(pa, pb);
    // (A free spot on a ring about it: at its own angle, off the line the two stand on, clear of the walls, the water and
    // every other stood there; turned a little at a time until one is.)
    const ringSpot = (r: number, a0: number): Point => ringAbout(ground, spot, placed, r, a0);
    let ring = 0,
      parting = 0;
    f.seen.forEach((s) => {
      const k = this.index.get(s.id);
      if (k === undefined) return;
      const a0 = axis + Math.PI / 2 + (ring % 2 ? Math.PI : 0) + (Math.floor(ring / 2) - 1) * 0.55,
        soon = 0.3 + Math.min(fightS * 0.5, s.after * q);
      if (s.does === "tend") {
        // (By the one killed where they lie, after it: a step off where they fell.)
        const a = axis + Math.PI / 2 + (parting++ % 2 ? Math.PI : 0),
          goal = {
            x: pb.x + Math.sin(a) * BESIDE,
            z: pb.z + Math.cos(a) * BESIDE,
          };
        keepOut(ground, goal, REACH);
        placed.push(goal);
        fig(k, s.does, goal, pb, ends + 0.2 + Math.min(1.5, s.after * q), 0);
        return;
      }
      if (s.does === "part" || s.does === "guard") {
        // (Between the two, a step off the line they stand on: there as the blows end.)
        const side = (parting++ % 2 ? 1 : -1) * 0.55,
          goal = { x: spot.x + uz * side, z: spot.z - ux * side };
        keepOut(ground, goal, REACH);
        fig(k, s.does, goal, ka !== undefined ? pa : pb, CLOSE + s.after * q, 0);
        return;
      }
      if (s.does === "flee" || s.does === "run") {
        const door = s.to !== f.lot && s.to !== -1 ? this.body.spot(k, s.to) : null,
          near = door && Math.hypot(door.x - spot.x, door.z - spot.z) <= HOME_NEAR;
        if (door && (near || s.does === "run")) {
          fig(k, s.does, door, spot, soon, RUN);
          if (s.does === "flee") figs[figs.length - 1]!.goIn = true;
          return;
        }
        // (Down the street away from it: set where they are first drawn, as they set off.)
        fig(k, s.does, { x: Number.NaN, z: Number.NaN }, spot, soon, RUN);
        return;
      }
      const goal = ringSpot(s.does === "back" ? RING_BACK : RING, a0);
      ring++;
      fig(k, s.does, goal, spot, soon, s.does === "back" ? WALK : WALK * 1.2);
    });
    const down = f.down ? (this.index.get(f.down) ?? -1) : -1,
      killing = f.end === "dead";
    return {
      f,
      s: 0,
      spot,
      axis,
      figs,
      ends,
      backAt: ends + (killing ? AFTER_KILLING : AFTER),
      down,
      killing,
      taken: !!f.killing?.taken,
      raid: false,
      visitor: f.visitor ? { key: `${f.visitor.visit}|${f.visitor.k}`, pa, pb } : null,
    };
  }

  /** The two's places now, by the blows' beat and how it ended (each figure's own). */
  private fighterAt(sc: Scene, g: Fig, out: { x: number; z: number; yaw: number }): string | null {
    const { s, spot, axis, ends, f } = sc,
      ux = Math.sin(axis),
      uz = Math.cos(axis),
      sign = g.role === "a" ? -1 : 1;
    let off = ARM / 2,
      task: string | null = "brawl";
    if (s >= CLOSE && s < ends) {
      // (The one struck in each beat staggers back a step, and comes on again.)
      const beat = (s - CLOSE) / BEAT,
        struck = Math.floor(beat) % 2 === (g.role === "a" ? 0 : 1),
        w = Math.sin(Math.PI * (beat % 1)) ** 2;
      if (struck) off += STAGGER * w;
    } else if (s >= ends) {
      task = null;
      const apart =
          f.end === "parted" || f.end === "watch"
            ? PARTED
            : f.end === "down" || f.end === "dead"
              ? ARM
              : SPENT,
        k = Math.min(1, (s - ends) / APART_TAKES);
      off = ARM / 2 + (apart / 2 - ARM / 2) * k;
    }
    out.x = spot.x + sign * ux * off;
    out.z = spot.z + sign * uz * off;
    out.yaw = Math.atan2(-sign * ux, -sign * uz);
    return task;
  }

  /** The scenes posed over the place's own drawing (view/placefolk.ts after): each frame, nothing while none is on. */
  pose(drawn: Drawn[], presence: Map<string, Presence>, clock: number): void {
    this.inScene.clear();
    const t = this.body.drawnAt;
    // (A fight begun by the town's clock, not long since, drawn from now.)
    for (const f of this.told) {
      if (this.begun.has(f.ref) || t < f.at || this.waits?.(f)) continue;
      this.begun.add(f.ref);
      if (t > f.at + FIGHT_FRESH) continue;
      const scene = this.sceneOf(f);
      if (scene) {
        this.scenes.push(scene);
        this.onBegin?.(f);
      }
    }
    if (!this.scenes.length) {
      this.clockAt = this.simAt = null;
      return;
    }
    const step = this.clockAt === null ? 0 : Math.max(0, Math.min(0.1, clock - this.clockAt)),
      went = this.simAt === null ? 0 : t - this.simAt;
    this.clockAt = clock;
    this.simAt = t;
    if (step > 0 && went > 0) {
      const now = went / step;
      this.pace = this.pace > 0 ? this.pace + (now - this.pace) * Math.min(1, step / 0.5) : now;
    }
    // (The clock stopped: all as they stand. Faster than the usual pace, the scene the faster.)
    const ds = went > 0 ? step * Math.max(1, this.pace / USUAL_PACE) : 0;
    const ground = villageGround(this.plan),
      at = this.at;
    for (const sc of this.scenes) {
      sc.s += ds;
      for (const g of sc.figs) {
        if (g.done) continue;
        const base = drawn[g.k];
        if (!base) {
          g.done = true;
          continue;
        }
        const fighter = g.role === "a" || g.role === "b";
        if (!g.seen) {
          g.seen = true;
          g.x = base.moment.x;
          g.z = base.moment.z;
          g.yaw = base.moment.yaw;
          g.stride = base.stride;
          g.size = base.moment.hidden ? 0 : Math.min(1, base.size / PLACED_SIZE);
          // (One of the two within, or far off, where the place has them now (the one killed is the place's no more; the
          // one who killed is gone home): they come up where they fight, not out of a door across the town.)
          if (
            fighter &&
            (base.moment.hidden || Math.hypot(g.goal.x - g.x, g.goal.z - g.z) > CLOSE_FROM)
          ) {
            g.x = g.goal.x;
            g.z = g.goal.z;
          }
        }
        const dead = sc.killing && g.k === sc.down,
          running = sc.killing && !sc.taken && g.role === "a" && sc.s >= sc.ends;
        let x = g.x,
          z = g.z,
          yaw = g.yaw,
          size = g.size,
          task: string | null = null,
          walking = false,
          speed = 0;
        if (dead && sc.s >= sc.ends) {
          // (The one killed, where they fell: lying, the place having them no more; borne off once those about turn back.)
          this.fighterAt(sc, g, at);
          x = at.x;
          z = at.z;
          yaw = at.yaw;
          size = sc.s < sc.backAt ? Math.max(size, 1) : Math.max(0, size - ds / BORNE);
          if (size <= 0) {
            g.done = true;
            this.body.downed.delete(g.k);
            continue;
          }
        } else if (running && sc.s < sc.backAt) {
          // (The one who killed, running from it down the street: their way found as they set off.)
          if (!g.way) {
            const dx = g.x - sc.spot.x,
              dz = g.z - sc.spot.z,
              far = Math.hypot(dx, dz) || 1,
              to = {
                x: sc.spot.x + (dx / far) * KILLER_RUNS,
                z: sc.spot.z + (dz / far) * KILLER_RUNS,
              };
            keepOut(ground, to, REACH);
            let pts: Point[];
            try {
              pts = route(ground, { x: g.x, z: g.z }, to, ground.reach ?? REACH);
            } catch {
              pts = [{ x: g.x, z: g.z }, to];
            }
            g.way = wayOf(pts.length >= 2 ? pts : [{ x: g.x, z: g.z }, to]);
          }
          const gone = (sc.s - sc.ends) * RUN;
          along(g.way, gone, at);
          x = at.x;
          z = at.z;
          yaw = at.yaw;
          walking = gone < g.way.whole;
          speed = RUN;
          size = Math.max(size, Math.min(1, size + ds * 2));
        } else if (sc.s >= sc.backAt && (g.rising || (g.goIn && g.size <= 0))) {
          // (Gone in at their door: come out again where the place has them now, as one coming out of a door does; then
          // theirs. Within there by now, theirs at once.)
          if (base.moment.hidden) {
            g.done = true;
            continue;
          }
          g.rising = true;
          x = base.moment.x;
          z = base.moment.z;
          yaw = base.moment.yaw;
          size = Math.min(1, g.size + ds * 2);
          if (size >= 1) {
            g.done = true;
            continue;
          }
        } else if (sc.s >= sc.backAt) {
          // Back to where the place has them now, by the streets; there, theirs again.
          if (!g.back) {
            const to = { x: base.moment.x, z: base.moment.z };
            let pts: Point[];
            try {
              pts = route(ground, { x: g.x, z: g.z }, to, ground.reach ?? REACH);
            } catch {
              pts = [{ x: g.x, z: g.z }, to];
            }
            g.back = wayOf(pts.length >= 2 ? pts : [{ x: g.x, z: g.z }, to]);
            g.backFrom = sc.s;
          }
          const gone = (sc.s - g.backFrom) * WALK;
          if (g.size <= 0 || base.moment.hidden) {
            // (Gone in at a door, or the place has them within now: come up where it has them.)
            g.done = true;
            continue;
          }
          if (gone >= g.back.whole || sc.s - sc.backAt > LONGEST) {
            g.done = true;
            continue;
          }
          along(g.back, gone, at);
          x = at.x;
          z = at.z;
          yaw = at.yaw;
          walking = true;
          speed = WALK;
        } else if (fighter) {
          if (sc.s < CLOSE && sc.s >= 0) {
            // (Closing on each other from where they stood.)
            const k = sc.s / CLOSE,
              to = { x: 0, z: 0, yaw: 0 };
            this.fighterAt(sc, g, to);
            x = g.x + (g.goal.x - g.x) * Math.min(1, k * 0.5 + 0.1);
            z = g.z + (g.goal.z - g.z) * Math.min(1, k * 0.5 + 0.1);
            if (k >= 0.95) {
              x = to.x;
              z = to.z;
            }
            yaw = to.yaw;
            walking = Math.hypot(x - g.x, z - g.z) > 0.02;
            speed = RUN;
          } else {
            task = this.fighterAt(sc, g, at);
            x = at.x;
            z = at.z;
            yaw = at.yaw;
          }
          size = Math.max(size, Math.min(1, size + ds * 2));
        } else if (sc.s >= g.setOff) {
          if (Number.isNaN(g.goal.x)) {
            // (Away from it down the street, from where they stood.)
            const dx = g.x - sc.spot.x,
              dz = g.z - sc.spot.z,
              far = Math.hypot(dx, dz) || 1,
              p = {
                x: sc.spot.x + (dx / far) * Math.max(RUN_OFF, far + 6),
                z: sc.spot.z + (dz / far) * Math.max(RUN_OFF, far + 6),
              };
            keepOut(ground, p, REACH);
            g.goal = p;
          }
          if (!g.way) {
            let pts: Point[];
            try {
              pts = route(ground, { x: g.x, z: g.z }, g.goal, ground.reach ?? REACH);
            } catch {
              pts = [{ x: g.x, z: g.z }, g.goal];
            }
            g.way = wayOf(pts.length >= 2 ? pts : [{ x: g.x, z: g.z }, g.goal]);
            // (Those who part them, there as the blows end; the rest at their own pace.)
            if (g.speed <= 0)
              g.speed = Math.max(
                WALK,
                Math.min(FASTEST, g.way.whole / Math.max(0.6, sc.ends - g.setOff)),
              );
          }
          const gone = (sc.s - g.setOff) * g.speed,
            there = gone >= g.way.whole;
          along(g.way, gone, at);
          x = at.x;
          z = at.z;
          if (there) {
            yaw = Math.atan2(g.face.x - x, g.face.z - z);
            task =
              g.role === "part" || g.role === "guard"
                ? sc.s < sc.ends + 1.2
                  ? "pass"
                  : null
                : g.role === "watch" || g.role === "back" || g.role === "tend"
                  ? "watch"
                  : null;
            // (Gone in at their door, home.)
            if (g.goIn) size = Math.max(0, size - ds * 2);
            else size = Math.min(1, size + ds * 2);
          } else {
            // (Come out of a door to it, where they were within.)
            size = Math.min(1, size + ds * 2);
            yaw = at.yaw;
            walking = true;
            speed = g.speed;
          }
        } else {
          // (Not yet off: they stop where they are and turn to it.)
          x = g.x;
          z = g.z;
          yaw = Math.atan2(sc.spot.x - x, sc.spot.z - z);
        }
        const moved = Math.hypot(x - g.x, z - g.z);
        if (walking && moved > 0) {
          const long = strideLength(Math.max(0.3, speed), HIP, PULL);
          if (long > 0) g.stride += moved / long / STRIDES;
        }
        g.x = x;
        g.z = z;
        g.yaw = yaw;
        g.size = size;
        const lying = g.k === sc.down && sc.s >= sc.ends && (sc.killing || sc.s < sc.ends + LIES);
        if (lying) this.body.downed.add(g.k);
        else this.body.downed.delete(g.k);
        const role = fighter ? (sc.killing && g.role === "a" ? "killer" : "fighter") : g.role,
          moment: Moment = {
            ...base.moment,
            x,
            z,
            yaw,
            activity: walking ? ACTIVITY.walking : ACTIVITY.gathering,
            task: walking ? null : (task as Task | null),
            hidden: size <= 0,
            carry: null,
            why: (sc.raid ? RAID_ABOUT[role] : undefined) ?? ABOUT[role] ?? null,
            reach: undefined,
            lean: 0,
          };
        drawn[g.k] = { moment, size: size * PLACED_SIZE, stride: g.stride };
        const p = presence.get(this.plan.people[g.k]!.ref);
        if (p) {
          p.x = x;
          p.z = z;
          p.yaw = yaw;
          p.vx = 0;
          p.vz = 0;
          p.size = size * PLACED_SIZE;
          p.blinking = false;
          p.stride = g.stride;
        }
        if (sc.s < sc.backAt && size > 0)
          this.inScene.set(g.k, {
            ref: sc.f.ref,
            // (No sign over the one killed, lying.)
            sign: dead && sc.s >= sc.ends ? "" : (FIGHT_SIGNS[role] ?? ""),
            fighter,
          });
      }
    }
    // (A scene all handed back is over; one knocked down stands again.)
    for (const sc of this.scenes)
      if (sc.figs.every((g) => g.done) && sc.down >= 0) this.body.downed.delete(sc.down);
    this.scenes = this.scenes.filter((sc) => !sc.figs.every((g) => g.done));
  }

  /** Every scene let go of at once (the town left, or its plan read again): its fallen stand. */
  clear(): void {
    for (const sc of this.scenes) if (sc.down >= 0) this.body.downed.delete(sc.down);
    this.scenes = [];
    this.inScene.clear();
  }
}
