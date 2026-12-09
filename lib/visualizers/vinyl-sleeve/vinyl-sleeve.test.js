import { describe, it, expect, beforeAll } from "vitest";
import path from "path";
import { fileURLToPath } from "url";
import { loadTemplateShapes, shapeSettingsWithDefaults } from "../../../scripts/utils/template-shapes.js";
import { renderObject } from "../_engine/render.js";

const VIS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let vinyl;
beforeAll(async () => { vinyl = (await loadTemplateShapes(VIS)).get("vinyl-sleeve"); });
const data = { title: "The Carbon Underground & Net-Ø", date: "2026-10-31", front: "/media/front.png", back: "/media/back.png", label: "/media/label.jpg", start_side: "back", vinyl_color: "#0b0b0d", youtube: "https://www.youtube.com/watch?v=abc123" };
const page = (d = data) => ({ data: d, html: "<p>Happy Halloween from Alter Engineers.</p>", url: "/covers/halloween/", pageId: "h" });
const inside = '<article class="article-page"><div class="article-body"><p>Happy Halloween from Alter Engineers.</p></div></article>';

describe("the vinyl sleeve", () => {
  it("is a template shape that opens on click, shares, opens into its article and names its pictures", () => {
    expect(vinyl.draft).toBeFalsy();
    expect(vinyl.manifest).toMatchObject({ format: "template", opens: "click", shares: true, inside: "article", images: ["front", "back", "label"] });
  });

  it("its page shows no date pills unless the page asks for them (a record is not a dated post)", () => {
    expect(shapeSettingsWithDefaults(vinyl, {})).toMatchObject({ show_date_created: false, show_date_updated: false });
    expect(shapeSettingsWithDefaults(vinyl, { show_date_created: "on" }).show_date_created).toBe("on");
  });

  it("closed, it is the sleeve's cover as a real picture, with its title (no script needed)", () => {
    const closed = renderObject(vinyl, page(), { inside }).split('class="bloob-object__open"')[0];
    expect(closed).toMatch(/<img[^>]*class="vinyl-cover__picture[^"]*"[^>]*src="\/media\/front.png"/); // the front is always in the HTML
    expect(closed).toContain("The Carbon Underground &amp; Net-Ø");
    expect(closed).toContain("data-bloob-toggle");
  });

  it("closed, it shows the side the 3D sleeve starts on, so nothing flashes (back by default)", async () => {
    const css = (await import("fs")).readFileSync(new URL("./styles.css", import.meta.url), "utf-8");
    const closed = renderObject(vinyl, page(), { inside }).split('class="bloob-object__open"')[0];
    expect(closed).toContain('class="vinyl-sleeve" data-start-side="back"');
    expect(closed).toMatch(/vinyl-cover__picture--back[^>]*src="\/media\/back.png"/);
    expect(closed).toMatch(/vinyl-cover__picture--front[^>]*src="\/media\/front.png"/);
    expect(css).toMatch(/\.vinyl-cover__picture--front\s*\{\s*display:\s*none/);
    expect(css).toMatch(/data-start-side="front"\][^{]*vinyl-cover__picture--front/);
  });

  it("carries what the 3D sleeve needs: both covers, the label, the start side and the record's color", () => {
    const html = renderObject(vinyl, page(), { inside });
    for (const want of ['data-front="/media/front.png"', 'data-back="/media/back.png"', 'data-label="/media/label.jpg"', 'data-start-side="back"', 'data-vinyl-color="#0b0b0d"']) expect(html).toContain(want);
  });

  it("opens into its page, with the music video", () => {
    const html = renderObject(vinyl, page(), { inside });
    expect(html).toContain('href="https://www.youtube.com/watch?v=abc123"');
    expect(html).toContain("Happy Halloween from Alter Engineers.");
  });

  it("an encrypted or locked sleeve shows only its outside", () => {
    const html = renderObject(vinyl, page(), { locked: true, inside });
    expect(html).not.toContain("Happy Halloween");
    expect(html).toContain('src="/media/front.png"');
  });
});

// Spin it by hand (2026-12-08, Leon: "spin it the way we can spin a letter"), as the post office's
// letter turns: a sideways drag turns it with the pointer, a flick carries on, and it comes to rest
// on the nearest face. A vertical swipe still scrolls the page on a phone.
describe("the vinyl sleeve, spun by hand", () => {
  it("comes to rest on the face it is heading to: a slow drag back, a flick over, never wildly", async () => {
    const { restingFace } = await import("./sleeve-3d.js");
    expect(restingFace(0.3, 0)).toBe(0);                 // a little past the front, let go: back to the front
    expect(restingFace(2.0, 0)).toBeCloseTo(Math.PI);    // past halfway: over to the back
    expect(restingFace(0.3, 10)).toBeCloseTo(Math.PI);   // a flick carries it over
    expect(restingFace(-0.3, -10)).toBeCloseTo(-Math.PI); // either way
    expect(restingFace(0, 1000)).toBeCloseTo(Math.PI);   // the hand's speed is capped: one face, not five
  });

  it("settles on that face within a second and a half, from the speed the hand gave it", async () => {
    const { settleStep } = await import("./sleeve-3d.js");
    let s = { flip: 2.4, v: 6, target: Math.PI }, t = 0;
    while (!s.done && t < 3) { s = { ...s, ...settleStep(s, 1 / 60) }; t += 1 / 60; }
    expect(s.done).toBe(true);
    expect(s.flip).toBe(Math.PI);
    expect(t).toBeLessThan(1.5);
  });

  it("leaves a vertical swipe to the page, so a phone still scrolls past it", async () => {
    const src = (await import("fs")).readFileSync(new URL("./sleeve-3d.js", import.meta.url), "utf-8");
    expect(src).toContain("touch-action:pan-y");
    expect(src).not.toContain("touch-action:none");
  });
});

// Found in the 2026-12-08 review against the shape docs. The 3D runs in the browser with three.js,
// so these read the code; each was also checked by hand in Chrome on the Alter dev site.
describe("the vinyl sleeve, in step with its page", () => {
  const read = async (f) => (await import("fs")).readFileSync(new URL(f, import.meta.url), "utf-8");

  it("follows the page when something else opens or closes it (arriving from inside the site, a #link)", async () => {
    const browser = await read("./browser.js"), sleeve = await read("./sleeve-3d.js");
    expect(browser).toMatch(/addEventListener\("bloob:open", \(\) => sleeve\.follow\(true\)\)/);
    expect(browser).toMatch(/addEventListener\("bloob:close", \(\) => sleeve\.follow\(false\)\)/);
    expect(browser).toMatch(/dataset\.state === "open"\) sleeve\.follow\(true\)/);
    expect(sleeve).toMatch(/async function follow\(open\)/);
  });

  it("keeps its control for a screen reader once the 3D takes the cover's place", async () => {
    expect(await read("./browser.js")).toContain('stage.removeAttribute("aria-hidden")');
  });

  it("stops drawing while it is off screen", async () => {
    expect(await read("./sleeve-3d.js")).toMatch(/IntersectionObserver/);
  });
});

describe("the vinyl sleeve, looked at closer", () => {
  const read = async (f) => (await import("fs")).readFileSync(path.join(VIS, "vinyl-sleeve", f), "utf-8");

  it("the whole sleeve is the part two fingers enlarge (the engine's look closer)", () => {
    const closed = renderObject(vinyl, page(), { inside }).split('class="bloob-object__open"')[0];
    expect(closed).toMatch(/class="vinyl-sleeve"[^>]*data-bloob-zoom/);
  });

  it("draws sharper as it grows, up to a canvas a phone can hold, and back to normal after", async () => {
    const { sharpRatio, SHARP } = await import("./sleeve-3d.js");
    expect(sharpRatio(3, 1, 360)).toBe(2);                     // normal: the device's sharpness, at most 2
    expect(sharpRatio(1, 3, 400)).toBe(3);                     // three times larger, three times the pixels
    expect(sharpRatio(3, 4, 360)).toBeCloseTo(SHARP.maxSide / 360); // capped: the canvas side stays within reach
    expect(sharpRatio(2, 4, 1200)).toBe(2);                    // never less sharp than normal
  });

  it("holds still while it is looked at, and a pinch never spins it", async () => {
    const browser = await read("./browser.js"), sleeve = await read("./sleeve-3d.js");
    expect(browser).toMatch(/addEventListener\("bloob:zoom", \(e\) => sleeve\.zoom\(e\.detail\.scale, e\.detail\.active\)\)/);
    expect(sleeve).toMatch(/function zoom\(scale, active\)/);
    expect(sleeve).toMatch(/if \(held \|\| \(!onScreen/); // the frame loop stands still while held
  });
});

describe("the vinyl sleeve, saying it can be pressed", () => {
  const read = async (f) => (await import("fs")).readFileSync(path.join(VIS, "vinyl-sleeve", f), "utf-8");

  it("the hint under it is a button that takes the record out too (the sleeve stays the control for keyboards and screen readers)", () => {
    const closed = renderObject(vinyl, page(), { inside }).split('class="bloob-object__open"')[0];
    expect(closed).toMatch(/<button type="button" class="vinyl-hint" data-bloob-toggle tabindex="-1" aria-hidden="true">/);
  });

  it("a soft ring goes out from it now and then, until the record has been out once, and never with reduced motion", async () => {
    const css = await read("styles.css"), browser = await read("browser.js");
    expect(css).toMatch(/\[data-state="closed"\]:not\(\.has-opened\) \.vinyl-hint::before \{ animation: vinyl-hint-ring/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.vinyl-hint::before \{ animation: none/);
    expect(css).toMatch(/var\(--accent-color/);
    expect(browser).toMatch(/el\.classList\.add\("has-opened"\)/);
  });

  it("is hidden without script, where it could not do anything", async () => {
    expect(await read("styles.css")).toMatch(/\.vinyl-hint \{[^}]*visibility: hidden/);
  });
});
