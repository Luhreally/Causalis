// Allowed areas (town mode, U16; the round's gap audit: "zones are thin. Meet and clear only. No allowed areas (keep the
// young indoors in a raid or fire) and no stockpiles"). The town's own, kept with its place and none of its world's:
//
//   An area is a few of the town's lots you pick on the map (and its square, where you pick it), named. A group of its
//   people is kept to one: everyone, the young, the old (the grown who keep no trade), the hurt and sick, a household,
//   or those you picked on the People sheet. Each picks where to go as they would; where that lies outside their area,
//   they keep company at the lot of it nearest (for company or their games), or stay at home: their own home is always
//   theirs to go to. Work that lies outside it is not done, and their page says so. Read only where one picks where to
//   go (host/place.ts go): a lookup or two, and none where no one is kept to an area.
//   Indoors is the ready-made area: their own home and nowhere else. It can be set for as long as a danger lasts (a fire
//   burning in the town, of a fire, fire from the sky or a strike from the air; a siege about it; or, U17, raiders at its
//   gate till they are gone and the fight at its walls is over), as the alert's own key does for the young (and the raid's
//   page's), holding only while it lasts and let go of at the day's turn once it is over.
//
// Each order is the town's own, kept in it only (bridge PLACE_KEPT_ORDERS): `place.area` (an area named and its lots) and
// `place.keep` (who keeps to which), asked by the page in place of a command and written in its ledger as every order is
// (U9). In a town run by its head, a keeping you set is yours (its desk lists it, with Give back). The head sets none of
// their own: who a fire, a raid or a quake hurts is drawn by whose home it struck and by lot, never by where one stands
// (host/place.ts struck), so no force they weigh speaks for keeping anyone anywhere; one given back they let go of.
import { DAY, type World } from "../kernel/index.ts";
import { OCC } from "../rules/index.ts";
import { lifeOf, townsOf } from "../sim/index.ts";
import {
  PLACE_AT,
  placeAreasRef,
  type PlaceInspectAreas,
  type PlaceInspectPerson,
} from "../bridge/index.ts";
import type { QueryHandler } from "./host.ts";
import {
  AREA_INDOORS,
  DANGER_WHILE,
  KEEP_GROUP_WORDS,
  PLACE_DANGERS,
  placeDangerOn,
  placeIndexOf,
  placeKeepNow,
  placeKeptFrom,
  placeKeptOf,
  placesOf,
  type Place,
  type PlaceDanger,
  type PlaceKeep,
} from "./place.ts";
import { lotWords, placeHouseNames, placeWho } from "./placeplan.ts";
import { TOWN_AREAS } from "./placeneighbours.ts";

// (U15's raid page asks here whether the young are kept indoors, its 🏠 key keeping them so till let go: areas can be set.)
TOWN_AREAS.indoors = (_world, place) =>
  !!place.areas?.keep.some(
    (x) =>
      x.who === "young" && x.area === AREA_INDOORS && (!x.while || placeDangerOn(place, x.while)),
  );

/** The most areas a town keeps, and the most lots one holds (est.: a few named places, each a few blocks of the town). */
export const AREAS_MOST = 8;
export const AREA_LOTS_MOST = 400;
/** The longest name an area is given. */
export const AREA_NAME_MOST = 32;
/** The groups one can keep to an area, in the order the page gives them. */
export const KEEP_GROUPS = ["all", "young", "old", "sick"] as const;
/** What each group is called on a key. */
const GROUP_NAMES: Readonly<Record<(typeof KEEP_GROUPS)[number], string>> = {
  all: "Everyone",
  young: "The young",
  old: "The old",
  sick: "The hurt and sick",
};
const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const many = (n: number, one: string, more = `${one}s`): string => `${n} ${n === 1 ? one : more}`;

/** An area's name, said: "Indoors", or as it was named. */
export function areaName(place: Place, area: number): string {
  return area === AREA_INDOORS ? "Indoors" : (place.areas?.list[area]?.name ?? "an area");
}
/** Kept to an area, said after a group: "kept indoors", "kept to The Hall's yard". */
const keptTo = (place: Place, area: number): string =>
  area === AREA_INDOORS ? "kept indoors" : `kept to ${areaName(place, area)}`;
/** Who a keeping is of, said: "the young", "the Ostrand household", "Ásta" (null: no longer of the town). */
export function whoWords(world: World, place: Place, who: string): string | null {
  if (KEEP_GROUP_WORDS[who]) return KEEP_GROUP_WORDS[who]!;
  if (who.charAt(0) === "h") {
    const key = Number(who.slice(1));
    for (let k = 0; k < place.houses.n; k++)
      if (place.houses.key[k] === key && place.houses.members[k]! > 0)
        return `the ${placeHouseNames(world, place)(key)} household`;
    return null;
  }
  if (who.charAt(0) === "p") {
    const i = placeIndexOf(place, Number(who.slice(1)));
    return i < 0 ? null : placeWho(world, place)(i).name;
  }
  return null;
}
/** A keeping, said whole: "The young kept indoors while the fire burns". */
export function keepWords(world: World, place: Place, x: PlaceKeep): string {
  return `${cap(whoWords(world, place, x.who) ?? "one gone from the town")} ${keptTo(place, x.area)}${x.while ? ` ${DANGER_WHILE[x.while]}` : ""}`;
}
/** How many of a place each group holds now. */
function groupSizes(world: World, place: Place): Record<string, number> {
  const p = place.people,
    grown = lifeOf(world).adulthood,
    out: Record<string, number> = { all: p.n, young: 0, old: 0, sick: 0 };
  for (let i = 0; i < p.n; i++) {
    const young = (place.t / DAY - p.born[i]!) / 365 < grown;
    if (young) out.young!++;
    else if ((p.sexOcc[i]! & 15) === OCC.dependent) out.old!++;
    if (p.health[i]) out.sick!++;
  }
  return out;
}
/** An area's lots, said: "the smithy, lot 14 and 3 more lots" ("no lots yet"). */
function lotsWords(place: Place, lots: readonly number[]): string {
  if (!lots.length) return "No lots yet: tap Change lots and pick them on the town";
  const named = lots.slice(0, 3).map((l) => lotWords(place, l)),
    rest = lots.length - named.length;
  return cap(rest > 0 ? `${named.join(", ")} and ${many(rest, "more lot")}` : named.join(", "));
}

/** U16. The areas page: each area, its lots, who keeps to it; Indoors; the groups; and the danger now, where one stands. */
export function placeAreasPage(world: World, place: Place): PlaceInspectAreas {
  const a = place.areas,
    keep = (a?.keep ?? []).filter((x) => !x.while || placeDangerOn(place, x.while)),
    sizes = groupSizes(world, place),
    keptOf = (k: number) =>
      keep
        .filter((x) => x.area === k)
        .map((x) => ({
          who: x.who,
          words: cap(whoWords(world, place, x.who) ?? "one gone from the town"),
          while: x.while ? DANGER_WHILE[x.while] : null,
          danger: x.while ?? null,
        })),
    danger = PLACE_DANGERS.find((d) => placeDangerOn(place, d)) ?? null,
    list = a?.list ?? [],
    head = place.mode === 2 && !!place.steward;
  return {
    kind: "areas",
    ref: placeAreasRef(place.town),
    name: "Allowed areas",
    icon: "📍",
    sub: keep.length
      ? `${many(list.length, "area")}, ${many(keep.length, "group")} kept to one`
      : list.length
        ? `${many(list.length, "area")}, no one kept to one`
        : "None set: everyone goes where they would",
    words:
      "An area is a few lots of the town you pick. Those kept to one go only there and to their own home: where they would go outside it, they keep company at its nearest lot, or stay at home, and work outside it is not done. Indoors is their own home and nowhere else.",
    areas: [
      ...list.map((x, k) => ({
        k,
        name: x.name,
        lots: x.lots,
        lotsWords: lotsWords(place, x.lots),
        kept: keptOf(k),
      })),
      {
        k: AREA_INDOORS,
        name: "Indoors",
        lots: [],
        lotsWords: "Their own home and nowhere else",
        kept: keptOf(AREA_INDOORS),
      },
    ],
    groups: KEEP_GROUPS.map((who) => ({ who, name: GROUP_NAMES[who], n: sizes[who] ?? 0 })),
    danger: danger
      ? {
          key: danger,
          words:
            danger === "fire"
              ? "A fire burns in the town: the young can be kept indoors while it burns, and let go as it is out."
              : danger === "raid"
                ? "Raiders are at the gate: the young can be kept indoors while they are, and let go once they are gone and the fight at the walls is over."
                : "A siege lies about the town: the young can be kept indoors while it lies, and let go as it lifts.",
        }
      : null,
    most: AREAS_MOST,
    full: list.length >= AREAS_MOST ? `The town keeps at most ${AREAS_MOST} areas.` : null,
    head: head
      ? "Its head runs the town: a keeping you set is yours, on their desk with Give back. They set none of their own, since who a fire, a raid or a quake hurts is not decided by where one stands; one you give back they let go of."
      : null,
  };
}

/** U16. One's area on their page: whom it keeps, why, and what it keeps them from (null: none holds for them). */
export function keptLine(world: World, place: Place, i: number): PlaceInspectPerson["kept"] {
  const x = placeKeptOf(world, place, i);
  if (x < 0) return null;
  const k = place.areas!.keep[x]!,
    p = place.people,
    from = placeKeptFrom(place, p.id[i]!),
    whose =
      k.who.charAt(0) === "p"
        ? "they are"
        : k.who.charAt(0) === "h"
          ? "their household is"
          : k.who === "all"
            ? "everyone is"
            : `${whoWords(world, place, k.who) ?? "their group"} are`,
    where = k.area === AREA_INDOORS ? "indoors" : `to ${areaName(place, k.area)}`;
  return {
    words: `Kept ${where} by your order (${whose} kept so${k.while ? `, ${DANGER_WHILE[k.while]}` : ""}).${from !== null && from === p.work[i] ? ` Their work at ${lotWords(place, from)} lies outside it, and is not done.` : from !== null ? ` Last kept from ${lotWords(place, from)}.` : ""}`,
    ref: placeAreasRef(place.town),
  };
}

/** U16. A keeping you took over, said on the head's desk ("The young kept indoors"). */
export function keepMatterWords(world: World, place: Place, who: string): string {
  const keep = place.areas?.keep.filter((x) => x.who === who) ?? [];
  return keep.length
    ? keep.map((x) => keepWords(world, place, x)).join("; ")
    : `${cap(whoWords(world, place, who) ?? "one gone from the town")}, let go of their area`;
}

/**
 * U16. Keepings you took over given back to the head (its desk's Give back, before host/steward.ts stewardGiveBack takes
 * the matters back): no force they weigh speaks for keeping anyone to an area, so they let each go. The groups let go,
 * for the ledger (each a line of the head's).
 */
export function areasGiveBack(place: Place, keys: readonly string[]): string[] {
  const s = place.steward;
  if (!s || place.mode !== 2 || !place.areas) return [];
  const back = keys
    .filter((k) => k.startsWith("area:") && s.let.includes(k))
    .map((k) => k.slice(5));
  if (!back.length) return [];
  const keep = place.areas.keep.filter((x) => !back.includes(x.who));
  place.areas = { list: place.areas.list, keep };
  return back;
}

/** U16. An area's order said for the ledger (host/placepast.ts orderWords). */
export function areaOrderWords(
  world: World,
  place: Place,
  type: string,
  args: Record<string, unknown>,
): { words: string; many: string | null } {
  const name = typeof args.name === "string" && args.name ? args.name : "an area";
  if (type === "place.area") {
    const lots = Array.isArray(args.lots) ? args.lots.length : null;
    return {
      words:
        args.lots === null
          ? `Let go of the area ${name}, and who kept to it`
          : typeof args.area !== "number" || args.area < 0
            ? `Named an area ${name}${lots !== null ? `, of ${many(lots, "lot")}` : ""}`
            : `Set the lots of ${name}: ${many(lots ?? 0, "lot")}`,
      many: null,
    };
  }
  const person = typeof args.person === "number" ? args.person : null,
    who = person !== null ? `p${person}` : typeof args.who === "string" ? args.who : "",
    said = whoWords(world, place, who) ?? "one of the town",
    area = typeof args.area === "number" ? args.area : null,
    held = typeof args.while === "string" && args.while in DANGER_WHILE,
    whileWords = held ? ` ${DANGER_WHILE[args.while as PlaceDanger]}` : "",
    where =
      area === null ? null : area === AREA_INDOORS ? "indoors" : `to ${areaName(place, area)}`;
  return where === null
    ? {
        words: `Let ${said} go from their area: they go where they would`,
        many: "Let # go from their area: they go where they would",
      }
    : {
        words: `Kept ${said} ${where}${whileWords}`,
        many: `Kept # ${where}${whileWords}`,
      };
}

/**
 * U16. The town's own orders of its areas, kept in it only (bridge PLACE_KEPT_ORDERS), asked by its page in place of a
 * command:
 * - `place.area`: { ref: the town, area?: its number (absent or -1: a new one), name?, lots?: its lots (the square,
 *   PLACE_AT.square, among them where picked), or null to let the area go with who kept to it }; answers { ok, area }.
 * - `place.keep`: { ref, who: "all" | "young" | "old" | "sick" | "h" and a household's key, or person: one's number;
 *   area: an area's number, AREA_INDOORS (-1), or null to let them go; while?: "fire" | "siege" | "raid", for as long as
 *   it lasts }.
 * Each answers { error: why not } where it cannot be. Those kept who stand outside their area are sent where it lets them
 * at once. In a town run by its head, a keeping set is yours (U7).
 */
export function placeAreaQueries(): Readonly<Record<string, QueryHandler>> {
  const placeOf = (world: World, args: unknown): Place | null => {
    const a = args as { ref?: unknown } | null;
    return (typeof a?.ref === "string" ? placesOf(world)?.get(a.ref) : undefined) ?? null;
  };
  return {
    "place.area": (world, args) => {
      const place = placeOf(world, args);
      if (!place) return { error: "no town is kept" };
      const a = args as { area?: unknown; name?: unknown; lots?: unknown },
        list = [...(place.areas?.list ?? [])],
        keep = [...(place.areas?.keep ?? [])],
        k = typeof a.area === "number" && Number.isInteger(a.area) && a.area >= 0 ? a.area : -1;
      if (k >= list.length) return { error: "no such area" };
      // (Let go: the area, and who kept to it; the later ones numbered one less.)
      if (a.lots === null) {
        if (k < 0) return { error: "no such area" };
        list.splice(k, 1);
        const left = keep
          .filter((x) => x.area !== k)
          .map((x) => (x.area > k ? { ...x, area: x.area - 1 } : x));
        place.areas = { list, keep: left };
        if (!list.length && !left.length) place.areas = undefined;
        return { ok: true, area: k };
      }
      const town = townsOf(world).get(place.town),
        top = town?.next ?? 0;
      let lots: number[] | null = null;
      if (a.lots !== undefined) {
        if (!Array.isArray(a.lots)) return { error: "lots must be a list of the town's lots" };
        lots = [
          ...new Set(
            (a.lots as unknown[]).filter(
              (l): l is number =>
                typeof l === "number" &&
                Number.isInteger(l) &&
                ((l >= 0 && l < top) || l === PLACE_AT.square),
            ),
          ),
        ].sort((x, y) => x - y);
        if (lots.length > AREA_LOTS_MOST)
          return { error: `an area holds at most ${AREA_LOTS_MOST} lots` };
      }
      const named =
        typeof a.name === "string"
          ? a.name.trim().replace(/\s+/g, " ").slice(0, AREA_NAME_MOST)
          : "";
      if (k < 0) {
        if (list.length >= AREAS_MOST)
          return { error: `the town keeps at most ${AREAS_MOST} areas` };
        list.push({ name: named || `Area ${list.length + 1}`, lots: lots ?? [] });
      } else list[k] = { name: named || list[k]!.name, lots: lots ?? list[k]!.lots };
      place.areas = { list, keep };
      placeKeepNow(world, place);
      return { ok: true, area: k < 0 ? list.length - 1 : k };
    },
    "place.keep": (world, args) => {
      const place = placeOf(world, args);
      if (!place) return { error: "no town is kept" };
      const a = args as { who?: unknown; person?: unknown; area?: unknown; while?: unknown },
        who =
          typeof a.person === "number" ? `p${a.person}` : typeof a.who === "string" ? a.who : "";
      if (!whoWords(world, place, who)) return { error: "they are gone from the town" };
      const area = a.area === null ? null : typeof a.area === "number" ? a.area : NaN,
        list = place.areas?.list ?? [];
      if (
        area !== null &&
        !(area === AREA_INDOORS || (Number.isInteger(area) && area >= 0 && area < list.length))
      )
        return { error: "no such area" };
      let held: PlaceDanger | undefined;
      if (a.while !== undefined && a.while !== null) {
        if (!PLACE_DANGERS.includes(a.while as PlaceDanger)) return { error: "not a danger" };
        held = a.while as PlaceDanger;
        if (area !== null && !placeDangerOn(place, held))
          return {
            error:
              held === "fire"
                ? "no fire burns in the town now"
                : held === "raid"
                  ? "no raiders are at its gate now"
                  : "no siege lies about it now",
          };
      }
      // (One keeping of a group for good, and one for each danger: the one set replaces the one there was.)
      const keep = (place.areas?.keep ?? []).filter(
        (x) =>
          x.who !== who || (held !== undefined ? x.while !== held : !!x.while && area !== null),
      );
      if (area !== null) keep.push({ who, area, t: place.t, ...(held ? { while: held } : {}) });
      if (!list.length && !keep.length) place.areas = undefined;
      else place.areas = { list, keep };
      // (Yours, in a town its head runs: its desk lists it, with Give back.)
      const s = place.steward,
        key = `area:${who}`;
      if (place.mode === 2 && s && area !== null && !s.let.includes(key)) s.let.push(key);
      if (place.mode === 2 && s && area === null) s.let = s.let.filter((x) => x !== key);
      placeKeepNow(world, place);
      return { ok: true };
    },
  };
}
