// Who of a land's grown does which work, by sex (the society sweep, asked 2026-11-16: "occupations split by sex in workYear, from
// the roles norm"). The population's year of work (systems.ts workYear) set a land's work in its shares and drew who moved from its
// grown of either sex alike. Where its roles are kept (society/roles.ts), the land's shares are split between those who bear and
// those who do not (rules/roles.ts splitBySex): the fields, flocks and hunt as far as they ask a strength the bearers' bodies lack,
// the crafts of the villages' homes by all, the towns' shops and works, trade and rule as far as the bearers' norm takes them beyond
// the home; and each sex moves toward its own shares, a tenth of its grown a year at most, as the whole land did. The land's work
// in all is what it was: only who does it changes, and so who of it a levy takes and who of it the god's hand finds at each work.
// Its draws are its own stream's: the population's stream of work does not move.
import {
  CountDeltas,
  apportion,
  defineStream,
  drawWithoutReplacement,
  type SimTime,
} from "../../kernel/index.ts";
import { BANDS, FEMALE, MALE, bearerWork, splitBySex } from "../../rules/index.ts";
import { COLS, row, type Province } from "../population/model.ts";
import { workShift, type PopulationContext } from "../population/systems.ts";
import { ROLES_STORE, ROLE_ROW, societyStore } from "./kept.ts";

const WORK_BY_SEX = defineStream("society.work");

/** The rows of the grown of either sex for the life table last asked (a world's people's: the same table each land, each year). */
let rowsLife: PopulationContext["life"] | null = null,
  rowsKept: readonly [readonly number[], readonly number[]] = [[], []];
function grownRows(
  life: PopulationContext["life"],
): readonly [readonly number[], readonly number[]] {
  if (life !== rowsLife) {
    const rowsOf = (s: number) => {
      const out: number[] = [];
      for (let b = 0; b < BANDS; b++) if (life.bands[b]! >= life.adulthood) out.push(row(s, b));
      return out;
    };
    rowsKept = [rowsOf(FEMALE), rowsOf(MALE)];
    rowsLife = life;
  }
  return rowsKept;
}
/** What a sex's grown do of each work, what is over and under their shares (each read only of a land just set): kept between lands. */
const CURRENT = new Array<number>(COLS).fill(0),
  SURPLUS = new Array<number>(COLS).fill(0),
  DEFICIT = new Array<number>(COLS).fill(0),
  POOL: number[] = [],
  SEXES = [FEMALE, MALE] as const;

/**
 * Move a land's grown toward its work's shares, each sex toward its own (true), where its roles are kept; false where none are, and
 * the population's year moves them as one, as before.
 */
export function workBySex(
  ctx: PopulationContext,
  p: Province,
  targets: readonly number[],
  windowed: readonly number[] | null | undefined,
  key: number,
  t: SimTime,
): boolean {
  const roles = societyStore(ctx.world, ROLES_STORE)?.get(p.cell);
  if (!roles) return false;
  const { world, life } = ctx,
    rest = (r: number, o: number) => p.counts.get(r, o) - (windowed ? windowed[r * COLS + o]! : 0),
    grownOf = (rows: readonly number[]) => {
      let n = 0;
      for (const r of rows) for (let o = 0; o < COLS; o++) n += rest(r, o);
      return Math.max(0, n);
    },
    rows = grownRows(life),
    grown = [grownOf(rows[0]), grownOf(rows[1])] as const,
    w = bearerWork(
      roles[ROLE_ROW.norm]! / 1000,
      roles[ROLE_ROW.dimorphism]! / 1000,
      roles[ROLE_ROW.strength]! / 1000,
      roles[ROLE_ROW.towns]! / 1000,
    ),
    shares = splitBySex(targets, grown[0], grown[1], w),
    d = new CountDeltas(p.counts);
  for (const s of SEXES) {
    const adultRows = rows[s === FEMALE ? 0 : 1],
      n = grown[s === FEMALE ? 0 : 1],
      base = 1000 * (s + 1);
    if (!n) continue;
    const desired = apportion(n, shares[s === FEMALE ? 0 : 1], (k) =>
        world.rng.u32(WORK_BY_SEX, key, t, base, k),
      ),
      current = CURRENT,
      surplus = SURPLUS,
      deficit = DEFICIT;
    current.fill(0);
    for (const r of adultRows) for (let o = 1; o < COLS; o++) current[o] = current[o]! + rest(r, o);
    let totalSurplus = 0,
      totalDeficit = 0;
    for (let o = 0; o < COLS; o++) {
      const c = current[o]!;
      surplus[o] = o === 0 ? 0 : Math.max(0, c - desired[o]!);
      deficit[o] = o === 0 ? 0 : Math.max(0, desired[o]! - c);
    }
    // (Summed in order from 0, as reduce did.)
    for (let o = 0; o < COLS; o++) totalSurplus += surplus[o]!;
    for (let o = 0; o < COLS; o++) totalDeficit += deficit[o]!;
    const moving = Math.min(
      Math.ceil(workShift(p) * Math.min(totalSurplus, totalDeficit)),
      Math.ceil(n * 0.1),
    );
    if (moving <= 0) continue;
    const out = apportion(moving, surplus, (o) => world.rng.u32(WORK_BY_SEX, key, t, base + 1, o)),
      into = apportion(moving, deficit, (o) => world.rng.u32(WORK_BY_SEX, key, t, base + 2, o));
    // Take each work's leavers from its rows, then hand them to the others in proportion to the need, row by row.
    const leavers = new Array<number>(adultRows.length).fill(0);
    for (let o = 0; o < out.length; o++) {
      const k = out[o]!;
      if (!k) continue;
      POOL.length = adultRows.length;
      for (let i = 0; i < adultRows.length; i++) POOL[i] = rest(adultRows[i]!, o);
      const byRow = drawWithoutReplacement(
        k,
        POOL,
        world.rng.reals(WORK_BY_SEX, key, t, base + 10 + o),
      );
      for (let i = 0; i < byRow.length; i++) {
        const m = byRow[i]!;
        d.add(adultRows[i]!, o, -m);
        leavers[i] = leavers[i]! + m;
      }
    }
    // (`into` is this sex's own, read no more: what is left of it to fill, row by row.)
    const intoRemaining = into;
    for (let i = 0; i < leavers.length; i++) {
      const k = leavers[i]!;
      if (!k) continue;
      const share = apportion(k, intoRemaining, (o) =>
        world.rng.u32(WORK_BY_SEX, key, t, base + 20, i * 16 + o),
      );
      for (let o = 0; o < share.length; o++) {
        const m = share[o]!;
        d.add(adultRows[i]!, o, m);
        intoRemaining[o] = Math.max(0, intoRemaining[o]! - m);
      }
    }
  }
  d.commit(p.counts);
  return true;
}
