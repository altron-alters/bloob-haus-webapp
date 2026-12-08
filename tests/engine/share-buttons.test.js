/**
 * Which buttons an object's share row shows is the site's choice (2026-12-08, Leon: on the Alter
 * vinyl sleeve "i just want copy and share", like its articles). `features.share_buttons` in the
 * content repo's _bloob-settings.md lists them; unset, every button shows, so other sites keep
 * their row as it was.
 */
import { describe, it, expect } from "vitest";
import { renderObject, shareActions } from "../../lib/visualizers/_engine/render.js";

const shape = { name: "sleeve", manifest: { name: "sleeve", opens: "click", shares: true }, templates: { open: "<p>{{ body }}</p>", closed: "<button data-bloob-toggle>x</button>" } };
const note = { data: { title: "T" }, html: "words", url: "/a/", pageId: "a" };
const buttons = (html) => [...html.matchAll(/data-share-action="(\w+)"/g)].map((m) => m[1]);

describe("the share buttons a site chooses", () => {
  it("unset (or true) keeps every button, in the row's own order", () => {
    expect(shareActions(undefined)).toEqual(["link", "share", "markdown", "image", "pdf"]);
    expect(shareActions(true)).toEqual(["link", "share", "markdown", "image", "pdf"]);
    expect(buttons(renderObject(shape, note))).toEqual(["link", "share", "markdown", "image", "pdf"]);
  });

  it("a list keeps only those, Copy link first, whatever order or case it was written in", () => {
    expect(shareActions(["share", "link"])).toEqual(["link", "share"]);
    expect(shareActions("Share, copy")).toEqual(["link", "share"]); // "copy" means Copy link
    expect(shareActions(["link", "fax"])).toEqual(["link"]);        // unknown names are dropped
  });

  it("the row draws only the chosen buttons, and no row at all for false or an empty list", () => {
    expect(buttons(renderObject(shape, note, { share: shareActions(["link", "share"]) }))).toEqual(["link", "share"]);
    expect(renderObject(shape, note, { share: shareActions(false) })).not.toContain("bloob-share");
    expect(renderObject(shape, note, { share: shareActions([]) })).not.toContain("bloob-share");
  });
});
