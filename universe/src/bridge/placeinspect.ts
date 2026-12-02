// The town mode's own inspector (asked 2026-11-25: "the ui and ux could be better ... there should be more detail"): what
// the host tells the page of one of a place's people, or of one of its lots, laid out as a colony sim's inspector is
// laid out: who and what first (a portrait, what they are at and why, their mood and health, four need bars), the rest
// a tab away, and the long sentences behind ⓘ. Read of the place as kept: asking moves nothing (host/placeinspect.ts).
import type { Portrait } from "./inspect.ts";
import type { MemberState } from "./body.ts";
import type { WoundMember } from "./wounds.ts";
import type { PlaceBillRow, PlaceStoreTakes } from "./place.ts";
import type { PlaceThread, PlaceTold } from "./placemodes.ts";
import type { PlaceInspectCourt, PlaceInspectFight, PlaceInspectKilling } from "./placefight.ts";
import type { PlaceInspectNeighbours, PlaceInspectRaid, PlaceInspectSquads } from "./placetowns.ts";

/** One reason a mood stands where it does: said, how much it moves it (points of a hundred), and for how long yet. */
export type PlaceThought = {
  readonly words: string;
  readonly size: number;
  /** Days it will go on for, as things stand (null: while what causes it lasts). */
  readonly days: number | null;
  /** Its sign. */
  readonly icon: string;
  /** Whom or what it came of: one of the town's people, or one of its lots (null: nothing one). */
  readonly from?: { readonly ref: string | null; readonly name: string } | null;
};

/** A need of theirs: its name, how full it is (0 … 1), how hard it presses (0 … 1). */
export type PlaceNeed = {
  readonly name: string;
  readonly level: number;
  readonly press: number;
  /** A need met by the day, not by the hour (comfort, beauty): what meets it or does not, in words; none sought before work. */
  readonly words?: string;
};

/** One of the people named on an inspector: who, their page, a word beside them. */
export type PlaceNamed = {
  readonly id: number | null;
  readonly ref: string;
  readonly name: string;
  readonly words: string;
};

export type PlaceInspectPerson = {
  readonly kind: "person";
  readonly id: number;
  /** Their page in the place, and the god game's page of them where it has one (a key figure, one of its roster). */
  readonly ref: string;
  readonly page: string;
  /** Their family's page in the town (P3). */
  readonly familyRef: string;
  /** Their character and mind (R2). */
  readonly characterRef: string;
  /** Their body and what it is written in (R4). */
  readonly bodyRef: string;
  /** Why they do what they do (R7). */
  readonly whyRef: string;
  /** The head's desk, where they run the town as its head (U7; null: they do not). */
  readonly desk: string | null;
  /** R1. Their nearest kin a tap away: mother, father, the one they are paired with, their children (the most told). */
  readonly kin: readonly {
    readonly name: string;
    readonly ref: string | null;
    readonly words: string;
  }[];
  readonly name: string;
  readonly portrait: Portrait | null;
  readonly age: number;
  /** Their trade, in a word ("farmer", "child"), and the trade an order holds them to (null: none). */
  readonly trade: string;
  readonly bound: string | null;
  /** Drafted by your word (R9): where they were told to stand (-9: with the rest under arms), or null. */
  readonly drafted: number | null;
  /**
   * U17: the squad they stand to arms in, and where it stands ("In Ada Holt's squad, at the gate"; null: none), and the
   * squads' page.
   */
  readonly squad?: { readonly words: string; readonly ref: string } | null;
  /** What they are at now, and why, in a line each. */
  readonly now: string;
  readonly why: string;
  /** Where they are (a lot or PLACE_AT) and where they are going. */
  readonly at: number;
  readonly to: number;
  /** Their mood (-100 … 100), said in a word, the mood below which they heed no order, and its reasons. */
  readonly mood: number;
  readonly moodWord: string;
  readonly breakAt: number;
  readonly thoughts: readonly PlaceThought[];
  /** Their four needs, and the fullness at which a need presses harder than their next hour's work is worth. */
  readonly needs: readonly PlaceNeed[];
  readonly serves: number;
  /** How they are: 0 well, 1 hurt, 2 sick, 3 up with a wound bound; said in a line (null: well); days in want. */
  readonly health: number;
  readonly healthWords: string | null;
  readonly mark: string | null;
  /** P4. Their household's table (the foods its pantry holds), and what they take and need (null: nothing). */
  readonly table: string;
  readonly takes: string | null;
  /** P6. The bondage they are held in, in words (null: free), and whether your word may free them. */
  readonly bond: string | null;
  readonly freeable: boolean;
  readonly lack: number;
  /** Their skill at their trade, said short ("skilled, 1,240 h"), and in full. */
  readonly skill: string | null;
  readonly skillWords: string | null;
  /** Their skill at every kind of work (the Skills tab): its name, hours, level in a word, how fit for it, whether taught it. */
  readonly skills: readonly {
    readonly name: string;
    readonly hours: number;
    readonly level: number;
    readonly words: string;
    readonly fit: number;
    readonly passion: boolean;
    readonly own: boolean;
  }[];
  /** What their household taught them, said (null: nothing yet). */
  readonly taught: string | null;
  /**
   * Their body as it is (the Health tab): each member not whole, its words and how it is (abed with a wound, mending,
   * scarred, lame), drawn on their figure; and how they are, line by line.
   */
  readonly body: readonly {
    readonly member: WoundMember;
    readonly words: string;
    readonly state: MemberState;
  }[];
  readonly healthRows: readonly (readonly [string, string])[];
  /**
   * Their day (the Work tab, N7): today an hour at a time from midnight, at work, at play or at home; and its working day,
   * its days of rest, its games, line by line.
   */
  readonly day: readonly ("work" | "play" | "home")[];
  readonly dayRows: readonly (readonly [string, string])[];
  /**
   * U10. What is set for them in the town only: their hours (PLACE_HOUR_SIGNS, 24 of them from midnight; null: none set),
   * said in a line; the town's own kinds of work (PLACE_OWN_KINDS' order: 0 never … 3 first; null: as they would);
   * whether they are its healer now, and why Make healer would not make them it (null: it would).
   */
  readonly hours: string | null;
  readonly hoursWords: string;
  /** U16. The area they are kept to, said (why, and what of their day it keeps them from), and its page (null: none). */
  readonly kept: { readonly words: string; readonly ref: string } | null;
  readonly own: readonly (number | null)[];
  readonly healer: boolean;
  readonly healerNot: string | null;
  /**
   * U18. Whether they are its teacher now; and, for a child, the hours the town's teacher has given them, said (null:
   * none given, or grown).
   */
  readonly teacher: boolean;
  readonly lessons: string | null;
  /**
   * Whom they know (the Social tab, N8), the most thought of first: each named, how they know them and what they think of
   * them (-100 … 100), and a line of the count (friends, rivals).
   */
  readonly ties: readonly (PlaceNamed & {
    readonly regard: number;
    /** Why, the strongest reasons first (Q2), and their portrait for the web. */
    readonly why: string;
    readonly portrait: Portrait | null;
  })[];
  readonly tiesWords: string;
  /** What those they know think of each other (indices into `ties`), for the web; and how the town thinks of them. */
  readonly web: readonly { readonly a: number; readonly b: number; readonly regard: number }[];
  readonly repute: string;
  /** U13. The fights they were in or saw, the latest first: a line each and its page (absent: none kept). */
  readonly fights?: readonly { readonly words: string; readonly ref: string }[];
  /** What they have and wear (the Gear tab), line by line; a thing of theirs with its page's ref (O5). */
  readonly gear: readonly (readonly [string, string, string | null])[];
  /** R3. What they hold slot by slot, and all they hold and carry by the stuff it is. */
  readonly inventory: PlaceInventory;
  /** Their temper in a few words, and in full. */
  readonly temper: string;
  readonly temperWords: string;
  /** Their own nature (its facets) and what they hold dear, in a few words each. */
  readonly nature: string;
  readonly values: string;
  /** Their home and their work: the lot, said. */
  readonly home: { readonly lot: number; readonly words: string; readonly ref: string };
  readonly work: { readonly lot: number; readonly words: string; readonly ref: string } | null;
  /** What they carry, said (null: nothing); their household's pantry, said. */
  readonly holds: string | null;
  readonly pantry: string;
  /** Who they live with, whom they are paired with, their friend. */
  readonly household: readonly PlaceNamed[];
  readonly mate: PlaceNamed | null;
  readonly friend: PlaceNamed | null;
  /** What befell them since the town was entered, the latest first, each on its day. */
  readonly life: readonly string[];
  /** The long sentences, for those who ask (ⓘ): how a need is weighed against work, what a mood moves. */
  readonly prose: readonly string[];
  /**
   * How closely they are followed (tiers: 0 in full, 1 at the hour, 2 among the folk), said; and whether by the player's
   * word, for good or (`soft`) for a day from being looked at.
   */
  readonly tier: {
    readonly tier: number;
    readonly words: string;
    readonly pinned: boolean;
    readonly soft: boolean;
  };
};

export type PlaceInspectLot = {
  readonly kind: "lot";
  readonly lot: number;
  readonly ref: string;
  /** What it is ("the smithy", "a home"), its sign, and how long it has stood (years; null: not told). */
  readonly name: string;
  readonly icon: string;
  readonly years: number | null;
  /** Who works in it, lives in it, is in it now: how many, and the first of each by name. */
  readonly working: number;
  readonly living: number;
  readonly here: number;
  readonly people: readonly PlaceNamed[];
  /** What it holds, good by good, the most first: its name, how much, its unit. */
  readonly stock: readonly { readonly name: string; readonly n: number; readonly unit: string }[];
  /** Its work stopped by an order (null: no work is done in it). */
  readonly shut: boolean | null;
  /** Its works (N11), the latest first: what each is and shows, said, and its maker. */
  readonly works: readonly PlaceNamed[];
  /** What is made here and its bills (N10), and, for one of its stores, what it takes (null: it is no store). */
  readonly bills: readonly PlaceBillRow[];
  readonly takes: PlaceStoreTakes | null;
  /** Going up: how far (0 … 1), what is seen of it, and its hands (null: it stands). */
  readonly site: { readonly share: number; readonly stage: string; readonly hands: number } | null;
  /** A line under it (what it is for, what lies on it). */
  readonly words: string;
  /**
   * Its zone by your order (O2): a meeting place, kept clear, or none; whether it may be kept clear (no store: its
   * households fetch their food there); and whose company it gathers (a meeting place: those of so many homes).
   */
  readonly zone: "meet" | "clear" | null;
  readonly clearable: boolean;
  readonly zoneWords: string;
  /**
   * Whether it is the guard's post by your order (O7), whether it may be one (any lot, its walls' site), and what comes of
   * it: those standing to arms there, the homes within a cry of it watched.
   */
  /** P5. How warm it keeps those in it against the cold out of doors, in words (null: not a building one is in). */
  readonly warmth: string | null;
  readonly post: boolean;
  readonly postable: boolean;
  readonly postWords: string;
  /**
   * What the town could be asked to raise here (P1), on the lots this one is of in step with its size: each with the
   * first of those lots, and how many households live on them now, whose homes it would clear.
   */
  readonly raiseHere: readonly {
    readonly what: string;
    readonly icon: string;
    readonly name: string;
    readonly note: string;
    readonly at: number;
    readonly lots: number;
    readonly clears: number;
  }[];
  /** What its ground is: its land's soil, and the rock under it. */
  readonly ground: string;
  /**
   * U12. What is going up on it by your hand, the first given (absent: nothing): what, how far (0 … 1), its crew and how
   * many of them are at it now, and whether you stopped it; said.
   */
  readonly hand?: {
    readonly words: string;
    readonly share: number;
    readonly hands: number;
    readonly crew: number;
    readonly busy: number;
    readonly stopped: boolean;
    readonly home: boolean;
    /** The hands it goes on with, stopped (its own: a home's crew, a thing's two). */
    readonly goOn: number;
  };
  /** U12. Its things made by your hand, said, and the page where more are made (absent: nothing to furnish here). */
  readonly furnish?: { readonly words: string; readonly ref: string };
};

/**
 * U12. The lots a raise fits, lit on the town (a picker: a building's kind, or a home). Each lot it fits from (the first
 * of its lots in step with its size) with the households whose homes it would clear; and for every lot of the town
 * read, lowest first, whether it is lit, or which of `whys` says why not (a letter each: "." lit, "a" the first why, …).
 * Asked once as it opens: the view lights those lots, and a tap on one opens that raise there.
 */
export type PlaceInspectPick = {
  readonly kind: "pick";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  /** What is raised ("home", or a building's kind), its name, and how many lots it takes. */
  readonly what: string;
  readonly raise: string;
  readonly lots: number;
  /** Two numbers each, lowest first: the first lot it fits from, and how many households' homes it would clear there. */
  readonly fits: readonly number[];
  readonly lit: string;
  readonly whys: readonly string[];
  /** What it takes and how it goes up, said; and why it can be raised nowhere, where it cannot (null: it can). */
  readonly words: string;
  readonly none: string | null;
};

/**
 * U12. A home's or a building's things made by your hand (FURNISH): what is made and what it is worth to whom, at the day's
 * turn; what is being made and how far; and what can be made, each with what it takes of the town's stores and of its
 * land, its hands and its time, and why not where it cannot be.
 */
export type PlaceInspectFurnish = {
  readonly kind: "furnish";
  readonly ref: string;
  readonly lotRef: string;
  readonly lot: number;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly made: readonly {
    readonly icon: string;
    readonly name: string;
    readonly words: string;
  }[];
  readonly going: readonly {
    readonly icon: string;
    readonly name: string;
    readonly share: number;
    readonly words: string;
  }[];
  readonly can: readonly {
    readonly key: string;
    readonly icon: string;
    readonly name: string;
    readonly words: string;
    readonly takes: string;
    readonly why: string | null;
  }[];
  /** What its things are worth together, to whom, and when it is read. */
  readonly worth: string;
  readonly words: string;
};

/** A thing inside a building (O3), on its grid of tiles: what, its sign, its name, where and how big (tiles), said. */
export type PlaceInsideThing = {
  readonly kind: string;
  readonly glyph: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly d: number;
  readonly words: string;
  /** Its page, a thing one holds (O5), else null. */
  readonly ref: string | null;
};
/**
 * Inside a lot (O3): its grid (tiles a metre square, across and deep, the street's side at the top), its rooms, what
 * stands in them, those here now on their tiles, and what the plan does not show, said.
 */
export type PlaceInspectInside = {
  readonly kind: "inside";
  readonly lot: number;
  readonly ref: string;
  readonly lotRef: string;
  readonly name: string;
  readonly icon: string;
  readonly w: number;
  readonly d: number;
  readonly rooms: readonly {
    readonly name: string;
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly d: number;
    /** Its room read (O4): its floor a head, its beds, its hearth, or its benches for those who work there. */
    readonly words: string;
  }[];
  readonly things: readonly PlaceInsideThing[];
  /** The things of its people kept here (O5), each to its page: a cook's pot, the tools of those at home in its chest. */
  readonly items: readonly {
    readonly ref: string;
    readonly glyph: string;
    readonly name: string;
    readonly words: string;
  }[];
  readonly people: readonly {
    readonly id: number;
    readonly ref: string;
    readonly name: string;
    readonly x: number;
    readonly y: number;
    readonly words: string;
  }[];
  readonly words: string;
};

/**
 * A thing one of a town's people holds, on its own page (O5, asked for an artifact page: creator, owner, material, what it
 * was made for): what it is and of what, how fine against what the town's middling hands make of it, who made it and
 * when, who holds it, how worn and how long it has left in use, and what it is to its holder.
 */
export type PlaceInspectItem = {
  readonly kind: "item";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly holder: { readonly name: string; readonly ref: string };
  readonly maker: { readonly name: string; readonly ref: string | null } | null;
  readonly stuff: string;
  /** Its quality (5 … 99), its grade, and what the town's middling hands make of its kind. */
  readonly q: number;
  readonly grade: string;
  readonly mid: number;
  /** Thousandths of its life used, and the days of use left it (at the rate it is used). */
  readonly wear: number;
  readonly daysLeft: number;
  readonly made: string;
  /** What it is for, where it is, and what it is to its holder's mood (a condition while they hold it). */
  readonly use: string;
  readonly where: string;
  readonly mood: number;
};

/**
 * A town's fields and its flock (O6): who is out in them now and on which field (its plan's, by placeFieldOf; -1: with the
 * flock at its pasture), how many work them, at the place's hour. The page lays them on the town's own plan: each field's
 * crop as it stands at that hour, the year in them, the flock and what is after it (view/fields.ts, as its 3D draws them).
 */
export type PlaceInspectFields = {
  readonly kind: "fields";
  readonly ref: string;
  readonly lotRef: string;
  readonly name: string;
  readonly icon: string;
  /** The place's clock, to the hour; and how many fields it lays. */
  readonly t: number;
  readonly fields: number;
  readonly working: {
    readonly farmers: number;
    readonly herders: number;
    readonly foragers: number;
  };
  readonly people: readonly {
    readonly id: number;
    readonly ref: string;
    readonly name: string;
    readonly field: number;
    readonly words: string;
  }[];
  /** Those out in them past the ones listed; and how many are on each field now, and with the flock. */
  readonly more: number;
  readonly onField: readonly number[];
  readonly atPasture: number;
};

/**
 * What lies below a town and the water it draws (O8): its land's soil and its rocks, each its share; what its lodes have
 * given, how deep they are dug, and whether they gave out; its water at hand (a river, a lake, the sea) or its wells,
 * and the rain on its land. Read of its world: the same as its land's page and its Build sheet tell.
 */
export type PlaceInspectBelow = {
  readonly kind: "below";
  readonly ref: string;
  readonly lotRef: string;
  readonly name: string;
  readonly icon: string;
  readonly soil: string;
  readonly rocks: readonly { readonly name: string; readonly share: number }[];
  /** Each lode dug: what of, how deep (0 the top … 3 the deepest), and the year it gave out (null: worked still). */
  readonly lodes: readonly {
    readonly kind: string;
    readonly name: string;
    readonly tier: number;
    readonly out: number | null;
    readonly words: string;
  }[];
  /**
   * U18. Each lode its land works that the town could take in hand, and why it cannot now (null: it can); the one in hand
   * (its crew given and at it now, stopped, the year its lode gave out, and all of it said); the town's own heap of what
   * its digs brought up, said (null: none); and who decides what here.
   */
  readonly take: readonly {
    readonly kind: string;
    readonly name: string;
    readonly can: string | null;
    /** The crew it is given at first. */
    readonly hands: number;
  }[];
  readonly dig: {
    readonly kind: string;
    readonly name: string;
    readonly hands: number;
    /** The most hands it can be given, and those it goes on with once stopped. */
    readonly most: number;
    readonly goOn: number;
    readonly crew: number;
    readonly stopped: boolean;
    readonly out: number | null;
    readonly words: string;
  } | null;
  readonly heap: string | null;
  readonly decide: PlaceDecide;
  /** Its water at hand (null: none), its wells standing, the rain on its land (mm a year), and all of it said. */
  readonly water: "river" | "lake" | "sea" | null;
  readonly wells: number;
  readonly rain: number;
  readonly undersea: boolean;
  readonly words: string;
};

/**
 * A work of the town on its own page (O9): what it is, how fine, where it is kept, who made it and when, what it shows
 * (a happening of the town, and whom), and the homes it is in sight of, whose finest it is.
 */
export type PlaceInspectWork = {
  readonly kind: "work";
  readonly ref: string;
  readonly lotRef: string;
  readonly name: string;
  readonly icon: string;
  readonly quality: string;
  readonly kept: string;
  readonly made: string;
  readonly maker: { readonly name: string; readonly ref: string | null };
  readonly shows: string;
  readonly whom: { readonly name: string; readonly ref: string } | null;
  readonly seenBy: number;
  readonly words: string;
};
/**
 * A town's legends (O9): its works, the finest first, each to its page; the battles its men were in; and the rarest of
 * what its log keeps, the oldest first, each with whom it befell, a tap away while they are of the town.
 */
export type PlaceInspectLegends = {
  readonly kind: "legends";
  readonly ref: string;
  readonly lotRef: string;
  readonly name: string;
  readonly icon: string;
  readonly works: readonly {
    readonly ref: string;
    readonly name: string;
    readonly words: string;
  }[];
  readonly battles: readonly { readonly name: string; readonly ref: string }[];
  readonly lines: readonly {
    readonly when: string;
    readonly words: string;
    readonly ref: string | null;
  }[];
  readonly words: string;
};

/**
 * A town's gate (P2): who has come to it this year and who is to come, each on its day, what they are and from where, why
 * they came, and the page of what sent them; whether it is shut to newcomers by order, and what that does.
 */
export type PlaceInspectGate = {
  readonly kind: "gate";
  readonly ref: string;
  readonly lotRef: string;
  readonly name: string;
  readonly icon: string;
  readonly shut: boolean;
  readonly orderWords: string;
  readonly arrivals: readonly {
    readonly when: string;
    readonly icon: string;
    readonly who: string;
    readonly words: string;
    readonly ref: string | null;
    readonly past: boolean;
    readonly asks: boolean;
    /** U11: its own page (null: none), whether it comes today, where it is now (today's only), and its answer by word. */
    readonly party: string | null;
    readonly today: boolean;
    readonly state: string | null;
    readonly answer: "in" | "away" | null;
  }[];
  readonly words: string;
  /** U11. The party the page is opened on (a tap on them in the town, or on their row), else null. */
  readonly party: PlaceGateParty | null;
};

/** Where a party at the gate is (U11): to come, in the town, being turned away, turned away, let in to live, gone on. */
export type PlaceGateState = "coming" | "in" | "turning" | "turned" | "taken" | "gone";
/**
 * U11. One party at a town's gate: who, from where and why, when it comes, where it is now, its answer by word and what each
 * answer would do (or why it can be given none now), and a caravan's barter while it is in the town.
 */
export type PlaceGateParty = {
  readonly id: string;
  readonly ref: string;
  readonly kind: string;
  readonly icon: string;
  readonly who: string;
  readonly words: string;
  readonly when: string;
  readonly state: PlaceGateState;
  readonly stateWords: string;
  readonly answer: "in" | "away" | null;
  readonly answerable: boolean;
  readonly notWhy: string | null;
  readonly answers: { readonly in: string; readonly away: string; readonly order: string };
  readonly barter: PlaceGateBarter | null;
  readonly barterLater: string | null;
  /** The event behind it (a migration, an envoy's), for its page; null: none kept. */
  readonly eventRef: string | null;
};
/** A caravan's goods each way at the town's land's market prices, beside what the town holds (U11): read only. */
export type PlaceGateBarter = {
  readonly brings: readonly PlaceGateGoods[];
  readonly wants: readonly PlaceGateGoods[];
  readonly worth: string;
  readonly words: string;
};
export type PlaceGateGoods = {
  readonly good: number;
  readonly name: string;
  /** How many (units), what a unit is, its price a unit and theirs in all (coin), and what the town holds of it (units). */
  readonly n: number;
  readonly unit: string;
  readonly price: number;
  readonly coin: number;
  readonly held: number;
  readonly words: string;
};

/** One's family in the town (P3): each of their kin a key while of the town, as deep as it has kept them. */
export type PlaceInspectFamily = {
  readonly kind: "family";
  readonly ref: string;
  readonly personRef: string;
  readonly name: string;
  readonly icon: string;
  readonly parents: readonly {
    readonly name: string;
    readonly ref: string | null;
    readonly words: string;
  }[];
  readonly grandparents: PlaceInspectFamily["parents"];
  readonly mate: PlaceInspectFamily["parents"][number] | null;
  /** Their pairing set for a day to come with the one named (courting). */
  readonly promised: boolean;
  readonly siblings: PlaceInspectFamily["parents"];
  readonly children: PlaceInspectFamily["parents"];
  readonly grandchildren: PlaceInspectFamily["parents"];
  /** Those they share a home with, each with what they are to them where the town kept it (U2). */
  readonly household: PlaceInspectFamily["parents"];
  /** Their kin living in the town: by the same reader the Social tab's household rows go by (U2). */
  readonly inTown: number;
  readonly words: string;
};

/**
 * The bound of a town (P6): the share of its land's people in each kind of bondage and how many of the town so; captives its
 * realm holds in its land; those its justice holds; and the bound of the town, each a key to their page, where your word
 * may free them.
 */
export type PlaceInspectBound = {
  readonly kind: "bound";
  readonly ref: string;
  readonly lotRef: string;
  readonly name: string;
  readonly icon: string;
  readonly kinds: readonly {
    readonly name: string;
    readonly words: string;
    readonly here: number;
  }[];
  readonly captives: string | null;
  readonly held: number;
  readonly people: readonly {
    readonly name: string;
    readonly ref: string;
    readonly words: string;
  }[];
  readonly freed: number;
  readonly words: string;
};

/**
 * A town's faith and rank (P7): its land's faith and whom it worships, how devout and how given to rank its people are, its
 * shrines and temples (each a key) and what having them or not is to its people; its hall, and those of rank, each a key,
 * with what it is to them.
 */
export type PlaceInspectFaith = {
  readonly kind: "faith";
  readonly ref: string;
  readonly lotRef: string;
  readonly name: string;
  readonly icon: string;
  readonly faith: string;
  readonly ways: string;
  readonly shrines: readonly { readonly name: string; readonly ref: string }[];
  readonly riteWords: string;
  readonly hall: { readonly name: string; readonly ref: string } | null;
  readonly rankWords: string;
  readonly ranked: readonly {
    readonly name: string;
    readonly ref: string;
    readonly words: string;
  }[];
  readonly words: string;
};

/**
 * What one holds (R3): each thing in its slot, how worn, working or not; and all they hold and carry by the stuff it is,
 * each with its weight (kg) and its colour as the world's matter has it.
 */
export type PlaceInventory = {
  readonly slots: readonly {
    readonly slot: string;
    readonly icon: string;
    readonly name: string;
    readonly ref: string | null;
    /** Its life used, 0 … 100. */
    readonly wear: number;
    readonly state: "working" | "failing" | "worn out";
  }[];
  readonly materials: readonly {
    readonly name: string;
    readonly kg: number;
    readonly colour: string;
  }[];
  readonly kg: number;
};

/**
 * One of a town's dead (R1), on a page that outlives them: what took them and when, their life in short, their kin and
 * those they knew a tap away (living or kept so), and what they carried in mind at the end.
 */
export type PlaceInspectDead = {
  readonly kind: "dead";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  /** "Died day 41 of year 150, aged 63". */
  readonly sub: string;
  /** What took them, as the town's log told it. */
  readonly death: string;
  /** Their life in short: born where and when, their trade, their household's home. */
  readonly life: readonly string[];
  /** Their kin (parents, mate, children) and those they knew, each with what they were to them. */
  readonly kin: PlaceInspectFamily["parents"];
  readonly knew: PlaceInspectFamily["parents"];
  /** What they carried in mind at the end: each memory's icon, words and its weight then. */
  readonly memories: readonly {
    readonly icon: string;
    readonly words: string;
    readonly size: number;
  }[];
  /** U14. The killing they died of: a line, and its page (absent: none). */
  readonly killing?: { readonly words: string; readonly ref: string };
};

/**
 * One's character and mind (R2), as Classic's character and mind cards had them: their traits as tags, each with what it
 * does; their best skills; what they want most now and how long they have been in want; what they have come to; and their
 * mind: what drives them, their leanings against most, how they learn, and the senses their people have.
 */
export type PlaceInspectCharacter = {
  readonly kind: "character";
  readonly ref: string;
  readonly personRef: string;
  readonly name: string;
  readonly icon: string;
  readonly traits: readonly {
    readonly tag: string;
    readonly meaning: string;
    readonly of: "temper" | "nature" | "values";
  }[];
  readonly skills: readonly {
    readonly name: string;
    readonly words: string;
    readonly hours: number;
    readonly passion: boolean;
  }[];
  /** What they want most now, and since when they have been in want (null: in want of nothing). */
  readonly want: string;
  readonly since: string | null;
  /** What they have come to, each on its day: paired, a child, of age, a masterwork, well again. */
  readonly fulfilled: readonly string[];
  readonly drive: string;
  /** Their five leanings, each against most (100: as most are). */
  readonly leanings: readonly {
    readonly name: string;
    readonly value: number;
    readonly words: string;
  }[];
  readonly learning: readonly string[];
  readonly senses: readonly { readonly name: string; readonly words: string }[];
};

/**
 * One's body, what it is made of and how it lives, and what it is written in (R4): the shares of their body by what it is
 * (est.), how they eat, breathe and keep warm, what poisons them; their heredity's chains, their cells' skins, their bones,
 * their kind and lineage, and what is their own.
 */
export type PlaceInspectBody = {
  readonly kind: "body";
  readonly ref: string;
  readonly personRef: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly body: string;
  readonly madeOf: readonly {
    readonly what: string;
    readonly share: number;
    readonly kg: number;
    readonly words: string;
  }[];
  readonly metabolism: readonly (readonly [string, string])[];
  readonly genome: readonly (readonly [string, string])[];
};

/**
 * What a town lives on (R5): all it holds by the stuff it is, what it made and used today, its water, its fuel, what
 * poisons its people, the vulnerabilities its readings name, and how steady it is.
 */
export type PlaceInspectMaking = {
  readonly kind: "making";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly stuffs: readonly {
    readonly name: string;
    readonly kg: number;
    readonly colour: string;
  }[];
  /** Kilograms of the stuffs past those told. */
  readonly rest: number;
  readonly making: readonly {
    readonly name: string;
    readonly made: number;
    readonly used: number;
    readonly came: number;
  }[];
  readonly water: string;
  readonly fuel: readonly string[];
  readonly poisons: string;
  readonly vulnerable: readonly {
    readonly name: string;
    readonly words: string;
    readonly ref: string | null;
  }[];
  readonly steady: "steady" | "strained" | "failing";
  readonly stability: readonly (readonly [string, string])[];
};

/**
 * A town's works and orders (R6): what is going up and how far each has got; what its land may find next and what each
 * asks, what it came to know last, its learned; and every standing order given it.
 */
export type PlaceInspectCivic = {
  readonly kind: "civic";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly sites: readonly {
    readonly name: string;
    readonly ref: string;
    /** How far it has got, 0 … 100. */
    readonly share: number;
    readonly words: string;
  }[];
  readonly findable: readonly { readonly name: string; readonly words: string }[];
  readonly known: readonly string[];
  readonly learned: string;
  readonly orders: readonly (readonly [string, string])[];
  /** Whether any order was given it (else it runs as its land runs it). */
  readonly managed: boolean;
  readonly year: number;
  /**
   * U18. Study, the town's stand-in for its land's lore: its teacher now (null: none), what they taught, said; its most
   * learned grown, each with whether they are set to teach; and who decides what here.
   */
  readonly study: {
    readonly teacher: { readonly id: number; readonly name: string; readonly ref: string } | null;
    readonly words: string;
    readonly learned: readonly {
      readonly id: number;
      readonly name: string;
      readonly ref: string;
      readonly words: string;
      readonly set: boolean;
    }[];
  };
  readonly decide: PlaceDecide;
};

/**
 * U18. What a page says of who decides what (so no one looks for a key that cannot be): what is the town's to decide
 * there, each a line; and what is its land's (its world's: lore, lodes, herds), each a line.
 */
export type PlaceDecide = { readonly town: readonly string[]; readonly land: readonly string[] };

/** What a sheet, a tab or a page is, in plain words (G2): what it is, what its numbers mean, what you can do there. */
export type PlaceInspectHelp = {
  readonly kind: "help";
  readonly ref: string;
  readonly topic: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly what: string;
  readonly numbers: readonly (readonly [string, string])[];
  readonly can: readonly string[];
  /** The game's words, each in one plain line, A to Z (the glossary's page only, U6): its key, the word, the line. */
  readonly words?: readonly {
    readonly key: string;
    readonly word: string;
    readonly line: string;
  }[];
  /** The word the glossary was opened at, lit and brought into view (its key; null: none). */
  readonly lit?: string | null;
  /** A few of the game's words this page uses, each a tap from its line in the glossary (U6: kept light). */
  readonly glossed?: readonly { readonly key: string; readonly word: string }[];
};

/** The town's own pages listed (U3): each with its sign, its name, what it tells, and its ref. The same for every town. */
export type PlaceInspectTown = {
  readonly kind: "townpages";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly pages: readonly {
    readonly icon: string;
    readonly name: string;
    readonly words: string;
    readonly ref: string;
  }[];
};

/** A thing worth doing next (G3): what it is, what to do, and where to go for it: a page, the eye to a place, a sheet. */
export type PlaceTip = {
  readonly icon: string;
  readonly words: string;
  readonly how: string;
  readonly ref: string | null;
  readonly go: { readonly id: number | null; readonly lot: number | null } | null;
  /** The sheet where it is done (PlaceTab's name), or null. */
  readonly sheet: string | null;
};
/** What now? (G3): the one to three things most worth doing next, read off the town as it stands. */
export type PlaceInspectWhatNow = {
  readonly kind: "whatnow";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly tips: readonly PlaceTip[];
};

/**
 * The head's desk (U7): the page of a town run by its head. Who runs it and why them; what weighs on them now, each with
 * its number, read off the very readings they decide by; what they will do at their next look, the town staying as it
 * is; the matters you took over, each with Give back; and their last few decisions from the Log, each with its reason.
 */
export type PlaceInspectDesk = {
  readonly kind: "desk";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  /** Whether its head runs the town now (else the page says how to give it them, and nothing more). */
  readonly running: boolean;
  /** The head: by name, their page, their number in the place, their temper, and why it is them, in a line. */
  readonly head: {
    readonly name: string;
    readonly ref: string;
    readonly id: number;
    readonly temper: string;
    readonly why: string;
  } | null;
  /** What weighs on them: each force, its number (said short, with its unit), and what it comes to, in a line. */
  readonly weighs: readonly {
    readonly key: string;
    readonly icon: string;
    readonly name: string;
    readonly value: string;
    readonly words: string;
    /** Taken over by you: they do not weigh it till it is given back. */
    readonly yours: boolean;
  }[];
  /** Their next look: when (its clock, and said), and what it would decide, each a line with where the eye can go. */
  readonly next: {
    readonly t: number;
    readonly when: string;
    readonly would: readonly {
      readonly words: string;
      readonly go: { readonly id: number | null; readonly lot: number | null } | null;
    }[];
    /** Decided already, and not yet seen standing in the town's orders: given in a moment by the page. */
    readonly waiting: readonly string[];
  };
  /** The matters you took over: each said, the keys Give back gives back, and the sheet where it is ordered. */
  readonly yours: readonly {
    readonly words: string;
    readonly keys: readonly string[];
    readonly sheet: string | null;
  }[];
  /** Their last few decisions, the latest first: when, the line with its reason, and Go to. */
  readonly last: readonly {
    readonly when: string;
    readonly words: string;
    readonly go: { readonly id: number | null; readonly lot: number | null } | null;
  }[];
};

/** A step of why one does what they do (R7): what it is, said; the page it opens; where the eye can go for it. */
export type PlaceWhyStep = {
  readonly label: string;
  readonly words: string;
  readonly ref: string | null;
  readonly go: { readonly id: number | null; readonly lot: number | null } | null;
};
/**
 * Why one of a town's people does what they do (R7): what they do now, the reason the place gave it, what lies behind
 * that reason as the town stands, and what weighs most on their mood; each step with its page and where the eye can go.
 */
export type PlaceInspectWhy = {
  readonly kind: "why";
  readonly ref: string;
  readonly personRef: string;
  readonly id: number;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly steps: readonly PlaceWhyStep[];
  readonly day: number;
};

/** A level of the town's ground (R8): its name and depth, its stuff, what is dug there, whether its land's means reach it. */
export type PlaceLevel = {
  readonly name: string;
  readonly depth: string;
  readonly stuff: string;
  readonly dug: readonly {
    readonly icon: string;
    readonly words: string;
    /** Where it is: one of the town's lots, or its workings (the town's mine, as its plan places it); else neither. */
    readonly lot: number | null;
    readonly works: boolean;
    readonly state: "dug" | "digging" | "out" | "none";
  }[];
  readonly reached: boolean;
};
/** The town's ground, level by level (R8), as Dwarf Fortress's levels have it. */
export type PlaceInspectLevels = {
  readonly kind: "levels";
  readonly ref: string;
  readonly belowRef: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly levels: readonly PlaceLevel[];
  /** How deep its land's means reach, said ("picks", "engines"). */
  readonly reach: string;
  readonly words: string;
};

/** A town's beasts and power (R9): who keeps its flock and how well trained; what pulls and carries; what drives its works. */
export type PlaceInspectBeasts = {
  readonly kind: "beasts";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly keepers: readonly {
    readonly id: number;
    readonly name: string;
    readonly ref: string;
    readonly hours: number;
    readonly words: string;
    /** U18. Whether they are set to train its beasts. */
    readonly training: boolean;
  }[];
  readonly more: number;
  readonly carry: readonly string[];
  /**
   * U18. Training, the town's stand-in: its beasts trained and what they did, said; its keepers set to train them; why it
   * cannot be (null: it can); and who decides what here.
   */
  readonly train: {
    readonly words: string;
    readonly trainers: readonly { readonly name: string; readonly ref: string }[];
    readonly not: string | null;
  };
  readonly decide: PlaceDecide;
  readonly power: readonly {
    readonly rung: string;
    readonly on: boolean;
    readonly words: string;
  }[];
};

/**
 * The chronicle (U8): a day of a town told, its most telling beats the rarest first, each with Go to and its page; the
 * day before and the day after a tap away (as far as its log keeps); and the stories going on in it now, its threads.
 */
export type PlaceInspectChronicle = {
  readonly kind: "chronicle";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly day: number;
  readonly when: string;
  readonly beats: readonly PlaceTold[];
  readonly quiet: string | null;
  /** The pages of the day before and the day after (null: none kept, or none come yet). */
  readonly before: string | null;
  readonly after: string | null;
  readonly threads: readonly PlaceThread[];
};

/**
 * A town's history (U9): its numbers as each day's turn read them, a chart each over the range asked, and its ledger of
 * the orders given it. Read only.
 */
export type PlaceHistoryChart = {
  /** Which (people, food, mood, ill, bare, vital), what it is called and what it is in a line. */
  readonly key: string;
  readonly label: string;
  readonly words: string;
  /** Its unit, in words ("days of food"), and the last value said with it. */
  readonly unit: string;
  readonly last: string;
  /** Whether its scale starts at nothing (a count), or fits the line (a mood). */
  readonly zero: boolean;
  /** Its lines: one, or two drawn together (the sick and the hurt; births and deaths); x is the day. */
  readonly lines: readonly {
    readonly name: string;
    readonly points: readonly { readonly x: number; readonly y: number }[];
  }[];
};
/** An order given the town, as its ledger keeps it: when, whose, what it was, and how a number moved after it. */
export type PlaceHistoryOrder = {
  readonly when: string;
  readonly day: number;
  readonly by: string;
  readonly head: boolean;
  readonly words: string;
  /** A number of the history before it and in the days after ("Days of food 41 → 58 in the 10 days after"); null: none. */
  readonly after: string | null;
};
export type PlaceInspectHistory = {
  readonly kind: "history";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  /** The range drawn, and each range's key: its words and its ref. */
  readonly range: string;
  readonly ranges: readonly {
    readonly key: string;
    readonly words: string;
    readonly ref: string;
  }[];
  /** The town's day now; and whether the points drawn are a day's each or a week's. */
  readonly today: number;
  readonly step: "day" | "week";
  readonly charts: readonly PlaceHistoryChart[];
  /** Said where it keeps too little to draw (null: it draws). */
  readonly few: string | null;
  /** The orders given it, the latest first. */
  readonly orders: readonly PlaceHistoryOrder[];
};

/**
 * U16. A town's allowed areas: each named, its lots (lit on the town, each area its own shade: AREA_SHADES' place), who
 * keeps to it and since when or for how long, each with Let go; the ready-made Indoors (their own home) likewise; the
 * groups one can be kept to an area as (with how many each holds now); and the danger standing over the town now, where
 * the young can be kept indoors for as long as it lasts. Asked once as it opens, and again after an order.
 */
export type PlaceInspectAreas = {
  readonly kind: "areas";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly words: string;
  readonly areas: readonly {
    /** Its number (AREA_INDOORS, -1: Indoors), its name, its lots, and its lots said. */
    readonly k: number;
    readonly name: string;
    readonly lots: readonly number[];
    readonly lotsWords: string;
    readonly kept: readonly {
      readonly who: string;
      readonly words: string;
      /** For as long as a danger lasts, said, and the danger (null: for good). */
      readonly while: string | null;
      readonly danger: string | null;
    }[];
  }[];
  readonly groups: readonly { readonly who: string; readonly name: string; readonly n: number }[];
  readonly danger: { readonly key: string; readonly words: string } | null;
  /** How many areas it may have, and why not more where it has them all (null: it may). */
  readonly most: number;
  readonly full: string | null;
  /** What its head makes of it, where its head runs the town (null: you run it). */
  readonly head: string | null;
};

/** How a kind of the wild stands in the web of eating about a town. */
export type PlaceWildRole = "hunter" | "prey" | "follower";
/** A kind of the wild about a town, in its list. */
export type PlaceWildKind = {
  /** Its card; its lineage (the god game's page of it). */
  readonly ref: string;
  readonly spec: string;
  readonly name: string;
  readonly role: PlaceWildRole;
  readonly roleWords: string;
  /** What it hunts, or what hunts it, said. */
  readonly words: string;
  /** How many its land holds against what it first held, said. */
  readonly holds: string;
};
/** The wild about a town, listed (host/placewild.ts): every kind of its land seen about it. */
export type PlaceInspectWilds = {
  readonly kind: "wilds";
  readonly ref: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly kinds: readonly PlaceWildKind[];
  /** How they are told apart on the ground, said. */
  readonly words: string;
};
/**
 * One kind of the wild about a town, on its card (host/placewild.ts): what it is, what it eats and hunts, what hunts it,
 * where it keeps and how many its land holds, read off the world. What the beast it was opened on is at now, and why, its
 * view lays beside this (the wild's day).
 */
export type PlaceInspectWild = {
  readonly kind: "wild";
  readonly ref: string;
  readonly spec: string;
  readonly name: string;
  readonly icon: string;
  readonly sub: string;
  readonly role: PlaceWildRole;
  readonly roleWords: string;
  readonly what: string;
  readonly eats: string;
  /** What it hunts on this land, each by its card. */
  readonly hunts: readonly { readonly name: string; readonly ref: string }[];
  readonly hunted: string;
  /** What hunts it on this land, each by its card. */
  readonly by: readonly { readonly name: string; readonly ref: string }[];
  readonly lives: string;
  readonly holds: string;
  readonly stock: string;
  /** A beast of this kind the town knows by name, at large on its land (null: none). */
  readonly known: { readonly name: string; readonly ref: string } | null;
  readonly listRef: string;
};

export type PlaceInspect =
  | PlaceInspectWilds
  | PlaceInspectWild
  | PlaceInspectPick
  | PlaceInspectAreas
  | PlaceInspectFurnish
  | PlaceInspectHistory
  // (A fight seen in the street, U13: bridge/placefight.ts.)
  | PlaceInspectFight
  // (A killing in the town, and its court, U14: bridge/placefight.ts.)
  | PlaceInspectKilling
  | PlaceInspectCourt
  // (Town to town, U15: bridge/placetowns.ts.)
  | PlaceInspectNeighbours
  | PlaceInspectRaid
  // (Squads, U17.)
  | PlaceInspectSquads
  | PlaceInspectChronicle
  | PlaceInspectDesk
  | PlaceInspectBeasts
  | PlaceInspectLevels
  | PlaceInspectWhy
  | PlaceInspectWhatNow
  | PlaceInspectHelp
  | PlaceInspectTown
  | PlaceInspectCivic
  | PlaceInspectMaking
  | PlaceInspectBody
  | PlaceInspectCharacter
  | PlaceInspectDead
  | PlaceInspectFaith
  | PlaceInspectBound
  | PlaceInspectFamily
  | PlaceInspectGate
  | PlaceInspectWork
  | PlaceInspectLegends
  | PlaceInspectBelow
  | PlaceInspectFields
  | PlaceInspectPerson
  | PlaceInspectLot
  | PlaceInspectInside
  | PlaceInspectItem;

/** The readings a town mode lays over its lots (N5): needs, mood, room, work, age, danger. */
export type PlaceOverlayKind =
  "needs" | "mood" | "room" | "comfort" | "work" | "age" | "danger" | "zones";
/** One lot's reading: its value 0 … 1 (low to high on its legend) and what it is in words. */
export type PlaceOverlayLot = { readonly lot: number; readonly v: number; readonly words: string };
export type PlaceOverlay = {
  readonly of: PlaceOverlayKind;
  readonly lots: readonly PlaceOverlayLot[];
  /** What its low and high ends are, and which is the good one (its colours: good green, bad red; "none" a plain ramp). */
  readonly low: string;
  readonly high: string;
  readonly good: "low" | "high" | "none";
  /** A fire burning: its lot, and how far a cry from it carries (metres). */
  readonly fire: { readonly lot: number; readonly reach: number } | null;
};
