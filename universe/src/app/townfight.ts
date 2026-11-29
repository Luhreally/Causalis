// Fights seen on the street in a town entered (town mode, U13), the page's part: the town's fights asked of its place when
// its frame says one more was fought (bridge/place.ts PlaceFrame.fought), never a frame; drawn over its people as each
// begins by its clock (view/placefight.ts); a tap on two fighting opens the fight's page; the signs over the heads of those
// in it; a town watched told as one begins (its Drama key goes to it). And what drawing them costs, for the look tools.
import type {
  HostClient,
  PlaceFight,
  PlaceFrame,
  PlaceVisit,
  VillagePlan,
} from "../bridge/index.ts";
import type { GateFolkPose } from "../view/gatefolk.ts";
import type { VillageScene } from "../render/index.ts";
import { FIGHT_FRESH, PlaceFightScene } from "../view/placefight.ts";
import type { PlaceBodies } from "../view/placefolk.ts";

/** How long a fight is told by its place after it began (its clock's seconds: host/placefight.ts placeFights, a day). */
const TOLD_FOR = 86_400;
/** The longest a fight waits on the town drawn again for it before it is begun in the drawing there is (ms). */
const WAIT_MOST = 8000;

export type FightDeps = {
  readonly client: HostClient;
  readonly village: VillageScene;
  /** The town entered (null: none). */
  readonly town: () => string | null;
  /** A fight begun as it is drawn (a town watched goes to it). */
  readonly began: (f: PlaceFight) => void;
  /**
   * The town drawn again, its plan asked afresh: the people of its fights and killings are in it, whoever else is
   * (host/placeplan.ts placePlan).
   */
  readonly replan?: () => void;
};
export type FightFlow = {
  /** Its people laid anew: the scene laid over them. */
  lay(body: PlaceBodies, plan: VillagePlan): void;
  /** A frame told: its fights asked again where one more was fought. */
  told(f: PlaceFrame): void;
  /** The page of a fight two drawn fighting within `reach` of a tap are in (null: none). */
  tap(x: number, y: number, reach: number): string | null;
  /** The sign over one of the plan's people in a fight now (null: none). */
  sign(k: number): string | null;
  /** All let go of (the town left). */
  clear(): void;
  /**
   * The look tools: the fights told, those drawn now, where the two of each stand on the screen with its page, the signs
   * over those in them, and what posing them cost the frames since last asked (ms, frames).
   */
  look(): {
    told: number;
    drawn: number;
    figures: number;
    onScreen: { ref: string; x: number; y: number }[];
    signs: { k: number; sign: string }[];
    where: { x: number; z: number }[];
    ms: number;
    frames: number;
    /** U17: how many of the place lie fallen in a scene now; each scene's clock, and when its blows end and all turn back. */
    lying: number;
    scenes: { ref: string; s: number; ends: number; backAt: number }[];
  };
  /** The look tools: the latest fight told begun again now (the view's only: the place is untouched). */
  replay(): boolean;
  /**
   * U15. Those come to the gate as posed this frame (`n` of them, of the parties told): one come from another town at blows
   * at the market posed by its fight's scene, fists up at their side of it.
   */
  visitors(poses: GateFolkPose[], n: number, told: readonly PlaceVisit[]): void;
};

export function installFights(d: FightDeps): FightFlow {
  let scene: PlaceFightScene | null = null,
    body: PlaceBodies | null = null,
    fought: number | undefined,
    /** When the oldest of the fights told leaves the place's telling (its clock's seconds; Infinity: none told). */
    staleAt = Infinity,
    ms = 0,
    frames = 0;
  /** The fights the town was drawn again for, once each (kept while the town is: a plan read again keeps them). */
  const replanned = new Set<string>();
  /**
   * Those of them whose drawing again is yet to come (the page's clock, ms, when asked): not begun in the drawing before
   * it, to be begun again from the first in the next. Let go of at the next laying, or after WAIT_MOST ms whatever comes.
   */
  const waiting = new Map<string, number>();
  /** Whether all of a fight's people (the two, and those who saw it; at the walls, U17, those who fought) are drawn. */
  const drawnAll = (f: PlaceFight): boolean => {
    const ids = new Set(body?.ids ?? []);
    if (f.walls) return f.walls.fighters.every((g) => ids.has(g.id));
    return ids.has(f.a) && ids.has(f.b) && f.seen.every((s) => ids.has(s.id));
  };
  /**
   * A fight told with any of its people not drawn: the town drawn again, with them (its plan draws only a share of a
   * great town's people, and fights are among any). Once a fight; true where it was asked.
   */
  const drawFor = (f: PlaceFight): boolean => {
    if (replanned.has(f.ref) || drawnAll(f) || !d.replan) return false;
    replanned.add(f.ref);
    waiting.set(f.ref, performance.now());
    d.replan();
    return true;
  };
  const ask = (): void => {
    const ref = d.town(),
      mine = scene;
    if (!ref || !mine) return;
    void d.client.query<PlaceFight[] | null>({ type: "place.fights", args: { ref } }).then(
      (x) => {
        if (d.town() !== ref || scene !== mine || !x) return;
        mine.set(x);
        staleAt = x.reduce((a, f) => Math.min(a, f.at + TOLD_FOR), Infinity);
        // (One its view may yet begin, by the town's clock: view/placefight.ts FIGHT_FRESH.)
        const t = body?.drawnAt ?? 0;
        for (const f of x) if (t <= f.at + FIGHT_FRESH && drawFor(f)) break;
      },
      () => undefined,
    );
  };
  return {
    lay(b, plan) {
      scene?.clear();
      body = b;
      scene = new PlaceFightScene(plan, b);
      scene.onBegin = (f) => d.began(f);
      waiting.clear();
      scene.waits = (f) => {
        const at = waiting.get(f.ref);
        if (at === undefined) return false;
        if (performance.now() - at < WAIT_MOST) return true;
        waiting.delete(f.ref);
        return false;
      };
      fought = undefined;
      staleAt = Infinity;
      const mine = scene;
      // (Posed over the place's own drawing each frame: nothing done while no fight is on.)
      b.after = (drawn, presence, clock) => {
        if (scene !== mine) return;
        if (!mine.on && !mine.fights.length) return;
        const t0 = performance.now();
        mine.pose(drawn, presence, clock);
        if (mine.on) {
          ms += performance.now() - t0;
          frames++;
        }
      };
    },
    told(f) {
      if (f.fought !== undefined && f.fought !== fought) {
        fought = f.fought;
        ask();
      } else if (f.t > staleAt) {
        // (The oldest told is a day gone: asked again, so those told are the place's (its last day's), as it draws them.)
        staleAt = Infinity;
        ask();
      }
    },
    tap(x, y, reach) {
      if (!scene?.on) return null;
      let best: string | null = null,
        near = reach * reach;
      for (const [k, s] of scene.figures) {
        if (!s.fighter) continue;
        const at = d.village.personOnScreen(k);
        if (!at) continue;
        const far = (at.x - x) * (at.x - x) + (at.y - y) * (at.y - y);
        if (far < near) {
          near = far;
          best = s.ref;
        }
      }
      return best;
    },
    sign: (k) => scene?.signOf(k) ?? null,
    clear() {
      scene?.clear();
      if (body) body.after = null;
      scene = body = null;
      fought = undefined;
      replanned.clear();
      waiting.clear();
    },
    look() {
      const s = scene,
        onScreen: { ref: string; x: number; y: number; k?: number }[] = [],
        signs: { k: number; sign: string }[] = [];
      if (s)
        for (const [k, x] of s.figures) {
          signs.push({ k, sign: x.sign });
          if (!x.fighter) continue;
          const at = d.village.personOnScreen(k);
          if (at) onScreen.push({ ref: x.ref, x: at.x, y: at.y, k });
        }
      const out = {
        told: s?.fights.length ?? 0,
        drawn: s?.drawing.length ?? 0,
        figures: s?.figures.size ?? 0,
        onScreen,
        signs,
        where: s?.drawing.map((x) => x.spot) ?? [],
        ms,
        frames,
        lying: s ? (body?.downed.size ?? 0) : 0,
        scenes:
          s?.drawing.map((x) => ({ ref: x.ref, s: x.s, ends: x.ends, backAt: x.backAt })) ?? [],
      };
      ms = frames = 0;
      return out;
    },
    replay() {
      if (!scene || !body) return false;
      // (Its people not all drawn: the town drawn again with them first, and begun once it is, not in the drawing before.)
      const f = scene.latest;
      if (f && (drawFor(f) || scene.waits?.(f))) return false;
      return scene.replay(body.drawnAt);
    },
    visitors(poses, n, told) {
      if (!scene?.on) return;
      for (let i = 0; i < n; i++) {
        const p = poses[i]!,
          v = told[p.visit];
        if (!v) continue;
        const at = scene.visitorAt(v.id, p.k, p);
        if (!at) continue;
        p.x = at.x;
        p.z = at.z;
        p.yaw = at.yaw;
        p.walking = false;
        p.task = at.task;
      }
    },
  };
}
