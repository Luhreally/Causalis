// The wild's day about a town entered (town mode): when each band of its land's hunters goes out, at what, and how the run
// ends, on the world's own clock, so that what is seen happening, what a beast's card says of it and what the town's log
// tells are one thing. A look, as the rest of the wild about a town is (view/fauna.ts): who lives there and how many are
// the world's (the town's plan); the round of a band's days is a pure function of the town, the band and the day, the same
// whenever it is looked at, and nothing of it touches what happens in the world.
//
// The round. A band hunts at dawn or at dusk. A run brings one down about three times in ten (est.: what the large hunters
// that run their prey down are counted to manage, between one run in five and one in three); a band that has killed feeds
// on it and does not go out the day after (est.: a large kill feeds a small band two days). So a band's drive is read off
// its own days: hungry by how long since it last fed, resting because it has. Every sixteenth day a band's count begins
// anew, hungry (so a day is reckoned from at most sixteen before it, never from the world's first).
import { hashString } from "../kernel/index.ts";

const HOUR = 3600,
  DAY = 86_400;

export const WILD_DAY = {
  /** The days a band's round is reckoned over, from a day it is hungry on. */
  epoch: 16,
  /** The chance a run brings one down (est.). */
  kill: 0.3,
  /** The days after a kill a band does not hunt (est.). */
  fed: 1,
  /** How long before a run a band is on its way to the herd; creeps up on it; runs; feeds on a kill (seconds). */
  prowl: 4 * HOUR,
  stalk: 60 * 60,
  rush: 12 * 60,
  feed: 3 * HOUR,
  /** How long a herd run at takes to come back to its ground; how long what was brought down lies there. */
  back: 3 * HOUR,
  carcass: 14 * HOUR,
  /** The hours a herd of the wild lies up by night (from, to). */
  night: [21, 4.5] as readonly [number, number],
} as const;

/** One run of a band at its prey. */
export type WildHunt = {
  readonly day: number;
  /** When the run begins (seconds of the world). */
  readonly at: number;
  readonly kill: boolean;
  /** The days since the band last fed, as it goes out (-1: longer than is reckoned). */
  readonly hungry: number;
};

const unit = (text: string): number => (hashString(text) >>> 0) / 4294967296;
const rounds = new Map<string, readonly (WildHunt | null)[]>();

/** A band's sixteen days from the day its count begins anew: each day's run (null: it does not go out, fed). */
export function wildRound(town: string, band: string, epoch: number): readonly (WildHunt | null)[] {
  const key = `${town}|${band}|${epoch}`,
    known = rounds.get(key);
  if (known) return known;
  const out: (WildHunt | null)[] = [],
    first = epoch * WILD_DAY.epoch;
  let fedTill = -1,
    lastKill = Number.NaN;
  for (let k = 0; k < WILD_DAY.epoch; k++) {
    const day = first + k;
    if (day <= fedTill) {
      out.push(null);
      continue;
    }
    const dusk = unit(`wild hour ${town} ${band} ${day}`) < 0.5,
      hour = (dusk ? 17.25 : 5) + 1.75 * unit(`wild when ${town} ${band} ${day}`),
      kill = unit(`wild run ${town} ${band} ${day}`) < WILD_DAY.kill;
    out.push({
      day,
      at: day * DAY + Math.round(hour * HOUR),
      kill,
      hungry: Number.isNaN(lastKill) ? -1 : day - lastKill,
    });
    if (kill) {
      lastKill = day;
      fedTill = day + WILD_DAY.fed;
    }
  }
  if (rounds.size > 400) rounds.clear();
  rounds.set(key, out);
  return out;
}

/** A band's run on a day (null: none; fed). */
export function wildHuntOn(town: string, band: string, day: number): WildHunt | null {
  const epoch = Math.floor(day / WILD_DAY.epoch);
  return wildRound(town, band, epoch)[day - epoch * WILD_DAY.epoch] ?? null;
}

/** A band's runs over the days `from` … `to`, earliest first. */
export function wildHunts(town: string, band: string, from: number, to: number): WildHunt[] {
  const out: WildHunt[] = [];
  for (let d = from; d <= to; d++) {
    const h = wildHuntOn(town, band, d);
    if (h) out.push(h);
  }
  return out;
}

/** What a band is at. */
export type WildState =
  /** On its way to the herd, creeping up on it, running at it. */
  | "prowl"
  | "stalk"
  | "rush"
  /** At what it brought down; lying up fed; lying up after a run that failed; lying up before any run reckoned. */
  | "feed"
  | "fed"
  | "missed"
  | "rest";

export type WildBandNow = {
  readonly state: WildState;
  /** The last run done, and the next (it is on, or to come). */
  readonly last: WildHunt | null;
  readonly next: WildHunt;
  /** Its place in the view's round of a hunt (view/fauna.ts bandAt): which round, and how far through it (0..1). */
  readonly cycle: number;
  readonly phi: number;
};

/** A band at a moment of the world: what it is at, between which runs, and where that is in a hunt's round as drawn. */
export function wildBandAt(town: string, band: string, t: number): WildBandNow {
  const day = Math.floor(t / DAY);
  let last: WildHunt | null = null,
    next: WildHunt | null = null;
  for (let d = day; d >= day - WILD_DAY.epoch - 2 && !last; d--) {
    const h = wildHuntOn(town, band, d);
    if (h && h.at + WILD_DAY.rush <= t) last = h;
  }
  // (A day its count begins anew is never more than sixteen ahead, and it goes out on it.)
  for (let d = day; !next; d++) {
    const h = wildHuntOn(town, band, d);
    if (h && h.at + WILD_DAY.rush > t) next = h;
  }
  const done = last ? last.at + WILD_DAY.rush : next.at - DAY,
    out = Math.max(done, next.at - WILD_DAY.prowl),
    creep = next.at - WILD_DAY.stalk;
  if (t < out) {
    const state: WildState = !last
      ? "rest"
      : last.kill
        ? t < done + WILD_DAY.feed
          ? "feed"
          : "fed"
        : "missed";
    return {
      state,
      last,
      next,
      cycle: last ? last.day : next.day - 1,
      phi: 0.84 + 0.16 * Math.max(0, Math.min(0.999, (t - done) / Math.max(1, out - done))),
    };
  }
  if (t < creep)
    return {
      state: "prowl",
      last,
      next,
      cycle: next.day,
      phi: 0.5 * Math.max(0, (t - out) / Math.max(1, creep - out)),
    };
  if (t < next.at)
    return {
      state: "stalk",
      last,
      next,
      cycle: next.day,
      phi: 0.5 + (0.22 * (t - creep)) / WILD_DAY.stalk,
    };
  return {
    state: "rush",
    last,
    next,
    cycle: next.day,
    phi: 0.72 + 0.12 * Math.min(0.999, (t - next.at) / WILD_DAY.rush),
  };
}

/** How far a herd run at is from its ground at a moment (0: on it; 1: fled as far as it goes), by its hunters' run. */
export function wildFled(run: WildHunt, t: number): number {
  const k = (t - run.at) / WILD_DAY.rush;
  if (k <= 0) return 0;
  if (k < 1) return k * k * (3 - 2 * k);
  const b = Math.min(1, (t - run.at - WILD_DAY.rush) / WILD_DAY.back);
  return 1 - b * b * (3 - 2 * b);
}

/** Whether a herd of the wild lies up at an hour of the night. */
export function wildNight(t: number): boolean {
  const hour = ((((t % DAY) + DAY) % DAY) / HOUR) % 24;
  return hour >= WILD_DAY.night[0] || hour < WILD_DAY.night[1];
}

const two = (n: number) => String(n).padStart(2, "0");
/** An hour of the world's day as a clock's ("05:40"). */
export function wildClock(t: number): string {
  const s = ((t % DAY) + DAY) % DAY;
  return `${two(Math.floor(s / HOUR))}:${two(Math.floor((s % HOUR) / 60))}`;
}
/** Dawn or dusk, for a run's hour. */
export const wildHourWords = (t: number): string =>
  ((t % DAY) + DAY) % DAY < 12 * HOUR ? "dawn" : "dusk";

const days = (n: number) => (n === 1 ? "a day" : `${n} days`);
/** Why a band went out, in words: by how long since it last fed. */
export function wildHungerWords(h: WildHunt): string {
  return h.hungry < 0
    ? "it had not fed for many days"
    : h.hungry <= 2
      ? `it last fed ${days(h.hungry)} before, and that kill was eaten`
      : `it had not fed for ${days(h.hungry)}`;
}

/** A beast of the wild as it is now, said: what it is at, and why (each a sentence without its full stop). */
export type WildSaid = { readonly now: string; readonly why: string };

/**
 * A hunting band said at a moment: what it is at and why, by its own days. `prey`: what it hunts ("the grey tapirs");
 * `flock`: its prey is the town's flock, kept by its herders (no run at it brings one down in the view).
 */
export function wildBandSaid(
  town: string,
  band: string,
  t: number,
  prey: string,
  flock = false,
): WildSaid {
  const b = wildBandAt(town, band, t),
    day = Math.floor(t / DAY),
    when = (h: WildHunt) =>
      `${h.day === day ? "today" : h.day === day - 1 ? "yesterday" : `${days(day - h.day)} ago`} at ${wildClock(h.at)}`,
    hungry =
      b.next.hungry < 0
        ? "Hungry: it has not fed for many days"
        : `Hungry: it last fed ${days(Math.max(1, b.next.hungry))} ago`,
    nextWords = `it goes out again at ${wildHourWords(b.next.at)}${b.next.day === day ? "" : b.next.day === day + 1 ? " tomorrow" : ` in ${days(b.next.day - day)}`}`;
  switch (b.state) {
    case "prowl":
      return { now: `On its way to ${prey}`, why: hungry };
    case "stalk":
      return { now: `Creeping up on ${prey}, low to the ground`, why: hungry };
    case "rush":
      return { now: `Running at ${prey}`, why: hungry };
    case "feed":
      return {
        now: "Feeding on what it brought down",
        why: `It ran one of ${prey} down ${when(b.last!)}`,
      };
    case "fed":
      return {
        now: "Lying up, fed",
        why: `It brought one of ${prey} down ${when(b.last!)}; ${nextWords}`,
      };
    case "missed":
      return {
        now: "Lying up after a run that failed",
        why: flock
          ? `It ran at ${prey} ${when(b.last!)} and was driven off; still hungry, ${nextWords}`
          : `It ran at ${prey} ${when(b.last!)} and they got away; still hungry, ${nextWords}`,
      };
    default:
      return { now: "Lying up", why: `${hungry}; ${nextWords}` };
  }
}

/** The bands that hunt a herd, as a herd's telling needs them. */
export type WildHunter = {
  readonly band: string;
  /** What they are, many ("spotted bears"). */
  readonly name: string;
  readonly members: number;
};

const NUMBER = ["No", "One", "Two", "Three", "Four", "Five", "Six"];

/**
 * A herd of the wild said at a moment: running, wary, coming back, lying up by night, passing with the season, or at its
 * food. `feeds`: what it does at its food ("Grazing"); `passing`: it is on its way through this land with the season.
 */
export function wildHerdSaid(
  town: string,
  hunters: readonly WildHunter[],
  t: number,
  feeds: string,
  passing: boolean,
): WildSaid {
  for (const h of hunters) {
    const b = wildBandAt(town, h.band, t),
      n = `${NUMBER[h.members] ?? h.members} ${h.name}`;
    if (b.state === "rush")
      return {
        now: `Running from the ${h.name}`,
        why: `${n} ran at the herd at ${wildClock(b.next.at)}`,
      };
    if (b.state === "stalk")
      return {
        now: "Wary, heads up, bunched together",
        why: `${n} are creeping up on the herd`,
      };
    if (b.last && t < b.last.at + WILD_DAY.rush + WILD_DAY.back)
      return {
        now: "Coming back to its ground after a run",
        why: `${n} ran at it at ${wildClock(b.last.at)}${b.last.kill ? " and brought one of it down" : "; all of it got away"}`,
      };
  }
  if (wildNight(t))
    return { now: "Lying up for the night", why: "It feeds by day and rests in the dark hours" };
  return {
    now: feeds,
    why: passing
      ? "Feeding as it goes: it is on its way through this land with the season"
      : "Feeding: it is at its food most of the day",
  };
}
