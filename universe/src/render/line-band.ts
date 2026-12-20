// What a hand leading a band sees besides the band (Live a Line's tribe, S6, 2026-11-28): the spot it looks at (a ring on
// the ground, where the band is sent), the cold hearths of the camps it left (where it dropped seed), and the wild grain
// come up on one of them. Our own simple look, laid in the meadow's frame (render/meadow.ts: 0.1 units a metre), all of it
// on the ground (y 0), none on water: the band camps on dry ground only (view/band.ts campGround).
import * as pc from "playcanvas";
import { ringMesh, InstancedBatch, ballMesh, coneMesh, cylinderMesh } from "./batch.ts";
import type { Stage } from "./stage.ts";

const M = 0.1,
  RING = 16,
  STONES = 7,
  HEARTHS = 8,
  STALKS = 120,
  /** Stalks to a field sown beside the first, rising; fields. */
  FIELD_STALKS = 40,
  FIELDS = 3,
  HOMES = 10;

export type BandMarks = {
  prey: { x: number; z: number; r: number } | null;
  selected?: { x: number; z: number; order?: { x: number; z: number; back: boolean } };
  party: readonly { x: number; z: number }[];
  /** Where the hand looks (m), and whether an order can go there. */
  readonly look: { x: number; z: number; can: boolean };
  /** The camps left behind (m). */
  readonly hearths: readonly { x: number; z: number }[];
  /** Where the grain came up (m), or null. */
  readonly sprouted: { x: number; z: number } | null;
  /** Ground the band has put things on (m): its shelters, fire, work ground and frame, each with its room. */
  readonly clear: readonly { x: number; z: number; r: number }[];
  /** The meadow's clock (s): the ring turns, the grain sways. */
  readonly t: number;
  /** Its homes raised by the grain, settling (m; each so far built, of 1): walls up first, then the thatch. */
  readonly homes?: readonly {
    x: number;
    z: number;
    yaw: number;
    r: number;
    built: number;
    hall?: boolean;
  }[];
  /** Its grain reaped: stubble left. */
  readonly reaped?: boolean;
  /** Its village's fields beside its first (m), each how near ripe (0 … 1): growing up from the ground till reaped. */
  readonly fields?: readonly { x: number; z: number; r: number; ripe: number }[];
};

export class LineBandMarks {
  private readonly hunt: InstancedBatch;
  private readonly worker: InstancedBatch;
  private readonly gathering: InstancedBatch;
  private readonly ring: InstancedBatch;
  private readonly ringOff: InstancedBatch;
  private readonly stones: InstancedBatch;
  private readonly stalks: InstancedBatch;
  private readonly heads: InstancedBatch;
  private readonly walls: InstancedBatch;
  private readonly thatch: InstancedBatch;

  constructor(stage: Stage, parent: pc.Entity) {
    const ball = ballMesh(stage, 0.5, 6),
      rod = cylinderMesh(stage, 0.5, 1, 5);
    const rim = ringMesh(stage, 0.85, 1, 28);
    this.hunt = new InstancedBatch(stage, rim, [1, 0.33, 0.08], 1, parent);
    this.worker = new InstancedBatch(stage, rim, [1, 0.88, 0.24], 2, parent);
    this.gathering = new InstancedBatch(stage, rim, [0.21, 0.98, 0.88], 2, parent);
    this.ring = new InstancedBatch(stage, ball, [1, 0.86, 0.32], RING, parent);
    this.ringOff = new InstancedBatch(stage, ball, [0.62, 0.62, 0.66], RING, parent);
    this.stones = new InstancedBatch(stage, ball, [0.3, 0.28, 0.26], STONES * HEARTHS, parent);
    this.stalks = new InstancedBatch(
      stage,
      rod,
      [0.56, 0.66, 0.26],
      STALKS + FIELD_STALKS * FIELDS,
      parent,
    );
    this.heads = new InstancedBatch(
      stage,
      ball,
      [0.86, 0.74, 0.34],
      STALKS + FIELD_STALKS * FIELDS,
      parent,
    );
    this.walls = new InstancedBatch(
      stage,
      cylinderMesh(stage, 0.5, 1, 8),
      [0.5, 0.38, 0.26],
      HOMES,
      parent,
    );
    this.thatch = new InstancedBatch(
      stage,
      coneMesh(stage, 0.5, 1, 8),
      [0.74, 0.62, 0.34],
      HOMES,
      parent,
    );
  }

  update(d: BandMarks): void {
    this.hunt.set(d.prey ? 1 : 0, (_, o) => {
      const q = d.prey!;
      o[0] = q.x * M;
      o[1] = 0.064;
      o[2] = q.z * M;
      o[3] = o[5] = q.r * M * (1 + 0.045 * Math.sin(4 * d.t));
    });
    const worker = d.selected;
    this.worker.set(worker ? (worker.order && !worker.order.back ? 2 : 1) : 0, (i, o) => {
      const p = i ? worker!.order! : worker!;
      o[0] = p.x * M;
      o[1] = 0.075;
      o[2] = p.z * M;
      o[3] = o[5] = i ? 0.21 + 0.025 * Math.sin(5 * d.t) : 0.15;
    });
    this.gathering.set(d.party.length, (i, o) => {
      const p = d.party[i]!;
      o[0] = p.x * M;
      o[1] = 0.063;
      o[2] = p.z * M;
      o[3] = o[5] = 0.102;
    });
    // The spot looked at: a ring of beads on the ground, turning; grey where no order can go.
    const r = 2.4 * M,
      bead = 0.35 * M,
      lay = (i: number, out: number[]) => {
        const a = (i / RING) * Math.PI * 2 + d.t * 0.6;
        out[0] = d.look.x * M + Math.cos(a) * r;
        out[1] = bead * 0.5;
        out[2] = d.look.z * M + Math.sin(a) * r;
        out[3] = out[4] = out[5] = bead;
      };
    this.ring.set(d.look.can ? RING : 0, lay);
    this.ringOff.set(d.look.can ? 0 : RING, lay);
    // A cold hearth at each camp left: a ring of fire-blackened stones, half sunk in the ground.
    const hearths = d.hearths
        .filter((h) => !d.clear.some((c) => Math.hypot(c.x - h.x, c.z - h.z) < c.r))
        .slice(-HEARTHS),
      stone = 0.6 * M;
    this.stones.set(hearths.length * STONES, (i, out) => {
      const h = hearths[Math.floor(i / STONES)]!,
        a = ((i % STONES) / STONES) * Math.PI * 2;
      out[0] = h.x * M + Math.cos(a) * 1.1 * M;
      out[1] = stone * 0.25;
      out[2] = h.z * M + Math.sin(a) * 1.1 * M;
      out[3] = out[5] = stone;
      out[4] = stone * 0.6;
    });
    // The wild grain come up: stalks standing from the ground about the old hearth, each with its head, swaying; none where
    // the band has put up a shelter, its fire or its work ground (one thing on a piece of ground: the grain gives way).
    // Its homes: round walls of wattle risen as the day's work goes on, then their thatch (none of it past its own ground,
    // which the grain gives way to).
    const homes = (d.homes ?? []).slice(0, HOMES),
      wallUp = (b: number) => Math.min(1, b / 0.6);
    this.walls.set(homes.length, (i, out) => {
      const h = homes[i]!,
        tall = 0.55 * h.r * M * Math.max(0.08, wallUp(h.built));
      out[0] = h.x * M;
      out[1] = tall / 2;
      out[2] = h.z * M;
      out[3] = out[5] = 1.7 * h.r * M;
      out[4] = tall;
      out[6] = h.yaw;
    });
    const roofed = homes.filter((h) => h.built > 0.6);
    this.thatch.set(roofed.length, (i, out) => {
      const h = roofed[i]!,
        up = Math.min(1, (h.built - 0.6) / 0.4),
        tall = 0.7 * h.r * M * up;
      out[0] = h.x * M;
      out[1] = 0.55 * h.r * M + tall / 2;
      out[2] = h.z * M;
      out[3] = out[5] = 2.1 * h.r * M * (0.6 + 0.4 * up);
      out[4] = tall;
      out[6] = h.yaw;
    });
    const s = d.sprouted,
      tall = (d.reaped ? 0.35 : 1.3) * M,
      stalks: { x: number; z: number; a: number; lean: number }[] = [];
    // (Camped on the old ground again: the grain a fringe about the camp, from its edge out.)
    const inner = s
      ? Math.max(
          1.6,
          ...d.clear.filter((c) => Math.hypot(c.x - s.x, c.z - s.z) < 2).map((c) => c.r),
        )
      : 0;
    if (s)
      for (let i = 0; i < STALKS; i++) {
        const a = i * 2.39996,
          rr = inner + 4.4 * Math.sqrt((i + 0.5) / STALKS),
          x = s.x + Math.cos(a) * rr,
          z = s.z + Math.sin(a) * rr;
        if (d.clear.some((c) => Math.hypot(c.x - x, c.z - z) < c.r)) continue;
        stalks.push({ x, z, a, lean: 0.12 * Math.sin(d.t * 1.3 + i) });
      }
    // (Its village's fields: each a round of stalks, as tall as it is near ripe; heads once half grown.)
    const first = stalks.length,
      tallOf = stalks.map(() => tall),
      headed = stalks.map(() => !d.reaped);
    for (const f of (d.fields ?? []).slice(0, FIELDS)) {
      const up = Math.min(1, Math.max(0.15, f.ripe)),
        h = 1.3 * M * up;
      for (let i = 0; i < FIELD_STALKS; i++) {
        const a = i * 2.39996,
          rr = f.r * Math.sqrt((i + 0.5) / FIELD_STALKS);
        stalks.push({
          x: f.x + Math.cos(a) * rr,
          z: f.z + Math.sin(a) * rr,
          a,
          lean: 0.12 * Math.sin(d.t * 1.3 + i + first),
        });
        tallOf.push(h);
        headed.push(up > 0.5);
      }
    }
    this.stalks.set(stalks.length, (i, out) => {
      const k = stalks[i]!,
        t = tallOf[i]!;
      out[0] = k.x * M;
      out[1] = t / 2;
      out[2] = k.z * M;
      out[3] = out[5] = 0.12 * M;
      out[4] = t;
      out[6] = k.a;
      out[7] = k.lean;
    });
    const heads = stalks.map((_, i) => i).filter((i) => headed[i]);
    this.heads.set(heads.length, (j, out) => {
      const i = heads[j]!,
        k = stalks[i]!,
        t = tallOf[i]!;
      out[0] = k.x * M + Math.sin(k.lean) * t * Math.cos(k.a) * 0.5;
      out[1] = t * Math.cos(k.lean);
      out[2] = k.z * M + Math.sin(k.lean) * t * Math.sin(k.a) * 0.5;
      out[3] = out[5] = 0.32 * M;
      out[4] = 0.55 * M;
      out[6] = 0;
    });
  }
}
