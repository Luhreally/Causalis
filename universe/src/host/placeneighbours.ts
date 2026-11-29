// Town to town (town mode, U15; asked 2026-11-29: "can i see town to town, or like regional brawls set up how it is in that
// game too where i can see the reactions of shocked civillians too?"). Classic set its towns against each other by its own
// doctrine of conquest (game/sections/42a-conflict-drama.js: raids between rival towns) and drew the timid fleeing them
// (21-perception-behavior.js). Here nothing between towns is made up: what stands between a town and another is what its
// world reckons, read as it stands, and lived only where the town is entered.
//
// What the world gives. It keeps no regard between one town and another. What stands between two towns is what stands
// between their realms (sim/diplomacy: what each thinks of the other, term by term, a pact; sim/war: a war between them,
// its battles fought in the town's land; sim/war/ties.ts and bonds: a league, an oath, a marriage; sim/war/occupation.ts: a
// land held by force, and the realm it was torn from), between their lands (sim/economy markets: the trade between them,
// by road), and between their lands' crews and gangs (sim/order/underworld: the group that holds each land and a war
// between two of them; the federations of a realm's street gangs and the rival federation set against one). Its
// neighbours are the other towns of its land, the greatest town of each land bordering it, and the market towns of the
// lands its land trades with, each read once a month at the most.
//
// What is lived of it. Raiders: the world's only raids on a town are those of a land risen against the realm that holds it
// by force, falling once a year on the soldiers posted there (sim/war/raids.ts), at the town's gate already as "fought, not
// asked" (host/placegate.ts). On their hour they are seen coming up the town's road (view/gatefolk.ts), and the town raises
// its alarm: those about do by their own nature, as those who see a fight do (host/placefight.ts): the timid and the young
// run indoors, the less bold keep back, the bold gather toward the gate, and those standing to arms go to it; all of them
// afraid for a few days, the less bold the more. The answers open to it are its own orders already (shut the gate, stand to
// arms, post those under arms at the walls), and keeping the young indoors while they are at the gate (TOWN_AREAS: U16's
// areas). What the raid cost is the world's own tally, told. The fight at the walls (U17: host/placesquads.ts, through
// WALLS) is fought as they come: the squads at the gate or the walls meet them there, and who of the town falls, so many
// as the world counts of it, is by where each stands.
// A brawl at the market: on the day a caravan comes from a town it stands against as rivals, at war or at feud (and only
// then), those of the town at the market as the caravan sets out its wares meet those come with it; one who cannot abide
// that town's folk (their realms' regard, held as the town's own, deepened by what passed between them) and bold enough
// comes to blows with one of them, as two of the town who cannot abide each other do (host/place.ts meetDay's own odds):
// several pairs at once at the most as many as came. Each is fought as a fight in the street is (host/placefight.ts fight,
// the other one come: FightVisitor), with those about seeing it and doing by their nature; it deepens the town's regard of
// that town's folk, and is a case before its justice. A killing of the town by a crew or gang at feud with the other town's
// (host/placekilling.ts: of the group that holds its land, or the rival federation) is that feud's: its kin carry the grudge
// against that town, and the town's regard deepens.
// All of it is worked at the day's turn (the day's raiders and caravans set to their hour; the killings read) and at the
// hour; never in a tick of anyone's. Turned off (placeTownsOn(false); tools/place-ab.ts PLACE_TOWNS=off), nothing of town to
// town is lived in the town, as before U15. Nothing reaches the world: its relations, wars and tallies are its own.
import {
  DAY,
  HOUR,
  MONTH,
  YEAR,
  hashString,
  type Ref,
  type Stream,
  type World,
} from "../kernel/index.ts";
import {
  PLACE_FIGHT_DOES,
  PLACE_STANDINGS,
  placeFrayRef,
  placeNeighboursRef,
  placePersonRef,
  placeRaidRef,
  type PlaceBetween,
  type PlaceFight,
  type PlaceFightDoes,
  type PlaceFightWitness,
  type PlaceInspectFight,
  type PlaceInspectNeighbours,
  type PlaceInspectRaid,
  type PlaceNeighbour,
  type PlaceRaidAnswer,
  type PlaceRaidWalls,
  type PlaceStanding,
  type PlaceVisit,
} from "../bridge/index.ts";
import { GOODS, GROUP_KINDS } from "../rules/index.ts";
import {
  RIVALRY,
  WAY,
  boundTo,
  cultureOf,
  diplomacyOf,
  groupsIn,
  homePlanet,
  managedOf,
  marketsOf,
  occupationOf,
  politiesOf,
  populationContext,
  realmName,
  relationRef,
  underworldOf,
  warsOf,
  type Settlement,
} from "../sim/index.ts";
import { isProvinceWorld } from "../gen/index.ts";
import { groupWords } from "../causal/index.ts";
import type { QueryHandler } from "./host.ts";
import {
  ANSWER,
  AT,
  BRAWL_BOLD,
  HAP,
  PLACE_FIGHT_WAYS as W,
  QUARREL_ODDS,
  RAID_STAYS,
  RIVAL_AT,
  THOUGHT,
  TOWN_HOOKS,
  VERDICT,
  gateShut,
  leans,
  marketLot,
  placeIndexOf,
  placeDangerOn,
  placeNote,
  placeTemper,
  placesOf,
  type Place,
  type PlaceFought,
  type PlaceFrayed,
  type PlaceRaided,
  type PlaceTowns,
} from "./place.ts";
import { GATE_ICON, GATE_WHO, gateKey, gateLine, gateOn, type GateArrival } from "./placegate.ts";
import {
  FIGHT_END,
  FIGHT_TIE,
  TOWNS_DRAWN,
  fight,
  placeAbout,
  placePointOf,
  type FightVisitor,
} from "./placefight.ts";
import { PLAN_FIGHTS, lotWords, placeDay, placeNamed, placeWho } from "./placeplan.ts";

/** The draws of a brawl at the market and of those come with a caravan: on a stream no registry holds. */
const TOWN_DRAW: Stream = Object.freeze({
  tag: "place.towns",
  version: 1,
  salt: hashString("place.towns#1", 0x7a1c5e93),
});

/** The most neighbours told: of its own land, of the lands bordering it, and down its land's trade roads. */
const LAND_MOST = 4,
  BORDER_MOST = 6,
  ROAD_MOST = 3;
/** What a town's people think of another's folk at the worst: their realms at war (est.). */
const AT_WAR = -100;
/**
 * What the town's people think of another town's folk where their lands' crews or gangs are at feud, at the most (est.:
 * as low as two realms that are rivals, the feud taken up in the street).
 */
const FEUD_REGARD = -45;
/** How far a brawl at the market deepens a town's regard of the other's folk, and a killing of the feud between them (est.). */
const FRAY_DEEPENS = -5,
  BLOOD_DEEPENS = -10;
/** The grudge the kin of one killed in a feud between two towns carry against the other (est.: as a killing's, host/placekilling.ts). */
const BLOOD_GRUDGE = -40;
/** The most grudges a town keeps (three numbers each): the shallowest let go first. */
const GRUDGES_MOST = 300;
/** How long after a caravan comes to the gate it has set out its wares at the market (s, est.: its walk in, and unloading). */
const SET_OUT = HOUR;
/** How young one is a child, who runs indoors and never comes to blows (years, est.: as a fight's). */
const CHILD = 15;
/** The most of the town drawn doing anything as raiders come (the nearest the square, where the road comes in). */
const RAID_SEEN_MOST = 16;
/** The fear raiders seen coming bring (mood): those about who saw it, and the rest who heard the alarm (est.). */
const RAID_FEAR_SEEN = -6,
  RAID_FEAR_HEARD = -3;
/** How long before their hour raiders are seen on the road (s); they stand at the gate RAID_STAYS from it (host/place.ts). */
const RAID_SEEN_BEFORE = 10 * 60;
/** How many raids and brawls a place keeps the account of. */
const KEPT_MOST = 20;
/** Raiders drawn coming up the road, at the most (view/gatefolk.ts draws a dozen in all). */
const RAIDERS_DRAWN = 6;
/** The most of a caravan drawn (host/placevisitors.ts DRAWN_MOST's): the most pairs a brawl can have. */
const CARAVAN_DRAWN = 4;
/**
 * What waits on an hour (Place.towns.due): raiders coming, a caravan of a town it stands against at its market; and (U17)
 * the fight at the walls over (its third number the raid's moment, not a party's place).
 */
const TOWN_DUE = { raid: 1, fray: 2, fall: 3 } as const;
/** A raid's answers standing as it came (PlaceRaided.answers' bits). */
export const ANSWERED = { gate: 1, arms: 2, walls: 4 } as const;
/** The standings at which those come from a town may come to blows at its market. */
const AGAINST: ReadonlySet<PlaceStanding> = new Set(["war", "feud", "rivals"]);

/**
 * U16's allowed areas, set where they are loaded (host/placeareas.ts): whether the town's young are kept indoors now, and
 * so whether they can be kept so as raiders come. Absent: no area can be set, and the answer is said to wait on them.
 */
export const TOWN_AREAS: { indoors: ((world: World, place: Place) => boolean) | null } = {
  indoors: null,
};

/**
 * U17's fight at the walls, set where it is loaded (host/placesquads.ts) and turned on: begun as raiders are seen at the
 * gate (`begin`: `fall`, the look tools' own count for a raid they brought); set to end at its hour (`due`, here: when, and
 * the raid's moment); over (`end`); drawn (`drawn`); and on a raid's page (`page`). Absent: no fight at the walls, as before.
 */
export const WALLS: {
  begin: ((world: World, place: Place, r: PlaceRaided, fall?: number) => void) | null;
  due: ((place: Place, at: number, raid: number) => void) | null;
  end: ((world: World, place: Place, raid: number) => void) | null;
  drawn: ((world: World, place: Place, r: PlaceRaided) => PlaceFight | null) | null;
  page:
    | ((world: World, place: Place, r: PlaceRaided | null, t: number) => PlaceRaidWalls | null)
    | null;
} = {
  begin: null,
  due: (place, at, raid) => townsOf(place).due.push(at, TOWN_DUE.fall, raid),
  end: null,
  drawn: null,
  page: null,
};

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const signed = (x: number): string => `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(Math.round(x))}`;
const clockWords = (t: number): string => {
  const s = ((t % DAY) + DAY) % DAY;
  return `${Math.floor(s / HOUR)}:${String(Math.floor((s % HOUR) / 60)).padStart(2, "0")}`;
};
const draw = (world: World, place: Place, id: number, day: number, k: number): number =>
  world.rng.unit(TOWN_DRAW, place.key ^ id, day, k);

/** Whether the place lives town to town (the switch: placeTownsOn). */
let townsOn = true;

/**
 * U15's switch: town to town lived in the town (true, the game's way), or nothing of it, as before U15 (false:
 * tools/place-ab.ts PLACE_TOWNS=off, to show that what moves a town against one before U15 is this alone). Its
 * neighbours' page reads the world either way.
 */
export function placeTownsOn(on: boolean): void {
  townsOn = on;
  TOWN_HOOKS.day = on ? townsDay : null;
  TOWN_HOOKS.due = on ? townsDue : null;
  TOWNS_DRAWN.of = on ? townsDrawn : null;
  // (Their people drawn by the plan whoever else is: else a raid met among those it leaves out is seen by no one.)
  PLAN_FIGHTS.of = on ? townsDrawn : null;
}

// —— The neighbours, read off the world ————————————————————————————————————————————————————————————————————————

/** A neighbour as read: who and where, its realm, how it stands, what stands between, and its realms' regard as held. */
export type NeighbourRead = {
  readonly ref: string;
  readonly name: string;
  readonly cell: number;
  readonly people: number;
  readonly by: "land" | "border" | "road";
  readonly realm: string | null;
  readonly standing: PlaceStanding;
  readonly between: readonly PlaceBetween[];
  /** What the town's people think of its folk before anything passed between the two towns (-100 … 100). */
  readonly base: number;
  /** Units a year of goods its land sends the town's land, and takes from it. */
  readonly brings: number;
  readonly takes: number;
};

const READ = new WeakMap<Place, { key: number; list: NeighbourRead[] }>();

/** A land's market town, else its greatest peopled: what its trade comes to, and what it is named by. */
function hubOf(world: World, cell: number): Settlement | undefined {
  const towns = populationContext(world)
    .settlements.seenIn(cell)
    .filter((x) => x.population > 0);
  return (
    towns.find((x) => x.market !== null) ??
    [...towns].sort((a, b) => b.population - a.population || (a.ref < b.ref ? -1 : 1))[0]
  );
}

/**
 * The towns near a town and how each stands to it, as its world reckons them (cached until the month turns): the other
 * towns of its land, the greatest town of each land bordering it, the market towns of the lands its land trades with.
 */
export function neighboursOf(world: World, place: Place): NeighbourRead[] {
  const key = Math.floor(world.now / MONTH),
    was = READ.get(place);
  if (was && was.key === key) return was.list;
  const ctx = populationContext(world),
    cell = place.cell,
    seen = new Set<string>([place.town]),
    picked: { s: Settlement; by: NeighbourRead["by"] }[] = [];
  const byPeople = (a: Settlement, b: Settlement) =>
    b.population - a.population || (a.ref < b.ref ? -1 : 1);
  // Its own land's other towns, the greatest first.
  for (const s of ctx.settlements
    .seenIn(cell)
    .filter((x) => x.population > 0 && !seen.has(x.ref))
    .sort(byPeople)
    .slice(0, LAND_MOST)) {
    seen.add(s.ref);
    picked.push({ s, by: "land" });
  }
  // The greatest town of each land bordering it.
  const g = homePlanet(world).generated,
    border: Settlement[] = [];
  if (isProvinceWorld(g))
    for (let k = g.grid.offsets[cell]!; k < g.grid.offsets[cell + 1]!; k++) {
      const s = hubOf(world, g.grid.neighbours[k]!);
      if (s && !seen.has(s.ref)) {
        seen.add(s.ref);
        border.push(s);
      }
    }
  for (const s of border.sort(byPeople).slice(0, BORDER_MOST)) picked.push({ s, by: "border" });
  // What passes between its land and each other, both ways (units a year): its trade roads.
  const flows = new Map<number, { brings: number; takes: number; goods: Map<number, number> }>();
  for (const f of marketsOf(world).flows) {
    const other = f.to === cell ? f.from : f.from === cell ? f.to : -1;
    if (other < 0 || other === cell) continue;
    let x = flows.get(other);
    if (!x) flows.set(other, (x = { brings: 0, takes: 0, goods: new Map() }));
    if (f.to === cell) {
      x.brings += f.count;
      x.goods.set(f.good, (x.goods.get(f.good) ?? 0) + f.count);
    } else x.takes += f.count;
  }
  const roads = [...flows.entries()]
    .filter(([c, x]) => x.brings + x.takes >= 0.5 && c !== cell)
    .sort((a, b) => b[1].brings + b[1].takes - (a[1].brings + a[1].takes) || a[0] - b[0]);
  let roadsTold = 0;
  for (const [c] of roads) {
    if (roadsTold >= ROAD_MOST) break;
    const s = hubOf(world, c);
    if (!s || seen.has(s.ref)) continue;
    seen.add(s.ref);
    picked.push({ s, by: "road" });
    roadsTold++;
  }
  const list = picked.map(({ s, by }) => readOne(world, place, s, by, flows.get(s.cell) ?? null));
  READ.set(place, { key, list });
  return list;
}

/** How one town stands to the town, as its world reckons it: each thing between them, said, with its page. */
function readOne(
  world: World,
  place: Place,
  s: Settlement,
  by: NeighbourRead["by"],
  flow: { brings: number; takes: number; goods: Map<number, number> } | null,
): NeighbourRead {
  const realms = politiesOf(world),
    R = realms.of(place.cell),
    Q = realms.of(s.cell),
    year = Math.floor(world.now / YEAR),
    between: PlaceBetween[] = [],
    add = (kind: PlaceStanding, icon: string, words: string, ref: string | null) =>
      between.push({ kind, icon, words, ref });
  let base = 0;
  if (R && Q && R !== Q) {
    // Their realms: at war, what each thinks of the other, a pact and the other bonds, a land held by force.
    const war = warsOf(world).between(R.ref, Q.ref);
    if (war) {
      const here = war.battles.filter((b) => b.land === place.cell).length;
      add(
        "war",
        "⚔️",
        `${realmName(R)} and ${realmName(Q)} are at war, since year ${war.declared}${here ? `: ${here} of its battles fought in this town's land` : ""}.`,
        war.event,
      );
    }
    const occ = occupationOf(world),
      held = occ?.of(place.cell),
      theirs = occ?.of(s.cell);
    if (held?.holder === Q.ref)
      add(
        "held",
        "⛓️",
        `${realmName(Q)} holds this town's land by force, since year ${held.since}.`,
        held.event,
      );
    if (held?.from === Q.ref) {
      const holder = realms.get(held.holder);
      add(
        "torn",
        "🏴",
        `This town's land was taken from ${realmName(Q)}${holder ? ` by ${realmName(holder)}` : ""}: those who rise in it for them fall on the soldiers posted here.`,
        held.event,
      );
    }
    if (theirs?.holder === R.ref)
      add(
        "held",
        "⛓️",
        `${realmName(R)} holds their land by force, since year ${theirs.since}.`,
        theirs.event,
      );
    let rel: ReturnType<ReturnType<typeof diplomacyOf>["get"]>;
    try {
      rel = diplomacyOf(world).get(R.ref, Q.ref);
    } catch {
      rel = undefined;
    }
    if (rel) {
      base = Math.round(100 * Math.max(-1, Math.min(1, rel.opinion)));
      const terms = [...rel.terms]
        .filter((t) => Math.abs(t.value) >= 0.02)
        .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
        .slice(0, 3)
        .map((t) => `${t.name} (${signed(100 * t.value)})`);
      if (rel.opinion < RIVALRY)
        add(
          "rivals",
          "😠",
          `Their realms are rivals: they think ill of each other (${signed(base)})${terms.length ? `, for ${terms.join(", ")}` : ""}.`,
          relationRef(R.ref, Q.ref),
        );
      if (rel.pact) add("bound", "🤝", "Their realms are sworn to a pact.", rel.pact);
    }
    for (const b of boundTo(world, R, year))
      if (b.realm === Q.ref && b.bond !== "pact")
        add(
          "bound",
          "🤝",
          b.bond === "overlord"
            ? `${realmName(Q)} is overlord of ${realmName(R)}.`
            : b.bond === "vassal"
              ? `${realmName(Q)} is sworn to ${realmName(R)}.`
              : b.bond === "league"
                ? "Their realms are of one league."
                : "Their realms' houses are joined by a marriage.",
          b.source,
        );
    if (war) base = AT_WAR;
  } else if (R && Q === R) add("realm", "🏳️", `Both are towns of ${realmName(R)}.`, R.ref);
  // Their lands' crews and gangs, where one realm's record holds both lands.
  const feud =
    R && Q === R && s.cell !== place.cell ? feudOf(world, R.ref, place.cell, s.cell) : [];
  for (const f of feud) {
    add("feud", "🗡️", f.words, f.ref);
    base = Math.min(base, FEUD_REGARD);
  }
  // Their lands' trade.
  if (flow && flow.brings + flow.takes >= 0.5) {
    const goods = [...flow.goods.entries()]
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, 2)
      .map(([g0]) => (GOODS[g0]?.name ?? "goods").toLowerCase());
    add(
      "trade",
      "🐫",
      `Their lands trade: ${units(flow.brings)} a year come from theirs${goods.length ? ` (${goods.join(" and ")} the most)` : ""}, ${units(flow.takes)} go to it.`,
      null,
    );
  }
  between.sort((a, b) => PLACE_STANDINGS.indexOf(a.kind) - PLACE_STANDINGS.indexOf(b.kind));
  return {
    ref: s.ref,
    name: s.name,
    cell: s.cell,
    people: Math.round(s.population),
    by,
    realm: Q ? realmName(Q) : null,
    standing: between[0]?.kind ?? "peace",
    between,
    base,
    brings: flow?.brings ?? 0,
    takes: flow?.takes ?? 0,
  };
}
const units = (n: number): string =>
  `${n >= 10 ? Math.round(n) : Math.round(n * 10) / 10} ${n === 1 ? "unit" : "units"}`;

/** The feuds between the crews and the gangs of two lands of one realm: the groups that hold each at war, rival federations. */
function feudOf(
  world: World,
  realm: Ref,
  here: number,
  there: number,
): { words: string; ref: string }[] {
  const v = underworldOf(world)?.of(realm);
  if (!v) return [];
  const out: { words: string; ref: string }[] = [],
    ga = groupsIn(world, here)?.group ?? null,
    gb = groupsIn(world, there)?.group ?? null;
  if (ga !== null && gb !== null && ga !== gb) {
    const war = v.wars.find(
      (w) => w.ended === null && ((w.a === ga && w.b === gb) || (w.a === gb && w.b === ga)),
    );
    const a = v.groups.find((g) => g.id === ga),
      b = v.groups.find((g) => g.id === gb);
    if (war && a && b)
      out.push({
        words: `Their crews are at war: ${groupWords(a.name, GROUP_KINDS[a.kind])} holds this town's land, ${groupWords(b.name, GROUP_KINDS[b.kind])} theirs.`,
        ref: `mob:${realm}:${b.event}`,
      });
  }
  for (const fa of v.feds) {
    if (!fa.towns.includes(here) || fa.rival === undefined) continue;
    const fb = v.feds.find((f) => f.id === fa.rival);
    if (!fb || !fb.towns.includes(there) || fa.towns.includes(there)) continue;
    out.push({
      words: `Their streets' gangs stand against each other: the ${fa.name} federation here, the ${fb.name} federation there.`,
      ref: `gfed:${realm}:${fb.event}`,
    });
  }
  return out;
}

/** The neighbour a land is of (its town among the neighbours read, else its market town read now; null: none peopled). */
export function neighbourOfLand(world: World, place: Place, cell: number): NeighbourRead | null {
  const list = neighboursOf(world, place),
    near =
      list.find((n) => n.cell === cell && n.by !== "land") ?? list.find((n) => n.cell === cell);
  if (near) return near;
  const s = hubOf(world, cell);
  return s && s.ref !== place.town ? readOne(world, place, s, "road", null) : null;
}

// —— What the town's people think of another's folk ————————————————————————————————————————————————————————————————

/** A town's place among those its people's regard is kept of (made where it is not). */
function townIndex(place: Place, n: { ref: string; name: string }): number {
  const t = townsOf(place),
    k = t.names.indexOf(n.ref);
  if (k >= 0) return k;
  t.names.push(n.ref);
  t.called.push(n.name);
  t.deep.push(0);
  return t.names.length - 1;
}
function townsOf(place: Place): PlaceTowns {
  return (place.towns ??= {
    names: [],
    called: [],
    deep: [],
    grudge: [],
    due: [],
    raids: [],
    frays: [],
    read: -1,
  });
}
/** One's own grudge against a town's folk (by their number; 0: none). */
function grudgeOf(place: Place, id: number, k: number): number {
  const g = place.towns?.grudge ?? [];
  for (let q = 0; q + 2 < g.length; q += 3) if (g[q] === id && g[q + 1] === k) return g[q + 2]!;
  return 0;
}
/** One's grudge against a town's folk deepened by so much (below 0). */
function grudgeBy(place: Place, id: number, k: number, by: number): void {
  const g = townsOf(place).grudge;
  for (let q = 0; q + 2 < g.length; q += 3)
    if (g[q] === id && g[q + 1] === k) {
      g[q + 2] = Math.max(-100, Math.min(0, g[q + 2]! + Math.round(by)));
      return;
    }
  if (Math.round(by) >= 0) return;
  g.push(id, k, Math.max(-100, Math.round(by)));
  if (g.length > GRUDGES_MOST * 3) {
    let at = 0;
    for (let q = 3; q + 2 < g.length; q += 3) if (g[q + 2]! > g[at + 2]!) at = q;
    g.splice(at, 3);
  }
}
/** What one of the town (by their place) thinks of a town's folk: their realms' regard, the town's deepened, their own. */
function regardOf(place: Place, i: number, k: number, base: number): number {
  return Math.max(
    -100,
    Math.min(100, base + (place.towns?.deep[k] ?? 0) + grudgeOf(place, place.people.id[i]!, k)),
  );
}
/** What the town's people think of a town's folk, as a whole: their realms' regard and what deepened it. */
function townRegard(place: Place, n: NeighbourRead): number {
  const k = place.towns?.names.indexOf(n.ref) ?? -1;
  return Math.max(-100, Math.min(100, n.base + (k >= 0 ? place.towns!.deep[k]! : 0)));
}

// —— At the day's turn, and at the hour ——————————————————————————————————————————————————————————————————————————

/** A town's day's raiders, and the caravans of towns it stands against, set to their hour; the day's killings read; ties fade. */
function townsDay(world: World, place: Place): void {
  const day = Math.floor(place.t / DAY);
  gateOn(world, place.town, place.cell, day).forEach((x, k) => {
    const at = x.day * DAY + x.hour * HOUR;
    if (x.kind === "raiders") townsOf(place).due.push(at, TOWN_DUE.raid, k);
    else if (x.kind === "caravan" && x.land !== undefined) {
      const n = neighbourOfLand(world, place, x.land);
      if (n && AGAINST.has(n.standing)) townsOf(place).due.push(at + SET_OUT, TOWN_DUE.fray, k);
    }
  });
  if (place.kills?.seen.length) feudsRead(world, place);
  // (What is not met again fades: a point a week toward nothing, as its people's ties do.)
  if (place.towns && day % 7 === 0) {
    const t = place.towns;
    for (let k = 0; k < t.deep.length; k++) if (t.deep[k]! < 0) t.deep[k]!++;
    for (let q = t.grudge.length - 3; q >= 0; q -= 3) {
      if (t.grudge[q + 2]! < 0) t.grudge[q + 2]!++;
      if (t.grudge[q + 2] === 0 || placeIndexOf(place, t.grudge[q]!) < 0) t.grudge.splice(q, 3);
    }
  }
}

/** Raiders or a caravan whose hour has come, met. */
function townsDue(world: World, place: Place): void {
  const d = place.towns!.due;
  for (let q = 0; q + 2 < d.length;) {
    if (place.t < d[q]!) {
      q += 3;
      continue;
    }
    const day = Math.floor(d[q]! / DAY),
      what = d[q + 1]!,
      k = d[q + 2]!;
    d.splice(q, 3);
    // (The fight at the walls over, U17: its raid by its moment.)
    if (what === TOWN_DUE.fall) {
      WALLS.end?.(world, place, k);
      continue;
    }
    const x = gateOn(world, place.town, place.cell, day)[k];
    if (!x) continue;
    if (what === TOWN_DUE.raid && x.kind === "raiders")
      raidNow(world, place, x, `${day}.${k}`, place.gates?.indexOf(gateLine(x)) ?? -1);
    else if (what === TOWN_DUE.fray && x.kind === "caravan")
      frayNow(world, place, x, `${day}.${k}`);
  }
}

/** The answers standing in a town now (ANSWERED's bits). */
function answersNow(world: World, place: Place): number {
  const m = managedOf(world)?.get(place.town);
  return (
    (gateShut(world, place) ? ANSWERED.gate : 0) |
    (m?.held.includes("muster") ? ANSWERED.arms : 0) |
    (m?.post === AT.walls ? ANSWERED.walls : 0)
  );
}

/**
 * Raiders seen coming up the town's road: the alarm raised; those about do by their own nature (the timid and the young run
 * indoors, the less bold keep back, the bold gather toward the gate, those standing to arms go to it), and all are afraid
 * for a few days. Kept, and told.
 */
export function raidNow(
  world: World,
  place: Place,
  x: { count: number; from: string; ref: string | null },
  party: string,
  line = -1,
  /** U17: the look tools' own count of the town's fallen, for a raid they brought (none of the world's behind it). */
  fall?: number,
): PlaceRaided {
  const p = place.people,
    t = place.t,
    m = managedOf(world)?.get(place.town),
    post = m?.post,
    about: { k: number; far: number }[] = [];
  for (let k = 0; k < p.n; k++) {
    if (!placeAbout(place, k)) continue;
    const at = placePointOf(world, place, k);
    about.push({ k, far: at ? Math.hypot(at.x, at.z) : Infinity });
  }
  about.sort((a, b) => a.far - b.far || a.k - b.k);
  const seen: number[] = [],
    saw = new Set<number>();
  for (const { k } of about.slice(0, RAID_SEEN_MOST)) {
    const T = placeTemper(place, k),
      grown = W.grown(world, place, k) && (t / DAY - p.born[k]!) / 365 >= CHILD,
      does: PlaceFightDoes =
        grown && W.armed(place, k)
          ? "guard"
          : !grown || T.bold < 0.35
            ? "flee"
            : T.bold < 0.55
              ? "back"
              : "watch",
      home = place.houses.home[p.house[k]!] ?? AT.square,
      felt = Math.round(RAID_FEAR_SEEN * leans(0.5 - T.bold / 2) * (does === "guard" ? 0.5 : 1));
    saw.add(k);
    seen.push(
      p.id[k]!,
      PLACE_FIGHT_DOES.indexOf(does),
      // (How soon: the bold and the watch at once, the rest as it dawns on them.)
      Math.round(
        does === "guard" || does === "watch" ? 2 + 4 * (1 - T.bold) : 3 + 8 * (1 - T.bold),
      ),
      does === "flee" ? home : does === "guard" ? (post ?? AT.square) : AT.square,
      FIGHT_TIE.none,
      felt,
      0,
      0,
    );
    W.remember(place, k, THOUGHT.raided, felt, 0);
  }
  // (The rest awake hear the alarm: afraid, the less.)
  for (const { k } of about)
    if (!saw.has(k))
      W.remember(
        place,
        k,
        THOUGHT.raided,
        Math.round(RAID_FEAR_HEARD * leans(0.5 - placeTemper(place, k).bold / 2)),
        0,
      );
  let at = line;
  if (at < 0) {
    const gates = (place.gates ??= []),
      l = `raiders|${x.from}|risen against the realm that holds the land|${x.ref ?? ""}`;
    at = gates.indexOf(l);
    if (at < 0) at = gates.push(l) - 1;
  }
  placeNote(place, HAP.raid, 0, at, x.count);
  const r: PlaceRaided = {
      t,
      party,
      count: x.count,
      from: x.from,
      event: x.ref ?? "",
      seen,
      answers: answersNow(world, place),
    },
    raids = townsOf(place).raids;
  raids.push(r);
  if (raids.length > KEPT_MOST) raids.splice(0, raids.length - KEPT_MOST);
  // (The fight at the walls, U17: the squads at the gate or the walls go to meet them.)
  WALLS.begin?.(world, place, r, fall);
  return r;
}

/** Of a caravan, one come with it (their place in it, from 0): their number in a fight's account, their boldness, might. */
function visitorOf(
  world: World,
  place: Place,
  cell: number,
  k: number,
  town: number,
  base: number,
  busy: ReadonlySet<number>,
): FightVisitor {
  const valour = cultureOf(world).get(cell)?.traits[WAY.valour] ?? 0.5,
    // (Half their land's way and half their own nature, as the town's own are: host/place.ts placeTemper.)
    bold = 0.5 * valour + 0.5 * draw(world, place, k + 1, Math.floor(place.t / DAY), 7);
  return {
    id: -1 - k,
    bold,
    // (Grown and in their prime, as those who go with a caravan are, est.)
    might: bold + 0.25,
    town,
    regard: (q) => regardOf(place, q, town, base),
    against: (q, by) => grudgeBy(place, place.people.id[q]!, town, by),
    busy: (q) => busy.has(q),
  };
}

/**
 * A caravan of a town the town stands against, at its market: those of the town there meet those come with it; one who
 * cannot abide that town's folk and bold enough comes to blows with one of them, as two of the town do (host/place.ts
 * meetDay's odds), several pairs at once at the most as many as came. Null: none came to blows.
 */
export function frayNow(
  world: World,
  place: Place,
  x: GateArrival,
  party: string,
  force = false,
): PlaceFrayed | null {
  const lot = marketLot(place);
  if (lot === null || x.land === undefined) return null;
  // (Turned away at the gate by your word, they never came in.)
  if (!force && place.answers?.get(gateKey(x)) === ANSWER.away) return null;
  const n = neighbourOfLand(world, place, x.land);
  if (!n || (!force && !AGAINST.has(n.standing))) return null;
  const p = place.people,
    day = Math.floor(place.t / DAY),
    town = townIndex(place, n),
    most = Math.max(1, Math.min(x.count, CARAVAN_DRAWN)),
    at: number[] = [],
    // (One at blows in a brawl begun this hour is in no other begun with it: so a line of the log is of one brawl.)
    fought = new Set<number>();
  for (const q of place.towns?.frays ?? [])
    if (q.t === place.t) for (const pr of q.pairs) fought.add(pr.a);
  for (let i = 0; i < p.n; i++)
    if (
      p.at[i] === lot &&
      !p.eta[i] &&
      !fought.has(p.id[i]!) &&
      placeAbout(place, i) &&
      W.grown(world, place, i) &&
      (place.t / DAY - p.born[i]!) / 365 >= CHILD
    )
      at.push(i);
  const pairs: PlaceFought[] = [],
    // (Those in a pair, and those who saw one, are not of another's: the town's at blows with them, or about them.)
    busy = new Set<number>(),
    fighters = at.filter((i) => {
      const v = visitorOf(world, place, x.land!, 0, town, n.base, busy),
        bold = (placeTemper(place, i).bold + v.bold) / 2,
        flare = draw(world, place, p.id[i]!, day, 11);
      return (
        force ||
        (regardOf(place, i, town, n.base) <= RIVAL_AT &&
          bold >= BRAWL_BOLD &&
          flare < QUARREL_ODDS * bold)
      );
    });
  for (const i of fighters) busy.add(i);
  for (const i of fighters) {
    if (pairs.length >= (force ? Math.min(2, most) : most)) break;
    const v = visitorOf(world, place, x.land, pairs.length, town, n.base, busy),
      f = fight(world, place, i, -1, false, null, v);
    for (let q = 0; q + 7 < f.seen.length; q += 8) {
      const s = placeIndexOf(place, f.seen[q]!);
      if (s >= 0) busy.add(s);
    }
    pairs.push(f);
  }
  if (!pairs.length) return null;
  const t = townsOf(place);
  t.deep[town] = Math.max(-100, t.deep[town]! + FRAY_DEEPENS);
  const fr: PlaceFrayed = { t: place.t, town, party, lot, pairs };
  t.frays.push(fr);
  if (t.frays.length > KEPT_MOST) t.frays.splice(0, t.frays.length - KEPT_MOST);
  return fr;
}

/**
 * The killings since last read that were of a feud between the town's crew or gangs and another town's (host/placekilling.ts:
 * of the group that holds the other's land, or the rival federation there): the kin of the one killed carry the grudge
 * against that town, and the town's regard of its folk deepens.
 */
export function feudsRead(world: World, place: Place): void {
  const kills = place.kills!.seen,
    from = place.towns?.read ?? -1,
    fresh = kills.filter((x) => x.t > from && x.group);
  if (!fresh.length) return;
  const feuds = neighboursOf(world, place).filter((n) => n.standing === "feud");
  if (feuds.length) {
    const p = place.people;
    for (const x of fresh) {
      const page = x.group.slice(x.group.indexOf("|") + 1),
        n = feuds.find((q) => q.between.some((b) => b.kind === "feud" && b.ref === page));
      if (!n) continue;
      const k = townIndex(place, n),
        t = place.towns!;
      t.deep[k] = Math.max(-100, t.deep[k]! + BLOOD_DEEPENS);
      for (let q = 0; q < p.n; q++)
        if (kinOfGone(place, q, x.b))
          grudgeBy(place, p.id[q]!, k, BLOOD_GRUDGE * leans(placeTemper(place, q).kin));
    }
  }
  townsOf(place).read = kills.at(-1)!.t;
}
/** Whether one of the town (by their place) was kin of one gone from it (by their number): their mate, parent or child. */
function kinOfGone(place: Place, q: number, id: number): boolean {
  const p = place.people;
  return p.mate[q] === id || p.mother[q] === id || p.father[q] === id;
}

// —— What the view draws ——————————————————————————————————————————————————————————————————————————————————————

/** A raid's party seen at the gate, and a forced one (the look tools'): when they come up the road and when they are gone. */
export function townVisits(world: World, place: Place): PlaceVisit[] {
  const out: PlaceVisit[] = [],
    today = Math.floor(place.t / DAY);
  for (const day of [today - 1, today, today + 1])
    gateOn(world, place.town, place.cell, day).forEach((x, k) => {
      if (x.kind !== "raiders") return;
      const t = x.day * DAY + x.hour * HOUR;
      if (t + RAID_STAYS <= place.t - HOUR) return;
      out.push(raidVisit(place, `${day}.${k}`, x.count, t));
    });
  for (const r of place.towns?.raids ?? [])
    if (r.party.startsWith("f") && r.t + RAID_STAYS > place.t - HOUR)
      out.push(raidVisit(place, r.party, r.count, r.t));
  for (const f of place.towns?.frays ?? [])
    if (f.party.startsWith("f") && f.t + 3 * HOUR > place.t - HOUR)
      out.push({
        id: f.party,
        ref: placeNeighboursRef(place.town, place.towns!.names[f.town]),
        kind: "caravan",
        icon: GATE_ICON.caravan,
        who: `Come from ${place.towns!.called[f.town] ?? "another town"}`,
        drawn: Math.max(...f.pairs.map((q) => -q.b), 1),
        at: f.t - SET_OUT,
        until: f.t + 3 * HOUR,
        lot: f.lot,
        turned: false,
        taken: false,
      });
  return out;
}
const raidVisit = (place: Place, party: string, count: number, t: number): PlaceVisit => ({
  id: party,
  ref: placeRaidRef(place.town, party),
  kind: "raiders",
  icon: GATE_ICON.raiders,
  who: GATE_WHO.raiders(count),
  drawn: Math.max(1, Math.min(count, RAIDERS_DRAWN)),
  at: t - RAID_SEEN_BEFORE,
  until: t + RAID_STAYS,
  lot: AT.square,
  // (They come to the town's edge, and no further: the fight at the walls, U17, draws them there.)
  turned: true,
  taken: false,
});

/** A fight's who saw it, read off its account (eight numbers each). */
function seenOf(seen: readonly number[]): {
  id: number;
  does: PlaceFightDoes;
  after: number;
  to: number;
  felt: number;
  ill: number;
  by: number;
  tie: number;
}[] {
  const out = [];
  for (let k = 0; k + 7 < seen.length; k += 8)
    out.push({
      id: seen[k]!,
      does: PLACE_FIGHT_DOES[seen[k + 1]!] ?? "watch",
      after: seen[k + 2]!,
      to: seen[k + 3]!,
      tie: seen[k + 4]!,
      felt: seen[k + 5]!,
      ill: seen[k + 6]!,
      by: seen[k + 7]!,
    });
  return out;
}

/** The raids and the market brawls of a town's last day, as fights for its view to draw (host/placefight.ts placeFights). */
function townsDrawn(world: World, place: Place): PlaceFight[] {
  const named = placeNamed(world, place),
    out: PlaceFight[] = [];
  for (const r of place.towns?.raids ?? []) {
    if (r.t < place.t - DAY) continue;
    out.push({
      ref: placeRaidRef(place.town, r.party),
      at: r.t,
      len: 10 * 60,
      lot: AT.square,
      a: 0,
      b: 0,
      down: 0,
      end: "spent",
      stopped: 10 * 60,
      seen: seenOf(r.seen).map((s) => ({ id: s.id, does: s.does, after: s.after, to: s.to })),
      words: `${GATE_WHO.raiders(r.count)} come up the road from ${r.from}, and the town raises its alarm`,
      raid: { visit: r.party },
    });
    // (The fight at the walls, U17.)
    const walls = WALLS.drawn?.(world, place, r);
    if (walls) out.push(walls);
  }
  for (const f of place.towns?.frays ?? []) {
    if (f.t < place.t - DAY) continue;
    f.pairs.forEach((q, k) =>
      out.push({
        ref: placeFrayRef(place.town, f.t, k, f.party),
        at: q.t,
        len: q.len,
        lot: q.lot,
        a: q.a,
        b: 0,
        down: q.down > 0 ? q.down : 0,
        end: (["spent", "parted", "down", "watch", "dead"] as const)[q.end] ?? "spent",
        stopped: q.stopped,
        seen: seenOf(q.seen).map((s) => ({ id: s.id, does: s.does, after: s.after, to: s.to })),
        words: `${named(q.a) ?? "One of the town"} comes to blows at the market with one come from ${place.towns!.called[f.town] ?? "another town"}`,
        visitor: { visit: f.party, k: -1 - q.b },
      }),
    );
  }
  return out;
}

// —— Pages ————————————————————————————————————————————————————————————————————————————————————————————————————

const STANDING_WORDS: Readonly<Record<PlaceStanding, readonly [string, string]>> = {
  war: ["⚔️", "At war"],
  feud: ["🗡️", "At feud"],
  rivals: ["😠", "Rivals"],
  held: ["⛓️", "Held by force"],
  torn: ["🏴", "Its land torn from theirs"],
  bound: ["🤝", "Bound to it"],
  trade: ["🐫", "Trading"],
  realm: ["🏳️", "Of its own realm"],
  peace: ["🕊️", "At peace"],
};
const BY_WORDS: Readonly<Record<NeighbourRead["by"], string>> = {
  land: "in this town's own land",
  border: "in a land bordering this town's",
  road: "down a trade road from this town's land",
};
/** What a town's people think of another's folk, said. */
const regardWords = (r: number): string =>
  r <= -60
    ? "cannot abide its folk"
    : r <= RIVAL_AT
      ? "think ill of its folk"
      : r < 0
        ? "think a little the worse of its folk"
        : r >= 30
          ? "think well of its folk"
          : "think nothing much of its folk either way";

/** The raids and market brawls a town has met, a line each with its page, the latest first (of one neighbour, with `of`). */
function metOf(
  world: World,
  place: Place,
  of: NeighbourRead | null,
): { words: string; ref: string }[] {
  const out: { t: number; words: string; ref: string }[] = [],
    t = place.towns,
    torn = (n: NeighbourRead) => n.between.some((b) => b.kind === "torn");
  for (const r of t?.raids ?? [])
    if (!of || torn(of))
      out.push({
        t: r.t,
        words: `🗡️ ${GATE_WHO.raiders(r.count)} from ${r.from}, ${placeDay(r.t)} at ${clockWords(r.t)}`,
        ref: placeRaidRef(place.town, r.party),
      });
  for (const f of t?.frays ?? [])
    if (!of || t!.names[f.town] === of.ref)
      out.push({
        t: f.t,
        words: `👊 A brawl at the market with those come from ${t!.called[f.town]}, ${placeDay(f.t)} at ${clockWords(f.t)}: ${f.pairs.length} ${f.pairs.length === 1 ? "pair" : "pairs"} at blows`,
        ref: placeFrayRef(place.town, f.t, 0, f.party),
      });
  return out.sort((a, b) => b.t - a.t).map(({ words, ref }) => ({ words, ref }));
}

/** A neighbour as its page tells it. */
function neighbourOf(world: World, place: Place, n: NeighbourRead): PlaceNeighbour {
  const r = townRegard(place, n),
    k = place.towns?.names.indexOf(n.ref) ?? -1,
    deep = k >= 0 ? place.towns!.deep[k]! : 0,
    [icon, word] = STANDING_WORDS[n.standing];
  return {
    ref: n.ref,
    name: n.name,
    people: n.people,
    by: n.by,
    where: `${cap(BY_WORDS[n.by])}; ${n.people.toLocaleString("en")} people${n.realm ? `, of ${n.realm}` : ""}`,
    realm: n.realm,
    standing: n.standing,
    icon,
    standingWords: word,
    between: n.between.length
      ? n.between
      : [
          {
            kind: "peace",
            icon: "🕊️",
            words: "Nothing its world reckons stands between them.",
            ref: null,
          },
        ],
    regard: `This town's people ${regardWords(r)} (${signed(r)})${
      deep < 0
        ? `: ${signed(deep)} of it from what passed between the two towns (blows at its market, blood between their crews)`
        : n.base !== 0
          ? ", as their realms think of each other"
          : ""
    }.`,
    regardOf: r,
    met: metOf(world, place, n),
    page: placeNeighboursRef(place.town, n.ref),
  };
}

/** A town's neighbours' page (U15), and opened on one of them (after a bar: its town's ref). */
export function placeNeighbours(world: World, place: Place, ref: string): PlaceInspectNeighbours {
  const bar = ref.indexOf("|"),
    want = bar >= 0 ? ref.slice(bar + 1) : null,
    list = neighboursOf(world, place).map((n) => neighbourOf(world, place, n)),
    opened = want ? (list.find((n) => n.ref === want) ?? null) : null,
    against = list.filter((n) => AGAINST.has(n.standing)).length;
  return {
    kind: "neighbours",
    // (The ref as asked: the inspector keeps only the page of the ref it asked for, the list or one of them opened.)
    ref,
    name: "Neighbours",
    icon: "🗺️",
    sub: `${list.length} ${list.length === 1 ? "town" : "towns"} near · ${against} it stands against`,
    words:
      "The towns near this one, as its world reckons them: the other towns of its land, the greatest town of each land bordering it, and the market towns of the lands its land trades with. What stands between it and each is its world's: their realms' regard, wars and bonds, their lands' trade, and their lands' crews and gangs.",
    neighbours: list,
    opened,
    met: metOf(world, place, null),
    unknown: [
      "Its world keeps no regard between one town and another: between two towns stands what stands between their realms, their lands and their lands' crews.",
      "The only raids its world makes on a town are those of a land risen against the realm that holds it by force, on the soldiers posted there. No town of its world raids another.",
      "Its world keeps no market day: a brawl at the market comes only on a day a caravan from a town it stands against as rivals, at war or at feud is at its market.",
    ],
  };
}

/** What each of the town did as raiders came, said. */
const RAID_DOES: Readonly<Record<string, readonly [string, string]>> = {
  flee: ["😱", "Ran indoors"],
  back: ["😨", "Kept back, afraid"],
  watch: ["👀", "Gathered toward the gate"],
  guard: ["🛡️", "Went to the gate under arms"],
};

/** A raid's party by its name at the gate: the world's ("<day>.<k>"), or one the look tools forced ("f…", kept only). */
function raidParty(
  world: World,
  place: Place,
  party: string,
): { x: { count: number; from: string; why: string; ref: string | null }; at: number } | null {
  const m = /^(\d+)\.(\d+)$/.exec(party);
  if (m) {
    const x = gateOn(world, place.town, place.cell, Number(m[1]))[Number(m[2])];
    return x && x.kind === "raiders" ? { x, at: x.day * DAY + x.hour * HOUR } : null;
  }
  const r = place.towns?.raids.find((q) => q.party === party);
  return r
    ? {
        x: {
          count: r.count,
          from: r.from,
          why: "risen against the realm that holds the land",
          ref: r.event || null,
        },
        at: r.t,
      }
    : null;
}

/** A raid's page (U15): who, whence, when and where; the alarm, what its people did; the answers; what it cost, as told. */
export function placeRaidPage(world: World, place: Place, ref: string): PlaceInspectRaid | null {
  // (Its party after the last colon; its fight at the walls' own ref, U17, ends "|walls".)
  const party = ref.slice(ref.lastIndexOf(":") + 1).split("|")[0]!,
    got = raidParty(world, place, party);
  if (!got) return null;
  const { x, at } = got,
    kept = place.towns?.raids.find((q) => q.party === party) ?? null,
    t = place.t,
    state: PlaceInspectRaid["state"] = t < at ? "coming" : t < at + RAID_STAYS ? "at" : "over",
    who = placeWho(world, place),
    named = placeNamed(world, place),
    m = managedOf(world)?.get(place.town),
    arms = !!m?.held.includes("muster"),
    torn = neighboursOf(world, place).find((n) => n.between.some((b) => b.kind === "torn")),
    seen = kept ? seenOf(kept.seen) : [];
  const witnesses: PlaceFightWitness[] = seen.map((s) => {
    const i = placeIndexOf(place, s.id),
      [icon, does] = RAID_DOES[s.does] ?? ["👀", "Saw them come"];
    return {
      id: s.id,
      name: named(s.id) ?? "One gone from the town",
      ref: i >= 0 ? who(i).ref : placePersonRef(place.town, s.id),
      icon,
      does: s.does === "guard" && s.to === AT.walls ? "Went to the walls under arms" : does,
      felt: `Afraid (mood ${signed(s.felt)}), for a few days.`,
      tie: "",
    };
  });
  const count = (d: string) => seen.filter((s) => s.does === d).length;
  const alarm: string[] = kept
    ? [
        `The alarm was raised at ${clockWords(kept.t)}, as they were seen coming up the road.`,
        seen.length
          ? `Of those about near the square: ${[
              count("flee") && `${count("flee")} ran indoors`,
              count("back") && `${count("back")} kept back`,
              count("watch") && `${count("watch")} gathered toward the gate`,
              count("guard") && `${count("guard")} went to it under arms`,
            ]
              .filter(Boolean)
              .join(", ")}. The rest who were awake heard it, and were afraid.`
          : "No one was about to see them: the town heard of it after.",
      ]
    : state === "coming"
      ? ["They are to come: the town raises its alarm as they are seen on its road."]
      : ["The town kept no account of its alarm: they came while it was not lived in full."];
  // The answers open to it: its own orders.
  const answers: PlaceRaidAnswer[] = [
    {
      key: "gate",
      icon: "🚪",
      label: gateShut(world, place) ? "The gate is shut" : "Shut the gate",
      words:
        "Shut to newcomers: those who come asking to live in the town are turned away while it is. Raiders are not asked at the gate: they are fought.",
      on: gateShut(world, place),
      order: { type: "place.gate", args: { shut: true } },
      undo: { type: "place.gate", args: { shut: null } },
      why: null,
    },
    {
      key: "arms",
      icon: "🛡️",
      label: arms ? "The town stands to arms" : "Stand to arms",
      words:
        "A share of its grown stand to arms (the call to arms on the Dangers sheet): they keep the guard's post, and go to the gate as raiders come.",
      on: arms,
      order: { type: "place.respond", args: { what: "muster", on: true } },
      undo: { type: "place.respond", args: { what: "muster", on: false } },
      why: null,
    },
    {
      key: "walls",
      icon: "🧱",
      label: m?.post === AT.walls ? "Under arms at the walls" : "Post them at the walls",
      words: "Those standing to arms keep their post at the walls' line, where the road comes in.",
      on: m?.post === AT.walls,
      order: arms ? { type: "place.post", args: { lot: AT.walls } } : null,
      undo: { type: "place.post", args: { lot: null } },
      why: arms ? null : "Stand the town to arms first: none are under arms to post.",
    },
    {
      key: "indoors",
      icon: "🏠",
      label: "Keep the young indoors",
      words:
        "The young kept within doors, their own home and nowhere else, while raiders are at the gate, and let go once they are gone and the fight at the walls is over (among the town's Allowed areas). The timid and the young run indoors of themselves.",
      on: !!TOWN_AREAS.indoors?.(world, place),
      // (U17: for as long as raiders are at the gate, a danger the town's areas know, and let go once it is over.)
      order:
        TOWN_AREAS.indoors && placeDangerOn(place, "raid")
          ? { type: "place.keep", args: { who: "young", area: -1, while: "raid" } }
          : null,
      undo: TOWN_AREAS.indoors
        ? { type: "place.keep", args: { who: "young", area: null, while: "raid" } }
        : null,
      why: !TOWN_AREAS.indoors
        ? "Not yet: it needs areas the town's people may be kept to, which cannot be set yet. The timid and the young run indoors of themselves."
        : placeDangerOn(place, "raid")
          ? null
          : state === "coming"
            ? "Not yet: the young can be kept indoors once raiders are at the gate, till they are gone."
            : "They are gone and the fight at the walls is over: there is nothing to keep the young indoors from.",
    },
  ];
  // What it came to, as the world's own tally tells it.
  const ev = x.ref ? world.events.get(x.ref as Ref) : undefined,
    data = ev?.data as
      | {
          a?: string;
          out?: number;
          posted?: number;
          dead?: [number, number];
          won?: boolean;
          group?: string;
          leader?: string;
        }
      | undefined,
    s = populationContext(world).settlements.get(place.town as Ref),
    all = populationContext(world).provinces.get(place.cell)?.total() ?? 0,
    share = s && all > 0 ? Math.min(1, s.population / all) : 0,
    went: string[] = [],
    cost: string[] = [];
  if (data?.dead) {
    const [posted, raiders] = data.dead;
    went.push(
      `${data.out ?? x.count} rose in its land${data.group ? `, ${data.group} under ${data.leader ?? "its leader"}` : ""}, and fell on the ${data.posted ?? "few"} soldiers ${data.a ?? "its holder"} posts there; ${x.count} of them came by this town.`,
      data.won
        ? "It cost the soldiers more than it cost them: the land is the harder against its holder for it."
        : "They were beaten off: it cost them more than the soldiers, and the land is the more cowed for it.",
    );
    const g = kept?.fight,
      over = !!g && (g.done || t >= g.at + g.len);
    cost.push(
      `${raiders} of those who rose fell, of whom ${g?.told ? g.toll : `about ${Math.round(raiders * share)}`} were of this town, as its share of its land's people.`,
      `${posted} of the soldiers posted in its land fell: they were of ${data.a ?? "its holder"}'s seat, not of this town.`,
      g?.told
        ? over
          ? g.fell.length
            ? `Those of the town who fell are named under The fight at the walls: who fell was by where each stood.`
            : "None of the town fell at its walls."
          : "Who of the town falls is by where each stands: those at the walls and the gate first, those kept indoors the last."
        : "Who of the town fell is not named: they are among its land's dead, and come in its land's count at the month's turn.",
    );
  } else if (kept)
    went.push("They came to its gate, and went: the town kept no tally of the fighting.");
  if (kept)
    cost.push(
      `${kept.seen.length ? `${kept.seen.length} saw them come; ` : ""}the town's people are afraid for a few days, the less bold the more.`,
    );
  const ans = kept?.answers ?? 0;
  if (kept)
    went.push(
      ans
        ? `As they came: ${[
            ans & ANSWERED.gate && "the gate was shut",
            ans & ANSWERED.arms && "the town stood to arms",
            ans & ANSWERED.walls && "those under arms were posted at the walls",
          ]
            .filter(Boolean)
            .join(", ")}.`
        : "As they came, no answer stood: the gate open, none standing to arms.",
    );
  return {
    kind: "raid",
    // (Under the ref asked where it is the fight at the walls', U17: else a page asked by it never came.)
    ref: ref.endsWith("|walls") ? ref : placeRaidRef(place.town, party),
    name: "Raiders at the gate",
    icon: "🗡️",
    sub: `${GATE_WHO.raiders(x.count)} from ${x.from}, ${placeDay(at)} at ${clockWords(at)}`,
    who: `${GATE_WHO.raiders(x.count)}, ${x.why}.`,
    from: {
      words: torn
        ? `From ${x.from}: its land was taken from them, and ${torn.name} is its town nearest this one.`
        : `From ${x.from}.`,
      ref: torn ? placeNeighboursRef(place.town, torn.ref) : null,
    },
    when: `${cap(placeDay(at))} at ${clockWords(at)}`,
    where: "Up the town's road to its gate, where the road comes in at the square's side",
    state,
    stateWords:
      state === "coming"
        ? `To come ${placeDay(at)} at ${clockWords(at)}: fought, not asked.`
        : state === "at"
          ? "At the gate now: the town's alarm raised."
          : "Gone: the raid is over.",
    lot: AT.square,
    alarm,
    seen: witnesses,
    answers,
    answerable: place.mode
      ? "The town is watched or run by its head: its answers are given by hand only."
      : null,
    went,
    cost,
    eventRef: x.ref,
    neighbours: placeNeighboursRef(place.town),
    // (The fight at the walls, U17: where its squads are kept.)
    walls: kept || state === "coming" ? (WALLS.page?.(world, place, kept, t) ?? null) : null,
  };
}

/**
 * A brawl at the market's page (U15), laid as a fight's page: those of the town and those come who came to blows, each pair;
 * where and when; how it went and why it came to it; who saw it; what it cost; the cases at the town's court.
 */
export function placeFrayPage(world: World, place: Place, ref: string): PlaceInspectFight | null {
  // (The party after "|", where the ref names it; else the first brawl begun then.)
  const bar = ref.lastIndexOf("|"),
    party = bar >= 0 ? ref.slice(bar + 1) : null,
    [t0, k0] = (bar >= 0 ? ref.slice(0, bar) : ref).split(":").slice(-2).map(Number) as [
      number,
      number,
    ];
  const f = place.towns?.frays.find((q) => q.t === t0 && (party === null || q.party === party));
  if (!f) return null;
  const tw = place.towns!,
    from = tw.called[f.town] ?? "another town",
    n = neighboursOf(world, place).find((q) => q.ref === tw.names[f.town]) ?? null,
    who = placeWho(world, place),
    named = placeNamed(world, place),
    name = (id: number) =>
      id < 0 ? `one come from ${from}` : (named(id) ?? "one gone from the town"),
    refOf = (id: number) => {
      const i = placeIndexOf(place, id);
      return i >= 0 ? who(i).ref : placePersonRef(place.town, id);
    },
    pairs = f.pairs,
    pick = pairs[Math.max(0, Math.min(pairs.length - 1, k0 || 0))]!,
    all = new Map<number, ReturnType<typeof seenOf>[number]>();
  for (const q of pairs) for (const s of seenOf(q.seen)) if (!all.has(s.id)) all.set(s.id, s);
  const two: PlaceInspectFight["two"][number][] = [];
  for (const q of [pick, ...pairs.filter((x) => x !== pick)]) {
    two.push({
      id: q.a,
      name: name(q.a),
      ref: refOf(q.a),
      words:
        q.down === q.a
          ? "Of the town: struck first, and was knocked down"
          : q.down < 0
            ? "Of the town: struck first, and knocked them down"
            : "Of the town: struck first",
    });
    two.push({
      id: -1,
      name: `One come with the caravan from ${from}`,
      ref: placeNeighboursRef(place.town, tw.names[f.town]),
      words:
        q.down < 0
          ? "Was knocked down"
          : q.down === q.a
            ? `Knocked ${name(q.a)} down`
            : "Struck back",
    });
  }
  const endWords = (q: PlaceFought): string =>
    q.end === FIGHT_END.parted
      ? `parted by those about after ${minutes(q.stopped)}`
      : q.end === FIGHT_END.watch
        ? `parted by the watch after ${minutes(q.stopped)}`
        : q.end === FIGHT_END.down
          ? `till ${q.down < 0 ? `the one come from ${from}` : name(q.down)} was knocked down`
          : `${minutes(q.len)}, till both were spent`;
  const went = [
    `A caravan from ${from} was at the market. ${n ? `${STANDING_WORDS[n.standing][1]}: ${n.between[0]?.words ?? ""}` : ""}`.trim(),
    `${pairs.length === 1 ? "One of the town" : `${pairs.length} of the town`} who cannot abide ${from}'s folk came to blows with those come from it.`,
    ...pairs.map((q) => `${cap(name(q.a))} fought one of them, ${endWords(q)}.`),
  ];
  const DOES: Readonly<Record<string, readonly [string, string]>> = {
    flee: ["😱", "Ran from it"],
    back: ["😨", "Stepped back from it, shocked"],
    watch: ["👀", "Stood to watch"],
    part: ["✋", "Stepped in to part them"],
    run: ["🏃", "Ran for the watch"],
    guard: ["🛡️", "Came as the watch"],
    tend: ["😢", "Went to the one struck down"],
  };
  const seen: PlaceFightWitness[] = [...all.values()].map((s) => ({
    id: s.id,
    name: name(s.id),
    ref: refOf(s.id),
    icon: DOES[s.does]?.[0] ?? "👀",
    does: DOES[s.does]?.[1] ?? "Saw it",
    felt:
      s.felt > 0
        ? `Glad to see ${from}'s folk take it (mood ${signed(s.felt)}).`
        : s.ill < 0
          ? `Upset by it (mood ${signed(s.felt)}); thinks the worse of ${from}'s folk (${signed(s.by)}).`
          : s.ill === -1
            ? `Disgusted at the disorder (mood ${signed(s.felt)}).`
            : `Upset by it (mood ${signed(s.felt)}).`,
    tie:
      s.tie === FIGHT_TIE.kinA
        ? "kin of one of the town in it"
        : s.tie === FIGHT_TIE.friendA
          ? "a friend of one of the town in it"
          : "",
  }));
  const brought = pairs.filter((q) => q.verdict >= 0),
    r = n ? townRegard(place, n) : null,
    cost = [
      pairs.some((q) => q.down)
        ? "Bruises, and one knocked down: no wound to lie abed for."
        : "Bruises only: no wound to lie abed for.",
      `Those of the town in it remember it, and think the worse of ${from}'s folk for it.`,
      `The town's people think the worse of ${from}'s folk for it (${signed(FRAY_DEEPENS)})${r !== null ? `: now ${signed(r)}` : ""}.`,
    ];
  const sore = [...all.values()].filter((s) => s.ill < 0).length;
  if (sore) cost.push(`${sore} who saw it think the worse of ${from}'s folk, and say so.`);
  const verdict = (v: number): string =>
    (v & 15) === VERDICT.fined
      ? "fined a week's food"
      : (v & 15) === VERDICT.death
        ? "put to death"
        : (v & 15) === VERDICT.labour
          ? "set to labour for a term"
          : (v & 15) === VERDICT.held
            ? "held for a term"
            : "let go";
  return {
    kind: "fight",
    // (The ref as asked, with or without its party: the inspector keeps only the page of the ref it asked for.)
    ref,
    name: "A brawl at the market",
    icon: "👊",
    sub: `With those come from ${from}, ${placeDay(f.t)} at ${clockWords(f.t)}`,
    two,
    where: `at the market, by the door of ${lotWords(place, f.lot)}`,
    lot: f.lot,
    when: `${placeDay(f.t)} at ${clockWords(f.t)}`,
    went,
    seen,
    cost,
    court: {
      words: brought.length
        ? `${brought.map((q) => `${cap(name(q.a))} was brought before the town's justice for it, and ${verdict(q.verdict)}`).join("; ")}.`
        : "None was brought before the town's justice: its court does not reach so far.",
      ref: brought[0] ? refOf(brought[0].a) : null,
    },
    kept: true,
  };
}
const minutes = (s: number): string =>
  s < 60
    ? `${Math.max(1, Math.round(s))} seconds`
    : `${Math.round(s / 60)} minute${Math.round(s / 60) === 1 ? "" : "s"}`;

// —— The look tools' ————————————————————————————————————————————————————————————————————————————————————————————

/**
 * The look tools only (tools/place-ui-look.ts): raiders brought to now, at the gate, so a raid can be watched in a town
 * whose land never rises: today's party where one comes, else one of the town's road (from the town it stands worst
 * with). Never asked by the game. False: town to town is not lived.
 */
export function placeRaidNow(world: World, place: Place, fall?: number): boolean {
  if (!townsOn) return false;
  const day = Math.floor(place.t / DAY),
    k = gateOn(world, place.town, place.cell, day).findIndex((x) => x.kind === "raiders"),
    x = k >= 0 ? gateOn(world, place.town, place.cell, day)[k]! : null;
  if (x && !place.towns?.raids.some((r) => r.party === `${day}.${k}`)) {
    raidNow(world, place, x, `${day}.${k}`);
    return true;
  }
  const worst = [...neighboursOf(world, place)].sort((a, b) => a.base - b.base)[0];
  // (U17: `fall`, how many of the town fall at its walls in it, the look tools' own: the world told no count of it.)
  raidNow(
    world,
    place,
    { count: 12, from: worst?.realm ?? worst?.name ?? "the hills", ref: null },
    `f${place.t}`,
    -1,
    fall,
  );
  return true;
}

/**
 * The look tools only: a brawl at the market brought to now, with those come from the town it stands worst with (a caravan
 * of theirs at the market: today's where one is, else one drawn there for it), two of the town at the market coming to
 * blows with them whatever they think. Never asked by the game. False: no market, or no one of the town to be there.
 */
export function placeFrayNow(world: World, place: Place): boolean {
  if (!townsOn) return false;
  const lot = marketLot(place),
    p = place.people;
  if (lot === null) return false;
  const list = neighboursOf(world, place),
    worst = [...list].sort(
      (a, b) =>
        a.base - b.base ||
        PLACE_STANDINGS.indexOf(a.standing) - PLACE_STANDINGS.indexOf(b.standing),
    )[0];
  if (!worst) return false;
  // (Two of the grown about brought to the market, where fewer are there not at blows already this hour: the look
  // tools' only.)
  const fought = new Set<number>();
  for (const q of place.towns?.frays ?? [])
    if (q.t === place.t) for (const pr of q.pairs) fought.add(pr.a);
  let there = 0;
  for (let i = 0; i < p.n; i++)
    if (p.at[i] === lot && !p.eta[i] && placeAbout(place, i) && !fought.has(p.id[i]!)) there++;
  for (let i = 0; i < p.n && there < 2; i++)
    if (
      placeAbout(place, i) &&
      !fought.has(p.id[i]!) &&
      W.grown(world, place, i) &&
      p.at[i] !== lot &&
      p.at[i] !== AT.walls
    ) {
      p.at[i] = p.to[i] = lot;
      p.eta[i] = p.trip[i] = 0;
      there++;
    }
  const x: GateArrival = {
    day: Math.floor(place.t / DAY),
    hour: 0,
    kind: "caravan",
    count: 4,
    from: worst.name,
    why: "bringing goods",
    ref: null,
    land: worst.cell,
  };
  // (Its party named by the hour and how many were brought in it, so two brought in one hour are each their own.)
  const brought = (place.towns?.frays ?? []).filter((q) => q.t === place.t).length;
  return !!frayNow(world, place, x, brought ? `f${place.t}.${brought}` : `f${place.t}`, true);
}

/**
 * A town's town-to-town askings (U15): `place.raidTry` { ref, fall?: how many of the town fall at its walls in it, U17 }
 * and `place.frayTry` { ref }, the look tools' only.
 */
export function placeTownQueries(): Readonly<Record<string, QueryHandler>> {
  const of = (world: World, args: unknown): Place | undefined => {
    const a = args as { ref?: unknown } | null;
    return typeof a?.ref === "string" ? placesOf(world)?.get(a.ref) : undefined;
  };
  return {
    "place.raidTry": (world, args) => {
      const place = of(world, args),
        fall = (args as { fall?: unknown } | null)?.fall;
      return place
        ? placeRaidNow(world, place, typeof fall === "number" ? fall : undefined)
        : false;
    },
    "place.frayTry": (world, args) => {
      const place = of(world, args);
      return place ? placeFrayNow(world, place) : false;
    },
  };
}

// (Town to town from the moment this is loaded: host/planet.ts loads it with the town mode's other readings.)
placeTownsOn(true);
