// A fight seen in a town's street (town mode, U13; asked 2026-11-29: "regional brawls set up how it is in that game too
// where i can see the reactions of shocked civillians too?"): what the host tells the page of two of a place's people come to
// blows (host/placefight.ts), once, when it happens: where, who, how long it went on and how it ended, and each of those near
// enough to see it with what they did. The page draws it from this alone (view/placefight.ts), never asking the host a frame.

/** What one who saw a fight did: ran from it, stepped back from it, stood to watch, stepped in to part the two, ran for the
 * watch, or came as the watch. */
export const PLACE_FIGHT_DOES = ["flee", "back", "watch", "part", "run", "guard"] as const;
export type PlaceFightDoes = (typeof PLACE_FIGHT_DOES)[number];
/** How a fight ended: the two spent and drawn apart, parted by those about, one knocked down, or the watch come. */
export const PLACE_FIGHT_ENDS = ["spent", "parted", "down", "watch"] as const;
export type PlaceFightEnd = (typeof PLACE_FIGHT_ENDS)[number];

/**
 * A fight's page (U13), by the town, when it began (its clock's seconds), the one who struck first and the one they fought
 * (their numbers: one may come to blows with two in the same ten minutes).
 */
export const placeFightRef = (town: string, t: number, id: number, with_: number): string =>
  `plcbr:${town}:${t}:${id}:${with_}`;

/**
 * U13. A fight in the street as the view draws it: its page; when it began (the town's clock) and how long it went on (its
 * seconds); the lot it is fought at (its door on the street, or the square, or the fields); the two (their numbers in the
 * place) and the one knocked down (0: none); how it ended; and those who saw it, each with what they did, how soon after it
 * began (seconds), and the lot they make for (their home, fleeing; the guard's post, running for the watch; else the
 * fight's own). And a line of it, for the watch's caption.
 */
export type PlaceFight = {
  readonly ref: string;
  readonly at: number;
  readonly len: number;
  readonly lot: number;
  readonly a: number;
  readonly b: number;
  readonly down: number;
  readonly end: PlaceFightEnd;
  /** When the two were parted, or the watch came (seconds after it began; the length where neither). */
  readonly stopped: number;
  readonly seen: readonly {
    readonly id: number;
    readonly does: PlaceFightDoes;
    readonly after: number;
    readonly to: number;
  }[];
  readonly words: string;
};

/** One who saw a fight, on its page: by name, their page, what they did and what they made of it, each said. */
export type PlaceFightWitness = {
  readonly id: number;
  readonly name: string;
  readonly ref: string;
  readonly icon: string;
  readonly does: string;
  readonly felt: string;
  /** What they are to the two, said ("brother of Ada", "a friend of Tor"; "": nothing). */
  readonly tie: string;
};

/**
 * U13. A fight's page: who, where and when, how it went and how it ended, who saw it and what each did and made of it,
 * and what it cost (the hurt, what the two and those who saw it think of them since, the case before the town's justice).
 * Read off what the place kept of it, never how it was reckoned.
 */
export type PlaceInspectFight = {
  readonly kind: "fight";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  /** The two: by name, their page, their number, and how each came out of it, said. */
  readonly two: readonly {
    readonly id: number;
    readonly name: string;
    readonly ref: string;
    readonly words: string;
  }[];
  /** Where it was, said, and the lot (null: out of the town's sight, nowhere told). */
  readonly where: string;
  readonly lot: number | null;
  readonly when: string;
  /** How it went and how it ended, in a few lines. */
  readonly went: readonly string[];
  readonly seen: readonly PlaceFightWitness[];
  /** What it cost, a line each: the hurt, what it did to who thinks what of whom, the case. */
  readonly cost: readonly string[];
  /** The case before the town's justice, said, and the page of the one brought (null: none brought). */
  readonly court: { readonly words: string; readonly ref: string | null };
  /** Whether the place kept a full account of it (else only its line in the log: a fight from before U13). */
  readonly kept: boolean;
};
