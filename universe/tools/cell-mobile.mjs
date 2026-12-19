import { preview } from "vite";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";

const live = process.argv.includes("--public-preview");
const server = live ? null : await preview({ preview: { port: 5491, strictPort: false } });
const base = server?.resolvedUrls.local[0] ?? "https://luhreally.github.io/Causalis/preview/";
try {
  for (const engine of [webkit, chromium]) {
    const browser = await engine.launch();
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
      await menu("god-powers");
      await tap('.palette-act[data-act="rain"]');
      for (const [x, y] of [
        [249, 580],
        [300, 610],
        [130, 630],
        [230, 680],
        [217, 527],
        [250, 570],
      ]) {
        await p.touchscreen.tap(x, y);
        await p.waitForTimeout(650);
        if (await p.locator(".palette-see").count()) break;
      }
      assert.match(await p.locator(".palette-words").textContent(), /Done/);
      await tap(".palette-toggle");
      console.log(engine.name(), "rain cast, power closed");
      await menu("begin-cell");
      await tap(".line-welcome .line-card-go");
      await p.waitForTimeout(500);
      await tap(".line-tempo");
      const held = await state();
      assert.equal(held.speed, 0);
      await p.waitForTimeout(700);
      assert.equal((await state()).energy, held.energy);
      await tap(".line-tempo");
      for (const speed of [2, 0.5, 1]) {
        await tap(".line-tempo:last-child");
        assert.equal((await state()).speed, speed);
      }
      const prior = await state();
      await p.mouse.move(340, 540);
      await p.mouse.down();
      await p.mouse.move(160, 430, { steps: 6 });
      await p.waitForTimeout(650);
      await p.mouse.up();
      const moved = await state();
      assert.ok(moved.steered > prior.steered && moved.x !== prior.x);
      await p.evaluate(() => globalThis.causalis.lineMode.feed());
      await tap(".line-act-0:not(.cannot)");
      await tap(".line-pick .line-help");
      await tap(".line-page-close");
      await tap(".line-daughter");
      await p.waitForFunction(() => globalThis.causalis.lineMode.state().gen === 1);
      await tap(".line-name");
      const before = await state();
      console.log(engine.name(), "steering, division, help and daughter selection passed");
      assert.equal(
        await p.evaluate(
          async () => (await globalThis.causalis.client.query({ type: "saga.list" })).length,
        ),
        1,
      );
      await p.evaluate(() => {
        Object.defineProperty(document, "hidden", { configurable: true, value: true });
        document.dispatchEvent(new Event("visibilitychange"));
      });
      await p.waitForTimeout(4500);
      await p.reload();
      await p.waitForFunction(() => globalThis.causalis?.drawn?.() > 0);
      await menu("begin-cell");
      await p.getByText("Go on with it", { exact: true }).waitFor();
      const after = await state();
      for (const k of ["saga", "gen", "x", "y", "energy", "ate", "goal", "traits"])
        assert.deepEqual(after[k], before[k], k);
      await p.getByText("Go on with it", { exact: true }).tap();
      await p.waitForFunction(() => !globalThis.causalis.lineMode.state().layer);
      assert.deepEqual(errors, []);
      console.log(engine.name(), "checkpoint and resume passed");
    } finally {
      await browser.close();
    }
  }
} finally {
  await server?.close();
}
