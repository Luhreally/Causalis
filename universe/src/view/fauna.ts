// The living world about a village, as the microscope shows it (Phase 8 M77, Phase 9 M85):
// the land's own lineages, each at its place in the web of eating — herds of grazers on the
// open ground, browsers at the wood's edge, great beasts in their few, small game about the
// fields' edges; the hunters that live on them stalking and running at the herds, the small
// hunters after the small game, the scavengers trailing the hunts on foot or circling over
// them; the people's flocks in their pasture; the land's fliers wheeling over the fields and
// its swimmers leaping in the water. Who lives there, how many and whether the hunters raid
// the flocks are the world's (the plan's); where each beast stands and how it moves is a
// look, a pure function of the plan and the screen's clock, so the same moment always looks
// the same and watching never touches what happens.
//
// Every creature is built from its lineage's body (view/creature.ts) of boxes, the art
// track's low-poly, in the same units as a village's people and drawn as much larger than
// life as they are, so a sheep stands knee-high to a herder and a great tusker towers over
// a house.
import { finish, hashString, mix } from "../kernel/index.ts";
import type { VillagePlan } from "../bridge/index.ts";
import { fieldPoint } from "./country.ts";
import { flockAt, flockMember, foldReach, prowlAt } from "./flock.ts";
import { gameAt, huntGround, huntOn } from "./hunt.ts";
import {
  COAT_COLOURS,
  HERD,
  coatColour,
  coatWord,
  passAt,
  type BeastLook,
  type CreatureBody,
} from "../rules/index.ts";
import { buildBody, strideOf, type Built, type Pose } from "./creature.ts";
import { dryAt, keepOut, villageGround, type Ground } from "./ground.ts";
import { treesOf } from "./village.ts";
import { travellerAt, type Road } from "./work.ts";
import {
  WILD_DAY,
  wildBandAt,
  wildBandSaid,
  wildClock,
  wildFled,
  wildHerdSaid,
  wildNight,
  type WildBandNow,
  type WildHunter,
  type WildSaid,
} from "./wildday.ts";

export type Rgb = readonly [number, number, number];

/** Hue, saturation, lightness (each 0 … 1) of a colour, and back. */
function toHsl(c: Rgb): [number, number, number] {
  const [r, g, b] = c,
    hi = Math.max(r, g, b),
    lo = Math.min(r, g, b),
    l = (hi + lo) / 2,
    d = hi - lo;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1)),
    h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function fromHsl(h: number, s: number, l: number): Rgb {
  const c = (1 - Math.abs(2 * l - 1)) * s,
    hh = (((h % 1) + 1) % 1) * 6,
    x = c * (1 - Math.abs((hh % 2) - 1)),
    m = l - c / 2,
    [r, g, b] =
      hh < 1
        ? [c, x, 0]
        : hh < 2
          ? [x, c, 0]
          : hh < 3
            ? [0, c, x]
            : hh < 4
              ? [0, x, c]
              : hh < 5
                ? [x, 0, c]
                : [c, 0, x];
  return [r + m, g + m, b + m];
}

export type Coat = {
  readonly coat: Rgb;
  /** Its features: manes, tails, muzzles, hooves (and the pattern's marks). */
  readonly dark: Rgb;
  /** Horn, tusk and antler. */
  readonly horn: Rgb;
  readonly pattern: "spots" | "stripes" | null;
};

/**
 * A lineage's coat by the colour it is named for: the coat (wool paler), and a pattern over it. An alien beast's
 * `look` (B1) turns it a little toward the hue its world's pigments leave life, lighter or darker, stronger or
 * weaker, still the colour it is named for; its dark features take its stock's colour (its blood's or its
 * pigment's), its horn and plates the colour of what hardens them.
 */
export function coatOf(
  name: string,
  wool: boolean,
  look?: {
    readonly hue: number;
    readonly pull: number;
    readonly light: number;
    readonly strength: number;
    readonly dark: Rgb;
    readonly horn: Rgb;
  } | null,
): Coat {
  if (look) {
    const plain = coatOf(name, wool),
      [h, s, l] = toHsl(plain.coat),
      turn = ((((look.hue - h) % 1) + 1.5) % 1) - 0.5,
      coat = fromHsl(
        h + Math.max(-0.045, Math.min(0.045, turn * look.pull)),
        Math.min(0.95, s * look.strength),
        Math.min(0.9, l * look.light),
      );
    return { coat, dark: look.dark, horn: look.horn, pattern: plain.pattern };
  }
  const word = coatWord(name),
    base = COAT_COLOURS[word ?? "dun"]!,
    coat = coatColour(name, wool),
    dark: Rgb =
      word === "black"
        ? [0.07, 0.06, 0.06]
        : [base[0] * 0.38 + 0.02, base[1] * 0.34 + 0.02, base[2] * 0.3 + 0.02];
  return {
    coat,
    dark,
    horn: [0.86, 0.82, 0.7],
    pattern: word === "spotted" ? "spots" : word === "brindled" ? "stripes" : null,
  };
}

/**
 * A body for a lineage whose plan carries none (a plan made before bodies were drawn):
 * four legs, furred, walking — or running, a hunter.
 */
export function defaultBody(niche: string, size: number, wool: boolean): CreatureBody {
  const hunter = niche === "hunter" || niche === "small hunter";
  return {
    symmetry: "bilateral",
    segments: 1,
    legs: 4,
    fins: 0,
    wings: 0,
    covering: wool ? "wool" : "fur",
    size,
    moves: hunter ? "run" : "walk",
    eats: hunter ? "flesh" : "grass",
    level: hunter ? 4 : 2,
    neck: niche === "browser" ? 0.6 : niche === "great beast" ? 0.1 : 0.4,
    tail: 0.4,
    features: niche === "great beast" ? ["tusks", "trunk"] : hunter ? ["claws"] : [],
    warm: true,
  };
}

const unit = (key: number, i: number, j: number) =>
  (finish(mix(mix(key, i), j), 23) >>> 0) / 4294967296;

/** Where a land's creatures are on its map through the year: for what draws them (Z1). */
export const herdPassAt = passAt;

// —— The herds and their day ——————————————————————————————————————————————————————

export type FaunaSpecies = {
  readonly ref: string;
  readonly name: string;
  readonly niche: string;
  readonly coat: Coat;
  /** Its body, built from its plan (M85). */
  readonly body: Built;
  /** Whether these are the people's own flocks; whether its kind carries and draws. */
  readonly flock: boolean;
  readonly burden: boolean;
  /** Half its length as drawn, in the ground's metres: how far it keeps off walls and others. */
  readonly reach: number;
};

type Herd = {
  readonly species: number;
  readonly home: { x: number; z: number };
  /** A town's flock (Phase 46 M208): its town's plan, by which its day goes on the world's clock. */
  readonly flock?: VillagePlan;
  /** The way it goes through in its season, and is gone (Z1), and how far from the town's middle it passes, on which side. */
  readonly pass?: NonNullable<PlanFauna["pass"]>;
  readonly passBy?: number;
  /** The game a town's hunters go after (Phase 47 M209): its town, by whose hunts it goes. */
  readonly game?: VillagePlan;
  /** Each member's place in the herd, metres from its middle, and its own clock. */
  readonly members: readonly { dx: number; dz: number; period: number; phase: number }[];
  /** How far it runs from the hunters; how far each wanders from its place. */
  readonly flight: number;
  readonly wander: number;
};

type Pack = {
  readonly species: number;
  readonly members: number;
  readonly herd: number;
  readonly period: number;
  readonly offset: number;
  readonly key: number;
  /** A scavenger's band follows another band (its index), for what it leaves; -1 none. */
  readonly follows: number;
  /**
   * A band of the land's hunters by its name in the wild's day (view/wildday.ts: its lineage and which of its bands), by
   * which its days go on the world's clock in a town entered; absent: a band of the small hunters or of those that follow.
   */
  readonly band?: string;
};

/** The road's traffic (M78): porters, pack beasts, carts or lorries, by the era and the beasts of burden. */
export type Traffic = {
  readonly kind: "porter" | "pack" | "cart" | "lorry";
  /** The beast that carries or draws (a lineage of the flocks, by its index), else -1. */
  readonly species: number;
  readonly count: number;
  readonly way: Road;
};

/** How fast each kind of traffic goes, metres a second. */
export const TRAFFIC_PACE: Readonly<Record<Traffic["kind"], number>> = {
  porter: 1.25,
  pack: 1.2,
  cart: 1.5,
  lorry: 11,
};

export type Fauna = {
  /** What stalks a town's flock against its herders, on the world's clock (Z1); how far out a beast at large walks when no flock is out to stalk. */
  readonly prowler: {
    readonly species: number;
    readonly plan: VillagePlan;
    readonly known: boolean;
    readonly ring: number;
  } | null;
  readonly species: readonly FaunaSpecies[];
  /** The ground's solid things: the water and the homes. */
  readonly ground: Ground;
  readonly herds: readonly Herd[];
  readonly packs: readonly Pack[];
  readonly road: Traffic;
  /** The land's fliers over the village: seed-eaters wheeling low over the fields, scavengers high over the hunts. */
  readonly birds: readonly {
    species: number;
    cx: number;
    cz: number;
    r: number;
    high: number;
    speed: number;
    phase: number;
    big: boolean;
  }[];
  /** The land's swimmers leaping in its water, if it has water. */
  readonly fish: readonly {
    species: number;
    x: number;
    z: number;
    period: number;
    phase: number;
    yaw: number;
  }[];
};

/** What a village's plan says lives about it, as the view needs it (bridge's shape). */
type PlanFauna = NonNullable<VillagePlan["fauna"]>;

/**
 * Lay out the living world about a village: at most `cap` beasts, shared among the flocks
 * (if the people keep any), the herds by how much of the wild still stands, and the hunters
 * by how many the game keeps; `detail` builds their bodies, `ambient` adds the birds and fish.
 */
export function faunaOf(plan: VillagePlan, cap: number, detail: number, ambient: boolean): Fauna {
  const f: PlanFauna = plan.fauna ?? { wild: [], flock: null, raided: false },
    seed = hashString(`fauna ${plan.ref}`),
    u = (i: number, j: number) => unit(seed, i, j),
    species: FaunaSpecies[] = [],
    herds: Herd[] = [],
    packs: Pack[] = [];
  const speciesOf = (
    s: {
      ref: string;
      name: string;
      niche: string;
      size: number;
      wool: boolean;
      body?: unknown;
      /** A beast known by its own name: the name its coat is read from (Z1). */
      kind?: string;
    },
    flock: boolean,
  ) => {
    const plan =
        (s.body as (CreatureBody & { look?: BeastLook }) | null | undefined) ??
        defaultBody(s.niche, s.size, s.wool),
      coat = coatOf(s.kind ?? s.name, s.wool, (plan as { look?: BeastLook }).look),
      // (At their true size, as the town's people and homes are drawn: view/stature.ts.)
      body: Built = { ...buildBody(plan, detail, coat.pattern, hashString(s.ref)), k: M };
    species.push({
      ref: s.ref,
      name: s.name,
      niche: s.niche,
      coat,
      body,
      reach: (body.length * body.k) / M / 2,
      flock,
      // A big four-legged grazer carries and draws (a horse, an ox, a camel).
      burden:
        s.niche === "grazer" &&
        plan.legs >= 4 &&
        plan.size >= 150 &&
        (plan.moves === "walk" || plan.moves === "run"),
    });
    return species.length - 1;
  };
  // The open ground the herds keep to: away from the fields' side, beyond the homes.
  let fx = 0,
    fz = 0;
  for (const fl of plan.fields) {
    fx += fl.x;
    fz += fl.z;
  }
  // Between the homes and the wild's edge, where they can be seen from the village (past a
  // town's edge).
  let homes = 40;
  for (const h of plan.homes) homes = Math.max(homes, Math.hypot(h.x, h.z));
  if (plan.town) homes = Math.max(homes, villageGround(plan).homesReach);
  const fieldWay = plan.fields.length ? Math.atan2(fz, fx) : 0,
    near = homes + 60,
    far = Math.max(near + 120, plan.wild + 60),
    // Browsers keep to the woods: a tree near the ring, where there are trees.
    ground = villageGround(plan),
    woods = treesOf(plan).filter((t) => {
      const r = Math.hypot(t.x, t.z);
      return r > near && r < far + 150 && t.kind !== "shrub" && dryAt(ground, t.x, t.z, 150);
    }),
    // Clear of the pasture, and far enough from the water that no run takes a herd into it.
    clearOfPasture = (x: number, z: number) =>
      Math.hypot(x - plan.pasture.x, z - plan.pasture.z) > plan.pasture.r + 45 &&
      dryAt(ground, x, z, 150);
  let budget = cap,
    flockIndex = -1;
  // The flocks, in their pasture: as many as their herders keep, to a third of what is drawn.
  if (f.flock && f.flock.herders > 0) {
    const n = Math.max(3, Math.min(Math.round(cap * 0.35), Math.round(f.flock.herders * 6)));
    const sp = (flockIndex = speciesOf({ ...f.flock, niche: "grazer" }, true));
    herds.push({
      species: sp,
      home: { x: plan.pasture.x, z: plan.pasture.z },
      flock: plan,
      members: membersOf(
        n,
        Math.min(plan.pasture.r * 0.7, Math.max(8 + 4 * Math.sqrt(n), room(sp, n))),
        0,
      ),
      flight: 40,
      wander: wanderOf(sp),
    });
    budget -= n;
  }
  // The hunters, as many as the game keeps: a pair or three of each lineage.
  const moves = (s: PlanFauna["wild"][number]) => s.body?.moves ?? "walk",
    hunters = f.wild.filter((s) => s.niche === "hunter" && s.stock > 0.08),
    prey = f.wild.filter(
      (s) =>
        (s.niche === "grazer" || s.niche === "browser" || s.niche === "great beast") &&
        s.stock > 0.05,
    ),
    smallGame = f.wild.filter(
      (s) => s.niche === "seed-eater" && moves(s) !== "fly" && s.stock > 0.05,
    ),
    lesser = f.wild.filter((s) => s.niche === "small hunter" && s.stock > 0.08),
    walkingScavengers = f.wild.filter(
      (s) => s.niche === "scavenger" && moves(s) !== "fly" && s.stock > 0.08,
    ),
    fliers = f.wild.filter(
      (s) => (s.niche === "seed-eater" || s.niche === "scavenger") && moves(s) === "fly",
    ),
    swimmers = f.wild.filter((s) => s.niche === "swimmer" && s.stock > 0.05);
  const hunterShare = hunters.reduce((a, s) => a + Math.min(3, 1 + Math.round(s.stock * 2)), 0);
  budget -= Math.min(hunterShare, Math.round(cap * 0.1));
  // The small game and those that live after the hunts take shares of their own.
  const smallShare =
      smallGame.length && plan.fields.length ? Math.max(3, Math.round(cap * 0.12)) : 0,
    followShare =
      lesser.length + walkingScavengers.length ? Math.max(1, Math.round(cap * 0.05)) : 0;
  let followLeft = followShare;
  budget -= smallShare + followShare;
  // The line a land's creatures go past the town on (Z1): clear of its homes, its fields and its pasture, on whichever side has least in the way and no water.
  const passLine = (way: readonly [number, number], turn: number): number => {
    const px = -way[1],
      pz = way[0],
      inWay = [
        ...plan.fields.map((fl) => ({ x: fl.x, z: fl.z, r: Math.max(fl.w, fl.d) / 2 })),
        { x: plan.pasture.x, z: plan.pasture.z, r: plan.pasture.r },
      ],
      side = (s: 1 | -1) => {
        let by = near + 40;
        for (const o of inWay) {
          const d = (o.x * px + o.z * pz) * s;
          if (d > -o.r && d + o.r + 20 > by) by = d + o.r + 20;
        }
        by = Math.min(by, far + 150);
        let wet = 0;
        for (let k = -6; k <= 6; k++)
          if (
            !dryAt(
              ground,
              px * s * by + way[0] * k * (HERD.nearSpan / 6),
              pz * s * by + way[1] * k * (HERD.nearSpan / 6),
              20,
            )
          )
            wet++;
        return { by, cost: by + 60 * wet };
      },
      a = side(1),
      b = side(-1),
      // (A second herd beside the first, not on it.)
      apart = 34 * (turn % 3);
    return a.cost <= b.cost ? a.by + apart : -(b.by + apart);
  };
  // The wild herds, by lineage: grazers in herds, browsers in small bands, great beasts few.
  const weight = (s: PlanFauna["wild"][number]) =>
    s.stock * (s.niche === "grazer" ? 1 : s.niche === "browser" ? 0.5 : 0.22);
  const total = prey.reduce((a, s) => a + weight(s), 0);
  prey.forEach((s, i) => {
    const want = total > 0 ? Math.round((Math.max(0, budget) * weight(s)) / total) : 0,
      band = s.niche === "grazer" ? 14 : s.niche === "browser" ? 5 : 4,
      n = Math.max(s.niche === "great beast" ? 1 : 2, Math.min(want, band * 3));
    if (want < 1) return;
    const sp = speciesOf(s, false);
    for (let left = n, h = 0; left > 0; h++) {
      const size = Math.min(left, band),
        tree =
          s.niche === "browser" && woods.length
            ? woods[Math.floor(u(30 + i, h) * woods.length)]!
            : null;
      let a = fieldWay + 1.1 + (2 * Math.PI - 2.2) * u(10 + i, h),
        r = near + (far - near) * u(20 + i, h);
      // (Turned about the village until clear; nearer in, where the water is all about.)
      for (let turn = 0; turn < 24 && !clearOfPasture(r * Math.cos(a), r * Math.sin(a)); turn++) {
        a += 0.5;
        if (turn % 12 === 11) r = near + (r - near) * 0.5;
      }
      if (tree) {
        a = Math.atan2(tree.z, tree.x);
        r = Math.hypot(tree.x, tree.z);
      }
      // (The first herd of the first game: on the ground the town's hunters go out to.)
      const hunted = i === 0 && h === 0 ? huntGround(plan) : null;
      herds.push({
        species: sp,
        home: hunted ?? { x: r * Math.cos(a), z: r * Math.sin(a) },
        ...(hunted ? { game: plan } : {}),
        // (Those that aren't the few a town's hunters go after come and go with the year.)
        ...(!hunted && f.pass && !f.pass.still && s.niche !== "great beast"
          ? { pass: f.pass, passBy: passLine(f.pass.way, h) }
          : {}),
        members: membersOf(
          size,
          Math.max(6 + 3.5 * Math.sqrt(size) * (s.niche === "great beast" ? 2 : 1), room(sp, size)),
          100 * i + h,
        ),
        flight: s.niche === "great beast" ? 40 : 85,
        wander: wanderOf(sp),
      });
      left -= size;
    }
  });
  // Each hunting band hunts the herd nearest its own ground — or, where the hunters raid
  // the flocks, the flock.
  hunters.forEach((s, i) => {
    const sp = speciesOf(s, false),
      bands = s.stock > 0.7 && herds.length > 2 ? 2 : 1;
    for (let b = 0; b < bands; b++) {
      const wildHerds = herds.map((h, k) => ({ h, k })).filter((x) => !species[x.h.species]!.flock),
        flock = herds.findIndex((h) => species[h.species]!.flock),
        target =
          f.raided && flock >= 0 && b === 0
            ? flock
            : (wildHerds[Math.floor(u(40 + i, b) * wildHerds.length)]?.k ?? flock);
      if (target < 0) continue;
      packs.push({
        species: sp,
        members: Math.min(3, 1 + Math.round(s.stock * 1.6)),
        herd: target,
        period: 70 + 40 * u(50 + i, b),
        offset: 1000 * u(60 + i, b),
        key: hashString(`${s.ref} ${b}`),
        follows: -1,
        band: `${s.ref}#${b}`,
      });
    }
  });
  // Small game about the fields' edges, pecking at what the harvest leaves.
  smallGame.forEach((s, i) => {
    let left =
      Math.floor(smallShare / smallGame.length) + (i < smallShare % smallGame.length ? 1 : 0);
    if (left < 1) return;
    const sp = speciesOf(s, false),
      bands = Math.min(3, 1 + Math.round(s.stock * 2));
    for (let b = 0; b < bands && left > 0; b++) {
      const fl = plan.fields[Math.floor(u(110 + i, b) * plan.fields.length)]!,
        size = Math.min(left, 3 + Math.floor(5 * u(113 + i, b)));
      left -= size;
      herds.push({
        species: sp,
        home: {
          x: fl.x + (u(111 + i, b) - 0.5) * fl.w,
          z: fl.z + (u(112 + i, b) - 0.5) * fl.d,
        },
        members: membersOf(size, Math.max(7, room(sp, size)), 300 + 10 * i + b),
        flight: 22,
        wander: wanderOf(sp),
      });
    }
  });
  // The small hunters, after the small game (or the game's young, where there is none).
  lesser.forEach((s, i) => {
    const members = 1 + (s.stock > 0.7 ? 1 : 0);
    if (members > followLeft) return;
    followLeft -= members;
    const sp = speciesOf(s, false),
      small = herds
        .map((h, k) => ({ h, k }))
        .filter((x) => species[x.h.species]!.niche === "seed-eater"),
      any = herds.map((h, k) => ({ h, k })).filter((x) => !species[x.h.species]!.flock),
      pool = small.length ? small : any,
      target = pool[Math.floor(u(120 + i, 0) * pool.length)]?.k ?? -1;
    if (target < 0) return;
    packs.push({
      species: sp,
      members,
      herd: target,
      period: 45 + 30 * u(121 + i, 0),
      offset: 1000 * u(122 + i, 0),
      key: hashString(`${s.ref} lesser`),
      follows: -1,
    });
  });
  // The scavengers on foot, trailing a band of hunters for what it leaves.
  walkingScavengers.forEach((s, i) => {
    const bands = packs
        .map((p, k) => ({ p, k }))
        .filter((x) => species[x.p.species]!.niche === "hunter"),
      after = bands[Math.floor(u(130 + i, 0) * bands.length)],
      members = Math.min(followLeft, 1 + Math.floor(2 * u(131 + i, 0)));
    if (!after || members < 1) return;
    followLeft -= members;
    const sp = speciesOf(s, false);
    packs.push({
      species: sp,
      members,
      herd: after.p.herd,
      period: after.p.period,
      offset: after.p.offset,
      key: hashString(`${s.ref} trailing`),
      follows: after.k,
    });
  });
  // Life in the air and the water — the land's own: its seed-eaters wheeling low over the
  // fields, its scavengers high over the hunts, its swimmers leaping in the water.
  const birds: Fauna["birds"][number][] = [];
  if (ambient)
    fliers.forEach((s, i) => {
      const sp = speciesOf(s, false),
        scavenger = s.niche === "scavenger",
        hunted = herds.find((h, k) => packs.some((p) => p.herd === k && p.follows < 0)),
        n = scavenger
          ? 1 + Math.floor(2 * s.stock)
          : Math.max(2, Math.min(14, Math.round((cap / 12) * Math.min(1, s.stock)))),
        cx = scavenger && hunted ? hunted.home.x : plan.fields[0] ? plan.fields[0].x * 0.6 : 60,
        cz = scavenger && hunted ? hunted.home.z : plan.fields[0] ? plan.fields[0].z * 0.6 : 40;
      for (let k = 0; k < n; k++)
        birds.push({
          species: sp,
          cx: cx + (scavenger ? 0 : (u(70 + i, k) - 0.5) * 20),
          cz: cz + (scavenger ? 0 : (u(71 + i, k) - 0.5) * 20),
          r: scavenger ? 50 + 30 * u(72 + i, k) : 30 + 25 * u(72 + i, k),
          high: scavenger ? 55 + 15 * u(73 + i, k) : 16 + 12 * u(73 + i, k),
          speed: scavenger ? 0.08 + 0.03 * u(74 + i, k) : 0.22 + 0.05 * u(74 + i, k),
          phase: scavenger ? (2 * Math.PI * k) / n : 0.35 * k + u(75 + i, k) * 0.3,
          big: scavenger,
        });
    });
  const fish: Fauna["fish"][number][] = [];
  if (ambient && plan.water)
    swimmers.forEach((s, i) => {
      const sp = speciesOf(s, false),
        n = Math.max(1, Math.min(6, Math.round(4 * s.stock)));
      for (let k = 0; k < n; k++) {
        const a = u(80 + i, k) * 2 * Math.PI,
          r = (plan.water!.r ?? 220) * 0.68 * Math.sqrt(u(81 + i, k));
        fish.push({
          species: sp,
          x: plan.water!.x + r * Math.cos(a),
          z: plan.water!.z + r * Math.sin(a),
          period: 7 + 9 * u(82 + i, k),
          phase: u(83 + i, k),
          yaw: u(84 + i, k) * 2 * Math.PI,
        });
      }
    });
  // The road's traffic: lorries in the modern world, carts in the engines' age, pack beasts
  // where the flocks carry, porters otherwise (a market town's road busier).
  const burden = flockIndex >= 0 && species[flockIndex]!.burden ? flockIndex : -1,
    busy = Math.min([1, 2, 4, 6][detail] ?? 2, plan.market ? 6 : 3),
    kind: Traffic["kind"] =
      plan.era === "modern"
        ? "lorry"
        : plan.era === "industry"
          ? "cart"
          : plan.era !== "forage" && burden >= 0
            ? "pack"
            : "porter",
    road: Traffic = {
      kind,
      species: kind === "pack" || kind === "cart" ? burden : -1,
      count: plan.era === "forage" ? Math.min(1, busy) : busy,
      way: { ref: plan.ref, to: plan.road },
    };
  // What is after the flock (Z1): a beast at large by its own page, else the land's hunter.
  const after = f.after && (f.after.known || (f.flock && f.flock.herders > 0)) ? f.after : null,
    prowler = after
      ? { species: speciesOf(after, false), plan, known: after.known, ring: near + 45 }
      : null;
  return { prowler, species, ground, herds, packs, road, birds, fish };

  /** How wide a herd of `n` must be for its beasts to stand apart (a body and a half each). */
  function room(sp: number, n: number): number {
    return 3 * species[sp]!.reach * 0.564 * Math.sqrt(n);
  }
  function wanderOf(sp: number): number {
    return Math.min(4.5, 0.6 * species[sp]!.reach);
  }

  function membersOf(n: number, radius: number, key: number): Herd["members"] {
    return Array.from({ length: n }, (_, m) => {
      const a = m * 2.399963 + u(90 + key, m),
        r = radius * Math.sqrt((m + 0.5) / n);
      return {
        dx: r * Math.cos(a),
        dz: r * Math.sin(a),
        period: 13 + 9 * u(91 + key, m),
        phase: u(92 + key, m),
      };
    });
  }
}

/** What a beast is doing, in words, from how it holds itself now (and its work, if it has one). */
export function doingOf(sp: FaunaSpecies, pose: Pose, task: 0 | 1 | 2 = 0): string {
  if (task === 1) return "carrying packs along the road";
  if (task === 2) return "drawing a cart along the road";
  if (sp.niche === "hunter")
    return pose.gait === 2
      ? "running at the herd"
      : pose.crouch > 0
        ? "stalking the herd"
        : pose.gait
          ? "prowling"
          : "resting after the chase";
  if (sp.niche === "small hunter")
    return pose.gait === 2
      ? "darting at small game"
      : pose.crouch > 0
        ? "creeping up on small game"
        : pose.gait
          ? "slinking about the fields' edges"
          : "waiting, watching";
  if (sp.niche === "scavenger")
    return sp.body.plan.moves === "fly"
      ? "circling over the hunt"
      : pose.gait
        ? "trailing the hunters for what they leave"
        : pose.head > 0.5
          ? "feeding where the hunters killed"
          : "watching the hunt from afar";
  if (sp.niche === "swimmer") return "leaping from the water";
  if (sp.niche === "seed-eater" && sp.body.plan.moves === "fly") return "wheeling over the fields";
  if (sp.niche === "seed-eater" && pose.gait !== 2)
    return pose.gait ? "hopping about" : "pecking at the fields";
  if (pose.gait === 2) return "running from the hunters";
  if (pose.gait) return sp.flock ? "moving with the flock" : "wandering with the herd";
  if (pose.head < 0.5) return "watching, head up";
  return sp.flock
    ? "grazing in the pasture"
    : sp.niche === "browser"
      ? "browsing at the wood's edge"
      : "grazing";
}

/** A beast where it is now: metres from the village's middle, facing `yaw`, holding `pose`. */
export type BeastNow = {
  species: number;
  x: number;
  z: number;
  yaw: number;
  pose: Pose;
  /** How big against its kind (a lamb: less; Phase 46 M208). */
  size: number;
  /** Brought down by the hunters, lying where it fell (Phase 47 M209). */
  dead: boolean;
  /** Which of the herds it is of (an index; -1: a hunting band's, the road's). */
  herd: number;
  /** Its work (M78): 0 none, 1 carrying packs on the road, 2 drawing a cart. */
  task: 0 | 1 | 2;
  /**
   * Who it is (Phase 61: the god's hand takes it by this): its herd × 1000 + its place in the herd
   * (the one the hunters brought down: + 999); a band's 900000 + band × 100 + its place; the road's
   * 950000 + its place.
   */
  id: number;
};

/** How far off the hunt a band that lives after it waits (metres from the herd). */
const WATCH = 70;

/** Metres to a village's drawn units. */
const M = 0.1;

/**
 * Push the beasts `from` … `to` of `out` apart where they stand nearer than `room` (each
 * half the way): a herd's beasts never stand in one another.
 */
function apart(out: BeastNow[], from: number, to: number, room: number): void {
  for (let a = from; a < to; a++)
    for (let b = a + 1; b < to; b++) {
      const p = out[a]!,
        q = out[b]!,
        dx = q.x - p.x,
        dz = q.z - p.z,
        d2 = dx * dx + dz * dz;
      if (d2 >= room * room || d2 < 1e-12) continue;
      const d = Math.sqrt(d2),
        push = (room - d) / 2 / d;
      p.x -= dx * push;
      p.z -= dz * push;
      q.x += dx * push;
      q.z += dz * push;
    }
}

/** Which way a town's game runs from its hunters at moment t (a yaw): on along the way they came. */
function huntWay(plan: VillagePlan, t: number): number | null {
  const hunt = huntOn(plan, Math.floor(t / 86_400));
  return hunt ? Math.atan2(hunt.ux, hunt.uz) : null;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Where every beast is at screen time `s` (seconds), written into `out` (reused; returns how
 * many). Herds graze and wander a little, each beast on its own clock; a hunting band
 * prowls, stalks its herd, and runs at it; the herd lifts its heads, then flees, and drifts
 * back to its grazing when the hunters have given up. A town's flock goes by the world's moment
 * `at` (seconds; Phase 46 M208): folded by night, driven out, grazing, brought in.
 */
export function beastsAt(
  fauna: Fauna,
  s: number,
  out: BeastNow[],
  at?: number,
  wild?: string | null,
): number {
  let n = 0;
  // The wild's day (a town entered: `wild`, its town): its hunters' bands go out by the world's clock (view/wildday.ts).
  const day = wild && at !== undefined ? wildDayOf(fauna, wild, at) : null;
  const next = (): BeastNow => {
    const o =
      out[n] ??
      (out[n] = {
        species: 0,
        x: 0,
        z: 0,
        yaw: 0,
        pose: { gait: 0, phase: 0, head: 0, crouch: 0 },
        task: 0,
        size: 1,
        dead: false,
        herd: -1,
        id: 0,
      });
    o.task = 0;
    o.size = 1;
    o.dead = false;
    o.herd = -1;
    return o;
  };
  // A town's flock by the world's clock (Phase 46 M208): folded, driven out, grazing, brought in.
  const flocks = fauna.herds.map((h) =>
    h.flock && at !== undefined ? flockAt(h.flock, at) : null,
  );
  // The game a town hunts, by the world's clock (Phase 47 M209): run off at the rush, coming back.
  const games = fauna.herds.map((h) => (h.game && at !== undefined ? gameAt(h.game, at) : null));
  // Each herd's middle drifts on a slow loop; the hunters' runs push it away and it comes back.
  const drift = (i: number, t: number) => {
    const fl = flocks[i] ?? games[i];
    // (A town's flock is where its day has taken it, and any hunters stalk it there; so its game.)
    if (fl) return { x: fl.x, z: fl.z };
    const h = fauna.herds[i]!,
      w = 0.021 + 0.004 * (i % 3),
      r = species(h).flock ? 6 : 26;
    return {
      x: h.home.x + r * Math.cos(t * w + i),
      z: h.home.z + r * Math.sin(t * w * 0.8 + 2 * i),
    };
  };
  // (Where the year has a land's creatures: on their way past, or gone. Z1.)
  const yearShare = at === undefined ? 0 : ((at / 86_400) % 365) / 365,
    through = fauna.herds.map((h) => (h.pass && at !== undefined ? passAt(h.pass, yearShare) : 0));
  const middles = fauna.herds.map((h, i) => {
    const g = games[i],
      k = through[i];
    if (h.pass && h.passBy !== undefined && k !== null && k !== undefined && at !== undefined) {
      const d = drift(i, s),
        [ux, uz] = h.pass.way,
        along = (h.home.x * ux + h.home.z * uz) * 0.35 + k * HERD.nearSpan;
      return {
        x: d.x - h.home.x - uz * h.passBy + ux * along,
        z: d.z - h.home.z + ux * h.passBy + uz * along,
        fx: 0,
        fz: 0,
        alert: 0,
        running: false,
        way: null,
      };
    }
    return {
      ...drift(i, s),
      fx: 0,
      fz: 0,
      alert: g?.alert ?? 0,
      running: g?.running ?? false,
      // (Which way it runs from the town's hunters; else away from the beasts that hunt it.)
      way: g?.running && h.game ? huntWay(h.game, at!) : null,
    };
  });
  function species(h: Herd) {
    return fauna.species[h.species]!;
  }
  // The hunts: where each band is, and how its herd answers; a band that lives after
  // another's hunts watches them from afar and comes in to the kill when they have gone.
  const bands = fauna.packs.map((p, k) => {
    const now = day?.bands[k] ?? null,
      lead = p.follows >= 0 ? (day?.bands[p.follows] ?? null) : null;
    if (p.follows >= 0 && lead)
      return {
        p,
        wild: null,
        ...wildTrail(fauna.packs[p.follows]!, lead, day!.targets[p.follows]!),
      };
    if (p.follows >= 0) return { p, wild: null, ...trailAt(fauna.packs[p.follows]!, s) };
    if (now && day) {
      // (By the world's clock: the herd runs as the band runs at it, and comes back over the hours after.)
      const target = day.targets[k]!,
        b = bandAt(p, s, { now, herd: target }),
        h = fauna.herds[target]!,
        herd = middles[target]!,
        run = now.state === "rush" ? now.next : now.last,
        fled = run ? wildFled(run, at!) : 0,
        way = run ? unit(p.key, run.day, 7) * 2 * Math.PI + Math.PI : 0,
        fl = flocks[target],
        flight = h.flight * (!fl ? 1 : fl.spread < 0.5 && !fl.driven ? 0.12 : 0.5);
      herd.fx += flight * fled * Math.cos(way);
      herd.fz += flight * fled * Math.sin(way);
      herd.alert = Math.max(
        herd.alert,
        now.state === "stalk" ? smooth(0.5, 0.58, now.phi) : now.state === "rush" ? 1 : 0,
      );
      herd.running = herd.running || now.state === "rush";
      return { p, wild: now, ...b };
    }
    const b = bandAt(p, s),
      h = fauna.herds[p.herd]!,
      herd = middles[p.herd]!,
      // The herd: heads up as the hunters creep in, away at the run, back as they rest.
      phi = b.phi,
      flee = b.angle + Math.PI,
      away = phi < 0.72 ? 0 : phi < 0.86 ? smooth(0.72, 0.86, phi) : 1 - (phi - 0.86) / 0.54,
      lastAway = phi < 0.4 ? Math.max(0, 1 - (phi + 0.14) / 0.54) : 0,
      last = b.last + Math.PI,
      // (A town's flock runs less far, its herders with it; penned in its fold, it only mills.)
      fl = flocks[p.herd],
      flight = h.flight * (!fl ? 1 : fl.spread < 0.5 && !fl.driven ? 0.12 : 0.5);
    herd.fx += flight * (away * Math.cos(flee) + lastAway * Math.cos(last));
    herd.fz += flight * (away * Math.sin(flee) + lastAway * Math.sin(last));
    // (Alarm comes over a herd, and leaves it, over a few seconds.)
    herd.alert = Math.max(herd.alert, smooth(0.5, 0.58, phi) * (1 - smooth(0.86, 0.95, phi)));
    herd.running = herd.running || (phi >= 0.72 && phi < 0.86);
    return { p, wild: null, ...b };
  });
  /**
   * Where a band that lives after the hunts of `lead` is in the wild's day: off to the side while the hunters are at
   * their kill, in to it when they have fed, then off to where it watches their next from; where their run failed, it
   * goes straight to that.
   */
  function wildTrail(lead: Pack, now: WildBandNow, target: number) {
    const herd = still0(target),
      angle = (c: number) => unit(lead.key, c, 7) * 2 * Math.PI,
      kill = (c: number) => ({
        x: herd.x - 18 * Math.cos(angle(c)),
        z: herd.z - 18 * Math.sin(angle(c)),
      }),
      watch = (c: number) => {
        const w = angle(c) + Math.PI / 2;
        return { x: herd.x + WATCH * Math.cos(w), z: herd.z + WATCH * Math.sin(w) };
      },
      stand = (p: { x: number; z: number }, head: number) => ({
        ...p,
        gait: 0 as 0 | 1 | 2,
        crouch: 0,
        head,
        yaw: Math.atan2(herd.x - p.x, herd.z - p.z),
      }),
      go = (from: { x: number; z: number }, to: { x: number; z: number }, k: number) => ({
        x: from.x + (to.x - from.x) * smooth(0, 1, k),
        z: from.z + (to.z - from.z) * smooth(0, 1, k),
        gait: 1 as 0 | 1 | 2,
        crouch: 0,
        head: 0.3,
        yaw: Math.atan2(to.x - from.x, to.z - from.z),
      }),
      rest = { phi: now.phi, angle: angle(now.next.day), last: angle(now.last?.day ?? 0) },
      last = now.last,
      onward = watch(now.next.day);
    if (!last) return { ...stand(onward, 0), ...rest };
    const dt = at! - last.at - WILD_DAY.rush,
      from = watch(last.day),
      walk = 1800;
    if (!last.kill) {
      if (dt < 3600) return { ...stand(from, 0), ...rest };
      if (dt < 3600 + walk) return { ...go(from, onward, (dt - 3600) / walk), ...rest };
      return { ...stand(onward, 0), ...rest };
    }
    const k = kill(last.day),
      fed = WILD_DAY.feed,
      done = Math.min(WILD_DAY.carcass, fed + walk + 2.5 * 3600);
    if (dt < fed) return { ...stand(from, 0), ...rest };
    if (dt < fed + walk) return { ...go(from, k, (dt - fed) / walk), ...rest };
    if (dt < done) return { ...stand(k, 1), ...rest };
    if (dt < done + walk) return { ...go(k, onward, (dt - done) / walk), ...rest };
    return { ...stand(onward, 0), ...rest };
  }
  /** A herd's own ground, without its slow loop about it: what the wild's day reckons a hunt from, so a kill lies still. */
  function still0(i: number): { x: number; z: number } {
    const m = middles[i]!,
      d = drift(i, s);
    return { x: m.x - d.x + fauna.herds[i]!.home.x, z: m.z - d.z + fauna.herds[i]!.home.z };
  }
  /**
   * Where a band that lives after the hunts of `lead` is at time `t0`: waiting off to the
   * side of the hunt (the side the hunters will not prowl next), in at the kill once they
   * have left it, feeding, then off to watch the next.
   */
  function trailAt(lead: Pack, t0: number) {
    const t = t0 + lead.offset,
      cycle = Math.floor(t / lead.period),
      phi = t / lead.period - cycle,
      herd = drift(lead.herd, t0),
      angle = (c: number) => unit(lead.key, c, 7) * 2 * Math.PI,
      kill = (c: number) => ({
        x: herd.x - 18 * Math.cos(angle(c)),
        z: herd.z - 18 * Math.sin(angle(c)),
      }),
      watch = (c: number) => {
        const a = angle(c),
          next = angle(c + 1),
          off = (x: number) => Math.abs(Math.atan2(Math.sin(x - next), Math.cos(x - next))),
          w = a + (off(a + Math.PI / 2) >= off(a - Math.PI / 2) ? 1 : -1) * (Math.PI / 2);
        return { x: herd.x + WATCH * Math.cos(w), z: herd.z + WATCH * Math.sin(w) };
      },
      go = (from: { x: number; z: number }, to: { x: number; z: number }, a: number, b: number) => {
        const k = smooth(a, b, phi),
          far = Math.hypot(to.x - from.x, to.z - from.z);
        return {
          x: from.x + (to.x - from.x) * k,
          z: from.z + (to.z - from.z) * k,
          gait: (far / ((b - a) * lead.period) > 2.5 ? 2 : 1) as 0 | 1 | 2,
          crouch: 0,
          head: 0.3,
          yaw: Math.atan2(to.x - from.x, to.z - from.z),
        };
      },
      still = (at: { x: number; z: number }, head: number) => ({
        ...at,
        gait: 0 as 0 | 1 | 2,
        crouch: 0,
        head,
        yaw: Math.atan2(herd.x - at.x, herd.z - at.z),
      });
    const b =
      phi < 0.1
        ? still(watch(cycle - 1), 0)
        : phi < 0.25
          ? go(watch(cycle - 1), kill(cycle - 1), 0.1, 0.25)
          : phi < 0.45
            ? still(kill(cycle - 1), 1)
            : phi < 0.7
              ? go(kill(cycle - 1), watch(cycle), 0.45, 0.7)
              : still(watch(cycle), 0);
    return { ...b, phi, angle: angle(cycle), last: angle(cycle - 1) };
  }

  /** Where a band is at time `t` and how it holds itself, in its hunt's round. */
  function bandAt(p: Pack, t0: number, by?: { now: WildBandNow; herd: number }) {
    const t = t0 + p.offset,
      cycle = by ? by.now.cycle : Math.floor(t / p.period),
      // (The round before: in the wild's day, its last run's, whatever day that was.)
      before = by ? (by.now.last?.day ?? cycle - 1) : cycle - 1,
      phi = by ? by.now.phi : t / p.period - cycle,
      herd = by ? still0(by.herd) : drift(p.herd, t0),
      angle = (c: number) => unit(p.key, c, 7) * 2 * Math.PI,
      a = angle(cycle),
      out = (c: number, d: number) => ({
        x: herd.x + d * Math.cos(angle(c)),
        z: herd.z + d * Math.sin(angle(c)),
      }),
      // The run ends short of where the herd fled to: it got away.
      end = (c: number) => ({
        x: herd.x - 18 * Math.cos(angle(c)),
        z: herd.z - 18 * Math.sin(angle(c)),
      }),
      prowl = out(cycle, 115),
      stalk = out(cycle, 42);
    let x: number,
      z: number,
      gait: 0 | 1 | 2,
      crouch: number,
      head: number,
      yaw: number | null = null;
    if (phi < 0.5) {
      const from = end(before),
        k = smooth(0, 0.5, phi);
      x = from.x + (prowl.x - from.x) * k;
      z = from.z + (prowl.z - from.z) * k;
      gait = phi > 0.04 && phi < 0.48 ? 1 : 0;
      crouch = 0;
      head = 0.3;
      // (Prowling, they face the way they go.)
      yaw = Math.atan2(prowl.x - from.x, prowl.z - from.z);
    } else if (phi < 0.72) {
      const k = smooth(0.5, 0.72, phi);
      x = prowl.x + (stalk.x - prowl.x) * k;
      z = prowl.z + (stalk.z - prowl.z) * k;
      gait = 1;
      crouch = 1;
      head = 0.5;
    } else if (phi < 0.84) {
      const e = end(cycle),
        k = smooth(0.72, 0.84, phi);
      x = stalk.x + (e.x - stalk.x) * k;
      z = stalk.z + (e.z - stalk.z) * k;
      gait = 2;
      crouch = 0;
      head = 0.2;
    } else {
      const e = end(cycle);
      x = e.x;
      z = e.z;
      gait = 0;
      crouch = 0;
      head = 0.7;
      // (In the wild's day: head down at what it brought down, then lying up till it goes out again.)
      if (by?.now.state === "feed") head = 1;
      else if (by) {
        crouch = 1;
        head = 0.4;
      }
    }
    return {
      x,
      z,
      gait,
      crouch,
      head,
      // Facing the herd while they close on it; the way they walk while they prowl.
      yaw: yaw ?? Math.atan2(herd.x - x, herd.z - z),
      phi,
      angle: a,
      last: angle(before),
    };
  }
  // The herds' beasts.
  fauna.herds.forEach((h, i) => {
    // (Gone with the year: Z1.)
    if (through[i] === null) return;
    const m = middles[i]!,
      sp = species(h),
      stride = strideOf(sp.body),
      first = n,
      fl = flocks[i],
      // (In its fold a body and a half apart, as its kind is big — but within its hurdles.)
      widest = fl ? Math.max(1, ...h.members.map((b) => Math.hypot(b.dx, b.dz))) : 1,
      fit = fl && h.flock ? (foldReach(h.flock) - 3) / widest : 1,
      packed = (sp.reach * 3 * Math.sqrt(h.members.length / Math.PI)) / widest,
      // (Grazing a field's stubble, over it a body and a half apart — a little past its bounds
      // where the flock is many.)
      field =
        fl && h.flock && fl.state === "grazing" && fl.stubble >= 0
          ? h.flock.fields[fl.stubble]
          : undefined,
      over = field
        ? Math.max(
            1,
            (sp.reach * 3 * Math.sqrt(h.members.length / Math.PI)) /
              Math.sqrt(Math.max(4, field.w / 2 - 3) * Math.max(4, field.d / 2 - 3)),
          )
        : 1,
      // (Driven, a few abreast as it is many, so far apart as its kind is long.)
      abreast = Math.max(3, Math.min(7, Math.round(Math.sqrt(h.members.length) / 1.5))),
      rankGap = Math.max(2.4, sp.reach * 2.4),
      fileGap = Math.max(1.9, sp.reach * 1.7);
    h.members.forEach((b, j) => {
      if (fl && h.flock && at !== undefined) {
        // (A lamb in the spring, grown by the harvest; one of four gone from the cull till then.)
        const one = flockMember(h.flock, j, at);
        if (!one.shown) return;
        const o = next();
        o.species = h.species;
        o.id = i * 1000 + j;
        o.size = one.size;
        if (fl.driven && !m.running) {
          // Driven: strung out loosely behind its head, walking its way — its ranks staggered,
          // each a little behind or ahead of its place, a little turned.
          const rank = Math.floor(j / abreast),
            file = (j % abreast) - (abreast - 1) / 2 + (rank % 2) * 0.5,
            lag = (b.period - 17.5) / 9,
            sway = Math.sin(s * 0.9 + j * 1.7) * 0.4 + (b.phase - 0.5) * fileGap * 0.5,
            back = (rank + lag * 0.8) * rankGap,
            side = file * fileGap + sway;
          o.x = m.x + m.fx - fl.driven.ux * back - fl.driven.uz * side;
          o.z = m.z + m.fz - fl.driven.uz * back + fl.driven.ux * side;
          o.yaw = Math.atan2(fl.driven.ux, fl.driven.uz) + (b.phase - 0.5) * 0.3;
          o.pose.gait = 1;
          o.pose.head = 0.3;
          o.pose.crouch = 0;
        } else {
          // At the fold packed close (lying by night); out at its grazing, spread and wandering.
          // (In the fold they stand or lie still, most facing one way; out, they graze about —
          // on the stubble, over the field reaped and within its bounds.)
          const w = s / b.period + b.phase,
            folded = fl.spread < 0.5,
            spread = folded ? Math.min(fit, Math.max(fl.spread, packed)) : fl.spread,
            wander = folded ? 0 : h.wander * (field ? 0.5 : spread),
            f = w - Math.floor(w),
            jx = Math.sin(w * 0.5 + j) * wander * 0.6,
            jz = Math.cos(w * 0.4 + j) * wander * 0.6,
            spot = field
              ? fieldPoint(
                  field,
                  (b.dx / widest) * (0.5 - 3 / field.w) * over,
                  (b.dz / widest) * (0.5 - 3 / field.d) * over,
                )
              : { x: m.x + b.dx * spread, z: m.z + b.dz * spread };
          o.x = spot.x + m.fx + jx;
          o.z = spot.z + m.fz + jz;
          // (Up on their feet when the hunters come at them.)
          const lying = fl.lying && !m.running;
          o.yaw = lying
            ? b.phase * 6.28
            : folded
              ? fl.yaw + (b.phase - 0.5) * 0.9
              : Math.atan2(Math.cos(w * 0.5 + j), -Math.sin(w * 0.4 + j));
          o.pose.gait = m.running ? 2 : !folded && f > 0.72 && f < 0.98 ? 1 : 0;
          o.pose.head = lying ? 0.4 : m.alert > 0.5 ? 0 : o.pose.gait ? 0.25 : 1;
          o.pose.crouch = lying ? 1 : 0;
          if (m.running) o.yaw = Math.atan2(m.fx, m.fz);
        }
        o.pose.phase = s * stride * (o.pose.gait === 2 ? 2.2 : 1) * 2 * Math.PI + j * 1.3;
        n++;
        return;
      }
      if (j === 0 && games[i]?.struck) return;
      const t = s / b.period + b.phase,
        c = Math.floor(t),
        f = t - c,
        spot = (q: number) => ({
          x: b.dx + (unit(h.species * 977 + i, j, q) - 0.5) * 2 * h.wander,
          z: b.dz + (unit(h.species * 977 + i, j + 500, q) - 0.5) * 2 * h.wander,
        }),
        a = spot(c),
        z2 = spot(c + 1),
        // (In the wild's day a herd lies up by night, each where it is in the herd, and is up at any alarm.)
        lie = day && !fl && !h.game ? day.night * (1 - smooth(0.2, 0.5, m.alert)) : 0,
        k = smooth(0.7, 1, f),
        // (Alarmed, a herd bunches together.)
        tight = 1 - 0.35 * m.alert,
        x = m.x + m.fx + ((a.x + (z2.x - a.x) * k) * (1 - lie) + b.dx * lie) * tight,
        z = m.z + m.fz + ((a.z + (z2.z - a.z) * k) * (1 - lie) + b.dz * lie) * tight,
        o = next();
      o.species = h.species;
      o.id = i * 1000 + j;
      o.x = x;
      o.z = z;
      if (m.running) {
        o.yaw = m.way ?? Math.atan2(m.fx, m.fz);
        o.pose.gait = 2;
        o.pose.head = 0;
      } else if (lie > 0.5) {
        o.yaw = b.phase * 6.28;
        o.pose.gait = 0;
        o.pose.head = 0.4;
      } else {
        o.yaw = Math.atan2(z2.x - a.x, z2.z - a.z);
        o.pose.gait = lie > 0 ? 0 : f > 0.72 && f < 0.98 ? 1 : 0;
        o.pose.head = m.alert > 0.5 ? 0 : o.pose.gait ? 0.25 : 1;
      }
      o.pose.crouch = !m.running && lie > 0.5 ? 1 : 0;
      o.pose.phase = s * stride * (o.pose.gait === 2 ? 2.2 : 1) * 2 * Math.PI + j * 1.3;
      n++;
    });
    // Each keeps its body's room from the others, and out of the water and the homes.
    apart(out, first, n, sp.reach * 1.7);
    for (let j = first; j < n; j++) keepOut(fauna.ground, out[j]!, sp.reach);
    for (let j = first; j < n; j++) out[j]!.herd = i;
    // (The one the hunters brought down, lying where it fell till it is carried off.)
    const down = games[i]?.down;
    if (down) {
      const o = next();
      o.species = h.species;
      o.x = down.x;
      o.z = down.z;
      o.yaw = down.yaw;
      o.pose.gait = 0;
      o.pose.head = 0;
      o.pose.crouch = 1;
      o.pose.phase = 0;
      o.dead = true;
      o.herd = i;
      o.id = i * 1000 + 999;
      n++;
    }
  });
  // The hunters, a few paces apart, facing their way; the scavengers on their track.
  bands.forEach((b, i) => {
    // (They follow what they eat: gone with it. Z1.)
    if (through[day ? day.targets[i]! : b.p.herd] === null) return;
    const sp = fauna.species[b.p.species]!,
      toward = b.yaw,
      // (In the wild's day, what a band brought down lies where its run ended, and the band about it, till it is eaten.)
      killed =
        day && b.wild?.last?.kill && at! < b.wild.last.at + WILD_DAY.rush + WILD_DAY.carcass
          ? b.wild.last
          : null,
      about = !!killed && b.wild!.cycle === killed.day && b.wild!.phi >= 0.84;
    let prey = 0;
    if (killed && day) {
      const target = day.targets[i]!,
        h = fauna.herds[target]!,
        ground = still0(target),
        a = unit(b.p.key, killed.day, 7) * 2 * Math.PI,
        o = next();
      prey = fauna.species[h.species]!.reach;
      o.species = h.species;
      o.x = ground.x - 18 * Math.cos(a);
      o.z = ground.z - 18 * Math.sin(a);
      o.yaw = a;
      o.pose.gait = 0;
      o.pose.head = 0;
      o.pose.crouch = 1;
      o.pose.phase = 0;
      o.dead = true;
      o.herd = target;
      o.id = 800000 + i;
      keepOut(fauna.ground, o, prey);
      n++;
    }
    for (let j = 0; j < b.p.members; j++) {
      // Each keeps its own place in the band (fixed on the ground, so a turn is no jump).
      const o = next(),
        a = about
          ? (j * 2 * Math.PI) / b.p.members + unit(b.p.key, 0, 9) * 6.283
          : j * 2.399963 + unit(b.p.key, j, 9) * 6.283,
        r = about ? prey + sp.reach + 0.6 : j ? 6 + 2 * j : 0;
      o.species = b.p.species;
      o.id = 900000 + i * 100 + j;
      o.x = b.x + r * Math.cos(a);
      o.z = b.z + r * Math.sin(a);
      keepOut(fauna.ground, o, sp.reach);
      // (About its kill, each faces it.)
      o.yaw = about ? Math.atan2(-Math.cos(a), -Math.sin(a)) : toward;
      o.pose.gait = b.gait;
      o.pose.crouch = b.crouch;
      o.pose.head = b.head;
      o.pose.phase = s * strideOf(sp.body) * (b.gait === 2 ? 2.4 : 1) * 2 * Math.PI + i + j * 1.7;
      n++;
    }
  });
  // The beasts of the road's traffic, a few paces ahead of what they carry or draw.
  const road = fauna.road;
  if (road.species >= 0) {
    const sp = fauna.species[road.species]!,
      lead = road.kind === "cart" ? 6 : 3.5;
    for (let k = 0; k < road.count; k++) {
      const t = travellerAt(road.way, k, s, TRAFFIC_PACE[road.kind]),
        o = next();
      o.species = road.species;
      o.id = 950000 + k;
      o.x = t.x + Math.sin(t.yaw) * lead;
      o.z = t.z + Math.cos(t.yaw) * lead;
      o.yaw = t.yaw;
      o.pose.gait = 1;
      o.pose.head = 0.2;
      o.pose.crouch = 0;
      o.pose.phase = s * strideOf(sp.body) * 2 * Math.PI + k * 2.1;
      o.task = road.kind === "cart" ? 2 : 1;
      n++;
    }
  }
  // What is after the flock, against its herders; a beast at large about the town's edge when the flock is in, or where there is none (Z1).
  if (fauna.prowler && at !== undefined) {
    const after = fauna.prowler,
      sp = fauna.species[after.species]!,
      close = prowlAt(after.plan, at),
      a = (at / 86_400) * 2 * Math.PI * 3,
      now =
        close ??
        (after.known
          ? {
              x: Math.cos(a) * after.ring,
              z: Math.sin(a) * after.ring,
              yaw: Math.atan2(-Math.sin(a), Math.cos(a)),
              gait: 1 as const,
              head: 0.3,
              crouch: 0,
            }
          : null);
    if (now) {
      const o = next();
      o.species = after.species;
      o.id = 950000;
      o.x = now.x;
      o.z = now.z;
      o.yaw = now.yaw;
      o.size = after.known ? 1.6 : 1;
      o.pose.gait = now.gait;
      o.pose.head = now.head;
      o.pose.crouch = now.crouch;
      o.pose.phase = s * strideOf(sp.body) * 2 * Math.PI;
      keepOut(fauna.ground, o, sp.reach);
      n++;
    }
  }
  return n;
}

/** A bird now: where (metres), how high, which way, and its wings' beat (radians). */
export type BirdNow = {
  species: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  wing: number;
  /** Riding the air on still wings. */
  glide: boolean;
  big: boolean;
};

export function birdsAt(fauna: Fauna, s: number, out: BirdNow[]): number {
  fauna.birds.forEach((b, i) => {
    const a = s * b.speed + b.phase,
      o =
        out[i] ??
        (out[i] = { species: 0, x: 0, y: 0, z: 0, yaw: 0, wing: 0, glide: false, big: false });
    o.species = b.species;
    o.x = b.cx + b.r * Math.cos(a);
    o.z = b.cz + b.r * Math.sin(a);
    o.y = b.high + 3 * Math.sin(s * 0.5 + i);
    // Flying the circle's way (counter-clockwise seen from above).
    o.yaw = Math.atan2(-Math.sin(a), Math.cos(a));
    // Beating, then gliding a while: the big birds mostly glide.
    const beat = Math.sin(s * (b.big ? 3 : 9) + i * 1.9),
      glide = Math.sin(s * 0.7 + i) > (b.big ? -0.2 : 0.4);
    o.wing = glide ? 0.12 : 0.6 * beat;
    o.glide = glide;
    o.big = b.big;
  });
  return fauna.birds.length;
}

/** A fish now, if it is in the air: where (metres), how high, which way, its tip. */
export type FishNow = {
  species: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
};

export function fishAt(fauna: Fauna, s: number, out: FishNow[]): number {
  let n = 0;
  for (const f of fauna.fish) {
    const t = s / f.period + f.phase,
      c = Math.floor(t),
      // A leap takes a tenth of its while; the rest of the time it is under the water.
      q = (t - c) / 0.1;
    if (q >= 1) continue;
    const o = out[n] ?? (out[n] = { species: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }),
      yaw = f.yaw + c * 2.1,
      d = (q - 0.5) * 6;
    o.species = f.species;
    o.x = f.x + d * Math.sin(yaw);
    o.z = f.z + d * Math.cos(yaw);
    o.y = 5 * q * (1 - q);
    o.yaw = yaw;
    o.pitch = (q - 0.5) * 2.2 + Math.PI / 2;
    n++;
  }
  return n;
}

/** The wild's day as a layout is drawn by it (a town entered): each band at this moment, the herd each hunts, the night. */
type WildDayNow = {
  readonly bands: readonly (WildBandNow | null)[];
  readonly targets: readonly number[];
  /** How far into its night's lying up the wild is (0: up; 1: lying), coming on and going over twenty minutes. */
  readonly night: number;
};
const wildTargets = new WeakMap<Fauna, readonly number[]>();

/**
 * The herd each band hunts in the wild's day: a herd of the wild where any is drawn (the one it was laid out to hunt, or
 * the first of the game), never the town's flock unless nothing else is there: its herders keep that.
 */
export function wildTargetsOf(fauna: Fauna): readonly number[] {
  const known = wildTargets.get(fauna);
  if (known) return known;
  const isFlock = (i: number) => !!fauna.species[fauna.herds[i]!.species]?.flock,
    game = fauna.herds.findIndex(
      (h, i) =>
        !isFlock(i) &&
        ["grazer", "browser", "great beast"].includes(fauna.species[h.species]!.niche),
    ),
    out = fauna.packs.map((p) => (p.band && isFlock(p.herd) && game >= 0 ? game : p.herd));
  fauna.packs.forEach((p, k) => {
    if (p.follows >= 0) out[k] = out[p.follows]!;
  });
  wildTargets.set(fauna, out);
  return out;
}

function wildDayOf(fauna: Fauna, town: string, at: number): WildDayNow {
  const hour = (((at % 86_400) + 86_400) % 86_400) / 3600,
    [from, to] = WILD_DAY.night,
    ramp = 1 / 3,
    night = wildNight(at)
      ? Math.min(1, (hour >= from ? hour - from : hour + 24 - from) / ramp)
      : Math.max(0, 1 - (hour >= to ? hour - to : 24) / ramp);
  return {
    bands: fauna.packs.map((p) => (p.band ? wildBandAt(town, p.band, at) : null)),
    targets: wildTargetsOf(fauna),
    night,
  };
}

/** A hunting band of the wild's day as drawn about a town: which it is, of what, how many, and what it hunts. */
export type WildBandDrawn = {
  readonly pass?: NonNullable<PlanFauna["pass"]>;
  readonly pack: number;
  readonly band: string;
  readonly ref: string;
  readonly name: string;
  readonly members: number;
  readonly prey: { readonly ref: string; readonly name: string; readonly flock: boolean };
};

/** Use the same migration window as beastsAt, including when reading a past log entry. */
export function wildBandPresent(b: WildBandDrawn, at: number): boolean {
  return !b.pass || passAt(b.pass, ((at / 86_400) % 365) / 365) !== null;
}

/** The hunting bands drawn about a town whose days go by the wild's day. */
export function wildBandsOf(fauna: Fauna): WildBandDrawn[] {
  const targets = wildTargetsOf(fauna);
  return fauna.packs.flatMap((p, k) => {
    if (!p.band) return [];
    const sp = fauna.species[p.species]!,
      prey = fauna.species[fauna.herds[targets[k]!]!.species]!;
    return [
      {
        pack: k,
        band: p.band,
        pass: fauna.herds[targets[k]!]!.pass,
        ref: sp.ref,
        name: sp.name,
        members: p.members,
        prey: { ref: prey.ref, name: prey.name, flock: prey.flock },
      },
    ];
  });
}

const capital = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
/** A herd said by its kind ("the grey tapir herd"; the town's own flock). */
export const wildHerdWords = (sp: { name: string; flock: boolean }): string =>
  sp.flock ? "the town's flock" : `the ${sp.name} herd`;

/** How a beast stands in the web of eating about a town, for its mark and its card. */
export type WildRole = "hunter" | "prey" | "follower" | "kept" | "road";
export function wildRoleOf(sp: FaunaSpecies, b?: BeastNow): WildRole {
  if (b && b.task) return "road";
  if (sp.flock) return "kept";
  if (sp.niche === "hunter" || sp.niche === "small hunter") return "hunter";
  if (sp.niche === "scavenger") return "follower";
  return "prey";
}

/** A beast of the wild said, with how it stands in the web and whom it hunts or is hunted by here (their lineages). */
export type WildTold = WildSaid & { readonly role: WildRole; readonly with: readonly string[] };

/**
 * One of the beasts drawn about a town entered, said at the world's moment `at`: what it is at now and why, by the wild's
 * day (its band's own days; the bands that hunt its herd). Null: none such.
 */
export function wildSaidOf(fauna: Fauna, b: BeastNow, at: number, town: string): WildTold | null {
  const sp = fauna.species[b.species];
  if (!sp) return null;
  const role = wildRoleOf(sp, b),
    bands = wildBandsOf(fauna),
    targets = wildTargetsOf(fauna);
  if (b.id >= 950000) {
    if (sp.niche === "hunter" && fauna.prowler)
      return {
        role: "hunter",
        now: capital(doingOf(sp, b.pose)),
        why: "It is after the town's flock, and its herders stand against it",
        with: [],
      };
    return {
      role: "road",
      now: capital(doingOf(sp, b.pose, b.task)),
      why: "It works for the town",
      with: [],
    };
  }
  // (What a band brought down.)
  if (b.id >= 800000 && b.id < 900000) {
    const band = bands.find((x) => x.pack === b.id - 800000),
      last = band ? wildBandAt(town, band.band, at).last : null;
    return {
      role: "prey",
      now: "Lying where it was brought down",
      why:
        band && last
          ? `The ${band.name} band ran it down at ${wildClock(last.at)} and feeds on it`
          : "The hunters ran it down",
      with: band ? [band.ref] : [],
    };
  }
  if (b.id >= 900000) {
    const k = Math.floor((b.id - 900000) / 100),
      p = fauna.packs[k],
      band = bands.find((x) => x.pack === k);
    if (band)
      return {
        role,
        ...wildBandSaid(town, band.band, at, wildHerdWords(band.prey), band.prey.flock),
        with: [band.prey.ref],
      };
    const lead = p && p.follows >= 0 ? bands.find((x) => x.pack === p.follows) : undefined,
      prey = p ? fauna.species[fauna.herds[targets[k]!]!.species] : undefined;
    return {
      role,
      now: capital(
        lead && sp.niche === "scavenger"
          ? b.pose.gait
            ? "on its way after the hunters"
            : b.pose.head > 0.5
              ? "feeding on what the hunters left"
              : "watching the hunters from afar"
          : doingOf(sp, b.pose),
      ),
      why: lead
        ? `It lives on what the ${lead.name} band leaves of its kills`
        : prey
          ? `It hunts ${wildHerdWords(prey)}, about the fields' edges`
          : "It hunts the small game of the fields",
      with: lead ? [lead.ref] : prey ? [prey.ref] : [],
    };
  }
  const h = fauna.herds[b.herd];
  if (!h) return null;
  if (sp.flock)
    return {
      role: "kept",
      now: capital(doingOf(sp, b.pose)),
      why: "It is of the town's flock, kept by its herders",
      with: [],
    };
  const after: WildHunter[] = bands
      .filter((x) => targets[x.pack] === b.herd)
      .map((x) => ({ band: x.band, name: x.name, members: x.members })),
    lesser = fauna.packs
      .map((p, k) => ({ p, k }))
      .filter((x) => !x.p.band && x.p.follows < 0 && targets[x.k] === b.herd)
      .map((x) => fauna.species[x.p.species]!);
  if (!after.length && lesser.length)
    return {
      role,
      now: capital(doingOf(sp, b.pose)),
      why:
        b.pose.gait === 2
          ? `The ${lesser[0]!.name} darted at it`
          : `It feeds about the fields' edges; the ${lesser[0]!.name} hunts it there`,
      with: lesser.map((x) => x.ref),
    };
  const feeds =
    sp.niche === "browser"
      ? "Browsing at the wood's edge"
      : sp.niche === "seed-eater"
        ? "Pecking about the fields"
        : "Grazing";
  return {
    role,
    ...wildHerdSaid(
      town,
      after,
      at,
      b.pose.gait === 1 ? "Wandering with the herd" : feeds,
      !!h.pass,
    ),
    with: bands.filter((x) => targets[x.pack] === b.herd).map((x) => x.ref),
  };
}
