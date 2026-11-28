// Whether anything has befallen a realm since one of its slow reckonings last read it (the release's speed round, 2026-11-28):
// a new ruler, a war begun, being fought or ended, a famine in its lands. Its groups and its great houses are reckoned once in
// their every years, in its turn; a turn where nothing has befallen it passes over them, their records standing as they were,
// never two turns running. Read off what the world keeps alone, so a world loaded reckons as the one run on from it.
import { YEAR } from "../../kernel/index.ts";
import type { PopulationContext } from "../population/systems.ts";
import type { Polity } from "../polity/polity.ts";
import { warsOf } from "../war/war.ts";

/** Whether `p` has had a new ruler, a war or a famine since the year `last`. */
export function befallenSince(ctx: PopulationContext, p: Polity, last: number): boolean {
  if (p.ruler.since > last) return true;
  const wars = warsOf(ctx.world);
  if (wars.fighting(p.ref).length) return true;
  for (const w of wars.of(p.ref))
    if (w.declared > last || (w.ended !== null && w.ended > last)) return true;
  const since = last * YEAR;
  for (const c of p.members) {
    const f = ctx.provinces.get(c)?.lastFamine;
    if (f && (ctx.world.events.get(f)?.t ?? -1) > since) return true;
  }
  return false;
}

/**
 * A realm's council: what it weighs slowly (what its seat tells, its pensions' bill, its fleet's aim) it weighs once in
 * COUNCIL_EVERY years, in its turn by its ref's serial, and at once in a year a war, a famine or a new ruler befalls it; between,
 * what it last weighed stands.
 */
export const COUNCIL_EVERY = 3;
export function councilTurn(
  ctx: PopulationContext,
  p: Polity,
  serial: number,
  year: number,
): boolean {
  return (serial + year) % COUNCIL_EVERY === 0 || befallenSince(ctx, p, year - 1);
}
