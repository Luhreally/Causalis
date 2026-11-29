// Fights seen on the street in a town entered (town mode, U13), the page's part: the town's fights asked of its place when
// its frame says one more was fought (bridge/place.ts PlaceFrame.fought), never a frame; drawn over its people as each
// begins by its clock (view/placefight.ts); a tap on two fighting opens the fight's page; the signs over the heads of those
// in it; a town watched told as one begins (its Drama key goes to it). And what drawing them costs, for the look tools.
import type { HostClient, PlaceFight, PlaceFrame, VillagePlan } from "../bridge/index.ts";
import type { VillageScene } from "../render/index.ts";
import { PlaceFightScene } from "../view/placefight.ts";
import type { PlaceBodies } from "../view/placefolk.ts";

export type FightDeps = {
  readonly client: HostClient;
  readonly village: VillageScene;
  /** The town entered (null: none). */
  readonly town: () => string | null;
  /** A fight begun as it is drawn (a town watched goes to it). */
  readonly began: (f: PlaceFight) => void;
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
  };
  /** The look tools: the latest fight told begun again now (the view's only: the place is untouched). */
  replay(): boolean;
};

export function installFights(d: FightDeps): FightFlow {
  let scene: PlaceFightScene | null = null,
    body: PlaceBodies | null = null,
    fought: number | undefined,
    ms = 0,
    frames = 0;
  const ask = (): void => {
    const ref = d.town(),
      mine = scene;
    if (!ref || !mine) return;
    void d.client.query<PlaceFight[] | null>({ type: "place.fights", args: { ref } }).then(
      (x) => {
        if (d.town() === ref && scene === mine && x) mine.set(x);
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
      fought = undefined;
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
      if (f.fought === undefined || f.fought === fought) return;
      fought = f.fought;
      ask();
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
    },
    look() {
      const s = scene,
        onScreen: { ref: string; x: number; y: number }[] = [],
        signs: { k: number; sign: string }[] = [];
      if (s)
        for (const [k, x] of s.figures) {
          signs.push({ k, sign: x.sign });
          if (!x.fighter) continue;
          const at = d.village.personOnScreen(k);
          if (at) onScreen.push({ ref: x.ref, x: at.x, y: at.y });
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
      };
      ms = frames = 0;
      return out;
    },
    replay() {
      return !!scene && !!body && scene.replay(body.drawnAt);
    },
  };
}
