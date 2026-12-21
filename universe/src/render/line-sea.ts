// The shallows seen from within (Live a Line, 2026-11-28: the seabed view). In the sea's ages the meadow is all water, and
// its lives are of the sea: the eye goes under. The floor is the meadow's own ground; the pool's flat face, drawn at the
// ground, is put by, so what walks and crawls there stands on the floor, never on a face of water; the water's face is
// drawn far overhead, seen from below, and the water itself is a blue haze that closes in with distance, as light does
// under water. Our own simple look. Laid in the meadow's frame (render/meadow.ts: 0.1 units a metre); the haze is the
// stage's own fog, its colour given back when the eye leaves the water.
import * as pc from "playcanvas";
import { ballMesh, InstancedBatch, groundQuadMesh } from "./batch.ts";
import { flatMaterial, type Rgb, type Stage } from "./stage.ts";

const M = 0.1,
  WATER: Rgb = [0.12, 0.36, 0.44];

export class SeaView {
  private readonly kelp: InstancedBatch;
  private readonly coral: InstancedBatch;
  private readonly reef: InstancedBatch;
  private readonly face: pc.Entity;
  private readonly stage: Stage;
  private readonly parent: pc.Entity;
  private kept: { color: pc.Color } | null = null;
  private pool: pc.GraphNode | null = null;
  /** The water's face over the floor now (m; null: not under water), for the look tools. */
  over: number | null = null;

  constructor(stage: Stage, parent: pc.Entity) {
    this.stage = stage;
    const mesh = ballMesh(stage, 0.5, 6);
    this.kelp = new InstancedBatch(stage, mesh, [0.09, 0.53, 0.39], 320, parent);
    this.coral = new InstancedBatch(stage, mesh, [0.98, 0.38, 0.29], 160, parent);
    this.reef = new InstancedBatch(stage, mesh, [0.28, 0.41, 0.43], 160, parent);
    this.parent = parent;
    const m = flatMaterial([0.55, 0.82, 0.86], 0.45, 0.6, 0.3);
    // (Seen from below: both its sides drawn.)
    m.cull = pc.CULLFACE_NONE;
    m.update();
    this.face = new pc.Entity("line-sea-face");
    this.face.addComponent("render", {
      meshInstances: [new pc.MeshInstance(groundQuadMesh(stage), m)],
    });
    this.face.enabled = false;
    parent.addChild(this.face);
  }

  /**
   * Under water (`on`): the pool's face put by, the water's face `over` metres above the floor, `wide` metres across, and
   * the haze from `near` to `far` metres of the eye. Off: as it was.
   */
  update(
    on: boolean,
    over: number,
    wide: number,
    near: number,
    far: number,
    focus?: { x: number; z: number; t: number; unit: number },
  ): void {
    const fog = this.stage.app.scene.fog,
      pool = (this.pool ??= this.parent.findByName("pool"));
    if (!on) {
      if (this.kept) {
        fog.color.copy(this.kept.color);
        // (Back to no haze, as the mode keeps it: app/line.ts.)
        fog.start = 1e5;
        fog.end = 2e5;
        this.kept = null;
      }
      if (this.over !== null)
        for (const b of [this.reef, this.kelp, this.coral]) b.set(0, () => {});
      this.face.enabled = false;
      this.over = null;
      return;
    }
    if (pool instanceof pc.Entity) pool.enabled = false;
    this.face.enabled = true;
    this.over = over;
    this.face.setLocalPosition(0, over * M, 0);
    this.face.setLocalScale((wide / 2) * M, 1, (wide / 2) * M);
    if (!this.kept) this.kept = { color: fog.color.clone() };
    fog.color.set(WATER[0], WATER[1], WATER[2]);
    // Sample a small fixed neighbourhood of the seabed. World-space anchors keep it still while swimming.
    if (focus) {
      const cell = focus.unit * 4,
        ix = Math.floor(focus.x / cell),
        iz = Math.floor(focus.z / cell);
      const lay = (n: number, o: number[], kind: number) => {
        const j = Math.floor(n / (kind === 1 ? 4 : 2)),
          x = ix + (j % 9) - 4,
          z = iz + Math.floor(j / 9) - 4,
          seed = Math.imul(x, 73856093) ^ Math.imul(z, 19349663),
          a = (x + 0.12 + (0.76 * ((seed >>> 3) & 255)) / 255) * cell,
          b = (z + 0.12 + (0.76 * ((seed >>> 13) & 255)) / 255) * cell,
          d = Math.hypot(a - focus.x, b - focus.z),
          r =
            focus.unit *
            M *
            Math.min(1, d / cell, Math.max(0, 4 - d / cell)) *
            (0.65 + (0.55 * ((seed >>> 5) & 15)) / 15),
          k = n % (kind === 1 ? 4 : 2),
          wave = Math.sin(focus.t * 1.6 + (seed % 51) + k * 0.24);
        o[0] = a * M + r * (k - 0.5) * 0.22;
        o[2] = b * M + r * (k - 0.5) * 0.13;
        o[1] = r * (kind === 0 ? 0.04 : kind === 2 ? 0.34 : 0.49);
        o[3] = r * (kind === 0 ? 0.95 : kind === 2 ? 0.26 : 0.13);
        o[4] = r * (kind === 0 ? 0.43 : kind === 2 ? 0.4 : 0.8 + 0.23 * k);
        o[5] = o[3];
        o[6] = seed % 10;
        o[7] = kind === 1 ? (k - 1.6) * 0.27 + wave * 0.16 : 0;
        if ((kind === 1 && seed % 3 === 0) || (kind === 2 && seed % 3 !== 0))
          o[3] = o[4] = o[5] = 0;
      };
      this.reef.set(160, (i, o) => lay(i, o, 0));
      this.kelp.set(320, (i, o) => lay(i, o, 1));
      this.coral.set(160, (i, o) => lay(i, o, 2));
    }
    fog.start = near * M;
    fog.end = far * M;
  }
}
