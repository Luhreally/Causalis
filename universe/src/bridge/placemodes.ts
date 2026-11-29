// A town entered, three ways (town mode; asked 2026-11-25: "an auto management and like gameplay mode where i just
// observe the sim too"): by hand, as it was; watched, with no order given and the eye led to what happens; or run by the
// town's own head, who gives the very orders a player would (host/steward.ts). Which, is kept with the town's place
// (host/place.ts), out of the world's hash. What the host tells the page of each is here.

/** How a town entered is run: by the player's hand, by no one (watched), by its own head (stewarded). */
export const PLACE_MODES = ["hand", "watch", "steward"] as const;
export type PlaceMode = (typeof PLACE_MODES)[number];

/** Something worth the eye in a place: when (its clock), said in a line, and where. */
export type PlaceSight = {
  readonly t: number;
  readonly words: string;
  /** Who it is of (their number in the place; null: no one living), and the lot it is at (bridge/place.ts PLACE_AT). */
  readonly id: number | null;
  readonly lot: number;
  /** Where that is, said ("At the smithy", "In the fields"). */
  readonly where: string;
  /** The page that tells more (null: none). */
  readonly ref: string | null;
  /** How seldom its kind has come in this town, as far as its log remembers: the seldomer, the more it is worth the eye (0 … 1). */
  readonly rare: number;
  /** Until when it goes on (its clock; a fire fought, a burial held), where it does. */
  readonly until?: number;
};

/** An order the town's head would give now (sim/town/managed.ts), with the reason it is given for. */
export type StewardOrder = {
  /** Its number among its head's orders: the page gives each once, those after the last it gave. */
  readonly n: number;
  readonly type: string;
  readonly args: Record<string, unknown>;
  /** What it is of, by which it is found again ("respond:firebreaks", "prio:412", "site:3", "shelter"). */
  readonly key: string;
  readonly why: string;
};

/** What a town watched, or stewarded, tells the page a few times a second. */
export type PlaceWatch = {
  readonly mode: PlaceMode;
  readonly t: number;
  /** What happened since the moment asked from, the oldest first; and what goes on now (a fire, a burial). */
  readonly sights: readonly PlaceSight[];
  /** The town's head, who stewards it: by name, their page, who they are in the place (null: it has none living). */
  readonly head: {
    readonly name: string;
    readonly ref: string;
    readonly id: number | null;
    /** What they are like, in a few words ("cautious, thrifty"). */
    readonly temper: string;
  } | null;
  /** The orders its head has decided on that have yet to be given (stewarded only). */
  readonly orders: readonly StewardOrder[];
  /** Whether it has orders standing (a town watched lives by those given it before, until they are taken back). */
  readonly managed: boolean;
};

/** One of a place's people the eye may go with: who, by name, what they are at and why, in words. */
export type PlaceWatched = {
  readonly id: number;
  readonly ref: string;
  readonly name: string;
  readonly words: string;
  readonly lot: number;
};

/**
 * Watch with a story (U8): what the eye follows, by kind. Drama (a feud, one in trouble), love (a courtship to a
 * pairing), a family (a household's run of days, a sickness through it), work (a rivalry at one workplace, a fine work).
 */
export const PLACE_FOLLOW = ["drama", "love", "family", "work"] as const;
export type PlaceFollowKind = (typeof PLACE_FOLLOW)[number];
/** What a thread is of: each read off the log and the ties as they stand (host/placestory.ts). */
export type PlaceThreadKind = "feud" | "trouble" | "love" | "family" | "sickness" | "work";

/** A beat of a story: when (its clock), that said ("Today", "Day 41 of year 150"), and what befell, in a line. */
export type PlaceBeat = { readonly t: number; readonly when: string; readonly words: string };

/**
 * A thread (U8): a short story of the town read off what its log and ties keep. Who it is of (the living first), its last
 * few beats with their days, the oldest first, and where it stands now; how telling it is (the seldomer its beats and the
 * nearer, the more), and where the eye goes for it.
 */
export type PlaceThread = {
  readonly key: string;
  readonly kind: PlaceThreadKind;
  readonly icon: string;
  readonly title: string;
  readonly who: readonly {
    readonly id: number;
    readonly name: string;
    readonly ref: string;
    readonly living: boolean;
  }[];
  readonly beats: readonly PlaceBeat[];
  readonly now: string;
  readonly weight: number;
  /** When its last beat came (its clock). */
  readonly last: number;
  readonly go: { readonly id: number | null; readonly lot: number | null } | null;
};

/** A beat of a day's chronicle: what befell whom, how seldom its kind comes, its page and where the eye goes for it. */
export type PlaceTold = {
  readonly t: number;
  readonly icon: string;
  readonly words: string;
  readonly ref: string | null;
  readonly go: { readonly id: number | null; readonly lot: number | null } | null;
  readonly rare: number;
  /** The thread it is a beat of, said ("Ama and Tor's feud"; null: none). */
  readonly thread: string | null;
};

/** A day of a town told (U8): "Yesterday in Githuford", its three to five most telling beats, the rarest first. */
export type PlaceChronicle = {
  readonly day: number;
  readonly title: string;
  /** The day said ("day 41 of year 150"). */
  readonly when: string;
  readonly beats: readonly PlaceTold[];
  /** Where nothing out of the way befell anyone that day, said (null: something did). */
  readonly quiet: string | null;
  /** The first day the town's log still keeps (its days before are gone from it), and the day before this one's. */
  readonly first: number;
};

/** One the eye may follow next for a kind of story (U8): who, and why, in words ("her feud with Tor came to blows today"). */
export type PlaceFollowed = {
  readonly id: number;
  readonly name: string;
  readonly ref: string;
  readonly why: string;
  readonly thread: string;
  readonly kind: PlaceThreadKind;
};
