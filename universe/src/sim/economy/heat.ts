// The heat a land's fire reaches, and the ore it can work (Phase 54 M222): an ore gives up its
// metal only to a fire hot enough to reduce it — an open fire, a kiln-furnace with metalworking, a
// bloomery with iron, a blast furnace with steel, an arc with electricity — and a world's air sets
// what each reaches: thin air burns cooler, rich air hotter. So a land works the first ore within
// reach its furnace can reduce, and where none of the world's hardener can be worked, its smiths
// harden copper with the arsenic its own grey copper ores give. On an Earth-like world the old rule
// holds unchanged (oreWithin's own answer). Reads the lore's store by its type only: the lore reads
// this file.
import { keptKey, worldChemistry } from "../../gen/index.ts";
import {
  ARSENICAL_GRADE,
  arsenicalFallback,
  furnaceOf,
  heatOf,
  reductionHeat,
  worldOre,
  type Furnace,
  type Ore,
} from "../../rules/index.ts";
import type { LoreStore } from "../lore/lore.ts";
import type { PopulationContext } from "../population/systems.ts";
import { LODE } from "../../rules/index.ts";
import { lodesOf, type LodeStore } from "./lodes.ts";
import type { MarketStore } from "./market.ts";
import {
  NEIGHBOUR_REACH,
  farther,
  lodeGrade,
  oreLaid,
  oreWithin,
  oresIn,
  KeptByLand,
  type OreAt,
} from "./ore.ts";

/** Ore a land can work: oreWithin's answer, or copper hardened with its own arsenic. */
export type Workable = OreAt & { readonly arsenical?: true };

/** The kinds a furnace must reduce (coal, oil and salt need none). */
const SMELTED = new Set(["copper", "tin", "iron"]);

/** What a land knows, read from the stores themselves (metalworking from its market). */
function knower(ctx: PopulationContext, cell: number): (id: string) => boolean {
  return (id) =>
    id === "metalworking"
      ? !!ctx.world.store<MarketStore>("economy.markets").get(cell)?.metalworking
      : !!ctx.world.store<LoreStore>("lore.known").get(cell, id);
}

/** The heat a land's hottest furnace reaches in its world's air (0 for a people without fire). */
export function furnaceHeat(ctx: PopulationContext, cell: number, bringing?: string): number {
  if (!ctx.affords.fire) return 0;
  // (Kept while the land knows what it knows, and whether it smelts (knower): it reads nothing else of the land.)
  const smelts = ctx.world.store<MarketStore>("economy.markets").get(cell)?.metalworking ? "m" : "";
  return ctx.world
    .store<LoreStore>("lore.known")
    .readOff(
      cell,
      bringing === undefined ? "economy.furnace" : `economy.furnace ${bringing}`,
      () => heatOf(worldChemistry(ctx.generated), knower(ctx, cell), bringing),
      smelts,
    );
}

// What ore of each kind each land can work at each heat: a pure function of the world, kept.
const WORKABLE = new KeptByLand<Workable | null>(200_000);

/**
 * The ore of a kind a land can work: its own first, then a neighbour's (in cell order), the first
 * its furnace is hot enough to reduce — the sea floor's vents asking no furnace at all; where no ore
 * of the world's hardener can be worked, copper's own, roasted for its arsenic.
 */
export function oreWorkable(
  ctx: PopulationContext,
  cell: number,
  kind: string,
  bringing?: string,
): Workable | null {
  return workable(ctx, cell, kind, bringing, lodesOf(ctx.world));
}

/** The same as the world laid it down, though it be dug to nothing since: what a people may come to know by (E1). */
export function oreKnown(
  ctx: PopulationContext,
  cell: number,
  kind: string,
  bringing?: string,
): Workable | null {
  return workable(ctx, cell, kind, bringing, null);
}

function workable(
  ctx: PopulationContext,
  cell: number,
  kind: string,
  bringing: string | undefined,
  lodes: LodeStore | null,
): Workable | null {
  const chem = worldChemistry(ctx.generated);
  if (chem.solar || !ctx.affords.fire || !SMELTED.has(kind))
    return lodes ? oreWithin(ctx, cell, kind) : oreLaid(ctx, cell, kind);
  const heat = furnaceHeat(ctx, cell, bringing),
    work = (dug: LodeStore | null): Workable | null => {
      let found: Workable | null = findWorkable(ctx, cell, kind, heat, dug);
      if (!found && kind === "tin" && (arsenicalFallback(chem) || !anyHardener(ctx))) {
        const cu = workable(ctx, cell, "copper", bringing, dug);
        if (cu) found = { ...cu, kind: "tin", grade: cu.grade * ARSENICAL_GRADE, arsenical: true };
      }
      return found;
    };
  // (Once any lode of the kind has moved from what the world laid down: E1.)
  if (lodes && (lodes.movedKind(kind) || (kind === "tin" && lodes.movedKind("copper"))))
    return lodes.answer(cell, kind, `heat ${heat}`, keptKey(ctx.generated), () => work(lodes));
  const world = keptKey(ctx.generated),
    kept = WORKABLE.get(world, ctx.medium, kind, heat, cell);
  if (kept !== undefined) return kept;
  const found = work(null);
  WORKABLE.set(world, ctx.medium, kind, heat, cell, found);
  return found;
}

function findWorkable(
  ctx: PopulationContext,
  cell: number,
  kind: string,
  heat: number,
  lodes: LodeStore | null,
): OreAt | null {
  const g = ctx.generated,
    chem = worldChemistry(g),
    at = (c: number, reach: number): OreAt | null => {
      if (lodes?.isOut(c, kind)) return null;
      for (const o of oresIn(ctx, c, kind)) {
        const ore = worldOre(chem, kind, o.lie);
        if (!ore) continue;
        if (o.lie === "vent" || heat >= reductionHeat(ore))
          return {
            kind,
            cell: c,
            ...o,
            reach,
            grade: reach * ore.grade * (lodes ? lodeGrade(lodes, c, kind) : 1),
          };
      }
      return null;
    };
  const own = at(cell, 1);
  if (own) return own;
  const around = [
    ...g.grid.neighbours.subarray(g.grid.offsets[cell]!, g.grid.offsets[cell + 1]!),
  ].sort((a, b) => a - b);
  for (const c of around) {
    const o = at(c, NEIGHBOUR_REACH);
    if (o) return o;
  }
  if (lodes)
    for (const c of farther(ctx, cell, kind, lodes, around)) {
      const o = at(c, LODE.farReach);
      if (o) return o;
    }
  return null;
}

/**
 * Why a land's furnace works none of an ore within its reach: the ore, where it lies, the heat it
 * wants and the heat the furnace reaches (null where it works one, or there is none to work).
 */
export function heatShortfall(
  ctx: PopulationContext,
  cell: number,
  kind: string,
  bringing?: string,
): {
  readonly ore: Ore;
  readonly at: OreAt;
  readonly wanted: number;
  readonly reached: number;
  readonly furnace: Furnace;
} | null {
  const chem = worldChemistry(ctx.generated);
  if (chem.solar || !ctx.affords.fire || !SMELTED.has(kind)) return null;
  if (oreWorkable(ctx, cell, kind, bringing)) return null;
  const at = oreWithin(ctx, cell, kind),
    ore = at && worldOre(chem, kind, at.lie);
  if (!at || !ore) return null;
  return {
    ore,
    at,
    wanted: reductionHeat(ore),
    reached: furnaceHeat(ctx, cell, bringing),
    furnace: furnaceOf(chem, knower(ctx, cell), bringing),
  };
}

// Whether any land of a world holds ore of its hardener, by world: a pure function, kept.
const HARDENER = new Map<string, boolean>();

/** Whether any land of the world holds its hardener's ore, in a deposit or showing at the surface. */
export function anyHardener(ctx: PopulationContext): boolean {
  const key = `${keptKey(ctx.generated)}:${ctx.medium}`,
    kept = HARDENER.get(key);
  if (kept !== undefined) return kept;
  let found = false;
  for (let c = 0; c < ctx.generated.grid.count && !found; c++)
    found = oresIn(ctx, c, "tin").length > 0;
  HARDENER.set(key, found);
  if (HARDENER.size > 16) HARDENER.delete(HARDENER.keys().next().value!);
  return found;
}
