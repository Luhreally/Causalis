// A fight seen in a town's street (town mode, U13; asked 2026-11-29: "regional brawls set up how it is in that game too
// where i can see the reactions of shocked civillians too?"): what the host tells the page of two of a place's people come to
// blows (host/placefight.ts), once, when it happens: where, who, how long it went on and how it ended, and each of those near
// enough to see it with what they did. The page draws it from this alone (view/placefight.ts), never asking the host a frame.

/** What one who saw a fight did: ran from it, stepped back from it, stood to watch, stepped in to part the two, ran for the
 * watch, or came as the watch; and (U14) went to one killed where they lie. */
export const PLACE_FIGHT_DOES = ["flee", "back", "watch", "part", "run", "guard", "tend"] as const;
export type PlaceFightDoes = (typeof PLACE_FIGHT_DOES)[number];
/** How a fight ended: the two spent and drawn apart, parted by those about, one knocked down, or the watch come; and (U14)
 * one killed. */
export const PLACE_FIGHT_ENDS = ["spent", "parted", "down", "watch", "dead"] as const;
export type PlaceFightEnd = (typeof PLACE_FIGHT_ENDS)[number];

/**
 * A fight's page (U13), by the town, when it began (its clock's seconds), the one who struck first and the one they fought
 * (their numbers: one may come to blows with two in the same ten minutes).
 */
export const placeFightRef = (town: string, t: number, id: number, with_: number): string =>
  `plcbr:${town}:${t}:${id}:${with_}`;
/** U14. A killing's page, by the town, the year, and which of its land's killings of that year it was. */
export const placeKillingRef = (town: string, year: number, j: number): string =>
  `plckl:${town}:${year}:${j}`;
/** U14. The town's court: its cases, the killings first. */
export const placeCourtRef = (town: string): string => `plcju:${town}`;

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
  /**
   * U14. A killing (its end "dead": the one killed is `down`, and lies where they fell): whether the one who killed was
   * taken there (by the watch, or held by those who stepped in), else they run from it. Absent: blows.
   */
  readonly killing?: { readonly taken: boolean };
  /**
   * U15. A pair of a brawl at the market (host/placeneighbours.ts): the other (`b`, then 0) is one come from a town the town
   * stands against, drawn among those come to its gate (view/gatefolk.ts): their party's name there, and their place in it.
   */
  readonly visitor?: { readonly visit: string; readonly k: number };
  /**
   * U15. Raiders seen coming up the town's road: no two fight; those who saw it (the town's people about) do as each does,
   * by the town's gate where its road comes in; the raiders drawn among those come to its gate (their party's name there).
   */
  readonly raid?: { readonly visit: string };
  /**
   * U17. The fight at the walls as raiders came (host/placesquads.ts): no two fight; those of the town who fought (their
   * numbers, whether each falls in it, whether each leads a squad) meet the raiders at the gate, where its road comes in;
   * the raiders drawn among those come to its gate (their party's name there, and how many of them are drawn).
   */
  readonly walls?: {
    readonly visit: string;
    readonly raiders: number;
    /** How long the blows go on (s): the fight is drawn from the alarm, as those at the gate run to it. */
    readonly blows: number;
    readonly fighters: readonly {
      readonly id: number;
      readonly falls: boolean;
      readonly lead: boolean;
    }[];
  };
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

/**
 * U14. A killing's page: as a fight's (the two are the one who killed, where the town knows who, and the one killed), and
 * why as the town knows it; the case at the town's court (whether it knows who did it, by whom it was seen, those who
 * bore witness by name, and what came of it).
 */
export type PlaceInspectKilling = Omit<PlaceInspectFight, "kind"> & {
  readonly kind: "killing";
  readonly why: readonly string[];
  readonly case: {
    readonly words: string;
    readonly witnesses: readonly { readonly name: string; readonly ref: string }[];
    /** The page of the one brought before it (null: none brought). */
    readonly ref: string | null;
  };
  /** The one killed's page (their page among the dead). */
  readonly deadRef: string;
};

/**
 * U14. The town's court: what its justice is (who judges, how far it reaches), its killings and what came of each, each a
 * key to its page; and its other cases of late, latest first, each a key to the one brought.
 */
export type PlaceInspectCourt = {
  readonly kind: "court";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly words: string;
  readonly killings: readonly { readonly words: string; readonly ref: string }[];
  readonly cases: readonly { readonly words: string; readonly ref: string | null }[];
  readonly held: number;
};
