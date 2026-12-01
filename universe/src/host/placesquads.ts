// Raids fought in the town (town mode, U17; the round's gap audit: "the gate and raids are log lines only ... a drafted
// person stands at a lot, with no squads and no fight in the town"). The town's own, kept with its place and none of its
// world's:
//
//   Squads. Those the town stands to arms (its call to arms, R9's drafted by name) are formed into squads of neighbours,
//   by where they live, eight at the most to one, each led by the boldest of it in the prime of their years, or by the
//   one you make its leader. Each stands where you post it: at the gate (where the road comes in at the square's side), at
//   the walls' line, at a lot of the town, or with the rest, where the town's own post puts those under arms. Read only
//   where one standing to arms goes to their post (host/place.ts), and only where a squad is posted.
//   The fight at the walls. Raiders come only as the world sends them (U15: a land risen against the realm that holds it by
//   force, falling on the soldiers posted there; host/placeneighbours.ts raidNow at their hour). The squads that stand at
//   the gate or the walls as they come meet them there: their grown run to the gate at the alarm, asleep or not, and are
//   followed in full for the fight only (RAID_FIGHTERS of them at the most); blows begin a few minutes on, the longer the
//   more raiders to each of the town. Who falls is the town's to say, how many never: its world counts the raid's dead of
//   those who rose, and the town's share of them by its people is its count (as U15's page reads it, and a strike's dead
//   are shared). Of those of the town of the years its land's risings draw from, those who fall are those at the walls
//   and the gate first, then the rest under arms, then those out about the gate, then those out of doors, then those at
//   home, and those kept indoors the last; each by a keyed draw within. They fall as the fight ends, told as fallen there,
//   their households grieving; those who fought and lived remember it. A raid the look tools bring has no count of the
//   world's behind it, and none falls in it but as they ask.
//   Keep the young indoors: raiders at the gate are a danger (host/place.ts "raid", from their coming till they are gone
//   and the fight is over), and the raid's page's 🏠 key keeps the young indoors while they are.
// Each order is the town's own, kept in it only (bridge PLACE_KEPT_ORDERS): `place.squad` (where a squad stands) and
// `place.squadLead` (who leads one). Nothing reaches the world: its raids, tallies and dead are its own. Turned off
// (placeRaidFightOn(false); tools/place-ab.ts PLACE_RAIDFIGHT=off), no squad is read and no fight is fought at the walls,
// as before U17.
import { DAY, HOUR, hashString, type Ref, type Stream, type World } from "../kernel/index.ts";
import {
  PLACE_AT,
  placePersonRef,
  placeRaidRef,
  placeSquadsRef,
  type PlaceFight,
  type PlaceInspectSquads,
  type PlaceRaidAnswer,
  type PlaceRaidWalls,
} from "../bridge/index.ts";
import { managedOf, populationContext, townsOf } from "../sim/index.ts";
import type { QueryHandler } from "./host.ts";
import {
  ACT,
  AREA_INDOORS,
  AT,
  PLACE_FIGHT_WAYS as W,
  RAID_FIGHTERS,
  RAID_HOOKS,
  THOUGHT,
  WHY,
  draftedOf,
  leans,
  placeFell,
  placeFightingOf,
  placeIndexOf,
  placeKeptOf,
  placeTemper,
  placesOf,
  type Place,
  type PlaceRaided,
  type PlaceSquads,
  type PlaceWalls,
} from "./place.ts";
import { lotWords, placeDay, placeNamed, placeWho } from "./placeplan.ts";
import { WALLS } from "./placeneighbours.ts";

/** The draws of who falls first among those standing alike: on a stream no registry holds. */
const WALLS_DRAW: Stream = Object.freeze({
  tag: "place.walls",
  version: 1,
  salt: hashString("place.walls#1", 0x3b7d91c5),
});

/** The most of a squad (est.: a street's grown neighbours under arms, a night's watch of four twice over). */
export const SQUAD_MOST = 8;
/**
 * How long after the alarm blows begin at the walls (s, est.: those under arms come to the gate from about the town as the
 * alarm is raised, a walk of a few minutes after their turn; the raiders stand at its edge an hour, RAID_STAYS).
 */
const FIGHT_AFTER = 20 * 60;
/** How long blows go on at the walls, at the least and the most (s, est.: the more raiders to each of the town, the longer). */
const FIGHT_LEAST = 5 * 60,
  FIGHT_MOST = 20 * 60;
/** The most lots of the town a squad can be posted at, offered on its page. */
const LOTS_OFFERED = 6;
/** Raiders drawn at the walls, at the most (host/placeneighbours.ts RAIDERS_DRAWN). */
const RAIDERS_DRAWN = 6;

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;
const clockWords = (t: number): string => {
  const s = ((t % DAY) + DAY) % DAY;
  return `${Math.floor(s / HOUR)}:${String(Math.floor((s % HOUR) / 60)).padStart(2, "0")}`;
};
const minutes = (s: number): string => many(Math.max(1, Math.round(s / 60)), "minute");

/** Whether the place fights raids at its walls (the switch: placeRaidFightOn). */
let wallsOn = true;

/**
 * U17's switch: squads and the fight at the walls lived in the town (true, the game's way), or neither, as before U17
 * (false: tools/place-ab.ts PLACE_RAIDFIGHT=off, to show that what moves a town against one before U17 is this alone).
 */
export function placeRaidFightOn(on: boolean): void {
  wallsOn = on;
  RAID_HOOKS.posts = on ? postsOf : null;
  RAID_HOOKS.fighting = on ? fightingOf : null;
  RAID_HOOKS.squad = on ? squadWords : null;
  WALLS.begin = on ? begin : null;
  WALLS.end = on ? end : null;
  WALLS.drawn = on ? drawnOf : null;
  WALLS.page = on ? pageOf : null;
}

// —— Squads ——————————————————————————————————————————————————————————————————————————————————————————————————————

/** A squad as formed now: who leads it and who is of it (by their places, the leader first), and its post by order. */
export type Squad = {
  readonly lead: number;
  readonly of: readonly number[];
  readonly post: number | null;
};

const FORMED = new WeakMap<Place, { hour: number; of: PlaceSquads | undefined; list: Squad[] }>();

/** One's might in a fight (0 … 1.25): their boldness, and the prime of their years the more (host/placefight.ts's). */
function mightOf(place: Place, i: number): number {
  const age = (place.t / DAY - place.people.born[i]!) / 365;
  return placeTemper(place, i).bold + (age >= 18 && age < 40 ? 0.25 : age < 55 ? 0.1 : 0);
}

/**
 * The town's squads as they stand: those under arms, in the order of their homes' lots (so neighbours stand together),
 * shared out as evenly as can be into squads of SQUAD_MOST at the most; each led by the one you made lead it, else its
 * mightiest. Read afresh where `fresh`, else once an hour at the most.
 */
export function squadsOf(world: World, place: Place, fresh = false): Squad[] {
  const hour = Math.floor(place.t / HOUR),
    was = FORMED.get(place);
  if (!fresh && was && was.hour === hour && was.of === place.squads) return was.list;
  const p = place.people,
    home = (i: number) => place.houses.home[p.house[i]!] ?? AT.square,
    armed: number[] = [];
  for (let i = 0; i < p.n; i++) if (W.armed(place, i)) armed.push(i);
  armed.sort((a, b) => home(a) - home(b) || p.id[a]! - p.id[b]!);
  const n = Math.ceil(armed.length / SQUAD_MOST),
    leads = place.squads?.leads ?? [],
    posts = new Map<number, number>();
  const sq = place.squads?.posts ?? [];
  for (let k = 0; k + 1 < sq.length; k += 2) posts.set(sq[k]!, sq[k + 1]!);
  const list: Squad[] = [];
  let at = 0;
  for (let q = 0; q < n; q++) {
    const size = Math.floor(armed.length / n) + (q < armed.length % n ? 1 : 0),
      of = armed.slice(at, at + size);
    at += size;
    let lead = -1;
    for (const id of leads) {
      const i = of.find((x) => p.id[x] === id);
      if (i !== undefined) {
        lead = i;
        break;
      }
    }
    if (lead < 0)
      for (const i of of)
        if (
          lead < 0 ||
          mightOf(place, i) > mightOf(place, lead) ||
          (mightOf(place, i) === mightOf(place, lead) && p.id[i]! < p.id[lead]!)
        )
          lead = i;
    list.push({
      lead,
      of: [lead, ...of.filter((x) => x !== lead)],
      post: posts.get(p.id[lead]!) ?? null,
    });
  }
  FORMED.set(place, { hour, of: place.squads, list });
  return list;
}

/** Where a squad stands: its post by your order, else where the town's own post puts those under arms (the square). */
function standsAt(world: World, place: Place, q: Squad): number {
  return q.post ?? managedOf(world)?.get(place.town)?.post ?? AT.square;
}
/** Where one stands, said: "at the gate", "at the walls", "at the smithy". */
function atWords(place: Place, lot: number): string {
  return lot === AT.square
    ? "at the gate"
    : lot === AT.walls
      ? "at the walls"
      : `at ${lotWords(place, lot)}`;
}
/** Whether a squad standing there meets raiders as they come: at the gate, or the walls' line where the road comes in. */
const meets = (lot: number): boolean => lot === AT.square || lot === AT.walls;

/** Where each of a squad you posted stands (host/place.ts: read where one standing to arms goes to their post). */
function postsOf(world: World, place: Place): ReadonlyMap<number, number> | null {
  if (!place.squads?.posts.length) return null;
  const out = new Map<number, number>(),
    p = place.people;
  for (const q of squadsOf(world, place))
    if (q.post !== null) for (const i of q.of) out.set(p.id[i]!, q.post);
  return out.size ? out : null;
}

/** What squad one standing to arms is of, said ("in Ada Holt's squad, at the gate"; null: in none). */
function squadWords(world: World, place: Place, i: number): string | null {
  const q = squadsOf(world, place).find((x) => x.of.includes(i));
  if (!q) return null;
  const who =
    q.lead === i ? "leading their squad" : `in ${placeWho(world, place)(q.lead).name}'s squad`;
  return `${who}, ${atWords(place, standsAt(world, place, q))}`;
}

// —— The fight at the walls ————————————————————————————————————————————————————————————————————————————————————————

/** Whether one of a squad can fight now: not abed, held by its justice, broken down, nor in want past standing. */
function canFight(world: World, place: Place, i: number): boolean {
  const p = place.people,
    a = p.act[i]!;
  return (
    p.health[i] !== 1 &&
    p.health[i] !== 2 &&
    a !== ACT.held &&
    a !== ACT.abed &&
    p.why[i] !== WHY.held &&
    p.why[i] !== WHY.labour &&
    p.why[i] !== WHY.broke &&
    W.grown(world, place, i)
  );
}

/**
 * The world's count of the town's fallen in a raid (its tally of those who rose and fell, the town's share of it by its
 * people, as a quake's dead are shared and as U15's page says it), and whether the world told one.
 */
export function wallsToll(
  world: World,
  place: Place,
  r: PlaceRaided,
): { toll: number; told: boolean } {
  const ev = r.event ? world.events.get(r.event as Ref) : undefined,
    dead = (ev?.data as { dead?: [number, number] } | undefined)?.dead;
  if (!dead) return { toll: 0, told: false };
  const ctx = populationContext(world),
    s = ctx.settlements.get(place.town as Ref),
    all = ctx.provinces.get(place.cell)?.total() ?? 0,
    share = s && all > 0 ? Math.min(1, s.population / all) : 0;
  return { toll: Math.max(0, Math.round(dead[1] * share)), told: true };
}

/** Where each stood as the raiders came, as who falls first: the walls, under arms, about the gate, out, home, kept indoors. */
export const STOOD = ["walls", "arms", "gate", "out", "home", "indoors"] as const;

/**
 * Of those of the town of the years its land's risings draw from, the order they fall in: by where each stood (STOOD's),
 * then by a keyed draw. Each with where they stood. Only the first `most` asked: where those who fought at the walls are
 * as many, the rest of the town is not read (they fall first, whatever the rest did).
 */
export function fallOrder(
  world: World,
  place: Place,
  r: PlaceRaided,
  fighters: readonly number[],
  most = Infinity,
): { id: number; stood: number }[] {
  const p = place.people,
    front = new Set(fighters),
    does = new Map<number, number>(),
    out: { id: number; stood: number; d: number }[] = [],
    fights = placeFightingOf(world, place),
    draw = (id: number) => world.rng.unit(WALLS_DRAW, place.key ^ id, r.t, 0),
    byDraw = (a: { d: number; id: number }, b: { d: number; id: number }) =>
      a.d - b.d || a.id - b.id;
  if (most < Infinity) {
    const walls = fighters
      .filter((id) => {
        const i = placeIndexOf(place, id);
        return i >= 0 && fights(i);
      })
      .map((id) => ({ id, stood: 0, d: draw(id) }));
    if (walls.length >= most)
      return walls
        .sort(byDraw)
        .slice(0, most)
        .map(({ id, stood }) => ({ id, stood }));
  }
  // (What each did as the alarm was raised, of those near the square who saw them come: U15's account.)
  for (let q = 0; q + 7 < r.seen.length; q += 8) does.set(r.seen[q]!, r.seen[q + 1]!);
  for (let i = 0; i < p.n; i++) {
    if (!fights(i)) continue;
    const id = p.id[i]!,
      d = does.get(id),
      home = place.houses.home[p.house[i]!],
      kept = placeKeptOf(world, place, i);
    let stood: number;
    if (front.has(id)) stood = 0;
    else if (W.armed(place, i)) stood = 1;
    else if (kept >= 0 && place.areas!.keep[kept]!.area === AREA_INDOORS) stood = 5;
    // (Those who saw them come and did not run indoors: about the gate. PLACE_FIGHT_DOES: 0 flee.)
    else if (d !== undefined && d !== 0) stood = 2;
    else if (d === 0 || (p.at[i] === home && !p.eta[i])) stood = 4;
    else stood = 3;
    out.push({ id, stood, d: draw(id) });
  }
  out.sort((a, b) => a.stood - b.stood || byDraw(a, b));
  return out.slice(0, most).map(({ id, stood }) => ({ id, stood }));
}

/**
 * As raiders are seen at the gate (host/placeneighbours.ts raidNow): the squads that stand at the gate or the walls go to
 * meet them, those of them who can fight (RAID_FIGHTERS at the most), in full for the fight; it is set for a few minutes on,
 * for as long as their numbers make it; who of the town falls in it is said now by where each stands, so many as the world
 * counts (`fall`: the look tools' own count, for a raid they brought with none of the world's behind it). Kept with the raid.
 */
function begin(world: World, place: Place, r: PlaceRaided, fall?: number): void {
  if (!wallsOn) return;
  const p = place.people,
    fighters: number[] = [],
    squads: number[] = [];
  for (const q of squadsOf(world, place, true)) {
    const at = standsAt(world, place, q);
    if (!meets(at)) continue;
    let n = 0;
    for (const i of q.of) {
      if (fighters.length >= RAID_FIGHTERS) break;
      if (!canFight(world, place, i)) continue;
      fighters.push(p.id[i]!);
      n++;
    }
    if (n) squads.push(p.id[q.lead]!, at, n);
  }
  const world0 = wallsToll(world, place, r),
    toll = world0.told ? world0.toll : Math.max(0, Math.round(fall ?? 0)),
    first = toll > 0 ? fallOrder(world, place, r, fighters, toll) : [],
    fell = first.map((x) => x.id),
    stood = first.map((x) => x.stood);
  if (!fighters.length && !fell.length) return;
  const len = Math.round(
      FIGHT_LEAST +
        (FIGHT_MOST - FIGHT_LEAST) * Math.min(1, r.count / Math.max(1, 2 * fighters.length)),
    ),
    at = r.t + FIGHT_AFTER,
    g: PlaceWalls = {
      at,
      len,
      squads,
      fighters,
      toll,
      told: world0.told,
      fell,
      stood,
      done: false,
    };
  r.fight = g;
  WALLS.due?.(place, at + len, r.t);
}

/**
 * Those fighting raiders at the gate now, by their number: the lot they fight at (the square, where the road comes in).
 * From the alarm, as they come to the gate with their squads, till the fight is over: some minutes, never less than two
 * of the place's turns.
 */
const FIGHTING = new WeakMap<PlaceWalls, Map<number, number>>();
function fightingOf(place: Place): ReadonlyMap<number, number> | null {
  const raids = place.towns?.raids;
  if (!raids?.length) return null;
  for (let k = raids.length - 1; k >= 0; k--) {
    const r = raids[k]!,
      g = r.fight;
    if (r.t > place.t) continue;
    if (!g || g.done || place.t >= g.at + g.len) {
      if (r.t + 2 * HOUR < place.t) break;
      continue;
    }
    let m = FIGHTING.get(g);
    if (!m) FIGHTING.set(g, (m = new Map(g.fighters.map((id) => [id, AT.square]))));
    return m.size ? m : null;
  }
  return null;
}

/** The fight at the walls over (its hour come: host/placeneighbours.ts townsDue): those who fell, fallen; the rest remember it. */
function end(world: World, place: Place, t0: number): void {
  const r = place.towns?.raids.find((x) => x.t === t0 && x.fight && !x.fight.done);
  if (!r) return;
  const g = r.fight!;
  g.done = true;
  const fell = new Set(g.fell);
  // (A squad whose leader falls is led on by the next of it who stands, at the post it had.)
  if (place.squads && g.fell.length) {
    const p = place.people,
      posts = [...place.squads.posts],
      leads = [...place.squads.leads];
    for (const q of squadsOf(world, place, true)) {
      if (!fell.has(p.id[q.lead]!)) continue;
      const next = q.of.find((i) => !fell.has(p.id[i]!));
      if (next === undefined) continue;
      const id = p.id[next]!;
      for (let k = 0; k + 1 < posts.length; k += 2) if (posts[k] === p.id[q.lead]) posts[k] = id;
      if (!leads.includes(id)) leads.unshift(id);
    }
    place.squads = { posts, leads: leads.filter((x) => !fell.has(x)).slice(0, 4 * SQUAD_MOST) };
  }
  for (const id of g.fighters) {
    if (fell.has(id)) continue;
    const i = placeIndexOf(place, id);
    if (i >= 0)
      W.remember(
        place,
        i,
        THOUGHT.raided,
        Math.round(-8 * leans(1 - placeTemper(place, i).bold)),
        0,
      );
  }
  // (The fight named among the town's battles only where any fell in it.)
  if (g.fell.length)
    placeFell(
      world,
      place,
      g.fell,
      `the fight at the gate against the raiders from ${r.from}|${placeRaidRef(place.town, r.party)}`,
    );
}

/** The fight at the walls as the view draws it (view/placefight.ts): those who fought, who fell, who led; raiders drawn. */
function drawnOf(world: World, place: Place, r: PlaceRaided): PlaceFight | null {
  const g = r.fight;
  if (!g || !g.fighters.length) return null;
  const fell = new Set(g.fell),
    leads = new Set<number>();
  for (let k = 0; k + 2 < g.squads.length; k += 3) leads.add(g.squads[k]!);
  const n = g.fighters.length;
  return {
    ref: `${placeRaidRef(place.town, r.party)}|walls`,
    // (Drawn from the alarm, as those at the gate run to it: the blows when they are there.)
    at: r.t,
    len: g.at + g.len - r.t,
    lot: AT.square,
    a: 0,
    b: 0,
    down: 0,
    end: "spent",
    stopped: g.len,
    seen: [],
    words: `${many(n, "of the town", "of the town")} meet the raiders from ${r.from} at the gate`,
    walls: {
      visit: r.party,
      raiders: Math.max(1, Math.min(r.count, RAIDERS_DRAWN)),
      blows: g.len,
      fighters: g.fighters.map((id) => ({ id, falls: fell.has(id), lead: leads.has(id) })),
    },
  };
}

/** The fight at the walls on a raid's page: the squads that met them, how it went, and who fell and where each stood. */
function pageOf(
  world: World,
  place: Place,
  r: PlaceRaided | null,
  t: number,
): PlaceRaidWalls | null {
  const squadsRef = placeSquadsRef(place.town),
    who = placeWho(world, place),
    named = placeNamed(world, place),
    refOf = (id: number) => {
      const i = placeIndexOf(place, id);
      return i >= 0 ? who(i).ref : placePersonRef(place.town, id);
    },
    name = (id: number) => named(id) ?? "one gone from the town";
  const g = r?.fight;
  if (!g) {
    // (None fought: said by whether any stood to arms, and where.)
    const list = squadsOf(world, place, true),
      at = list.filter((q) => meets(standsAt(world, place, q))).length;
    return {
      words: [
        r
          ? "No squad stood at the gate or the walls as they came: they fell on the soldiers posted in its land, and none of the town met them."
          : list.length
            ? `${cap(many(list.length, "squad"))} under arms, ${at} of them at the gate or the walls: those meet raiders as they come.`
            : "None of the town stands to arms: no squad would meet raiders at its walls.",
      ],
      squads: [],
      fell: [],
      squadsRef,
    };
  }
  const words: string[] = [],
    over = g.done || t >= g.at + g.len,
    n = g.fighters.length;
  if (n)
    words.push(
      t < g.at
        ? `${cap(many(n, "of the town", "of the town"))} under arms come to the gate with their squads, to meet them at ${clockWords(g.at)}.`
        : !over
          ? `Blows at the gate: ${many(n, "of the town", "of the town")} under arms against the raiders, since ${clockWords(g.at)}.`
          : `${cap(many(n, "of the town", "of the town"))} under arms met them at the gate, ${placeDay(g.at)} at ${clockWords(g.at)}; the fight went on ${minutes(g.len)}.`,
    );
  else
    words.push(
      "No squad stood at the gate or the walls: they fell on the soldiers posted in its land.",
    );
  if (over)
    words.push(
      g.fell.length
        ? `${cap(many(g.fell.length, "of the town", "of the town"))} fell, ${g.told ? "as many as its world counts of the town among the dead of the rising" : "though its world told no count of this raid"}. Who fell was by where each stood: those at the walls and the gate first, those kept indoors the last.`
        : g.told
          ? "None of the town fell: its world counts none of the town among the dead of the rising."
          : "None of the town fell: its world told no count of this raid.",
    );
  const squads: PlaceRaidWalls["squads"][number][] = [];
  for (let k = 0; k + 2 < g.squads.length; k += 3) {
    const lead = g.squads[k]!,
      lot = g.squads[k + 1]!,
      m = g.squads[k + 2]!;
    squads.push({
      id: lead,
      words: `🚩 ${cap(name(lead))}'s squad: ${many(m, "of them", "of them")} ${atWords(place, lot)}`,
      ref: refOf(lead),
    });
  }
  // (Where each who fell stood, as they came: told once they have.)
  const STOOD_WORDS = [
    "Fell at the gate, with their squad",
    "Fell under arms, away from the gate",
    "Fell about the gate, come out at the alarm",
    "Fell out of doors",
    "Fell at home",
    "Fell though kept indoors",
  ];
  return {
    words,
    squads,
    fell: over
      ? g.fell.map((id, k) => ({
          id,
          name: name(id),
          ref: refOf(id),
          words: STOOD_WORDS[g.stood[k] ?? 3] ?? STOOD_WORDS[3]!,
        }))
      : [],
    squadsRef,
  };
}

// —— The squads' page ——————————————————————————————————————————————————————————————————————————————————————————————

/** The lots of the town a squad may be posted at, besides the gate and the walls: its market and buildings, named. */
function lotsOffered(place: Place): number[] {
  const out: number[] = [];
  for (const lot of place.bldgs.lot) {
    if (out.length >= LOTS_OFFERED) break;
    if (lot < 0 || out.includes(lot) || /^lot \d+$/i.test(lotWords(place, lot))) continue;
    out.push(lot);
  }
  return out;
}

/** U17. The squads' page: each squad, who leads it and who is of it, where it stands and what that means as raiders come. */
export function placeSquadsPage(world: World, place: Place): PlaceInspectSquads {
  const list = squadsOf(world, place, true),
    who = placeWho(world, place),
    m = managedOf(world)?.get(place.town),
    arms = !!m?.held.includes("muster"),
    drafted = m?.drafted?.length ? draftedOf(m.drafted) : null,
    p = place.people,
    under = list.reduce((a, q) => a + q.of.length, 0),
    raid = [...(place.towns?.raids ?? [])].reverse().find((r) => r.t <= place.t) ?? null;
  const posts = [
    { key: "gate", label: "🚪 At the gate", lot: AT.square as number | null },
    { key: "walls", label: "🧱 At the walls", lot: AT.walls as number | null },
    ...lotsOffered(place).map((lot) => ({
      key: `lot${lot}`,
      label: `📍 At ${lotWords(place, lot)}`,
      lot: lot as number | null,
    })),
    { key: "rest", label: "↩️ With the rest", lot: null },
  ];
  const muster: PlaceRaidAnswer | null = arms
    ? null
    : {
        key: "arms",
        icon: "🛡️",
        label: "Stand to arms",
        words:
          "A share of its grown stand to arms (the call to arms on the Dangers sheet), and are formed into squads here.",
        on: false,
        order: { type: "place.respond", args: { what: "muster", on: true } },
        undo: null,
        why: null,
      };
  return {
    kind: "squads",
    ref: placeSquadsRef(place.town),
    name: "Squads",
    icon: "🛡️",
    sub: list.length
      ? `${many(list.length, "squad")}, ${many(under, "under arms", "under arms")}`
      : "None under arms",
    words:
      "Those the town stands to arms, formed into squads of neighbours, eight at the most. Each stands where you post it. As raiders come, the squads at the gate or the walls meet them there; and who of the town falls is by where each stands, those at the walls and the gate first.",
    squads: list.map((q) => {
      const at = standsAt(world, place, q),
        lead = who(q.lead);
      return {
        lead: { id: p.id[q.lead]!, name: lead.name, ref: lead.ref },
        n: q.of.length,
        members: q.of.map((i) => {
          const x = who(i),
            told = drafted?.get(p.id[i]!);
          return {
            id: p.id[i]!,
            name: x.name,
            ref: x.ref,
            words:
              i === q.lead
                ? "Leads it"
                : told !== undefined && told !== -9
                  ? `Drafted to stand ${atWords(place, told)}`
                  : p.health[i] === 1 || p.health[i] === 2
                    ? "Abed: fights no one"
                    : "Of it",
          };
        }),
        at: cap(atWords(place, at)),
        post: q.post,
        postKey:
          q.post === null
            ? "rest"
            : q.post === AT.square
              ? "gate"
              : q.post === AT.walls
                ? "walls"
                : `lot${q.post}`,
        words: meets(at)
          ? "Meets raiders at the gate as they come, the first to fight and the first to fall."
          : "Keeps its post as raiders come: it does not meet them, and its own fall after those at the gate.",
      };
    }),
    under,
    muster,
    posts,
    raid: raid
      ? {
          words: `🗡️ ${raid.count} raiders from ${raid.from}, ${placeDay(raid.t)} at ${clockWords(raid.t)}`,
          ref: placeRaidRef(place.town, raid.party),
        }
      : null,
    head:
      place.mode === 2
        ? "Its head runs the town: its squads stand where you post them, and the head posts none of their own."
        : null,
  };
}

/** U17. An order of its squads said for the ledger (host/placepast.ts orderWords). */
export function squadOrderWords(
  world: World,
  place: Place,
  type: string,
  args: Record<string, unknown>,
): string {
  const i = typeof args.lead === "number" ? placeIndexOf(place, args.lead) : -1,
    j = typeof args.person === "number" ? placeIndexOf(place, args.person) : -1,
    name = (k: number) => (k >= 0 ? placeWho(world, place)(k).name : "one gone from the town");
  if (type === "place.squadLead") return `Made ${name(j)} lead their squad`;
  const at = typeof args.at === "number" ? args.at : null;
  return at === null
    ? `Sent ${name(i)}'s squad back to stand with the rest`
    : `Posted ${name(i)}'s squad ${atWords(place, at)}`;
}

/**
 * U17. The town's own orders of its squads, kept in it only (bridge PLACE_KEPT_ORDERS), asked by its page in place of a
 * command:
 * - `place.squad`: { ref: the town, lead: the number of the one who leads it, at: where it stands (PLACE_AT.square, the
 *   gate; PLACE_AT.walls; a lot of the town), or null to stand with the rest }.
 * - `place.squadLead`: { ref, person: one of a squad, made to lead it }.
 * Each answers { ok } or { error: why not }.
 */
export function placeSquadQueries(): Readonly<Record<string, QueryHandler>> {
  const placeOf = (world: World, args: unknown): Place | null => {
    const a = args as { ref?: unknown } | null;
    return (typeof a?.ref === "string" ? placesOf(world)?.get(a.ref) : undefined) ?? null;
  };
  const kept = (place: Place, x: PlaceSquads): void => {
    if (!x.posts.length && !x.leads.length) place.squads = undefined;
    else place.squads = x;
  };
  return {
    "place.squad": (world, args) => {
      const place = placeOf(world, args);
      if (!place) return { error: "no town is kept" };
      if (!wallsOn) return { error: "squads are not kept in this town" };
      const a = args as { lead?: unknown; at?: unknown },
        lead = typeof a.lead === "number" ? a.lead : NaN,
        list = squadsOf(world, place, true),
        q = list.find((x) => place.people.id[x.lead] === lead);
      if (!q) return { error: "no squad is led by them now" };
      const top = townsOf(world).get(place.town)?.next ?? 0;
      if (
        a.at !== null &&
        !(
          a.at === PLACE_AT.square ||
          a.at === PLACE_AT.walls ||
          (typeof a.at === "number" && Number.isInteger(a.at) && a.at >= 0 && a.at < top)
        )
      )
        return { error: "at must be the gate, the walls, one of its lots, or null" };
      const was = place.squads ?? { posts: [], leads: [] },
        posts: number[] = [];
      for (let k = 0; k + 1 < was.posts.length; k += 2)
        if (was.posts[k] !== lead) posts.push(was.posts[k]!, was.posts[k + 1]!);
      if (typeof a.at === "number") posts.push(lead, a.at);
      kept(place, { posts, leads: [...was.leads] });
      return { ok: true };
    },
    "place.squadLead": (world, args) => {
      const place = placeOf(world, args);
      if (!place) return { error: "no town is kept" };
      if (!wallsOn) return { error: "squads are not kept in this town" };
      const a = args as { person?: unknown },
        id = typeof a.person === "number" ? a.person : NaN,
        i = placeIndexOf(place, id),
        list = squadsOf(world, place, true),
        q = i >= 0 ? list.find((x) => x.of.includes(i)) : undefined;
      if (!q) return { error: "they are of no squad now" };
      const was = place.squads ?? { posts: [], leads: [] },
        old = place.people.id[q.lead]!,
        // (The post it had goes with it to its new leader.)
        posts = was.posts.map((x, k) => (k % 2 === 0 && x === old ? id : x)),
        leads = [id, ...was.leads.filter((x) => x !== id && x !== old)].slice(0, 4 * SQUAD_MOST);
      kept(place, { posts, leads });
      return { ok: true };
    },
  };
}

// (Squads and the fight at the walls from the moment this is loaded: host/planet.ts loads it with the town mode's other
// readings.)
placeRaidFightOn(true);
