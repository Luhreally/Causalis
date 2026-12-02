// A town entered (town mode): the mode's own chrome over the town, in place of the god game's. A bar at the top: the way
// out, the town and its date (season, day, year), its clock and its air (warmth and weather), how it is run, and a menu
// (≡: sound, the ways to run it, leaving). The paces its day is watched at (⏸, a minute, ten, an hour or a day a second)
// in a pill of their own under the bar on a phone, in the bar on a desk. An alert column at the right: what wants the
// manager's eye now, read by the place off what it has (host/placeplan.ts placeNotices), the gravest first, each a tap
// from going there and opening it, a finger held on it telling its words. At the foot the town's own pages (U3), and six
// tabs, each opening a sheet: its people, its stocks, its work and the
// orders that move it, what it can raise, what threatens it and the orders against that, and its log. Phone first: every
// key a finger's size, nothing over anything; on a desk the sheets are docked across the screen between the inspector's
// place at the left and the alerts at the right. What it shows is told by the page that owns it (app/townplace.ts); it
// asks for nothing itself.
//
// How the town is run is chosen on entering, and again from the key on its bar (asked 2026-11-25): by hand, as above;
// watched, where no order is given: the sheets and the tabs are away, and a line at the foot says who or what the eye is
// with, with a key to stay with them and one to go on to another; or by its own head, with the sheets as by hand, its
// head's decisions in the Log, and any of them overruled by an order of your own.
import {
  PEOPLE_ONLY,
  PLACE_TRADES,
  PLACE_LOG_WILD,
  placePickRef,
  type PeopleGroup,
  type PeopleOnly,
  type PeopleSort,
  type PlacePersonRow,
  type PlaceMode,
  type PlaceDangersSheet,
  type PlaceNotice,
  type PlaceOverlay,
  type PlaceOverlayKind,
  type PlacePeopleSheet,
  type PlaceStocksSheet,
  type PlaceHealerRow,
  type PlaceLogSheet,
  type PlaceWorkSheet,
  type PlaceInspectHelp,
  type PlaceChronicle,
  type PlaceFollowKind,
  type TownOffers,
} from "../bridge/index.ts";
import { el } from "./why.ts";
import { PlaceGuide, glossaryEl, helpFootEl } from "./place-guide.ts";
import { PlaceTips } from "./place-tips.ts";
import { billsEl } from "./place-bills.ts";
import { NO_HOURS, hoursStrip } from "./place-hours.ts";

export type PlaceTab = "people" | "stocks" | "work" | "build" | "dangers" | "log";
const TABS: readonly (readonly [PlaceTab, string, string])[] = [
  ["people", "👥", "People"],
  ["stocks", "📦", "Stocks"],
  ["work", "⚒️", "Work"],
  ["build", "🏗️", "Build"],
  ["dangers", "🛡️", "Dangers"],
  ["log", "📜", "Log"],
];
/** The paces a town's day is watched at: the key (in plain units a second, as the god bar's "1 month/s", so "1m" is
 * never read as a month), the clock's seconds a second, and that in words. */
export const PLACE_PACES: readonly (readonly [string, number, string])[] = [
  ["⏸", 0, "Stop the town's clock (Space)"],
  ["1 min/s", 60, "A minute of the town's day a second (1)"],
  ["10 min/s", 600, "Ten minutes of the town's day a second (2)"],
  ["1 hr/s", 3600, "An hour of the town's day a second (3)"],
  ["1 day/s", 86_400, "A day of the town a second (4)"],
];
/** The ways a town entered is run: its key's sign, its name, and what it is in a line. */
const MODES: readonly (readonly [PlaceMode, string, string, string])[] = [
  ["hand", "✋", "Run it", "You give the orders"],
  ["steward", "🏛", "Its head runs it", "Its own head gives them"],
  ["watch", "👁", "Watch it", "No orders: the eye is led"],
];
/** The seasons, from midwinter on (a place's season is the share of its year gone from midwinter, its own hemisphere's). */
const SEASONS = ["Winter", "Spring", "Summer", "Autumn"];
/** A place's season (the share of its year gone from midwinter) in a word. */
export const seasonWord = (season: number): string =>
  SEASONS[Math.floor(((((season + 0.125) % 1) + 1) % 1) * 4) % 4]!;
/** How many alerts the column shows at once on a phone; the rest are counted on a key of their own. */
const ALERTS_PHONE = 5,
  ALERTS_DESK = 8;
/** What the alerts' levels are called, for their keys' words. */
const LEVEL_WORDS = ["", "Worth knowing", "To see to", "Danger"];

/** What the eye is with in a town watched: said in two lines, the page that tells more, and whether it stays with them. */
export type PlaceCaption = {
  readonly title: string;
  readonly words: string;
  readonly ref: string | null;
  /** Staying with one of its people (their name is the title); and whether there is one to stay with. */
  readonly stay: boolean;
  readonly one: boolean;
  /** Who of its people the eye is with (R7: their Why?; null: no one). */
  readonly id: number | null;
};
/** The weather over the town now, as the god game's bar tells it (null: none told). */
export type PlaceWeather = {
  readonly icon: string;
  readonly celsius: number | null;
  readonly words: string;
};
const NEEDS = ["hungry", "tired", "cold", "lonely"];
/** What one can be put to by name: the world's occupation column and its word (null: let be). */
const ORDER_TRADES: readonly (readonly [number | null, string])[] = [
  [2, "Fields"],
  [3, "Herds"],
  [4, "Crafts"],
  [5, "Hauling"],
  [null, "Let be"],
];
/** The People sheet's narrowing to those pinned (host/placeplan.ts PEOPLE_PINNED). */
const PINNED = 102;
/** The People sheet's narrowings: the world's occupation column (100 the young of no trade, 101 the grown of none). */
const TRADE_CHIPS: readonly (readonly [number | null, string])[] = [
  [null, "All"],
  [2, "Farmers"],
  [3, "Herders"],
  [4, "Crafters"],
  [5, "Traders"],
  [6, "Leaders"],
  [100, "Children"],
  [101, "Grown, no trade"],
];
/** The People sheet's columns it can be ordered by (U5), in the order its rows show them: words, and each way said. */
const SORTS: readonly (readonly [PeopleSort, string, string, string])[] = [
  ["name", "Name", "A to Z", "Z to A"],
  ["eye", "Urgent", "the least pressed first", "the most pressed first"],
  ["trade", "Trade", "by trade", "by trade, the other way"],
  ["mood", "Mood", "the lowest first", "the highest first"],
  ["age", "Age", "the youngest first", "the oldest first"],
];
/** What its rows can be grouped by (U5; null: not grouped). */
const GROUP_WORDS: readonly (readonly [PeopleGroup | null, string])[] = [
  [null, "None"],
  ["house", "Household"],
  ["street", "Street"],
  ["trade", "Trade"],
  ["skill", "Skill"],
];
/** Its ready narrowings (U5): a chip's words, and who it shows, said. */
const ONLY_WORDS: Readonly<Record<PeopleOnly, readonly [string, string]>> = {
  idle: ["Idle", "waiting at their work with nothing to work with"],
  ill: ["Sick or hurt", "sick or hurt"],
  unhappy: ["Unhappy", "low in mood"],
  roofless: ["No home", "with no home of their own"],
  arms: ["Under arms", "under arms, drafted or called up"],
};
/** A count as a sentence says it (U5): "one", "two" … "ten", then its figure. */
const numberWords = (n: number): string =>
  ["no one", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][n] ??
  String(n);
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/**
 * One order given to many at once (U5): its key's words, what is said of it given ("Drafted 7 of 8"), who of them it is
 * not given to and why, who take it only later and why; and each one's own order (the command a person's page gives),
 * or a pin. No rule of its own.
 */
type ManyOrder = {
  readonly key: string;
  readonly words: string;
  readonly done: (took: string) => string;
  readonly skip: (r: PlacePersonRow) => string | null;
  readonly later?: (r: PlacePersonRow) => string | null;
  /** What those who take it at once are doing now, where some take it only later. */
  readonly now?: string;
  readonly type?: string;
  readonly args?: (r: PlacePersonRow) => Record<string, unknown>;
  readonly pin?: boolean;
};
const putTo = (key: string, words: string, occ: number | null, to: string): ManyOrder => ({
  key,
  words,
  done: (took) =>
    occ === null ? `Let ${took} work as they would of themselves` : `Put ${took} to ${to}`,
  // (A child is put to no trade: a person's page gives them no orders.)
  skip: (r) => (r.young ? "child-trade" : null),
  type: "place.assign",
  args: (r) => ({ person: r.id, trade: occ, post: null }),
});
const MANY: readonly ManyOrder[] = [
  putTo("fields", "Fields", 2, "the fields"),
  putTo("herds", "Herds", 3, "the herds"),
  putTo("crafts", "Crafts", 4, "crafts"),
  putTo("hauling", "Hauling", 5, "hauling"),
  putTo("free", "Let be", null, ""),
  {
    key: "draft",
    words: "⚔️ Draft",
    done: (took) => `Drafted ${took}`,
    skip: (r) => (r.young ? "child-draft" : null),
    // (Abed, still mending, or held at their work by another order: the draft stands, and takes them once they can go.)
    later: (r) => (r.undraftable && r.undraftable !== "a child" ? r.undraftable : null),
    now: "stand to arms now",
    type: "place.draft",
    args: (r) => ({ person: r.id, at: -9 }),
  },
  {
    key: "undraft",
    words: "Stand down",
    done: (took) => `Stood ${took} down`,
    skip: (r) => (r.drafted ? null : "not-drafted"),
    type: "place.draft",
    args: (r) => ({ person: r.id, at: null }),
  },
  {
    key: "pin",
    words: "📌 Pin",
    done: (took) => `Pinned ${took}: each is followed in full`,
    skip: (r) => (r.pinned ? "pinned" : null),
    pin: true,
  },
  {
    key: "unpin",
    words: "Unpin",
    done: (took) => `Unpinned ${took}`,
    skip: (r) => (r.pinned ? null : "not-pinned"),
    pin: false,
  },
  {
    // (U10: the town's own healing set first for each, kept in the town only; the most practised of them its healer.)
    key: "healer",
    words: "🩺 Make healers",
    done: (took) =>
      `Set healing first for ${took}: the town's healer is the one of them with most hours at it, the rest next`,
    skip: (r) => (r.young ? "child-healer" : null),
    type: "place.own",
    args: (r) => ({ person: r.id, kind: "healing", to: 3 }),
  },
];
/** U10. One day of hours given to many (null: theirs let go), each as a person's page gives it. */
const hoursOrder = (hours: string | null): ManyOrder => ({
  key: hours ? "hours" : "unhours",
  words: hours ? "Give these hours" : "Clear their hours",
  done: (took) => (hours ? `Set the hours of ${took}` : `Let ${took} keep the town's day again`),
  skip: () => null,
  type: "place.hours",
  args: (r) => ({ person: r.id, hours }),
});
/** Why some of those picked did not take an order (U5), said of one and of more. */
const REASONS: Readonly<Record<string, readonly [string, string]>> = {
  "child-trade": ["is a child, too young for a trade", "are children, too young for a trade"],
  "child-draft": ["is a child, and was not drafted", "are children, and were not drafted"],
  abed: ["is abed, and stands to arms once well", "are abed, and stand to arms once well"],
  "still mending": [
    "is still mending, and stands to arms once mended",
    "are still mending, and stand to arms once mended",
  ],
  "held at their work by another order": [
    "is held at their work by another order, and stands to arms once it is let go",
    "are held at their work by another order, and stand to arms once it is let go",
  ],
  "not-drafted": ["was not drafted by name", "were not drafted by name"],
  pinned: ["was pinned already", "were pinned already"],
  "not-pinned": ["was not pinned", "were not pinned"],
  "child-healer": ["is a child, too young to heal", "are children, too young to heal"],
};
/** Its overlays (N5), each with its chip's words and what it shows. */
const LENSES: readonly (readonly [PlaceOverlayKind, string, string])[] = [
  ["needs", "Needs", "How pressing the needs of those living on each lot are, on average"],
  ["mood", "Mood", "The mood of those living or working on each lot, on average"],
  ["room", "Room", "How full each home is, of the room it has"],
  [
    "comfort",
    "Comfort",
    "Each home's beds for those under it, and a fine work in sight of its door",
  ],
  ["work", "Work", "How many work at each building, and which are stopped"],
  ["age", "Age", "How long each building has stood"],
  ["danger", "Danger", "A fire burning, and the lots within a cry of it"],
  ["zones", "Zones", "Your meeting places and the lots you keep clear: tap a lot to zone it"],
];
/** A mood in a sign. */
const moodSign = (m: number) => (m >= 25 ? "😊" : m >= -15 ? "😐" : m >= -50 ? "😟" : "😠");

/** The trades the priorities grid can be narrowed to, and a trade turned to, said. */
const GRID_CHIPS: readonly (readonly [number | null, string])[] = [
  [null, "All"],
  [2, "Farmers"],
  [3, "Herders"],
  [4, "Crafters"],
  [5, "Traders"],
];
const GRID_TURNED: readonly string[] = ["", "", "the fields", "the herds", "a craft", "hauling"];

const amount = (x: number) =>
  x >= 100 ? `${Math.round(x)}` : x >= 10 ? x.toFixed(1) : x.toFixed(2);
const DAY = 86_400,
  YEAR = 365 * DAY;
const hhmm = (t: number) => {
  const s = ((t % DAY) + DAY) % DAY;
  return `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}`;
};
/** Whether the page is laid out as a desk's (the stylesheet's own width). */
const DESK = "(min-width: 900px)";
/** How long a finger held on an alert's key tells its words without going there (ms; U3). */
const LONG_PRESS = 450;
/** Where the choice to pause on a grave alert is kept for the player (U6), as the lessons are: lost with the browser. */
const PAUSE_KEPT = "causalis.town.pauseGrave";
/** And the choice to hurry a watched town's quiet nights (U8), kept the same way: off unless taken. */
const HURRY_KEPT = "causalis.town.hurryNights";
const keptHurry = (): boolean => {
  try {
    return localStorage.getItem(HURRY_KEPT) === "1";
  } catch {
    return false;
  }
};
const keepHurry = (on: boolean): void => {
  try {
    localStorage.setItem(HURRY_KEPT, on ? "1" : "0");
  } catch {
    // (Kept nowhere: off again next time.)
  }
};
/** The kinds of story a town watched can be followed by (U8): the key's sign and word, and what it follows, said. */
const FOLLOWS: readonly (readonly [PlaceFollowKind, string, string, string])[] = [
  ["drama", "💢", "Drama", "Follow drama: a feud, blows, a theft, one in trouble"],
  ["love", "💞", "Love", "Follow love: a courtship, a pairing, a child born to it"],
  ["family", "🏠", "A family", "Follow a family: a household's days, a sickness through it"],
  ["work", "⚒️", "Work", "Follow work: a rivalry at one workplace, a fine work made"],
];
const keptPause = (): boolean => {
  try {
    return localStorage.getItem(PAUSE_KEPT) === "1";
  } catch {
    return false;
  }
};
const keepPause = (on: boolean): void => {
  try {
    localStorage.setItem(PAUSE_KEPT, on ? "1" : "0");
  } catch {
    // (Kept nowhere: off again next time.)
  }
};

/**
 * A key whose face is a sign given its word under it (U3): a phone shows no title, so a sign alone was a riddle there. The
 * sign and the word in spans of their own; the key stays a fingertip's size (townplace.css .place-capkey).
 */
export function captioned<T extends HTMLElement>(key: T, sign: string, words: string): T {
  key.classList.add("place-capkey");
  const face = key.querySelector<HTMLElement>(".place-capkey-sign"),
    said = key.querySelector<HTMLElement>(".place-capkey-words");
  if (face && said) {
    if (face.textContent !== sign) face.textContent = sign;
    if (said.textContent !== words) said.textContent = words;
  } else
    key.replaceChildren(
      el("span", "place-capkey-sign", sign),
      el("span", "place-capkey-words", words),
    );
  return key;
}

export class PlaceHud {
  readonly element = el("div", "place-hud");
  private readonly bar = el("header", "place-bar");
  private readonly name = el("span", "place-name");
  private readonly date = el("span", "place-date");
  private readonly clock = el("span", "place-clock");
  private readonly air = el("span", "place-air");
  private readonly pill = el("div", "place-pill");
  private readonly paces: HTMLButtonElement[] = [];
  /** Its overlays (N5): the key in the pill, and the panel of them with the legend of the one shown. */
  private readonly lensKey = el("button", "place-pace place-lens-key", "🗺");
  private readonly lensBox = el("div", "place-lens");
  private readonly lensChips = el("div", "place-lens-chips");
  private readonly lensLegend = el("div", "place-lens-legend");
  /** The overlay shown (null: none). */
  lens: PlaceOverlayKind | null = null;
  /** What an alert tapped says (a phone's: its words and the key to put it away), or the alerts the column has no room for. */
  private readonly notice = el("div", "place-notice");
  private readonly noticeText = el("div", "place-notice-text");
  private readonly alertsBox = el("div", "place-alerts");
  private readonly sheet = el("section", "place-sheet");
  /** Its lessons (G1): a card at the foot of the right-hand column on a desk; on a phone, out only when asked for. */
  readonly guide = new PlaceGuide();
  private readonly sheetTitle = el("h2");
  private readonly sheetBody = el("div", "place-sheet-body");
  /** A sheet's help shown in the sheet itself (U3): its Back key, its ? key, and what the sheet showed, kept to go back to. */
  private readonly sheetBack = el("button", "place-sheet-back");
  private readonly sheetHelpKey = el("button", "place-sheet-help");
  private helpOn = false;
  private helpKept: Node[] = [];
  /** The town's own pages (U3): its key at the foot, first. */
  private readonly townKey = el("button", "place-tab place-tab-town");
  private readonly tabs = new Map<PlaceTab, HTMLButtonElement>();
  private readonly closed = new Set<string>();
  private readonly modeKey = el("button", "place-mode");
  private readonly modes = el("div", "place-modes");
  private readonly modesWords = el("p", "place-modes-words");
  /** The welcome the first time in a town (G4). */
  private readonly welcome = el("div", "place-welcome");
  private readonly modeKeys = new Map<PlaceMode, HTMLButtonElement>();
  /** The head's desk, among the ways while its head runs the town (U7). */
  private readonly deskKey = el("button", "place-mode-desk");
  private readonly menuKey = el("button", "place-menu-key", "≡");
  private readonly menu = el("div", "place-menu");
  private readonly soundKey = el("button", "place-menu-item");
  /** Pause on a grave alert (U6): a choice, off unless taken, kept for the player; its key in the menu. */
  private readonly pauseKey = el("button", "place-menu-item place-menu-pause");
  private pauseGrave = keptPause();
  /** The grave alerts met since the town was entered (their keys), and the one its clock was stopped for (its words say
   * so till it runs again; null: none). */
  private readonly graveMet = new Set<string>();
  private pausedFor: string | null = null;
  /** Hold to read (U6): every title of the mode's chrome told on a phone too, and on a desk clear of its key. */
  readonly tips: PlaceTips;
  private readonly watch = el("div", "place-watch");
  private readonly watchText = el("button", "place-watch-text");
  private readonly watchTitle = el("span", "place-watch-title");
  private readonly watchWords = el("span", "place-watch-words");
  private readonly stayKey = captioned(el("button", "place-watch-stay"), "📌", "Stay");
  /** (Why the one watched does it, R7: in words, "Why?", not ❓, which elsewhere is the help's ?: U3.) */
  private readonly whyKey = captioned(el("button", "place-watch-why"), "Why?", "Their reason");
  /** The follow keys on the watch bar (U8): which kind of story the eye follows (null: what is seldomest, as before). */
  private readonly kinds = el("div", "place-watch-kinds");
  private readonly kindKeys = new Map<PlaceFollowKind, HTMLButtonElement>();
  private kindNow: PlaceFollowKind | null = null;
  /** The chronicle's card at a day's turn (U8), and the day put away (it comes again at the next day's turn). */
  private readonly chron = el("section", "place-chron");
  private chronDay: number | null = null;
  private chronAway: number | null = null;
  /** Hurry a watched town's quiet nights (U8): a choice, off unless taken, its key in the menu; and whether it is now. */
  private readonly hurryKey = el("button", "place-menu-item place-menu-hurry");
  private hurryNights = keptHurry();
  private hurriedNow = false;
  private airWas = { text: "", words: "" };
  private captionNow: PlaceCaption | null = null;
  /** How the town is run now, and by whom where its head runs it. */
  ran: PlaceMode = "hand";
  private headNow: { name: string; temper: string } | null = null;
  private drawn = "";
  /** Whose order is being chosen on the People sheet (their number; null: no one's). */
  private ordering: number | null = null;
  /** The shares being set on the Work sheet before they are ordered (thousandths; null: none being set). */
  private setting: number[] | null = null;
  /** Whether the Work sheet's priorities grid is open, and the trade it is narrowed to (null: all). */
  private gridOpen = false;
  gridOcc: number | null = null;
  tab: PlaceTab | null = null;
  /** The trade the People sheet is narrowed to (the world's occupation column; null: all). */
  occ: number | null = null;
  /**
   * What else the People sheet is asked for (U5): the name sought, the column it is ordered by and which way (null: that
   * column's own), its page, its grouping and its ready narrowing.
   */
  private peopleAsk: {
    q: string;
    sort: PeopleSort;
    up: boolean | null;
    page: number;
    group: PeopleGroup | null;
    only: PeopleOnly | null;
  } = { q: "", sort: "eye", up: null, page: 0, group: null, only: null };
  /** Its grouping's choices open; picking many, and those picked (by their number, as last read); what an order to them came to. */
  private grouping = false;
  private picking = false;
  private readonly picked = new Map<number, PlacePersonRow>();
  private pickSaid = "";
  private giving = false;
  /** U10. The day of hours being painted for those picked (null: its painter closed). */
  private manyHours: string | null = null;
  /** U16. The areas to keep those picked to, open. */
  private manyArea = false;
  private peopleNow: PlacePeopleSheet | null = null;
  /** Its name box and the key to pick many (kept: a box drawn anew would be taken from under the fingers typing in it). */
  private readonly peopleFind: HTMLElement;
  private readonly peopleInput: HTMLInputElement;
  private readonly pickKey = el("button", "place-order place-pick-key", "Pick many");
  /** The priorities grid's name box, and the name it is narrowed to and its page (U5). */
  private readonly gridFind: HTMLElement;
  private readonly gridInput: HTMLInputElement;
  gridQ = "";
  gridPage = 0;
  /** The pinned who are not of the town entered, or are gone: their pages, names and where they are, in words. */
  away: readonly { readonly ref: string; readonly name: string; readonly words: string }[] = [];
  /** A pin let go of: their page (the people bar's) and who they are in the place (null: not of it). */
  onUnpin: (ref: string, id: number | null) => void = () => {};
  /** A page of the god game's opened (one pinned who is elsewhere). */
  onPage: (ref: string) => void = () => {};
  onPace: (seconds: number) => void = () => {};
  onLeave: () => void = () => {};
  /** A tab opened, or the sheet closed (null). */
  onTab: (tab: PlaceTab | null) => void = () => {};
  /** A page asked for. */
  onOpen: (ref: string) => void = () => {};
  /** An alert tapped: the eye goes there, and what it is of is opened. */
  onAlert: (n: PlaceNotice) => void = () => {};
  /** U16. The allowed areas' page asked for (from the People sheet). */
  onAreas: () => void = () => {};
  /** An order given: the command and what it asks. */
  onOrder: (type: string, args: Record<string, unknown>) => void = () => {};
  /**
   * One order given to many (U5): the command, given once for each, one after another, and what each came to (null:
   * given; else why not).
   */
  onOrders: (
    type: string,
    each: readonly Record<string, unknown>[],
  ) => Promise<readonly (string | null)[]> = async (_, each) =>
    each.map(() => "no town is entered");
  /** Many pinned or let go of at once (U5), each as a person's page pins them; what each came to (null: done). */
  onPins: (
    each: readonly { readonly id: number; readonly ref: string; readonly name: string }[],
    on: boolean,
  ) => Promise<readonly (string | null)[]> = async (each) => each.map(() => "no town is entered");
  /** Another way of running the town chosen. */
  onMode: (mode: PlaceMode) => void = () => {};
  /** The head's desk asked for (U7), from among the ways while its head runs the town. */
  onDesk: () => void = () => {};
  /** In a town watched: stay with the one the eye is with, or be led again; and on to another. */
  onStay: (stay: boolean) => void = () => {};
  onNext: () => void = () => {};
  /** A kind of story chosen to follow (U8; null: let go, the eye led to what is seldomest again). */
  onFollowKind: (kind: PlaceFollowKind | null) => void = () => {};
  /** The chronicle's page asked for (U8), at a day (null: yesterday); and a beat's Go to from its card. */
  onChronicle: (day: number | null) => void = () => {};
  onChronicleGo: (g: { id: number | null; lot: number | null }) => void = () => {};
  /** Hurrying the quiet nights chosen or let go (U8). */
  onHurry: (on: boolean) => void = () => {};
  /** Esc: what is chosen let go of. */
  onEscape: () => void = () => {};
  /** F: the eye kept with the one chosen, or let go (false: no one is chosen, and the key is not the mode's). */
  onFollow: () => boolean = () => false;
  /** The eye sent to one of its people or a lot (R7). */
  onGo: (g: {
    id: number | null;
    lot: number | null;
    at?: { readonly x: number; readonly z: number };
  }) => void = () => {};
  /** Why one of its people does what they do opened (R7). */
  onWhy: (id: number) => void = () => {};
  /** What a sheet is, asked (G2), from the sheet itself (U3): its topic; told back by sheetHelp(). */
  onSheetHelp: (topic: string) => void = () => {};
  /** The town's own pages asked for (U3). */
  onTown: () => void = () => {};
  /** What now? asked (G3). */
  onWhatNow: () => void = () => {};
  /** The game's words asked for (U6). */
  onWords: () => void = () => {};
  /** The town's history asked for (U9): its numbers day by day, and the orders given it. */
  onHistory: () => void = () => {};
  /** Its lessons asked for on a phone, or put back (G1): the inspector goes down while they are out. */
  onGuide: (out: boolean) => void = () => {};
  /** A sheet opened or closed, by a tab or from the page (for what lies beside it). */
  onSheet: (tab: PlaceTab | null) => void = () => {};
  /** The game's sound, from the menu (null: none to be had). */
  sound: { on(): boolean; set(on: boolean): void } | null = null;
  /** An overlay chosen (null: none shown). */
  onLens: (lens: PlaceOverlayKind | null) => void = () => {};
  private readonly deskQuery = typeof matchMedia === "function" ? matchMedia(DESK) : null;

  constructor(root: HTMLElement) {
    const back = captioned(el("button", "place-leave"), "◂", "Leave");
    back.title = "Leave the town to the world: it is kept as it is, and goes on from here";
    back.setAttribute("aria-label", back.title);
    back.onclick = () => this.onLeave();
    const id = el("span", "place-id"),
      sky = el("span", "place-sky");
    id.append(this.name, this.date);
    sky.append(this.clock, this.air);
    for (const [words, seconds, say] of PLACE_PACES) {
      const b = el("button", "place-pace", words);
      b.title = say;
      b.setAttribute("aria-label", say);
      b.dataset.pace = String(seconds);
      b.onclick = () => this.onPace(seconds);
      this.paces.push(b);
      this.pill.append(b);
    }
    captioned(this.lensKey, "🗺", "Overlays");
    this.lensKey.title = "Overlays on its lots: needs, mood, room, work, age, danger (O)";
    this.lensKey.setAttribute("aria-label", this.lensKey.title);
    this.lensKey.onclick = () => this.setLens(this.lens ? null : "needs");
    this.pill.append(this.lensKey);
    for (const [kind, words, say] of LENSES) {
      const b = el("button", "place-chip place-lens-chip", words);
      b.dataset.lens = kind;
      b.title = say;
      b.onclick = () => this.setLens(kind);
      this.lensChips.append(b);
    }
    const off = el("button", "place-chip place-lens-off", "×");
    off.title = "No overlay";
    off.setAttribute("aria-label", off.title);
    off.onclick = () => this.setLens(null);
    this.lensChips.append(off);
    this.lensBox.append(this.lensChips, this.lensLegend);
    this.lensBox.hidden = true;
    this.modeKey.onclick = () => this.choosing(this.modes.hidden !== false);
    captioned(this.menuKey, "≡", "Menu");
    this.menuKey.title = "Menu: the town's pages, sound, how the town is run, leaving it";
    this.menuKey.setAttribute("aria-label", this.menuKey.title);
    this.menuKey.onclick = () => this.menuOpen(this.menu.hidden !== false);
    this.bar.append(back, id, sky, this.modeKey, this.menuKey);
    // (The pill in the bar on a desk, under it on a phone: placed once the chrome is put together, below.)
    this.deskQuery?.addEventListener?.("change", () => this.placePill());
    // (The first time in a town, a welcome over the ways to play it: G4. Shown once; Skip, or choosing a way, ends it.)
    const skip = el("button", "place-welcome-skip", "Skip");
    skip.setAttribute("aria-label", "Skip the welcome: play on as it is run now");
    skip.onclick = () => {
      this.guide.welcome();
      this.choosing(false);
    };
    this.welcome.append(
      el("b", "", "Welcome to the town."),
      el(
        "span",
        "",
        " Its people live their day by themselves, hour by hour. You can step in and run it, let its own head run it, or just watch. Choose a way below; ✋ on the bar changes it later.",
      ),
      el(
        "span",
        "place-welcome-leave",
        " To leave the town, tap ◂ at the top left, or ≡ and then Leave the town. 🎓 Lessons, in ≡, show you the rest.",
      ),
      skip,
    );
    this.welcome.hidden = true;
    this.modes.append(this.welcome, this.modesWords);
    for (const [mode, sign, words, does] of MODES) {
      const b = el("button", "place-mode-choice");
      b.append(
        el("span", "place-mode-name", `${sign} ${words}`),
        el("span", "place-mode-does", does),
      );
      b.dataset.mode = mode;
      b.onclick = () => {
        if (!this.welcome.hidden) this.guide.welcome();
        // (Its welcome once it is taken up, U6, not the old way's as the choice is put away.)
        this.choosing(false, false, mode === this.ran);
        if (mode !== this.ran) this.onMode(mode);
      };
      this.modeKeys.set(mode, b);
      this.modes.append(b);
    }
    // (The head's desk under the ways, while its head runs the town, U7: what they weigh, what they will do, and what
    // you took over, each with Give back.)
    this.deskKey.append(
      el("span", "place-mode-name", "🏛 The head's desk"),
      el("span", "place-mode-does", "What they weigh and will do, and what you took over"),
    );
    this.deskKey.setAttribute(
      "aria-label",
      "Open the head's desk: what they weigh, what they will do next, what you took over",
    );
    this.deskKey.hidden = true;
    this.deskKey.onclick = () => {
      this.choosing(false, false, false);
      this.onDesk();
    };
    this.modes.append(this.deskKey);
    this.modes.hidden = true;
    // The menu: sound, the ways to run it, leaving.
    this.soundKey.onclick = () => {
      if (!this.sound) return;
      this.sound.set(!this.sound.on());
      this.soundWords();
    };
    const ways = el("button", "place-menu-item", "✋ 🏛 👁  How it is run…"),
      leave = el("button", "place-menu-item", "◂  Leave the town");
    ways.onclick = () => {
      this.menuOpen(false);
      this.choosing(true);
    };
    leave.onclick = () => {
      this.menuOpen(false);
      this.onLeave();
    };
    // (Its lessons brought out again, G1: on a phone in the sheet's place.)
    const lessons = el("button", "place-menu-item place-menu-lessons", "🎓  Lessons");
    lessons.onclick = () => {
      this.menuOpen(false);
      if (this.tab) this.open(null);
      this.guide.ask(true);
      this.onGuide(true);
    };
    // (What now? G3: from the menu, and on the lessons' card.)
    const now = el("button", "place-menu-item place-menu-now", "💡  What now?");
    now.onclick = () => {
      this.menuOpen(false);
      this.lesson("whatnow");
      this.onWhatNow();
    };
    const cardNow = el("button", "place-guide-now", "💡 What now?");
    cardNow.setAttribute("aria-label", "What now? The few things most worth doing next");
    cardNow.onclick = () => {
      this.lesson("whatnow");
      this.onWhatNow();
    };
    this.guide.extra.append(cardNow);
    // (The town's own pages, U3: first in the menu too, where a town watched has no tabs at its foot.)
    const pages = el("button", "place-menu-item place-menu-town", "🏘️  The town's own pages");
    pages.onclick = () => {
      this.menuOpen(false);
      this.townPages();
    };
    // (The game's words, U6: each word of the town's pages in one plain line, a page of the inspector's. On a phone the
    // sheet goes first, as for any page taller than a peek.)
    const words = el("button", "place-menu-item place-menu-words", "📖  The game's words");
    words.onclick = () => {
      this.menuOpen(false);
      if (this.tab && !this.desk) this.open(null);
      this.guideAside();
      this.onWords();
    };
    // (Pause on a grave alert, U6: off unless chosen. The menu stays open on it, as on the sound.)
    this.pauseKey.onclick = () => {
      this.pauseGrave = !this.pauseGrave;
      keepPause(this.pauseGrave);
      this.pauseWords();
    };
    // (The guide again, U6: every welcome to be shown anew; this way's at once, the first time in on entering next.)
    const again = el("button", "place-menu-item place-menu-again", "🧭  Show the guide again");
    again.setAttribute(
      "aria-label",
      "Show the guide again: the welcome to this way of playing, and its lessons",
    );
    again.onclick = () => {
      this.menuOpen(false);
      this.guide.again();
      this.greetWay();
    };
    // (Hurry the quiet nights, U8: off unless chosen; it hurries a town watched only. The menu stays open on it.)
    this.hurryKey.onclick = () => {
      this.hurryNights = !this.hurryNights;
      keepHurry(this.hurryNights);
      this.hurryWords();
      this.onHurry(this.hurryNights);
    };
    // (The chronicle, U8: the town's days told, with Back and Forward on its page as on any.)
    const chronicle = el("button", "place-menu-item place-menu-chronicle", "📜  Chronicle");
    chronicle.setAttribute(
      "aria-label",
      "Chronicle: the town's days told, the most telling first, and the stories going on",
    );
    chronicle.onclick = () => {
      this.menuOpen(false);
      this.onChronicle(null);
    };
    // (Its history, U9: its numbers day by day and the orders given it, a page of the inspector's in any way it is run.
    // On a phone the sheet goes first, as for any page taller than a peek.)
    const history = el("button", "place-menu-item place-menu-history", "📈  History");
    history.setAttribute(
      "aria-label",
      "History: the town's people, food, mood, sick and roofless day by day, and the orders given it",
    );
    history.onclick = () => {
      this.menuOpen(false);
      if (this.tab && !this.desk) this.open(null);
      this.guideAside();
      this.onHistory();
    };
    this.menu.append(
      pages,
      this.soundKey,
      this.pauseKey,
      this.hurryKey,
      ways,
      now,
      chronicle,
      history,
      lessons,
      words,
      again,
      leave,
    );
    this.guide.onLaid = () => this.laidGuide();
    this.menu.hidden = true;
    this.watchText.append(this.watchTitle, this.watchWords);
    this.watchText.onclick = () => {
      if (this.captionNow?.ref) this.onOpen(this.captionNow.ref);
    };
    // (Each a lesson of watching, done by doing it: U6.)
    this.stayKey.onclick = () => {
      if (!this.captionNow?.stay) this.lesson("watchstay");
      this.onStay(!this.captionNow?.stay);
    };
    this.whyKey.onclick = () => {
      const id = this.captionNow?.id;
      if (id === null || id === undefined) return;
      this.lesson("watchwhy");
      this.onWhy(id);
    };
    const next = captioned(el("button", "place-watch-next"), "⏭", "Next");
    next.title = "On to another of the town";
    next.setAttribute("aria-label", next.title);
    next.onclick = () => {
      this.lesson("watchnext");
      this.onNext();
    };
    // (The follow keys, U8: a row of their own over the line, a fingertip each; tapped again, let go.)
    for (const [kind, sign, words, say] of FOLLOWS) {
      const b = el("button", "place-chip place-follow-chip");
      b.append(el("span", "place-follow-sign", sign), el("span", "place-follow-words", words));
      b.dataset.kind = kind;
      b.title = say;
      b.setAttribute("aria-label", say);
      b.setAttribute("aria-pressed", "false");
      b.onclick = () => {
        this.lesson("watchfollow");
        const next = this.kindNow === kind ? null : kind;
        this.followKind(next);
        this.onFollowKind(next);
      };
      this.kindKeys.set(kind, b);
      this.kinds.append(b);
    }
    this.watch.append(this.kinds, this.watchText, this.whyKey, this.stayKey, next);
    this.watch.hidden = true;
    // (Its height told the chrome above it, which sits clear of it: its line may take two or three rows of words.)
    if (typeof ResizeObserver === "function")
      new ResizeObserver(() =>
        this.element.style.setProperty("--watch-h", `${this.watch.offsetHeight}px`),
      ).observe(this.watch);
    this.chron.hidden = true;
    this.mode("hand");
    this.notice.append(this.noticeText);
    this.notice.hidden = true;
    const head = el("header", "place-sheet-head"),
      close = captioned(el("button", "place-sheet-shut"), "×", "Close");
    close.setAttribute("aria-label", "Close");
    close.onclick = () => this.open(null);
    // (What this sheet is, in plain words: G2. Told in the sheet itself, its Back to the sheet, U3: as a page of the
    // inspector's over the sheet, each had some 150 px of a phone.)
    const what = captioned(this.sheetHelpKey, "?", "Help");
    what.setAttribute("aria-label", "What is this sheet? In plain words");
    what.title = what.getAttribute("aria-label")!;
    what.onclick = () => {
      if (!this.tab || this.helpOn) return;
      this.onSheetHelp(`sheet:${this.tab}`);
    };
    captioned(this.sheetBack, "‹", "Back");
    this.sheetBack.setAttribute("aria-label", "Back to the sheet");
    this.sheetBack.title = "Back to the sheet";
    this.sheetBack.hidden = true;
    this.sheetBack.onclick = () => this.helpBack();
    head.append(this.sheetBack, this.sheetTitle, what, close);
    this.sheet.append(head, this.sheetBody);
    this.sheetBody.addEventListener("pointerdown", () => (this.held = performance.now() + 800));
    for (const up of ["pointerup", "pointercancel"])
      this.sheetBody.addEventListener(up, () => (this.held = performance.now() + 60));
    this.sheet.hidden = true;
    // (The People sheet's name box with the key to pick many beside it, and the priorities grid's: U5.)
    const people = this.findBox("Find by name", (q) => {
      if (q === this.peopleAsk.q) return;
      this.peopleAsk.q = q;
      this.askPeople();
    });
    this.peopleFind = people.row;
    this.peopleInput = people.input;
    this.peopleFind.classList.add("place-people-find");
    this.pickKey.setAttribute(
      "aria-label",
      "Pick many: tap rows to pick them, then give one order to all of them",
    );
    this.pickKey.onclick = () => {
      this.picking = !this.picking;
      if (!this.picking) {
        this.picked.clear();
        this.pickSaid = "";
      }
      this.ordering = null;
      if (this.peopleNow) this.people(this.peopleNow, true);
    };
    this.peopleFind.append(this.pickKey);
    const grid = this.findBox("Find by name in the grid", (q) => {
      if (q === this.gridQ) return;
      this.gridQ = q;
      this.gridPage = 0;
      this.drawn = "";
      this.onTab("work");
    });
    this.gridFind = grid.row;
    this.gridInput = grid.input;
    this.gridFind.classList.add("place-grid-find");
    const foot = el("nav", "place-foot");
    // (The town's own pages first, U3: before, only a tap on its square's open ground led to them.)
    this.townKey.append(el("span", "place-tab-icon", "🏘️"), el("span", "place-tab-name", "Town"));
    this.townKey.dataset.tab = "town";
    this.townKey.setAttribute(
      "aria-label",
      "The town's own pages: below ground, its legends, its gate, its bound, its faith, what it lives on, its works, its beasts",
    );
    this.townKey.onclick = () => this.townPages();
    foot.append(this.townKey);
    for (const [tab, icon, words] of TABS) {
      const b = el("button", "place-tab");
      b.append(el("span", "place-tab-icon", icon), el("span", "place-tab-name", words));
      b.dataset.tab = tab;
      b.onclick = () => this.open(this.tab === tab ? null : tab);
      this.tabs.set(tab, b);
      foot.append(b);
    }
    this.alertsBox.hidden = true;
    this.element.append(
      this.bar,
      this.pill,
      this.modes,
      this.menu,
      this.alertsBox,
      this.guide.element,
      this.lensBox,
      this.notice,
      this.sheet,
      foot,
      this.chron,
      this.watch,
    );
    this.placePill();
    this.element.hidden = true;
    root.append(this.element);
    this.tips = new PlaceTips(this.element);
    // Keys, on a desk: Space stops or starts its clock, 1 to 4 its paces, Esc lets go of what is chosen. Taken before the
    // god game's own (ui/keys.ts), whose paces are another scale's, and only while a town is entered.
    addEventListener(
      "keydown",
      (e) => {
        if (!this.shown || e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target as HTMLElement | null;
        if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
        const digit = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
        if (e.code === "Space") {
          if (!e.repeat) this.onPace(this.pace > 0 ? 0 : this.lastPace);
        } else if (digit) this.onPace(PLACE_PACES[Number(digit[1])]![1]);
        else if (e.code === "KeyO") this.setLens(this.lens ? null : "needs");
        else if (e.code === "KeyF") {
          // (F is the god game's tilt too: taken only where someone is chosen to follow.)
          if (!this.onFollow()) return;
        } else if (e.code === "Escape") {
          if (!this.modes.hidden) this.choosing(false);
          else if (!this.menu.hidden) this.menuOpen(false);
          else this.onEscape();
        } else return;
        e.preventDefault();
        e.stopImmediatePropagation();
      },
      { capture: true },
    );
    addEventListener(
      "keyup",
      (e) => {
        if (this.shown && e.code === "Space") e.stopImmediatePropagation();
      },
      { capture: true },
    );
  }

  /** An overlay shown on its lots, or none: its chip lit, its panel shown, and told. */
  setLens(lens: PlaceOverlayKind | null): void {
    this.lens = lens;
    this.lensBox.hidden = lens === null;
    this.lensKey.classList.toggle("on", lens !== null);
    this.element.classList.toggle("lens-on", lens !== null);
    for (const b of this.lensChips.querySelectorAll<HTMLElement>(".place-lens-chip"))
      b.classList.toggle("on", b.dataset.lens === lens);
    if (lens === null) this.lensLegend.replaceChildren();
    this.onLens(lens);
  }
  /** The legend of the overlay shown: its ramp from its low end to its high, and how many lots it reads. */
  legend(o: PlaceOverlay | null, colour: (v: number) => string): void {
    if (!o || o.of !== this.lens) return;
    const ramp = el("span", "place-lens-ramp");
    ramp.style.background = `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map(colour).join(", ")})`;
    const words =
      o.of === "danger"
        ? o.fire
          ? `A fire burning, and the lots within a cry of it (${Math.round(o.fire.reach)} m now): those living there hear it and turn out.`
          : "Nothing burns in the town now."
        : `Shown on ${o.lots.length} ${o.lots.length === 1 ? "building or plot" : "buildings and plots"}. Tap one for what it is${this.desk ? ", or hover over it" : ""}.`;
    this.lensLegend.replaceChildren(
      el("span", "place-lens-end", o.low),
      ramp,
      el("span", "place-lens-end", o.high),
      el("span", "place-lens-note", words),
    );
  }

  /** The paces' pill: in the bar on a desk (before how it is run), under it on a phone. */
  private placePill(): void {
    const desk = !!this.deskQuery?.matches;
    if (desk && this.pill.parentElement !== this.bar)
      this.bar.insertBefore(this.pill, this.modeKey);
    else if (!desk && this.pill.parentElement === this.bar) this.bar.after(this.pill);
  }

  get shown(): boolean {
    return !this.element.hidden;
  }
  /** Whether it is laid out as a desk's. */
  get desk(): boolean {
    return !!this.deskQuery?.matches;
  }
  show(town: string): void {
    this.name.textContent = town;
    this.name.title = town;
    this.element.hidden = false;
    this.closed.clear();
    this.lastAlerts = [];
    this.alertsKey = "";
    this.alertsBox.replaceChildren();
    this.alertsBox.hidden = true;
    this.tell(null);
    // (A town entered afresh: its People sheet and grid as they first are, no one picked, U5.)
    this.peopleAsk = { q: "", sort: "eye", up: null, page: 0, group: null, only: null };
    this.peopleInput.value = this.gridInput.value = this.gridQ = this.pickSaid = "";
    this.gridPage = 0;
    this.picking = this.grouping = false;
    this.picked.clear();
    this.peopleNow = null;
    // (No grave alert met yet in the town entered, U6: one standing as it is entered stops its clock too, if chosen.)
    this.graveMet.clear();
    this.pausedFor = null;
    // (No day of it told yet, and none put away: U8.)
    this.chronAway = null;
    this.chronicle(null);
    this.hurried(false);
    document.body.classList.add("placing");
    document.body.classList.toggle("place-watching", this.ran === "watch");
    this.soundWords();
  }
  hide(): void {
    this.element.hidden = true;
    this.open(null, false);
    this.choosing(false);
    this.menuOpen(false);
    this.tips.hide();
    // (A way's welcome not left out for the next town: it was shown.)
    if (this.guide.greetingWay) this.guide.ask(false);
    document.body.classList.remove("placing", "place-watching");
  }

  /**
   * The ways it can be run shown for choosing, or put away; `entering`: asked as the town is entered. Put away, the way
   * it is run now has its welcome, the first time it is taken up (U6), unless `greet` is false (another way is being
   * taken up: its welcome comes with it).
   */
  choosing(on: boolean, entering = false, greet = true): void {
    const was = !this.modes.hidden;
    this.modes.hidden = !on;
    if (on) this.menuOpen(false);
    this.modesWords.textContent = entering
      ? "How is this town to be run? You can change it from ✋ on the bar."
      : "How is this town to be run?";
    // (The welcome, the first time in only: G4.)
    const welcoming = on && entering && !this.guide.welcomed;
    this.welcome.hidden = !welcoming;
    this.modesWords.hidden = welcoming;
    this.modes.classList.toggle("welcoming", welcoming);
    this.modeKey.setAttribute("aria-expanded", String(on));
    this.element.classList.toggle("choosing", on);
    if (!on && was && greet) this.greetWay();
  }
  /**
   * The welcome to the way the town is run now, the first time it is taken up (U6): the lessons' card out with it at
   * its head, in the sheet's place on a phone. None while the ways are being chosen; once a way, never again.
   */
  greetWay(): void {
    if (!this.shown || !this.modes.hidden) return;
    if (!this.guide.greet(this.ran)) return;
    if (this.tab && !this.desk) this.open(null);
    this.onGuide(true);
  }
  /** Which way's welcome is out now (null: none; the look tools). */
  get greeting(): PlaceMode | null {
    return this.guide.greetingWay;
  }
  private menuOpen(on: boolean): void {
    this.menu.hidden = !on;
    if (on) {
      this.choosing(false);
      this.soundWords();
      this.pauseWords();
      this.hurryWords();
    }
    this.menuKey.setAttribute("aria-expanded", String(on));
    this.element.classList.toggle("menu-open", on);
  }
  private soundWords(): void {
    const on = !!this.sound?.on(),
      words = this.sound ? (on ? "🔊  Sound: on" : "🔈  Sound: off") : "🔇  No sound here";
    if (this.soundKey.textContent !== words) this.soundKey.textContent = words;
    this.soundKey.disabled = !this.sound;
    this.soundKey.classList.toggle("on", on);
  }
  /** The pause on a grave alert's key, saying whether it is chosen. */
  private pauseWords(): void {
    const words = this.pauseGrave ? "⏸  Pause on danger: on" : "⏸  Pause on danger: off",
      say = this.pauseGrave
        ? "On: the town's clock stops as soon as a grave alert comes (a fire, a siege, many bleeding), and the alert says so. Tap to turn it off"
        : "Off: tap to have the town's clock stop as soon as a grave alert comes (a fire, a siege, many bleeding)";
    if (this.pauseKey.textContent !== words) this.pauseKey.textContent = words;
    this.pauseKey.classList.toggle("on", this.pauseGrave);
    this.pauseKey.setAttribute("aria-pressed", String(this.pauseGrave));
    this.pauseKey.title = say;
    this.pauseKey.setAttribute("aria-label", say);
  }
  /** The key that hurries the quiet nights, saying whether it is chosen (U8). */
  private hurryWords(): void {
    const words = this.hurryNights ? "🌙  Hurry quiet nights: on" : "🌙  Hurry quiet nights: off",
      say = this.hurryNights
        ? "On: while you watch the town, the night hours when nothing out of the way happens pass at an hour a second. Tap to turn it off"
        : "Off: tap to have the night hours when nothing out of the way happens pass at an hour a second while you watch the town";
    if (this.hurryKey.textContent !== words) this.hurryKey.textContent = words;
    this.hurryKey.classList.toggle("on", this.hurryNights);
    this.hurryKey.setAttribute("aria-pressed", String(this.hurryNights));
    this.hurryKey.title = say;
    this.hurryKey.setAttribute("aria-label", say);
  }
  /** Whether the quiet nights are to be hurried while the town is watched (U8). */
  get hurry(): boolean {
    return this.hurryNights;
  }
  /**
   * The clock told it is hurried, or not (U8): under its time, in the weather's place, "Night, hurried" while the quiet
   * hours pass at an hour a second; the weather again after.
   */
  hurried(on: boolean): void {
    if (on === this.hurriedNow) return;
    this.hurriedNow = on;
    this.clock.classList.toggle("hurried", on);
    this.air.classList.toggle("hurried", on);
    if (on) {
      this.airWas = { text: this.air.textContent ?? "", words: this.air.title };
      this.air.textContent = "Night, hurried";
      this.air.title =
        "Night, hurried: nothing out of the way is happening, so the quiet hours pass at an hour a second till something does, or day comes (≡ Hurry quiet nights)";
    } else {
      this.air.textContent = this.airWas.text;
      this.air.title = this.airWas.words;
    }
    this.air.setAttribute("aria-label", this.air.title);
  }
  /** What the clock says of its hurry now (the look tools; null: not hurried). */
  get hurriedWords(): string | null {
    return this.hurriedNow ? (this.air.textContent ?? "") : null;
  }
  /** Which kind of story the eye follows (U8; null: none chosen), its key lit. */
  followKind(kind: PlaceFollowKind | null): void {
    this.kindNow = kind;
    for (const [k, b] of this.kindKeys) {
      b.classList.toggle("on", k === kind);
      b.setAttribute("aria-pressed", String(k === kind));
    }
  }
  /**
   * The chronicle's card (U8), "Yesterday in <town>": a day's most telling beats, the rarest first, each with Go to and
   * its page; All days opens the chronicle's page; × puts it away till the next day's turn. Out while the town is
   * watched only, and never over the bar at the foot, the inspector or the lessons (townplace.css).
   */
  chronicle(x: PlaceChronicle | null): void {
    if (!x || this.ran !== "watch" || this.chronAway === x.day) {
      this.chron.hidden = true;
      this.element.classList.remove("chron-out");
      return;
    }
    this.chronDay = x.day;
    const head = el("header", "place-chron-head"),
      shut = captioned(el("button", "place-chron-shut"), "×", "Put away");
    shut.setAttribute(
      "aria-label",
      "Put the day's chronicle away: it comes again at the next day's turn",
    );
    shut.title = shut.getAttribute("aria-label")!;
    shut.onclick = () => {
      this.chronAway = this.chronDay;
      this.chronicle(null);
    };
    head.append(el("h3", "place-chron-title", `📰 ${x.title}`), shut);
    const list = el("div", "place-chron-list");
    for (const b of x.beats) {
      const row = el("div", "place-chron-beat"),
        keys = el("div", "place-tip-keys");
      row.append(el("p", "place-chron-words", `${b.icon} ${b.words}`));
      if (b.thread) row.append(el("p", "place-chron-thread", `A beat of: ${b.thread}`));
      if (b.go) {
        const go = b.go,
          k = el("button", "place-tip-go place-chron-go", "🎯 Go to");
        k.setAttribute("aria-label", `Go to it: ${b.words}`);
        // (With whom it befell, or where: one gone from the town has their household's home. Read by the look tools.)
        k.dataset.go = go.id !== null ? "with" : "where";
        k.onclick = () => this.onChronicleGo(go);
        keys.append(k);
      }
      if (b.ref) {
        const ref = b.ref,
          k = el("button", "place-tip-open place-chron-open", "Open ▸");
        k.setAttribute("aria-label", `Open their page: ${b.words}`);
        k.onclick = () => this.onOpen(ref);
        keys.append(k);
      }
      if (keys.childElementCount) row.append(keys);
      list.append(row);
    }
    if (x.quiet) list.append(el("p", "place-insp-why", x.quiet));
    const all = el("button", "place-chron-all", "📜 All days ▸");
    all.setAttribute(
      "aria-label",
      "The chronicle: this day and those before it, and the stories going on now",
    );
    all.onclick = () => this.onChronicle(x.day);
    const foot = el("div", "place-chron-foot");
    foot.append(all);
    const when = `${x.when.charAt(0).toUpperCase()}${x.when.slice(1)}: the most telling of it, the rarest first`;
    this.chron.replaceChildren(head, el("p", "place-chron-sub", when), list, foot);
    this.chron.hidden = false;
    this.element.classList.add("chron-out");
  }
  /** The chronicle's card as it is (the look tools): its title and how many beats; null where it is not out. */
  get chronicled(): { title: string; beats: number } | null {
    return this.chron.hidden
      ? null
      : {
          title: this.chron.querySelector(".place-chron-title")?.textContent ?? "",
          beats: this.chron.querySelectorAll(".place-chron-beat").length,
        };
  }
  /** Whether the town's clock stops on a grave alert, and the alert it stopped for (the look tools). */
  get pausing(): { on: boolean; for: string | null } {
    return { on: this.pauseGrave, for: this.pausedFor };
  }
  /** Who runs the town where its own head does (null: no one yet, or not run so). */
  head(h: { name: string; temper: string } | null): void {
    if (h?.name === this.headNow?.name && h?.temper === this.headNow?.temper) return;
    this.headNow = h ? { name: h.name, temper: h.temper } : null;
    if (this.ran === "steward") this.mode("steward");
  }
  /** How the town is run, as it is now: its key says it, and a town watched has none of the manager's chrome. */
  mode(mode: PlaceMode): void {
    const [, sign] = MODES.find((m) => m[0] === mode) ?? MODES[0]!,
      by =
        mode === "steward"
          ? this.headNow
            ? `by its head, ${this.headNow.name} (${this.headNow.temper}): an order of yours overrules theirs`
            : "by its head"
          : mode === "watch"
            ? "by no one: it is watched"
            : "by your hand",
      say = `The town is run ${by}. Tap to choose another way`;
    this.ran = mode;
    // (Its own track of lessons, U6.)
    this.guide.setWay(mode);
    captioned(this.modeKey, sign, "How run");
    this.modeKey.title = say;
    this.modeKey.setAttribute("aria-label", say);
    for (const [m, b] of this.modeKeys) b.classList.toggle("on", m === mode);
    this.deskKey.hidden = mode !== "steward";
    const watching = mode === "watch";
    if (watching && this.tab) this.open(null);
    this.watch.hidden = !watching;
    if (this.shown) document.body.classList.toggle("place-watching", watching);
    if (!watching) {
      this.caption(null);
      // (The follow keys, the chronicle's card and the hurry are a watched town's alone: U8.)
      this.followKind(null);
      this.chronicle(null);
      this.hurried(false);
    }
  }
  /** A lesson done (G1). */
  lesson(id: string): void {
    this.guide.done(id);
  }
  /** Its lessons put back from the sheet's place on a phone (one opened in their place). */
  guideAside(): void {
    if (this.guide.askedFor) this.guide.ask(false);
  }
  /** The lessons' card as it lies: out on a desk (the alerts above kept clear of it by its height), asked for on a phone. */
  private laidGuide(): void {
    const e = this.element;
    e.classList.toggle("guide-out", this.guide.out);
    e.classList.toggle("guide-asked", this.guide.askedFor);
    e.style.setProperty("--guide-h", `${this.guide.element.offsetHeight}px`);
  }
  /** What the eye is with in a town watched (null: nothing yet). */
  caption(c: PlaceCaption | null): void {
    this.captionNow = c;
    const title = c?.title ?? "Watching the town",
      words = c?.words ?? "The eye goes to what happens here.";
    if (this.watchTitle.textContent !== title) this.watchTitle.textContent = title;
    if (this.watchWords.textContent !== words) this.watchWords.textContent = words;
    const say = c?.stay
      ? `Staying with ${c.title}. Tap to be led to what happens again`
      : c?.one
        ? `Stay with ${c.title}, whatever else happens`
        : "Stay with one of the town: there is no one the eye is with now";
    this.stayKey.classList.toggle("on", !!c?.stay);
    // (Why the one the eye is with does what they do, R7.)
    const whyWords =
      c?.id !== null && c?.id !== undefined
        ? `Why ${c.title} does what they do`
        : "No one to ask why of";
    this.whyKey.disabled = c?.id === null || c?.id === undefined;
    if (this.whyKey.title !== whyWords) {
      this.whyKey.title = whyWords;
      this.whyKey.setAttribute("aria-label", whyWords);
    }
    this.stayKey.disabled = !c?.stay && !c?.one;
    if (this.stayKey.title !== say) {
      this.stayKey.title = say;
      this.stayKey.setAttribute("aria-label", say);
    }
  }
  /** What its watching line says now (the look tools; null: it is not watched). */
  get captioned(): { title: string; words: string; stay: boolean } | null {
    return this.watch.hidden
      ? null
      : {
          title: this.watchTitle.textContent ?? "",
          words: this.watchWords.textContent ?? "",
          stay: !!this.captionNow?.stay,
        };
  }

  /** A sheet opened (null: closed). */
  open(tab: PlaceTab | null, tell = true): void {
    // (A sheet opened in the lessons' place on a phone: they go back till asked for again.)
    if (tab && this.guide.askedFor) this.guide.ask(false);
    this.tab = tab;
    this.helpLeft();
    this.setting = null;
    this.ordering = null;
    this.drawn = "";
    this.sheet.hidden = tab === null;
    this.element.classList.toggle("sheet-open", tab !== null);
    for (const [k, b] of this.tabs) b.classList.toggle("on", k === tab);
    // (What the head did, read in the Log while they run the town: a lesson of theirs, U6.)
    if (tab === "log" && this.ran === "steward") this.lesson("headlog");
    if (tab) {
      this.sheetTitle.textContent = TABS.find((x) => x[0] === tab)![2];
      this.sheetBody.replaceChildren(el("p", "place-wait", "…"));
    }
    this.onSheet(tab);
    if (tell) this.onTab(tab);
  }
  /** The town's own pages asked for (U3): the sheet put away on a phone, as any page taller than a peek takes its place. */
  private townPages(): void {
    if (this.tab && !this.desk) this.open(null);
    if (this.guide.askedFor) this.guide.ask(false);
    this.onTown();
  }
  /** Whether a sheet shows its own help now, in place of what it shows (U3; the look tools). */
  get sheetHelping(): boolean {
    return this.helpOn;
  }
  /**
   * What the sheet open is, in plain words, shown in the sheet itself (U3): its body's rows kept aside, the help's words
   * in their place, ‹ Back at the head's start; what it is read again meanwhile is not drawn till Back.
   */
  sheetHelp(x: PlaceInspectHelp): void {
    if (!this.tab) return;
    if (!this.helpOn) {
      this.helpKept = [...this.sheetBody.childNodes];
      this.helpPrev = [];
    } else if (this.helpNow && this.helpNow.ref !== x.ref) this.helpPrev.push(this.helpNow);
    this.drawHelp(x);
  }
  /** The help shown in the sheet now, and those Back goes through to the sheet (the glossary over a sheet's help: U6). */
  private helpNow: PlaceInspectHelp | null = null;
  private helpPrev: PlaceInspectHelp[] = [];
  private drawHelp(x: PlaceInspectHelp): void {
    this.helpNow = x;
    this.helpOn = true;
    this.sheetBack.hidden = false;
    this.sheetHelpKey.disabled = true;
    this.sheetTitle.textContent = x.name;
    const body: HTMLElement[] = [el("p", "place-sheet-helpwords place-help-what", x.what)];
    // (The game's words, U6: each in its line, the one asked lit and brought into view.)
    if (x.words) {
      const words = glossaryEl(x.words, x.lit ?? null);
      body.push(words);
      this.sheetBody.replaceChildren(...body);
      const lit = words.querySelector<HTMLElement>(".place-glossary-word.lit");
      this.sheetBody.scrollTop = 0;
      if (lit) requestAnimationFrame(() => lit.scrollIntoView({ block: "start" }));
      return;
    }
    if (x.numbers.length) {
      body.push(el("h3", "place-sub", "What the numbers mean"));
      const box = el("div", "place-insp-facts place-sheet-helpnumbers");
      for (const [a, b] of x.numbers)
        box.append(el("span", "place-insp-label", a), el("span", "place-insp-fact", b));
      body.push(box);
    }
    if (x.can.length) {
      body.push(el("h3", "place-sub", "What you can do here"));
      const list = el("ul", "place-insp-life");
      for (const c of x.can) list.append(el("li", "", c));
      body.push(list);
    }
    // (Its foot, U6: the game's words it uses, and all of them, in the sheet with Back to here.)
    body.push(helpFootEl(x.glossed ?? [], (topic) => this.onSheetHelp(topic)));
    this.sheetBody.replaceChildren(...body);
    this.sheetBody.scrollTop = 0;
  }
  /** Back from a sheet's help to the sheet, as it was (from the glossary, to the help it was opened from first); then
   * drawn again from its next reading. */
  private helpBack(): void {
    if (!this.helpOn) return;
    const prev = this.helpPrev.pop();
    if (prev) return this.drawHelp(prev);
    const kept = this.helpKept;
    this.helpLeft();
    if (this.tab) {
      this.sheetTitle.textContent = TABS.find((x) => x[0] === this.tab)![2];
      this.sheetBody.replaceChildren(...kept);
      this.drawn = "";
      this.onTab(this.tab);
    }
  }
  private helpLeft(): void {
    this.helpOn = false;
    this.helpKept = [];
    this.helpNow = null;
    this.helpPrev = [];
    this.sheetBack.hidden = true;
    this.sheetHelpKey.disabled = false;
  }

  /** The pace its clock runs at, and the last it ran at (Space starts it again at that). */
  private pace = 0;
  private lastPace = 600;
  /** Its clock, the pace it runs at, and its date: the season by its own hemisphere, the day of the year, the year. */
  time(t: number, pace: number, season?: number): void {
    const words = hhmm(t);
    if (this.clock.textContent !== words) this.clock.textContent = words;
    this.pace = pace;
    if (pace > 0) this.lastPace = pace;
    // (Running again after a grave alert stopped it: its words no longer say so, U6.)
    if (pace > 0 && this.pausedFor !== null) {
      const was = this.pausedFor;
      this.pausedFor = null;
      this.alertsKey = "";
      if (this.telling?.key === was && !this.tellingMany) this.tell(this.telling, false);
      this.alerts(this.lastAlerts);
    }
    for (const b of this.paces) b.classList.toggle("on", Number(b.dataset.pace) === pace);
    if (season !== undefined) {
      const name = SEASONS[Math.floor(((((season + 0.125) % 1) + 1) % 1) * 4) % 4]!,
        date = `${name} · day ${Math.floor((((t % YEAR) + YEAR) % YEAR) / DAY) + 1} · year ${Math.floor(t / YEAR)}`;
      if (this.date.textContent !== date) this.date.textContent = date;
    }
  }
  /** Its air: the weather the god game's bar tells, and its warmth (that, or the place's own where it tells none). */
  sky(w: PlaceWeather | null, warmth: number | null): void {
    const c = w?.celsius ?? warmth,
      text = `${c === null ? "" : `${Math.round(c)}°`}${w?.icon ? ` ${w.icon}` : ""}`.trim(),
      words = `${w?.words ? `${w.words.charAt(0).toUpperCase()}${w.words.slice(1)}` : "The air"}${c === null ? "" : `, ${Math.round(c)} °C`}`;
    // (Hurried, the clock says so in the weather's place: the weather kept for when it is not, U8.)
    if (this.hurriedNow) {
      this.airWas = { text, words };
      return;
    }
    if (this.air.textContent !== text) this.air.textContent = text;
    if (this.air.title !== words) {
      this.air.title = words;
      this.air.setAttribute("aria-label", words);
    }
  }

  private lastAlerts: readonly PlaceNotice[] = [];
  private alertsKey = "";
  /** The alert whose words are told now (a phone's notice line), and until when (the page's clock, ms). */
  private telling: PlaceNotice | null = null;
  /**
   * A finger held on an alert's key (U3), kept here and not by the key: the keys are laid again as their counts move, and
   * a finger held through that must still go nowhere as it lifts (found by U13's look, a fight's count moving under it).
   */
  private holdTimer: ReturnType<typeof setTimeout> | undefined;
  private heldKey: string | null = null;
  private tellUntil = 0;
  /** What wants the manager's eye: the alerts not put away, the gravest first, in the column at the right. */
  alerts(list: readonly PlaceNotice[]): void {
    const was = new Set(this.lastAlerts.map((n) => n.key)),
      // (One fire burning is one alert, though its key moves as it is told to burn longer: it stops the clock once.)
      kindOf = (key: string) => (key.startsWith("fire") ? "fire" : key),
      standing = new Set(this.lastAlerts.filter((n) => n.level >= 3).map((n) => kindOf(n.key)));
    this.lastAlerts = list;
    const shown = list.filter((n) => !this.closed.has(n.key)),
      desk = !!this.deskQuery?.matches,
      most = desk ? ALERTS_DESK : ALERTS_PHONE,
      // (Paused on a grave alert as it comes, where the player chose it, U6: by the pace's own command, as ⏸ is, and
      // said on the alert. Each grave alert once: one standing as the choice is made does not stop it.)
      grave = shown.filter(
        (n) => n.level >= 3 && !this.graveMet.has(n.key) && !standing.has(kindOf(n.key)),
      );
    for (const n of grave) this.graveMet.add(n.key);
    if (this.pauseGrave && grave.length && this.pace > 0) {
      this.pausedFor = grave[0]!.key;
      this.onPace(0);
    }
    const key = JSON.stringify([
      desk,
      this.pausedFor,
      shown.map((n) => [n.key, n.icon, n.level, n.n, n.words, !!n.act]),
    ]);
    // (A danger new since the last telling is told in words at once on a phone, as its notice line was.)
    const fresh =
      shown.find((n) => n.key === this.pausedFor && grave.includes(n)) ??
      shown.find((n) => n.level >= 3 && !was.has(n.key));
    if (fresh && !desk) this.tell(fresh);
    if (this.telling && !list.some((n) => n.key === this.telling!.key)) this.tell(null);
    else if (this.telling && performance.now() > this.tellUntil) this.tell(null);
    // (Told as it is now: its words and its key's count from the one reading, never words kept from when it was
    // tapped beside a count that has moved on. U2.)
    else if (this.telling) {
      const told = this.tellingMany ?? [this.telling],
        now = told
          .map((n) => list.find((x) => x.key === n.key))
          .filter((n): n is PlaceNotice => !!n),
        moved =
          now.length !== told.length ||
          now.some(
            (n, k) => n.words !== told[k]!.words || n.n !== told[k]!.n || n.icon !== told[k]!.icon,
          );
      if (moved) {
        if (this.tellingMany) this.tellMany(now, false);
        else this.tell(now[0] ?? null, false);
      }
    }
    if (key === this.alertsKey) return;
    this.alertsKey = key;
    const keys: HTMLElement[] = [];
    const room = shown.length > most ? most - 1 : most;
    for (const n of shown.slice(0, room)) keys.push(this.alertKey(n));
    if (shown.length > room) {
      const rest = shown.slice(room),
        more = el("button", "place-alert place-alert-more", `+${rest.length}`),
        say = `${rest.length} more: ${rest.map((n) => n.words).join("; ")}`;
      more.title = say;
      more.setAttribute("aria-label", say);
      more.onclick = () => this.tellMany(rest);
      keys.push(more);
    }
    this.alertsBox.replaceChildren(...keys);
    this.alertsBox.hidden = keys.length === 0;
  }
  private alertKey(n: PlaceNotice): HTMLElement {
    const row = el("div", `place-alert-row level${n.level}`),
      b = el("button", `place-alert level${n.level}`),
      paused = n.key === this.pausedFor ? "Paused: " : "",
      say = `${paused}${LEVEL_WORDS[n.level] ?? ""}: ${n.words}. Tap to go there; hold to read it`;
    b.append(el("span", "place-alert-icon", n.icon));
    if (n.n > 0) b.append(el("span", "place-alert-n", n.n > 99 ? "99+" : String(n.n)));
    b.append(el("span", "place-alert-words", `${paused}${n.words}`));
    b.classList.toggle("paused", !!paused);
    b.title = say;
    b.setAttribute("aria-label", say);
    b.dataset.key = n.key;
    // (Its words reached with no hover, U3: a tap tells them in the notice line on a phone as it goes there; a finger held
    // on it tells them and goes nowhere.)
    const let_ = () => clearTimeout(this.holdTimer);
    b.addEventListener("pointerdown", () => {
      this.heldKey = null;
      let_();
      this.holdTimer = setTimeout(() => {
        this.heldKey = n.key;
        this.tell(n);
      }, LONG_PRESS);
    });
    for (const up of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(up, let_);
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    b.onclick = () => {
      if (this.heldKey === n.key) {
        this.heldKey = null;
        return;
      }
      if (!this.deskQuery?.matches) this.tell(n);
      this.onAlert(n);
    };
    const shut = el("button", "place-alert-shut", "×");
    shut.title = "Put this alert away until it comes again";
    shut.setAttribute("aria-label", `Put away: ${n.words}`);
    shut.onclick = () => this.dismiss(n.key);
    row.append(b);
    // (An order the alert gives at once, U16: the young kept indoors while the danger lasts. On a desk beside it; on a
    // phone in its notice line, as its words are.)
    if (n.act && this.ran !== "watch") row.append(this.actKey(n, true));
    row.append(shut);
    return row;
  }
  /** U16. An alert's order key: given at once, as any order is (a desk's captioned, a phone's in words). */
  private actKey(n: PlaceNotice, short: boolean): HTMLButtonElement {
    const act = n.act!,
      b = short
        ? captioned(el("button", "place-alert-act"), "🏠", "Indoors")
        : el("button", "place-notice-act", `🏠 ${act.words}`);
    b.dataset.key = n.key;
    b.setAttribute("aria-label", `${act.words}, till it is over`);
    b.title = `${act.words}, till it is over`;
    b.onclick = () => {
      this.onOrder(act.type, { ...act.args });
      if (!short) this.tell(null);
    };
    return b;
  }
  /** An alert put away: it comes back only as another (its key is its own: a fire is another fire). */
  private dismiss(key: string): void {
    this.closed.add(key);
    if (this.telling?.key === key) this.tell(null);
    this.alerts(this.lastAlerts);
  }
  /** The alerts told together in the notice line (null: one, or none). */
  private tellingMany: readonly PlaceNotice[] | null = null;
  /**
   * The notice line under the paces (a phone's): what an alert tapped says, with its key to put it away (null: none);
   * `fresh` false where it is the same alert told again as it now is (its time to go unchanged).
   */
  private tell(n: PlaceNotice | null, fresh = true): void {
    this.telling = n;
    this.tellingMany = null;
    if (fresh) this.tellUntil = performance.now() + 8000;
    if (!n) {
      this.notice.hidden = true;
      return;
    }
    const words = el(
        "button",
        "place-notice-words",
        `${n.key === this.pausedFor ? "Paused: " : ""}${n.icon} ${n.words}`,
      ),
      shut = el("button", "place-notice-shut", "×");
    words.dataset.key = n.key;
    words.onclick = () => this.onAlert(n);
    shut.setAttribute("aria-label", `Put away: ${n.words}`);
    shut.onclick = () => this.dismiss(n.key);
    this.noticeText.replaceChildren(words);
    // (Its order key under its words, U16.)
    if (n.act && this.ran !== "watch") this.noticeText.append(this.actKey(n, false));
    this.notice.replaceChildren(this.noticeText, shut);
    this.notice.hidden = false;
  }
  /** The alerts the column has no room for, told in the notice line, each a tap from going there. */
  private tellMany(list: readonly PlaceNotice[], fresh = true): void {
    if (!list.length) return this.tell(null);
    this.telling = list[0]!;
    this.tellingMany = list;
    if (fresh) this.tellUntil = performance.now() + 12_000;
    const keys = list.map((n) => {
      const b = el("button", `place-notice-words level${n.level}`, `${n.icon} ${n.words}`);
      b.onclick = () => this.onAlert(n);
      return b;
    });
    const shut = el("button", "place-notice-shut", "×");
    shut.setAttribute("aria-label", "Close");
    shut.onclick = () => this.tell(null);
    this.noticeText.replaceChildren(...keys);
    this.notice.replaceChildren(this.noticeText, shut);
    this.notice.hidden = false;
  }
  /** What wants the manager's eye most now, as the column has it (the look tools; null: nothing). */
  get noticed(): string | null {
    return this.lastAlerts.find((n) => !this.closed.has(n.key))?.words ?? null;
  }
  /** Put the gravest alert away (the look tools). */
  dismissFirst(): void {
    const n = this.lastAlerts.find((x) => !this.closed.has(x.key));
    if (n) this.dismiss(n.key);
  }

  /** Whether what would be drawn is what is drawn already (a sheet read again every second is not built again for nothing). */
  /** Until when (the page's clock, ms) a finger is taken to be down on the sheet: nothing under it is drawn anew. */
  private held = 0;
  private owed = false;
  private same(what: unknown): boolean {
    // (A sheet drawn anew between a finger's coming down and going up loses the tap: the key pressed is gone when the
    // press ends. Seen in WebKit at a phone's size, where a person's order key did nothing while the clock ran.)
    if (performance.now() < this.held) {
      // (What came meanwhile is asked for again once the finger is up.)
      if (!this.owed) {
        this.owed = true;
        const again = (): void => {
          if (performance.now() < this.held) return void setTimeout(again, 80);
          this.owed = false;
          if (this.tab) this.onTab(this.tab);
        };
        setTimeout(again, 80);
      }
      return true;
    }
    const key = JSON.stringify(what);
    if (key === this.drawn) return true;
    this.drawn = key;
    return false;
  }

  /**
   * A sheet's body given what it shows: where its name box has a finger typing in it, that box is kept where it is and
   * what is round it put in again about it (U5), so the box is never taken from under the finger, and the keyboard on a
   * phone never goes down and up again with the page jumping.
   */
  private fill(body: readonly Node[]): void {
    const typing = document.activeElement,
      keep =
        typing instanceof HTMLInputElement && this.sheetBody.contains(typing)
          ? body.find((n) => n === typing || n.contains(typing))
          : undefined;
    if (!keep || keep.parentNode !== this.sheetBody)
      return void this.sheetBody.replaceChildren(...body);
    const at = body.indexOf(keep);
    for (const c of [...this.sheetBody.childNodes]) if (c !== keep) c.remove();
    (keep as ChildNode).before(...body.slice(0, at));
    (keep as ChildNode).after(...body.slice(at + 1));
  }
  /**
   * A name box (U5): what is typed in it asked for once the fingers rest a moment, never at every letter. Its keys are
   * the box's own (the town's Space, 1 to 4 and O are not taken by it), and its text a phone's own size, so a phone does
   * not zoom the page to it.
   */
  private findBox(
    words: string,
    asked: (q: string) => void,
  ): { readonly row: HTMLElement; readonly input: HTMLInputElement } {
    const row = el("div", "place-find"),
      input = el("input", "place-find-input");
    input.type = "search";
    input.placeholder = words;
    input.setAttribute("aria-label", words);
    input.autocomplete = "off";
    input.spellcheck = false;
    input.enterKeyHint = "search";
    let wait = 0;
    const ask = (): void => {
      clearTimeout(wait);
      asked(input.value.trim());
    };
    input.addEventListener("input", () => {
      clearTimeout(wait);
      wait = window.setTimeout(ask, 250);
    });
    input.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Enter") ask();
      else if (e.key === "Escape") input.blur();
    });
    // (The sheet held at its height while the box is typed in: a sheet stands on the foot and grows up from it, so fewer
    // rows found drew its top, and the box at it, down under the finger, 63 px on a desk in U7's look.)
    input.addEventListener("focus", () => {
      const sheet = row.closest<HTMLElement>(".place-sheet");
      if (sheet) sheet.style.minHeight = `${sheet.offsetHeight}px`;
    });
    input.addEventListener("blur", () => {
      const sheet = row.closest<HTMLElement>(".place-sheet");
      if (sheet) sheet.style.minHeight = "";
    });
    row.append(input);
    return { row, input };
  }

  /** What the People sheet is asked for now (U5), for its asking: the name sought, its order, page, grouping, narrowing. */
  get peopleArgs(): Record<string, unknown> {
    const a = this.peopleAsk;
    return {
      q: a.q,
      sort: a.sort,
      ...(a.up === null ? {} : { up: a.up }),
      page: a.page,
      group: a.group,
      only: a.only,
    };
  }
  /** The People sheet asked again from its first page (a name, a narrowing or a grouping changed). */
  private askPeople(): void {
    this.peopleAsk.page = 0;
    this.drawn = "";
    this.onTab("people");
  }
  /** Whether a reading of the People sheet is of what is asked now (one read before a key changed it is let go). */
  private askedNow(s: PlacePeopleSheet): boolean {
    const a = s.ask,
      m = this.peopleAsk;
    if (
      a.q !== m.q.trim().slice(0, 40) ||
      a.sort !== m.sort ||
      a.group !== m.group ||
      a.only !== m.only ||
      (m.up !== null && a.up !== m.up)
    )
      return false;
    // (A page past the last, there being fewer now: the last is the one asked.)
    if (a.page !== m.page) {
      if (a.page < m.page && s.from + s.most >= s.all) m.page = a.page;
      else return false;
    }
    return true;
  }

  /**
   * Its people, the most pressed first. `own`: drawn again by a key of the sheet itself, from the very rows it shows.
   * While someone's order keys are open the list holds still: who is most pressed changes by the second while the clock
   * runs, and a list read again moved the row and its keys from under the finger, or took them off the sheet with
   * the one they were for (in WebKit at a phone's size an order key pressed did nothing six times in fourteen).
   *
   * At scale (U5): a name box, the sheet's order by a column (either way, the way on its key), a page of sixty at a time,
   * groups with their counts, ready narrowings, and picking many to give one order to all of them.
   */
  people(s: PlacePeopleSheet, own = false): void {
    if (this.tab !== "people" || this.helpOn || !this.askedNow(s)) return;
    this.peopleNow = s;
    // (Those picked kept as last read, where they are on this page.)
    for (const r of s.rows) if (this.picked.has(r.id)) this.picked.set(r.id, r);
    const what = [s, this.occ, this.picking, [...this.picked.keys()], this.pickSaid, this.giving];
    if (own) this.drawn = JSON.stringify(what);
    // (Held still too while hours are painted for many, U10: the painter would be drawn anew under the finger.)
    else if (
      ((this.ordering !== null || this.manyHours !== null) && this.drawn !== "") ||
      this.same(what)
    )
      return;
    let open: HTMLElement | null = null;
    const chips = el("div", "place-chips");
    // (Those pinned first: the people bar's 📌 and those followed by your word, here and, greyed, elsewhere.)
    const pins = s.pinned + this.away.length;
    if (pins > 0 || this.occ === PINNED) {
      const b = el("button", "place-chip place-chip-pinned", `📌 Pinned ${pins}`);
      b.classList.toggle("on", this.occ === PINNED);
      b.title = "Those you pinned: on the people bar, or followed by your word";
      b.onclick = () => {
        this.occ = PINNED;
        this.ordering = null;
        this.askPeople();
      };
      chips.append(b);
    }
    for (const [occ, words] of TRADE_CHIPS) {
      const n =
        occ === null
          ? s.trades.reduce((a, b) => a + b, 0)
          : occ === 100
            ? s.children
            : occ === 101
              ? (s.trades[0] ?? 0) - s.children
              : (s.trades[occ] ?? 0);
      if (occ !== null && n <= 0) continue;
      const b = el("button", "place-chip", `${words} ${n}`);
      b.classList.toggle("on", this.occ === occ);
      b.onclick = () => {
        this.occ = occ;
        this.ordering = null;
        this.askPeople();
      };
      chips.append(b);
    }
    // (The ready narrowings after the trades, U5, each with how many it holds of the trade chosen: those holding none are
    // not offered. A phone's half of the screen has no row to spare for them alone.)
    PEOPLE_ONLY.forEach((key, k) => {
      const n = s.only[k] ?? 0,
        on = this.peopleAsk.only === key;
      if (!n && !on) return;
      const [words, says] = ONLY_WORDS[key],
        b = el("button", "place-chip place-only-chip", `${words} ${n}`);
      b.dataset.only = key;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", `${on ? "Showing only" : "Show only"} those ${says} (${n})`);
      b.title = b.getAttribute("aria-label")!;
      b.onclick = () => {
        this.peopleAsk.only = on ? null : key;
        this.askPeople();
      };
      chips.append(b);
    });
    // (The name box's row: kept, with the key that picks many.)
    this.pickKey.textContent = this.picking ? "Done picking" : "Pick many";
    this.pickKey.classList.toggle("on", this.picking);
    this.pickKey.setAttribute("aria-pressed", String(this.picking));
    // (Its columns' keys over the rows, U5: the one the sheet is ordered by marked, with its way.)
    const head = el("div", "place-sort-row");
    head.setAttribute("role", "group");
    head.setAttribute("aria-label", "Order the people by");
    for (const [key, words, upWords, downWords] of SORTS) {
      const on = this.peopleAsk.sort === key,
        up = on ? s.ask.up : null,
        b = el(
          "button",
          `place-chip place-sort${on ? " on" : ""}`,
          on ? `${words} ${up ? "▲" : "▼"}` : words,
        );
      b.dataset.sort = key;
      b.setAttribute("aria-sort", on ? (up ? "ascending" : "descending") : "none");
      b.setAttribute(
        "aria-label",
        on
          ? `Ordered by ${words.toLowerCase()}, ${up ? upWords : downWords}. Tap for ${up ? downWords : upWords}`
          : `Order by ${words.toLowerCase()}`,
      );
      b.title = b.getAttribute("aria-label")!;
      b.onclick = () => {
        if (on) this.peopleAsk.up = !s.ask.up;
        else {
          this.peopleAsk.sort = key;
          this.peopleAsk.up = null;
        }
        this.askPeople();
      };
      head.append(b);
    }
    // (Grouped by a key that opens its choices, and the page: where it is among all, and the way to the next.)
    const pager = this.pager(s.from, s.rows.length, s.all, s.most, "person", "people", (page) => {
        this.peopleAsk.page = page;
        this.drawn = "";
        this.onTab("people");
      }),
      groupKey = el(
        "button",
        `place-order place-group-key${this.peopleAsk.group ? " on" : ""}`,
        `Group: ${GROUP_WORDS.find((x) => x[0] === this.peopleAsk.group)![1].toLowerCase()} ${this.grouping ? "▴" : "▾"}`,
      );
    groupKey.setAttribute("aria-expanded", String(this.grouping));
    groupKey.setAttribute("aria-label", "Group the people: by household, street, trade or skill");
    groupKey.onclick = () => {
      this.grouping = !this.grouping;
      this.people(s, true);
    };
    pager.prepend(groupKey);
    const tools: HTMLElement[] = [this.peopleFind, chips, pager];
    if (this.grouping) {
      const by = el("div", "place-chips place-group-chips");
      for (const [key, words] of GROUP_WORDS) {
        const b = el("button", "place-chip place-group-chip", words);
        b.dataset.group = key ?? "none";
        b.classList.toggle("on", this.peopleAsk.group === key);
        b.onclick = () => {
          this.peopleAsk.group = key;
          this.grouping = false;
          this.askPeople();
        };
        by.append(b);
      }
      tools.push(by);
    }
    tools.push(head);
    // (Who is kept to an area, U16: said, with the areas' page a tap away.)
    if (s.kept) {
      const line = el("div", "place-line place-people-kept"),
        go = el("button", "place-order place-people-areas", "Areas ▸");
      go.setAttribute("aria-label", "Open the allowed areas");
      go.onclick = () => this.onAreas();
      line.append(el("span", "place-more", `📍 ${s.kept}`), go);
      tools.push(line);
    }
    if (this.picking) tools.push(this.pickBar(s));
    const list = el("div", "place-rows");
    const groups = new Map(s.groups.map((g) => [g.key, g])),
      orders = !this.picking;
    let under: number | null = null;
    for (const r of s.rows) {
      // (A group's head where its rows begin on this page, with how many are in it in all.)
      if (r.group !== null && r.group !== under) {
        under = r.group;
        const g = groups.get(r.group);
        if (g) {
          const h = el("div", "place-group-head");
          h.append(
            el("span", "place-group-name", g.name),
            el("span", "place-group-n", `${g.n} ${g.n === 1 ? "person" : "people"}`),
          );
          list.append(h);
        }
      }
      const picked = this.picked.has(r.id),
        row = el("button", `place-row place-person-row level${r.level}`),
        mood = el(
          "span",
          "place-mood-chip",
          `${moodSign(r.mood)} ${r.mood > 0 ? "+" : ""}${r.mood}`,
        );
      mood.title = `Mood ${r.mood} of -100 to 100; below -50 they heed no order`;
      row.append(
        el("span", "place-row-name", r.name),
        el("span", `place-attention level${r.level}`, r.attention),
        el(
          "span",
          "place-row-what",
          `${r.trade}${r.bound ? ` (by order: ${r.bound})` : ""} · ${r.doing}${r.kept ? ` · 📍 ${r.kept}` : ""}`,
        ),
        mood,
      );
      row.title = `${r.name}: ${NEEDS.map((w, q) => `${w} ${Math.round((r.needs[q] ?? 0) * 100)}%`).join(", ")}`;
      const one = el(
        "div",
        `place-person${this.picking ? " picking" : ""}${picked ? " picked" : ""}`,
      );
      one.dataset.ref = r.ref;
      one.dataset.id = String(r.id);
      // (Picking: a tap on the row, or on its own key, picks them or lets them go.)
      if (this.picking) {
        const pick = captioned(
            el("button", "place-pick-one"),
            picked ? "☑" : "☐",
            picked ? "Picked" : "Pick",
          ),
          toggle = () => {
            if (this.picked.has(r.id)) this.picked.delete(r.id);
            else this.picked.set(r.id, r);
            this.people(s, true);
          };
        pick.setAttribute("aria-pressed", String(picked));
        pick.setAttribute("aria-label", `${picked ? "Let go of" : "Pick"} ${r.name}`);
        pick.onclick = toggle;
        row.onclick = toggle;
        row.setAttribute("aria-pressed", String(picked));
        one.append(pick);
      } else row.onclick = () => this.onOpen(r.ref);
      if (r.pinned) {
        row.classList.add("pinned");
        row.querySelector(".place-row-name")!.prepend("📌 ");
      }
      one.append(row);
      // (An order for them by name: the trade they are put to, or let be.)
      if (orders) {
        const key = el("button", "place-row-order", "Orders"),
          words = `Give ${r.name} an order`;
        key.title = words;
        key.setAttribute("aria-label", words);
        key.classList.toggle("on", this.ordering === r.id);
        key.onclick = () => {
          this.ordering = this.ordering === r.id ? null : r.id;
          this.people(s, true);
        };
        one.append(key);
      }
      // (A pinned one let go of: off the people bar and no longer followed by word.)
      if (r.pinned && orders) {
        const off = captioned(el("button", "place-row-order place-row-unpin"), "📌✕", "Unpin"),
          said = `Unpin ${r.name}`;
        off.title = said;
        off.setAttribute("aria-label", said);
        off.onclick = () => this.onUnpin(r.ref, r.id);
        one.append(off);
      }
      if (orders && this.ordering === r.id) {
        open = one;
        const keys = el("div", "place-person-orders");
        ORDER_TRADES.forEach(([occ, name]) => {
          const b = el("button", "place-chip", name);
          b.classList.toggle("on", occ !== null && r.bound !== null && r.occ === occ);
          b.onclick = () => {
            this.ordering = null;
            this.people(s, true);
            this.onOrder("place.assign", { person: r.id, trade: occ, post: null });
          };
          keys.append(b);
        });
        one.append(keys);
        // (Put at a building, by name; and a home for their household, of those with most room.)
        if (s.posts.length && r.occ !== 0) {
          const at = el("div", "place-person-orders place-person-posts");
          at.append(el("span", "place-order-label", "Put at:"));
          for (const o of s.posts.slice(0, 8)) {
            const b = el("button", "place-chip", o.name);
            b.classList.toggle("on", r.post === o.lot);
            b.setAttribute("aria-label", `Put ${r.name} at the ${o.name}`);
            b.onclick = () => {
              this.ordering = null;
              this.people(s, true);
              this.onOrder("place.assign", { person: r.id, trade: null, post: o.lot });
            };
            at.append(b);
          }
          one.append(at);
        }
        // (Not the home they live in already.)
        const homes = s.homes.filter((o) => o.lot !== r.homeLot).slice(0, 4);
        if (homes.length) {
          const home = el("div", "place-person-orders place-person-homes");
          home.append(el("span", "place-order-label", "A home for their household:"));
          for (const o of homes) {
            const b = el("button", "place-chip", `Lot ${o.lot} · room for ${o.room}`);
            b.setAttribute(
              "aria-label",
              `Give ${r.name}'s household the home on lot ${o.lot}, with room for ${o.room}`,
            );
            b.onclick = () => {
              this.ordering = null;
              this.people(s, true);
              this.onOrder("place.house", { house: r.house, lot: o.lot });
            };
            home.append(b);
          }
          one.append(home);
        }
      }
      list.append(one);
    }
    // (No one found: said, with the way back to all.)
    const none: HTMLElement[] = [];
    if (!s.rows.length) {
      const a = this.peopleAsk;
      none.push(
        el(
          "p",
          "place-more place-none",
          a.q
            ? `No one here is named "${a.q}"${a.only || this.occ !== null ? " among those shown" : ""}. Clear the name box to see everyone.`
            : "No one here is of those chosen.",
        ),
      );
    }
    // (The page's keys again under its rows, where there are more pages than one: the finger is at the foot by then.)
    const foot =
      s.all > s.most
        ? [
            this.pager(s.from, s.rows.length, s.all, s.most, "person", "people", (page) => {
              this.peopleAsk.page = page;
              this.drawn = "";
              this.onTab("people");
              this.sheetBody.scrollTop = 0;
            }),
          ]
        : [];
    // (One whose keys are open and no longer among the rows read: no keys are open.)
    if (!open) this.ordering = null;
    // (Under the chip, the pinned who are elsewhere or gone: greyed, with where they are.)
    const away: HTMLElement[] = [];
    if (this.occ === PINNED && this.away.length) {
      const box = el("div", "place-rows place-away");
      box.append(el("p", "place-more", "Pinned, and not here:"));
      for (const x of this.away) {
        const one = el("div", "place-person"),
          b = el("button", "place-row place-person-row place-away-row");
        one.dataset.ref = x.ref;
        b.append(
          el("span", "place-row-name", `📌 ${x.name}`),
          el("span", "place-row-what", x.words),
        );
        b.title = `${x.name}: ${x.words}`;
        b.onclick = () => this.onPage(x.ref);
        const off = captioned(el("button", "place-row-order place-row-unpin"), "📌✕", "Unpin");
        off.title = `Unpin ${x.name}`;
        off.setAttribute("aria-label", off.title);
        off.onclick = () => this.onUnpin(x.ref, null);
        one.append(b, off);
        box.append(one);
      }
      away.push(box);
    }
    this.fill([...tools, list, ...none, ...foot, ...away]);
    // (The keys just opened brought onto the sheet, where their row stood near its foot.)
    if (own && open) (open as HTMLElement).scrollIntoView({ block: "nearest" });
  }

  /**
   * Where a page of a sheet's rows is among all of them, said ("61–120 of 212"), with the keys to the page before and
   * the one after (U5), each in words; the one there is none of greyed.
   */
  private pager(
    from: number,
    shown: number,
    all: number,
    most: number,
    one: string,
    many: string,
    go: (page: number) => void,
  ): HTMLElement {
    const row = el("div", "place-pager"),
      page = Math.floor(from / most),
      words =
        all === 0
          ? `No ${many} found`
          : all <= most
            ? `${all} ${all === 1 ? one : many}`
            : `${from + 1}–${from + shown} of ${all}`,
      said = el("span", "place-page-words", words);
    said.setAttribute("aria-live", "polite");
    row.append(said);
    if (all > most) {
      const back = el("button", "place-order place-page-prev", "‹ Prev"),
        on = el("button", "place-order place-page-next", "Next ›");
      back.disabled = page <= 0;
      on.disabled = from + shown >= all;
      back.setAttribute("aria-label", `The ${most} before these`);
      on.setAttribute("aria-label", `The next ${most}`);
      back.onclick = () => go(page - 1);
      on.onclick = () => go(page + 1);
      row.append(back, on);
    }
    return row;
  }

  /**
   * Picking many (U5): how many are picked, the keys to pick all on this page and to let all go, and one order for all
   * of them, given as each one's own (the order a person's page gives, once for each), and what came of it in words.
   */
  private pickBar(s: PlacePeopleSheet): HTMLElement {
    const bar = el("div", "place-pick-bar"),
      top = el("div", "place-pick-top"),
      n = this.picked.size,
      count = el("strong", "place-pick-count", `${n} picked`),
      all = el("button", "place-order place-pick-all", "Pick all on this page"),
      none = el("button", "place-order place-pick-clear", "Clear");
    count.setAttribute("aria-live", "polite");
    all.disabled = !s.rows.length || s.rows.every((r) => this.picked.has(r.id));
    none.disabled = n === 0;
    all.onclick = () => {
      for (const r of s.rows) this.picked.set(r.id, r);
      this.pickSaid = "";
      this.people(s, true);
    };
    none.onclick = () => {
      this.picked.clear();
      this.pickSaid = "";
      this.people(s, true);
    };
    top.append(count, all, none);
    bar.append(top);
    if (n > 0) {
      const keys = el("div", "place-person-orders place-pick-orders");
      keys.append(el("span", "place-order-label", `One order for all ${n}:`));
      for (const o of MANY) {
        const b = el("button", "place-chip place-pick-order", o.words);
        b.dataset.order = o.key;
        b.disabled = this.giving;
        b.setAttribute("aria-label", `${o.words}: all ${n} picked`);
        b.onclick = () => void this.giveMany(o);
        keys.append(b);
      }
      // (Their hours, U10: a day painted here, then given to all of them, or theirs let go.)
      const hours = el(
        "button",
        `place-chip place-pick-order place-pick-hours${this.manyHours !== null ? " on" : ""}`,
        this.manyHours !== null ? "🕘 Hours ▴" : "🕘 Hours ▾",
      );
      hours.dataset.order = "hours";
      hours.disabled = this.giving;
      hours.setAttribute("aria-expanded", String(this.manyHours !== null));
      hours.setAttribute("aria-label", `Set the hours of all ${n} picked`);
      hours.onclick = () => {
        this.manyHours = this.manyHours === null ? NO_HOURS : null;
        this.people(s, true);
      };
      keys.append(hours);
      // (An allowed area to keep them to, U16: each of the town's, Indoors, or let go.)
      const area = el(
        "button",
        `place-chip place-pick-order place-pick-area${this.manyArea ? " on" : ""}`,
        this.manyArea ? "📍 Area ▴" : "📍 Area ▾",
      );
      area.dataset.order = "area";
      area.disabled = this.giving;
      area.setAttribute("aria-expanded", String(this.manyArea));
      area.setAttribute("aria-label", `Keep all ${n} picked to an allowed area`);
      area.onclick = () => {
        this.manyArea = !this.manyArea;
        this.people(s, true);
      };
      keys.append(area);
      bar.append(keys);
      if (this.manyArea) {
        const box = el("div", "place-pick-area-box");
        for (const a of [...s.areas, { k: -1, name: "Indoors" }]) {
          const b = el("button", "place-order place-pick-area-to", a.name);
          b.dataset.area = String(a.k);
          b.disabled = this.giving;
          b.setAttribute("aria-label", `Keep all ${n} picked to ${a.name}`);
          b.onclick = () => {
            this.manyArea = false;
            void this.giveMany({
              key: "area",
              words: a.name,
              done: (took) => (a.k < 0 ? `Kept ${took} indoors` : `Kept ${took} to ${a.name}`),
              skip: () => null,
              type: "place.keep",
              args: (r) => ({ person: r.id, area: a.k }),
            });
          };
          box.append(b);
        }
        const free = el("button", "place-order place-pick-area-free", "Let go");
        free.disabled = this.giving;
        free.setAttribute("aria-label", `Let all ${n} picked go from their area`);
        free.onclick = () => {
          this.manyArea = false;
          void this.giveMany({
            key: "unarea",
            words: "Let go",
            done: (took) => `Let ${took} go where they would`,
            skip: () => null,
            type: "place.keep",
            args: (r) => ({ person: r.id, area: null }),
          });
        };
        box.append(
          free,
          el(
            "p",
            "place-more",
            s.areas.length
              ? "Each is kept to it by name, before any group they are of. 📍 Allowed areas, among 🏘️ Town's pages, names more."
              : "The town has no area named yet: 📍 Allowed areas, among 🏘️ Town's pages, names one. Indoors is their own home.",
          ),
        );
        bar.append(box);
      }
      if (this.manyHours !== null) {
        const box = el("div", "place-pick-hours-box"),
          give = el("button", "place-order place-pick-hours-give", `Give these hours to all ${n}`),
          clear = el("button", "place-order place-pick-hours-clear", `Clear the hours of all ${n}`);
        give.disabled = this.giving || this.manyHours === NO_HOURS;
        clear.disabled = this.giving;
        give.onclick = () => {
          const h = this.manyHours;
          if (!h || h === NO_HOURS) return;
          this.manyHours = null;
          void this.giveMany(hoursOrder(h));
        };
        clear.onclick = () => {
          this.manyHours = null;
          void this.giveMany(hoursOrder(null));
        };
        box.append(
          el(
            "p",
            "place-more",
            "Paint a day: choose Work, Free, Sleep or As they would, then tap an hour or drag across many. Kept in the town only.",
          ),
          hoursStrip({
            hours: this.manyHours,
            who: `All ${n} picked`,
            hold: () => (this.held = performance.now() + 800),
            onSet: (h) => {
              this.manyHours = h;
              give.disabled = this.giving || h === NO_HOURS;
            },
          }),
          give,
          clear,
        );
        bar.append(box);
      }
    } else
      bar.append(
        el("p", "place-more", "Tap rows to pick them; then choose one order for all of them."),
      );
    if (this.pickSaid) {
      const said = el("p", "place-pick-said", this.pickSaid);
      said.setAttribute("role", "status");
      bar.append(said);
    }
    return bar;
  }

  /**
   * One order given to all those picked (U5): to each who can take it, as their own order, one after another; and what
   * came of it said ("Drafted 7 of 8. One is a child."), from what the sheet tells of each. No rule of its own: a draft,
   * a trade or a pin is the one a person's page gives.
   */
  private async giveMany(o: ManyOrder): Promise<void> {
    const all = [...this.picked.values()];
    if (!all.length || this.giving) return;
    this.giving = true;
    this.pickSaid = `Giving the order to ${all.length}…`;
    if (this.peopleNow) this.people(this.peopleNow, true);
    const skipped = new Map<string, number>(),
      later = new Map<string, number>(),
      sent: PlacePersonRow[] = [];
    for (const r of all) {
      const why = o.skip(r);
      if (why) skipped.set(why, (skipped.get(why) ?? 0) + 1);
      else {
        sent.push(r);
        const wait = o.later?.(r);
        if (wait) later.set(wait, (later.get(wait) ?? 0) + 1);
      }
    }
    let told: readonly (string | null)[] = [];
    try {
      told = sent.length
        ? o.pin !== undefined
          ? await this.onPins(
              sent.map((r) => ({ id: r.id, ref: r.ref, name: r.name })),
              o.pin,
            )
          : await this.onOrders(o.type!, sent.map(o.args!))
        : [];
    } catch (error) {
      told = sent.map(() => (error as Error).message);
    }
    const failed = new Map<string, number>();
    told.forEach((x) => x && failed.set(x, (failed.get(x) ?? 0) + 1));
    // (Each who took it known to have it, though the sheet's page shows them no more: one picked kept the row they were
    // picked with, and one the draft moved to another page was passed over as not drafted when all were stood down, U6.)
    const kept: Partial<PlacePersonRow> | null =
      o.key === "draft"
        ? { drafted: true }
        : o.key === "undraft"
          ? { drafted: false }
          : o.pin !== undefined
            ? { pinned: o.pin }
            : null;
    if (kept)
      sent.forEach((r, i) => {
        if (!told[i] && this.picked.has(r.id)) this.picked.set(r.id, { ...r, ...kept });
      });
    const took = sent.length - [...failed.values()].reduce((a, b) => a + b, 0),
      waiting = [...later.values()].reduce((a, b) => a + b, 0),
      now = o.now && waiting > 0 && took > waiting ? `; ${took - waiting} ${o.now}` : "",
      lines = [`${o.done(`${took} of ${all.length}`)}${now}.`],
      said = (why: string, k: number): string =>
        `${cap(numberWords(k))} ${REASONS[why]?.[k === 1 ? 0 : 1] ?? why}.`;
    for (const [why, k] of skipped) lines.push(said(why, k));
    for (const [why, k] of later) lines.push(said(why, k));
    for (const [why, k] of failed)
      lines.push(`${cap(numberWords(k))} ${k === 1 ? "was" : "were"} not given it: ${why}.`);
    this.pickSaid = lines.join(" ");
    this.giving = false;
    if (took > 0) this.lesson("pick");
    if (took > 0 && (o.type === "place.hours" || o.type === "place.own")) this.lesson("hours");
    if (took > 0 && o.type === "place.keep") this.lesson("areas");
    this.drawn = "";
    if (this.peopleNow) this.people(this.peopleNow, true);
    this.onTab("people");
  }

  /**
   * Who works at what, and in what order: its grown at the trades an order can move, a row each, a kind of work a column.
   * A key says 1, 2 or 3 (first, second, third) or – (never); a tap takes it on to the next. The names stay at the left
   * and the kinds at the top while the rest scrolls under a finger.
   */
  private grid(s: PlaceWorkSheet): HTMLElement[] {
    const head = el("div", "place-line"),
      open = el(
        "button",
        "place-order place-grid-open",
        this.gridOpen ? "Hide priorities" : "Priorities by name",
      );
    open.setAttribute("aria-expanded", String(this.gridOpen));
    open.onclick = () => {
      this.gridOpen = !this.gridOpen;
      this.drawn = "";
      this.work(s);
    };
    head.append(
      el(
        "span",
        "place-line-words",
        "Who works at what, and what each turns to when their own work has nothing for them.",
      ),
      open,
    );
    if (!this.gridOpen) return [el("h3", "place-sub", "Priorities"), head];
    const chips = el("div", "place-chips");
    for (const [occ, words] of GRID_CHIPS) {
      const b = el("button", "place-chip", words);
      b.classList.toggle("on", this.gridOcc === occ);
      b.onclick = () => {
        this.gridOcc = occ;
        this.gridPage = 0;
        this.drawn = "";
        this.onTab("work");
      };
      chips.append(b);
    }
    // (A page of it at a time, U5: where it is among all of them, and the keys to the page before and the one after.)
    const pager = this.pager(
      s.grid.from,
      s.grid.rows.length,
      s.grid.all,
      s.grid.most,
      "person",
      "people",
      (page) => {
        this.gridPage = page;
        this.drawn = "";
        this.onTab("work");
      },
    );
    pager.classList.add("place-grid-pager");
    const box = el("div", "place-grid"),
      table = el("div", "place-grid-rows"),
      top = el("div", "place-grid-row place-grid-head");
    top.append(el("span", "place-grid-name", "Name · trade's skill"));
    // (The town's own kinds of work marked ⌂ over their columns, U10: kept in the town only.)
    s.grid.skills.forEach((kind, k) => {
      const own = s.grid.own[k - s.grid.kinds.length];
      // (Called by their own name: U18's training is by the skill of the herds, teaching by that of leading.)
      top.append(
        el("span", `place-grid-kind${own ? " place-grid-town" : ""}`, own ? `${own.name} ⌂` : kind),
      );
    });
    // (Over the keys that let one be.)
    top.append(el("span", "place-grid-kind"));
    table.append(top);
    for (const r of s.grid.rows) {
      const row = el("div", "place-grid-row"),
        name = el("button", "place-grid-name");
      name.append(
        el("span", "place-grid-who", r.name),
        el(
          "span",
          "place-grid-skill",
          `${r.hours ? "🕘 " : ""}${r.skill}${r.turned ? ` · now at ${GRID_TURNED[r.turned] ?? "other work"}` : ""}`,
        ),
      );
      name.onclick = () => this.onOpen(r.ref);
      // (Their full name and skill where the cell cuts them: U2.)
      name.title = `${r.name}: ${r.skill}. Open their page`;
      name.setAttribute("aria-label", name.title);
      row.append(name);
      // (Each kind's skill under its key: the level its hours make, 0 new to it … 4 a master, ★ where their household taught
      // them it, ! where a wound takes from what it is done with.)
      const skillOf = (k: number, key: HTMLElement): string => {
        const c = r.skills[k];
        if (!c) return "";
        const words = `${c.words}, ${c.hours.toLocaleString("en-US")} h${c.passion ? ", taught it at home" : ""}${c.fit < 0.99 ? `, ${Math.round(c.fit * 100)}% fit for it` : ""}`;
        key.append(
          el(
            "span",
            `place-grid-lv${c.level >= 3 ? " high" : ""}${c.fit < 0.99 ? " unfit" : ""}`,
            `${c.level}${c.passion ? "★" : ""}${c.fit < 0.99 ? "!" : ""}`,
          ),
        );
        return words;
      };
      r.kinds.forEach((x, k) => {
        const key = el("button", "place-grid-key"),
          // (A tap takes it on: never, first, second, third, never. One's last trade is not set to never.)
          trades = r.kinds.slice(0, 4),
          only = k < 4 && trades.filter((y) => y > 0).length === 1 && x > 0,
          next = x === 0 ? 3 : x === 1 ? (only ? 3 : 0) : x - 1,
          skill =
            (key.append(el("span", "place-grid-num", x > 0 ? String(4 - x) : "–")),
            skillOf(k, key)),
          words = `${r.name}, ${s.grid.kinds[k]}: ${x > 0 ? ["", "third", "second", "first"][x] : "never"}; ${skill}. Tap for ${next > 0 ? ["", "third", "second", "first"][next] : "never"}`;
        key.classList.toggle("on", x > 0);
        key.classList.toggle("first", x === 3);
        key.classList.toggle("own", !r.set);
        key.title = words;
        key.setAttribute("aria-label", words);
        key.onclick = () => {
          const kinds = [...r.kinds];
          kinds[k] = next;
          this.onOrder("place.prio", { person: r.id, kinds });
        };
        row.append(key);
      });
      // (The town's own kinds of work, U10: a tap takes it on, as they would, first, second, third, never, as they would;
      // kept in the town only. Then the kinds that take none: their skill alone.)
      for (let k = r.kinds.length; k < s.grid.skills.length; k++) {
        const own = s.grid.own[k - r.kinds.length];
        if (!own) {
          const cell = el("span", "place-grid-key place-grid-only");
          cell.title = `${r.name}, ${s.grid.skills[k]}: ${skillOf(k, cell)}`;
          row.append(cell);
          continue;
        }
        const x = r.own[k - r.kinds.length] ?? null,
          next = x === null ? 3 : x === 0 ? null : x - 1,
          said = (v: number | null) =>
            v === null ? "as they would" : (["never", "third", "second", "first"][v] ?? ""),
          key = el("button", "place-grid-key place-grid-town"),
          healer = own.key === "healing" && r.healer,
          // (U18. Its teacher now; and training, for its keepers only.)
          teacher = own.key === "teaching" && r.teacher,
          barred =
            own.not ??
            (own.trades && !own.trades.includes(r.occ) ? "Only keepers of its herds train" : null);
        key.append(el("span", "place-grid-num", x === null ? "·" : x > 0 ? String(4 - x) : "–"));
        const skill = skillOf(k, key),
          words = `${r.name}, ${own.name} (the town's own): ${said(x)}${healer ? ", the town's healer now" : ""}${teacher ? ", the town's teacher now" : ""}; ${skill}. ${barred ?? `Tap for ${said(next)}`}`;
        key.classList.toggle("on", x !== null && x > 0);
        key.classList.toggle("first", x === 3);
        key.classList.toggle("own", x === null);
        key.classList.toggle("healer", healer || teacher);
        key.dataset.own = own.key;
        key.disabled = barred !== null;
        key.title = words;
        key.setAttribute("aria-label", words);
        key.onclick = () => this.onOrder("place.own", { person: r.id, kind: own.key, to: next });
        row.append(key);
      }
      if (r.set) {
        const free = el("button", "place-grid-key place-grid-free", "↺"),
          words = `Let ${r.name} work as they would of themselves`;
        free.title = words;
        free.setAttribute("aria-label", words);
        free.onclick = () => this.onOrder("place.prio", { person: r.id, kinds: null });
        row.append(free);
      } else row.append(el("span", "place-grid-free"));
      table.append(row);
    }
    box.append(table);
    // (Its columns past the right edge told: a line says so and which way, the edge fading while more lie beyond. U2.)
    const wrap = el("div", "place-grid-wrap"),
      hint = el("p", "place-grid-hint"),
      edge = (): void => {
        const fits = box.scrollWidth <= box.clientWidth + 1,
          end = box.scrollLeft + box.clientWidth >= box.scrollWidth - 2;
        wrap.classList.toggle("fits", fits);
        wrap.classList.toggle("at-end", end);
        hint.hidden = fits;
        const words = end
          ? "← Swipe back for the first columns"
          : "More columns to the right: swipe →";
        if (hint.textContent !== words) hint.textContent = words;
      };
    wrap.append(box);
    box.addEventListener("scroll", edge, { passive: true });
    hint.hidden = true;
    // (Read once it is laid out: a few frames' tries while the sheet takes it in.)
    let tries = 0;
    const laid = (): void => {
      if (box.isConnected && box.clientWidth > 0) edge();
      else if (++tries < 10) requestAnimationFrame(laid);
    };
    requestAnimationFrame(laid);
    // (What its two numbers are, in two lines over it, U4: told only under it, past the fold on a phone.)
    const key = el("div", "place-grid-legend");
    key.append(
      el("p", "", "Big number: priority. 1 first, 3 last, – never. Tap a key to change it."),
      el(
        "p",
        "",
        "Small number: skill, 0 new to it … 4 a master. ★ taught at home; ! slowed by a wound.",
      ),
      el(
        "p",
        "place-grid-legend-town",
        "⌂ Healing and Cooking: the town's own work, in the town only. · as they would; 🩺 the healer now; 🕘 hours set.",
      ),
    );
    return [
      el("h3", "place-sub", "Priorities"),
      head,
      chips,
      this.gridFind,
      pager,
      key,
      hint,
      wrap,
      el(
        "p",
        "place-more",
        `The trade set highest is the one they keep, and its land is told when it changes; a lower one is what they turn to, at the skill their hours at it make, when their own has nothing for them. Building is who a site's crew is made up of first; fire watch, who of those near a fire go to it (– never) and who keep a watch where one is ordered. Skill comes of the hours they have given it. Healing and cooking (⌂) are the town's own, kept in it only: Healing says who is its healer, the one set highest, then the one with most hours at it, whenever it chooses one (never: never its healer); Cooking says who cooks at their household's hearth from the next day's turn (never: only where no one else of it can). Hunting takes no key: no one of the town hunts, its land's foragers do, outside it. Faint keys are as they are of themselves.`,
      ),
    ];
  }

  /**
   * Its stocks as a table: each good, how much it holds and of what unit, how many days that lasts at today's use, what
   * came in and went out today, its last thirty days in a line, and whether its market may buy it. Where it lies under
   * its name. Food held back from its households by the granary, a month at a time.
   */
  stocks(s: PlaceStocksSheet): void {
    if (this.tab !== "stocks" || this.helpOn || this.same(s)) return;
    const hold = el("div", "place-line place-hold"),
      less = el("button", "place-step", "−"),
      more = el("button", "place-step", "+");
    less.setAttribute("aria-label", "Hold back a month less");
    more.setAttribute("aria-label", "Hold back a month more");
    less.disabled = s.hold <= 0;
    more.disabled = s.hold >= 24;
    less.onclick = () => this.onOrder("place.hold", { months: Math.max(0, s.hold - 1) });
    more.onclick = () => this.onOrder("place.hold", { months: Math.min(24, s.hold + 1) });
    hold.append(
      el(
        "span",
        "place-line-words",
        `Food for ${Math.round(s.foodDays)} days in all. The granary holds back from households:`,
      ),
      less,
      el("span", "place-hold-n", `${s.hold} ${s.hold === 1 ? "month" : "months"}`),
      more,
    );
    const table = el("div", "place-table place-stock-table"),
      head = el("div", "place-tr place-th");
    // (How long each lasts first, U4: the column that matters, in days spelt out; what it holds after it, its unit
    // spelt out under it: "mo" and "u" said nothing.)
    for (const [words, say] of [
      ["Good", ""],
      ["Lasts", "How many days it lasts at today's use"],
      [
        "Held",
        "How much it holds: food in months' food (one person's food for a month), the rest in units",
      ],
      ["Today", "Made and brought in today, and used"],
      ["30 days", "What it held at each day's turn while you looked"],
      ["Market may buy", "Whether its market may buy it from the town"],
    ] as const) {
      const c = el("span", "", words);
      if (say) c.title = say;
      head.append(c);
    }
    table.append(head);
    for (const r of s.rows) {
      // (The good's name leads to where most of it lies, where that is a building of the town.)
      const lies = r.where.find((w) => w.ref)?.ref ?? null,
        row = el("div", "place-tr"),
        good = el(lies ? "button" : "span", "place-td-good"),
        sell = el("button", "place-switch", r.forbidden ? "No ○" : "Yes ●");
      sell.classList.toggle("on", !r.forbidden);
      sell.title = r.forbidden
        ? "Held from the market: it will not buy this from the town. Tap to let it."
        : "The market may buy this from the town. Tap to hold it back.";
      sell.setAttribute("aria-label", `${r.name}: ${sell.title}`);
      sell.onclick = () => this.onOrder("place.forbid", { good: r.good, on: !r.forbidden });
      if (lies) good.onclick = () => this.onOpen(lies);
      good.append(
        el("span", "place-row-name", `${r.name.charAt(0).toUpperCase()}${r.name.slice(1)}`),
        el(
          "span",
          "place-td-where",
          [
            r.stuff,
            ...r.where.slice(0, 3).map((w) => `${w.name} ${amount(w.n)}`),
            r.came > 0 ? `${amount(r.came)} in from its land today` : null,
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      );
      const held = el("span", "place-num place-held");
      held.append(
        el("span", "", amount(r.held)),
        el("span", "place-unit", r.food ? "months' food" : "units"),
      );
      held.title = `${amount(r.held)} ${r.unit}`;
      const lasts = el(
        "span",
        `place-num place-lasts${r.days !== null && r.days < 30 ? " short" : ""}`,
      );
      if (r.days === null) {
        lasts.append(el("span", "", "—"), el("span", "place-unit", "none used"));
        lasts.title = "None of it used today";
      } else {
        const d = r.days >= 999 ? "999+" : `${Math.round(r.days)}`;
        lasts.append(
          el("span", "", d),
          el("span", "place-unit", Math.round(r.days) === 1 ? "day" : "days"),
        );
        lasts.title = `Lasts ${d} ${Math.round(r.days) === 1 ? "day" : "days"} at today's use`;
      }
      const into = r.made + r.came,
        today = el("span", "place-num place-today");
      // (What rounds to nothing, said as such: not "0.00", which reads as none at all.)
      const small = (x: number) => (x > 0 && x < 0.005 ? "<0.01" : amount(x));
      today.append(
        el("span", into > 0 ? "up" : "", `+${small(into)}`),
        el("span", r.used > 0 ? "down" : "", `−${small(r.used)}`),
      );
      row.append(good, lasts, held, today, spark(r.trend), sell);
      table.append(row);
    }
    this.sheetBody.replaceChildren(
      hold,
      table,
      ...(s.remedies ? [this.healerLine(s.remedies, true)] : []),
      el(
        "p",
        "place-more",
        "Lasts: days at today's use; red is under a month. Held: food in months' food (what one person eats in a month), everything else in units. Market may buy, No: the market will not buy it from the town; its own people still use it.",
      ),
    );
  }

  /** Its healer in a line (N9): who, what they are at, their remedies and the hurt; a tap opens them. */
  private healerLine(h: PlaceHealerRow, stocks: boolean): HTMLElement {
    const row = el("button", "place-row place-healer");
    row.onclick = () => this.onOpen(h.ref);
    row.append(
      el(
        "span",
        "place-row-name",
        stocks
          ? `Remedies: ${h.doses} of the ${h.wanted} doses its healer keeps`
          : `Healer: ${h.name}`,
      ),
      el(
        "span",
        `place-row-what${h.doses === 0 && h.festering > 0 ? " bad" : ""}`,
        stocks
          ? `Gathered about its fields by ${h.name}; a dose a day for each wound that festers (${h.festering} now)`
          : `${h.doing.charAt(0).toUpperCase()}${h.doing.slice(1)} · ${h.abed} hurt abed, ${h.festering} festering · ${h.doses} of ${h.wanted} doses`,
      ),
    );
    return row;
  }

  /** Its hands by trade and the share of them wanted at each, its priorities by name, its sites and its buildings' work. */
  work(s: PlaceWorkSheet): void {
    if (
      this.tab !== "work" ||
      this.helpOn ||
      this.same([s, this.setting, this.gridOpen, this.gridOcc])
    )
      return;
    const all = s.hands.reduce((a, b) => a + b, 0),
      now = s.hands.map((n) => (all > 0 ? Math.round((1000 * n) / all) : 0)),
      shares = this.setting ?? (s.shares ? [...s.shares] : now),
      sum = shares.reduce((a, b) => a + b, 0),
      facts = el("div", "place-facts"),
      fact = (n: number, words: string, bad = false) => {
        const f = el("span", `place-fact${bad && n > 0 ? " bad" : ""}`);
        f.append(el("strong", "", String(n)), el("span", "", ` ${words}`));
        facts.append(f);
      };
    fact(all, "hands at trades");
    fact(s.leaders, "lead");
    fact(s.dependents, "keep no trade");
    fact(s.waiting, "waiting for stuff", true);
    fact(s.inWant, "in want", true);
    fact(s.abed, "abed", true);
    fact(s.unheeding, "too unhappy to obey", true);
    const body: HTMLElement[] = [facts];
    if (s.healer) body.push(this.healerLine(s.healer, false));
    const table = el("div", "place-table place-share-table"),
      head = el("div", "place-tr place-th");
    for (const words of ["Trade", "Now", "Your aim", ""]) head.append(el("span", "", words));
    table.append(head);
    PLACE_TRADES.forEach((words, k) => {
      const row = el("div", "place-tr"),
        less = el("button", "place-step", "−"),
        more = el("button", "place-step", "+"),
        step = (by: number) => {
          const next = [...shares];
          next[k] = Math.max(0, Math.min(1000, next[k]! + by));
          this.setting = next;
          this.drawn = "";
          this.work(s);
        },
        keys = el("span", "place-td-keys");
      less.setAttribute("aria-label", `A smaller share of hands to ${words.toLowerCase()}`);
      more.setAttribute("aria-label", `A larger share of hands to ${words.toLowerCase()}`);
      less.onclick = () => step(-50);
      more.onclick = () => step(50);
      keys.append(less, more);
      const share = sum > 0 ? Math.round((shares[k]! * 100) / sum) : 0;
      row.append(
        el("span", "place-row-name", words),
        el("span", "place-num", String(s.hands[k] ?? 0)),
        el("span", `place-num${this.setting ? " setting" : ""}`, `${share}%`),
        keys,
      );
      table.append(row);
    });
    body.push(table);
    // (A town no farmer lives in: its fields are its land's, worked from outside it.)
    if ((s.hands[0] ?? 0) === 0)
      body.push(
        el(
          "p",
          "place-more",
          "No farmer lives in the town: the fields about it are worked from its land's farms outside, and what they reap comes in on the Stocks sheet as brought in from its land. Shares moved to the fields put the town's own hands there.",
        ),
      );
    const keys = el("div", "place-line"),
      order = el("button", "place-order", "Apply"),
      free = el("button", "place-order", "Reset to the land's split");
    order.title = "Move hands between trades to the shares wanted: its land is told";
    free.title = "Let its hands be as its land would have them, with no order";
    order.disabled = !this.setting || sum <= 0;
    order.onclick = () => {
      // (The shares as thousandths, the largest taking what rounding leaves.)
      const out = shares.map((x) => Math.floor((1000 * x) / sum));
      out[out.indexOf(Math.max(...out))]! += 1000 - out.reduce((a, b) => a + b, 0);
      this.setting = null;
      this.onOrder("place.work", { shares: out });
    };
    free.disabled = !s.shares && !this.setting;
    free.onclick = () => {
      this.setting = null;
      this.onOrder("place.work", { shares: null });
    };
    keys.append(order, free);
    body.push(
      keys,
      el(
        "p",
        "place-more",
        this.setting
          ? "Not yet applied: Apply moves real hands from one trade to another, and its land is told."
          : s.shares
            ? `Applied. ${s.unsettled ? `${s.unsettled} changes are told to its land at the month's turn, or on leaving.` : "Its land has been told."} Those moved make what their new trade makes, by its land's own reckoning.`
            : "No order given: its hands are as its land has them.",
      ),
    );
    body.push(...this.grid(s));
    if (s.bills.length)
      body.push(
        el("h3", "place-sub", "Bills: how much of what it makes the town keeps"),
        billsEl(s.bills, this.onOrder, this.onOpen, true),
        el(
          "p",
          "place-more",
          "A maker whose good the town holds as much of as its bill asks turns to the first good billed that it holds less of, as one new to it; with none, they wait at home, or go to what their priorities name next.",
        ),
      );
    if (s.sites.length) {
      body.push(el("h3", "place-sub", "Going up"));
      const tonnes = (x: number) => (x >= 10 ? `${Math.round(x)}` : x.toFixed(1)),
        left = (m: number) =>
          m < 1.5
            ? "about a month more"
            : m < 18
              ? `about ${Math.round(m)} months more`
              : `about ${Math.round(m / 12)} years more`;
      for (const x of s.sites) {
        const name = el("button", "place-row place-site"),
          row = el("div", "place-line place-site-keys"),
          give = (hands: number | null) => this.onOrder("place.site", { ask: x.ask, hands }),
          bar = el("span", "place-site-bar"),
          fill = el("span", "place-site-fill");
        fill.style.width = `${Math.round(x.share * 100)}%`;
        bar.append(fill);
        name.append(
          el(
            "span",
            "place-row-name",
            `${x.name.charAt(0).toUpperCase()}${x.name.slice(1)}: ${Math.round(x.share * 100)}% · ${x.stage}`,
          ),
          el(
            "span",
            "place-row-what",
            x.raised
              ? "All it wants is done: it stands once its land is told."
              : x.stopped
                ? "Stopped, as its land's month stops it."
                : x.inHand
                  ? `${x.hands} hands by your order, ${x.busy} at it now · ${tonnes(x.lying)} t of ${x.stuff} on the site, ${tonnes(x.wants)} t still wanted · ${left(x.months)}`
                  : `By the town's month, ${x.hands} hands · ${tonnes(x.wants)} t of ${x.stuff} still wanted · ${left(x.months)}`,
          ),
          bar,
        );
        name.onclick = () => this.onOpen(x.ref);
        if (x.inHand) {
          const less = el("button", "place-step", "−"),
            more = el("button", "place-step", "+"),
            back = el("button", "place-order", "Give back");
          less.setAttribute("aria-label", `A hand fewer to the ${x.name}`);
          more.setAttribute("aria-label", `A hand more to the ${x.name}`);
          back.setAttribute(
            "aria-label",
            `Give the ${x.name} back to the town's month: its crew go back to their own work`,
          );
          less.disabled = x.hands <= 1;
          more.disabled = x.hands >= x.most;
          less.onclick = () => give(Math.max(1, x.hands - 1));
          more.onclick = () => give(Math.min(x.most, x.hands + 1));
          back.onclick = () => give(null);
          row.append(
            el("span", "place-line-words", `Hands: ${x.hands} of ${x.most} at most (${x.spares})`),
            less,
            more,
            back,
          );
        } else {
          const take = el("button", "place-order", "Take in hand");
          take.setAttribute(
            "aria-label",
            `Take the ${x.name} in hand: a crew of the town's own people carries to it and builds it`,
          );
          take.onclick = () => give(Math.min(x.most, Math.max(1, x.hands)));
          row.append(
            el("span", "place-line-words", "Left to the town's month, as in the world."),
            take,
          );
        }
        body.push(name, row);
      }
    }
    if (s.buildings.length) {
      body.push(el("h3", "place-sub", "Its buildings' work"));
      for (const b of s.buildings) {
        const row = el("div", "place-line"),
          name = el("button", "place-link", `${b.name}: ${b.working} work there`),
          key = el("button", "place-switch", b.shut ? "Stopped ○" : "Working ●");
        name.onclick = () => this.onOpen(b.ref);
        key.classList.toggle("on", !b.shut);
        key.setAttribute(
          "aria-label",
          `${b.name}: its work is ${b.shut ? "stopped. Tap to let it go on" : "going. Tap to stop it"}`,
        );
        key.onclick = () => this.onOrder("place.shut", { lot: b.lot, on: !b.shut });
        row.append(name, key);
        body.push(row);
      }
    }
    this.fill(body);
  }

  /** Which of the Dangers sheet's orders have their words open (ⓘ). */
  private told = new Set<string>();
  /** What threatens the town, whom it has touched, and the orders against it: each a switch with what it gains and takes. */
  dangers(s: PlaceDangersSheet): void {
    if (this.tab !== "dangers" || this.helpOn || this.same([s, [...this.told]])) return;
    const body: HTMLElement[] = [];
    if (!s.now.length) body.push(el("p", "place-more", "Nothing threatens the town now."));
    for (const x of s.now) {
      const words = `${x.icon} ${x.words}`;
      if (x.ref) {
        const b = el("button", "place-row place-danger", words),
          ref = x.ref;
        b.onclick = () => this.onOpen(ref);
        body.push(b);
      } else body.push(el("p", "place-line-words place-danger", words));
    }
    body.push(el("h3", "place-sub", "Your orders against them"));
    for (const r of s.responses) {
      const row = el("div", "place-line place-response-row"),
        key = el("button", "place-switch", r.on ? "On ●" : "Off ○"),
        info = captioned(el("button", "place-info"), "ⓘ", "In words"),
        chips = el("span", "place-response-chips");
      key.classList.toggle("on", r.on);
      key.setAttribute(
        "aria-label",
        `${r.name}: ${r.on ? "kept. Tap to let it go" : "not kept. Tap to order it"}`,
      );
      key.onclick = () => this.onOrder("place.respond", { what: r.what, on: !r.on });
      info.setAttribute("aria-label", `${r.name}: what it does, in words`);
      info.classList.toggle("on", this.told.has(r.what));
      info.onclick = () => {
        if (this.told.has(r.what)) this.told.delete(r.what);
        else this.told.add(r.what);
        this.dangers(s);
      };
      chips.append(el("span", "place-gain", r.gain), el("span", "place-price", r.price));
      const name = el("span", "place-line-words");
      name.append(el("span", "place-row-name", r.name), chips);
      row.append(name, info, key);
      body.push(row);
      if (this.told.has(r.what))
        body.push(el("p", "place-more place-response", `${r.does} ${r.who} ${r.cost}`));
    }
    if (s.homeless.households > 0 || s.shelter.lot !== null) {
      body.push(el("h3", "place-sub", "Without a home"));
      const h = s.homeless,
        open = s.shelter.options.find((o) => o.lot === s.shelter.lot);
      body.push(
        el(
          "p",
          "place-line-words",
          h.households > 0
            ? `${h.households} ${h.households === 1 ? "household" : "households"} (${h.people} people) lost ${h.households === 1 ? "its home" : "their homes"} these two months. ${h.sheltered} of them shelter in a building; ${h.roofless > 0 ? `${h.roofless} have no roof and live in the square${h.cold >= 0.5 ? ", in bitter cold" : h.cold > 0 ? ", in the cold" : ", in mild air"}; ` : ""}the rest are taken in by others, where a home has room.`
            : "No household is without a home now.",
        ),
        el(
          "p",
          "place-more",
          open
            ? `The ${open.name} is opened to those who lose their homes. They go to a home again once one has room.`
            : "No building is opened to them. Open one:",
        ),
      );
      const chips = el("div", "place-chips");
      for (const o of s.shelter.options.slice(0, 8)) {
        const b = el("button", "place-chip", o.name);
        b.classList.toggle("on", o.lot === s.shelter.lot);
        b.setAttribute("aria-label", `Open the ${o.name} to those without a home`);
        b.onclick = () => this.onOrder("place.shelter", { lot: o.lot });
        chips.append(b);
      }
      if (s.shelter.lot !== null) {
        const none = el("button", "place-chip", "None");
        none.onclick = () => this.onOrder("place.shelter", { lot: null });
        chips.append(none);
      }
      body.push(chips);
    }
    if (s.hurt.length) {
      body.push(el("h3", "place-sub", "Lying hurt"));
      const list = el("div", "place-rows");
      for (const x of s.hurt) {
        const row = el("button", "place-row place-log-row");
        row.append(el("span", "place-row-name", x.name), el("span", "place-log-words", x.words));
        row.onclick = () => this.onOpen(x.ref);
        list.append(row);
      }
      body.push(list, el("p", "place-more", s.care));
    }
    body.push(
      el(
        "p",
        "place-more",
        "An order adds no rule: the town leans on an answer its world's peoples come to by loss, and the world's own reckoning of a fire, a sickness, a lean year or a battle reads it. With none, what comes is exactly what would have come.",
      ),
    );
    this.sheetBody.replaceChildren(...body);
  }

  /** Its log, day by day: what befell many at one hour of one kind is one line, each of them named and a tap away. */
  log(s: PlaceLogSheet): void {
    if (this.tab !== "log" || this.helpOn || this.same(s)) return;
    const body: HTMLElement[] = [];
    if (s.unsettled > 0)
      body.push(
        el(
          "p",
          "place-more place-bookkeeping",
          `${s.unsettled} of its doings by its orders ${s.unsettled === 1 ? "is" : "are"} told to its land at the month's turn, or on leaving.`,
        ),
      );
    if (!s.rows.length) {
      body.push(
        el(
          "p",
          "place-more",
          "Nothing yet. What befalls its people is told here as it happens: births, deaths, comings and goings, sickness and hurt, and what your orders did.",
        ),
      );
      return void this.sheetBody.replaceChildren(...body);
    }
    let list: HTMLElement | null = null,
      day = "";
    const rows = s.rows;
    for (let k = 0; k < rows.length;) {
      const r = rows[k]!;
      if (r.day !== day || !list) {
        day = r.day;
        list = el("div", "place-rows");
        body.push(el("h3", "place-sub", day), list);
      }
      if (!r.ref) {
        // (A count of the many of a kind: no page of its own.)
        list.append(el("p", "place-more place-log-more", r.words));
        k++;
        continue;
      }
      // (Those of one kind at one hour of one day: one line.)
      const hour = Math.floor((((r.t % 86_400) + 86_400) % 86_400) / 3600);
      let j = k + 1;
      while (
        j < rows.length &&
        rows[j]!.ref &&
        rows[j]!.day === r.day &&
        rows[j]!.what === r.what &&
        Math.floor((((rows[j]!.t % 86_400) + 86_400) % 86_400) / 3600) === hour
      )
        j++;
      const group = rows.slice(k, j),
        entry = el("div", "place-log-entry"),
        top = el("div", "place-log-top");
      top.append(
        el("span", "place-log-hour", `${String(hour).padStart(2, "0")}:00`),
        el(
          "span",
          "place-log-icon",
          r.what >= PLACE_LOG_WILD ? "🐾" : (HAP_ICONS[r.what] ?? "•"),
        ),
        el("span", "place-log-words", group.length > 1 ? `${group.length} ${r.many}` : ""),
      );
      entry.append(top);
      const names = el("div", "place-log-names");
      for (const x of group) {
        const b = el("button", "place-link", x.name),
          ref = x.ref!,
          // (A name and its Go to keys one unit, never wrapped apart: U2.)
          who = el("span", "place-log-who");
        b.dataset.ref = ref;
        b.onclick = () => this.onOpen(ref);
        who.append(b);
        names.append(who);
        // (Go to whom it was of, whom it was with, and where it happened, R7.)
        for (const g of x.go) {
          // (A sign alone given its word under it, U3: "Go to".)
          const alone = g.lot !== null || g.words === `Go to ${x.name}`,
            k = el(
              "button",
              "place-log-go",
              alone ? undefined : `🎯 ${g.words.replace(/^Go to /, "")}`,
            );
          if (alone) captioned(k, g.lot !== null ? "📍" : "🎯", "Go to");
          k.title = g.words;
          k.setAttribute("aria-label", g.words);
          k.onclick = () => this.onGo(g);
          who.append(k);
        }
        if (group.length === 1) names.append(el("span", "place-log-told", ` ${x.told}`));
      }
      entry.append(names);
      list.append(entry);
      k = j;
    }
    this.sheetBody.replaceChildren(...body);
  }

  /** What it could raise now and what it would take; what it cannot, each with why; what is going up already. */
  build(o: TownOffers | null): void {
    if (this.tab !== "build" || this.helpOn || this.same(o)) return;
    if (!o)
      return void this.sheetBody.replaceChildren(
        el("p", "place-more", "Nothing can be raised here."),
      );
    const body: HTMLElement[] = [];
    if (o.shut) body.push(el("p", "place-line-words place-danger", o.shut));
    if (o.asked.length) {
      body.push(el("h3", "place-sub", "Asked already"));
      for (const a of o.asked) {
        const b = el("button", "place-row place-log-row");
        b.append(el("span", "place-log-words", a.words));
        b.onclick = () => this.onOpen(a.ref);
        body.push(b);
      }
    }
    // (U12. A home by your hand, on a lot you pick: every open lot lit on the town. The town's own, not asked of its world.)
    {
      const row = el("div", "place-line place-build-row place-build-home"),
        pick = el("button", "place-order place-pick-lot place-pick-home", "🏠 Pick a lot"),
        words = el("span", "place-line-words");
      pick.setAttribute(
        "aria-label",
        "Pick a lot for a home: every open lot lights up on the town",
      );
      pick.onclick = () => this.onOpen(placePickRef(o.town, "home"));
      words.append(
        el("span", "place-row-name", "🏠 A home, by your hand"),
        el(
          "span",
          "place-row-what",
          "On an open lot you pick: the town's willing grown build it, and those without a roof move in first",
        ),
      );
      row.append(words, pick);
      body.push(row);
    }
    body.push(el("h3", "place-sub", `Can be raised now (${o.raises.length})`));
    if (!o.raises.length)
      body.push(el("p", "place-more", "Nothing, now: see below for why each is not."));
    for (const r of o.raises) {
      const row = el("div", "place-line place-build-row"),
        keys = el("span", "place-build-keys"),
        go = el("button", "place-order", "Raise"),
        // (U12. Where: the lots it fits lit on the town, a tap on one raising it there.)
        pick = el("button", "place-order place-pick-lot", "Pick a lot"),
        words = el("span", "place-line-words");
      go.setAttribute("aria-label", `Raise ${r.name}, where the town sites it`);
      go.onclick = () => this.onOrder("town.ask", { kind: "raise", what: r.what });
      pick.setAttribute("aria-label", `Pick the lots for ${r.name}: those it fits light up`);
      pick.onclick = () => this.onOpen(placePickRef(o.town, r.what));
      words.append(
        el("span", "place-row-name", `${r.icon} ${r.name}`),
        el("span", "place-row-what", r.note),
      );
      keys.append(go, pick);
      row.append(words, keys);
      body.push(row);
    }
    if (o.no.length) {
      body.push(el("h3", "place-sub", `Not now (${o.no.length})`));
      const list = el("div", "place-table place-not-table");
      for (const n of o.no) {
        const row = el("div", "place-tr");
        row.append(el("span", "place-row-name", n.name), el("span", "place-row-what", n.why));
        list.append(row);
      }
      body.push(list);
    }
    body.push(
      el(
        "p",
        "place-more",
        `${o.who} What is raised goes up by the town's own month, fed and tooled from its land's stores; take it in hand on the Work sheet to put a crew of its people to it yourself.`,
      ),
    );
    this.sheetBody.replaceChildren(...body);
  }
}

/** A good's last thirty days of stock as a line (an empty cell where fewer than two are known). */
function spark(values: readonly number[]): HTMLElement {
  const box = el("span", "place-spark");
  if (values.length < 2) {
    box.textContent = "·";
    box.title = "Not yet: a point a day while you look";
    return box;
  }
  // (A line that moves by less than a fiftieth of what is held is drawn flat: not its noise blown up to the box.)
  const W = 44,
    H = 18,
    top = Math.max(...values.map(Math.abs), 1e-9),
    flat = Math.max(...values) - Math.min(...values) < top / 50,
    lo = flat ? Math.min(...values) - top : Math.min(...values),
    hi = flat ? Math.max(...values) + top : Math.max(...values, lo + 1e-9),
    pts = values
      .map(
        (v, k) =>
          `${((k / (values.length - 1)) * W).toFixed(1)},${(H - 1 - ((v - lo) / (hi - lo)) * (H - 2)).toFixed(1)}`,
      )
      .join(" "),
    NS = "http://www.w3.org/2000/svg",
    svg = document.createElementNS(NS, "svg"),
    line = document.createElementNS(NS, "polyline");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("width", String(W));
  svg.setAttribute("height", String(H));
  line.setAttribute("points", pts);
  line.setAttribute("fill", "none");
  line.setAttribute(
    "stroke",
    flat ? "#c8d4ff" : values.at(-1)! >= values[0]! ? "#8ff0b0" : "#ffa08a",
  );
  line.setAttribute("stroke-width", "1.5");
  svg.append(line);
  box.append(svg);
  box.title = `${values.length} days: from ${amount(values[0]!)} to ${amount(values.at(-1)!)}`;
  return box;
}

/** A happening's sign in the log (host/place.ts HAP's order). */
const HAP_ICONS: readonly string[] = [
  "👶",
  "⚰️",
  "🚶",
  "👋",
  "⚒️",
  "💀",
  "📋",
  "🤒",
  "🤕",
  "💚",
  "📋",
  "🏠",
  "😠",
  "🫙",
  "🏗️",
  "🏗️",
  "🏚️",
  "💀",
  "🤕",
  "⚔️",
  "🩸",
  "🌾",
  "☠️",
  "🛡️",
  "🛡️",
  "🏠",
  "⛺",
  "🩹",
  "💞",
  "⚱️",
  "🎉",
  "🏛️",
];
