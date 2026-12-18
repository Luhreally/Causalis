// The wild about a town entered (town mode), the page's part: its hunters' bands go by the world's clock while the town
// is entered (render/fauna.ts wildTown: the wild's day, view/wildday.ts), each beast of the wild wears its mark, a tap on
// one opens its kind's card with what that beast is at now and why, the list of the wild says how many of each are seen
// and what the nearest is at, and each run of a band is told in the town's log with its reason. All of it is read off
// what is drawn: a run told is a run that was to be seen, by the bands laid out here. Nothing is asked of the world but
// the kind's own card (host/placewild.ts), and nothing is ordered.
import {
  PLACE_LOG_WILD,
  placeBeastsRef,
  placeWildOf,
  placeWildRef,
  type PlaceLogSheet,
} from "../bridge/index.ts";
import type { VillageScene } from "../render/index.ts";
import type { PlaceInspector, PlaceWildLive, PlaceWildRun } from "../ui/index.ts";
import {
  WILD_DAY,
  wildClock,
  wildBandPresent,
  wildHerdWords,
  wildHungerWords,
  wildHunts,
  type WildHunt,
} from "../view/index.ts";

const DAY = 86_400;
/** How many days back a band's runs are told. */
const RUNS_BACK = 2;
/** The niches of the wild that have a card (host/placewild.ts roleOf). */
const CARDED = new Set([
  "hunter",
  "small hunter",
  "scavenger",
  "grazer",
  "browser",
  "great beast",
  "seed-eater",
]);

export type WildDeps = {
  readonly village: VillageScene;
  readonly inspector: PlaceInspector;
  /** The town entered (null: none), and its place's moment (seconds of the world; null: not told yet). */
  readonly town: () => string | null;
  readonly now: () => number | null;
  readonly lookAt: (at: { x: number; z: number }) => void;
};

export type WildFlow = {
  /** The town entered, or left (null). */
  enter(town: string | null): void;
  /** A tap in the town that found none of its people: the page of the beast under it (null: none there). */
  tap(x: number, y: number, reach: number): string | null;
  /** A page opened in the inspector (null: closed): the beast a wild card is of is lit, and its hour told beside it. */
  opened(ref: string | null): void;
  /** The eye sent to a beast of a kind (its lineage): the one the card is of, else the nearest the town's middle. */
  goTo(spec: string): void;
  /** The town's log with the runs of the wild's bands told in it, each on its day at its hour. */
  log(sheet: PlaceLogSheet): PlaceLogSheet;
  /** Each frame: what the page's view tells beside it, told again a few times a second. */
  frame(): void;
  /** What is told beside the page shown now (the look tools). */
  live(): PlaceWildLive | null;
  /** The next run of any band drawn, from now (the look tools): when, how it ends, and whose (null: no band is drawn). */
  nextRun(): { at: number; kill: boolean; pack: number } | null;
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function installWild(d: WildDeps): WildFlow {
  let ref: string | null = null,
    /** The beast the card is of: who it is among those laid out (null: none; the nearest of its kind is told). */
    beast: number | null = null,
    told: PlaceWildLive | null = null,
    last = 0;
  const layer = () => d.village.faunaLayer;

  const whenWords = (h: WildHunt, day: number): string =>
    `${h.day === day ? "Today" : h.day === day - 1 ? "Yesterday" : `${day - h.day} days ago`} ${wildClock(h.at)}`;
  /** A run told: who ran at what, how it ended, and why they went out. */
  const runWords = (
    b: ReturnType<ReturnType<typeof layer>["wildBands"]>[number],
    h: WildHunt,
  ): string => {
    const prey = wildHerdWords(b.prey),
      end = b.prey.flock
        ? "and its herders drove it off"
        : h.kill
          ? "and brought one down"
          : "and all of it got away";
    return `ran at ${prey} ${end}: ${wildHungerWords(h)}`;
  };
  /** The runs done of the bands given, these days, latest first. */
  const runsOf = (
    bands: ReturnType<ReturnType<typeof layer>["wildBands"]>,
    town: string,
    t: number,
  ): { b: (typeof bands)[number]; h: WildHunt }[] => {
    const day = Math.floor(t / DAY),
      out: { b: (typeof bands)[number]; h: WildHunt }[] = [];
    for (const b of bands)
      for (const h of wildHunts(town, b.band, day - RUNS_BACK, day))
        if (h.at + WILD_DAY.rush <= t && wildBandPresent(b, h.at)) out.push({ b, h });
    return out.sort((x, y) => y.h.at - x.h.at);
  };

  const read = (): PlaceWildLive | null => {
    const town = d.town(),
      t = d.now(),
      of = ref ? placeWildOf(ref) : null,
      list = !!ref?.startsWith("plcwl:");
    if (!town || t === null || (!of && !list)) return null;
    const l = layer(),
      bands = l.wildBands(),
      day = Math.floor(t / DAY),
      kinds: Record<string, { seen: number; now: string }> = {};
    if (list)
      for (const sp of l.species) {
        if (sp.flock || !CARDED.has(sp.niche)) continue;
        const all = l.wildOf(sp.ref),
          first = all[0] ? l.wildTold(all[0].id) : null;
        kinds[sp.ref] = { seen: all.length, now: first ? first.now : "" };
      }
    const mine = of
        ? bands.filter((b) => b.ref === of.spec || (!b.prey.flock && b.prey.ref === of.spec))
        : bands,
      runs: PlaceWildRun[] = runsOf(mine, town, t)
        .slice(0, 8)
        .map(({ b, h }) => ({
          when: whenWords(h, day),
          words: `The ${b.name} band ${runWords(b, h)}.`,
          kill: h.kill && !b.prey.flock,
        }));
    if (!of) return { told: null, seen: 0, runs, kinds };
    const all = l.wildOf(of.spec),
      own = beast !== null ? l.wildTold(beast) : null,
      one = own && own.ref === of.spec ? own : all[0] ? l.wildTold(all[0].id) : null;
    return {
      told: one ? { now: one.now, why: one.why } : null,
      seen: all.length,
      runs,
      kinds,
    };
  };

  const flow: WildFlow = {
    enter: (town) => {
      const l = layer();
      l.wildTown = town;
      l.markId(null);
      ref = null;
      beast = null;
      told = null;
      d.inspector.setWildLive(null);
    },
    tap: (x, y, reach) => {
      const town = d.town();
      if (!town) return null;
      const l = layer(),
        hit = l.pick(x, y, reach);
      if (!hit) return null;
      if (hit.flock) return hit.id >= 950000 ? null : placeBeastsRef(town);
      const sp = l.species.find((s) => s.ref === hit.ref);
      if (!sp || !CARDED.has(sp.niche)) return null;
      return hit.id >= 0 ? placeWildRef(town, hit.ref, hit.id) : placeWildRef(town, hit.ref);
    },
    opened: (to) => {
      ref = to && (to.startsWith("plcwb:") || to.startsWith("plcwl:")) ? to : null;
      const of = ref ? placeWildOf(ref) : null;
      beast = of?.beast ?? null;
      // (No beast named: the nearest of its kind is the one told, and lit.)
      if (of && beast === null) beast = layer().wildOf(of.spec)[0]?.id ?? null;
      layer().markId(of ? beast : null);
      last = 0;
      told = read();
      d.inspector.setWildLive(told);
    },
    goTo: (spec) => {
      const l = layer(),
        of = ref ? placeWildOf(ref) : null,
        own = of?.spec === spec && beast !== null ? l.beastAt(beast) : null,
        first = l.wildOf(spec)[0],
        at = own ?? first ?? null;
      if (!at) return;
      if (!own && first) {
        if (of?.spec === spec) beast = first.id;
        l.markId(first.id);
      }
      d.lookAt({ x: at.x, z: at.z });
    },
    log: (sheet) => {
      const town = d.town(),
        t = d.now();
      if (!town || t === null) return sheet;
      const today = Math.floor(t / DAY),
        dayWords = (day: number) =>
          day === today
            ? "Today"
            : day === today - 1
              ? "Yesterday"
              : `Day ${(((day % 365) + 365) % 365) + 1} of year ${Math.floor(day / 365)}`,
        wild = runsOf(layer().wildBands(), town, t).map(({ b, h }) => {
          const name = `${cap(b.name)} band`,
            said = runWords(b, h);
          return {
            t: h.at,
            what: PLACE_LOG_WILD + b.pack,
            name,
            told: said,
            many: "runs of the wild's hunters",
            words: `${name} ${said}`,
            ref: placeWildRef(town, b.ref, 900000 + b.pack * 100),
            day: dayWords(h.day),
            go: b.at ? [{ id: null, lot: null, words: `Go to ${name}`, at: b.at }] : [],
          };
        });
      if (!wild.length) return sheet;
      // (Each on its day, at its hour among the day's own; a day's count of the many of a kind stays at its foot.)
      const days = new Map<number, PlaceLogSheet["rows"][number][]>();
      for (const r of [...sheet.rows, ...wild]) {
        const day = Math.floor(r.t / DAY),
          rows = days.get(day) ?? [];
        rows.push(r);
        days.set(day, rows);
      }
      const rows = [...days.entries()]
        .sort((a, b) => b[0] - a[0])
        .flatMap(([, list]) =>
          // (Stable: the town's own rows keep their order among themselves.)
          list
            .map((r, i) => ({ r, i }))
            .sort((a, b) => Number(!a.r.ref) - Number(!b.r.ref) || b.r.t - a.r.t || a.i - b.i)
            .map((x) => x.r),
        );
      return { ...sheet, rows };
    },
    frame: () => {
      if (!ref) return;
      const now = performance.now();
      if (now - last < 400) return;
      last = now;
      told = read();
      d.inspector.setWildLive(told);
    },
    live: () => told,
    nextRun: () => {
      const town = d.town(),
        t = d.now();
      if (!town || t === null) return null;
      let best: { at: number; kill: boolean; pack: number } | null = null;
      for (const b of layer().wildBands()) {
        const day = Math.floor(t / DAY),
          h = wildHunts(town, b.band, day, day + WILD_DAY.epoch).find(
            (x) => x.at - WILD_DAY.prowl > t && wildBandPresent(b, x.at) && !(b.prey.flock && x.kill),
          );
        if (h && (!best || h.at < best.at))
          best = { at: h.at, kill: h.kill && !b.prey.flock, pack: b.pack };
      }
      return best;
    },
  };
  return flow;
}
