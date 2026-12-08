/**
 * A deploy reaches phones at once (2026-12-08). alterengineers.com tells browsers to keep its
 * scripts and stylesheets for 4 hours (the domain's cache setting), so after a deploy Leon's
 * phone still ran the old engine. With features.asset_versions on, every /assets/ script and
 * stylesheet link carries ?v= and a hash of the file: a changed file gets a new address at once,
 * an unchanged one stays cached.
 */
import { describe, it, expect } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { versionAssetUrls, assetVersioner } from "../scripts/utils/asset-versions.js";

describe("asset versions", () => {
  const v = (url) => (url.endsWith("/missing.js") ? null : "abc123");

  it("adds ?v= to the site's own scripts and stylesheets, under a mount path too", () => {
    expect(versionAssetUrls('<link rel="stylesheet" href="/assets/css/main.css">', v)).toBe('<link rel="stylesheet" href="/assets/css/main.css?v=abc123">');
    expect(versionAssetUrls('<script src="/assets/js/visualizers/vinyl-sleeve.js"></script>', v)).toBe('<script src="/assets/js/visualizers/vinyl-sleeve.js?v=abc123"></script>');
    expect(versionAssetUrls('<script src="/marbles/assets/js/bloob-engine.js"></script>', v)).toContain("bloob-engine.js?v=abc123");
  });

  it("leaves everything else alone: pictures, other sites, links already versioned, files it cannot find", () => {
    for (const html of [
      '<img src="/assets/images/logo.png">',
      '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>',
      '<script src="//cdn.example.com/assets/x.js"></script>',
      '<link href="/assets/css/main.css?v=1">',
      '<script src="/pagefind/pagefind-ui.js"></script>',
      '<script src="/assets/js/missing.js"></script>',
    ]) expect(versionAssetUrls(html, v)).toBe(html);
  });

  it("the version is the file's content: the same file keeps it, a changed one gets a new one", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "assets-"));
    fs.mkdirSync(path.join(dir, "assets", "js"), { recursive: true });
    const file = path.join(dir, "assets", "js", "a.js");
    fs.writeFileSync(file, "one");
    const a = assetVersioner(dir, "/");
    const first = a.versionOf("/assets/js/a.js");
    expect(first).toMatch(/^[0-9a-f]{8}$/);
    expect(assetVersioner(dir, "/").versionOf("/assets/js/a.js")).toBe(first);
    fs.writeFileSync(file, "two");
    a.clear(); // a new build
    expect(a.versionOf("/assets/js/a.js")).not.toBe(first);
    expect(assetVersioner(dir, "/marbles/").versionOf("/marbles/assets/js/a.js")).toMatch(/^[0-9a-f]{8}$/);
    expect(a.versionOf("/assets/js/nothing.js")).toBeNull();
  });
});
