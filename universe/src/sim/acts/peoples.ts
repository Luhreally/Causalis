// The god's hold on the peoples (Phase 12 M107, Phase 13 M113): acts not on the weather but on
// the realms and their lands, as WorldBox's powers over its kingdoms — one realm set upon
// another, a war ended, two realms made to remember each other kindly or with grievance, a land
// stirred to rise from its realm, a land turned to a faith; and the god's making — settlers sent
// into a land, two realms made one, a realm's lands blessed with content or cursed with unrest.
// Each is a logged command whose event cites it; what follows (the battles, the pacts and
// rivalries, the new realm and the war to take it back, the faith's spread, the new land's
// villages and speech) is the simulation's own.
import { YEAR, defineEventType, yearOfMoment, type Ref, type World } from "../../kernel/index.ts";
import { cellRef, offworldSite } from "../../gen/index.ts";
import { GOODS } from "../../rules/index.ts";
import { COLS, Province } from "../population/model.ts";
import {
  POPULATION_EVENTS,
  livableFor,
  marketsOf,
  type PopulationContext,
} from "../population/systems.ts";
import {
  POLITY_EVENTS,
  cutOff,
  endRealm,
  politiesOf,
  raiseRealm,
  realmName,
  type Polity,
} from "../polity/polity.ts";
import { WAR, WAR_EVENTS, frontier, warsOf } from "../war/war.ts";
import { diplomacyOf } from "../diplomacy/diplomacy.ts";
import { BELIEF_EVENTS, beliefOf } from "../belief/belief.ts";
import { orderOf } from "../order/order.ts";
import { actStrengthOf, actsOf, strengthMark, strengthProblem } from "./acts.ts";
import {
  FORTUNE_STRENGTHS,
  FORTUNE_WEIGHT,
  FORTUNE_YEARS,
  FortuneStore,
  isFortuneStrength,
  type Fortune,
} from "./fortune.ts";

export const PEOPLE_ACT_EVENTS = {
  friendship: defineEventType("act.friendship", 5),
  discord: defineEventType("act.discord", 5),
  settle: defineEventType("act.settle", 5),
  union: defineEventType("act.union", 6),
  bless: defineEventType("act.bless", 5),
  curse: defineEventType("act.curse", 5),
  /** A year more of a blessing or a curse laid for years, and its lifting. */
  fortune: defineEventType("act.fortune", 3),
  fortuneEnd: defineEventType("act.fortune-end", 5),
};

/** Settlers sent: this share of the land they come from, at most so many, and no fewer than it can spare. */
export const SETTLERS = { share: 0.08, most: 2000, fewest: 200 };
/** How far a blessing eases a land's grievance, and a curse deepens it. */
export const FORTUNE = 0.5;

/** How strongly the god's friendship or discord is remembered (a war between them is 0.45). */
export const REGARD = 0.5;
/** How bitterly a realm remembers a land that rose against it (a land taken is 0.35). */
export const RISEN = 0.4;

/** Two realms: the one acting (or named first) and the one acted on. */
export type PairArgs = { a: Ref; b: Ref };
/** A land. */
export type LandArgs = { cell: number };
/** A land, and the faith it is turned to. */
export type ConvertArgs = { cell: number; faith: Ref };
/** A realm. */
export type RealmArgs = { realm: Ref };
/** A realm, how strong a blessing or curse on it is, and for how many years (absent: as it always was, a one-off). */
export type FortuneArgs = RealmArgs & { strength?: number; years?: number };

/** The most peopled land beside a land (by land, or across the sea its traders cross) that can spare settlers. */
export function settlersFrom(ctx: PopulationContext, cell: number): number | null {
  const g = ctx.generated,
    near = new Set<number>();
  for (let k = g.grid.offsets[cell]!; k < g.grid.offsets[cell + 1]!; k++)
    near.add(g.grid.neighbours[k]!);
  for (const n of marketsOf(ctx.world).seaPartners(cell)) near.add(n);
  let best: number | null = null,
    most = SETTLERS.fewest - 1;
  for (const n of [...near].sort((a, b) => a - b)) {
    const people = ctx.provinces.get(n)?.total() ?? 0;
    if (people > most && !offworldSite(g, n)) {
      most = people;
      best = n;
    }
  }
  return best;
}

/** Teach a peopled world the god's acts on its peoples. */
export function installPeopleActs(world: World, ctx: () => PopulationContext): void {
  const realms = () => politiesOf(world),
    standing = (ref: unknown) => {
      const r = typeof ref === "string" ? realms().get(ref as Ref) : undefined;
      return r && r.ended === null ? r : null;
    },
    pair = (args: unknown): string | null => {
      const a = args as Partial<PairArgs> | null;
      if (!standing(a?.a) || !standing(a?.b)) return "two standing realms are wanted";
      return a!.a === a!.b ? "a realm cannot be set against itself" : null;
    },
    agent = (command: { id: Ref }) => [{ ref: command.id, role: "agent" as const, weight: 1 }];

  // War: one realm set upon another, for the land of the other's it wants most.
  world.defineCommand({
    type: "act.war",
    validate: (args) => {
      const bad = pair(args);
      if (bad) return bad;
      const { a, b } = args as PairArgs;
      if (warsOf(world).between(a, b)) return "they are at war already";
      return frontier(ctx(), standing(a)!, standing(b)!).length
        ? null
        : "no land lies between them to fight for";
    },
    apply: (command, t) => {
      const { a, b } = command.args as PairArgs,
        attacker = standing(a)!,
        defender = standing(b)!,
        prize = frontier(ctx(), attacker, defender)[0]!,
        ref = world.minter.mint(WAR),
        event = world.events.emit({
          type: WAR_EVENTS.declared.type,
          subjects: [ref, attacker.ref, defender.ref],
          place: cellRef(0, prize),
          causes: agent(command),
          data: { a: realmName(attacker), b: realmName(defender) },
        });
      warsOf(world).add({
        ref,
        attacker: attacker.ref,
        defender: defender.ref,
        declared: yearOfMoment(t),
        event,
        prize,
        battles: [],
        fallen: [0, 0],
        ended: null,
        peace: null,
      });
    },
  });

  // Peace: a war between two realms ended, and remembered as its sides would remember it.
  world.defineCommand({
    type: "act.peace",
    validate: (args) => {
      const bad = pair(args);
      if (bad) return bad;
      const { a, b } = args as PairArgs;
      return warsOf(world).between(a, b) ? null : "they are not at war";
    },
    apply: (command, t) => {
      const { a, b } = command.args as PairArgs,
        w = warsOf(world).between(a, b)!,
        attacker = realms().get(w.attacker)!,
        defender = realms().get(w.defender)!,
        year = yearOfMoment(t);
      w.ended = year;
      w.peace = world.events.emit({
        type: WAR_EVENTS.peace.type,
        subjects: [w.ref, attacker.ref, defender.ref],
        place: ctx().provinces.get(attacker.seat)?.ref ?? null,
        causes: agent(command),
        data: {
          a: realmName(attacker),
          b: realmName(defender),
          years: year - w.declared,
          won: attacker.members.includes(w.prize),
        },
      });
      diplomacyOf(world).remember(attacker.ref, defender.ref, {
        name: "a war between them",
        value: -0.45,
        year,
        source: w.event,
      });
    },
  });

  // Friendship and discord: two realms made to remember each other kindly, or with
  // grievance, fading as other memories fade.
  for (const [kind, value, name] of [
    ["friendship", REGARD, "the god's favour on their friendship"],
    ["discord", -REGARD, "a discord the god sowed between them"],
  ] as const)
    world.defineCommand({
      type: `act.${kind}`,
      validate: (args) => pair(args) ?? strengthProblem(args),
      apply: (command, t) => {
        // (At a strength: remembered so many times as warmly, or as bitterly, as of old.)
        const { a, b } = command.args as PairArgs,
          s = actStrengthOf(command.args),
          event = world.events.emit({
            type: PEOPLE_ACT_EVENTS[kind].type,
            subjects: [a, b],
            place: null,
            causes: agent(command),
            data: { a: realmName(standing(a)!), b: realmName(standing(b)!), ...strengthMark(s) },
          });
        diplomacyOf(world).remember(a, b, {
          name,
          value: s === 1 ? value : value * s,
          year: yearOfMoment(t),
          source: event,
        });
      },
    });

  // A rising: a land stirred to break from its realm. Where it has a town, it raises its own
  // realm there under a claimant (and the realm it left remembers it bitterly); else it goes
  // its own way, too aggrieved to bow to another soon. What the land joined to the seat is
  // cut off with it.
  world.defineCommand({
    type: "act.rise",
    validate: (args) => {
      const cell = (args as Partial<LandArgs> | null)?.cell;
      if (!Number.isInteger(cell)) return "a land is wanted";
      const r = realms().of(cell!);
      if (!r || r.ended !== null) return "that land is no realm's";
      return r.seat === cell ? "a realm's seat cannot rise against itself" : null;
    },
    apply: (command, t) => {
      const cell = (command.args as LandArgs).cell,
        c = ctx(),
        p = realms().of(cell)!,
        prov = c.provinces.get(cell)!,
        seceded = world.events.emit({
          type: POLITY_EVENTS.seceded.type,
          subjects: [p.ref, prov.ref],
          place: prov.ref,
          causes: agent(command),
          data: { name: realmName(p) },
        });
      realms().leave(p, cell);
      const town = [...c.settlements.inProvince(cell)].sort(
          (x, y) =>
            (y.market ? 1 : 0) - (x.market ? 1 : 0) ||
            y.population - x.population ||
            (x.ref < y.ref ? -1 : 1),
        )[0],
        risen = town ? raiseRealm(c, town, [cell], seceded, t) : null;
      if (risen)
        diplomacyOf(world).remember(p.ref, risen.ref, {
          name: "a land that rose against them",
          value: -RISEN,
          year: yearOfMoment(t),
          source: seceded,
        });
      else realms().setDiscontent(cell, { level: 1, cause: seceded });
      cutOff(c, p, seceded);
    },
  });

  // Settlers: a share of the most peopled land beside it sent into a land (empty, or not), with
  // what they know and their share of its stores; an empty land is peopled by them, and takes
  // their ways and speech.
  world.defineCommand({
    type: "act.settle",
    validate: (args) => {
      const cell = (args as Partial<LandArgs> | null)?.cell,
        c = ctx();
      if (!Number.isInteger(cell) || cell! < 0 || cell! >= c.generated.grid.count)
        return "a land is wanted";
      if (offworldSite(c.generated, cell!) || !livableFor(c, cell!))
        return "no people could live there";
      return settlersFrom(c, cell!) === null
        ? "no people near enough to send"
        : strengthProblem(args);
    },
    apply: (command, t) => {
      const c = ctx(),
        cell = (command.args as LandArgs).cell,
        year = yearOfMoment(t),
        from = c.provinces.get(settlersFrom(c, cell)!)!,
        // (So many times as many as of old, where more or fewer are asked.)
        s = actStrengthOf(command.args),
        count =
          s === 1
            ? Math.min(SETTLERS.most, Math.floor(from.total() * SETTLERS.share))
            : Math.min(SETTLERS.most * s, Math.floor(from.total() * SETTLERS.share * s)),
        decision = world.decisions.record({
          rule: "act.settle",
          subject: from.ref,
          outcome: { to: cellRef(0, cell), count },
          score: 1,
          threshold: 0,
          factors: [
            {
              name: "sent by your hand",
              value: 1,
              contribution: 1,
              source: { ref: command.id, role: "agent", weight: 1 },
            },
          ],
        }),
        event = world.events.emit({
          type: PEOPLE_ACT_EVENTS.settle.type,
          subjects: [from.ref, cellRef(0, cell)],
          place: cellRef(0, cell),
          causes: agent(command),
          data: { count, ...strengthMark(s) },
        });
      let dest = c.provinces.get(cell);
      if (!dest) {
        dest = c.provinces.add(new Province(cell, year, event));
        world.events.emit({
          type: POPULATION_EVENTS.peopled.type,
          place: dest.ref,
          causes: [{ ref: event, role: "trigger", weight: 1 }],
          data: { people: count },
        });
      }
      // They carry what they know, and their share of what their people have.
      if (from.knowsCultivation && !dest.knowsCultivation) {
        dest.knowsCultivation = true;
        dest.cultivation = from.cultivation;
      }
      if (from.herding && !dest.herding) dest.herding = from.herding;
      const markets = marketsOf(world),
        out = markets.of(from.cell),
        into = markets.of(cell),
        people = Math.max(1, from.total());
      for (let g = 0; g < GOODS.length; g++)
        into.move(
          "carriedIn",
          g,
          out.move("carriedOut", g, Math.floor((out.stock[g]! * count) / people)),
        );
      if (out.metalworking && !into.metalworking) into.metalworking = out.metalworking;
      // Of every age and trade alike, as many as are sent.
      const share = count / people,
        byOccupation = new Array<number>(COLS).fill(0);
      let moved = 0;
      for (let r = 0; r < from.counts.rows && moved < count; r++)
        for (let o = 0; o < COLS && moved < count; o++) {
          const m = Math.min(count - moved, Math.floor(from.counts.get(r, o) * share));
          if (m <= 0) continue;
          from.counts.add(r, o, -m);
          dest.counts.add(r, o, m);
          byOccupation[o] = byOccupation[o]! + m;
          moved += m;
        }
      c.history.addFlow({
        from: from.cell,
        to: cell,
        year,
        count: moved,
        byOccupation,
        decision,
        event,
      });
    },
  });

  // Union: the second realm joins the first, its lands and all, and ends as a realm of its own.
  world.defineCommand({
    type: "act.union",
    validate: pair,
    apply: (command, t) => {
      const { a, b } = command.args as PairArgs,
        into = standing(a)!,
        gone = standing(b)!,
        event = world.events.emit({
          type: PEOPLE_ACT_EVENTS.union.type,
          subjects: [into.ref, gone.ref],
          place: ctx().provinces.get(gone.seat)?.ref ?? null,
          causes: agent(command),
          data: { a: realmName(into), b: realmName(gone), lands: gone.members.length },
        });
      for (const cell of [...gone.members]) {
        realms().leave(gone, cell);
        realms().join(into, cell);
      }
      endRealm(ctx(), gone, t, { ref: event, role: "trigger", weight: 1 });
    },
  });

  // A blessing and a curse on a realm: every land of it the more content, or the more restless. At the strength it
  // always had and for one year that is all, and nothing is kept; at any other, it is kept and laid again at each
  // year's turn while it holds (fortune.ts), the harder by its strength.
  const fortunes = world.register(new FortuneStore()),
    peopleOf = (c: PopulationContext, r: Polity) =>
      r.members.reduce((n, k) => n + (c.provinces.get(k)?.total() ?? 0), 0),
    grieveAll = (r: Polity, by: number, event: Ref) => {
      for (const cell of r.members) {
        const d = realms().discontent(cell),
          level = Math.max(0, d.level + by);
        realms().setDiscontent(cell, {
          level,
          cause: by > 0 ? event : level > 0 ? d.cause : null,
        });
      }
    },
    /** The lands a year of a fortune reaches past their grievance: harvests, then deaths, the most peopled first. */
    planFortune = (c: PopulationContext, r: Polity, f: Fortune) => {
      const lands = [...r.members].sort(
          (x, y) =>
            (c.provinces.get(y)?.total() ?? 0) - (c.provinces.get(x)?.total() ?? 0) || x - y,
        ),
        share = (s: number) => Math.round(lands.length * Math.min(1, Math.max(0, s))),
        past = Math.max(0, f.strength - 1);
      return {
        harvest: lands.slice(0, share(FORTUNE_WEIGHT.harvestPer * past)),
        sick: lands.slice(
          0,
          share(FORTUNE_WEIGHT.sickPer * Math.max(0, f.strength - FORTUNE_WEIGHT.sickFrom)),
        ),
      };
    },
    /** A year of a fortune laid: its lands' grievance, their harvests and deaths, its standing, its neighbours' envy. */
    layFortune = (
      r: Polity,
      f: Fortune,
      plan: { harvest: readonly number[]; sick: readonly number[] },
      t: number,
      event: Ref,
    ) => {
      f.laid++;
      const past = Math.max(0, f.strength - 1),
        until = Math.min(f.until, t + YEAR),
        store = actsOf(world);
      grieveAll(r, -f.sign * FORTUNE * f.strength, event);
      // (The same acts the palette lays on a land, at the fortune's own strength: a curse's blight and plague take, with -1; a
      // blessing gives. Laid at the strength of old whatever the fortune's, the greatest curse blighted a year's harvest and
      // no more, and a great realm ate from its stores through five of them: harrow 348's Kraeen, of 99,100 people, came out
      // of the greatest held five years with 73,766 and a land more. At its strength the blight is in the granaries too, the
      // harvest lowered to (1 − k)^s and the plague's deaths raised to 1 + k·s (acts.ts ACT_REACH, strengthOf): each a share
      // of what the land has, so a realm of any size goes hungry and sick alike, its stores no wall against it.)
      const strong = strengthMark(f.strength);
      for (const cell of plan.harvest)
        store.add({
          command: f.command,
          event,
          kind: "harvest",
          cell,
          sign: f.sign,
          from: t,
          until,
          ...strong,
        });
      for (const cell of plan.sick)
        store.add({
          command: f.command,
          event,
          kind: "plague",
          cell,
          sign: f.sign,
          from: t,
          until,
          ...strong,
        });
      const o = orderOf(world)?.of(r.ref);
      if (o && past > 0)
        o.legitimacy = Math.max(
          0.02,
          Math.min(0.98, o.legitimacy + f.sign * FORTUNE_WEIGHT.standing * past),
        );
      // (A blessing's luck is envied by everyone who meets the realm, fading as memories fade.)
      if (f.sign > 0 && past > 0) {
        const year = yearOfMoment(t),
          diplomacy = diplomacyOf(world);
        for (const x of diplomacy.of(r.ref))
          diplomacy.remember(x.a === r.ref ? x.b : x.a, r.ref, {
            name: "envy of the god's favour",
            value: -FORTUNE_WEIGHT.envy * past,
            year,
            source: event,
          });
      }
    };
  world.addPinner(() => fortunes.pinned());
  for (const kind of ["bless", "curse"] as const)
    world.defineCommand({
      type: `act.${kind}`,
      validate: (args) => {
        const a = args as Partial<FortuneArgs> | null;
        if (!standing(a?.realm)) return "a standing realm is wanted";
        if (a?.strength !== undefined && !isFortuneStrength(a.strength))
          return `a strength is one of ${FORTUNE_STRENGTHS.join(", ")}`;
        if (
          a?.years !== undefined &&
          (!Number.isInteger(a.years) || a.years < 1 || a.years > FORTUNE_YEARS)
        )
          return `a span is 1 to ${FORTUNE_YEARS} years`;
        return null;
      },
      apply: (command, t) => {
        const a = command.args as FortuneArgs,
          r = standing(a.realm)!,
          c = ctx(),
          strength = a.strength ?? 1,
          years = a.years ?? 1,
          sign = kind === "bless" ? 1 : -1;
        // (The one-off it always was: told and done exactly as before.)
        if (strength === 1 && years === 1) {
          const event = world.events.emit({
            type: PEOPLE_ACT_EVENTS[kind].type,
            subjects: [r.ref],
            place: c.provinces.get(r.seat)?.ref ?? null,
            causes: agent(command),
            data: { name: realmName(r), lands: r.members.length },
          });
          grieveAll(r, -sign * FORTUNE, event);
          return;
        }
        const people = peopleOf(c, r),
          f: Fortune = {
            realm: r.ref,
            sign,
            strength,
            years,
            from: t,
            until: t + years * YEAR,
            command: command.id,
            event: "" as Ref,
            name: realmName(r),
            people,
            lands: r.members.length,
            legitimacy: orderOf(world)?.of(r.ref)?.legitimacy ?? 0.6,
            laid: 0,
            told: [],
          },
          plan = planFortune(c, r, f),
          event = world.events.emit({
            type: PEOPLE_ACT_EVENTS[kind].type,
            subjects: [r.ref],
            place: c.provinces.get(r.seat)?.ref ?? null,
            causes: agent(command),
            data: {
              name: realmName(r),
              lands: r.members.length,
              strength,
              years,
              people,
              harvest: plan.harvest.length,
              sick: plan.sick.length,
            },
          });
        fortunes.add({ ...f, event });
        layFortune(r, fortunes.all().at(-1)!, plan, t, event);
      },
    });
  // At each year's turn every fortune holding is laid again, until it has been laid its years; then it lifts, and what it
  // did is told. (None holds, nearly always: nothing is done.)
  world.system({
    key: "168.acts.fortunes",
    every: YEAR,
    run: (t) => {
      if (!fortunes.all().length) return;
      const c = ctx();
      for (const f of [...fortunes.all()]) {
        const r = realms().get(f.realm),
          living = !!r && r.ended === null;
        if (living && f.laid < f.years && t < f.until) {
          const plan = planFortune(c, r, f),
            event = world.events.emit({
              type: PEOPLE_ACT_EVENTS.fortune.type,
              subjects: [f.realm],
              place: c.provinces.get(r.seat)?.ref ?? null,
              causes: [{ ref: f.event, role: "agent", weight: 1 }],
              data: {
                name: f.name,
                sign: f.sign,
                strength: f.strength,
                years: f.years,
                year: f.laid + 1,
                people: peopleOf(c, r),
                lands: r.members.length,
                harvest: plan.harvest.length,
                sick: plan.sick.length,
              },
            });
          layFortune(r, f, plan, t, event);
          // (The last dozen years' tellings are kept to hand: a fortune laid for a thousand years keeps no thousand.)
          f.told = [...f.told, event].slice(-12);
          continue;
        }
        // (Laid its years, it lifts at the turn nearest its end.)
        if (living && t < f.until && !(f.laid >= f.years && f.until - t < YEAR / 2)) continue;
        world.events.emit({
          type: PEOPLE_ACT_EVENTS.fortuneEnd.type,
          subjects: [f.realm],
          place: r ? (c.provinces.get(r.seat)?.ref ?? null) : null,
          causes: [{ ref: f.event, role: "agent", weight: 1 }],
          data: {
            name: f.name,
            sign: f.sign,
            strength: f.strength,
            years: f.years,
            fell: !living,
            people: [f.people, living ? peopleOf(c, r) : 0],
            lands: [f.lands, living ? r.members.length : 0],
            standing: [f.legitimacy, living ? (orderOf(world)?.of(f.realm)?.legitimacy ?? 0) : 0],
          },
        });
        fortunes.drop(f);
      }
    },
  });

  // Conversion: a land turned to a faith.
  world.defineCommand({
    type: "act.convert",
    validate: (args) => {
      const a = args as Partial<ConvertArgs> | null;
      if (!Number.isInteger(a?.cell) || !((ctx().provinces.get(a!.cell!)?.total() ?? 0) > 0))
        return "a peopled land is wanted";
      if (typeof a?.faith !== "string" || !beliefOf(world).get(a.faith as Ref))
        return "a faith is wanted";
      return beliefOf(world).of(a.cell!).faith === a.faith ? "they hold that faith already" : null;
    },
    apply: (command, t) => {
      const { cell, faith } = command.args as ConvertArgs,
        prov = ctx().provinces.get(cell)!,
        store = beliefOf(world),
        event = world.events.emit({
          type: BELIEF_EVENTS.converted.type,
          subjects: [faith, prov.ref],
          place: prov.ref,
          causes: agent(command),
          data: { name: store.get(faith)!.name },
        });
      store.set(cell, { faith, since: yearOfMoment(t), event });
    },
  });
}
