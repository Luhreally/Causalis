// Live a Line's realm's year (C1): what a year came to, told as changes from the tally before it, and whether it went well.
import { test } from "node:test";
import assert from "node:assert/strict";
import { quote, settle, type Caravan } from "../../src/app/line-caravan.ts";
import { councilOf, yearWent, yearWords, type CouncilTally } from "../../src/app/line-realm.ts";

const was: CouncilTally = {
  people: 12000,
  lands: 4,
  rank: 3,
  of: 6,
  host: 900,
  standing: 0.5,
  unrest: 0.2,
};

test("a realm's year told by what moved: people, lands, place, host, standing; nothing moved, nothing said", () => {
  assert.deepEqual(yearWords(was, was), []);
  assert.equal(yearWent(was, was), "held");
  const grew = { ...was, people: 12400, lands: 5, rank: 2, standing: 0.53 };
  assert.deepEqual(yearWords(was, grew), [
    "+400 people (12,400)",
    "+1 land (5)",
    "up to 2 of the 6 realms it meets",
    "its ruler's standing +3 in a hundred",
  ]);
  assert.equal(yearWent(was, grew), "grew");
  // (A land lost is a year that went ill, however many were born.)
  const lost = { ...was, people: 12600, lands: 3, host: 700 };
  assert.equal(yearWent(was, lost), "fell");
  assert.deepEqual(yearWords(was, lost).slice(1), ["−1 land (3)", "its host −200 (700)"]);
  assert.equal(yearWent(was, { ...was, people: 11900 }), "fell");
});

test("council exposes all war prizes and caravan payments are collected once", async () => {
  const responses: Record<string, unknown> = {
    "reign.now": {
      ...was,
      realmName: "A",
      tithe: 10,
      head: 10,
      neighbours: [{ short: "B", head: 22 }],
    },
    "reign.wars": {
      wars: [],
      lately: [],
      foes: [
        {
          name: "B",
          ref: "b",
          can: true,
          host: 100,
          aims: [
            { name: "Bay", cell: 2 },
            { name: "Hill", cell: 3 },
          ],
        },
      ],
    },
  };
  const c = await councilOf(
    { query: async (q: { type: string }) => responses[q.type] } as unknown as Parameters<
      typeof councilOf
    >[0],
    "a",
    "chief",
    null,
  );
  assert.deepEqual(
    c!.choices.map((ch) => ch.args.prize),
    [undefined, 2, 3],
  );
  const p: Caravan = { cash: 8, body: 2, load: 4, profit: 0 };
  const q = quote(c!, p, 0);
  p.cash -= q.cost;
  p.route = { ...q, year: q.years };
  assert.equal(settle(p, 1), false);
  assert.equal(p.cash, 0);
  assert.ok(settle(p, 3));
  assert.equal(p.cash, q.income);
  assert.equal(settle(p, 4), false);
  assert.equal(p.cash, q.income);
});
