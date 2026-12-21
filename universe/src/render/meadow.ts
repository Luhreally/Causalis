// An age's living world, drawn (Phase 27 M155): a stretch of its land — its ground and grass as
// the age has them, green or frosted or ash-dark, the grass standing as it has grown back or been
// eaten down; its woods in leaf or bare; its pool; the fallen where they lie — and its beasts, each
// lineage drawn from its own body in its coat as the village draws its beasts, posed afresh every
// frame from the meadow the view keeps: grazing heads down, walking, running, stalking low; fliers
// up when they go, swimmers in the pool; a ring about the one followed (not about one walked in, the
// eye behind it marking it: Phase 61).
import * as pc from "playcanvas";
import type { BeastPlan } from "../bridge/index.ts";
import {
  MEADOW_CELLS,
  SHAPES,
  beastPose,
  buildBody,
  cellMiddle,
  coatOf,
  meadowCellAt,
  meadowPrey,
  lifeTint,
  posed,
  seasonGround,
  seasonKey,
  seasonLeaf,
  seasonWater,
  shapesOf,
  usesOf,
  type BeastPart,
  type Built,
  type GroundSeason,
  type MeadowState,
} from "../view/index.ts";
import {
  InstancedBatch,
  ballMesh,
  beastMeshes,
  boxMesh,
  coneMesh,
  cylinderMesh,
  keptMesh,
} from "./batch.ts";
import { flatMaterial, type Rgb, type Stage } from "./stage.ts";

/** Units a metre of the meadow, as the village's. */
const M = 0.1;
const FLOATS = 8;
/** How high a flier is drawn above the ground as it goes (m; the eye behind one walked in rises with it). */
export const FLIER_UP = 5;
/** How high a beast is drawn above the ground (units): a flier as it goes, else none (its wings' beat aside). */
function drawnUp(s: MeadowState, b: MeadowState["beasts"][number]): number {
  return s.kinds[b.kind]!.flies && beastPose(s, b).gait > 0 ? FLIER_UP * M : 0;
}

/** A beast of the meadow and its lineage, as drawn. */
type Kind = MeadowState["kinds"][number];
type Beast = MeadowState["beasts"][number];
/** How grown a beast is drawn (the young smaller, grown as they age). */
const YOUNG_GROWN = 0.55;
const grownOf = (k: Kind, b: Beast) =>
  YOUNG_GROWN + (1 - YOUNG_GROWN) * Math.min(1, b.age / Math.max(1, k.grown));
/** How high a beast is drawn as it holds itself now (units): a flier up as it goes, its wings beating; a swimmer at the pool's top. */
const upOf = (k: Kind, b: Beast, gait: number) =>
  k.flies && gait > 0 ? FLIER_UP * M + 0.08 * Math.sin(b.phase * 6) : k.feed === "swim" ? 0.01 : 0;
/** How high a body's belly hangs (m, as the poser hangs it: a crawler low, a flier or a swimmer none). */
const bellyOf = (b: Built) =>
  b.plan.moves === "fly" || b.plan.moves === "swim" ? 0 : b.plan.legs >= 6 ? b.leg * 0.55 : b.leg;

/** A beast's place and body as drawn (units): where it stands, which way it faces, how high, how grown. */
export type Sighted = {
  readonly x: number;
  readonly z: number;
  readonly heading: number;
  readonly up: number;
  readonly body: Built;
  readonly grow: number;
};
/** Whether a beast as drawn (units, as `Sighted`) stands in the eye's sight of the one walked in. */
export type InSight = (
  x: number,
  z: number,
  heading: number,
  up: number,
  body: Built,
  grow: number,
) => boolean;

// (What is left of a line, 0 … 1, as each of a body's slabs narrows it: the scratch of `crosses`.)
let LO = 0,
  HI = 1;
/** The line's part within a slab of a body (its start `e`, its run `d` across it), narrowed from what was left. */
function slab(e: number, d: number, min: number, max: number): boolean {
  if (Math.abs(d) < 1e-12) return e >= min && e <= max;
  const t0 = (min - e) / d,
    t1 = (max - e) / d;
  LO = Math.max(LO, Math.min(t0, t1));
  HI = Math.min(HI, Math.max(t0, t1));
  return LO <= HI;
}

/**
 * Whether a beast hides the one walked in (Phase 61: it always seen, as a town's beasts are,
 * render/fauna.ts; all in units): its drawn bounds — nose to rump, flank to flank, from where it is
 * drawn to its back, and a third of the held one's height about — cross a line from the eye to the
 * held one's feet, middle, head end or rump; or hold the eye, or all but (it would look out from
 * inside a body).
 */
export function sightOf(
  eye: { readonly x: number; readonly y: number; readonly z: number },
  held: Sighted,
): InSight {
  const hb = held.body,
    hu = hb.k * held.grow,
    mid = held.up + (bellyOf(hb) + hb.height / 2) * hu,
    fx = Math.sin(held.heading),
    fz = Math.cos(held.heading),
    front = (hb.length * 0.5 + hb.neck * 0.7 + hb.head * 0.5) * hu,
    rump = hb.length * 0.45 * hu,
    margin = hb.height * hu * 0.3,
    // (Its feet, middle, head end and rump, from the eye.)
    ends = [
      [held.x, held.up + 0.005, held.z],
      [held.x, mid, held.z],
      [held.x + fx * front, mid, held.z + fz * front],
      [held.x - fx * rump, mid, held.z - fz * rump],
    ].map(([x, y, z]) => [x! - eye.x, y! - eye.y, z! - eye.z] as const);
  return (x, z, heading, up, body, grow) => {
    const u = body.k * grow,
      sh = Math.sin(heading),
      ch = Math.cos(heading),
      ahead = (body.length * 0.5 + body.neck * 0.7 + body.head) * u + margin,
      behind = (body.length * 0.5 + body.tail * 0.3) * u + margin,
      side = body.width * 0.5 * u + margin,
      low = up - margin,
      high = up + (bellyOf(body) + body.height + body.head * 0.5) * u + margin,
      pad = (high - low) * 0.25,
      // (The eye in the beast's own frame: along it, across it.)
      ax = eye.x - x,
      az = eye.z - z,
      ea = ax * sh + az * ch,
      ec = ax * ch - az * sh;
    if (
      ea > -behind - pad &&
      ea < ahead + pad &&
      Math.abs(ec) < side + pad &&
      eye.y > low - pad &&
      eye.y < high + pad
    )
      return true;
    for (const [dx, dy, dz] of ends) {
      LO = 0;
      HI = 1;
      if (
        slab(ea, dx * sh + dz * ch, -behind, ahead) &&
        slab(ec, dx * ch - dz * sh, -side, side) &&
        slab(eye.y, dy, low, high)
      )
        return true;
    }
    return false;
  };
}

/**
 * How tall a cell's grass is drawn (units), as long as it stands (0 … 1), under the tallest its meadow lets it stand (`cap`):
 * what lies on it lies on this.
 */
export function grassDrawn(g: number, cap = GRASS_MOST): number {
  return cap * (0.14 + 0.86 * g);
}
/** The tallest grass is drawn (units: some 58 cm), where no beast of its meadow is too small to be seen over it. */
const GRASS_MOST = 0.058;
/**
 * How much of the least beast's height, as it stands young, the grass may reach (2026-12-01, asked: "some of the creatures
 * mesh into the grass"): grass drawn as a solid sward 58 cm tall buried a crawler of grams, a slitherer and a hare's young
 * whole, their feet on the ground and nothing of them above it. The sward of a meadow of such small beasts is drawn shorter.
 */
const GRASS_OF_LEAST = 0.25;
/** The grass's height each meadow scene draws (by its root), for what is laid on its grass by others (render/band.ts). */
const CAPS = new WeakMap<pc.Entity, number>();
/** The tallest grass is drawn in the meadow under `root` (GRASS_MOST where none is drawn). */
export function grassCapOf(root: pc.Entity | null | undefined): number {
  return (root && CAPS.get(root)) ?? GRASS_MOST;
}
/** How often the grass and woods are drawn again (ms): they change slowly. */
const GROWTH_EVERY = 250;
/** A beast between the eye and the one walked in: how clear it is drawn as it clears (its opacity at each step), and over how long it clears (s). */
const GHOSTS = [0.7, 0.45, 0.25] as const;
/** How much of a beast's height under the grass is too much: it reads as sunk in it (the look tools' dolly). */
const GRASS_BURIED = 0.3;
const FADE = 0.25;

/** The marks' colours under the beasts about the one held: itself, its own kind, what it may take, what hunts it. */
const MARKS: Readonly<Record<"me" | "kin" | "prey" | "hunter", Rgb>> = {
  me: [1, 1, 1],
  kin: [0.45, 0.78, 1],
  prey: [1, 0.78, 0.25],
  hunter: [1, 0.25, 0.22],
};
/** How far from the one held (m) the beasts about it are marked. */
const MARK_NEAR = 40;

/** The pool's water. */
const POOL: Rgb = [0.22, 0.46, 0.66];

/** An age's look: its bare ground, its grass from eaten down to lush, its leaves, its water. */
type Look = { dirt: Rgb; grass: readonly [Rgb, Rgb, Rgb, Rgb]; leaf: Rgb; bark: Rgb };
const LOOKS: Readonly<Record<string, Look>> = {
  quiet: {
    dirt: [0.45, 0.36, 0.24],
    grass: [
      [0.5, 0.42, 0.28],
      [0.56, 0.6, 0.3],
      [0.42, 0.62, 0.26],
      [0.3, 0.56, 0.2],
    ],
    leaf: [0.24, 0.48, 0.2],
    bark: [0.36, 0.26, 0.16],
  },
  hothouse: {
    dirt: [0.42, 0.3, 0.18],
    grass: [
      [0.5, 0.38, 0.22],
      [0.45, 0.6, 0.25],
      [0.3, 0.58, 0.18],
      [0.18, 0.5, 0.14],
    ],
    leaf: [0.14, 0.42, 0.14],
    bark: [0.3, 0.2, 0.12],
  },
  icehouse: {
    dirt: [0.82, 0.84, 0.88],
    grass: [
      [0.86, 0.88, 0.92],
      [0.68, 0.72, 0.62],
      [0.56, 0.64, 0.48],
      [0.46, 0.58, 0.4],
    ],
    leaf: [0.32, 0.46, 0.36],
    bark: [0.34, 0.28, 0.22],
  },
  "great volcanism": {
    dirt: [0.24, 0.21, 0.2],
    grass: [
      [0.3, 0.26, 0.22],
      [0.45, 0.46, 0.26],
      [0.42, 0.5, 0.24],
      [0.36, 0.5, 0.22],
    ],
    leaf: [0.3, 0.4, 0.18],
    bark: [0.2, 0.16, 0.14],
  },
  // A desert's ground, sand and sparse yellowed grass (a land of now, Phase 29 M160).
  dry: {
    dirt: [0.78, 0.66, 0.46],
    grass: [
      [0.76, 0.64, 0.44],
      [0.72, 0.64, 0.4],
      [0.66, 0.62, 0.34],
      [0.56, 0.56, 0.28],
    ],
    leaf: [0.42, 0.46, 0.24],
    bark: [0.44, 0.34, 0.22],
  },
  // Street and square, on ground built over (Phase 66).
  paved: {
    dirt: [0.44, 0.45, 0.48],
    grass: [
      [0.44, 0.45, 0.48],
      [0.4, 0.41, 0.44],
      [0.38, 0.39, 0.42],
      [0.36, 0.37, 0.4],
    ],
    leaf: [0.3, 0.4, 0.3],
    bark: [0.28, 0.28, 0.3],
  },
  impact: {
    dirt: [0.34, 0.31, 0.28],
    grass: [
      [0.38, 0.34, 0.28],
      [0.5, 0.48, 0.32],
      [0.48, 0.52, 0.3],
      [0.42, 0.5, 0.26],
    ],
    leaf: [0.34, 0.4, 0.24],
    bark: [0.26, 0.22, 0.18],
  },
};

/** An age's ground and its lushest grass (the rise a battle is fought up, Phase 37 M185). */
export function groundOfLook(kind: string): { dirt: Rgb; grass: Rgb } {
  const look = LOOKS[kind] ?? LOOKS.quiet!;
  return { dirt: look.dirt, grass: look.grass[3] };
}

/** A lineage of the meadow as drawn: its body, its three tones' batches and their instances. */
type Tone = { batch: InstancedBatch; data: Float32Array; n: number };
type Drawn = {
  readonly body: Built;
  readonly tones: Tone[];
  /**
   * The same tones see-through, at each of GHOSTS's clearness (made the first time one of the lineage is): a beast between
   * the eye and the one walked in, drawn through, never gone.
   */
  ghosts: Tone[][] | null;
  /** Its colours, for its see-through tones. */
  readonly colors: readonly Rgb[];
  /** Each tone and shape's place among its batches (tone × SHAPES + shape; -1: none). */
  readonly at: Int8Array;
};

export class MeadowScene {
  readonly root = new pc.Entity("meadow");
  private readonly stage: Stage;
  private readonly box: pc.Mesh;
  private readonly cyl: pc.Mesh;
  private readonly ground: pc.Entity;
  private readonly pond: pc.Entity;
  private readonly turf: pc.Mesh;
  private readonly tufts: InstancedBatch;
  private readonly shadows: InstancedBatch;
  private grassColors: readonly Rgb[] = LOOKS.quiet!.grass;
  private readonly verts: Float32Array;
  private readonly colors: Uint8Array;
  private readonly divisions: number;
  private readonly trunks: InstancedBatch;
  private readonly crowns: InstancedBatch;
  private readonly fallen: InstancedBatch;
  private readonly ring: pc.Entity;
  /**
   * Under each beast about the one held, a flat mark at the grass's top by what it is to it (2026-12-01, asked: "your
   * body, kin, prey and hunters must each read at a glance"): its own kind, what it may take, what hunts it. Seen only
   * while one is held (the body's stage), so the god's meadow is as it was.
   */
  private readonly marks: Record<"me" | "kin" | "prey" | "hunter", InstancedBatch>;
  /** Whether a kind hunts the one held, as the mode that holds it reckons it (the meadow's prey rule where none says). */
  huntsHeld:
    ((hunter: MeadowState["kinds"][number], held: MeadowState["kinds"][number]) => boolean) | null =
    null;
  /** Each lineage drawn, by its ref (those let go from the meadow let go here). */
  private drawn = new Map<string, Drawn>();
  private readonly parts: BeastPart[] = [];
  private look = "";
  /** The season on the ground (a land of now: Phase 30 M164), and its key as last dressed. */
  private seasonNow: GroundSeason | null = null;
  private seasonSeen = "";
  private grownAt = 0;
  private detail = 2;
  /** The eye in the meadow's own units, and how many beasts hid the one walked in this frame (not drawn). */
  private readonly inverse = new pc.Mat4();
  private readonly eyeAt = new pc.Vec3();
  private hidden = 0;
  /**
   * How see-through each beast is drawn (0: solid … 1: as clear as it goes), eased toward where it stands: one comes
   * between the eye and the one walked in, it clears over a quarter second, and comes back as smoothly (asked 2026-11-29:
   * "when i get close to creature they like disappear then reappear"; the owner's rule: smooth, nothing pops).
   */
  private readonly clear = new Map<number, number>();
  private clearAt = 0;
  /** The tallest grass is drawn now (units), eased toward what the least beast of the meadow lets it be. */
  private grassCap = GRASS_MOST;
  private grassFresh = true;
  /**
   * The tallest the grass may be drawn for the beasts of this meadow: GRASS_OF_LEAST of the least one's height as a young
   * one stands (its back over its feet; a flier on the ground counts, a swimmer in the pool does not).
   */
  private grassWant(s: MeadowState): number {
    let least = Infinity;
    for (const k of s.kinds) {
      const d = this.drawn.get(k.ref);
      if (!d || k.feed === "swim") continue;
      least = Math.min(least, (bellyOf(d.body) + d.body.height) * d.body.k * YOUNG_GROWN);
    }
    return least === Infinity ? GRASS_MOST : Math.min(GRASS_MOST, GRASS_OF_LEAST * least);
  }
  /** This frame: the beasts of the meadow, and those drawn (solid or seen through), for the look tools. */
  shown = { beasts: 0, drawn: 0, through: 0, inView: 0, gone: 0, buried: 0, buriedTall: 0, cap: 0 };
  /** (The look tools' reading of what the eye sees: a beast's middle in the world, and its offset from the eye.) */
  private readonly seenAt = new pc.Vec3();
  private readonly seenOff = new pc.Vec3();

  constructor(stage: Stage) {
    this.stage = stage;
    this.box = keptMesh(boxMesh(stage));
    this.cyl = keptMesh(cylinderMesh(stage, 0.5, 1, 10));
    const { cols, rows, size } = MEADOW_CELLS;
    this.ground = new pc.Entity("ground");
    this.ground.addComponent("render", {
      meshInstances: [new pc.MeshInstance(this.box, flatMaterial(LOOKS.quiet!.dirt))],
    });
    // (A little wider than the meadow: its edge seen as earth, not as nothing.)
    this.ground.setLocalScale(cols * size * M + 1.2, 0.1, rows * size * M + 1.2);
    this.ground.setLocalPosition(0, -0.05, 0);
    this.root.addChild(this.ground);
    // A shared grid interpolates grass density across cell boundaries. Only
    // height and colour change on the slower vegetation clock.
    const n = (this.divisions = stage.phone ? 2 : 3),
      stride = cols * n + 1,
      count = stride * (rows * n + 1);
    this.verts = new Float32Array(3 * count);
    this.colors = new Uint8Array(4 * count);
    const normals = new Float32Array(3 * count),
      indices: number[] = [];
    for (let j = 0; j < count; j++) {
      const x = j % stride,
        z = Math.floor(j / stride);
      this.verts[j * 3] = (x / n - cols / 2) * size * M;
      this.verts[j * 3 + 2] = (z / n - rows / 2) * size * M;
      normals[j * 3 + 1] = 1;
      if (x < stride - 1 && z < rows * n)
        indices.push(j, j + stride, j + 1, j + 1, j + stride, j + stride + 1);
    }
    this.turf = new pc.Mesh(stage.device);
    this.turf.setPositions(this.verts);
    this.turf.setNormals(normals);
    this.turf.setColors32(this.colors);
    this.turf.setIndices(indices);
    this.turf.update();
    const mat = flatMaterial([1, 1, 1]),
      turf = new pc.Entity("pasture");
    mat.diffuseVertexColor = true;
    mat.update();
    turf.addComponent("render", { meshInstances: [new pc.MeshInstance(this.turf, mat)] });
    this.root.addChild(turf);
    this.tufts = new InstancedBatch(
      stage,
      coneMesh(stage, 0.5, 1, 3),
      LOOKS.quiet!.grass[2],
      cols * rows * 3,
      this.root,
    );
    this.shadows = new InstancedBatch(
      stage,
      this.cyl,
      [0.07, 0.095, 0.065],
      144,
      this.root,
      flatMaterial([0.07, 0.095, 0.065], 0.32),
    );
    this.trunks = new InstancedBatch(stage, this.cyl, LOOKS.quiet!.bark, 64, this.root);
    this.crowns = new InstancedBatch(
      stage,
      ballMesh(stage, 0.5, 4),
      LOOKS.quiet!.leaf,
      192,
      this.root,
    );
    this.fallen = new InstancedBatch(stage, this.box, [0.5, 0.36, 0.3], 128, this.root);
    this.pond = new pc.Entity("pool");
    this.pond.addComponent("render", {
      meshInstances: [new pc.MeshInstance(this.cyl, flatMaterial(POOL, 0.85, 0.8, 0.3))],
    });
    this.root.addChild(this.pond);
    this.ring = new pc.Entity("followed");
    this.ring.addComponent("render", {
      meshInstances: [new pc.MeshInstance(this.cyl, flatMaterial([1, 0.86, 0.3], 0.8))],
    });
    this.root.addChild(this.ring);
    this.marks = {
      me: new InstancedBatch(stage, this.cyl, MARKS.me, 1, this.root),
      kin: new InstancedBatch(stage, this.cyl, MARKS.kin, 48, this.root),
      prey: new InstancedBatch(stage, this.cyl, MARKS.prey, 48, this.root),
      hunter: new InstancedBatch(stage, this.cyl, MARKS.hunter, 48, this.root),
    };
    stage.root.addChild(this.root);
    this.root.enabled = false;
  }

  get visible(): boolean {
    return this.root.enabled;
  }
  set visible(on: boolean) {
    this.root.enabled = on;
  }

  /** A lineage's see-through tones, made the first time one of it is seen through (as many as its solid ones). */
  private ghostsOf(d: Drawn): Tone[][] {
    if (d.ghosts) return d.ghosts;
    d.ghosts = GHOSTS.map((opacity) =>
      d.tones.map((t, i) => {
        // (Each solid tone's colour: its place among the tones is tone × shape, as at[] says.)
        const at = d.at.indexOf(i),
          color = d.colors[Math.floor(at / SHAPES)] ?? d.colors[0]!;
        return {
          batch: new InstancedBatch(
            this.stage,
            beastMeshes(this.stage, this.box)[at % SHAPES]!,
            color,
            t.batch.capacity,
            this.root,
            flatMaterial(color, opacity),
          ),
          data: new Float32Array(t.data.length),
          n: 0,
        };
      }),
    );
    return d.ghosts;
  }

  /** Built at `detail` (0 … 3). */
  setDetail(detail: number): void {
    this.detail = detail;
  }

  private campScale = false;
  /** Camps share the band's metres. Solo creature views keep their close-up scale. */
  reset(campScale = false): void {
    this.campScale = campScale;
    for (const d of this.drawn.values())
      for (const t of [...d.tones, ...(d.ghosts ?? []).flat()]) t.batch.destroy();
    this.clear.clear();
    this.drawn.clear();
    this.look = "";
    this.grownAt = 0;
    this.grassFresh = true;
  }

  /** The meadow as it stands, its beasts each where it is. */
  update(s: MeadowState, bodies: readonly (BeastPlan | null)[]): void {
    if (!this.root.enabled) return;
    this.dress(s);
    const now = performance.now();
    if (now - this.grownAt >= GROWTH_EVERY) {
      this.grownAt = now;
      this.grow(s);
    }
    // Each lineage come into the meadow drawn from its own body; those let go, let go.
    if (this.drawn.size !== s.kinds.length || s.kinds.some((k) => !this.drawn.has(k.ref))) {
      const refs = new Set(s.kinds.map((k) => k.ref));
      for (const [ref, d] of this.drawn)
        if (!refs.has(ref)) {
          for (const t of [...d.tones, ...(d.ghosts ?? []).flat()]) t.batch.destroy();
          this.drawn.delete(ref);
        }
    }
    for (const k of s.kinds) {
      if (this.drawn.has(k.ref)) continue;
      const plan = bodies[k.lineage],
        look = (plan as { look?: Parameters<typeof coatOf>[2] } | null)?.look,
        coat = k.feed==="swim" && !look
          ? {coat:(k.ref==="line:held"?[0.13,0.77,0.76]:k.ref==="line:hunter"?[0.69,0.25,0.19]:[0.22,0.49,0.74]) as Rgb,
             dark:[0.04,0.17,0.26] as Rgb,horn:[0.9,0.89,0.56] as Rgb,pattern:"stripes" as const}
          : coatOf(k.name, false, look),
        built = buildBody(
          (plan ?? { size: k.size }) as Parameters<typeof buildBody>[0],
          this.detail,
          coat.pattern,
          k.ref.length,
        ),
        body = this.campScale ? { ...built, k: M } : built,
        most = k.most + 4,
        meshes = beastMeshes(this.stage, this.box),
        at = new Int8Array(3 * SHAPES).fill(-1),
        tones: { batch: InstancedBatch; data: Float32Array; n: number }[] = [];
      // (Its boxes in its three tones, as ever; an alien beast's other shapes in batches of their own.)
      [coat.coat, coat.dark, coat.horn].forEach((c, tone) => {
        for (const shape of shapesOf(body)) {
          const each = usesOf(body, tone, shape);
          if (shape !== 0 && !each) continue;
          const cap = most * each;
          at[tone * SHAPES + shape] = tones.length;
          tones.push({
            batch: new InstancedBatch(this.stage, meshes[shape]!, c, cap, this.root),
            data: new Float32Array(cap * FLOATS),
            n: 0,
          });
        }
      });
      this.drawn.set(k.ref, {
        body,
        tones,
        at,
        ghosts: null,
        colors: [coat.coat, coat.dark, coat.horn],
      });
    }
    if (this.grassFresh && this.drawn.size) this.grow(s);
    for (const d of this.drawn.values()) {
      for (const t of d.tones) t.n = 0;
      for (const g of d.ghosts ?? []) for (const t of g) t.n = 0;
    }
    const dt = Math.min(0.1, Math.max(0, (now - (this.clearAt || now)) / 1000));
    this.clearAt = now;
    this.shown = {
      beasts: s.beasts.length,
      drawn: 0,
      through: 0,
      inView: 0,
      gone: 0,
      buried: 0,
      buriedTall: 0,
      cap: this.grassCap,
    };
    // (What the eye sees, for the look tools' dolly: a beast whose middle stands in the eye's sight, and of those any
    // with none of its parts drawn, or wholly nearer the eye than its near plane, so that nothing of it is seen.)
    const cam = this.stage.camera,
      lens = cam.camera,
      world = this.root.getWorldTransform(),
      scale = world.getScale().x,
      eyeW = cam.getPosition(),
      fwd = cam.forward,
      tanY = lens ? Math.tan((lens.fov * Math.PI) / 360) : 1,
      aspect = lens ? lens.aspectRatio || 1 : 1;
    let lit: { x: number; z: number; r: number } | null = null;
    // (The one walked in always seen: a beast between the eye and it, or about the eye, not drawn —
    // Phase 61.)
    const me = s.hand ? s.beasts.find((b) => b.id === s.hand!.id) : undefined,
      mine = me && this.drawn.get(s.kinds[me.kind]!.ref),
      sight =
        me && mine
          ? sightOf(
              this.inverse
                .copy(this.root.getWorldTransform())
                .invert()
                .transformPoint(this.stage.camera.getPosition(), this.eyeAt),
              {
                x: me.x * M,
                z: me.z * M,
                heading: me.heading,
                up: upOf(s.kinds[me.kind]!, me, beastPose(s, me).gait),
                body: mine.body,
                grow: grownOf(s.kinds[me.kind]!, me),
              },
            )
          : null;
    this.hidden = 0;
    for (const b of s.beasts) {
      const k = s.kinds[b.kind]!,
        d = this.drawn.get(k.ref);
      if (!d) continue;
      const pose = beastPose(s, b),
        grow = grownOf(k, b),
        up = upOf(k, b, pose.gait);
      // (Between the eye and the one walked in: cleared, eased toward it, as it is eased back once out of the way.)
      const block = !!sight && b !== me && sight(b.x * M, b.z * M, b.heading, up, d.body, grow),
        was = this.clear.get(b.id) ?? 0,
        clear = block ? Math.min(1, was + dt / FADE) : Math.max(0, was - dt / FADE);
      if (clear > 0) this.clear.set(b.id, clear);
      else this.clear.delete(b.id);
      if (block) this.hidden++;
      const level =
          clear <= 0 ? -1 : Math.min(GHOSTS.length - 1, Math.floor(clear * GHOSTS.length)),
        tones = level < 0 ? d.tones : this.ghostsOf(d)[level]!;
      this.shown.drawn++;
      if (level >= 0) this.shown.through++;
      const n = posed(d.body, pose, this.parts),
        c = Math.cos(b.heading),
        sn = Math.sin(b.heading);
      let placed = 0;
      for (let q = 0; q < n; q++) {
        const p = this.parts[q]!,
          t = tones[d.at[p.tone * SHAPES + p.shape]!];
        if (!t || t.n >= t.batch.capacity) continue;
        placed++;
        const o = t.n++ * FLOATS,
          a = t.data;
        a[o] = b.x * M + (p.x * c + p.z * sn) * grow;
        a[o + 1] = up + p.y * grow;
        a[o + 2] = b.z * M + (-p.x * sn + p.z * c) * grow;
        a[o + 3] = p.sx * grow;
        a[o + 4] = p.sy * grow;
        a[o + 5] = p.sz * grow;
        a[o + 6] = b.heading + p.yaw;
        a[o + 7] = p.pitch;
      }
      if (lens && b !== me) {
        const r = (d.body.length * 0.5 + d.body.head) * d.body.k * grow * scale;
        world.transformPoint(this.seenAt.set(b.x * M, up, b.z * M), this.seenAt);
        this.seenOff.sub2(this.seenAt, eyeW);
        const depth = this.seenOff.dot(fwd),
          along = this.seenOff.length();
        if (depth > -r) {
          const across = Math.sqrt(Math.max(0, along * along - depth * depth)),
            reach = Math.max(depth, 0) * tanY * Math.max(1, aspect) + r;
          if (across < reach) {
            this.shown.inView++;
            if (!placed || along + r < lens.nearClip) this.shown.gone++;
            // (Hidden in the grass: more than a quarter of its height under the sward of the cell it stands in.)
            const tall = (bellyOf(d.body) + d.body.height) * d.body.k * grow,
              inPool = !!s.pond && Math.hypot(b.x - s.pond.x, b.z - s.pond.z) < s.pond.r - 1,
              sward = inPool ? 0 : grassDrawn(s.grass[meadowCellAt(b.x, b.z)] ?? 0, this.grassCap);
            if (tall > 0 && (sward - up) / tall > GRASS_BURIED) this.shown.buried++;
            // (And as the sward stood before, all meadows' at its tallest: the look tools' measure of what was sunk then.)
            const was = inPool ? 0 : grassDrawn(s.grass[meadowCellAt(b.x, b.z)] ?? 0);
            if (tall > 0 && (was - up) / tall > GRASS_BURIED) this.shown.buriedTall++;
          }
        }
      }
      if (b.id === s.chosen && s.hand?.id !== b.id)
        lit = { x: b.x * M, z: b.z * M, r: (k.length * M) / 2 + 0.08 };
    }
    if (this.clear.size > s.beasts.length * 2)
      for (const id of [...this.clear.keys()])
        if (!s.beasts.some((b) => b.id === id)) this.clear.delete(id);
    for (const d of this.drawn.values())
      for (const t of [...d.tones, ...(d.ghosts ?? []).flat()]) {
        const a = t.data;
        t.batch.set(t.n, (i, out) => {
          const o = i * FLOATS;
          for (let j = 0; j < FLOATS; j++) out[j] = a[o + j]!;
        });
      }
    this.shadows.set(s.beasts.length, (i, out) => {
      const b = s.beasts[i]!,
        k = s.kinds[b.kind]!,
        length = k.length * M;
      out[0] = b.x * M;
      out[2] = b.z * M;
      out[1] = grassDrawn(s.grass[meadowCellAt(b.x, b.z)] ?? 0, this.grassCap) + 0.001;
      out[3] = length * 0.51;
      out[4] = 0.001;
      out[5] = length * 0.91;
      out[6] = b.heading;
    });
    this.markAll(s, me);
    this.ring.enabled = !!lit;
    if (lit) {
      this.ring.setLocalPosition(lit.x, 0.07, lit.z);
      this.ring.setLocalScale(lit.r * 2, 0.012, lit.r * 2);
    }
    // The fallen, as long as there is anything of them.
    const fallen = s.carcasses;
    this.fallen.set(Math.min(fallen.length, this.fallen.capacity), (i, out) => {
      // (Lying on its side, smaller than it stood, smaller yet as it is eaten.)
      const f = fallen[i]!,
        l = f.size * M * 0.55 * (0.35 + 0.65 * Math.min(1, f.meat));
      out[0] = f.x * M;
      out[1] = l * 0.12;
      out[2] = f.z * M;
      out[3] = l * 0.4;
      out[4] = l * 0.24;
      out[5] = l;
      out[6] = f.kind * 1.7 + f.x;
    });
  }

  /**
   * The season on the ground of a land of now (Phase 30 M164; null: an age's, none told): snow
   * lying on the ground and the grass, the leaves turned or fallen, the pool frozen over.
   */
  season(s: GroundSeason | null): void {
    const key = s ? seasonKey(s) : "";
    if (key === this.seasonSeen) return;
    this.seasonSeen = key;
    this.seasonNow = s;
  }

  /** The ground, grass, woods and pool in the age's colours (and the season's, where told). */
  private dress(s: MeadowState): void {
    const key = `${s.kindOfAge}|${s.lifeLook ?? ""}|${this.seasonSeen}`;
    if (key === this.look) return;
    this.look = key;
    const look = LOOKS[s.kindOfAge] ?? LOOKS.quiet!,
      sea = this.seasonNow,
      // (What grows in its life's own colours: Phase 57.)
      life = (c: Rgb) => lifeTint(c, s.lifeLook),
      ground = (c: Rgb) => (sea ? seasonGround(c, sea) : c),
      dirt = ground(look.dirt),
      water = sea ? seasonWater(POOL, sea) : POOL,
      paint = (e: pc.Entity, c: Rgb) => {
        const m = e.render!.meshInstances[0]!.material as pc.StandardMaterial;
        m.diffuse.set(c[0], c[1], c[2]);
        m.update();
      };
    paint(this.ground, dirt);
    paint(this.pond, water);
    this.grassColors = look.grass.map((c) => ground(life(c)));
    this.tufts.recolor(this.grassColors[2]!);
    this.trunks.recolor(look.bark);
    this.crowns.recolor(sea ? seasonLeaf(life(look.leaf), sea) : life(look.leaf));
    const p = s.pond;
    this.pond.enabled = !!p;
    if (p) {
      this.pond.setLocalPosition(p.x * M, 0.012, p.z * M);
      this.pond.setLocalScale(p.r * 2 * M, 0.03, p.r * 2 * M);
    }
  }

  /** The grass as it stands, cell by cell, in four bands from eaten down to lush; the woods in leaf or bare. */
  private grow(s: MeadowState): void {
    const want = this.grassWant(s);
    // (A new meadow's at once, once its beasts are drawn; after, eased, so that no sward jumps as a beast comes or goes.)
    this.grassCap = this.grassFresh ? want : this.grassCap + (want - this.grassCap) * 0.35;
    if (this.drawn.size) this.grassFresh = false;
    CAPS.set(this.root, this.grassCap);
    const { cols, rows, size } = MEADOW_CELLS,
      n = this.divisions,
      stride = cols * n + 1;
    for (let j = 0; j < this.colors.length / 4; j++) {
      const x = Math.max(0, Math.min(cols - 1, (j % stride) / n - 0.5)),
        z = Math.max(0, Math.min(rows - 1, Math.floor(j / stride) / n - 0.5)),
        a = Math.floor(x),
        b = Math.floor(z),
        u = x - a,
        v = z - b,
        l = b * cols + a,
        r = b * cols + Math.ceil(x),
        d = (Math.ceil(z) - b) * cols,
        g =
          (1 - v) * (s.grass[l]! * (1 - u) + s.grass[r]! * u) +
          v * (s.grass[l + d]! * (1 - u) + s.grass[r + d]! * u),
        px = this.verts[3 * j]!,
        pz = this.verts[3 * j + 2]!,
        shore = s.pond
          ? Math.max(
              0,
              Math.min(1, (Math.hypot(px / M - s.pond.x, pz / M - s.pond.z) - s.pond.r + 1) / 2),
            )
          : 1,
        variation = 0.94 + 0.04 * Math.sin(px * 4 + pz * 2) + 0.06 * Math.sin(j * 17.23),
        tint = Math.min(2.999, Math.max(0, g * shore * 3.3 + variation - 0.95)),
        i = Math.floor(tint);
      this.verts[3 * j + 1] = grassDrawn(g, this.grassCap) * shore;
      for (let c = 0; c < 3; c++)
        this.colors[4 * j + c] = Math.min(
          255,
          255 *
            variation *
            (this.grassColors[i]![c]! * (1 - tint + i) + this.grassColors[i + 1]![c]! * (tint - i)),
        );
      this.colors[4 * j + 3] = 255;
    }
    this.turf.setPositions(this.verts);
    this.turf.setColors32(this.colors);
    this.turf.update();
    this.tufts.set(cols * rows * 3, (j, o) => {
      const i = Math.floor(j / 3),
        m = cellMiddle(i),
        a = i * 2.399,
        x = m.x + Math.cos(a) * size * 0.38,
        z = m.z + Math.sin(a * 3) * size * 0.36,
        h = grassDrawn(s.grass[i]!, this.grassCap),
        wet = s.pond && Math.hypot(x - s.pond.x, z - s.pond.z) < s.pond.r + 0.5;
      o[0] = x * M + ((j % 3) - 1) * 0.012;
      o[1] = h;
      o[2] = z * M;
      o[3] = o[5] = wet ? 0 : h * 0.59;
      o[4] = h * (1.25 + (j % 3) * 0.39);
      o[6] = a;
      o[7] = ((j % 3) - 1) * 0.43;
    });
    const shrubs = s.shrubs;
    this.trunks.set(shrubs.length, (i, out) => {
      const sh = shrubs[i]!;
      out[0] = sh.x * M;
      out[1] = sh.r * M * 0.35;
      out[2] = sh.z * M;
      out[3] = sh.r * M * 0.18;
      out[4] = sh.r * M * 0.7;
      out[5] = sh.r * M * 0.18;
    });
    this.crowns.set(shrubs.length * 3, (j, out) => {
      const i = Math.floor(j / 3),
        side = (j % 3) - 1;
      const sh = shrubs[i]!,
        // (Browsed bare, its crown thin and small.)
        w = sh.r * M * (0.5 + 0.9 * sh.leaf),
        h = sh.r * M * (0.8 + 1.1 * sh.leaf);
      out[0] = sh.x * M;
      out[0] += side * w * 0.34;
      out[1] = sh.r * M * 0.55 + h * (side ? 0.36 : 0.57);
      out[2] = sh.z * M;
      out[2] += side * w * 0.22 * Math.cos(i);
      out[3] = out[5] = w * (side ? 0.71 : 1);
      out[4] = h * (side ? 0.59 : 0.92);
      out[6] = i;
    });
  }

  /** The marks under the beasts about the one held, by what each is to it; none where none is held. */
  private markAll(s: MeadowState, me: MeadowState["beasts"][number] | undefined): void {
    const lists: Record<"me" | "kin" | "prey" | "hunter", MeadowState["beasts"]> = {
      me: [],
      kin: [],
      prey: [],
      hunter: [],
    };
    if (me) {
      const mk = s.kinds[me.kind]!;
      lists.me.push(me);
      for (const b of s.beasts) {
        if (b === me || b.doing === "coming") continue;
        const k = s.kinds[b.kind]!;
        if (Math.hypot(b.x - me.x, b.z - me.z) > MARK_NEAR) continue;
        if (b.kind === me.kind) lists.kin.push(b);
        else if ((this.huntsHeld ?? meadowPrey)(k, mk)) lists.hunter.push(b);
        else if (meadowPrey(mk, k)) lists.prey.push(b);
      }
    }
    for (const id of ["me", "kin", "prey", "hunter"] as const) {
      const list = lists[id],
        batch = this.marks[id];
      batch.set(Math.min(list.length, batch.capacity), (i, out) => {
        const b = list[i]!,
          k = s.kinds[b.kind]!,
          inPool = !!s.pond && Math.hypot(b.x - s.pond.x, b.z - s.pond.z) < s.pond.r,
          top = inPool ? 0.02 : grassDrawn(s.grass[meadowCellAt(b.x, b.z)] ?? 0, this.grassCap),
          // (Wider than the body and its legs, so that it shows about a beast seen from the side, not only from above.)
          // (A hunter's the widest: one only as wide as its body showed a sliver of red past it, seen from above in the
          // shallows the less; now red stands out all about it.)
          r =
            Math.max(0.35, k.length * 0.62) *
            grownOf(k, b) *
            M *
            (id === "me" ? 1.15 : id === "hunter" ? 1.6 : 1);
        out[0] = b.x * M;
        out[1] = top + 0.004;
        out[2] = b.z * M;
        out[3] = r * 2;
        out[4] = 0.006;
        out[5] = r * 2;
        out[6] = 0;
      });
    }
  }

  /** The beast nearest a screen point, within a finger's reach (its id), or null. */
  pick(s: MeadowState, x: number, y: number, reach = 30): number | null {
    const cam = this.stage.camera.camera!,
      p = new pc.Vec3(),
      out = new pc.Vec3();
    let best: number | null = null,
      bd = reach * reach;
    for (const b of s.beasts) {
      const k = s.kinds[b.kind]!;
      p.set(b.x * M, k.length * M * 0.25 + drawnUp(s, b), b.z * M);
      this.root.getWorldTransform().transformPoint(p, p);
      cam.worldToScreen(p, out);
      const d = (out.x - x) ** 2 + (out.y - y) ** 2;
      if (out.z > 0 && d < bd) {
        bd = d;
        best = b.id;
      }
    }
    return best;
  }

  /** Where a beast is on the screen (the look tools), or null. */
  onScreen(s: MeadowState, id: number): { x: number; y: number } | null {
    const b = s.beasts.find((x) => x.id === id);
    if (!b) return null;
    const k = s.kinds[b.kind]!,
      out = this.stage.camera.camera!.worldToScreen(
        this.root
          .getWorldTransform()
          .transformPoint(new pc.Vec3(b.x * M, k.length * M * 0.25 + drawnUp(s, b), b.z * M)),
      );
    return out.z > 0 ? { x: out.x, y: out.y } : null;
  }

  /**
   * How large a lineage's beast is drawn, grown (m, as the eye behind one walked in reckons them:
   * its height on its legs, half its length from nose to tail, or a flier's wings' half span,
   * whichever is the most; Phase 61); null: not drawn.
   */
  sizeOf(ref: string): number | null {
    const b = this.drawn.get(ref)?.body;
    return b
      ? (Math.max(
          b.leg + b.height,
          0.5 * (b.length + b.neck + b.head + b.tail),
          b.plan.wings ? b.width / 2 + 1.4 * b.length : 0,
        ) *
          b.k) /
          M
      : null;
  }

  /** How many beasts hid the one walked in this frame, not drawn (the look tools). */
  get cleared(): number {
    return this.hidden;
  }

  /** Parts drawn of the beasts in all (the look tools). */
  count(): number {
    let n = 0;
    for (const d of this.drawn.values()) for (const t of d.tones) n += t.n;
    return n;
  }
}
