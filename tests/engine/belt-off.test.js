/**
 * A site can draw objects without the haus's own tools (2026-12-08, alterengineers.com: the vinyl
 * sleeve on a company site). Its _bloob-settings.md says `features.tool_belt: false`, the theme
 * writes <html data-bh-belt="off">, and the engine then mounts no tool belt and adds no peek eyes
 * beside links, since only the belt lets a visitor hide them. Every other page is unchanged.
 * Skips the browser part without Chromium.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { build } from "esbuild";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { beltOff } from "../../lib/visualizers/_engine/toolbelt.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
let browser = null, toolbox = "";
beforeAll(async () => {
  try { browser = await (await import("@playwright/test")).chromium.launch(); } catch { browser = null; }
  toolbox = (await build({ entryPoints: [path.join(ROOT, "lib/visualizers/_engine/toolbox.js")], bundle: true, format: "iife", write: false })).outputFiles[0].text;
});
afterAll(async () => browser?.close());

describe("a theme without the tool belt", () => {
  it("is read from <html data-bh-belt=\"off\">, and only that word turns it off", () => {
    expect(beltOff({ dataset: { bhBelt: "off" } })).toBe(true);
    expect(beltOff({ dataset: {} })).toBe(false);
    expect(beltOff({ dataset: { bhBelt: "on" } })).toBe(false);
    expect(beltOff(undefined)).toBe(false);
  });

  it("every theme that loads the engine passes the site's tool_belt setting on to <html>", () => {
    const themes = fs.readdirSync(path.join(ROOT, "themes")).filter((t) => !t.startsWith("_"));
    const loading = themes.filter((t) => {
      const dir = path.join(ROOT, "themes", t, "partials");
      return fs.existsSync(dir) && fs.readdirSync(dir).some((f) => fs.readFileSync(path.join(dir, f), "utf-8").includes("bloob-engine.js"));
    });
    expect(loading).toContain("bloob-haus-26");
    for (const t of loading) {
      const base = fs.readFileSync(path.join(ROOT, "themes", t, "layouts", "base.njk"), "utf-8");
      expect(base, t).toMatch(/site\.features\.tool_belt == false %\} data-bh-belt="off"/);
    }
  });

  async function pageWith(htmlAttrs) {
    const page = await browser.newPage();
    await page.route("**/*", (r) => r.fulfill({ status: 200, contentType: "text/html", body: `<!doctype html><html ${htmlAttrs}><body>
      <div class="article-body"><p>Read <a href="/projects/">our projects</a> next.</p></div>
      <script>${toolbox}</script></body></html>` }));
    await page.goto("https://example.test/about/");
    await page.waitForTimeout(150);
    return page;
  }

  it("in a browser: no belt and no peek eyes when the theme says off", async () => {
    if (!browser) return;
    const page = await pageWith('data-bh-belt="off"');
    expect(await page.$$eval(".bh-belt", (e) => e.length)).toBe(0);
    expect(await page.$$eval(".bloob-peek-eye", (e) => e.length)).toBe(0);
    expect(await page.evaluate(() => typeof window.BloobObjects?.open)).toBe("function"); // objects still work
    await page.close();
  });

  it("in a browser: a haus page keeps both", async () => {
    if (!browser) return;
    const page = await pageWith("");
    expect(await page.$$eval(".bh-belt", (e) => e.length)).toBe(1);
    expect(await page.$$eval(".bloob-peek-eye", (e) => e.length)).toBe(1);
    await page.close();
  });
});
