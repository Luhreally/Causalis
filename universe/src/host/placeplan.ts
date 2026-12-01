// A place as the page is told it (town mode, first slice): the town's plan with the place's own people for its people
// (those of the homes the plan draws, household by household, as many as the eye is given), and where each of them is
// tick by tick. Asking brings the place to the world's moment (host/place.ts advancePlace): the place is kept beside
// the world and is no part of its history, so asking moves nothing of it.
import { DAY, HOUR, MONTH, YEAR, hashString, type Ref, type World } from "../kernel/index.ts";
import { cradleTongue, personName, tongueName, tonguePersonName } from "../gen/index.ts";
import {
  CIVICS,
  FOODS,
  G,
  RECIPES,
  GOODS,
  HEAL_CARE,
  LESSON_RESPONSE,
  OCC,
  MEMBERS,
  limbShare,
  OCCUPATIONS,
  civic,
  type CivicKind,
  GAME_WORDS,
  LEISURE,
  gamesIn,
} from "../rules/index.ts";
import {
  ASK_PULL,
  HELD,
  MANAGED_TRADES,
  PRIO_FIRE_OWN,
  cultureOf,
  healthOf,
  homePlanet,
  kindBody,
  lifeOf,
  managedOf,
  mixOf,
  peopleNameOf,
  populationContext,
} from "../sim/index.ts";
import { figureBody } from "./folk.ts";
import { builtOf } from "./inspect/asks.ts";
import {
  placeLotRef,
  placePersonRef,
  placeGateRef,
  placeFightRef,
  placeKillingRef,
  placeFrayRef,
  placeRaidRef,
  PEOPLE_GROUPS,
  PEOPLE_ONLY,
  PEOPLE_SORTS,
  type PeopleGroup,
  type PeopleOnly,
  type PeopleSort,
  type PlacePeopleAsk,
  type PlaceDangersSheet,
  type PlaceFrame,
  type PlaceLogSheet,
  type PlaceNotice,
  type PlacePeopleSheet,
  type PlaceSiteRow,
  type PlaceStockRow,
  type PlaceStocksSheet,
  type PlaceHealerRow,
  type PlaceBillRow,
  type PlaceStoreTakes,
  type PlaceWorkSheet,
  type VillagePlan,
} from "../bridge/index.ts";
import { townLots } from "../bridge/index.ts";
import { HOME_MONTHS } from "../rules/index.ts";
import { townStuff } from "./chain.ts";
import type { QueryHandler } from "./host.ts";
import {
  placeStrongest,
  placeRegard,
  RIVAL_AT,
  THOUGHT,
  ACT,
  ACT_WORDS,
  AT,
  BOUND_ARMS,
  BOUND_SITE,
  CAUSE,
  CAUSE_WORDS,
  HAP,
  PLACE_HOOKS,
  HAP_GRAVE,
  graveLot,
  hapMany,
  armsWanted,
  watchWanted,
  placeAir,
  DUE,
  placeCold,
  placeMark,
  tendedOf,
  gaitOf,
  hurtOf,
  placeLimbs,
  placeMember,
  woundTakes,
  hapRef,
  hapSubject,
  hapTold,
  MOOD_UNHEEDING,
  hapWords,
  IDLE_WORTH,
  MICRO,
  PLACE_TICK,
  WHY,
  enterPlace,
  ordersOf,
  placeFigure,
  placeHomes,
  placeIndexOf,
  placePrio,
  placeSkill,
  placeFlock,
  placeTeacher,
  placeTrained,
  placeSkills,
  SK,
  placeKind,
  placeMourned,
  placeSites,
  placesOf,
  pressOf,
  siteStage,
  workWorth,
  type Place,
  type PlaceHap,
  OFF_WORTH,
  placeDayOf,
  actWords,
  placeWound,
  placeHealer,
  placeHeld,
  placeMakingAt,
  placeMakings,
  placeBreak,
  placeJailed,
  placePin,
  placeTier,
  BREAK,
  hapIsDeath,
  HOURS,
  OWN,
  ownOf,
  FURNISH,
  placeHandAt,
  type PlaceHandWork,
  DANGER_WHILE,
  placeIndoorsAct,
  RAID_HOOKS,
  placeKeptFrom,
  placeKeptName,
  placeKeptOf,
  placeKeptWords,
} from "./place.ts";
import { townRoster } from "./roster.ts";
import { HOUR_WORDS, OWN_NAMES, OWN_WORDS, hourNow } from "./placehours.ts";

/** How many numbers each who saw a fight or a killing is kept in, the first their number (host/placefight.ts SEEN_STRIDE). */
const FIGHT_SEEN_STRIDE = 8;
/**
 * Fights of the town's told by other readings (U15: raiders met and brawls at the market, host/placeneighbours.ts; U17:
 * the fight at its walls, its fighters), so the plan draws their people too, as it does its own fights' (none: absent, or
 * town to town not lived).
 */
export const PLAN_FIGHTS: {
  of:
    | ((
        world: World,
        place: Place,
      ) => readonly {
        a: number;
        b: number;
        at: number;
        seen: readonly { id: number }[];
        walls?: { fighters: readonly { id: number }[] };
      }[])
    | null;
} = { of: null };
const TRADE_WORDS = ["child", "forager", "farmer", "herder", "crafter", "trader", "leader"];
/** What one does for a living, said ("a farmer"; one too old or too young for any: "of the household"). */
export function tradeWords(occ: number, child: boolean): string {
  if (occ === OCC.dependent) return child ? "a child" : "of the household";
  return `a ${TRADE_WORDS[occ] ?? OCCUPATIONS[occ] ?? "worker"}`;
}

const PLACE_KINDS: readonly CivicKind[] = CIVICS.map((c) => c.kind);

/** What is going up on a site, from its lot's words: "the school" of "the school's site". */
export const siteOf = (words: string): string => words.replace(/'s site$/, "");
/** Whose order a matter of a town's orders stands by: its head's, where it stewards and set it so (host/steward.ts); else yours. */
export const byOrder = (place: Place, key: string): string =>
  PLACE_HOOKS.heads?.(place, key) ? "by its head's order" : "by your order";

/**
 * The fire burning in a place now, if one is: its lot, and how many of its grown are at it this moment (those whose
 * act is the brigade's). Its alert and its Dangers sheet both tell it from this, so the two never disagree.
 */
export function fireNow(place: Place): { lot: number; fighting: number; words: string } | null {
  if (!place.fire.length || place.t >= place.fire[1]!) return null;
  const lot = place.fire[0]!,
    p = place.people;
  let fighting = 0;
  for (let i = 0; i < p.n; i++) if (p.act[i] === ACT.brigade) fighting++;
  return {
    lot,
    fighting,
    words:
      fighting > 0
        ? `Fire at ${lotWords(place, lot)}: ${fighting} of its grown ${fighting === 1 ? "is" : "are"} fighting it`
        : `Fire at ${lotWords(place, lot)}: no one is fighting it yet`,
  };
}

/** A lot of a place in words: "the smithy", "the square", "the fields", "the home on lot 12", "the school's site". */
export function lotWords(place: Place, lot: number): string {
  if (lot === AT.square || lot === AT.none) return "the square";
  if (lot === AT.fields) return "the fields";
  if (lot === AT.walls) return place.bldgs.lot.includes(lot) ? "the walls' site" : "the walls";
  const b = place.bldgs.lot.indexOf(lot);
  if (b > 0) {
    const kind = PLACE_KINDS[place.bldgs.kind[b]!],
      rising = place.bldgs.site[b] ? "'s site" : "";
    return kind ? `the ${civic(kind).name.replace(/^(a|an) /, "")}${rising}` : "a building";
  }
  return `the home on lot ${lot}`;
}

/** Whether one of a place's people's household has a home of its own (not the square, nor a building it shelters in). */
export function placeHoused(place: Place, i: number): boolean {
  const home = place.houses.home[place.people.house[i]!]!;
  return home >= 0 && place.bldgs.lot.indexOf(home) <= 0;
}

/**
 * What one of a place's people is doing and where, said (U2): the inspector's line (`row` false), and the short form a
 * row of the People sheet or a lot's page carries. Where they are hurt or sick it says they lie abed, or are on their
 * way home to, whatever their act reads till their next turn; their own home is "home", another household's home is
 * said to be another's, and a home's lot where no one lives now is not called a home. Words only: it reads, never sets.
 */
export function doingWords(place: Place, i: number, row = false): string {
  const p = place.people,
    h = place.houses,
    home = h.home[p.house[i]!]!,
    housed = placeHoused(place, i),
    eta = p.eta[i]!,
    to = p.to[i]!,
    at = p.at[i]!,
    where = (lot: number): string => {
      if (lot === home && housed) return "home";
      if (lot >= 0 && place.bldgs.lot.indexOf(lot) <= 0) {
        for (let k = 0; k < h.n; k++)
          if (h.home[k] === lot && h.members[k]! > 0)
            return `${lotWords(place, lot)}, another household's`;
        return `lot ${lot}, where no one lives now`;
      }
      return lotWords(place, lot);
    },
    atHome = housed ? "at home" : `at ${lotWords(place, home)}`,
    toHome = housed ? "home" : `to ${lotWords(place, home)}`;
  if ((p.health[i] === 1 || p.health[i] === 2) && p.ill[i]! > 0) {
    const how = p.health[i] === 2 ? "sick" : "hurt";
    if (eta === 0 && at === home) return row ? `abed ${atHome}` : `abed ${atHome}, ${how}`;
    if (eta > 0 && to === home)
      return row ? `being brought ${toHome}` : `${how}, being brought ${toHome} to lie abed`;
    return row ? `to be brought ${toHome}` : `${how}, to be brought ${toHome} to lie abed`;
  }
  const act = actWords(p, i);
  if (row)
    return `${act}${eta > 0 ? (to === home && housed ? ", going home" : `, to ${lotWords(place, to)}`) : ""}`;
  return `${act}${eta > 0 ? (to === home && housed ? ", walking home" : `, walking to ${where(to)}`) : p.act[i] === ACT.sleep || p.act[i] === ACT.eat ? "" : ` at ${where(at)}`}`;
}

/** Where one of a place's people lives, said (U2): their home; or, its home lost, where they sleep now and since when. */
export function homeWords(place: Place, i: number): string {
  const k = place.people.house[i]!,
    home = place.houses.home[k]!,
    lost = place.houses.lost[k] ?? -1;
  if (placeHoused(place, i)) return cap(lotWords(place, home));
  const since = lost >= 0 ? `, their home lost on ${placeDay(lost * DAY)}` : "";
  return home >= 0
    ? `None of their own${since}: they shelter at ${lotWords(place, home)}`
    : `None of their own${since}: they sleep in the square`;
}

/** The names of a place's people: given by who they are, a family's by their household, in their land's tongue. */
export function placeNames(
  world: World,
  place: Place,
): (id: number, sex: number, houseKey: number) => string {
  const ctx = populationContext(world),
    tongue = cultureOf(world).get(place.cell)?.tongue,
    houses = placeHouseNames(world, place);
  return (id, sex, houseKey) => {
    const key = hashString(`${place.town} person ${id}`),
      given = tongue ? tonguePersonName(tongue, key, sex) : personName(ctx.culture, key, sex);
    return `${given} ${houses(houseKey)}`;
  };
}
/** A place's households' family names, by their key, in their land's tongue (the name its people carry after their own). */
export function placeHouseNames(world: World, place: Place): (houseKey: number) => string {
  const family =
      cultureOf(world).get(place.cell)?.tongue ?? cradleTongue(populationContext(world).culture),
    houses = new Map<number, string>();
  return (houseKey) => {
    let house = houses.get(houseKey);
    if (house === undefined) {
      house = tongueName({ ...family, seed: family.seed ^ 0xf00d }, houseKey);
      houses.set(houseKey, house);
    }
    return house;
  };
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
/** A trade's work, said: "the fields". */
export const OCCUPATION_WORK: readonly string[] = [
  "",
  "foraging",
  "the fields",
  "the herds",
  "a craft",
  "hauling",
  "leading",
];

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** An hour of the day, said ("7:30"). */
export const clockWords = (h: number): string => {
  const m = Math.round(h * 60);
  return `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, "0")}`;
};
export const REST_WORDS = {
  holy: "a holy day, kept by its faith",
  feast: "a feast day",
  rest: "a day of rest",
} as const;
/** A people's games, said ("foot races, wrestling and games of the board"; "talk among others" where it plays none). */
export function gamesWords(bits: number): string {
  const g = gamesIn(bits).map((x) => GAME_WORDS[x]);
  return g.length === 0
    ? "talk among others"
    : g.length === 1
      ? g[0]!
      : `${g.slice(0, -1).join(", ")} and ${g.at(-1)}`;
}
/** One of a place's people's day, said, line by line (N7): today, its working day, its days of rest, its games. */
export function placeDayRows(world: World, place: Place): [string, string][] {
  const d = placeDayOf(world, place);
  return [
    ["Today", d.rest ? `${cap(REST_WORDS[d.rest])}: no work` : "A working day"],
    [
      "Working day",
      `${clockWords(d.from)} to ${clockWords(d.to)}, ${d.hours.toFixed(1)} hours${
        d.need === null
          ? ""
          : `: bread costs ${pct(d.need)} of what a day's work earns here, and the nearer it lies to it the longer the day`
      }`,
    ],
    [
      "Days of rest",
      `${Math.round(d.days.all)} a year: ${Math.round(d.days.holy)} holy, ${Math.round(d.days.feasts)} feasts, ${LEISURE.rest} of rest`,
    ],
    ["Games", cap(gamesWords(d.games))],
  ];
}

/** Where one of a town drafted by name (R9) was told to stand: a lot, or the walls (null: not drafted, or with the rest). */
export function draftedAt(world: World, place: Place, id: number): number | null {
  const d = managedOf(world)?.get(place.town)?.drafted;
  if (!d) return null;
  for (let k = 0; k + 1 < d.length; k += 2)
    if (d[k] === id) return d[k + 1] === -9 ? null : d[k + 1]!;
  return null;
}

/** Why one of a place's people does what they do, in words, with the numbers that decided it. */
export function whyWords(world: World, place: Place, i: number): string {
  const p = place.people,
    need = (q: number) => p.needs[i * 4 + q]! / 65535,
    worth = workWorth(world, place, i),
    // (What a need must pass to be served: their work's worth where they keep a trade, else what rest is worth.)
    bar =
      worth > 0
        ? `what the next hour's work is worth to them (${pct(worth)} by day, less in the dark)`
        : `what rest is worth (${pct(IDLE_WORTH)})`,
    going = p.eta[i]! > 0 ? `; on the way to ${lotWords(place, p.to[i]!)}` : "";
  switch (p.why[i]) {
    case WHY.hunger:
      // (Once they have eaten, the hunger that sent them is stilled: its fullness now would say nothing of why.)
      return p.act[i] === ACT.eat && !p.eta[i] && need(0) < 0.5
        ? `Hunger passed ${bar}: they came home and ate, and it is stilled`
        : `Hunger (${pct(need(0))} full, pressing ${pct(pressOf(need(0)))}) passed ${bar}${going}`;
    case WHY.tired:
      return `Tiredness (${pct(need(1))} full, pressing ${pct(pressOf(need(1)))}) passed ${bar}${going}`;
    case WHY.cold:
      // (No roof: their household lost its home and found no room under another.)
      return place.houses.home[p.house[i]!]! < 0 && place.houses.lost[p.house[i]!]! >= 0
        ? `The cold (${pct(need(2))} full) passed ${bar}, and they have no roof to get warm under: their household lost its home and lives in the square, in the weather`
        : `The cold (${pct(need(2))} full) passed ${bar}: indoors to get warm${going}`;
    case WHY.lone:
      return `Want of company passed ${bar}: among others in the square until it eases (${pct(need(3))} full now)${going}`;
    case WHY.play: {
      const d = placeDayOf(world, place);
      return `${d.rest ? cap(REST_WORDS[d.rest]) : `Their day's work done (it runs ${clockWords(d.from)} to ${clockWords(d.to)})`}: at ${gamesWords(d.games)} in the square${going}`;
    }
    case WHY.rest: {
      const d = placeDayOf(world, place);
      return `${d.rest ? cap(REST_WORDS[d.rest]) : `Out of their working day (${clockWords(d.from)} to ${clockWords(d.to)})`}: work is worth little to them now (${pct(OFF_WORTH * worth)}), and they rest at home${going}`;
    }
    case WHY.burial:
      return `One of their household is buried today: standing by at ${lotWords(place, p.to[i]!)} while it is held`;
    case WHY.turned:
      return `Their own work has nothing for them now: turned to ${OCCUPATION_WORK[p.turn[i]!] ?? "other work"}, as your priorities for them say, and at it as one new to it${going}`;
    case WHY.work:
      return `Nothing presses harder than ${bar}: hunger pressing ${pct(pressOf(need(0)))}, tiredness ${pct(pressOf(need(1)))}${going}`;
    case WHY.pantry:
      return `Hungry, and the pantry at home is bare: food fetched from the town's stores${going}`;
    case WHY.noFood:
      return "Hungry, with nothing in the pantry and nothing in the town's stores";
    case WHY.noStuff:
      return "At their work with nothing to work: what their making is made of has run out here";
    case WHY.young:
      return `No trade of their own, and no need presses past what rest is worth (${pct(IDLE_WORTH)})`;
    case WHY.load:
      return `A load to carry${going}`;
    case WHY.asleep:
      return `Asleep until rested (tiredness ${pct(need(1))} full), unless hunger or cold wakes them`;
    case WHY.shut:
      return `The work of ${lotWords(place, p.work[i]!)} is stopped by your order: at home until it goes on`;
    case WHY.clear:
      return `${cap(lotWords(place, p.work[i]!))} is kept clear by your order: none work there, and they wait at home until it is not`;
    case WHY.abed:
      return `${healthWords(world, place, i) ?? ailWords(place, i)}, and fed from the pantry by their household`;
    case WHY.site:
      // (U12. Work by your hand: a home raised, or a thing made.)
      if (placeHandAt(place, p.work[i]!))
        return `Put to ${handWords(place, placeHandAt(place, p.work[i]!)!)} by your hand. Nothing presses harder than ${bar}${going}`;
      return `Put to raising ${siteOf(lotWords(place, p.work[i]!))} ${byOrder(place, `site:${place.sites.find((x) => x.lot === p.work[i])?.n ?? -1}`)}. Nothing presses harder than ${bar}${going}`;
    case WHY.stuff:
      return `Nothing lies on the site to build in: a load of what it is built of is fetched from outside the town, a third of their own weight at a time${going}`;
    case WHY.stopped:
      if (placeHandAt(place, p.work[i]!))
        return `Work on ${handWords(place, placeHandAt(place, p.work[i]!)!)} is stopped by your order: at home until it goes on`;
      return `Work on ${siteOf(lotWords(place, p.work[i]!))} is stopped, as its land's month stops it (fighting on its land, the ground's shaking, or nothing in store to feed its hands): at home until it goes on`;
    case WHY.raised:
      if (placeHandAt(place, p.work[i]!))
        return `All of ${handWords(place, placeHandAt(place, p.work[i]!)!)} is done: it stands within the hour`;
      return `All that ${siteOf(lotWords(place, p.work[i]!))} wants is done. Its land is told at the month's turn, or on leaving, and then it stands`;
    case WHY.fire:
      return `A fire in the town: turned out to fight it at ${lotWords(place, p.to[i]!)}, until it is out or hunger takes them off`;
    case WHY.arms:
      // (Drafted by name, R9: where they were told to stand.)
      if (draftedAt(world, place, p.id[i]!) !== null)
        return `Drafted by your word: standing at ${lotWords(place, draftedAt(world, place, p.id[i]!)!)}${going}, in the hours their work would have had`;
      return `Standing to arms ${(() => {
        // (With their squad where you posted it, U17.)
        const squad = RAID_HOOKS.squad?.(world, place, i);
        if (squad) return squad;
        // (At the post your order gives, O7: watching the homes within a cry of it.)
        const post = managedOf(world)?.get(place.town)?.post;
        return post === undefined
          ? "in the square"
          : `at their post, ${lotWords(place, post)}, watching the homes within a cry of it`;
      })()} ${byOrder(place, "respond:muster")}, in the hours their work would have had`;
    case WHY.raid:
      // (U17: with their squad against raiders at the gate.)
      return `Raiders at the gate: under arms ${RAID_HOOKS.squad?.(world, place, i) ?? "with their squad"}, to meet them at the walls till the fight is over${going}`;
    case WHY.watch: {
      // (The night's watch at the guard's post, O7.)
      const post = managedOf(world)?.get(place.town)?.post;
      return `Keeping the night's watch at the guard's post${post === undefined ? "" : `, ${lotWords(place, post)}`}, by turns: the homes within a cry of it watched against thieves`;
    }
    case WHY.siege:
      return "A siege lies about the town: no one goes out to its fields. At home until it is lifted";
    case WHY.apart:
      return `There is sickness in their household, and the sick are kept apart ${byOrder(place, "respond:quarantine")}: at home, though they want company`;
    case WHY.dark:
      return `It is dark: work by sight is worth less than rest (${pct(IDLE_WORTH)}) until light`;
    case WHY.tend: {
      // (Whom they are with, or going to: the one whose home they are at.)
      const at = p.eta[i]! > 0 ? p.to[i]! : p.at[i]!,
        q = (() => {
          for (let j = 0; j < p.n; j++)
            if (p.health[j] === 1 && place.houses.home[p.house[j]!] === at) return j;
          return -1;
        })(),
        name = q >= 0 ? placeWho(world, place)(q).name : null;
      return `The town's healer: ${p.eta[i]! > 0 ? "going to" : "at the bedside of"} ${name ?? "one of its hurt"}, to dress a wound and wash it, with a day's remedies for one festering${going}`;
    }
    case WHY.broke: {
      const b = placeBreak(place, i),
        hours = b ? Math.ceil(b.left / 3600) : 0;
      return `Broken down, their mood too low to bear (${p.mood[i]}): ${b?.how === BREAK.wreck ? "lashing out at what lies about them" : b?.how === BREAK.binge ? "eating all in sight at home" : b?.how === BREAK.pray ? "kneeling at the town's altar" : "wandering dazed"}, ${hours} more ${hours === 1 ? "hour" : "hours"} of it${going}`;
    }
    case WHY.held:
    case WHY.labour: {
      const b = placeJailed(place, i),
        days = b ? Math.ceil(b.left / DAY) : 0;
      return `${p.why[i] === WHY.labour ? "Set to labour at the fields" : "Held"} by the town's justice, ${days} more ${days === 1 ? "day" : "days"} of their term; their household brings them their food${going}`;
    }
    case WHY.billMet: {
      const own = p.craft[i] ? RECIPES[p.craft[i]! - 1] : null,
        g = own ? own.output[0] : -1,
        until = g >= 0 ? billUntil(world, place, g) : null;
      return `The town holds ${g >= 0 ? `as much ${GOODS[g]!.name} as its bill asks (${until ?? 0})` : "all its bills ask"}, and nothing else billed can be made with what is to hand: at home until it is wanted${going}`;
    }
    case WHY.hours: {
      // (Kept to the hours you set them, U10: what this hour of them is, and from when to when.)
      const now = hourNow(place, p.id[i]!),
        run = now ? `, ${now.from} to ${now.to}` : "";
      return now?.kind === HOURS.sleep
        ? `Their hours, as you set them, say ${HOUR_WORDS[HOURS.sleep]}${run}: abed at home, rested or not, unless hunger or the cold wakes them${going}`
        : now?.kind === HOURS.free
          ? `Their hours, as you set them, say ${HOUR_WORDS[HOURS.free]}${run}: no work, at their people's games or among others${going}`
          : now?.kind === HOURS.work
            ? `Their hours, as you set them, say work${run}, but no work is worth going to now: at home${going}`
            : `Kept to the hours you set them${going}`;
    }
    case WHY.kept: {
      // (Kept to an area by your order, U16: where they meant to go, and what came of being kept from it.)
      const x = placeKeptOf(world, place, i),
        keep = x >= 0 ? place.areas!.keep[x]! : null,
        name = placeKeptName(world, place, i),
        from = placeKeptFrom(place, p.id[i]!),
        to = name === null ? "an area" : name === "Indoors" ? "indoors" : `to ${name}`,
        held = keep?.while ? ` ${DANGER_WHILE[keep.while]}` : "",
        came =
          from === null
            ? "they keep within it"
            : p.act[i] === ACT.visit
              ? `${lotWords(place, from)} lies outside it, so they keep company at the nearest of it instead`
              : from === p.work[i]
                ? `their work at ${lotWords(place, from)} lies outside it, so it is not done, and they rest at home`
                : `${lotWords(place, from)} lies outside it, so they stay at home`;
      return keep
        ? `Kept ${to} by your order${held}: ${came}${going}`
        : `Their area is let go of: they go where they would from their next turn${going}`;
    }
    case WHY.herbs: {
      const h = placeHealer(place);
      return `The town's healer, with none of the hurt wanting them: out about the fields gathering remedies (${h.doses} of the ${h.wanted} doses they keep by them)${going}`;
    }
    // (U18. The town's own stand-ins: training its beasts, teaching its young, digging its land's lode.)
    case WHY.train:
      return `Set by your word to train the town's beasts: out at the flock gentling them to carry, in the hours their work would have had, and winning nothing from it meanwhile (${placeTrained(place)} trained)${going}`;
    case WHY.teach:
      return `The town's teacher, by your word: teaching its young in the hours their work would have had, and doing none of their own${going}`;
    case WHY.dig:
      return `Put to the dig at its land's lode by your word: out at the town's workings, what they bring up kept in the town's own heap. Nothing presses harder than ${bar}${going}`;
    case WHY.digStopped:
      return "The dig at its land's lode is stopped by your order: at home until it goes on";
    default:
      return ACT_WORDS[p.act[i]!] ?? "";
  }
}

/**
 * Who each of a place's people is, for the pages and the plan: one who holds a line of the town's roster is that holder
 * (host/roster.ts), by the holder's own name and page; the rest by a name and page of the place's own.
 */
export function placeWho(
  world: World,
  place: Place,
): (i: number) => { readonly ref: string; readonly name: string } {
  const p = place.people,
    names = placeNames(world, place);
  let roster: ReturnType<typeof townRoster> | null = null;
  return (i) => {
    // (One of its realm's key figures: by their own name and page.)
    const fig = place.figId.indexOf(p.id[i]!);
    if (fig >= 0) return { ref: place.figRef[fig]!, name: place.figName[fig]! };
    if (p.line[i]) {
      roster ??= townRoster(world, place.town, Math.floor(place.t / YEAR));
      const h = roster.holder(p.line[i]! - 1);
      if (h && h.n === p.lineN[i]) return { ref: h.ref, name: roster.nameOf(h) };
    }
    return {
      ref: placePersonRef(place.town, p.id[i]!),
      name: names(p.id[i]!, p.sexOcc[i]! >> 4, place.houses.key[p.house[i]!]!),
    };
  };
}

/** The one of a place who holds a line of its town's roster, by the holder's page ("folk:<town>:<line>:<n>"): their place among its people (-1: none). */
export function placedHolder(place: Place, line: number, n: number): number {
  const p = place.people;
  for (let i = 0; i < p.n; i++) if (p.line[i] === line + 1 && p.lineN[i] === n) return i;
  return -1;
}

/**
 * A town's plan with its place's people for its people: whole households of the homes the plan draws, lowest lots
 * first, up to `most` people. Each is found again by who they are in the place (`placed`), however the plan is read;
 * those of them the god game names (its roster's line-holders) by the god game's own name and page. The realm's key
 * figures the plan stands before their doors stay as it has them. Where the plan draws no home by its lot (a village
 * drawn in a ring), households are dealt over its homes.
 */
export function placePlan(
  world: World,
  plan: VillagePlan,
  place: Place,
  most: number,
): VillagePlan {
  const p = place.people,
    h = place.houses,
    grown = lifeOf(world).adulthood,
    who = placeWho(world, place),
    homeOf = new Map<number, number>(),
    // (U12. Its homes raised by your hand drawn on their lots, as the town's own are: handPlanned.)
    hand = handPlanned(world, place, plan),
    planHomes = hand ? hand.homes : plan.homes;
  planHomes.forEach((home, k) => {
    if (home.lot !== undefined && !home.flat && !homeOf.has(home.lot)) homeOf.set(home.lot, k);
  });
  const byHouse = new Map<number, number[]>();
  for (let i = 0; i < p.n; i++) {
    const list = byHouse.get(p.house[i]!);
    if (list) list.push(i);
    else byHouse.set(p.house[i]!, [i]);
  }
  const houses = [...byHouse.keys()].sort((a, b) => h.home[a]! - h.home[b]! || a - b),
    people: VillagePlan["people"][number][] = [],
    placed: number[] = [];
  // Its realm's key figures who live here, each one of the place's own people (host/place.ts placeFigure): drawn as the
  // town view draws them, with their own name and page, where the place has them, with needs as anyone's.
  const figures = new Map<number, VillagePlan["people"][number]>();
  for (const q of plan.people) {
    if (!q.figure) continue;
    const id = placeFigure(place, q.figure, q.name, q.sex, grown);
    if (id !== null) figures.set(id, q);
  }
  for (const [id, q] of figures) {
    const i = placeIndexOf(place, id),
      at = homeOf.get(h.home[p.house[i]!]!) ?? q.home;
    people.push({ ...q, home: at, occupation: p.sexOcc[i]! & 15, child: false });
    placed.push(id);
  }
  let dealt = 0;
  /** The peoples its place's drawn are of besides its world's first: their number, and what they are called. */
  const kinds = new Map<number, string>();
  /** One of the place's people drawn, from their home in the plan (`at`). */
  const draw = (i: number, at: number): void => {
    const age = (place.t / DAY - p.born[i]!) / 365,
      occ = p.sexOcc[i]! & 15,
      sex = p.sexOcc[i]! >> 4,
      child = age < grown,
      { ref, name } = who(i),
      of = placeKind(world, place, i);
    if (of && of.kind > 0) kinds.set(of.kind, of.name);
    people.push({
      ref,
      name,
      home: at,
      age,
      occupation: occ,
      child,
      sex,
      // (Of another people than its world's first: drawn in their own people's figure.)
      ...(of && of.kind > 0 ? { kind: of.kind } : {}),
      folk: true,
      role: `${tradeWords(occ, child)} of ${plan.name}`,
      page: ref,
    });
    placed.push(p.id[i]!);
  };
  for (const house of houses) {
    const members = byHouse.get(house)!,
      at = homeOf.size
        ? homeOf.get(h.home[house]!)
        : planHomes.length
          ? dealt++ % planHomes.length
          : undefined;
    if (at === undefined) continue;
    if (people.length && people.length + members.length > most) break;
    for (const i of members) if (!figures.has(p.id[i]!)) draw(i, at);
  }
  // Those of the town's fights and killings its view may draw (U13, U14: the last day's, as place.fights tells them), the
  // two and those who saw it, drawn whoever else is: else a fight among those its plan leaves out is never seen. After
  // the rest, so those drawn before keep their places in the drawing; read off what the place kept, never chosen by it.
  const drawnIds = new Set(placed),
    homeAt = (house: number, lot: number): number | undefined =>
      homeOf.get(lot) ?? (planHomes.length ? house % planHomes.length : undefined),
    // (One of them dead of it since, the one killed: from what the town keeps of its dead, as they were.)
    drawDead = (id: number): void => {
      const m = placeMourned(place, id);
      if (!m) return;
      const house = h.key.indexOf(m.key),
        at = homeAt(Math.max(0, house), m.home);
      if (at === undefined) return;
      const age = Math.max(0, (m.t / DAY - m.born) / 365),
        occ = m.sexOcc & 15,
        sex = m.sexOcc >> 4,
        child = age < grown,
        ref = placePersonRef(place.town, id),
        mixed = !!place.matched.mix && place.matched.mix.filter((x) => x > 0).length >= 2,
        kind = mixed && house >= 0 ? (h.kind[house] ?? 0) : 0;
      if (kind > 0) kinds.set(kind, peopleNameOf(homePlanet(world).generated, mixOf(world), kind));
      people.push({
        ref,
        name: placeNames(world, place)(id, sex, m.key),
        home: at,
        age,
        occupation: occ,
        child,
        sex,
        ...(kind > 0 ? { kind } : {}),
        folk: true,
        role: `${tradeWords(occ, child)} of ${plan.name}`,
        page: ref,
      });
      placed.push(id);
    },
    drawOne = (id: number): void => {
      if (!id || drawnIds.has(id)) return;
      drawnIds.add(id);
      const i = placeIndexOf(place, id);
      if (i < 0) return drawDead(id);
      const at = homeAt(p.house[i]!, h.home[p.house[i]!]!);
      if (at !== undefined) draw(i, at);
    },
    // (An hour's grace past the day it is told for: a plan asked as one is told comes after it, by the place's clock.)
    since = place.t - DAY - 3600;
  for (const x of [...(place.fights?.seen ?? []), ...(place.kills?.seen ?? [])]) {
    if (x.lot === AT.none || x.t < since) continue;
    drawOne(x.a);
    drawOne(x.b);
    for (let k = 0; k + FIGHT_SEEN_STRIDE - 1 < x.seen.length; k += FIGHT_SEEN_STRIDE)
      drawOne(x.seen[k]!);
  }
  for (const f of PLAN_FIGHTS.of?.(world, place) ?? []) {
    if (f.at < since) continue;
    drawOne(f.a);
    drawOne(f.b);
    for (const s of f.seen) drawOne(s.id);
    // (Those who fought raiders at its walls, U17, thirty at the most: the fallen as they were.)
    for (const x of f.walls?.fighters ?? []) drawOne(x.id);
  }
  // (A figure no one of the place could be stands as the plan has them, before their door.)
  for (const q of plan.people)
    if (q.figure && !place.figRef.includes(q.figure)) {
      people.push(q);
      placed.push(-1);
    }
  // (The plan's own goings name its own people by their place among them: none of those are of the place.)
  const { goings: _, ...was } = plan,
    bare = hand
      ? {
          ...was,
          homes: hand.homes,
          ...(was.town ? { town: { ...was.town, runs: hand.runs } } : {}),
        }
      : was;
  // A site the place has in hand is drawn as far as its own people have got it, going on at its hands' usual rate.
  const sites = placeSites(world, place).filter((x) => x.inHand),
    town =
      bare.town && sites.length
        ? {
            ...bare.town,
            civics: bare.town.civics.map((c) => {
              const x = c.asked ? sites.find((q) => q.lot === (c.truly ?? c.at)) : undefined;
              return x && c.asked
                ? {
                    ...c,
                    asked: {
                      ...c.asked,
                      read: place.t,
                      share: x.share,
                      stopped: x.stopped || x.raised,
                      done: place.t + x.months * MONTH + (x.stopped ? YEAR : 0),
                      hands: x.hands,
                      // (Its crew are the place's own people, at the site: none of the plan's stand in for them.)
                      crew: [],
                    },
                  }
                : c;
            }),
          }
        : bare.town;
  // (Its walls in hand likewise: as far about their ring as its own people have raised them.)
  const wall = sites.find((q) => q.lot === AT.walls),
    walled =
      town && wall && town.walls?.asked
        ? {
            ...town,
            walls: {
              ...town.walls,
              asked: {
                ...town.walls.asked,
                read: place.t,
                share: wall.share,
                stopped: wall.stopped || wall.raised,
                done: place.t + wall.months * MONTH + (wall.stopped ? YEAR : 0),
                hands: wall.hands,
                crew: [],
              },
            },
          }
        : town;
  // (Each other people's body, as its figure is drawn from it: sim/population/mix.ts kindBody.)
  const store = kinds.size ? mixOf(world) : null,
    peoples = store
      ? [...kinds]
          .sort((a, b) => a[0] - b[0])
          .map(([kind, name]) => ({
            kind,
            name,
            body: figureBody(kindBody(homePlanet(world).generated, store, kind), null),
          }))
      : [];
  return {
    ...bare,
    ...(walled ? { town: walled } : {}),
    people,
    placed,
    ...(peoples.length ? { peoples } : {}),
  };
}

/**
 * U12. A place's homes raised by your hand laid in its plan as the town's own are (null: none stands): each a run of one
 * lot, a home built at its level in the design of the town's homes about it, the ruin or open ground it stood on cut
 * from the run that held it (no two runs share a lot); and a home of the plan's on its lot, where its households are
 * drawn. Only lots the plan draws; none where a home of the town's has come to stand since (the day's turn lets it go).
 */
function handPlanned(
  world: World,
  place: Place,
  plan: VillagePlan,
): { homes: VillagePlan["homes"]; runs: (readonly number[])[] } | null {
  const hand = place.hand,
    t = plan.town;
  if (!hand?.homes.length || !t) return null;
  let runs: (readonly number[])[] = [...t.runs];
  const homes = [...plan.homes],
    lots = townLots(t.family, t.seed, t.axis, t.lots, t.water, t.site ?? null, t.lotSize ?? 1);
  for (let k = 0; k + 2 < hand.homes.length; k += 3) {
    const lot = hand.homes[k]!,
      level = hand.homes[k + 1]!,
      done = Math.floor(hand.homes[k + 2]! / YEAR);
    if (lot >= t.lots || lot >= lots.x.length) continue;
    if (runs.some((r) => r[0]! <= 1 && r[1]! <= lot && lot < r[2]!)) continue;
    // (Its design: the town's homes' nearest it, by lot.)
    let design = -1,
      near = Infinity;
    for (const r of runs)
      if (r[0]! <= 1) {
        const d = r[2]! <= lot ? lot - r[2]! + 1 : r[1]! > lot ? r[1]! - lot : 0;
        if (d < near) {
          near = d;
          design = r[6]!;
        }
      }
    const cut: (readonly number[])[] = [];
    for (const r of runs) {
      if (!(r[1]! <= lot && lot < r[2]!)) {
        cut.push(r);
        continue;
      }
      if (r[1]! < lot) cut.push([r[0]!, r[1]!, lot, ...r.slice(3)]);
      if (lot + 1 < r[2]!) cut.push([r[0]!, lot + 1, r[2]!, ...r.slice(3)]);
    }
    // (Begun years enough before it was done that the view reads it standing: its level's months, and a year's margin.)
    const from = done - 2 - Math.ceil((HOME_MONTHS[level] ?? 3) / 12);
    cut.push([0, lot, lot + 1, from, from, level, design]);
    runs = cut;
    homes.push({ x: lots.x[lot]!, z: lots.z[lot]!, yaw: lots.yaw[lot]!, household: null, lot });
  }
  runs.sort((a, b) => a[1]! - b[1]! || a[2]! - b[2]!);
  return { homes, runs };
}

/** U12. Work by your hand, in words: "raising a home on lot 12", "making a rug for the home on lot 12". */
export function handWords(place: Place, x: PlaceHandWork): string {
  return x.what < 0
    ? `raising a home on lot ${x.lot}`
    : `making ${(FURNISH[x.what]?.name ?? "a thing").toLowerCase()} for ${lotWords(place, x.lot)}`;
}

/** What wants a manager's eye in a place now, the most pressing first. */
/** Below so many days of food in its stores and pantries a town is told of it; below the second, gravely. */
const ALERT_FOOD_DAYS = 30,
  ALERT_FOOD_LOW = 7;
/**
 * How seldom each kind of happening has come in a place, as far as its log remembers (host/placewatch.ts's measure): of
 * its lines, and one more, the share that are of other kinds.
 */
export function placeRarity(place: Place): (what: number) => number {
  const kinds = new Map<number, number>();
  for (const x of place.log) kinds.set(x.what, (kinds.get(x.what) ?? 0) + 1);
  return (what) => (what < 0 ? 0 : 1 - (kinds.get(what) ?? 0) / (place.log.length + 1));
}

/**
 * What wants its manager's eye now (the mode's alert column), read off what the place has already: the gravest first,
 * and of the equally grave the kind seldomest in this town (placeRarity). Each says where it is and whom it is of, so a
 * tap goes there. What is only the town's bookkeeping (its doings yet to be told its land, what its head last decided)
 * is the Log's, not an alert.
 */
export function placeNotices(world: World, place: Place): PlaceNotice[] {
  const p = place.people,
    out: PlaceNotice[] = [],
    rare = placeRarity(place),
    bare = new Set<number>(),
    waiting = new Map<number, number>(),
    day = Math.floor(place.t / DAY),
    add = (
      key: string,
      icon: string,
      level: number,
      words: string,
      hap: number,
      at: {
        n?: number;
        lot?: number | null;
        id?: number | null;
        ref?: string | null;
        act?: PlaceNotice["act"];
      },
    ): void => {
      out.push({
        key,
        icon,
        level,
        words,
        n: at.n ?? 0,
        lot: at.lot ?? null,
        id: at.id ?? null,
        ref: at.ref ?? null,
        rare: rare(hap),
        // (A key that gives an order at once, U16: the young kept indoors while a danger lasts.)
        ...(at.act ? { act: at.act } : {}),
      });
    };
  let bleeding = 0,
    bleedOne = -1,
    festering = 0,
    festerOne = -1,
    want = 0,
    wantMost = -1,
    sick = 0,
    sickOne = -1,
    alone = 0,
    aloneOne = -1,
    low = 0,
    lowOne = -1;
  for (let i = 0; i < p.n; i++) {
    if (p.lack[i]! >= 144) {
      want++;
      if (wantMost < 0 || p.lack[i]! > p.lack[wantMost]!) wantMost = i;
    }
    if (p.why[i] === WHY.noFood || p.why[i] === WHY.pantry) bare.add(p.house[i]!);
    if (p.health[i] === 2) {
      sick++;
      if (sickOne < 0) sickOne = i;
    }
    // (A wound bleeding, and one festering: N9.)
    if (p.health[i] === 1) {
      const x = placeWound(place, i);
      if (x.bleeding > 0) {
        bleeding++;
        if (bleedOne < 0 || x.bleeding > placeWound(place, bleedOne).bleeding) bleedOne = i;
      }
      if (x.fester > 0) {
        festering++;
        if (festerOne < 0 || x.fester > placeWound(place, festerOne).fester) festerOne = i;
      }
    }
    // (Abed with no one of their own home to tend them, and no healer or hospital: rules/healing.ts tendedBy.)
    if ((p.health[i] === 1 || p.health[i] === 2) && tendedOf(place, i) === "kin") {
      alone++;
      if (aloneOne < 0) aloneOne = i;
    }
    if (p.mood[i]! < MOOD_UNHEEDING) {
      low++;
      if (lowOne < 0 || p.mood[i]! < p.mood[lowOne]!) lowOne = i;
    }
    // (Those whose building's work an order stopped wait by that order: no alert of it is wanted. A site's crew waiting
    // are told of with their site, below.)
    if (
      p.act[i] === ACT.wait &&
      p.why[i] !== WHY.shut &&
      p.why[i] !== WHY.clear &&
      p.why[i] !== WHY.stopped &&
      p.why[i] !== WHY.raised
    )
      waiting.set(p.work[i]!, (waiting.get(p.work[i]!) ?? 0) + 1);
  }
  // What threatens it, seen on its own people.
  const fire = fireNow(place);
  if (fire)
    add(`fire${place.fire[1]}`, "🔥", 3, fire.words, HAP.homeless, {
      n: fire.fighting,
      lot: fire.lot,
      ref: fire.lot === AT.square ? null : placeLotRef(place.town, fire.lot),
      act: placeIndoorsAct(place, "fire"),
    });
  if (place.matched.sieged)
    add(
      "siege",
      "🏰",
      3,
      "A siege lies about the town: no one goes out to its fields",
      HAP.mustered,
      { lot: AT.square, act: placeIndoorsAct(place, "siege") },
    );
  // (Raiders at the gate, its alarm raised, for the hour they stand there and till the fight at its walls is over (U17);
  // and a brawl at its market, for an hour: U15. Its key keeps the young indoors while they are there, U17.)
  for (const r of place.towns?.raids ?? []) {
    const g = r.fight,
      fighting = !!g && place.t >= g.at && place.t < g.at + g.len;
    if (place.t >= r.t && place.t < Math.max(r.t + HOUR, g ? g.at + g.len : 0))
      add(
        `raid${r.t}`,
        "🗡️",
        3,
        fighting
          ? `${r.count} raiders at the gate, come up the road from ${r.from}: ${g!.fighters.length} of the town fight them at the walls`
          : `${r.count} raiders at the gate, come up the road from ${r.from}: the alarm is raised`,
        HAP.raid,
        {
          n: r.count,
          lot: AT.square,
          ref: placeRaidRef(place.town, r.party),
          act: placeIndoorsAct(place, "raid"),
        },
      );
  }
  for (const f of place.towns?.frays ?? [])
    if (place.t >= f.t && place.t < f.t + HOUR)
      add(
        `fray${f.t}.${f.party}`,
        "👊",
        2,
        `A brawl at the market with those come from ${place.towns!.called[f.town] ?? "another town"}`,
        HAP.fray,
        { n: f.pairs.length, lot: f.lot, ref: placeFrayRef(place.town, f.t, 0, f.party) },
      );
  // (One of its realm's key figures hurt or sick: their page is the god game's, and the realm's.)
  const who = placeWho(world, place);
  for (let k = 0; k < place.figId.length; k++) {
    const i = placeIndexOf(place, place.figId[k]!);
    if (i < 0 || !p.health[i] || p.health[i] === 3) continue;
    add(
      `fig${place.figId[k]}`,
      "👑",
      3,
      `${place.figName[k]} lies ${p.health[i] === 2 ? "sick" : "hurt"}`,
      HAP.hurt,
      { id: p.id[i]!, ref: place.figRef[k]! },
    );
  }
  if (want) {
    const w = who(wantMost);
    add(
      "want",
      "🥣",
      want * 10 >= p.n ? 3 : 2,
      `${want} ${want === 1 ? "has" : "have"} gone a day or more hungry, cold or without rest; ${w.name} the longest, ${Math.floor(p.lack[wantMost]! / 144)} days`,
      HAP.starved,
      { n: want, id: p.id[wantMost]!, ref: w.ref },
    );
  }
  // (Its food: what its stores and pantries hold, a unit one person's month, as the Stocks sheet reckons it.)
  let food = 0,
    granary = -1;
  for (let b = 0; b < place.bldgs.lot.length; b++) {
    for (const g of FOODS) food += place.bldgs.stock[b * GOODS.length + g]!;
    if (granary < 0 && CIVICS[place.bldgs.kind[b]!]?.kind === "granary") granary = b;
  }
  for (let k = 0; k < place.houses.pantry.length; k++) food += place.houses.pantry[k]!;
  const days = p.n > 0 ? (food / MICRO) * (30 / p.n) : Infinity;
  if (days < ALERT_FOOD_DAYS) {
    const left = Math.max(0, Math.floor(days)),
      lot = granary >= 0 ? place.bldgs.lot[granary]! : null;
    add(
      "food",
      "🌾",
      days < ALERT_FOOD_LOW ? 3 : 2,
      `Food for ${left} ${left === 1 ? "day" : "days"} in its stores and pantries`,
      HAP.famine,
      { n: left, lot, ref: lot === null ? null : placeLotRef(place.town, lot) },
    );
  }
  // (One broken down, their mood past bearing: N11.)
  if (place.breaks?.length) {
    const ids = place.breaks.filter((_, k) => k % 3 === 0),
      i = placeIndexOf(place, ids[0]!);
    if (i >= 0) {
      const w = who(i),
        how = placeBreak(place, i)!.how;
      add(
        "breaking",
        "🌀",
        2,
        `${ids.length === 1 ? `${w.name} has` : `${ids.length} have`} broken down, a mood too low to bear: ${w.name} is ${how === BREAK.wreck ? "lashing out at what lies about their work" : how === BREAK.binge ? "eating all in sight at home" : how === BREAK.pray ? "kneeling at the town's altar" : "wandering dazed about the square"}`,
        HAP.broke,
        { n: ids.length, id: p.id[i]!, ref: w.ref },
      );
    }
  }
  if (bleeding) {
    const w = who(bleedOne),
      x = placeWound(place, bleedOne);
    add(
      "bleeding",
      "🩸",
      3,
      `${bleeding} ${bleeding === 1 ? "is" : "are"} bleeding from a wound not yet dressed: ${w.name}, losing ${pct(x.bleeding)} of their blood in ten minutes, ${pct(x.blood)} lost already`,
      HAP.bled,
      { n: bleeding, id: p.id[bleedOne]!, ref: w.ref },
    );
  }
  if (festering) {
    const w = who(festerOne),
      x = placeWound(place, festerOne),
      h = placeHealer(place);
    add(
      "festering",
      "🦠",
      x.fester >= 32 ? 3 : 2,
      `${festering} ${festering === 1 ? "wound festers" : "wounds fester"}: ${w.name}'s the worst, ${festerWords(x.fester)}${h.i >= 0 && h.doses === 0 && !place.bldgs.kind.some((k) => CIVICS[k]?.kind === "hospital") ? "; the healer has no remedies left" : ""}`,
      HAP.festered,
      { n: festering, id: p.id[festerOne]!, ref: w.ref },
    );
  }
  if (sick) {
    const w = who(sickOne);
    add(
      "sick",
      "🤒",
      sick * 20 >= p.n ? 3 : 2,
      `${sick} of the town lie sick: ${w.name}, ${ailWords(place, sickOne)}`,
      HAP.sick,
      { n: sick, id: p.id[sickOne]!, ref: w.ref },
    );
  }
  if (alone) {
    const w = who(aloneOne);
    add(
      "alone",
      "🩸",
      2,
      `${alone} lie abed with no one at home to tend them and no healer: ${w.name} among them`,
      HAP.hurt,
      { n: alone, id: p.id[aloneOne]!, ref: w.ref },
    );
  }
  let roofless = 0,
    lostOne = -1;
  for (let k = 0; k < place.houses.n; k++)
    if (
      place.houses.members[k]! > 0 &&
      place.houses.lost[k]! >= 0 &&
      day - place.houses.lost[k]! <= 60
    ) {
      roofless++;
      if (lostOne < 0) lostOne = k;
    }
  if (roofless)
    add(
      "roofless",
      "🏚️",
      2,
      `${roofless} ${roofless === 1 ? "household has" : "households have"} lost ${roofless === 1 ? "its home" : "their homes"} these two months: see Dangers`,
      HAP.homeless,
      { n: roofless, lot: place.houses.home[lostOne] ?? AT.square },
    );
  if (low) {
    const w = who(lowOne);
    add(
      "low",
      "😠",
      2,
      `${low} ${low === 1 ? "is" : "are"} too low in mood to heed an order; ${w.name} the lowest (${p.mood[lowOne]})`,
      HAP.unheeded,
      { n: low, id: p.id[lowOne]!, ref: w.ref },
    );
  }
  if (bare.size) {
    const h = [...bare][0]!;
    add(
      "pantry",
      "🫙",
      2,
      `${bare.size} ${bare.size === 1 ? "pantry is" : "pantries are"} bare`,
      HAP.bare,
      {
        n: bare.size,
        lot: place.houses.home[h]!,
        ref: placeLotRef(place.town, place.houses.home[h]!),
      },
    );
  }
  for (const x of placeSites(world, place)) {
    if (!x.inHand || x.raised) continue;
    const name = siteOf(lotWords(place, x.lot));
    if (x.stopped)
      add(`stopped${x.lot}`, "🚧", 1, `Work on ${name} is stopped`, HAP.crew, {
        lot: x.lot,
        ref: placeLotRef(place.town, x.lot),
      });
    else if (x.crew.length < x.hands)
      add(
        `crew${x.lot}`,
        "🚧",
        1,
        `${name} has ${x.crew.length} of the ${x.hands} hands ordered to it: no more of its grown are free and well`,
        HAP.crew,
        { n: x.crew.length, lot: x.lot, ref: placeLotRef(place.town, x.lot) },
      );
  }
  // (Those who wait for want of what they work: one alert for them all, at the place where most wait. A town of home
  // crafters filled the line with a notice a house.)
  let waits = 0,
    places = 0,
    most = -1,
    mostN = 0;
  for (const [lot, n] of waiting) {
    waits += n;
    places++;
    if (n > mostN) {
      mostN = n;
      most = lot;
    }
  }
  if (waits)
    add(
      "wait",
      "⏳",
      1,
      places === 1
        ? `${waits} at ${lotWords(place, most)} wait for want of what they work`
        : `${waits} wait for want of what they work, at ${places} places; most at ${lotWords(place, most)} (${mostN})`,
      -1,
      { n: waits, lot: most, ref: most >= 0 ? placeLotRef(place.town, most) : null },
    );
  // (A burial now, or one to come by this time tomorrow: when, and where.)
  const rite = place.rite.length && place.t < place.rite[1]! ? place.rite : null;
  if (rite)
    add(`rite${rite[1]}`, "⚱️", 1, `A burial is held at ${lotWords(place, rite[0]!)}`, HAP.buried, {
      lot: rite[0]!,
      ref: rite[0] === AT.square ? null : placeLotRef(place.town, rite[0]!),
    });
  else
    for (let k = 0; k < place.due.length; k += 4) {
      if (place.due[k]! > place.t + DAY) break;
      if (place.due[k + 1] !== DUE.bury) continue;
      // (Where it will be held, as the burial when it comes is: graveLot. Told nowhere, it was a notice with nowhere to go,
      // and What now? offered it so: first light at 150 on the release's rules.)
      const name = goneNames(world, place)(place.due[k + 2]!),
        hour = Math.floor((place.due[k]! % DAY) / 3600),
        lot = graveLot(place);
      add(
        `bury${place.due[k]}`,
        "⚱️",
        1,
        `${name ?? "One of the town"} is buried ${Math.floor(place.due[k]! / DAY) === day ? "today" : "tomorrow"} at ${String(hour).padStart(2, "0")}:00, at ${lotWords(place, lot)}`,
        HAP.buried,
        { lot, ref: lot === AT.square ? null : placeLotRef(place.town, lot) },
      );
      break;
    }
  out.sort((a, b) => b.level - a.level || b.rare - a.rare);
  return out;
}

/** A place at its tick, for those asked (by their ids, in the order asked): brought to the world's moment first. */
/** Each memory's sign over a head (Q1; host/place.ts THOUGHT, as the inspector's Mood tab shows them). */
const THOUGHT_SIGN: Readonly<Record<number, string>> = {
  [THOUGHT.born]: "👶",
  [THOUGHT.paired]: "💞",
  [THOUGHT.friendDied]: "🕯️",
  [THOUGHT.ofAge]: "🎉",
  [THOUGHT.fire]: "🔥",
  [THOUGHT.games]: "🎲",
  [THOUGHT.feast]: "🍖",
  [THOUGHT.quarrel]: "💢",
  [THOUGHT.brawl]: "👊",
  [THOUGHT.catharsis]: "😮‍💨",
  [THOUGHT.heldBy]: "⛓️",
  [THOUGHT.righted]: "⚖️",
  [THOUGHT.admired]: "🖼️",
  [THOUGHT.newGear]: "🛠️",
  [THOUGHT.robbed]: "🧺",
  [THOUGHT.parted]: "💔",
  // (A fight seen in the street, U13.)
  [THOUGHT.saw]: "😨",
  // (A killing seen, and the fear in the street after one, U14.)
  [THOUGHT.sawKilled]: "😱",
  [THOUGHT.dread]: "😨",
  // (Raiders at the gate, U15.)
  [THOUGHT.raided]: "😨",
};
/** What one at their work is at, as a sign over their head (Q1): by what they do, and at their trade by their trade. */
const ACT_SIGN: Readonly<Record<number, string>> = {
  [ACT.build]: "🧱",
  [ACT.stuff]: "🧱",
  [ACT.brigade]: "🪣",
  [ACT.guard]: "🛡️",
  [ACT.tend]: "🩹",
  [ACT.haul]: "📦",
  [ACT.carry]: "📦",
  [ACT.mourn]: "🕯️",
};
const TRADE_SIGN: readonly string[] = ["", "", "🌾", "🐑", "🔨", "⚖️", "📜"];
/** What stands still about a lot together, to be seen talking (Q1): at ease, eating, visiting, waiting, warming. */
const TALKING: ReadonlySet<number> = new Set([ACT.idle, ACT.eat, ACT.visit, ACT.wait, ACT.warm]);
export function placeFrame(world: World, town: string, ids: readonly number[]): PlaceFrame | null {
  const place = enterPlace(world, town);
  if (!place) return null;
  const p = place.people,
    s = populationContext(world).settlements.get(town as Ref),
    doing = new Array<number>(ACT_WORDS.length).fill(0),
    index = new Map<number, number>();
  for (let i = 0; i < p.n; i++) {
    doing[p.act[i]!]!++;
    index.set(p.id[i]!, i);
  }
  const at: number[] = [],
    to: number[] = [],
    eta: number[] = [],
    trip: number[] = [],
    act: number[] = [],
    hunger: number[] = [],
    tired: number[] = [],
    carries: boolean[] = [],
    why: string[] = [],
    bubble: string[] = [],
    talk: number[] = [],
    warm: boolean[] = [],
    // (Those standing still about each lot, by their place in the list, for who talks with whom.)
    still = new Map<number, number[]>();
  for (const id of ids) {
    const i = index.get(id);
    if (i === undefined) {
      // (Gone since the plan was read: dead, or left. Or one of the plan's own, not of the place.)
      at.push(AT.none);
      to.push(AT.none);
      eta.push(0);
      trip.push(0);
      act.push(ACT.idle);
      hunger.push(0);
      tired.push(0);
      carries.push(false);
      why.push("");
      bubble.push("");
      talk.push(-1);
      warm.push(false);
      continue;
    }
    at.push(p.at[i]!);
    to.push(p.to[i]!);
    eta.push(p.eta[i]!);
    trip.push(p.trip[i]!);
    act.push(p.act[i]!);
    hunger.push(p.needs[i * 4]! / 65535);
    tired.push(p.needs[i * 4 + 1]! / 65535);
    carries.push(p.carry[i]! > 0);
    why.push(whyWords(world, place, i));
    const strong = placeStrongest(place, i),
      a = p.act[i]!;
    bubble.push(
      strong
        ? (THOUGHT_SIGN[Math.abs(strong)] ?? "")
        : a === ACT.work
          ? (TRADE_SIGN[p.sexOcc[i]! & 15] ?? "")
          : (ACT_SIGN[a] ?? ""),
    );
    talk.push(-1);
    warm.push(false);
    if (!p.eta[i] && TALKING.has(a)) {
      const k = bubble.length - 1;
      (still.get(p.at[i]!) ?? still.set(p.at[i]!, []).get(p.at[i]!)!).push(k);
    }
  }
  // Who talks with whom (Q1): about a lot, standing still, two who know each other, each with the first of them still
  // free of those after them; warmly but where they are rivals.
  for (const group of still.values())
    for (let x = 0; x < group.length; x++) {
      const a = group[x]!;
      if (talk[a] !== -1) continue;
      const ia = index.get(ids[a]!)!;
      for (let y = x + 1; y < Math.min(group.length, x + 9); y++) {
        const b = group[y]!;
        if (talk[b] !== -1) continue;
        const r = placeRegard(place, ia, index.get(ids[b]!)!);
        if (r === null) continue;
        talk[a] = b;
        talk[b] = a;
        warm[a] = warm[b] = r > RIVAL_AT;
        break;
      }
    }
  // (What it holds at the day's turn, for the Stocks sheet's lines.)
  stockDay(place);
  return {
    town,
    t: place.t,
    tick: PLACE_TICK,
    ...placeAir(world, place),
    people: Math.round(s?.population ?? p.n),
    kept: p.n,
    households: place.houses.members.filter((m) => m > 0).length,
    at,
    to,
    eta,
    trip,
    act,
    hunger,
    tired,
    carries,
    why,
    bubble,
    talk,
    warm,
    doing,
    notices: placeNotices(world, place),
    managed: !!ordersOf(world, town),
    unsettled: place.moves.length / 4 + place.dead.length / 3,
    month: Math.floor(place.t / MONTH),
    // (When the last fight in its streets began, U13: the page asks for its fights when this changes. Or killing, U14; or
    // raiders seen coming, or a brawl at its market, U15.)
    ...(place.fights?.seen.length ||
    place.kills?.seen.length ||
    place.towns?.raids.length ||
    place.towns?.frays.length
      ? {
          fought: Math.max(
            place.fights?.seen.at(-1)?.t ?? -Infinity,
            place.kills?.seen.at(-1)?.t ?? -Infinity,
            place.towns?.raids.at(-1)?.t ?? -Infinity,
            place.towns?.frays.at(-1)?.t ?? -Infinity,
          ),
        }
      : {}),
    sites: placeSites(world, place)
      .filter((x) => x.inHand)
      .map((x) => ({ lot: x.lot, share: x.share, stopped: x.stopped, raised: x.raised })),
    // (U12. Its homes raised by your hand that stand, by their lots: the town drawn again when one is raised or let go.)
    ...(place.hand?.homes.length
      ? { built: place.hand.homes.filter((_, k) => k % 3 === 0).join(",") }
      : {}),
  };
}

/** A place's people for its sheet: the most pressed first, those of one trade if asked (the world's occupation column). */
export function peopleSheet(
  world: World,
  place: Place,
  occ: number | null,
  most = 60,
  /** The people bar's pins (their pages): those of its people pinned there are pinned here too. */
  pins: readonly string[] = [],
  /** A name sought, an order, a page, a grouping and a ready narrowing (U5): read here as it is asked, never kept. */
  ask: PlacePeopleAsk = {},
): PlacePeopleSheet {
  const p = place.people,
    grown = lifeOf(world).adulthood,
    who = placeWho(world, place),
    trades = new Array<number>(OCCUPATIONS.length).fill(0),
    order: number[] = [],
    young = (i: number) => (place.t / DAY - p.born[i]!) / 365 < grown,
    asked = new Set(pins),
    here = new Set<string>(),
    // (Followed in full by your word, for good: pinned too.)
    byWord = new Set<number>();
  for (let k = 0; k + 1 < (place.pins?.length ?? 0); k += 2)
    if (place.pins![k + 1] === -1) byWord.add(place.pins![k]!);
  const pinned = new Uint8Array(p.n);
  let children = 0,
    pinnedN = 0;
  for (let i = 0; i < p.n; i++) {
    const ref = asked.size ? who(i).ref : "";
    if (asked.has(ref)) here.add(ref);
    if (asked.has(ref) || byWord.has(p.id[i]!)) {
      pinned[i] = 1;
      pinnedN++;
    }
  }
  for (let i = 0; i < p.n; i++) {
    const o = p.sexOcc[i]! & 15;
    trades[o]!++;
    if (o === OCC.dependent && young(i)) children++;
    // (Those of no trade told apart: the young (PEOPLE_YOUNG) and the grown who keep none, most of them old (PEOPLE_OLD).)
    const of = o === OCC.dependent ? (young(i) ? PEOPLE_YOUNG : PEOPLE_OLD) : o;
    if (occ === PEOPLE_PINNED ? pinned[i] : occ === null || o === occ || of === occ) order.push(i);
  }
  // (Those drafted by name, R9: where any are.)
  const draftedBy = new Set<number>(),
    drafts = ordersOf(world, place.town)?.drafted;
  for (let k = 0; k + 1 < (drafts?.length ?? 0); k += 2) draftedBy.add(drafts![k]!);
  // The ready narrowings (U5), each read off what the sheet already tells of one: waiting at their work for want of
  // stuff, hurt or sick (abed, or up with a wound bound), low in mood (as the eye's words call it), no home of their own
  // (in the square, or sheltering in a building), under arms (drafted by name, or standing to arms by the muster).
  const isOnly = (what: PeopleOnly, i: number): boolean =>
    what === "idle"
      ? p.act[i] === ACT.wait
      : what === "ill"
        ? p.health[i] !== 0 || p.ill[i]! > 0
        : what === "unhappy"
          ? p.mood[i]! < -15
          : what === "roofless"
            ? !placeHoused(place, i)
            : p.bound[i] === BOUND_ARMS || draftedBy.has(p.id[i]!);
  const onlyN = PEOPLE_ONLY.map((what) => order.reduce((n, i) => n + (isOnly(what, i) ? 1 : 0), 0));
  // What it was asked, as it is read: anything else is let be.
  const q = typeof ask.q === "string" ? ask.q.trim().slice(0, 40) : "",
    sort: PeopleSort = PEOPLE_SORTS.includes(ask.sort as PeopleSort) ? ask.sort! : "eye",
    // (Each sort's own way where none is said: the most pressed and the oldest first; A to Z, the lowest mood first.)
    up =
      typeof ask.up === "boolean" ? ask.up : sort === "name" || sort === "mood" || sort === "trade",
    group: PeopleGroup | null = PEOPLE_GROUPS.includes(ask.group as PeopleGroup)
      ? ask.group!
      : null,
    only: PeopleOnly | null = PEOPLE_ONLY.includes(ask.only as PeopleOnly) ? ask.only! : null;
  let found = only ? order.filter((i) => isOnly(only, i)) : order;
  // (Names read only where a name is sought or sorted by: a town of four hundred is not named for nothing.)
  const names = new Map<number, string>(),
    nameOf = (i: number): string => {
      let n = names.get(i);
      if (n === undefined) names.set(i, (n = plainName(who(i).name)));
      return n;
    };
  if (q) {
    const sought = plainName(q);
    found = found.filter((i) => nameOf(i).includes(sought));
  }
  const tradeKey = (i: number): number => {
    const o = p.sexOcc[i]! & 15;
    return o === OCC.dependent ? (young(i) ? PEOPLE_YOUNG : PEOPLE_OLD) : o;
  };
  // Who wants the manager's eye first: the pinned, then by what is wrong with them, then how long, then how near a need
  // is to full. Asked otherwise: by name, mood, age or trade, either way, as they were numbered where alike.
  const at = new Map(found.map((i) => [i, attentionOf(place, i)])),
    way = up ? 1 : -1,
    by = (a: number, b: number): number => {
      if (sort === "eye")
        return (
          pinned[b]! - pinned[a]! ||
          (at.get(a)!.score - at.get(b)!.score) * way ||
          p.id[a]! - p.id[b]!
        );
      const x =
        sort === "name"
          ? nameOf(a) < nameOf(b)
            ? -1
            : nameOf(a) > nameOf(b)
              ? 1
              : 0
          : sort === "mood"
            ? p.mood[a]! - p.mood[b]!
            : sort === "age"
              ? p.born[b]! - p.born[a]!
              : tradeKey(a) - tradeKey(b);
      return x * way || p.id[a]! - p.id[b]!;
    };
  // Grouped (U5): by household, by the street front their home is on (the four homes of a block's row side by side,
  // bridge/town.ts townLots), by trade, or by skill at their trade; the groups in their own order, each sorted within.
  const houses = group === "house" ? placeHouseNames(world, place) : null,
    keyOf = (i: number): number => {
      if (group === "house") return place.houses.key[p.house[i]!]!;
      if (group === "street")
        return placeHoused(place, i)
          ? Math.floor(place.houses.home[p.house[i]!]! / STREET_FRONT)
          : -1;
      if (group === "trade") return tradeKey(i);
      return placeSkill(place, i).level;
    },
    groupName = (key: number): string =>
      group === "house"
        ? `The ${houses!(key)} household`
        : group === "street"
          ? key < 0
            ? "No home of their own"
            : `Homes on lots ${key * STREET_FRONT} to ${key * STREET_FRONT + STREET_FRONT - 1}`
          : group === "trade"
            ? key === PEOPLE_YOUNG
              ? "Children"
              : key === PEOPLE_OLD
                ? "Grown, of no trade"
                : `${cap(tradeWords(key, false).replace(/^an? /, ""))}s`
            : (SKILL_GROUPS[key] ?? "Of no skill told"),
    keys = group ? new Map(found.map((i) => [i, keyOf(i)])) : null,
    sizes = new Map<number, number>(),
    groupOrder = (a: number, b: number): number => {
      if (group === "house") {
        const x = houses!(a),
          y = houses!(b);
        return x < y ? -1 : x > y ? 1 : a - b;
      }
      // (The street fronts by their lots, those with no home last; trades as the occupation column; the most skilled first.)
      if (group === "street") return (a < 0 ? 1e9 : a) - (b < 0 ? 1e9 : b);
      return group === "skill" ? b - a : a - b;
    };
  if (keys) for (const k of keys.values()) sizes.set(k, (sizes.get(k) ?? 0) + 1);
  found.sort(keys ? (a, b) => groupOrder(keys.get(a)!, keys.get(b)!) || by(a, b) : by);
  // (So many a page; the page asked kept within those there are.)
  const pages = Math.max(1, Math.ceil(found.length / most)),
    page = Math.min(pages - 1, Math.max(0, Math.floor(Number(ask.page) || 0))),
    from = page * most,
    shown = found.slice(from, from + most),
    groups: { key: number; name: string; n: number }[] = [];
  if (keys)
    for (const i of shown) {
      const k = keys.get(i)!;
      if (groups.at(-1)?.key !== k) groups.push({ key: k, name: groupName(k), n: sizes.get(k)! });
    }
  const posts: { lot: number; name: string }[] = [];
  for (let b = 1; b < place.bldgs.lot.length; b++)
    if (!place.bldgs.site[b])
      posts.push({
        lot: place.bldgs.lot[b]!,
        name: lotWords(place, place.bldgs.lot[b]!).replace(/^the /, ""),
      });
  return {
    trades,
    children,
    all: found.length,
    pinned: pinnedN,
    pinsHere: [...here],
    posts,
    homes: placeHomes(world, place, 6),
    ask: { q, sort, up, page, group, only },
    from,
    most,
    only: onlyN,
    groups,
    // (Its allowed areas, U16: for one order to those picked, and who keeps to which.)
    areas: (place.areas?.list ?? []).map((x, k) => ({ k, name: x.name })),
    kept: placeKeptWords(place),
    rows: shown.map((i) => {
      const needs = [0, 1, 2, 3].map((q) => p.needs[i * 4 + q]! / 65535),
        age = (place.t / DAY - p.born[i]!) / 365,
        attention = at.get(i)!,
        child = age < grown;
      let top = 0;
      for (let q = 1; q < 3; q++) if (needs[q]! > needs[top]!) top = q;
      return {
        ...who(i),
        occ: p.sexOcc[i]! & 15,
        trade: tradeWords(p.sexOcc[i]! & 15, child).replace(/^a /, ""),
        doing: doingWords(place, i, true),
        needs,
        worst: top,
        lack: Math.floor(p.lack[i]! / 144),
        mood: p.mood[i]!,
        attention: attention.words,
        level: attention.level,
        health: p.health[i]!,
        bound:
          p.bound[i] === BOUND_ARMS
            ? "under arms"
            : p.bound[i] === BOUND_SITE
              ? "builder"
              : p.bound[i] && p.bound[i] !== 255
                ? tradeWords(p.bound[i]! - 1, false).replace(/^a /, "")
                : null,
        id: p.id[i]!,
        house: place.houses.key[p.house[i]!]!,
        homeLot: place.houses.home[p.house[i]!]!,
        post: p.bound[i] === 255 ? p.work[i]! : null,
        pinned: pinned[i] === 1,
        age: Math.floor(age),
        young: child,
        drafted: draftedBy.has(p.id[i]!),
        // (Why a draft by name would not stand them to arms now, as the town's muster reads it: host/place.ts armsCrew.)
        undraftable: child
          ? "a child"
          : p.health[i] === 1 || p.health[i] === 2
            ? "abed"
            : p.ill[i]! > 0
              ? "still mending"
              : p.bound[i] && p.bound[i] !== BOUND_ARMS && p.bound[i] !== BOUND_SITE
                ? "held at their work by another order"
                : null,
        group: keys ? keys.get(i)! : null,
        kept: place.areas ? placeKeptName(world, place, i) : null,
      };
    }),
  };
}

/** How many homes stand side by side along one street front: a block's row (bridge/town.ts townLots, BLOCK_LOTS / 2). */
const STREET_FRONT = 4;
/** The People sheet's groups by skill at their trade, by its level (rules/life.ts SKILL_WORDS). */
const SKILL_GROUPS = [
  "New to their trade",
  "A hand at their trade",
  "Able at their trade",
  "Skilled at their trade",
  "Masters of their trade",
];
/** A name as it is sought (U5): of any case, its marks taken off ("Ásta" is found by "asta"). */
export const plainName = (name: string): string =>
  name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The People sheet's narrowing to its young of no trade, and to its grown of no trade (most of them old). */
export const PEOPLE_YOUNG = 100,
  PEOPLE_OLD = 101,
  /** And to those pinned (the people bar's 📌, and those followed by your word). */
  PEOPLE_PINNED = 102;
/**
 * How much one of a place's people wants the manager's eye, said: in want (its days), abed, too low in mood to heed an
 * order, a need near its full; else at ease. Its level is the alert column's (3 grave, 2 to see to, 1 worth knowing, 0
 * none), and its score orders the People sheet.
 */
export function attentionOf(
  place: Place,
  i: number,
): { score: number; level: number; words: string } {
  const p = place.people,
    lack = Math.floor(p.lack[i]! / 144),
    needs = [0, 1, 2, 3].map((q) => p.needs[i * 4 + q]! / 65535),
    top = needs.slice(0, 3).reduce((b, x, q) => (x > needs[b]! ? q : b), 0),
    full = needs[top]!,
    mood = p.mood[i]!,
    NEED = ["hungry", "worn out", "cold"];
  const level =
      lack > 0 || p.health[i] === 1 || p.health[i] === 2
        ? 3
        : mood < MOOD_UNHEEDING || full >= 0.9
          ? 2
          : full >= 0.75 || mood < -15
            ? 1
            : 0,
    words =
      lack > 0
        ? `${lack} ${lack === 1 ? "day" : "days"} in want`
        : p.health[i] === 2
          ? "sick, abed"
          : p.health[i] === 1
            ? "hurt, abed"
            : mood < MOOD_UNHEEDING
              ? "too unhappy to follow orders"
              : full >= 0.9
                ? `very ${NEED[top]}`
                : full >= 0.75
                  ? `${NEED[top]}`
                  : p.health[i] === 3
                    ? "up, a wound bound"
                    : mood < -15
                      ? "low in mood"
                      : "at ease";
  return {
    score: level * 1e6 + lack * 1e3 + Math.round(full * 500) + Math.max(0, -mood),
    level,
    words,
  };
}

/** A place's stores now, good by good (units): its buildings', its pantries' and what is carried. */
function heldOf(place: Place): number[] {
  const { bldgs, houses, people: p } = place,
    out = new Array<number>(GOODS.length).fill(0);
  for (let b = 0; b < bldgs.lot.length; b++)
    for (let g = 0; g < GOODS.length; g++) out[g]! += bldgs.stock[b * GOODS.length + g]!;
  for (let h = 0; h < houses.n; h++)
    for (let k = 0; k < FOODS.length; k++) out[FOODS[k]!]! += houses.pantry[h * FOODS.length + k]!;
  for (let i = 0; i < p.n; i++) if (p.carry[i]! > 0) out[p.carryGood[i]!]! += p.carry[i]!;
  return out.map((x) => x / MICRO);
}
/**
 * What a place held of each good at each day's turn while it was looked at, the last thirty days (the Stocks sheet's
 * lines): read off it as its frames are asked, kept beside it for as long as the page is, and in no save or hash.
 */
const STOCK_DAYS = 30;
const HELD_DAYS = new WeakMap<Place, { day: number; held: number[][] }>();
export function stockDay(place: Place): void {
  const day = Math.floor(place.t / DAY),
    was = HELD_DAYS.get(place);
  if (was && was.day === day) return;
  const held = was && day - was.day < STOCK_DAYS ? was.held : [];
  held.push(heldOf(place));
  if (held.length > STOCK_DAYS) held.splice(0, held.length - STOCK_DAYS);
  HELD_DAYS.set(place, { day, held });
}

/** What each good is made of in a place's land, as its making chain names it (null: it is what it is). */
export function placeStuff(world: World, place: Place): (good: number) => string | null {
  let stuff: ReturnType<typeof townStuff> | null = null;
  const of = () => (stuff ??= townStuff(world, place.cell, Math.floor(place.t / YEAR)));
  return (good) => {
    const id = GOODS[good]?.id;
    if (id === "tools") return of().tool.name;
    if (id === "clothing") return of().cloth.name;
    if (id === "pottery") return of().clay.name;
    if (id === "copper" || id === "tin" || id === "iron")
      return of().ore?.yields === id ? `smelted from ${of().ore!.name}` : null;
    return null;
  };
}

/** A place's goods for its sheet: each it holds or made or used today, where it lies, what it is made of. */
export function stocksSheet(world: World, place: Place): PlaceStocksSheet {
  const { bldgs, houses, people: p } = place,
    orders = ordersOf(world, place.town),
    stuff = placeStuff(world, place),
    rows: PlaceStockRow[] = [];
  let food = 0;
  for (let g = 0; g < GOODS.length; g++) {
    const where: { ref: string | null; name: string; n: number }[] = [];
    for (let b = 0; b < bldgs.lot.length; b++) {
      const n = bldgs.stock[b * GOODS.length + g]! / MICRO;
      if (n > 0)
        where.push({
          ref: placeLotRef(place.town, bldgs.lot[b]!),
          name: lotWords(place, bldgs.lot[b]!).replace(/^the /, ""),
          n,
        });
    }
    const f = FOODS.indexOf(g);
    let pantries = 0,
      hand = 0;
    if (f >= 0) for (let h = 0; h < houses.n; h++) pantries += houses.pantry[h * FOODS.length + f]!;
    for (let i = 0; i < p.n; i++) if (p.carry[i]! > 0 && p.carryGood[i] === g) hand += p.carry[i]!;
    if (pantries > 0) where.push({ ref: null, name: "pantries", n: pantries / MICRO });
    if (hand > 0) where.push({ ref: null, name: "in hand", n: hand / MICRO });
    where.sort((a, b) => b.n - a.n);
    const held = where.reduce((n, w) => n + w.n, 0),
      made = place.madeDay[g]! / MICRO,
      used = place.usedDay[g]! / MICRO;
    if (GOODS[g]!.food) food += held;
    if (
      held <= 0 &&
      made <= 0 &&
      used <= 0 &&
      place.cameDay[g]! <= 0 &&
      !orders?.forbidden.includes(g)
    )
      continue;
    // (How long it lasts at the rate it is used today, the day's share gone; food by its mouths, a unit a month each.)
    const gone = Math.max(1 / 24, (((place.t % DAY) + DAY) % DAY) / DAY),
      perDay = used / gone;
    rows.push({
      good: g,
      name: GOODS[g]!.name,
      food: GOODS[g]!.food,
      stuff: stuff(g),
      held,
      made,
      used,
      came: place.cameDay[g]! / MICRO,
      where,
      forbidden: !!orders?.forbidden.includes(g),
      unit: GOODS[g]!.food ? "months' food" : "units",
      days: perDay > 0 ? held / perDay : null,
      trend: (HELD_DAYS.get(place)?.held ?? []).map((d) => d[g] ?? 0),
    });
  }
  // (A unit of food is one person's for a month.)
  return {
    rows,
    hold: orders?.hold ?? 0,
    foodDays: p.n > 0 ? (food * 30) / p.n : 0,
    remedies: healerRow(world, place),
  };
}

/** The units of a good a town's bill asks it to hold (null: no bill; 0: make none). */
function billUntil(world: World, place: Place, g: number): number | null {
  const bills = ordersOf(world, place.town)?.bills ?? [];
  for (let k = 0; k + 1 < bills.length; k += 2) if (bills[k] === g) return bills[k + 1]!;
  return null;
}
/** A good's step for a bill's keys: a tenth of what is held, to a round number (at the least one). */
const billStep = (held: number): number =>
  10 ** Math.max(0, Math.floor(Math.log10(Math.max(10, held))) - 1);
/**
 * A town's bills (N10), good by good of those its land knows how to make, the billed first in their order: what it holds,
 * its bill, its makers, those at it now, where it is made. Only those made at a building's lot where one is given.
 */
export function billRows(world: World, place: Place, lot: number | null = null): PlaceBillRow[] {
  const bills = ordersOf(world, place.town)?.bills ?? [],
    p = place.people,
    rows: PlaceBillRow[] = [];
  for (const { good, makers } of placeMakings(place)) {
    const b = placeMakingAt(place, good),
      at = b >= 0 ? place.bldgs.lot[b]! : null;
    if (lot !== null && at !== lot) continue;
    const held = placeHeld(place, good),
      k = bills.findIndex((x, j) => j % 2 === 0 && x === good);
    // (Those at it now: makers at work where it is made, at a making of it.)
    let making = 0;
    for (let i = 0; i < p.n; i++)
      if (
        p.act[i] === ACT.work &&
        (p.sexOcc[i]! & 15) === OCC.crafter &&
        p.craft[i] &&
        RECIPES[p.craft[i]! - 1]!.output[0] === good &&
        p.why[i] !== WHY.billMet
      )
        making++;
    rows.push({
      good,
      name: GOODS[good]!.name,
      unit: GOODS[good]!.food ? "months' food" : "units",
      held,
      until: k >= 0 ? bills[k + 1]! : null,
      step: billStep(held),
      makers,
      making,
      where:
        at !== null
          ? lotWords(place, at).replace(/^the /, "")
          : good === G.coal || good === G.oil
            ? "outside the town"
            : "at home",
      ref: at !== null ? placeLotRef(place.town, at) : null,
      order: k >= 0 ? k / 2 : null,
    });
  }
  return rows.sort((a, b) => (a.order ?? 1e9) - (b.order ?? 1e9) || a.good - b.good);
}
/** What one of a town's stores takes (N10): its market (0) every good; its granary (1) its foods. */
export function storeTakes(world: World, place: Place, store: number): PlaceStoreTakes {
  const refuse = ordersOf(world, place.town)?.refuse ?? [],
    refused = (g: number) => {
      for (let k = 0; k + 1 < refuse.length; k += 2)
        if (refuse[k] === store && refuse[k + 1] === g) return true;
      return false;
    };
  return {
    store,
    goods: (store === 1 ? FOODS : GOODS.map((_, g) => g)).map((g) => ({
      good: g,
      name: GOODS[g]!.name,
      takes: !refused(g),
      held: placeHeld(place, g),
    })),
  };
}
/** What befell a place since a moment (O1), counted from its log: how long, and a line of each kind that came about. */
export function placeSince(
  world: World,
  place: Place,
  since: number,
): { days: number; lines: readonly string[] } {
  const n = new Map<number, number>(),
    want = (what: number) => n.get(what) ?? 0;
  let dead = 0;
  for (const x of place.log)
    if (x.t >= since) {
      n.set(x.what, want(x.what) + 1);
      if (hapIsDeath(x.what)) dead++;
    }
  const of = (k: number, one: string, many: string) => (k === 1 ? `1 ${one}` : `${k} ${many}`),
    lines: string[] = [];
  const born = want(HAP.born),
    came = want(HAP.came),
    left = want(HAP.left);
  if (born || dead)
    lines.push(
      [born ? of(born, "was born", "were born") : null, dead ? of(dead, "died", "died") : null]
        .filter(Boolean)
        .join(", ") +
        (want(HAP.starved) ? ` (${want(HAP.starved)} of want)` : "") +
        ".",
    );
  if (came || left)
    lines.push(
      [
        came ? of(came, "came to the town", "came to the town") : null,
        left ? of(left, "left it", "left it") : null,
      ]
        .filter(Boolean)
        .join(", ") + ".",
    );
  if (want(HAP.paired)) lines.push(`${of(want(HAP.paired), "pair was", "pairs were")} made.`);
  if (want(HAP.struckHurt) + want(HAP.hurt) + want(HAP.wounded))
    lines.push(`${want(HAP.struckHurt) + want(HAP.hurt) + want(HAP.wounded)} were hurt.`);
  if (want(HAP.broke))
    lines.push(`${of(want(HAP.broke), "broke down", "broke down")}, a mood too low to bear.`);
  if (want(HAP.judged))
    lines.push(`${of(want(HAP.judged), "was", "were")} brought before its justice.`);
  if (want(HAP.madeWork)) lines.push(`${of(want(HAP.madeWork), "work was", "works were")} made.`);
  if (want(HAP.brawl)) lines.push(`${of(want(HAP.brawl), "came to blows", "came to blows")}.`);
  if (want(HAP.killed)) lines.push(`${of(want(HAP.killed), "was", "were")} killed in the town.`);
  // (U15: raiders at the gate, and blows at the market with those come from a town it stands against.)
  if (want(HAP.raid)) lines.push("Raiders came up the road, and the town raised its alarm.");
  if (want(HAP.fray))
    lines.push(
      `${of(want(HAP.fray), "came to blows", "came to blows")} at the market with those come from another town.`,
    );
  if (want(HAP.stole))
    lines.push(`${of(want(HAP.stole), "stole", "stole")} from other households, in want.`);
  if (want(HAP.caught))
    lines.push(
      `${of(want(HAP.caught), "was", "were")} caught stealing by the watch at the guard's post.`,
    );
  void world;
  return { days: Math.max(0, Math.round((place.t - since) / DAY)), lines };
}
/** A place's healer for its sheets (N9; null: its land knows no herb-lore, or none is chosen yet). */
export function healerRow(world: World, place: Place): PlaceHealerRow | null {
  const h = placeHealer(place);
  if (h.i < 0) return null;
  const p = place.people,
    w = placeWho(world, place)(h.i);
  let abed = 0,
    festering = 0;
  for (let i = 0; i < p.n; i++)
    if (p.health[i] === 1) {
      abed++;
      if (placeWound(place, i).fester > 0) festering++;
    }
  return {
    ref: w.ref,
    name: w.name,
    doing:
      p.why[h.i] === WHY.tend
        ? "at the bedside of one of the hurt"
        : p.why[h.i] === WHY.herbs
          ? "gathering remedies about the fields"
          : actWords(p, h.i),
    doses: h.doses,
    wanted: h.wanted,
    abed,
    festering,
  };
}

/** A place's hands for its Work sheet. */
/** The kinds of work one's skill is called by (SKILL_KINDS' order). */
export const SKILL_NAMES: readonly string[] = [
  "Hunting",
  "Fields",
  "Herds",
  "Crafts",
  "Hauling",
  "Leading",
  "Building",
  "Healing",
  "Fire watch",
  "Cooking",
];
/**
 * The grid's skill columns: those a priority is set for (PRIO_KINDS' order), then the town's own kinds of work (U10:
 * healing and cooking, PLACE_OWN_KINDS' order, set in the town only; U18: training, by their skill with the herds, and
 * teaching, by their skill at leading), then hunting, which takes none (no one of a town hunts: its land's foragers do,
 * outside it).
 */
const GRID_SKILLS: readonly number[] = [
  SK.fields,
  SK.herds,
  SK.crafts,
  SK.hauling,
  SK.building,
  SK.fire,
  SK.healing,
  SK.cooking,
  SK.herds,
  SK.leading,
  SK.hunting,
];
/** How many of a place's people its priorities grid shows at once. */
export const GRID_ROWS = 48;

/**
 * A place's priorities grid (PlaceWorkSheet.grid): narrowed to a trade where one is said, and to a name sought (U5), so
 * many a page.
 */
function prioGrid(
  world: World,
  place: Place,
  occ: number | null,
  ask: { readonly q?: unknown; readonly page?: unknown } = {},
): PlaceWorkSheet["grid"] {
  const p = place.people,
    grown = lifeOf(world).adulthood,
    who = placeWho(world, place),
    // (Its teacher as set, the moment it is set: U18.)
    ti = placeTeacher(world, place),
    teacher = ti >= 0 ? p.id[ti]! : -1,
    q = typeof ask.q === "string" ? ask.q.trim().slice(0, 40) : "",
    sought = plainName(q),
    list: { i: number; kinds: number[] | null }[] = [];
  for (let i = 0; i < p.n; i++) {
    const o = p.sexOcc[i]! & 15;
    if (!(MANAGED_TRADES as readonly number[]).includes(o)) continue;
    if (occ !== null && o !== occ) continue;
    if ((place.t / DAY - p.born[i]!) / 365 < grown) continue;
    if (q && !plainName(who(i).name).includes(sought)) continue;
    list.push({ i, kinds: placePrio(world, place, p.id[i]!) });
  }
  // (Those with priorities set first; then by trade, then as they were numbered.)
  list.sort(
    (a, b) =>
      (a.kinds ? 0 : 1) - (b.kinds ? 0 : 1) ||
      (p.sexOcc[a.i]! & 15) - (p.sexOcc[b.i]! & 15) ||
      p.id[a.i]! - p.id[b.i]!,
  );
  const pages = Math.max(1, Math.ceil(list.length / GRID_ROWS)),
    page = Math.min(pages - 1, Math.max(0, Math.floor(Number(ask.page) || 0))),
    from = page * GRID_ROWS;
  return {
    kinds: ["Fields", "Herds", "Crafts", "Hauling", "Building", "Fire watch"],
    skills: GRID_SKILLS.map((k) => SKILL_NAMES[k]!),
    all: list.length,
    q,
    page,
    from,
    most: GRID_ROWS,
    // (The town's own kinds of work, U10, after the priorities: healing and cooking, each over its skill's column.)
    own: [
      {
        key: "healing",
        name: OWN_NAMES.healing,
        words: OWN_WORDS.healing,
        not: place.matched.healer
          ? null
          : "Its land knows no herb-lore: the town keeps no healer, so healing set steers no one",
      },
      { key: "cooking", name: OWN_NAMES.cooking, words: OWN_WORDS.cooking, not: null },
      // (U18. Training, its keepers only, where its land keeps a flock; teaching, any of its grown.)
      {
        key: "training",
        name: OWN_NAMES.training,
        words: OWN_WORDS.training,
        not: placeFlock(world, place)
          ? null
          : "Its land keeps no flock its keepers lead: there are no beasts to train",
        trades: [OCC.herder],
      },
      { key: "teaching", name: OWN_NAMES.teaching, words: OWN_WORDS.teaching, not: null },
    ],
    rows: list.slice(from, from + GRID_ROWS).map(({ i, kinds }) => {
      const o = p.sexOcc[i]! & 15,
        w = who(i);
      return {
        id: p.id[i]!,
        ref: w.ref,
        name: w.name,
        occ: o,
        skill: placeSkill(place, i).words,
        // (Of themselves: their own trade and no other, building when a site's crew is made up, and a fire near them.)
        kinds: kinds ?? [...MANAGED_TRADES.map((t) => (t === o ? 3 : 0)), 1, PRIO_FIRE_OWN],
        set: !!kinds,
        turned: p.turn[i]!,
        own: [
          ownOf(place, p.id[i]!, OWN.healing),
          ownOf(place, p.id[i]!, OWN.cooking),
          ownOf(place, p.id[i]!, OWN.training),
          ownOf(place, p.id[i]!, OWN.teaching),
        ],
        teacher: teacher === p.id[i],
        healer: place.healer === p.id[i],
        hours: !!place.hours?.has(p.id[i]!),
        skills: (() => {
          const all = placeSkills(world, place, i);
          return GRID_SKILLS.map((k) => {
            const x = all[k]!;
            return {
              hours: x.hours,
              level: x.level,
              words: x.words,
              fit: x.fit,
              passion: x.passion,
            };
          });
        })(),
      };
    }),
  };
}

export function workSheet(
  world: World,
  place: Place,
  /** The trade its priorities grid is narrowed to (null: all). */
  gridOcc: number | null = null,
  /** The name its grid is narrowed to, and its page (U5). */
  gridAsk: { readonly q?: unknown; readonly page?: unknown } = {},
): PlaceWorkSheet {
  const p = place.people,
    grown = lifeOf(world).adulthood,
    hands = MANAGED_TRADES.map(() => 0);
  const working = place.bldgs.lot.map(() => 0);
  let leaders = 0,
    dependents = 0,
    waiting = 0,
    inWant = 0,
    unheeding = 0,
    abed = 0;
  for (let i = 0; i < p.n; i++) {
    const occ = p.sexOcc[i]! & 15,
      k = (MANAGED_TRADES as readonly number[]).indexOf(occ);
    if (k >= 0 && (place.t / DAY - p.born[i]!) / 365 >= grown) hands[k]!++;
    else if (occ === OCC.leader) leaders++;
    else dependents++;
    if (p.act[i] === ACT.wait) waiting++;
    if (p.lack[i]! >= 144) inWant++;
    if (p.mood[i]! < MOOD_UNHEEDING) unheeding++;
    if (p.ill[i]! > 0 && p.health[i] !== 3) abed++;
    const b = place.bldgs.lot.indexOf(p.work[i]!);
    if (b > 0) working[b]!++;
  }
  const shut = ordersOf(world, place.town)?.shut ?? [],
    stuff = placeSites(world, place).length ? builtOf(world, place.cell) : "",
    sites: PlaceSiteRow[] = placeSites(world, place).map((x) => ({
      ask: x.n,
      ref: placeLotRef(place.town, x.lot),
      name: lotWords(place, x.lot)
        .replace(/^the /, "")
        .replace(/'s site$/, ""),
      share: x.share,
      stage: siteStage(x.share, x.kind),
      inHand: x.inHand,
      hands: x.hands,
      most: x.most,
      busy: x.busy,
      spares:
        x.answer === "glad"
          ? "all it can spare: the town took the asking up gladly"
          : x.answer === "grudged"
            ? "seven in ten of what it could spare: the town grudged the asking"
            : "half of what it could spare: the town took up half the asking",
      stuff,
      lying: x.stuff,
      wants: x.wants,
      stopped: x.stopped,
      raised: x.raised,
      months: x.months,
    }));
  return {
    unheeding,
    abed,
    sites,
    buildings: place.bldgs.lot
      .map((lot, b) => ({
        lot,
        ref: placeLotRef(place.town, lot),
        name: lotWords(place, lot).replace(/^the /, ""),
        working: working[b]!,
        shut: shut.includes(lot),
      }))
      .filter((x, b) => b > 0 && !place.bldgs.site[b] && (x.working > 0 || x.shut)),
    hands,
    shares: ordersOf(world, place.town)?.work ?? null,
    leaders,
    dependents,
    waiting,
    inWant,
    unsettled: place.moves.length / 4 + place.dead.length / 3,
    healer: healerRow(world, place),
    bills: billRows(world, place),
    grid: prioGrid(world, place, gridOcc, gridAsk),
  };
}

/** How many times as long, said: "twice", "half again", "1.3 times". */
function timesWords(x: number): string {
  return Math.abs(x - 2) < 0.01
    ? "twice"
    : Math.abs(x - 1.5) < 0.01
      ? "half again"
      : Math.abs(x - 3) < 0.01
        ? "three times"
        : Math.abs(x - 4) < 0.01
          ? "four times"
          : `${Math.round(x * 10) / 10} times`;
}

/** What ails one of a place's people, said: "Hurt at their work", "Sick of the red flux". */
export function ailWords(place: Place, i: number): string {
  const { cause } = hurtOf(place, i);
  if (place.people.health[i] === 2)
    return `Sick of ${(place.ills[cause - CAUSE.sickness] ?? "a sickness").split("|")[0]}`;
  return cause === CAUSE.battle
    ? "Wounded in battle"
    : cause >= CAUSE.fire && CAUSE_WORDS[cause]
      ? `Hurt ${CAUSE_WORDS[cause]}`
      : cause === CAUSE.accident
        ? "Hurt at their work"
        : "Ailing";
}

/** How far a wound has festered, said (rules/healing.ts: FESTER_MOST kills). */
export function festerWords(load: number): string {
  return load >= 48
    ? "festering past bearing, the fever high"
    : load >= 24
      ? "festering, the fever rising"
      : load >= 8
        ? "festering"
        : "beginning to fester";
}
/** How much a hurt hurts, said (0 … 1). */
export function painWords(pain: number): string {
  return pain >= 0.75
    ? "in great pain"
    : pain >= 0.5
      ? "in pain"
      : pain >= 0.25
        ? "aching"
        : pain > 0
          ? "a little sore"
          : "no pain";
}

export const TENDED_WORDS = {
  hospital: "at the town's hospital",
  healer: "by the town's healer",
  household: "by their household",
  kin: "by kin",
} as const;

/** How one of a place's people is, said in full (null: well): what ails them, how long, who tends them. */
export function healthWords(world: World, place: Place, i: number): string | null {
  const p = place.people,
    days = Math.ceil(p.ill[i]! / 144),
    more = `${days} more ${days === 1 ? "day" : "days"}`;
  if (!p.health[i]) return null;
  if (p.health[i] === 3) {
    // (What the member bound takes of their work and their going till it is mended: rules/anatomy.ts limbShare.)
    const takes = woundTakes(world, place, i),
      member = hurtOf(place, i).member,
      where = member ? placeMember(world, place, i, member) : null,
      leads = (p.sexOcc[i]! & 15) === OCC.leader || (p.sexOcc[i]! & 15) === OCC.dependent,
      work =
        takes.handling > 0 && !leads
          ? takes.handling >= 1
            ? ", and no work of their hands till then"
            : `, their work worth ${Math.round((1 - takes.handling) * 100)} in a hundred of what it was till then`
          : "",
      walk =
        takes.going > 0 ? `, a walk taking them ${timesWords(gaitOf(takes.going))} as long` : "";
    return `Up again with the wound${where ? ` to ${where}` : ""} bound: ${more} of mending${work}${walk}`;
  }
  const mark = p.health[i] === 1 ? placeMark(world, place, i) : null,
    x = p.health[i] === 1 ? placeWound(place, i) : null,
    wound = !x
      ? ""
      : `${x.bleeding > 0 ? `, bleeding (${pct(x.bleeding)} of their blood in ten minutes)` : x.dressed ? "" : ", the wound not yet dressed"}${x.fester > 0 ? `, the wound ${festerWords(x.fester)}` : ""}${x.faint ? ", too faint to stand" : ""}`;
  return `${ailWords(place, i)}${mark ? `, in ${mark.member}` : ""}${wound}: abed ${more}${x && (x.fester > 0 || x.faint) ? " at the least" : ""}, tended ${TENDED_WORDS[tendedOf(place, i)]}`;
}

/** What a wound left one of a place's people with for good, said (null: nothing). */
export function markWords(world: World, place: Place, i: number): string | null {
  const m = placeMark(world, place, i);
  if (!m) return null;
  const member = `${m.member.charAt(0).toUpperCase()}${m.member.slice(1)}`;
  if (m.outcome !== "lame") return `A scar on ${m.member}`;
  // (What it takes of their going or their handling: the share of their body's legs or arms that the member was.)
  const p = place.people,
    mark = p.mark[i]!,
    f = placeLimbs(world, place, i),
    share = limbShare(MEMBERS[(mark & 15) - 1]!, f.legs, f.arms),
    leads = (p.sexOcc[i]! & 15) === OCC.leader;
  return share.going > 0
    ? `${member} was left lame: they walk with a limp, a walk taking them ${timesWords(gaitOf(share.going))} as long`
    : `${member} was left stiff: ${
        leads
          ? "their work is words, and is worth what it was"
          : share.handling >= 1
            ? "they can do no work of their hands"
            : `their work is worth ${Math.round((1 - share.handling) * 100)} in a hundred of what it was`
      }`;
}

/** Who tends a place's hurt and sick, and what its land knows of care (rules/wounds.ts CARE_PRINCIPLES), said. */
export function careWords(place: Place): string {
  const care = place.matched.care ?? 0,
    hospital = place.bldgs.kind.some(
      (k, b) => b > 0 && !place.bldgs.site[b] && CIVICS[k]?.kind === "hospital",
    );
  return `${hospital ? "The town keeps a hospital: its hurt and sick are tended there." : place.matched.healer ? "The town keeps a healer, for its land knows herb-lore: its hurt and sick are tended by them." : "Its land knows no herb-lore, and the town keeps no healer: its hurt and sick are tended by their households."} ${care > 0 ? `By what its land knows of care, a wound heals ${Math.round(HEAL_CARE * care * 100)} in a hundred sooner and half as many limbs again are saved from laming as care is known (${Math.round(care * 100)} in a hundred of it).` : "Its land knows nothing yet of the care of wounds."}`;
}

const pctOf = (x: number) => `${Math.round(x * 1000) / 10}`;

/** What threatens a place now, whom it has touched, and what it can be held to against it (its Dangers sheet). */
export function dangersSheet(world: World, place: Place): PlaceDangersSheet {
  const p = place.people,
    h = place.houses,
    ctx = populationContext(world),
    s = ctx.settlements.get(place.town as Ref),
    total = ctx.provinces.get(place.cell)?.total() ?? 0,
    share = s && total > 0 ? Math.min(1, s.population / total) : 1,
    orders = ordersOf(world, place.town),
    who = placeWho(world, place),
    day = Math.floor(place.t / DAY),
    year = Math.floor(place.t / YEAR),
    now: { icon: string; words: string; ref: string | null }[] = [],
    hurt: { name: string; words: string; ref: string }[] = [];
  // What bears on it now.
  const fire = fireNow(place);
  if (fire)
    now.push({
      icon: "🔥",
      words: `${fire.words}.`,
      ref: fire.lot === AT.square ? null : placeLotRef(place.town, fire.lot),
    });
  if (place.matched.sieged)
    now.push({
      icon: "🏰",
      words: "A siege lies about the town. No one goes out to its fields.",
      ref: null,
    });
  const health = healthOf(world),
    last = health?.land(place.cell)?.last,
    sickness = last && year - last.year <= 1 ? health!.get(last.sickness) : undefined;
  let sick = 0,
    abed = 0,
    want = 0,
    arms = 0,
    hands = 0;
  for (let i = 0; i < p.n; i++) {
    if (p.health[i] === 2) sick++;
    if (p.lack[i]! >= 144) want++;
    if (p.bound[i] === BOUND_ARMS) arms++;
    const occ = p.sexOcc[i]! & 15;
    if (
      occ >= OCC.farmer &&
      occ <= OCC.trader &&
      (place.t / DAY - p.born[i]!) / 365 >= lifeOf(world).adulthood
    )
      hands++;
    if (p.health[i] === 1 && (p.cause[i]! & 7) >= CAUSE.fire) {
      abed++;
      if (hurt.length < 40) {
        const w = who(i),
          days = Math.ceil(p.ill[i]! / 144);
        hurt.push({
          name: w.name,
          words: `${healthWords(world, place, i) ?? ailWords(place, i)}`,
          ref: w.ref,
        });
      }
    }
  }
  if (sickness)
    now.push({
      icon: "🤒",
      words: `${sickness.name} is about in its land: ${sick} of the town lie sick of it now.`,
      ref: sickness.ref,
    });
  const fed = place.matched.fed ?? 1000;
  if (fed < 1000)
    now.push({
      icon: "🌾",
      words: `Its land's food met ${Math.round(fed / 10)} in a hundred of its needs in the year last reckoned${fed < 800 ? ": a lean year. Those long in want are the first it takes" : ""}. ${want} of the town have gone a day or more in want.`,
      ref: null,
    });
  // (Its dead of what struck it, of its battles, of a sickness and of want, this year and last: by the count kept beside
  // its log, which lets go of its oldest lines.)
  const c = place.counts;
  for (let k = 0; k < c.length; k += 4) {
    const what = c[k + 1]!,
      n = c[k + 3]!;
    if (what === HAP.died) continue;
    const x = { t: 0, what, id: 0, a: c[k + 2]!, b: 0 },
      when = c[k] === year ? "this year" : "last year";
    now.push(
      what === HAP.sick
        ? {
            icon: "🤒",
            words: `${n} of the town took ${(place.ills[x.a] ?? "a sickness").split("|")[0]} when it came ${when}, and lived.`,
            ref: hapRef(place, x),
          }
        : {
            icon: what === HAP.fell ? "⚔️" : "🕯️",
            words: `${n} of the town ${hapMany(place, what, x.a)} ${when}.`,
            ref: hapRef(place, x),
          },
    );
  }
  if (abed > 0)
    now.push({
      icon: "🩹",
      words: `${abed} lie abed, hurt by what struck the town or wounded in its battles.`,
      ref: null,
    });
  if (!now.length)
    now.push({
      icon: "🕊️",
      words: "Nothing threatens the town now, and none of its people lie hurt by what has.",
      ref: null,
    });
  // Its homeless.
  let households = 0,
    people = 0,
    sheltered = 0,
    roofless = 0;
  for (let k = 0; k < h.n; k++) {
    if (h.members[k]! <= 0 || h.lost[k]! < 0) continue;
    // (Those with no roof are told of for as long as they have none.)
    if (h.home[k]! < 0) roofless += h.members[k]!;
    else if (day - h.lost[k]! > 60) continue;
    households++;
    people += h.members[k]!;
    if (place.bldgs.lot.indexOf(h.home[k]!) > 0) sheltered += h.members[k]!;
  }
  const options: { lot: number; name: string }[] = [];
  for (let b = 1; b < place.bldgs.lot.length; b++)
    if (!place.bldgs.site[b])
      options.push({
        lot: place.bldgs.lot[b]!,
        name: lotWords(place, place.bldgs.lot[b]!).replace(/^the /, ""),
      });
  // What it can be held to: the world's own answers (rules/lessons.ts), said by what they do, who they take, what they cost.
  const cost = (asks: number) =>
      `Takes ${pctOf(asks * ASK_PULL.glad)} in a hundred of its hands from its fields while it stands.`,
    responses = HELD.map((what) => {
      const on = !!orders?.held.includes(what),
        r = LESSON_RESPONSE.get(what);
      if (what === "muster")
        return {
          what,
          name: "Stand to arms",
          on,
          does: `Its land's defenders count ${pctOf(ASK_PULL.glad * share)} in a hundred more when its land is fought for, as a town that has put its arms first.`,
          who: on
            ? `${arms} of its grown stand in the square in their working hours.`
            : `${armsWanted(hands)} of its grown would stand in the square in their working hours.`,
          cost: cost(1),
          gain: `Defence +${pctOf(ASK_PULL.glad * share)}%`,
          price: `${pctOf(ASK_PULL.glad)}% of its workers`,
        };
      const most = r?.most ?? 0;
      return {
        what,
        name:
          what === "firebreaks"
            ? "Keep a fire watch"
            : what === "quarantine"
              ? "Keep the sick apart"
              : "Put grain by",
        on,
        does:
          what === "firebreaks"
            ? `A fire on the town burns ${pctOf(most)} in a hundred fewer of its homes, and kills as many fewer.`
            : what === "quarantine"
              ? `A sickness in its land takes ${pctOf(most * share)} in a hundred fewer of its land's people (this town's part of them); here, ${pctOf(most)} in a hundred fewer take it.`
              : `Its land can keep about ${Math.round(most * share * 30)} days more of its food than a year's keeping lets it now (this town's part). Of use where its land wins more than it eats in its good years; a land that eats all it wins has nothing to put by.`,
        who:
          what === "firebreaks"
            ? `${watchWanted(hands)} of its grown keep the watch and go to any fire in the town; those who live within a cry of it turn out as they would without.`
            : what === "quarantine"
              ? "Households with sickness in them keep from the square."
              : "Its households, each putting by from what it brings in.",
        cost: cost(r?.asks ?? 0),
        gain:
          what === "firebreaks"
            ? `−${pctOf(most)}% homes burnt`
            : what === "quarantine"
              ? `−${pctOf(most)}% sicken`
              : `+${Math.round(most * share * 30)} days' food kept`,
        price: `${pctOf((r?.asks ?? 0) * ASK_PULL.glad)}% of its workers`,
      };
    });
  return {
    now,
    hurt,
    care: careWords(place),
    homeless: { households, people, sheltered, roofless, cold: placeCold(world, place) },
    shelter: { lot: orders && orders.shelter >= 0 ? orders.shelter : null, options },
    responses,
  };
}

/** The names of those gone from a place (dead, or left), by what the telling of their going kept of them (null: nothing kept). */
export function goneNames(world: World, place: Place): (id: number) => string | null {
  const kept = new Map<number, readonly [number, number]>();
  for (const x of place.log) if (x.k !== undefined) kept.set(x.id, [x.s ?? 0, x.k]);
  const names = placeNames(world, place);
  return (id) => {
    const one = kept.get(id);
    return one ? names(id, one[0], one[1]) : null;
  };
}

/** One of a place's people by their number, named: one living by who they are, one gone by what their going kept of them. */
export function placeNamed(world: World, place: Place): (id: number) => string | null {
  const who = placeWho(world, place),
    gone = goneNames(world, place);
  return (id) => {
    const i = placeIndexOf(place, id);
    return i >= 0 ? who(i).name : gone(id);
  };
}
/** A day of a place's clock, said: "day 41 of year 150". */
export function placeDay(t: number): string {
  const d = Math.floor(t / DAY);
  return `day ${(((d % 365) + 365) % 365) + 1} of year ${Math.floor(d / 365)}`;
}

/** Of a kind that is counted, how many a day tells one by one; and of a death, a hurt or a home lost. */
const LOG_EACH = 4,
  LOG_GRAVE = 12;

/**
 * What has happened in a place, day by day, the latest first, each said with who it befell and the page that tells of
 * them. A death, a hurt, a home lost has a line of its own however many there were; of the rest a day tells the latest
 * few of a kind and counts the others ("and 38 more came to the town").
 */
/** The happenings that are of two of a town's people: `a` the other (R7). */
const HAP_WITH: ReadonlySet<number> = new Set([
  HAP.paired,
  HAP.quarrel,
  HAP.brawl,
  HAP.parted,
  HAP.stole,
  HAP.caught,
  HAP.judged,
  // (U14: `a` the one who killed them, where the town knows who.)
  HAP.killed,
]);
/** U15. The page of a raid met or a brawl at the market a line of the log tells of (null: none kept). */
export function townsRef(place: Place, x: PlaceHap): string | null {
  if (x.what === HAP.raid) {
    const r = place.towns?.raids.find((q) => q.t === x.t);
    return r ? placeRaidRef(place.town, r.party) : null;
  }
  if (x.what === HAP.fray) {
    // (Its brawl: begun then, with that town's folk, this one of the town at blows in it; one is in one brawl an hour.)
    const f =
      place.towns?.frays.find(
        (q) => q.t === x.t && q.town === x.a && q.pairs.some((pr) => pr.a === x.id),
      ) ?? place.towns?.frays.find((q) => q.t === x.t);
    return f
      ? placeFrayRef(
          place.town,
          f.t,
          Math.max(
            0,
            f.pairs.findIndex((q) => q.a === x.id),
          ),
          f.party,
        )
      : null;
  }
  return null;
}
/**
 * Where the eye can go for a happening of the log (R7): to whom it was of and whom it was with, where they are of the
 * town still; to where it happened, where its telling keeps it (a work made or a masterwork: `a`, its lot; a crew put to a
 * site: `a`; a home moved to: `b`).
 */
function logGo(
  place: Place,
  x: PlaceHap,
  index: ReadonlyMap<number, number>,
  who: (i: number) => { readonly name: string },
  name: string | null,
): PlaceLogSheet["rows"][number]["go"] {
  const go: { id: number | null; lot: number | null; words: string }[] = [];
  if (name !== null) go.push({ id: x.id, lot: null, words: `Go to ${name}` });
  const j = HAP_WITH.has(x.what) && x.a ? index.get(x.a) : undefined;
  if (j !== undefined) go.push({ id: x.a, lot: null, words: `Go to ${who(j).name}` });
  const lot =
    x.what === HAP.madeWork || x.what === HAP.inspired || x.what === HAP.crew
      ? x.a
      : x.what === HAP.moved
        ? x.b
        : null;
  if (lot !== null && lot >= 0) go.push({ id: null, lot, words: `Go to ${lotWords(place, lot)}` });
  // (Blows seen in the street, U13: to where they were fought.)
  if (x.what === HAP.brawl) {
    const f = place.fights?.seen.find((q) => q.t === x.t && q.a === x.id && q.b === x.a);
    if (f && f.lot !== AT.none) go.push({ id: null, lot: f.lot, words: "Go to where they fought" });
  }
  // (A killing, U14: to where it happened.)
  if (x.what === HAP.killed) {
    const k = place.kills?.seen.find((q) => q.b === x.id);
    if (k && k.lot !== AT.none) go.push({ id: null, lot: k.lot, words: "Go to where it happened" });
  }
  // (A brawl at the market, U15: to the market; raiders coming, to the square, where the road comes in.)
  if (x.what === HAP.fray) {
    const f = place.towns?.frays.find((q) => q.t === x.t);
    if (f) go.push({ id: null, lot: f.lot, words: "Go to the market" });
  }
  if (x.what === HAP.raid)
    go.push({ id: null, lot: AT.square, words: "Go to the square, where the road comes in" });
  return go;
}

/** U14. The page of the killing one of the town died of (kept: their log's line found it). */
function killedRef(place: Place, id: number): string {
  const k = place.kills!.seen.find((q) => q.b === id)!;
  return placeKillingRef(place.town, k.year, k.j);
}

export function logSheet(world: World, place: Place, most = 160): PlaceLogSheet {
  const who = placeWho(world, place),
    index = new Map<number, number>(),
    today = Math.floor(place.t / DAY),
    rows: PlaceLogSheet["rows"][number][] = [];
  for (let i = 0; i < place.people.n; i++) index.set(place.people.id[i]!, i);
  // (One gone is still named: by what the telling of their going kept of them.)
  const gone = goneNames(world, place),
    named = placeNamed(world, place);
  const dayWords = (d: number) =>
    d === today
      ? "Today"
      : d === today - 1
        ? "Yesterday"
        : `Day ${(((d % 365) + 365) % 365) + 1} of year ${Math.floor(d / 365)}`;
  for (let k = place.log.length - 1; k >= 0 && rows.length < most;) {
    // (A day's happenings: from the latest back to its first.)
    const d = Math.floor(place.log[k]!.t / DAY),
      day = dayWords(d),
      shown = new Map<number, number>(),
      more = new Map<number, number>();
    for (; k >= 0 && Math.floor(place.log[k]!.t / DAY) === d; k--) {
      // (A kind is a happening and what it was of: the dead of one sickness, the fallen of one battle.)
      const x = place.log[k]!,
        of = HAP_GRAVE.has(x.what) ? x.what * 256 + (x.a & 255) : x.what * 256,
        n = shown.get(of) ?? 0;
      if (n >= (HAP_GRAVE.has(x.what) ? LOG_GRAVE : LOG_EACH)) {
        more.set(of, (more.get(of) ?? 0) + 1);
        continue;
      }
      shown.set(of, n + 1);
      const i = index.get(x.id),
        one = i === undefined ? null : who(i);
      rows.push({
        t: x.t,
        what: x.what,
        name: one ? one.name : (hapSubject(place, x) ?? gone(x.id) ?? "One of the town"),
        told: hapTold(place, x, named),
        many: hapMany(place, x.what, HAP_GRAVE.has(x.what) ? x.a & 255 : 0),
        words: `${one ? one.name : (hapSubject(place, x) ?? gone(x.id) ?? "One of the town")} ${hapTold(place, x, named)}`,
        // (One gone leads to what took them, where a page tells of it: the battle, the sickness. Blows, to their own
        // page, U13: who saw them and what they cost.)
        ref:
          x.what === HAP.brawl
            ? placeFightRef(place.town, x.t, x.id, x.a)
            : x.what === HAP.killed && place.kills?.seen.some((q) => q.b === x.id)
              ? killedRef(place, x.id)
              : (x.what === HAP.raid || x.what === HAP.fray) && townsRef(place, x)
                ? townsRef(place, x)!
                : one
                  ? one.ref
                  : (hapRef(place, x) ??
                    (x.what === HAP.gate
                      ? placeGateRef(place.town)
                      : placePersonRef(place.town, x.id))),
        day,
        go: logGo(place, x, index, who, one?.name ?? null),
      });
    }
    for (const [of, n] of more)
      rows.push({
        t: d * DAY,
        what: Math.floor(of / 256),
        name: "",
        told: "",
        many: "",
        words: `and ${n} more ${hapMany(place, Math.floor(of / 256), HAP_GRAVE.has(Math.floor(of / 256)) ? of % 256 : 0)}`,
        ref: null,
        day,
        go: [],
      });
  }
  // (The town's bookkeeping, the Log's alone: its doings by its orders that its land has yet to be told.)
  return {
    rows,
    unsettled: ordersOf(world, place.town) ? place.moves.length / 4 + place.dead.length / 3 : 0,
  };
}

/**
 * The page's askings of a place. `place.plan` is the town's plan (as `village.plan` gives it, by the handler given) with
 * the place's people; `place.frame` where they are now; its sheets (`place.people`, `place.stocks`, `place.work`);
 * `place.kept` which towns are kept, and what they weigh.
 */
export function placeQueries(villagePlan: QueryHandler): Readonly<Record<string, QueryHandler>> {
  const kept = (world: World, args: unknown) => enterPlace(world, (args as { ref: string }).ref);
  return {
    "place.plan": (world, args) => {
      const a = args as { ref: string; folk?: number },
        plan = villagePlan(world, args) as VillagePlan | null,
        place = plan ? enterPlace(world, a.ref) : null;
      if (!plan || !place) return plan;
      return placePlan(world, plan, place, Math.max(24, Math.min(480, Math.round(a.folk ?? 120))));
    },
    "place.frame": (world, args) => {
      const a = args as { ref: string; ids?: number[] };
      return placeFrame(world, a.ref, a.ids ?? []);
    },
    // (Its name sought, order, page, grouping and narrowing as asked, U5: each read by peopleSheet, the rest let be.)
    "place.people": (world, args) => {
      const place = kept(world, args),
        a = args as PlacePeopleAsk & { occ?: number | null; pins?: unknown },
        pins = Array.isArray(a.pins)
          ? a.pins.filter((x): x is string => typeof x === "string")
          : [];
      return place
        ? peopleSheet(world, place, typeof a.occ === "number" ? a.occ : null, 60, pins, {
            q: a.q,
            sort: a.sort,
            up: a.up,
            page: a.page,
            group: a.group,
            only: a.only,
          })
        : null;
    },
    // The people bar's pins kept by the town too (asked 2026-11-26: "people i have pinned from that town should be in the
    // people tab"): each of its people pinned there followed in full by word, for good; each no longer pinned there (of
    // `was`) let go of, where it was the pin that held them.
    "place.pins": (world, args) => {
      const a = args as { ref?: unknown; pins?: unknown; was?: unknown } | null,
        place = typeof a?.ref === "string" ? placesOf(world)?.get(a.ref) : undefined;
      if (!place || !Array.isArray(a?.pins)) return null;
      const on = new Set(a.pins.filter((x): x is string => typeof x === "string")),
        off = new Set(
          (Array.isArray(a.was) ? a.was : []).filter(
            (x): x is string => typeof x === "string" && !on.has(x),
          ),
        ),
        who = placeWho(world, place),
        p = place.people;
      let n = 0;
      if (on.size || off.size)
        for (let i = 0; i < p.n; i++) {
          const ref = who(i).ref;
          if (on.has(ref)) {
            if (placeTier(place, i).pinned !== -1) placePin(place, p.id[i]!, -1);
            n++;
          } else if (off.has(ref) && placeTier(place, i).pinned === -1)
            placePin(place, p.id[i]!, null);
        }
      return n;
    },
    "place.stocks": (world, args) => {
      const place = kept(world, args);
      return place ? stocksSheet(world, place) : null;
    },
    "place.work": (world, args) => {
      const place = kept(world, args),
        a = args as { occ?: unknown; q?: unknown; page?: unknown } | null,
        occ = a?.occ;
      return place
        ? workSheet(world, place, typeof occ === "number" ? occ : null, { q: a?.q, page: a?.page })
        : null;
    },
    // What befell a town while it was run, told on leaving it (O1: "While you ran…"): from its log since a moment.
    "place.since": (world, args) => {
      const a = args as { ref?: unknown; since?: unknown } | null,
        place = typeof a?.ref === "string" ? placesOf(world)?.get(a.ref) : undefined;
      return place && typeof a?.since === "number" ? placeSince(world, place, a.since) : null;
    },
    // One of its people followed in full by the player's word, or let go of (tiers): `soft`, for a day from being looked
    // at, and never in place of a word given for good.
    "place.pin": (world, args) => {
      const a = args as { ref?: unknown; id?: unknown; on?: unknown; soft?: unknown } | null,
        place = typeof a?.ref === "string" ? placesOf(world)?.get(a.ref) : undefined;
      if (!place || typeof a?.id !== "number") return null;
      const i = placeIndexOf(place, a.id);
      if (i < 0) return null;
      const was = placeTier(place, i).pinned;
      if (a.soft === true) {
        if (was === -1) return was;
        placePin(place, a.id, place.t + DAY);
      } else placePin(place, a.id, a.on === true ? -1 : null);
      return placeTier(place, i).pinned;
    },
    "place.log": (world, args) => {
      const place = kept(world, args);
      return place ? logSheet(world, place) : null;
    },
    "place.dangers": (world, args) => {
      const place = kept(world, args);
      return place ? dangersSheet(world, place) : null;
    },
    "place.kept": (world) => {
      const store = placesOf(world);
      return {
        bytes: store?.bytes() ?? 0,
        places: (store?.places ?? []).map((p) => ({
          town: p.town,
          people: p.people.n,
          t: p.t,
          entered: p.entered,
        })),
      };
    },
  };
}
