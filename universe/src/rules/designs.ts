// The design grammar (docs/architecture §22): everything built is one kernel. A
// Design is a set of components by role, each a *realization* — something a people
// know how to make, made of what their land gives. Its performance comes from its
// components by simple laws (a blade's shock grows with its metal's edge; a wall's
// warmth with its mass), and a doctrine — weights over the performance axes, drawn
// from the people's land and ways — picks each role's component greedily, with no
// search. v1 builds two kinds: the house a land's people live in, and the host a
// realm goes to war with; Phase 3 adds a third, the works a land's crafts are done in
// and what drives them.

import { dmath } from "../kernel/index.ts";
import { affordancesOf, type BodyPlan } from "./bodies.ts";
import { beam, firearm, firepowerOf, rangeAxisOf } from "./firearms.ts";
import { needsMet } from "./principles.ts";

export const MATERIALS = [
  "wood",
  "reed",
  "hide",
  "earth",
  "mud",
  "sod",
  "stone",
  "fired clay",
  "copper",
  "bronze",
  "iron",
  "steel",
  /** Fuels, at hand where a land digs or draws them, or has them in store. */
  "coal",
  "oil",
  /** The sea's (Phase 4 M40): coral of warm reefs, shell, kelp of cooler shelves. */
  "coral",
  "shell",
  "kelp",
  /** A body's own: its claws, its shell (Phase 4 M41). */
  "body",
  /** Steel cut and fitted at a works finer than a file can (Phase 53 M219): a gun's bolt, a hull. */
  "machined",
  /**
   * The kinds' own (Phase 56): an ice world's bedrock ice, a carbon world's carbide grit bound in
   * pitch, a sulfur world's grit bound with molten sulfur.
   */
  "ice",
  "pitch grit",
  "sulfur concrete",
  /** Crystal, cells and made limbs, turned out at a works its minds tend (Phase 66): a beam arm, a machine soldier. */
  "crystal",
  "set edge",
  "wound",
  "wound works",
] as const;
export type Material = (typeof MATERIALS)[number];

/** A material's worth in a blade or point (edge), in armour (guard), in a wall (mass), its lasting, and its cost. */
/** What a material is like: its edge, its guard, its mass, how long it lasts, what it costs. */
export type MaterialProps = {
  readonly edge: number;
  readonly guard: number;
  readonly mass: number;
  readonly lasting: number;
  readonly cost: number;
  readonly range?: number;
  readonly shock?: number;
};

export const MATERIAL: Readonly<Record<Material, MaterialProps>> = {
  wood: { edge: 0.15, guard: 0.1, mass: 0.35, lasting: 0.35, cost: 0.1 },
  reed: { edge: 0.05, guard: 0.08, mass: 0.15, lasting: 0.2, cost: 0.05 },
  hide: { edge: 0, guard: 0.15, mass: 0.1, lasting: 0.15, cost: 0.1 },
  earth: { edge: 0, guard: 0, mass: 0.7, lasting: 0.4, cost: 0.1 },
  /** Earth that sun-dries into brick: where it is warm and not too wet. */
  mud: { edge: 0, guard: 0, mass: 0.75, lasting: 0.5, cost: 0.1 },
  /** Turf: where grass grows thick in the cool and wet. */
  sod: { edge: 0, guard: 0, mass: 0.6, lasting: 0.45, cost: 0.08 },
  stone: { edge: 0.4, guard: 0, mass: 0.9, lasting: 0.95, cost: 0.5 },
  "fired clay": { edge: 0, guard: 0, mass: 0.75, lasting: 0.75, cost: 0.35 },
  copper: { edge: 0.5, guard: 0.3, mass: 0, lasting: 0.5, cost: 0.6 },
  bronze: { edge: 0.7, guard: 0.5, mass: 0, lasting: 0.7, cost: 0.8 },
  iron: { edge: 0.8, guard: 0.6, mass: 0, lasting: 0.75, cost: 0.5 },
  steel: { edge: 1, guard: 0.8, mass: 0, lasting: 0.9, cost: 0.7 },
  coal: { edge: 0, guard: 0, mass: 0, lasting: 0, cost: 0.2 },
  oil: { edge: 0, guard: 0, mass: 0, lasting: 0, cost: 0.3 },
  coral: { edge: 0.2, guard: 0.3, mass: 0.8, lasting: 0.9, cost: 0.2 },
  shell: { edge: 0.35, guard: 0.45, mass: 0.5, lasting: 0.7, cost: 0.1 },
  kelp: { edge: 0, guard: 0.05, mass: 0.2, lasting: 0.2, cost: 0.03 },
  body: { edge: 0, guard: 0, mass: 0, lasting: 1, cost: 0 },
  machined: { edge: 1, guard: 0.85, mass: 0, lasting: 0.95, cost: 0.9 },
  // (Ice as hard as rock in its world's cold; pitch and sulfur set hard and shed acid and water.)
  ice: { edge: 0.3, guard: 0.15, mass: 0.8, lasting: 0.75, cost: 0.1 },
  "pitch grit": { edge: 0, guard: 0, mass: 0.85, lasting: 0.85, cost: 0.25 },
  "sulfur concrete": { edge: 0, guard: 0, mass: 0.9, lasting: 0.9, cost: 0.3 },
  crystal: { edge: 1, guard: 0.9, mass: 0, lasting: 0.95, cost: 1 },
  // (What a world's means make, F1: figures stamped on the part; these are only what a page falls back to.)
  "set edge": { edge: 0.55, guard: 0.45, mass: 0, lasting: 0.5, cost: 0.25 },
  wound: { edge: 0.8, guard: 0, mass: 0, lasting: 0.5, cost: 0.2 },
  "wound works": { edge: 1, guard: 0.6, mass: 0, lasting: 0.7, cost: 0.5 },
};

/**
 * A host's axes. Firepower (Phase 53 M219): what its arms loose, against the rifle's (rules/firearms.ts);
 * breach: what carries it through a line dug in against that fire.
 */
export const HOST_AXES = [
  "shock",
  "reach",
  "range",
  "protection",
  "mobility",
  "cost",
  "firepower",
  "breach",
] as const;
export const HOUSE_AXES = [
  "warmth",
  "cool",
  "shedding",
  "lasting",
  "room",
  "mobile",
  /** Living many together; living up off the ground (Phase 4 M40). */
  "together",
  "high",
  "cost",
] as const;
export const WORKS_AXES = ["output", "lasting", "cost"] as const;
export type Axis =
  (typeof HOST_AXES)[number] | (typeof HOUSE_AXES)[number] | (typeof WORKS_AXES)[number];
export type Performance = Partial<Record<Axis, number>>;

export const HOST_ROLES = ["arm", "guard", "mount"] as const;
export const HOUSE_ROLES = ["walls", "roof", "form"] as const;
export const WORKS_ROLES = ["hall", "drive"] as const;
export type Role =
  (typeof HOST_ROLES)[number] | (typeof HOUSE_ROLES)[number] | (typeof WORKS_ROLES)[number];

export type Realization = {
  readonly id: string;
  readonly role: Role;
  /** Principles all of which must be known. */
  readonly needs: readonly string[];
  /** The bodies it is for alone (diggers burrow, the feathered nest; absent: any). */
  readonly fits?: (b: BodyPlan) => boolean;
  /** What it asks of any body that would use it (a grip for a spear; to be small enough to ride). */
  readonly asks?: (b: BodyPlan) => boolean;
  /** What it may be made of (the doctrine's best of those at hand is used). */
  readonly materials: readonly Material[];
  /** What else must be at hand besides (Phase 53 M219: oil for an armoured car's engine). */
  readonly with?: readonly Material[];
  /** Its words, made of a material: "bronze swords". */
  readonly words: (m: Material) => string;
  /**
   * What it does, made of a material — of that material as it was found and worked, where its
   * properties are given (Phase 52 M217: bog iron's softer edge, a master's keener one).
   */
  readonly does: (m: Material, x?: MaterialProps) => Performance;
};

const R = (
  id: string,
  role: Role,
  needs: string[],
  materials: Material[],
  words: (m: Material) => string,
  does: (m: Material, x?: MaterialProps) => Performance,
  fits?: (b: BodyPlan) => boolean,
  asks?: (b: BodyPlan) => boolean,
): Realization => ({
  id,
  role,
  needs,
  materials,
  words,
  does,
  ...(fits ? { fits } : {}),
  ...(asks ? { asks } : {}),
});

/** Bodies that dig; that live as a hive; the feathered; four-handed climbers; giants; the sea's. */
const digs = (b: BodyPlan) =>
    b.medium !== "water" && (b.manipulators === "claws" || b.manipulators === "mandibles"),
  hive = (b: BodyPlan) => b.social >= 0.9 && b.size < 100 && b.medium !== "water",
  feathered = (b: BodyPlan) => b.skin === "feathers",
  climbs = (b: BodyPlan) => b.manipulators === "hands" && b.limbs >= 4 && b.medium === "land",
  giant = (b: BodyPlan) => b.size >= 300,
  sea = (b: BodyPlan) => b.medium === "water",
  seaOrShore = (b: BodyPlan) => b.medium !== "land",
  // Axes and swords want hands (or arms) deft enough to wield them; a spear, a grip.
  wields = (b: BodyPlan) => affordancesOf(b).dexterity >= 0.6,
  grips = (b: BodyPlan) => affordancesOf(b).dexterity >= 0.5;

/** Materials only a world's means give. */
export const MEANS_MATERIALS: ReadonlySet<Material> = new Set<Material>([
  "set edge",
  "wound",
  "wound works",
]);
/** Bodies with no grip for a stock can bear what is strapped along a limb (a war elephant's tusk blades are the proof): F1. */
export const strapped = (b: BodyPlan) => b.medium !== "water" && affordancesOf(b).dexterity >= 0.4;
/** A wound gun, from its figures on its world. */
function woundGun(id: string, earthShock: number, cost: number, x?: MaterialProps): Performance {
  const f = firearm(id)!,
    range = x?.range ?? f.range,
    e = x?.shock ?? 1;
  return {
    shock: 0.3 + (earthShock - 0.3) * dmath.pow(e, 0.5),
    reach: 0.45,
    range: rangeAxisOf({ range }),
    firepower: firepowerOf({ rate: f.rate, range }),
    cost,
  };
}

/** A beam arm's performance from its physics (rules/firearms.ts). */
function beamArm(id: string, cost: number): Performance {
  const f = beam(id)!;
  return { shock: 0.95, reach: 0.45, range: rangeAxisOf(f), firepower: firepowerOf(f), cost };
}

/** A machined gun's performance from its physics (rules/firearms.ts): its range and firepower. */
function gun(id: string, cost: number): Performance {
  const f = firearm(id)!;
  return { shock: 0.95, reach: 0.45, range: rangeAxisOf(f), firepower: firepowerOf(f), cost };
}

export const REALIZATIONS: readonly Realization[] = [
  // The host: what it strikes with, what guards it, what carries it.
  R(
    "club",
    "arm",
    [],
    ["wood"],
    () => "clubs",
    () => ({ shock: 0.3, reach: 0.2, cost: 0.05 }),
  ),
  R(
    "spear",
    "arm",
    [],
    ["stone", "copper", "bronze", "iron", "steel"],
    (m) => (m === "stone" ? "stone-tipped spears" : `${m}-tipped spears`),
    (m, x = MATERIAL[m]) => ({
      shock: 0.3 + 0.35 * x.edge,
      reach: 0.6,
      cost: 0.05 + 0.2 * x.cost,
    }),
    undefined,
    grips,
  ),
  R(
    "axe",
    "arm",
    ["metalworking"],
    ["copper", "bronze", "iron", "steel"],
    (m) => `${m} axes`,
    (m, x = MATERIAL[m]) => ({
      shock: 0.35 + 0.5 * x.edge,
      reach: 0.3,
      cost: 0.1 + 0.3 * x.cost,
    }),
    undefined,
    wields,
  ),
  R(
    "sword",
    "arm",
    ["bronze|set-edges"],
    ["bronze", "iron", "steel", "set edge"],
    (m) => (m === "set edge" ? "long blades of set flakes" : `${m} swords`),
    (m, x = MATERIAL[m]) => ({
      shock: 0.4 + 0.6 * x.edge,
      reach: 0.35,
      cost: 0.2 + 0.4 * x.cost,
    }),
    undefined,
    wields,
  ),
  R(
    "bow",
    "arm",
    ["archery"],
    ["wood"],
    () => "bows",
    () => ({ shock: 0.15, range: 0.6, cost: 0.1 }),
  ),
  R(
    "horn-bow",
    "arm",
    ["archery", "tanning", "dairying"],
    ["hide"],
    () => "bows of horn and sinew",
    () => ({ shock: 0.2, range: 0.8, cost: 0.2 }),
  ),
  // Powder and shot (Phase 37 M188): a ball loosed farther and harder than any arrow, a
  // bayonet on its muzzle for the press; then the rifled barrel, truer and farther yet.
  R(
    "musket",
    "arm",
    ["firearms"],
    ["iron", "steel", "wound"],
    (m) => (m === "wound" ? "wound-barrel muskets" : "muskets"),
    (m, x = MATERIAL[m]) =>
      m === "wound"
        ? woundGun("musket", 0.76, 0.3, x)
        : {
            shock: 0.6 + 0.2 * x.edge,
            reach: 0.45,
            range: 0.85,
            cost: 0.25 + 0.2 * x.cost,
          },
    undefined,
    wields,
  ),
  R(
    "rifle",
    "arm",
    ["rifling"],
    ["steel", "wound"],
    (m) => (m === "wound" ? "wound-barrel rifles" : "rifles"),
    (m, x) =>
      m === "wound"
        ? woundGun("rifle", 0.95, 0.4, x)
        : { shock: 0.95, reach: 0.45, range: 1.15, cost: 0.4 },
    undefined,
    wields,
  ),
  // Later arms (Phase 53 M219): rifles fed from a magazine, then loading themselves, then firing
  // as long as the trigger is held — each from its physics (rules/firearms.ts), and each machined.
  R(
    "repeater",
    "arm",
    ["repeating-fire"],
    ["machined", "wound works"],
    (m) => (m === "wound works" ? "wound-barrel repeating rifles" : "repeating rifles"),
    (m, x) => (m === "wound works" ? woundGun("repeater", 0.95, 0.5, x) : gun("repeater", 0.5)),
    undefined,
    wields,
  ),
  R(
    "autoloader",
    "arm",
    ["self-loading"],
    ["machined", "wound works"],
    (m) => (m === "wound works" ? "wound-barrel self-loading rifles" : "self-loading rifles"),
    (m, x) => (m === "wound works" ? woundGun("autoloader", 0.95, 0.6, x) : gun("autoloader", 0.6)),
    undefined,
    wields,
  ),
  R(
    "automatic",
    "arm",
    ["automatic-fire"],
    ["machined", "wound works"],
    (m) => (m === "wound works" ? "wound-barrel machine guns" : "machine guns"),
    (m, x) => (m === "wound works" ? woundGun("automatic", 0.95, 0.8, x) : gun("automatic", 0.8)),
    undefined,
    wields,
  ),
  // A body's own weapons and guard, and the host of a people of the water.
  R(
    "claws",
    "arm",
    [],
    ["body"],
    () => "claws",
    () => ({ shock: 0.55, reach: 0.1, cost: 0 }),
    (b) => b.manipulators === "claws",
  ),
  R(
    "mandibles",
    "arm",
    [],
    ["body"],
    () => "mandibles",
    () => ({ shock: 0.55, reach: 0.05, cost: 0 }),
    (b) => b.manipulators === "mandibles",
  ),
  R(
    "tusks",
    "arm",
    [],
    ["body"],
    () => "tusks and trunks",
    () => ({ shock: 0.7, reach: 0.25, cost: 0 }),
    (b) => b.manipulators === "trunk",
  ),
  R(
    "grapple",
    "arm",
    [],
    ["body"],
    () => "grasping arms",
    () => ({ shock: 0.45, reach: 0.35, cost: 0 }),
    (b) => b.manipulators === "tentacles",
  ),
  R(
    "shell-darts",
    "arm",
    ["shell-craft"],
    ["shell"],
    () => "darts of shell",
    () => ({ shock: 0.15, range: 0.45, cost: 0.05 }),
    (b) => b.medium === "water",
  ),
  R(
    "own-shell",
    "guard",
    [],
    ["body"],
    () => "their own shells",
    () => ({ protection: 0.6, cost: 0 }),
    (b) => b.skin === "shell",
  ),
  R(
    "own-scales",
    "guard",
    [],
    ["body"],
    () => "their own scales",
    () => ({ protection: 0.35, cost: 0 }),
    (b) => b.skin === "scales",
  ),
  R(
    "shell-plates",
    "guard",
    ["shell-craft"],
    ["shell"],
    () => "plates of shell",
    () => ({ protection: 0.45, cost: 0.1 }),
    (b) => b.medium !== "land",
  ),
  R(
    "swimming",
    "mount",
    [],
    ["body"],
    () => "swimming",
    () => ({ mobility: 0.6 }),
    (b) => b.medium === "water",
  ),
  R(
    "bare",
    "guard",
    [],
    ["hide"],
    () => "no armour",
    () => ({}),
  ),
  R(
    "shield",
    "guard",
    [],
    ["hide", "reed", "wood"],
    (m) => (m === "reed" ? "wicker shields" : `${m} shields`),
    (m, x = MATERIAL[m]) => ({ protection: 0.05 + x.guard, cost: 0.03 }),
  ),
  R(
    "leather",
    "guard",
    ["tanning"],
    ["hide"],
    () => "leather armour",
    () => ({ protection: 0.3, cost: 0.1 }),
  ),
  R(
    "scale",
    "guard",
    ["bronze|bound-plates"],
    ["bronze", "iron", "set edge"],
    (m) => (m === "set edge" ? "plates of set flakes" : `${m} scale`),
    (m, x = MATERIAL[m]) => ({ protection: 0.1 + 0.6 * x.guard, cost: 0.2 + 0.3 * x.cost }),
  ),
  R(
    "mail",
    "guard",
    ["iron"],
    ["iron", "steel"],
    (m) => `${m} mail`,
    (m, x = MATERIAL[m]) => ({ protection: 0.2 + 0.6 * x.guard, cost: 0.3 + 0.3 * x.cost }),
  ),
  R(
    "plate",
    "guard",
    ["steel"],
    ["steel"],
    () => "steel plate",
    () => ({ protection: 0.85, mobility: -0.1, cost: 0.6 }),
  ),
  // (No plate stops a rifle's bullet: a steel helmet against what bursts overhead, Phase 53 M219.)
  R(
    "helmet",
    "guard",
    ["self-loading"],
    ["steel", "wound works"],
    (m) => (m === "steel" ? "steel helmets" : "helmets of wound fibre"),
    () => ({ protection: 0.7, cost: 0.35 }),
  ),
  R(
    "foot",
    "mount",
    [],
    ["hide"],
    () => "on foot",
    () => ({ mobility: 0.2 }),
    undefined,
    (b) => b.medium !== "water",
  ),
  R(
    "chariot",
    "mount",
    ["chariots"],
    ["wood"],
    () => "in chariots",
    () => ({ mobility: 0.55, shock: 0.15, cost: 0.35 }),
    undefined,
    (b) => b.size < 300,
  ),
  R(
    "horse",
    "mount",
    ["riding"],
    ["hide"],
    () => "on horseback",
    () => ({ mobility: 0.75, shock: 0.08, cost: 0.3 }),
    undefined,
    (b) => b.size < 300,
  ),
  R(
    "cavalry",
    "mount",
    ["cavalry"],
    ["hide"],
    () => "as horsemen in ranks",
    () => ({ mobility: 0.8, shock: 0.2, cost: 0.35 }),
    undefined,
    (b) => b.size < 300,
  ),
  // Machine guns in rolled steel on an oil engine (Phase 53 M219): through wire and over trenches.
  {
    ...R(
      "armoured",
      "mount",
      ["armoured-vehicles"],
      ["machined"],
      () => "with armoured cars",
      () => ({ mobility: 1.1, shock: 0.25, protection: 0.25, firepower: 1, breach: 1, cost: 0.6 }),
      undefined,
      (b) => b.medium !== "water",
    ),
    with: ["oil"],
  },

  // The house: its walls, its roof, its shape.
  R(
    "tent",
    "walls",
    [],
    ["hide"],
    () => "tents of hide",
    () => ({ warmth: 0.3, cool: 0.2, lasting: 0.1, room: 0.3, mobile: 1, cost: 0.08 }),
  ),
  R(
    "wattle",
    "walls",
    ["cultivation"],
    ["wood"],
    () => "wattle and daub",
    () => ({ warmth: 0.5, cool: 0.4, lasting: 0.4, room: 0.5, cost: 0.12 }),
  ),
  R(
    "timber",
    "walls",
    ["carpentry"],
    ["wood"],
    () => "timber",
    () => ({ warmth: 0.65, cool: 0.3, lasting: 0.6, room: 0.7, cost: 0.3 }),
  ),
  R(
    "mudbrick",
    "walls",
    ["cultivation"],
    ["mud"],
    () => "mud brick",
    () => ({ warmth: 0.5, cool: 0.85, lasting: 0.5, room: 0.6, cost: 0.12 }),
  ),
  R(
    "brick",
    "walls",
    ["pottery-wheel"],
    ["fired clay"],
    () => "fired brick",
    () => ({ warmth: 0.6, cool: 0.75, lasting: 0.8, room: 0.7, cost: 0.35 }),
  ),
  R(
    "stone",
    "walls",
    ["masonry"],
    ["stone"],
    () => "stone",
    () => ({ warmth: 0.7, cool: 0.8, lasting: 0.95, room: 0.7, cost: 0.5 }),
  ),
  R(
    "reef-walls",
    "walls",
    ["reef-building"],
    ["coral"],
    () => "reefs grown into walls",
    () => ({ warmth: 0.3, cool: 0.5, lasting: 0.95, room: 0.7, cost: 0.15 }),
    sea,
  ),
  R(
    "shell-walls",
    "walls",
    [],
    ["shell"],
    () => "walls of stacked shell",
    () => ({ warmth: 0.4, cool: 0.5, lasting: 0.6, room: 0.5, cost: 0.08 }),
    seaOrShore,
  ),
  R(
    "burrow",
    "walls",
    [],
    ["earth"],
    () => "burrows dug in the earth",
    () => ({ warmth: 0.7, cool: 0.8, lasting: 0.6, room: 0.4, cost: 0.03 }),
    digs,
  ),
  R(
    "thatch",
    "roof",
    [],
    ["reed"],
    () => "thatched roofs",
    () => ({ shedding: 0.75, warmth: 0.45, lasting: 0.3, cost: 0.08 }),
  ),
  R(
    "turf",
    "roof",
    [],
    ["sod"],
    () => "roofs of turf",
    () => ({ warmth: 0.85, shedding: 0.5, lasting: 0.45, cost: 0.08 }),
  ),
  R(
    "flat",
    "roof",
    ["cultivation"],
    ["mud"],
    () => "flat roofs of packed earth",
    // It keeps the heat out, and the rain in: where rain must be shed it is a poor roof.
    () => ({ cool: 0.7, shedding: -0.3, lasting: 0.4, room: 0.3, cost: 0.08 }),
  ),
  R(
    "tile",
    "roof",
    ["pottery-wheel"],
    ["fired clay"],
    () => "tiled roofs",
    () => ({ shedding: 0.9, lasting: 0.8, warmth: 0.4, cost: 0.3 }),
  ),
  R(
    "vault",
    "roof",
    ["arches"],
    ["stone", "fired clay"],
    () => "vaulted roofs",
    () => ({ lasting: 0.95, cool: 0.6, shedding: 0.5, room: 0.3, cost: 0.45 }),
  ),
  R(
    "kelp-canopy",
    "roof",
    [],
    ["kelp"],
    () => "canopies of woven kelp",
    () => ({ warmth: 0.15, lasting: 0.2, cost: 0.03 }),
    sea,
  ),
  R(
    "open",
    "roof",
    [],
    ["coral", "shell", "earth"],
    () => "open to the water above",
    () => ({ room: 0.1, cost: 0 }),
    sea,
  ),
  R(
    "mound",
    "roof",
    [],
    ["earth"],
    () => "mounds of earth over them",
    () => ({ shedding: 0.7, warmth: 0.6, lasting: 0.6, cost: 0.03 }),
    digs,
  ),
  R(
    "round",
    "form",
    [],
    ["earth"],
    () => "round",
    () => ({ room: 0.35, warmth: 0.15, cost: 0.05 }),
  ),
  R(
    "long",
    "form",
    ["cultivation"],
    ["wood"],
    () => "long",
    () => ({ room: 0.65, warmth: 0.25, cost: 0.15 }),
  ),
  R(
    "court",
    "form",
    ["cultivation"],
    ["mud", "fired clay", "stone"],
    () => "built around courtyards",
    () => ({ room: 0.6, cool: 0.5, cost: 0.3 }),
  ),
  R(
    "warren",
    "form",
    [],
    ["coral", "shell", "earth"],
    () => "warrens of many chambers",
    () => ({ room: 0.5, together: 0.9, warmth: 0.2, cost: 0.05 }),
    (b) => sea(b) || digs(b),
  ),
  R(
    "shell-tower",
    "form",
    ["reef-building"],
    ["coral", "shell"],
    () => "towers rising toward the light",
    () => ({ room: 0.7, high: 0.8, together: 0.5, cost: 0.3 }),
    sea,
  ),
  R(
    "hive",
    "form",
    ["cultivation"],
    ["earth", "mud"],
    () => "great hives of a thousand cells",
    () => ({ room: 0.6, together: 1, warmth: 0.4, cost: 0.15 }),
    hive,
  ),
  R(
    "nest",
    "form",
    [],
    ["reed", "wood"],
    () => "raised nests",
    () => ({ room: 0.35, high: 0.6, warmth: 0.3, cost: 0.05 }),
    feathered,
  ),
  R(
    "tree-house",
    "form",
    [],
    ["wood"],
    () => "on platforms in the trees",
    () => ({ room: 0.4, high: 1, cool: 0.3, cost: 0.06 }),
    climbs,
  ),
  R(
    "great-hall",
    "form",
    ["cultivation"],
    ["wood", "stone", "mud", "fired clay"],
    () => "great halls with high doors",
    () => ({ room: 1, together: 0.5, cost: 0.35 }),
    giant,
  ),
  // The works: the hall the crafts are done in, and what drives them.
  R(
    "workshop",
    "hall",
    [],
    ["wood", "mud", "fired clay", "stone", "coral", "shell"],
    (m) => `workshops of ${m === "fired clay" ? "brick" : m}`,
    (m) => ({
      output: 0.1,
      lasting: MATERIAL[m].lasting * 0.5,
      cost: 0.05 + 0.1 * MATERIAL[m].cost,
    }),
  ),
  R(
    "mill-house",
    "hall",
    ["mills"],
    ["wood", "stone"],
    (m) => `mill-houses of ${m}`,
    (m) => ({
      output: 0.25,
      lasting: MATERIAL[m].lasting * 0.6,
      cost: 0.1 + 0.15 * MATERIAL[m].cost,
    }),
  ),
  R(
    "factory",
    "hall",
    ["factories"],
    ["fired clay", "stone", "iron"],
    (m) => `${m === "fired clay" ? "brick" : m} factories with tall chimneys`,
    (m) => ({
      output: 0.5,
      lasting: MATERIAL[m].lasting * 0.8,
      cost: 0.2 + 0.2 * MATERIAL[m].cost,
    }),
  ),
  R(
    "steel-hall",
    "hall",
    ["electricity", "steel"],
    ["steel"],
    () => "steel-framed works halls",
    () => ({ output: 0.7, lasting: 0.8, cost: 0.35 }),
  ),
  R(
    "hands",
    "drive",
    [],
    ["wood"],
    () => "worked by hand",
    () => ({ output: 0.1, cost: 0 }),
  ),
  R(
    "wheel-and-sail",
    "drive",
    ["mills"],
    ["wood"],
    () => "driven by wind and water",
    () => ({ output: 0.3, cost: 0.1 }),
  ),
  R(
    "steam",
    "drive",
    ["steam-engine"],
    ["coal"],
    () => "driven by steam engines fired with coal",
    (m) => ({ output: 0.7, cost: 0.15 + MATERIAL[m].cost }),
  ),
  R(
    "electric",
    "drive",
    ["electricity"],
    ["coal", "oil"],
    (m) => `run by electric motors, their power raised with ${m}`,
    (m) => ({ output: 0.9, cost: 0.2 + MATERIAL[m].cost }),
  ),
  R(
    "current-turbines",
    "drive",
    ["current-mills"],
    ["steel", "iron", "stone", "earth"],
    () => "turned by turbines the tides drive",
    () => ({ output: 0.8, cost: 0.2 }),
  ),
  R(
    "vent-engines",
    "drive",
    ["vent-heat"],
    ["steel", "iron", "stone", "earth"],
    () => "driven by the heat of the vents",
    () => ({ output: 0.85, cost: 0.2 }),
  ),
  R(
    "oil-engine",
    "drive",
    ["engines"],
    ["oil"],
    () => "driven by engines that burn oil",
    (m) => ({ output: 0.8, cost: 0.15 + MATERIAL[m].cost }),
  ),
  // Sealed halls on another world and ships between the stars: no fuel to dig, no wind or
  // river — their works run on the atom's power (only such lands may build it).
  R(
    "sealed-power",
    "drive",
    ["habitats", "nuclear-drive"],
    ["steel", "iron", "stone", "earth"],
    () => "run by electric motors, their power raised by the atom",
    () => ({ output: 0.85, cost: 0.3 }),
  ),
  // The kinds' own (Phase 56): walls of ice blocks set with water that freezes, of carbide grit
  // bound in pitch, of sulfur concrete; and works driven by the kinds' engines, where nothing burns.
  R(
    "ice-walls",
    "walls",
    ["ice-working"],
    ["ice"],
    () => "blocks of ice",
    () => ({ warmth: 0.55, cool: 0.9, lasting: 0.8, room: 0.65, cost: 0.12 }),
  ),
  R(
    "pitch-walls",
    "walls",
    ["pitch-ware"],
    ["pitch grit"],
    () => "carbide grit bound in pitch",
    () => ({ warmth: 0.6, cool: 0.6, lasting: 0.85, room: 0.7, cost: 0.25 }),
  ),
  R(
    "sulfur-walls",
    "walls",
    ["sulfur-concrete"],
    ["sulfur concrete"],
    () => "sulfur concrete",
    () => ({ warmth: 0.6, cool: 0.75, lasting: 0.9, room: 0.7, cost: 0.3 }),
  ),
  R(
    "sun-engine",
    "drive",
    ["sun-engines"],
    ["stone", "earth"],
    () => "driven by engines the sun's heat drives, gathered in mirrors",
    () => ({ output: 0.75, cost: 0.15 }),
  ),
  R(
    "ground-heat",
    "drive",
    ["heat-engines"],
    ["stone", "earth"],
    () => "driven by engines run between the ground's heat and the cold",
    () => ({ output: 0.75, cost: 0.15 }),
  ),
  R(
    "acetylene-engine",
    "drive",
    ["cold-chemistry"],
    ["stone", "earth"],
    () => "driven by engines that join acetylene with hydrogen",
    () => ({ output: 0.8, cost: 0.2 }),
  ),
  // Ages past ours (Phase 66): works run on a flame held in a bottle; arms of burning light, a people of
  // the water's beam the blue-green that water lets pass; plate driven by what it wears, soldiers of made
  // limbs among the living. Last, so that every other keeps its place.
  R(
    "fusion-flame",
    "drive",
    ["fusion-power"],
    ["steel", "iron", "stone", "earth", "ice", "coral", "shell"],
    () => "run on a fusion flame held in a bottle",
    () => ({ output: 1.1, cost: 0.25 }),
  ),
  R(
    "beam-rifle",
    "arm",
    ["beam-arms"],
    ["crystal"],
    () => "beam rifles",
    () => beamArm("beam-rifle", 0.7),
    (b) => b.medium !== "water",
    wields,
  ),
  R(
    "beam-lance",
    "arm",
    ["beam-arms"],
    ["crystal"],
    () => "beam lances",
    () => beamArm("beam-lance", 0.6),
    (b) => b.medium === "water",
  ),
  R(
    "driven-plate",
    "guard",
    ["machine-soldiers"],
    ["crystal"],
    () => "driven plate",
    () => ({ protection: 1.1, mobility: 0.1, cost: 0.6 }),
  ),
  R(
    "machine-host",
    "mount",
    ["machine-soldiers"],
    ["crystal"],
    () => "with machine soldiers among them",
    () => ({ mobility: 1, shock: 0.4, protection: 0.3, firepower: 1.5, breach: 1.5, cost: 0.7 }),
  ),
  // A people of the water's (F1): a long dart driven by gas in a tube (supercavitating darts are real); then sound, which carries in water.
  R(
    "gas-dart",
    "arm",
    ["gas-darts"],
    ["wound"],
    () => "long darts driven by gas",
    (_m, x) => ({
      shock: x?.shock ?? 0.6,
      range: rangeAxisOf({ range: x?.range ?? 30 }),
      reach: 0.3,
      cost: 0.3,
    }),
    sea,
  ),
  R(
    "sound-lance",
    "arm",
    ["sound-lances"],
    ["wound works"],
    () => "lances of sound",
    (_m, x) => ({
      shock: x?.shock ?? 0.8,
      range: rangeAxisOf({ range: x?.range ?? 120 }),
      reach: 0.3,
      firepower: firepowerOf({ rate: 30, range: x?.range ?? 120 }),
      cost: 0.55,
    }),
    sea,
  ),
];

/** Drives only sealed lands (halls on another world, ships between the stars) may build. */
export const SEALED_DRIVES: readonly string[] = ["sealed-power"];
/** Drives sealed lands cannot build: the open air's wind and water. */
export const OPEN_AIR_DRIVES: readonly string[] = ["wheel-and-sail"];

/** Weights over the performance axes: what a people want of what they build. */
export type Doctrine = Partial<Record<Axis, number>>;

export type PartHere = {
  readonly edge?: number;
  readonly guard?: number;
  readonly range?: number;
  readonly shock?: number;
};
export type Part = {
  readonly role: Role;
  readonly id: string;
  readonly material: Material;
  readonly here?: PartHere;
};

/** Whether a host's arms are of burning light (Phase 66). */
/**
 * Why a body cannot bear arms of light, where it cannot: a rifle of them asks the grip a rifle does, and only
 * those of the water have a lance (null: it can). What a people grew it fights on with (Phase 66).
 */
export function noBeamGrip(b: BodyPlan): string | null {
  const bears = ["beam-rifle", "beam-lance"].some((id) => {
    const r = realization(id);
    return (!r.fits || r.fits(b)) && (!r.asks || r.asks(b));
  });
  return bears
    ? null
    : `A beam rifle wants a grip its people's ${b.manipulators === "trunk" ? "trunks" : b.manipulators} do not have: their hosts fight on with what they grew.`;
}

export function hasBeams(parts: readonly { readonly id: string }[]): boolean {
  return parts.some((p) => beam(p.id) !== undefined);
}

/** Whether a host marches on made limbs (Phase 66). */
export function hasMachineHost(parts: readonly { readonly id: string }[]): boolean {
  return parts.some((p) => p.id === "machine-host");
}

/** The value of a performance under a doctrine (cost counts against). */
export function worth(does: Performance, doctrine: Doctrine): number {
  let v = 0;
  // (Its axes in the order they were set, as Object.entries gives them, without the list of pairs: weighed for every material
  // of every realization of every role, each design made.)
  for (const axis in does) {
    const x = does[axis as Axis]!;
    v += (axis === "cost" ? -1 : 1) * (doctrine[axis as Axis] ?? 0) * x;
  }
  return v;
}

/**
 * Build a design: for each role, of the realizations whose principles are known and one
 * of whose materials is at hand, the one the doctrine values most (ties: the order of
 * the grammar, then of its materials). Greedy, role by role, no search. (`keep`: the parts
 * of a design already made, each kept while it can still be made unless another is better
 * by more than `margin` of its worth — Phase 52 M217.)
 */
export function compose(
  roles: readonly Role[],
  knows: (principle: string) => boolean,
  has: (m: Material) => boolean,
  doctrine: Doctrine,
  body?: BodyPlan,
  /** Which realizations this place may build at all (by id); all by default. */
  allow: (realization: string) => boolean = () => true,
  keep: readonly Part[] = [],
  margin = 0,
  /** What a world's means give a means-material here (F1): its figures, stamped on the part; null where it is not to be had. */
  here?: (id: string, m: Material) => PartHere | null,
): Part[] {
  const parts: Part[] = [];
  for (const role of roles) {
    // (The best so far by what it is, its part made once at the end: a part and its holder were made for each better one.)
    let bestId: string | null = null,
      bestM: Material | null = null,
      bestLocal: PartHere | null = null,
      bestValue = 0,
      kept: number | null = null;
    const had = keep.find((p) => p.role === role);
    for (const r of REALIZATIONS) {
      if (r.role !== role || !allow(r.id) || !needsMet(r, knows)) continue;
      // A realization for particular bodies is for those alone; one that asks something
      // of a body is for the bodies that can.
      if (r.fits && !(body && r.fits(body))) continue;
      const gripped = !r.asks || !body || r.asks(body);
      if (r.with && !r.with.every(has)) continue;
      for (const m of r.materials) {
        if (!has(m)) continue;
        const local = MEANS_MATERIALS.has(m) ? (here?.(r.id, m) ?? null) : null;
        if (MEANS_MATERIALS.has(m) && !local) continue;
        if (!gripped && !(local && body && strapped(body))) continue;
        const value = worth(r.does(m, local ? { ...MATERIAL[m], ...local } : undefined), doctrine);
        if (had && had.id === r.id && had.material === m) kept = value;
        if (bestId === null || value > bestValue + 1e-12) {
          bestId = r.id;
          bestM = m;
          bestLocal = local;
          bestValue = value;
        }
      }
    }
    if (bestId === null) continue;
    // (What it has, while it can still be made, gives way only to what is better by the margin.)
    if (had && kept !== null && bestValue - kept <= margin * Math.abs(kept)) parts.push(had);
    else
      parts.push(
        bestLocal
          ? { role, id: bestId, material: bestM!, here: bestLocal }
          : { role, id: bestId, material: bestM! },
      );
  }
  return parts;
}

/**
 * A design's performance: the sum of its parts'. (`props`: each part's material as it was found and
 * worked, where it differs from the usual — Phase 52 M217; left out, the usual.)
 */
export function performanceOf(
  parts: readonly Part[],
  props?: (p: Part) => MaterialProps | undefined,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of parts) {
    const does = realization(p.id).does(
      p.material,
      props?.(p) ?? (p.here ? { ...MATERIAL[p.material], ...p.here } : undefined),
    );
    // (In the order Object.entries gives them, without the list of pairs.)
    for (const axis in does) out[axis] = (out[axis] ?? 0) + does[axis as Axis]!;
  }
  return out;
}

export function realization(id: string): Realization {
  const r = REALIZATION_BY_ID.get(id);
  if (!r) throw new Error(`no realization ${id}`);
  return r;
}
/** The table by id (the first of an id, as a search of it finds): asked for every part of every host weighed, thrice a weighing. */
const REALIZATION_BY_ID = new Map<string, Realization>();
for (const r of REALIZATIONS) if (!REALIZATION_BY_ID.has(r.id)) REALIZATION_BY_ID.set(r.id, r);

/**
 * How much stronger a host fights than one with clubs, bare and on foot. (`props`: its parts'
 * materials as they were found and worked, Phase 52 M217.)
 */
export function hostPower(
  parts: readonly Part[],
  props?: (p: Part) => MaterialProps | undefined,
): number {
  const p = performanceOf(parts, props);
  return (
    1 +
    1.0 * ((p.shock ?? 0) - 0.3) +
    0.6 * (p.range ?? 0) +
    0.9 * (p.protection ?? 0) +
    0.5 * ((p.mobility ?? 0) - 0.2) +
    // What its arms loose (Phase 53 M219): each doubling of the rifle's rounds-by-metres counts less.
    ((p.firepower ?? 0) > 0 ? 0.5 * dmath.log1p(p.firepower!) : 0)
  );
}

/** One part of a design in words: "bronze swords", "leather armour", "on foot". */
export function partWords(p: Part): string {
  return realization(p.id).words(p.material);
}

/** A design in words: "bronze swords and leather armour, on foot"; "mud brick, flat roofs of packed earth, built around courtyards". */
export function designWords(parts: readonly Part[]): string {
  const say = (role: Role) => {
    const p = parts.find((x) => x.role === role);
    return p ? realization(p.id).words(p.material) : "";
  };
  if (parts.some((p) => p.role === "arm")) {
    const guard = parts.find((p) => p.role === "guard");
    return `${say("arm")}${guard && guard.id !== "bare" ? ` and ${say("guard")}` : ""}, ${say("mount")}`;
  }
  if (parts.some((p) => p.role === "hall"))
    return [say("hall"), say("drive")].filter(Boolean).join(", ");
  if (parts.some((p) => p.id === "tent")) return "tents of hide";
  const form = say("form"),
    roof = parts.find((x) => x.role === "roof");
  // Round and long houses say so first; other forms follow ("built around courtyards").
  const before = form === "round" || form === "long" ? `${form} ` : "",
    after = form && !before ? `, ${form}` : "";
  return `${before}houses of ${say("walls")}${roof?.id === "open" ? ", open to the water above" : roof ? ` with ${say("roof")}` : ""}${after}`;
}

/** How steep a roof is, in degrees, by its kind and the rain it sheds. */
export function roofPitch(roof: string, rain: number): number {
  if (roof === "flat") return 3;
  if (roof === "vault") return 12;
  if (roof === "turf") return 30;
  if (roof === "tile") return Math.min(45, 25 + rain / 100);
  return Math.min(55, 35 + rain / 120);
}
