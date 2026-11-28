import { test } from "node:test";
import assert from "node:assert/strict";
import { DROVE, droveGiven, drovePays, droveWorth, herdsMake } from "../../src/rules/index.ts";

// Seasonal herding (rules/droving.ts): flocks driven to a neighbour's pasture where the grass gained is worth the road.

const YEAR = 365;

test("herders who graze their own pasture hard gain by a neighbour's spare grass; those with pasture to spare do not", () => {
  const pressed = droveWorth(1000, 3000, { spare: 2000, grows: 0.5, km: 200 }, YEAR),
    easy = droveWorth(1000, 50, { spare: 2000, grows: 0.5, km: 200 }, YEAR);
  assert.ok(drovePays(pressed.gain), `pressed ${pressed.gain}`);
  assert.ok(!drovePays(easy.gain), `easy ${easy.gain}`);
});

test("a longer season gives more, a longer road less; too far and no one goes", () => {
  const near = droveWorth(1000, 3000, { spare: 2000, grows: 0.5, km: 100 }, YEAR),
    far = droveWorth(1000, 3000, { spare: 2000, grows: 0.5, km: 500 }, YEAR),
    short = droveWorth(1000, 3000, { spare: 2000, grows: 0.1, km: 100 }, YEAR);
  assert.ok(near.gain > far.gain);
  assert.ok(near.gain > short.gain);
  assert.equal(droveWorth(1000, 3000, { spare: 2000, grows: 0.5, km: 5000 }, YEAR).gain, 1);
  assert.ok(Math.abs(near.road - 200 / (DROVE.day * YEAR)) < 1e-12);
  // (A world with a longer year spends less of it on the same road.)
  assert.ok(droveWorth(1000, 3000, { spare: 2000, grows: 0.5, km: 500 }, 700).gain > far.gain);
});

test("no spare grass, or grass that never grows, is nothing to go for", () => {
  assert.equal(droveWorth(1000, 3000, { spare: 0, grows: 0.5, km: 100 }, YEAR).gain, 1);
  assert.equal(droveWorth(1000, 3000, { spare: 2000, grows: 0, km: 100 }, YEAR).gain, 1);
});

test("a lean land's drive never makes more meat than its herders can work of its grass and the away grass", () => {
  // Its meat is its whole pasture's times the gain (sim/population); the drive is weighed on its grass as the drought left it.
  const whole = 1000;
  let biggest = 0;
  for (const lean of [1, 0.5, 0.1, 0.01, 0.001])
    for (const work of [50, 500, 3000, 30000])
      for (const away of [
        { spare: 2000, grows: 0.5, km: 100 },
        { spare: 300, grows: 1, km: 20 },
        { spare: 5000, grows: 0.2, km: 400 },
      ]) {
        const weighed = droveWorth(whole * lean, work, away, YEAR).gain,
          gain = droveGiven(weighed, whole, work, away, YEAR),
          meat = herdsMake(whole, work) * gain,
          most = Math.max(herdsMake(whole, work), herdsMake(whole + away.spare * away.grows, work));
        assert.ok(
          meat <= most * (1 + 1e-12),
          `lean ${lean}, work ${work}: ${meat} of at most ${most}`,
        );
        assert.ok(meat <= work * (1 + 1e-12) && gain >= Math.min(1, weighed) && gain <= weighed);
        biggest = Math.max(biggest, (herdsMake(whole, work) * weighed) / most);
        // (Weighed on its lean grass a drive pays the sooner, and gives no less than weighed on its whole grass, as before.)
        const before = droveWorth(whole, work, away, YEAR).gain;
        if (drovePays(before)) assert.ok(drovePays(weighed) && Math.abs(gain - before) < 1e-12);
        if (drovePays(weighed)) assert.ok(gain >= 1);
      }
  // (The gain as weighed, taken on the whole pasture, would have made far more than the grass gives: what this bounds.)
  assert.ok(biggest > 10, `${biggest}`);
});
