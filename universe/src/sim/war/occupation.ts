// Lands held by force, and those who fight their holder there (round E, order). A land taken in war is held by its taker
// against its people's will: its resistance (0 … 1) grows each year as far as they resent it (their grievance, the more as their
// speech and faith are strange to their holder's seat), as their ground hides those who fight (the relief of its fine ground,
// from the world as made), and as they still bear arms (how far the realm they were taken from left arms in its people's
// hands, rules/holds.ts force); and falls as far as their holder keeps a host there (its host a land, the nearer its seat the
// more). Resistance is grievance the holder's rule reads (its discontent, and so its risings and secessions); past a half it is
// an insurgency, told; at its height, where no realm of their own is near to take them back, the land throws off its holder
// and goes its own way. A land that has borne its holder a generation without resisting is held, not occupied, and let go.
// A few numbers a land taken, kept only while it is held so.
// (2026-11-22, the audit's item 12: raids stopped late in history. Two readings were wrong. The host a holder keeps in a land
// was its whole war levy where it kept a standing army, at peace as at war, so every land of a great realm held three to
// five times the soldiers it can keep under arms at peace, and resistance never grew: first light had 566 raids a century
// at 300, 3 at 1000 and none at 1500. A holder's host in a land is now what it keeps under arms at home (its standing army,
// or its guard), shared over its lands, less what its wars have called to the field. And a host's presence cows those who
// waver, not those already sworn: it puts down resistance the less, the more of the land stands with those who fight;
// raids beaten off are what cow the sworn (sim/war/raids.ts). Those who fight bear the arms of their age within their reach.)
import {
  defineEventType,
  dmath,
  yearOfMoment,
  type Hasher,
  type Ref,
  type SimTime,
  type StateStore,
  type World,
} from "../../kernel/index.ts";
import {
  cellRef,
  isProvinceWorld,
  keptKey,
  tongueLikeness,
  type HomeWorld,
} from "../../gen/index.ts";
import type { PopulationContext } from "../population/systems.ts";
import { cutOff, politiesOf, realmName, secedesBy, type Polity } from "../polity/polity.ts";
import { cultureOf } from "../culture/culture.ts";
import { identityOf } from "../culture/folk.ts";
import { OCC, kinToSeat } from "../../rules/index.ts";
import { beliefOf } from "../belief/belief.ts";
import { holdsOf } from "../order/holds.ts";
import { STRIFE } from "../strife/strife.ts";
import { loreOf } from "../lore/lore.ts";
import { armsKept, fieldedAtPeace, warsOf } from "./war.ts";
import { armsOf } from "./arms.ts";
import { raidIn, type RaidArms } from "./raids.ts";

export const OCCUPATION_EVENTS = {
  /** Those of a land held by force took up arms against its holder, or were put down, or threw it off. */
  insurgency: defineEventType("war.insurgency", 4),
};

export const OCCUPYING = {
  /** How fast resistance grows from a full grievance, on middling ground, among a people half armed. */
  grow: 0.3,
  /** How fast a host of one in twenty of the land's people puts it down. */
  quell: 0.4,
  /** A host a land of this share of its people holds it fully. */
  garrison: 0.05,
  /** Relief (m, the spread of its fine ground's heights) at which the ground hides those who fight as well as it can. */
  relief: 800,
  /** Past this, an insurgency; at this, the land goes its own way. */
  rising: 0.5,
  free: 0.95,
  /** Years without resisting after which a land is held, not occupied. */
  settled: 30,
  /**
   * Whether a land that throws off its holder goes back to the realm it was taken from, where that realm still stands beside it
   * (one of its lands a neighbour), and goes its own way only where none does (false: always its own way).
   */
  back: false,
  /**
   * What being torn from a realm it shares all with (speech and faith, against its holder's none) adds to its grievance, at an
   * "us" that reaches a whole people: wholly aggrieved at the most.
   */
  torn: 0.8,
  /**
   * How far a people wholly aggrieved, whose "us" reaches all of them, stands past a host's cowing (2026-11-23: a fortieth of
   * first light's lands taken after 1500 rose; their grievance was whole, and the host posted cowed every waverer every year).
   */
  sworn: 0.6,
} as const;

export type Occupied = {
  /** Who holds it, and whom it was taken from. */
  holder: Ref;
  from: Ref;
  since: number;
  resistance: number;
  /** Whether it is now an insurgency, and its last event. */
  rising: boolean;
  event: Ref | null;
  /** The last year it resisted at all. */
  quiet: number;
  /** Its last raid on those posted there (sim/war/raids.ts); absent: none yet. */
  raid?: Ref;
};

export class OccupationStore implements StateStore {
  readonly name = "war.occupation";
  private readonly lands = new Map<number, Occupied>();
  dormant(): boolean {
    return this.lands.size === 0;
  }
  of(cell: number): Readonly<Occupied> | undefined {
    return this.lands.get(cell);
  }
  /** The same, to be changed by the year that reads it. */
  held(cell: number): Occupied | undefined {
    return this.lands.get(cell);
  }
  /** The lands a realm holds by force. */
  heldBy(realm: Ref): number[] {
    return this.cells().filter((c) => this.lands.get(c)!.holder === realm);
  }
  cells(): number[] {
    return [...this.lands.keys()].sort((a, b) => a - b);
  }
  begin(cell: number, holder: Ref, from: Ref, year: number): void {
    this.lands.set(cell, {
      holder,
      from,
      since: year,
      resistance: 0,
      rising: false,
      event: null,
      quiet: year,
    });
  }
  end(cell: number): void {
    this.lands.delete(cell);
  }
  pinned(): Ref[] {
    return [...this.lands.values()].flatMap((o) => [
      ...(o.event ? [o.event] : []),
      ...(o.raid ? [o.raid] : []),
    ]);
  }
  hashInto(h: Hasher): void {
    const cs = this.cells();
    h.int(cs.length);
    for (const c of cs) h.int(c).value(this.lands.get(c));
  }
  save(): unknown {
    return this.cells().map((c) => [c, this.lands.get(c)]);
  }
  load(state: unknown): void {
    this.lands.clear();
    for (const [c, o] of (state as [number, Occupied][]) ?? []) this.lands.set(c, o);
  }
}

export function occupationOf(world: World): OccupationStore | null {
  return world.peek<OccupationStore>("war.occupation") ?? null;
}

/** A land taken in war: held by force from now (sim/war/war.ts, where it is taken). */
export function occupy(world: World, cell: number, holder: Ref, from: Ref, year: number): void {
  occupationOf(world)?.begin(cell, holder, from, year);
}

const RELIEF = new Map<string, Float32Array>();
/** The spread of each land's fine ground's heights (m): how well its ground hides those who fight. Kept by world. */
export function reliefOf(g: HomeWorld): Float32Array {
  const key = `${keptKey(g)} ${g.grid.count}`,
    kept = RELIEF.get(key);
  if (kept) return kept;
  const out = new Float32Array(g.grid.count);
  if (isProvinceWorld(g)) {
    const e = g.fine.tectonics.elevation;
    for (let p = 0; p < g.grid.count && p < g.childOffsets.length - 1; p++) {
      let n = 0,
        sum = 0,
        sq = 0;
      for (let k = g.childOffsets[p]!; k < g.childOffsets[p + 1]!; k++) {
        const h = Math.max(0, e[g.children[k]!]!);
        n++;
        sum += h;
        sq += h * h;
      }
      out[p] = n > 1 ? dmath.sqrt(Math.max(0, sq / n - (sum / n) * (sum / n))) : 0;
    }
  }
  if (RELIEF.size >= 16) RELIEF.clear();
  RELIEF.set(key, out);
  return out;
}

/** The year of every land held by force: its resistance grown or put down, told, and thrown off at its height. */
export function occupationYear(ctx: PopulationContext, t: SimTime): void {
  const { world } = ctx,
    store = occupationOf(world);
  if (!store) return;
  const year = yearOfMoment(t),
    realms = politiesOf(world),
    culture = cultureOf(world),
    faiths = beliefOf(world),
    relief = reliefOf(ctx.generated),
    span = ctx.generated.life.people?.body.span ?? 70,
    hosts = new Map<Ref, number>(),
    kits = new Map<Ref, ReturnType<typeof armsOf>>(),
    lore = loreOf(world),
    wars = world.hasStore("war.wars") ? warsOf(world) : null;
  // (A holder's host, a land: what it keeps under arms at home, its standing army or else its guard, shared over its lands;
  // of it, what its wars have called to the field is not posted.)
  const hostOf = (p: Polity) => {
    let h = hosts.get(p.ref);
    if (h === undefined) {
      const kept = lore.get(p.seat, "standing-army")
          ? armsKept(ctx, p).standing
          : fieldedAtPeace(ctx, p) * STRIFE.guard,
        away = wars && wars.fighting(p.ref).length > 0 ? STRIFE.levy : 0;
      hosts.set(p.ref, (h = (kept * (1 - away)) / Math.max(1, p.members.length)));
    }
    return h;
  };
  const kitOf = (p: Polity) => {
    let k = kits.get(p.ref);
    if (!k) kits.set(p.ref, (k = armsOf(ctx, p)));
    return k;
  };
  // (What those who fight bear: the arms of their age as far as their arms were left in their hands, taken from the posted or
  // bought; or the kit of the realm they were taken from, where it still stands to send it. Their fire against the posted's.)
  const armsFor = (holder: Polity, from: Polity | undefined, armed: number): RaidArms => {
    const h = kitOf(holder),
      f = from && from.ended === null && from !== holder ? kitOf(from) : null,
      own = h.bare + armed * Math.max(0, h.power - h.bare),
      power = Math.max(own, f?.power ?? 0),
      fire = Math.max(armed * h.fire, f?.fire ?? 0);
    return {
      ratio: Math.min(1.5, power / Math.max(1e-9, h.power)),
      fire: Math.min(1, fire / Math.max(1e-9, h.power + h.fire)),
    };
  };
  for (const c of store.cells()) {
    const o = store.held(c)!,
      holder = realms.get(o.holder);
    // (No longer theirs, or theirs again: not held by force.)
    if (!holder || holder.ended !== null || realms.of(c) !== holder) {
      store.end(c);
      continue;
    }
    const prov = ctx.provinces.get(c),
      people = prov?.total() ?? 0;
    if (!people) {
      store.end(c);
      continue;
    }
    const here = culture.get(c),
      seat = culture.get(holder.seat),
      strange = here && seat ? 1 - tongueLikeness(here.tongue, seat.tongue) : 0,
      faith = faiths.of(c).faith,
      unbelief = faith && faith !== faiths.of(holder.seat).faith ? 1 : 0,
      // (And torn from its own: how far it counts the realm it was taken from its own (its speech, its faith and the lot it
      // shared under it: rules/folk.ts kinToSeat) past its holder, the more as its "us" reaches past its valley (a nation taken
      // from its own wants back; a valley passed from lord to lord does not), and while that realm stands to go back to.
      // 2026-11-23: before, a land taken from a realm it counted its own chafed only by its holder's tithe and distance, and late
      // in history, when realms had come to count their own as nations, three of forty-four lands taken a century on first light
      // ever rose.)
      from = realms.get(o.from),
      fromWays = from && from.ended === null ? culture.get(from.seat) : undefined,
      kinTo = (w: NonNullable<typeof seat>, seatFaith: Ref | null, years: number) =>
        kinToSeat({
          like: tongueLikeness(here!.tongue, w.tongue),
          sameFaith: faith !== null && faith === seatFaith,
          waysGap:
            here!.traits.reduce((x, v, k) => x + Math.abs(v - w.traits[k]!), 0) /
            Math.max(1, here!.traits.length),
          years,
          span,
        }),
      torn =
        fromWays && here && seat
          ? Math.max(
              0,
              kinTo(fromWays, faiths.of(from!.seat).faith, o.since - from!.founded) -
                kinTo(seat, faiths.of(holder.seat).faith, year - o.since),
            )
          : 0,
      us =
        identityOf(world, c)?.nation ?? identityOf(world, from?.seat ?? holder.seat)?.nation ?? 0,
      grievance = Math.min(
        1,
        realms.discontent(c).level * (0.5 + 0.5 * strange + 0.3 * unbelief) +
          OCCUPYING.torn * torn * us,
      ),
      // (Halls on another world have no ground of their own to hide in: none, not a number that is none. Unread, a land
      // taken there had a resistance that was no number, which no save keeps: the world saved then did not load back.)
      ground = Math.min(1, (relief[c] ?? 0) / OCCUPYING.relief),
      armed = 1 - (holdsOf(world, o.from)[0] ?? 0.5),
      garrison = Math.min(1, hostOf(holder) / Math.max(1, OCCUPYING.garrison * people)),
      was = o.resistance;
    o.resistance =
      Math.round(
        dmath.clamp(
          was +
            OCCUPYING.grow * grievance * (0.5 + ground) * (0.5 + armed) -
            // (A host cows those who waver; a people who count themselves one, aggrieved as one, waver the less: rules/folk.ts.)
            OCCUPYING.quell *
              garrison *
              (1 - 0.5 * ground) *
              (1 - was) *
              (1 - OCCUPYING.sworn * grievance * us),
          0,
          1,
        ) * 1000,
      ) / 1000;
    if (o.resistance > 0.02) o.quiet = year;
    // (Its resistance is grievance its holder's rule reads.)
    const d = realms.discontent(c);
    if (o.resistance > d.level)
      realms.setDiscontent(c, { level: o.resistance, cause: o.event ?? d.cause });
    const tell = (kind: "rose" | "crushed" | "free" | "back") =>
      world.events.emit({
        type: OCCUPATION_EVENTS.insurgency.type,
        subjects: [holder.ref, o.from],
        place: cellRef(0, c),
        causes: [
          ...(d.cause ? [{ ref: d.cause, role: "pressure" as const, weight: 1 }] : []),
          ...(o.event ? [{ ref: o.event, role: "enabler" as const, weight: 0.5 }] : []),
        ],
        data: {
          a: realmName(holder),
          b: realms.get(o.from) ? realmName(realms.get(o.from)!) : "the realm it was taken from",
          kind,
          resistance: o.resistance,
        },
      });
    if (!o.rising && o.resistance >= OCCUPYING.rising) {
      o.rising = true;
      o.event = tell("rose");
    } else if (o.rising && o.resistance < OCCUPYING.rising / 2) {
      o.rising = false;
      o.event = tell("crushed");
    }
    // While it is risen, those who fight fall on the soldiers posted there (sim/war/raids.ts): what it comes to hardens or cows it.
    if (o.rising && o.resistance < OCCUPYING.free) {
      const raid = raidIn(
        ctx,
        holder,
        o.from,
        realms.get(o.from) ? realmName(realms.get(o.from)!) : "the realm it was taken from",
        c,
        o.resistance,
        ground,
        hostOf(holder),
        armsFor(holder, realms.get(o.from), armed),
        o.event,
        t,
      );
      if (raid) {
        o.resistance = Math.round(dmath.clamp(o.resistance + raid.by, 0, 1) * 1000) / 1000;
        o.raid = raid.event;
      }
    }
    // At its height, the land throws off its holder and goes its own way.
    if (o.resistance >= OCCUPYING.free) {
      const own = OCCUPYING.back ? takenBack(ctx, holder, o.from, c) : null,
        freed = tell(own ? "back" : "free");
      realms.leave(holder, c);
      if (own) realms.join(own, c);
      // (And what the holder held only through it is cut off from its seat, and goes its own way as after any land lost:
      // first light, year 300, Aer held a land thirteen years with no land or ship between it and the seat.)
      cutOff(ctx, holder, freed);
      realms.setDiscontent(c, { level: 0, cause: freed });
      store.end(c);
      continue;
    }
    // A generation borne without resisting: held, not occupied.
    if (year - o.quiet >= OCCUPYING.settled) store.end(c);
  }
}

/**
 * The realm a land that throws off its holder goes back to: the one it was taken from, where it still stands beside it (one of its
 * lands the land's neighbour), and is not its holder. Null: none near to take it back, and it goes its own way.
 */
function takenBack(ctx: PopulationContext, holder: Polity, from: Ref, c: number): Polity | null {
  const realms = politiesOf(ctx.world),
    own = realms.get(from),
    grid = ctx.generated.grid;
  if (!own || own.ended !== null || own === holder) return null;
  for (let k = grid.offsets[c]!; k < grid.offsets[c + 1]!; k++)
    if (realms.of(grid.neighbours[k]!) === own) return own;
  return null;
}

/**
 * How far a land has the means to break from its realm, against the seat's answer there (0 … 1; polity.ts SECEDING): none without
 * those who would lead it; else as far as its people bear arms (what the seat's force leaves in their hands) and its ground hides
 * them, cowed by the host the seat keeps there, as a land held by force is (its standing army or guard shared over its lands, less
 * what its wars have called away; a host of OCCUPYING.garrison of its people holds it fully, the less on fine ground).
 */
export function secessionMeans(ctx: PopulationContext, p: Polity, c: number): number {
  const prov = ctx.provinces.get(c),
    people = prov?.total() ?? 0;
  if (!prov || people <= 0 || prov.occupation(OCC.leader) <= 0) return 0;
  const world = ctx.world,
    ground = Math.min(1, (reliefOf(ctx.generated)[c] ?? 0) / OCCUPYING.relief),
    armed = 1 - (holdsOf(world, p.ref)[0] ?? 0.5),
    wars = warsOf(world),
    kept = loreOf(world).get(p.seat, "standing-army")
      ? armsKept(ctx, p).standing
      : fieldedAtPeace(ctx, p) * STRIFE.guard,
    host =
      (kept * (wars && wars.fighting(p.ref).length > 0 ? 1 - STRIFE.levy : 1)) /
      Math.max(1, p.members.length),
    hold = Math.min(1, host / Math.max(1, OCCUPYING.garrison * people)) * (1 - 0.5 * ground);
  return Math.min(1, armed * (0.5 + ground)) * (1 - hold);
}
secedesBy(secessionMeans);
