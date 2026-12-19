import { createServer } from "vite";
import { webkit, chromium } from "playwright";
import assert from "node:assert/strict";
const server = await createServer({ server: { hmr: false, port: 5457, watch: null } });
await server.listen();
try {
  for (const engine of [webkit, chromium]) {
    const b = await engine.launch();
    try {
      const p = await b.newPage({
        viewport: { width: 430, height: 932 },
        hasTouch: true,
        isMobile: true,
      });
      p.setDefaultTimeout(10000);
      await p.goto(server.resolvedUrls.local[0] + "?seed=gift&hold=1");
      await p.waitForFunction(() => globalThis.causalis?.drawn?.() > 0, null, { timeout: 60000 });
      await p.evaluate(async () => {
        const { PossessHud } = await import("/src/ui/possess-hud.ts");
        const h = new PossessHud(document.querySelector("#hud"));
        h.onSmite = (kind, x, y) => (globalThis.strike = [kind, x, y]);
        h.show();
        globalThis.testHud = h;
      });
      for (const [width, height] of [
        [430, 932],
        [932, 430],
      ]) {
        await p.setViewportSize({ width, height });
        const tap = (sel) => p.locator(".possess-hud:visible " + sel).tap();
        await tap(".possess-gifts");
        const smite = p.locator('.possess-hud:visible [data-gift="smite"]');
        if ((await smite.getAttribute("aria-pressed")) === "false") await smite.tap();
        assert.equal(await smite.getAttribute("aria-pressed"), "true");
        await tap(".gifts-stroke[data-stroke='rain']");
        await p.touchscreen.tap(180, 300);
        const hit = await p.evaluate(() => globalThis.strike);
        console.log(engine.name(), width, hit);
        assert.equal(hit?.[0], 3);
        await p.evaluate(() => (globalThis.strike = null));
      }
    } finally {
      await b.close();
    }
  }
} finally {
  await server.close();
}
