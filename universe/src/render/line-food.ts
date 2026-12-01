// What the line's body can eat, marked where it lies (asked 2026-11-29: "when im running on the floor after i level up
// like idk what to eat"): in the creature stage as the bright specks are in the cell's, a soft light bobbing over each
// patch of grass, leafy bush or kill its mouth takes, nearest first, and a warmer one over what it could spring on. A
// line that eats what drifts in the water (plankton) sees it drift about it: motes laid by the water's own cells, so that
// they stay where they are as it goes (nothing moves with the eye), as many as the water holds food, fading in and out at
// the edge of what is drawn. Laid in the meadow's own frame (render/meadow.ts: 0.1 units a metre). Our own simple look.
import * as pc from "playcanvas";
import { InstancedBatch, ballMesh } from "./batch.ts";
import { flatMaterial, type Stage } from "./stage.ts";

const M = 0.1,
  MARKS = 10,
  PREY = 4,
  MOTES = 140;

export type FoodDrawn = {
  /** Where its food lies (m), nearest first: what it grazes, browses or eats at; and what it could spring on. */
  readonly spots: readonly { x: number; z: number; prey: boolean; aim?: boolean }[];
  /** Its body's drawn length (m): the marks are made to its scale. */
  readonly size: number;
  /** The water's food about it, where it eats what drifts (0 … 1+), and where it is (m); null: it does not. */
  readonly drift: { x: number; z: number; food: number; up: number } | null;
  /** Its own time (s), for the bob. */
  readonly t: number;
};

/** A small seeded number in [0, 1) for a cell of the water and a mote of it. */
function hash(a: number, b: number, c: number): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class LineFood {
  private readonly marks: InstancedBatch;
  private readonly prey: InstancedBatch;
  private readonly motes: InstancedBatch;

  constructor(stage: Stage, parent: pc.Entity) {
    const ball = ballMesh(stage, 0.5, 6);
    this.marks = new InstancedBatch(
      stage,
      ball,
      [1, 0.94, 0.5],
      MARKS,
      parent,
      flatMaterial([1, 0.94, 0.5], 0.85, 0.6, 0.4),
    );
    this.prey = new InstancedBatch(
      stage,
      ball,
      [1, 0.52, 0.32],
      PREY,
      parent,
      flatMaterial([1, 0.52, 0.32], 0.85, 0.6, 0.4),
    );
    this.motes = new InstancedBatch(
      stage,
      ball,
      [0.93, 1, 0.94],
      MOTES,
      parent,
      flatMaterial([0.93, 1, 0.94], 0.9, 0.6, 0.5),
    );
  }

  update(d: FoodDrawn | null): void {
    const spots = d?.spots ?? [],
      food = spots.filter((s) => !s.prey).slice(0, MARKS),
      prey = spots.filter((s) => s.prey).slice(0, PREY),
      r = Math.max(0.08, (d?.size ?? 1) * 0.28),
      place = (list: typeof food) => (i: number, out: number[]) => {
        const s = list[i]!,
          // (Each its own bob and its own swell, so that they read as lights, not as things.)
          k =
            (0.85 + 0.2 * Math.sin((d?.t ?? 0) * 3 + i * 1.7)) *
            // (The one it is going to: larger, so that it reads as the one, and stays.)
            (s.aim ? 1.5 : 1);
        out[0] = s.x * M;
        out[1] = (r * 2.2 + r * 0.6 * Math.sin((d?.t ?? 0) * 2 + i)) * M;
        out[2] = s.z * M;
        out[3] = out[4] = out[5] = r * k * M;
        out[6] = 0;
      };
    this.marks.set(food.length, place(food));
    this.prey.set(prey.length, place(prey));
    // (What drifts in the water: in cells of the water about it, so many to a cell as the water holds food.)
    const w = d?.drift;
    if (!w || w.food <= 0.02) {
      this.motes.set(0, () => {});
      return;
    }
    const cell = Math.max(0.8, (d?.size ?? 1) * 2.2),
      reach = cell * 3.5,
      per = Math.max(1, Math.min(5, Math.round(w.food * 4))),
      out: number[] = [],
      cx = Math.floor(w.x / cell),
      cz = Math.floor(w.z / cell);
    for (let i = cx - 4; i <= cx + 4; i++)
      for (let j = cz - 4; j <= cz + 4; j++)
        for (let q = 0; q < per && out.length < MOTES * 5; q++) {
          const x = (i + hash(i, j, q)) * cell + Math.sin(d!.t * 0.3 + q + i) * cell * 0.15,
            z = (j + hash(j, i, q + 7)) * cell + Math.cos(d!.t * 0.27 + q + j) * cell * 0.15,
            far = Math.hypot(x - w.x, z - w.z);
          if (far > reach) continue;
          // (Smaller toward the edge of what is drawn: none pops in or out.)
          const fade = Math.min(1, (reach - far) / (cell * 1.2)),
            y = w.up * (0.15 + 0.85 * hash(i, j, q + 13));
          out.push(x, y, z, fade);
        }
    const n = Math.min(MOTES, out.length / 4),
      s = Math.max(0.04, (d?.size ?? 1) * 0.11);
    this.motes.set(n, (i, o) => {
      o[0] = out[i * 4]! * M;
      o[1] = out[i * 4 + 1]! * M;
      o[2] = out[i * 4 + 2]! * M;
      o[3] = o[4] = o[5] = s * out[i * 4 + 3]! * M;
      o[6] = 0;
    });
  }
}
