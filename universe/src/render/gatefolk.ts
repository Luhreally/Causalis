// Those come to a town's gate, drawn (town mode, U11): a dozen figures at the most, in the town's own people's figure (its
// first people's body, as its plan has it) and in travellers' dress, a colour for each kind of party: a caravan's dusty
// ochre, an envoy's crimson, the grey-brown of those come asking to live in the town. Where each stands and walks is the
// view's (view/gatefolk.ts), posed each frame by the town mode; here only their parts, a toned batch each, so a party of
// any kind is one drawing a part. Nothing is drawn, and nothing uploaded, while no one is at the gate.
import * as pc from "playcanvas";
import type { VillagePlan } from "../bridge/index.ts";
import {
  figureOf,
  figurePaint,
  lifeFigure,
  limbPitch,
  type Figure,
  type PartShape,
  type Task,
} from "../view/index.ts";
import type { GateFolkPose } from "../view/gatefolk.ts";
import { InstancedBatch, boxMesh, capsuleMesh, coneMesh, cylinderMesh, keptMesh } from "./batch.ts";
import type { Rgb, Stage } from "./stage.ts";

const M = 0.1; // units per metre, as the village's
/** The most drawn at once (view/gatefolk.ts GATE_FOLK_MOST). */
const MOST = 12;

/** A party's dress by its kind: its cloak, and its darker legs and sleeves. */
const DRESS: Readonly<Record<string, readonly [Rgb, Rgb]>> = {
  caravan: [
    [0.74, 0.56, 0.3],
    [0.44, 0.32, 0.18],
  ],
  envoy: [
    [0.62, 0.13, 0.16],
    [0.3, 0.08, 0.1],
  ],
  // (Raiders, U15: soot-dark, their legs and sleeves darker still.)
  raiders: [
    [0.24, 0.22, 0.21],
    [0.13, 0.12, 0.12],
  ],
};
const ASKING: readonly [Rgb, Rgb] = [
  [0.52, 0.48, 0.42],
  [0.32, 0.3, 0.27],
];

export class GateFolkLayer {
  readonly root = new pc.Entity("gate folk");
  private readonly stage: Stage;
  private readonly meshes: Record<PartShape, pc.Mesh>;
  private batches: InstancedBatch[] = [];
  private figure: Figure | null = null;
  private paint: ReturnType<typeof figurePaint> | null = null;
  private body: VillagePlan["body"] | undefined = undefined;
  private shown = 0;
  /** Where each was last drawn on the screen's ground, for a tap (scene units) and how tall (units). */
  private readonly drawn: { x: number; z: number; visit: number }[] = [];
  private tall = 0;
  /** How many times the town view's size they are drawn (view/placefolk.ts PLACED_SIZE: as the place's own people). */
  private size = 1;

  constructor(stage: Stage, parent: pc.Entity) {
    this.stage = stage;
    this.meshes = {
      capsule: keptMesh(capsuleMesh(stage, 0.11, 0.55)),
      box: keptMesh(boxMesh(stage)),
      cylinder: keptMesh(cylinderMesh(stage, 0.5, 1, 8)),
      cone: keptMesh(coneMesh(stage, 0.5, 1, 8)),
    };
    parent.addChild(this.root);
  }

  /** Its figure's parts made for a plan's people (again only where their body is another). */
  private ready(plan: VillagePlan, detail: number): void {
    if (this.figure && this.body === plan.body) return;
    for (const b of this.batches) b.destroy();
    this.body = plan.body;
    this.figure = lifeFigure(figureOf(plan.body ?? null, detail), plan.body ?? null);
    this.paint = figurePaint(plan.body ?? null, plan.era, 0);
    this.tall = 0;
    for (const p of this.figure.parts) this.tall = Math.max(this.tall, p.y + p.sy / 2);
    this.batches = this.figure.parts.map(
      (part) =>
        new InstancedBatch(
          this.stage,
          this.meshes[part.shape],
          [1, 1, 1],
          MOST,
          this.root,
          undefined,
          true,
        ),
    );
  }

  /** The tone of a part of one of a party of a kind. */
  private tone(tone: number, kind: string): Rgb {
    const [cloak, legs] = DRESS[kind] ?? ASKING,
      paint = this.paint!;
    if (paint.folk) return tone === 5 ? cloak : paint.tones[tone]!;
    return tone === 0 || tone === 5 ? cloak : tone === 1 ? legs : paint.tones[tone]!;
  }

  /** Those of `poses` drawn now (`n` of them), their legs by the screen's clock. */
  draw(
    plan: VillagePlan,
    poses: readonly GateFolkPose[],
    n: number,
    detail: number,
    clock: number,
    size: number,
  ): void {
    this.drawn.length = 0;
    this.size = size;
    if (n <= 0 && this.shown <= 0) return;
    this.ready(plan, detail);
    const figure = this.figure!,
      parts = figure.parts,
      scale = figure.scale * this.size;
    this.batches.forEach((batch, pi) => {
      batch.drawn(n > 0);
      if (n <= 0) return batch.set(0, () => undefined);
      const part = parts[pi]!;
      batch.set(n, (i, out) => {
        const p = poses[i]!,
          s = scale * p.size,
          pitch = limbPitch(
            part,
            p.task as Task | null,
            p.walking,
            clock * 0.9 + p.k * 0.37,
            p.visit * 5 + p.k,
          ),
          hinge = part.pivot ?? 0,
          py = part.y + hinge - hinge * Math.cos(pitch),
          pz = part.z - hinge * Math.sin(pitch),
          c = Math.cos(p.yaw),
          sn = Math.sin(p.yaw),
          tone = this.tone(part.tone, p.kind);
        out[0] = p.x * M + (part.x * c + pz * sn) * s;
        out[1] = py * s;
        out[2] = p.z * M + (-part.x * sn + pz * c) * s;
        out[3] = part.sx * s;
        out[4] = part.sy * s;
        out[5] = part.sz * s;
        out[6] = p.yaw;
        out[7] = pitch;
        out[8] = tone[0];
        out[9] = tone[1];
        out[10] = tone[2];
      });
    });
    this.shown = n;
    for (let i = 0; i < n; i++)
      this.drawn.push({ x: poses[i]!.x * M, z: poses[i]!.z * M, visit: poses[i]!.visit });
  }

  /** Where each drawn stands on the screen, its middle (px), and of which party: for a tap on them. */
  onScreen(): { visit: number; x: number; y: number }[] {
    const cam = this.stage.camera.camera,
      out: { visit: number; x: number; y: number }[] = [];
    if (!cam || !this.figure) return out;
    const o = this.root.getPosition(),
      mid = (this.tall * this.figure.scale * this.size) / 2,
      at = new pc.Vec3();
    for (const d of this.drawn) {
      at.set(o.x + d.x, o.y + mid, o.z + d.z);
      const p = cam.worldToScreen(at);
      if (p.z > 0) out.push({ visit: d.visit, x: p.x, y: p.y });
    }
    return out;
  }
}
