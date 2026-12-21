import { preview } from "vite";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";

const live = process.argv.includes("--public-preview");
const server = live ? null : await preview({ preview: { port: 5491, strictPort: false } });
const base = server?.resolvedUrls.local[0] ?? "https://luhreally.github.io/Causalis/preview/";
try {
  for (const engine of [chromium, webkit]) {
    const headed = process.argv.includes("--headed");
    const browser = await engine.launch({headless: !headed});
    try {
      const p = await browser.newPage({
        viewport: { width: 430, height: 932 },
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 3,
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(60000);
      const state = () => p.evaluate(() => globalThis.causalis.lineMode.state());
      const tap = (sel) => p.locator(sel).first().tap();
      const menu = async (id) => {
        await tap(".menu-open");
        await tap('[data-menu="' + id + '"]');
      };
      await p.goto(base + "?universe=earth&seed=first%20light&hold=1&layout=new");
      await p.waitForFunction(() => globalThis.causalis?.drawn?.() > 0);
      await p.waitForURL(/load=/);
      await menu("begin-cell");
      await tap(".line-welcome-at");

      if (process.argv.includes("--ocean")) {
        await tap('[data-start="body"]');
        await p
          .getByText(/Live as it/)
          .last()
          .tap();
        await p.waitForTimeout(400);
        await p
          .getByText(/swimming/)
          .first()
          .waitFor();

        await p.screenshot({ path: "vis-shots/ocean-" + engine.name() + ".png", scale: "css" });
        const impress = p.locator(".line-field-mark").filter({ hasText: "Impress" }).first();
        await impress.waitFor({ timeout: 9000 });
        const rect = await impress.boundingBox();
        await p.touchscreen.tap(rect.x + rect.width / 2, rect.y + rect.height / 2);
        for (let i = 0; i < 3; i++) {
          const cue = p.getByText(new RegExp("Match (Nod|Step|Bow).*Trust " + i + "/3")).first();
          await cue.waitFor({ timeout: 9000 });
          const label = (await cue.textContent()).match(/Match (Nod|Step|Bow)/)[1];
          await p.locator(".line-act-" + ["Nod", "Step", "Bow"].indexOf(label)).tap();
        }
        await p
          .getByText(/joins your pack|pack of/)
          .first()
          .waitFor({ timeout: 9000 });
        assert.deepEqual(errors, []);
        console.log(engine.name(), "ocean gestures passed");
        continue;
      }
      if (process.argv.includes("--raid")) {
        await tap('[data-start="band"]');
        await p.getByText(/Lead them/).tap();
        if (process.argv.includes("--shots")) {
          await p.locator(".line-quick-raid").waitFor();
          await p.screenshot({path:"vis-shots/tribal-scale-"+engine.name()+".png",scale:"css"});
        }
        await tap(".line-camp-keys button:last-child");
        await p.getByText("Visit camp 1", { exact: true }).tap();
        await p
          .getByText(/Visiting ·/)
          .first()
          .waitFor();
        await tap(".line-act-3");
        await p.locator(".line-food").waitFor();
        await tap(".line-quick-raid");
        await p.locator(".raiding .line-raid-note").waitFor();
        await tap(".line-act-1");
        await p
          .getByText(/Bracing/)
          .first()
          .waitFor();
        await tap(".line-tempo");
        assert.equal(await p.locator(".line-hud .line-layer").isVisible(), false);
        assert.equal(await p.locator(".line-hud canvas").count(), 0);
        if (process.argv.includes("--shots"))
          await p.screenshot({
            path: "vis-shots/meadow-raid-" + engine.name() + ".png",
            scale: "css",
          });
        await tap(".line-tempo");
        await p.touchscreen.tap(180, 470);
        await p
          .getByText(/Moving/)
          .first()
          .waitFor();
        await tap(".line-act-2");
        await p.locator('.line-orders[data-saved="yes"]').waitFor({ state: "attached" });
        const getSave = () =>
          p.evaluate(
            async () => (await globalThis.causalis.client.query({ type: "saga.list" }))[0].data,
          );
        const prior = await getSave();
        assert.ok(prior.raid && !prior.raid.march);
        assert.ok(prior.settlements[prior.raid.id]);
        await p.reload();
        await p.waitForFunction(() => globalThis.causalis?.drawn?.() > 0);
        await menu("begin-cell");
        await p.getByText("Go on with it", { exact: true }).tap();
        await p.locator(".raiding .line-raid-note").waitFor();
        assert.deepEqual((await getSave()).settlements, prior.settlements);
        await tap(".line-act-3");
        await p.locator(".line-food").waitFor();
        await tap(".line-camp-keys button:last-child");
        await p
          .getByText(/your foes/)
          .first()
          .waitFor();
        assert.deepEqual(errors, []);
        console.log(engine.name(), "meadow raid, resume and retreat passed");
        continue;
      }
      if (process.argv.includes("--worker")) {
        await tap('[data-start="band"]');
        await p.getByText(/Lead them/).tap();
        await p.evaluate(() => globalThis.causalis.lineMode.bandMorning());
        const worker = p.locator(".line-orders button").first();
        await worker.tap();
        const orders = () => p.evaluate(() => globalThis.causalis.lineMode.band().orders);
        for (const [x, y] of [
          [215, 350],
          [70, 430],
          [350, 500],
          [215, 650],
          [120, 540],
        ]) {
          await p.touchscreen.tap(x, y);
          if (await orders()) break;
        }
        assert.equal(await orders(), 1);
        await p.locator('.line-orders[data-saved="yes"]').waitFor();
        console.log(engine.name(), "order checkpoint committed");
        await p.waitForFunction(async () =>
          (
            await globalThis.causalis.client.query({ type: "saga.list" })
          )[0]?.data.atBand?.band.band.people.some((p) => p.order),
        );
        await p.reload();
        await p.waitForFunction(() => globalThis.causalis?.drawn?.() > 0);
        await menu("begin-cell");
        await p.getByText("Go on with it", { exact: true }).tap();
        await p.waitForFunction(() => globalThis.causalis.lineMode.band()?.orders === 1);
        await p.waitForFunction(() => globalThis.causalis.lineMode.band().orders === 0);
        assert.deepEqual(errors, []);
        console.log(engine.name(), "worker order saved, restored and completed");
        continue;
      }
      if (process.argv.includes("--hunt")) {
        await tap('[data-start="band"]');
        await p.getByText(/Lead them/).tap();
        await p.evaluate(() => globalThis.causalis.lineMode.bandMorning());
        await tap(".line-food");
        const forage = p.getByText(/🧺 Forage/);
        await forage.tap();
        await p.locator('.line-food[data-trip-save="saved"]').waitFor();
        console.log(engine.name(), "expedition saved");
        await p.waitForFunction(
          async () =>
            (await globalThis.causalis.client.query({ type: "saga.list" }))[0]?.data.atBand?.band
              .led.tripHours > 0,
        );
        await p.reload();
        await p.waitForFunction(() => globalThis.causalis?.drawn?.() > 0);
        await menu("begin-cell");
        await p.getByText("Go on with it", { exact: true }).tap();
        await p.waitForFunction(() => globalThis.causalis.lineMode.band()?.tripHours > 0);
        console.log(engine.name(), "trip restored");
        await p.waitForFunction(() => globalThis.causalis.lineMode.band().trips === 1);
        await tap(".line-food");
        assert.ok(await forage.isDisabled());
        const button = p
          .locator(".line-card button")
          .filter({ hasText: /🏹 Hunt|🎯 Follow chase/ });
        console.log(engine.name(), await p.locator(".line-card").innerText());
        if (await button.isEnabled()) {
          const kills = await p.evaluate(() => globalThis.causalis.lineMode.band().kills);
          await button.tap();
          await p.waitForFunction((before) => {
            const b = globalThis.causalis.lineMode.band();
            return b.following >= 0 || b.kills > before;
          }, kills);
        } else await p.getByText("Back", { exact: true }).tap();
        assert.deepEqual(errors, []);
        continue;
      }
      if (process.argv.includes("--descendants")) {
        await tap('[data-start="now"]');
        await p
          .getByText(/Make it so · evolve/)
          .first()
          .tap();
        await p.getByText(/Lead your descendants/).tap();
        await p.waitForURL(/descendants=1/);
        await p.waitForFunction(
          () => globalThis.causalis?.lineMode?.state()?.standing === "band",
          null,
          { timeout: 90000 },
        );
        await p.waitForFunction(() => !location.search.includes("descendants"));
        const saved = await p.evaluate(
          async () => (await globalThis.causalis.client.query({ type: "saga.list" }))[0].data,
        );
        assert.ok(saved.body && saved.ancestry && saved.atBand);
        console.log(engine.name(), "descendants", saved.body.name, saved.bodies.length);
        assert.deepEqual(errors, []);
        continue;
      }
      await tap('[data-start="stars"]');
      await p.waitForFunction(
        () =>
          globalThis.causalis.lineMode.state().standing === "rising" &&
          document.querySelector(".line-year-pace"),
      );
      await tap(".line-year-pace button:first-child");
      await p.getByText("Resume", { exact: true }).first().waitFor();
      await p.waitForTimeout(1500);
      const year = () =>
        p.evaluate(async () => (await globalThis.causalis.client.query({ type: "now" })).t);
      const held = await year();
      await p.waitForTimeout(1100);
      assert.equal(await year(), held);
      await tap(".line-year-pace button:last-child");
      for (let i = 0; i < 90; i++) {
        await p.waitForTimeout(2000);
        const s = await state();
        console.log(
          s.standing,
          s.hand.length,
          await p
            .locator(".line-layer")
            .innerText()
            .then((t) => t.slice(0, 130)),
          errors,
        );
        if (s.standing === "stars") break;
      }
      assert.equal((await state()).standing, "stars");
      await tap(".line-payoff .line-card-go");
      await p.waitForFunction(() => globalThis.causalis.lineMode.state().page === "story:stars");
      const stars = await p.evaluate(() => globalThis.causalis.lineMode.storyStars());
      console.log(engine.name(), stars.realm, stars.wants, stars.path.done, stars.path.of);
      assert.ok(stars.realm);
      if (process.argv.includes("--flight")) {
        if (!(await p.locator("[data-chart]").evaluate((b) => b.open)))
          await tap("[data-chart] summary");
        await p
          .getByText(/Scout · .* ly/)
          .first()
          .waitFor();
        await p.getByText("Next star", { exact: true }).tap();
        await p
          .getByText(/Occupied system|No viable colony site|Colony site · world/)
          .first()
          .waitFor();
        await p
          .getByRole("button", { name: /Fly to / })
          .first()
          .tap();
        await p
          .getByText(/In orbit ·/)
          .first()
          .waitFor();
        await p.locator("[data-chart] canvas").tap();
        await p.locator("[data-chart]").getByText("Stop", { exact: true }).tap();
        console.log(
          engine.name(),
          await p
            .locator("[data-chart]")
            .innerText()
            .then((t) => t.slice(0, 115)),
        );
        await tap("[data-chart] summary");
      }
      if (process.argv.includes("--council")) {
        await p.getByText("Open the council ›", { exact: true }).tap();
        await tap('[data-district="court"]');
        assert.equal(
          await p.locator('[data-district="court"]').getAttribute("aria-pressed"),
          "true",
        );
        const select = p.locator(".line-council select").first();
        await select.waitFor();
        await select.selectOption({ index: 1 });
        const option = await select.locator("option:checked").innerText();
        const cost = await select.locator("..").locator(".line-council-what").innerText();
        assert.ok(cost.includes(option.replace(/^Locked · /, "")));
        const layout = await p.locator(".line-page").evaluate((el) => ({
          width: el.clientWidth,
          full: el.scrollWidth,
          over: [...el.querySelectorAll("*")]
            .filter((x) => x.getBoundingClientRect().right > el.getBoundingClientRect().right + 1)
            .map((x) => x.className)
            .slice(0, 8),
        }));
        assert.ok(layout.full <= layout.width + 1, JSON.stringify(layout));
        assert.deepEqual(errors, []);
        console.log(engine.name(), "council options passed", cost);
        continue;
      }
      await p.getByText("Advance toward launch", { exact: true }).tap();
      await p.getByText("Stop", { exact: true }).first().tap();
      await p.waitForFunction(
        () =>
          globalThis.causalis.lineMode.state().page === "story:year" ||
          document.querySelector(".line-payoff") !== null,
      );
      await p.waitForTimeout(3500);
      await p.reload();
      await p.waitForFunction(() => globalThis.causalis?.drawn?.() > 0);
      await menu("begin-cell");
      await p.getByText("Go on with it", { exact: true }).tap();
      await p.waitForFunction(() => globalThis.causalis.lineMode.state().page === "story:stars");
      assert.equal(
        await p.evaluate(() => globalThis.causalis.lineMode.storyStars().realm.ref),
        stars.realm.ref,
      );
      console.log(engine.name(), "restored", stars.realm.name);
      await p.evaluate(() => globalThis.causalis.lineMode.wake());
      await p.evaluate(() => globalThis.causalis.open("told:0..99"));
      const scrub = p.locator(".period-scrub").first();
      await scrub.waitFor();
      await scrub.fill("0");
      assert.match(await p.locator(".period-peak").first().innerText(), /Open 0 /);
      await tap(".period-trace summary");
      await tap(".period-walk");
      await p.locator(".period-node").nth(1).waitFor();
      await p.waitForFunction(() => !document.querySelector(".period-walk").disabled);
      console.log(
        engine.name(),
        await p
          .locator(".period-brief")
          .first()
          .innerText()
          .then((t) => t.slice(0, 400)),
      );
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  }
} finally {
  await server?.close();
}
