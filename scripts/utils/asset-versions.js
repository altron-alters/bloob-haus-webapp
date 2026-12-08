/**
 * Asset versions (features.asset_versions, 2026-12-08). A domain can tell browsers to keep a
 * site's scripts and stylesheets for hours (alterengineers.com: 4 hours), so after a deploy a
 * returning visitor still runs the old code. With this on, every link to the site's own /assets/
 * scripts and stylesheets carries ?v= and a short hash of the file: a changed file gets a new
 * address at once, an unchanged one stays cached. Pictures, other sites and links that already
 * carry a query are left alone.
 */
import { createHash } from "crypto";
import { readFileSync } from "fs";
import { join } from "path";

// href="/assets/….css" or src="/<mount>/assets/….js": this site's own path (not //another.site),
// with no query or fragment yet.
const ASSET_LINK = /(\s(?:href|src)=")(\/(?!\/)(?:[^"?#\s]*\/)?assets\/[^"?#\s]+\.(?:css|js))(")/g;

/** Adds ?v=<version> to every site asset link whose version is known. Pure. */
export function versionAssetUrls(html, versionOf) {
  return html.replace(ASSET_LINK, (link, before, url, after) => {
    const version = versionOf(url);
    return version ? `${before}${url}?v=${version}${after}` : link;
  });
}

/**
 * Versions from the files themselves, in the generated src folder (theme assets and bundled
 * visualizers are there before Eleventy runs). Remembered per build: call clear() before each.
 */
export function assetVersioner(srcDir, pathPrefix = "/") {
  const prefix = `${pathPrefix.replace(/\/$/, "")}/assets/`;
  const known = new Map();
  const versionOf = (url) => {
    if (!url.startsWith(prefix)) return null;
    if (!known.has(url)) {
      let version = null;
      try {
        const file = join(srcDir, "assets", ...url.slice(prefix.length).split("/"));
        version = createHash("md5").update(readFileSync(file)).digest("hex").slice(0, 8);
      } catch {
        version = null; // not one of this site's files: leave the link as it is
      }
      known.set(url, version);
    }
    return known.get(url);
  };
  return { versionOf, clear: () => known.clear() };
}
