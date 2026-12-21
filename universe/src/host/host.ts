// The simulation host (docs/architecture §3, §30). It owns the world, runs it at
// the requested speed within a time budget per pump, and answers the protocol.
//
//  - Messages are handled only between moments: a query never sees half a moment.
//  - The wall clock sets how far the world should get, never what happens on the
//    way: stepping to any sequence of targets gives the same history (the
//    scheduler's guarantee), so pacing can change with the device and the frame.
//  - Interest, queries, subscriptions and frames only read. The purity test holds
//    the host to that.
import {
  YEAR,
  loadWorld,
  rulesetId,
  saveWorld,
  saveSteps,
  seedFromText,
  type HistoryOffload,
  type SaveDocument,
  type SaveStep,
  type Seed,
  type World,
} from "../kernel/index.ts";
import { spine, why, type Explanation } from "../causal/index.ts";
import { keptGround, keptLife, keptRocky } from "../rules/index.ts";
import {
  frameTransfer,
  type FrameArray,
  type FrameMessage,
  type Interest,
  type Port,
  type Query,
  type SeedLife,
  type SeedReading,
  type ToHost,
  type ToMain,
} from "../bridge/index.ts";
import { SaveSlots, SlotStream, decodeSave, encodeSave, listSaves, type ByteStore } from "./storage.ts";

/** A frame's content. A `key` equal to the last frame sent for the view means nothing changed: it is not sent again. */
export type FramePayload = {
  readonly meta: unknown;
  readonly arrays: Record<string, FrameArray>;
  readonly key?: string;
};
export type FrameBuilder = (world: World, interest: Interest) => FramePayload;
export type QueryHandler = (world: World, args: unknown) => unknown;

/** A kind of universe the host can run: how to build it from a seed, and how to show and ask it. */
export type Universe = {
  readonly name: string;
  /** Part of the ruleset id; bump when the universe's rules change. */
  readonly version: string;
  readonly build: (seed: Seed) => World;
  readonly frames: Readonly<Record<string, FrameBuilder>>;
  /** Cheap revision check before allocating arrays for a frame already on screen. */
  readonly frameKey?: (world: World, interest: Interest) => string | undefined;
  readonly queries: Readonly<Record<string, QueryHandler>>;
  /**
   * Work that can be done early in spare time without changing anything the world
   * will do (warming pure caches); returns whether it found any. `still`: the world is
   * not running, so a piece of it may take longer than a slice. Optional.
   */
  readonly idle?: (world: World, still: boolean) => boolean;
  /** The view shown before the page says otherwise. */
  readonly defaultView: string;
  /** Whether life arises on a seed's world, and a people in time (the world itself not built). */
  readonly life?: (seed: Seed) => SeedLife;
  /** The same of the world it has made of that seed, read from what it made (no world made again). */
  readonly lifeIn?: (world: World) => SeedLife;
  /** What a seed's world allows of each age, read from what it holds (the world itself not built). */
  readonly reading?: (seed: Seed) => SeedReading;
  /** Whether a seed is worth reading for an age: a glance at a coarse world of it, far cheaper. */
  readonly glance?: (seed: Seed, target: string) => boolean;
  /** The rules its worlds run by, read from a small world built for that alone. */
  readonly ruleset?: () => string;
  /**
   * What a command is told beside what the page asked, read from the world as it stands before it is taken (undefined: as
   * asked): what only a reading knows and the world must keep with the deed.
   */
  readonly told?: (world: World, type: string, args: unknown) => unknown;
};

/**
 * A save loaded. A world saved before Phase 56 whose seed now makes another kind of world no longer
 * regenerates the planet it saved: it is kept as it was made, its kind pinned rocky in its seed
 * ("~carbon oxygen ~volatiles water"), which regenerates that very planet. One saved before B3 whose world's living
 * things are now read from its numbers is kept with its living things as they were made ("~bodies kept"); one saved
 * before both, with both.
 */
export function loadKept(
  doc: SaveDocument,
  build: Universe["build"],
  ruleset: string,
): ReturnType<typeof loadWorld> {
  try {
    return loadWorld(doc, build, ruleset, { allowRulesetChange: true });
  } catch (error) {
    const moved = (e: unknown) =>
      e instanceof Error && e.message.startsWith("this game regenerates");
    if (!moved(error)) throw error;
    // (And one saved before its buried fuels and ores were read from its life and chemistry, kept with them as made: "~ground kept".)
    const once = [doc.seed, keptLife(doc.seed), keptRocky(doc.seed), keptLife(keptRocky(doc.seed))],
      tries = [...once.slice(1), ...once.map(keptGround)].filter(
        (t, i, all) => t !== doc.seed && all.indexOf(t) === i,
      );
    for (const seed of tries)
      try {
        return loadWorld({ ...doc, seed }, build, ruleset, { allowRulesetChange: true });
      } catch (again) {
        if (!moved(again)) throw again;
      }
    throw error;
  }
}

export type HostOptions = {
  /** Milliseconds, for pacing only (performance.now in the worker, a fake in tests). */
  readonly clock: () => number;
  readonly storage?: ByteStore;
  /** Work budget per pump in milliseconds. */
  readonly budgetMs?: number;
  readonly phone?: boolean;
  readonly frameEveryMs?: number;
  readonly statusEveryMs?: number;
  /** Where old blocks of a world's history are written again, if not in this thread (history-offload.ts). */
  readonly historyOffload?: HistoryOffload;
};

type Subscription = {
  readonly query: Query;
  readonly everyMs: number;
  last: number;
  lastValue: string;
};

/** An explanation as plain data, expanded to a depth. */
export type WhyNode = {
  readonly ref: string;
  readonly claim: string;
  readonly basis: string;
  readonly t: number | null;
  readonly causes: readonly {
    readonly ref: string;
    readonly role: string;
    readonly weight: number;
    readonly node: WhyNode | null;
  }[];
};

export function serializeWhy(e: Explanation, depth: number): WhyNode {
  return {
    ref: e.ref,
    claim: e.claim,
    basis: e.basis,
    t: e.t,
    causes: e.causes.map((c) => ({
      ref: c.cause.ref,
      role: c.cause.role,
      weight: c.cause.weight,
      node: depth > 0 ? serializeWhy(c.next(), depth - 1) : null,
    })),
  };
}

/** Queries every universe answers. */
const BUILTIN_QUERIES: Record<string, QueryHandler> = {
  now: (world) => ({ t: world.now, checkpoints: world.checkpoints().length }),
  why: (world, args) => {
    const { ref, depth } = args as { ref: string; depth?: number };
    return serializeWhy(why(world, ref as never), Math.min(depth ?? 2, 8));
  },
  spine: (world, args) =>
    spine(world, (args as { ref: string }).ref as never).map((e) => ({
      ref: e.ref,
      claim: e.claim,
      basis: e.basis,
      t: e.t,
    })),
  "events.recent": (world, args) => {
    const n = Math.min((args as { n?: number } | undefined)?.n ?? 20, 200),
      all = world.events,
      out = [];
    for (let i = Math.max(0, all.count - n); i < all.count; i++) {
      const e = all.at(i);
      out.push({
        id: e.id,
        t: e.t,
        type: e.type,
        importance: e.importance,
        place: e.place,
        causes: e.causes.map((c) => c.ref),
      });
    }
    return out;
  },
  checkpoints: (world) => world.checkpoints().map((c) => ({ t: c.t, chain: c.chain })),
  hashes: (world) => world.domainHashes(),
  /**
   * How much the host's own heap holds, and the most it has held since it began (MB; null where the engine does not
   * tell): the worker's, where the host runs in one. For measuring a long run; nothing reads it but a gate and a page
   * that tells how its coming went.
   */
  heap: () => heapNow(),
};

let heapMost = 0;
/** The heap as the engine tells it, and its most so far. */
function heapNow(): { used: number | null; most: number | null } {
  const m = (globalThis.performance as { memory?: { usedJSHeapSize: number } } | undefined)?.memory;
  if (!m) return { used: null, most: null };
  const used = Math.round(m.usedJSHeapSize / 1048576);
  heapMost = Math.max(heapMost, used);
  return { used, most: heapMost };
}

/** How long after the page asks for anything the host's background work waits, ms. */
const ASKING_MS = 1500;
/** The most a pump gives a save under way (ms): a frame is due every hundred. */
const SAVE_SLICE_MS = 40;
/** An answer or a frame that takes this long is noted (host.slow), ms; and so many are kept. */
const SLOW_MS = 100,
  SLOW_KEPT = 64;
/** How long a pump gives a save once the world is read and goes on (the packing and hashing of its copies), ms. */
const SAVE_AFTER_MS = 4;
/** What waits behind a save till it is made, even once the world goes on: what saves, or reads saves, or puts another world in its place. */
const ONE_SAVE_AT_A_TIME: ReadonlySet<string> = new Set([
  "save",
  "export",
  "load",
  "import",
  "start",
  "saves",
  "deleteSave",
]);
/** What is answered while a save is made: what only reads the world, or nothing of it. */
const WHILE_SAVING: ReadonlySet<string> = new Set([
  "query",
  "interest",
  "speed",
  "background",
  "subscribe",
  "unsubscribe",
  "saves",
  "reading",
  "glance",
  "ruleset",
  "life",
]);
/** Queries the page sends on a timer (news of what is followed), not in answer to the viewer. */
const POLLS: ReadonlySet<string> = new Set(["observe.tidings", "observe.watches", "observe.world"]);

/** How long a turn of the host's loop works on a jump (ms): nothing else is waiting on it. */
const JUMP_SLICE_MS = 100;
/** The most of one that counts as work (ms): past that the page was frozen (a phone locked). */
const JUMP_SLICE_MOST_MS = 5000;

export class SimHost {
  private readonly port: Port<ToHost, ToMain>;
  private readonly universes: Readonly<Record<string, Universe>>;
  private readonly options: Required<Omit<HostOptions, "storage" | "historyOffload">> & {
    storage: ByteStore | null;
  };
  private readonly historyOffload: HistoryOffload | null;
  /** The slowest answers and frames lately (see noteSlow). */
  private readonly slow: { what: string; ms: number; t: number }[] = [];
  /** The saves made and being written, in the order asked: see stepSave. */
  private writing: Promise<void> = Promise.resolve();
  private compressing = false;
  private universe: Universe | null = null;
  private world: World | null = null;
  private lineage: SaveDocument["lineage"] | undefined;
  private interest: Interest | null = null;
  private speed = 0;
  private simTarget = 0;
  /** A jump under way (see the protocol's "jump"). */
  private jumping: {
    readonly id: number;
    readonly to: number;
    readonly steps: Generator<void, void, void>;
    ms: number;
    told: number;
  } | null = null;
  private steps: Generator<void, void, void> | null = null;
  private stepsTarget = -1;
  private readonly inbox: ToHost[] = [];
  private readonly subscriptions = new Map<number, Subscription>();
  private lastPump: number;
  /** When the page last asked for anything (a query, a view): background work waits a while after. */
  private lastAsked = -Infinity;
  private lastFrame = -Infinity;
  private lastStatus = -Infinity;
  private frameSeq = 0;
  private lastFrameKey: string | null = null;
  private achievedWindow: { at: number; t: number }[] = [];
  private stepMs = 0;
  private busy = false;
  /**
   * A save under way (2026-11-15): made a slice a pump, the world held still till its document is made, while what only
   * reads it (a query, a view, a frame) goes on being answered; then written while the world goes on (writing). A save of a
   * world at 1,500 takes more than a second.
   */
  private saving: {
    readonly id: number;
    readonly stream: SlotStream | undefined;
    readonly steps: Generator<SaveStep, SaveDocument, void>;
    /** Whether all it reads of the world is read (saveSteps' "held"): the world goes on from then. */
    held: boolean;
    readonly done: (doc: SaveDocument) => Promise<void>;
  } | null = null;
  /**
   * The page gone into the background: no frame waits on a save then, and a phone may stop a page hidden at any
   * moment, so a save under way, or asked, is made whole in the pump that meets it rather than a slice a pump.
   */
  private away = false;

  constructor(
    port: Port<ToHost, ToMain>,
    universes: Readonly<Record<string, Universe>>,
    options: HostOptions,
  ) {
    this.port = port;
    this.universes = universes;
    this.options = {
      clock: options.clock,
      storage: options.storage ?? null,
      budgetMs: options.budgetMs ?? 8,
      phone: options.phone ?? false,
      frameEveryMs: options.frameEveryMs ?? 100,
      statusEveryMs: options.statusEveryMs ?? 250,
    };
    this.historyOffload = options.historyOffload ?? null;
    this.lastPump = options.clock();
    port.onMessage((m) => this.inbox.push(m));
  }

  /** Fast playback requests more than a phone can usually simulate in real time. */
  get fastPlayback(): boolean {
    return this.options.phone && !this.away && this.speed >= 10 * YEAR && !!this.world;
  }

  /** Only repost immediately when simulation work is actually backlogged. */
  get behind(): boolean {
    // Yield via the worker task queue between checkpoint slices too. A timer per
    // slice adds up to seconds of frozen simulation on a long-running phone world.
    if (this.options.phone && !this.away && this.saving) return true;
    return this.fastPlayback && !this.jumping && !this.compressing &&
      this.world!.now < Math.floor(this.simTarget);
  }

  /** True when nothing is waiting and the world is paused or caught up: the loop may sleep. */
  get idle(): boolean {
    return (
      this.inbox.length === 0 &&
      !this.busy &&
      !this.jumping &&
      !this.saving &&
      (this.speed === 0 || !this.world)
    );
  }

  /** Once every save asked so far is written (tests and tools: a pump no longer waits on the writing). */
  written(): Promise<void> {
    return this.writing;
  }

  /** The world the host runs (tests and tools only; the page never sees it). */
  get currentWorld(): World | null {
    return this.world;
  }

  private reply(id: number, value: unknown, transfer?: Transferable[]): void {
    this.port.post({ kind: "reply", id, ok: true, value }, transfer);
  }
  private fail(id: number, error: unknown): void {
    this.port.post({
      kind: "reply",
      id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  private ruleset(): string {
    return rulesetId(this.world!, this.universe!.version);
  }

  private setWorld(universe: Universe, world: World, lineage?: SaveDocument["lineage"]): void {
    // A new kind of universe starts on its own view; a loaded save keeps the one on screen.
    if (!this.interest || this.universe?.name !== universe.name)
      this.interest = { view: universe.defaultView, focus: null };
    // (A jump under way ends with the world it was running.)
    if (this.jumping) this.reply(this.jumping.id, { t: this.world?.now ?? 0, stopped: true });
    this.jumping = null;
    this.universe = universe;
    this.world = world;
    world.offloadHistory(this.historyOffload);
    this.lineage = lineage;
    this.steps = null;
    this.stepsTarget = -1;
    this.simTarget = world.now;
    this.achievedWindow = [];
    this.lastFrameKey = null;
  }

  /** Finish the moment in progress, if any (queries, commands and saves need a whole moment). */
  private finishMoment(): void {
    const steps = this.jumping?.steps ?? this.steps;
    if (!this.world || !steps) return;
    while (this.world.scheduler.midMoment) if (steps.next().done) break;
  }

  /** A slice of a jump: as much as the slice holds, told now and then. */
  private stepJump(start: number): void {
    const jump = this.jumping!,
      clock = this.options.clock,
      deadline = start + JUMP_SLICE_MS;
    let arrived = false;
    while (clock() < deadline)
      if (jump.steps.next().done) {
        arrived = true;
        break;
      }
    const now = clock();
    jump.ms += Math.min(now - start, JUMP_SLICE_MOST_MS);
    if (arrived) return this.endJump(false);
    if (now - jump.told < this.options.statusEveryMs) return;
    jump.told = now;
    // (The most the heap holds is read as a long run goes: its peaks fall between its ends.)
    heapNow();
    this.port.post({ kind: "jumping", t: this.world!.now, to: jump.to, ms: jump.ms });
  }

  /** A jump arrives, or stops where it stands (at the end of the moment it is in). */
  private endJump(stopped: boolean): void {
    this.finishMoment();
    const jump = this.jumping!;
    this.jumping = null;
    this.simTarget = this.world!.now;
    // A jump is not the clock's pace: measure the pace afresh from here.
    this.achievedWindow = [];
    this.reply(jump.id, { t: this.world!.now, stopped });
  }

  private dropSteps(): void {
    this.finishMoment();
    this.steps = null;
    this.stepsTarget = -1;
  }

  private async handle(m: ToHost): Promise<void> {
    try {
      switch (m.kind) {
        case "start": {
          const universe = this.universes[m.universe];
          if (!universe) throw new Error(`no universe ${m.universe}`);
          this.setWorld(universe, universe.build(seedFromText(m.seed)));
          this.reply(m.id, { ruleset: this.ruleset() });
          return;
        }
        case "background":
          if (this.away && !m.away) this.lastFrame = -Infinity;
          this.away = m.away;
          return;
        case "speed":
          this.speed = Math.max(0, m.secondsPerSecond);
          if (this.world) this.simTarget = this.world.now;
          return;
        case "interest":
          this.interest = m.interest;
          this.lastFrame = -Infinity;
          this.lastFrameKey = null;
          return;
        case "unsubscribe":
          this.subscriptions.delete(m.id);
          return;
        // (The worlds kept, and a kept file opened, need no world running: the title
        // screen asks for them before any is.)
        case "saves": {
          await this.writing; // (A save asked before is written first.)
          this.reply(m.id, this.options.storage ? await listSaves(this.options.storage) : []);
          return;
        }
        case "deleteSave": {
          await this.writing; // (A save asked before is written first.)
          if (!this.options.storage) throw new Error("this host has no storage");
          const kept = (await listSaves(this.options.storage)).some((s) => s.name === m.name);
          await new SaveSlots(this.options.storage, m.name).remove();
          this.reply(m.id, { removed: kept });
          return;
        }
        case "life": {
          const universe = this.universes[m.universe];
          if (!universe) throw new Error(`no universe ${m.universe}`);
          // (Of the world running, read from its own home world: made again, a second of a phone's after each load.)
          const here =
            this.world && this.universe === universe && this.world.seed.text === m.seed
              ? universe.lifeIn?.(this.world)
              : undefined;
          this.reply(
            m.id,
            here ??
              universe.life?.(seedFromText(m.seed)) ?? { living: true, peopled: true, words: "" },
          );
          return;
        }
        case "reading": {
          const universe = this.universes[m.universe];
          if (!universe?.reading) throw new Error(`no reading of universe ${m.universe}`);
          this.reply(m.id, universe.reading(seedFromText(m.seed)));
          return;
        }
        case "glance": {
          const universe = this.universes[m.universe];
          this.reply(m.id, universe?.glance?.(seedFromText(m.seed), m.target) ?? true);
          return;
        }
        case "ruleset": {
          const universe = this.universes[m.universe];
          if (!universe?.ruleset) throw new Error(`no rules of universe ${m.universe}`);
          this.reply(m.id, universe.ruleset());
          return;
        }
        // Continue can restore directly into an empty host, without building a throwaway planet.
        case "load": {
          await this.writing;
          if (!this.options.storage) throw new Error("this host has no storage");
          const universe = m.universe ? this.universes[m.universe] : this.universe;
          if (!universe) throw new Error("no universe is running");
          const got = await new SaveSlots(this.options.storage, m.name).read((doc) =>
            this.load(universe, doc),
          );
          if (!got) throw new Error(`no readable save named ${m.name}`);
          this.reply(m.id, { t: got.value.now, fellBack: got.fellBack });
          return;
        }
        case "import": {
          // A save of any universe this host knows: built by that universe's rules.
          const doc = await decodeSave(m.bytes),
            named = (doc.meta as { universe?: unknown } | undefined)?.universe,
            universe =
              (typeof named === "string" ? this.universes[named] : undefined) ?? this.universe;
          if (!universe) throw new Error("that file does not say which universe it is of");
          this.reply(m.id, {
            t: this.load(universe, doc).now,
            universe: universe.name,
            seed: doc.seed,
          });
          return;
        }
      }
      const world = this.world;
      if (!world) throw new Error("no universe is running");
      switch (m.kind) {
        case "command": {
          this.dropSteps();
          // (What the universe tells it beside: the hand laid on a town, who of it was of each thing going on there.)
          const args = this.universe?.told?.(world, m.type, m.args) ?? m.args;
          const c = world.submit(m.type, args);
          // Carry the world to the command's own moment, so it has taken hold when the
          // reply arrives, even while time is paused.
          world.runTo(c.t);
          this.simTarget = Math.max(this.simTarget, world.now);
          this.reply(m.id, { id: c.id, t: c.t });
          return;
        }
        case "query": {
          const value = this.answer(m.query);
          // (An asking answered once its code is fetched: a mode's own, host/saga.ts.)
          if (value instanceof Promise)
            value.then(
              (v) => this.reply(m.id, v),
              (e) => this.fail(m.id, e),
            );
          else this.reply(m.id, value);
          return;
        }
        case "subscribe":
          this.subscriptions.set(m.id, {
            query: m.query,
            everyMs: Math.max(50, m.everyMs),
            last: -Infinity,
            lastValue: "",
          });
          return;
        case "advance": {
          this.dropSteps();
          if (m.to > world.now) world.runTo(m.to);
          this.simTarget = world.now;
          // A jump is not the clock's pace: measure the pace afresh from here.
          this.achievedWindow = [];
          this.reply(m.id, { t: world.now });
          return;
        }
        case "jump": {
          this.dropSteps();
          if (this.jumping) throw new Error("the world is on its way already");
          if (m.to <= world.now) {
            this.reply(m.id, { t: world.now, stopped: false });
            return;
          }
          this.jumping = {
            id: m.id,
            to: m.to,
            steps: world.advance(m.to),
            ms: 0,
            told: -Infinity,
          };
          return;
        }
        case "jumpStop":
          if (this.jumping) this.endJump(true);
          return;
        case "save": {
          const storage = this.options.storage;
          if (!storage) throw new Error("this host has no storage");
          this.dropSteps();
          const stream = this.options.phone ? new SlotStream() : undefined;
          this.saveInSlices(m.id, async (doc) => {
            const bytes = await new SaveSlots(storage, m.name).write(doc, stream);
            this.reply(m.id, { bytes });
          }, stream);
          return;
        }

        case "export": {
          this.dropSteps();
          this.saveInSlices(m.id, async (doc) => {
            const bytes = await encodeSave(doc);
            this.reply(m.id, bytes, [bytes.buffer as ArrayBuffer]);
          });
          return;
        }
      }
    } catch (error) {
      if ("id" in m) this.fail(m.id, error);
      else
        this.port.post({
          kind: "notice",
          text: error instanceof Error ? error.message : String(error),
          ref: null,
        });
    }
  }

  private document(): SaveDocument {
    return saveWorld(this.world!, this.ruleset(), { universe: this.universe!.name }, this.lineage);
  }

  /** A save begun, made a slice a pump (see saving), and `done` given it once made. */
  private saveInSlices(id: number, done: (doc: SaveDocument) => Promise<void>, stream?: SlotStream): void {
    if (!this.world) throw new Error("no world to save");
    const steps = saveSteps(
      this.world,
      this.ruleset(),
      { universe: this.universe!.name },
      this.lineage,
      this.options.phone,
      stream?.take,
      stream?.takePacked,
    );
    this.saving = { id, steps, done, stream, held: false };
  }

  /** As much of the save under way as a slice holds; written, and its asker answered, once it is made. */
  private async stepSave(start: number): Promise<void> {
    const s = this.saving!,
      clock = this.options.clock,
      deadline = this.away
        ? Infinity
        : start + (s.held ? SAVE_AFTER_MS : Math.max(SAVE_SLICE_MS, this.options.budgetMs));
    try {
      for (;;) {
        const r = s.steps.next();
        if (s.stream?.ready) await s.stream.drain();
        if (r.value === "held") {
          s.held = true;
          // (The world goes on at once: the rest of the save is made in the time a pump has to spare from it.)
          if (s.stream) continue;
          if (!this.away) return;
        }
        if (r.done) {
          // (The document is the world as it was, copied whole: written while the world goes on, each after the one asked
          // before it. Written in the pump, a save of first light at 1,300 stopped everything for 1.7 s more.)
          this.saving = null;
          const doc = r.value;
          this.compressing = true;
          this.writing = this.writing
            .then(() => s.done(doc))
            .catch(async (error: unknown) => {
              await s.stream?.drop();
              this.fail(s.id, error);
            })
            .finally(() => { this.compressing = false; });
          // (A page away is kept whole before the pump ends: a phone may stop it at any moment.)
          if (this.away || s.stream) await this.writing;
          return;
        }
        if (clock() >= deadline) return;
      }
    } catch (error) {
      this.saving = null;
      await s.stream?.drop();
      this.fail(s.id, error);
    }
  }

  private load(universe: Universe, doc: SaveDocument): World {
    // Use the fresh world that supplied the rules for the first load attempt.
    // Migration retries need their own seed and a clean set of stores.
    const first = universe.build(seedFromText(doc.seed));
    let fresh = true;
    const loaded = loadKept(doc, (seed) => {
      if (!fresh) return universe.build(seed);
      fresh = false;
      return first;
    }, rulesetId(first, universe.version));
    this.setWorld(universe, loaded.world, loaded.lineage);
    return loaded.world;
  }

  private answer(query: Query): unknown {
    // (What answers were slow, for a gate or a look at how the host keeps up: "host.slow".)
    if (query.type === "host.slow") return this.slow;
    const handler = this.universe!.queries[query.type] ?? BUILTIN_QUERIES[query.type];
    if (!handler) throw new Error(`no query ${query.type}`);
    const clock = this.options.clock,
      start = clock(),
      answer = handler(this.world!, query.args);
    this.noteSlow(query.type, clock() - start);
    return answer;
  }

  /** An answer or a frame that kept the host SLOW_MS or more, kept among the last SLOW_KEPT: what, how long, at what world time. */
  private noteSlow(what: string, ms: number): void {
    if (ms < SLOW_MS) return;
    this.slow.push({ what, ms: Math.round(ms), t: this.world?.now ?? 0 });
    if (this.slow.length > SLOW_KEPT) this.slow.shift();
  }

  private sendFrame(now: number): void {
    if (this.away) return;
    const world = this.world!,
      interest = this.interest!,
      build = this.universe!.frames[interest.view];
    if (!build) return;
    if (this.lastFrameKey) {
      const revision = this.universe!.frameKey?.(world, interest);
      if (revision && this.lastFrameKey === `${interest.view}|${revision}`) {
        this.lastFrame = now;
        return;
      }
    }
    const began = this.options.clock(),
      payload = build(world, interest);
    this.noteSlow(`frame ${interest.view}`, this.options.clock() - began);
    this.lastFrame = now;
    const key = payload.key ? `${interest.view}|${payload.key}` : null;
    if (key && key === this.lastFrameKey) return;
    this.lastFrameKey = key;
    const frame: FrameMessage = {
      kind: "frame",
      view: interest.view,
      seq: ++this.frameSeq,
      t: world.now,
      meta: payload.meta,
      arrays: payload.arrays,
    };
    this.port.post(frame, frameTransfer(frame));
    this.lastFrame = now;
  }

  private sendUpdates(now: number): void {
    if (this.away) return;
    for (const [id, sub] of this.subscriptions) {
      // Heavy summaries can each walk thousands of settlements. Refresh less often
      // while racing through decades, without slowing commands or clock updates.
      const summary = sub.query.type === "people.map" || sub.query.type === "world.stats";
      const period = this.fastPlayback && summary ? Math.max(2500, sub.everyMs) : sub.everyMs;
      if (now - sub.last < period) continue;
      sub.last = now;
      let value: unknown;
      try {
        value = this.answer(sub.query);
      } catch (error) {
        value = { error: error instanceof Error ? error.message : String(error) };
      }
      const text = JSON.stringify(value);
      if (text === sub.lastValue) continue;
      sub.lastValue = text;
      this.port.post({ kind: "update", id, t: this.world!.now, value });
    }
  }

  private sendStatus(now: number): void {
    const world = this.world;
    this.achievedWindow = this.achievedWindow.filter((s) => now - s.at <= 1000);
    const first = this.achievedWindow[0],
      achieved =
        first && world && now > first.at ? ((world.now - first.t) * 1000) / (now - first.at) : 0;
    this.port.post({
      kind: "status",
      universe: this.universe?.name ?? null,
      seed: world?.seed.text ?? null,
      t: world?.now ?? 0,
      speed: this.speed,
      achieved,
      stepMs: this.stepMs,
    });
    this.lastStatus = now;
  }

  /**
   * One turn of the host's loop: finish the moment in progress, handle waiting
   * messages, advance the world within the budget, and send what is due.
   */
  async pump(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const clock = this.options.clock,
        start = clock(),
        dt = Math.max(0, start - this.lastPump) / 1000;
      this.lastPump = start;
      this.finishMoment();
      // (The observatory's regular polls for news are not the viewer asking.)
      if (this.inbox.some((m) => !(m.kind === "query" && POLLS.has(m.query.type))))
        this.lastAsked = start;
      // (While a save reads the world, what would change it waits behind it, and all that came after, in order; once it
      // has, only what saves or reads saves, or puts another world in its place, waits for it to be made.)
      while (this.inbox.length) {
        // Let the previous snapshot go before copying another one or decoding a replacement.
        if (this.compressing && ONE_SAVE_AT_A_TIME.has(this.inbox[0]!.kind)) await this.writing;
        if (
          this.saving &&
          !WHILE_SAVING.has(this.inbox[0]!.kind) &&
          !(this.saving.held && !ONE_SAVE_AT_A_TIME.has(this.inbox[0]!.kind))
        )
          break;
        await this.handle(this.inbox.shift()!);
      }
      const world = this.world;
      if (!world) return;
      if (this.saving?.held) await this.stepSave(start);
      if (this.saving && !this.saving.held) {
        await this.stepSave(start);
        this.stepMs = clock() - start;
        const now = clock();
        if (now - this.lastFrame >= this.options.frameEveryMs) this.sendFrame(now);
        if (!this.options.phone) this.sendUpdates(now);
        if (now - this.lastStatus >= this.options.statusEveryMs) this.sendStatus(now);
        return;
      }
      if (this.jumping) {
        this.stepJump(start);
        this.stepMs = clock() - start;
        return;
      }
      // A view just asked for (a new scale, a new place) is drawn before the world steps on:
      // its first frame waits for nothing.
      if (this.lastFrame === -Infinity && this.interest) this.sendFrame(clock());
      if (this.speed > 0) {
        // Where the world should be by now; a backlog of more than a second is dropped
        // (the device cannot keep up, so the world runs as fast as it can).
        this.simTarget = Math.min(
          Math.max(this.simTarget, world.now) + this.speed * dt,
          world.now + this.speed,
        );
        const target = Math.floor(this.simTarget);
        if (target > world.now) {
          if (!this.steps || this.stepsTarget !== target) {
            this.dropSteps();
            this.steps = world.advance(target);
            this.stepsTarget = target;
          }
          const deadline = start + (this.fastPlayback ? 9 : this.options.budgetMs);
          while (clock() < deadline) {
            if (this.steps.next().done) {
              this.steps = null;
              this.stepsTarget = -1;
              break;
            }
          }
        }
      }
      // Time to spare: do early what the world will need, so it need not pause for it —
      // but not while the viewer is asking for things (an answer must not wait behind it).
      if (
        !this.away &&
        !this.options.phone && // Avoid populating unused province and off-world caches on phones.
        !this.saving &&
        !this.compressing &&
        this.universe?.idle &&
        start - this.lastAsked > ASKING_MS &&
        clock() < start + this.options.budgetMs / 2
      )
        this.universe.idle(world, this.speed === 0);
      this.finishMoment();
      this.stepMs = clock() - start;
      const now = clock();
      this.achievedWindow.push({ at: now, t: world.now });
      const frameInterval = this.fastPlayback && this.interest?.view === "globe"
        ? Math.max(220, this.options.frameEveryMs) : this.options.frameEveryMs;
      if (now - this.lastFrame >= frameInterval) this.sendFrame(now);
      this.sendUpdates(now);
      if (now - this.lastStatus >= this.options.statusEveryMs) this.sendStatus(now);
    } finally {
      this.busy = false;
    }
  }
}
