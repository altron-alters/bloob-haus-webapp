/**
 * Objects are objects: you can look closer (Leon, 2026-12-08, the vinyl sleeve on a phone). A
 * two-finger pinch on an object's [data-bloob-zoom] part enlarges it in place and moves it with
 * the fingers (then one finger is enough to move it around: "so i can move the object to look at
 * different things"); the page stays where it is; lifting the last finger springs it back. On a computer a trackpad
 * pinch (ctrl + wheel) does the same. The object hears bloob:zoom ({ scale, active }), so a 3D
 * shape can hold still and draw sharper. Skips the browser part without Chromium.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { build } from "esbuild";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { followFingers, wheelScale } from "../../lib/visualizers/_engine/zoom.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const engineCss = fs.readFileSync(path.join(ROOT, "lib/visualizers/_engine/engine.css"), "utf-8");
let browser = null, toolbox = "";
beforeAll(async () => {
  try { browser = await (await import("@playwright/test")).chromium.launch(); } catch { browser = null; }
  toolbox = (await build({ entryPoints: [path.join(ROOT, "lib/visualizers/_engine/toolbox.js")], bundle: true, format: "iife", write: false })).outputFiles[0].text;
});
afterAll(async () => browser?.close());

describe("looking closer at an object", () => {
  it("two fingers spread it about the point between them, which stays under the fingers", () => {
    const t = followFingers({ scale: 1, x: 0, y: 0 }, [{ x: 100, y: 200 }, { x: 200, y: 200 }], [{ x: 50, y: 200 }, { x: 250, y: 200 }]);
    expect(t).toEqual({ scale: 2, x: -150, y: -200 });
    expect(t.x + t.scale * 150).toBe(150); // the object's point (150, 200) is still under the fingers
  });

  it("moving the fingers moves it with them, so every part of it can be brought into view", () => {
    const from = { scale: 2, x: -150, y: -200 };
    expect(followFingers(from, [{ x: 150, y: 200 }], [{ x: 100, y: 150 }])).toEqual({ scale: 2, x: -200, y: -250 }); // one finger
    expect(followFingers(from, [{ x: 100, y: 200 }, { x: 200, y: 200 }], [{ x: 70, y: 230 }, { x: 170, y: 230 }])).toEqual({ scale: 2, x: -180, y: -170 }); // two together
  });

  it("never shrinks below its own size, and stops at four times", () => {
    const start = [{ x: 100, y: 0 }, { x: 200, y: 0 }];
    expect(followFingers({ scale: 1, x: 0, y: 0 }, start, [{ x: 140, y: 0 }, { x: 160, y: 0 }]).scale).toBe(1);
    expect(followFingers({ scale: 1, x: 0, y: 0 }, start, [{ x: 0, y: 0 }, { x: 1000, y: 0 }]).scale).toBe(4);
  });

  it("a trackpad pinch (ctrl + wheel) grows it in small steps, within the same bounds", () => {
    expect(wheelScale(1, -10)).toBeGreaterThan(1);
    expect(wheelScale(1, 50)).toBe(1);
    expect(wheelScale(3.9, -500)).toBe(4);
  });

  it("in a browser: two fingers enlarge it while the page stays; letting go springs it back", async () => {
    if (!browser) return;
    const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 700 } });
    await page.setContent(`<!doctype html><html class="bh-js"><head><style>${engineCss}</style></head><body style="margin:0">
      <div class="bloob-object" data-shape="t"><div id="thing" data-bloob-zoom style="width:300px;height:300px;margin:20px;background:#c33"></div></div>
      <div style="height:2000px"></div><script>${toolbox}</script></body></html>`);
    await page.evaluate(() => { window.heard = []; document.querySelector(".bloob-object").addEventListener("bloob:zoom", (e) => window.heard.push(e.detail)); });
    const touch = (type, pts) => page.evaluate(([type, pts]) => {
      const el = document.getElementById("thing");
      const list = pts.map(([x, y], i) => new Touch({ identifier: i + 1, target: el, clientX: x, clientY: y }));
      el.dispatchEvent(new TouchEvent(type, { touches: list, targetTouches: list, changedTouches: list, bubbles: true, cancelable: true })); // on touchend: the fingers still down
    }, [type, pts]);
    await touch("touchstart", [[120, 170], [220, 170]]);
    await touch("touchmove", [[70, 170], [270, 170]]);
    const during = await page.$eval("#thing", (e) => ({ t: e.style.transform, z: e.classList.contains("bh-zooming") }));
    expect(during.t).toContain("scale(2)");
    expect(during.z).toBe(true);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await touch("touchend", [[270, 170]]); // one finger lifts: still large, and that finger moves it
    await page.waitForTimeout(450);
    expect(await page.$eval("#thing", (e) => e.classList.contains("bh-zooming"))).toBe(true);
    const before = await page.$eval("#thing", (e) => e.getBoundingClientRect().left);
    await touch("touchmove", [[230, 170]]);
    expect(await page.$eval("#thing", (e) => e.getBoundingClientRect().left)).toBeCloseTo(before - 40, 0);
    await touch("touchend", []);
    await page.waitForTimeout(600);
    expect(await page.$eval("#thing", (e) => e.style.transform)).toBe("");
    expect(await page.$eval("#thing", (e) => e.classList.contains("bh-zooming"))).toBe(false);
    const heard = await page.evaluate(() => window.heard);
    expect(heard.some((d) => d.active && d.scale === 2)).toBe(true);
    expect(heard.at(-1)).toEqual({ scale: 1, active: false });
    await page.close();
  });
});
