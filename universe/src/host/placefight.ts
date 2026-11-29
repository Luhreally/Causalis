// Fights seen on the street (town mode, U13; asked 2026-11-29: "is there inner city murders thats like displayed in the
// original ... regional brawls set up how it is in that game too where i can see the reactions of shocked civillians too?").
// Two of a town's people who cannot abide each other, hot tempers both, come to blows (host/place.ts meetDay, N8: decided
// at the day's turn, of the day's meetings). Till now the blows were told then, at midnight, and nowhere seen. Here they
// are put off to the hour of that day the two are next together, awake, at one lot and neither walking (from a drawn hour
// of the working day: a household at home of an evening, two at one work at it), and fought there and then; or, met
// nowhere by the late evening, fought out of the town's sight.
//
// Fought where they are, those near enough to see it see it: the awake within a street's length of the spot (no further
// than a cry carries in the town now: host/place.ts cryReach), the nearest dozen. What each does is their own nature
// (host/place.ts placeTemper: how bold, how they take being bidden, how close they hold their kin) met by what they are to
// the two (kin, a friend, a rival: their own ties): the timid with no tie to either run from it; the less bold step back
// from it, shocked; the rest stand to watch; the bold, and kin or friends of one bold enough, step in to part them; one who
// takes being bidden to heart runs for the watch where one is kept (O7: a guard's post given by order, someone standing to
// arms); one of the watch among them steps in as the watch. A child runs, or gawks. Its length is the two's tempers; it
// is ended sooner by a parting or the watch come; else one is knocked down where the two are ill matched (their boldness,
// and the prime of their years), or both are spent.
//
// Remembered: the two as blows always were (a memory and a reason against each other), and each who saw it by their nature
// and their ties (THOUGHT.saw: fear for their own, dismay for a friend, disgust at the disorder, fear, or delight at a
// rival's beating or at the show), and kin and friends of one think the worse of the other (REASON.saw), the dutiful of
// both; so it goes on through what the town tells of them (talked: gossip). Told in the log by how it ended, and judged as
// blows were, the case's page naming who saw it. A parting is the fight's and its memory's: no wound came of blows before
// U13, and none comes now; a parting shortens the fight and spares a knocking down, and nothing else of the town's tick
// waits on it.
//
// All of it is worked once, at the fight, never in a tick of anyone's (host/place.ts reads the waiting fights once a tick,
// while any waits). Where this is not loaded, or turned off (placeFightsSeen(false)), blows are remembered, told and judged
// at the day's turn, as before: a place never shown a fight runs as one before U13, its digest the same.
//
// A killing (U14: host/placekilling.ts) is fought here too, as a fight with a "dead" end: quick (a blow that kills does not
// wait on a long struggle, the longer the more the one killed fights back), the one killed left lying, and those who saw it
// moved the more by it (THOUGHT.sawKilled: horror, grief for their own, the dutiful's disgust; and the worse of the one who
// killed, REASON.killed); kin and friends of the one killed who do not run go to them where they lie. The one who killed
// runs from it a few seconds after, unless the watch is there by then (taken), or those who stepped in are (held by them).
// placekilling.ts tells it, and judges it, as a killing; nothing of it is told or judged here as blows.
//
// A brawl at the market with those come from a town the town stands against (U15: host/placeneighbours.ts) is fought here
// too, a pair at a time, the other of each pair one come (FightVisitor): no one of the town, with no ties in it, their
// boldness and might their land's. Those who saw it take their part by what they think of that town's folk (one who cannot
// abide them is glad to see them take it); what the town's own think the worse of is that town's folk, not anyone of it;
// it is told as blows at the market and judged as such, and kept with the brawl (placeneighbours.ts), not here.
import { DAY, HOUR, hashString, type Stream, type World } from "../kernel/index.ts";
import {
  PLACE_FIGHT_DOES,
  PLACE_FIGHT_ENDS,
  placeFightRef,
  placePersonRef,
  type PlaceFight,
  type PlaceFightDoes,
  type PlaceFightWitness,
  type PlaceInspectFight,
} from "../bridge/index.ts";
import { managedOf } from "../sim/index.ts";
import type { QueryHandler } from "./host.ts";
import {
  ACT,
  AT,
  FIGHT_HOOKS,
  FRIEND_AT,
  HAP,
  PLACE_FIGHT_WAYS as W,
  REASON,
  RIVAL_AT,
  THOUGHT,
  VERDICT,
  cryReach,
  leans,
  placeIndexOf,
  placeNote,
  placeTemper,
  placesOf,
  type Place,
  type PlaceFought,
} from "./place.ts";
import { lotWords, placeDay, placeNamed, placeWho } from "./placeplan.ts";

/** The draws of a fight's hour: through the world's Rng, on a stream no registry holds (no part of the ruleset's identity). */
const FIGHT_DRAW: Stream = Object.freeze({
  tag: "place.fight",
  version: 1,
  salt: hashString("place.fight#1", 0x51f1c2a3),
});

/**
 * The hours of the day two who are to come to blows may meet in: from a drawn hour between these (the working day begun,
 * and its evening), until the late evening; met nowhere by then, they come to blows out of the town's sight.
 */
const FIGHT_FROM = 9,
  FIGHT_LAST = 19,
  FIGHT_UNTIL = 22;
/** How far one sees a fight in a street to tell what is happening (m, est.: a street's length between two corners). */
const SIGHT = 40;
/** The most who see one: the nearest so many (est.: a crowd a street holds about two). */
const ONLOOKERS_MOST = 12;
/** How long blows go on between the mildest and the hottest of tempers who come to them (seconds, est.). */
const FIGHT_LEAST = 60,
  FIGHT_MOST = 300;
/** How fast one runs to a fight or for the watch (m/s, est.: a run, not a sprint), and how long a parting takes (s). */
const RUN = 3,
  PART_TAKES = 8;
/** The most who step in to part two. */
const PARTERS = 2;
/** How ill matched two must be for one to be knocked down (their might, 0 … 1.25: boldness and the prime of years). */
const DOWN_GAP = 0.12;
/** How young one is a child, who gawks or runs and never steps in (where their land's own is not read: years, est.). */
const CHILD = 15;
/** How many fights a place keeps the account of: the last so many, each its page. */
const FIGHTS_KEPT = 30;
/** How long a killing takes, against one who does not fight back and one who does (seconds, est.: a blow or a few). */
const KILL_LEAST = 15,
  KILL_MOST = 90;
/** How long after the blow the one who killed runs from it (s, est.): the watch or those who stepped in there by then hold them. */
const FLEE_AFTER = 10;
/**
 * U14. A fight that is a killing (host/placekilling.ts): its end is the one killed (the other of the two), and whether the
 * one who killed was taken, told back here (0: fled; 1 by the watch; 2 held by those who stepped in).
 */
export type FightKill = { taken: number };

/** How a fight ended (bridge PLACE_FIGHT_ENDS' order), and its log line's `b` (host/place.ts BRAWL_TOLD). */
export const FIGHT_END = { spent: 0, parted: 1, down: 2, watch: 3, dead: 4 } as const;
/** What one who saw it is to the two: nothing; kin of the first, of the other, of both; a friend of either; a rival of either. */
export const FIGHT_TIE = {
  none: 0,
  kinA: 1,
  kinB: 2,
  kinBoth: 3,
  friendA: 4,
  friendB: 5,
  rivalA: 6,
  rivalB: 7,
} as const;
/** Those who saw a fight, as its account keeps them (host/place.ts PlaceFought.seen): eight numbers each. */
const SEEN_STRIDE = 8;
/**
 * U15. The other of a pair at blows who is no one of the town (host/placeneighbours.ts): one come from a town it stands
 * against. Their number in the account (-1 less their place among those come), their boldness and might (their land's),
 * the town (its place in the place's names); what each of the town thinks of their town's folk (by their place); and what
 * one of the town comes to think the worse of their town's folk by (by their place, how much: below 0).
 */
export type FightVisitor = {
  readonly id: number;
  readonly bold: number;
  readonly might: number;
  readonly town: number;
  readonly regard: (k: number) => number;
  readonly against: (k: number, by: number) => void;
  /** Those of the town in another pair of the brawl, or seeing one (by their place): none of this one's. */
  readonly busy?: (k: number) => boolean;
};

const draw = (world: World, place: Place, id: number, day: number, k: number): number =>
  world.rng.unit(FIGHT_DRAW, place.key ^ id, day, k);

/** Whether the place reads fights as seen (the switch: placeFightsSeen). */
let seenOn = true;

/**
 * U13's switch: fights seen (true, the game's way), or blows remembered, told and judged at the day's turn as before U13
 * (false: tools/place-ab.ts PLACE_FIGHTS=off, to show that what moves a town against one before U13 is this alone).
 */
export function placeFightsSeen(on: boolean): void {
  seenOn = on;
  FIGHT_HOOKS.blows = on ? blowsLater : null;
  FIGHT_HOOKS.due = on ? fightsDue : null;
}

/** Blows decided at the day's turn put off to that day's hour the two meet (host/place.ts meetDay). */
function blowsLater(world: World, place: Place, i: number, j: number): boolean {
  if (!seenOn) return false;
  const p = place.people,
    day = Math.floor(place.t / DAY),
    hour =
      FIGHT_FROM + Math.floor(draw(world, place, p.id[i]!, day, 0) * (FIGHT_LAST - FIGHT_FROM));
  (place.fights ??= { due: [], seen: [] }).due.push(p.id[i]!, p.id[j]!, day * DAY + hour * HOUR);
  return true;
}

/** Awake and about, as one who can come to blows or see them: not asleep, abed, held, nor at a fire. */
export function placeAbout(place: Place, i: number): boolean {
  return about(place, i);
}
function about(place: Place, i: number): boolean {
  const a = place.people.act[i]!;
  return a !== ACT.sleep && a !== ACT.abed && a !== ACT.held && a !== ACT.brigade;
}

/** Whether the two are together now: at one lot (not the walls' site), neither on the way anywhere, both about. */
export function placeTogether(place: Place, i: number, j: number): boolean {
  return together(place, i, j);
}
function together(place: Place, i: number, j: number): boolean {
  const p = place.people;
  return (
    p.at[i] === p.at[j] &&
    p.at[i] !== AT.walls &&
    p.at[i] !== AT.none &&
    !p.eta[i] &&
    !p.eta[j] &&
    about(place, i) &&
    about(place, j)
  );
}

/** Those put off whose hour has come, fought where the two are together now, or out of sight once the evening is late. */
function fightsDue(world: World, place: Place): void {
  const f = place.fights!,
    d = f.due,
    t = place.t;
  for (let k = 0; k + 2 < d.length;) {
    const from = d[k + 2]!;
    if (t < from) {
      k += 3;
      continue;
    }
    const i = placeIndexOf(place, d[k]!),
      j = placeIndexOf(place, d[k + 1]!),
      late = t >= Math.floor(from / DAY) * DAY + FIGHT_UNTIL * HOUR;
    // (One of the two gone from the town since: no blows.)
    if (i < 0 || j < 0) {
      d.splice(k, 3);
      continue;
    }
    if (!late && !together(place, i, j)) {
      k += 3;
      continue;
    }
    d.splice(k, 3);
    fight(world, place, i, j, late);
  }
}

/** Where one of the place's people is now, metres from its square, as its lots lie (null: nowhere it reads). */
export function placePointOf(
  world: World,
  place: Place,
  i: number,
): { x: number; z: number } | null {
  return pointOf(world, place, i);
}
function pointOf(world: World, place: Place, i: number): { x: number; z: number } | null {
  const p = place.people,
    here = lotPoint(world, place, p.at[i]!, i);
  if (!p.eta[i] || !p.trip[i]) return here;
  const there = lotPoint(world, place, p.to[i]!, i);
  if (!here || !there) return here ?? there;
  const k = 1 - p.eta[i]! / p.trip[i]!;
  return { x: here.x + (there.x - here.x) * k, z: here.z + (there.z - here.z) * k };
}
function lotPoint(
  world: World,
  place: Place,
  lot: number,
  i: number,
): { x: number; z: number } | null {
  if (lot === AT.fields) return W.field(world, place, i);
  if (lot === AT.walls) return null;
  return W.door(world, place, lot);
}

/** What one is to another: kin 3, a friend 2, a rival -1, nothing 0 (their own ties). */
function sideOf(place: Place, o: number, x: number): number {
  if (W.kin(place, o, x)) return 3;
  const r = W.opinion(place, o, x);
  return r >= FRIEND_AT ? 2 : r <= RIVAL_AT ? -1 : 0;
}
function tieOf(sa: number, sb: number): number {
  if (sa === 3 && sb === 3) return FIGHT_TIE.kinBoth;
  if (sa > 0 && sa >= sb) return sa === 3 ? FIGHT_TIE.kinA : FIGHT_TIE.friendA;
  if (sb > 0) return sb === 3 ? FIGHT_TIE.kinB : FIGHT_TIE.friendB;
  if (sa < 0) return FIGHT_TIE.rivalA;
  if (sb < 0) return FIGHT_TIE.rivalB;
  return FIGHT_TIE.none;
}

/** One's might in blows (0 … 1.25): their boldness, and the prime of their years the more. */
function mightOf(place: Place, i: number): number {
  const age = (place.t / DAY - place.people.born[i]!) / 365;
  return placeTemper(place, i).bold + (age >= 18 && age < 40 ? 0.25 : age < 55 ? 0.1 : 0);
}

/**
 * One who saw it: what they did and how soon, where they made for, and what they made of it (what it moved their mood by,
 * whom they think the worse of and by how much), by their nature and their ties to the two.
 */
type Seen = {
  k: number;
  far: number;
  does: PlaceFightDoes;
  after: number;
  to: number;
  tie: number;
  felt: number;
  ill: number;
  by: number;
};

/**
 * Two come to blows now, where they are (`unseen`: out of the town's sight): those near enough see it and each does by
 * their nature and ties; it is remembered, told and judged.
 */
export function fight(
  world: World,
  place: Place,
  i: number,
  j: number,
  unseen = false,
  /** U14: a killing (`j` killed by `i`), its taking told back in it; null: blows. */
  kill: FightKill | null = null,
  /** U15: the other one come from a town it stands against (`j` then -1), kept by the brawl; null: two of the town. */
  visitor: FightVisitor | null = null,
): PlaceFought {
  const p = place.people,
    t = place.t,
    ti = placeTemper(place, i),
    tj = visitor ? { ...ti, bold: visitor.bold } : placeTemper(place, j),
    jid = visitor ? visitor.id : p.id[j]!;
  // (The two remember it, and think the worse of each other, as blows always were: host/place.ts meetDay. Not a killing's:
  // one of them is gone. One come from elsewhere: the one of the town remembers it, and thinks the worse of their town.)
  if (visitor) {
    W.remember(place, i, THOUGHT.brawl, -10 * leans(1 - ti.sociable), 0);
    visitor.against(i, -6);
  } else if (!kill)
    for (const [a, b, ta] of [
      [i, j, ti],
      [j, i, tj],
    ] as const) {
      W.remember(place, a, THOUGHT.brawl, -10 * leans(1 - ta.sociable), p.id[b]!);
      W.reason(place, a, b, REASON.blows, -6);
    }
  const lot = unseen ? AT.none : p.at[i]!,
    spot = lot === AT.none ? null : lotPoint(world, place, lot, i),
    len0 = kill
      ? Math.round(KILL_LEAST + (KILL_MOST - KILL_LEAST) * tj.bold)
      : Math.round(FIGHT_LEAST + (FIGHT_MOST - FIGHT_LEAST) * ((ti.bold + tj.bold) / 2)),
    seen: Seen[] = [];
  let stopped = len0,
    end: number = FIGHT_END.spent,
    down = 0;
  if (spot) {
    // Those near enough to see it: awake, within a street's length and a cry, the nearest first.
    const reach = Math.min(SIGHT, cryReach(world, place)),
      near: { k: number; far: number }[] = [];
    for (let k = 0; k < p.n; k++) {
      if (k === i || k === j || !about(place, k) || visitor?.busy?.(k)) continue;
      const at = pointOf(world, place, k);
      if (!at) continue;
      const far = Math.hypot(at.x - spot.x, at.z - spot.z);
      if (far <= reach) near.push({ k, far });
    }
    near.sort((a, b) => a.far - b.far || a.k - b.k);
    const post = managedOf(world)?.get(place.town)?.post,
      // (A watch is kept where a guard's post is given and someone stands to arms: O7.)
      armed: number[] = [];
    if (post !== undefined) for (let k = 0; k < p.n; k++) if (W.armed(place, k)) armed.push(k);
    let parters = 0,
      ran = -1;
    for (const { k, far } of near.slice(0, ONLOOKERS_MOST)) {
      const T = placeTemper(place, k),
        sa = sideOf(place, k, i),
        // (One come from elsewhere: no kin or friend of anyone here; a rival of one who cannot abide their town's folk.)
        sb = visitor ? (visitor.regard(k) <= RIVAL_AT ? -1 : 0) : sideOf(place, k, j),
        side = Math.max(sa, sb),
        grown = W.grown(world, place, k) && (t / DAY - p.born[k]!) / 365 >= CHILD;
      let does: PlaceFightDoes;
      if (armed.includes(k) && grown) does = "guard";
      else if (!grown) does = T.bold >= 0.6 && side <= 0 ? "watch" : side >= 3 ? "back" : "flee";
      else if (
        parters < PARTERS &&
        ((side >= 2 && T.bold >= 0.4) || T.bold >= 0.8) &&
        !(sa < 0 && sb < 0)
      )
        does = "part";
      else if (ran < 0 && armed.length && T.bidden >= 0.5) does = "run";
      else if (T.bold < 0.3 && side <= 0) does = "flee";
      else if (T.bold < 0.5) does = "back";
      else does = "watch";
      if (does === "part") parters++;
      if (does === "run") ran = k;
      const step = does === "part" || does === "guard" ? far / RUN : 2 + 6 * (1 - T.bold);
      seen.push({
        k,
        far,
        does,
        after: Math.round(does === "part" || does === "guard" ? 1 + 2 * (1 - T.bold) : step),
        to:
          does === "flee"
            ? (place.houses.home[p.house[k]!] ?? lot)
            : does === "run"
              ? (post ?? lot)
              : lot,
        tie: tieOf(sa, sb),
        felt: 0,
        ill: 0,
        by: 0,
      });
    }
    // (The watch called: one of those standing to arms comes from the post, the one nearest it, unless one is here.)
    if (ran >= 0 && !seen.some((s) => s.does === "guard")) {
      const runner = seen.find((s) => s.k === ran)!,
        at = W.door(world, place, post!),
        from = at ? pointOf(world, place, ran) : null,
        toPost = at && from ? Math.hypot(at.x - from.x, at.z - from.z) : SIGHT;
      let g = -1,
        gFar = Infinity;
      for (const k of armed) {
        if (k === i || k === j || !about(place, k)) continue;
        const q = pointOf(world, place, k),
          d = q && at ? Math.hypot(q.x - at.x, q.z - at.z) : Infinity;
        if (d < gFar) {
          gFar = d;
          g = k;
        }
      }
      if (g >= 0) {
        const q = pointOf(world, place, g)!,
          back = Math.hypot(q.x - spot.x, q.z - spot.z),
          sets = runner.after + Math.round((toPost + gFar) / RUN);
        seen.push({
          k: g,
          far: back,
          does: "guard",
          after: sets,
          to: lot,
          tie: tieOf(sideOf(place, g, i), sideOf(place, g, j)),
          felt: 0,
          ill: 0,
          by: 0,
        });
      }
    }
    // How it ended: a parting or the watch, where either came before the two were spent; else one knocked down where
    // they were ill matched, or both spent. A killing: the one killed, the one who killed taken where the watch or those
    // who stepped in came before they ran.
    for (const s of seen) {
      if (s.does !== "part" && s.does !== "guard") continue;
      const at = Math.round(s.after + s.far / RUN + PART_TAKES);
      if (kill) {
        if (at <= len0 + FLEE_AFTER && kill.taken !== 1) kill.taken = s.does === "guard" ? 1 : 2;
        continue;
      }
      if (at < stopped) {
        stopped = at;
        end = s.does === "guard" ? FIGHT_END.watch : FIGHT_END.parted;
      }
    }
    if (kill) {
      end = FIGHT_END.dead;
      down = p.id[j]!;
      // (Kin and friends of the one killed who do not run go to them where they lie.)
      for (const s of seen)
        if (
          (s.tie === FIGHT_TIE.kinB ||
            s.tie === FIGHT_TIE.friendB ||
            s.tie === FIGHT_TIE.kinBoth) &&
          (s.does === "part" || s.does === "watch" || s.does === "back")
        ) {
          s.does = "tend";
          s.to = lot;
        }
    } else if (end === FIGHT_END.spent) {
      const mi = mightOf(place, i),
        mj = visitor ? visitor.might : mightOf(place, j);
      if (Math.abs(mi - mj) >= DOWN_GAP) {
        end = FIGHT_END.down;
        down = mi < mj ? p.id[i]! : jid;
      }
    }
    // What each who saw it made of it, and remembers: by their ties to the two, else by their nature. A killing's, the
    // more (U14).
    for (const s of seen) {
      if (kill) {
        killSeen(place, s, i, j);
        continue;
      }
      const T = placeTemper(place, s.k),
        { tie } = s,
        other =
          tie === FIGHT_TIE.kinA || tie === FIGHT_TIE.friendA
            ? j
            : tie === FIGHT_TIE.kinB || tie === FIGHT_TIE.friendB
              ? i
              : -1;
      if (tie === FIGHT_TIE.kinA || tie === FIGHT_TIE.kinB) {
        // (Afraid for their own, and the worse of the one who struck them.)
        s.felt = -8 * leans(T.kin);
        s.ill = other < 0 ? jid : p.id[other]!;
        s.by = -8 * leans(T.kin);
      } else if (tie === FIGHT_TIE.kinBoth) {
        // (Their own at blows with their own: grief, and a little the worse of both.)
        s.felt = -10 * leans(T.kin);
        s.ill = -1;
        s.by = -2;
      } else if (tie === FIGHT_TIE.friendA || tie === FIGHT_TIE.friendB) {
        s.felt = -5;
        s.ill = other < 0 ? jid : p.id[other]!;
        s.by = -5;
      } else if (tie === FIGHT_TIE.rivalA || tie === FIGHT_TIE.rivalB) {
        // (Glad to see one they cannot abide take it, the more where they were knocked down.)
        const rival = tie === FIGHT_TIE.rivalA ? p.id[i]! : jid;
        s.felt = (down === rival ? 6 : 3) * leans(1 - T.kin);
      } else if (T.bold < 0.4) s.felt = -4 * leans(1 - T.bold);
      else if (T.bidden >= 0.6) {
        // (The dutiful: disgust at the disorder, and the worse of both.)
        s.felt = -3;
        s.ill = -1;
        s.by = -2;
      } else if (T.bold >= 0.65 && T.sociable >= 0.5) s.felt = 3;
      else s.felt = -2;
      s.felt = Math.round(s.felt);
      s.by = Math.round(s.by);
      W.remember(
        place,
        s.k,
        THOUGHT.saw,
        s.felt,
        visitor ? p.id[i]! : p.id[other >= 0 ? (other === i ? j : i) : i]!,
      );
      // (The worse of one come from elsewhere is the worse of their town's folk: U15.)
      if (s.ill === -1) {
        W.reason(place, s.k, i, REASON.saw, s.by);
        if (visitor) visitor.against(s.k, s.by);
        else W.reason(place, s.k, j, REASON.saw, s.by);
      } else if (visitor && s.ill === jid) visitor.against(s.k, s.by);
      else if (s.ill) W.reason(place, s.k, placeIndexOf(place, s.ill), REASON.saw, s.by);
    }
  }
  // Told by how it ended, and judged as blows always were (N11). A killing is told and judged as one where it is worked
  // (host/placekilling.ts), and kept there.
  if (kill)
    return {
      t,
      a: p.id[i]!,
      b: p.id[j]!,
      lot: spot ? lot : AT.none,
      len: len0,
      end: FIGHT_END.dead,
      down: p.id[j]!,
      stopped: len0,
      seen: seen.flatMap((s) => [
        p.id[s.k]!,
        PLACE_FIGHT_DOES.indexOf(s.does),
        s.after,
        s.to,
        s.tie,
        s.felt,
        s.ill,
        s.by,
      ]),
      verdict: -1,
    };
  placeNote(
    place,
    visitor ? HAP.fray : HAP.brawl,
    p.id[i]!,
    visitor ? visitor.town : p.id[j]!,
    unseen || !spot
      ? 6
      : end === FIGHT_END.down
        ? down === p.id[j]
          ? 3
          : 4
        : end === FIGHT_END.spent
          ? 1
          : end === FIGHT_END.parted
            ? 2
            : 5,
  );
  if (visitor) W.judgeFray(world, place, i, visitor.town);
  else W.judge(world, place, i, j);
  const last = place.log.at(-1),
    fought: PlaceFought = {
      t,
      a: p.id[i]!,
      b: jid,
      lot: spot ? lot : AT.none,
      len: spot ? stopped : len0,
      end: spot ? end : FIGHT_END.spent,
      down,
      stopped,
      seen: seen.flatMap((s) => [
        p.id[s.k]!,
        PLACE_FIGHT_DOES.indexOf(s.does),
        s.after,
        s.to,
        s.tie,
        s.felt,
        s.ill,
        s.by,
      ]),
      verdict: last?.what === HAP.judged && last.t === t && last.id === p.id[i] ? last.b : -1,
    };
  // (A brawl's pair is kept with the brawl, U15.)
  if (visitor) return fought;
  const f = (place.fights ??= { due: [], seen: [] });
  f.seen.push(fought);
  if (f.seen.length > FIGHTS_KEPT) f.seen.splice(0, f.seen.length - FIGHTS_KEPT);
  return fought;
}

/**
 * U14. What one who saw a killing made of it, and remembers: by their ties to the two (`i` who killed, `j` killed), else by
 * their nature; each the worse of the one who killed but their own kin.
 */
function killSeen(place: Place, s: Seen, i: number, j: number): void {
  const p = place.people,
    T = placeTemper(place, s.k),
    { tie } = s;
  let ill = p.id[i]!,
    by = -10;
  if (tie === FIGHT_TIE.kinB || tie === FIGHT_TIE.kinBoth) {
    // (Their own killed before them: grief, and the worst of the one who did it.)
    s.felt = -30 * leans(T.kin);
    by = tie === FIGHT_TIE.kinB ? -40 * leans(T.kin) : -20;
  } else if (tie === FIGHT_TIE.friendB) {
    s.felt = -15;
    by = -25;
  } else if (tie === FIGHT_TIE.kinA) {
    // (Their own a killer: shame and fear for them, and no worse of them.)
    s.felt = -12 * leans(T.kin);
    ill = 0;
    by = 0;
  } else if (tie === FIGHT_TIE.friendA) {
    s.felt = -8;
    by = -5;
  } else if (tie === FIGHT_TIE.rivalB) s.felt = -2;
  else if (tie === FIGHT_TIE.rivalA) {
    s.felt = -6;
    by = -15;
  } else if (T.bold < 0.4) s.felt = -15 * leans(1 - T.bold);
  else if (T.bidden >= 0.6) {
    // (The dutiful: disgust at it, and the worse of the one who did it.)
    s.felt = -10;
    by = -15;
  } else s.felt = -8;
  s.felt = Math.round(s.felt);
  s.ill = ill;
  s.by = Math.round(by);
  W.remember(place, s.k, THOUGHT.sawKilled, s.felt, p.id[j]!);
  if (ill) W.reason(place, s.k, i, REASON.killed, s.by);
}

/** A fight's account kept, by when it began and the one whose temper flared first (null: none kept). */
export function foughtOf(place: Place, t: number, a: number, b: number): PlaceFought | null {
  return place.fights?.seen.find((x) => x.t === t && x.a === a && x.b === b) ?? null;
}
/** Those who saw a fight, read off its account. */
function seenOf(x: PlaceFought): {
  id: number;
  does: PlaceFightDoes;
  after: number;
  to: number;
  tie: number;
  felt: number;
  ill: number;
  by: number;
}[] {
  const out = [];
  for (let k = 0; k + SEEN_STRIDE - 1 < x.seen.length; k += SEEN_STRIDE)
    out.push({
      id: x.seen[k]!,
      does: PLACE_FIGHT_DOES[x.seen[k + 1]!] ?? "watch",
      after: x.seen[k + 2]!,
      to: x.seen[k + 3]!,
      tie: x.seen[k + 4]!,
      felt: x.seen[k + 5]!,
      ill: x.seen[k + 6]!,
      by: x.seen[k + 7]!,
    });
  return out;
}

/**
 * U14. The killings of a town's last day as fights for its view to draw, set where host/placekilling.ts is loaded (a dead
 * end, the one killed `down`; their `killing` says whether the one who killed was taken).
 */
export const KILLINGS_DRAWN: {
  of:
    | ((world: World, place: Place) => (Omit<PlaceFight, "end" | "killing"> & { taken: boolean })[])
    | null;
} = { of: null };

/**
 * U15. The raids and the market's brawls of a town's last day as fights for its view to draw, set where
 * host/placeneighbours.ts is loaded (a raid: none fight, those about do by their nature; a brawl's pair: one come from
 * elsewhere, drawn among those come to the gate).
 */
export const TOWNS_DRAWN: { of: ((world: World, place: Place) => PlaceFight[]) | null } = {
  of: null,
};

/**
 * The fights of a town's last day for its view to draw (U13: view/placefight.ts), those seen only: asked when the frame
 * says one more was fought, never a frame. And its killings of the day (U14), drawn as fights that end in one dead; and
 * its raids and market brawls (U15).
 */
export function placeFights(world: World, place: Place): PlaceFight[] {
  const named = placeNamed(world, place),
    killed: PlaceFight[] = place.kills
      ? (KILLINGS_DRAWN.of?.(world, place) ?? []).map(({ taken, ...x }) => ({
          ...x,
          end: "dead" as const,
          killing: { taken },
        }))
      : [];
  return (place.fights?.seen ?? [])
    .filter((x) => x.lot !== AT.none && x.t >= place.t - DAY)
    .map((x): PlaceFight => ({
      ref: placeFightRef(place.town, x.t, x.a, x.b),
      at: x.t,
      len: x.len,
      lot: x.lot,
      a: x.a,
      b: x.b,
      down: x.down,
      end: PLACE_FIGHT_ENDS[x.end] ?? "spent",
      stopped: x.stopped,
      seen: seenOf(x).map((s) => ({ id: s.id, does: s.does, after: s.after, to: s.to })),
      words: `${named(x.a) ?? "One of the town"} and ${named(x.b) ?? "another"} come to blows ${atWords(place, x.lot)}`,
    }))
    .concat(killed, place.towns ? (TOWNS_DRAWN.of?.(world, place) ?? []) : []);
}

/** Where a fight was, said: "in the square", "by the door of the smithy", "out at the fields". */
function atWords(place: Place, lot: number): string {
  if (lot === AT.none) return "out of the town's sight";
  if (lot === AT.square) return "in the square";
  if (lot === AT.fields) return "out at the fields";
  return `by the door of ${lotWords(place, lot)}`;
}
/** A time of day of the town's clock, said ("at 14:20"). */
const clockWords = (t: number): string => {
  const s = ((t % DAY) + DAY) % DAY,
    h = Math.floor(s / HOUR),
    m = Math.floor((s % HOUR) / 60);
  return `at ${h}:${String(m).padStart(2, "0")}`;
};
/** A length of time said in whole minutes, or seconds under one. */
const lengthWords = (s: number): string =>
  s < 60
    ? `${Math.max(1, Math.round(s))} seconds`
    : `${Math.round(s / 60)} minute${Math.round(s / 60) === 1 ? "" : "s"}`;
/** What each who saw it did, with its sign, said. */
const DOES_WORDS: Readonly<Record<PlaceFightDoes, readonly [string, string]>> = {
  flee: ["😱", "Ran from it"],
  back: ["😨", "Stepped back from it, shocked"],
  watch: ["👀", "Stood to watch"],
  part: ["✋", "Stepped in to part them"],
  run: ["🏃", "Ran for the watch"],
  guard: ["🛡️", "Came as the watch"],
  tend: ["😢", "Went to the one struck down"],
};
const signed = (x: number) => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(Math.round(x))}`;

/**
 * A fight's page (U13): who, where and when, how it went and ended, who saw it and what each did and made of it, what it
 * cost. A fight told only in the log (before U13, or where fights are not seen) is told from its line alone.
 */
export function placeFightPage(world: World, place: Place, ref: string): PlaceInspectFight | null {
  const [t0, a0, b0] = ref.split(":").slice(-3).map(Number) as [number, number, number];
  if (!Number.isInteger(t0) || !Number.isInteger(a0) || !Number.isInteger(b0)) return null;
  const x = foughtOf(place, t0, a0, b0),
    line =
      place.log.find((l) => l.what === HAP.brawl && l.t === t0 && l.id === a0 && l.a === b0) ??
      null;
  if (!x && !line) return null;
  const who = placeWho(world, place),
    named = placeNamed(world, place),
    name = (id: number) => named(id) ?? "one gone from the town",
    refOf = (id: number) => {
      const i = placeIndexOf(place, id);
      return i >= 0 ? who(i).ref : placePersonRef(place.town, id);
    },
    a = x?.a ?? a0,
    b = x?.b ?? line!.a,
    na = name(a),
    nb = name(b),
    lot = x ? x.lot : AT.none,
    seen = x ? seenOf(x) : [],
    stopper =
      x && x.end !== FIGHT_END.spent && x.end !== FIGHT_END.down
        ? seen
            .filter((s) => s.does === (x.end === FIGHT_END.watch ? "guard" : "part"))
            .sort((p, q) => p.after - q.after)
        : [];
  const went: string[] = [];
  if (x) {
    went.push(
      `${na}'s temper flared first, and they came to blows ${atWords(place, lot)}.`,
      lot === AT.none
        ? `They met nowhere in the town that day, and fought where no one saw.`
        : x.end === FIGHT_END.parted
          ? `${stopper.map((s) => name(s.id)).join(" and ") || "Those about"} stepped in and parted them after ${lengthWords(x.stopped)}.`
          : x.end === FIGHT_END.watch
            ? `The watch came${stopper[0] ? `, ${name(stopper[0].id)} of it,` : ""} and parted them after ${lengthWords(x.stopped)}.`
            : x.end === FIGHT_END.down
              ? `After ${lengthWords(x.len)} ${name(x.down)} was knocked down, and it was over.`
              : `It went on ${lengthWords(x.len)}, till both were spent and drew apart.`,
    );
    if (seen.length) {
      const count = (d: PlaceFightDoes) => seen.filter((s) => s.does === d).length,
        parts = (
          [
            ["watch", "stood to watch"],
            ["back", "stepped back"],
            ["flee", "ran from it"],
            ["part", "stepped in"],
            ["run", "ran for the watch"],
            ["guard", "came as the watch"],
          ] as const
        )
          .filter(([d]) => count(d) > 0)
          .map(([d, w]) => `${count(d)} ${w}`);
      went.push(`${seen.length} saw it: ${parts.join(", ")}.`);
    } else if (lot !== AT.none) went.push("No one else was near enough to see it.");
  } else went.push(`${na} came to blows with ${nb}, and was parted from them.`);
  const tieWords = (tie: number): string =>
    tie === FIGHT_TIE.kinA
      ? `kin of ${na}`
      : tie === FIGHT_TIE.kinB
        ? `kin of ${nb}`
        : tie === FIGHT_TIE.kinBoth
          ? "kin of both"
          : tie === FIGHT_TIE.friendA
            ? `a friend of ${na}`
            : tie === FIGHT_TIE.friendB
              ? `a friend of ${nb}`
              : tie === FIGHT_TIE.rivalA
                ? `no friend of ${na}`
                : tie === FIGHT_TIE.rivalB
                  ? `no friend of ${nb}`
                  : "";
  const feltWords = (s: (typeof seen)[number]): string => {
    const kin = s.tie === FIGHT_TIE.kinA || s.tie === FIGHT_TIE.kinB,
      what =
        s.felt > 0
          ? s.tie === FIGHT_TIE.rivalA || s.tie === FIGHT_TIE.rivalB
            ? "Glad to see one they cannot abide take it"
            : "Thought it a fine show"
          : kin
            ? "Afraid for their own"
            : s.tie === FIGHT_TIE.kinBoth
              ? "Grieved to see their own at blows"
              : s.tie === FIGHT_TIE.friendA || s.tie === FIGHT_TIE.friendB
                ? "Dismayed for a friend"
                : s.ill === -1
                  ? "Disgusted at the disorder"
                  : s.felt <= -3
                    ? "Frightened by it"
                    : "Upset by it",
      ill =
        s.ill === -1
          ? `; thinks the worse of both (${signed(s.by)})`
          : s.ill
            ? `; thinks the worse of ${name(s.ill)} (${signed(s.by)})`
            : "";
    return `${what} (mood ${signed(s.felt)})${ill}.`;
  };
  const witnesses: PlaceFightWitness[] = seen.map((s) => ({
    id: s.id,
    name: name(s.id),
    ref: refOf(s.id),
    icon: DOES_WORDS[s.does][0],
    does:
      s.does === "guard" && x?.end === FIGHT_END.watch && stopper[0]?.id === s.id
        ? "Came as the watch, and parted them"
        : s.does === "part" && x?.end === FIGHT_END.parted && stopper.some((q) => q.id === s.id)
          ? "Stepped in, and parted them"
          : DOES_WORDS[s.does][1],
    felt: feltWords(s),
    tie: tieWords(s.tie),
  }));
  // What it cost: the hurt, the two's view of each other, those who saw it, the case.
  const cost: string[] = [];
  cost.push(
    x?.down
      ? `${name(x.down)} was knocked down and bruised; no wound to lie abed for.`
      : "Bruises only: no wound to lie abed for.",
    `${na} and ${nb} each remember it, and think the worse of each other for it.`,
  );
  if (seen.length) {
    const sore = new Map<string, number>();
    let glad = 0;
    for (const s of seen) {
      if (s.ill === -1) sore.set("both", (sore.get("both") ?? 0) + 1);
      else if (s.ill) sore.set(name(s.ill), (sore.get(name(s.ill)) ?? 0) + 1);
      if (s.felt > 0) glad++;
    }
    for (const [whom, n] of sore)
      cost.push(
        `${n} of those who saw it think the worse of ${whom} for it, and say so to those they talk with.`,
      );
    const low = seen.filter((s) => s.felt < 0).length;
    if (low) cost.push(`It weighs on ${low} who saw it, for a few days.`);
    if (glad) cost.push(`${glad} who saw it were glad of it.`);
  }
  const v = x?.verdict ?? -1,
    of = `before ${seen.length ? `${seen.length} who saw it` : "no one who saw it"}`,
    court =
      v < 0
        ? x
          ? `The blows were not brought before the town's justice: its court does not reach so far.`
          : "Whether it was brought before the town's justice is told in the log."
        : (v & 15) === VERDICT.fined
          ? `${na} was brought before the town's justice, ${of}, and fined: their household paid a week's food.`
          : (v & 15) === VERDICT.death
            ? `${na} was brought before the town's justice, ${of}, and put to death for it.`
            : (v & 15) === VERDICT.labour
              ? `${na} was brought before the town's justice, ${of}, and set to labour at the fields for a term.`
              : (v & 15) === VERDICT.held
                ? `${na} was brought before the town's justice, ${of}, and held for a term.`
                : `${na} was brought before the town's justice, ${of}, and let go.`;
  return {
    kind: "fight",
    ref: placeFightRef(place.town, t0, a0, b0),
    name: lot === AT.none && x ? "Blows out of sight" : "A fight in the street",
    icon: "👊",
    sub: `${na} and ${nb}, ${placeDay(t0)} ${clockWords(t0)}`,
    two: [a, b].map((id) => ({
      id,
      name: name(id),
      ref: refOf(id),
      words:
        id === a
          ? x?.down === a
            ? "Struck first, and was knocked down"
            : x?.down === b
              ? `Struck first, and knocked ${nb} down`
              : "Struck first"
          : x?.down === b
            ? "Was knocked down"
            : x?.down === a
              ? `Knocked ${na} down`
              : "Struck back",
    })),
    where: atWords(place, lot),
    lot: lot === AT.none ? null : lot,
    when: `${placeDay(t0)} ${clockWords(t0)}`,
    went,
    seen: witnesses,
    cost,
    court: { words: court, ref: v < 0 ? null : refOf(a) },
    kept: !!x,
  };
}

/** The fights one of a town's people was in or saw, the latest first, a line each with its page (U13: their page). */
export function placeFightsOf(
  world: World,
  place: Place,
  id: number,
): { words: string; ref: string }[] {
  const named = placeNamed(world, place),
    name = (n: number) => named(n) ?? "one gone from the town",
    out: { words: string; ref: string }[] = [];
  for (const x of [...(place.fights?.seen ?? [])].reverse()) {
    const ref = placeFightRef(place.town, x.t, x.a, x.b),
      when = placeDay(x.t);
    if (x.a === id || x.b === id)
      out.push({
        words: `👊 Came to blows with ${name(x.a === id ? x.b : x.a)}, ${when}`,
        ref,
      });
    else {
      const s = seenOf(x).find((q) => q.id === id);
      if (s)
        out.push({
          words: `${DOES_WORDS[s.does][0]} Saw ${name(x.a)} and ${name(x.b)} come to blows, ${when}`,
          ref,
        });
    }
    if (out.length >= 6) break;
  }
  return out;
}

/**
 * A town's fights' askings (U13): `place.fights` { ref }, its last day's fights for its view (placeFights), or null where
 * no town is kept. Read only.
 */
export function placeFightQueries(): Readonly<Record<string, QueryHandler>> {
  return {
    "place.fights": (world, args) => {
      const a = args as { ref?: unknown } | null,
        place = typeof a?.ref === "string" ? placesOf(world)?.get(a.ref) : undefined;
      // (Of the place kept, as it stands: asking makes none, and brings none to the moment.)
      return place ? placeFights(world, place) : null;
    },
  };
}

// (Fights seen from the moment this is loaded: host/planet.ts loads it with the town mode's other readings.)
placeFightsSeen(true);
