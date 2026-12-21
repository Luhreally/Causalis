import { preview } from "vite";
import { webkit } from "playwright";
import assert from "node:assert/strict";

const live = process.argv.includes("--public-preview");
const server = live ? null : await preview({ preview: { port: 5481, strictPort: false } });
const base = server?.resolvedUrls.local[0] ?? "https://luhreally.github.io/Causalis/preview/";
const browser = await webkit.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 430, height: 932 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("crash", () => errors.push("page crashed"));
  page.setDefaultTimeout(120000);
  await page.goto(base + "?universe=earth&seed=gale+376+~size+small&hold=1&tier=phone");
  await page.waitForURL(/load=/);
  const start = () => page.evaluate(() => globalThis.causalis.client.setSpeed(100 * 365 * 86400));
  const year = () => page.evaluate(() => globalThis.causalis.client.status.t / (365 * 86400));
  const saved = () =>
    page.evaluate(
      async () =>
        (await globalThis.causalis.client.saves()).find((s) => s.name.endsWith(":auto"))?.t /
        (365 * 86400),
    );
  await start();
  let at = 0,
    last = 0;
  for (let step = 0; step < 180; step++) {
    await page.waitForTimeout(2000);
    at = await year();
    last = await saved();
    if (step % 5 === 0) console.log("year", Math.floor(at), "checkpoint", Math.floor(last));
    if (at >= 500 && last >= 437) break;
  }
  assert.ok(at >= 500 && last >= 437, "fast-forward or automatic save stalled");
  await page.reload();
  await page.waitForFunction(
    () => globalThis.causalis?.drawn?.() > 0 && globalThis.causalis.client.status?.speed === 0,
  );
  const restored = await year();
  assert.ok(restored >= last);
  await start();
  await page.waitForFunction(
    (t) => globalThis.causalis.client.status.t > t,
    restored * 365 * 86400,
  );
  assert.deepEqual(errors, []);
  console.log(
    "WebKit restored year",
    Math.floor(restored),
    "and advanced to",
    Math.floor(await year()),
  );
} finally {
  await browser.close();
  await server?.close();
}
