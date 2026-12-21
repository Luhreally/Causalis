import { campCentre, tents, type Settlement, raidScene, type Raid } from "./line-raid.ts";
// Live a Line's tribe (S6, 2026-11-28): a band of the world's people at a camp of its most peopled land, led by the hand.
// It lives its own day as every band seen near does (view/band.ts): out gathering and hunting, home by dusk, asleep by
// night, its crafts by the fire. The hand looks about with the stick (the ring on the ground is where it looks) and sends
// the hunters after the beast nearest there, walks the band on to that ground, or sends the gatherers to the grass for its
// seed. Well fed, the band has children; seed dropped about a fire comes up where the band camped days before, if a wild
// grain grows in its land (view/band-led.ts). Nothing of it reaches the world but the land taught to sow, at the hand's word
// (app/line.ts, the god's act.inspire). Fetched with Live a Line only.
import type { CampNear } from "../bridge/index.ts";
import { BandLayer, MeadowScene, type Stage } from "../render/index.ts";
import { LineBandMarks } from "../render/line-band.ts";
import type { HudOffer } from "../ui/line-hud.ts";
import {
  FULL,
  LedBand,
  MORE_FIELDS,
  MORE_HOMES,
  orderHunt,
  orderWalk,
  nearestGame,
  freshTracks,
} from "../view/band-led.ts";
import {
  MEADOW_STEP,
  bandHour,
  campRoom,
  figureOf,
  lifeFigure,
  newBand,
  newMeadow,
  sendWorker,
  stepMeadow,
  type BandState,
  type MeadowState,
} from "../view/index.ts";

const M = 0.1,
  /** Band seconds a second: a band's day (view/band.ts BAND_DAY, two minutes) in forty seconds. */
  PACE = 3,
  /** How much quicker a night slept through passes. */
  SLEEP = 8,
  /** The eye: so far behind the spot it looks at and so high (scene units), how fast the stick moves it (m/s). */
  BACK = 2.6,
  UP = 4.4,
  LOOK_SPEED = 16,
  /** How far from its camp the hand may look (m); how near the spot a beast must be to be sent after (m). */
  LOOK_REACH = 140,
  HUNT_NEAR = 16;

/** The band's day: when its hunters go out (7:30 to 18:00). */
const isDay = (hour: number) => hour >= 7.5 && hour < 18;

/**
 * A band as it was left, kept with the line (2026-12-01, asked: "Continue during band, settling and rising must return to
 * the same stage, camp/village, goals and day"): its people where they stood, its camp and shelters, its store, its day
 * and hour, its kit; and the hand's part, its seed, sprout, field, homes and hall. Its land's beasts and grass are drawn
 * again from the land's own plan: a chase or a kill under way is let go.
 */
export type KeptBand = {
  readonly band: Record<string, unknown>;
  readonly led: Record<string, unknown>;
  readonly time: number;
};
/** What of a band is its own (the rest, its name, crafts and spread, come of its land's camp again). */
const BAND_KEPT = [
  "people",
  "camp",
  "going",
  "shelters",
  "food",
  "clock",
  "day",
  "here",
  "camps",
  "hunts",
  "kills",
  "gathered",
  "tries",
  "kit",
  "lit",
  "work",
  "frame",
  "hidesOf",
  "made",
  "t",
] as const;
const LED_KEPT = [
  "party",
  "herd",
  "fishing",
  "trips",
  "tripDay",
  "tripHours",
  "longTrip",
  "full",
  "lean",
  "born",
  "lost",
  "grass",
  "sprouted",
  "walkTo",
  "settling",
  "field",
  "homes",
  "raising",
  "rising",
  "fields",
] as const;

export class LineBand {
  /** A night being slept through (🌙 Sleep): its pace hurried until morning. */
  sleeping = false;
  /**
   * Resting the day through (2026-12-01): its store full and nothing to send the hunters after, the day and the night
   * after it hurried on as a night slept is, to the next morning. The full-run bot found a band waiting a minute and
   * more on three full nights for a child, with nothing to press.
   */
  restDay = false;
  readonly scene: MeadowScene;
  /** The band's figures' parts drawn this frame (the look tools). */
  folkParts(): number {
    return this.folk.count();
  }
  private readonly folk: BandLayer;
  private readonly marks: LineBandMarks;
  private readonly stage: Stage;
  band: BandState | null = null;
  meadow: MeadowState | null = null;
  led: LedBand | null = null;
  info: CampNear | null = null;
  private bodies: CampNear["plan"]["lineages"][number]["body"][] = [];
  /** Where the hand looks (m). */
  following = -1;
  zoom = 1;
  private distance = 1;

  selected = -1;
  worker() {
    return this.band?.people.find((p) => p.id === this.selected);
  }
  chooseWorker(x?: number, y?: number) {
    const b = this.band!;
    const free = b.people.filter(
      (p) =>
        p.kin === "grown" &&
        !p.hunter &&
        !p.making &&
        (!p.carrying || p.order) &&
        !this.led?.party?.ids.includes(p.id),
    );
    let chosen = free[(free.findIndex((p) => p.id === this.selected) + 1) % free.length];
    if (x !== undefined && y !== undefined) {
      chosen = undefined;
      let best = 28;
      for (const p of free) {
        const at = this.folk.onScreen(b, p.id);
        if (!at) continue;
        const d = Math.hypot(x - at.x, y - at.y);
        if (d < best) {
          best = d;
          chosen = p;
        }
      }
    }
    if (!chosen) return false;
    this.following = -1;
    this.selected = chosen.id;
    if (x === undefined) {
      this.look.x = chosen.x;
      this.look.z = chosen.z;
    }
    return true;
  }
  groundOrder(x: number, y: number) {
    const p = this.worker(),
      b = this.band!;
    if (!p || this.led?.party?.ids.includes(p.id)) return "Choose a free gatherer";
    const spot = this.ground(x, y);
    return spot ? sendWorker(b, this.meadow!, p, spot.x, spot.z) : "Tap the ground";
  }
  camps: Record<string, Settlement> = {};
  campScreen(c: Settlement) {
    const p = campCentre(c);
    return this.marks.screen(p);
  }
  ground(x: number, y: number) {
    const cam = this.stage.camera.camera!,
      from = cam.screenToWorld(x, y, cam.nearClip),
      to = cam.screenToWorld(x, y, cam.farClip);
    const t = from.y / (from.y - to.y);
    if (t < 0 || t > 1) return null;
    return { x: (from.x + t * (to.x - from.x)) / M, z: (from.z + t * (to.z - from.z)) / M };
  }
  tap(x: number, y: number) {
    const m = this.meadow!,
      b = this.band!,
      id = this.scene.pick(m, x, y, 28);
    if (id === null) return null;
    const q = m.beasts.find((o) => o.id === id)!;
    const name = m.kinds[q.kind]!.name;
    const why = orderHunt(b, m, id);
    if (why)
      return { words: name + " · " + (m.kinds[q.kind]!.tame ? "your flock" : why), good: false };
    this.following = id;
    return { words: "Tracking " + name + " · drag to release", good: true };
  }
  readonly look = { x: 0, z: 0 };
  stick = { x: 0, y: 0 };
  private owed = 0;
  /** The band's own time lived (s), for its limbs and the marks. */
  time = 0;
  /** What came to pass since last asked. */
  readonly news: string[] = [];
  /** What a frame's steps cost (ms), for the look tools. */
  stepMs = 0;

  constructor(stage: Stage) {
    this.stage = stage;
    this.scene = new MeadowScene(stage);
    this.scene.setDetail(2);
    this.folk = new BandLayer(stage, this.scene.root);
    this.marks = new LineBandMarks(stage, this.scene.root);
    this.scene.visible = false;
  }

  /** The band of a land's camp put under the hand: whether a wild grain grows there (its seed comes up). */
  begin(info: CampNear, grain: boolean): void {
    this.info = info;
    this.scene.reset(true);
    const meadow = newMeadow(info.plan, 0, info.plan.seed, true);
    // (Their own flock grazes among the land's beasts: the hunters leave it be.)
    for (const k of meadow.kinds) if (info.flocks.includes(k.lineage)) k.tame = true;
    const drawn = lifeFigure(figureOf(info.figure, 2), info.figure),
      band = newBand(
        meadow,
        info.size,
        info.people,
        info.plan.seed,
        info.hour,
        info.names,
        campRoom(drawn),
        info.craft,
      );
    this.folk.people(drawn, info.figure);
    this.meadow = meadow;
    this.selected = -1;
    this.band = band;
    this.led = new LedBand(band, grain);
    this.distance = 1;
    this.following = -1;
    freshTracks(band, meadow);
    this.bodies = info.plan.lineages.map((l) => l.body);
    this.look.x = band.camp.x;
    this.look.z = band.camp.z;
    this.owed = 0;
    this.time = 0;
    this.news.length = 0;
    this.scene.visible = true;
    this.folk.root.enabled = true;
    const lens = this.stage.camera.camera!;
    lens.nearClip = 0.02;
    lens.farClip = 400;
  }

  /** A frame: the band and its land stepped at the band's pace (none while paused), the eye moved by the stick. */
  frame(dt: number, paused: boolean, raid?: Raid): void {
    const b = this.band,
      m = this.meadow;
    if (!b || !m || !this.led) return;
    if (!paused) {
      const t0 = performance.now();
      // (A night slept through: hurried on to the morning, seen passing.)
      const pace = this.sleeping ? PACE * SLEEP : PACE;
      this.owed += Math.min(0.1, dt) * pace;
      this.time += Math.min(0.1, dt) * pace;
      let n = 0;
      while (this.owed >= MEADOW_STEP && n < 12) {
        stepMeadow(m);
        this.led.step(b, m);
        this.owed -= MEADOW_STEP;
        n++;
      }
      if (n === 12) this.owed = 0;
      if (this.restDay && !isDay(bandHour(b))) this.restDay = false;
      if (this.sleeping && !this.restDay && isDay(bandHour(b))) this.sleeping = false;
      this.stepMs = performance.now() - t0;
      this.news.push(...b.news);
      b.news.length = 0;
      // (The stick's frame: ahead is up the screen, away from the eye.)
      if (this.stick.x || this.stick.y || this.following !== b.quarry) this.following = -1;
      if (this.following >= 0) {
        const target = m.beasts.find((q) => q.id === this.following);
        if (target) {
          const ease = 1 - Math.exp(-10 * dt);
          this.look.x += (target.x - this.look.x) * ease;
          this.look.z += (target.z - this.look.z) * ease;
        }
      }
      this.look.x += this.stick.x * LOOK_SPEED * Math.min(0.1, dt);
      this.look.z -= this.stick.y * LOOK_SPEED * Math.min(0.1, dt);
      const dx = this.look.x - b.camp.x,
        dz = this.look.z - b.camp.z,
        far = Math.hypot(dx, dz);
      if (far > LOOK_REACH) {
        this.look.x = b.camp.x + (dx / far) * LOOK_REACH;
        this.look.z = b.camp.z + (dz / far) * LOOK_REACH;
      }
    }
    this.scene.update(m, this.bodies);
    const battle = raid ? raidScene(raid, b, this.led.party?.ids ?? []) : null;
    if (battle) {
      this.following = -1;
      this.look.x = battle.centre.x;
      this.look.z = battle.centre.z;
    }
    this.folk.update(battle?.band ?? b, this.time + (raid?.t ?? 0), m, this.led.party);
    const here = Math.hypot(this.look.x - b.camp.x, this.look.z - b.camp.z) < 10;
    const prey = b.quarry < 0 ? undefined : m.beasts.find((q) => q.id === b.quarry);
    const party = this.led.party;
    this.marks.update({
      raid: battle?.marks,
      camps: Object.entries(this.camps)
        .filter(([id]) => raid?.id !== id || raid.defending)
        .map(([, c]) => ({ huts: tents(c.site), centre: campCentre(c), food: c.food })),
      selected: this.worker(),
      prey: prey
        ? { x: prey.x, z: prey.z, r: Math.max(1.45, m.kinds[prey.kind]!.length * 0.77) }
        : null,
      party: party?.ids.length ? b.people.filter((p) => party.ids.includes(p.id)) : [],
      look: { x: this.look.x, z: this.look.z, can: !b.going && !here },
      // (The camps left behind: where seed was dropped, but the one they are at.)
      hearths: this.led.seed.filter((s) => Math.hypot(s.x - b.camp.x, s.z - b.camp.z) >= 6),
      sprouted: this.led.sprouted,
      // (The camp's own ground: nothing of the grain on it while they are camped; none while they walk.)
      clear: b.going
        ? []
        : [
            {
              x: b.camp.x,
              z: b.camp.z,
              r: Math.max(
                4.5 * b.spread,
                ...b.shelters.map(
                  (h) => Math.hypot(h.x - b.camp.x, h.z - b.camp.z) + 3.4 * b.spread,
                ),
              ),
            },
            { x: b.work.x, z: b.work.z, r: 2.5 * b.spread },
            { x: b.frame.x, z: b.frame.z, r: 2.5 * b.spread },
            ...b.shelters.map((h) => ({ x: h.x, z: h.z, r: 3.4 * b.spread })),
            ...this.led.homes.map((h) => ({ x: h.x, z: h.z, r: h.r })),
          ],
      t: this.time + (raid?.t ?? 0),
      homes: this.led.homes,
      reaped: !!this.led.field?.reaped,
      fields: this.led.fields.map((f) => ({ x: f.x, z: f.z, r: f.r, ripe: (b.day - f.sown) / 3 })),
    });
    const cam = this.stage.camera;
    this.distance +=
      ((battle
        ? Math.max(
            1.15,
            (0.83 * this.stage.app.graphicsDevice.height) / this.stage.app.graphicsDevice.width,
          )
        : this.following >= 0
          ? 0.69
          : 0.84) *
        this.zoom -
        this.distance) *
      (1 - Math.exp(-5 * dt));
    cam.setPosition(
      this.look.x * M,
      UP * this.distance,
      this.look.z * M + BACK * this.distance * 1.2,
    );
    cam.lookAt(this.look.x * M, 0, this.look.z * M);
  }

  /**
   * What its village could raise next, rising (2026-12-02): a home, a field or its hall, each with what it does and what
   * it costs, or why it cannot be. Chosen on its own card (app/line.ts).
   */
  buildOffers(): {
    id: "home" | "field" | "hall";
    icon: string;
    label: string;
    can: boolean;
    words: string;
  }[] {
    const b = this.band,
      l = this.led;
    if (!b || !l || !l.rising) return [];
    const at = l.settledAt(b),
      busy = l.raising >= 0,
      g = l.grown(),
      day = isDay(bandHour(b));
    return [
      {
        id: "home",
        icon: "🏠",
        label: "A home",
        can: at && !busy && g.homes < MORE_HOMES,
        words:
          g.homes >= MORE_HOMES
            ? "Its village has room for no more homes here"
            : `Room for four more, and a child comes a day the sooner when its store is full (${g.homes} of ${MORE_HOMES} raised). A day's work by daylight`,
      },
      {
        id: "field",
        icon: "🌾",
        label: "A field",
        can: at && day && g.fields < MORE_FIELDS && b.food >= 1,
        words:
          g.fields >= MORE_FIELDS
            ? "Its fields are all sown"
            : !day
              ? "They sow by day"
              : b.food < 1
                ? "Too little in its store to spare the seed"
                : `Half a day of its store as seed: 3 days of food each time it ripens, every 3 days, reaped by the band itself (${g.fields} of ${MORE_FIELDS} sown)`,
      },
      {
        id: "hall",
        icon: "🏛️",
        label: "Its hall",
        can: at && !busy && l.hallBuilt() === 0,
        words:
          l.hallBuilt() >= 1
            ? "Its leaders' hall stands"
            : l.hallBuilt() > 0
              ? "Its hall is being raised"
              : "Where its leaders meet to rule the lands about: two days' work by daylight. Its rise needs it",
      },
    ];
  }

  /** One of its village's builds begun: what came of it, in words. */
  build(
    id: "home" | "field" | "hall",
    site?: { x: number; z: number },
  ): { words: string; good: boolean } {
    const b = this.band!,
      m = this.meadow!,
      l = this.led!,
      day = isDay(bandHour(b)),
      why = id === "field" ? l.sowField(b, m, site) : l.raise(b, m, id === "hall", site);
    return why
      ? { words: `${why[0]!.toUpperCase()}${why.slice(1)}`, good: false }
      : {
          words:
            id === "field"
              ? "The village sows a new field"
              : `The village raises ${id === "hall" ? "its leaders' hall" : "a new home"}${day ? "" : " at first light"}`,
          good: true,
        };
  }

  /** The beast nearest the spot looked at that the hunters could take (its id), or null. */
  quarry(): number | null {
    const m = this.meadow;
    return m && this.band ? (nearestGame(this.band, m, this.look, HUNT_NEAR)?.id ?? null) : null;
  }

  target() {
    const b = this.band!,
      m = this.meadow!;
    return (
      m.beasts.find((q) => q.id === b.quarry) ??
      nearestGame(b, m, this.look, HUNT_NEAR) ??
      nearestGame(b, m)
    );
  }

  returnToCamp() {
    if (this.band) {
      this.look.x = this.band.camp.x;
      this.look.z = this.band.camp.z;
    }
  }
  trackGame() {
    if (!this.band || !this.meadow) return null;
    const q = this.target();
    return q ? this.scene.onScreen(this.meadow, q.id) : null;
  }
  hunt() {
    const b = this.band!,
      m = this.meadow!,
      target = this.target();
    if (!target)
      return { words: "No wild game in reach. Open Food to send foragers.", good: false };
    const following = target.id === b.quarry;
    const why = following ? null : orderHunt(b, m, target.id);
    if (why) return { words: why, good: false };
    this.following = target.id;
    return {
      words:
        (following ? "Following the " : "The hunters go after the ") +
        m.kinds[target.kind]!.name +
        " · drag to look away",
      good: true,
    };
  }

  /** What the hand may do now, each with why it cannot where it cannot (four: the HUD's). */
  offers(): HudOffer[] {
    const b = this.band,
      m = this.meadow,
      l = this.led;
    if (!b || !m || !l) return [];
    const q = this.quarry(),
      beast = this.target(),
      name = beast ? m.kinds[beast.kind]!.name : null,
      hour = bandHour(b),
      day = isDay(hour);
    const rest = day && q === null && b.quarry < 0 && this.restful(),
      raising = l.raising >= 0 && b.food < FULL;
    const hunt: HudOffer = rest
      ? {
          icon: "⏩",
          label: "Rest",
          can: !this.sleeping,
          words: this.sleeping
            ? "The day and the night passing"
            : raising
              ? "A home is being raised: let the day and the night pass while they work"
              : "Its store is full: rest, and let the day and the night pass (a child comes of full nights)",
        }
      : !day
        ? {
            icon: "🌙",
            label: "Sleep",
            can: !this.sleeping,
            words: this.sleeping ? "The night passing" : "Let the night pass, on to the morning",
          }
        : {
            icon: beast ? "🏹" : "🧺",
            label: b.kill ? "Carve" : b.quarry >= 0 ? "Follow" : beast ? "Hunt" : "Food",
            can: !b.going && !b.kill,
            words: b.going
              ? "The band is walking on"
              : b.kill
                ? "A kill is being cut up"
                : beast
                  ? (b.quarry >= 0 ? "Follow the " : "Hunt the ") + name
                  : "No game in reach. Plan a gathering trip.",
          };
    // (Settling, its land taught to sow: camped by its grain, it raises its homes and reaps its first harvest, then
    // settles there; walked to its grain first, wherever it is.)
    // (Its village founded, rising: its leaders' hall raised by its homes; the band's own day, hunts and gathering, as
    // ever. 👑 Rise is the page's to allow, once its goals are met.)
    if (l.rising) {
      const at = l.settledAt(b),
        building = l.homes[l.raising],
        hall = l.hallBuilt();
      const grown = l.grown();
      return [
        hunt,
        {
          icon: "🏗️",
          label: "Build",
          can: at && !building && this.buildOffers().some((o) => o.can),
          words: building
            ? `${building.hall ? "Its hall" : "A home"} is being raised: ${Math.round(building.built * 100)}% built${day ? "" : ", again at first light"}`
            : !at
              ? "The band is not camped by its grain"
              : !this.buildOffers().some((o) => o.can)
                ? `Nothing more to raise now (${grown.homes + grown.fields} of ${grown.most} grown${hall >= 1 ? ", its hall stands" : ""}): fields are sown by day`
                : `Choose what its village raises next: a home, a field or its hall (${grown.homes + grown.fields} of ${grown.most} grown${hall >= 1 ? ", its hall stands" : ""})`,
        },
        {
          icon: l.grass ? "🍇" : "🌾",
          label: l.grass ? "Fruit" : "Seed",
          can: true,
          words: l.grass
            ? "Send the gatherers back to the woods, for fruit and leaves"
            : "Send the gatherers to the grass, for its seed",
        },
        {
          icon: "👑",
          label: "Rise",
          can: hall >= 1,
          words:
            hall >= 1
              ? "Its leaders rule the lands about: the years go on to meet them"
              : "First: raise its leaders' hall",
        },
      ];
    }
    if (l.settling) {
      const at = l.settledAt(b),
        { done, of } = l.homesDone(),
        building = l.homes[l.raising],
        ripe = l.ripeIn(b),
        reaped = !!l.field?.reaped,
        far = this.look.x - (l.sprouted?.x ?? 0),
        near = Math.hypot(far, this.look.z - (l.sprouted?.z ?? 0)) < 10;
      return [
        hunt,
        at
          ? {
              icon: "🏠",
              label: "Raise",
              can: !building && done < of,
              words: building
                ? `A home is being raised: ${Math.round(building.built * 100)}% built${day ? "" : ", again at first light"}`
                : done >= of
                  ? `Its ${of} homes stand`
                  : `Raise a home by the grain (${done} of ${of}): a day's work by daylight`,
            }
          : {
              icon: "🚶",
              label: "Walk on",
              can: !b.going && near,
              words: b.going
                ? "The band is walking on"
                : near
                  ? "Walk the band to its grain, at first light, to settle there"
                  : "Look at the grain that came up (its stalks), then walk the band to it",
            },
        {
          icon: "🌾",
          label: "Reap",
          can: ripe === 0 && day && at,
          words: reaped
            ? "Its first harvest is in"
            : ripe === null
              ? "Its grain is sown once it camps by it"
              : ripe > 0
                ? `Its grain ripens in ${ripe} ${ripe === 1 ? "day" : "days"}`
                : day
                  ? "Reap the grain: its first harvest"
                  : "They reap by day",
        },
        {
          icon: "🏘️",
          label: "Settle",
          can: done >= of && reaped,
          words:
            done >= of && reaped
              ? "Settle here for good: the years go on to meet them"
              : `First: ${[done < of ? `raise its homes (${done} of ${of})` : "", reaped ? "" : "reap its first harvest"].filter(Boolean).join(" and ")}`,
        },
      ];
    }
    return [
      hunt,
      {
        icon: "🚶",
        label: "Walk on",
        can: !b.going && Math.hypot(this.look.x - b.camp.x, this.look.z - b.camp.z) >= 10,
        words: b.going
          ? "The band is walking on"
          : Math.hypot(this.look.x - b.camp.x, this.look.z - b.camp.z) < 10
            ? "Look at fresh ground away from the camp, then walk the band on to it"
            : this.led!.walkTo
              ? "They walk on at first light: look elsewhere to change where"
              : "Walk the band on to the ground you look at, at first light",
      },
      {
        icon: l.grass ? "🍇" : "🌾",
        label: l.grass ? "Fruit" : "Seed",
        can: true,
        words: l.grass
          ? "Send the gatherers back to the woods, for fruit and leaves"
          : "Send the gatherers to the grass, for its seed",
      },
      {
        icon: "🌱",
        label: "Sow",
        can: !!l.sprouted,
        words: l.sprouted
          ? "Teach your land to sow, as your band has seen"
          : l.grain
            ? "Seed dropped by a fire may come up: come back to an old camp after some days"
            : "No wild grain grows in this land",
      },
    ];
  }

  /** The hand's act (its place among the four): what came of it, in words; null if it is the sowing, for the page. */
  act(i: number): { words: string; good: boolean } | "sow" | "settle" | "rise" | "build" | "food" {
    const b = this.band!,
      m = this.meadow!,
      l = this.led!;
    const said = (why: string | null, done: string) =>
      why
        ? { words: `${why[0]!.toUpperCase()}${why.slice(1)}`, good: false }
        : { words: done, good: true };
    if (l.rising && i === 1) return "build";
    if (l.rising && i === 3)
      return l.hallBuilt() >= 1 ? "rise" : { words: "First its leaders' hall", good: false };
    if (l.settling && i === 1 && l.settledAt(b))
      return said(
        l.raise(b, m),
        isDay(bandHour(b))
          ? "The band raises a home by its grain"
          : "The band raises a home by its grain at first light",
      );
    if (l.settling && i === 2) return said(l.reap(b), "The band reaps its first harvest");
    if (l.settling && i === 3) {
      const { done, of } = l.homesDone();
      return done >= of && l.field?.reaped
        ? "settle"
        : { words: "First its homes and its first harvest", good: false };
    }
    if (i === 0 && !isDay(bandHour(b))) {
      this.sleeping = true;
      return { words: "The band sleeps; the night passes", good: true };
    }
    if (i === 0 && b.quarry < 0 && this.quarry() === null && this.restful()) {
      this.sleeping = this.restDay = true;
      return {
        words:
          l.raising >= 0 && b.food < FULL
            ? "The band works on its home; the day and the night pass"
            : "The band rests, its store full; the day and the night pass",
        good: true,
      };
    }
    if (i === 0) return this.target() ? this.hunt() : "food";
    if (i === 1) {
      const why = orderWalk(b, l, this.look.x, this.look.z);
      return why
        ? { words: `${why[0]!.toUpperCase()}${why.slice(1)}`, good: false }
        : { words: "The band will pack up at first light and walk on there", good: true };
    }
    if (i === 2) {
      l.grass = !l.grass;
      return {
        words: l.grass
          ? "The gatherers go to the grass for its seed, eaten by the fire"
          : "The gatherers go back to the woods",
        good: true,
      };
    }
    if (l.sprouted) return "sow";
    return {
      words: l.grain
        ? "Nothing sown yet: seed dropped by a fire may come up where they camped before"
        : "No wild grain grows in this land",
      good: false,
    };
  }

  /** So many of the band's days lived at once, for the look tools (frames not drawn): the steps taken. */
  live(days: number): number {
    const b = this.band,
      m = this.meadow;
    if (!b || !m) return 0;
    const n = Math.round((days * 120) / MEADOW_STEP);
    for (let i = 0; i < n; i++) {
      stepMeadow(m);
      this.led!.step(b, m);
    }
    this.time += n * MEADOW_STEP;
    this.news.push(...b.news);
    b.news.length = 0;
    return n;
  }

  /**
   * Whether the band may rest the day through: camped, its hunters home, and nothing waited on but time (its store full,
   * or a home being raised with food enough for the day).
   */
  restful(): boolean {
    const b = this.band,
      l = this.led;
    if (!b || !l || b.going || b.kill) return false;
    return b.food >= FULL || (l.raising >= 0 && b.food >= 1);
  }

  /** Lived on to the next morning at its camp (walking on, let arrive), for the look tools: whether it came to one. */
  toMorning(): boolean {
    const b = this.band;
    if (!b) return false;
    for (let k = 0; k < 8; k++) {
      for (let i = 0; i < 120 / MEADOW_STEP && Math.abs(bandHour(b) - 8) > 0.1; i++)
        this.live(MEADOW_STEP / 120);
      if (!b.going) return true;
      this.live(0.3);
    }
    return false;
  }

  /** The band's hour (0 … 24). */
  hour(): number {
    return this.band ? bandHour(this.band) : 0;
  }

  /** The strip's words: how many they are, their food, the hour. */
  strip(): { words: string; full: number } | null {
    const b = this.band;
    if (!b) return null;
    const hour = bandHour(b),
      when =
        hour < 6.5 || hour >= 20.5
          ? "night"
          : hour < 7.5
            ? "morning"
            : hour < 18
              ? "day"
              : "evening";
    return {
      words: `${b.people.length} in the band · ${b.food.toFixed(1)} days of food · ${when}, day ${b.day + 1}`,
      full: Math.max(0, Math.min(1, b.food / 6)),
    };
  }

  /** The band as it stands, to keep (null: none led). */
  keep(): KeptBand | null {
    const b = this.band,
      l = this.led;
    if (!b || !l) return null;
    const band: Record<string, unknown> = {},
      led: Record<string, unknown> = { seed: l.seed };
    for (const k of BAND_KEPT) band[k] = b[k];
    for (const k of LED_KEPT) led[k] = l[k];
    return JSON.parse(JSON.stringify({ band, led, time: this.time })) as KeptBand;
  }

  /** A band kept put back, on its land begun again (begin first): where they stood, their day, their homes. */
  restore(k: KeptBand): void {
    const b = this.band,
      l = this.led;
    if (!b || !l) return;
    const band = b as unknown as Record<string, unknown>,
      led = l as unknown as Record<string, unknown>;
    for (const key of BAND_KEPT) if (k.band[key] !== undefined) band[key] = k.band[key];
    for (const key of LED_KEPT) if (k.led[key] !== undefined) led[key] = k.led[key];
    if (Array.isArray(k.led.seed))
      l.seed.splice(0, l.seed.length, ...(k.led.seed as LedBand["seed"][number][]));
    // (A chase or a kill under way is let go: the land's beasts are drawn again.)
    b.quarry = -1;
    b.chase = 0;
    b.kill = null;
    for (const p of b.people)
      if (p.doing === "stalking" || p.doing === "chasing" || p.doing === "butchering") {
        p.doing = "resting";
        p.timer = 0;
        p.carry = 0;
        p.carrying = null;
      }
    if (l.herd && l.herd.feeds >= 2)
      for (const kind of this.meadow!.kinds) if (kind.lineage === l.herd.lineage) kind.tame = true;
    this.time = k.time;
    this.look.x = b.camp.x;
    this.look.z = b.camp.z;
  }

  leave(): void {
    this.scene.visible = false;
    this.folk.root.enabled = false;
    this.band = null;
    this.meadow = null;
    this.led = null;
    this.info = null;
    this.stage.camera.camera!.nearClip = 0.1;
  }
}
