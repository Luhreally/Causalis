import { test } from "node:test";
import assert from "node:assert/strict";
import { DAY, YEAR, seedFromText } from "../../src/kernel/index.ts";
import { makeToyWorld } from "../../src/sim/index.ts";
import type { FrameMessage } from "../../src/bridge/index.ts";
import { HostClient, inlinePair } from "../../src/bridge/index.ts";
import { MemoryByteStore, SimHost, UNIVERSES, type WhyNode } from "../../src/host/index.ts";
import { rig } from "./harness.ts";

test("cheap map revisions match rendered arrays and invalidate on terrain changes", () => {
  const earth = UNIVERSES.earth!;
  const world = earth.build(seedFromText("first light ~size small"));
  const revisions = () => ["globe", "region"].map((view) => {
    const interest = { view, focus: view === "globe" ? null : "cell:0:0" };
    const key = earth.frameKey!(world, interest);
    assert.ok(key);
    assert.equal(earth.frames[view]!(world, interest).key, key);
    return key;
  });
  const before = revisions();
  world.runTo(world.submit("act.brush", { kind: "raise", cells: [0], radius: 0, strength: 1 }).t);
  revisions().forEach((key, i) => assert.notEqual(key, before[i]));
});

test("a universe started through the host is the same world as one built directly", async () => {
  const r = rig();
  await r.settle(r.client.start("sandbox", "alpha"));
  await r.settle(r.client.advance(6 * YEAR));
  const direct = makeToyWorld("alpha");
  direct.runTo(6 * YEAR);
  assert.deepEqual(await r.settle(r.client.query({ type: "hashes" })), direct.domainHashes());
});

test("looking never changes history: queries, subscriptions, interest and frames are pure", async () => {
  const quiet = rig(),
    busy = rig();
  await quiet.settle(quiet.client.start("sandbox", "purity"));
  await busy.settle(busy.client.start("sandbox", "purity"));
  const updates: unknown[] = [];
  busy.client.subscribe({ type: "summary" }, 50, (v) => updates.push(v));
  busy.client.subscribe({ type: "cell", args: { cell: 3 } }, 50, () => {});
  let t = 0;
  for (let step = 0; step < 40; step++) {
    t += (1 + ((step * 7919) % 23)) * DAY * 9;
    await quiet.settle(quiet.client.advance(t));
    busy.client.setInterest({ view: "ring", focus: step % 3 ? null : `tcell:0:${step % 16}` });
    await busy.settle(busy.client.advance(t));
    await busy.tick(120);
    const events = await busy.settle(
      busy.client.query<{ id: string }[]>({ type: "events.recent", args: { n: 5 } }),
    );
    if (events.length)
      await busy.settle(busy.client.query({ type: "why", args: { ref: events[0]!.id, depth: 4 } }));
    await busy.settle(busy.client.query({ type: "cell", args: { cell: step % 16 } }));
    if (step % 10 === 0) await busy.settle(busy.client.exportSave());
  }
  assert.ok(updates.length > 3, "subscriptions delivered");
  assert.deepEqual(
    await busy.settle(busy.client.query({ type: "checkpoints" })),
    await quiet.settle(quiet.client.query({ type: "checkpoints" })),
  );
});

test("commands go through the host, are stamped, logged and explained", async () => {
  const r = rig();
  await r.settle(r.client.start("sandbox", "acts"));
  await r.settle(r.client.advance(YEAR));
  const receipt = await r.settle(r.client.command("toy.bless", { cell: 2, people: 50 }));
  assert.equal(receipt.t, YEAR + 1);
  await assert.rejects(r.settle(r.client.command("toy.bless", { cell: 99 })), /cell/);
  await r.settle(r.client.advance(YEAR + 2));
  const events = await r.settle(
    r.client.query<{ id: string; type: string }[]>({ type: "events.recent", args: { n: 50 } }),
  );
  const blessing = events.find((e) => e.type === "toy.blessing")!;
  const tree = await r.settle(
    r.client.query<WhyNode>({ type: "why", args: { ref: blessing.id, depth: 1 } }),
  );
  assert.equal(tree.causes[0]!.ref, receipt.id);
  assert.equal(tree.causes[0]!.node!.basis, "command");
});

test("a cold host restores a checkpoint without starting another world", async () => {
  const store = new MemoryByteStore();
  const first = rig(store);
  await first.settle(first.client.start("sandbox", "resume"));
  await first.settle(first.client.advance(3 * YEAR));
  await first.settle(first.client.save("auto"));
  const cold = rig(store);
  const loaded = await cold.settle(cold.client.load("auto", "sandbox"));
  assert.equal(loaded.t, 3 * YEAR);
  assert.deepEqual(
    await cold.settle(cold.client.query({ type: "hashes" })),
    await first.settle(first.client.query({ type: "hashes" })),
  );
});

test("saves round-trip through slots and through exported bytes", async () => {
  const r = rig();
  await r.settle(r.client.start("sandbox", "keep"));
  await r.settle(r.client.advance(3 * YEAR));
  await r.settle(r.client.save("main"));
  const saved = await r.settle(r.client.query({ type: "hashes" }));
  const bytes = await r.settle(r.client.exportSave());
  await r.settle(r.client.advance(7 * YEAR));
  const later = await r.settle(r.client.query({ type: "hashes" }));
  assert.notDeepEqual(later, saved);
  const loaded = await r.settle(r.client.load("main"));
  assert.equal(loaded.t, 3 * YEAR);
  assert.deepEqual(await r.settle(r.client.query({ type: "hashes" })), saved);
  await r.settle(r.client.advance(7 * YEAR));
  assert.deepEqual(
    await r.settle(r.client.query({ type: "hashes" })),
    later,
    "a loaded save continues identically",
  );
  const other = rig();
  await other.settle(other.client.start("sandbox", "something else"));
  await other.settle(other.client.importSave(bytes));
  assert.deepEqual(await other.settle(other.client.query({ type: "hashes" })), saved);
});

// 2026-11-15: a save of a world at 1,500 takes more than a second; it is made a slice a pump, the world held still.
test("a save is made a slice a pump: what reads is answered meanwhile, what changes the world waits", async () => {
  const [page, hostEnd] = inlinePair(),
    clock = { now: 0 },
    // (Each reading of the clock a few milliseconds on: a slice of a save ends after a few steps.)
    host = new SimHost(hostEnd, UNIVERSES, {
      clock: () => (clock.now += 25),
      storage: new MemoryByteStore(),
      budgetMs: 8,
    }),
    client = new HostClient(page),
    turn = () => new Promise<void>((r) => setImmediate(r)),
    pumps = async (n: number) => {
      for (let i = 0; i < n; i++) {
        await turn();
        await host.pump();
        await turn();
      }
    },
    settle = async <T>(p: Promise<T>): Promise<T> => {
      let done = false,
        value: T | undefined;
      void p.then((v) => {
        done = true;
        value = v;
      });
      for (let i = 0; i < 2000 && !done; i++) await pumps(1);
      assert.ok(done, "the host answered");
      return value as T;
    };
  await settle(client.start("sandbox", "slices"));
  await settle(client.advance(3 * YEAR));
  const at = await settle(client.query({ type: "hashes" }));
  let saved = false,
    moved = false;
  void client.save("main").then(() => (saved = true));
  await pumps(1);
  assert.ok(!saved, "not made in one pump");
  // A query is answered while it is made; an advance waits for it (and so does all that is asked after it).
  assert.deepEqual(await settle(client.query({ type: "hashes" })), at, "the world held still");
  assert.ok(!saved, "the query answered while the save was made");
  void client.advance(5 * YEAR).then(() => (moved = true));
  await pumps(1);
  assert.ok(!moved, "the advance waits");
  for (let i = 0; i < 2000 && !saved; i++) await pumps(1);
  assert.ok(saved, "the save was made");
  for (let i = 0; i < 2000 && !moved; i++) await pumps(1);
  assert.ok(moved, "the advance came after it");
  const loaded = await settle(client.load("main"));
  assert.equal(loaded.t, 3 * YEAR, "what was saved is the world as it stood when asked");
  assert.deepEqual(await settle(client.query({ type: "hashes" })), at);
  // The page gone into the background (a phone may stop it at any moment): the save under way is finished whole
  // in the pump that meets the word, and one asked while away is made in one.
  saved = false;
  void client.save("main").then(() => (saved = true));
  await pumps(1);
  assert.ok(!saved, "begun a slice a pump");
  client.setBackground(true);
  await pumps(2);
  assert.ok(saved, "finished at once once the page is away");
  saved = false;
  void client.save("main").then(() => (saved = true));
  await pumps(2);
  assert.ok(saved, "made in one pump while away");
  client.setBackground(false);
  saved = false;
  void client.save("main").then(() => (saved = true));
  await pumps(1);
  assert.ok(!saved, "back in view: a slice a pump again");
  for (let i = 0; i < 2000 && !saved; i++) await pumps(1);
  assert.ok(saved);
});

test("the title screen's host: the worlds kept listed, and a kept file opened, before any world runs", async () => {
  const storage = new MemoryByteStore(),
    kept = rig(storage);
  await kept.settle(kept.client.start("sandbox", "kept"));
  await kept.settle(kept.client.advance(2 * YEAR));
  await kept.settle(kept.client.save("sandbox:kept"));
  const bytes = await kept.settle(kept.client.exportSave()),
    hashes = await kept.settle(kept.client.query({ type: "hashes" }));
  // A host with the same storage and no world: what is kept is listed.
  const title = rig(storage);
  const saves = await title.settle(title.client.saves());
  assert.deepEqual(
    saves.map((s) => [s.name, s.universe, s.seed, s.t]),
    [["sandbox:kept", "sandbox", "kept", 2 * YEAR]],
  );
  // And a kept file, opened with no world running, is its own universe's world.
  const got = await title.settle(title.client.importSave(bytes));
  assert.deepEqual([got.universe, got.seed, got.t], ["sandbox", "kept", 2 * YEAR]);
  assert.deepEqual(await title.settle(title.client.query({ type: "hashes" })), hashes);
});

test("a kept world put away for good: gone from the list, its slots gone, the others kept", async () => {
  const storage = new MemoryByteStore(),
    r = rig(storage);
  await r.settle(r.client.start("sandbox", "kept"));
  await r.settle(r.client.save("sandbox:kept"));
  await r.settle(r.client.save("sandbox:kept:auto"));
  const title = rig(storage);
  assert.deepEqual(await title.settle(title.client.deleteSave("sandbox:kept:auto")), {
    removed: true,
  });
  assert.deepEqual(
    (await title.settle(title.client.saves())).map((s) => s.name),
    ["sandbox:kept"],
  );
  assert.ok(!(await storage.keys()).some((k) => k.startsWith("save/sandbox:kept:auto/")));
  // (One not kept: nothing to put away.)
  assert.deepEqual(await title.settle(title.client.deleteSave("sandbox:never")), {
    removed: false,
  });
  await assert.rejects(title.settle(title.client.load("sandbox:kept:auto")));
});

test("whether life arises on a seed's world is asked of the host with no world running", async () => {
  const title = rig();
  const lifeless = await title.settle(title.client.lifeOf("alien", "alien 0")),
    living = await title.settle(title.client.lifeOf("alien", "alien 55")),
    earth = await title.settle(title.client.lifeOf("earth", "first light"));
  assert.deepEqual([lifeless.living, lifeless.peopled], [false, false]);
  assert.match(lifeless.words, /froze over/);
  assert.deepEqual([living.living, living.peopled, living.words], [true, true, ""]);
  assert.deepEqual([earth.living, earth.peopled], [true, true]);
  // (A universe with no life of its own to ask: as living.)
  assert.equal((await title.settle(title.client.lifeOf("sandbox", "x"))).peopled, true);
});

test("fast phone playback yields when caught up, paused or hidden", async () => {
  const [page, worker] = inlinePair();
  const client = new HostClient(page);
  let now = 0;
  const host = new SimHost(worker, UNIVERSES, { phone: true, clock: () => now });
  const tick = async () => {
    await new Promise<void>((resolve) => setImmediate(resolve));
    await host.pump();
  };
  const started = client.start("sandbox", "pace");
  await tick();
  await started;
  client.setSpeed(100 * YEAR);
  now = 10;
  await tick();
  assert.ok(host.fastPlayback);
  assert.equal(host.behind, false);
  client.setBackground(true);
  await tick();
  assert.equal(host.fastPlayback, false);
  client.setBackground(false);
  client.setSpeed(0);
  await tick();
  assert.equal(host.fastPlayback, false);
  assert.equal(host.idle, true);
});

test("frames carry the view's arrays, and speed follows the clock", async () => {
  const r = rig(),
    frames: FrameMessage[] = [];
  r.client.onFrame((f) => frames.push(f));
  await r.settle(r.client.start("sandbox", "frames"));
  r.client.setSpeed(DAY); // one day per second
  for (let i = 0; i < 20; i++) await r.tick(250);
  const t = (await r.settle(r.client.query<{ t: number }>({ type: "now" }))).t;
  assert.ok(t >= 4 * DAY && t <= 6 * DAY, `five seconds at a day a second reached ${t / DAY} days`);
  const last = frames.at(-1)!;
  assert.equal(last.view, "ring");
  assert.equal(last.arrays.people!.length, 48);
  assert.equal(last.arrays.prices!.length, 16);
  assert.ok(frames.length >= 5);
  assert.ok(r.client.status && r.client.status.speed === DAY);
  r.client.setSpeed(0);
  await r.tick(1000);
  const paused = (await r.settle(r.client.query<{ t: number }>({ type: "now" }))).t;
  await r.tick(5000);
  assert.equal((await r.settle(r.client.query<{ t: number }>({ type: "now" }))).t, paused);
});
