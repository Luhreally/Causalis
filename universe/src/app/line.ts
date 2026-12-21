import {flightDeck,type Position} from "./line-flight.ts";
import {resolveCamp,depart,settlement,recoverCamp,metresLeft,campCentre,type Settlement,advance,onGround,commandRaid,direct,siteFor,muster,type Raid,type Plan} from "./line-raid.ts";
// Live a Line (asked 2026-11-27, the owner's defaults approved): the world's life lived by hand from its first cell, a
// mode of its own fetched only when it is entered (app/main.ts lineOpen). Entered from the planet's bar (Begin as a cell) or
// from a line of the tree of life (Live this line), it holds the world's clock where it stands, puts the god game's chrome
// and scenes away, and plays the world's own first seas (the genesis's drop: view/drop.ts) with one cell of them held by
// the stick (view/drop-held.ts). What the cell can do is read off its world (view/line.ts); which daughter it lives on in
// is the player's to choose at each division; the line goes on by what it does, never by waiting (the owner, 2026-11-28):
// each stage a few steps, each step a few goals (view/line-goals.ts), and a step met is the world's dawn come to it at
// once. Wake puts everything back as it was, the clock let go from the moment it was held: nothing of the world has
// moved, and its hash is the same (the line is kept beside it in readings.saga, never hashed: host/saga.ts).
// A guide is built in (ui/line-guide.ts): a welcome, lessons that tick themselves off, Show me, a ? on each
// panel, and What now?.
import "./line.css";
import type { GenesisPlan, HostClient, PageModel } from "../bridge/index.ts";
import { MicroScene, type OrbitRig, type Stage } from "../render/index.ts";
import { habitatBody,seaLife } from "./line-habitat.ts";
import { ageOfMy,LineCreature, eatsWords, type LineBody } from "./line-creature.ts";
import { LineBand, type KeptBand } from "./line-band.ts";
import { STORY, storyPage, type StoryOf } from "./line-story.ts";
import type { LineLands, LineRises, LineStars, LineStory } from "../host/line-story.ts";
import type { CampNear, ReignEnvoys, ReignWars, WorldStage } from "../bridge/index.ts";
import { DepthLayer, type Beyond } from "../render/line-depth.ts";
import { CellJuice } from "../render/line-juice.ts";
import { LineClock, yearPace } from "./line-time.ts";
import { LineSound } from "./line-sound.ts";
import { councilOf, yearWent, yearWords, type Council } from "./line-realm.ts";
import { starMap } from "./line-stars.ts";
import { tradePanel, type Caravan } from "./line-caravan.ts";
import { improvement } from "../view/index.ts";
import { outpost, newPost, type Outpost } from "./line-outpost.ts";
import { ShipRide } from "./line-ride.ts";
import { drawPortrait, el } from "../ui/index.ts";
import type { PlaceLoading } from "../ui/place-loading.ts";
import { YEAR } from "../kernel/index.ts";
import { LineHud } from "../ui/line-hud.ts";
import { LineGuide } from "../ui/line-guide.ts";
import { cellPicture } from "../ui/line-cell.ts";
import { beastPicture } from "../ui/line-beast.ts";
import { LinePages, fact, para, type LinePage } from "../ui/line-pages.ts";
import {
  FIELD_H,
  FIELD_W,
  STEP,
  arise,
  bandHour,
  born,
  gap,
  newDrop,
  roundDrop,
  moteDepth,
  roundOf,
  worth,
  type DropState,
} from "../view/index.ts";
import {
  aboutHeld,
  clearAbout,
  divideHeld,
  foodOf,
  freeFoodOf,
  heldCell,
  holdDrop,
  preyOf,
  ENGULF,
  lookOf,
  stepHeld,
  threatOf,
  type DropHand,
} from "../view/drop-held.ts";
import { takeable } from "../view/band-led.ts";
import {
  allMet,
  bandGoals,
  settleGoals,
  riseGoals,
  bodyChapters,
  bodyDare,
  bodyGoals,
  bodyHap,
  cellDare,
  cellGoals,
  cellHap,
  cellStepAt,
  cellSteps,
  chapterAt,
  countWords,
  have,
  met,
  realmGoals,
  starsGoals,
  through as goalsThrough,
  type CellStep,
  type Chapter,
  type Dare,
  type Goal,
  type Tally,
} from "../view/line-goals.ts";
import {
  cellDone,
  cellGates,
  cellOffers,
  cellSpan,
  daughtersOf,
  firstTraits,
  lineAt,
  lineDraw,
  mediumOf,
  myWords,
  reynoldsOf,
  smallWords,
  swimSpeed,
  wayOf,
  whatNow,
  PARTS,
  partEffects,
  partsAllowed,
  lightAt,
  type PartId,
  type Daughter,
  type Gates,
  sizeTier,
  type LineFacts,
  type LineRung,
  type Traits,
  cellLegacy,
  type CellCarried,
} from "../view/line.ts";

export type LineDeps = {
  checkpoint(): Promise<boolean>;
  readonly hud: HTMLElement;
  readonly client: HostClient;
  readonly stage: Stage;
  readonly rig: OrbitRig;
  /** The world's clock: held while a line is lived, let go on waking. */
  readonly time: { hold(who: string): void; release(who: string): void };
  /** The game's sound: its settings say whether the mode's own small sounds are heard (app/line-sound.ts). */
  readonly sound: ConstructorParameters<typeof LineSound>[0];
  /** A page of the god game's opened (the line's story leads into its village, town and realm: S7). */
  readonly open: (ref: string) => void;
  /** The god game's film of a colony coming down (app/colony-film.ts), ending in its town; null: none on this page. */
  readonly colony: { play(cell: number): Promise<boolean> } | null;
  /** Town mode (app/townplace.ts): the town shown entered, or left. */
  readonly place: { readonly on: boolean; toggle(): Promise<void>; leave(): Promise<void> } | null;
  /** The god game's page window: a page's own actions (the keys back to the line, on its colony's pages). */
  readonly pages: {
    sceneActions: (
      page: PageModel,
    ) => { label: string; title: string; on: boolean; run: () => void }[];
  } | null;
};

/** Back into the mode where it was left to watch a colony: the line kept (its saga), whence it came, the page to open. */
type LineBack = { readonly saga: number; readonly at: string };

export type LineFlow = {
  flush(): Promise<void>;
  readonly on: boolean;
  /** Entered: a line's ref to live (a tree-of-life node), or null for the world's first cells. */
  enter(from: string | null, back?: LineBack): Promise<void>;
  wake(): Promise<void>;
};

/** A saga as the page keeps it (host/saga.ts keeps it as it is given). */
type SagaData = {
  settlements?: Record<string,Settlement>;
  raid?: Raid;
  lastCampDay?:number;
  scout?:Position;
  readonly v: 2;
  outposts?: Record<string, Outpost>;
  caravan?: Caravan;
  ancestry?: Traits[];
  cell?: {
    x: number; y: number; energy: number; heading: number;
    ate: number; engulfed: number; bask: boolean; steered: number;
    dividing?: boolean; mated?: boolean;
    born: { x: number; y: number } | null;
    remaining: number; food: number; light: number;
  };
  readonly digest: string;
  /** The world's clock when it was begun (s), and the line asked for (null: the world's first cells). */
  readonly began: number;
  readonly from: string | null;
  readonly fromName: string | null;
  stage: "cell" | "body";
  my: number;
  readonly first: Traits;
  gens: {
    pick: number;
    graft?: PartId;
    my: number;
    took: Daughter["took"];
    reasons: readonly string[];
    mated?: boolean;
  }[];
  /** Past the cells: the body the line lives in now, and its generations (the founder first). */
  body?: LineBody | null;
  bodies?: {
    my: number;
    name: string;
    way: string;
    mass: number;
    reasons: readonly string[];
    died: string | null;
  }[];
  gathered: number;
  ate: number;
  deaths: number;
  /** The tree of life's line its body was founded from (a line made so is its daughter; absent: none founded). */
  node?: number | null;
  /** What the hand named its people, should they rise of it (S5; absent: unnamed, named as the world names their kind). */
  named?: string;
  /** Its realm's years ruled (C1): this year's word (the world's year it was given in), what last year came to, and
   * whether the world was kept before the first. */
  realm?: {
    year: number;
    said: string | null;
    last: string[];
    kept: boolean;
    /** Words given this year (counsel lets a realm give more than one). */
    words?: number;
  };
  /** The band led (S6): its people, its land (and the land's cell), how many, born, the grain seen, the land taught. */
  tribe?: {
    people: string;
    land: string;
    cell: number;
    size: number;
    born: number;
    sprouted: boolean;
    taught: boolean;
  } | null;
  /**
   * The step the line is earning (2026-11-28, the owner's "it depends on certain levels of progressions to proceed"): of
   * its stage, its place among the stage's steps, its goals and what has been done toward them since it began; and this
   * generation's own dare and happening (view/line-goals.ts). Absent on a saga kept before: drawn again from its clock.
   */
  goal?: GoalState;
  /** What the hand has done ruling its realm (the realm's goals: words given, of which kinds, years ruled). */
  ruled?: { words: number; kinds: string[]; years: number };
  /**
   * Its realm, once its village rose to one (2026-12-01): the band's land it was led on, the village it settled and the
   * realm's name, so that a line left in its realm or among its stars is come back to there (the year, its way to a ship
   * and what it lacks are the world's own, kept with the world). Absent: not risen.
   */
  led?: {
    land: { cell: number; id: number; grain: boolean; sows: boolean };
    settled: string;
    risen: string;
    /** Its realm's ref, the realm followed should it lose the line's land (absent on a line kept before). */
    ref?: string;
  } | null;
  /**
   * Its band as it was left, led and not yet risen to a realm (2026-12-01, asked: "Continue during band, settling and
   * rising must return to the same stage, camp/village, goals and day"): the stage, the land led on, whether it was taught
   * to sow and the village it settled, the band itself (its people, day, store, homes: app/line-band.ts KeptBand), and its
   * village's counts at its founding. Absent: no band led, or risen (then `led`).
   */
  atBand?: {
    land: { cell: number; id: number; grain: boolean; sows: boolean };
    taught: boolean;
    settled: string;
    band: KeptBand;
    bornAtVillage: number;
    metAtVillage: number;
    /** Its band's goals as they stood (a body's line entered again draws its own over the line's). */
    goal?: GoalState;
  } | null;
  /** The bands about its band and what it did with them (2026-12-01): a feast or a raid. */
  /** (Its camp's place, `cell` and `id`, kept too: a land's name changes once a village there is named.) */
  neighbours?: {
    people: string;
    land: string;
    met: "feast" | "raid";
    cell?: number;
    id?: number;
  }[];
  /**
   * How its bodies lived among others (2026-12-01): the most kept with one at once (its own and other kinds), the beasts
   * of other kinds that kept with it, the kills brought down. Its way, read from these, carries into its people's band.
   */
  way?: { pack: number; friends: number; kills: number; home?: number };
  /**
   * Sparks its bodies earned by their deeds, to shape the young they go on in (2026-12-01): one a dare met, two an age
   * earned; each spent makes a young one larger, keener or swifter, as its world's physics bear it. The line's own.
   */
  sparks?: number;
  /**
   * What its people got better at, by sparks spent from its band on (2026-12-01, asked: "the same sparks idea carried on as
   * the band's/village's/realm's own choice card at each age"): hunting, gathering, building, sowing (its band's and
   * village's, view/band.ts), and counsel (its realm's: a word more a year). Each 0 … 2. The mode's own: no world's.
   */
  better?: { hunt?: number; gather?: number; build?: number; sow?: number; counsel?: number };
  /** The goals met at each of its band's steps that earned sparks, so none is earned twice (by step: "band0" …). */
  earned?: Record<string, number>;
  /** The words its realm gave the peoples among its stars (2026-12-01): to whom, which, and the year. */
  starMet?: { name: string; did: string; year: number }[];
  /**
   * The realms about its realm it won over (a pact sworn after a word of its own) or beat (a land taken, tribute paid or
   * a knee bent to it, after a war of its own), 2026-12-01: by ref, the name, how, the year.
   */
  won?: { ref: string; name: string; how: "won over" | "beaten"; year: number }[];
  /** Where the god's hand moved the line on (2026-11-30): from which stage, to what, and when (its million years ago). */
  hand?: { from: string; words: string; my: number }[];
};

type GoalState = {
  stage: "cell" | "body" | "band";
  step: number;
  goals: Goal[];
  tally: Tally;
  gen: {
    n: number;
    dare: Dare;
    hap: string;
    words: string;
    tally: Tally;
    met: boolean;
    missed: boolean;
  } | null;
};

/** The drop's ways, by the step of the dawn each arises at (as the genesis has them). */
const ARISING: readonly (readonly [string, string])[] = [
  ["light", "light"],
  ["hunter", "nucleus"],
  ["colony", "together"],
];

/** How often the chrome's words are set (ms), and the saga kept while it is played (ms). */
const HUD_EVERY = 125,
  KEEP_EVERY = 15000;

type Root = { enabled: boolean; children?: unknown[]; camera?: unknown; light?: unknown };

/** `Loading`: the god game's loading screen, handed in (so the page's chunks are as without the mode). */
/** "a", "a and b", "a, b and c". */
const andWords = (xs: readonly string[]): string =>
  xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;

export function installLine(d: LineDeps, Loading: typeof PlaceLoading): LineFlow {
  const hud = new LineHud(d.hud),
    clock = new LineClock(hud.element),
    loading = new Loading(d.hud),
    pages = new LinePages((ref) => pageOf(ref)),
    guide = new LineGuide(hud.coach, hud.guideButton, hud.element);
  let micro: MicroScene | null = null,
    on = false,
    entering = false,
    plan: GenesisPlan | null = null,
    facts: LineFacts | null = null,
    rungs: readonly LineRung[] = [],
    drop: DropState | null = null,
    hand: DropHand | null = null,
    saga: SagaData | null = null,
    sagaId = 0,
    traits: Traits | null = null,
    my = 0,
    owed = 0,
    hudAt = 0,
    keptAt = 0,
    told = "",
    choosing: Daughter[] | null = null,
    ended = false,
    done = false,
    nowTimer = 0,
    stepMs = 0,
    steps = 0,
    cy = 0,
    cz = 0,
    framed = false,
    wasSpeed: number | null = null,
    beast: LineCreature | null = null,
    /** Past the cells: whether its body is being lived now, and the young offered (or the founders). */
    living = false,
    offered: LineBody[] | null = null,
    /** The young one chosen as it was before its sparks shaped it (each spend shapes it from this). */
    shapedFrom: LineBody | null = null,
    // (Its shaping card up: the young are chosen, so none is told as offered still.)
    shaping = false,
    pickMs = 0,
    turnMs = 0,
    /** Of the last turn, the asking of the host (its round trip, the worker's own time in it bounded by tests/host). */
    askMs = 0,
    /** The meter full when last drawn; food taken when last looked; the eye's breadth across the drop now (µm). */
    wasFull = false,
    ateSeen = 0,
    across = 0,
    played = 0,
    depth: DepthLayer | null = null,
    juice: CellJuice | null = null,
    /** The tribe (S6): the band led, whether it is being led now, its land as asked of the host. */
    band: LineBand | null = null,
    leading = false,
    bandLand: { cell: number; id: number; grain: boolean; sows: boolean } | null = null,
    /** The band's size when last drawn, its news last told, whether its land has been taught to sow. */
    bandSeen = 0,
    taught = false,
    /** Its land's first village, founded once the band settled by its grain ("": not yet). */
    settled = "",
    /** The realm that came to hold its land once its people rose ("": not yet); the band's born when its village came. */
    risen = "",
    bornAtVillage = 0,
    /** The neighbouring bands met (feasted or raided) when its village was founded: its rise asks one more. */
    metAtVillage = 0,
    /** What came of the band's land in the world, as last asked (S7). */
    storyWorld: LineStory | null = null,
    /** The realm holding the band's land at the stars, as last asked (S8). */
    storyStars: LineStars | null = null,
    storyCouncil: Council | null = null,
    /** The star picked on the map of its stars (null: none). */
    pickedStar: string | null = null,
    /** A land the look tools point the story at (none: the band's, or the cradle). */
    storyCell: number | undefined,
    /** The goals' counting (view/line-goals.ts): cells taken in when last looked, where the cell held was, where it was
     * born, whether a hunter was on it, a generation's happening under way (its end on the drop's clock, what it changed). */
    engulfSeen = 0,
    lastAt: { x: number; y: number } | null = null,
    bornAt: { x: number; y: number } | null = null,
    chased = false,
    hapUntil = 0,
    hapBase: { food: number; light: number } | null = null,
    /** Of the body: its meals, kills and calls when last looked, where it was born this generation, chased. */
    mealsSeen = 0,
    killsSeen = 0,
    friendsSeen = 0,
    homeSeen = 0,
    callsSeen = 0,
    bodyBorn: { x: number; z: number } | null = null,
    /**
     * The ground its bodies have crossed this age (5 m squares, by the age's step), for its Explore goal (2026-12-01):
     * before, it asked for a straight line so far from where the body was born, and the young are born at home, so each
     * generation had to go out again from there (one age took 450 s of the bot's 1,106 in its bodies). Now each square
     * new to the line this age counts, the way out and the way back by other ground both.
     */
    trod = new Set<number>(),
    trodStep = -1,
    bodyChased = false,
    /** Seconds the body has lived this generation without a hunter about it (one is sent where its goal is to escape). */
    calmFor = 0;
  /** A meal's seconds of eating (view/meadow.ts EATS: what one press of eat eats). */
  const MEAL_S = 4,
    /** The squares of ground new to the line, its Explore goal (m a side). */
    TROD = 5;
  /** How each body's life under the hand ended, and when on the mode's clock (for the play tools). */
  const bodyDeaths: string[] = [];
  const noises = new LineSound(d.sound);
  /** How everything stood as the mode was entered, to be put back as it was on waking. */
  let was: {
    roots: Map<Root, boolean>;
    rig: boolean;
    pos: [number, number, number];
    rot: [number, number, number, number];
    fov: number;
    near: number;
    far: number;
    fog: [number, number];
    scale: string | undefined;
    daylight: string | undefined;
  } | null = null;

  const gatesNow = (at = my): Gates =>
    cellGates(
      facts ?? { pigment: "chlorophyll", liquidName: "water" },
      rungs,
      at,
      plan?.drop?.light ?? 1,
    );
  const speedOf = (t: Traits) => swimSpeed(t, facts ?? { liquid: "water" });

  // —— Its way on, earned (view/line-goals.ts): the step it is earning, its goals, the generation's dare and happening ———

  /** The cell's steps on its world (which its world allows does not hang on the clock). */
  const stepsNow = (): CellStep[] => cellSteps(rungs, gatesNow(0));
  /** Whether a hunting cell of the drop, arisen, could take the line's cell in now. */
  const huntersNow = (): boolean =>
    !!drop &&
    !!traits &&
    drop.kinds.some((k, i) => k.way === "hunter" && drop!.risen[i] && traits!.size < k.size * 0.5);
  const cellCtx = () => ({
    digest: saga?.digest ?? "",
    saga: sagaId,
    size: traits?.size ?? 2,
    light: !!traits?.light,
    nucleus: !!traits?.nucleus,
    hunters: huntersNow(),
    soil: drop?.habitat === "soil",
    vent: !!drop?.grain,
    parts: !!facts && partsAllowed(facts).some((p) => (traits?.parts?.[p] ?? 0) < 2),
  });
  const cellGoalState = (i: number): GoalState => {
    const st = stepsNow()[i];
    return {
      stage: "cell",
      step: i,
      goals: st ? cellGoals(st, i, cellCtx()) : [],
      tally: {},
      gen: null,
    };
  };
  const count = (t: Tally | undefined, id: string, n = 1) => {
    if (t && n > 0) t[id] = (t[id] ?? 0) + n;
  };
  /** A moment that marks a step earned: its name, and when. */
  const stepUp = (title: string, words: string) => {
    // (Not over a card or a page: what it says is said there, and the two would stand over each other.)
    if (hud.layer.firstElementChild) return;
    const banner = el("div", "line-step-up");
    banner.append(el("strong", "", title), el("br"), el("span", "", words));
    hud.element.append(banner);
    window.setTimeout(() => banner.remove(), 3200);
  };
  /** The goals as the top's checklist shows them, the generation's dare last. */
  const chipsOf = (goals: readonly Goal[], t: Readonly<Tally>, gen: GoalState["gen"] = null) => [
    ...goals.map((g) => ({
      icon: g.icon,
      text: met(g, t) || g.need === 1 ? shortOf(g) : chipCount(g, t),
      done: met(g, t),
      title: `${g.words}: ${countWords(g, t)}`,
    })),
    ...(gen
      ? [
          {
            icon: "🎲",
            text: gen.met
              ? "dare"
              : gen.dare.need === 1
                ? (SHORT[gen.dare.id] ?? "dare")
                : chipCount(gen.dare, gen.tally),
            done: gen.met,
            dare: true,
            missed: gen.missed,
            title: `This generation's dare: ${gen.dare.words}${gen.met ? " (met)" : gen.missed ? " (missed)" : ""}`,
          },
        ]
      : []),
  ];
  /** The bar's words: the step earned toward, how many of its goals are met, the next to meet. */
  const goalLine = (name: string, g: Pick<GoalState, "goals" | "tally">) => {
    const n = g.goals.filter((x) => met(x, g.tally)).length,
      next = g.goals.find((x) => !met(x, g.tally));
    return next ? `🎯 ${name} · ${n}/${g.goals.length}: ${next.words} ›` : `✨ ${name}: earned`;
  };
  /** The generation's own: its happening in the drop (the drop's food or light changed a while, or lives come in) and its dare. */
  const cellGen = () => {
    const g = saga?.goal;
    if (!g || g.stage !== "cell" || !saga || !drop || !hand) return;
    const n = saga.gens.length;
    if (g.gen?.n === n) return;
    endHap();
    const o = cellCtx(),
      hap = cellHap(saga.digest, sagaId, n, o),
      dare = cellDare(saga.digest, sagaId, n, hap, o);
    g.gen = { n, dare, hap: hap.id, words: hap.words, tally: {}, met: false, missed: false };
    const c = heldCell(drop, hand);
    bornAt = c ? { x: c.x, y: c.y } : null;
    if (hap.secs) {
      hapBase = { food: drop.food, light: drop.light };
      hapUntil = drop.t + hap.secs;
      if (hap.id === "bloom") drop.food *= 2.2;
      if (hap.id === "lean") drop.food *= 0.4;
      if (hap.id === "cloud") drop.light *= 0.35;
    }
    if (c && hap.id === "hunter") driftIn("hunter", c, n);
    if (c && hap.id === "swarm") driftIn("swarm", c, n);
    if (hap.words)
      hud.say(`${hap.words}. Dare: ${dare.words}`, hap.id !== "lean" && hap.id !== "hunter");
    // (Every generation's dare told, the first's too: folded on a phone, its chip alone would say only its count.)
    else hud.say(`🎲 Generation ${n + 1}'s dare: ${dare.words}`);
  };
  /** Lives come in from the water beyond, some way off, as lives drift in: a hunter that could take it, or small cells. */
  const driftIn = (what: "hunter" | "swarm", c: { x: number; y: number }, n: number) => {
    if (!drop || !traits) return false;
    const k =
      what === "hunter"
        ? drop.kinds.findIndex(
            (x, i) => x.way === "hunter" && drop!.risen[i] && traits!.size < x.size * 0.5,
          )
        : drop.kinds.findIndex((x, i) => drop!.risen[i] && x.size < traits!.size * 0.4);
    const many = what === "hunter" ? 1 : 6;
    for (let i = 0; k >= 0 && i < many && drop.cells.length < 240; i++) {
      const a = (i / many) * Math.PI * 2 + n,
        r = what === "hunter" ? 40 : 22 + 4 * i,
        x = (((c.x + Math.cos(a) * r) % FIELD_W) + FIELD_W) % FIELD_W,
        y = Math.max(1, Math.min(FIELD_H - 1, c.y + Math.sin(a) * r * 0.5));
      drop.cells.push(born(drop, k, null, x, y));
    }
    return k >= 0;
  };
  const endHap = () => {
    if (hapBase && drop) {
      drop.food = hapBase.food;
      drop.light = hapBase.light;
    }
    hapBase = null;
  };
  /** The goals of a cell's step counted for a frame, the step earned when they are all met, a dare met or missed. */
  const cellCount = (c: { x: number; y: number }, ate: number, secs: number) => {
    const g = saga?.goal;
    if (!g || g.stage !== "cell" || !drop || !hand || !traits || ended) return;
    const gen = g.gen;
    count(g.tally, "eat", ate);
    count(gen?.tally, "eat", ate);
    if (drop.habitat !== "soil" && c.y < FIELD_H / 3) count(g.tally, "lit", ate);
    if (drop.habitat !== "soil" && c.y < FIELD_H / 4 && !g.tally.rise) {
      g.tally.rise = 1;
      // (Come up into the lit water as the step asked: what drifts down from the light there is a meal's worth, as a dare
      // met is, so the climb pays for itself and never fights eating.)
      if (g.goals.some((x) => x.id === "rise")) {
        const cell = heldCell(drop, hand);
        if (cell) cell.energy += 0.35 * worth(traits.size);
        noises.play("grow");
        hud.pop();
        hud.say("🌤️ Into the lit water: what drifts down from the light here is a meal's worth");
      }
    }
    if (hand.dart > 0 && gen && gen.dare.id === "clean" && !gen.met && !gen.missed) {
      gen.missed = true;
      hud.say("Dare missed: you darted. A new one comes with your next generation", false);
    }
    if (gen?.dare.id === "clean" && !gen.missed) count(gen.tally, "clean", ate);
    const took = hand.engulfed - engulfSeen;
    engulfSeen = hand.engulfed;
    count(g.tally, "engulf", took);
    count(gen?.tally, "engulf", took);
    if (hand.bask && traits.light) {
      count(g.tally, "bask", secs);
      count(gen?.tally, "bask", secs);
    }
    if (lastAt) {
      const step = Math.hypot(gap(lastAt.x, c.x, FIELD_W), c.y - lastAt.y);
      if (step < 20) count(g.tally, "roam", step);
    }
    lastAt = { x: c.x, y: c.y };
    if (gen && bornAt)
      gen.tally.roam = Math.max(
        gen.tally.roam ?? 0,
        Math.hypot(gap(bornAt.x, c.x, FIELD_W), c.y - bornAt.y),
      );
    // (Escaped: a hunter that could take it was on it, and it got clear of its sensing, alive.)
    const near = threatOf(drop, heldCell(drop, hand)!);
    if (near !== null && near < 30) {
      chased = true;
      calmFor = 0;
    } else if (chased && near === null) {
      chased = false;
      count(g.tally, "flee");
      count(gen?.tally, "flee");
      noises.play("pop");
      hud.say("You got clear of the hunter!");
    } else calmFor += secs;
    // (A goal to escape a hunter, and none has come in a while: one drifts in, as hunters do.)
    if (
      calmFor > 40 &&
      (g.goals.some((x) => x.id === "flee" && !met(x, g.tally)) ||
        (gen?.dare.id === "flee" && !gen.met)) &&
      driftIn("hunter", c, Math.floor(drop.t))
    ) {
      calmFor = 0;
      hud.say("A hunting cell drifts in: get clear of it!", false);
    }
    // (Outgrown every hunter of its drop: none can take it in now, and that is escape enough.)
    if (g.goals.some((x) => x.id === "flee" && !met(x, g.tally)) && !huntersNow()) {
      count(g.tally, "flee");
      hud.say("You have outgrown the hunting cells: none of them can take you in now");
    }
    // (States, not counts: its size now, what it has taken up.)
    g.tally.grow = traits.size;
    g.tally.nucleus = traits.nucleus ? 1 : 0;
    g.tally.together = traits.together ? 1 : 0;
    // (The generation's dare: met, a meal's worth given; it counts toward a step's own dare goal.)
    if (gen && !gen.met && !gen.missed && (gen.tally[gen.dare.id] ?? 0) >= gen.dare.need) {
      gen.met = true;
      count(g.tally, "dare");
      const cell = heldCell(drop, hand);
      if (cell) cell.energy += 0.35 * worth(traits.size);
      noises.play("grow");
      hud.pop();
      if (saga) saga.sparks = (saga.sparks ?? 0) + 1;
      hud.say(
        `🎲 Dare met: ${gen.dare.words}. A meal's worth for it, and ✨ a spark to shape its first body`,
      );
      guide.did("dare");
    }
    if (!choosing && allMet(g.goals, g.tally)) earnStep();
  };
  /**
   * A step earned: the line's clock come to its date at once (the deep past is generated, not waited for), what arose
   * then risen in the drop, the next step's goals drawn; the last, the first bodies, ends the cell's stage.
   */
  const earnStep = () => {
    const g = saga?.goal;
    if (!g || !saga || !drop || !traits) return;
    const steps = stepsNow(),
      st = steps[g.step];
    if (!st) return;
    const before = my;
    my = Math.min(my, st.at);
    saga.my = my;
    for (const r of rungs)
      if (r.at < before && r.at >= my) {
        const way = ARISING.find(([, id]) => id === r.id)?.[0];
        if (way && kindOf(way) >= 0) arise(drop, kindOf(way));
      }
    noises.play("rise");
    hud.pop();
    stepUp(
      `✨ ${st.name}`,
      `${myWords(st.at)[0]!.toUpperCase()}${myWords(st.at).slice(1)}: earned`,
    );
    guide.did("goals");
    saga.goal =
      g.step + 1 < steps.length
        ? cellGoalState(g.step + 1)
        : { ...g, step: steps.length, goals: [] };
    if (saga.goal.gen === null) saga.goal.gen = g.gen;
    void keepSaga();
    done = cellDone(my, rungs, traits);
    if (done) return void window.setTimeout(() => on && !living && stageDone(), 1400);
    hud.say(`${st.name}, ${myWords(st.at)}. ${st.brings}`);
  };

  // —— The god game put away, and back ——————————————————————————————————————————————————————————————————————————————

  /** Every scene of the god game's (and whatever it laid on the stage), but the mode's own. */
  const others = (): Root[] => {
    const out: Root[] = [];
    const mine = micro?.root as unknown,
      land = beast?.scene.root as unknown,
      camp = band?.scene.root as unknown,
      aboard = ride.root;
    for (const c of d.stage.root.children as unknown as Root[])
      if (c !== mine && c !== land && c !== camp && c !== aboard) out.push(c);
    for (const c of d.stage.app.root.children as unknown as Root[])
      if (c !== (d.stage.root as unknown) && !c.camera && !c.light) out.push(c);
    return out;
  };
  const putAway = () => {
    const cam = d.stage.camera,
      lens = cam.camera!,
      p = cam.getPosition(),
      r = cam.getRotation(),
      fog = d.stage.app.scene.fog;
    was = {
      roots: new Map(others().map((c) => [c, c.enabled])),
      rig: d.rig.enabled,
      pos: [p.x, p.y, p.z],
      rot: [r.x, r.y, r.z, r.w],
      fov: lens.fov,
      near: lens.nearClip,
      far: lens.farClip,
      fog: [fog.start, fog.end],
      scale: document.body.dataset.scale,
      daylight: document.body.dataset.daylight,
    };
    for (const c of was.roots.keys()) c.enabled = false;
    d.rig.enabled = false;
    fog.start = 1e5;
    fog.end = 2e5;
    lens.fov = 45;
    lens.farClip = 400;
    document.body.dataset.scale = "micro";
    delete document.body.dataset.daylight;
    document.body.classList.add("lining");
  };
  /** Whatever the god game turned on while the mode stood is put away again, and kept as it wished it (on waking). */
  const keepAway = () => {
    if (!was) return;
    for (const c of others())
      if (c.enabled) {
        was.roots.set(c, true);
        c.enabled = false;
      }
  };
  const putBack = () => {
    if (!was) return;
    const w = was,
      cam = d.stage.camera,
      lens = cam.camera!,
      fog = d.stage.app.scene.fog;
    was = null;
    for (const [c, e] of w.roots) c.enabled = e;
    cam.setPosition(...w.pos);
    cam.setRotation(w.rot[0], w.rot[1], w.rot[2], w.rot[3]);
    lens.fov = w.fov;
    lens.nearClip = w.near;
    lens.farClip = w.far;
    fog.start = w.fog[0];
    fog.end = w.fog[1];
    if (w.scale === undefined) delete document.body.dataset.scale;
    else document.body.dataset.scale = w.scale;
    if (w.daylight !== undefined) document.body.dataset.daylight = w.daylight;
    d.rig.enabled = w.rig;
    document.body.classList.remove("lining");
  };

  // —— The saga ————————————————————————————————————————————————————————————————————————————————————————————————————————

  const keepSaga = async (strict = false): Promise<void> => {
    if (!saga) return;
    saga.my = my;
    if (saga.stage === "cell" && !leading && drop && hand) {
      const c = heldCell(drop, hand);
      if (c && !hand.ended) {
        saga.cell = {
          x: c.x, y: c.y, energy: c.energy, heading: c.heading,
          ate: hand.ate, engulfed: hand.engulfed, bask: hand.bask, steered: hand.steered,
          dividing: hand.dividing, mated: hand.mated,
          born: bornAt, remaining: hapBase ? Math.max(0, hapUntil - drop.t) : 0,
          food: drop.food, light: drop.light,
        };
      } else delete saga.cell;
    }
    keptAt = performance.now();
    const current = saga;
    try {
      const id = await d.client.query<number>({
        type: "saga.keep",
        args: { id: sagaId, data: saga },
      });
      if (current === saga) sagaId = id;
    } catch (error) {
      if (on) hud.say("Could not save this line. Play can continue.", false);
      if (strict) throw error;
    }
  };

  // —— The drop, and the cell held in it ———————————————————————————————————————————————————————————————————————————————

  const rungAt = (id: string) => rungs.find((r) => r.id === id)?.at ?? -1;
  const kindOf = (way: string) => plan?.drop?.kinds.findIndex((k) => k.way === way) ?? -1;
  /** The drop of the first seas as the line's clock stands: its kinds risen whose step of the dawn has come. */
  const dropAt = (at: number): DropState | null => {
    const block = plan?.drop;
    if (!block) return null;
    const risen = block.kinds.map((k) => {
      if (k.way === "eater" || k.way === "rock") return true;
      const rung = ARISING.find(([w]) => w === k.way)?.[1];
      return !!rung && at <= rungAt(rung);
    });
    return newDrop(block, risen);
  };
  /** The first kind a line begins as: the drop's first small cells that swim after what floats (else its rock-eaters). */
  const wayKind = (t: Traits) => {
    const k = kindOf(wayOf(t));
    return k >= 0 ? k : 0;
  };
  const firstKind = () => {
    const kinds = plan!.drop!.kinds;
    return kinds.find((k) => k.way === "eater") ?? kinds.find((k) => k.way === "rock") ?? kinds[0]!;
  };

  const begin = async (
    resume: { id: number; data: SagaData } | null,
    from: string | null,
  ): Promise<void> => {
    if (!plan?.drop || !facts) return;
    guide.stage = "cell";
    const span = cellSpan(rungs);
    if (resume) {
      saga = resume.data;
      sagaId = resume.id;
      const line = saga.ancestry ?? lineAt(saga.first, saga.digest, sagaId, saga.gens, (at) => gatesNow(at), facts);
      traits = line.at(-1)!;
      my = saga.my;
    } else {
      const k = firstKind(),
        first = firstTraits(k, k.pace ?? 1);
      saga = {
        v: 2,
        digest: facts.digest,
        began: d.client.status?.t ?? 0,
        from,
        fromName: facts.line?.name ?? null,
        stage: "cell",
        my: span.from,
        first,
        gens: [],
        gathered: 0,
        ate: 0,
        deaths: 0,
      };
      sagaId = 0;
      traits = first;
      my = span.from;
      drop = null;
      hand = null;
      await keepSaga();
    }
    drop = dropAt(my);
    hand = drop ? holdDrop(drop, traits, speedOf(traits)) : null;
    choosing = null;
    ended = false;
    done = cellDone(my, rungs, traits);
    owed = 0;
    framed = false;
    told = "";
    hud.say(
      resume
        ? `You go on with your line: generation ${saga.gens.length + 1}, ${myWords(my)}`
        : `You are one of your world's first cells, ${myWords(my)}`,
    );
    wasFull = false;
    ateSeen = 0;
    across = 0;
    played = 0;
    // (Its way on: the step it earns, drawn again from its clock where a saga kept before has none.)
    hapBase = null;
    engulfSeen = 0;
    lastAt = null;
    chased = false;
    calmFor = 0;
    // (A line left leading its band, or its realm, keeps the goals it had there, for Go on with it.)
    if (saga.stage === "cell" && !saga.atBand && !saga.led?.risen) {
      if (saga.goal?.stage !== "cell") {
        const steps = stepsNow();
        saga.goal = cellGoalState(Math.min(steps.length - 1, cellStepAt(steps, my)));
      }
      const saved = saga.cell;
      if (saved && drop && hand) {
        const c = heldCell(drop, hand)!;
        Object.assign(c, { x: saved.x, y: saved.y, energy: saved.energy, heading: saved.heading });
        clearAbout(drop, c.x, c.y, ["hunter"]);
        hand.ate = ateSeen = saved.ate;
        hand.engulfed = engulfSeen = saved.engulfed;
        hand.bask = saved.bask;
        hand.steered = saved.steered;
        hand.dividing = !!saved.dividing;
        hand.mated = !!saved.mated;
        bornAt = saved.born;
        if (saved.remaining > 0) {
          hapBase = { food: drop.food, light: drop.light };
          hapUntil = drop.t + saved.remaining;
          drop.food = saved.food;
          drop.light = saved.light;
        }
      } else saga.goal.gen = null;
      cellGen();
    }
    if (drop && guide.first(`supply`))
      hud.say(
        drop.grain
          ? "Food wells up about the vent below you: keep near it, and swim into the specks"
          : "Food sheds from the lit water above you: keep near it, and swim into the specks",
      );
    leaveBody();
    if (saga.stage === "body" && saga.body && !saga.atBand && !saga.led?.risen) startBody();
    else if (done && !saga.body && !saga.atBand && !saga.led?.risen) stageDone();
  };

  // —— What opens over the drop ———————————————————————————————————————————————————————————————————————————————————————

  let returnCard: HTMLElement | null = null;
  const layer = (e: HTMLElement | null) => {
    if (e === pages.element) returnCard = hud.layer.firstElementChild as HTMLElement | null;
    else returnCard = null;
    // (A card opened puts away a step's banner: the two stood over each other on a phone, the cell stage's last step
    // and its payoff card, 2026-12-01, the play tool.)
    if (e) for (const b of hud.element.querySelectorAll(".line-step-up, .line-goes-on")) b.remove();
    hud.layerOpen(e);
  };
  const openPage = (ref: string) => {
    if (hud.layer.firstElementChild !== pages.element) layer(pages.element);
    else for (const b of hud.element.querySelectorAll(".line-step-up, .line-goes-on")) b.remove();
    pages.open(ref);
    if (ref === "cell" || ref === "line" || ref.startsWith("gen:")) guide.did("page");
  };
  pages.onClose = () => layer(returnCard);
  guide.onHelp = (ref) => openPage(ref);
  guide.onLayer = (e) => layer(e);
  const card = (
    title: string,
    words: readonly string[],
    keys: readonly HTMLButtonElement[],
    help: string,
  ) => {
    const box = el("div", "line-card"),
      head = el("div", "line-card-head"),
      q = el("button", "line-help", "?"),
      row = el("div", "line-card-row");
    q.setAttribute("aria-label", "What this means");
    q.onclick = () => openPage(help);
    head.append(el("h3", "", title), q);
    row.append(...keys);
    box.append(head, ...words.map((w) => el("p", "", w)), row);
    return box;
  };
  /**
   * A stage's payoff (P1, the second fun audit): the card that marks a step, with what your line came to there added up,
   * its picture, words, and its keys (the first the one to go on by).
   */
  const payoff = (
    title: string,
    picture: Element | null,
    rows: readonly (readonly [string, string])[],
    words: readonly string[],
    keys: readonly HTMLButtonElement[],
    help: string,
  ) => {
    const box = card(title, words, keys, help),
      tally = el("dl", "line-tally");
    box.classList.add("line-payoff");
    for (const [k, v] of rows) tally.append(el("dt", "", k), el("dd", "", v));
    const head = box.querySelector(".line-card-head")!;
    head.after(...(picture ? [picture, tally] : [tally]));
    return box;
  };
  /**
   * A step into the next stage, earned (2026-12-01, asked: "each step into the next stage gets a clear, earned moment:
   * what you became, what carried over"): its payoff with the line's road across the top, every stage it has come
   * through lit and the one it came into glowing, named, and how far along the road it is.
   */
  const STEPS: readonly (readonly [Standing, string, string])[] = [
    ["cell", "🦠", "a cell"],
    ["body", "🐚", "a body"],
    ["now", "🐾", "a body of now"],
    ["band", "⛺", "a band"],
    ["settling", "🌾", "a people who sow"],
    ["rising", "🏘️", "a village"],
    ["realm", "👑", "a realm"],
    ["stars", "🌌", "a people looking to the stars"],
  ];
  const stepPayoff = (into: Standing, ...args: Parameters<typeof payoff>) =>
    stepped(payoff(...args), into);
  /** A card made a step's: the line's road across its top. */
  const stepped = (
    box: HTMLElement,
    into: Standing,
    became?: readonly (readonly [string, string])[],
  ) => {
    const at = STEPS.findIndex((x) => x[0] === into),
      road = el("div", "line-steps");
    road.setAttribute("aria-label", `Stage ${at + 1} of ${STEPS.length}: ${STEPS[at]![2]}`);
    STEPS.forEach(([, icon], i) => {
      if (i) road.append(el("span", `line-step-way${i <= at ? " done" : ""}`, ""));
      road.append(el("span", `line-step${i < at ? " done" : i === at ? " now" : ""}`, icon));
    });
    const said = el(
      "p",
      "line-step-said",
      `Stage ${at + 1} of ${STEPS.length}: your line is ${STEPS[at]![2]} now`,
    );
    box.querySelector(".line-card-head")!.after(road, said);
    box.classList.add("line-stepped");
    // (A card that is not a payoff: what the line became, and what carried, as a payoff tells them.)
    if (became?.length) {
      const tally = el("dl", "line-tally");
      for (const [k, v] of became) tally.append(el("dt", "", k), el("dd", "", v));
      said.after(tally);
      box.classList.add("line-payoff");
    }
    return box;
  };
  const key = (text: string, run: () => void, other = false) => {
    const b = el("button", other ? "line-card-other" : "line-card-go", text);
    b.onclick = run;
    return b;
  };

  // —— Aboard a ship of its realm (its stars played): Phase 73's ride over the voyage rule's crossing (app/line-ride.ts) ————
  /** The land the story is of, as the line's askings take it (none: the cradle's). */
  const storyArgs = (): Record<string, number | string> => {
    const cell = storyCell ?? saga?.tribe?.cell ?? bandLand?.cell;
    // (Its realm's, once risen: followed to its seat should it lose the line's own land, host/line.ts followed.)
    const realm = risen ? saga?.led?.ref : undefined;
    return cell === undefined ? {} : realm ? { cell, realm } : { cell };
  };
  let hiddenRoots: { root: { enabled: boolean }; was: boolean }[] = [];
  const ride = new ShipRide({
    client: d.client,
    stage: d.stage,
    layer,
    card,
    key,
    noise: (x) => noises.play(x),
    args: storyArgs,
    scenes: (show) => {
      if (!show) {
        hiddenRoots = [micro?.root, beast?.scene.root, band?.scene.root]
          .filter((r): r is NonNullable<typeof r> => !!r)
          .map((root) => ({ root, was: root.enabled }));
        for (const h of hiddenRoots) h.root.enabled = false;
      } else {
        for (const h of hiddenRoots) h.root.enabled = h.was;
        hiddenRoots = [];
      }
    },
    landed: (land) => void landed(land),
    left: async (chart=false) => {await openStory("story:stars");if(chart){const panel=hud.layer.querySelector<HTMLDetailsElement>("[data-chart]");if(panel){panel.open=true;panel.scrollIntoView({block:"start"})}}},
  });
  /** Aboard the ship of a land (the stars page's key, or its dot on the map). */
  const boardShip = async (land: string) => {
    if (await ride.board(land)) guide.did("ride");
    else hud.say("That ship has come down, or cannot be boarded now.", false);
  };

  /** The daughters of a division, to choose among: each what it is and why, and what it does here. */
  const openPicker = (graft?: PartId) => {
    if (!traits || !facts || !saga) return;
    const gen = saga.gens.length,
      mated = !!hand?.mated,
      ds = daughtersOf(traits, saga.digest, sagaId, gen, gatesNow(), facts, mated);
    if (graft && partsAllowed(facts).includes(graft) && (saga.sparks ?? 0) > 0) {
      ds.forEach((dt, i) => {
        const old = dt.traits.parts?.[graft] ?? 0;
        if (old >= 2) return;
        ds[i] = {
          ...dt,
          traits: { ...dt.traits, parts: { ...dt.traits.parts, [graft]: old + 1 } },
          part: { id: graft, gained: true },
          reasons: ["Graft " + PARTS[graft].name + " · costs 1 spark", ...dt.reasons],
          graft,
        };
      });
    }
    choosing = ds;
    const box = el("div", "line-card line-pick"),
      head = el("div", "line-card-head"),
      q = el("button", "line-help", "?");
    q.setAttribute("aria-label", "How daughters differ");
    q.onclick = () => openPage("help:daughters");
    head.append(
      el(
        "h3",
        "",
        mated
          ? `You and your mate: ${ds.length} young`
          : `Your cell divides in ${["two", "three", "four"][ds.length - 2] ?? ds.length}`,
      ),
      q,
    );
    const list = el("div", "line-pick-list");
    if ((saga.sparks ?? 0) > 0) {
      const select = document.createElement("select");
      select.className = "line-graft";
      select.setAttribute("aria-label", "Cell part");
      select.add(new Option("Natural division · keep sparks (" + saga.sparks + ")", ""));
      for (const part of partsAllowed(facts))
        select.add(new Option(PARTS[part].name + " · 1 spark", part));
      select.value = graft ?? "";
      select.onchange = () => openPicker((select.value as PartId) || undefined);
      list.append(select);
      if (graft)
        list.append(
          el(
            "small",
            "",
            PARTS[graft].does + " · only marked daughters spend a spark. Level two is the limit.",
          ),
        );
    }
    ds.forEach((dt, i) => {
      const b = el("button", `line-daughter${dt.took ? " took" : ""}`),
        t = dt.traits,
        line = facts?.line,
        forebears =
          dt.took && line && line[dt.took]
            ? ` (as the forebears of ${line.name} did)`
            : dt.took && line
              ? ` (the forebears of ${line.name} never did)`
              : "";
      b.dataset.daughter = String(i);
      const kindColour = plan?.drop?.kinds[wayKind(t)]?.color,
        fill = kindColour
          ? `rgb(${kindColour.map((v) => Math.round(v * 255)).join(",")})`
          : undefined;
      b.append(
        cellPicture(t, dt.part?.gained ? dt.part.id : null, fill),
        el(
          "strong",
          "",
          `${dt.mate ? "💞 " : dt.took ? "✨ " : dt.part?.gained ? "🧩 " : ""}Daughter ${i + 1}${dt.mate ? " (her mate's part)" : forebears}`,
        ),
        el(
          "span",
          "line-daughter-nums",
          `${t.size.toFixed(1)} µm across · ${speedOf(t).toFixed(1)} µm a second`,
        ),
        ...helpsWith(dt),
        ...dt.reasons.map((r) => el("span", "line-daughter-why", r)),
      );
      b.onclick = () => pick(i);
      list.append(b);
    });
    box.append(
      head,
      el(
        "p",
        "",
        "You live on in the daughter you choose; the other swims off as one of your line, ringed.",
      ),
      list,
    );
    layer(box);
  };
  /** Which of the step's goals not yet met a daughter would bring on: said on its card. */
  const helpsWith = (dt: Daughter): HTMLElement[] => {
    const g = saga?.goal;
    if (!g || g.stage !== "cell" || !traits) return [];
    const open = (id: string) => g.goals.some((x) => x.id === id && !met(x, g.tally)),
      out: string[] = [];
    if (open("grow") && dt.traits.size > traits.size) out.push("larger");
    if (open("part") && dt.part?.gained) out.push("a new part");
    if (open("nucleus") && dt.took === "nucleus") out.push("a nucleus");
    if (open("together") && dt.took === "together") out.push("cells together");
    return out.length
      ? [el("span", "line-daughter-goal", `🎯 Toward your next step: ${andWords(out)}`)]
      : [];
  };
  const pick = (i: number) => {
    if (!choosing || !drop || !hand || !saga) return;
    const ds = choosing,
      chosen = ds[Math.max(0, Math.min(ds.length - 1, i))]!;
    saga.gens.push({
      pick: ds.indexOf(chosen),
      ...(chosen.graft ? { graft: chosen.graft } : {}),
      my,
      took: chosen.took,
      reasons: chosen.reasons,
      ...(hand.mated ? { mated: true } : {}),
    });
    // (Toward the step's goals: a part grown, a mating.)
    const g = saga.goal?.stage === "cell" ? saga.goal : null;
    if (chosen.part?.gained) count(g?.tally, "part");
    if (hand.mated) count(g?.tally, "mate");
    const next = divideHeld(
      drop,
      hand,
      ds.map((x) => x.traits),
      ds.indexOf(chosen),
      speedOf,
    );
    choosing = null;
    layer(null);
    if (!next) return;
    if (chosen.graft) saga.sparks = Math.max(0, (saga.sparks ?? 0) - 1);
    noises.play("split");
    juice?.divided();
    wasFull = false;
    ateSeen = next.ate;
    hand = next;
    traits = chosen.traits;
    guide.did("choose");
    hud.say(
      chosen.took === "nucleus"
        ? "Your line has a nucleus now: it can take in smaller cells"
        : chosen.took === "light"
          ? "Your line lives by light now: bask near the surface"
          : chosen.took === "together"
            ? "Your line's cells stay together now: many as one"
            : `Generation ${saga.gens.length + 1}: ${chosen.reasons[0]!.split(":")[0]!.toLowerCase()}`,
    );
    // (A new generation: its own dare, and what befalls its drop.)
    cellGen();
    void keepSaga();
  };

  /** The cell held is gone: taken, or starved. The line goes on in one of its own. */
  const lost = () => {
    if (!hand || !saga) return;
    ended = true;
    noises.play("hurt");
    saga.deaths++;
    void keepSaga();
    const how =
      hand.ended === "taken"
        ? `One of the ${hand.by ?? "hunting cells"} took your cell in`
        : "Your cell spent more than it gathered, and died";
    // (Not an end: a moment, and the line goes on in a sister or one of its own, with all the line has become.)
    hud.say(`${how}. Your line goes on.`, false);
    const banner = el("div", "line-goes-on");
    banner.append(
      el("strong", "", "Your line goes on"),
      el("br"),
      el("span", "", "as one of its own"),
    );
    hud.element.append(banner);
    window.setTimeout(() => {
      banner.remove();
      if (on && ended && !living) goOn();
    }, 2400);
  };
  const goOn = () => {
    if (!drop || !traits) return;
    // (Where one of its line is still in the drop, there; else a sister newly divided, in the drop's middle.)
    const kin = drop.cells.find((c) => c.marked && c.id !== hand?.id);
    if (kin) drop.cells.splice(drop.cells.indexOf(kin), 1);
    hand = holdDrop(
      drop,
      traits,
      speedOf(traits),
      kin ? { x: kin.x, y: kin.y } : null,
      kin ? Math.max(kin.energy, worth(traits.size) * 0.6) : null,
    );
    const goes = heldCell(drop, hand);
    if (goes) clearAbout(drop, goes.x, goes.y, ["hunter"]);
    wasFull = false;
    ateSeen = 0;
    engulfSeen = 0;
    lastAt = null;
    chased = false;
    calmFor = 0;
    ended = false;
    layer(null);
    hud.say("You go on as one of your line");
  };

  /** The cell's stage come to its end: the line together, and its world's first bodies come. */
  // —— The tribe (S6): a band of the world's people led ———————————————————————————————————————————————————————————————
  // (Its day its own, view/band.ts; the hand's orders, its children and the grain come up, view/band-led.ts. Nothing of
  // it reaches the world but the land taught to sow: the god's own act.inspire, at the hand's word, its world kept first.)

  /** A band of the most peopled land that camps put under the hand (none camping: said so). */
  const startBand = async (camp?: string) => {
    layer(null);
    const land = await d.client.query<typeof bandLand>({
        type: "line.band",
        args: camp ? { ref: camp } : {},
      }),
      info = land
        ? await d.client.query<CampNear | null>({
            type: "camp.near",
            args: { cell: land.cell, id: land.id },
          })
        : null;
    if (!land || !info) {
      layer(
        card(
          "No band camps now",
          [
            "Your world's peoples all live in villages and towns now: no band of them camps anywhere to lead. Lead one in a world that is young, from its beginning.",
          ],
          [
            key("☀️ Wake", () => void flow.wake(), true),
            ...(saga?.body ? [key("Found a new world with this line",()=>void makeItSo())] : []),
            key("📜 Your world's story", () => void openStory("story:village")),
          ],
          "help:band",
        ),
      );
      return;
    }
    if (beast) beast.leave();
    living = false;
    offered = null;
    if (micro) micro.visible = false;
    band ??= new LineBand(d.stage);
    // Open a fresh camp during gathering hours. Restored camps keep their own clock.
    band.begin({...info,hour:8}, land.grain);
    applyBetter();
    bandLand = land;
    leading = true;
    taught = false;
    settled = "";
    risen = "";
    // (A new band led: the realm a band of the line rose to before is not come back to, nor a band left before.)
    if (saga) {
      saga.led = null;
      saga.atBand = null;
    }
    bandSeen = band.band!.people.length;
    neighbourDay = -1;
    if(saga){delete saga.lastCampDay;delete saga.settlements;delete saga.raid;}
    void askNeighbours();
    // (Its way on: what a band that settles has done, before its land may be taught to sow.)
    if (saga)
      saga.goal = {
        stage: "band",
        step: 0,
        goals: bandGoals(land.grain && !land.sows),
        tally: {},
        gen: null,
      };
    ended = false;
    told = "";
    guide.stage = "band";
    document.body.dataset.scale = "ground";
    // (The words left from another stage put by: the band's own, from now.)
    const where = info.land.replace(/^The /, "the ");
    hud.say(`You lead the ${info.people}, camped in ${where}`, true);
    layer(
      stepped(
        card(
          `The ${info.people}: a band of ${info.size}`,
          [
            `You lead a band of your world's people, camped in ${where}. They live their own day: out gathering and hunting, home by dusk, asleep by night.`,
            "Tap wild game or press Hunt. Orange marks prey, turquoise marks foragers. Drag to look away. Open 🧺 Food to send foragers or follow a chase. Fed well, the band has children.",
            ...(lineWay() === "together"
              ? [
                  `✨ What your line carried: its bodies kept together (${saga?.way?.pack ?? 0} at most with one, ${saga?.way?.friends ?? 0} of other kinds), and its people keep together too: a feast for the bands about costs them a day of food, not two.`,
                ]
              : lineWay() === "hunters"
                ? [
                    `✨ What your line carried: its bodies hunted (${saga?.way?.kills ?? 0} brought down), and its people are hunters too: in a raid each of their grown stands for one and a half.`,
                  ]
                : []),
            land.sows
              ? "Your land's people sow already: their villages will come."
              : land.grain
                ? "A wild grain grows in this land. Send the gatherers to the grass for its seed: what they drop by the fire may come up."
                : "No wild grain grows in this land: its people will forage on.",
          ],
          [key("⛺ Lead them", () => layer(null))],
          "help:band",
        ),
        "band",
        [
          ["✨ You became", `the band of the ${info.people}, ${info.size} of them, that you lead`],
          ...carried("band"),
        ],
      ),
    );
  };
  /**
   * A line kept in its realm or among its stars come back to (2026-12-01; before, Go on with it left it at "now", its
   * realm and stars lost to it though the world kept them): its band's scene at its land again, the village it settled
   * and the realm it rose to, and the realm's page or the stars' opened as the goals stand.
   */
  const resumeRealm = async (): Promise<boolean> => {
    const led = saga?.led;
    if (!led) return false;
    layer(null);
    const info = await d.client
      .query<CampNear | null>({ type: "camp.near", args: { cell: led.land.cell, id: led.land.id } })
      .catch(() => null);
    if (beast) beast.leave();
    living = false;
    offered = null;
    if (micro) micro.visible = false;
    if (info) {
      band ??= new LineBand(d.stage);
      band.begin(info, led.land.grain);
    }
    bandLand = { ...led.land };
    // (Its goals the realm's or the stars' from here, as after its rise: no body's or cell's left standing under them.)
    if (saga?.goal?.stage !== "band")
      saga!.goal = { stage: "band", step: 2, goals: riseGoals(), tally: {}, gen: null };
    leading = true;
    taught = true;
    settled = led.settled;
    risen = led.risen;
    ended = false;
    told = "";
    guide.stage = "band";
    document.body.dataset.scale = "ground";
    hud.say(
      `${risen.replace(/^./, (c) => c.toUpperCase())}: your line's realm, come back to`,
      true,
    );
    await openStory(realmMet() ? "story:stars" : "story:year");
    return true;
  };
  /**
   * A line kept while its band was led come back to (2026-12-01): its band on its land again, where its people stood, on
   * the day and hour it was left, with its store, its seed, its field, homes and hall; taught or settled as it was; its
   * goals as they stood (kept with the line). A camp gone from the world meanwhile: said, and the line's cells kept.
   */
  const resumeBand = async (): Promise<boolean> => {
    const at = saga?.atBand;
    if (!at || !saga) return false;
    layer(null);
    const info = await d.client
      .query<CampNear | null>({ type: "camp.near", args: { cell: at.land.cell, id: at.land.id } })
      .catch(() => null);
    if (!info) {
      layer(card("The old camp is gone",["Your people have moved on. You can find a new camp or follow the land through history."],[key("Find a band",()=>void startBand()),key("Follow the land",()=>void openStory("story:village"),true),key("Wake",()=>void flow.wake(),true)],"help:band"));
      return true;
    }
    if (beast) beast.leave();
    living = false;
    offered = null;
    if (micro) micro.visible = false;
    band ??= new LineBand(d.stage);
    band.begin(info, at.land.grain);
    band.restore(at.band);
    applyBetter();
    bandLand = { ...at.land };
    leading = true;
    taught = at.taught;
    settled = at.settled;
    risen = "";
    bornAtVillage = at.bornAtVillage;
    metAtVillage = at.metAtVillage;
    // (Its band's goals as they stood: a body line entered again had drawn its own over them.)
    if (at.goal) saga.goal = JSON.parse(JSON.stringify(at.goal)) as GoalState;
    if (saga.goal?.stage === "band") {
      const replacement = (saga.goal.step === 2 ? riseGoals() : bandGoals(false)).find(
        (x) => x.id === "hunt",
      )!;
      saga.goal.goals = saga.goal.goals.map((x) => (x.id === "hunt" ? replacement : x));
    }
    bandSeen = band.band!.people.length;
    neighbourDay = saga.lastCampDay??band.band!.day;
    await askNeighbours();
    // (Its neighbours met before, met still.)
    for (const n of neighbours) {
      const was = saga.neighbours?.find((x) =>
        x.cell !== undefined
          ? x.cell === n.cell && x.id === n.id
          : x.people === n.people && x.land === n.land,
      );
      if (was) n.met = was.met;
    }
    ended = false;
    told = "";
    guide.stage = "band";
    document.body.dataset.scale = "ground";
    const activeRaid=neighbours.findIndex(x=>saga?.raid?.id===x.cell+"."+x.id);
    if(activeRaid>=0)raid(activeRaid,saga.raid?.plan,!!saga.raid?.defending);
    const where = info.land.replace(/^The /, "the "),
      day = (band.band?.day ?? 0) + 1;
    hud.say(
      settled
        ? `${settled}, your band's village in ${where}: come back to, day ${day}`
        : `The ${info.people} in ${where}: your band, come back to, day ${day}`,
      true,
    );
    return true;
  };
  /** What its village raises next (2026-12-02): a home, a field or its hall, chosen; the village's growth shown. */
  let placement: "home" | "field" | "hall" | null = null;
  const buildCard = () => {
    if (!band) return;
    const offers = band.buildOffers(),
      l = band.led,
      g = l?.grown(),
      b = band.band;
    const keys = offers.map((o) => {
      const k = key(`${o.icon} ${o.label}`, () => {
        const r = band!.build(o.id);
        layer(null);
        hud.say(r.words, r.good);
        if (r.good) {
          noises.play("pop");
          guide.did("build");
        }
      });
      k.disabled = !o.can;
      k.title = o.words;
      return k;
    });
    layer(
      card(
        "What does the village raise next?",
        [
          `Your village: ${g ? `${g.homes} more ${g.homes === 1 ? "home" : "homes"}, ${g.fields} more ${g.fields === 1 ? "field" : "fields"}` : ""}${l && l.hallBuilt() >= 1 ? ", its hall" : ""}; ${b?.people.length ?? 0} people, ${(b?.food ?? 0).toFixed(1)} days of food.`,
          "Choose Place to tap a site yourself, or let the village find open ground.",
          ...offers.map((o) => `${o.icon} ${o.label}: ${o.words}.`),
        ],
        [
          ...offers
            .filter((o) => o.can)
            .map((o) =>
              key("Place " + o.label, () => {
                placement = o.id;
                band!.selected = -1;
                layer(null);
                hud.say("Tap open ground within 40 m of the fire", true);
              }),
            ),
          ...keys,
          key("Not now", () => layer(null), true),
        ],
        "help:rise",
      ),
    );
  };
  // —— Sparks from its band on: what its people get better at ——————————————————————————————————————————————————————————
  /** Its band's own share of what its people got better at, put on the band led. */
  const applyBetter = () => {
    if (band?.band) band.band.better = { ...(saga?.better ?? {}) };
  };
  /** Sparks earned by its people's deeds: so many, and for what, told. */
  const earnSparks = (n: number, why: string) => {
    if (!saga || n <= 0) return;
    saga.sparks = (saga.sparks ?? 0) + n;
    hud.say(
      `✨ ${n} ${n === 1 ? "spark" : "sparks"} earned: ${why}. Spend them on what your people get better at (its goals' page)`,
      true,
    );
  };
  /** Each goal of its band's step met earns a spark, once. */
  const earnBand = () => {
    const g = saga?.goal?.stage === "band" ? saga.goal : null;
    if (!g || !saga) return;
    const at = `band${g.step}`,
      now = g.goals.filter((x) => met(x, g.tally)).length,
      had = (saga.earned ??= {})[at] ?? 0;
    if (now <= had) return;
    saga.earned[at] = now;
    earnSparks(now - had, now - had === 1 ? "a goal of its band met" : "goals of its band met");
  };
  /** What its people may get better at, at each stage: its band's and village's crafts, its realm's counsel. */
  const BETTER: readonly {
    id: "hunt" | "gather" | "build" | "sow" | "counsel";
    icon: string;
    label: string;
    words: string;
    realm: boolean;
  }[] = [
    {
      id: "hunt",
      icon: "🏹",
      label: "Hunters",
      words: "a third more meat home from each kill",
      realm: false,
    },
    {
      id: "gather",
      icon: "🧺",
      label: "Gatherers",
      words: "a third more food in each armful",
      realm: false,
    },
    {
      id: "build",
      icon: "🔨",
      label: "Builders",
      words: "homes and its hall raised a third sooner",
      realm: false,
    },
    {
      id: "sow",
      icon: "🌾",
      label: "Sowers",
      words: "a third more from each harvest and field",
      realm: false,
    },
    {
      id: "counsel",
      icon: "📜",
      label: "Counsel",
      words: "its realm may give one word more each year",
      realm: true,
    },
  ];
  /** How good its people may get at each: twice at a band's crafts, three times at a realm's counsel. */
  const betterMost = (b: { realm: boolean }) => (b.realm ? 3 : 2);
  /**
   * The choice card of its sparks (2026-12-01): what its people get better at, each a spark, twice at most; its band's
   * and village's crafts while a band is led, its realm's counsel once it rules. Its effect is said, and seen: its store
   * fuller, its homes up sooner, its council's words.
   */
  const betterCard = () => {
    if (!saga || (saga.sparks ?? 0) < 1) return;
    const sparks = saga.sparks ?? 0,
      realmNow = !leading || !!risen,
      better = (saga.better ??= {}),
      keys = BETTER.filter((b) => b.realm === realmNow).map((b) => {
        const n = better[b.id] ?? 0,
          k = key(`${b.icon} ${b.label}${n ? ` (${n})` : ""} · ✨1`, () => {
            better[b.id] = n + 1;
            saga!.sparks = Math.max(0, (saga!.sparks ?? 0) - 1);
            applyBetter();
            noises.play("pop");
            void keepSaga();
            hud.say(
              `${b.icon} Its people are better ${b.label.toLowerCase()} now: ${b.words}`,
              true,
            );
            if ((saga!.sparks ?? 0) > 0) betterCard();
            else layer(null);
          });
        k.disabled = n >= betterMost(b);
        k.title = n >= betterMost(b) ? "As good as it can be" : b.words;
        return k;
      });
    layer(
      card(
        "What do your people get better at?",
        [
          `✨ ${sparks} ${sparks === 1 ? "spark" : "sparks"}, earned by your people's deeds (each goal met, each step and age earned). Each spent makes them better at one thing (${realmNow ? "three times" : "twice"} at most):`,
          ...BETTER.filter((b) => b.realm === realmNow).map(
            (b) =>
              `${b.icon} ${b.label}${better[b.id] ? ` (${better[b.id]} of ${betterMost(b)})` : ""}: ${b.words}.`,
          ),
        ],
        [...keys, key("Not now", () => layer(null), true)],
        realmNow ? "help:story" : "help:band",
      ),
    );
  };
  /** The sparks' line on a goals page: how many, what its people are better at, and the card. */
  const sparkFacts = (realmNow: boolean): HTMLElement[] => {
    const better = saga?.better ?? {},
      got = BETTER.filter((b) => (better[b.id] ?? 0) > 0).map(
        (b) => `${b.icon} ${b.label} ${better[b.id]}`,
      ),
      k = el(
        "button",
        "line-link line-spend-sparks",
        "✨ Spend them: what your people get better at ›",
      );
    // (Nothing left this stage could be the better at: said so, the key held.)
    const open = BETTER.some((b) => b.realm === realmNow && (better[b.id] ?? 0) < betterMost(b));
    k.onclick = () => betterCard();
    k.disabled = (saga?.sparks ?? 0) < 1 || !open;
    return [
      fact(
        "✨ Sparks",
        `${saga?.sparks ?? 0}: one for each goal met, two for each step earned${realmNow ? ", one for each age ruled" : ""}.${got.length ? ` Better at: ${got.join(", ")}.` : ""}${open ? "" : " Its people are as good as they can be at all this stage offers: sparks are kept."}`,
      ),
      k,
    ];
  };
  /** The band led, as it stands, kept with the line (not yet risen: a realm is come back to by `led`). */
  const keepBand = () => {
    if (!saga || !leading || !band || !bandLand || risen) return;
    const kept = band.keep();
    if (kept)
      saga.atBand = {
        land: { ...bandLand },
        taught,
        settled,
        band: kept,
        bornAtVillage,
        metAtVillage,
        ...(saga.goal?.stage === "band"
          ? { goal: JSON.parse(JSON.stringify(saga.goal)) as GoalState }
          : {}),
      };
  };
  const foodButton = el("button", "line-food", "🧺 Food");
  foodButton.hidden = true;
  const orders = el("div", "line-orders"),
    workerButton = el("button", "", "Gatherer"),
    recallButton = el("button", "", "Recall"),
    releaseButton = el("button", "", "×");
  releaseButton.setAttribute("aria-label", "Clear selection");
  orders.hidden = true;
  orders.append(workerButton, recallButton, releaseButton);
  hud.foot.append(foodButton, orders);
  const workerHint = () => hud.say("Tap grass to gather · tap the name to cycle workers", true);
  workerButton.onclick = () => {
    if (!band?.band) return;
    if (placement) {
      placement = null;
      buildCard();
      return;
    }
    if (band.chooseWorker()) workerHint();
    else hud.say("No free gatherers right now", false);
  };
  releaseButton.onclick = () => {
    placement = null;
    if (band) band.selected = -1;
  };
  let orderVersion = 0;
  const saveOrder = () => {
    const version = ++orderVersion;
    orders.dataset.saved = "pending";
    void d.checkpoint().then((ok) => {
      if (version !== orderVersion) return;
      orders.dataset.saved = ok ? "yes" : "no";
      if (!ok && on) hud.say("Changes active, but saving failed", false);
    });
  };
  recallButton.onclick = () => {
    const p = band?.worker();
    if (!p?.order) return;
    p.order.back = true;
    hud.say("Returning to camp", true);
    saveOrder();
  };
  const foodCard = () => {
    if (!leading || !band?.band || !band.led || !band.meadow) return;
    const camp = band,
      b = band.band,
      l = band.led,
      target = band.target(),
      hour = band.hour();
    const finish = (words: string, good: boolean) => {
      layer(null);
      hud.say(words, good);
      if (good) {
        guide.did("hunt");
        noises.play("pop");
      }
    };
    const hunt = key(b.quarry >= 0 ? "🎯 Follow chase" : "🏹 Hunt", () => {
      const r = camp.hunt();
      finish(r.words, r.good);
    });
    hunt.disabled =
      !target ||
      !!b.kill ||
      !!b.going ||
      hour < 7.5 ||
      hour >= 18 ||
      !b.people.some((p) => p.hunter);
    const meadow = band.meadow;
    const candidates = meadow.beasts
      .filter((q) => {
        const k = meadow.kinds[q.kind]!;
        return (
          !k.tame &&
          ["graze", "browse", "peck"].includes(k.feed) &&
          (!l.herd || k.lineage === l.herd.lineage) &&
          Math.hypot(q.x - b.camp.x, q.z - b.camp.z) <= 46
        );
      })
      .sort(
        (a, c) =>
          Math.hypot(a.x - b.camp.x, a.z - b.camp.z) - Math.hypot(c.x - b.camp.x, c.z - b.camp.z),
      );
    const animal = candidates[0],
      herd = l.herd;
    const feed = key(animal ? "Feed " + meadow.kinds[animal.kind]!.name : "Feed herd", () => {
      if (!animal) return;
      const why = l.tend(b, meadow, animal.id);
      layer(null);
      hud.say(
        why ??
          (l.herd!.feeds === 2
            ? "Herd tamed · hunters will spare it"
            : "Trust gained · feed this species again tomorrow"),
        !why,
      );
      if (!why) saveOrder();
    });
    feed.disabled = !animal || herd?.day === b.day || b.food < 1 || !!b.going;
    const fishWhy = l.fishBlocked(b, band.meadow);
    const trip = (long: boolean, fish = false) => {
      const button = key(fish ? "Fish" : long ? "🥾 Long trek" : "🧺 Forage", () => {
        const why = fish ? l.fish(b, band!.meadow!) : l.forage(b, long);
        if (!why) {
          foodButton.dataset.tripSave = "saving";
          void d.checkpoint().then((ok) => {
            foodButton.dataset.tripSave = ok ? "saved" : "failed";
          });
        }
        finish(
          why ??
            (fish
              ? "Fishers set out for seven hours"
              : long
                ? "Foragers set out for five hours"
                : "Foragers set out for two hours"),
          !why,
        );
      });
      button.disabled = fish ? !!fishWhy : !!l.tripBlocked(b, long);
      return button;
    };
    const place = target
      ? band.meadow.kinds[target.kind]!.name +
        " · " +
        Math.round(Math.hypot(target.x - b.camp.x, target.z - b.camp.z)) +
        " m from camp"
      : "No wild game within 64 m. Check again at dawn or send foragers.";
    layer(
      card(
        "Feed the band",
        [
          "Day " +
            (b.day + 1) +
            " · " +
            Math.floor(hour) +
            ":" +
            String(Math.floor((hour % 1) * 60)).padStart(2, "0") +
            " · " +
            b.food.toFixed(1) +
            " days of food in store",
          b.kill ? "Hunters are cutting up their catch." : place,
          l.tripHours > 0
            ? (l.fishing ? "Fishers return in " : "Foragers return in ") +
              l.tripHours.toFixed(1) +
              " hours."
            : (l.tripBlocked(b, false) ??
              "Forage for 2 hours for 1.25 days of food, or spend 1 day of food on a 5-hour trek for 3.5 days. Gatherer training raises both yields."),
          ...(l.tripHours ? [] : [fishWhy ?? "Fish for 7 hours for 2.75 days of food."]),
          herd && herd.feeds >= 2
            ? herd.name + " herd · 0.35 days of food each dawn while present."
            : (herd ? "Trust 1/2 · " + herd.name + ". " : "") +
              (animal
                ? "Feed on two separate days to tame. Each feeding costs half a day. Keep at least one day before feeding."
                : "No suitable herd within 46 m."),
          "One expedition a day. Return by 18:00. Hunts and trips both advance your goals.",
          lineWay() === "together"
            ? "Social lineage · Feasts cost one day of food."
            : l.trips >= 2
              ? "Shared stores · Feasts cost one day of food."
              : "Shared stores · " + l.trips + "/2 trips. Unlock one-day feasts.",
          "Founding council · " +
            (l.trips ? "✓" : "○") +
            " Gather and " +
            (b.kills ? "✓" : "○") +
            " hunt to earn an extra council order each year when your village rises.",
        ],
        [
          hunt,
          trip(false),
          trip(true),
          trip(false, true),
          ...(herd && herd.feeds >= 2 ? [] : [feed]),
          key("Back", () => layer(null), true),
        ],
        "help:band",
      ),
    );
  };
  foodButton.onclick = foodCard;
  const leaveBand = () => {
    closeRaidControls();
    foodButton.hidden = true;
    placement = null;
    orders.hidden = true;
    band?.leave();
    leading = false;
    bandLand = null;
  };
  const bandFrame = (dt: number) => {
    if(activeBattle&&activeBattle.r===saga?.raid)return fightFrame(dt);
    if (!band) return;
    const paused = hud.modal || ended;
    if (!paused) {
      const press = hud.takePressed()[0];
      if (press !== undefined) {
        const r = band.act(press),
          g = saga?.goal?.stage === "band" ? saga.goal : null,
          left = g ? g.goals.filter((x) => x.id !== "sprout" && !met(x, g.tally)) : [];
        if (r === "food") foodCard();
        else if (r === "settle") void settle();
        else if (r === "rise" && left.length)
          hud.say(`Before its leaders rule: ${andWords(left.map((x) => bare(x.words)))}`, false);
        else if (r === "rise") void rise();
        else if (r === "sow" && left.length)
          hud.say(`Before your land can sow: ${andWords(left.map((x) => bare(x.words)))}`, false);
        else if (r === "sow") sowCard();
        else if (r === "build") buildCard();
        else {
          if (r.good && /hunters go/.test(r.words)) guide.did("hunt");
          hud.say(r.words, r.good);
          if (r.good) noises.play("pop");
        }
      }
      band.stick = hud.stick();
      if (band.stick.x || band.stick.y) moved = true;
    } else hud.takePressed();
    band.zoom=hud.zoom;
    band.frame(dt, paused || hud.modal);
    const provisions = band.led?.pendingMeals ?? 0;
    if (band.led) band.led.pendingMeals = 0;
    if (provisions && saga?.goal?.stage === "band") count(saga.goal.tally, "hunt", provisions);
    if (!paused) neighboursDay();
    if(activeBattle&&activeBattle.r===saga?.raid)return;
    if (!paused) earnBand();
    // (Kept as it goes, as a cell's line is: a page closed mid-day comes back to that day.)
    if (!paused && !running && (provisions || performance.now() - keptAt > KEEP_EVERY)) {
      keepBand();
      void keepSaga();
    }
    // (What came to pass, told as it comes: the last of a frame's.)
    const news = band.news.splice(0);
    if (news.length) {
      const last = news.at(-1)!;
      hud.say(last, !/died/.test(last));
      if (/child is born/.test(last)) {
        hud.pop();
        noises.play("grow");
      }
      if (/died/.test(last)) noises.play("loss");
      if (/come up/.test(last)) {
        noises.play("pop");
        guide.did("seed");
        if (guide.first("sprouted"))
          hud.say("The seed came up! Press 🌱 Sow to teach your land to sow", true);
      }
    }
    const now = performance.now();
    if (now - hudAt >= HUD_EVERY) {
      hudAt = now;
      bandChrome();
    }
  };
  const bandChrome = () => {
    if (!band?.band || !band.info || !band.led) return;
    const b = band.band,
      l = band.led,
      st = band.strip()!;
    if (saga && bandLand)
      saga.tribe = {
        people: band.info.people,
        land: band.info.land,
        cell: bandLand.cell,
        size: b.people.length,
        born: l.born,
        sprouted: !!l.sprouted,
        taught,
      };
    // Hunts and trips are counted on completion. Read the remaining goals from camp.
    const g = saga?.goal?.stage === "band" ? saga.goal : null;
    if (g && g.step === 0) {
      if (neighboursAsked && !neighbours.length) g.tally.met = 1;
      g.tally.born = l.born;
      g.tally.seed = l.seed.length ? 1 : 0;
      g.tally.sprout = l.sprouted ? 1 : 0;
    } else if (g && g.step === 2) {
      // Children born since the village was founded and the progress of its hall.
      g.tally.grew = l.born - bornAtVillage;
      g.tally.hall = l.hallBuilt() >= 1 ? 1 : 0;
      const grown = l.grown();
      g.tally.grow = grown.homes + grown.fields;
      // (One more neighbour bound to its village, feasted or raided: either way on; none left to meet, met.)
      const metNow = neighbours.filter((n) => n.met).length;
      g.tally.bind =
        metNow > metAtVillage || (neighboursAsked && metNow >= neighbours.length) ? 1 : 0;
    } else if (g) {
      // (Settling: camped by its grain once, its homes raised, its harvest reaped.)
      g.tally.camp = Math.max(g.tally.camp ?? 0, l.settledAt(b) ? 1 : 0);
      g.tally.homes = l.homesDone().done;
      g.tally.reap = l.field?.reaped ? 1 : 0;
    }
    const ready = !g || allMet(g.goals, g.tally),
      settling = (!!g && g.step === 1 && !settled) || (!!g && g.step === 2 && !risen);
    hud.head(
      `The ${band.info.people} · your band`,
      band.info.land,
      settling
        ? goalsThrough(g.goals, g.tally) * 0.95
        : taught
          ? 1
          : g
            ? goalsThrough(g.goals, g.tally) * 0.95
            : 0,
      settling
        ? g.step === 2
          ? ready
            ? "✨ Earned: 👑 Rise, and its leaders rule the lands about"
            : goalLine("Its realm", g)
          : ready
            ? "✨ Earned: 🏘️ Settle, and its first village is founded"
            : goalLine("Their first village", g)
        : taught
          ? risen
            ? `${risen}: 📜 rule its years from your line's story`
            : settled
              ? `Its first village: ${settled}. 📜 See your line's story`
              : "Your land sows: 🏠 settle your band by its grain"
          : g && !ready
            ? goalLine("Sowing", g)
            : l.sprouted
              ? "✨ Earned: 🌱 Sow, and teach your land to sow"
              : "Your band forages on",
    );
    hud.goals(g && (!taught || settling) ? chipsOf(g.goals, g.tally) : []);
    hud.toward(null);
    hud.cell(st.words, st.full);
    // (Sow only once its goals are met: before, it says what is left.)
    foodButton.hidden = false;
    orders.hidden = false;
    const worker = band.worker();
    releaseButton.hidden = !worker && !placement;
    recallButton.hidden = !worker?.order || worker.order.back;
    const workerLabel = placement
      ? "Place " + placement
      : worker
        ? (worker.name || "Worker " + worker.id) +
          " · " +
          (worker.order?.back ? "homeward" : worker.doing)
        : "Gatherer";
    if (workerButton.textContent !== workerLabel) workerButton.textContent = workerLabel;
    const label = l.tripHours > 0 ? "🧺 " + Math.ceil(l.tripHours) + "h" : "🧺 Food";
    if (foodButton.textContent !== label) foodButton.textContent = label;
    const offers = band.offers(),
      left = g ? g.goals.filter((x) => !met(x, g.tally)) : [];
    if (offers[3] && left.length && (offers[3].label === "Sow" || offers[3].label === "Rise"))
      offers[3] = {
        ...offers[3],
        can: false,
        words: `First: ${andWords(left.map((x) => bare(x.words)))}`,
      };
    hud.offers(offers);
    hud.health(1, 0);
    hud.hintWords(moved ? "" : "Tap a worker or wild game · pinch to zoom");
  };
  /** Teaching the land to sow: what it does said first; the world kept, then taught. */
  const sowCard = () => {
    if (!bandLand || !band?.info || taught) return;
    layer(
      card(
        "Teach your land to sow?",
        [
          `Your band has seen wild grain come up where it dropped seed by the fire. Taught, the people of ${band.info.land} sow: in their own time they settle, and their first village is founded in its turn.`,
          "This changes your world, as the god's Inspire does: it is kept first in your saves, as it is now.",
        ],
        [key("Not yet", () => layer(null), true), key("🌱 Teach it", () => void teach())],
        "help:band",
      ),
    );
  };
  const teach = async () => {
    if (!bandLand || taught) return;
    const params = new URLSearchParams(location.search),
      universe = params.get("universe") ?? "earth",
      seed = params.get("seed") ?? "first light";
    await d.client.save(`${universe}:${seed}:before your band sowed`).catch(() => undefined);
    const r = await d.client
      .command("act.inspire", { cell: bandLand.cell, sign: 1, years: 1 })
      .catch((e: unknown) => ({ ok: false, error: String(e) }));
    const ok = (r as { ok?: boolean }).ok !== false;
    taught = ok;
    if (ok) guide.did("sow");
    const keys = ok
      ? [
          key("🏠 Settle them by their grain", () => startSettling(), true),
          key("📜 Your line's story", () => void openStory("story:village")),
        ]
      : [
          key("Stay with the band", () => layer(null), true),
          key("📜 Your line's story", () => void openStory("story:village")),
        ];
    if (!ok) {
      layer(
        card(
          "Your land could not be taught",
          [`${(r as { error?: string }).error ?? "It was turned back."}`],
          keys,
          "help:band",
        ),
      );
      return;
    }
    // (The band's stage done: its payoff, what the band came to, and the step it took for its people.)
    const tribe = saga?.tribe;
    noises.play("rise");
    layer(
      stepPayoff(
        "settling",
        "Your land sows",
        null,
        [
          ["Its band", `${tribe?.size ?? 0} people`],
          ["Born to it", `${tribe?.born ?? 0}`],
          ["Its land", band?.info?.land ?? "your land"],
          [
            "✨ You became",
            `the people of ${(band?.info?.land ?? "your land").replace(/^The /, "the ")}, who sow`,
          ],
          ...carried("settling"),
        ],
        [
          `The people of ${(band?.info?.land ?? "your land").replace(/^The /, "the ")} sow now. Settle your band by its grain: walk it there, raise its homes and reap its first harvest. Then the years go on to meet it, and its first village is founded.`,
          "Your world as it was before is kept in your saves.",
        ],
        keys,
        "help:band",
      ),
    );
  };

  /** Settling (2026-11-30): the band taught to sow is led to its grain, raises its homes and reaps its first harvest. */
  /** How many years the world is let run, at most, to meet a band settled (one in the worlds measured), or risen (17). */
  const SETTLE_YEARS = 40,
    RISE_YEARS = 80;
  const startSettling = () => {
    layer(null);
    if (!band?.led || !saga) return;
    band.led.settling = true;
    // (Its seed come up and its land taught, by play or the god's hand: those lessons are behind it.)
    guide.did("seed");
    guide.did("sow");
    saga.goal = { stage: "band", step: 1, goals: settleGoals(), tally: {}, gen: null };
    earnSparks(2, "its land taught to sow");
    hud.say("Walk your band to its grain: look at its stalks, then 🚶 Walk on", true);
    betterCard();
  };
  /**
   * Settled for good: the years go on to meet the band, a year at a time, until its land's first village is founded (the
   * world's own rule for where and when, sim/population/systems.ts settleYear; its name in its land's tongue). Nothing of
   * the world is done by it but the years passing, as ☀️ Wake would pass them.
   */
  const settle = async () => {
    if (!band?.info || !bandLand || running || settled) return;
    running = true;
    const args = storyArgs(),
      progress = card("Years pass…", ["Your people settle by their grain."], [], "help:band"),
      words = progress.querySelector("p")!;
    layer(progress);
    let years = 0,
      w: LineStory | null = null;
    try {
      const pace = yearPace(progress);
      while (years < SETTLE_YEARS && await pace(() => !on)) {
        await passOne();
        years++;
        w = await d.client.query<LineStory | null>({ type: "line.story", args });
        words.textContent = `The year ${w?.year ?? yearNow()}: ${years} ${years === 1 ? "year" : "years"} passed. Your people settle by their grain.`;
        if (w?.village) break;
      }
    } finally {
      running = false;
    }
    storyWorld = w ?? storyWorld;
    const v = w?.village;
    if (!v) {
      layer(
        card(
          "Not founded yet",
          [
            `${years} years on, ${band.info.land.replace(/^The /, "the ")} has no village yet: ${w && w.waiting > 1 ? `${w.waiting.toLocaleString("en")} lands that sow wait for their first` : "its people have not built one"}. Settle again to let more years pass.`,
          ],
          [key("Stay with the band", () => layer(null), true)],
          "help:band",
        ),
      );
      return;
    }
    settled = v.name;
    guide.did("village");
    noises.play("rise");
    void d.checkpoint();
    layer(
      stepPayoff(
        "rising",
        `${v.name}: their first village`,
        null,
        [
          ["Founded", `the year ${v.founded}, ${years} ${years === 1 ? "year" : "years"} on`],
          ["Its people", v.people.toLocaleString("en")],
          ["Homes your band raised", `${band.led?.homesDone().done ?? 0}`],
          ["Its land", band.info.land],
          ["✨ You became", `the village of ${v.name}`],
          ...carried("village"),
        ],
        [
          `Your band settled by its grain, and its people after it: they call their village ${v.name}, in their own tongue.`,
          "Its market town and its realm come of its land: 📜 your line's story follows them.",
        ],
        [
          key("👑 Lead its rise", () => startRising(), true),
          key("📜 Your line's story", () => void openStory("story:village")),
        ],
        "help:band",
      ),
    );
  };
  /** Its village founded (2026-11-30): its people rise to rule the lands about, its leaders' hall raised by the band. */
  const startRising = () => {
    layer(null);
    if (!band?.led || !saga) return;
    band.led.settling = false;
    band.led.rising = true;
    // (Come by the god's hand, its walk to its grain and its homes not played: as one played to it has them.)
    if (band.band && band.meadow) band.led.settledByHand(band.band, band.meadow);
    for (const id of ["seed", "sow", "village"] as const) guide.did(id);
    bornAtVillage = band.led.born;
    metAtVillage = neighbours.filter((n) => n.met).length;
    saga.goal = { stage: "band", step: 2, goals: riseGoals(), tally: {}, gen: null };
    earnSparks(2, "its village founded");
    hud.say("Lead its rise: hunt, grow its village and raise its leaders' hall (🏗️ Build)", true);
    betterCard();
  };
  /**
   * Risen: the years go on to meet it, a year at a time, until a realm holds its land (the world's own rule: a market
   * town's leaders come to rule the lands about, sim/polity/polity.ts; or a realm beside it takes the land in). Its year
   * is then the player's to rule (story:year). Nothing of the world is done but the years passing.
   */
  const rise = async () => {
    if (!band?.info || !bandLand || running || risen) return;
    running = true;
    const args = storyArgs(),
      progress = card(
        "Years pass…",
        ["Its leaders come to rule the lands about."],
        [],
        "help:band",
      ),
      words = progress.querySelector("p")!;
    layer(progress);
    let years = 0,
      w: LineStory | null = null;
    try {
      const pace = yearPace(progress);
      while (years < RISE_YEARS && await pace(() => !on)) {
        await passOne();
        years++;
        w = await d.client.query<LineStory | null>({ type: "line.story", args });
        words.textContent = `The year ${w?.year ?? yearNow()}: ${years} ${years === 1 ? "year" : "years"} passed. ${w?.town ? `${w.town.name} is its market town; its` : "Its"} leaders come to rule the lands about.`;
        if (w?.realm) break;
      }
    } finally {
      running = false;
    }
    storyWorld = w ?? storyWorld;
    const realm = w?.realm;
    if (!realm) {
      layer(
        card(
          "No realm yet",
          [
            `${years} years on, no realm holds ${band.info.land.replace(/^The /, "the ")}: ${w?.town ? `its market town, ${w.town.name}, rules no lands about yet` : "it has no market town yet to rule from"}. Rise again to let more years pass.`,
          ],
          [key("Stay with the band", () => layer(null), true)],
          "help:band",
        ),
      );
      return;
    }
    risen = realm.name;
    guide.did("realm");
    noises.play("rise");
    if (saga && bandLand) {
      saga.led = { land: { ...bandLand }, settled, risen, ref: realm.ref };
      saga.atBand = null;
    }
    const foundingCouncil = !!(
      saga &&
      band.led?.trips &&
      band.band?.kills &&
      !saga.earned?.foundingCouncil &&
      (saga.better?.counsel ?? 0) < 3
    );
    if (saga && foundingCouncil) {
      (saga.earned ??= {}).foundingCouncil = 1;
      (saga.better ??= {}).counsel = (saga.better.counsel ?? 0) + 1;
    }
    earnSparks(2, "its realm risen");
    void d.checkpoint();
    layer(
      stepPayoff(
        "realm",
        realm.name.replace(/^./, (c) => c.toUpperCase()),
        null,
        [
          ["Risen", `the year ${realm.founded}, ${years} ${years === 1 ? "year" : "years"} on`],
          ["Ruled by", realm.ruler],
          ["Its lands", `${realm.lands}`],
          ["Its seat", w?.town?.name ?? w?.village?.name ?? band.info.land],
          ["✨ You became", `${realm.name}, ruled by ${realm.ruler}`],
          ...(foundingCouncil
            ? [
                [
                  "Founding council",
                  "Hunters and foragers both have a voice. Give one extra order each year.",
                ] as [string, string],
              ]
            : []),
          ...carried("realm"),
        ],
        [
          `Your band's village grew into a people with a seat of rule: ${realm.name} holds its land.`,
          "Its years are yours to rule now: give its council's word, a year at a time.",
        ],
        [
          key("👑 Rule its year", () => void openStory("story:year"), true),
          key("Stay with the band", () => layer(null)),
        ],
        "help:band",
      ),
    );
  };

  // —— The line's story (S7): six pages, its cell to the realm its band's land became part of ——————————————————————
  const storyNow = (): StoryOf => {
    const s = saga;
    return {
      cell: s?.gens.length
        ? { gens: s.gens.length, way: wayWord(traits ?? s.first), my: s.gens[0]?.my ?? s.my }
        : null,
      bodies: (s?.bodies ?? []).map((b) => ({
        name: b.name,
        way: b.way,
        mass: massText(b.mass),
        my: b.my,
      })),
      band: s?.tribe ?? null,
      world: storyWorld,
      stars: storyStars,
      council: storyCouncil,
      year: {
        said: s?.realm?.year === yearNow() ? s.realm.said : null,
        // (Words more this year, by its counsel.)
        more:
          s?.realm?.year === yearNow() && s.realm.said
            ? Math.max(0, 1 + (s.better?.counsel ?? 0) - (s.realm.words ?? 1))
            : 0,
        last: s?.realm?.last ?? [],
        fell: !!risen && !storyWorld?.realm,
      },
      hand: s?.hand ?? [],
      neighbours: s?.neighbours ?? [],
      starMet: s?.starMet ?? [],
    };
  };
  /**
   * The world's time as last known: the host's status, or where the last year let pass came to, whichever is later. The
   * status is told only now and then: a year let pass from it again and again asked the same year each time, and nothing
   * passed (an age of "300 years" was a year, 2026-11-30).
   */
  let passedTo = 0;
  const timeNow = () => Math.max(d.client.status?.t ?? 0, passedTo);
  /** A year let pass, from where the world stands: its time after. */
  const passOne = async (): Promise<number> => {
    const r = await d.client.advance(timeNow() + YEAR);
    passedTo = Math.max(passedTo, r.t);
    return r.t;
  };
  const yearNow = () => Math.floor(timeNow() / YEAR);
  /** The story opened at a page, what came of the band's land asked of the world first. */
  const openStory = async (at: string = STORY[0]) => {
    guide.did("story");
    const cell = storyCell ?? saga?.tribe?.cell ?? bandLand?.cell;
    // (No band led: the story follows the world's people from their cradle, and says so.)
    const args = cell === undefined ? {} : { ...storyArgs(), cell };
    [storyWorld, storyStars] = await Promise.all([
      d.client.query<LineStory | null>({ type: "line.story", args }),
      d.client.query<LineStars | null>({ type: "line.stars", args }),
    ]);
    // (Its realm's council this year, C1: what it could build, whom court, whom fight, read off the world.)
    const realm = storyWorld?.realm;
    storyCouncil = realm
      ? await councilOf(
          d.client,
          realm.ref,
          realm.ruler,
          storyWorld?.town?.ref ?? storyWorld?.village?.ref ?? null,
        )
      : null;
    layer(null);
    // (At the stars, the guide's lessons are its: choose where a ship goes, see it come down, settle worlds.)
    if (at === "story:stars" && storyStars?.realm && !storyStars.wants.length && realmMet())
      guide.stage = "stars";
    openPage(at);
  };
  /** Out of the mode to the god game's own page of a thing of the world: its village, town or realm. */
  const goSee = (text: string, ref: string) => {
    const b = el("button", "line-link", text);
    b.onclick = () => void flow.wake().then(() => d.open(ref));
    return b;
  };

  /** The realm's next ship asked toward a star (S8): the world's own `space.ask`, said back, the page read again. */
  const sendShip = (text: string, realm: string, star: string | null) => {
    const b = el("button", "line-link", text);
    b.onclick = async () => {
      const r = await d.client
        .command("space.ask", { realm, star })
        .catch((e: unknown) => ({ ok: false, error: String(e) }));
      if ((r as { ok?: boolean }).ok !== false && star) guide.did("ask");
      hud.say(
        (r as { ok?: boolean }).ok === false
          ? `It was turned back: ${(r as { error?: string }).error ?? ""}`
          : star
            ? "Asked: its next ship sails there, when the realm can send one."
            : "The ask taken back: its next ship sails where the realm chooses.",
      );
      await openStory("story:stars");
    };
    return b;
  };

  /** The realm's year (C1): a council's choice made by its own command, or the year let pass and what it came to told. */
  // —— Its stars played: the map, a star picked, the years let pass until a ship sails or comes down ————————————————
  /** A world a ship comes down on, drawn as the god game's pages draw one. */
  const worldPicture = (portrait: NonNullable<LineStars["stars"][number]["lands"]>["portrait"]) => {
    const c = document.createElement("canvas");
    c.className = "line-landing-pic";
    drawPortrait(c, portrait, 72, 72, 0);
    return c;
  };
  const space = {
    trade: (c: Council, year: number) => {
      const data = saga!;
      const caravan = data.caravan ?? { cash: 8, body: 0, load: 0, profit: 0 };
      return tradePanel(c, year, caravan, (reward) => {
        if (data !== saga) return;
        data.caravan = caravan;
        if (reward) earnSparks(1, "your first profitable trading circuit");
        saveOrder();
      });
    },
    outpost: (sh: LineStars["ships"][number]) => {
      const data = saga!,
        id = "site:" + sh.star + ":" + sh.land;
      const post = structuredClone(sh.surface??data.outposts?.[id] ?? newPost()),realm=storyStars?.realm?.ref;
      return outpost(sh, post, (earned) => {
        if (saga !== data) return;
        (data.outposts ??= {})[id] = post;
        if(post.landed&&post.survey){
          Object.assign(sh,{terraformed:Math.min(1,(sh.terraformed??0)+improvement(post.sites)-improvement(sh.surface?.sites??[])),surface:structuredClone(post)})
        }
        if (earned) {
          data.sparks = (data.sparks ?? 0) + 1;
          noises.play("rise");
        }
        saveOrder();
      },async sites=>{
        if(data!==saga)return false;
        const result=await d.client.command("space.surface",{realm,land:sh.land,star:sh.star,sites}).catch(()=>({ok:false}))
        return (result as {ok?:boolean}).ok!==false
      });
    },
    chart:(st:LineStars)=>flightDeck(st,saga!.scout??={x:0,y:0,z:0},<T>(star?:string)=>d.client.query<T>({type:"line.sky",args:star?{star}:{}}),saveOrder,async(ship,target)=>{
      const r=await d.client.command("space.divert",{land:ship.land,realm:st.realm?.ref,star:ship.star,target}).catch(()=>({ok:false}))
      if((r as {ok?:boolean}).ok===false)return false
      saveOrder();await openStory("story:stars");hud.say("Course changed · new arrival year on the ship manifest");return true
    }),
    map: (st: LineStars) => {
      const box = el("div", "line-star-box");
      box.append(
        starMap(
          st,
          pickedStar,
          (ref) => {
            pickedStar = ref;
            noises.play("pop");
            openPage("story:stars");
          },
          (land) => void boardShip(land),
        ),
      );
      return box;
    },
    get picked() {
      return pickedStar;
    },
    landing: (st: LineStars, star: string) => {
      const lands = st.stars.find((x) => x.ref === star)?.lands;
      if (!lands) return null;
      const box = el("div", "line-landing");
      const globe = worldPicture(lands.portrait),
        spin = el("button", "line-rotate");
      let turn = 0;
      spin.setAttribute("aria-label", "Rotate destination world");
      const rotate = () => drawPortrait(globe, lands.portrait, 104, 104, turn);
      spin.onclick = () => {
        turn += Math.PI;
        rotate();
      };
      rotate();
      spin.append(globe, el("small", "", "↻ Rotate"));
      const p = lands.portrait;
      if (p.kind === "world") {
        const scan = el("details", "line-scan");
        scan.append(
          el("summary", "", "Surface scan"),
          el(
            "span",
            "",
            [
              p.air ? "Atmosphere" : "Airless",
              p.sea > 0 ? "Seas" : "Dry surface",
              p.ice > 0 ? "Polar ice" : "Ice-free",
            ].join(" · "),
          ),
        );
        box.append(scan);
      }
      box.append(spin, el("span", "", `Where a ship would come down: ${lands.words}`));
      return box;
    },
    run: (text: string) => {
      const b = el("button", "line-link line-link-go", text);
      b.onclick = () => void runUntil();
      return b;
    },
    ride: (text: string, land: string) => {
      const b = el("button", "line-link line-link-go", text);
      b.onclick = () => void boardShip(land);
      return b;
    },
    verb: (v: LineStars["verbs"][number], can: boolean) => {
      const b = el("button", "line-link", can ? "Do it" : "It cannot be done now");
      b.disabled = !can;
      b.onclick = () => void shipWord(v);
      return b;
    },
  };
  /**
   * A ruler's word toward a ship (2026-12-01): the world's own "reign.ship", paid for as the page said; then the stars read
   * again, its way to a ship (and the goal's bar) the further on.
   */
  const shipWord = async (v: LineStars["verbs"][number]) => {
    const st = storyStars;
    if (ruling || running || !st?.realm || !st.ruler || !saga) return;
    ruling = true;
    try {
      await keepBeforeRule();
      const before = st.path.done / Math.max(1, st.path.of),
        r = await d.client
          .command("reign.ship", { realm: st.realm.ref, ruler: st.ruler, ...v.args })
          .catch((e: unknown) => ({ ok: false, error: String(e) }));
      const ok = (r as { ok?: boolean }).ok !== false;
      if (ok) {
        noises.play("pop");
        hud.pop();
        guide.did("rule");
        const ruled = (saga.ruled ??= { words: 0, kinds: [], years: 0 });
        ruled.words++;
        if (!ruled.kinds.includes("ship")) ruled.kinds.push("ship");
        saga.realm = {
          ...saga.realm!,
          year: yearNow(),
          said: v.label.replace(/^./, (c) => c.toLowerCase()),
        };
        void keepSaga();
      }
      await openStory("story:stars");
      const now = storyStars?.path
        ? storyStars.path.done / Math.max(1, storyStars.path.of)
        : before;
      hud.say(
        ok
          ? `Done: ${v.label.replace(/^./, (c) => c.toLowerCase())}. ${now > before ? `Its way to a ship: ${Math.round(100 * before)}% → ${Math.round(100 * now)}%.` : storyStars?.wants.length === 0 ? "It lacks nothing now." : `${v.effect.replace(/^./, (c) => c.toUpperCase())}.`}`
          : `It was turned back: ${(r as { error?: string }).error ?? ""}`,
        !ok,
      );
    } finally {
      ruling = false;
    }
  };
  let running = false,
    stopRun = false;
  /** A card of the stars' stage: opened with the stars' own top and sky over it (H1), not the stage left under it. */
  const starsLayer = (e: HTMLElement) => {
    e.classList.add("line-at-stars");
    layer(e);
  };
  /** The years let pass, a year at a time, until the realm's next ship sails (or Stop). */
  const runUntil = async () => {
    const before = storyStars;
    if (running || !before?.realm || !saga) return;
    running = true;
    stopRun = false;
    await keepBeforeRule();
    const sailed = new Set(before.ships.map((s) => s.land)),
      most = 150,
      args = storyArgs(),
      progress = card(
        "Years pass…",
        ["Your realm readies its ship."],
        [key("Stop", () => (stopRun = true), true)],
        "help:stars",
      ),
      line = progress.querySelector("p")!;
    starsLayer(progress);
    let met: LineStars["ships"][number] | undefined,
      years = 0;
    try {
      const pace = yearPace(progress);
      while (years < most && !stopRun && !met && await pace(() => stopRun || !on)) {
        await passOne();
        years++;
        const st = await d.client.query<LineStars | null>({ type: "line.stars", args });
        if (!st?.realm) break;
        storyStars = st;
        line.textContent = `The year ${st.year}: ${years} ${years === 1 ? "year" : "years"} passed. Your realm readies its ship.`;
        met = st.ships.find((s) => !sailed.has(s.land));
      }
    } finally {
      running = false;
    }
    const st = storyStars!;
    if (!met) {
      await openStory("story:stars");
      hud.say(
        stopRun
          ? `Stopped, ${years} ${years === 1 ? "year" : "years"} on.`
          : `${years} years on, no ship has sailed yet.`,
        false,
      );
      return;
    }
    void d.checkpoint();
    const shown = met.lands ? worldPicture(met.lands.portrait) : null,
      ship = met.land;
    noises.play("grow");
    starsLayer(
      payoff(
        `${st.realm?.name ?? "Your realm"} sends a ship`,
        shown,
        [
          ["Bound for", met.words],
          ["Comes down on", met.lands?.words ?? "a world its people could live on"],
          ["Arrives", `in the year ${met.arrives}`],
          ["Aboard", `${met.people.toLocaleString("en")} people`],
        ],
        [
          met.asked
            ? "It sails for the star you chose."
            : "Your star was taken first: it sails where your realm chose.",
        ],
        [
          key("🚀 Ride aboard it", () => void boardShip(ship)),
          key("Its stars", () => void openStory("story:stars"), true),
        ],
        "help:stars",
      ),
    );
  };

  /** Come down (the ride's end): a world settled, its first colony founded. The stage's payoff, a world at a time. */
  const landed = async (land: string) => {
    const st = await d.client.query<LineStars | null>({ type: "line.stars", args: storyArgs() });
    if (st) storyStars = st;
    const met = st?.ships.find((s) => s.land === land);
    if (!st || !met) {
      await openStory("story:stars");
      return;
    }
    const shown = met.lands ? worldPicture(met.lands.portrait) : null,
      settled = st.ships.filter((s) => s.arrived).length;
    guide.did("land");
    if (settled >= 3) guide.did("settle");
    noises.play("rise");
    starsLayer(
      payoff(
        "A world settled",
        shown,
        [
          ["Its star", met.words],
          ["Its world", met.lands?.words ?? "a world its people could live on"],
          ["Under way", `${met.arrives - met.departed} years, from the year ${met.departed}`],
          ["Its people there", met.people.toLocaleString("en")],
          ["Your line", `at ${settled} ${settled === 1 ? "star" : "stars"} besides home`],
        ],
        [
          "Your line's people come down, and their first colony there is founded. Its land is your realm's, as any land of it is.",
        ],
        [
          ...(settled >= 3 ? [key("📜 Your line's whole way", () => wholeLine(settled))] : []),
          key("Its stars", () => void openStory("story:stars"), true),
          key("🛬 Watch it come down", () => void watchColony(land), settled >= 3),
        ],
        "help:stars",
      ),
    );
  };

  /**
   * Its colony watched (owner's word, 2026-11-28): the mode left for the god game's own film of the colony coming down, which
   * ends in its town; a key there enters that town in town mode, and one goes back to the line where it was left.
   */
  const watchColony = async (land: string) => {
    const cell = Number(land.split(":").at(-1)),
      back: LineBack | null = saga ? { saga: sagaId, at: "story:stars" } : null,
      from = saga?.from ?? null;
    await flow.wake();
    const shown = (await d.colony?.play(cell).catch(() => false)) ?? false,
      town = shown
        ? ((
            await d.client
              .query<{ cell: number; town: string | null }[]>({ type: "colony.list" })
              .catch(() => [])
          ).find((c) => c.cell === cell)?.town ?? null)
        : null;
    // (Its town's page, or with no film to play, its land's: the keys back to the line and into the town are among its
    // own actions, in the god game's page as every scene's are, over nothing else.)
    returning = back ? { back, from, at: [land, ...(town ? [town] : [])], town } : null;
    d.open(town ?? land);
    // (Its keys brought into sight: on a phone a page's actions stand below its first screen.)
    window.setTimeout(() => {
      for (const b of document.querySelectorAll<HTMLElement>(".page-panel button"))
        if (/Back to your line/.test(b.textContent ?? "")) b.scrollIntoView({ block: "nearest" });
    }, 700);
    // (Its town left after being entered in town mode: its page opened again, the key back to the line on it.)
    let was = false;
    const watch = window.setInterval(() => {
      if (!returning || on) return window.clearInterval(watch);
      const now = !!d.place?.on;
      if (was && !now) d.open(town ?? land);
      was = now;
    }, 400);
  };
  /** Watched a colony: whence the line was left, and the pages (its land's, its town's) that carry the keys back. */
  let returning: {
    back: LineBack;
    from: string | null;
    at: readonly string[];
    town: string | null;
  } | null = null;
  if (d.pages) {
    const acted = d.pages.sceneActions;
    d.pages.sceneActions = (page) => {
      const r = returning;
      if (!r || on || !r.at.includes(page.ref)) return acted(page);
      return [
        ...(r.town === page.ref && d.place && !d.place.on
          ? [
              {
                label: "🏘️ Enter its town",
                title: "Its town, in town mode",
                on: false,
                run: () => void d.place?.toggle(),
              },
            ]
          : []),
        {
          label: "🧬 Back to your line",
          title: "Back to your line, where you left it",
          on: false,
          run: async () => {
            returning = null;
            if (d.place?.on) await d.place.leave();
            await flow.enter(r.from, r.back);
          },
        },
        ...acted(page),
      ];
    };
  }

  /** Its third world settled (the stars' last lesson): the line's whole way on one card, from its first cell to its worlds. */
  const wholeLine = (settled: number) => {
    const s = storyNow(),
      w = s.world,
      rows: [string, string][] = [];
    if (s.cell)
      rows.push([
        "Its cell",
        `${s.cell.gens} ${s.cell.gens === 1 ? "generation" : "generations"} ${s.cell.way}, ${myWords(s.cell.my)}`,
      ]);
    if (s.bodies.length)
      rows.push([
        "Its bodies",
        `${s.bodies.length} ${s.bodies.length === 1 ? "generation" : "generations"}; the last, ${s.bodies.at(-1)!.name}`,
      ]);
    if (s.band)
      rows.push([
        "Its band",
        `of the ${s.band.people}, in ${s.band.land.replace(/^The /, "the ")}`,
      ]);
    if (w?.village)
      rows.push(["Its village", `${w.village.name}, founded in the year ${w.village.founded}`]);
    if (w?.town && w.town.ref !== w.village?.ref) rows.push(["Its town", w.town.name]);
    if (w?.realm) rows.push(["Its realm", w.realm.name]);
    rows.push(["Its worlds", `home, and ${settled} at other stars`]);
    noises.play("rise");
    starsLayer(
      payoff(
        "From one cell to the stars",
        null,
        rows,
        [
          "Your line's whole way, as your world keeps it. It goes on: send more ships, rule its years, or wake.",
        ],
        [
          key("Its stars", () => void openStory("story:stars")),
          key("Your line's story", () => void openStory("story:cell"), true),
        ],
        "help:story",
      ),
    );
  };

  let ruling = false;
  const ruleKey = (text: string, choice: number | "pass" | "age" | "regain", can: boolean) => {
    const b = el(
      "button",
      typeof choice === "string" ? "line-link line-link-go" : "line-link",
      text,
    );
    // (Drawn anew as the page is read again, mid-word too: held only by the guard below, never drawn held.)
    b.disabled = !can;
    b.onclick = async () => {
      // (One at a time: a word, or a year, is under way until it is told; the keys held meanwhile.)
      if (ruling) return;
      ruling = true;
      document
        .querySelectorAll<HTMLButtonElement>(
          ".line-page .line-council button, .line-page .line-link-go",
        )
        .forEach((x) => (x.disabled = true));
      try {
        await (choice === "pass"
          ? passYear()
          : choice === "age"
            ? passAge()
            : choice === "regain"
              ? regain()
              : decide(choice));
      } finally {
        ruling = false;
      }
    };
    return b;
  };
  /**
   * Its realm fallen (2026-12-01: in a played run its realm lost its last land in the year 516, and its stars' stage stood
   * on a page with nothing to do, its way to a ship told as all of it): the years let pass, a year at a time, until a realm
   * holds its line's land again, whose years are then the player's to rule (as rise does for a village). At most
   * RISE_YEARS a press, or until Stop.
   */
  const regain = async () => {
    if (!saga) return;
    const args = storyArgs();
    let stop = false,
      years = 0,
      w: LineStory | null = null;
    const progress = card(
        "Years pass…",
        ["No realm holds your line's land now: the years go on until one does."],
        [key("Stop", () => (stop = true), true)],
        "help:year",
      ),
      words = progress.querySelector("p")!;
    layer(progress);
    running = true;
    try {
      const pace = yearPace(progress);
      while (years < RISE_YEARS && !stop && await pace(() => stop || !on)) {
        await passOne();
        years++;
        if (years % AGE_EVERY && years < RISE_YEARS) continue;
        w = await d.client.query<LineStory | null>({ type: "line.story", args }).catch(() => null);
        words.textContent = `The year ${w?.year ?? yearNow()}: ${years} ${years === 1 ? "year" : "years"} passed. No realm holds your line's land yet.`;
        if (w?.realm) break;
      }
    } finally {
      running = false;
    }
    storyWorld = w ?? storyWorld;
    const realm = w?.realm;
    if (realm) {
      risen = realm.name;
      if (saga.led) saga.led = { ...saga.led, risen, ref: realm.ref };
      hud.say(
        `${realm.name.replace(/^./, (c) => c.toUpperCase())} holds your line's land now: its years are yours to rule`,
        true,
      );
    } else hud.say(`${years} years on, no realm holds your line's land yet: let more pass`, false);
    void keepSaga();
    await openStory(realm ? "story:year" : "story:stars");
  };
  /** The world kept in the saves before the hand first rules its realm's years: they change it, as teaching to sow does. */
  const keepBeforeRule = async () => {
    if (!saga || saga.realm?.kept) return;
    hud.say("Your world is kept in your saves first, as it is now…", true);
    const params = new URLSearchParams(location.search);
    const backup = await d.client
      .save(
        `${params.get("universe") ?? "earth"}:${params.get("seed") ?? "first light"}:before your realm's years`,
      )
      .catch(() => null);
    saga.realm = { year: -1, said: null, last: [], ...saga.realm, kept: !!backup };
    if(!backup){ hud.say("Could not save a backup before ruling.", false); return; }
    hud.say("Your world as it was is kept in your saves.", true);
  };
  const decide = async (i: number) => {
    const ch = storyCouncil?.choices[i];
    if (!ch?.can || !saga) return;
    if (
      saga.realm?.year === yearNow() &&
      saga.realm.said &&
      (saga.realm.words ?? 1) >= 1 + (saga.better?.counsel ?? 0)
    )
      return;
    await keepBeforeRule();
    const r = await d.client
      .command(ch.type, ch.args)
      .catch((e: unknown) => ({ ok: false, error: String(e) }));
    const ok = (r as { ok?: boolean }).ok !== false;
    if (ok) {
      saga.realm = {
        ...saga.realm!,
        words: saga.realm?.year === yearNow() && saga.realm.said ? (saga.realm.words ?? 1) + 1 : 1,
        year: yearNow(),
        said: ch.label.replace(/^./, (c) => c.toLowerCase()),
      };
      noises.play("pop");
      guide.did("rule");
      const r = (saga.ruled ??= { words: 0, kinds: [], years: 0 });
      r.words++;
      const kind = ch.kind === "peace" ? "fight" : ch.kind;
      if (!r.kinds.includes(kind)) r.kinds.push(kind);
    }
    hud.say(
      ok ? `Done: ${ch.label}.` : `It was turned back: ${(r as { error?: string }).error ?? ""}`,
      !ok,
    );
    void keepSaga();
    await openStory("story:year");
  };
  /**
   * An age let pass on the realm's word (2026-11-30): the years go on, a year at a time, until the world comes into its
   * next age (its stage chip, host/inspect/stage.ts), or the realm lacks less to sail for the stars, or it has a ship;
   * at most AGE_YEARS, or until Stop. Nothing of the world is done but the years passing. Its year's word counts as ruled.
   */
  const passAge = async () => {
    const was = storyCouncil;
    if (!saga || !was || (!saga.realm?.said && !realmMet())) return;
    await keepBeforeRule();
    const args = storyArgs(),
      stage0 = await d.client.query<WorldStage>({ type: "world.stage" }).catch(() => null),
      stars0 = await d.client.query<LineStars | null>({ type: "line.stars", args }),
      wants0 = stars0?.wants.length ?? 99,
      way0 = stars0 ? stars0.path.done / Math.max(1, stars0.path.of) : 0,
      ships0 = stars0?.ships.length ?? 0;
    let stop = false,
      years = 0,
      stage = stage0,
      st = stars0,
      turned: string[] = [],
      toOthers = false;
    const progress = card(
        "An age passes…",
        [`${was.name} lives its years.`],
        [
          key("Stop", () => (stop = true), true),
          // (The realms about it, met in the age: it stops, and their page opens.)
          key("👋 The realms about yours", () => {
            stop = true;
            toOthers = true;
          }),
        ],
        "help:year",
      ),
      line = progress.querySelector("p")!,
      // (What the years hold, as they pass: its people and lands, the world's age, and its chronicle's headlines, the
      // newest first, so the player watches its story and not a bar. Asked 2026-11-30: an age is a minute and more.)
      figures = el("p", "line-age-figures", ""),
      told = el("ul", "line-age-told"),
      // (Its lands and those about them, each its realm's colour: seen change hands as the years pass.)
      map = el("canvas", "line-age-map") as HTMLCanvasElement,
      realmRef = stars0?.realm?.ref ?? storyWorld?.realm?.ref ?? null;
    map.setAttribute("aria-label", "Your realm's lands and those about them");
    line.after(figures, map, told);
    layer(progress);
    let toldTo = yearNow();
    const tell = async () => {
      const [w, list, lands] = await Promise.all([
        d.client.query<LineStory | null>({ type: "line.story", args }).catch(() => null),
        realmRef
          ? d.client
              .query<{ years: { year: number; headline: string }[] }>({
                type: "told.list",
                args: { subject: realmRef, most: 6 },
              })
              .catch(() => null)
          : null,
        d.client.query<LineLands | null>({ type: "line.lands", args }).catch(() => null),
      ]);
      if (lands) drawLands(map, lands);
      figures.textContent = `${stage?.icon ?? ""} The age of ${stage?.name ?? "its world"} · ${(w?.people ?? 0).toLocaleString("en")} people${w?.realm ? ` · ${w.realm.lands} ${w.realm.lands === 1 ? "land" : "lands"}` : ""}${st?.wants.length ? ` · for the stars it lacks ${st.wants.length}` : ""}`;
      const fresh = (list?.years ?? []).filter((y) => y.year > toldTo && !/^—/.test(y.headline));
      if (fresh.length) toldTo = Math.max(...fresh.map((y) => y.year));
      for (const y of fresh.sort((a, b) => a.year - b.year)) {
        const li = el("li", "", `${y.year}: ${y.headline}`);
        told.prepend(li);
      }
      while (told.children.length > AGE_TOLD) told.lastElementChild!.remove();
    };
    await tell();
    const t0 = performance.now();
    let simMs = 0;
    const pace = yearPace(progress);
    while (years < AGE_YEARS && !stop && await pace(() => stop || !on)) {
      const y0 = performance.now();
      try { await passOne(); } catch { hud.say("The world could not advance. Try again.", false); break; }
      simMs += performance.now() - y0;
      years++;
      line.textContent = `The year ${yearNow()}: ${years} ${years === 1 ? "year" : "years"} passed. ${was.name} lives its years.`;
      // (Read every few years, and the last: its age, and what it lacks for the stars.)
      if (years % AGE_EVERY && years < AGE_YEARS) continue;
      [stage, st] = await Promise.all([
        d.client.query<WorldStage>({ type: "world.stage" }).catch(() => stage),
        d.client.query<LineStars | null>({ type: "line.stars", args }),
      ]);
      if (!st?.realm) break;
      await tell();
      // (The realms about it, read again: a turn among them (a war, a rival, a pact made or broken, one won or beaten)
      // stops the age, for the player to answer it. Not in its first ten years: an age moves on before it stops.)
      if (years >= AGE_EVERY * 2) {
        storyStars = st;
        othersTurned = [];
        await askOthers().catch(() => undefined);
        const won = othersCame.filter((x) => x.startsWith("🏆"));
        for (const x of othersTurned) if (!turned.includes(x)) turned.push(x);
        if (won.length || (turned.length && years >= TURN_AFTER)) {
          turned = [...won, ...turned];
          break;
        }
      }
      if (
        (stage && stage0 && stage.id !== stage0.id) ||
        st.wants.length < wants0 ||
        st.ships.length > ships0
      )
        break;
    }
    const secs = (performance.now() - t0) / 1000;
    storyStars = st ?? storyStars;
    const ruled = (saga.ruled ??= { words: 0, kinds: [], years: 0 }),
      before = realmMet();
    if (years === 0) { await openStory("story:year"); return; }
    ruled.years += years;
    saga.realm = { ...saga.realm!, said: null, last: [] };
    // (An age ruled earns its realm a spark: what its people get better at.)
    if (years >= 5 || turned.length) earnSparks(1, "an age ruled");
    void d.checkpoint();
    await openStory("story:year");
    if (toOthers) {
      await openStory("stars:others");
      return;
    }
    const now = storyCouncil,
      newAge = !!stage && !!stage0 && stage.id !== stage0.id,
      // (Its realm lost its last land in the age: no realm holds its line's land now.)
      fell = !st?.realm;
    // (The age that met the realm's goals is its step to the stars: that step's moment, as the hand's and a year's have.)
    const opened = !before && realmMet(),
      pay = opened ? (...a: Parameters<typeof payoff>) => stepPayoff("stars", ...a) : payoff;
    noises.play(newAge || opened ? "rise" : "pop");
    layer(
      pay(
        fell
          ? `${was.name.replace(/^./, (c) => c.toUpperCase())} fell, ${years} years on`
          : opened
            ? `${was.name.replace(/^./, (c) => c.toUpperCase())} looks to the stars`
            : newAge
              ? `${stage!.icon} The age of ${stage!.name}`
              : turned.length
                ? `A turn among the realms, ${years} years on`
                : stop
                  ? `Stopped, ${years} years on`
                  : `${years} years on`,
        null,
        [
          ["The year", `${yearNow()}, ${years} ${years === 1 ? "year" : "years"} on`],
          ["Its people", (now?.tally.people ?? was.tally.people).toLocaleString("en")],
          ["Its lands", `${now?.tally.lands ?? was.tally.lands}`],
          [
            "For the stars it lacks",
            fell
              ? "a realm: none holds its land now"
              : st?.wants.length
                ? `${st.path.steps.map((x) => `${x.want} (waits on ${x.waits.split(":")[0]})`).join("; ")} · ${Math.round((100 * st.path.done) / Math.max(1, st.path.of))}% of its way`
                : "nothing: its ships may sail",
          ],
          ...(turned.length
            ? ([["Among the realms about", turned.join("; ")]] as [string, string][])
            : []),
          ...(opened
            ? ([
                ["✨ You became", `the people of ${was.name}, who look to the stars`],
                ...carried("stars"),
              ] as [string, string][])
            : []),
        ],
        [
          fell
            ? `${was.name} holds no land now: let the years pass until a realm holds your line's land, and its years are yours to rule again.`
            : newAge
              ? `Your world came into the age of ${stage!.name} in the year ${yearNow()}.`
              : st && st.wants.length < wants0
                ? `${was.name} came nearer the stars: it lacks ${st.wants.length} of ${wants0} things it lacked.`
                : st && st.path.done / Math.max(1, st.path.of) > way0 + 1e-9
                  ? `${was.name} came nearer the stars: ${Math.round((100 * st.path.done) / Math.max(1, st.path.of))}% of its way to a ship, from ${Math.round(100 * way0)}%.`
                  : `${was.name} lived ${years} years.`,
          ...(!before && realmMet()
            ? [
                "Its stars are open to you: its ships sail when it lacks nothing, and you choose where.",
              ]
            : []),
        ],
        [
          // (Its council first and lit: the realm's next year is ruled there, the step to take next; fallen, the years.)
          fell
            ? key("⏩ Let the years pass until a realm holds it", () => void regain())
            : key("🏛️ Its council: the next year", () => void openStory("story:year")),
          turned.length
            ? key("👋 The realms about yours", () => void openStory("stars:others"))
            : key("🌌 Its stars", () => void openStory("story:stars")),
        ],
        "help:year",
      ),
    );
    ageLog.push({
      years,
      secs,
      sim: simMs / 1000,
      age: stage?.name ?? "",
      wants: st?.wants.length ?? -1,
    });
  };
  /** The lands about the line's drawn small, each its realm's colour (none's: slate), its realm's ringed. */
  const drawLands = (c: HTMLCanvasElement, l: LineLands) => {
    const w = c.clientWidth || 300,
      h = c.clientHeight || 120,
      k = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== Math.round(w * k)) c.width = Math.round(w * k);
    if (c.height !== Math.round(h * k)) c.height = Math.round(h * k);
    const g = c.getContext("2d");
    if (!g) return;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, w, h);
    const [lon0, lat0] = l.at,
      squeeze = Math.cos(lat0),
      wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
      pts = l.lands.map(([lon, lat, rgb, ours]) => ({
        x: wrap(lon - lon0) * squeeze,
        y: -(lat - lat0),
        rgb,
        ours,
      })),
      span = Math.max(1e-6, ...pts.map((p) => Math.max(Math.abs(p.x) / w, Math.abs(p.y) / h))),
      s = 0.46 / span,
      r = Math.max(2, Math.min(9, Math.sqrt((w * h) / Math.max(1, pts.length)) * 0.42));
    for (const p of pts) {
      g.beginPath();
      g.arc(w / 2 + p.x * s, h / 2 + p.y * s, r, 0, Math.PI * 2);
      g.fillStyle = p.rgb === null ? "#33435e" : `#${p.rgb.toString(16).padStart(6, "0")}`;
      g.fill();
      if (p.ours) {
        g.lineWidth = 1.5;
        g.strokeStyle = "#fff6d0";
        g.stroke();
      }
    }
  };
  /** The years an age may run at most, read every so many years; the ages let pass, for the play tools. */
  const AGE_YEARS = 300,
    AGE_EVERY = 5,
    /**
     * The years an age runs before a turn among the realms stops it (2026-12-01): at ten, a world of many realms stopped
     * its ages every ten years for a war declared or a pact broken somewhere among them, and of a played run's 654 s at
     * the stars 400 were its forty-one stops, its years 255 s (at fifty, its first measure, its way to a ship was still
     * 14 min long). The turns of the years before are told when it stops; a realm won by its word stops it at once.
     */
    TURN_AFTER = 100,
    /** Headlines of its chronicle kept in view as an age passes. */
    AGE_TOLD = 5,
    ageLog: { years: number; secs: number; sim: number; age: string; wants: number }[] = [];
  const passYear = async () => {
    const was = storyCouncil;
    if (!saga || !was) return;
    await keepBeforeRule();
    layer(card("A year passes…", [`${was.name} lives its year.`], [], "help:year"));
    try { await passOne(); } catch {
      await openStory("story:year");
      hud.say("The year did not advance. Try again.", false);
      return;
    }
    await openStory("story:year");
    const now = storyCouncil;
    if (!now) return;
    const words = yearWords(was.tally, now.tally),
      went = yearWent(was.tally, now.tally);
    saga.realm = { ...saga.realm!, said: null, last: words };
    const ruled = (saga.ruled ??= { words: 0, kinds: [], years: 0 }),
      before = realmMet();
    ruled.years++;
    void keepSaga();
    // (The realm's goals met this year: it looks to the stars, the stage's own payoff.)
    if (!before && realmMet()) {
      noises.play("rise");
      layer(
        stepPayoff(
          "stars",
          `${now.name} looks to the stars`,
          null,
          [
            ["Years ruled", `${ruled.years}`],
            ["Words given", `${ruled.words}, of ${ruled.kinds.length} kinds`],
            ["Its people", now.tally.people.toLocaleString("en")],
            ["✨ You became", `the people of ${now.name}, who look to the stars`],
            ...carried("stars"),
          ],
          [
            "Your realm is yours to steer: its stars are open to you. Its ships sail when it has a station, habitats, a drive and machines to spare; choose where they go.",
          ],
          [
            key("Its council", () => void openStory("story:year"), true),
            key("🌌 Its stars", () => void openStory("story:stars")),
          ],
          "help:stars",
        ),
      );
      return;
    }
    noises.play(went === "grew" ? "grow" : went === "fell" ? "loss" : "pop");
    layer(
      payoff(
        went === "grew"
          ? `${now.name} grew`
          : went === "fell"
            ? `${now.name} lost ground`
            : `${now.name} held its own`,
        null,
        [
          ["The year", `${yearNow()}`],
          ["Its people", now.tally.people.toLocaleString("en")],
          ["Its lands", `${now.tally.lands}`],
          ["Its place", `${now.tally.rank} of ${now.tally.of}`],
        ],
        words.length ? words : ["A quiet year: nothing moved."],
        [
          key("Its council", () => void openStory("story:year"), true),
          key("⏭ Another year", () => void passYear()),
        ],
        "help:year",
      ),
    );
  };

  const stageDone = () => {
    if (!saga) return;
    saga.stage = "body";
    void keepSaga();
    // (The cell's stage done: its payoff, what the line came to as a cell, and its picture.)
    const t = traits ?? saga.first;
    noises.play("rise");
    layer(
      stepPayoff(
        "body",
        "The first bodies",
        cellPicture(t, null),
        [
          ["Generations", `${saga.gens.length + 1}, each a daughter you chose`],
          ["It came to", wayWord(t)],
          ["Its size", `${t.size.toFixed(1)} µm across`],
          ["It ate", `${saga.ate} specks`],
          ["✨ You became", "one of the cells your world's first bodies are made of"],
          ["✨ Carried", `its way (${wayWord(t)}) and its size, into the body you found`],
        ],
        [
          `${myWords(my)[0]!.toUpperCase()}${myWords(my).slice(1)}, your line's cells live together as one: the first bodies of your world are coming.`,
          "Found your line's first body, among the first bodies your world's seas grew; or stay a while in the drop.",
        ],
        [
          key("Stay in the drop", () => layer(null), true),
          key("🐚 Found a body", () => void openFounders()),
        ],
        "help:stage",
      ),
    );
  };

  // —— Past the cells: its bodies ——————————————————————————————————————————————————————————————————————————————————
  // (The bodies it founds and the young it goes on in are its world's own development of a genome, through its world's
  // physics: host/line.ts. Lived in the living world of its age, view/meadow.ts, or in its shallows.)

  let moved = false;
  const bodiesAt = () => (rungAt("bodies") > 0 ? rungAt("bodies") : 600);
  const ashoreAt = () => rungAt("ashore");
  const isSea = (way: string) =>
    ["sea swimmer", "sea crawler", "burrower", "drifter", "swimmer"].includes(way);
  function portraitBody(b:LineBody){
    const previous=b===saga?.body?saga.bodies?.at(-2)?.way:saga?.body?.way;
    return habitatBody(b.body,isSea(b.way),isSea(previous??"")||b.way==="land crawler");
  }
  /** The body's chapters on its world: its first bodies to now, by the dawn's last steps and its deep ages. */
  const chaptersNow = (): Chapter[] => bodyChapters(rungs, bodiesAt(), plan?.ages ?? []);
  const bodyCtx = (sea: boolean) => {
    const acts = beast?.offers() ?? [];
    return {
      digest: saga?.digest ?? "",
      saga: sagaId,
      hunted: (beast?.hunted().by.length ?? 0) > 0,
      hunts: acts.some((o) => o.label === "Spring"),
      calls: acts.some((o) => o.label === "Call"),
      sea,
    };
  };
  const bodyGoalState = (i: number, sea: boolean): GoalState => ({
    stage: "body",
    step: i,
    goals: i < chaptersNow().length ? bodyGoals(i, bodyCtx(sea)) : [],
    tally: {},
    gen: null,
  });
  /** A generation of the body's own: its season (food thick or thin, a hunter about) and its dare. */
  const bodyGen = (sea: boolean) => {
    const g = saga?.goal;
    if (!g || g.stage !== "body" || !saga || !beast) return;
    const n = saga.bodies?.length ?? 1,
      o = bodyCtx(sea),
      hap = bodyHap(saga.digest, sagaId, n - 1, o),
      dare = bodyDare(saga.digest, sagaId, n - 1, hap, o);
    g.gen = { n, dare, hap: hap.id, words: hap.words, tally: {}, met: false, missed: false };
    if (hap.id !== "calm") beast.happen(hap.id);
    const st = beast.strip();
    bodyBorn = st ? { x: st.x, z: st.z } : null;
    mealsSeen = st?.ate ?? 0;
    killsSeen = st?.killed ?? 0;
    friendsSeen = st?.friends ?? 0;
    homeSeen = st?.home ?? 0;
    callsSeen = st?.called ?? 0;
    bodyChased = false;
    calmFor = 0;
    if (hap.words) hud.say(`${hap.words}. Dare: ${dare.words}`, hap.id === "plenty");
  };
  /** The body's goals counted for a frame: meals, prey, calls, how far it went, a hunter got clear of; a dare met. */
  const bodyCount = (dt: number) => {
    const g = saga?.goal;
    if (!g || g.stage !== "body" || !beast || ended) return;
    const st = beast.strip();
    if (!st) return;
    const gen = g.gen,
      meals = st.ate - mealsSeen,
      kills = st.killed - killsSeen,
      calls = st.called - callsSeen;
    mealsSeen = st.ate;
    killsSeen = st.killed;
    callsSeen = st.called;
    // (Its way among others, kept for its people's band: the most with it at once, friends of other kinds, kills.)
    if (saga) {
      const w = (saga.way ??= { pack: 0, friends: 0, kills: 0 });
      w.pack = Math.max(w.pack, st.pack);
      w.friends += Math.max(0, st.friends - friendsSeen);
      w.kills += Math.max(0, kills);
      w.home = (w.home ?? 0) + Math.max(0, st.home - homeSeen);
    }
    // (Rests at home, for its goal.)
    for (const t of [g.tally, gen?.tally]) if (t) count(t, "home", Math.max(0, st.home - homeSeen));
    if (st.home > homeSeen) guide.did("home");
    friendsSeen = st.friends;
    homeSeen = st.home;
    // (Its pack: the most of its own keeping with it at once.)
    for (const t of [g.tally, gen?.tally]) if (t && st.pack > (t.pack ?? 0)) t.pack = st.pack;
    if (st.pack > 0) guide.did("pack");
    for (const t of [g.tally, gen?.tally]) {
      // (A meal: what one press of eat eats, its 4 s at the grass, the leaf, the kill or the water; the hand counts the seconds.)
      count(t, "meals", meals / MEAL_S);
      count(t, "kill", kills);
      count(t, "call", calls);
    }
    if (trodStep !== g.step) {
      trod.clear();
      trodStep = g.step;
    }
    const square = Math.floor(st.x / TROD) * 4096 + Math.floor(st.z / TROD);
    if (!trod.has(square)) {
      // (The first square, where it stands as the age begins, is not new ground.)
      if (trod.size) count(g.tally, "range", TROD);
      trod.add(square);
    }
    if (bodyBorn && gen) {
      // (A generation's dare to range: as far from where it was born.)
      const far = Math.hypot(st.x - bodyBorn.x, st.z - bodyBorn.z);
      gen.tally.range = Math.max(gen.tally.range ?? 0, far);
    }
    const now = beast.chased();
    if (now) {
      bodyChased = true;
      calmFor = 0;
    } else if (bodyChased) {
      bodyChased = false;
      count(g.tally, "escape");
      count(gen?.tally, "escape");
      noises.play("pop");
      hud.say("You got away!");
    } else calmFor += dt;
    // (A goal to escape a hunter, and none has come in a while: one comes, as hunters range.)
    const wantsEscape =
      g.goals.some((x) => x.id === "escape" && !met(x, g.tally)) ||
      (gen?.dare.id === "escape" && !gen.met);
    if (wantsEscape && calmFor > 30) {
      calmFor = 0;
      if (beast.happen("hunter")) hud.say("A hunter has your scent: get away from it!", false);
      else if (!beast.hunted().by.length) {
        // (Nothing about it hunts its kind any more: there is nothing to escape, and it is counted so.)
        count(g.tally, "escape");
        count(gen?.tally, "escape");
        hud.say("Nothing about you hunts your kind now");
      }
    }
    if (gen && !gen.met && (gen.tally[gen.dare.id] ?? 0) >= gen.dare.need) {
      gen.met = true;
      count(g.tally, "dare");
      beast.boost(0.25);
      noises.play("grow");
      hud.pop();
      saga!.sparks = (saga!.sparks ?? 0) + 1;
      hud.say(`🎲 Dare met: ${gen.dare.words}. Fed for it, and ✨ a spark to shape its young`);
      guide.did("dare");
    }
  };
  /** The bodies, or the young, to choose among: each what it is, why, and what its world's physics allow it. */
  const bodyPicker = (
    title: string,
    words: string,
    list: LineBody[],
    help: string,
    run: (i: number) => void,
  ) => {
    const t0 = performance.now(),
      box = el("div", "line-card line-pick line-bodies"),
      head = el("div", "line-card-head"),
      q = el("button", "line-help", "?"),
      rows = el("div", "line-pick-list");
    q.setAttribute("aria-label", "How these bodies are made");
    q.onclick = () => openPage(help);
    head.append(el("h3", "", title), q);
    list.forEach((b, i) => {
      const fitter = b.better !== null && b.better > 0,
        row = el("button", `line-daughter line-body${fitter ? " took" : ""}`);
      row.dataset.body = String(i);
      row.append(
        beastPicture(portraitBody(b), help === "help:young" && saga?.body ? portraitBody(saga.body) : null),
        el("strong", "", `${fitter ? "✨ " : ""}${b.name[0]!.toUpperCase()}${b.name.slice(1)}`),
        el(
          "span",
          "line-daughter-nums",
          `${massText(b.genome.mass)} · eats ${eatsWords(b.way, b.genome.diet, b.body.eats, b.genome.neck)} · ${b.better === null ? `suits its way ${fitWords(b.fit)}` : fitter ? "fitter than its mother" : b.better < 0 ? "less fit than its mother" : "as fit as its mother"}`,
        ),
        ...b.reasons.slice(0, 4).map((r) => el("span", "line-daughter-why", r)),
      );
      row.onclick = () => run(i);
      rows.append(row);
    });
    box.append(head, el("p", "", words), rows);
    layer(box);
    pickMs = performance.now() - t0;
  };
  const openFounders = async () => {
    if (!saga) return;
    const list = await d.client.query<LineBody[]>({
      type: "line.founders",
      args: { digest: saga.digest, saga: sagaId, gen: saga.gens.length, cells: cellCarried() },
    });
    offered = list;
    if (!list.length) {
      offered = null;
      layer(
        card(
          "No body to found",
          [
            "None of the bodies your world's seas grew could be made of your line here. Your line is kept.",
          ],
          [key("☀️ Wake", () => void flow.wake())],
          "help:body",
        ),
      );
      return;
    }
    bodyPicker(
      "Your line's first body",
      "Each is one of the first kinds of body your world's seas grew, a little changed. Its physics are your world's: the weight its frame bears in the water under its pull, the oxygen its skin or gills can feed.",
      list,
      "help:body",
      (i) => ((saga?.sparks ?? 0) > 0 ? shapeCard(i, {}, () => found(i)) : found(i)),
    );
  };
  const found = (i: number) => {
    const b = offered?.[i];
    if (!b || !saga) return;
    offered = null;
    shaping = false;
    shapedFrom = null;
    saga.stage = "body";
    my = Math.min(my, bodiesAt());
    saga.my = my;
    saga.body = b;
    saga.node = b.node ?? null;
    saga.bodies = [
      { my, name: b.name, way: b.way, mass: b.genome.mass, reasons: b.reasons, died: null },
    ];
    layer(null);
    startBody();
    void d.checkpoint();
    hud.say(`Your line has a body: ${b.name}, ${massText(b.genome.mass)}`);
  };
  /** The line's body put into its age's living world (its shallows, while it lives in the water). */
  const startBody = () => {
    if (!saga?.body || !plan) return;
    guide.stage = "body";
    const t0 = performance.now(),
      b = saga.body,
      sea = isSea(b.way) || (ashoreAt() > 0 && my > ashoreAt()),
      // The local sea contains only lineages alive at this time.
      swimmers = sea
        ? seaLife(plan.lineages,ageOfMy(my))
        : null;
    beast ??= new LineCreature(d.stage);
    if (micro) micro.visible = false;
    // (The sea's ages seen from within the water: the drop's own backdrop, blue-green.)
    document.body.dataset.scale = sea ? "micro" : "ground";
    // (Each generation its own meadow of its age: the same land and its kinds, never the same day twice.)
    const firstShore=!sea && isSea(saga.bodies?.at(-2)?.way??"");
    const why = beast.begin(plan, b, my, swimmers, Math.max(0, (saga.bodies?.length ?? 1) - 1),firstShore);
    if(firstShore&&!why)hud.say("First steps ashore · Find food on the bank and stay close to your kin");
    ateSeen = 0;
    wasFull = false;
    living = !why;
    ended = false;
    told = "";
    turnMs = performance.now() - t0;
    // (Its way on: the chapter it earns, drawn from its clock where none is kept; this generation's own dare and season.)
    if (!why) {
      if (saga.goal?.stage !== "body") saga.goal = bodyGoalState(chapterAt(chaptersNow(), my), sea);
      saga.goal.gen = null;
      bodyGen(sea);
      // (Its first body, and each that eats anew: what it eats and how, before anything else (asked 2026-11-29: "idk what
      // to eat").)
      const diet = beast.diet();
      if (diet && guide.once(`body-food:${diet.what}`))
        layer(
          card(
            `You are a ${b.name}`,
            [
              `You eat ${diet.what}.`,
              `How: ${diet.how}${diet.key ? ` (${diet.key}, at the right)` : ""}.`,
              diet.what.startsWith("plankton")
                ? "The pale specks in the water are it. The bar under your name fills as you are fed: full, find one of your kind and 💞 Court. It swims as you push the stick; drag far past its ring to dash, at three times the food."
                : "Soft lights mark it about you; where none is in sight, the arrow at the screen's edge points to the nearest, and 💡 What now? says how far. The bar under your name fills as you eat: full, find one of your kind and 💞 Court. It walks as you push the stick; drag far past its ring to run, at three times the food.",
            ],
            [key("Go", () => layer(null))],
            "help:body",
          ),
        );
    }
    if (why)
      layer(
        card(
          "Your line's body cannot live here",
          [`${why[0]!.toUpperCase()}${why.slice(1)}. Your line is kept.`],
          [key("☀️ Wake", () => void flow.wake())],
          "help:body",
        ),
      );
  };
  const leaveBody = () => {
    if (beast) beast.leave();
    living = false;
    offered = null;
    if (micro) micro.visible = true;
    document.body.dataset.scale = "micro";
  };
  /** Young born to the line's body: the player chooses which to go on in. */
  const openYoung = async () => {
    if (!saga?.body || offered) return;
    const b = saga.body;
    offered = [];
    const list = await d.client.query<LineBody[]>({
      type: "line.young",
      args: {
        genome: b.genome,
        way: b.way,
        my,
        digest: saga.digest,
        saga: sagaId,
        gen: 1000 + (saga.bodies?.length ?? 0),
        // (What its mother did with her life: her young are offered the ways it opens.)
        deeds: beast?.lineDeeds(),
      },
    });
    if (!on || !living || saga?.body !== b) return;
    offered = list;
    bodyPicker(
      "Young of your own",
      (() => {
        const g = saga?.goal?.stage === "body" ? saga.goal : null,
          ch = g ? chaptersNow()[g.step] : undefined,
          left = g ? g.goals.filter((x) => !met(x, g.tally)) : [];
        const base =
          "Choose the one your line goes on in. Each is one change from its mother, and its world's physics allow it.";
        return ch && !left.length
          ? `${base} ✨ This age is earned: the one you choose carries your line on to ${ch.name.replace(/^The /, "the ")}, the years between bred on by themselves.`
          : `${base} Your line stays in this age until its goals are met: ${andWords(left.map((x) => bare(x.words)))}.`;
      })(),
      list,
      "help:young",
      (i) => ((saga?.sparks ?? 0) > 0 ? shapeCard(i, {}, () => void goOnIn(i)) : void goOnIn(i)),
    );
  };
  /**
   * The young one chosen, shaped by the line's sparks before it goes on (2026-12-01): each spent makes it larger, keener
   * or swifter, its world's physics bearing it, twice of each at most; its picture redrawn as it changes.
   */
  const shapeCard = (
    i: number,
    shape: { bigger?: number; eyes?: number; swift?: number; reach?: number; compact?: number },
    then: () => void,
  ) => {
    const y = offered?.[i];
    if (!y || !saga) return;
    shaping = true;
    let busy = false;
    const sparks = (saga.sparks ?? 0) - Object.values(shape).reduce((a,b)=>a+b,0),
      opt = (id: keyof typeof shape, label: string, words: string) => {
        const n = shape[id] ?? 0,
          k = key(`${label} · ✨1`, () => void spend(id));
        k.disabled = sparks < 1 || n >= 2 ||
          (id === "reach" && Number(y.genome.neck) >= 1) ||
          (id === "swift" && Number(y.genome.tail) >= 1) ||
          (id === "eyes" && Number(y.genome.eyes) >= 6) ||
          (id === "compact" && !!shape.bigger) || (id === "bigger" && !!shape.compact);
        k.title = n >= 2 ? "Twice is the most" : words;
        return k;
      },
      spend = async (id: keyof typeof shape) => {
        if (busy || !saga || !sparks || offered?.[i] !== y) return;
        busy = true;
        const controls = [...box.querySelectorAll("button")].filter(b=>!b.disabled);
        for (const b of controls) b.disabled = true;
        const next = { ...shape, [id]: (shape[id] ?? 0) + 1 },
          base = shapedFrom ?? y,
          made = await d.client
            .query<LineBody | null>({
              type: "line.shape",
              args: { genome: base.genome, way: base.way, my, name: base.name, shape: next },
            })
            .catch(() => null);
        busy = false;
        for (const b of controls) b.disabled = false;
        if (!on || offered?.[i] !== y || !shaping) return;
        if (!made || !offered) {
          hud.say(
            "Its world's physics would not bear that body: another way, or go on in it as it is",
            false,
          );
          return;
        }
        shapedFrom ??= y;
        offered[i] = { ...made, ...(base.node !== undefined ? { node: base.node } : {}) };
        noises.play("pop");
        shapeCard(i, next, then);
      };
    const box = card(
      "Shape your young",
      [
        `✨ ${sparks} ${sparks === 1 ? "spark" : "sparks"}, earned by your bodies' deeds (a dare met, an age earned). Spend them on the one you chose, as its world's physics allow:`,
        `${y.name[0]!.toUpperCase()}${y.name.slice(1)} · ${massText(y.genome.mass)} · ${y.genome.eyes} eyes · neck ${Math.round(Number(y.genome.neck ?? 0)*100)}% · tail ${Math.round(Number(y.genome.tail ?? 0) * 100)}%`,
      ],
      [
        opt("bigger", "🏋️ Larger", "A quarter heavier: harder for a hunter to take, more to feed"),
        opt("compact", "🪶 Lighter", "One fifth lighter, with a smaller body to feed"),
        opt("reach", "🦒 Longer neck", "Extend the neck by one fifth of its range"),
        opt("eyes", "👁️ Keener", "Two eyes more: it sees a hunter, and food, from farther"),
        opt("swift", "💨 Swifter", "A longer tail to drive it: quicker away, and to its food"),
        ...(shapedFrom ? [key("Undo changes", () => {
          if (!offered || !shapedFrom || !saga || busy) return;
          offered[i] = shapedFrom;
          shapedFrom = null;
          shapeCard(i, {}, then);
        }, true)] : []),
        key("Go on in it", () => {
          if (!saga || busy || offered?.[i] !== y) return;
          saga.sparks = Math.max(0, sparks);
          shapedFrom = null;
          shaping = false;
          then();
        }),
      ],
      "help:young",
    );
    box.querySelector(".line-card-head")?.after(beastPicture(portraitBody(y), saga.body ? portraitBody(saga.body) : null));
    layer(box);
  };
  /**
   * The line on in the young chosen. Its chapter's goals all met: bred on through the ages between (off the screen) into
   * the next chapter's world, at once. Not yet: the young is the next generation in the same age, its goals still to meet.
   */
  /** On in a young one offered; `toNow`: bred on past every age left to now (the god's hand skipping the bodies). */
  const goOnIn = async (i: number, toNow = false) => {
    const y = offered?.[i];
    if (!y || !saga) return;
    shaping = false;
    layer(null);
    const g = saga.goal?.stage === "body" ? saga.goal : null,
      chs = chaptersNow(),
      ch = g ? (toNow ? chs[chs.length - 1] : chs[g.step]) : undefined,
      earned = !!g && !!ch && (toNow || allMet(g.goals, g.tally));
    const t0 = performance.now(),
      to = earned ? (toNow ? 0 : Math.max(0, Math.min(my, ch!.to))) : my,
      bred: { died: null | { name: string; ref: string }; line: LineBody | null } =
        to < my
          ? await d.client.query({
              type: "line.bred",
              args: {
                genome: y.genome,
                way: y.way,
                my,
                to,
                digest: saga.digest,
                saga: sagaId,
                gen: 1000 + (saga.bodies?.length ?? 0),
              },
            })
          : { died: null, line: null };
    offered = null;
    askMs = performance.now() - t0;
    const t1 = performance.now(),
      next = bred.line ?? y;
    if (earned && ch) {
      // (The chapter earned: the next drawn when its world is entered, its goals of what can be done there.)
      saga.goal = undefined;
      saga.sparks = (saga.sparks ?? 0) + 2;
      noises.play("rise");
      stepUp(
        `✨ ${ch.name}`,
        `${myWords(to)[0]!.toUpperCase()}${myWords(to).slice(1)}: earned, and ✨ 2 sparks to shape your young`,
      );
    }
    my = to;
    saga.my = my;
    saga.body = next;
    (saga.bodies ??= []).push({
      my,
      name: next.name,
      way: next.way,
      mass: next.genome.mass,
      reasons: y.reasons,
      died: bred.died?.name ?? null,
    });
    void keepSaga();
    guide.did("young");
    noises.play("grow");
    if (my <= 0) {
      if (!handing) void d.checkpoint();
      leaveBody();
      guide.did("now");
      const first = saga.bodies[0]!;
      noises.play("rise");
      layer(
        stepPayoff(
          "now",
          "Your line has come to now",
          beastPicture(portraitBody(next), null),
          [
            ["Bodies lived", `${saga.bodies.length}, from ${first.name}, ${myWords(first.my)}`],
            ["It weighs", `${massText(first.mass)} then, ${massText(next.genome.mass)} now`],
            ["It lives as", `a ${next.way}`],
            ["✨ You became", `${next.name}, living in your world today`],
            ...carried("now"),
          ],
          [
            `Your line lives on in your world today: ${next.name}, ${massText(next.genome.mass)}. Your line is kept.`,
            "Your world's people live in bands now. Lead one: feed it, see the seed it drops come up, and teach its land to sow. What comes of its land is your line's story.",
          ],
          [
            key("✨ Make it so · evolve my people", () => void makeItSo(), true),
            key("⛺ Lead a band", () => void startBand()),
          ],
          "help:body",
        ),
      );
      return;
    }
    startBody();
    turnMs = performance.now() - t1;
    const left = saga.goal?.goals.filter((x) => !met(x, saga!.goal!.tally)) ?? [];
    hud.say(
      bred.died
        ? `Your line died out in the age between, outdone by its kin: you go on as the nearest of them, ${bred.died.name}`
        : earned
          ? `${myWords(my)[0]!.toUpperCase()}${myWords(my).slice(1)}: your line is ${next.name}, ${massText(next.genome.mass)}`
          : `Your young one goes on, still ${myWords(my)}: ${left.length ? `to earn the next age, ${andWords(left.map((x) => x.words.toLowerCase()))}` : "have young to carry it on"}`,
      !bred.died,
    );
  };
  /** The line's body is gone: taken, starved, or old. It goes on as another of its line. */
  const bodyLost = (how: { how: string; by: string | null }) => {
    if (!saga) return;
    ended = true;
    saga.deaths++;
    bodyDeaths.push(
      `${how.how}${how.by ? ` by ${how.by}` : ""} (${saga.body?.name ?? "?"}, ${myWords(my)})`,
    );
    void keepSaga();
    noises.play("hurt");
    // (Not an end: a moment, and the line goes on in another of its kind about it, or in its kind come anew.)
    hud.say(
      `${how.how === "taken" ? `It was taken${how.by ? ` by ${how.by}` : ""}` : how.how === "old" ? "It died of old age" : "It found too little to eat, and died"}. Your line goes on.`,
      false,
    );
    const banner = el("div", "line-goes-on");
    banner.append(
      el("strong", "", "Your line goes on"),
      el("br"),
      el("span", "", "as another of its kind"),
    );
    hud.element.append(banner);
    window.setTimeout(() => {
      banner.remove();
      if (!on || !ended || !living) return;
      ended = false;
      told = "";
      if (!beast?.kin()) startBody();
    }, 2400);
  };
  const bodyFrame = (dt: number) => {
    if (!beast) return;
    const paused = hud.modal || ended || !!offered;
    if (!paused) {
      const press = hud.takePressed()[0];
      if (press !== undefined) beast.pressed = press;
      beast.stick = hud.stick();
      if (beast.stick.x || beast.stick.y) {
        moved = true;
        guide.did("move");
      }
    } else hud.takePressed();
    beast.zoom = hud.zoom;
    beast.frame(dt, paused);
    if (!paused) {
      bodyCount(Math.min(0.1, dt));
      if (beast.hadYoung()) {
        noises.play("split");
        if (saga?.goal?.stage === "body") count(saga.goal.tally, "young");
        void openYoung();
      }
      const gone = beast.ended;
      if (gone && !ended && !offered) bodyLost(gone);
    }
    const now = performance.now();
    if (now - hudAt >= HUD_EVERY) {
      hudAt = now;
      bodyChrome();
    }
  };
  const bodyChrome = () => {
    if (!beast || !saga?.body) return;
    const b = saga.body,
      st = beast.strip(),
      g = saga.goal?.stage === "body" ? saga.goal : null,
      chs = chaptersNow(),
      ch = g ? chs[g.step] : undefined;
    hud.head(
      `${b.name[0]!.toUpperCase()}${b.name.slice(1)} · gen ${saga.bodies?.length ?? 1}`,
      myWords(my),
      g
        ? (Math.min(g.step, chs.length) + (ch ? goalsThrough(g.goals, g.tally) : 0)) / chs.length
        : 1,
      ch && g
        ? allMet(g.goals, g.tally)
          ? `✨ ${ch.name}: earned. Have young (💞 Court) and choose one to go on into it`
          : goalLine(ch.name, g)
        : "Your world's own day",
    );
    hud.goals(g && ch ? chipsOf(g.goals, g.tally, g.gen) : []);
    hud.toward(bodyToward());
    // (Its meter toward young: full when it may court, as the meadow's own rule has it (fed and grown); it pops then.)
    const offers = beast.offers(),
      court = offers.find((o) => /court/i.test(o.label)),
      ready = !!court && (court.can || /None of its kind near/.test(court.words));
    const display=beast.display();
    if(display)hud.cell(display.words,display.score/3);
    else if (st) hud.cell(st.words, ready ? 1 : Math.min(0.97, st.fed / 0.7));
    if (st && st.ate > ateSeen) noises.play("chomp");
    if (st) ateSeen = st.ate;
    if (ready && !wasFull) {
      hud.pop();
      noises.play("pop");
      if (guide.first("body-ready"))
        hud.say(
          `You are ready for young: find one of your kind (📣 Call brings them), then press ${court!.icon} ${court!.label}`,
        );
    }
    wasFull = ready;
    hud.offers(offers);
    // (Danger: the shallows' hunter near, its grip; and the meadow's own hunters, which take a held beast as any other.)
    const whole = beast.whole;
    hud.health(whole, whole < 0.999 ? 1 - whole : 0);
    if (beast.danger !== null) {
      noises.play("danger");
      const bolt = offers.find((o) => /bolt|flee|run/i.test(o.label));
      if (guide.first("danger-body"))
        hud.say(
          `Something bigger hunts you: flee!${bolt ? ` Press ${bolt.icon} ${bolt.label}` : ""}`,
          false,
        );
    }
    noises.ambient(true, beast.danger === null ? 0 : Math.max(0, 1 - beast.danger / 22));
    // (What hunts it here, told the first time there is anything that does.)
    const hunted = beast.hunted();
    if (hunted.by.length && guide.first("hunted"))
      hud.say(`Hunted here by ${andWords(hunted.by)}: keep clear of them, or bolt`, false);
    const t = beast.told();
    if (t && t.words !== told) {
      told = t.words;
      hud.say(t.words, t.good);
    }
    hud.hintWords(moved ? "" : "Drag here to move");
  };
  /**
   * Toward its food where none is on the screen: the nearest the lights mark, by the screen's edge it lies past, with how
   * far (asked 2026-11-29: "idk what to eat"). None while it is fed, eating, or its food is the water about it.
   */
  /**
   * The screen's band the HUD leaves clear (px), from the foot of the top's column (its bar, clock, strip, told line and
   * lesson) to the top of the acts and What now?: a food light under a panel is not on the screen for the player, and the
   * arrow points to it. Read again at most twice a second (no layout read a frame).
   */
  let clearAt = -1,
    clearWas = { top: 0, foot: 0 };
  const clearBand = (): { top: number; foot: number } => {
    const now = performance.now();
    if (now - clearAt < 500 && clearWas.foot > 0) return clearWas;
    clearAt = now;
    const shown = (s: string) =>
      [...document.querySelectorAll<HTMLElement>(s)]
        .filter((e) => e.offsetParent && !e.hidden)
        .map((e) => e.getBoundingClientRect());
    clearWas = {
      top: Math.max(0, ...shown(".line-top > *").map((r) => r.bottom)),
      foot: Math.min(
        window.innerHeight,
        ...shown(".line-acts .line-act, .line-now").map((r) => r.top),
      ),
    };
    return clearWas;
  };
  const bodyToward = (): { words: string; dx: number; dy: number } | null => {
    if (!beast || hud.modal || ended) return null;
    const st = beast.strip(),
      w = window.innerWidth,
      h = window.innerHeight,
      p = beast.foodPointer(w, h, clearBand());
    // (Fed enough to court and none of its kind near to hear it: toward the nearest of its kind instead.)
    const court = beast.offers().find((o) => /Court/.test(o.label));
    if (st && court && !court.can && /None of its kind/.test(court.words)) {
      const k = beast.kinPointer(w, h, clearBand());
      if (k && !k.on)
        return { words: `Kin ${Math.round(k.d)} m`, dx: k.sx - w / 2, dy: k.sy - h / 2 };
      if (k) return null;
    }
    // (None where it stands on food already: its eat key lit.)
    const here = beast.offers().find((o) => /Eat|Graze|Browse|Peck|Feed/.test(o.label))?.can;
    if (!st || !p || p.on || here || st.fed >= 0.9 || /grazing|browsing|eating/.test(st.words))
      return null;
    return {
      words: `${p.prey ? "Prey" : "Food"} ${Math.round(p.d)} m`,
      dx: p.sx - w / 2,
      dy: p.sy - h / 2,
    };
  };
  /** Where its nearest food is from it, in words: how far, and on the screen or where the arrow points. */
  const foodWords = (): string => {
    const diet = beast?.diet(),
      p = beast?.foodPointer(window.innerWidth, window.innerHeight, clearBand());
    if (!diet) return "";
    if (diet.what.startsWith("plankton"))
      return `You eat ${diet.what}: ${diet.how}${diet.key ? ` (${diet.key})` : ""}.`;
    if (!p)
      return `You eat ${diet.what}, and none is in sight: go out and look (the meadow is wide).`;
    return `You eat ${diet.what}. The nearest ${p.prey ? "prey" : "food"} is ${Math.round(p.d)} m away, ${p.on ? "marked by a soft light on the screen" : "where the arrow at the screen's edge points"}: ${diet.how}${diet.key ? ` (${diet.key})` : ""}.${/^(grass|seeds)/.test(diet.what) ? " A kill or a bush's low leaves, lit too, feed you as well: eat at them, and your young may take to them." : ""}`;
  };
  const bodyNow = (): string => {
    const st = beast?.strip(),
      offers = beast?.offers() ?? [];
    if (!st) return "Your line has no body living now: wake, or go on as one of your line.";
    const eat = offers.find((o) => /Eat|Graze|Browse|Peck|Feed/.test(o.label)),
      court = offers.find((o) => /Court/i.test(o.label));
    if (st.fed < 0.7)
      return eat?.can
        ? `Eat: press ${eat.icon} ${eat.label}. You need to be well fed to have young.`
        : `${foodWords() || eat?.words || "Find food"} You need to be well fed to have young.`;
    if (court) {
      const kin = /None of its kind/.test(court.words)
        ? beast?.kinPointer(window.innerWidth, window.innerHeight, clearBand())
        : null;
      return court.can
        ? `You are well fed: press ${court.icon} ${court.label} to have young, and choose which one your line goes on in.`
        : kin
          ? `${court.words}. The nearest of your kind is ${Math.round(kin.d)} m away, ${kin.on ? "on the screen" : "where the arrow at the screen's edge points"}: go to it, then 💞 Court.`
          : `${court.words}.`;
    }
    return "Keep fed and keep clear of hunters; when you can, have young.";
  };

  // —— Its pages ————————————————————————————————————————————————————————————————————————————————————————————————————

  /** The realm's goals as the hand has done them, and the stars' as the world stands. */
  const realmTally = (): Tally =>
    // (Its years ruled by its own council, the god's hand having moved it on: its goals are behind it.)
    saga?.hand?.some((x) => x.from === "realm")
      ? Object.fromEntries(realmGoals().map((x) => [x.id, x.need]))
      : {
          word: saga?.ruled?.words ?? 0,
          kinds: saga?.ruled?.kinds.length ?? 0,
          years: saga?.ruled?.years ?? 0,
        };
  const realmMet = () => allMet(realmGoals(), realmTally());
  const starsTally = (): Tally => {
    const st = storyStars;
    return {
      // (Its way to a ship, in a hundred: every craft on the way, its firsts in orbit, its machines; all once one sails.)
      // (None while no realm holds its land: a fallen realm's wants are none, and were told as all of its way.)
      way: !st?.realm
        ? 0
        : st.ships.length || !st.wants.length
          ? 100
          : Math.round((100 * st.path.done) / Math.max(1, st.path.of)),
      ask: st?.asked || guide.done.includes("ask") ? 1 : 0,
      sail: st?.ships.length ? 1 : 0,
      ride: guide.done.includes("ride") ? 1 : 0,
      settle: st?.ships.filter((x) => x.arrived).length ?? 0,
      meet: saga?.starMet?.length ? 1 : 0,
      win: saga?.won?.length ? 1 : 0,
    };
  };
  /** A goal as its page tells it: met or not, its words, how far it has come, and why it is the way on. */
  const goalFact = (x: Goal, t: Readonly<Tally>) =>
    fact(
      `${met(x, t) ? "✓" : "○"} ${x.icon} ${x.words}`,
      `${countWords(x, t)}${x.why ? `. ${x.why}` : ""}`,
    );
  /** The steps of a stage in order: earned, being earned, to come. */
  const stepList = (names: readonly string[], at: number) => {
    const list = el("ul", "line-rungs");
    names.forEach((n, i) => {
      const li = el("li", i < at ? "passed" : "");
      li.textContent = `${i < at ? "✓" : i === at ? "▶" : "○"} ${n}`;
      list.append(li);
    });
    return list;
  };
  /** The goals' page: the step the line is earning, its goals, the generation's dare, and the stage's steps. */
  /** What its cells are, as its first body is shaped by them (rules cellLegacy): what it ate, how it lived, its parts. */
  const cellCarried = (): CellCarried | null => {
    const t = traits ?? saga?.first;
    return t ? { size: t.size, base: t.base, light: t.light, parts: t.parts ?? {} } : null;
  };
  /** What its first body will carry of its cells, in words, for the player to see coming. */
  const carriesWords = () => {
    const c = cellCarried();
    return c ? cellLegacy(c).words.join("; ") : "";
  };
  const goalsPage = (L: (text: string, r: string) => HTMLElement): LinePage => {
    const g = saga?.goal,
      more = fact("More", L("How a line goes on ›", "help:goals"));
    const genFacts = (gen: GoalState["gen"]) =>
      gen
        ? [
            fact(
              `🎲 This generation's dare`,
              `${gen.dare.words}: ${gen.met ? "met" : gen.missed ? "missed" : countWords(gen.dare as Goal, gen.tally)}. Met, it feeds you, and counts toward a step's dare goal; each generation has its own.`,
            ),
            ...(gen.words ? [fact("This generation's happening", gen.words)] : []),
          ]
        : [];
    if (goalsFar) {
      const stars = goalsFar === "story:stars",
        gs = stars ? starsGoals() : realmGoals(),
        t = stars ? starsTally() : realmTally();
      return {
        title: stars ? "Your realm at the stars" : "Your realm's way on",
        help: "help:goals",
        parts: [
          para(
            stars
              ? "Your line's last stage: its people among the stars. Each world settled is your line's."
              : "Rule your realm's years: once you have given its council's word in three ways over three years, its stars are open to you.",
          ),
          ...gs.map((x) => goalFact(x, t)),
          ...(stars
            ? [fact("Peoples", L("👋 The peoples among your stars ›", "stars:others"))]
            : []),
          ...sparkFacts(true),
          ...handKey(),
          more,
        ],
      };
    }
    if (g?.stage === "band") {
      return {
        title: "Your band's way on",
        help: "help:goals",
        parts: [
          para(
            "A band settles when it has what settling takes: a hunt or gathering trip, children born, and the seed it dropped come up where it camped. Meet each, and 🌱 Sow teaches your land to sow.",
          ),
          ...g.goals.map((x) => goalFact(x, g.tally)),
          fact("Neighbours", L("🤝 The bands about yours ›", "band:neighbours")),
          ...sparkFacts(false),
          ...handKey(),
          more,
        ],
      };
    }
    if (g?.stage === "body") {
      const chs = chaptersNow(),
        ch = chs[g.step];
      return {
        title: "Your line's way on",
        help: "help:goals",
        parts: [
          para(
            "Your line goes on by what it does, not by waiting. Meet this age's goals, then have young: the young you choose carries your line into the next age at once, the years between bred on by themselves.",
          ),
          ...(ch
            ? [
                fact("Now earning", `${ch.name} (${myWords(ch.to)}): ${ch.brings}`),
                ...g.goals.map((x) => goalFact(x, g.tally)),
              ]
            : []),
          ...genFacts(g.gen),
          fact(
            "✨ Sparks to shape your young",
            `${saga?.sparks ?? 0}: one for each dare met, two for each age earned. When you choose your young, spend them to make it larger, keener or swifter.`,
          ),
          para("Its ages, from its first bodies to now:"),
          stepList(
            chs.map((c) => c.name),
            g.step,
          ),
          ...handKey(),
          more,
        ],
      };
    }
    const steps = stepsNow(),
      st = g?.stage === "cell" ? steps[g.step] : undefined;
    return {
      title: "Your line's way on",
      help: "help:goals",
      parts: [
        para(
          "Your line goes on by what it does, not by waiting. Meet a step's goals and your world's dawn comes to that step at once: what arose then arises about you, and your next daughters may take it up.",
        ),
        ...(st && g
          ? [
              fact("Now earning", `${st.name} (${myWords(st.at)}): ${st.brings}`),
              ...g.goals.map((x) => goalFact(x, g.tally)),
            ]
          : [para("Every step of your cell's stage is earned.")]),
        ...genFacts(g?.gen ?? null),
        // (What its cells will carry into its first body: seen coming, changing as its daughters take up parts.)
        ...(carriesWords() ? [fact("🐚 Its first body will carry", carriesWords())] : []),
        para("The steps of your cell's stage, as your world's dawn had them:"),
        stepList(
          steps.map((x) => `${x.name}, ${myWords(x.at)}`),
          g?.stage === "cell" ? g.step : steps.length,
        ),
        ...handKey(),
        more,
      ],
    };
  };

  const pageOf = (ref: string): LinePage => {
    const t = traits,
      f = facts,
      s = saga,
      L = (text: string, r: string) => pages.link(text, r);
    if (ref === "goals") return goalsPage(L);
    if (ref === "band:neighbours") return neighboursPage();
    if (ref === "stars:others") return othersPage();
    // (Its stars open once its realm's years are ruled: before, what is left to do, and the way to its council.)
    if (ref === "story:stars" && storyWorld?.realm && storyCouncil && !realmMet())
      return {
        title: "Its stars",
        help: "help:goals",
        parts: [
          para(
            "Your realm looks to the stars once you have ruled it: give its council's word in three ways (build, court, a law, war or peace) and rule three years.",
          ),
          ...realmGoals().map((x) => goalFact(x, realmTally())),
          fact("Its council", L("Its year ›", "story:year")),
        ],
      };
    const told = ref.startsWith("story:")
      ? storyPage(ref, storyNow(), L, goSee, sendShip, ruleKey, space)
      : null;
    if (told) return told;
    if (ref === "cell" && t && f && s) {
      const c = drop && hand ? heldCell(drop, hand) : null,
        w = worth(t.size),
        re = reynoldsOf(t, f);
      return {
        title: `Your cell, generation ${s.gens.length + 1}`,
        help: "help:cell",
        parts: [
          fact("Size", `${t.size.toFixed(1)} µm across (a hair is some 80)`),
          fact("Speed", `${speedOf(t).toFixed(1)} µm a second in ${f.liquidName}`),
          fact(
            "Its liquid",
            `${f.liquidName}, ${(mediumOf(f).mu * 1000).toFixed(2)} mPa·s thick: at your size the Reynolds number is ${smallWords(re)}, so the liquid holds you like honey and you stop the moment you stop pushing`,
          ),
          fact(
            "Gathered",
            c
              ? `${Math.round((c.energy / (2 * w)) * 100)}% of what it takes to divide (twice what you are worth, your size to the 1.5)`
              : "—",
          ),
          fact(
            "Lives by",
            [
              t.base === "rock" ? "the chemistry of its rock grain" : "what floats in the water",
              t.light ? `light (${f.pigment})` : "",
              t.nucleus ? "taking in smaller cells" : "",
            ]
              .filter(Boolean)
              .join(", "),
          ),
          fact("Its skin", `${f.membrane} membranes, as all life on this world`),
          fact(
            "Its parts",
            Object.keys(t.parts ?? {}).length
              ? Object.entries(t.parts ?? {})
                  .map(
                    ([id, n]) =>
                      `${PARTS[id as PartId].name}${n! > 1 ? " (grown larger)" : ""}: ${PARTS[id as PartId].does}`,
                  )
                  .join("; ")
              : "none yet: each daughter may grow one",
          ),
          fact(
            "It eats",
            t.nucleus
              ? "specks, and cells it takes in (both: a grazer and a hunter)"
              : t.base === "rock"
                ? "its grain's chemistry, and specks"
                : "specks (a grazer)",
          ),
          fact("Its line", L(`${s.gens.length + 1} generations so far ›`, "line")),
          fact("Its world", L("What its seas are, and its dawn ›", "world")),
          fact("The drop", L("What lives about it ›", "drop")),
        ],
      };
    }
    if (ref === "body" && s?.body && f) {
      const b = s.body;
      return {
        title: `Your line's body, generation ${s.bodies?.length ?? 1}`,
        help: "help:body",
        parts: [
          fact("Its way", b.name),
          fact("Weight", massText(b.genome.mass)),
          ...(() => {
            const tier = sizeTier(b.genome.mass),
              h = beast?.hunted() ?? { by: [], larger: 0 };
            return [
              fact(
                "Its size",
                `${tier.words}${tier.next !== null ? ` (the next size up from ${massText(tier.next)})` : ""}; ${h.larger ? `${h.larger} kinds about it are larger` : "nothing about it is larger"}`,
              ),
              fact("Hunted by", h.by.length ? andWords(h.by) : "nothing here hunts it"),
            ];
          })(),
          fact(
            "Body",
            `${b.body.legs ? `${b.body.legs} pairs of legs` : "no legs"}, ${b.body.fins ? `${b.body.fins} pairs of fins` : "no fins"}, ${b.body.covering} skin, eats ${eatsWords(b.way, b.genome.diet, b.body.eats, b.genome.neck)}`,
          ),
          ...b.reasons.map((r) => para(r, "line-para small")),
          fact(
            "Its line",
            L(`${s.gens.length + (s.bodies?.length ?? 0)} generations so far ›`, "line"),
          ),
          fact("Its world", L("What its seas are, and its dawn ›", "world")),
        ],
      };
    }
    if (ref === "line" && s && f) {
      const list = el("ol", "line-gens");
      const line = s.ancestry ?? lineAt(s.first, s.digest, sagaId, s.gens, (at) => gatesNow(at), f);
      line.forEach((x, i) => {
        const li = el("li");
        li.append(L(`Generation ${i + 1}: ${x.size.toFixed(1)} µm, ${wayWord(x)} ›`, `gen:${i}`));
        list.append(li);
      });
      return {
        title: "Your line",
        help: "help:daughters",
        parts: [
          para(
            `Begun ${myWords(cellSpan(rungs).from)}${s.fromName ? `, to live the line of ${s.fromName}` : ""}. ${s.deaths ? `${s.deaths} of your cells were lost on the way; the line went on in its own.` : ""}`,
          ),
          list,
          ...(s.bodies?.length ? [para("Past its cells, its bodies:"), bodiesList(s)] : []),
        ],
      };
    }
    if (ref.startsWith("gen:") && s && f) {
      const i = Number(ref.slice(4)),
        line = s.ancestry ?? lineAt(s.first, s.digest, sagaId, s.gens, (at) => gatesNow(at), f),
        x = line[i],
        g = i > 0 ? s.gens[i - 1] : undefined;
      if (!x)
        return { title: "Not in the line", parts: [para("That generation is not in your line.")] };
      return {
        title: `Generation ${i + 1}`,
        help: "help:daughters",
        parts: [
          fact("Size", `${x.size.toFixed(1)} µm across`),
          fact("Speed", `${speedOf(x).toFixed(1)} µm a second`),
          fact("Way", wayWord(x)),
          ...(g
            ? [
                fact("When", myWords(g.my)),
                fact(
                  "Chosen",
                  `daughter ${g.pick + 1}${g.took ? `, which took up ${TOOK_WORDS[g.took]}` : ""}`,
                ),
                ...g.reasons.map((r) => para(r, "line-para small")),
              ]
            : [para("The first cell of your line, as the first small cells of your world were.")]),
          fact(
            "Around it",
            ...(i > 0 ? [L("‹ The one before", `gen:${i - 1}`), " "] : []),
            ...(i + 1 < line.length ? [L("The one after ›", `gen:${i + 1}`)] : []),
          ),
        ],
      };
    }
    if (ref === "world" && f) {
      const list = el("ul", "line-rungs");
      for (const r of rungs) {
        const li = el("li", r.at >= my ? "passed" : "");
        li.textContent = `${r.at >= my ? "✓" : "○"} ${r.name}, ${myWords(r.at)}`;
        list.append(li);
      }
      return {
        title: `Your world's seas`,
        help: "help:cell",
        parts: [
          fact(
            "Its seas",
            `${f.liquidName} (${(mediumOf(f).mu * 1000).toFixed(2)} mPa·s, ${mediumOf(f).rho} kg in a cubic metre)`,
          ),
          fact("Its life is", `of ${f.family}, with ${f.membrane} membranes`),
          fact(
            "It catches light with",
            f.pigment === "polyimine"
              ? "nothing that light can drive here (too little reaches)"
              : f.pigment,
          ),
          fact(
            "Its pull",
            `${f.gravity.toFixed(2)} of Earth's (nothing to a cell: its liquid's thickness is all it feels)`,
          ),
          para(
            "The steps of its dawn, as they came: each opens to your line no earlier than it came to your world.",
          ),
          list,
        ],
      };
    }
    if (ref === "drop" && drop) {
      const n = drop.kinds.map(() => 0);
      for (const c of drop.cells) n[c.kind]!++;
      return {
        title: "The drop about your cell",
        help: "help:acts",
        parts: [
          ...drop.kinds.map((k, i) =>
            fact(
              k.name,
              drop!.risen[i]
                ? `${n[i]} now, some ${k.size} µm across${k.runs ? `, living on ${k.runs}` : ""}`
                : "not yet arisen",
            ),
          ),
          para(
            "Your own line is ringed. A hunting cell takes in any cell under half its size that it reaches.",
          ),
        ],
      };
    }
    const h = HELP[ref];
    if (h)
      return {
        title: h[0],
        help: ref === "help:pages" ? "help:pages" : "help:mode",
        parts: [
          ...h[1].map((p) => para(p)),
          fact(
            "More",
            ...HELP_LINKS.filter(([r]) => r !== ref).map(([r, text]) => L(`${text} ›`, r)),
          ),
        ],
      };
    return { title: "Nothing here", parts: [para("There is no such page.")] };
  };

  // —— Each frame ——————————————————————————————————————————————————————————————————————————————————————————————————————


  const fieldMarks = Array.from({ length: 3 }, () => {
    const b = el("button", "line-field-mark");
    b.hidden = true;
    hud.foot.append(b);
    return b;
  });
  const campKeys = el("div", "line-camp-keys");
  const huntKey = el("button", "", "Hunt"),
    meetKey = el("button", "", "Neighbours");
  const trackGame = () => {
    if (!band?.band || !band.meadow) return;
    const r = band.hunt();
    hud.say(r.words, r.good);
    if (r.good) guide.did("hunt");
  };
  huntKey.onclick = trackGame;
  meetKey.onclick = () => openPage("band:neighbours");
  campKeys.append(huntKey, meetKey);
  campKeys.hidden = true;
  hud.foot.append(campKeys);
  let markAt = 0,
    swim: { owner: DropHand; x: number; y: number; until: number } | null = null;
  function updateField() {
    if(activeBattle&&activeBattle.r===saga?.raid&&leading)return;
    const mode =
      ride.on || farAt === "story:stars"
        ? "flight"
        : farAt === "story:year"
          ? "realm"
          : leading
            ? settled
              ? "village"
              : "camp"
            : living
              ? "body"
              : "cell";
    if (hud.element.dataset.play !== mode) hud.element.dataset.play = mode;
    campKeys.hidden = !leading || !!ride.on || !!placement || !!band?.worker() || !!risen;
    raidKey.hidden=campKeys.hidden||!neighbours.some(n=>n.met!=="feast")
    if (!campKeys.hidden && band) {
      huntKey.disabled = band.hour() < 7.5 || band.hour() >= 18;
      huntKey.title = huntKey.disabled ? "Hunt in daylight" : "Send hunters";
    }
    if (
      hud.modal ||
      ended ||
      ride.on ||
      risen ||
      !clock.scale ||
      (!living && !leading && hand?.dividing)
    ) {
      for (const b of fieldMarks) b.hidden = true;
      return;
    }
    if (performance.now() < markAt || fieldMarks.some(b=>b.matches(":active"))) return;
    markAt = performance.now() + 110;
    const placed: { x: number; y: number }[] = [];
    const top = hud.top.getBoundingClientRect().bottom;
    const mark = (x: number, y: number, label: string, kind: string, act: () => void) => {
      if (
        x < 42 ||
        x > innerWidth - 42 ||
        y < top + 22 ||
        y > innerHeight - (leading ? 195 : 115) ||
        placed.some((p) => Math.abs(p.x - x) < 94 && Math.abs(p.y - y) < 47)
      )
        return;
      const b = fieldMarks[placed.length];
      if (!b) return;
      placed.push({ x, y });
      b.hidden = false;
      b.dataset.kind = kind;
      if (b.textContent !== label) b.textContent = label;
      const priorX=Number(b.dataset.x),priorY=Number(b.dataset.y);
      if(!Number.isFinite(priorX)||Math.hypot(priorX-x,priorY-y)>14){
        b.dataset.x=String(x);b.dataset.y=String(y);
        b.style.transform =
          "translate(" + Math.round(x) + "px," + Math.round(y) + "px) translate(-50%,-50%)";
      }
      b.onclick = act;
    };
    if (
      leading &&
      band?.band &&
      band.meadow &&
      !placement &&
      !band.worker() &&
      band.hour() >= 7.5 &&
      band.hour() < 18
    ) {
      const q = band.trackGame();
      if (q) mark(q.x, q.y - 32, band.band.quarry >= 0 ? "Track" : "Hunt", "hunt", trackGame);
    }
    if(leading&&band?.band&&!placement&&!band.worker()){
      neighbours.forEach((n,i)=>{
        const c=band?.camps[n.cell+"."+n.id], p=c&&band?.campScreen(c);
        if(p&&n.met!=="feast")mark(p.x,p.y-27,"Visit · "+(i+1),"danger",()=>raid(i,"rush",false,true));
      });
    } else if (living && beast) {
      for (const p of beast.encounters()) {
        mark(p.x, p.y - 33, p.label, p.kind, () => {
          const msg = beast?.tap(p.x, p.y, p.id);
          if (msg) hud.say(msg, true);
        });
        if (placed.length === 3) break;
      }
    } else if (!leading && hand && drop && micro) {
      const c = heldCell(drop, hand),
        food = c && freeFoodOf(drop, c, hand.speed);
      if(c&&threatOf(drop,c)!==null){
        const away=lookOf(drop,c),owner=hand;
        if(away){
          const d=Math.max(0.01,Math.hypot(away.dx,away.dy));
          mark(innerWidth/2,innerHeight*0.64,"Evade","danger",()=>{
            if(drop)swim={owner,x:c.x-32*away.dx/d,y:Math.max(1,Math.min(FIELD_H-1,c.y-32*away.dy/d)),until:drop.t+2};
          });
        }
      }
      if (c && food && food.d > 2) {
        const x = c.x + food.dx,
          y = c.y + food.dy,
          owner = hand;
        const pos = roundOf({ id: c.id, x: FIELD_W / 2 + food.dx, y });
        pos.z = moteDepth(FIELD_W / 2 + food.dx, y);
        const a = micro.onScreen(pos);
        if (a)
          mark(a.x, a.y - 29, "Feed", "food", () => {
            if (drop) swim = { owner, x, y, until: drop.t + 5 };
          });
      }
    }
    for (let i = placed.length; i < fieldMarks.length; i++) fieldMarks[i]!.hidden = true;
  }
  const frame = (dt: number) => {
    updateField()
    keepAway();
    if (ride.on) return ride.frame(dt);
    if (leading) return bandFrame(dt);
    if (living) return bodyFrame(dt);
    if (!drop || !hand || !traits || !micro) return;
    const paused = hud.modal || hand.dividing || ended;
    if (!paused) {
      owed += Math.min(0.1, dt);
      let n = 0;
      const t0 = performance.now();
      while (owed >= STEP && n < 4) {
        const press = hud.takePressed()[0];
        if (press !== undefined) {
          const o = offersNow()[press];
          if (o) {
            if (!o.can) hud.say(o.words, false);
            hand.act = o.act;
          }
        }
        const s = hud.stick();
        hand.mx = s.x;
        hand.my = s.y;
        if (swim) {
          const c = heldCell(drop, hand);
          if (!c || swim.owner !== hand || s.x || s.y || drop.t > swim.until || press !== undefined)
            swim = null;
          else {
            const dx = gap(c.x, swim.x, FIELD_W),
              dy = swim.y - c.y,
              d = Math.hypot(dx, dy);
            if (d < 0.45) swim = null;
            else {
              hand.mx = dx / d;
              hand.my = dy / d;
            }
          }
        }
        stepHeld(drop, hand);
        owed -= STEP;
        n++;
      }
      if (n) {
        stepMs += performance.now() - t0;
        steps += n;
      }
      if (n === 4) owed = 0;
      // (What it gathered is the line's to tell; its clock goes on only by the steps it earns: earnStep.)
      if (hand.gained > 0) {
        if (saga) saga.gathered += hand.gained;
        hand.gained = 0;
      }
      const ate = Math.max(0, hand.ate - ateSeen);
      if (ate) {
        noises.play("chomp");
        juice?.bite();
        // (What the line has eaten as a cell, all its generations: its stage's payoff adds it up.)
        if (saga) saga.ate += ate;
      }
      ateSeen = hand.ate;
      // (Its goals counted: what it ate, where, what it took in, how far it swam, a hunter got clear of.)
      const held = heldCell(drop, hand);
      if (held && !hand.ended) cellCount(held, ate, n * STEP);
      if (hapBase && drop.t >= hapUntil) {
        endHap();
        hud.say("The water is as it was again");
      }
      played += dt;
      if (hand.steered > 1.2) guide.did("steer");
      if (hand.ate >= 3) guide.did("eat");
      if (hand.dividing && !choosing) {
        guide.did("divide");
        openPicker();
      } else if (hand.ended && !ended) lost();
      if (performance.now() - keptAt > KEEP_EVERY) void keepSaga();
    } else hud.takePressed();
    if (hand.dividing && !hud.modal) openPicker();
    eye(dt);
    const c = heldCell(drop, hand);
    const round = roundDrop(aboutHeld(drop, hand), c ? hand.id : null);
    if (c) {
      // (The cell held made lively: its eyes, its parts, its squash and stretch, its bites and its grip's ring.)
      juice ??= new CellJuice(d.stage, micro.root as never);
      juice.root.enabled = true;
      juice.update(
        round,
        c.kind,
        roundOf({ id: c.id, x: FIELD_W / 2, y: c.y }),
        Math.max(0.12, c.size * (12 / 180) * 1.7),
        c.heading,
        paused ? 0 : Math.min(1, Math.hypot(hand.mx, hand.my)),
        traits,
        lookOf(drop, c),
        1 - hand.caught / ENGULF,
        Math.min(0.1, dt),
      );
    } else if (juice) juice.root.enabled = false;
    micro.living(round, colours(), plan?.drop?.grain?.color);
    depth ??= new DepthLayer(d.stage, micro.root as never);
    depth.update(beyondOf(), traits.size, played, 0, cy);
    const now = performance.now();
    if (now - hudAt >= HUD_EVERY) {
      hudAt = now;
      chrome();
    }
  };
  const colours = () => plan?.drop?.kinds.map((k) => k.color) ?? [];
  /** The larger lives of the water beyond the drop: its kinds at their sizes and, once its first bodies come, those. */
  const beyondOf = (): Beyond[] => {
    const kinds = plan?.drop?.kinds ?? [],
      out: Beyond[] = kinds.map((k) => ({ size: k.size, color: k.color }));
    if (traits?.together || my <= rungAt("together"))
      out.push({ size: 600, color: [0.85, 0.7, 0.6] });
    return out;
  };

  /** The eye beside the drop's slab, on the cell held (it stays in the middle across: the drop wraps about it). */
  const eye = (dt: number) => {
    const c = drop && hand ? heldCell(drop, hand) : null,
      cam = d.stage.camera,
      tan = Math.tan((22.5 * Math.PI) / 180),
      aspect = innerWidth / Math.max(1, innerHeight),
      // (As the line grows the eye eases out: it shows some twenty-four of the cell held across, never less than 48 µm nor
      // more than the drop, eased over a second and a half: growth is felt, nothing leaps.)
      want = Math.max(
        39,
        Math.min(170, 20 * (traits?.size ?? 2) * (traits ? partEffects(traits).sight : 1)),
      ),
      k0 = across ? 1 - Math.exp(-Math.min(0.1, dt) / 1.5) : 1,
      wide = (across += (want - across) * k0) * (12 / 180),
      far = Math.max(wide / (2 * tan), (wide * 0.75) / (2 * tan * aspect)) * hud.zoom,
      high = 2 * far * tan;
    if (c) {
      const at = roundOf({ id: c.id, x: FIELD_W / 2, y: c.y }),
        room = Math.max(0, 4.6 - high / 2),
        y = Math.max(-room, Math.min(room, at.y)),
        k = framed ? 1 - Math.exp(-Math.min(0.1, dt) / 0.35) : 1;
      cy += (y - cy) * k;
      cz += (at.z - cz) * k;
      framed = true;
    }
    cam.setPosition(0, cy, cz + far);
    cam.lookAt(0, cy, cz);
  };

  const offersNow = () => {
    const c = drop && hand ? heldCell(drop, hand) : null;
    return cellOffers({
      t: traits!,
      gates: gatesNow(),
      energy: c?.energy ?? 0,
      prey: c && traits!.nucleus ? (drop!.kinds[preyOf(drop!, c)?.kind ?? -1]?.name ?? null) : null,
      basking: !!hand?.bask,
      light: c && drop ? lightAt(drop, c.y) : 0,
      mating: hand?.mate != null,
    });
  };

  /** The chrome's words, as the line stands. */
  const chrome = () => {
    if (!drop || !hand || !traits || !saga) return;
    const c = heldCell(drop, hand),
      g = saga.goal?.stage === "cell" ? saga.goal : null,
      steps = stepsNow(),
      st = g ? steps[g.step] : undefined;
    // (The bar: the share of the cell's steps earned, this one's goals partly; its words the step and its next goal.)
    hud.head(
      `Your cell · gen ${saga.gens.length + 1}`,
      myWords(my),
      g
        ? (Math.min(g.step, steps.length) + (st ? goalsThrough(g.goals, g.tally) : 0)) /
            steps.length
        : 1,
      st && g
        ? goalLine(st.name, g)
        : saga.stage === "body"
          ? "✨ Your line has come through its ages"
          : "✨ Your world's first bodies: earned",
    );
    hud.goals(g && st ? chipsOf(g.goals, g.tally, g.gen) : []);
    hud.toward(choosing ? null : towardNow());
    if (c) {
      const w = worth(traits.size);
      // (The meter: from empty as a daughter newly divided, with its worth, to full at twice it.)
      const full = (c.energy - w) / w;
      const readiness = full >= 1 ? (traits.nucleus ? "Mate ready" : "Divide ready") : Math.max(0, Math.floor(full * 100)) + "%";
      hud.cell(
        `${traits.size.toFixed(1)} µm · ${speedOf(traits).toFixed(1)} µm/s · ${readiness}`,
        full,
      );
      if (full >= 1 && !wasFull) {
        hud.pop();
        noises.play("pop");
        if (guide.first(traits.nucleus ? "full-mate" : "full"))
          hud.say(
            traits.nucleus
              ? "Your meter is full: call a mate! Press 💞 (Space), and your young will mix the two of you"
              : "Your meter is full: divide! Press ➗ (Space)",
          );
      }
      wasFull = full >= 1;
    }
    hud.offers(offersNow());
    hud.health(1 - hand.caught / ENGULF, hand.hurt);
    if (hand.caught > 0 && guide.first("caught"))
      hud.say("Caught! Swim hard, or dart (E), to pull free", false);
    if (c) {
      const near = threatOf(drop, c);
      if (near !== null && near < 34 * partEffects(traits).sight) {
        if (guide.first("danger"))
          hud.say("Something bigger is near: flee! Dart away with 💨 (E)", false);
        noises.play("danger");
      }
      if (traits.nucleus && preyOf(drop, c) && guide.first("prey"))
        hud.say("Smaller cells are food now: take one in with 🫧 (F)");
      if (
        beyondOf().some((l) => l.size > traits!.size * 1.6) &&
        played > 20 &&
        guide.first("beyond")
      )
        hud.say("Far behind, larger lives drift by: grow, and one day your line is their size");
      noises.ambient(true, near === null ? 0 : Math.max(0, 1 - near / 40));
    }
    const t = hand.told;
    if (t && t.words !== told) {
      told = t.words;
      hud.say(t.words, t.good);
    }
    hud.hintWords(hand.steered > 3 ? "" : "Drag here to swim");
  };

  const nowState = () => {
    const c = drop && hand ? heldCell(drop, hand) : null;
    return {
      moved: (hand?.steered ?? 0) > 1,
      ate: hand?.ate ?? 0,
      energy: c?.energy ?? 0,
      t: traits!,
      choosing: !!choosing,
      food: c && drop && hand ? freeFoodOf(drop, c, hand.speed) : null,
      threat: c && drop ? threatOf(drop, c) : null,
      gates: gatesNow(),
      my,
      rungs,
      basking: !!hand?.bask,
      light: c && drop ? lightAt(drop, c.y) : 0,
      toward: towardNow(),
      prey: (() => {
        const p = c && drop && traits?.nucleus ? preyOf(drop, c) : null;
        if (!p || !c) return null;
        const dx = gap(c.x, p.x, FIELD_W),
          dy = gap(c.y, p.y, FIELD_H);
        return { d: Math.hypot(dx, dy), dx, dy };
      })(),
    };
  };
  /**
   * The step's goal that is a place to go and not yet met, from where the cell is: up into the lit water (its line, a
   * quarter of the way down the drop for "rise", a third for "lit": cellCount's). Null: none, or already there.
   */
  const towardNow = (): { words: string; dx: number; dy: number } | null => {
    const g = saga?.goal,
      c = drop && hand ? heldCell(drop, hand) : null;
    if (!g || g.stage !== "cell" || !c || !drop || drop.habitat === "soil") return null;
    const open = (id: string) => g.goals.some((x) => x.id === id && !met(x, g.tally));
    const line = open("rise") ? FIELD_H / 4 : open("lit") ? FIELD_H / 3 : null;
    if (line === null || c.y < line) {
      if (!hand || !traits || c.energy >= 2 * worth(traits.size) || hand.bask || hand.caught > 0) return null;
      const food = freeFoodOf(drop, c, hand.speed);
      return food && food.d > 3 ? { words: "Food", dx: food.dx, dy: food.dy } : null;
    }
    return {
      words: open("rise") ? "Swim up into the lit water" : "Feed up in the lit water",
      dx: 0,
      dy: line - 2 - c.y,
    };
  };

  // (Wake, or Make it so: once the line has come anywhere, both are offered; the world it was lived in is kept either way.)
  hud.onWake = () => {
    if (hud.layer.querySelector(".line-year-pace")) { hud.say("Finish or stop the year advance first.",false); return; }
    if (!saga || !(saga.gens.length || saga.body)) return void flow.wake();
    const asked = card(
      "Wake, or make it so?",
      [
        "☀️ Wake: back to your world as it is. Nothing in it has changed.",
        "✨ Make it so: a new world is made from your world's beginning, with your line in it. What your cell ate is what prospered in its first seas, and the ways your body lived prospered in their ages. Your world as it is now is kept.",
      ],
      [key("☀️ Wake", () => void flow.wake(), true), key("✨ Make it so", () => void makeItSo())],
      "help:makeso",
    );
    // (With a body: a name for the people your line may become; left empty, they are named as the world names their kind.)
    if (saga.body) {
      const label = el("label", "line-name"),
        input = document.createElement("input");
      input.type = "text";
      input.maxLength = 24;
      input.placeholder = "or as the world names them";
      input.value = saga.named ?? "";
      input.oninput = () => {
        const v = input.value.replace(/[^A-Za-z -]/g, "").trim();
        if (saga) saga.named = v || undefined;
      };
      label.append(el("span", "", "Name your people, should they rise:"), input);
      asked.querySelector(".line-card-row")?.before(label);
    }
    layer(asked);
  };
  /** The line made so: the world's seed with the acts the line lived, the world kept, the new world opened from year 0. */
  const makeItSo = async () => {
    if (!saga) return;
    const made = await d.client.query<{ seed: string; acts: string[] }>({
      type: "line.makeSo",
      args: {
        // (The way its cell came to: the cell it lives in, or the last it lived in.)
        cell: wayOf(traits ?? saga.first),
        bodies: (saga.bodies ?? []).map((b) => ({ my: b.my, way: b.way })),
        node: saga.node ?? null,
        // (Its body as you leave it: the one your line lives in now; and what you call it, its people's name if they rise.)
        genome: saga.body?.genome ?? null,
        name: saga.named ?? null,
      },
    });
    if (!made.acts.length) {
      hud.say(
        "Your line has made nothing yet that would change its world: live it on, then make it so.",
        false,
      );
      return;
    }
    // (What the new world will hold of it, shown while it is made: the body your line lives in, its picture.)
    const made1 = card(
      "Making it so…",
      [
        saga.body
          ? `Your line, the ${saga.body.name}, lives on to now in the new world: as you left it, ${sizeTier(saga.body.genome.mass).words} and a ${saga.body.way}. Find it in its tree of life as “Your line”.`
          : "Your cell's way prospers in the new world's first seas.",
        "Your world as it is now is kept in your saves.",
      ],
      [],
      "help:makeso",
    );
    if (saga.body)
      made1.querySelector(".line-card-head")?.after(beastPicture(portraitBody(saga.body), null));
    layer(made1);
    // (Your world kept as the game keeps it, its own save: app/main.ts's checkpoint, by the same name; and what rose in the
    // new world read meanwhile: your line's people, named for it, where its clade can rise there.)
    const params = new URLSearchParams(location.search),
      universe = params.get("universe") ?? "earth",
      [saved, rises] = await Promise.all([
        d.checkpoint(),
        saga.body
          ? d.client
              .query<LineRises>({ type: "line.rises", args: { seed: made.seed } })
              .catch(() => null)
          : Promise.resolve(null),
      ]);
    if (!saved) {
      layer(card("Save failed", ["Your world is still open. Try saving again before creating the new world."],
        [key("Go back", () => layer(null)), key("Retry", () => void makeItSo())], "help:makeso"));
      return;
    }
    const open = () => {
      location.search = `?universe=${encodeURIComponent(universe)}&seed=${encodeURIComponent(made.seed)}`;
    };
    if (!rises?.people || !saga.body) return open();
    const p = rises.people,
      them = `${p.size} kg, handling things with their ${p.hold}`,
      // (Named by the hand: said so, so a name and a kind that differ read as meant; else named as the world names them.)
      kind = rises.named ? `named for your line: ${p.clade} of ${them}` : them;
    // Transfer only the biological history to a fresh world. Keep the old
    // world's politics, settlements, IDs and saves entirely separate.
    const leadDescendants = async () => {
      if (!saga?.body || !facts) return;
      try {
        const target = universe+":"+made.seed+":auto";
        if ((await d.client.saves()).some(x=>x.name===target)) {
          layer(card("This world already has a save",["Continue the saved world to protect its history."],
            [key("Open saved world",()=>{ location.search="?"+new URLSearchParams({universe,seed:made.seed,load:target,hold:"1"}); }),
             key("Back",()=>layer(risen),true)],"help:makeso"));
          return;
        }
        const history=saga.ancestry ?? lineAt(saga.first,saga.digest,sagaId,saga.gens,at=>gatesNow(at),facts);
        const next:SagaData={
          v:2,digest:"",began:0,from:null,fromName:saga.fromName,stage:"body",my:0,
          first:saga.first,gens:saga.gens,ancestry:history,body:saga.body,bodies:saga.bodies,
          gathered:saga.gathered,ate:saga.ate,deaths:saga.deaths,way:saga.way,sparks:saga.sparks,
          named:saga.named,hand:saga.hand
        };
        sessionStorage.setItem("causalis.descendants",JSON.stringify({target,next}));
        location.search="?"+new URLSearchParams({universe,seed:made.seed,hold:"1",descendants:"1"});
      } catch {
        hud.say("Could not carry the line across. Your original world is saved.",false);
      }
    };
    const risen = card(
      rises.risen
        ? `Your line rises: the ${p.name}`
        : "Your line lives on beside your world's people",
      rises.risen
        ? [
            `Ages after your ${saga.body.name}, your line comes to think, to make and to remember: the ${p.name}, ${kind}.`,
            `They are your new world's people, ${p.because.replace(/^of the line your hand lived and made so(: |, )/, "")}. Their bands, villages and realms are your line's.`,
          ]
        : [
            `Your line${rises.lineClade ? `, of the ${rises.lineClade},` : ""} lives on to now; but it could not rise to thought here: ${rises.why ?? "that kind could not, on this world"}.`,
            `Its people rise as before: the ${p.name}, ${them}.`,
          ],
      [key("🌍 Open the new world", open), ...(rises.risen ? [key("⛺ Lead your descendants",()=>void leadDescendants(),true)] : [])],
      "help:makeso",
    );
    // (Risen: one of them drawn as the god game draws a world's people, beside the forebear the hand lived; else the forebear.)
    const forebear = beastPicture(portraitBody(saga.body), null),
      pictures = el("div", "line-rises-pictures");
    if (rises.risen) {
      const one = document.createElement("canvas");
      one.className = "line-rises-one";
      one.setAttribute("aria-label", `One of the ${p.name}`);
      drawPortrait(
        one,
        {
          kind: "person",
          ref: `line:${made.seed}`,
          age: 30,
          span: 60,
          occupation: 0,
          child: false,
          era: "forage",
          body: p.figure,
        },
        84,
        84,
        0,
      );
      pictures.append(forebear, one);
    } else pictures.append(forebear);
    risen.querySelector(".line-card-head")?.after(pictures);
    layer(risen);
  };
  hud.onHelp = () => openPage("help:mode");
  hud.onStripHelp = () =>
    openPage(
      ride.on
        ? "help:ride"
        : farAt === "story:stars"
          ? "help:stars"
          : farAt
            ? "help:year"
            : living
              ? "help:body"
              : "help:cell",
    );
  hud.onSceneTap = (x, y) => {
    if (hud.modal || ended || (!clock.scale&&!activeBattle)) return;
    if(activeBattle&&activeBattle.r===saga?.raid&&leading){
      const at=band?.ground(x,y)
      if(at)direct(activeBattle.r,at)
      return
    }
    if (!living && !leading && !ride.on && micro && drop && hand) {
      const c = heldCell(drop, hand);
      if (!c) return;
      const p = micro.onScreen(roundOf({ id: c.id, x: FIELD_W / 2, y: c.y })),
        q = micro.onScreen(roundOf({ id: c.id, x: FIELD_W / 2 + 1, y: c.y }));
      if (p && q && q.x > p.x) {
        const k = q.x - p.x;
        swim = {
          owner: hand,
          x: c.x + (x - p.x) / k,
          y: Math.max(0, Math.min(FIELD_H, c.y + (y - p.y) / k)),
          until: drop.t + 8,
        };
      }
      return;
    }
    if (living && !leading) {
      const info = beast?.tap(x, y);
      if (info) hud.say(info, true);
      return;
    }
    if (!leading || !band?.band) return;
    if (placement) {
      const at = band.ground(x, y);
      if (!at) return;
      const r = band.build(placement, at);
      hud.say(r.good ? r.words : r.words + " · try another spot or ×", r.good);
      if (r.good) {
        placement = null;
        guide.did("build");
        saveOrder();
      }
      return;
    }
    if (band.worker()) {
      const why = band.groundOrder(x, y);
      hud.say(why ?? "Gather here, then bring the food home", !why);
      if (!why) saveOrder();
      return;
    }
    if (band.chooseWorker(x, y)) {
      workerHint();
      return;
    }
    const result = band.tap(x, y);
    if (result) {
      hud.say(result.words, result.good);
      if (result.good) guide.did("hunt");
    }
  };
  hud.onName = () => (leading ? void openStory("story:band") : openPage(living ? "body" : "cell"));
  hud.onGuide = () => (hud.modal ? layer(null) : layer(guide.panel(() => layer(null))));
  /** What now, by the step being earned: its next goal, and how it is met (null: none left, or no step). */
  const goalNow = (): { id: string; words: string } | null => {
    const g = saga?.goal;
    if (!g) return null;
    const next = g.goals.find((x) => !met(x, g.tally));
    if (!next) return null;
    const name =
      g.stage === "cell"
        ? stepsNow()[g.step]?.name
        : g.stage === "body"
          ? chaptersNow()[g.step]?.name
          : (["Sowing", "its village", "its rise to a realm"][g.step] ?? "your next step");
    return {
      id: next.id,
      words:
        `To earn ${(name ?? "your next step").replace(/^The /, "the ")}: ${next.words.replace(/ \(.*\)$/, "")}${(g.tally[next.id] ?? 0) > 0 && next.need > 1 ? ` (${chipCount(next, g.tally)} so far)` : ""}. ${HINTS[next.id] ?? ""}`.trim(),
    };
  };
  /**
   * What a stage carried into the next, for its payoff (2026-12-01, asked: "a clear, earned moment: what you became, what
   * carried over"): its bodies' way among others, its band's with its neighbours. Empty where nothing carried.
   */
  const carried = (
    into: "now" | "band" | "settling" | "village" | "realm" | "stars",
  ): [string, string][] => {
    const w = saga?.way,
      way = lineWay(),
      met = saga?.neighbours ?? [],
      feasts = met.filter((n) => n.met === "feast").length,
      raids = met.filter((n) => n.met === "raid").length,
      out: [string, string][] = [];
    if ((into === "now" || into === "band") && w && (w.home ?? 0) >= 2)
      out.push([
        "✨ Its home carried",
        `its bodies came home to rest ${w.home} times: its people keep watch at their camp, and a foe's night raid takes half`,
      ]);
    if ((into === "now" || into === "band") && w && (w.pack || w.friends || w.kills))
      out.push([
        "✨ Carried into its people",
        way === "together"
          ? `its bodies kept together (${w.pack} at most with one, ${w.friends} of other kinds): its people's feasts will cost less`
          : way === "hunters"
            ? `its bodies hunted (${w.kills} brought down): its people's raids will be stronger`
            : `${w.pack} at most kept with one, ${w.friends} of other kinds, ${w.kills} brought down: no way yet, to carry`,
      ]);
    if ((into === "settling" || into === "village") && (feasts || raids))
      out.push([
        "✨ Carried",
        `its band ${feasts ? `feasted ${feasts}` : ""}${feasts && raids ? " and " : ""}${raids ? `raided ${raids}` : ""} of the bands about: ${feasts >= raids ? "friends who share in lean days" : "foes who raid by night"}`,
      ]);
    if ((into === "realm" || into === "stars") && feasts !== raids)
      out.push([
        "✨ Its people's way",
        feasts > raids
          ? "court and gifts, as its band feasted: its council's word to court is marked, and gifts and pacts among the stars"
          : "war, as its band raided: its council's word of war is marked, and war among the stars",
      ]);
    return out;
  };
  // —— The peoples among its stars (2026-12-01): the realms that hold stars in its reach, met by the ruler's own words ——
  // (Each a realm of the world whose colony or ship holds a star the line's realm could sail for (host/line-story.ts
  // holderRef). Greeted by an embassy, sent a gift, sworn to by a pact, or fought: the same commands the god game's ruler
  // gives (reign.envoy, reign.war), each with what it costs or why it cannot be, in the world's own words. What came of
  // it is read again once a year is let pass. Kept in the saga and counted toward the stars' goals.)
  type Other = {
    ref: string;
    name: string;
    stars: number;
    /** Stars its colonies and ships hold, anywhere; what it lacks to sail (null: not read). */
    holds: number;
    lacks: readonly string[] | null;
    regard: string | null;
    errands: ReignEnvoys["realms"][number]["errands"];
    foe: ReignWars["foes"][number] | null;
    war: boolean;
    /** Won over by a pact, or beaten in a war of the line's own (null: neither). */
    won: "won over" | "beaten" | null;
  };
  let peoples: Other[] = [],
    othersAt = -1,
    othersCame: string[] = [];
  /** What each was to the realm when last read, by ref: to tell what came of a word once its year has passed. */
  const othersWere = new Map<string, string>();
  const othersWho = () => {
    const r = storyWorld?.realm;
    return r ? { realm: r.ref, ruler: r.ruler } : null;
  };
  const regardOf = (o: Other) =>
    o.war ? "at war with you" : (o.regard ?? o.foe?.regard ?? "not met");
  /**
   * A turn that asks an answer of the realm (a war on it, a pact broken): one stops an age. Not a war ended or a pact
   * sworn (told on the age's card, nothing to answer), nor rivals: a realm's regard sways between wary and rival every few
   * years, and an age stopped at each would be no age. Measured on a phone (2026-12-01): stopped at every turn of war or
   * pact, an age stopped every 20 s of play.
   */
  const turnAsks = (was: string, now: string) =>
    now === "at war with you" || was === "sworn to you by a pact";
  /** The turns among them since they were last read: those an age stops at (2026-12-01). */
  let othersTurned: string[] = [];
  const askOthers = async () => {
    const st = storyStars,
      who = othersWho();
    othersAt = yearNow();
    othersCame = [];
    const by = new Map<string, Other>();
    for (const x of st?.stars ?? [])
      if (x.holderRef && x.holder) {
        const o = by.get(x.holderRef) ?? {
          ref: x.holderRef,
          name: x.holder,
          stars: 0,
          holds: 0,
          lacks: null,
          regard: null,
          errands: [],
          foe: null,
          war: false,
          won: null,
        };
        o.stars++;
        by.set(x.holderRef, o);
      }
    // (And the realms it meets, as they race it to the stars: met by the same words.)
    for (const r of st?.rivals ?? []) {
      const o = by.get(r.ref) ?? {
        ref: r.ref,
        name: r.name,
        stars: 0,
        holds: 0,
        lacks: null,
        regard: null,
        errands: [],
        foe: null,
        war: false,
        won: null,
      };
      o.holds = r.holds;
      o.lacks = r.lacks;
      by.set(r.ref, o);
    }
    if (by.size && who) {
      const [envoys, wars] = await Promise.all([
        d.client
          .query<ReignEnvoys | null>({ type: "reign.envoys", args: { realm: who.realm } })
          .catch(() => null),
        d.client
          .query<ReignWars | null>({ type: "reign.wars", args: { realm: who.realm } })
          .catch(() => null),
      ]);
      for (const o of by.values()) {
        const e = envoys?.realms.find((x) => x.ref === o.ref);
        o.regard = e?.regard ?? null;
        o.errands = e?.errands ?? [];
        o.foe = wars?.foes.find((x) => x.ref === o.ref) ?? null;
        o.war = !!wars?.wars.some((x) => x.foe === o.ref);
        // (Won over: sworn by a pact. Beaten: a war with them over with a land of theirs taken, or they pay or bend the
        // knee to the line's realm, as the world's own peace terms bind them.)
        o.won =
          o.regard === "sworn to you by a pact"
            ? "won over"
            : wars?.bonds.some(
                  (b) => b.other === o.ref && (b.kind === "vassal" || b.kind === "paid"),
                ) || wars?.lately.some((w) => w.foe === o.ref && /you took/.test(w.came))
              ? "beaten"
              : null;
        // (Counted as the line's own only where its realm gave them a word first: won by how it played.)
        const said = saga?.starMet?.some(
          (m) =>
            m.name === o.name && (o.won === "won over" ? m.did !== "fight" : m.did === "fight"),
        );
        if (o.won && said && saga && !saga.won?.some((x) => x.ref === o.ref)) {
          (saga.won ??= []).push({ ref: o.ref, name: o.name, how: o.won, year: yearNow() });
          othersCame.push(`🏆 ${o.name}: ${o.won} by your realm`);
          void keepSaga();
        }
      }
    }
    peoples = [...by.values()].sort(
      (a, b) => b.stars - a.stars || b.holds - a.holds || (a.ref < b.ref ? -1 : 1),
    );
    // (What came of the words given: each one's regard against what it was.)
    for (const o of peoples) {
      const was = othersWere.get(o.ref),
        now = regardOf(o);
      if (was !== undefined && was !== now) {
        othersCame.push(`${o.name}: ${was}, now ${now}`);
        if (turnAsks(was, now)) othersTurned.push(`${o.name}: ${was}, now ${now}`);
      }
      othersWere.set(o.ref, now);
    }
  };
  /** A word to one of them, given as the ruler gives it, kept in the saga. */
  const toOther = async (o: Other, did: string, type: string, args: Record<string, unknown>) => {
    const who = othersWho();
    if (!who || !saga) return;
    await keepBeforeRule();
    const r = await d.client
      .command(type, { ...who, ...args })
      .catch((e: unknown) => ({ ok: false, error: String(e) }));
    const ok = (r as { ok?: boolean }).ok !== false;
    if (ok) {
      (saga.starMet ??= []).push({ name: o.name, did, year: yearNow() });
      noises.play(did === "fight" ? "danger" : "pop");
      hud.pop();
      guide.did("others");
      void keepSaga();
    }
    hud.say(
      ok
        ? `${OTHER_SAID[did] ?? "Done"}: ${o.name}. Let a year pass to see what comes of it`
        : `It was turned back: ${(r as { error?: string }).error ?? ""}`,
      !ok,
    );
    await askOthers();
    pages.redraw();
  };
  /** A year let pass on the peoples' page: what came of the words given, read again. */
  const othersYear = async () => {
    if (running) return;
    running = true;
    pages.redraw();
    try {
      await passOne();
      const cell = storyCell ?? saga?.tribe?.cell ?? bandLand?.cell;
      storyStars =
        (await d.client
          .query<LineStars | null>({ type: "line.stars", args: cell === undefined ? {} : { cell } })
          .catch(() => null)) ?? storyStars;
      await askOthers();
    } finally {
      running = false;
    }
    hud.say(
      othersCame.length
        ? `A year on: ${othersCame.join("; ")}`
        : "A year on: nothing has changed between you",
      othersCame.length > 0,
    );
    pages.redraw();
  };
  /** The peoples' page: each realm holding a star in reach, how it stands to the line's, and the four words. */
  const othersPage = (): LinePage => {
    if (othersAt !== yearNow() && !running) void askOthers().then(() => pages.redraw());
    const parts: HTMLElement[] = [
      para(
        "The realms of your world your realm meets, as they race you to the stars, and any holding stars your ships could sail for. 👋 Greet them with an embassy, 🎁 send a gift, 🤝 swear a pact, or ⚔️ go to war: each as your ruler would give the word, with what it costs or why it cannot be. Then let a year pass to see what came of it.",
      ),
    ];
    if (othersCame.length) parts.push(fact("What came of it", othersCame.join("; ")));
    if (!peoples.length)
      parts.push(
        para(
          storyStars?.stars.some((x) => x.taken)
            ? "Your realm meets no other realm now, and the stars taken in your reach are its own, or colonies no realm keeps."
            : "Your realm meets no other realm now, and none holds a star in your reach. Let the years pass and look again.",
        ),
      );
    const NOT_MET = "No border or road lies between you: no one could reach them.";
    // (The aim: win one over or beat one, as the line played; those won so far.)
    const won = saga?.won ?? [];
    parts.push(
      fact(
        "🏆 Your aim",
        won.length
          ? won.map((w) => `${w.name}, ${w.how} in the year ${w.year}`).join("; ")
          : "win one over (a gift, then a pact sworn) or beat one (a war of yours that takes a land, or brings them to pay or bend the knee)",
      ),
    );
    // (How the line played marks its people's way here: a line that kept together and a band that feasted, gifts and
    // pacts; a line that hunted and a band that raided, war.)
    const nb = saga?.neighbours ?? [],
      feasts = nb.filter((n) => n.met === "feast").length,
      raids = nb.filter((n) => n.met === "raid").length,
      way =
        feasts > raids || (feasts === raids && lineWay() === "together")
          ? "peace"
          : raids > feasts || lineWay() === "hunters"
            ? "arms"
            : null,
      mark = (text: string, of: "peace" | "arms") => (way === of ? `✨ ${text}` : text);
    if (way)
      parts.push(
        fact(
          "Your people's way",
          way === "peace"
            ? "✨ gifts and pacts, as its band feasted its neighbours or its bodies kept together"
            : "✨ war, as its band raided its neighbours or its bodies hunted",
        ),
      );
    // (Those an age stopped at come first: the turn the player is answering.)
    const turnedFirst = (o: Other) =>
      othersTurned.some((t) => t.startsWith(`${o.name}:`)) ? 0 : 1;
    for (const o of [...peoples].sort((a, b) => turnedFirst(a) - turnedFirst(b))) {
      const race =
        o.lacks === null
          ? ""
          : o.lacks.length
            ? `; for the stars it lacks ${o.lacks.length === 1 ? o.lacks[0] : `${o.lacks.length} things`}`
            : "; it can sail for the stars";
      parts.push(
        fact(
          `${o.won ? "🏆 " : ""}${o.name}`,
          `${o.stars ? `${o.stars} ${o.stars === 1 ? "star" : "stars"} in your reach held` : `${o.holds} ${o.holds === 1 ? "star" : "stars"} held`}${race}; ${regardOf(o)}${o.won ? `; ${o.won}` : ""}`,
        ),
      );
      const errand = (id: string) => o.errands.find((x) => x.errand === id),
        greet = errand("embassy"),
        gift = errand("gift"),
        pact = errand("pact"),
        fightCan = !!o.foe?.can && !o.war,
        fightWhy = o.war ? "You are at war with them already." : (o.foe?.words ?? NOT_MET);
      const row = el("div", "line-card-row line-others"),
        key = (text: string, cls: string, can: boolean, why: string, go: () => Promise<void>) => {
          const b = el("button", `line-card-other ${cls}`, text);
          b.disabled = !can || running;
          b.title = why;
          b.onclick = () => void go();
          return b;
        };
      row.append(
        key("👋 Greet", "line-other-greet", !!greet?.can, greet?.words ?? NOT_MET, () =>
          toOther(o, "greet", "reign.envoy", { to: o.ref, errand: "embassy" }),
        ),
        key(mark("🎁 Gift", "peace"), "line-other-gift", !!gift?.can, gift?.words ?? NOT_MET, () =>
          toOther(o, "gift", "reign.envoy", { to: o.ref, errand: "gift" }),
        ),
        key(mark("🤝 Ally", "peace"), "line-other-ally", !!pact?.can, pact?.words ?? NOT_MET, () =>
          toOther(o, "ally", "reign.envoy", { to: o.ref, errand: "pact" }),
        ),
        key(mark("⚔️ Fight", "arms"), "line-other-fight", fightCan, fightWhy, () =>
          toOther(o, "fight", "reign.war", { against: o.ref }),
        ),
      );
      parts.push(row);
      // (What each would cost, or why it cannot be, said under the keys: a title is no help on a phone.)
      const said: string[] = [];
      for (const [n, e] of [
        ["Greet", greet],
        ["Gift", gift],
        ["Ally", pact],
      ] as const)
        said.push(`${n}: ${e?.words ?? NOT_MET}`);
      said.push(`Fight: ${fightWhy}`);
      parts.push(el("p", "line-others-why", said.join(" · ")));
    }
    const pass = el("button", "line-card-go line-others-year", "⏭ Let a year pass, and see");
    pass.disabled = running;
    pass.onclick = () => void othersYear();
    parts.push(pass);
    const met = saga?.starMet ?? [];
    if (met.length)
      parts.push(
        fact(
          "Your words to them",
          met
            .slice(-5)
            .map((m) => `${OTHER_SAID[m.did] ?? m.did}: ${m.name}, the year ${m.year}`)
            .join("; "),
        ),
      );
    parts.push(fact("More", pages.link("How the peoples among the stars work ›", "help:others")));
    return { title: "The peoples among your stars", help: "help:others", parts };
  };
  // —— The band's neighbours (2026-12-01): the bands the world camps about its own, met by a feast or a raid ——————————
  // (Each a camp of the world's own (host/line.ts neighboursOf): its people and land as the world names them, its size as it
  // camps. A feast spends two days of the band's food and makes them friends, who share their meat when the band runs low;
  // a raid takes their stores where the band's grown outnumber theirs, else costs it one of its own, and makes them foes,
  // who raid back by night now and then. What the band did is kept in its saga and told in its story.)
  type Neighbour = {
    cell: number;
    id: number;
    people: string;
    land: string;
    size: number;
    met: "" | "feast" | "raid";
  };
  let neighbours: Neighbour[] = [],
    neighbourDay = -1,
    /** Whether the bands about it have been asked of the world (none near: its goal of meeting one is counted met). */
    neighboursAsked = false;
  /**
   * The line's way among others, read from how its bodies lived (saga.way): "together" where they kept a pack of two or
   * more or befriended other kinds, more than they hunted; "hunters" where they brought down two or more, more than they
   * kept together; null where neither.
   */
  const lineWay = (): "together" | "hunters" | null => {
    const w = saga?.way;
    if (!w) return null;
    const together = w.pack + w.friends;
    if (w.kills >= 2 && w.kills > together) return "hunters";
    if (together >= 2) return "together";
    return null;
  };
  /** Whether its bodies kept a home (came home to rest twice or more): its band keeps watch at its camp. */
  const lineHome = () => (saga?.way?.home ?? 0) >= 2;
  const feastCost = () => (lineWay() === "together" || (band?.led?.trips ?? 0) >= 2 ? 1 : 2),
    feastNeed = () => feastCost() + 1;
  const askNeighbours = async () => {
    neighbours = [];
    neighboursAsked = false;
    if (!bandLand || !band || !saga) return;
    const owner=saga, map=band, land=bandLand;
    map.camps={};
    const collected:Neighbour[]=[];
    const near = await d.client
      .query<{ cell: number; id: number }[]>({
        type: "line.neighbours",
        args: { cell: bandLand.cell, id: bandLand.id },
      })
      .catch(() => []);
    for (const n of near) {
      const c = await d.client
        .query<CampNear | null>({ type: "camp.near", args: { cell: n.cell, id: n.id } })
        .catch(() => null);
      if (c) collected.push({ ...n, people: c.people, land: c.land, size: c.size, met: "" });
    }
    if(owner!==saga||bandLand!==land||map!==band||!map.band||!map.meadow)return;
    neighbours=collected;
    const saved=owner.settlements??{};
    for(const n of neighbours){
      const id=n.cell+"."+n.id;
      const c=saved[id]??settlement(map.band,map.meadow,Object.values(map.camps),n.size);
      if(!saved[id]&&owner.raid?.id===id&&!owner.raid.defending&&owner.raid.site)c.site=owner.raid.site;
      map.camps[id]=c;
    }
    if(neighbours.length)owner.settlements=map.camps;
    neighboursAsked = true;
  };
  /** The band's grown, who would go to a feast or a raid. */
  const bandGrown = () => band?.band?.people.filter((p) => p.kin === "grown").length ?? 0;
  /** What the band did with its neighbours, kept in its saga (for its story) and counted toward its goals. */
  const keepMet = () => {
    if (!saga) return;
    saga.neighbours = neighbours
      .filter((n) => n.met)
      .map((n) => ({
        people: n.people,
        land: n.land,
        met: n.met as "feast" | "raid",
        cell: n.cell,
        id: n.id,
      }));
    const g = saga.goal?.stage === "band" ? saga.goal : null;
    if (g) g.tally.met = Math.max(g.tally.met ?? 0, saga.neighbours.length ? 1 : 0);
    void keepSaga();
  };
  const feast = (i: number) => {
    const n = neighbours[i],
      b = band?.band;
    if (!n || !b || n.met) return;
    if (b.food < feastNeed()) {
      hud.say(`Too little food to feast them: ${feastNeed()} days of it first`, false);
      return;
    }
    b.food -= feastCost();
    n.met = "feast";
    keepMet();
    noises.play("grow");
    hud.pop();
    hud.say(
      `🍖 Your band feasts with the ${n.people}: friends now, they share their meat when you run low`,
    );
    guide.did("neighbours");
    pages.redraw();
  };

  let activeBattle: {
    r: Raid;
    name: string;
    finish: () => void;
    saved: number;
    painted: number;
  } | null = null;
  const raidKey = el("button", "line-quick-raid", "Raid");
  raidKey.title = "Rush the first unmet camp. Choose another target or plan in Neighbours.";
  raidKey.onclick = () => {
    let i = neighbours.findIndex((n) => !n.met);
    if(i<0)i=neighbours.findIndex(n=>n.met==="raid"&&(band?.camps[n.cell+"."+n.id]?.food??0)>0);
    if (i >= 0) raid(i);
    else hud.say("No rival supplies left · Try tomorrow", false);
  };
  hud.foot.append(raidKey);
  raidKey.hidden = true;
  const status = el("div", "line-raid-note");
  hud.foot.append(status);
  status.hidden = true;
  function closeRaidControls() {
    activeBattle = null;
    for (const b of hud.acts) b.classList.remove("raid-selected");
    hud.element.classList.remove("raiding");
    status.hidden = true;
    raidKey.hidden = true;
    hud.takePressed();
  }
  function fightFrame(dt: number) {
    const game = activeBattle,
      r = game?.r;
    if (!game || !r || !band?.band) return;
    const slot = hud.takePressed()[0];
    if (hud.modal || document.hidden) return;
    if (slot !== undefined) {
      const empty=band.camps[r.id]?.food===0;
      if(empty&&r.march?.scout&&slot!==3)hud.say("Their stores are empty. Return to camp.",false);
      else commandRaid(r, slot);
    }
    const stick = hud.stick();
    if (dt > 0 && Math.hypot(stick.x, stick.y) > 0.15 && r.site) {
      const lead = r.units.find((u) => u.ours && u.hp > 0);
      if (lead) {
        const p = onGround(r.site, lead);
        direct(r, { x: p.x + stick.x * 5, z: p.z - stick.y * 5 });
      }
    }
    const walking=!!r.march;
    let left = Math.min(0.2, dt) * 0.67;
    while (left > 0 && !r.end) {
      const step = Math.min(left, 1 / 30);
      advance(r, step);
      left -= step;
    }
    if (r.end && !r.returned && !r.defending && (r.end==="won"||r.end==="retreat") && band.meadow) {
      depart(r,band.band.camp,band.meadow.pond,r.end);
      saveOrder();
    }
    if (r.end) {
      game.finish();
      band.frame(0, true);
      return;
    }
    band.zoom = hud.zoom;
    band.frame(dt, true, r);
    if (walking!==!!r.march || slot!==undefined || r.t - game.saved > 6) {
      game.saved = r.t;
      saveOrder();
    }
    if (slot===undefined && r.t - game.painted < 0.12) return;
    game.painted = r.t;
    if(r.march){
      const m=r.march, left=metresLeft(r), arrived=!left&&m.scout;
      hud.head((m.back?"Returning · ":arrived?"Visiting · ":"Marching · ")+game.name,left+" m",m.distance/Math.max(0.01,m.length),arrived?"Choose a tactic or leave peacefully":m.back?"Following the trail home":"Following the trail to the rival camp");
      hud.cell("Squad · "+r.units.filter(u=>u.ours&&u.hp>0).length+"   Guards · "+r.units.filter(u=>!u.ours&&u.hp>0).length,1);
      status.textContent=arrived?"Attack or leave without starting a feud":m.back?"Returning home":m.scout?"Scouting · Return to turn back":"Choose an opening order";
      hud.offers([["⚔️","Attack"],["🛡️","Brace"],["📦","Loot"],["↩","Return"]].map(([icon,label],i)=>({icon:icon!,label:label!,can:!m.back&&(!m.scout||!!arrived||i===3),words:label!})));
      for(const [i,b] of hud.acts.entries())b.classList.toggle("raid-selected",!m.back&&!m.scout&&i===(r.order==="attack"?0:r.order==="guard"?1:2));
      return;
    }
    const ours = r.units.filter((u) => u.ours),
      alive = ours.filter((u) => u.hp > 0).length,
      guards = r.units.filter((u) => !u.ours && u.hp > 0).length;
    hud.head(
      (r.defending ? "Defend · " : "Raid · ") + game.name,
      r.plan === "steal" ? "Stealth" : r.plan === "flank" ? "Flanking" : "Rush",
      r.defending ? r.t / 22 : r.loot ? 1 : 0.5,
      r.defending
        ? "Protect your food · Hold " + Math.ceil(22 - r.t) + "s"
        : r.loot
          ? "Bring the gold crate to the teal ring"
          : "Take the gold crate or defeat the guards",
    );
    hud.cell(
      "Teal " +
        alive +
        "  ·  Red " +
        guards +
        "  ·  " +
        (r.order === "guard"
          ? "Bracing"
          : r.order === "attack"
            ? "Attacking"
            : r.loot
              ? "Carrying"
              : "Moving"),
      ours.reduce((sum, u) => sum + u.hp, 0) / ours.reduce((sum, u) => sum + u.max, 0),
    );
    const text = r.defending
      ? "Keep raiders away from the gold crate"
      : r.loot
        ? "Crate taken · Run home"
        : r.alarm
          ? "Tap a guard to focus or ground to move"
          : "Tap ground to move · Red guards ahead";
    if (status.textContent !== text) status.textContent = text;
    hud.offers(
      [
        ["⚔️", "Attack"],
        ["🛡️", "Brace"],
        ["📦", r.loot || r.defending ? "Home" : "Loot"],
        ["↩", "Retreat"],
      ].map(([icon, label]) => ({ icon: icon!, label: label!, can: true, words: label! })),
    );
    for (const [i, b] of hud.acts.entries())
      b.classList.toggle(
        "raid-selected",
        i === (r.order === "attack" ? 0 : r.order === "guard" ? 1 : 2),
      );
  }
  const raid = (i: number, plan: Plan = "rush", defending = false, scout=false) => {
    const n = neighbours[i],
      b = band?.band,
      data = saga;
    if (!n || !b || !data || (defending ? n.met !== "raid" : n.met==="feast") || !band?.meadow || risen) return;
    const available = () =>
      b.people.filter((p) => p.kin === "grown" && !p.order && !band?.led?.party?.ids.includes(p.id));
    const id = n.cell + "." + n.id;
    const camp=band.camps[id];
    if(!camp)return;
    if (data.raid && !neighbours.some((x) => data.raid?.id === x.cell + "." + x.id)) delete data.raid;
    if (data.raid && data.raid.id !== id) {
      hud.say("Finish your active raid first", false);
      return;
    }
    if (!data.raid) {
      if(!defending&&!scout&&camp.food<=0){hud.say("Their stores are empty until morning",false);return;}
      if (!available().length) {
        hud.say("Recall a free adult to raid", false);
        return;
      }
      if (plan === "flank") {
        if (b.food < 1) return;
        b.food--;
      }
      data.raid = muster(
        id,
        plan,
        available().length,
        camp.guards,
        (lineWay() === "hunters" ? 1.5 : 1) * (plan === "flank" ? 1.4 : plan === "steal" ? 0.8 : 1),
      );
      if (defending) {
        data.raid.defending = true;
        data.raid.alarm = true;
        data.raid.order = "guard";
      }else{
        data.raid.site=camp.site;
        depart(data.raid,b.camp,band.meadow.pond,undefined,scout);
      }
    }
    const r = data.raid;
    r.site ??= siteFor(b, band.meadow);
    placement = null;
    band.selected = -1;
    band.sleeping = false;
    hud.say("");
    saveOrder();
    layer(null);
    clock.resume();
    hud.takePressed();
    hud.element.classList.add("raiding");
    for (const button of [foodButton, orders, campKeys, raidKey, ...fieldMarks]) button.hidden = true;
    status.hidden = false;
    activeBattle = {
      r,
      name: n.people,
      saved: r.t,
      painted: -1,
      finish: () => {
        if (data !== saga || data.raid !== r) return;
        delete data.raid;
        if(r.end==="cancel"){
          if(plan==="flank")b.food++;
          closeRaidControls();band?.returnToCamp();bandChrome();saveOrder();return;
        }
        const food = resolveCamp(camp,r);
        const lost = defending && r.end !== "won" ? Math.min(b.food, lineHome() ? 0.75 : 1.5) : 0;
        b.food += food - lost;
        const fell =
          !defending && r.plan !== "steal" && r.units.some((u) => u.ours && u.hp <= 0)
            ? available().pop()
            : null;
        if (fell) b.people.splice(b.people.indexOf(fell), 1);
        n.met = "raid";
        keepBand();
        keepMet();
        guide.did("neighbours");
        saveOrder();
        closeRaidControls();
        band?.returnToCamp();
        bandChrome();
        if (defending) {
          noises.play(r.end === "won" ? "pop" : "loss");
          hud.say(
            r.end === "won"
              ? "Camp defended · food safe"
              : "Raiders took " + lost.toFixed(1) + " days of food",
            r.end === "won",
          );
          return;
        }
        noises.play(food ? "pop" : "loss");
        hud.say(
          (food
            ? "Captured " + food.toFixed(1) + " days of food"
            : r.end === "won" ? "Camp taken · stores empty" : r.end === "retreat"
              ? "Withdrew"
              : "Driven back") +
            (fell ? " · One fell" : "") +
            " · Expect reprisals",
          !!food,
        );
      },
    };
    fightFrame(0);
  };
  /** A new day: a friend's meat shared where the band runs low; a foe's raid by night now and then (drawn by the day). */
  const neighboursDay = () => {
    const b = band?.band;
    if (!b || b.day === neighbourDay) return;
    neighbourDay = b.day;
    if(saga)saga.lastCampDay=b.day;
    neighbours.forEach((n, i) => {
      const camp=band?.camps[n.cell+"."+n.id];
      if(camp)recoverCamp(camp,n.size,b.day);
      if (n.met === "feast" && b.food < 1) {
        b.food += 1.5;
        hud.say(`The ${n.people}, your friends, share their meat: 1.5 days of food`);
      } else if (
        n.met === "raid" && !activeBattle && !risen && !b.going &&
        lineDraw(saga?.digest ?? "", sagaId, 1300 + b.day, i, 0) < 0.2
      ) {
        raid(i,"rush",true);
      }
    });
  };
  /** The neighbours' page: each band about, its size, and a feast or a raid. */
  const neighboursPage = (): LinePage => {
    const b = band?.band,
      ours = bandGrown(),
      parts: HTMLElement[] = [
        para(
          `The bands camped about yours, as your world camps them. A feast (${feastCost()} ${feastCost() === 1 ? "day" : "days"} of your food) makes them friends, who share their meat when you run low. Compare your available strength with their defenders. Workers on orders or expeditions stay out of raids. If a squad falls during a rush or flank, one adult dies.`,
        ),
        fact(
          "Your band",
          `${b?.people.length ?? 0} people, ${ours} grown; ${(b?.food ?? 0).toFixed(1)} days of food`,
        ),
        ...(lineWay()
          ? [
              fact(
                "Your line's way",
                lineWay() === "together"
                  ? "its bodies kept together: feasts cost a day of food"
                  : "its bodies hunted: in a raid each grown stands for one and a half",
              ),
            ]
          : []),
      ];
    if (!neighbours.length) parts.push(para("No other band camps near yours now."));
    neighbours.forEach((n, i) => {
      parts.push(
        fact(
          `The ${n.people}`,
          `a band of ${n.size} in ${n.land.replace(/^The /, "the ")}${n.met === "feast" ? ": your friends" : n.met === "raid" ? ": your foes" : ""}`,
        ),
      );
      if(!n.met&&saga?.raid&&neighbours.some(x=>!x.met&&saga?.raid?.id===x.cell+"."+x.id)){
        if(saga.raid.id===n.cell+"."+n.id)parts.push(key("Resume raid",()=>raid(i)))
        return
      }
      const camp=band?.camps[n.cell+"."+n.id];
      if(camp&&b){
        const p=campCentre(camp);
        parts.push(para("Camp "+(i+1)+" · "+Math.round(Math.hypot(p.x-b.camp.x,p.z-b.camp.z))+" m · "+camp.guards+" defenders · "+camp.food.toFixed(1)+" days of supplies"));
        if(n.met!=="feast")parts.push(key("Visit camp "+(i+1),()=>raid(i,"rush",false,true)));
      }
      if (n.met!=="feast") {
        const row = el("div", "line-card-row");
        const f = el("button", "line-card-go line-feast", "🍖 Feast with them");
        f.disabled = (b?.food ?? 0) < feastNeed();
        f.title = f.disabled
          ? `${feastNeed()} days of food first`
          : `Spend ${feastCost()} of food: friends`;
        f.onclick = () => feast(i);
        const r = el("button", "line-card-other line-raid", "⚔️ Raid their camp");
        r.title = `Your ${ours} grown${lineWay() === "hunters" ? " (hunters: each stands for one and a half)" : ""} against ${camp?.guards??1} of theirs`;
        r.onclick = () => raid(i);
        const flank = key("Flank · 1 day of food", () => raid(i, "flank")),
          steal = key("Steal supplies", () => raid(i, "steal"));
        flank.disabled = !b || b.food < 1;
        const available =
          b?.people.filter(
            (p) => p.kin === "grown" && !p.order && !band?.led?.party?.ids.includes(p.id),
          ).length ?? 0;
        if (!available||camp?.food===0) flank.disabled = r.disabled = steal.disabled = true;
        const power = available * (lineWay() === "hunters" ? 1.5 : 1),
          def = camp?.guards??Math.max(1, Math.round(n.size * 0.6));
        parts.push(
          para(
            "Defenders " +
              def +
              " · rush " +
              power.toFixed(1) +
              " · flank " +
              (power * 1.4).toFixed(1) +
              " · stealth " +
              (power * 0.8).toFixed(1) +
              ". Tap to command your squad. Take the crate home or defeat the guards. Brace to reduce damage. Stealth takes half the loot but risks no deaths. All raids make enemies.",
          ),
        );
        if(!n.met)row.append(f);
        row.append(r, flank, steal);
        parts.push(row);
      }
    });
    parts.push(fact("More", pages.link("How neighbours work ›", "help:neighbours")));
    return { title: "Your band's neighbours", help: "help:neighbours", parts };
  };
  // —— The god's hand (asked 2026-11-30: "let me be able to skip stages of live a line as god hand and mode as well") ————
  // A line moved on at once, a stage at a time, as if it had been played there: the cell's to a body founded of its world's
  // first bodies, each age of a body to the next by a young of its own bred on (the fittest, one of the land's once life
  // has come ashore), its last to a band led, the band's land taught and settled to its village, risen to its realm, the
  // realm's years ruled by its own council to its stars. Each by the very steps play takes (the same askings of the world,
  // the same years let pass): nothing is made up, and the same line moved on the same way comes to the same place. Where
  // it was moved is kept in its saga and told.
  type Standing = "cell" | "body" | "now" | "band" | "settling" | "rising" | "realm" | "stars";
  const STANDING: readonly Standing[] = [
    "cell",
    "body",
    "now",
    "band",
    "settling",
    "rising",
    "realm",
    "stars",
  ];
  /** Where the line stands, as the god's hand moves it on (null: no line). */
  const standing = (): Standing | null => {
    if (!saga) return null;
    if (risen) return realmMet() ? "stars" : "realm";
    if (leading) return settled ? "rising" : taught ? "settling" : "band";
    if (saga.body && my <= 0) return "now";
    if (saga.body && saga.goal?.stage === "body") return "body";
    return "cell";
  };
  /** What the god's hand moves the line on to from where it stands (null: nowhere further). */
  const handWords: Readonly<Record<Standing, string | null>> = {
    cell: "its first body",
    body: "now, past its bodies",
    now: "a band of its people",
    band: "its first village",
    settling: "its first village",
    rising: "its realm",
    realm: "its stars",
    stars: null,
  };
  let handing = false;
  /** The hand's move kept and told. */
  const handSaid = (from: Standing, words: string) => {
    if (!saga) return;
    (saga.hand ??= []).push({ from, words, my });
    void keepSaga();
    hud.say(`✋ The god's hand moved your line on: ${words}`, true);
    // (The moment of change, as a step earned has it: a banner a while, over what the new stage says first.)
    stepUp("✋ The god's hand", `${words[0]!.toUpperCase()}${words.slice(1)}`);
    noises.play("rise");
  };
  /** The body taken up by the hand fed full, as one that has lived well to come so far. */
  const handFed = () => beast?.fill();
  /** The fittest of `list` (the first of equals), of those that live on land where land is wanted and any does. */
  const fittest = (list: readonly LineBody[], land: boolean): number => {
    const ok = list.map((b, i) => ({ b, i })).filter((x) => !land || !isSea(x.b.way)),
      pool = ok.length ? ok : list.map((b, i) => ({ b, i }));
    return pool.sort((a, c) => (c.b.better ?? c.b.fit) - (a.b.better ?? a.b.fit) || a.i - c.i)[0]!
      .i;
  };
  /** The line moved on one stage by the god's hand; false where it could not be (and why is shown). */
  /** `age`: from a body, on to its next age only, not past them all to now. */
  const godsHand = async (age = false): Promise<boolean> => {
    const at = standing();
    if (!saga || !at || handing || running || !handWords[at]) return false;
    handing = true;
    try {
      layer(null);
      if (at === "cell") {
        // (Its cells together as one, at the first bodies' time: its world's founders, the one that suits its way best.)
        if (traits) traits = { ...traits, nucleus: true, together: true };
        my = Math.min(my, bodiesAt());
        done = true;
        saga.stage = "body";
        const list = await d.client.query<LineBody[]>({
          type: "line.founders",
          args: { digest: saga.digest, saga: sagaId, gen: saga.gens.length, cells: cellCarried() },
        });
        if (!list.length) {
          await openFounders();
          return false;
        }
        offered = list;
        const i = fittest(list, false),
          name = list[i]!.name;
        found(i);
        if (!living) return false;
        handFed();
        handSaid(at, `its cells came together as one, and founded ${name}`);
        // (The step's moment, as one played to it has: what the line became, and what its cells carried into it.)
        const t = traits ?? saga.first;
        layer(
          stepPayoff(
            "body",
            "The first bodies",
            cellPicture(t, null),
            [
              ["✨ You became", `${name}, one of your world's first bodies`],
              [
                "✨ Carried",
                `its cells' way (${wayWord(t)}) and their size, ${t.size.toFixed(1)} µm across`,
              ],
            ],
            ["Its cells live together as one now: a body of the first seas. Live as it."],
            [key("🐚 Live as it", () => layer(null))],
            "help:stage",
          ),
        );
        return true;
      }
      if (at === "body") {
        // (This age's goals counted met, a young of its own chosen, bred on to the next age as play breeds it.)
        const g = saga.goal!,
          b = saga.body!;
        // (Its kin bred on through the years between take some seconds: said, the meadow held still under it meanwhile.)
        layer(
          card(
            "✋ The god's hand…",
            [
              `It carries your line on ${age ? "to its next age" : "through every age left, to now"}: its kin bred on through the years between.`,
            ],
            [],
            "help:body",
          ),
        );
        for (const x of g.goals) g.tally[x.id] = Math.max(g.tally[x.id] ?? 0, x.need);
        offered = [];
        const list = await d.client.query<LineBody[]>({
          type: "line.young",
          args: {
            genome: b.genome,
            way: b.way,
            my,
            digest: saga.digest,
            saga: sagaId,
            gen: 1000 + (saga.bodies?.length ?? 0),
            deeds: beast?.lineDeeds(),
          },
        });
        if (!list.length) {
          offered = null;
          layer(null);
          hud.say(
            "The god's hand found no young of your line to carry on: play this age on",
            false,
          );
          return false;
        }
        const ch = chaptersNow()[g.step],
          to = age ? (ch ? Math.max(0, Math.min(my, ch.to)) : my) : 0,
          land = ashoreAt() > 0 && to <= ashoreAt();
        offered = list;
        await goOnIn(fittest(list, land), !age);
        if (my <= 0) {
          handSaid(at, `bred on through the ages to now: ${saga.body?.name ?? "your line"}`);
          return true;
        }
        if (!living) return false;
        handFed();
        handSaid(
          at,
          `bred on to ${ch?.name.replace(/^The /, "the ") ?? "its next age"}: ${saga.body?.name}`,
        );
        return true;
      }
      if (at === "now") {
        await startBand();
        if (!leading) return false;
        handSaid(at, `its people's band led, ${band?.info?.people ?? ""}`.replace(/, $/, ""));
        return true;
      }
      if (at === "band" || at === "settling") {
        if (!taught) await teach();
        if (!taught) return false;
        startSettling();
        await settle();
        if (!settled) return false;
        handSaid(at, `its land taught to sow, its band settled by its grain: ${settled}`);
        return true;
      }
      if (at === "rising") {
        startRising();
        layer(null);
        await rise();
        if (!risen) return false;
        handSaid(at, `its village risen to a realm: ${risen}`);
        return true;
      }
      // (The realm's years ruled by its own council, three let pass, nothing of the hand's word given; then its stars.)
      for (let i = 0; i < 3; i++) await passOne();
      saga.ruled = {
        words: saga.ruled?.words ?? 0,
        kinds: saga.ruled?.kinds ?? [],
        years: (saga.ruled?.years ?? 0) + 3,
      };
      handSaid(at, "three years of its realm ruled by its own council, and its stars open");
      // (The step's moment, as one played to it has.)
      const realmName = storyWorld?.realm?.name ?? "your realm";
      layer(
        stepPayoff(
          "stars",
          `${realmName.replace(/^./, (c) => c.toUpperCase())} looks to the stars`,
          null,
          [
            ["Years ruled", `${saga.ruled.years}`],
            ["✨ You became", `the people of ${realmName}, who look to the stars`],
            ...carried("stars"),
          ],
          [
            "Your realm is yours to steer: its stars are open to you. Its ships sail when it has a station, habitats, a drive and machines to spare; choose where they go.",
          ],
          [key("🌌 Its stars", () => void openStory("story:stars"))],
          "help:stars",
        ),
      );
      return true;
    } finally {
      handing = false;
    }
  };
  /** The god's hand's key, for the goals' page: on to where it would move the line, or why not. */
  const handKey = (): HTMLElement[] => {
    const at = standing(),
      to = at ? handWords[at] : null;
    if (!to) return [];
    const b = el("button", "line-card-go line-hand", `✋ God's hand: on to ${to}`);
    b.title = "Move your line on at once, as if you had played it there (kept in its story)";
    b.onclick = () => {
      b.disabled = true;
      void godsHand();
    };
    // (A body's ages one at a time, too: the hand may carry it on an age and leave the next to play.)
    const one = el("button", "line-card-other line-hand-age", "✋ On to its next age only");
    one.onclick = () => {
      one.disabled = b.disabled = true;
      void godsHand(true);
    };
    return [
      fact(
        "Skip ahead",
        "The god's hand moves your line on to its next stage at once, as if you had played it there: what it would have come to, in the same world. Its story keeps that the hand moved it.",
      ),
      b,
      ...(at === "body" ? [one] : []),
    ];
  };
  /**
   * A new line begun at a stage (the mode's entry): begun as a cell, then moved on by the god's hand until it stands
   * there, the years shown passing meanwhile.
   */
  const beginAt = async (to: Standing, from: string | null) => {
    await begin(null, from);
    const progress = card(
      "✋ The god's hand carries your line on…",
      ["Your line is lived on for you, as it would have gone."],
      [],
      "help:mode",
    );
    const words = progress.querySelector("p")!;
    for (let i = 0; i < 64; i++) {
      const at = standing();
      if (!at || STANDING.indexOf(at) >= STANDING.indexOf(to)) break;
      // (A stage's own payoff, shown as the hand passes it, is let go: the hand goes on.)
      layer(progress);
      words.textContent = `Your line is lived on for you, as it would have gone: now ${handWords[at] ?? at}…`;
      if (!(await godsHand())) break;
    }
    if (saga && on) void d.checkpoint();
    // (Where the hand stops: the stage's own start, its card as a player coming to it sees it.)
    if (hud.layer.firstElementChild === progress) layer(null);
  };
  /** The stages a line may be begun at. */
  const startPicker = (from: string | null) => {
    const box = card(
        "Begin at a stage",
        [
          "Your line is begun as a cell and lived on for you to the stage you choose, as it would have gone in this world: the god's hand. Its story keeps that the hand moved it.",
        ],
        [key("Back", () => layer(null), true)],
        "help:mode",
      ),
      rows = el("div", "line-pick-list");
    const at: [Standing, string, string][] = [
      ["cell", "🦠 A cell", "one of your world's first cells"],
      ["body", "🐚 A body", "its line's first body, in its world's first seas"],
      ["now", "🐾 A body of now", "its line bred on through every age to today"],
      ["band", "⛺ A band", "a band of your world's people, led"],
      ["rising", "🏘️ A village", "its band settled, its first village founded"],
      ["realm", "👑 A realm", "its village risen to a realm, its years yours to rule"],
      ["stars", "🌌 The stars", "its realm's years ruled, its stars open"],
    ];
    for (const [s, name, words] of at) {
      const row = el("button", "line-daughter line-start");
      row.dataset.start = s;
      row.append(el("strong", "", name), el("span", "line-daughter-nums", words));
      row.onclick = () => void beginAt(s, from);
      rows.append(row);
    }
    box.querySelector(".line-card-row")!.before(rows);
    box.classList.add("line-pick");
    layer(box);
  };
  hud.onGoals = () => {
    // (Its realm risen, the goals are the realm's or the stars', from the band's scene too: the band's own are behind it.
    // At the stars the bar opened the band's settling goals, 2026-12-01, the play tool.)
    goalsFar = farAt ?? (risen ? (realmMet() ? "story:stars" : "story:year") : null);
    openPage("goals");
  };
  hud.onNow = () => {
    if (!traits) return;
    const n = !living && !leading ? nowState() : null,
      urgent =
        !!n && (n.choosing || n.threat !== null || !n.moved || n.energy >= 2 * worth(n.t.size)),
      g = goalNow();
    hud.nowWords(
      leading
        ? (g?.words ??
            (taught
              ? settled
                ? `Its first village is ${settled}. Open 📜 your line's story (tap your band's name) to follow its land on: its town, its realm, its stars.`
                : "Your land sows now: walk your band to its grain, 🏠 raise its homes, 🌾 reap its first harvest, then 🏘️ settle."
              : "Keep your band fed; walk on to fresh ground; sow where the grain comes up."))
        : living
          ? // (Courting: kept still while the mate comes and they court; not yet fed under the hand: its food first.)
            beast?.courting === "coming" || beast?.courting === "courting"
            ? "Keep still: one of your kind is coming to you to court. Once you have courted, you make a nest, and your young come out of it."
            : (beast?.strip()?.ate ?? 1) < 0.5
              ? foodWords()
              : g && g.id !== "young" && g.id !== "meals"
                ? `${g.words}${(beast?.strip()?.fed ?? 1) < 0.3 ? ` But eat first: you are hungry. ${foodWords()}` : ""}`
                : g?.id === "meals" &&
                    !(
                      beast?.offers().find((o) => /Eat|Graze|Browse|Peck|Feed/.test(o.label))
                        ?.can ?? false
                    )
                  ? `${g.words}. ${foodWords()}`
                  : bodyNow()
          : urgent || !g
            ? whatNow(n!)
            : g.words,
    );
    clearTimeout(nowTimer);
    nowTimer = window.setTimeout(() => hud.nowWords(null), 7000);
  };
  hud.onKey = (code) => {
    if (code === "Escape") {
      if (hud.layer.querySelector(".line-year-pace")) return true;
      if (hud.layer.firstElementChild === pages.element) pages.onClose();
      else if (hud.modal && !choosing && !ended && !offered) layer(null);
      return true;
    }
    if (code === "Slash" || code === "KeyH") {
      hud.onNow();
      return true;
    }
    return false;
  };
  d.stage.onUpdate((dt) => {
    if (!on) return;
    const rate = clock.scale;
    if (!rate && !hud.modal && !activeBattle) {
      hud.takePressed();
      return;
    }
    frame(hud.modal ? dt : Math.min(dt, 0.1) * rate);
    farTop();
  });
  // —— The later stages' own top (H1, the third fun audit): on the realm's, its year's and its stars' pages, the top tells
  // the realm and the scene behind is a sky of its own, not the cell's drop or the band's meadow left under them.
  const FAR = new Set(["story:realm", "story:year", "story:stars"]);
  let farAt: string | null = null,
    farSaid = "",
    /** The later stage the goals' page was opened from (null: the stage the line is in). */
    goalsFar: string | null = null;
  /** A realm's own name for the chip at the top ("the league of Grikywilholt" → "Grikywilholt"): short enough not to break. */
  const ownName = (realm: string) => realm.replace(/^(the )?[a-z' -]+ of /, "");
  /** Aboard (the ride): the top tells the realm, the year, the years to go and its people aboard and how they are fed. */
  const rideTop = () => {
    const v = ride.on ? ride.voyage : null;
    if (!v) return null;
    const left = Math.max(0, v.arrives - v.year);
    return {
      name: ownName(v.realm),
      when: `the year ${v.year}`,
      through: Math.round(ride.through * 200) / 200,
      words: left
        ? `${left} ${left === 1 ? "year" : "years"} to ${v.words.replace(/^A /, "a ")}`
        : `coming down at ${v.words.replace(/^A /, "a ")}`,
      strip: `${v.people.toLocaleString("en")} aboard`,
      full: v.fed,
      meter: `Fed: ${Math.round(v.fed * 100)} in a hundred of what they need`,
    };
  };
  const farTop = () => {
    const shown = hud.modal ? hud.layer.firstElementChild : null,
      at =
        shown === pages.element && FAR.has(pages.ref ?? "")
          ? (pages.ref as string)
          : shown === pages.element && pages.ref === "goals" && goalsFar
            ? goalsFar
            : shown?.classList.contains("line-at-stars")
              ? "story:stars"
              : null;
    farAt = at;
    // (Its realm risen, the bar over the band's scene tells the realm's or the stars' goals, not the band's behind it.)
    const atTop = at ?? (risen ? (realmMet() ? "story:stars" : "story:year") : null);
    const st = storyStars,
      c = storyCouncil,
      top =
        atTop === "story:stars" && st?.realm
          ? (() => {
              const settled = st.ships.filter((s) => s.arrived).length,
                under = st.ships.length - settled;
              return {
                name: ownName(st.realm.name),
                when: `the year ${st.year}`,
                through: goalsThrough(starsGoals(), starsTally()),
                words: allMet(starsGoals(), starsTally())
                  ? `✨ ${settled} worlds settled: your line among the stars`
                  : goalLine("Three worlds settled", { goals: starsGoals(), tally: starsTally() }),
                goals: chipsOf(starsGoals(), starsTally()),
                strip: under
                  ? `${under} ${under === 1 ? "ship" : "ships"} under way`
                  : st.wants.length
                    ? "readying for the stars"
                    : "at the stars, a ship to send",
                full: 0,
                meter: "Its ships under way",
              };
            })()
          : atTop && c
            ? {
                name: ownName(c.name),
                when: `the year ${yearNow()}`,
                through: realmMet()
                  ? 1 - (c.tally.rank - 1) / Math.max(1, c.tally.of)
                  : goalsThrough(realmGoals(), realmTally()),
                words: realmMet()
                  ? `${c.tally.rank} of the ${c.tally.of} realms it meets · its stars open`
                  : goalLine("Its stars", { goals: realmGoals(), tally: realmTally() }),
                goals: realmMet() ? [] : chipsOf(realmGoals(), realmTally()),
                strip: `${c.tally.people.toLocaleString("en")} people in ${c.tally.lands} lands`,
                full: c.tally.standing,
                meter: `Its ruler's standing: ${Math.round(c.tally.standing * 100)} in a hundred`,
              }
            : null;
    // (Written when it changes: a page open a while costs the frame nothing.)
    // (Their own sky only where there is a realm to tell: a page of a realm not come yet stays over the stage under it.)
    const far = !!(at && top);
    if (far !== document.body.classList.contains("line-far")) {
      document.body.classList.toggle("line-far", far);
      // (The stage under it keeps its whisper to itself: a vent's or a camp's words under a realm's top tell the wrong
      // stage. What the realm's own word did is said after, there.)
      if (far) hud.say("");
    }
    const atop = rideTop() ?? top,
      said = atop ? JSON.stringify(atop) : "";
    if (said === farSaid) return;
    farSaid = said;
    hud.farTop(atop);
  };

  const flow: LineFlow = {
    get on() {
      return on;
    },
    async flush() {
      if (!on || !saga || !sagaId) return;
      keepBand();
      await keepSaga(true);
    },
    async enter(from, back) {
      if (on || entering) return;
      returning = null;
      shapedFrom = null;
      closeRaidControls();clock.reset();
      entering = true;
      loading.show(
        {
          name: "Live a Line",
          year: Math.floor((d.client.status?.t ?? 0) / YEAR),
          air: "your world held still",
          facts: [
            from === "band" || from?.startsWith("camp:")
              ? "A band of its people"
              : from
                ? "A line of its tree of life"
                : "From its world's first cells",
            "Wake brings you back",
          ],
        },
        ["Your world's first seas", "Your first cell"],
      );
      // (The world held where it stands from now: nothing of it goes on while the mode comes.)
      wasSpeed = d.client.status?.speed ?? null;
      d.time.hold("line");
      loading.onCancel = () => {
        loading.hide();
        if (on) void flow.wake();
      };
      try {
        loading.step(0, false);
        const [p, f, kept] = await Promise.all([
          d.client.query<GenesisPlan>({ type: "genesis" }),
          d.client.query<LineFacts>({
            type: "line.facts",
            args: from && from !== "band" && from !== "descendants" ? { ref: from } : {},
          }),
          d.client.query<{ id: number; data: SagaData }[]>({ type: "saga.list" }),
        ]);
        plan = p;
        facts = f;
        rungs = p.rungs;
        // (Turned back while the world was asked: not entered.)
        if (!loading.shown) {
          d.time.release("line");
          return;
        }
        loading.step(0, true);
        loading.step(1, false);
        micro ??= new MicroScene(d.stage);
        putAway();
        micro.visible = true;
        hud.show();
        on = true;
        const resumable =
          (back ? kept.find((s) => s.id === back.saga && s.data?.digest === f.digest) : null) ??
          kept.find((s) => s.data?.v === 2 && s.data.digest === f.digest && s.data.from === from) ??
          null;
        if (!p.drop) {
          drop = null;
          hand = null;
          layer(
            card(
              "No life here",
              [
                "No life ever arose in this world's seas: there is no line to live. Wake to your world.",
              ],
              [key("☀️ Wake", () => void flow.wake())],
              "help:mode",
            ),
          );
        } else if (from === "descendants") {
          const params=new URLSearchParams(location.search);
          const incoming=JSON.parse(sessionStorage.getItem("causalis.descendants")??"null");
          if (incoming?.target!==params.get("universe")+":"+params.get("seed")+":auto" ||
              incoming?.next?.v!==2 || !incoming.next.body || !incoming.next.ancestry?.length)
            throw new Error("No matching lineage");
          const data:SagaData={...incoming.next,digest:f.digest};
          saga=data;
          sagaId=0;
          traits=data.ancestry!.at(-1)!;
          my=0;
          await keepSaga(true);
          await startBand();
          if(await d.checkpoint()){
            sessionStorage.removeItem("causalis.descendants");
            const url=new URL(location.href);
            url.searchParams.delete("descendants");
            history.replaceState(history.state,"",url);
          }
        } else if (from === "band" || from?.startsWith("camp:")) {
          // (The tribe asked for at once, or a camp's own band from its page: the band led, the cells let be.)
          await begin(null, null);
          await startBand(from === "band" ? undefined : from);
        } else if (back && resumable) {
          // (Back from watching its colony: the line as it was left, at the page it was left on.)
          await begin(resumable, from);
          await openStory(back.at);
        } else {
          await begin(resumable, from);
          if (!guide.welcomed && !resumable)
            layer(
              guide.welcome(
                () => {},
                () => startPicker(from),
              ),
            );
          else if (resumable)
            layer(
              card(
                "Your line is kept",
                [
                  resumable.data.led?.risen
                    ? `You left it ruling ${resumable.data.led.risen}: go on with it there, its years and its stars as the world has kept them.`
                    : resumable.data.atBand
                      ? `You left it leading its band${resumable.data.atBand.settled ? `, settled in ${resumable.data.atBand.settled}` : resumable.data.atBand.taught ? ", settling by its grain" : ""}, on its day ${(Number((resumable.data.atBand.band.band as { day?: number }).day) || 0) + 1}: go on with it there.`
                      : `You left it at generation ${resumable.data.gens.length + 1}, ${myWords(resumable.data.my)}.`,
                ],
                [
                  key(
                    "Begin a new line",
                    () => void begin(null, from).then(() => layer(null)),
                    true,
                  ),
                  key("⛺ Lead a band", () => void startBand(), true),
                  key("⏩ Begin at a stage", () => startPicker(from), true),
                  key("📜 Its story", () => void openStory(), true),
                  key("Go on with it", () =>
                    resumable.data.led?.risen
                      ? void resumeRealm()
                      : resumable.data.atBand
                        ? void resumeBand().then((ok) => ok || layer(null))
                        : done && !saga?.body
                          ? stageDone()
                          : layer(null),
                  ),
                ],
                "help:mode",
              ),
            );
        }
        loading.step(1, true);
        loading.hide();
      } catch (error) {
        loading.hide();
        if (on) await flow.wake();
        else d.time.release("line");
        throw error;
      } finally {
        entering = false;
      }
    },
    async wake() {
      if (!on) return;
      guide.did("wake");
      keepBand();
      await keepSaga();
      on = false;
      void d.checkpoint();
      hud.hide();
      if (micro) micro.visible = false;
      choosing = null;
      if (beast) beast.leave();
      living = false;
      offered = null;
      leaveBand();
      ride.destroy();
      noises.close();
      putBack();
      d.time.release("line");
      // (A world that stood still when the mode was entered stands still still: its clock is not let go by the mode.)
      if (wasSpeed === 0) d.client.setSpeed(0);
    },
  };

  // (For the look tools: the mode's state, and a few hands on it.)
  const exposed = (globalThis as { causalis?: Record<string, unknown> }).causalis;
  if (exposed)
    exposed.lineMode = {
      /** The line kept and its world saved as the game keeps it (its auto save): a play tool's pause, to go on after. */
      keep: async () => {
        const params = new URLSearchParams(location.search);
        // (As a page put away keeps its band.)
        keepBand();
        await keepSaga();
        await d.client.save(
          `${params.get("universe") ?? "earth"}:${params.get("seed") ?? "first light"}:auto`,
        );
      },
      state: () => {
        const c = drop && hand ? heldCell(drop, hand) : null;
        return {
          on,
          my,
          gen: saga?.gens.length ?? 0,
          saga: sagaId,
          traits,
          way: traits ? wayOf(traits) : null,
          energy: c?.energy ?? null,
          worth: traits ? worth(traits.size) : null,
          x: c?.x ?? null,
          y: c?.y ?? null,
          cells: drop?.cells.length ?? 0,
          ate: hand?.ate ?? 0,
          steered: hand?.steered ?? 0,
          hurt: hand?.hurt ?? 0,
          choosing: choosing?.length ?? 0,
          ended,
          done,
          layer: hud.modal ? (hud.layer.firstElementChild?.className ?? "") : null,
          page: pages.ref,
          nav: pages.nav,
          guide: { done: [...guide.done], welcomed: guide.welcomed, hidden: guide.hidden },
          offers: drop && hand ? offersNow() : [],
          stepMs: steps ? stepMs / steps : 0,
          steps: stepsNow().length,
          goal: saga?.goal ? JSON.parse(JSON.stringify(saga.goal)) : null,
          ruled: saga?.ruled ?? null,
          living,
          body: saga?.body
            ? { name: saga.body.name, way: saga.body.way, mass: saga.body.genome.mass }
            : null,
          bodies: saga?.bodies?.length ?? 0,
          offered: shaping ? 0 : (offered?.length ?? 0),
          // (Its realm's way to a ship, in a hundred, as its stars' goal counts it: null before its stars are read.)
          starsWay: storyStars ? starsTally().way : null,
          // (Its band, while led: its day and hour, its people, its store, its homes standing, its village.)
          band:
            leading && band?.band
              ? {
                  day: band.band.day,
                  hour: Math.round(bandHour(band.band) * 10) / 10,
                  people: band.band.people.length,
                  food: Math.round(band.band.food * 10) / 10,
                  homes: band.led?.homesDone().done ?? 0,
                  camp: bandLand ? `${bandLand.cell}:${bandLand.id}` : null,
                  village: settled || null,
                }
              : null,
          pickMs,
          turnMs,
          askMs,
          beast: beast?.strip() ?? null,
          beastStepMs: beast?.steps ? beast.stepMs / beast.steps : 0,
          under: beast?.under ?? null,
          hunted: beast?.hunted() ?? null,
          zoom: hud.zoom,
          speed: clock.scale,
          standing: standing(),
          hand: saga?.hand ?? [],
        };
      },
      /** Fill the cell held to dividing (a look tool's shortcut past the eating). */
      feed: () => {
        const c = drop && hand ? heldCell(drop, hand) : null;
        if (c && traits) c.energy = 2.05 * worth(traits.size);
      },
      pick: (i: number) => pick(i),
      /**
       * What the cell held sees of its food (a play tool's eyes, tools/line-play.ts): the nearest speck, the drop's specks
       * and the cells that eat them, and a hunter near.
       */
      food: () => {
        const c = drop && hand ? heldCell(drop, hand) : null;
        if (!drop || !c) return null;
        return {
          near: foodOf(drop, c),
          free: freeFoodOf(drop, c, hand!.speed),
          x: c.x,
          y: c.y,
          motes: drop.motes.length,
          eaters: drop.cells.filter((x) => x.way === "eater" && x.id !== c.id).length,
          threat: threatOf(drop, c),
          prey: (() => {
            const p = traits?.nucleus ? preyOf(drop, c) : null;
            return p ? { dx: gap(c.x, p.x, FIELD_W), dy: gap(c.y, p.y, FIELD_H) } : null;
          })(),
          light: lightAt(drop, c.y),
        };
      },
      /** What the beast held sees about it (a play tool's eyes, tools/line-play.ts). */
      beastEyes: () => beast?.eyes() ?? null,
      /** Its home from the beast held (m) and how often it has rested there, for the look tools (null: none). */
      beastHome: () => beast?.homeFrom() ?? null,
      /** The look tools' setting: a hunter near its home, a young one there, it away (what a threatened home tells). */
      threatenHome: () => beast?.threatenHome() ?? "no body",
      huntNear: () => beast?.huntNear() ?? "no body",
      /** The look tools' setting: how its bodies lived, as its saga keeps it (a line that came home to rest, say). */
      setWay: (w: { home?: number; pack?: number; friends?: number; kills?: number }) => {
        if (!saga) return false;
        Object.assign((saga.way ??= { pack: 0, friends: 0, kills: 0 }), w);
        return true;
      },
      /** What its first body will carry of its cells, in words (the goals page's), for the look tools. */
      cellCarries: () => carriesWords(),
      /** The grass where a patch of the meadow lies (m), for the look tools: eaten down, or standing. */
      beastGrass: (x: number, z: number) => beast?.grassAt(x, z) ?? null,
      /** Its food as the screen shows it: the nearest marked (where on the screen, whether on it), and the spots marked. */
      beastFood: () =>
        beast
          ? {
              pointer: beast.foodPointer(window.innerWidth, window.innerHeight, clearBand()),
              spots: beast.foodSpots().length,
              diet: beast.diet(),
            }
          : null,
      /** This frame's beasts and those drawn (solid or seen through): none may go missing (the dolly's check). */
      beastShown: () => (beast ? { ...beast.scene.shown } : null),
      /**
       * What the eye sees this frame, whichever stage is up (the play tool's dolly): the drop's cells and specks and those
       * drawn; else the meadow's beasts in the eye's sight and those of them not seen at all (none of their parts drawn,
       * or wholly nearer the eye than its near plane), and the band's parts drawn.
       */
      shown: () =>
        band?.band && leading
          ? { stage: "band", ...band.scene.shown, folk: band.folkParts() }
          : beast && living
            ? { stage: "body", ...beast.scene.shown }
            : micro
              ? { stage: "cell", ...micro.shown }
              : null,
      /** The young borne under the hand in all (the play tool's clock to young). */
      beastYoung: () => beast?.borne ?? 0,
      /** Its side meals' nearest (a kill, a bush) and its deeds so far (the play tool's seeking of a way for its young). */
      beastSide: () =>
        beast ? { ...beast.sideSpots(), at: beast.sideAt(), deeds: beast.lineDeeds() } : null,
      /** How each body's life under the hand ended, in order (a play tool's count of its deaths). */
      deaths: () => [...bodyDeaths],
      /** Whether a speck lies within `r` µm of a point of the drop. */
      speckAt: (x: number, y: number, r: number) =>
        drop?.motes.some((m) => Math.hypot(gap(x, m.x, FIELD_W), gap(y, m.y, FIELD_H)) < r) ??
        false,
      /** A hunter of the drop set beside the cell held (a look tool's shortcut to danger). */
      threaten: () => {
        const c = drop && hand ? heldCell(drop, hand) : null,
          find = () => drop?.cells.find((x) => x.way === "hunter" && c && x.size > c.size * 2);
        if (drop && !find() && kindOf("hunter") >= 0) arise(drop, kindOf("hunter"));
        const o = find();
        if (!c || !o) return false;
        o.x = c.x + o.size * 0.3;
        o.y = c.y;
        o.full = 0;
        return true;
      },
      /** The beast made ready and Court pressed; what the courting is at. */
      court: () => beast?.courtNow() ?? false,
      nest: () => beast?.nestNow ?? null,
      /** Past the cells: the founders offered, a body founded, young had (a look tool's shortcut past the courting). */
      founders: () => openFounders(),
      /**
       * The body lived now remade as one of another way, its food and weight (a play tool's shortcut to a way no line
       * reaches in an hour's play, a hunter ashore: each way's food shown and eaten checked by playing it).
       */
      bodyAs: (way: string, diet: string, mass: number) => {
        if (!saga?.body || !beast) return false;
        saga.body = {
          ...saga.body,
          name: way,
          way: way as LineBody["way"],
          genome: { ...saga.body.genome, diet: diet as LineBody["genome"]["diet"], mass },
        };
        startBody();
        return true;
      },
      found: (i: number) => found(i),
      young: () => openYoung(),
      goOnIn: (i: number) => goOnIn(i),
      /** The cell stage come to its end at once (a look tool's shortcut past thirty generations). */
      ripen: () => {
        if (!traits) return;
        traits = { ...traits, nucleus: true, together: true };
        my = Math.min(my, bodiesAt());
        done = true;
        stageDone();
      },
      page: (ref: string) => openPage(ref),
      /**
       * The step being earned met at once (a look tool's shortcut past its goals): each goal's count set to its need,
       * but the states only choosing a daughter brings (a nucleus, cells together), which it leaves to the hand.
       */
      earn: () => {
        const g = saga?.goal;
        if (!g) return false;
        for (const x of g.goals)
          if (x.id !== "grow" && x.id !== "nucleus" && x.id !== "together") g.tally[x.id] = x.need;
        return true;
      },
      /** Its realm's years counted as ruled (a look tool's shortcut past three years of council). */
      ruled: () => {
        if (saga) saga.ruled = { words: 3, kinds: ["build", "court", "law"], years: 3 };
      },
      /** Aboard a ship (the ride): where it stands, as the ride shows it. */
      ride: () => ({
        on: ride.on,
        paused: ride.paused,
        pace: ride.pace,
        through: ride.through,
        year: ride.voyage?.year ?? null,
        arrives: ride.voyage?.arrives ?? null,
        people: ride.voyage?.people ?? null,
      }),
      /** The line's whole way (its third world settled), shown for the look tools on a world with fewer. */
      whole: (n = 3) => wholeLine(n),
      now: () => (traits ? whatNow(nowState()) : null),
      close: () => layer(null),
      wake: () => flow.wake(),
      /** The tribe (S6): led, its state; the eye put on a point; an order given; so many band days lived at once. */
      lead: () => startBand(),
      band: () => {
        const b = band?.band,
          l = band?.led;
        return b && l
          ? {
              leading,
              people: b.people.length,
              food: b.food,
              day: b.day,
              hour: band!.hour(),
              camp: { ...b.camp },
              going: !!b.going,
              trips: l.trips,
              tripHours: l.tripHours,
              following: band!.following,
              kills: b.kills,
              worker: band!.worker(),
              orders: b.people.filter((p) => p.order).length,
              born: l.born,
              lost: l.lost,
              grass: l.grass,
              seed: l.seed.map((s) => ({ ...s })),
              sprouted: l.sprouted,
              grain: l.grain,
              look: { ...band!.look },
              quarry: band!.quarry(),
              // (The beasts the hunters could take, nearest the camp first: a play tool's eyes.)
              takeable: band!.meadow
                ? band!.meadow.beasts
                    .filter((q) => takeable(band!.meadow!, q))
                    .map((q) => ({ x: q.x, z: q.z, d: Math.hypot(q.x - b.camp.x, q.z - b.camp.z) }))
                    .sort((a, c) => a.d - c.d)
                    .slice(0, 6)
                : [],
              offers: band!.offers(),
              taught,
              // (Settling: by its grain or not, its homes, days to its harvest, reaped, its village once founded.)
              settling: l.settling,
              settledAt: l.settledAt(b),
              homes: l.homesDone(),
              ripeIn: l.ripeIn(b),
              reaped: !!l.field?.reaped,
              village: settled || null,
              rising: l.rising,
              hall: l.hallBuilt(),
              realm: risen || null,
              stepMs: band!.stepMs,
              land: bandLand,
            }
          : null;
      },
      bandLook: (x: number, z: number) => {
        if (!band) return;
        band.look.x = x;
        band.look.z = z;
      },
      bandAct: (i: number) => (band ? band.act(i) : null),
      bandLive: (days: number) => band?.live(days) ?? 0,
      bandMorning: () => band?.toMorning() ?? false,
      sow: () => sowCard(),
      teach: () => teach(),
      story: (at?: string, cell?: number) => {
        if (cell !== undefined) storyCell = cell;
        return openStory(at);
      },
      storyWorld: () => storyWorld,
      storyCouncil: () => storyCouncil,
      storyStars: () => storyStars,
      ages: () => ageLog.slice(),
    };
  return flow;
}

/** A goal's word on the top's checklist. */
const SHORT: Readonly<Record<string, string>> = {
  eat: "eat",
  lit: "eat lit",
  rise: "rise",
  grow: "grow",
  roam: "explore",
  part: "part",
  flee: "escape",
  engulf: "take in",
  bask: "bask",
  mate: "mate",
  nucleus: "nucleus",
  together: "together",
  dare: "dare",
  clean: "no dart",
  meals: "meals",
  range: "explore",
  escape: "escape",
  kill: "prey",
  call: "call",
  hunt: "kill",
  young: "young",
  born: "child",
  seed: "seed",
  sprout: "sprout",
  word: "word",
  kinds: "ways",
  years: "years",
  ask: "star",
  sail: "sails",
  ride: "ride",
  settle: "worlds",
};
const shortOf = (g: { id: string }) => SHORT[g.id] ?? g.id;
/** A goal's words mid-sentence: its key in brackets left off ("Have young (💞 Court)" → "have young"). */
const bare = (words: string) => words.replace(/ \(.*\)$/, "").replace(/^./, (c) => c.toLowerCase());
/** How each goal is met, for What now?. */
const HINTS: Readonly<Record<string, string>> = {
  eat: "Swim into the pale specks.",
  lit: "Swim up toward the top, where the light is, and eat there.",
  rise: "Swim up, away from the vent, toward the top of the water.",
  grow: "When you divide, choose the larger daughter.",
  roam: "Swim on, away from where you are: the water goes on.",
  part: "When you divide, choose a daughter with a 🧩 new part.",
  flee: "When a hunting cell comes for you, swim off or 💨 Dart until it loses you.",
  engulf: "Touch a cell under half your size, and press 🫧 Take in.",
  bask: "Swim near the surface, and press ☀️ Bask.",
  mate: "When your bar is full, press 💞 Mate.",
  nucleus: "When you divide, choose the ✨ daughter.",
  together: "When you divide, choose the ✨ daughter.",
  dare: "Meet this generation's dare: the 🎲 at the end of the bar at the top.",
  meals: "Press the eat key where your food is.",
  range:
    "Go where your line has not been this age: each stretch of ground new to it counts, out or back.",
  escape: "When a hunter comes for you, bolt, and keep away until it gives up.",
  kill: "Stalk close to prey, and press 🐾 Spring.",
  call: "Press 📣 Call when your own are near.",
  young: "Well fed and grown, press 💞 Court.",
  hunt: "Tap 🏹 Hunt to track game, or 🧺 Food to send foragers.",
  born: "A band fed well three days running has a child: keep the store full.",
  seed: "Press 🌾 Seed: the gatherers dig the grass's seed.",
  sprout: "Walk on with 🚶, and come back to an old camp after some days.",
};
/** A goal's count in a few characters: "4/12", "2.3/2.5µm", "8/12s". */
function chipCount(g: { id: string; need: number; unit?: string }, t: Readonly<Tally>): string {
  const h = Math.max(0, Math.min(g.need, t[g.id] ?? 0));
  // (Its size floored to the tenth till met: 2.19 is not shown as 2.2 of 2.2, a goal seen met that is not.)
  if (g.id === "grow")
    return `${(h >= g.need - 1e-9 ? h : Math.floor(h * 10 + 1e-6) / 10).toFixed(1)}/${g.need.toFixed(1)}µm`;
  return `${Math.floor(h)}/${g.need}${g.unit === "s" || g.unit === "m" ? g.unit : ""}`;
}

function massText(kg: number): string {
  return kg >= 1000
    ? `${(kg / 1000).toFixed(1)} tonnes`
    : kg >= 1
      ? `${kg.toFixed(kg >= 10 ? 0 : 1)} kg`
      : kg >= 0.001
        ? `${(kg * 1000).toFixed(kg >= 0.01 ? 0 : 1)} g`
        : `${(kg * 1e6).toFixed(0)} mg`;
}
function fitWords(f: number): string {
  return f >= 1 ? "very well" : f >= 0.4 ? "well" : f >= 0 ? "fairly" : "poorly";
}
/** A line's bodies, generation by generation, as a list. */
function bodiesList(s: SagaData): HTMLElement {
  const ol = el("ol", "line-gens");
  for (const x of s.bodies ?? []) {
    const li = el("li");
    li.textContent = `${x.name}, ${massText(x.mass)}, ${myWords(x.my)}${x.died ? ` (its line died out: went on as ${x.died})` : ""}`;
    ol.append(li);
  }
  return ol;
}

const TOOK_WORDS: Readonly<Record<NonNullable<Daughter["took"]>, string>> = {
  nucleus: "a nucleus",
  light: "living by light",
  together: "staying together",
};

/** A cell's way of life, in a few words. */
function wayWord(t: Traits): string {
  return t.together
    ? "cells together"
    : t.nucleus
      ? t.light
        ? "a cell with a nucleus, living by light and by taking in others"
        : "a cell with a nucleus, taking in others"
      : t.light
        ? "living by light"
        : t.base === "rock"
          ? "living on its rock grain"
          : "eating what floats";
}

/** The help pages, in plain words: each panel's ? opens one. */
/** A word to a people among the stars, as told (by what it was: greet, gift, ally, fight). */
const OTHER_SAID: Readonly<Record<string, string>> = {
  greet: "👋 An embassy goes to",
  gift: "🎁 A gift goes to",
  ally: "🤝 A pact is offered to",
  fight: "⚔️ Your realm goes to war on",
};

const HELP: Readonly<Record<string, readonly [string, readonly string[]]>> = {
  "help:mode": [
    "What Live a Line is",
    [
      "You live one line of your world's life by hand, from one of its first cells. You steer, eat and divide; each time you divide, you choose which daughter to live on in.",
      "Your line goes on by what it does, never by waiting: each stage is a few steps, and each step a few goals, shown on the bar at the top (press it for the list). Meet them, and the step comes at once: as a cell, the next of your world's dawn; as a body, its next age; as a band, the sowing; as a realm, its stars.",
      "What your cell can do is your world's own: how thick its seas are, what light reaches them, what its life is built of, and when each step of its dawn came. Nothing is a number made up for the game.",
      "Your world is held still while you play. ☀️ Wake, at the top right, takes you back to it exactly where you left it: nothing you do here changes it. Your line is kept with your world, to go on with later.",
    ],
  ],
  "help:cell": [
    "Your cell's numbers",
    [
      "Size: how wide your cell is, in micrometres (thousandths of a millimetre). Larger cells are safe from more hunters (a hunting cell can take in only what is under half its size), but cost more to keep and need more food to divide.",
      "Speed: how fast your cell swims through its world's liquid. A cell this small feels only how thick the liquid is (its viscosity), not its own weight: in a thinner liquid it goes faster.",
      "Re, the Reynolds number: how much a moving thing keeps going by itself. Ours, swimming, is about a million; yours is far under one. So your cell stops the moment you stop pushing.",
      "The bar under your name: how much you have gathered against what it takes to divide (twice what your cell is worth: its size to the power 1.5).",
    ],
  ],
  "help:acts": [
    "What your cell can do",
    [
      "Divide (Space): when the bar is full. Your cell splits, and you choose the daughter to go on in. Once your line has a nucleus this is Mate: you call one of your kind, it swims to you, and your young mix the two of you (one of them carries a part of your mate's).",
      "Dart (E): a burst of speed for a moment, to get clear of a hunter or reach food. It costs five times as much as swimming.",
      "Take in (F): only once your line has a nucleus. Swallow a cell under half your size that you touch.",
      "Bask (R): only once your line has taken in a light-eater. Hold still and live by light, brighter near the surface.",
      "Each is greyed out until your world and your line allow it, and says why when you press it.",
    ],
  ],
  "help:daughters": [
    "How daughters differ",
    [
      "Each daughter is a little unlike its mother: a little larger or smaller, a little faster or slower, as cells of its kind vary. Each card says what that change does here.",
      "When your line has earned a new step of your world's dawn (a nucleus, living by light, cells staying together), a third daughter may have taken it up (✨). These are the steps life took on your world, in its order: a way your world's chemistry never allowed never comes.",
      "🎯 on a card says which of your step's goals that daughter would bring on: larger, a new part, a nucleus.",
      "The draws are fixed by your world and your choices: choose the same daughters again, and you get the same line.",
    ],
  ],
  "help:guide": [
    "The guide",
    [
      "The guide shows one step at a time, at the top under your cell's numbers, and ticks it off by itself once you have done it.",
      "👉 Show me lights up what the step speaks of. Hide puts the guide away; its 📘 button brings it back, with every step to read again.",
      "💡 What now? looks at how your cell stands and says what you might do next. It never does anything itself.",
    ],
  ],
  "help:pages": [
    "These pages",
    [
      "Press your cell's name at the top for its page; from there, links lead to its line, its world and the drop about it.",
      "‹ Back and Forward › walk the pages you have read, each as you left it. ✕ Close (or Esc) goes back to your cell; the drop waits while a page is open.",
    ],
  ],
  "help:body": [
    "Your line's body",
    [
      "Past its cells, your line lives as a body: grown from its instructions as every body of your world is, and made of what your world's physics allow. A frame of its own pressure, a shell or bones bears only so much weight under its world's pull (far more in the water); breathing through its skin, gills or lungs feeds only so large a body at its world's oxygen.",
      "Steer it with the stick; its buttons are what its way of life can do: eat, bolt, court, call, spring on prey. Each is greyed out until it can, and says why.",
      "It walks as you push the stick. Drag your thumb far past the stick's ring (or hold Shift with the keys) and it runs: as fast as it can go, at three times the food walking costs. Run to chase or flee, and walk to get about.",
      "Eat until you are well fed, then court one of your kind near you: young are born, and you choose which your line goes on in.",
      "📣 Call your own and those that hear it come, and up to four keep with you as your pack: they walk after you. Beasts of other kinds near you that neither hunt you nor are hunted by you may keep with you too, two beside your own, for the eyes. A hunter singles out one alone, not one among many eyes. One taken, or strayed far, is lost to the pack. Your pack shows beside your name.",
      "🏠 The nest you make when you court is your home while you live; how far it lies shows beside your name. Back there and still a moment, you rest: you spend half as much, and your young there are safer, your eyes on them (a hunter singles out another). A hunter near it while you are away is told: go back. A line that comes home to rest twice or more makes a band that keeps watch at its camp: a foe's night raid takes half.",
      "How your bodies live among others carries into your people's band: a line that kept together makes a people whose feasts cost less; a line that hunted makes a people whose raids are stronger.",
    ],
  ],
  "help:makeso": [
    "Make it so",
    [
      "Your world's deep past is made, not lived: its first seas, its ages and its tree of life come from its beginning. Living a line changes none of it until you make it so.",
      "Make it so makes a new world from the same beginning with your line laid into it: the way your cell lived is what prospered in its first seas, each age your body lived on land prospered in that way, and your line itself is in its tree of life, a daughter of the line it was founded from.",
      "Everything your line did not reach is as it was. Your world as it is now is kept: you can go back to it from your saves.",
    ],
  ],
  "help:others": [
    "The peoples among your stars",
    [
      "Other realms of your world race yours to the stars. Those your realm meets, and any whose colony or ship holds a star your realm could sail for, are among your stars: the goals page (tap the bar at the top) has 👋 The peoples among your stars, each with what it lacks to sail and how many stars it holds.",
      "👋 Greet sends an embassy to their seat; 🎁 Gift sends some of what your people grow; 🤝 Ally offers a pact, for those who know you well enough; ⚔️ Fight goes to war on them. Each is the word your realm's ruler gives, and each says what it would cost, or why it cannot be, as your world would answer it: a realm no border or road joins to yours cannot be reached at all.",
      "A word takes its year: let a year pass on the page, and what came of it is told (how they stand to you now against before). What you said to them is kept in your line's story.",
      "🏆 Your aim among them: win one over (a gift or an embassy, then a pact sworn) or beat one (a war of yours that takes a land of theirs, or ends with them paying you or bending the knee). Your people's way, from how your line lived and its band met its neighbours, is marked ✨ on the words that suit it.",
      "While an age passes its years stop where the realms about yours ask an answer: a war on you, a pact broken, one won or beaten. Answer it on their page (👋 The realms about yours, also on the age's card), then let the age go on.",
    ],
  ],
  "help:neighbours": [
    "Your band's neighbours",
    [
      "Other bands of your world's people camp about yours: the other camps of its land, and the nearest of the lands beside it, each as many as the world camps there.",
      "🍖 Feast with one: it costs two days of your band's food (three needed to give it), and they are your friends: when your band is down to its last day of food, they share their meat.",
      "Tap a Visit marker or choose a camp here to scout. Your squad walks there. Return before fighting to avoid a feud. Camps regain one guard and half a day of supplies each morning.",
      "⚔️ A rush uses your available adults. Flanking costs one day of food and adds 40% strength. Stealth reduces strength by 20% and takes half the food, with no deaths. If a squad falls during a rush or flank, one adult dies. Enemies may retaliate at night. Hold your gold crate until the timer runs out or defeat the attackers.",
      "What your line's bodies were carries over: a line that kept together (a pack, friends of other kinds) feasts for one day of food, not two; a line that hunted (two kills or more) raids with each grown standing for one and a half. The neighbours' page says which.",
      "What your band did with its neighbours is kept in your line's story.",
    ],
  ],
  "help:rise": [
    "Your village rising",
    [
      "Your band's village is founded: its people live by their grain now. Grow it, and its leaders come to rule the lands about.",
      "🏗️ Build: choose what the village raises next. 🏠 A home is a day's work by daylight: room for four more people, and a child comes a day sooner when the store has stood full (from three days to one, with three more homes). 🌾 A field takes half a day of the store as seed and gives three days of food every three days, reaped by the band itself at first light. 🏛️ Its leaders' hall is two days' work: where they meet to rule.",
      "The goals bar counts its growth (three more homes or fields), its kills and its children. With them met and its hall raised, 👑 Rise: the years go on to meet its leaders, and its realm begins.",
    ],
  ],
  "help:band": [
    "Leading a band",
    [
      "A band of your world's people lives its own day, as every band seen near does: out gathering and hunting by day, home by dusk, asleep by night, its crafts by the fire. You lead it: the stick moves where you look (the ring on the ground).",
      "Tap Gatherer, then grass to harvest. In Food, feed a wild herd on two different days to tame it. Once your village grows, choose Place and tap clear land for homes, fields or a hall.",
      "🏹 Hunt picks wild game near the ring or searches within 64 m of camp. Drag to stop following. 🧺 Food offers daily gathering trips even on lands with no game. Two trips unlock cheaper feasts. 🚶 Walk on packs up the camp and walks the band to the ground you look at. 🌾 Seed sends the gatherers to the grass for its seed instead of the woods.",
      "A band fed well three days running has a child; one starved three days running loses its weakest. Seed eaten by a fire is dropped there: where a wild grain grows, a camp come back to after some days has it growing thick. That is how sowing came to people. Once your band has seen it, and has hunted or completed a gathering trip and had a child (the bar at the top), 🌱 Sow teaches your land to sow.",
      "⏩ Rest: when its store is full (six days of food) and no beast is where you look, the band can rest the day through: the day and the night pass quickly, on to the morning. A child comes of full nights.",
      "Then settle your band: walk it to its grain and camp there, 🏠 Raise three homes by it (each a day's work by daylight), and 🌾 Reap its grain once it ripens, three days after it is sown. 🏘️ Settle then lets the years go on to meet your band, a year at a time, until its land's first village is founded: where and when is the world's own rule, and its people name it in their own tongue.",
    ],
  ],
  "help:story": [
    "Your line's story",
    [
      "Eight pages, from your line's first cell to the realm its people's land became part of, its years and its stars: ‹ and › walk them in order, and Back and Forward as every page does.",
      "The cell, the body and the band are what you lived. The village, the town and the realm are what came of the land your band was led in, read off your world as it stands now: a step not come yet says what brings it.",
      "🏘️ Go and see leaves the mode for your world's own page of the place: from there you may live as one of its people, or rule them.",
      "Its stars: once its realm can send ships between the stars, choose the star its next one sails for. The realm still decides when it can sail; if the star is taken first, the ship sails where the realm would have sent it.",
    ],
  ],
  "help:year": [
    "Your realm's year",
    [
      "Once a realm holds your line's land, you rule its years. Each year its council offers what it could do, read off your world as it stands: one thing to build (your line's town asked to raise what it can), one of its laws to set otherwise, one realm to court (an envoy with a gift, a pact or an embassy), and one to fight, or to make peace with if it is at war.",
      "Each says what it would cost or why it cannot be: its ruler's standing, its grain, its host. One word a year; then let the year pass, and see what it came to: its people, its lands, its place among the realms it meets.",
      "These are the god game's own acts of a ruler, given in its ruler's name: your world changes, as teaching your land to sow does. It is kept in your saves first, as it was before your realm's first year.",
      "Give its council's word in three ways (build, court, a law, war or peace) and rule three years: its stars open, the stage after.",
    ],
  ],
  "help:stars": [
    "Your realm at the stars",
    [
      "Once your line's realm has a station, habitats, a drive and machines to spare, it sends ships to the stars, by its own rule, when it can. The map shows home in the middle, the stars in its reach (grey: taken by another, the list below saying whose: a realm of your world, or a colony sailed far from it), the worlds it has settled (green), and its ships along their crossings.",
      "Press a star to pick it: the world a ship would come down on there, as the voyage itself chooses it, and how long the crossing takes. Send our next ship here asks the realm to sail there next; if another takes the star first, it sails where it would have.",
      "Let the years pass until it sails, then ride aboard it until it comes down: the world it lands on, and its first colony. Each world settled is your line's.",
    ],
  ],
  "help:ride": [
    "Aboard your ship",
    [
      "You ride along with a ship of your realm, between the stars, as the god game's own fleets are ridden: drag to look about it. Your world's years pass as you ride, a year every three seconds, or a year a second; ⏭ To its landing lets them go as fast as they can. Hold stops them.",
      "Choose Take helm to steer sideways and Hull to change handling. After arrival, open Surface expedition on the Stars page to land, survey deposits and build a habitat.",
      "What you see aboard is what your world keeps of the ship: a land of your realm's like any other, its people living, born and dying on the way. Food is what they eat against what they need; their work is the share of it that goes to keeping them alive aboard; grievance is how your realm's order reads their mood. What happens to them is told as it happens.",
      "You only ride along: the ship goes as the voyage goes. When it comes down, its first colony is founded on the world it sailed for. Leave the ship to stop riding; the years passed stay passed.",
    ],
  ],
  "help:young": [
    "How your young differ",
    [
      "Tap Impress near a compatible adult and match its gestures three times. A friend joins the pack and your descendants remember the alliance. Move away to break off.",
      "Each young one is one change from its mother: a little larger or smaller, a skin or a limb unlike hers. Only what its world's physics allow is offered.",
      "Fitter means it suits its way of life better here, by the same measure your world's own lines were bred by. You need not choose the fittest.",
      "Once this age's goals are met (the bar at the top), the young you choose carries your line into the next age: the years between pass by themselves, your line bred on, the fittest of each generation kept. A line outdone by its kin may die out; you go on as the nearest of them. Before the goals are met, the young you choose is the next generation in the same age, in a land of its own.",
      "✨ Sparks: your line earns one for each dare met (in the cells and the bodies) and two for each age earned. Once you choose a young one (or your first body), spend them on it: 🏋️ larger, 👁️ keener, 💨 swifter, twice each at most, as far as your world's physics bear it.",
    ],
  ],
  "help:goals": [
    "How a line goes on",
    [
      "Each stage of your line is a few steps, each step a few goals: the bar at the top shows the step being earned, its goals ticked as you meet them, and how much of the stage is done. Press it for this list again.",
      "Goals are what a line of your world would have done to come so far: eat, explore new water or land, grow, grow a part, escape a hunter, take in smaller cells, mate, keep a pack of your own, have young; as a band, a hunt or gathering trip, a child born, the seed come up; as a realm, its council's word given and its years ruled.",
      "Meet them all and the step comes at once. Your world's deep past is made, not lived through: its clock goes on to the step's own date the moment it is earned, and never by time on the screen or by how many generations pass. A step your world's chemistry forbids is never one of yours.",
      "Each generation is its own: a dare (🎲, last on the bar) that feeds you when met, and something that befalls it: a bloom, a lean spell, clouds, a hunter come near, a swarm of small cells; as a body, a good season or a lean one, a hunter about. The draws are your world's and your choices': the same choices play the same.",
    ],
  ],
  "help:stage": [
    "How your line goes on",
    [
      "If your cell is taken or starves, your line lives on in one of its own, with everything it has become.",
      "Once your line has earned the first bodies (its cells staying together among its goals), the cell's stage is done. Your line is kept with your world.",
    ],
  ],
};
const HELP_LINKS: readonly (readonly [string, string])[] = [
  ["help:mode", "What this mode is"],
  ["help:cell", "Your cell's numbers"],
  ["help:acts", "What your cell can do"],
  ["help:daughters", "How daughters differ"],
  ["help:goals", "How a line goes on"],
  ["help:guide", "The guide"],
  ["help:pages", "These pages"],
  ["help:body", "Your line's body"],
  ["help:young", "How your young differ"],
  ["help:makeso", "Make it so"],
  ["help:band", "Leading a band"],
  ["help:story", "Your line's story"],
  ["help:year", "Your realm's year"],
  ["help:stars", "Your realm at the stars"],
  ["help:ride", "Aboard your ship"],
];
