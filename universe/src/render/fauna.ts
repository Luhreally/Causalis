// The living world about a village, drawn (Phase 8 M77): each lineage's beasts built of
// boxes in its coat, its dark features and its horn — three instanced batches a lineage,
// all its beasts in each — posed afresh every frame from the view's herds and hunts; birds
// wheeling on beating wings, and fish leaping from the water. A village's beasts are a
// handful of draw calls whatever their number.
import * as pc from "playcanvas";
import type { VillagePlan } from "../bridge/index.ts";
import {
  SHAPES,
  beastsAt,
  birdsAt,
  doingOf,
  faunaOf,
  fishAt,
  posed,
  shapesOf,
  strideOf,
  usesOf,
  type BeastNow,
  type BeastPart,
  type BirdNow,
  type Fauna,
  type FishNow,
  type Pose,
  nearSight,
  wildBandsOf,
  wildRoleOf,
  wildSaidOf,
  type WildBandDrawn,
  type WildTold,
} from "../view/index.ts";
import { InstancedBatch, beastMeshes, boxMesh, cylinderMesh, keptMesh } from "./batch.ts";
import { nearFadeMaterial } from "./nearfade.ts";
import { flatMaterial, type Rgb, type Stage } from "./stage.ts";

const M = 0.1; // units per metre, as the village's
const FLOATS = 8;

/** A beast looked at: its lineage (ref and name), what it is doing, whether it is of the flocks, and which it is. */
export type PickedBeast = {
  ref: string;
  name: string;
  doing: string;
  flock: boolean;
  index: number;
  /** Who it is among the beasts laid out (view/fauna.ts BeastNow.id; -1: a flier or a swimmer). */
  id: number;
};

/** The marks under the wild's beasts in a town entered: what hunts, what is hunted. */
export const WILD_MARKS: { readonly hunter: Rgb; readonly prey: Rgb } = {
  hunter: [0.86, 0.2, 0.14],
  prey: [0.3, 0.74, 0.38],
};

/** Instances gathered for one batch this frame: [x, y, z, sx, sy, sz, yaw, pitch] each. */
type Gathered = { batch: InstancedBatch; data: Float32Array; count: number };

export class FaunaLayer {
  private readonly stage: Stage;
  readonly root = new pc.Entity("fauna");
  private fauna: Fauna | null = null;
  private batches: InstancedBatch[] = [];
  /** Per lineage, its gathered instances of each tone and shape (tone × SHAPES + shape; none where it has no such part). */
  private tones: (Gathered | undefined)[][] = [];
  /** A flier's pose (wings beating) and a swimmer's (tail sweeping), reused. */
  private readonly flying: Pose = { gait: 1, phase: 0, head: 0.2, crouch: 0 };
  private readonly swimming: Pose = { gait: 1, phase: 0, head: 0, crouch: 0 };
  /** Dust kicked up behind whatever runs (where small motions are drawn). */
  private dust: Gathered | null = null;
  /**
   * The wild's day (a town entered: its town; null: the screen's own clock, as ever): its hunters' bands go out by the
   * world's clock (view/wildday.ts), and each beast of the wild wears a mark on the ground, what hunts in one colour
   * and what is hunted in another, to be told apart at a glance.
   */
  wildTown: string | null = null;
  private marks: { hunter: Gathered; prey: Gathered } | null = null;
  private readonly disc: pc.Mesh;
  /** The world's moment the beasts were last laid out at. */
  private at: number | undefined = undefined;
  private readonly beasts: BeastNow[] = [];
  private readonly parts: BeastPart[] = [];
  private readonly birdsNow: BirdNow[] = [];
  private readonly fishNow: FishNow[] = [];
  private readonly box: pc.Mesh;
  /** The camera's view as it stands this frame, and a creature's bounds tried against it. */
  private readonly frustum = new pc.Frustum();
  private readonly view = new pc.Mat4();
  private readonly viewProjection = new pc.Mat4();
  private readonly sphere = new pc.BoundingSphere();
  /** Beasts, birds and fish about the village at the last update (drawn where in sight); the beasts alone. */
  private shown = 0;
  private beastCount = 0;
  private birdCount = 0;
  private fishCount = 0;

  /** The beast lit as looked at (Phase 10 M93b): a ring on the ground that goes with it. */
  private readonly ring: pc.Entity;
  private lit: number | null = null;
  /** The beast lit by who it is (a town entered: its card is open), wherever it stands among those laid out. */
  private litId: number | null = null;
  /**
   * A beast the god's hand is in (Phase 61): lit by its id wherever it goes, and the beasts of its
   * small world drawn where the host has them (view/wild.ts heldBeastsOver), over the layout's.
   */
  private heldId: number | null = null;
  over: ((out: BeastNow[], n: number) => void) | null = null;
  /** The eye in the layer's own units, and how many beasts stood between it and the one held (not drawn). */
  private readonly inverse = new pc.Mat4();
  private readonly eyeAt = new pc.Vec3();
  private hidden = 0;

  constructor(stage: Stage, parent: pc.Entity) {
    this.stage = stage;
    this.box = keptMesh(boxMesh(stage));
    this.disc = keptMesh(cylinderMesh(stage, 0.5, 0.012, 20));
    this.ring = new pc.Entity("beast-ring");
    this.ring.addComponent("render", {
      meshInstances: [
        new pc.MeshInstance(
          cylinderMesh(stage, 0.5, 0.012, 24),
          flatMaterial([1, 0.92, 0.35], 0.8),
        ),
      ],
    });
    this.ring.enabled = false;
    parent.addChild(this.root);
    // (Under the layer's own root: the village's rebuilds clear what else stands on its ground.)
    this.root.addChild(this.ring);
  }

  /** Its beasts, birds and fish near the eye of a possession faded (`drawn(x, z)`, metres: render/nearfade.ts; null: whole). */
  fadeNear(drawn: ((x: number, z: number) => number) | null): void {
    const by = drawn ?? this.heldSight;
    for (const b of this.batches) b.fadeBy(by, M);
  }

  /** Light a beast (its place in the herds as laid out), or none. */
  mark(index: number | null): void {
    this.lit = index;
    this.litId = null;
    this.ring.enabled = false;
  }

  /** Light the beast the god's hand is in, by its id, wherever it goes (null: none). */
  hold(id: number | null): void {
    if (id !== this.heldId) this.ringShown = true;
    this.heldId = id;
    this.ring.enabled = false;
  }

  /** Whether the beast held wears its ring (one let go: the village's mark is on it, render/letgomark.ts). */
  ringShown = true;

  /** Where a beast stands as last laid out, by its id (metres; null: none such). */
  beastAt(id: number): { x: number; z: number } | null {
    const b = this.beasts.slice(0, this.beastCount).find((x) => x.id === id);
    return b ? { x: b.x, z: b.z } : null;
  }

  /** The beasts as last laid out, for a taking (view/wild.ts beastTakeOf; null: none laid). */
  laidNow(): { fauna: Fauna; beasts: readonly BeastNow[]; n: number } | null {
    return this.fauna ? { fauna: this.fauna, beasts: this.beasts, n: this.beastCount } : null;
  }

  /** Light the first beast of a lineage about the village, if any stands there. */
  markLineage(ref: string): boolean {
    const fauna = this.fauna;
    if (!fauna) return false;
    const species = fauna.species.findIndex((s) => s.ref === ref),
      i = this.beasts.slice(0, this.beastCount).findIndex((b) => b.species === species);
    this.mark(i >= 0 ? i : null);
    return i >= 0;
  }

  private gathered(color: Rgb, capacity: number, mesh: pc.Mesh = this.box): Gathered {
    const batch = new InstancedBatch(
      this.stage,
      mesh,
      color,
      Math.max(1, capacity),
      this.root,
      nearFadeMaterial(color),
    );
    this.batches.push(batch);
    return { batch, data: new Float32Array(Math.max(1, capacity) * FLOATS), count: 0 };
  }

  /** Lay out what lives about a village: at most `cap` beasts, built at `detail`, with birds and fish if `ambient`. */
  build(plan: VillagePlan, cap: number, detail: number, ambient: boolean): void {
    for (const b of this.batches) b.destroy();
    this.batches = [];
    const fauna = (this.fauna = faunaOf(plan, cap, detail, ambient));
    // How many beasts of each lineage are ever drawn at once: its herds and its hunters.
    const counts = fauna.species.map(() => 0);
    for (const h of fauna.herds) counts[h.species]! += h.members.length;
    for (const p of fauna.packs) counts[p.species]! += p.members;
    if (fauna.prowler) counts[fauna.prowler.species]! += 1;
    if (fauna.road.species >= 0) counts[fauna.road.species]! += fauna.road.count;
    for (const b of fauna.birds) counts[b.species]!++;
    for (const f of fauna.fish) counts[f.species]!++;
    // (Each lineage's boxes in its three tones, as ever; an alien beast's other shapes in batches of their own.)
    const meshes = beastMeshes(this.stage, this.box);
    this.tones = fauna.species.map((sp, i) => {
      const out: (Gathered | undefined)[] = [],
        shapes = shapesOf(sp.body);
      [sp.coat.coat, sp.coat.dark, sp.coat.horn].forEach((color, tone) => {
        for (const shape of shapes) {
          const most = usesOf(sp.body, tone, shape);
          if (shape === 0 || most > 0)
            out[tone * SHAPES + shape] = this.gathered(color, counts[i]! * most, meshes[shape]);
        }
      });
      return out;
    });
    this.dust = ambient
      ? this.gathered([0.76, 0.68, 0.52], counts.reduce((a, b) => a + b, 0) * 3)
      : null;
    // (A mark each, and one more for what each band may bring down.)
    const most = fauna.herds.reduce((a, h) => a + h.members.length, 0) + fauna.packs.length * 4 + 4;
    this.marks = {
      hunter: this.gathered(WILD_MARKS.hunter, most, this.disc),
      prey: this.gathered(WILD_MARKS.prey, most, this.disc),
    };
  }

  /**
   * One creature, drawn from its body: its parts posed, turned to `yaw`, tipped `tilt` about
   * its middle (a leaping swimmer), at (x, y, z) metres.
   */
  private draw(
    species: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    tilt: number,
    pose: Pose,
    size = 1,
  ): void {
    const sp = this.fauna!.species[species]!,
      count = posed(sp.body, pose, this.parts),
      c = Math.cos(yaw),
      sn = Math.sin(yaw),
      ct = Math.cos(tilt),
      st = Math.sin(tilt),
      mid = sp.body.height * sp.body.k,
      tones = this.tones[species]!;
    for (let k = 0; k < count; k++) {
      const p = this.parts[k]!,
        g = tones[p.tone * SHAPES + p.shape];
      if (!g || g.count >= g.batch.capacity) continue;
      // (Tipped about its middle first, then turned to its way.)
      const py = tilt ? mid + (p.y - mid) * ct - p.z * st : p.y,
        pz = tilt ? (p.y - mid) * st + p.z * ct : p.z,
        o = g.count++ * FLOATS,
        d = g.data;
      d[o] = x * M + (p.x * c + pz * sn) * size;
      d[o + 1] = y * M + py * size;
      d[o + 2] = z * M + (pz * c - p.x * sn) * size;
      d[o + 3] = p.sx * size;
      d[o + 4] = p.sy * size;
      d[o + 5] = p.sz * size;
      d[o + 6] = yaw + p.yaw;
      d[o + 7] = p.pitch + tilt;
    }
  }

  /**
   * Whether a creature of `species` at (x, y, z) metres may be seen: within the camera's view,
   * or near enough its edge for its shadow to fall into it (the sun low, a shadow long).
   */
  private inSight(species: number, x: number, y: number, z: number): boolean {
    const b = this.fauna!.species[species]!.body,
      reach = (b.length + b.height + b.neck + b.head + b.tail) * b.k,
      sphere = this.sphere;
    sphere.center.set(x * M, y * M + b.height * b.k * 0.5, z * M);
    sphere.radius = reach * 3 + 0.3;
    return this.frustum.containsSphere(sphere) > 0;
  }

  /**
   * The eye's sight about the beast held (metres: view/possess.ts nearSight, by its height as the eye stands off by it, its
   * legs and body: app/held.ts), looking down on it from high over its herd's backs, so what stands nearer the eye along the
   * ground than the beast fades (nearSight `flat`; 2026-11-23: a tapir of the herd 4 m off the eye along the ground, the held
   * one 12, stood whole over a third of the screen).
   */
  private sightOf(me: BeastNow): (m: { x: number; z: number }) => number {
    const mb = this.fauna!.species[me.species]!.body,
      eye = this.inverse
        .copy(this.root.getWorldTransform())
        .invert()
        .transformPoint(this.stage.camera.getPosition(), this.eyeAt);
    return nearSight(
      {
        x: eye.x / M,
        y: eye.y / M,
        z: eye.z / M,
        tall: Math.max(0.3, ((mb.leg + mb.height) * mb.k) / M),
      },
      { x: me.x, z: me.z },
      true,
    );
  }
  private heldSight: ((x: number, z: number) => number) | null = null;

  /** How many beasts stood near the eye or between it and the one held this frame, faded past half (the look tools). */
  get cleared(): number {
    return this.hidden;
  }

  /** Put every creature where it is at screen time `s` (seconds). */
  /**
   * The ground drawn under a point (metres up; a town's: its pasture, its streets, a hand over the land), each beast on the
   * ground set on it; absent: the plain ground's level.
   */
  groundAt: ((x: number, z: number) => number) | null = null;

  update(s: number, t?: number): void {
    const fauna = this.fauna;
    if (!fauna || !this.root.enabled) return;
    for (const tones of this.tones) for (const g of tones) if (g) g.count = 0;
    // (The view as the camera stands now, not as it stood for the last frame drawn.)
    const cam = this.stage.camera;
    this.view.copy(cam.getWorldTransform()).invert();
    this.viewProjection.mul2(cam.camera!.projectionMatrix, this.view);
    this.frustum.setFromMat4(this.viewProjection);
    const n = beastsAt(fauna, s, this.beasts, t, this.wildTown);
    this.at = t;
    this.over?.(this.beasts, n);
    const marks = this.marks;
    if (marks) marks.hunter.count = marks.prey.count = 0;
    // (The beast the hand is in seen: those of its herd between the eye and it not drawn — Phase 61.)
    // (Those near the eye or between it and the beast held faded by degrees, as a town's people are about one possessed:
    // view/possess.ts nearSight, by his height; written over the batches as they are laid, fadeNear.)
    const held =
        this.heldId === null ? -1 : this.beasts.slice(0, n).findIndex((b) => b.id === this.heldId),
      sight = held >= 0 ? this.sightOf(this.beasts[held]!) : null;
    if (sight) {
      // (Its own parts, about it as far as it is long, whole: only others fade.)
      const me = this.beasts[held]!,
        mb = fauna.species[me.species]!.body,
        own = Math.max(0.3, (mb.length * mb.k) / M) * 0.6;
      this.heldSight = (x, z) => {
        const d = Math.hypot(x - me.x, z - me.z);
        return Math.max(sight({ x, z }), 1 - Math.max(0, Math.min(1, (d - own) / (0.3 * own))));
      };
    } else this.heldSight = null;
    this.hidden = 0;
    for (let i = 0; i < n; i++) {
      const b = this.beasts[i]!;
      // (Out of sight, not posed: most of a village's beasts are, looking into it.)
      if (!this.inSight(b.species, b.x, 0, b.z)) continue;
      if (sight && i !== held && sight(b) < 0.5) this.hidden++;
      if (marks && this.wildTown && !b.dead) {
        const sp = fauna.species[b.species]!,
          role = wildRoleOf(sp, b),
          g = role === "hunter" ? marks.hunter : role === "prey" ? marks.prey : null,
          d = Math.max(0.16, sp.body.length * sp.body.k * 1.25);
        if (g)
          put(g, b.x * M, (this.groundAt?.(b.x, b.z) ?? 0) * M + 0.03, b.z * M, d, 1, d, 0, 0);
      }
      this.draw(
        b.species,
        b.x,
        this.groundAt?.(b.x, b.z) ?? 0,
        b.z,
        b.yaw,
        b.dead ? 0.35 : 0,
        b.pose,
        b.size,
      );
    }
    // The fliers, on their wings; the swimmers, leaping.
    const birds = birdsAt(fauna, s, this.birdsNow);
    for (let i = 0; i < birds; i++) {
      const b = this.birdsNow[i]!,
        sp = fauna.species[b.species]!;
      if (!this.inSight(b.species, b.x, b.y, b.z)) continue;
      this.flying.phase = s * strideOf(sp.body) + i * 0.7;
      // (Gliding, its wings held out still.)
      this.flying.gait = b.glide ? 0 : 1;
      this.draw(b.species, b.x, b.y, b.z, b.yaw, 0, this.flying);
    }
    const leaping = fishAt(fauna, s, this.fishNow);
    for (let i = 0; i < leaping; i++) {
      const f = this.fishNow[i]!;
      if (!this.inSight(f.species, f.x, f.y, f.z)) continue;
      this.swimming.phase = s * 6 + i;
      this.draw(f.species, f.x, 0.02 + f.y, f.z, f.yaw, f.pitch - Math.PI / 2, this.swimming);
    }
    for (const tones of this.tones) for (const g of tones) if (g) flush(g);
    if (marks) {
      flush(marks.hunter);
      flush(marks.prey);
    }
    // The lit beast's ring, under it and as wide as it is long.
    const at =
        this.heldId !== null
          ? this.beasts.slice(0, n).findIndex((b) => b.id === this.heldId)
          : this.litId !== null
            ? this.beasts.slice(0, n).findIndex((b) => b.id === this.litId)
            : (this.lit ?? -1),
      lit = at < 0 ? undefined : this.beasts[at];
    this.ring.enabled = !!lit && at < n && (this.heldId === null || this.ringShown);
    if (lit && this.ring.enabled) {
      const b = fauna.species[lit.species]!.body,
        r = Math.max(0.12, b.length * b.k * 0.8);
      this.ring.setLocalPosition(
        lit.x * M,
        0.035 + (this.groundAt?.(lit.x, lit.z) ?? 0) * M,
        lit.z * M,
      );
      this.ring.setLocalScale(r * 2, 1, r * 2);
    }
    this.shown = n + birds + leaping;
    this.beastCount = n;
    this.birdCount = birds;
    this.fishCount = leaping;
    // Dust behind the runners: small puffs that drift back, rise and shrink as they age
    // (from every other runner of a herd: a cloud, not a wall).
    if (this.dust) {
      const g = this.dust;
      g.count = 0;
      for (let i = 0; i < n; i++) {
        const b = this.beasts[i]!;
        if (b.pose.gait !== 2 || i % 2) continue;
        const k = fauna.species[b.species]!.body.k,
          fx = Math.sin(b.yaw),
          fz = Math.cos(b.yaw);
        for (let j = 0; j < 2; j++) {
          const age = (s * 2.2 + j / 2 + i * 0.37) % 1,
            back = (0.5 + age * 2) * k * 2,
            side = (((i * 7 + j * 13) % 5) - 2) * 0.1 * k * 2,
            size = (0.3 * (1 - age) + 0.08) * k * 2;
          put(
            g,
            b.x * M - fx * back + fz * side,
            0.03 + age * 0.3 * k * 2,
            b.z * M - fz * back - fx * side,
            size,
            size * 0.7,
            size,
            b.yaw + j,
            0,
          );
        }
      }
      flush(g);
    }
  }

  /** Every beast in front of the eye: its name, its page, where on the screen and what it is doing (the look tools). */
  onScreen(): { name: string; ref: string; x: number; y: number; doing: string }[] {
    const fauna = this.fauna;
    if (!fauna || !this.root.enabled) return [];
    const cam = this.stage.camera.camera!,
      at = new pc.Vec3(),
      p = new pc.Vec3();
    return this.beasts.slice(0, this.beastCount).flatMap((b) => {
      const sp = fauna.species[b.species];
      if (!sp) return [];
      p.set(b.x * M, sp.body.leg * sp.body.k, b.z * M);
      const s = cam.worldToScreen(p, at);
      return s.z > 0
        ? [{ name: sp.name, ref: sp.ref, x: s.x, y: s.y, doing: doingOf(sp, b.pose, b.task) }]
        : [];
    });
  }

  /** The beast nearest a screen point, within a finger's reach: its lineage, and what it is doing. */
  pick(x: number, y: number, reach = 30): PickedBeast | null {
    const fauna = this.fauna;
    if (!fauna || !this.root.enabled) return null;
    const cam = this.stage.camera.camera!,
      at = new pc.Vec3(),
      p = new pc.Vec3();
    let best: PickedBeast | null = null,
      bestD = reach * reach;
    for (const b of this.beasts) {
      const sp = fauna.species[b.species];
      if (!sp) continue;
      p.set(b.x * M, sp.body.leg * sp.body.k, b.z * M);
      const s = cam.worldToScreen(p, at),
        d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (s.z > 0 && d < bestD) {
        bestD = d;
        best = {
          ref: sp.ref,
          name: sp.name,
          doing: doingOf(sp, b.pose, b.task),
          flock: sp.flock,
          index: this.beasts.indexOf(b),
          id: b.id,
        };
      }
    }
    // The fliers and the swimmers too (Phase 10 M93): a bird on its wings, a fish leaping.
    const others = (
      list: readonly { species: number; x: number; y: number; z: number }[],
      count: number,
      doing: string,
    ) => {
      for (let i = 0; i < count; i++) {
        const b = list[i]!,
          sp = fauna.species[b.species];
        if (!sp) continue;
        p.set(b.x * M, b.y * M, b.z * M);
        const s = cam.worldToScreen(p, at),
          d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
        if (s.z > 0 && d < bestD) {
          bestD = d;
          best = { ref: sp.ref, name: sp.name, doing, flock: false, index: -1, id: -1 };
        }
      }
    };
    others(this.birdsNow, this.birdCount, "flying");
    others(this.fishNow, this.fishCount, "leaping from the water");
    return best;
  }

  /**
   * Every creature as it was last drawn — on the ground, in the air, leaping from the water:
   * lineage, niche, where (metres) and what it is doing (for the look tools).
   */
  now(): { name: string; niche: string; x: number; y: number; z: number; doing: string }[] {
    const fauna = this.fauna;
    if (!fauna) return [];
    const one = (species: number, x: number, y: number, z: number, pose: Pose, task: 0 | 1 | 2) => {
      const sp = fauna.species[species]!;
      return { name: sp.name, niche: sp.niche, x, y, z, doing: doingOf(sp, pose, task) };
    };
    return [
      ...this.beasts
        .slice(0, this.beastCount)
        .map((b) => one(b.species, b.x, 0, b.z, b.pose, b.task)),
      ...this.birdsNow
        .slice(0, this.birdCount)
        .map((b) => one(b.species, b.x, b.y, b.z, this.flying, 0)),
      ...this.fishNow
        .slice(0, this.fishCount)
        .map((f) => one(f.species, f.x, f.y, f.z, this.swimming, 0)),
    ];
  }

  /**
   * One of the beasts as last laid out, said by the wild's day (a town entered): what it is at and why, how it stands in
   * the web of eating, where it is (metres) and its lineage. By its id; null: none such now, or no town is entered.
   */
  wildTold(
    id: number,
  ): (WildTold & { ref: string; name: string; x: number; z: number; index: number }) | null {
    const fauna = this.fauna,
      town = this.wildTown,
      index = this.beasts.slice(0, this.beastCount).findIndex((b) => b.id === id),
      b = this.beasts[index];
    if (!fauna || !town || !b || this.at === undefined) return null;
    const said = wildSaidOf(fauna, b, this.at, town),
      sp = fauna.species[b.species]!;
    return said ? { ...said, ref: sp.ref, name: sp.name, x: b.x, z: b.z, index } : null;
  }

  /** The hunting bands drawn whose days go by the wild's day, each with where its first stands now (metres; null: gone with the season). */
  wildBands(): (WildBandDrawn & { at: { x: number; z: number } | null })[] {
    const fauna = this.fauna;
    if (!fauna) return [];
    return wildBandsOf(fauna).map((b) => ({
      ...b,
      at: this.beastAt(900000 + b.pack * 100),
    }));
  }

  /**
   * The beasts of a lineage as last laid out (not those brought down), nearest the town's middle first: who each is and
   * where (metres). With `band`, of that hunting band alone.
   */
  wildOf(ref: string, band?: number): { id: number; x: number; z: number }[] {
    const fauna = this.fauna;
    if (!fauna) return [];
    return this.beasts
      .slice(0, this.beastCount)
      .filter(
        (b) =>
          !b.dead &&
          !b.task &&
          !fauna.species[b.species]?.flock &&
          fauna.species[b.species]?.ref === ref &&
          (band === undefined || (b.id >= 900000 && Math.floor((b.id - 900000) / 100) === band)),
      )
      .map((b) => ({ id: b.id, x: b.x, z: b.z }))
      .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  }

  /** Where a beast as last laid out is on the screen, by its id (null: none such, or behind the eye). */
  screenOf(id: number): { x: number; y: number } | null {
    const fauna = this.fauna,
      b = this.beasts.slice(0, this.beastCount).find((x) => x.id === id),
      sp = b && fauna ? fauna.species[b.species] : undefined;
    if (!b || !sp) return null;
    const s = this.stage.camera.camera!.worldToScreen(
      new pc.Vec3(b.x * M, sp.body.leg * sp.body.k, b.z * M),
      new pc.Vec3(),
    );
    return s.z > 0 ? { x: s.x, y: s.y } : null;
  }

  /** Light a beast by its id (null, or none such: none lit). */
  markId(id: number | null): void {
    this.mark(null);
    this.litId = id;
  }

  /** The town's flock as last laid out (Phase 46 M208, the look tools): each of it, how big, lying or not. */
  flockNow(): { x: number; z: number; size: number; lying: boolean }[] {
    const fauna = this.fauna;
    if (!fauna) return [];
    return this.beasts
      .slice(0, this.beastCount)
      .filter((b) => fauna.species[b.species]?.flock && b.task === 0)
      .map((b) => ({ x: b.x, z: b.z, size: b.size, lying: b.pose.crouch > 0.5 }));
  }

  /**
   * The game a town's hunters go after, as last laid out (Phase 47 M209, the look tools): how
   * many of its herd stand, how many lie brought down, where its middle is, whether it runs.
   */
  gameNow(): { alive: number; dead: number; x: number; z: number; running: boolean } | null {
    const fauna = this.fauna,
      g = fauna ? fauna.herds.findIndex((h) => !!h.game) : -1;
    if (!fauna || g < 0) return null;
    const mine = this.beasts.slice(0, this.beastCount).filter((b) => b.herd === g),
      alive = mine.filter((b) => !b.dead),
      n = Math.max(1, alive.length);
    return {
      alive: alive.length,
      dead: mine.length - alive.length,
      x: alive.reduce((a, b) => a + b.x, 0) / n,
      z: alive.reduce((a, b) => a + b.z, 0) / n,
      running: alive.some((b) => b.pose.gait === 2),
    };
  }

  /** The road's traffic as laid out (for the works that go with it). */
  get road(): Fauna["road"] | null {
    return this.fauna?.road ?? null;
  }

  /** The species of each lineage drawn (for the works that ride on them). */
  get species(): Fauna["species"] {
    return this.fauna?.species ?? [];
  }

  /** How many beasts, birds and fish are about the village now, each drawn where it may be seen (for the look tool and tests). */
  get drawn(): number {
    return this.shown;
  }

  destroy(): void {
    for (const b of this.batches) b.destroy();
    this.batches = [];
    this.fauna = null;
  }
}

function put(
  g: Gathered,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  yaw: number,
  pitch: number,
): void {
  if (g.count >= g.batch.capacity) return;
  const o = g.count++ * FLOATS,
    d = g.data;
  d[o] = x;
  d[o + 1] = y;
  d[o + 2] = z;
  d[o + 3] = sx;
  d[o + 4] = sy;
  d[o + 5] = sz;
  d[o + 6] = yaw;
  d[o + 7] = pitch;
}

function flush(g: Gathered): void {
  const d = g.data;
  g.batch.set(g.count, (i, out) => {
    const o = i * FLOATS;
    for (let k = 0; k < FLOATS; k++) out[k] = d[o + k]!;
  });
}
