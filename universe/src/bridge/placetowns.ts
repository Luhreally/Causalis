// Town to town (town mode, U15; asked 2026-11-29: "can i see town to town, or like regional brawls set up how it is in that
// game too"): what the host tells the page of a town's neighbours as its world reckons them, of the raiders met at its gate,
// and of the brawls at its market with those come from a town it stands against (host/placeneighbours.ts). Pages say who,
// what, cost and effect; the page draws a raid's coming and a market brawl from bridge/placefight.ts PlaceFight alone.
import type { PlaceFightWitness } from "./placefight.ts";

/** The town's neighbours' page (U15), and opened on one of them (after a bar: its town's ref). */
export const placeNeighboursRef = (town: string, of?: string): string =>
  `plcnb:${town}${of ? `|${of}` : ""}`;
/** U15. A raid's page: by the town and its party at the gate ("<day>.<k>"). */
export const placeRaidRef = (town: string, party: string): string => `plcrd:${town}:${party}`;
/** U17. The town's squads' page. */
export const placeSquadsRef = (town: string): string => `plcsq:${town}`;
/**
 * U15. A brawl at the market's page: by the town, when it began, the pair opened on (its place in the brawl), and the party
 * come to the town whose folk were at blows ("|<party>": two brawls begun in one hour are each their own). A ref without
 * the party (as written before it was named) opens the first brawl begun then.
 */
export const placeFrayRef = (town: string, t: number, k = 0, party?: string): string =>
  `plcmb:${town}:${t}:${k}${party ? `|${party}` : ""}`;

/**
 * How a town stands to another as its world reckons it, the gravest first: their realms at war; their lands' crews or gangs
 * at feud; their realms rivals; their realm holding its land by force, or the realm its land was torn from; bound by a pact,
 * a league, a marriage or an oath; trading; of one realm; at peace.
 */
export const PLACE_STANDINGS = [
  "war",
  "feud",
  "rivals",
  "held",
  "torn",
  "bound",
  "trade",
  "realm",
  "peace",
] as const;
export type PlaceStanding = (typeof PLACE_STANDINGS)[number];

/** One thing that stands between two towns, said, with its sign and the page that tells of it (null: none). */
export type PlaceBetween = {
  readonly kind: PlaceStanding;
  readonly icon: string;
  readonly words: string;
  readonly ref: string | null;
};

/** A town near this one, as its world reckons it. */
export type PlaceNeighbour = {
  /** Its own page (the world's), and its name and people. */
  readonly ref: string;
  readonly name: string;
  readonly people: number;
  /** Where it lies: in the town's own land, in a land bordering it, or down a trade road; said. */
  readonly by: "land" | "border" | "road";
  readonly where: string;
  /** Its realm, said (null: of none). */
  readonly realm: string | null;
  /** How it stands to the town, the gravest thing first: its sign and word, and all of what stands between them. */
  readonly standing: PlaceStanding;
  readonly icon: string;
  readonly standingWords: string;
  readonly between: readonly PlaceBetween[];
  /** What the town's people think of its folk, said with its number (-100 … 100), and what has deepened it. */
  readonly regard: string;
  readonly regardOf: number;
  /** The raids and the market brawls of it the town has met, each a line and its page, the latest first. */
  readonly met: readonly { readonly words: string; readonly ref: string }[];
  /** Its page opened on it. */
  readonly page: string;
};

/** U15. The neighbours' page: what the world gives of town to town, each neighbour, and what it cannot show. */
export type PlaceInspectNeighbours = {
  readonly kind: "neighbours";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly words: string;
  readonly neighbours: readonly PlaceNeighbour[];
  /** Opened on one (null: the list). */
  readonly opened: PlaceNeighbour | null;
  /** Raids and market brawls met, a line each with its page, the latest first. */
  readonly met: readonly { readonly words: string; readonly ref: string }[];
  /** What the world does not reckon between towns, said plainly. */
  readonly unknown: readonly string[];
};

/** U15. One answer open to the town as raiders come: what it does, whether it stands now, and why it cannot be given. */
export type PlaceRaidAnswer = {
  readonly key: "gate" | "arms" | "walls" | "indoors";
  readonly icon: string;
  readonly label: string;
  readonly words: string;
  /** It stands now (the gate shut, the town under arms, those under arms posted at the walls). */
  readonly on: boolean;
  /** The order that gives it, and the one that takes it back (null: none can be given now: `why`). */
  readonly order: { readonly type: string; readonly args: Record<string, unknown> } | null;
  readonly undo: { readonly type: string; readonly args: Record<string, unknown> } | null;
  readonly why: string | null;
};

/**
 * U15. A raid's page: who, whence and why; where and when; where it stands now (to come, at the gate, over); the town's
 * alarm and what its people did; the answers open to it; what it cost and how it ended, as the world's own tally says.
 */
export type PlaceInspectRaid = {
  readonly kind: "raid";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly who: string;
  readonly from: { readonly words: string; readonly ref: string | null };
  readonly when: string;
  readonly where: string;
  readonly state: "coming" | "at" | "over";
  readonly stateWords: string;
  /** Where the eye goes: the town's road in (the square, where it comes in). */
  readonly lot: number;
  readonly alarm: readonly string[];
  readonly seen: readonly PlaceFightWitness[];
  readonly answers: readonly PlaceRaidAnswer[];
  /** The town watched or stewarded: no answer is given from here, said. */
  readonly answerable: string | null;
  readonly went: readonly string[];
  readonly cost: readonly string[];
  /** The world's own page of it (null: none kept). */
  readonly eventRef: string | null;
  readonly neighbours: string;
  /** U17. The fight at the walls (null: not fought in the town, as before U17). */
  readonly walls: PlaceRaidWalls | null;
};

/**
 * U17. The fight at a town's walls on its raid's page: how it went, in a few lines; the squads that met the raiders (each
 * its leader's page), and who of the town fell, each with where they stood (told once it is over); the squads' page.
 */
export type PlaceRaidWalls = {
  readonly words: readonly string[];
  readonly squads: readonly { readonly id: number; readonly words: string; readonly ref: string }[];
  readonly fell: readonly {
    readonly id: number;
    readonly name: string;
    readonly ref: string;
    readonly words: string;
  }[];
  readonly squadsRef: string;
};

/** U17. A squad on the squads' page: who leads it, who is of it, where it stands and what that means as raiders come. */
export type PlaceSquad = {
  readonly lead: { readonly id: number; readonly name: string; readonly ref: string };
  readonly n: number;
  readonly members: readonly {
    readonly id: number;
    readonly name: string;
    readonly ref: string;
    readonly words: string;
  }[];
  /** Where it stands, said; its post by your order (null: with the rest), and its key among the page's posts. */
  readonly at: string;
  readonly post: number | null;
  readonly postKey: string;
  readonly words: string;
};

/**
 * U17. The squads' page: those the town stands to arms formed into squads, each with its keys (where it stands, who leads
 * it); the call to arms where none stand to it; where a squad may be posted; the last raid met.
 */
export type PlaceInspectSquads = {
  readonly kind: "squads";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly words: string;
  readonly squads: readonly PlaceSquad[];
  readonly under: number;
  readonly muster: PlaceRaidAnswer | null;
  readonly posts: readonly {
    readonly key: string;
    readonly label: string;
    readonly lot: number | null;
  }[];
  readonly raid: { readonly words: string; readonly ref: string } | null;
  readonly head: string | null;
};
