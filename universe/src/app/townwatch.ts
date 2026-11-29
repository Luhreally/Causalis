// A town watched (town mode; asked 2026-11-25: "a gameplay mode where i just observe the sim too"), the page's part:
// where the eye goes while no order is given. The host says what happened in the place since it was last asked and how
// seldom each kind of thing comes there (host/placewatch.ts); the eye goes to the seldomest, stays the time a line
// takes to read, and where that was of someone living goes on with them a while; with nothing new it goes from one of
// the town's people who is up and about to the next. A tap on one of them, or the stay key, keeps it with that one
// whatever else happens; steering the view by hand lets them go, and the next key leads it again. The eye is kept by
// the rig's own follow (render/orbit.ts), as one followed in the god game is.
//
// A kind of story chosen (U8: drama, love, a family, work), the eye goes instead with the one the town's most telling
// story of that kind is of now (host/placestory.ts placeFollow), saying why, and the next key goes on to the next such
// story; the kind let go, it is led as before. The day's turn is told the page (its chronicle's card), and whether
// nothing out of the way is happening (its quiet hours, which the page may hurry).
import {
  PLACE_ACT,
  PLACE_AT,
  type HostClient,
  type PlaceFight,
  type PlaceFollowKind,
  type PlaceFollowed,
  type PlaceFrame,
  type PlaceSight,
  type PlaceWatch,
  type PlaceWatched,
  type VillagePlan,
} from "../bridge/index.ts";
import { VILLAGE_METRE, type OrbitRig, type VillageScene } from "../render/index.ts";
import type { PlaceCaption } from "../ui/index.ts";

export type WatchDeps = {
  readonly client: HostClient;
  readonly village: VillageScene;
  readonly rig: OrbitRig;
  readonly plan: () => VillagePlan | null;
  /** The plan's people by who they are in the place (null: not of it), and where the place last told them to be. */
  readonly ids: () => readonly (number | null)[] | null;
  readonly told: () => PlaceFrame | null;
  /** Where its walls' site is now (metres from its square; null: none going up). */
  readonly wallsAt: () => { x: number; z: number } | null;
  readonly caption: (c: PlaceCaption | null) => void;
  /** What the host tells of the town besides what is worth the eye (its mode, its head, the orders its head would give). */
  readonly heard?: (w: PlaceWatch) => void;
  /** The town's clock passed midnight (U8): the day just ended, by its clock. */
  readonly dayTurned?: (day: number) => void;
};
export type WatchFlow = {
  readonly on: boolean;
  start(town: string): void;
  stop(): void;
  /** Called every frame: a view steered by hand has let go of whom it was with. */
  frame(): void;
  /** Stay with the one the eye is with, or be led again. */
  stay(on: boolean): void;
  /** On to what happened next, or to another of its people. */
  next(): void;
  /** One of its people tapped: the eye goes with them, and stays. */
  goWith(id: number): void;
  /** The eye let go of whom or what it is with, as a drag over the land does: nothing takes it back till asked. */
  letGo(): void;
  /** A kind of story followed (U8; null: let go, the eye led to what is seldomest again). */
  follow(kind: PlaceFollowKind | null): void;
  /** A fight in the street begun as it is drawn (U13), or a killing (U14): Drama followed, the eye goes to it at once. */
  fight(f: PlaceFight): void;
  /** Whether nothing out of the way is happening now (U8: what the page's hurried nights wait on). */
  readonly quiet: boolean;
  /** What it is with now (the look tools). */
  readonly now: {
    readonly id: number | null;
    readonly title: string;
    readonly words: string;
    readonly stay: boolean;
    readonly free: boolean;
    readonly sight: boolean;
    readonly waiting: number;
    /** The kind of story followed (null: none), and why the eye is with whom it is, where it is for one (U8). */
    readonly kind: PlaceFollowKind | null;
    readonly why: string | null;
  } | null;
};

/** What the eye is with: one of its people, or a happening at a lot. */
type Subject = {
  id: number | null;
  ref: string | null;
  title: string;
  words: string;
  lot: number;
  rare: number;
  /** A happening, told in its own words (else one of its people, told by what they are at). */
  sight: boolean;
  until?: number;
  key?: string;
  /** Why the eye follows them, a kind of story chosen (U8): "her feud with Tor came to blows today". */
  why?: string;
};

/** How often the place is asked (ms); how long the eye stays with a happening, and with one of its people, at the least. */
const ASK_EVERY = 1000,
  SIGHT_MS = 7000,
  PERSON_MS = 20_000,
  /** Happenings waiting for the eye: no more than so many, none older than a day of the town's clock. */
  WAIT_MOST = 12,
  DAY = 86_400,
  /**
   * A kind of story followed (U8): how long the eye stays with each before it goes on to the next (ms), and how often the
   * town is asked again for one where it had none of the kind (ms). Asked only then, and on Next: never each frame.
   */
  KIND_MS = 30_000,
  KIND_ASK_MS = 10_000,
  /** Nothing new worth the eye for so long of the town's clock (s): quiet (U8). */
  QUIET_AFTER = 3600;
/** The kinds of story, said in the line ("Following drama"). */
const KIND_WORDS: Readonly<Record<PlaceFollowKind, string>> = {
  drama: "drama",
  love: "love",
  family: "a family",
  work: "work",
};
/** Doings seen out of doors: one at any of these is gone to before one asleep or at home. */
const ABOUT: ReadonlySet<number> = new Set([
  PLACE_ACT.work,
  PLACE_ACT.fetch,
  PLACE_ACT.carry,
  PLACE_ACT.visit,
  PLACE_ACT.haul,
  PLACE_ACT.build,
  PLACE_ACT.stuff,
  PLACE_ACT.brigade,
  PLACE_ACT.guard,
  PLACE_ACT.mourn,
]);

export function installWatch(d: WatchDeps): WatchFlow {
  let town: string | null = null,
    timer: ReturnType<typeof setTimeout> | null = null,
    since: number | undefined,
    subject: Subject | null = null,
    stay = false,
    free = false,
    heldUntil = 0,
    waiting: PlaceSight[] = [],
    /** What goes on that the eye has been told of already (a fire is told at every asking while it burns). */
    going = new Set<string>(),
    turn = -1,
    clock = 0,
    mine: (() => { x: number; y: number; z: number } | null) | null = null,
    last = { x: 0, z: 0 },
    /** The kind of story followed, those of it the town last told and the one the eye is with of them (U8). */
    kind: PlaceFollowKind | null = null,
    picks: readonly PlaceFollowed[] = [],
    pick = -1,
    kindAsking = false,
    kindAskedAt = -Infinity,
    /** The day of the town's clock when last asked (null: not yet), and when something worth the eye last came. */
    lastDay: number | null = null,
    lastSight = -Infinity;

  const lotPoint = (lot: number): { x: number; z: number } | null => {
    if (lot === PLACE_AT.square || lot === PLACE_AT.none) return { x: 0, z: 0 };
    if (lot === PLACE_AT.fields) return d.plan()?.pasture ?? null;
    if (lot === PLACE_AT.walls) return d.wallsAt();
    return d.village.townLot(lot);
  };
  /** Where the one the eye is with stands: as drawn, or within, at the lot the place has them at. */
  const point = (): { x: number; y: number; z: number } | null => {
    const s = subject;
    if (!s) return null;
    let at: { x: number; z: number } | null = null;
    if (s.id !== null) {
      const ids = d.ids(),
        k = ids ? ids.indexOf(s.id) : -1,
        person = k >= 0 ? d.plan()?.people[k] : undefined;
      if (person) at = d.village.personAt(person.ref);
    }
    at ??= lotPoint(s.lot);
    if (at) last = { x: at.x, z: at.z };
    return { x: last.x * VILLAGE_METRE, y: 0, z: last.z * VILLAGE_METRE };
  };
  const tell = (): void => {
    if (!town) return;
    if (free)
      return d.caption({
        title: "Looking about",
        words: "The view is yours. ⏭ leads it to what happens again.",
        ref: null,
        stay: false,
        one: false,
        id: null,
      });
    const s = subject;
    // (A kind of story followed: whom, and why; or that there is none of it now, the eye led as before. U8.)
    if (kind !== null && s?.why !== undefined)
      return d.caption({
        title: `Following ${s.title}`,
        words: `${s.why.charAt(0).toUpperCase()}${s.why.slice(1)}.`,
        ref: s.ref,
        stay,
        one: s.id !== null,
        id: s.id,
      });
    if (kind !== null && !picks.length && !kindAsking && (!s || !s.sight))
      return d.caption({
        title: s ? s.title : `Following ${KIND_WORDS[kind]}`,
        words: `No story of ${KIND_WORDS[kind]} in the town now: the eye is led to what happens.`,
        ref: s?.ref ?? null,
        stay,
        one: !!s && s.id !== null,
        id: s?.id ?? null,
      });
    d.caption(
      s
        ? {
            title: s.title,
            words: s.words,
            ref: s.ref,
            stay,
            one: s.id !== null && !s.sight,
            id: s.id,
          }
        : null,
    );
  };
  const take = (s: Subject, ms: number): void => {
    subject = s;
    heldUntil = performance.now() + ms;
    free = false;
    mine = point;
    d.rig.follow = mine;
    tell();
  };
  /** One of its people, by who they are in the place: named and told of as soon as the host answers. */
  const person = (id: number, ms = PERSON_MS): void => {
    take({ id, ref: null, title: "…", words: "", lot: PLACE_AT.square, rare: 0, sight: false }, ms);
    void one();
  };
  /** The next of its people drawn who is up and about; any of them where none is. */
  const another = (): void => {
    const ids = d.ids(),
      f = d.told();
    if (!ids || !ids.length) return;
    // (The place tells of those asked after in the order they stand in the plan, those not of it left out.)
    const asked = new Map<number, number>();
    let n = 0;
    ids.forEach((id, k) => {
      if (id !== null) asked.set(k, n++);
    });
    let any = -1;
    for (let step = 1; step <= ids.length; step++) {
      const k = (turn + step + ids.length) % ids.length,
        id = ids[k];
      if (id === null || id === undefined || id === subject?.id) continue;
      const a = asked.get(k);
      if (f && a !== undefined && f.at[a] === PLACE_AT.none) continue;
      if (any < 0) any = k;
      if (f && a !== undefined && ABOUT.has(f.act[a]!)) {
        any = k;
        break;
      }
    }
    if (any < 0) return;
    turn = any;
    person(ids[any]!);
  };
  /** The one the eye is with asked after: their name, what they are at, where. Gone from the town: on to another. */
  const one = async (): Promise<void> => {
    const s = subject,
      ref = town;
    if (!s || s.id === null || !ref) return;
    let rows: PlaceWatched[] = [];
    try {
      rows = await d.client.query<PlaceWatched[]>({
        type: "place.watched",
        args: { ref, ids: [s.id] },
      });
    } catch {
      return;
    }
    if (subject !== s || town !== ref) return;
    const row = rows[0];
    if (!row) {
      // (Dead, or left the town.)
      if (s.sight) return void (s.id = null);
      stay = false;
      subject = null;
      return choose();
    }
    s.lot = row.lot;
    s.ref ??= row.ref;
    if (!s.sight) {
      s.title = row.name;
      if (s.why === undefined) s.words = row.words;
    }
    tell();
  };
  /**
   * On to the next of a kind of story (U8): the one its next most telling thread is of, the town asked again where none
   * are left of those it last told (or `fresh`). The one the eye is with is passed over where there is another.
   */
  const ofKind = async (fresh: boolean): Promise<void> => {
    const ref = town,
      asked = kind;
    if (!ref || asked === null || kindAsking) return;
    if (fresh || pick + 1 >= picks.length) {
      kindAsking = true;
      kindAskedAt = performance.now();
      try {
        picks = await d.client.query<PlaceFollowed[]>({
          type: "place.follow",
          args: { ref, kind: asked },
        });
      } catch {
        picks = [];
      } finally {
        kindAsking = false;
      }
      if (town !== ref || kind !== asked) return;
      pick = -1;
    }
    let k = pick + 1;
    if (picks.length > 1 && picks[k % picks.length]?.id === subject?.id) k++;
    const x = picks[k % Math.max(1, picks.length)];
    // (None of the kind now: said, and the eye led as before.)
    if (!x) {
      if (subject?.why !== undefined) subject = null;
      choose();
      return tell();
    }
    pick = k % picks.length;
    free = false;
    take(
      {
        id: x.id,
        ref: x.ref,
        title: x.name,
        words: x.why,
        why: x.why,
        lot: PLACE_AT.square,
        rare: 0,
        sight: false,
      },
      KIND_MS,
    );
    void one();
  };
  /** Where the eye goes now: to the seldomest thing waiting, on with whom it is with, or to another. */
  const choose = (): void => {
    if (!town || free) return;
    const now = performance.now(),
      s = subject;
    // (A happening that goes on keeps the eye while it does, unless something waits.)
    if (s?.until !== undefined && clock >= s.until) s.until = undefined;
    if (stay && s) return;
    // (A kind of story followed: the next of it once its time is up, not what else happens. U8.)
    if (kind !== null && (picks.length || kindAsking)) {
      if (!kindAsking && (!s || now >= heldUntil)) void ofKind(false);
      return;
    }
    if (kind !== null && !kindAsking && now - kindAskedAt >= KIND_ASK_MS) void ofKind(true);
    waiting.sort((a, b) => b.rare - a.rare || a.t - b.t);
    const best = waiting[0],
      due = !s || now >= heldUntil;
    // (A happening is left for a seldomer one at once, for any other when its line has been read; one of its people the
    // eye was only led to, for any happening.)
    if (best && (due || !s.sight || best.rare > s.rare)) {
      waiting.shift();
      const goesOn = best.until !== undefined && best.id === null;
      return take(
        {
          id: best.id,
          ref: best.ref,
          title: best.words,
          words: best.where,
          lot: best.lot,
          rare: best.rare,
          sight: true,
          ...(best.until === undefined ? {} : { until: best.until }),
          ...(goesOn ? { key: `${best.until}|${best.lot}` } : {}),
        },
        SIGHT_MS,
      );
    }
    if (!s) return another();
    if (!due || (s.sight && s.until !== undefined)) return;
    // (A happening of someone living: on with them a while.)
    if (s.sight && s.id !== null) return person(s.id);
    another();
  };

  const ask = async (): Promise<void> => {
    timer = null;
    const ref = town;
    if (!ref) return;
    try {
      const w = await d.client.query<PlaceWatch | null>({
        type: "place.watch",
        args: since === undefined ? { ref } : { ref, since },
      });
      if (town !== ref) return;
      if (w) {
        since = clock = w.t;
        d.heard?.(w);
        // (Its day turned since last asked: the day ended told the page, for its chronicle. U8.)
        const today = Math.floor(w.t / DAY);
        if (lastDay !== null && today > lastDay) d.dayTurned?.(today - 1);
        lastDay = today;
        if (w.sights.length) lastSight = w.t;
        const live = new Set<string>();
        for (const x of w.sights) {
          // (What goes on is told at every asking: taken once, and its words kept up where the eye is with it.)
          if (x.until !== undefined && x.id === null) {
            const key = `${x.until}|${x.lot}`;
            live.add(key);
            if (subject?.key === key) subject.title = x.words;
            if (going.has(key)) continue;
            going.add(key);
            waiting.push({ ...x });
            continue;
          }
          waiting.push(x);
        }
        for (const key of going) if (!live.has(key)) going.delete(key);
        waiting = waiting.filter((x) => (x.until ?? x.t + DAY) >= w.t).slice(-WAIT_MOST);
        if (subject && subject.id !== null) await one();
        if (town !== ref) return;
        choose();
        tell();
      }
    } catch {
      // (Asked again in a moment.)
    }
    if (town === ref) timer = setTimeout(() => void ask(), ASK_EVERY);
  };

  return {
    get on() {
      return town !== null;
    },
    get now() {
      return town
        ? {
            id: subject?.id ?? null,
            title: subject?.title ?? "",
            words: subject?.words ?? "",
            stay,
            free,
            sight: !!subject?.sight,
            waiting: waiting.length,
            kind,
            why: subject?.why ?? null,
          }
        : null;
    },
    get quiet() {
      const s = subject;
      return (
        town !== null &&
        waiting.length === 0 &&
        clock - lastSight >= QUIET_AFTER &&
        !(s?.sight && s.until !== undefined && clock < s.until)
      );
    },
    start: (ref) => {
      if (town === ref) return;
      town = ref;
      since = undefined;
      subject = null;
      stay = free = false;
      waiting = [];
      going = new Set();
      turn = -1;
      kind = null;
      picks = [];
      pick = -1;
      kindAskedAt = -Infinity;
      lastDay = null;
      lastSight = -Infinity;
      d.caption(null);
      void ask();
    },
    stop: () => {
      if (!town) return;
      town = null;
      if (timer) clearTimeout(timer);
      timer = null;
      if (mine && d.rig.follow === mine) d.rig.follow = null;
      mine = null;
      subject = null;
      kind = null;
      picks = [];
      d.caption(null);
    },
    frame: () => {
      if (!town || free || !subject || d.rig.follow === mine) return;
      // (The view steered by hand: whom it was with is let go, and nothing takes it back until it is asked to.)
      free = true;
      stay = false;
      tell();
    },
    stay: (on) => {
      if (!town || !subject || subject.id === null) return;
      stay = on;
      // (Staying with one a happening was of: told of by what they are at from here on.)
      if (on && subject.sight) return person(subject.id, 0);
      if (!on) heldUntil = 0;
      tell();
    },
    next: () => {
      if (!town) return;
      free = false;
      stay = false;
      heldUntil = 0;
      if (subject) subject.until = undefined;
      // (A kind of story followed: on to the next of it. U8.)
      if (kind !== null) {
        void ofKind(false);
        return tell();
      }
      if (waiting.length) {
        // (What waits is gone to before another of its people.)
        if (subject && !subject.sight) subject = null;
        choose();
      } else another();
      tell();
    },
    goWith: (id) => {
      if (!town) return;
      stay = true;
      person(id, 0);
    },
    letGo: () => {
      if (!town) return;
      if (mine && d.rig.follow === mine) d.rig.follow = null;
      free = true;
      stay = false;
      tell();
    },
    fight: (f) => {
      // (Drama followed, and the eye not kept with anyone: to the fight as it begins, with the one whose temper flared; to
      // a killing as it happens, U14, with the one who killed.)
      if (!town || kind !== "drama" || stay || free) return;
      lastSight = clock;
      // (Raiders seen coming, U15: with the first who gathers toward the gate, at the square where the road comes in.)
      const id = f.raid
        ? (f.seen.find((s) => s.does === "guard" || s.does === "watch") ?? f.seen[0])?.id
        : f.a;
      if (id === undefined) return;
      take(
        {
          id,
          ref: f.ref,
          title: f.raid
            ? "raiders at the gate"
            : f.visitor
              ? "a brawl at the market"
              : f.end === "dead"
                ? "a killing in the town"
                : "a fight in the street",
          words: f.words,
          why: f.words,
          lot: f.lot,
          rare: 1,
          sight: true,
        },
        SIGHT_MS * 2,
      );
    },
    follow: (k) => {
      if (!town || k === kind) return;
      kind = k;
      picks = [];
      pick = -1;
      stay = false;
      free = false;
      heldUntil = 0;
      if (k !== null) return void ofKind(true);
      // (Let go: the one followed for it is told of by what they are at, till the eye is led on.)
      if (subject?.why !== undefined) subject.why = undefined;
      choose();
      tell();
    },
  };
}
