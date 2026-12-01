// Schedules and the town's own kinds of work (town mode, U10; the round's gap audit: "work control is coarse. Six priority
// kinds. No healer, cook or hunter as kinds, no schedules, and no make healer"). Kept with the place in the town only:
// out of its world's commands and its hash, as its history is (U9), and read where the place already decides.
//
// - Hours: each of its people may be given their day an hour at a time, at work, free or asleep, or left as they would.
//   Read at their turn, where the place picks between work, rest and sleep (host/place.ts turnOf): a look in a list of
//   24 bytes, and only where someone of the town has hours set.
// - The town's own kinds of work: healing, who its healer is (chosen where it has none, or theirs is abed or gone); and
//   cooking, who cooks at each household's hearth (read at each day's turn). Each set 1 first, 3 last, or never, or left
//   as they would. Hunting is none of them: no one of a town hunts (its land's foragers do, outside it), so the town has
//   nothing of it to steer.
// - Make healer: their healing set first, and they are the town's healer from now, where its land knows herb-lore.
// - U18 added training (its keepers set to train its beasts) and teaching (who is its teacher): host/placestandins.ts.
//
// Unset, the town decides exactly as it did before them.
import { DAY, type World } from "../kernel/index.ts";
import { PLACE_HOUR_SIGNS, PLACE_OWN_KINDS, type PlaceOwnKind } from "../bridge/index.ts";
import { OCC } from "../rules/index.ts";
import { lifeOf } from "../sim/index.ts";
import type { QueryHandler } from "./host.ts";
import {
  HOURS,
  OWN,
  hourAt,
  hoursOf,
  ownOf,
  placeIndexOf,
  placesOf,
  standinsSet,
  placeTeacher,
  type Place,
} from "./place.ts";

/** What each hour as you set it is called (HOURS'), in a line and on a key. */
export const HOUR_WORDS: readonly string[] = ["as they would", "work", "free", "asleep"];
/** What each of the town's own kinds of work is called, and what it steers, in words. */
export const OWN_NAMES: Readonly<Record<PlaceOwnKind, string>> = {
  healing: "Healing",
  cooking: "Cooking",
  training: "Training",
  teaching: "Teaching",
};
export const OWN_WORDS: Readonly<Record<PlaceOwnKind, string>> = {
  healing:
    "Who is the town's healer: the one set highest, then the one with most hours at it, whenever it chooses one (it has none, or theirs is abed or gone). Never: never its healer.",
  cooking:
    "Who cooks at their household's hearth, from the next day's turn: the one set highest, then the one with most hours at it. Never: only where no one else of their household can.",
  training:
    "A keeper set to it (first, second or third) trains the town's beasts to carry in their hours of work, and wins nothing from the flock meanwhile. Only keepers of the herds can. Never, or as they would: they keep the herds.",
  teaching:
    "Who is the town's teacher: the one set highest, then the most learned. They teach its young in their hours of work, and do none of their own. Never, or as they would: not its teacher.",
};
/** A priority in words (0 never … 3 first; null: as they would). */
export const prioWords = (x: number | null): string =>
  x === null ? "as they would" : (["never", "third", "second", "first"][x] ?? "as they would");

const clock = (h: number): string => `${String(((h % 24) + 24) % 24).padStart(2, "0")}:00`;
/**
 * One's hours in words, each run of an hour's kind from when to when, from midnight ("work 08:00–16:00, asleep 22:00–06:00";
 * a run past midnight told whole), and the rest as they would.
 */
export function hoursWords(signs: string | null): string {
  if (!signs || !/[wfs]/.test(signs)) return "None set: they keep the town's day as they would.";
  const at = (h: number) =>
    Math.max(0, PLACE_HOUR_SIGNS.indexOf(signs.charAt(((h % 24) + 24) % 24)));
  // (Begun at an hour that starts a run, so a run past midnight is one.)
  let start = 0;
  while (start < 24 && at(start) === at(start - 1)) start++;
  if (start === 24) return `${cap(HOUR_WORDS[at(0)]!)} all day.`;
  const runs: string[] = [];
  let rest = false;
  for (let h = start; h < start + 24;) {
    const k = at(h);
    let e = h + 1;
    while (e < start + 24 && at(e) === k) e++;
    if (k === HOURS.as) rest = true;
    else runs.push(`${HOUR_WORDS[k]} ${clock(h)}–${clock(e)}`);
    h = e;
  }
  return `${cap(runs.join(", "))}${rest ? "; as they would at the other hours" : ""}.`;
}
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Whether a string is a day of hours (24 of PLACE_HOUR_SIGNS). */
export const isHours = (x: unknown): x is string =>
  typeof x === "string" && x.length === 24 && [...x].every((c) => PLACE_HOUR_SIGNS.includes(c));

/**
 * One's hours set (a day of PLACE_HOUR_SIGNS; null, or none but ".": let go, as they would). Kept with the place, out of
 * its world's hash.
 */
export function setPlaceHours(place: Place, id: number, signs: string | null): void {
  const row = new Uint8Array(24);
  if (signs) for (let h = 0; h < 24; h++) row[h] = Math.max(0, PLACE_HOUR_SIGNS.indexOf(signs[h]!));
  if (row.some((x) => x !== HOURS.as)) (place.hours ??= new Map()).set(id, row);
  else {
    place.hours?.delete(id);
    if (place.hours && !place.hours.size) place.hours = undefined;
  }
}

/**
 * One's priority at one of the town's own kinds of work set (0 never … 3 first; null: as they would). Healing set anew
 * has the town choose its healer again at its next tick, by what is set now.
 */
export function setPlaceOwn(place: Place, id: number, kind: number, to: number | null): void {
  const shift = 3 * kind,
    was = place.own?.get(id) ?? 0,
    packed =
      (was & ~(7 << shift)) | (to === null ? 0 : (Math.max(0, Math.min(3, to)) + 1) << shift);
  if (packed) (place.own ??= new Map()).set(id, packed);
  else {
    place.own?.delete(id);
    if (place.own && !place.own.size) place.own = undefined;
  }
  if (kind === OWN.healing && ((was >> shift) & 7) !== ((packed >> shift) & 7))
    place.healer = undefined;
  // (U18. Teaching set anew: its teacher chosen again at its next tick, by what is set now.)
  if (((was >> shift) & 7) !== ((packed >> shift) & 7)) standinsSet(place, kind);
}

/** Why one of a place's people could not be made its healer now (null: they could; they are its healer already: null). */
export function healerNot(world: World, place: Place, i: number): string | null {
  const p = place.people;
  if (!place.matched.healer)
    return "Its land knows no herb-lore: the town keeps no healer, and its hurt are tended by their households";
  if ((place.t / DAY - p.born[i]!) / 365 < lifeOf(world).adulthood) return "A child";
  if ((p.sexOcc[i]! & 15) === OCC.dependent) return "They keep no trade";
  if (p.health[i] === 1 || p.health[i] === 2)
    return "Abed: they can be made its healer once they are up";
  return null;
}

/**
 * Make healer (U10): their healing set first, and they the town's healer from now (where it can keep one, and they are
 * up and grown). What stops it, said (null: done).
 */
export function makeHealer(world: World, place: Place, id: number): string | null {
  const i = placeIndexOf(place, id);
  if (i < 0) return "they are gone from the town";
  const not = healerNot(world, place, i);
  if (not) return not;
  setPlaceOwn(place, id, OWN.healing, 3);
  place.healer = id;
  return null;
}

/** What is set for one in the town only, for their page. */
export function placeSet(
  world: World,
  place: Place,
  i: number,
): {
  hours: string | null;
  hoursWords: string;
  own: (number | null)[];
  healer: boolean;
  healerNot: string | null;
  teacher: boolean;
} {
  const id = place.people.id[i]!,
    hours = hoursOf(place, id);
  return {
    hours,
    hoursWords: hoursWords(hours),
    own: PLACE_OWN_KINDS.map((_, k) => ownOf(place, id, k)),
    healer: place.healer === id,
    healerNot: place.healer === id ? null : healerNot(world, place, i),
    teacher: (() => {
      const t = placeTeacher(world, place);
      return t >= 0 && place.people.id[t] === id;
    })(),
  };
}

/** What one's hours say now, in a word, and the run it is of ("asleep", "22:00 to 06:00"; null: none set this hour). */
export function hourNow(
  place: Place,
  id: number,
): { kind: number; from: string; to: string } | null {
  const row = place.hours?.get(id);
  if (!row) return null;
  const h = hourAt(place.t),
    k = row[h]!;
  if (k === HOURS.as) return null;
  let a = h,
    b = h + 1;
  while (a > h - 23 && row[(a - 1 + 24) % 24] === k) a--;
  while (b < a + 24 && row[b % 24] === k) b++;
  return { kind: k, from: clock(a), to: clock(b) };
}

/**
 * The town's own orders, kept in it only (bridge PLACE_KEPT_ORDERS), asked by its page in place of a command:
 * - `place.hours`: { ref: the town, person, hours: a day of PLACE_HOUR_SIGNS, or null to let them go }
 * - `place.own`: { ref, person, kind: "healing" | "cooking", to: 0 never … 3 first, or null as they would }
 * - `place.healer`: { ref, person }
 * Each answers { ok: true } or { error: why not }.
 */
export function placeHoursQueries(): Readonly<Record<string, QueryHandler>> {
  const placeOf = (world: World, args: unknown) => {
    const a = args as { ref?: unknown; person?: unknown } | null,
      place = typeof a?.ref === "string" ? placesOf(world)?.get(a.ref) : undefined;
    if (!place) return { error: "no town is kept" };
    if (typeof a?.person !== "number" || placeIndexOf(place, a.person) < 0)
      return { error: "they are gone from the town" };
    return { place, id: a.person };
  };
  return {
    "place.hours": (world, args) => {
      const at = placeOf(world, args);
      if ("error" in at) return at;
      const hours = (args as { hours?: unknown }).hours;
      if (hours !== null && !isHours(hours)) return { error: "not a day of hours" };
      setPlaceHours(at.place, at.id, hours);
      return { ok: true };
    },
    "place.own": (world, args) => {
      const at = placeOf(world, args);
      if ("error" in at) return at;
      const a = args as { kind?: unknown; to?: unknown },
        kind = PLACE_OWN_KINDS.indexOf(a.kind as PlaceOwnKind);
      if (kind < 0) return { error: "not a kind of the town's own work" };
      if (
        a.to !== null &&
        !(typeof a.to === "number" && Number.isInteger(a.to) && a.to >= 0 && a.to <= 3)
      )
        return { error: "not a priority" };
      setPlaceOwn(at.place, at.id, kind, a.to as number | null);
      return { ok: true };
    },
    "place.healer": (world, args) => {
      const at = placeOf(world, args);
      if ("error" in at) return at;
      const not = makeHealer(world, at.place, at.id);
      return not ? { error: not.charAt(0).toLowerCase() + not.slice(1) } : { ok: true };
    },
  };
}
