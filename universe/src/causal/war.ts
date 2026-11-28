// Wars in words (docs/architecture §23, §13): who fought whom, for which land, how
// many fell, how it ended — and why: the declaration, whose factors reach the
// rivalry and its reasons, the famine and the dry year behind it, and the land
// they wanted, down to its ground.
import { yearOfMoment, type CauseRef, type Ref, type World } from "../kernel/index.ts";
import { cellRef } from "../gen/index.ts";
import {
  BOND_EVENTS,
  FAR_EVENTS,
  FIRE_EVENTS,
  SHELTER_EVENTS,
  VETERAN_EVENTS,
  WAR,
  WAR_EVENTS,
  battleCommanders,
  politiesOf,
  realmName,
  warsOf,
  type PeaceTerms,
  type War,
  type WarAim,
} from "../sim/index.ts";
import { landWords } from "./generated.ts";
import { BOND_WORDS } from "./ties.ts";
import { count } from "./words.ts";
import { edges, registerDecisionWords, registerEventWords, registerExplainer } from "./why.ts";

registerExplainer(WAR.code, (world, ref) => {
  if (!world.hasStore("war.wars")) return null;
  const w = warsOf(world).get(ref);
  if (!w) return null;
  const realms = politiesOf(world),
    a = realms.get(w.attacker),
    b = realms.get(w.defender),
    names = `${a ? realmName(a) : "a realm"} against ${b ? realmName(b) : "a realm"}`,
    fallen = w.fallen[0] + w.fallen[1],
    taken = w.battles.filter((x) => x.won).length;
  const claim = `The war of ${names}, from year ${w.declared}${w.ended !== null ? ` to year ${w.ended}` : ", still fought"}: ${count(w.battles.length)} battle${w.battles.length === 1 ? "" : "s"}, ${count(fallen)} fallen, ${taken ? `${count(taken)} land${taken === 1 ? "" : "s"} taken` : "no land taken"}`;
  const causes: CauseRef[] = [{ ref: w.event, role: "trigger", weight: 0.8 }];
  if (w.peace) causes.push({ ref: w.peace, role: "enabler", weight: 0.2 });
  return { ref, claim, basis: "recorded", t: null, causes: edges(world, causes) };
});

const text = (d: unknown, k: string) => {
  const v = (d as Readonly<Record<string, unknown>> | null)?.[k];
  return typeof v === "string" ? v : "a realm";
};
const year = (t: number) => `year ${yearOfMoment(t)}`;

// (A civil war says what it is fought over: M146.)
const CIVIL: Readonly<Record<string, string>> = {
  succession: "for the throne, in a war of succession",
  general: "in a general's revolt",
  pretender: "for a pretender's claim",
  revolution: "for the old court's return",
  freed: "to take back the freed",
};

/**
 * What a war is about, as a person would say it, after "went to war": a war from before aims has none, and says only
 * the land it was for. `whom` is who the land was lost to, as the one speaking names them.
 */
export function aimPhrase(
  world: World,
  data: unknown,
  place: Ref | null,
  voice: "told" | "mine" | "theirs" = "told",
  name?: string,
): string {
  const d = data as Partial<WarAim> | null,
    land = name ?? landWords(world, place),
    their = voice === "mine" ? "your" : voice === "theirs" ? "their" : "its",
    them = voice === "mine" ? "them" : voice === "theirs" ? "you" : "it",
    swore = voice === "mine" ? "you swore" : voice === "theirs" ? "they swore" : "it swore";
  switch (d?.aim) {
    case "stores":
      return `for the stores of ${land}, ${their} own people hungry`;
    case "back":
      return `to take back ${land}, ${d.lost !== undefined ? `lost to ${them} in ${d.lost}` : `once ${their} own`}`;
    case "holy":
      return `in a holy war, ${d.faith ?? "one faith"} against ${d.theirs ?? "another"}, going for ${land}`;
    case "tribute":
      return d.owed !== undefined
        ? `to have the tribute unpaid since ${d.owed}`
        : `to make ${them} pay tribute`;
    case "free":
      return `to throw off the oath ${swore}`;
    case "ally": {
      const f = d as { friend?: string; bond?: string };
      return `at the call of ${f.friend ?? "one bound to it"}, by ${BOND_WORDS[f.bond ?? ""] ?? "what was between them"}`;
    }
    case "claim": {
      const f = d as { claimant?: string; seat?: string };
      return `to seat ${f.claimant ?? "one of its own"} at ${f.seat ?? land}, by a marriage between their houses`;
    }
    case "land":
      return `to take ${land}`;
    default:
      return `for ${land}`;
  }
}

/** A sum of grain, as one says it: the great ones in round words. */
export function grainSum(n: number): string {
  return n >= 1e9
    ? `${(n / 1e9).toFixed(1)} billion`
    : n >= 1e6
      ? `${(n / 1e6).toFixed(1)} million`
      : count(n);
}

/** A war's aim in words (null: it has none, being older than aims, or a realm's war with itself, which says its own). */
export function warAimWords(world: World, w: War): string | null {
  const e = world.events.get(w.event);
  if (!e || !(e.data as Partial<WarAim> | null)?.aim) return null;
  return aimPhrase(world, e.data, e.place);
}

/** What a peace came to, in words (null: older than terms, or it says nothing of them). */
export function termsPhrase(world: World, data: unknown): string | null {
  const t = (data as { terms?: PeaceTerms } | null)?.terms;
  if (!t) return null;
  const said = termsSaid(world, t);
  // (And the host a beaten realm stands down, where the peace asked it: the last sweep, war.)
  return t.disarm && t.disarm >= 0.01
    ? `${said ?? "peace"}, and the beaten stand down ${Math.round(t.disarm * 100)}% of their host`
    : said;
}

function termsSaid(world: World, t: PeaceTerms): string | null {
  const ceded = t.lands
      ? `${t.payer ?? "the loser"} cedes ${t.lands === 1 && t.land !== undefined ? landWords(world, cellRef(0, t.land)) : `${count(t.lands)} lands`}`
      : "",
    both = (s: string) => (ceded ? `${ceded}; ${s}` : s);
  switch (t.kind) {
    case "tribute":
      return both(
        `${t.payer} pays ${t.to} ${grainSum(t.grain ?? 0)} grain a year until ${t.until}`,
      );
    case "vassal":
      return both(
        `${t.payer} bends the knee to ${t.to}, keeping its lands and its ruler${t.grain ? ` and paying ${grainSum(t.grain)} grain a year` : ", with nothing to pay"} until ${t.until}`,
      );
    case "truce":
      return t.beaten
        ? both(`${t.beaten} was beaten back, and swore a truce until ${t.until}`)
        : both(
            ceded
              ? `a truce until ${t.until}`
              : `neither could win, and a truce holds until ${t.until}, with nothing changed`,
          );
    case "free":
      return "the oath is thrown off, and nothing owed";
    case "fell":
      return `${t.payer} is no more`;
    default:
      return ceded || null;
  }
}

registerEventWords(WAR_EVENTS.declared.type, (world, e) => {
  const civil = (e.data as { civil?: string } | null)?.civil,
    by = (e.data as { by?: string } | null)?.by,
    aim = aimPhrase(world, e.data, e.place);
  if (by)
    return `By your hand, at the word of ${by}, ${text(e.data, "a")} went to war with ${text(e.data, "b")} ${aim}, ${year(e.t)}`;
  return civil
    ? `${cap(text(e.data, "a"))} rose against ${text(e.data, "b")} ${CIVIL[civil] ?? "in a civil war"}, going for ${landWords(world, e.place)}, ${year(e.t)}`
    : `${cap(text(e.data, "a"))} went to war with ${text(e.data, "b")} ${aim}, ${year(e.t)}`;
});
registerEventWords(WAR_EVENTS.battle.type, (world, e) => {
  const d = e.data as {
      won?: boolean;
      fallen?: number;
      tip?: boolean;
      led?: (string | null)[];
    } | null,
    // (Who led each host, where the world keeps them: sim/notable; an untried one by the roll kept beside the world.)
    roll =
      e.subjects.length >= 3
        ? battleCommanders(world, e.t, [e.subjects[1]!, e.subjects[2]!])
        : [undefined, undefined],
    under = (i: number) => {
      const who = d?.led?.[i] ?? roll[i]?.name;
      return who ? `, led by ${who},` : "";
    };
  // (Where arms decided it, Phase 52 M217: the winner's.)
  return `${cap(text(e.data, "a"))}${under(0)} ${d?.won ? "won" : "lost"} a battle against ${text(e.data, "b")}${under(1)} in ${landWords(world, e.place)}${d?.tip ? `, ${text(e.data, d.won ? "a" : "b")}'s arms deciding it` : ""}; ${count(d?.fallen ?? 0)} fell, ${year(e.t)}`;
});
registerEventWords(
  WAR_EVENTS.taken.type,
  (world, e) =>
    `${cap(text(e.data, "a"))} took ${landWords(world, e.place)} from ${text(e.data, "b")}, ${year(e.t)}`,
);
registerEventWords(
  WAR_EVENTS.rebellion.type,
  (world, e) =>
    `${cap(landWords(world, e.place))} rose against ${text(e.data, "a")} and returned to ${text(e.data, "b")}, ${year(e.t)}`,
);
registerEventWords(FIRE_EVENTS.begun.type, (_, e) => {
  const d = e.data as { place?: string; ruler?: string; years?: number; share?: number } | null;
  return `${cap(text(e.data, "a"))} began a great works at ${d?.place ?? "its seat"}, by the word of ${d?.ruler ?? "its ruler"}: ${count(d?.years ?? 0)} years, and ${count(d?.share ?? 0)} in a hundred of its machines, iron and fuel in each of them, ${year(e.t)}`;
});
registerEventWords(FIRE_EVENTS.held.type, (_, e) => {
  const d = e.data as { place?: string; years?: number; machines?: number; first?: boolean } | null;
  return `${cap(text(e.data, "a"))}${d?.first ? ", first of all the world," : ""} holds the greatest fire: ${count(d?.years ?? 0)} years at ${d?.place ?? "its seat"}, ${count(d?.machines ?? 0)} machines gone into it, ${year(e.t)}`;
});
registerEventWords(FIRE_EVENTS.crisis.type, (_, e) => {
  const d = e.data as { ruler?: string; war?: boolean; answer?: boolean } | null;
  return d?.answer
    ? `The whole world holds its breath: struck by ${text(e.data, "b")}, ${d?.ruler ?? "the ruler"} of ${text(e.data, "a")} could answer in kind, ${year(e.t)}`
    : d?.war
      ? `The whole world holds its breath: its war with ${text(e.data, "b")} going badly, ${d?.ruler ?? "the ruler"} of ${text(e.data, "a")} could loose the greatest fire, ${year(e.t)}`
      : `The whole world holds its breath: ${text(e.data, "a")} and ${text(e.data, "b")}, who both hold the greatest fire, stand at the brink with no war between them, ${year(e.t)}`;
});
registerEventWords(FIRE_EVENTS.stepped.type, (_, e) => {
  const d = e.data as { ruler?: string; who?: string; held?: boolean } | null;
  const by = d?.ruler ?? "its ruler";
  return d?.held
    ? `${by} of ${text(e.data, "a")} held their hand, by your word, and the world breathed again, ${year(e.t)}`
    : d?.who === "foe"
      ? `${cap(text(e.data, "b"))} stepped back from ${text(e.data, "a")}, and the world breathed again, ${year(e.t)}`
      : `${by} of ${text(e.data, "a")} held their hand and stepped back, and the world breathed again, ${year(e.t)}`;
});
registerEventWords(FIRE_EVENTS.cold.type, (_, e) => {
  const d = e.data as { name?: string; cold?: number } | null;
  return `The soot of ${d?.name ?? "what burned"} darkens the whole sky: ${d?.cold ?? 0} degrees colder and the harvests failing, ${year(e.t)}`;
});
registerEventWords(FIRE_EVENTS.clear.type, (_, e) => {
  const d = e.data as { name?: string; years?: number } | null;
  return `The sky clears after ${count(d?.years ?? 0)} dark year${d?.years === 1 ? "" : "s"}, ${year(e.t)}`;
});
registerEventWords(
  FIRE_EVENTS.given.type,
  (_, e) => `By the god's hand ${text(e.data, "a")} holds the greatest fire, ${year(e.t)}`,
);
registerEventWords(
  FIRE_EVENTS.taken.type,
  (_, e) => `By the god's hand ${text(e.data, "a")} holds the greatest fire no more, ${year(e.t)}`,
);
registerEventWords(FAR_EVENTS.begun.type, (_, e) => {
  const d = e.data as { ruler?: string; place?: string; years?: number; share?: number } | null;
  return `${d?.ruler ?? "Its ruler"} of ${text(e.data, "a")} began turning their star's light, at ${d?.place ?? "their seat"}: ${d?.years ?? 0} years and ${d?.share ?? 0} in a hundred of all they have in each, ${year(e.t)}`;
});
registerEventWords(FAR_EVENTS.held.type, (_, e) => {
  const d = e.data as { place?: string; years?: number; machines?: number } | null;
  return `${cap(text(e.data, "a"))} can turn its star's light on a far mark, after ${d?.years ?? 0} years at ${d?.place ?? "its seat"} and ${count(d?.machines ?? 0)} machines, ${year(e.t)}`;
});
registerEventWords(FAR_EVENTS.crisis.type, (_, e) => {
  const d = e.data as { ruler?: string; rung?: string; distance?: number } | null;
  return `Everyone in reach of the stars holds their breath: ${d?.ruler ?? "its ruler"} of ${text(e.data, "a")} has a fleet a year from a world ${d?.distance ?? "?"} light-years out, and could bring ${d?.rung === "world" ? "that world's end" : d?.rung === "sky" ? "fire to its whole sky" : "the greatest fire"}, ${year(e.t)}`;
});
registerEventWords(FAR_EVENTS.stepped.type, (_, e) => {
  const d = e.data as { ruler?: string; held?: boolean } | null;
  return `${d?.ruler ?? "Its ruler"} of ${text(e.data, "a")} held their hand${d?.held ? ", by your word" : ""}, and everyone in reach of the stars breathed again, ${year(e.t)}`;
});
registerEventWords(FAR_EVENTS.fell.type, (_, e) => {
  const d = e.data as { rung?: string; god?: boolean; dead?: number; first?: boolean } | null,
    by = d?.god ? "The god's hand" : text(e.data, "a"),
    what =
      d?.rung === "world"
        ? "unmade a world"
        : d?.rung === "sky"
          ? "burned a world's whole sky"
          : "carried the greatest fire to another world";
  return `${cap(by)} ${what}${d?.first ? ", the first ever" : ""}: ${count(d?.dead ?? 0)} dead, ${year(e.t)}`;
});
registerEventWords(
  FAR_EVENTS.given.type,
  (_, e) =>
    `By the god's hand ${text(e.data, "a")} can turn its star's light on a far mark, ${year(e.t)}`,
);
registerDecisionWords("far.use", (world, d) => {
  const o = d.outcome as { loose?: boolean; rung?: string; ruler?: string };
  return `${o.ruler ?? "A ruler"} ${o.loose ? "loosed" : "held back"} ${o.rung === "world" ? "what would unmake a world" : o.rung === "sky" ? "what would burn a world's sky" : "the greatest fire, carried to another world"}`;
});
registerDecisionWords("far.works", (_, d) => {
  const o = d.outcome as { ruler?: string };
  return `${o.ruler ?? "A ruler"} chose to turn their star's light`;
});
registerDecisionWords("fire.use", (world, d) => {
  const realm = politiesOf(world).get(d.subject),
    o = d.outcome as { loose?: boolean; ruler?: string } | null;
  return `${o?.ruler ?? "The ruler"} of ${realm ? realmName(realm) : "a realm"} ${o?.loose ? "loosed the greatest fire" : "held their hand"}`;
});
registerDecisionWords("fire.works", (world, d) => {
  const realm = politiesOf(world).get(d.subject);
  return `${cap(realm ? realmName(realm) : "A realm")} chose to raise a great works`;
});
// Veterans come home (sim/war/veterans.ts): with a craft, or owed their pay.
registerEventWords(VETERAN_EVENTS.home.type, (world, e) => {
  const d = e.data as { men?: number; years?: number; craft?: string; owed?: number } | null,
    men = `${count(d?.men ?? 0)} of ${text(e.data, "realm")}'s host went home after ${d?.years ?? "some"} year${d?.years === 1 ? "" : "s"} of war`,
    craft = d?.craft
      ? `those of ${landWords(world, e.place)} who had served beside its seat's makers brought home ${d.craft}`
      : null,
    owed =
      d?.owed !== undefined
        ? `its treasury ${d.owed} parts in a hundred short of what it spends, they went unpaid, and its lands were the angrier for them`
        : null;
  return `${cap(men)}: ${[craft, owed].filter(Boolean).join("; ")}, ${year(e.t)}`;
});

// Civil defence (sim/war/shelter.ts): a realm gives its struck towns' people cover.
registerEventWords(SHELTER_EVENTS.built.type, (_, e) => {
  const d = e.data as { cover?: number; dead?: number; cost?: number; more?: boolean } | null;
  return `${cap(text(e.data, "realm"))} gave ${d?.more ? "more of " : ""}the people of its towns cover from the strikes on them, and sent those it could out of their reach: ${d?.dead ?? "some"} in a thousand of a struck town's people had died of them, and the lives were worth more than the work; cover for ${d?.cover ?? "some"} in a hundred, at ${count(d?.cost ?? 0)} of its treasury's grain, ${year(e.t)}`;
});
registerDecisionWords("war.shelter", (world, d) => {
  const p = politiesOf(world).get(d.subject);
  return `${cap(p ? realmName(p) : "a realm")} weighed giving its towns' people cover from the air`;
});

registerEventWords(WAR_EVENTS.strike.type, (_, e) => {
  const d = e.data as {
    name?: string;
    dead?: number;
    homes?: number;
    rocket?: boolean;
    km?: number;
    great?: boolean;
    first?: boolean;
    ruler?: string;
  } | null;
  if (d?.great)
    return `${d.first ? "The first of all time: the" : "The"} greatest fire fell on ${d.name ?? "a town"} of ${text(e.data, "b")}, at the word of ${d.ruler ?? "the ruler"} of ${text(e.data, "a")}; ${count(d.dead ?? 0)} died and ${count(d.homes ?? 0)} home${d.homes === 1 ? "" : "s"} are gone, ${year(e.t)}`;
  if (d?.rocket)
    return `Rockets of ${text(e.data, "a")} fell on ${d.name ?? "a town"} of ${text(e.data, "b")} from ${count(d.km ?? 0)} km away; ${count(d.dead ?? 0)} died and ${count(d.homes ?? 0)} home${d.homes === 1 ? "" : "s"} came down, ${year(e.t)}`;
  return `Machines of ${text(e.data, "a")} struck ${d?.name ?? "a town"} of ${text(e.data, "b")} from the air; ${count(d?.dead ?? 0)} died and ${count(d?.homes ?? 0)} home${d?.homes === 1 ? "" : "s"} came down, ${year(e.t)}`;
});
registerEventWords(WAR_EVENTS.peace.type, (world, e) => {
  const d = e.data as {
      years?: number;
      won?: boolean;
      by?: string;
      terms?: PeaceTerms;
      fire?: string;
    } | null,
    head = `${d?.by ? `By your hand, at the asking of ${d.by}: peace` : "Peace"} between ${text(e.data, "a")} and ${text(e.data, "b")} after ${count(d?.years ?? 0)} year${d?.years === 1 ? "" : "s"}`,
    terms = termsPhrase(world, e.data);
  if (terms) return `${head}: ${terms}, ${year(e.t)}`;
  // (What the greatest fire ended, W5: no one's terms.)
  if (d?.fire === "fell")
    return `${head}: the greatest fire fell, and no one would fight on, ${year(e.t)}`;
  if (d?.fire === "stepped")
    return `${head}: at the brink of the greatest fire they stepped back, ${year(e.t)}`;
  return `${head}${d?.won ? ", the land they fought for won" : ""}, ${year(e.t)}`;
});
registerEventWords(BOND_EVENTS.ended.type, (_, e) => {
  const d = e.data as {
      kind?: string;
      how?: string;
      years?: number;
      paid?: number;
      fell?: string;
    } | null,
    a = text(e.data, "a"),
    b = text(e.data, "b");
  if (d?.how === "folded")
    return d.kind === "vassal"
      ? `${a}, bound by oath to ${b} ${count(d.years ?? 0)} years, was taken into it, ${year(e.t)}`
      : `${a}, paying tribute to ${b} ${count(d.years ?? 0)} years, was taken into it, ${year(e.t)}`;
  if (d?.how === "fell")
    return d.kind === "vassal"
      ? `The oath of ${a} to ${b} ended with the fall of ${d.fell ?? "a realm"}, ${year(e.t)}`
      : d.kind === "tribute"
        ? `The tribute of ${a} to ${b} ended with the fall of ${d.fell ?? "a realm"}, ${year(e.t)}`
        : `The truce between ${a} and ${b} ended with the fall of ${d.fell ?? "a realm"}, ${year(e.t)}`;
  return d?.kind === "vassal"
    ? `The oath of ${a} to ${b} ran out after ${count(d.years ?? 0)} years and ${grainSum(d.paid ?? 0)} grain: ${a} answers to no one, ${year(e.t)}`
    : d?.kind === "tribute"
      ? `The tribute of ${a} to ${b} is over: ${grainSum(d.paid ?? 0)} grain in ${count(d.years ?? 0)} years, ${year(e.t)}`
      : `The truce between ${a} and ${b} ran out, ${year(e.t)}`;
});
registerEventWords(BOND_EVENTS.unpaid.type, (_, e) => {
  const d = e.data as { kind?: string; since?: number; grain?: number } | null;
  return `${cap(text(e.data, "a"))} has stopped paying ${text(e.data, "b")}: ${grainSum(d?.grain ?? 0)} grain a year owed, and short since ${d?.since ?? "lately"}, ${year(e.t)}`;
});
registerEventWords(BOND_EVENTS.rose.type, (_, e) => {
  const d = e.data as { years?: number; by?: string } | null;
  return `${d?.by ? `By your hand, at the word of ${d.by}, ` : ""}${d?.by ? text(e.data, "a") : cap(text(e.data, "a"))} threw off the oath it swore to ${text(e.data, "b")}, after ${count(d?.years ?? 0)} years, ${year(e.t)}`;
});
registerEventWords(BOND_EVENTS.sacked.type, (world, e) => {
  const d = e.data as { grain?: number } | null;
  return `The host of ${text(e.data, "a")} carried off ${grainSum(d?.grain ?? 0)} grain from the stores of ${landWords(world, e.place)}, ${year(e.t)}`;
});
registerDecisionWords("war.declare", (world, d) => {
  const realm = politiesOf(world).get(d.subject);
  return `${cap(realm ? realmName(realm) : "A realm")} chose war`;
});

function cap(s: string): string {
  return s ? s[0]!.toUpperCase() + s.slice(1) : s;
}
