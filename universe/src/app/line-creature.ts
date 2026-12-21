import { habitatBody } from "./line-habitat.ts";
// A line lived as a beast (Live a Line, S3): one of its age's living world (view/meadow.ts) held by the stick, the land
// and its beasts as the genesis plays them, the line's own lineage among them in the body its genome grows. It does what
// its way of life allows (the meadow's acts: eat, spring, court, bolt, call); when it has young, the player chooses which
// to go on in (the host's youngOf: one keyed change each, through the world's physics); between the generations played the
// line is bred on off the screen (bredOn), and the clock goes on so many years a generation. In the sea's ages before life
// came ashore (S3b), the same, in the shallows: the whole of its ground under water, the sea's own lines about it.
import * as pc from "playcanvas";
import type { BeastPlan, GenesisPlan, MeadowPlan } from "../bridge/index.ts";
import { BEAST_EYE, FLIER_UP, MeadowScene, PossessEye, type Stage } from "../render/index.ts";
import type { HudOffer } from "../ui/line-hud.ts";
import { LineNest } from "../render/line-nest.ts";
import { LineFood } from "../render/line-food.ts";
import { SeaView } from "../render/line-sea.ts";
import { sizeTier } from "../view/line.ts";
import {
  MEADOW_H,
  MEADOW_STEP,
  MEADOW_W,
  beastPose,
  holdMeadow,
  meadowHeld,
  cellMiddle,
  diesAt,
  heldFood,
  meadowCellAt,
  kinWalkIn,
  meadowOffers,
  newMeadow,
  stepMeadow,
  type Beast,
  type Carcass,
  type Feed,
  type MeadowKind,
  type MeadowState,
  type Shrub,
} from "../view/index.ts";

/** A body of the line as the host tells it (host/line.ts LineBody). */
export type LineBody = {
  readonly name: string;
  readonly way: string;
  readonly genome: Record<string, unknown> & {
    readonly mass: number;
    readonly diet: string;
    readonly neck?: number;
  };
  readonly body: BeastPlan;
  readonly reasons: readonly string[];
  /** A founder's line in the tree of life (host/line.ts). */
  readonly node?: number;
  readonly fit: number;
  readonly better: number | null;
};

/** The meadow's way of feeding a line's way takes (its niche there). */
export function nicheOf(way: string, diet: string, neck = 0): string {
  if (["sea swimmer", "sea crawler", "burrower", "drifter", "swimmer"].includes(way))
    return "swimmer";
  if (
    [
      "grazer",
      "browser",
      "great beast",
      "seed-eater",
      "hunter",
      "small hunter",
      "scavenger",
    ].includes(way)
  )
    return way;
  // (A land crawler crops the low green underfoot, which the creature stage draws as its ground's grass: a body of grams
  // reaches no bush's leaves. A line come out of the water eats on land what its way there eats, not the plankton its
  // sea mothers sieved: a walker the leaves of the bushes (gen/evolution.ts WAYS), anything else the low green.)
  // (A land crawler whose gut took flesh hunts the small things underfoot; one whose neck grew long, reaching up, browses.)
  if (way === "land crawler")
    return diet === "flesh"
      ? "small hunter"
      : diet === "carrion"
        ? "scavenger"
        : diet === "leaves" && neck >= REACH_NECK
          ? "browser"
          : "grazer";
  if (diet === "plankton") return way === "walker" ? "browser" : "grazer";
  if (diet === "carrion") return "scavenger";
  return diet === "flesh"
    ? "small hunter"
    : diet === "seeds"
      ? "seed-eater"
      : diet === "leaves"
        ? "browser"
        : "grazer";
}

/**
 * The one of its kind the hand is put in: the youngest grown (else the youngest), not whichever comes first. The meadow's
 * beasts begin at any age up to half their span, and one taken near its end died of age before it could do anything: of
 * a generation played, one young and grown, its life before it (asked 2026-11-29: "deaths and what caused them").
 */
function youngest(m: MeadowState, k: number, not: number | null): Beast | undefined {
  const kind = m.kinds[k]!,
    all = m.beasts.filter((x) => x.kind === k && x.doing !== "coming" && x.id !== not),
    // (And one with its life before it: of a kind whose grown ones were all near their end, the hand was put into one that
    // died of its years three seconds after, and the next after it the same (2026-11-30, the play tool's sea drifters).)
    lasting = all.filter((x) => diesAt(kind, x) - x.age > LIVES_ON),
    of = lasting.length ? lasting : all,
    up = of.filter((x) => x.age > kind.grown),
    // (Of those, one able to live on: not starving. The hand put into a kinswoman at a few in a hundred fed starved
    // seconds after, again and again, its line's play a string of deaths it could do nothing about.)
    able = up.filter((x) => x.energy >= ABLE),
    pool = able.length ? able : up.length ? up : of,
    // (A beast lives by its food: of those, one within a short walk of it (FED_NEAR), where any is: a browser's leafy
    // bush, a grazer's green grass, a hunter's kill or prey. One born a full store's walk from the nearest leaf starved on
    // its way to it.)
    near = (b: Beast) => Math.min(Infinity, ...foodAbout(m, kind, b)),
    // (And none put down beside a hunter that takes its kind: one taken up by a weasel at its kin's carcass was taken in
    // its turn, again and again, 2026-11-30.)
    hunters = m.beasts.filter((o) => o.kind !== k && prey(m.kinds[o.kind]!, kind)),
    safe = (b: Beast) => !hunters.some((o) => Math.hypot(o.x - b.x, o.z - b.z) < SAFE_FROM),
    fed = pool.filter((b) => near(b) < FED_NEAR && safe(b));
  // (None able: the best fed of them, not the youngest: one taken up at a few in a hundred starved before it got anywhere.)
  return (fed.length ? fed : pool).sort((a, b) =>
    able.length ? a.age - b.age || a.id - b.id : b.energy - a.energy || a.id - b.id,
  )[0];
}
/** The life left (s) a beast the hand is put into should have, where any of its kind has: time to eat, call and court. */
const LIVES_ON = 40;
/** How often one of its kind may walk in where none grown is left about the one held (s). */
const KIN_EVERY = 8;
/** How far each of a kind's foods lies from a beast of it (m): its leaves, grass, kills or prey. None for a swimmer. */
function foodAbout(m: MeadowState, kind: MeadowKind, b: Beast): number[] {
  const at = (x: number, z: number) => Math.hypot(x - b.x, z - b.z),
    out: number[] = [];
  if (kind.feed === "browse" || kind.feed === "great")
    for (const s of m.shrubs) if (s.leaf > 0.15) out.push(at(s.x, s.z) - s.r);
  if (kind.feed === "graze" || kind.feed === "peck" || kind.feed === "great")
    m.grass.forEach((g, i) => {
      if (g >= 0.3) {
        const c = cellMiddle(i);
        out.push(at(c.x, c.z));
      }
    });
  if (kind.feed === "hunt" || kind.feed === "small" || kind.feed === "scavenge")
    for (const c of m.carcasses) if (c.meat > 0.02) out.push(at(c.x, c.z));
  return out;
}
/** As fed as one taken up is, where any of its kind is (of 1): able to walk to a meal. */
const ABLE = 0.4;
/** How near its food the beast taken up is, where any is (m): a short walk at any pace. */
const FED_NEAR = 15;
/** How far from any hunter of its kind the beast taken up is, where any is (m). */
const SAFE_FROM = 20;

/**
 * What a body eats as it lives its way, in words: its plan's food while it lives in the water, and on land what its way
 * there takes (a land crawler bred of plankton-eaters grazes: there is no plankton on land). As the creature stage feeds
 * it (nicheOf, view/meadow.ts's feeds), so that its card and its welcome say the same.
 */
export function eatsWords(way: string, diet: string, eats: string, neck = 0): string {
  const niche = nicheOf(way, diet, neck);
  if (niche === "swimmer") return eats;
  return niche === "grazer"
    ? way === "land crawler"
      ? "the low green underfoot"
      : "grass"
    : niche === "seed-eater"
      ? "seeds"
      : niche === "browser"
        ? "leaves"
        : niche === "great beast"
          ? "grass and leaves"
          : niche === "scavenger"
            ? "carrion"
            : "meat";
}

/** The age (0 … 15) a moment falls in, millions of years ago (gen/deeptime.ts: sixteen ages of 25 million years). */
export function ageOfMy(my: number): number {
  return Math.max(0, Math.min(15, 15 - Math.floor(my / 25)));
}

/** The most beasts in the shallows (the meadow's own bound is 130). */
const SHALLOWS_MOST = 60;
/** The plant-eaters that may take a side meal (a kill, a bush's low leaves), and how far off theirs are marked (m). */
const SIDE_FEEDS: readonly Feed[] = ["graze", "peck", "browse", "great"];
const SIDE_SEEN = 40;
/** A side meal's seconds (as one press of eat, view/meadow.ts EATS), and what it gives a second: meat to a plant gut half a hunter's (0.12), leaves to a grazer's reach as grass (0.075). */
const SIDE_S = 4,
  SIDE_MEAT = 0.06,
  SIDE_LEAF = 0.075;
/** A neck this long reaches up into the bushes: a land crawler with it and a gut for leaves browses. */
const REACH_NECK = 0.5;
/** How long the shallows' hunter chases one it has not gripped before it gives up (s), and rests after (s). */
const GIVE_UP = 8,
  REST = 15;

/**
 * The shallows' hunter (S3b's danger): the largest of its sea's lines, at least twice the line's beast (or, where its
 * sea has none so large, one of the line's own body four times its weight: what a line's kin grows into to eat it). It
 * senses the beast within SENSE metres, swims to it faster than the beast swims but slower than it bolts, and takes it
 * when it has held it GRIP seconds; fed, it swims off a while.
 */
const SHALLOWS_HUNTER = "line:hunter",
  SENSE = 22,
  GRIP = 1.1;
export const HUNTER_NAME = "a hunter of the shallows";
/**
 * Courting (mates and nest): Court calls the nearest grown one of the line's kind within MATE_NEAR metres. It comes to
 * the beast, they court DANCE seconds, a nest is made between them (on land, off the water and clear of the shrubs; in
 * the sea's ages, its eggs floating where the line lives), and after LAY seconds the young one comes out of it.
 */
const MATE_NEAR = 14,
  DANCE = 2.2,
  COME = 4,
  LAY = 1.6;

/** How near its home (m) it is home (the meadow's HOME_NEAR); seconds still there to rest; how near a hunter threatens it. */
const HOME_NEAR = 4,
  HOME_REST = 3,
  HOME_THREAT = 16;

type Nest = {
  x: number;
  z: number;
  size: number;
  eggs: number;
  wet: boolean;
  bed: boolean;
  t: number;
  laid: boolean;
};

/** The line's lineage's ref in the meadow. */
export const LINE_REF = "line:held";

/**
 * Whether a beast of kind `h` hunts one of kind `p`: the meadow's own rule (view/meadow.ts prey), copied so that the god
 * game's page need not export it for this mode's chunk (tests/view/drop-copies.test.ts holds the two together).
 */
export function prey(h: MeadowKind, p: MeadowKind): boolean {
  if (p === h || p.feed === "hunt" || p.feed === "small" || p.feed === "scavenge") return false;
  if (p.feed === "swim") return false;
  if (h.feed === "hunt")
    return p.feed !== "peck" && p.size <= h.size * 2.5 && p.size >= h.size * 0.04;
  if (h.feed === "small") return p.size <= h.size * 0.9 && (p.feed === "peck" || p.size < 30);
  return false;
}

/**
 * Whether a kind hunts the line's: by the meadow's rule, or the shallows' own hunter, which hunts it whatever its size
 * (2026-12-01: a home's warning counted the meadow's rule only, so in the seas, where the shallows' hunter is the one
 * that hunts, a hunter at the home and its young never warned).
 */
/** A kind's name with its article, once: "a hunter of the shallows" as it is, "grazer" as "A grazer". */
function aName(name: string): string {
  const n = /^(a|an|the) /i.test(name) ? name : `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;
  return n[0]!.toUpperCase() + n.slice(1);
}
function huntsIt(k: MeadowKind, line: MeadowKind): boolean {
  return k !== line && (k.ref === SHALLOWS_HUNTER || prey(k, line));
}

export class LineCreature {
  readonly scene: MeadowScene;
  private readonly eye: PossessEye;
  private readonly stage: Stage;
  meadow: MeadowState | null = null;
  private bodies: (BeastPlan | null)[] = [];
  private owed = 0;
  private lift = 0;
  /**
   * The eye stood off by the HUD's wheel or pinch (1: as set; 0.55 to 1.8). Till 2026-12-01 the body's eye stood at one
   * distance whatever the fingers did, so a body filled the phone's screen and the beasts about it could not be told
   * apart at a glance; now drawn near or stood off as in the band's stage.
   */
  zoom = 1;
  /** Young had under the hand when it was taken (a new one born calls for the choice). */
  private young = 0;
  /** The stick's push, and the act pressed (its place among the four), set before each step. */
  stick: { x: number; y: number; run?: boolean } = { x: 0, y: 0 };
  pressed: number | null = null;
  /** What the step cost (ms) and how many, for the look tools. */
  stepMs = 0;
  steps = 0;
  /** The shallows' hunter: its beast's id, how long it has held the line's beast, how long it is fed. */
  private hunter = { id: -1, grip: 0, fed: 0, chase: 0 };
  /** The line's own weight (kg). */
  private mass = 0;
  /** Whether the shallows' hunter is near (m; null: none), for the page. */
  danger: number | null = null;
  /** The mate called and how long they have courted; the nest made, how long since, its eggs. */
  private court: { mate: number; t: number; from: number; fed: number; owed: number } | null = null;
  private nest: Nest | null = null;
  /** Seconds before a hunter near its home is told again. */
  private homeWarn = 0;
  private readonly nestDraw: LineNest;
  private readonly foodDraw: LineFood;
  /** Its own time (s), for the food's marks. */
  private foodT = 0;
  private readonly sea: SeaView;
  /** In the sea's ages: the eye under water, the floor what all stands on. */
  private shallows = false;
  /** What the courting is at, for the page: "coming", "courting", "nest" (null: none). */
  courting: "coming" | "courting" | "nest" | null = null;
  /** The last bite (its time on the meadow's clock), and the meals counted so far. */
  private bite: { t: number; ate: number } = { t: -1, ate: 0 };

  constructor(stage: Stage) {
    this.stage = stage;
    this.scene = new MeadowScene(stage);
    this.scene.huntsHeld = huntsIt;
    this.scene.setDetail(2);
    this.eye = new PossessEye(stage);
    this.nestDraw = new LineNest(stage, this.scene.root);
    this.foodDraw = new LineFood(stage, this.scene.root);
    this.sea = new SeaView(stage, this.scene.root);
  }

  /**
   * The line's beast put into its age's living world: the plan's lineages of that age, the line's own among them. In the
   * sea's ages (`shallows`), the whole ground under water and `sea` the sea's own lines about it.
   */
  begin(
    plan: GenesisPlan,
    line: LineBody,
    my: number,
    sea: readonly MeadowPlan["lineages"][number][] | null,
    /** Which generation of the line this is in its age: each its own meadow of that age, never the same twice. */
    gen = 0,
    firstShore = false,
  ): string | null {
    this.mass = line.genome.mass;
    this.shallows = !!sea;
    const age = ageOfMy(my),
      lineage = {
        ref: LINE_REF,
        name: "your line",
        niche: sea ? "swimmer" : nicheOf(line.way, line.genome.diet, line.genome.neck),
        arose: age,
        died: null,
        size: line.genome.mass,
        level: 2,
        body: line.body,
        words: line.name,
      },
      // (The line's own first: where the meadow takes only so many lineages of a way, the newest first, it is among them.)
      big = sea
        ? (sea
            .filter((l) => (l.body?.size ?? 0) >= line.genome.mass * 2)
            .sort((a, b) => b.body!.size - a.body!.size)[0] ?? null)
        : null,
      hunterBody = big?.body ?? { ...line.body, size: line.genome.mass * 4 },
      hunter = sea
        ? [
            {
              ref: SHALLOWS_HUNTER,
              name: HUNTER_NAME,
              niche: "swimmer",
              arose: age,
              died: null,
              size: hunterBody.size,
              level: 2,
              body: hunterBody,
              words: null,
            },
          ]
        : [],
      others = sea
        ? [
            ...(sea.length
              ? sea
              : [
                  {
                    ...lineage,
                    ref: "line:drifter",
                    name: "shoal drifter",
                    size: lineage.size * 0.7,
                    body: { ...line.body, size: lineage.size * 0.7 },
                  },
                ]),
            ...hunter,
          ]
        : plan.lineages,
      lineages = [lineage, ...others].map((l, i) => ({
        ...l,
        body: l.body
          ? habitatBody(
              l.body,
              !!sea || l.niche === "swimmer",
              !sea && i === 0 && (firstShore || line.way === "land crawler"),
            )
          : null,
      })),
      look = plan.lifeLook ? { lifeLook: plan.lifeLook } : {},
      p: MeadowPlan = { seed: plan.seed, ages: plan.ages, lineages, ...look },
      seed = `${plan.seed} line ${Math.round(my * 10)}${gen ? ` ${gen}` : ""}`;
    this.bodies = lineages.map((l) => l.body);
    const m = newMeadow(sea ? { ...p, lineages: [lineages[0]!] } : p, age, seed, !sea);
    if (sea) {
      // (The shallows: the water over the whole of its ground, nothing growing on the land; the sea's own lines about it,
      // each brought in as the meadow brings a lineage, laid into this one.)
      const was = m.pond ?? { x: 0, z: 0 };
      m.pond = { x: 0, z: 0, r: Math.hypot(MEADOW_W, MEADOW_H) / 2 + 4, food: 1 };
      m.grass.fill(0);
      m.shrubs.length = 0;
      const spread = (b: { x: number; z: number }, from: { x: number; z: number }) => {
        b.x = Math.max(-MEADOW_W / 2 + 3, Math.min(MEADOW_W / 2 - 3, (b.x - from.x) * 3));
        b.z = Math.max(-MEADOW_H / 2 + 3, Math.min(MEADOW_H / 2 - 3, (b.z - from.z) * 3));
      };
      for (const b of m.beasts) spread(b, was);
      others.forEach((l, i) => {
        const o = newMeadow({ ...p, lineages: [lineages[i + 1]!] }, age, `${seed} ${i}`, false),
          at = m.kinds.length;
        for (const k of o.kinds) m.kinds.push({ ...k, lineage: 1 + i });
        for (const b of o.beasts) {
          if (m.beasts.length >= SHALLOWS_MOST) break;
          spread(b, o.pond ?? { x: 0, z: 0 });
          m.beasts.push({ ...b, id: m.next++, kind: at + b.kind });
        }
      });
    }
    this.scene.reset();
    this.scene.visible = true;
    this.chase = null;
    this.meadow = m;
    const k = m.kinds.findIndex((x) => x.ref === LINE_REF),
      b = youngest(m, k, null);
    if (k < 0 || !b) return "your line's beast is not to be had in this age's land";
    const h = holdMeadow(m, b.id);
    if (!h) return "your line's beast is not to be had";
    h.displayRequired = true;
    this.deeds = { fed: 0, flesh: 0, reach: 0, n: 0 };
    this.side = null;
    this.young = 0;
    this.owed = 0;
    this.court = null;
    this.nest = null;
    this.courting = null;
    this.bite = { t: -1, ate: 0 };
    // (Of the shallows' hunter, one only: the first of its kind, the rest let go.)
    const hk = m.kinds.findIndex((x) => x.ref === SHALLOWS_HUNTER);
    this.hunter = { id: -1, grip: 0, fed: 6, chase: 0 };
    if (hk >= 0) {
      const of = m.beasts.filter((x) => x.kind === hk);
      for (const x of of.slice(1)) m.beasts.splice(m.beasts.indexOf(x), 1);
      if (of[0]) this.hunter.id = of[0].id;
    }
    const held = meadowHeld(m)!;
    if (firstShore && m.pond && !sea) {
      held.b.x = m.pond.x - m.pond.r - 3;
      held.b.z = m.pond.z;
      held.b.heading = 0.55;
    }
    if (sea) {
      for (const q of m.beasts) q.doing = "swimming";
      const other = m.beasts.find((q) => q.kind !== held.b.kind && q.id !== this.hunter.id);
      if (other) {
        // A nearby shoal on entry gives the player a social encounter at the scale of this body.
        const a = held.b.heading + 0.51,
          d = Math.min(8, Math.max(2, held.k.length * 2.2));
        other.x = held.b.x + Math.sin(a) * d;
        other.z = held.b.z + Math.cos(a) * d;
        other.heading = held.b.heading;
        other.think = 5;
      }
    }
    // (The eye stands off by the body's own drawn size, however small: a worm of grams is seen as a worm is, close to it,
    // and the lens's near and far planes are set to that scale each frame: frame().)
    this.eye.height = Math.max(0.004, this.scene.sizeOf(LINE_REF) ?? held.k.length * 0.6);
    this.eye.pitch = BEAST_EYE.pitch + 0.075;
    this.eye.distance = BEAST_EYE.distance;
    this.eye.behind(held.b.heading, true);
    this.lift = 0;
    return null;
  }

  /** A step of the time owed: the stick and the act set on the one held, the world stepped. */
  private chase: {
    id: number;
    until: number;
    social?: boolean;
    evade?: boolean;
    stalk?: boolean;
  } | null = null;
  // A short list of in-world interactions, projected through the active follow camera.
  encounters() {
    const m = this.meadow,
      held = m && meadowHeld(m);
    if (!m || !held || held.h.display) return [];
    const found: { id: number; x: number; y: number; label: string; kind: string; d: number }[] =
      [];
    for (const b of m.beasts) {
      if (b === held.b || b.doing === "coming" || held.h.pack.includes(b.id)) continue;
      const d = Math.hypot(b.x - held.b.x, b.z - held.b.z);
      if (d > 55 || d < Math.max(0.6, held.k.length * 0.65)) continue;
      const p = this.scene.onScreen(m, b.id);
      if (
        !p ||
        (Math.abs(p.x - innerWidth / 2) < 65 &&
          p.y > innerHeight * 0.44 &&
          p.y < innerHeight * 0.74) ||
        p.x < 38 ||
        p.x > innerWidth - 38 ||
        p.y < 40 ||
        p.y > innerHeight - 100
      )
        continue;
      const k = m.kinds[b.kind]!,
        kind = prey(held.k, k) ? "hunt" : huntsIt(k, held.k) ? "danger" : "social";
      const verb =
        kind === "danger"
          ? "Evade"
          : kind === "hunt"
            ? this.chase?.id === b.id && !this.chase.stalk
              ? "Stalk"
              : "Hunt"
            : b.kind === held.b.kind
              ? "Call"
              : "Impress";
      if (
        kind === "social" &&
        (b.kind === held.b.kind
          ? !meadowOffers(m).some((o) => o.act === "call")
          : b.age <= k.grown || (k.feed === "swim") !== (held.k.feed === "swim"))
      )
        continue;
      found.push({ id: b.id, ...p, label: verb + " · " + Math.round(d) + "m", kind, d });
    }
    return found.sort(
      (a, b) =>
        Number(b.label.startsWith("Impress")) - Number(a.label.startsWith("Impress")) || a.d - b.d,
    );
  }
  tap(x: number, y: number, chosen?: number) {
    const m = this.meadow,
      h = m && meadowHeld(m);
    if (!m || !h) return;
    const id = chosen ?? this.scene.pick(m, x, y, 30),
      q = m.beasts.find((o) => o.id === id);
    if (!q || q === h.b || h.h.display) return;
    const previous = this.chase;
    this.chase = null;
    const k = m.kinds[q.kind]!,
      d = Math.round(Math.hypot(q.x - h.b.x, q.z - h.b.z)),
      offers = meadowOffers(m);
    if (prey(h.k, k) && q.doing !== "coming" && offers.some((o) => o.act === "spring")) {
      const stalk = previous?.id === q.id && !previous.stalk;
      this.chase = { id: q.id, until: m.t + (stalk ? 18 : 10), stalk };
      return (
        (stalk ? "Stalking " : "Intercepting ") +
        k.name +
        " · tap to " +
        (stalk ? "rush" : "stalk") +
        " · steer to cancel"
      );
    }
    if (
      !huntsIt(k, h.k) &&
      !prey(h.k, k) &&
      !h.h.pack.includes(q.id) &&
      q.doing !== "coming" &&
      (q.kind !== h.b.kind || offers.some((o) => o.act === "call"))
    ) {
      if (
        q.kind !== h.b.kind &&
        (q.age <= k.grown || (k.feed === "swim") !== (h.k.feed === "swim"))
      )
        return k.name + " · cannot join this pack";
      this.chase = { id: q.id, until: m.t + 15, social: true };
      return (
        "Approaching " +
        k.name +
        (q.kind === h.b.kind ? " to call" : " to impress") +
        " · steer to cancel"
      );
    }
    if (huntsIt(k, h.k)) {
      this.chase = { id: q.id, until: m.t + 3, evade: true };
      return "Breaking away from " + k.name + " · steer to take over";
    }
    const act = q.kind === h.b.kind ? "call" : null;
    const index = offers.findIndex((o) => o.act === act && o.can);
    if (index >= 0) {
      this.pressed = index;
      return offers[index]!.label + " · " + k.name;
    }
    return k.name + " · " + q.doing + " · " + d + " m";
  }
  frame(dt: number, paused: boolean): void {
    const m = this.meadow;
    if (!m) return;
    if (!paused) {
      this.owed += Math.min(0.1, dt);
      let n = 0;
      const t0 = performance.now();
      while (this.owed >= MEADOW_STEP && n < 6) {
        const h = m.hand;
        if (h) {
          if (h.display && this.pressed !== null) h.display.response = this.pressed;
          else if (this.pressed !== null) {
            this.chase = null;
            const o = meadowOffers(m)[this.pressed];
            h.act = o?.act ?? null;
            // (Eat pressed by a plant-eater at a kill or under a bush: that side meal, not the grass.)
            const side = o?.act === "eat" ? this.sideFood() : null;
            if (side) {
              h.act = null;
              h.eat = 0;
              this.side = { kind: side.kind, t: SIDE_S };
              h.told = {
                words:
                  side.kind === "kill"
                    ? "It eats at the kill: a plant-eater's gut takes little of it, but its young may take to it"
                    : "It reaches up for the bush's low leaves: its young may take to them",
                t: m.t,
                good: true,
              };
            }
            // (Court: a mate called to it, not a young one at once.)
            if (o?.act === "court" && o.can) {
              h.act = null;
              this.callMate();
            }
          }
          this.pressed = null;
          const yaw = this.eye.looking,
            // (The stick's frame: ahead is where the eye looks, as the meadow's held beast is steered: app/meadow-held.ts.)
            ahead = -this.stick.y,
            right = this.stick.x;
          h.mx = ahead * Math.sin(yaw) - right * Math.cos(yaw);
          h.mz = ahead * Math.cos(yaw) + right * Math.sin(yaw);
          // (It runs only when told to (the thumb far past the rim, or Shift): walking is how it gets about.)
          h.run = !!this.stick.run;
          if (this.chase) {
            const target = this.chase,
              held = meadowHeld(m),
              q = m.beasts.find((o) => o.id === target.id);
            if (
              !held ||
              !q ||
              m.t >= target.until ||
              Math.hypot(h.mx, h.mz) > 0.05 ||
              q.doing === "coming"
            )
              this.chase = null;
            else {
              const dx = q.x - held.b.x,
                dz = q.z - held.b.z,
                d = Math.hypot(dx, dz);
              if (target.evade) {
                if (target.until - m.t > 3 - MEADOW_STEP * 1.5) h.act = "bolt";
                const side = q.id % 2 ? 0.45 : -0.45;
                h.mx = (-dx + dz * side) / Math.max(0.01, d);
                h.mz = (-dz - dx * side) / Math.max(0.01, d);
                h.run = true;
              } else if (
                d < (target.social ? 10 : 3.8 + (held.k.length + m.kinds[q.kind]!.length) * 0.5)
              ) {
                h.focus = q.id;
                h.act = target.social ? "call" : "spring";
                this.chase = null;
              } else {
                const lead = target.social
                    ? 0
                    : Math.min(1.5, d / Math.max(1, held.k.run)) * q.speed,
                  x = dx + Math.sin(q.heading) * lead,
                  z = dz + Math.cos(q.heading) * lead,
                  norm = Math.max(0.01, Math.hypot(x, z));
                h.mx = x / norm;
                h.mz = z / norm;
                h.run = !target.social && (!target.stalk || d < 8 || q.doing === "fleeing");
                if (!target.social) h.quarry = q.id;
              }
            }
          }
        }
        const had = h?.young ?? 0;
        if (h) this.sideStep(h, MEADOW_STEP);
        this.kinStep(MEADOW_STEP);
        stepMeadow(m);
        if (h?.quarry !== undefined) delete h.quarry;
        if (h?.focus !== undefined) delete h.focus;
        this.hunt(MEADOW_STEP);
        this.woo(MEADOW_STEP, had);
        this.homeStep(MEADOW_STEP);
        this.owed -= MEADOW_STEP;
        n++;
      }
      if (n) {
        this.stepMs += performance.now() - t0;
        this.steps += n;
      }
      if (n === 6) this.owed = 0;
    }
    const held = meadowHeld(m);
    if (held) {
      const up = held.k.flies && beastPose(m, held.b).gait > 0 ? FLIER_UP : 0;
      this.lift += (up - this.lift) * (1 - Math.exp(-Math.min(0.1, dt) / 0.3));
      // (Drawn near no closer than half again the body's own length; stood off farther than the zoom alone, to see a pack.)
      this.eye.distance =
        BEAST_EYE.distance *
        (this.stage.phone ? 1.48 : 1.05) *
        (this.zoom < 1 ? 0.5 + 0.5 * this.zoom : this.zoom ** 1.5);
      this.eye.update(held.b.x, held.b.z, null, dt, this.lift);
      // (The lens to the body's scale, in the meadow's units (0.1 a metre): its near plane a twentieth of the way to the
      // body, never past the stage's own 0.1; its far plane where the meadow and its sky end, so depth keeps its grain.)
      const lens = this.stage.camera.camera;
      if (lens) {
        const off = this.eye.distance * this.eye.height * 0.1;
        lens.nearClip = Math.min(0.1, Math.max(0.0003, off * 0.05));
        lens.farClip = Math.min(400, Math.max(60, lens.nearClip * 4e4));
      }
    }
    this.scene.update(m, this.bodies);
    // (The eye stands off by the body as it is drawn, read once it is: at the hand's taking nothing is drawn yet, and the
    // meadow draws its least beasts larger than life.)
    const drawn = this.scene.sizeOf(LINE_REF);
    if (drawn && Math.abs(drawn - this.eye.height) > 1e-6) this.eye.height = Math.max(0.004, drawn);
    // (Under water: the water's face well over the eye, the haze closing in some lengths of the eye's reach off.)
    const reach = this.eye.distance * this.eye.height;
    this.sea.update(
      this.shallows && !!held,
      Math.max(this.eye.stood.y * 1.8, this.eye.height * 6, 1.5),
      MEADOW_W * 2,
      reach * 0.28,
      reach * 3.4,
      held
        ? { x: held.b.x, z: held.b.z, t: m.t, unit: Math.max(0.14, this.eye.height) }
        : undefined,
    );
    const c = this.court,
      mate = c && held ? m.beasts.find((x) => x.id === c.mate) : null;
    if (held && held.h.ate > this.bite.ate) this.bite = { t: m.t, ate: held.h.ate };
    const since = m.t - this.bite.t,
      size = Math.max(held?.k.length ?? 0, this.eye.height);
    this.nestDraw.update({
      bite:
        held && this.bite.t >= 0 && since < 1
          ? {
              x: held.b.x + Math.sin(held.b.heading) * size * 0.5,
              z: held.b.z + Math.cos(held.b.heading) * size * 0.5,
              y: size * 0.45,
              t: since,
              size,
              heading: held.b.heading,
            }
          : null,
      court:
        c && mate && held && this.courting === "courting"
          ? {
              x: (mate.x + held.b.x) / 2,
              z: (mate.z + held.b.z) / 2,
              t: c.t,
              // (As large as the beast is drawn: the meadow draws its least beasts larger than life.)
              size: Math.max(held.k.length, this.eye.height),
            }
          : null,
      nest: this.nest,
    });
    // (What it can eat, marked where it lies; what drifts in the water drawn about it where it eats that.)
    this.foodT += Math.min(0.1, dt);
    if (held) {
      const spots = this.foodSpots();
      this.foodDraw.update({
        spots,
        size,
        t: this.foodT,
        drift:
          held.k.feed === "swim" && m.pond
            ? { x: held.b.x, z: held.b.z, food: m.pond.food, up: Math.max(size * 3, 1.2) }
            : null,
      });
    } else this.foodDraw.update(null);
  }

  /**
   * Where its food lies about it (m), nearest first (asked 2026-11-29: "idk what to eat"): by its mouth, the grass green
   * enough to be worth the walk (a seed-eater's and a great beast's too), the leafy bushes (a browser's and a great
   * beast's), the kills (a hunter's and a carrion-eater's), and what a hunter could spring on. None for a swimmer: its
   * food is the water's, all about it.
   */
  foodSpots(): { x: number; z: number; prey: boolean; d: number; aim?: boolean }[] {
    const m = this.meadow;
    if (!m) return [];
    const held = meadowHeld(m),
      aim = held?.h.aim ?? null,
      own = heldFood(m).map((s) =>
        aim !== null && !s.prey && meadowCellAt(s.x, s.z) === aim ? { ...s, aim: true } : s,
      );
    if (!held || !SIDE_FEEDS.includes(held.k.feed)) return own;
    // (A plant-eater's other meals, marked too: the kills about it, and the bushes nearest if it is no browser.)
    const at = (x: number, z: number) => Math.hypot(x - held.b.x, z - held.b.z),
      kills = m.carcasses
        .filter((c) => c.meat > 0.02 && at(c.x, c.z) < SIDE_SEEN)
        .map((c) => ({ x: c.x, z: c.z, prey: false, d: at(c.x, c.z) })),
      bushes =
        held.k.feed === "browse" || held.k.feed === "great"
          ? []
          : m.shrubs
              .filter((s) => s.leaf > 0.15 && at(s.x, s.z) < SIDE_SEEN)
              .map((s) => ({ x: s.x, z: s.z, prey: false, d: at(s.x, s.z) }))
              .sort((a, b) => a.d - b.d)
              .slice(0, 2);
    return [...own, ...kills, ...bushes].sort((a, b) => a.d - b.d);
  }

  /**
   * What the body did with its life under the hand, for its young (host/line.ts LineDeeds): how fed on the whole, and the
   * seconds it ate at kills and reached up into bushes beside its own food.
   */
  deeds = { fed: 0, flesh: 0, reach: 0, n: 0 };
  /** The nearest kill and bush its side meals are at, from it (m; null: none marked), for the play tools. */
  sideSpots(): {
    kill: { dx: number; dz: number; d: number } | null;
    bush: { dx: number; dz: number; d: number } | null;
  } {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    const none = { kill: null, bush: null };
    if (!m || !held || !SIDE_FEEDS.includes(held.k.feed)) return none;
    const rel = (x: number, z: number) => ({
        dx: x - held.b.x,
        dz: z - held.b.z,
        d: Math.hypot(x - held.b.x, z - held.b.z),
      }),
      near = <T extends { x: number; z: number }>(xs: T[]) =>
        xs.map((o) => rel(o.x, o.z)).sort((a, b) => a.d - b.d)[0] ?? null;
    return {
      kill: near(m.carcasses.filter((c) => c.meat > 0.02)),
      bush:
        held.k.feed === "browse" || held.k.feed === "great"
          ? null
          : near(m.shrubs.filter((s) => s.leaf > 0.15)),
    };
  }

  /** The side meal it stands at, if any (a kill or a bush within its reach), for the play tools. */
  sideAt(): "kill" | "leaf" | null {
    return this.sideFood()?.kind ?? null;
  }

  /** Its deeds as its young are drawn from them (host/line.ts LineDeeds). */
  lineDeeds(): { fed: number; flesh: number; reach: number } {
    const d = this.deeds;
    return { fed: d.n ? d.fed / d.n : 0, flesh: d.flesh, reach: d.reach };
  }
  /** A side meal under way: at a kill or up in a bush, its seconds left. */
  private side: { kind: "kill" | "leaf"; t: number } | null = null;

  /**
   * The side meal a plant-eater held may take where it stands, if any: a kill within its reach first, else a bush's low
   * leaves (a browser's own). A plant gut gets the half of what a hunter's does of meat (SIDE_RATE), and a grazer's
   * reach takes leaves as its grass.
   */
  private sideFood(): { kind: "kill" | "leaf"; c?: Carcass; s?: Shrub } | null {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!m || !held || !SIDE_FEEDS.includes(held.k.feed)) return null;
    const { b, k } = held;
    const c = m.carcasses.find(
      (c) =>
        c.meat > 0.02 && Math.hypot(c.x - b.x, c.z - b.z) - c.size * 0.6 - k.length * 0.5 < 1.5,
    );
    if (c) return { kind: "kill", c };
    if (k.feed === "browse" || k.feed === "great") return null;
    const s = m.shrubs.find(
      (s) => s.leaf > 0.1 && Math.hypot(s.x - b.x, s.z - b.z) - s.r - k.length * 0.5 < 1.5,
    );
    return s ? { kind: "leaf", s } : null;
  }

  /**
   * Its kind kept to the land about it: where none grown of its kind is left in the meadow but the one held (a line of
   * few, the rest dead of age), one walks in from beyond the edge nearest it every KIN_EVERY seconds; the meadow is a
   * window on a wider land its kind lives on in. (The sea's shallows are its whole water: none come there.)
   */
  private kinAt = 0;
  private kinStep(dt: number): void {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!m || !held || this.shallows || held.k.gone) return;
    if ((this.kinAt += dt) < KIN_EVERY) return;
    this.kinAt = 0;
    const kin = m.beasts.some(
      (o) =>
        o !== held.b && o.kind === held.b.kind && (o.doing === "coming" || o.age > held.k.grown),
    );
    if (!kin) kinWalkIn(m, held.b.kind, held.b.x, held.b.z);
  }

  /** A step of the side meal under way (stopped as it moves), and of its deeds: how fed, how long at kills and bushes. */
  private sideStep(h: { mx: number; mz: number; ate: number }, dt: number): void {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!m || !held) return;
    this.deeds.fed += held.b.energy;
    this.deeds.n++;
    const sd = this.side;
    if (!sd) return;
    const food = this.sideFood();
    if (Math.hypot(h.mx, h.mz) > 0.05 || !food || food.kind !== sd.kind || (sd.t -= dt) <= 0) {
      this.side = null;
      return;
    }
    const b = held.b;
    if (food.c) {
      b.energy = Math.min(1, b.energy + SIDE_MEAT * dt);
      food.c.meat = Math.max(0, food.c.meat - 0.03 * dt);
      this.deeds.flesh += dt;
      b.doing = "eating";
    } else if (food.s) {
      b.energy = Math.min(1, b.energy + SIDE_LEAF * food.s.leaf * dt);
      food.s.leaf = Math.max(0, food.s.leaf - 0.02 * (held.k.length / 4) * dt);
      this.deeds.reach += dt;
      b.doing = "browsing";
    }
    h.ate += dt;
  }

  /**
   * What it eats and how, in words (its mouth's): the thing, the key that eats it, and whether it is at hand now.
   */
  diet(): { what: string; how: string; key: string } | null {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!m || !held) return null;
    const feed = held.k.feed,
      eat = meadowOffers(m).find((o) => o.act === "eat");
    const what =
      feed === "swim"
        ? "plankton, the specks drifting in the water about you"
        : feed === "graze"
          ? "grass"
          : feed === "peck"
            ? "seeds, in the grass"
            : feed === "browse"
              ? "leaves, off the bushes"
              : feed === "great"
                ? "grass and leaves"
                : feed === "scavenge"
                  ? "carrion, the dead"
                  : "meat: what you catch, and the dead";
    const how =
      feed === "swim"
        ? "you take it in as you swim; stop and press it to take in the more"
        : feed === "hunt" || feed === "small"
          ? "stalk close to what the warm lights mark and press 🐾 Spring; then eat at the kill"
          : "walk onto what the lights mark, stop, and press it";
    return { what, how, key: eat ? `${eat.icon} ${eat.label}` : "" };
  }

  /**
   * The nearest of its food from the eye (asked 2026-11-29): where it is on the screen (CSS px; null: behind the eye),
   * whether that is within the screen, how far (m), and what it is.
   */
  foodPointer(
    w: number,
    h: number,
    /** The screen's band the HUD leaves clear, top to foot (px): a light under a panel is not seen. */
    clear: { top: number; foot: number } = { top: 0, foot: h },
  ): {
    d: number;
    prey: boolean;
    sx: number;
    sy: number;
    on: boolean;
  } | null {
    // (The patch it is going to, while it has one, else the nearest: the light pointed to is the one marked larger.)
    const spots = this.foodSpots(),
      spot = spots.find((s) => s.aim && s.d > 1.5) ?? spots.find((s) => s.d > 1.5);
    return spot ? this.pointAt(spot, w, h, clear) : null;
  }

  /**
   * The nearest grown one of its kind (a mate to court), as the food is pointed to: where none is near enough to hear its
   * call, the player is shown where its kind is (a hunter's kind is few and far between).
   */
  kinPointer(
    w: number,
    h: number,
    clear: { top: number; foot: number } = { top: 0, foot: h },
  ): { d: number; prey: boolean; sx: number; sy: number; on: boolean } | null {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!m || !held) return null;
    let best: Beast | null = null,
      bd = Infinity;
    for (const o of m.beasts) {
      if (o === held.b || o.kind !== held.b.kind || o.doing === "coming" || o.age <= held.k.grown)
        continue;
      const d = Math.hypot(o.x - held.b.x, o.z - held.b.z);
      if (d < bd) [best, bd] = [o, d];
    }
    return best ? this.pointAt({ x: best.x, z: best.z, d: bd, prey: false }, w, h, clear) : null;
  }

  /** A spot of the meadow on the screen: where (CSS px), whether in the band the HUD leaves clear, how far. */
  private pointAt(
    spot: { x: number; z: number; d: number; prey: boolean },
    w: number,
    h: number,
    clear: { top: number; foot: number },
  ): { d: number; prey: boolean; sx: number; sy: number; on: boolean } {
    const at = this.scene.root
        .getWorldTransform()
        .transformPoint(new pc.Vec3(spot.x * 0.1, 0.02, spot.z * 0.1)),
      cam = this.stage.camera,
      out = new pc.Vec3();
    cam.camera!.worldToScreen(at, out);
    const ahead = new pc.Vec3().sub2(at, cam.getPosition()).dot(cam.forward) > 0;
    // (Behind the eye: pointed to by where it lies about the eye, mirrored, as a screen's edge does.)
    const sx = ahead ? out.x : w - out.x,
      sy = ahead ? out.y : h + Math.abs(h - out.y);
    return {
      d: spot.d,
      prey: spot.prey,
      sx,
      sy,
      on: ahead && out.x > 0 && out.x < w && out.y > clear.top && out.y < clear.foot,
    };
  }

  /** Court pressed: the nearest grown one of its kind near is called to it. */
  private callMate(): void {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!m || !held || this.court || this.courting) return;
    let best: Beast | null = null,
      bd = MATE_NEAR;
    for (const o of m.beasts) {
      if (o === held.b || o.kind !== held.b.kind || o.doing === "coming" || o.age <= held.k.grown)
        continue;
      const d = Math.hypot(o.x - held.b.x, o.z - held.b.z);
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    if (!best) return;
    this.court = { mate: best.id, t: 0, from: bd, fed: held.b.energy, owed: 0 };
    this.courting = "coming";
    held.h.told = {
      words: "It courts: one of its kind comes to it. Keep still",
      t: m.t,
      good: true,
    };
  }

  /**
   * Its home (2026-12-02, asked: "a place the body and its pack return to, rest and raise young at, that predators can
   * threaten"): the nest it made, kept while it lives (the meadow's hand.home). Back there and still HOME_REST seconds, it
   * rests (the meadow halves its spend there, and its young there are many eyes to a hunter): counted, told. A hunter near
   * its home while it is away and its young are there is told, once a while.
   */
  private homeStep(dt: number): void {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!m || !held) return;
    const n = this.nest,
      h = held.h;
    if (n && (!h.home || h.home.x !== n.x || h.home.z !== n.z)) h.home = { x: n.x, z: n.z };
    const home = h.home;
    if (!home) return;
    const d = Math.hypot(held.b.x - home.x, held.b.z - home.z),
      still = Math.hypot(h.mx, h.mz) < 0.05;
    if (d < HOME_NEAR && still) {
      const was = h.homeT;
      h.homeT += dt;
      if (was < HOME_REST && h.homeT >= HOME_REST) {
        h.homeRests++;
        h.told = {
          words: `It rests at home${h.pack.length ? ", its pack about it" : ""}: it spends half as much there, and its young there are safer`,
          t: m.t,
          good: true,
        };
      }
    } else if (d > HOME_NEAR * 2) h.homeT = 0;
    this.homeWarn = Math.max(0, this.homeWarn - dt);
    if (d > HOME_NEAR * 2 && this.homeWarn <= 0) {
      const young = m.beasts.some(
        (o) =>
          o !== held.b &&
          o.kind === held.b.kind &&
          o.age < held.k.grown &&
          Math.hypot(o.x - home.x, o.z - home.z) < HOME_NEAR * 3,
      );
      const hunter = young
        ? m.beasts.find(
            (o) =>
              o.doing !== "coming" &&
              huntsIt(m.kinds[o.kind]!, held.k) &&
              Math.hypot(o.x - home.x, o.z - home.z) < HOME_THREAT,
          )
        : undefined;
      if (hunter) {
        h.told = {
          words: `⚠️ ${aName(m.kinds[hunter.kind]!.name)} nears your home and the young there: go back to them`,
          t: m.t,
          good: false,
        };
        this.homeWarn = 20;
      }
    }
  }

  /**
   * The play tools' setting (never the hand's): a hunter of it brought near its home, one of its young there and it away,
   * so that what a threatened home tells is seen. "set", else why not (no home, no hunter of it, none of its kind).
   */
  threatenHome(): string {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null,
      home = held?.h.home;
    if (!m || !held || !home) return "no home";
    const hunter = m.beasts.find((o) => o.doing !== "coming" && huntsIt(m.kinds[o.kind]!, held.k)),
      // (A young one of its kind; where none is yet, one of its kind made young, as the setting's own.)
      kin = m.beasts.filter((o) => o !== held.b && o.kind === held.b.kind && o.doing !== "coming"),
      young = kin.find((o) => o.age < held.k.grown) ?? kin[0];
    if (!hunter) return "no hunter of it in its meadow";
    if (!young) return "none of its kind";
    young.age = Math.min(young.age, held.k.grown * 0.3);
    young.x = home.x + 1;
    young.z = home.z;
    hunter.x = home.x + 8;
    hunter.z = home.z + 2;
    if (Math.hypot(held.b.x - home.x, held.b.z - home.z) < 12) {
      held.b.x = home.x - 14;
      held.b.z = home.z;
    }
    this.homeWarn = 0;
    return "set";
  }

  /**
   * The play tools' setting (never the hand's): a hunter of it in its meadow brought near it, a few strides off, so that
   * its mark is seen where none came by in the play's own time (on land the more). "set", else why not.
   */
  huntNear(): string {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!m || !held) return "no body";
    let hunter = m.beasts.find((o) => o.doing !== "coming" && huntsIt(m.kinds[o.kind]!, held.k)),
      told = "set";
    // (None hunts it there yet (a first land, before anything on it hunts): another kind's beast is drawn as one, a
    // stand-in for the look only, so a hunter's mark is seen on the ground; it hunts nothing.)
    if (!hunter) {
      hunter = m.beasts.find((o) => o.doing !== "coming" && o.kind !== held.b.kind);
      if (!hunter) return "no hunter of it in its meadow, and no other kind to stand in";
      const stand = m.kinds[hunter.kind]!;
      this.scene.huntsHeld = (k, line) => k === stand || huntsIt(k, line);
      told = "stand-in";
    }
    hunter.x = held.b.x + 9;
    hunter.z = held.b.z + 3;
    return told;
  }

  /** Its home, from it (m), for the strip and the play tools (null: none). */
  homeFrom(): { dx: number; dz: number; d: number; rests: number } | null {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null,
      home = held?.h.home;
    if (!held || !home) return null;
    const dx = home.x - held.b.x,
      dz = home.z - held.b.z;
    return { dx, dz, d: Math.hypot(dx, dz), rests: held.h.homeRests };
  }

  /** The courting's step: the mate comes, they court, the nest is made, the young one comes out of it. */
  private woo(dt: number, had: number): void {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!m || !held) return;
    const c = this.court,
      n = this.nest;
    // Courtship ends at birth, but the hatch timer must keep running until the picker opens.
    if (n) n.t += dt;
    if (n && this.courting === "nest") {
      // (The young is had as the nest is made, while the pair are as fed as they came together: the meadow's own birth,
      // the young set at the nest; it is shown for the choosing LAY seconds after: hadYoung.)
      if (c && held.h.young > had) {
        const young = m.beasts[m.beasts.length - 1];
        if (young && young.kind === held.b.kind) {
          // (Just out of the nest, past its rim and its eggs.)
          young.x = n.x + 1.1 * n.size;
          young.z = n.z;
        }
        n.eggs = Math.max(0, n.eggs - 1);
        held.b.energy -= c.owed;
        this.court = null;
        this.courting = null;
      } else if (c && n.t > MEADOW_STEP * 1.5) {
        // (The meadow would not have the young born (its why told): the eggs come to nothing.)
        const why = held.h.told?.words ?? "";
        n.eggs = 0;
        held.b.energy -= c.owed;
        this.court = null;
        this.courting = null;
        held.h.told = {
          words: `The eggs came to nothing${why ? `: ${why}` : ""}`,
          t: m.t,
          good: false,
        };
      }
      // (The nest stays: it is its home, till another is made.)
      return;
    }
    if (!c) return;
    const mate = m.beasts.find((x) => x.id === c.mate);
    if (!mate) {
      this.court = null;
      this.courting = null;
      return;
    }
    const dx = held.b.x - mate.x,
      dz = held.b.z - mate.z,
      d = Math.hypot(dx, dz) || 1,
      near = held.k.length * 1.3;
    mate.heading = Math.atan2(dx, dz);
    if (d > near) {
      // (It comes to the call at a run, and within COME seconds however far: the meadow's own courting asks no time at
      // all, and a beast of grams at its own pace took minutes to cross the meadow's reach, starving the pair.)
      const step = Math.min(d - near, Math.max(held.k.walk * 2, c.from / COME) * dt);
      mate.x += (dx / d) * step;
      mate.z += (dz / d) * step;
      mate.doing = "walking";
      c.t = 0;
      this.courting = "coming";
      // (Gone too far off from it: the mate gives up.)
      if (d > MATE_NEAR * 2) {
        this.court = null;
        this.courting = null;
      }
      return;
    }
    // (Close: they court side by side, the mate kept there.)
    mate.x = held.b.x - (dx / d) * near;
    mate.z = held.b.z - (dz / d) * near;
    mate.doing = "resting";
    this.courting = "courting";
    c.t += dt;
    if (c.t < DANCE) return;
    // (Beside the pair, not under them: to the side of the line between them that no beast stands on.)
    const size = Math.max(held.k.length, this.eye.height),
      mx = held.b.x - dx / 2,
      mz = held.b.z - dz / 2,
      side = (k: number) => ({
        x: mx + (-dz / d) * size * 1.4 * k,
        z: mz + (dx / d) * size * 1.4 * k,
      }),
      clear = (p: { x: number; z: number }) =>
        Math.min(...m.beasts.map((o) => Math.hypot(o.x - p.x, o.z - p.z))),
      at = clear(side(1)) >= clear(side(-1)) ? side(1) : side(-1);
    this.nest = {
      ...this.nestPlace(at.x, at.z, size, held.k.feed === "swim"),
      t: 0,
      laid: true,
    };
    this.courting = "nest";
    held.h.told = { words: "They make a nest", t: m.t, good: true };
    // (Whether it can have young is judged as it was when Court was pressed, as the meadow's own courting judges it at
    // once; what the courting cost it is paid as soon as the young is had or not: owed.)
    c.owed = Math.max(0, c.fed - held.b.energy);
    held.b.energy += c.owed;
    held.h.act = "court";
  }

  /** Where the nest goes, about (`x`, `z`): on land clear of the water and the shrubs; for a swimmer, in the water. */
  private nestPlace(
    x: number,
    z: number,
    size: number,
    wet: boolean,
  ): { x: number; z: number; size: number; eggs: number; wet: boolean; bed: boolean } {
    const m = this.meadow!,
      p = m.pond;
    if (p) {
      const dx = x - p.x,
        dz = z - p.z,
        d = Math.hypot(dx, dz) || 1;
      if (wet && d > p.r - size) {
        x = p.x + (dx / d) * Math.max(0, p.r - size * 1.2);
        z = p.z + (dz / d) * Math.max(0, p.r - size * 1.2);
      } else if (!wet && d < p.r + size) {
        x = p.x + (dx / d) * (p.r + size * 1.2);
        z = p.z + (dz / d) * (p.r + size * 1.2);
      }
    }
    if (!wet)
      for (const s of m.shrubs) {
        const dx = x - s.x,
          dz = z - s.z,
          d = Math.hypot(dx, dz) || 1,
          clear = s.r + size * 0.7;
        if (d < clear) {
          x = s.x + (dx / d) * clear;
          z = s.z + (dz / d) * clear;
        }
      }
    return { x, z, size, eggs: 3, wet, bed: this.shallows };
  }

  /**
   * What about it hunts the line's beast (the names of the kinds whose hunters take its kind, by the meadow's own rule,
   * and the shallows' hunter where there is one), and how many kinds about are larger than it.
   */
  hunted(): { by: string[]; larger: number } {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!m || !held) return { by: [], larger: 0 };
    const by = m.kinds
      .filter((k) => k !== held.k && !k.gone && huntsIt(k, held.k))
      .filter((k) => m.beasts.some((b) => m.kinds[b.kind] === k))
      .map((k) => k.name);
    return {
      by: [...new Set(by)],
      larger: m.kinds.filter(
        (k) => k !== held.k && k.size > held.k.size && m.beasts.some((b) => m.kinds[b.kind] === k),
      ).length,
    };
  }

  /** The beast held made grown and fed, a mate set beside it, and Court pressed (a look tool's shortcut). */
  courtNow(): boolean {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!m || !held) return false;
    held.b.energy = 1;
    held.b.age = Math.max(held.b.age, held.k.grown + 1);
    const mate = m.beasts.find(
      (x) => x !== held.b && x.kind === held.b.kind && x.doing !== "coming",
    );
    if (mate) {
      mate.age = Math.max(mate.age, held.k.grown + 1);
      mate.x = held.b.x + Math.sin(held.b.heading) * held.k.length * 4;
      mate.z = held.b.z + Math.cos(held.b.heading) * held.k.length * 4;
    }
    const i = meadowOffers(m).findIndex((o) => o.act === "court");
    if (i < 0) return false;
    this.pressed = i;
    return true;
  }

  /** Under water: the water's face and the eye's height over the floor (m), and whether the pool's face is put by. */
  get under(): { over: number; eye: number; pool: boolean } | null {
    const pool = this.scene.root.findByName("pool") as { enabled?: boolean } | null;
    return this.sea.over === null
      ? null
      : { over: this.sea.over, eye: this.eye.stood.y, pool: !!pool?.enabled };
  }

  /** The nest and the courting, for the look tools. */
  get nestNow(): { courting: string | null; nest: Nest | null } {
    return { courting: this.courting, nest: this.nest };
  }

  /** Whether something hunts the line's beast now: the shallows' hunter on it, or one of the meadow's after it. */
  chased(): boolean {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!m || !held) return false;
    if (this.danger !== null) return true;
    return m.beasts.some(
      (b) => b.target === held.b.id && (b.doing === "chasing" || b.doing === "stalking"),
    );
  }

  /**
   * A generation's happening in its age (view/line-goals.ts bodyHap): a good season (its grass or its water's food
   * thicker), a lean one (thinner), or a hunter come near, one that would take its kind (true: one came).
   */
  happen(id: string): boolean {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!m || !held) return false;
    if (id === "plenty" || id === "lean") {
      const k = id === "plenty" ? 1.6 : 0.45;
      for (let i = 0; i < m.grass.length; i++)
        if (m.grass[i]! > 0) m.grass[i] = Math.min(1, m.grass[i]! * k);
      if (m.pond) m.pond.food = Math.max(0.2, Math.min(2, m.pond.food * k));
      return true;
    }
    if (id !== "hunter") return false;
    // (The shallows' hunter hungry again and come near; on land, the nearest beast that hunts its kind, come within sight.)
    const o = this.hunter.id >= 0 ? m.beasts.find((x) => x.id === this.hunter.id) : undefined,
      hunter =
        o ??
        m.beasts
          .filter((b) => b !== held.b && m.kinds[b.kind] && prey(m.kinds[b.kind]!, held.k))
          .sort(
            (a, b) =>
              Math.hypot(a.x - held.b.x, a.z - held.b.z) -
              Math.hypot(b.x - held.b.x, b.z - held.b.z),
          )[0];
    if (!hunter) return false;
    if (o) this.hunter = { ...this.hunter, fed: 0, chase: 0 };
    const a = held.b.heading + Math.PI * 0.75,
      r = o ? SENSE * 0.8 : 16;
    hunter.x = Math.max(-MEADOW_W / 2 + 3, Math.min(MEADOW_W / 2 - 3, held.b.x + Math.sin(a) * r));
    hunter.z = Math.max(-MEADOW_H / 2 + 3, Math.min(MEADOW_H / 2 - 3, held.b.z + Math.cos(a) * r));
    hunter.energy = Math.min(hunter.energy, 0.3);
    hunter.full = 0;
    return true;
  }

  /** A dare met: the beast fed a share of what it needs (0 … 1), nearer to young. */
  boost(x: number): void {
    const held = this.meadow ? meadowHeld(this.meadow) : null;
    if (held) held.b.energy = Math.min(1, held.b.energy + x);
  }

  /** The shallows' hunter's step: to the line's beast where it senses it, gripping it, taking it. */
  private hunt(dt: number): void {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null,
      o = m?.beasts.find((x) => x.id === this.hunter.id);
    this.danger = null;
    if (!m || !held || !o) return;
    const dx = held.b.x - o.x,
      dz = held.b.z - o.z,
      d = Math.hypot(dx, dz) || 1,
      reach = 0.6 * (o.kind >= 0 ? (m.kinds[o.kind]?.length ?? 1) : 1) + 0.5 * held.k.length;
    if (this.hunter.fed > 0) {
      this.hunter.fed -= dt;
      return;
    }
    if (d > SENSE) {
      this.hunter.grip = Math.max(0, this.hunter.grip - dt);
      this.hunter.chase = 0;
      return;
    }
    // (A chase spends the hunter as it spends its prey: one that has not closed in so long gives it up and rests, as the
    // meadow's own hunters do (asked 2026-11-29: the line's body harried to starving, bolting from one that never tired).)
    this.hunter.chase += dt;
    if (this.hunter.chase > GIVE_UP && this.hunter.grip <= 0) {
      this.hunter = { ...this.hunter, chase: 0, fed: REST };
      o.doing = "swimming";
      return;
    }
    this.danger = d;
    // (Faster than the beast swims, slower than it bolts.)
    const v = held.k.walk * 1.6,
      step = Math.min(Math.max(0, d - reach * 0.8), v * dt);
    o.heading = Math.atan2(dx, dz);
    o.x += (dx / d) * step;
    o.z += (dz / d) * step;
    o.doing = "chasing";
    if (d <= reach) {
      this.hunter.grip += dt;
      if (this.hunter.grip >= GRIP) {
        held.h.ended = "taken";
        held.h.by = HUNTER_NAME;
        m.beasts.splice(m.beasts.indexOf(held.b), 1);
        this.hunter = { ...this.hunter, grip: 0, fed: 20, chase: 0 };
      }
    } else this.hunter.grip = Math.max(0, this.hunter.grip - dt * 0.5);
  }

  /** How much of the line's beast is left to the shallows' hunter's grip (1: free). */
  get whole(): number {
    return 1 - this.hunter.grip / GRIP;
  }

  /** The one held fed full (the god's hand moving the line on: one that has lived well to come so far). */
  fill(): void {
    const held = this.meadow ? meadowHeld(this.meadow) : null;
    if (held) held.b.energy = 1;
  }

  /** The hand gone on into another of the line's own kind about it (false: none is left there). */
  kin(): boolean {
    const m = this.meadow;
    if (!m) return false;
    const k = m.kinds.findIndex((x) => x.ref === LINE_REF),
      was = m.hand?.id,
      b = youngest(m, k, was ?? null);
    if (!b) return false;
    m.hand = null;
    const held = holdMeadow(m, b.id);
    if (!held) return false;
    held.displayRequired = true;
    this.young = 0;
    this.eye.behind(b.heading, true);
    return true;
  }

  /** The eye turned by a drag (px), or stood off. */
  look(dx: number, dy: number): void {
    this.eye.look(dx, dy);
  }

  /** Whether a young one has been born under the hand since it was last asked. */
  hadYoung(): boolean {
    const h = this.meadow?.hand;
    // (A young one of the nest is shown once it has come out of it.)
    if (
      !h ||
      h.young <= this.young ||
      (!h.ended && this.nest && this.nest.eggs < 3 && this.nest.t < LAY)
    )
      return false;
    this.young = h.young;
    this.borne++;
    return true;
  }

  /** The young borne under the hand in all, across the bodies held (for the play tools). */
  borne = 0;

  /** How its life under the hand ended ("": it lives), and by what. */
  get ended(): { how: string; by: string | null } | null {
    const h = this.meadow?.hand;
    return h?.ended ? { how: h.ended, by: h.by } : null;
  }

  display() {
    const d = this.meadow?.hand?.display;
    if (!d || !this.meadow) return null;
    const cue = ["Nod", "Step", "Bow"][d.cue];
    return {
      words:
        "Match " +
        cue +
        " · Trust " +
        d.score +
        "/3 · " +
        Math.ceil(d.until - this.meadow.t) +
        "s" +
        (d.misses ? " · Last chance" : ""),
      score: d.score,
    };
  }
  offers(): HudOffer[] {
    if (this.display())
      return [
        ["↕", "Nod"],
        ["🐾", "Step"],
        ["↘", "Bow"],
        ["↩", "Leave"],
      ].map(([icon, label]) => ({ icon: icon!, label: label!, can: true, words: label! }));
    const m = this.meadow;
    return m
      ? meadowOffers(m).map((o) => {
          // (At a kill or under a bush, a plant-eater's eat key eats that side meal, lit though no grass is under it.)
          const side = o.act === "eat" ? this.sideFood() : null;
          return side
            ? {
                icon: o.icon,
                label: o.label,
                can: true,
                words:
                  side.kind === "kill" ? "Eat at the kill" : "Reach up for the bush's low leaves",
              }
            : { icon: o.icon, label: o.label, can: o.can, words: o.words };
        })
      : [];
  }

  /** The strip's words, and how fed the one held is (0 … 1). */
  strip(): {
    words: string;
    fed: number;
    x: number;
    z: number;
    ate: number;
    young: number;
    killed: number;
    called: number;
    pack: number;
    friends: number;
    home: number;
  } | null {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!held) return null;
    return {
      // (The line's own weight: the meadow keeps its beasts no lighter than its own least.)
      home: held.h.homeRests,
      words: `${held.k.name} · ${sizeTier(this.mass).words}, ${this.mass >= 1 ? `${this.mass.toFixed(1)} kg` : this.mass >= 0.001 ? `${(this.mass * 1000).toFixed(this.mass < 0.01 ? 1 : 0)} g` : `${Math.round(this.mass * 1e6)} mg`} · ${this.chase ? (this.chase.evade ? "evading" : this.chase.social ? "greeting" : this.chase.stalk ? "stalking" : "intercepting") : held.b.doing}${held.h.pack.length ? ` · 🐾 pack of ${held.h.pack.length + 1}` : ""}${held.h.home ? ` · 🏠 ${Math.round(Math.hypot(held.h.home.x - held.b.x, held.h.home.z - held.b.z))} m` : ""}`,
      fed: held.b.energy,
      x: held.b.x,
      z: held.b.z,
      ate: held.h.ate,
      young: held.h.young,
      killed: held.h.killed,
      called: held.h.called,
      pack: held.h.pack.length,
      friends: held.h.friends,
    };
  }

  /**
   * What the beast held sees about it, for a play tool's eyes (tools/line-play.ts), each where it lies from it (m along the
   * meadow's x and z): the eye's yaw (the stick's ahead is that way), its food nearest (the greenest grass near, the leaf,
   * the kill, or the water's food where it swims), the hunter nearest that would take it, the nearest grown one of its kind,
   * the nearest it could spring on, and how many others feed where its food is.
   */
  eyes(): {
    yaw: number;
    feed: string;
    fed: number;
    grown: boolean;
    pond: number | null;
    food: { dx: number; dz: number; d: number; rich: number; rivals: number } | null;
    threat: { dx: number; dz: number; d: number; chasing: boolean } | null;
    mate: { dx: number; dz: number; d: number } | null;
    prey: { dx: number; dz: number; d: number } | null;
    near: { dx: number; dz: number; d: number } | null;
  } | null {
    const m = this.meadow,
      held = m ? meadowHeld(m) : null;
    if (!m || !held) return null;
    const { b, k } = held,
      at = (x: number, z: number) => ({
        dx: x - b.x,
        dz: z - b.z,
        d: Math.hypot(x - b.x, z - b.z),
      }),
      nearest = <T extends { x: number; z: number }>(xs: readonly T[], ok: (x: T) => boolean) => {
        let best: T | null = null,
          bd = Infinity;
        for (const x of xs) {
          const d = Math.hypot(x.x - b.x, x.z - b.z);
          if (d < bd && ok(x)) [best, bd] = [x, d];
        }
        return best as T | null;
      },
      rivalsAt = (x: number, z: number) =>
        m.beasts.filter(
          (o) => o !== b && m.kinds[o.kind]!.feed === k.feed && Math.hypot(o.x - x, o.z - z) < 8,
        ).length;
    let food: { x: number; z: number; rich: number } | null = null;
    if (k.feed === "swim")
      food = m.pond && m.pond.food > 0.1 ? { x: b.x, z: b.z, rich: m.pond.food } : null;
    else if (k.feed === "hunt" || k.feed === "small" || k.feed === "scavenge") {
      const c = nearest(m.carcasses, (c) => c.meat > 0.02);
      food = c ? { x: c.x, z: c.z, rich: c.meat } : null;
    } else if (k.feed === "browse") {
      const sh = nearest(m.shrubs, (s) => s.leaf > 0.15);
      food = sh ? { x: sh.x, z: sh.z, rich: sh.leaf } : null;
    } else {
      // (The grass: the nearest of the patches its food is marked at, as the screen marks them: green enough to be worth
      // the walk, and none another eating the same stands in.)
      // (The patch it is going to first, where it has one: the mark kept till it is reached, eaten out or clearly worse.)
      const spots = heldFood(m),
        aim = held.h.aim,
        f =
          (aim === null
            ? undefined
            : spots.find((x) => !x.prey && meadowCellAt(x.x, x.z) === aim)) ??
          spots.find((x) => !x.prey);
      food = f ? { x: f.x, z: f.z, rich: m.grass[meadowCellAt(f.x, f.z)] ?? 0 } : null;
    }
    const hunter = this.hunter.id >= 0 ? m.beasts.find((x) => x.id === this.hunter.id) : null,
      threat =
        hunter && this.danger !== null
          ? hunter
          : nearest(m.beasts, (o) => o !== b && o.doing !== "coming" && prey(m.kinds[o.kind]!, k)),
      mate = nearest(
        m.beasts,
        (o) => o !== b && o.kind === b.kind && o.doing !== "coming" && o.age > k.grown,
      ),
      q =
        k.feed === "hunt" || k.feed === "small"
          ? nearest(m.beasts, (o) => o !== b && o.doing !== "coming" && prey(k, m.kinds[o.kind]!))
          : null;
    return {
      yaw: this.eye.looking,
      feed: k.feed,
      fed: b.energy,
      grown: b.age > k.grown,
      pond: m.pond?.food ?? null,
      food: food
        ? { ...at(food.x, food.z), rich: food.rich, rivals: rivalsAt(food.x, food.z) }
        : null,
      threat: threat
        ? {
            ...at(threat.x, threat.z),
            // (Whether it is after this one: chasing or stalking it, or the shallows' hunter on its trail.)
            chasing:
              threat === hunter ||
              (threat.target === b.id &&
                (threat.doing === "chasing" || threat.doing === "stalking")),
          }
        : null,
      mate: mate ? at(mate.x, mate.z) : null,
      prey: q ? at(q.x, q.z) : null,
      near: ((o) => (o ? at(o.x, o.z) : null))(
        nearest(m.beasts, (o) => o !== b && o.doing !== "coming"),
      ),
    };
  }

  /** The grass (0 … 1) where a patch of its meadow lies (m; null: no meadow). For the look tools. */
  grassAt(x: number, z: number): number | null {
    const m = this.meadow;
    return m ? (m.grass[meadowCellAt(x, z)] ?? null) : null;
  }

  /** What the last act came to. */
  told(): { words: string; good: boolean } | null {
    return this.meadow?.hand?.told ?? null;
  }

  leave(): void {
    this.court = null;
    this.nest = null;
    this.courting = null;
    this.nestDraw.update({ court: null, nest: null });
    this.sea.update(false, 0, 0, 0, 0);
    this.shallows = false;
    const lens = this.stage.camera.camera;
    if (lens) {
      lens.nearClip = 0.1;
      lens.farClip = 400;
    }
    if (this.meadow) this.meadow.hand = null;
    this.meadow = null;
    this.scene.visible = false;
    this.eye.release();
  }
}
