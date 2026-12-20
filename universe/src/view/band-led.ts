// A band led by a hand (Live a Line's tribe, S6, 2026-11-28): the band of view/band.ts living as it does of itself, with a
// hand on it. Stepped through `LedBand.step`, which reads what the band's own step did (a night come, armfuls brought home,
// fresh ground camped on), and nothing of view/band.ts is changed for it: every band not led lives as it always did.
// A well-fed band has children; a starved one loses its weakest. Seed dug from the grass and eaten by the fire is dropped
// there, and where the band camps again days after, if a wild grain grows in its land, it has come up: the way sowing came
// to people, seen. The hand sends the hunters after a beast, walks the band on at first light to ground it chose, and sends
// the gatherers to the grass. Pure and keyed (the band's own draws); fetched only with Live a Line (tools/lint-rules.ts
// LAZY_ONLY).
import {
  BAND_DAY,
  BETTER_BY,
  bandQuarry,
  wildGame,
  bandHour,
  stepBand,
  type GatheringParty,
  type BandPerson,
  type BandState,
} from "./band.ts";
import {
  MEADOW_H,
  MEADOW_STEP,
  MEADOW_W,
  meadowVisitor,
  type Beast,
  type MeadowState,
} from "./meadow.ts";

/** Seed dropped at a camp comes up so many days after, if so many armfuls were eaten there; found within so far (m). */
const SPROUT_DAYS = 4,
  SPROUT_ARMFULS = 3,
  SPROUT_NEAR = 16;
/** Days running the store stands full (days of food) for a child; empty, for one lost. */
export const FULL = 6;
const FULL_DAYS = 3,
  LEAN_DAYS = 3;
/** The band's hours and reach, as view/band.ts has them: they go out, come home; how far the hunters go (m). */
const OUT = 7.5,
  HOME = 18,
  HUNT_REACH = 64;
/**
 * Settling, once their land sows (2026-11-30): the grain sown on its old camp's ground ripens so many days after; so many
 * homes are raised by it, each a day's work of the band's grown by daylight; a home's room (spread times, m); the days'
 * food its first harvest stores (a full store's).
 */
const RIPE_DAYS = 3,
  HOMES = 3,
  WORK_S = ((HOME - OUT) / 24) * 120,
  HOME_R = 4.2,
  /** Its leaders' hall, raised once its village is founded: so much larger than a home, so many days' work. */
  HALL_R = 5.6,
  HALL_DAYS = 2,
  HARVEST = 6;
/**
 * Its village growing, once founded (2026-12-02, asked: "a settlement that grows by the player's choices"): so many more
 * homes it may raise beyond its first, each room for four more and a child a day the sooner (FULL_DAYS less one, to one);
 * so many fields more it may sow beside the first, each a field's room (m), a day's seed of its store to sow, and so many
 * days' food each time it ripens, reaped by the band itself at first light and sown again.
 */
export const MORE_HOMES = 3,
  MORE_FIELDS = 3;
const FIELD_R = 3.2,
  FIELD_SEED = 0.5,
  FIELD_YIELD = 3,
  HOME_ROOM = 4;
/** Their places about the fire, as view/band.ts lays them (ROOM, ROW): a body's room on a ring, and from ring to ring (m). */
const ROOM = 2.1,
  ROW = 2.6;

/** The i-th of n's place in rings about a fire (view/band.ts ringOf). */
function ringOf(i: number, n: number): { row: number; a: number } {
  for (let row = 0, first = 0; ; row++) {
    const here = Math.min(
      Math.max(1, Math.floor((2 * Math.PI * (3.2 + ROW * row)) / ROOM)),
      n - first,
    );
    if (i < first + here) return { row, a: (2 * Math.PI * (i - first + (row % 2) * 0.5)) / here };
    first += here;
  }
}

/** The same wild game the band can hunt autonomously. */
export const takeable = bandQuarry;

export function nearestGame(
  b: BandState,
  m: MeadowState,
  at = b.camp,
  limit = Infinity,
): Beast | null {
  let best: Beast | null = null;
  for (const q of m.beasts) {
    if (!takeable(m, q) || Math.hypot(q.x - b.camp.x, q.z - b.camp.z) > HUNT_REACH) continue;
    const d = Math.hypot(q.x - at.x, q.z - at.z);
    if (d < limit) {
      best = q;
      limit = d;
    }
  }
  return best;
}

// Once per dawn or arrival, and only if the nearby wild herd is depleted.
export function freshTracks(b: BandState, m: MeadowState): boolean {
  if (b.going || b.kill || b.quarry >= 0 || nearestGame(b, m)) return false;
  const start = Math.floor(b.rnd() * m.kinds.length);
  for (let i = 0; i < m.kinds.length; i++) {
    const kind = (i + start) % m.kinds.length,
      k = m.kinds[kind]!;
    if (k.gone || !wildGame(k)) continue;
    for (let j = 0; j < 12; j++) {
      const angle = b.rnd() * Math.PI * 2,
        d = 26 + b.rnd() * 18,
        x = b.camp.x + d * Math.cos(angle),
        z = b.camp.z + d * Math.sin(angle);
      if (
        Math.abs(x) > MEADOW_W / 2 - 5 ||
        Math.abs(z) > MEADOW_H / 2 - 5 ||
        (m.pond && Math.hypot(x - m.pond.x, z - m.pond.z) < m.pond.r + 4)
      )
        continue;
      if (meadowVisitor(m, kind, x, z)) return true;
      break;
    }
  }
  return false;
}

/**
 * Dry ground about a point to camp on, as view/band.ts campGround finds it: in from the meadow's edge, off the pond, clear
 * of the woods; the nearest such of sixteen keyed tries (the point itself, if none).
 */
function groundNear(
  m: MeadowState,
  rnd: () => number,
  at: { x: number; z: number },
): { x: number; z: number } {
  let best = { x: at.x, z: at.z },
    most = Infinity;
  for (let k = 0; k < 16; k++) {
    const a = rnd() * 2 * Math.PI,
      d = 8 * rnd(),
      x = at.x + Math.sin(a) * d,
      z = at.z + Math.cos(a) * d;
    if (Math.abs(x) > MEADOW_W / 2 - 12 || Math.abs(z) > MEADOW_H / 2 - 10) continue;
    if (m.pond && Math.hypot(x - m.pond.x, z - m.pond.z) < m.pond.r + 6) continue;
    if (m.shrubs.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 3)) continue;
    if (d < most) {
      most = d;
      best = { x, z };
    }
  }
  return best;
}

export class LedBand {
  /** Days running the store has stood full at nightfall, or empty. */
  full = 0;
  lean = 0;
  /** Children born under the hand; people lost to hunger. */
  born = 0;
  lost = 0;
  /** As many as it may grow to (twice what it was). */
  readonly most: number;
  /** Whether a wild grain grows in the land: none, and no seed comes up. */
  readonly grain: boolean;
  /** Where seed was dropped (its camps), on what day, so many armfuls. */
  readonly seed: { x: number; z: number; day: number; n: number }[] = [];
  /** Its gatherers sent to the grass for seed (a wild grain's heads, where one grows), the woods let be. */
  grass = false;
  /** Where it came up (null: not yet). */
  sprouted: { x: number; z: number } | null = null;
  /** The ground the hand chose to walk on to at first light (null: none). */
  walkTo: { x: number; z: number } | null = null;
  /**
   * Settling (its land taught to sow): the band stays where its grain came up; its field there (the day it was sown, and
   * reaped or not); its homes raised about the camp, each so far built (of 1); the one being raised by daylight (-1: none).
   */
  settling = false;
  field: { x: number; z: number; sown: number; reaped: boolean } | null = null;
  homes: { x: number; z: number; yaw: number; r: number; built: number; hall?: boolean }[] = [];
  raising = -1;
  /** Its village founded, its people rise to rule the lands about: its leaders' hall raised (app/line.ts, a realm). */
  rising = false;
  /** Fields its village sowed beside its first, rising: where, their room (m), the day last sown, how often reaped. */
  fields: { x: number; z: number; r: number; sown: number; yields: number }[] = [];
  private readonly leaf: number[] = [];

  party: GatheringParty | null = null;
  pendingMeals = 0;
  herd?: { lineage: number; name: string; day: number; feeds: number };
  tend(b: BandState, m: MeadowState, id: number) {
    const q = m.beasts.find((o) => o.id === id),
      k = q && m.kinds[q.kind];
    if (!q || !k || !["graze", "browse", "peck"].includes(k.feed) || k.tame)
      return "Choose a wild grazer, browser or pecker";
    if (b.going || Math.hypot(q.x - b.camp.x, q.z - b.camp.z) > 46)
      return "Camp within 46 m of the animal";
    if (this.herd && this.herd.lineage !== k.lineage) return "Already tending " + this.herd.name;
    if (this.herd?.day === b.day) return "Feed again tomorrow";
    if (b.food < 1) return "Keep one day of food before feeding";
    b.food -= 0.5;
    this.herd = {
      lineage: k.lineage,
      name: k.name,
      day: b.day,
      feeds: (this.herd?.feeds ?? 0) + 1,
    };
    q.energy = 1;
    if (this.herd.feeds >= 2) {
      k.tame = true;
      if (b.quarry >= 0 && m.beasts.some((o) => o.id === b.quarry && o.kind === q.kind))
        b.quarry = -1;
    }
    return null;
  }
  fishing = false;
  fishBlocked(b: BandState, m: MeadowState): string | null {
    const pond = m.pond;
    if (
      !pond ||
      !m.beasts.some((q) => {
        const k = m.kinds[q.kind]!;
        return k.feed === "swim" && !k.tame;
      })
    )
      return "No wild fish here";
    if (pond.food < 0.3) return "Let the pond recover";
    if (Math.hypot(pond.x - b.camp.x, pond.z - b.camp.z) - pond.r > 36)
      return "Camp within 36 m of shore to fish";
    return this.tripBlocked(b, false) ?? (bandHour(b) + 7 > HOME ? "Start fishing by 11:00" : null);
  }
  fish(b: BandState, m: MeadowState): string | null {
    const why = this.fishBlocked(b, m);
    if (why) return why;
    const p = m.pond!,
      dx = b.camp.x - p.x,
      dz = b.camp.z - p.z,
      r = (p.r + 1.8) / Math.max(0.01, Math.hypot(dx, dz));
    this.party = this.crew(b, p.x + r * dx, p.z + r * dz);
    if (!this.party.ids.length) {
      this.party = null;
      return "Wait for a free gatherer";
    }
    p.food -= 0.3;
    this.fishing = true;
    this.longTrip = false;
    this.tripDay = b.day;
    this.tripHours = 7;
    return null;
  }
  private crew(b: BandState, x: number, z: number): GatheringParty {
    const ids = b.people
      .filter((p) => p.kin === "grown" && !p.hunter && !p.carrying && !p.making && !p.order)
      .sort((a, c) => Math.hypot(a.x - x, a.z - z) - Math.hypot(c.x - x, c.z - z))
      .slice(0, 2)
      .map((p) => p.id);
    return { ids, x, z, returning: false };
  }
  trips = 0;
  tripDay = -1;
  tripHours = 0;
  longTrip = false;

  tripBlocked(b: BandState, long: boolean): string | null {
    const hour = bandHour(b),
      hours = long ? 5 : 2;
    if (b.going) return "Make camp first";
    if (this.tripHours > 0 || this.tripDay === b.day) return "One expedition per day";
    if (hour < OUT || hour + hours > HOME) return "Set out earlier to return before dusk";
    if (long && b.food < 1) return "Pack one day of food for a long trek";
    return null;
  }
  forage(b: BandState, long: boolean): string | null {
    const why = this.tripBlocked(b, long);
    if (why) return why;
    if (long) b.food -= 1;
    this.tripDay = b.day;
    this.longTrip = long;
    this.tripHours = long ? 5 : 2;
    return null;
  }

  constructor(b: BandState, grain: boolean) {
    this.grain = grain;
    this.most = b.people.length * 2;
  }

  /** A step of the band's: what it did read, the hand's part laid on. */
  step(b: BandState, m: MeadowState): void {
    const day = b.day,
      gathered = b.gathered,
      camps = b.camps,
      going = b.going;
    // (Sent to the grass: the woods' leaf is nothing to them this step, so they dig the grass for its seed.)
    // (Settled by its grain: it stays on there, its field sown, its homes raised by daylight.)
    const settled = this.settledAt(b);
    if (settled) {
      b.here = 0;
      this.field ??= { x: this.sprouted!.x, z: this.sprouted!.z, sown: b.day, reaped: false };
      const h = this.homes[this.raising],
        hour = bandHour(b);
      if (h && hour >= OUT && hour < HOME) {
        h.built = Math.min(
          1,
          h.built +
            (MEADOW_STEP * (1 + BETTER_BY * (b.better?.build ?? 0))) /
              (WORK_S * (h.hall ? HALL_DAYS : 1)),
        );
        if (h.built >= 1) {
          this.raising = -1;
          const done = this.homesDone().done;
          b.news.push(
            h.hall
              ? "Its leaders' hall stands by its homes: there they meet to rule the lands about."
              : done >= HOMES
                ? `The band's ${HOMES} homes stand by its grain: they live here now.`
                : `A home is raised by the grain: ${done} of ${HOMES}.`,
          );
        }
      }
    }
    if (this.grass) {
      this.leaf.length = 0;
      for (const s of m.shrubs) {
        this.leaf.push(s.leaf);
        s.leaf = 0;
      }
    }
    const kills = b.kills;
    if (this.tripHours > 0 && !this.party) {
      const r = this.longTrip ? 19 : 8;
      let score = -Infinity,
        x = b.camp.x,
        z = b.camp.z;
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8,
          px = b.camp.x + r * Math.cos(a),
          pz = b.camp.z + r * Math.sin(a);
        if (Math.abs(px) > MEADOW_W / 2 - 3 || Math.abs(pz) > MEADOW_H / 2 - 3) continue;
        const pond = m.pond;
        if (pond && Math.hypot(px - pond.x, pz - pond.z) < pond.r + 3) continue;
        const value = m.shrubs.reduce(
          (best, sh) => Math.max(best, sh.leaf / (1 + Math.hypot(sh.x - px, sh.z - pz))),
          0,
        );
        if (value > score) {
          x = px;
          z = pz;
          score = value;
        }
      }
      this.party = this.crew(b, x, z);
    }
    if (this.party)
      this.party.returning = this.tripHours <= (this.fishing ? 3 : this.longTrip ? 2 : 0.9);
    stepBand(b, m, this.party);
    this.pendingMeals += b.kills - kills;
    if (this.grass) m.shrubs.forEach((s, i) => (s.leaf = this.leaf[i] ?? s.leaf));
    // (Armfuls of the grass's seed eaten by the fire: some of it dropped there.)
    if (this.grass && b.gathered > gathered) {
      const at = this.seed.find((s) => Math.hypot(s.x - b.camp.x, s.z - b.camp.z) < 6);
      if (at) at.n += b.gathered - gathered;
      else this.seed.push({ x: b.camp.x, z: b.camp.z, day: b.day, n: b.gathered - gathered });
    }
    // (Packed up at first light: to the ground the hand chose, if it chose any.)
    if (!going && b.going && this.walkTo) {
      b.going = groundNear(m, b.rnd, this.walkTo);
      this.walkTo = null;
    }
    if (this.tripHours > 0) {
      this.tripHours = Math.max(0, this.tripHours - (MEADOW_STEP * 24) / BAND_DAY);
      if (this.tripHours < 1e-8) {
        this.tripHours = 0;
        this.party = null;
        this.trips++;
        this.pendingMeals++;
        const food =
          (this.fishing ? 2.75 : this.longTrip ? 3.5 : 1.25) *
          (1 + BETTER_BY * (b.better?.gather ?? 0));
        b.food += food;
        b.news.push(
          (this.fishing ? "Fishers returned with " : "Foragers returned with ") +
            food.toFixed(1) +
            " days of food." +
            (this.trips === 2 ? " Shared stores unlocked for feasts." : ""),
        );
        this.fishing = false;
      }
    }
    if (
      b.camps > camps ||
      (bandHour(b) >= OUT && bandHour(b) - (MEADOW_STEP * 24) / BAND_DAY < OUT)
    )
      freshTracks(b, m);
    if (b.camps > camps) this.camped(b);
    if (b.day > day) {
      this.night(b);
      const herd = this.herd;
      if (
        herd &&
        herd.feeds >= 2 &&
        m.beasts.some((q) => m.kinds[q.kind]?.lineage === herd.lineage)
      ) {
        b.food += 0.35;
        b.news.push(herd.name + " herd provided 0.35 days of food.");
      }
    }
  }

  /** At nightfall: a child born to a band long well fed; the weakest lost to a band long starved. */
  private night(b: BandState): void {
    this.full = b.food >= FULL ? this.full + 1 : 0;
    this.lean = b.food <= 0.05 ? this.lean + 1 : 0;
    // (Its own fields, ripe: reaped at first light and sown again.)
    for (const f of this.fields)
      if (b.day - f.sown >= RIPE_DAYS) {
        f.sown = b.day;
        f.yields++;
        const yields = FIELD_YIELD * (1 + BETTER_BY * (b.better?.sow ?? 0));
        b.food += yields;
        b.news.push(
          `A field of the village is reaped and sown again: ${Math.round(yields * 10) / 10} days of food stored.`,
        );
      }
    const fullDays = Math.max(1, FULL_DAYS - this.moreHomes());
    if (this.full >= fullDays && b.people.length < this.most + HOME_ROOM * this.moreHomes()) {
      this.full = 0;
      this.born++;
      const mother = b.people.find((p) => p.kin === "grown" && !p.hunter) ?? b.people[0]!,
        i = b.people.length,
        ring = ringOf(i, i + 1),
        child: BandPerson = {
          id: Math.max(...b.people.map((p) => p.id)) + 1,
          name: "",
          kin: "child",
          hunter: false,
          x: mother.x,
          z: mother.z,
          heading: mother.heading,
          speed: 0,
          doing: "resting",
          target: -1,
          timer: 1,
          carry: 0,
          carrying: null,
          seat: ring.a + 0.12 * (b.rnd() - 0.5),
          row: ring.row,
          phase: b.rnd(),
          making: null,
        };
      b.people.push(child);
      b.news.push(
        `A child is born to the band, fed well these ${fullDays === 1 ? "days" : `${fullDays} days`}: they are ${b.people.length} now.`,
      );
    }
    if (this.lean >= LEAN_DAYS && b.people.length > 4) {
      this.lean = 0;
      this.lost++;
      const weakest =
        b.people.find((p) => p.kin === "old") ??
        b.people.find((p) => p.kin === "child") ??
        b.people.at(-1)!;
      b.people.splice(b.people.indexOf(weakest), 1);
      b.news.push(
        `${weakest.name || (weakest.kin === "old" ? "One of the old" : "A child")} died in the hungry days: the band is ${b.people.length} now.`,
      );
    }
  }

  /** Come to fresh ground: if it is where they dropped seed days since, and a wild grain grows here, it has come up. */
  private camped(b: BandState): void {
    if (!this.grain || this.sprouted) return;
    const old = this.seedNear(b.camp.x, b.camp.z, b.day);
    if (!old) return;
    this.sprouted = { x: old.x, z: old.z };
    b.news.push(
      "Where they camped before, the seed they dropped about the fire has come up: wild grain, growing thick on the old camp's ground.",
    );
  }

  /** Whether it is settling (or rising, its village founded) and camped by its grain (within SPROUT_NEAR), not walking. */
  settledAt(b: BandState): boolean {
    return (
      (this.settling || this.rising) &&
      !!this.sprouted &&
      !b.going &&
      Math.hypot(b.camp.x - this.sprouted.x, b.camp.z - this.sprouted.z) < SPROUT_NEAR
    );
  }

  /** Days until its field is ripe (0: ripe; null: not sown yet, or reaped). */
  ripeIn(b: BandState): number | null {
    const f = this.field;
    return !f || f.reaped ? null : Math.max(0, f.sown + RIPE_DAYS - b.day);
  }

  /** How many homes it has raised, and how many it raises. */
  homesDone(): { done: number; of: number } {
    return { done: this.homes.filter((h) => h.built >= 1 && !h.hall).length, of: HOMES };
  }

  /** Homes raised beyond its first, its village growing. */
  moreHomes(): number {
    return Math.max(0, this.homesDone().done - HOMES);
  }

  /** What its village has grown to, rising: homes beyond its first, fields beyond its first, and the most of each. */
  grown(): { homes: number; fields: number; most: number } {
    return { homes: this.moreHomes(), fields: this.fields.length, most: MORE_HOMES + MORE_FIELDS };
  }

  /**
   * A field sown beside its first, its village growing (by day; a day's seed out of its store): null, or why not. Its
   * ground found as a home's is, clear of all else.
   */
  sowField(b: BandState, m: MeadowState, site?: { x: number; z: number }): string | null {
    if (!this.rising) return "its village sows more fields once it is founded";
    if (!this.settledAt(b)) return "the band is not camped by its grain";
    if (this.fields.length >= MORE_FIELDS) return `its ${MORE_FIELDS} more fields are sown`;
    const hour = bandHour(b);
    if (hour < OUT || hour >= HOME) return "they sow by day";
    if (b.food < FIELD_SEED + 0.5) return "too little in its store to spare the seed";
    const at = this.groundFor(b, m, FIELD_R, site);
    if (!at) return "there is no clear ground about the camp for a field";
    b.food -= FIELD_SEED;
    this.fields.push({ x: at.x, z: at.z, r: FIELD_R * b.spread, sown: b.day, yields: 0 });
    b.news.push(`A new field is sown by the village: it ripens in ${RIPE_DAYS} days.`);
    return null;
  }

  /** Clear ground about the camp for a thing of room `r` (m): the first of a ring of places, as homes are put. */
  private groundFor(
    b: BandState,
    m: MeadowState,
    r0: number,
    site?: { x: number; z: number },
  ): { x: number; z: number; a: number } | null {
    const r = r0 * b.spread,
      ring =
        Math.max(0, ...b.shelters.map((s) => Math.hypot(s.x - b.camp.x, s.z - b.camp.z))) +
        3.4 * b.spread +
        r +
        1;
    for (let k = 0; k < (site ? 1 : 48); k++) {
      const a = site
          ? Math.atan2(site.x - b.camp.x, site.z - b.camp.z)
          : (k * 2.39996) % (2 * Math.PI),
        d = ring + 2 * Math.floor(k / 12) * r,
        x = site?.x ?? b.camp.x + Math.sin(a) * d,
        z = site?.z ?? b.camp.z + Math.cos(a) * d;
      if (site) {
        const range = Math.hypot(x - b.camp.x, z - b.camp.z);
        if (
          !Number.isFinite(range) ||
          range < r + 3 ||
          range > 40 ||
          (this.sprouted && Math.hypot(this.sprouted.x - x, this.sprouted.z - z) < 6 + r)
        )
          continue;
      }
      if (Math.abs(x) > MEADOW_W / 2 - r - 2 || Math.abs(z) > MEADOW_H / 2 - r - 2) continue;
      if (m.pond && Math.hypot(x - m.pond.x, z - m.pond.z) < m.pond.r + r + 2) continue;
      if (m.shrubs.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + r + 1)) continue;
      if (b.shelters.some((s) => Math.hypot(s.x - x, s.z - z) < 3.4 * b.spread + r)) continue;
      if (this.homes.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + r + 1)) continue;
      if (this.fields.some((f) => Math.hypot(f.x - x, f.z - z) < f.r + r + 1)) continue;
      if (this.sprouted && Math.hypot(this.sprouted.x - x, this.sprouted.z - z) < 6 + r) continue;
      return { x, z, a };
    }
    return null;
  }

  /** Its leaders' hall, so far built (of 1; 0: not begun). */
  hallBuilt(): number {
    return this.homes.find((h) => h.hall)?.built ?? 0;
  }

  /**
   * A home begun by the camp (raised by daylight, a day's work): null, or why not. Its ground is the first of a ring of
   * places about the camp past its shelters, in from the meadow's edge, off the pond, clear of the woods, the shelters and
   * the homes raised before: one thing to a piece of ground.
   */
  raise(
    b: BandState,
    m: MeadowState,
    hall = false,
    site?: { x: number; z: number },
  ): string | null {
    if (!this.settledAt(b)) return "the band is not camped by its grain";
    if (this.raising >= 0)
      return `a ${this.homes[this.raising]!.hall ? "hall" : "home"} is being raised already`;
    if (hall && this.homes.some((h) => h.hall)) return "its hall stands";
    if (!hall && this.homesDone().done >= HOMES + (this.rising ? MORE_HOMES : 0))
      return this.rising ? `its village has room for no more homes here` : "its homes stand";
    const r = (hall ? HALL_R : HOME_R) * b.spread,
      ring =
        Math.max(0, ...b.shelters.map((s) => Math.hypot(s.x - b.camp.x, s.z - b.camp.z))) +
        3.4 * b.spread +
        r +
        1;
    for (let k = 0; k < (site ? 1 : 36); k++) {
      const a = site
          ? Math.atan2(site.x - b.camp.x, site.z - b.camp.z)
          : (k * 2.39996) % (2 * Math.PI),
        d = ring + 2 * Math.floor(k / 12) * r,
        x = site?.x ?? b.camp.x + Math.sin(a) * d,
        z = site?.z ?? b.camp.z + Math.cos(a) * d;
      if (site) {
        const range = Math.hypot(x - b.camp.x, z - b.camp.z);
        if (
          !Number.isFinite(range) ||
          range < r + 3 ||
          range > 40 ||
          (this.sprouted && Math.hypot(this.sprouted.x - x, this.sprouted.z - z) < 6 + r)
        )
          continue;
      }
      if (Math.abs(x) > MEADOW_W / 2 - r - 2 || Math.abs(z) > MEADOW_H / 2 - r - 2) continue;
      if (m.pond && Math.hypot(x - m.pond.x, z - m.pond.z) < m.pond.r + r + 2) continue;
      if (m.shrubs.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + r + 1)) continue;
      if (b.shelters.some((s) => Math.hypot(s.x - x, s.z - z) < 3.4 * b.spread + r)) continue;
      if (this.homes.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + r + 1)) continue;
      if (this.fields.some((f) => Math.hypot(f.x - x, f.z - z) < f.r + r + 1)) continue;
      this.homes.push({ x, z, yaw: a + Math.PI, r, built: 0, ...(hall ? { hall } : {}) });
      this.raising = this.homes.length - 1;
      return null;
    }
    return `there is no clear ground about the camp for a ${hall ? "hall" : "home"}`;
  }

  /**
   * Settled by the god's hand (begun at a later stage, 2026-12-01): its grain come up where it camps, its first homes
   * raised and its first harvest in, as one who played to it has; so a village begun at by the hand can grow as one
   * played to it can (before, it had no grain by it and could raise nothing). Nothing done where it settled already.
   */
  settledByHand(b: BandState, m: MeadowState): void {
    if (this.sprouted && this.homesDone().done >= HOMES) return;
    b.going = null;
    this.sprouted ??= { x: b.camp.x + 4 * b.spread, z: b.camp.z };
    for (let k = 0; k < HOMES && this.homesDone().done < HOMES; k++) {
      if (this.raise(b, m) !== null) break;
      this.homes[this.raising]!.built = 1;
      this.raising = -1;
    }
    this.field ??= {
      x: this.sprouted.x,
      z: this.sprouted.z,
      sown: b.day - RIPE_DAYS,
      reaped: true,
    };
  }

  /** Its field reaped, ripe: so many days' food for the band. Null, or why not. */
  reap(b: BandState): string | null {
    const left = this.ripeIn(b);
    if (left === null)
      return this.field ? "its first harvest is in" : "its grain is sown once it camps by it";
    if (left > 0) return `its grain ripens in ${left} ${left === 1 ? "day" : "days"}`;
    const hour = bandHour(b);
    if (hour < OUT || hour >= HOME) return "they reap by day";
    this.field!.reaped = true;
    b.food += HARVEST * (1 + BETTER_BY * (b.better?.sow ?? 0));
    b.news.push("The band reaps its first harvest: grain of its own sowing, stored by its homes.");
    return null;
  }

  /** Seed dropped near a point long enough since, and enough of it, to have come up there. */
  seedNear(x: number, z: number, day: number): { x: number; z: number } | null {
    return (
      this.seed.find(
        (s) =>
          s.n >= SPROUT_ARMFULS &&
          day - s.day >= SPROUT_DAYS &&
          Math.hypot(s.x - x, s.z - z) < SPROUT_NEAR,
      ) ?? null
    );
  }
}

/** The hunters sent after a beast: null, or why they cannot go. */
export function orderHunt(b: BandState, m: MeadowState, id: number): string | null {
  const q = m.beasts.find((x) => x.id === id),
    hour = bandHour(b);
  if (!q) return "it is gone";
  if (b.going) return "the band is walking on";
  if (hour < OUT || hour >= HOME) return "the hunters go out by day";
  if (!b.people.some((p) => p.hunter)) return "the band has no hunters";
  if (b.kill) return "a kill is being cut up";
  if (!takeable(m, q)) return "too great a beast for them to take";
  if (Math.hypot(q.x - b.camp.x, q.z - b.camp.z) > HUNT_REACH) return "too far from the camp";
  if (b.quarry === q.id) return null;
  b.quarry = q.id;
  b.hunts++;
  b.tries++;
  b.chase = 0;
  return null;
}

/**
 * The band told to walk on to ground about a point: it packs up at the next first light, as a band does (view/band.ts's
 * own morning), and walks there. Null, or why it cannot.
 */
export function orderWalk(b: BandState, l: LedBand, x: number, z: number): string | null {
  if (b.going) return "the band is walking on already";
  if (Math.hypot(x - b.camp.x, z - b.camp.z) < 10) return "that is where they are camped";
  if (Math.hypot(x - b.camp.x, z - b.camp.z) > HUNT_REACH * 2.5) return "too far to walk in a day";
  l.walkTo = { x, z };
  // (Long enough here to pack up at the next first light.)
  b.here = Math.max(b.here, 99);
  return null;
}
