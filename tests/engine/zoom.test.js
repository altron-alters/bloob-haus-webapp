/**
 * Objects are objects: you can look closer (Leon, 2026-12-08, the vinyl sleeve on a phone). A
 * two-finger pinch on an object's [data-bloob-zoom] part enlarges it in place and moves it with
 * the fingers; the page stays where it is; letting go springs it back. On a computer a trackpad
 * pinch (ctrl + wheel) does the same. The object hears bloob:zoom ({ scale, active }), so a 3D
 * shape can hold still and draw sharper. Skips the browser part without Chromium.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { build } from "esbuild";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pinchTransform, wheelScale } from "../../lib/visualizers/_engine/zoom.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const engineCss = fs.readFileSync(path.join(ROOT, "lib/visualizers/_engine/engine.css"), "utf-8");
let browser = null, toolbox = "";
beforeAll(async () => {
  try { browser = await (await import("@playwright/test")).chromium.launch(); } catch { browser = null; }
  toolbox = (await build({ entryPoints: [path.join(ROOT, "lib/visualizers/_engine/toolbox.js")], bundle: true, format: "iife", write: false })).outputFiles[0].text;
});
afterAll(async () => browser?.close());

describe("looking closer at an object", () => {
  it("a pinch scales it by how far the fingers spread, about where they started, and moves it with them", () => {
    const start = [{ x: 100, y: 200 }, { x: 200, y: 200 }];
    expect(pinchTransform(start, [{ x: 50, y: 200 }, { x: 250, y: 200 }])).toEqual({ scale: 2, x: 0, y: 0, origin: { x: 150, y: 200 } });
    expect(pinchTransform(start, [{ x: 70, y: 230 }, { x: 270, y: 230 }])).toMatchObject({ scale: 2, x: 20, y: 30 });
  });

  it("never shrinks below its own size, and stops at four times", () => {
    const start = [{ x: 100, y: 0 }, { x: 200, y: 0 }];
    expect(pinchTransform(start, [{ x: 140, y: 0 }, { x: 160, y: 0 }]).scale).toBe(1);
    expect(pinchTransform(start, [{ x: 0, y: 0 }, { x: 1000, y: 0 }]).scale).toBe(4);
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
      el.dispatchEvent(new TouchEvent(type, { touches: type === "touchend" ? [] : list, targetTouches: type === "touchend" ? [] : list, changedTouches: list, bubbles: true, cancelable: true }));
    }, [type, pts]);
    await touch("touchstart", [[120, 170], [220, 170]]);
    await touch("touchmove", [[70, 170], [270, 170]]);
    const during = await page.$eval("#thing", (e) => ({ t: e.style.transform, z: e.classList.contains("bh-zooming") }));
    expect(during.t).toContain("scale(2)");
    expect(during.z).toBe(true);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await touch("touchend", [[70, 170], [270, 170]]);
    await page.waitForTimeout(600);
    expect(await page.$eval("#thing", (e) => e.style.transform)).toBe("");
    expect(await page.$eval("#thing", (e) => e.classList.contains("bh-zooming"))).toBe(false);
    const heard = await page.evaluate(() => window.heard);
    expect(heard.some((d) => d.active && d.scale === 2)).toBe(true);
    expect(heard.at(-1)).toEqual({ scale: 1, active: false });
    await page.close();
  });
});
