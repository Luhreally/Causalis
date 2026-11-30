// An alliance's host is its realms' hosts, whole men, summed as its Members table shows them (gate 114: the rows of the
// alliance of Taedrypaenis came to 94,632, its page said 94,630, each realm's host read as the reckoning's fraction).
import { test } from "node:test";
import assert from "node:assert/strict";
import { EARTH } from "../../src/host/planet.ts";
import { alliancesOf } from "../../src/host/inspect/ties.ts";
import { blocPage } from "../../src/host/inspect/alliance.ts";
import { universeWorld } from "./worlds.ts";

const world = universeWorld(EARTH, "first light", 125);

test("an alliance's hosts on its page are its Members rows summed, whole men", () => {
  const all = [...alliancesOf(world)];
  assert.ok(all.length > 0, "no alliance at 125");
  for (const a of all) {
    const m = blocPage(world, `bloc:${a.head}`, "members"),
      table = m.tabs.find((t) => t.id === "members")?.blocks.find((b) => b.type === "table") as
        { rows: { keys: (string | number)[] }[] } | undefined,
      stat = m.stats.find((s) => s.label === "Hosts");
    assert.ok(table && stat, `${m.title}: no Members table or no Hosts`);
    const rows = table.rows.map((r) => r.keys[3] as number),
      sum = rows.reduce((n, h) => n + h, 0),
      shown = Number(String(stat.value).replace(/[^\d]/g, ""));
    assert.ok(rows.every(Number.isInteger), `${m.title}: a host not whole men`);
    assert.equal(shown, sum, `${m.title}: rows ${sum}, page ${shown}`);
  }
});
