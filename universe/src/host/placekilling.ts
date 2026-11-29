// Killings inside the town (town mode, U14; asked 2026-11-29: "is there inner city murders thats like displayed in the
// original ... where i can see the reactions of shocked civillians too?"). Classic told a killing as an event (its justice's
// KillEvent: who killed whom, where, and the case it brought) and drew its marks where it happened; here it is lived.
//
// How many. A town's land has a reckoning of what its underworld killed in a year and what of (sim/hand/deaths.ts
// LandKilling, read by host/killings.ts): the killed a year in a million of its people, its groups' war, the racket of the
// one that holds it, its streets' gangs, the crew that works it. Its town's share of that is the town's count: the very
// number its lines die of (host/roster.ts) and its court's cases are of (host/inspect/grave.ts), killedOf(rate, the town's
// people, its key), and for a town kept in part (past PLACE_MOST) its kept share's. Each of the year's killings has a day
// and an hour of its own by its key (killingKey: the j-th of the town's year, the one grave.ts's case j is of). So the town
// lives no killing its land did not reckon, and every one it reckoned on a day the town is lived. One whose day had gone
// before the town was entered, or came while it was away and only matched on return, is among the dead its land's count
// brought it then, unnamed as a killing.
//
// The town's dead are its land's count still. A killing is one of the deaths of the town's own in that count (as those in
// their time are: host/place.ts vitalDay), counted to its year's own, so the year's turn brings as many fewer; and it
// spares the next death in their time vitalDay draws, so the killed are among the dead, not besides them. Where the town
// would have more killed than dead (a year of few deaths drawn), the year's turn brings none and the town is over by the
// difference, as with its own deaths of want; where its people give no one who can kill or be killed (no grown, or every one
// held, abed or going), the killing is not lived and the town is short of it, its dead those in their time. Nothing of it
// reaches the world: the world's count is the world's, and no killing is told to its land.
//
// Who and how, from the people. On the hour, the town's own quarrels first: a brawl set for today between two who hate each
// other (U13: host/placefight.ts), the worse of a long grudge, one long in want who would rob a fuller household. Each
// weighed by how deep the hate (or the want), how bold the one who would kill, and the arms they have to hand (their
// trade's: a hunter's spear, a herder's knife, a smith's hammer; a guard's arms; little else). The worst of them, deep
// enough, is the killing. Else the killing is of its land's underworld, of what its reckoning's draw says it was (the war
// between two groups, the racket, the streets' gangs, the crew: host/killings.ts motiveOf, the same draw as its case's):
// one of the town's young and bold who runs with it kills another such, or the keeper of a shop who would not pay, or one
// the crew wants gone. Else the worst grudge in the town, however shallow.
//
// Each is fought where it happens as a fight with a dead end (host/placefight.ts fight, its kill): those near see it and
// each does by their nature and ties, and remember it the more; the one killed lies where they fell; the one who killed runs
// from it, or is taken by the watch or held by those who stepped in. Fear in the street for days: those within a cry of it
// who did not see it, the more the less bold, and the rest of the town who hear of it, the less (THOUGHT.dread). Kin and
// friends of the one killed grieve (the town's mourning: a household's grief, a friend's death, the burial the next
// morning), and think the worst of the one who killed where the town knows who did it. Known (seen, or taken), they are
// brought before the town's justice as a grave wrong (host/place.ts judge, rules/sentences.ts killGrave: a blood-price, a
// long term, the works, death where the town is managed); unknown, the case stays open. All of it is worked once, at the
// killing, and once a day for the day's share; never in a tick of anyone's. Turned off (placeKillingsOn(false); tools/
// place-ab.ts PLACE_KILLINGS=off), no one is killed in the town, as before U14.
import { DAY, HOUR, YEAR, finish, hashString, mix, type World } from "../kernel/index.ts";
import {
  PLACE_FIGHT_DOES,
  placeCourtRef,
  placeKillingRef,
  placePersonRef,
  type PlaceFightDoes,
  type PlaceFightWitness,
  type PlaceInspectCourt,
  type PlaceInspectKilling,
} from "../bridge/index.ts";
import { FEMALE, OCC } from "../rules/index.ts";
import { politiesOf, populationContext } from "../sim/index.ts";
import {
  factsOf,
  killedOf,
  killingKept,
  killingKey,
  motiveOf,
  motivesOf,
  slainOf,
} from "./killings.ts";
import {
  ACT,
  AT,
  HAP,
  KILL_HOOKS,
  KILL_HOW,
  KILL_HOW_WORDS,
  PLACE_FIGHT_WAYS as W,
  PLACE_KILL_WAYS as K,
  PLACE_MOST,
  REASON,
  THOUGHT,
  TIES,
  VERDICT,
  WRONG,
  cryReach,
  hapTold,
  leans,
  placeIndexOf,
  placeLaw,
  placeTemper,
  placesOf,
  type Place,
  type PlaceKilled,
} from "./place.ts";
import type { QueryHandler } from "./host.ts";
import {
  FIGHT_TIE,
  KILLINGS_DRAWN,
  fight,
  placeAbout,
  placePointOf,
  placeTogether,
  type FightKill,
} from "./placefight.ts";
import { lotWords, placeDay, placeNamed, placeWho } from "./placeplan.ts";

const u = (h: number, n: number): number => finish(mix(h, n), 13) / 4294967296;

/** The hours a killing may come in: from a drawn hour between these, until the late evening (then out of the town's sight). */
const KILL_FROM = 8,
  KILL_LAST = 21,
  KILL_UNTIL = 23;
/** How deep a quarrel of the town's own must run to be the killing before its land's underworld is (est.: a deep hate, bold). */
const OWN_AT = 0.2;
/** How long one must have gone in want to rob another household at the risk of a killing (days). */
const WANT_DAYS = 3;
/** The fear in the street after one is killed: within a cry of it, and heard of (mood, at the boldest half as much). */
const FEAR_NEAR = -8,
  FEAR_HEARD = -3;
/** How young one is a child, who neither kills nor is killed of the town's own quarrels (years, est.). */
const CHILD = 16;
/** How many killings a place keeps the account of: the last so many, each its page. */
const KILLINGS_KEPT = 30;
/** The look tools' killings are numbered from here, past any year's count (placeKillNow). */
const FORCED = 100000;

/** Whether the place's people may be killed (the switch: placeKillingsOn). */
let killingsOn = true;
/** The year a place's killings were last reckoned none for (no reckoning: nothing kept). */
const NONE = new WeakMap<Place, number>();

/**
 * U14's switch: killings in the town (true, the game's way), or none, as before U14 (false: tools/place-ab.ts
 * PLACE_KILLINGS=off, to show that what moves a town against one before U14 is this alone).
 */
export function placeKillingsOn(on: boolean): void {
  killingsOn = on;
  KILL_HOOKS.day = on ? killingsDay : null;
  KILL_HOOKS.due = on ? killingsDue : null;
  KILLINGS_DRAWN.of = on ? placeKillingFights : null;
}

/**
 * How many of a town's people its land's underworld kills in a year, by its reckoning for that year: the town's share of
 * its land's killing, as its lines and its court have it (host/killings.ts killedOf, on the town's people; a town kept in
 * part, its kept share's). 0: no reckoning stands for the year, or it killed none.
 */
export function placeKillingsOfYear(world: World, place: Place, year: number): number {
  const k = killingKept(world, place.cell, year);
  if (!k || !(k.per > 0)) return 0;
  const pop = populationContext(world).settlements.get(place.town as never)?.population ?? 0;
  if (!(pop > 0)) return 0;
  return killedOf(k.per / 1e6, pop > PLACE_MOST ? PLACE_MOST : pop, place.town, year);
}
/** The day of its year (0 …) and the hour of it the j-th of a town's killings of a year comes on, by its key. */
export function placeKillingWhen(
  town: string,
  year: number,
  j: number,
): { day: number; hour: number } {
  const h = hashString(killingKey(town, year, j)) >>> 0;
  return {
    day: Math.floor(u(h, 7) * (YEAR / DAY)),
    hour: KILL_FROM + Math.floor(u(h, 8) * (KILL_LAST - KILL_FROM)),
  };
}

/** At a day's turn: the year's killings reckoned at its first day lived, and those whose day it is set to their hour. */
function killingsDay(world: World, place: Place): void {
  const year = Math.floor(place.t / YEAR),
    today = Math.floor(place.t / DAY);
  let k = place.kills;
  if (!k || k.year !== year) {
    if (!k && NONE.get(place) === year) return;
    const n = placeKillingsOfYear(world, place, year);
    // (None reckoned and none kept: nothing kept still, so a place no killing comes to is told as it was.)
    if (!k && n === 0) {
      NONE.set(place, year);
      return;
    }
    k = place.kills ??= { year, left: [], due: [], spare: 0, seen: [] };
    k.year = year;
    k.left = [];
    const first = year * (YEAR / DAY);
    // (Those whose day had gone before it was lived are its land's, among the dead it brought.)
    const days: [number, number][] = [];
    for (let j = 0; j < n; j++) {
      const d = first + placeKillingWhen(place.town, year, j).day;
      if (d >= today) days.push([d, j]);
    }
    days.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [d, j] of days) k.left.push(d, j);
  }
  // (Today's, each to its hour; one whose day went by unlived, let go.)
  while (k.left.length && k.left[0]! <= today) {
    const [d, j] = k.left.splice(0, 2) as [number, number];
    if (d === today)
      k.due.push(d * DAY + placeKillingWhen(place.town, year, j).hour * HOUR, j, 0, 0, 0);
  }
}

/** Those set to an hour that has come: who kills and who is killed decided then, and done where they are together. */
function killingsDue(world: World, place: Place): void {
  const k = place.kills!,
    d = k.due,
    t = place.t;
  for (let q = 0; q + 4 < d.length;) {
    const from = d[q]!;
    if (t < from) {
      q += 5;
      continue;
    }
    const late = t >= Math.floor(from / DAY) * DAY + KILL_UNTIL * HOUR;
    if (!d[q + 2]) {
      const o = occasionOf(world, place, d[q + 1]!);
      if (!o) {
        // (No one of the town can kill or be killed: not lived.)
        d.splice(q, 5);
        continue;
      }
      d[q + 2] = o.by;
      d[q + 3] = o.of;
      d[q + 4] = o.how;
      // (A brawl turned deadly is fought as the killing, not as blows besides.)
      if (o.how === KILL_HOW.fight) {
        const f = place.fights?.due ?? [];
        for (let x = 0; x + 2 < f.length; x += 3)
          if ((f[x] === o.by && f[x + 1] === o.of) || (f[x] === o.of && f[x + 1] === o.by)) {
            f.splice(x, 3);
            break;
          }
      }
    }
    const i = placeIndexOf(place, d[q + 2]!),
      j = placeIndexOf(place, d[q + 3]!);
    if (i < 0 || j < 0) {
      // (One of the two gone since: chosen anew.)
      d[q + 2] = d[q + 3] = d[q + 4] = 0;
      if (late) d.splice(q, 5);
      else q += 5;
      continue;
    }
    if (!late && !ready(place, i, j, d[q + 4]!)) {
      q += 5;
      continue;
    }
    const [, jj, , , how] = d.splice(q, 5) as [number, number, number, number, number];
    placeKill(world, place, i, j, how, jj, late);
  }
}

/**
 * Whether the two can meet for it now. In a fight, as blows do: together at one lot, about. Else the one to be killed
 * about at a lot (at their home, for a theft), and the one who kills them about: they come upon them there.
 */
function ready(place: Place, i: number, j: number, how: number): boolean {
  const p = place.people;
  if (how === KILL_HOW.fight) return placeTogether(place, i, j);
  if (!placeAbout(place, i) || !placeAbout(place, j) || p.eta[j]) return false;
  const at = p.at[j]!;
  if (at === AT.none || at === AT.walls) return false;
  return how !== KILL_HOW.theft || at === place.houses.home[p.house[j]!];
}

/** One's years now. */
const ageOf = (place: Place, i: number): number => (place.t / DAY - place.people.born[i]!) / 365;
/** Whether one may kill or be killed: grown (and no child), not held by the town's justice, not going already. */
function able(world: World, place: Place, i: number): boolean {
  const p = place.people;
  return (
    W.grown(world, place, i) &&
    ageOf(place, i) >= CHILD &&
    p.act[i] !== ACT.held &&
    !K.going(place, p.id[i]!)
  );
}
/** What one has to hand to kill with, 0 … 1: arms of the watch, a hunter's, a herder's or a maker's tools, else little. */
export function placeArmsOf(place: Place, i: number): number {
  if (W.armed(place, i)) return 1;
  const occ = K.occ(place, i);
  return occ === OCC.forager ? 0.6 : occ === OCC.herder || occ === OCC.crafter ? 0.4 : 0.15;
}
/** How fit one is to run with its land's underworld (0 … 1): young, bold, little bidden, little held by their kin. */
function aptOf(place: Place, i: number): number {
  const T = placeTemper(place, i),
    age = ageOf(place, i),
    young = age < 40 ? 1 : age < 55 ? 0.4 : 0.1;
  // (Most of those its land's underworld kills, and those who kill, are its young men: sim/order/underworld.ts.)
  return (
    young * T.bold * (1 - T.bidden) * (1 - 0.5 * T.kin) * (K.sex(place, i) === FEMALE ? 0.5 : 1)
  );
}
/** How near one is to killing another (0 … 1.5): how deep their hate, how bold they are, what they have to hand. */
function hateOf(place: Place, i: number, j: number): number {
  const hate = Math.max(0, Math.min(1, -W.opinion(place, i, j) / 100));
  return hate * placeTemper(place, i).bold * (0.4 + 0.6 * placeArmsOf(place, i));
}

type Occasion = { by: number; of: number; how: number; score: number };

/**
 * Who kills whom, and of what, for the j-th killing of the year: of the town's own quarrels first, deep enough; else of its
 * land's underworld, as its reckoning's draw says; else the worst grudge in the town (null: no one can).
 */
export function occasionOf(world: World, place: Place, j: number): Occasion | null {
  const p = place.people,
    today = Math.floor(place.t / DAY),
    can: boolean[] = [];
  for (let i = 0; i < p.n; i++) can.push(able(world, place, i));
  let best: Occasion | null = null;
  const take = (o: Occasion) => {
    if (o.score > 0 && (!best || o.score > best.score)) best = o;
  };
  // A brawl set for today, between two who hate each other: the hotter, by half again.
  const due = place.fights?.due ?? [];
  for (let q = 0; q + 2 < due.length; q += 3) {
    if (Math.floor(due[q + 2]! / DAY) !== today) continue;
    const a = placeIndexOf(place, due[q]!),
      b = placeIndexOf(place, due[q + 1]!);
    if (a < 0 || b < 0 || !can[a] || !can[b]) continue;
    for (const [x, y] of [
      [a, b],
      [b, a],
    ] as const)
      take({ by: p.id[x]!, of: p.id[y]!, how: KILL_HOW.fight, score: 1.5 * hateOf(place, x, y) });
  }
  // The worse of a long grudge: each one's ties, those they think least of.
  for (let i = 0; i < p.n; i++) {
    if (!can[i]) continue;
    for (let s = 0; s < TIES; s++) {
      const id = p.tie[i * TIES + s]!;
      if (!id || p.regard[i * TIES + s]! >= 0) continue;
      const v = placeIndexOf(place, id);
      if (v < 0 || !can[v] || W.kin(place, i, v)) continue;
      take({ by: p.id[i]!, of: id, how: KILL_HOW.feud, score: hateOf(place, i, v) });
    }
  }
  // One long in want, with too little at home, who would rob a fuller household and kill the one who stands in the way.
  for (let i = 0; i < p.n; i++) {
    if (!can[i]) continue;
    const want = K.want(place, i);
    if (want < WANT_DAYS || K.held(world, place, p.house[i]!) >= 1) continue;
    const T = placeTemper(place, i),
      h = p.house[i]!;
    let v = -1,
      most = 0;
    for (const x of [h - 1, h + 1]) {
      if (x < 0 || x >= place.houses.n || !place.houses.members[x]) continue;
      const held = K.held(world, place, x);
      if (held >= place.houses.members[x]! && held > most) {
        most = held;
        v = x;
      }
    }
    if (v < 0) continue;
    // (The grown of it who would stand in their way: the boldest.)
    let w = -1;
    for (let q = 0; q < p.n; q++)
      if (
        p.house[q] === v &&
        can[q] &&
        (w < 0 || placeTemper(place, q).bold > placeTemper(place, w).bold)
      )
        w = q;
    if (w >= 0)
      take({
        by: p.id[i]!,
        of: p.id[w]!,
        how: KILL_HOW.theft,
        score:
          Math.min(1, want / 7) * T.bold * (1 - T.bidden) * (0.4 + 0.6 * placeArmsOf(place, i)),
      });
  }
  const own = best as Occasion | null;
  if (own && own.score >= OWN_AT) return own;
  // Of its land's underworld, as its reckoning's draw says (the same draw as its case's: host/inspect/grave.ts).
  const year = Math.floor(place.t / YEAR),
    kept = killingKept(world, place.cell, year),
    realm = politiesOf(world).of(place.cell)?.ref ?? "pol:0:0",
    m = kept ? motiveOf(motivesOf(factsOf(kept, realm)), place.town, year, j).m : null;
  if (m && m !== "road") {
    const how = KILL_HOW[m],
      pick = (score: (i: number) => number, not: readonly number[]): number => {
        let at = -1,
          most = 0;
        for (let i = 0; i < p.n; i++) {
          if (!can[i] || not.some((x) => x === i || W.kin(place, x, i))) continue;
          const s = score(i);
          if (s > most) {
            most = s;
            at = i;
          }
        }
        return at;
      },
      by =
        m === "squad"
          ? pick(
              (i) =>
                (W.armed(place, i) ? 1 : 0.3) *
                placeTemper(place, i).bold *
                placeTemper(place, i).bidden,
              [],
            )
          : pick((i) => aptOf(place, i), []);
    if (by >= 0) {
      const of =
        m === "racket"
          ? // (The keeper of a shop or a trade who would not pay: the thriftiest.)
            pick(
              (i) =>
                K.occ(place, i) === OCC.trader || K.occ(place, i) === OCC.crafter
                  ? 0.1 + placeTemper(place, i).thrifty
                  : 0,
              [by],
            )
          : // (Another of the young and bold who stand near it, the one they think least of the likelier.)
            pick((i) => aptOf(place, i) * (1.5 - W.opinion(place, by, i) / 100), [by]);
      if (of >= 0) return { by: p.id[by]!, of: p.id[of]!, how, score: 1 };
    }
  }
  return own;
}

/** The group of its land's underworld a killing of it was by ("name|page"; "": none, or of the town's own). */
function groupOf(world: World, place: Place, how: number, year: number, j: number): string {
  if (how < KILL_HOW.turf) return "";
  const kept = killingKept(world, place.cell, year),
    realm = politiesOf(world).of(place.cell)?.ref ?? "pol:0:0";
  if (!kept) return "";
  const f = factsOf(kept, realm),
    m = (["turf", "racket", "street", "squad"] as const)[how - KILL_HOW.turf]!,
    { h } = motiveOf(motivesOf(f), place.town, year, j),
    by = slainOf(f, m, h, year, j, null).by;
  return by ? `${by.name}|${by.ref}` : "";
}

/**
 * One of the town kills another, now, where they are (`late`: out of the town's sight, the evening gone): fought as a fight
 * with a dead end, those near seeing it; fear in the street; the one killed dies of it, their kin grieving and thinking the
 * worst of the one who killed them where the town knows who; and the case. Kept, and returned.
 */
export function placeKill(
  world: World,
  place: Place,
  i: number,
  j: number,
  how: number,
  jj: number,
  late = false,
): PlaceKilled {
  const p = place.people,
    year = Math.floor(place.t / YEAR),
    by = p.id[i]!,
    of = p.id[j]!;
  // (They come upon them where they are: the one who kills is there.)
  if (!late && how !== KILL_HOW.fight) {
    p.at[i] = p.to[i] = p.at[j]!;
    p.eta[i] = p.trip[i] = 0;
  }
  const taken: FightKill = { taken: 0 },
    f = fight(world, place, i, j, late, taken),
    saw = new Set<number>();
  for (let q = 0; q + 7 < f.seen.length; q += 8) saw.add(f.seen[q]!);
  // (Known by those who saw it, or by their being taken.)
  const known = taken.taken > 0 || saw.size > 0;
  // (Not taken, they run from it: home, where the place has them next.)
  if (!late && !taken.taken) {
    const home = place.houses.home[p.house[i]!];
    if (home !== undefined && home >= 0) {
      p.at[i] = p.to[i] = home;
      p.eta[i] = p.trip[i] = 0;
    }
  }
  // Fear in the street: within a cry of it, the more the less bold; the rest of the town, told of it, the less.
  const spot = f.lot === AT.none ? null : W.door(world, place, f.lot),
    reach = cryReach(world, place);
  let near = 0,
    heard = 0;
  for (let q = 0; q < p.n; q++) {
    if (q === i || q === j || saw.has(p.id[q]!)) continue;
    const at = spot ? placePointOf(world, place, q) : null,
      close = !!at && !!spot && Math.hypot(at.x - spot.x, at.z - spot.z) <= reach,
      size = (close ? FEAR_NEAR : FEAR_HEARD) * leans(0.5 - placeTemper(place, q).bold / 2);
    W.remember(place, q, THOUGHT.dread, Math.round(size), of);
    if (close) near++;
    else heard++;
  }
  // Their kin (of their household, their mate, parents, children), and the one of them grown to whom a blood-price is paid.
  const kin: number[] = [];
  let heir = 0;
  for (let q = 0; q < p.n; q++)
    if (q !== j && q !== i && W.kin(place, q, j)) {
      kin.push(p.id[q]!);
      if (!heir && p.house[q] === p.house[j] && W.grown(world, place, q)) heir = p.id[q]!;
    }
  // The one killed dies of it: told, their household grieving, buried the next morning (host/place.ts PLACE_KILL_WAYS.die).
  K.die(place, j, known ? by : 0, how);
  const ii = placeIndexOf(place, by);
  // (Those of them who saw it think so already: killSeen.)
  if (known && ii >= 0)
    for (const id of kin) {
      if (saw.has(id)) continue;
      const q = placeIndexOf(place, id);
      if (q >= 0)
        W.reason(place, q, ii, REASON.killed, Math.round(-40 * leans(placeTemper(place, q).kin)));
    }
  // The case: brought where the town knows who did it (taken there, whatever its court's reach), else open.
  let verdict = -1;
  if (known && ii >= 0) {
    const was = place.log.length;
    K.judge(world, place, ii, heir ? placeIndexOf(place, heir) : -1, of, taken.taken > 0);
    const last = place.log.at(-1);
    if (place.log.length > was && last?.what === HAP.judged && last.id === by) verdict = last.b;
  }
  const kills = (place.kills ??= { year, left: [], due: [], spare: 0, seen: [] }),
    x: PlaceKilled = {
      ...f,
      verdict,
      year,
      j: jj,
      how,
      known,
      taken: taken.taken,
      group: groupOf(world, place, how, year, jj),
      near,
      heard,
    };
  // (One of the deaths in their time it stands for: host/place.ts vitalDay spares the next drawn.)
  kills.spare++;
  kills.seen.push(x);
  if (kills.seen.length > KILLINGS_KEPT) kills.seen.splice(0, kills.seen.length - KILLINGS_KEPT);
  return x;
}

/**
 * The look tools only (tools/place-ui-look.ts): the town's next killing brought to now, or one more of the year where none
 * is to come, decided and done at once where the two can meet, so a killing can be watched in a town whose land kills
 * few. Never asked by the game. False: no one of the town can kill or be killed now.
 */
export function placeKillNow(world: World, place: Place): boolean {
  if (!killingsOn) return false;
  const p = place.people,
    year = Math.floor(place.t / YEAR),
    k = (place.kills ??= { year, left: [], due: [], spare: 0, seen: [] }),
    j = k.left.length ? k.left[1]! : FORCED + k.seen.length,
    // (Out of doors, where any is to be seen: the one to be killed where they are, at a lot, about, not walking.)
    out = (v: number) =>
      v >= 0 &&
      placeAbout(place, v) &&
      !p.eta[v] &&
      p.at[v] !== AT.none &&
      p.at[v] !== AT.walls &&
      able(world, place, v),
    o = occasionOf(world, place, j);
  let i = o ? placeIndexOf(place, o.by) : -1,
    v = o ? placeIndexOf(place, o.of) : -1,
    how = o && o.how !== KILL_HOW.fight && o.how !== KILL_HOW.theft ? o.how : KILL_HOW.feud;
  if (!out(v) || i < 0 || !placeAbout(place, i)) {
    // (Its occasion not out of doors now: of those about, the one who thinks worst of another about, not their kin.)
    // (The first hundred out of doors, for a town of thousands: the look tools' only.)
    let most = -Infinity;
    i = v = -1;
    const about: number[] = [];
    for (let a = 0; a < p.n && about.length < 100; a++) if (out(a)) about.push(a);
    for (const a of about) {
      for (const b of about) {
        if (b === a || W.kin(place, a, b)) continue;
        const s = -W.opinion(place, a, b) + placeTemper(place, a).bold;
        if (s > most) {
          most = s;
          i = a;
          v = b;
        }
      }
    }
    how = KILL_HOW.feud;
  }
  if (i < 0 || v < 0) return false;
  if (k.left.length) k.left.splice(0, 2);
  placeKill(world, place, i, v, how, j);
  return true;
}

// —— What is told of it ———————————————————————————————————————————————————————————————————————————————————————————

/** A killing kept, by its year and which of the year's it was (null: none kept). */
export function killingOf(place: Place, year: number, j: number): PlaceKilled | null {
  return place.kills?.seen.find((x) => x.year === year && x.j === j) ?? null;
}
/** The killing one died of, kept (null: none). */
export function killingOfDead(place: Place, id: number): PlaceKilled | null {
  return place.kills?.seen.find((x) => x.b === id) ?? null;
}
/** Those who saw it, read off its account. */
function seenOf(
  x: PlaceKilled,
): { id: number; does: PlaceFightDoes; tie: number; felt: number; by: number }[] {
  const out = [];
  for (let k = 0; k + 7 < x.seen.length; k += 8)
    out.push({
      id: x.seen[k]!,
      does: PLACE_FIGHT_DOES[x.seen[k + 1]!] ?? "watch",
      tie: x.seen[k + 4]!,
      felt: x.seen[k + 5]!,
      by: x.seen[k + 7]!,
    });
  return out;
}

/** Where it was, said. */
function atWords(place: Place, lot: number): string {
  if (lot === AT.none) return "out of the town's sight";
  if (lot === AT.square) return "in the square";
  if (lot === AT.fields) return "out at the fields";
  return `by the door of ${lotWords(place, lot)}`;
}
const clockWords = (t: number): string => {
  const s = ((t % DAY) + DAY) % DAY;
  return `at ${Math.floor(s / HOUR)}:${String(Math.floor((s % HOUR) / 60)).padStart(2, "0")}`;
};
const signed = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(Math.round(x))}`;
/** What each who saw it did, with its sign, said. */
const DOES_WORDS: Readonly<Record<PlaceFightDoes, readonly [string, string]>> = {
  flee: ["😱", "Ran from it"],
  back: ["😨", "Stepped back from it, horrified"],
  watch: ["👀", "Stood and saw it"],
  part: ["✋", "Ran in, too late to stop it"],
  run: ["🏃", "Ran for the watch"],
  guard: ["🛡️", "Came as the watch"],
  tend: ["😢", "Went to the one struck down"],
};
/** What the verdict was, said. */
function verdictWords(v: number, killer: string, of: string): string {
  const m = v & 15;
  return m === VERDICT.fined
    ? `${killer} was brought before the town's justice${of}, and made to pay a blood-price: their household paid a season's food to the household of the one killed.`
    : m === VERDICT.death
      ? `${killer} was brought before the town's justice${of}, and put to death for it.`
      : m === VERDICT.labour
        ? `${killer} was brought before the town's justice${of}, and set to labour at the fields for years.`
        : m === VERDICT.held
          ? `${killer} was brought before the town's justice${of}, and held for years.`
          : `${killer} was brought before the town's justice${of}, and let go: it did not find them guilty, or would not.`;
}
/** Who judges in the town, and how far it reaches, said. */
function lawWords(world: World, place: Place): string {
  const law = placeLaw(world, place),
    who = law.hive
      ? "Its people judge as one."
      : law.justice === 0
        ? "No court of its realm's sits here: the wronged and their kin bring a wrong, and custom settles it, a blood-price before all else."
        : law.justice === 2
          ? "One law for all: a bench of its own hears a wrong, and may find one brought not guilty."
          : "Its ruler's court hears a wrong.",
    reach = `It brings about ${Math.round(Math.min(1, law.reach) * 100)} of a hundred whose wrong is known before it${law.bought > 0.2 ? "; its judges are bought, some of them" : ""}.`;
  return `${who} ${reach}`;
}

/**
 * A killing's page (U14): who, what, where and when; why, as the town knows it; how it went; who saw it, each with what they
 * did and what they made of it; what it cost; the case and its verdict. Told from what the place kept of it.
 */
export function placeKillingPage(
  world: World,
  place: Place,
  ref: string,
): PlaceInspectKilling | null {
  const [year, j] = ref.split(":").slice(-2).map(Number) as [number, number];
  if (!Number.isInteger(year) || !Number.isInteger(j)) return null;
  const x = killingOf(place, year, j);
  if (!x) return null;
  const who = placeWho(world, place),
    named = placeNamed(world, place),
    name = (id: number) => named(id) ?? "one gone from the town",
    refOf = (id: number) => {
      const i = placeIndexOf(place, id);
      return i >= 0 ? who(i).ref : placePersonRef(place.town, id);
    },
    killer = x.known ? name(x.a) : "One the town does not know",
    dead = name(x.b),
    seen = seenOf(x),
    g = x.group ? x.group.split("|") : null,
    lot = x.lot;
  // Why, as the town knows it.
  const why: string[] = [];
  if (!x.known)
    why.push(
      g
        ? `The town says it was ${g[0]}'s doing, as its land's underworld kills; no one saw who.`
        : "No one saw who did it, or why.",
    );
  else if (x.how === KILL_HOW.fight)
    why.push(
      `${killer} and ${dead} could not abide each other, and came to blows that day; ${killer} had the means to hand, and killed them.`,
    );
  else if (x.how === KILL_HOW.feud)
    why.push(
      `${killer} had long held a grudge against ${dead}, and came upon them ${atWords(place, lot)}.`,
    );
  else if (x.how === KILL_HOW.theft)
    why.push(
      `${killer} had gone long in want, and came to rob the household of ${dead}; ${dead} stood in the way.`,
    );
  else if (x.how === KILL_HOW.racket)
    why.push(
      `${dead} would not pay what ${g?.[0] ?? "the group that holds the land"} asks of those who keep a trade; ${killer} runs with it.`,
    );
  else if (x.how === KILL_HOW.squad)
    why.push(
      `${g?.[0] ?? "The crew that works the land"} wanted ${dead} gone, outside any court; ${killer} did it for them.`,
    );
  else
    why.push(
      `${killer} runs with ${g?.[0] ?? "the streets' gangs"}, and ${dead} stood with those against it: ${KILL_HOW_WORDS[x.how] ?? ""}.`,
    );
  // (One of the year's, as its land reckoned them: not one brought on by the look tools.)
  if (x.j < FORCED)
    why.push(
      `One of the ${placeKillingsOfYear(world, place, x.year)} its land's underworld and its quarrels killed of the town in year ${x.year}, as its land reckoned that year.`,
    );
  const count = (d: PlaceFightDoes) => seen.filter((s) => s.does === d).length,
    parts = (
      [
        ["watch", "saw it"],
        ["back", "stepped back from it"],
        ["flee", "ran from it"],
        ["part", "ran in"],
        ["tend", "went to the one struck down"],
        ["run", "ran for the watch"],
        ["guard", "came as the watch"],
      ] as const
    )
      .filter(([d]) => count(d) > 0)
      .map(([d, w]) => `${count(d)} ${w}`);
  const went: string[] =
    lot === AT.none
      ? [`${dead} was killed out of the town's sight, late in the evening, and found there.`]
      : [
          `${killer} struck ${dead} down ${atWords(place, lot)}, and ${dead} died where they fell.`,
          x.taken === 1
            ? `The watch came before ${killer} could get away, and took them.`
            : x.taken === 2
              ? `Those who ran in held ${killer} there for the town's justice.`
              : x.known
                ? `${killer} ran from it, and was known by those who saw it.`
                : "Whoever did it was gone before anyone came.",
          seen.length
            ? `${seen.length} saw it: ${parts.join(", ")}.`
            : "No one was near enough to see it.",
        ];
  const witnesses: PlaceFightWitness[] = seen.map((s) => ({
    id: s.id,
    name: name(s.id),
    ref: refOf(s.id),
    icon: DOES_WORDS[s.does][0],
    does: DOES_WORDS[s.does][1],
    felt: `${
      s.tie === FIGHT_TIE.kinB || s.tie === FIGHT_TIE.kinBoth
        ? "Grieves for their own"
        : s.tie === FIGHT_TIE.friendB
          ? "Grieves for a friend"
          : s.tie === FIGHT_TIE.kinA
            ? "Ashamed, and afraid for their own"
            : s.felt <= -12
              ? "Horrified by it"
              : "Shaken by it"
    } (mood ${signed(s.felt)})${s.by ? `; thinks the worse of ${killer} (${signed(s.by)})` : ""}.`,
    tie:
      s.tie === FIGHT_TIE.kinA || s.tie === FIGHT_TIE.friendA
        ? `${s.tie === FIGHT_TIE.kinA ? "kin" : "a friend"} of ${killer}`
        : s.tie === FIGHT_TIE.kinB || s.tie === FIGHT_TIE.friendB
          ? `${s.tie === FIGHT_TIE.kinB ? "kin" : "a friend"} of ${dead}`
          : s.tie === FIGHT_TIE.kinBoth
            ? "kin of both"
            : "",
  }));
  const cost: string[] = [
    `${dead} is dead; their household mourns them, and buried them the next morning.`,
    ...(x.known ? [`Their kin think the worst of ${killer} for it, for a long while.`] : []),
    ...(seen.length ? [`It weighs on the ${seen.length} who saw it, for weeks.`] : []),
    `Fear in the street for days after: ${x.near} near it, and ${x.heard} more who heard of it.`,
  ];
  const witnessesNamed = seen
    .filter((s) => s.does !== "flee")
    .map((s) => ({ name: name(s.id), ref: refOf(s.id) }));
  const ofWords = ` for the killing of ${dead}`,
    caseWords = !x.known
      ? "No one has been brought before the town's justice: no one saw who did it, and the case stays open."
      : x.verdict < 0
        ? `${killer} was not brought before the town's justice: its court does not reach so far, and ${killer} went free.`
        : `${verdictWords(x.verdict, killer, ofWords)}${witnessesNamed.length ? ` ${witnessesNamed.length} bore witness.` : x.taken ? " They were taken in the act." : ""}`;
  return {
    kind: "killing",
    ref: placeKillingRef(place.town, year, j),
    name: lot === AT.none ? "A killing out of sight" : "A killing in the town",
    icon: "🔪",
    sub: `${dead}, ${placeDay(x.t)} ${clockWords(x.t)}`,
    two: [
      {
        id: x.a,
        name: killer,
        ref: x.known ? refOf(x.a) : null,
        words: x.known
          ? x.taken
            ? "Killed them, and was taken"
            : "Killed them, and ran"
          : "Unknown to the town",
      },
      { id: x.b, name: dead, ref: placePersonRef(place.town, x.b), words: "Was killed" },
    ].filter((r) => r.ref !== null) as PlaceInspectKilling["two"],
    where: atWords(place, lot),
    lot: lot === AT.none ? null : lot,
    when: `${placeDay(x.t)} ${clockWords(x.t)}`,
    went,
    seen: witnesses,
    cost,
    court: {
      words: caseWords,
      ref: x.verdict >= 0 ? refOf(x.a) : null,
    },
    kept: true,
    why,
    case: {
      words: `${lawWords(world, place)} ${caseWords}`,
      witnesses: witnessesNamed,
      ref: x.verdict >= 0 ? refOf(x.a) : null,
    },
    deadRef: placePersonRef(place.town, x.b),
  };
}

/** A killing in a line ("🔪 Ada killed by Tor, day 41 of year 150"), for the lists that name it. */
function lineOf(world: World, place: Place, x: PlaceKilled): string {
  const named = placeNamed(world, place),
    dead = named(x.b) ?? "one of the town",
    by = x.known ? (named(x.a) ?? "one gone from the town") : "a hand unknown";
  return `🔪 ${dead} killed by ${by}, ${placeDay(x.t)}`;
}
/**
 * The killings one of a town's people did, died of, or saw, the latest first, a line each with its page (U14: their page,
 * after their fights). One who killed is named so only where the town knows it.
 */
export function placeKillingsOf(
  world: World,
  place: Place,
  id: number,
): { words: string; ref: string }[] {
  const named = placeNamed(world, place),
    out: { words: string; ref: string }[] = [];
  for (const x of [...(place.kills?.seen ?? [])].reverse()) {
    const ref = placeKillingRef(place.town, x.year, x.j),
      when = placeDay(x.t),
      dead = named(x.b) ?? "one of the town";
    if (x.a === id && x.known) out.push({ words: `🔪 Killed ${dead}, ${when}`, ref });
    else if (x.b === id) out.push({ words: lineOf(world, place, x), ref });
    else {
      const s = seenOf(x).find((q) => q.id === id);
      if (s) out.push({ words: `${DOES_WORDS[s.does][0]} Saw ${dead} killed, ${when}`, ref });
    }
    if (out.length >= 6) break;
  }
  return out;
}
/** U14. The killing one of the dead died of, for their page (null: none kept). */
export function placeDeadKilling(
  world: World,
  place: Place,
  id: number,
): { words: string; ref: string } | null {
  const x = killingOfDead(place, id);
  return x
    ? { words: lineOf(world, place, x), ref: placeKillingRef(place.town, x.year, x.j) }
    : null;
}

/**
 * The town's court (U14): who judges and how far it reaches; its killings, each a key to its page, with what came of it;
 * its other cases of late, the latest first, each a key to the one brought; how many it holds now.
 */
export function placeCourt(world: World, place: Place): PlaceInspectCourt {
  const named = placeNamed(world, place),
    who = placeWho(world, place),
    killings = [...(place.kills?.seen ?? [])].reverse().map((x) => {
      const by = x.known ? (named(x.a) ?? "one gone from the town") : "",
        v = x.verdict;
      return {
        words: `${lineOf(world, place, x)}: ${
          !x.known
            ? "no one brought, the case open"
            : v < 0
              ? `${by} not brought`
              : (v & 15) === VERDICT.fined
                ? `${by} paid a blood-price`
                : (v & 15) === VERDICT.death
                  ? `${by} put to death`
                  : (v & 15) === VERDICT.labour
                    ? `${by} set to labour for years`
                    : (v & 15) === VERDICT.held
                      ? `${by} held for years`
                      : `${by} let go`
        }`,
        ref: placeKillingRef(place.town, x.year, x.j),
      };
    }),
    cases: { words: string; ref: string | null }[] = [];
  for (let k = place.log.length - 1; k >= 0 && cases.length < 20; k--) {
    const x = place.log[k]!;
    if (x.what !== HAP.judged || x.b >> 4 === WRONG.killing) continue;
    const i = placeIndexOf(place, x.id);
    cases.push({
      words: `${named(x.id) ?? "One gone from the town"} ${hapTold(place, x, named)}, ${placeDay(x.t)}`,
      ref: i >= 0 ? who(i).ref : null,
    });
  }
  const held = (place.held?.length ?? 0) / 3;
  return {
    kind: "court",
    ref: placeCourtRef(place.town),
    name: "The town's court",
    icon: "⚖️",
    sub: `${killings.length} ${killings.length === 1 ? "killing" : "killings"} · ${cases.length} other cases of late · ${held} held`,
    words: lawWords(world, place),
    killings,
    cases,
    held,
  };
}

/** The killings of a town's last day, for its view to draw beside its fights (host/placefight.ts placeFights). */
export function placeKillingFights(
  world: World,
  place: Place,
): {
  ref: string;
  at: number;
  len: number;
  lot: number;
  a: number;
  b: number;
  down: number;
  stopped: number;
  seen: { id: number; does: PlaceFightDoes; after: number; to: number }[];
  words: string;
  taken: boolean;
}[] {
  const named = placeNamed(world, place);
  return (place.kills?.seen ?? [])
    .filter((x) => x.lot !== AT.none && x.t >= place.t - DAY)
    .map((x) => {
      const seen = [];
      for (let k = 0; k + 7 < x.seen.length; k += 8)
        seen.push({
          id: x.seen[k]!,
          does: PLACE_FIGHT_DOES[x.seen[k + 1]!] ?? "watch",
          after: x.seen[k + 2]!,
          to: x.seen[k + 3]!,
        });
      return {
        ref: placeKillingRef(place.town, x.year, x.j),
        at: x.t,
        len: x.len,
        lot: x.lot,
        a: x.a,
        b: x.b,
        down: x.b,
        stopped: x.stopped,
        seen,
        words: `${named(x.b) ?? "One of the town"} is killed ${atWords(place, x.lot)}`,
        taken: x.taken > 0,
      };
    });
}

/** The last killing begun, by the town's clock (for its frame: the page asks for its fights when this or a fight's moves). */
export function placeKilledLast(place: Place): number | undefined {
  return place.kills?.seen.at(-1)?.t;
}

/**
 * A town's killings' askings (U14): `place.killTry` { ref }, the look tools' only (placeKillNow: a killing brought to now in
 * the town kept, false where none can be). Its killings are drawn through `place.fights` (host/placefight.ts placeFights).
 */
export function placeKillingQueries(): Readonly<Record<string, QueryHandler>> {
  return {
    "place.killTry": (world, args) => {
      const a = args as { ref?: unknown } | null,
        place = typeof a?.ref === "string" ? placesOf(world)?.get(a.ref) : undefined;
      return place ? placeKillNow(world, place) : false;
    },
  };
}

// (Killings in the town from the moment this is loaded: host/planet.ts loads it with the town mode's other readings.)
placeKillingsOn(true);
