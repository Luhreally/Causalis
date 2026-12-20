import { createServer } from "vite";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const server = await createServer({ server: { host: "127.0.0.1", port: 5611 }, logLevel: "error" });
await server.listen();
try {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      const p = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      });
      p.setDefaultTimeout(9000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route("**/outpost-test.html", (r) =>
        r.fulfill({
          contentType: "text/html",
          body: `<meta name="viewport" content="width=device-width,initial-scale=1"><body style="background:#071932;color:white;font-family:system-ui"><div class="line-hud"></div>
<script type="module">
import "./src/app/line.css";
import {newPost,outpost} from "./src/app/line-outpost.ts";
import {battlefield,muster} from "./src/app/line-raid.ts";
import {tradePanel} from "./src/app/line-caravan.ts";
const c={markets:[{short:"South",head:200}],tithe:10,wealth:100,tally:{unrest:.1}};
const caravan={cash:8,profit:0,body:0,load:0};
const ship={star:"a",land:"b",words:"Arden"};
const hud=document.querySelector(".line-hud");
window.rewards=0;
const state=newPost();
function open(data){
hud.replaceChildren(outpost(ship,data,reward=>{if(reward)window.rewards++;window.saved=structuredClone(data)}),tradePanel(c,12,caravan,()=>{}));
}
window.raid=()=>{const r=window.battle=muster("a","rush",6,3,1);hud.replaceChildren(battlefield(r,"Vale",()=>{},()=>window.ended=r.end))};
window.restore=()=>open(window.saved);open(state);
</script>`,
        }),
      );
      await p.goto(server.resolvedUrls.local[0] + "outpost-test.html");
      const tap = async (label) => p.getByText(label, { exact: true }).tap();
      await p.locator("summary").first().tap();
      await tap("Scout ↻");
      await tap("Launch");
      await p.waitForTimeout(400);
      if (process.argv.includes("--shots"))
        await p.screenshot({ path: "vis-shots/flight-" + engine.name() + ".png" });
      await tap("Automatic landing");
      const site = (i) => p.locator(".post-grid button").nth(i);
      for (let i = 0; i < 4; i++) {
        await site(i).tap();
        await site(i).tap();
      }
      await site(0).tap();
      await tap("Grove");
      await site(1).tap();
      await tap("Habitat");
      await site(2).tap();
      assert.equal(await p.evaluate(() => window.rewards), 1);
      await p.evaluate(() => window.restore());
      await p.locator("summary").first().tap();
      await site(2).tap();
      assert.equal(await p.evaluate(() => window.rewards), 1);
      assert.equal(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
      );
      if (process.argv.includes("--shots"))
        await p.screenshot({ path: "vis-shots/habitat-" + engine.name() + ".png" });
      await p.locator("summary").last().tap();
      await p.getByLabel("Vehicle").selectOption({ index: 2 });
      await tap("Dispatch · 8 credits");
      assert.ok(await p.getByText("Collect", { exact: false }).last().isDisabled());
      await p.evaluate(() => window.raid());
      await tap("Begin");
      await p.waitForFunction(() => window.battle.t > 0.5);
      await tap("Pause");
      const canvas = p.locator("canvas");
      await canvas.tap({ position: { x: 40, y: 100 } });
      assert.equal(await p.evaluate(() => window.battle.order), "move");
      await tap("Attack");
      if (process.argv.includes("--shots"))
        await p.screenshot({ path: "vis-shots/raid-" + engine.name() + ".png" });
      await tap("Resume");
      await p.waitForFunction(() => window.battle.end === "won", null, { timeout: 22000 });
      await tap("Return to camp");
      assert.equal(await p.evaluate(() => window.ended), "won");
      assert.deepEqual(errors, []);
      console.log(engine.name(), "outpost and trade passed");
    } finally {
      await browser.close();
    }
  }
} finally {
  await server.close();
}
