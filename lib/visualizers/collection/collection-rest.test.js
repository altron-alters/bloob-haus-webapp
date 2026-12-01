import { describe, it, expect } from "vitest";
import { resolvePages, resolveRest } from "./resolve.js";
import { renderCollectionInner, renderIndexHtml } from "./renderer.js";

const nodes = [
  { id: "/projects/a/", title: "Alpha Library", section: "projects", type: "page", image: "/og/a.jpg", building_type: "Library", location: "Oakland, CA" },
  { id: "/projects/b/", title: "Bravo School", section: "projects", type: "page", building_type: "K-12", location: "Hayward, CA", tags: ["school"] },
  { id: "/projects/c/", title: "Charlie Library", section: "projects", type: "page", building_type: "Library", location: "Chico, CA" },
  { id: "/projects/d/", title: "Delta", section: "projects", type: "page" },
  { id: "/notes/e/", title: "Echo", section: "notes", type: "page" },
];

describe("resolveRest", () => {
  it("is every source page the main display left out (here: the ones without a photo)", () => {
    const settings = { source: "folder=projects", images: "with", rest: "index" };
    const main = resolvePages(nodes, settings);
    expect(main.map((n) => n.title)).toEqual(["Alpha Library"]);
    expect(resolveRest(nodes, settings, main).map((n) => n.title)).toEqual(["Bravo School", "Charlie Library", "Delta"]);
  });
  it("also picks up what limit cut off", () => {
    const settings = { source: "folder=projects", limit: 2, rest: "list" };
    const main = resolvePages(nodes, settings);
    expect(resolveRest(nodes, settings, main).map((n) => n.title)).toEqual(["Charlie Library", "Delta"]);
  });
  it("is empty without rest:, with rest: off, and for a hand-written list", () => {
    const main = resolvePages(nodes, { source: "folder=projects", images: "with" });
    expect(resolveRest(nodes, { source: "folder=projects", images: "with" }, main)).toEqual([]);
    expect(resolveRest(nodes, { source: "folder=projects", images: "with", rest: "off" }, main)).toEqual([]);
    expect(resolveRest(nodes, { items: [{ target: "Delta" }], rest: "index" }, [])).toEqual([]);
  });
});

describe("renderIndexHtml", () => {
  it("groups under the group_by field, alphabetical, pages without the field last under Other", () => {
    const html = renderIndexHtml(nodes.slice(1, 4), { groupBy: "building_type", fields: ["location"] });
    const headings = [...html.matchAll(/<h3 class="fp-index__heading">([^<]*)<\/h3>/g)].map((m) => m[1]);
    expect(headings).toEqual(["K-12", "Library", "Other"]);
    expect(html).toContain('<span class="fp-index__meta">Chico, CA</span>');
    expect(html).toContain('data-fp-tags="school"');
    expect(html).not.toMatch(/\(\d+\)/); // no counts
  });
  it("is one plain list without group_by", () => {
    const html = renderIndexHtml(nodes.slice(1, 3), {});
    expect(html).not.toContain("fp-index__heading");
    expect((html.match(/class="fp-index__item"/g) || []).length).toBe(2);
  });
});

describe("renderCollectionInner with rest", () => {
  const settings = {
    source: "folder=projects", images: "with", display: "cards",
    rest: "index", rest_title: "More projects", rest_text: "Projects we can't show photos of yet.",
    rest_group_by: "building_type", rest_fields: "location",
  };
  it("draws the rest inside the same wrapper as the search box, so one search covers both", () => {
    const main = resolvePages(nodes, settings);
    const rest = resolveRest(nodes, settings, main);
    const html = renderCollectionInner(main, settings, { rest });
    const wrapper = html.indexOf('<div class="fp-seo-wrapper">');
    const search = html.indexOf("fp-search-input");
    const restAt = html.indexOf('<section class="fp-rest"');
    expect(wrapper).toBe(0);
    expect(search).toBeGreaterThan(wrapper);
    expect(restAt).toBeGreaterThan(search);
    expect(html.endsWith("</section></div>")).toBe(true);
    expect(html).toContain('<h2 class="fp-rest__title">More projects</h2>');
    expect(html).toContain("Projects we can't show photos of yet.");
  });
  it("leaves the output byte-identical when rest is not set", () => {
    const plain = { source: "folder=projects", images: "with", display: "cards" };
    const main = resolvePages(nodes, plain);
    expect(renderCollectionInner(main, plain, { rest: [] })).toBe(renderCollectionInner(main, plain));
  });
  it("draws nothing for an empty rest", () => {
    const main = resolvePages(nodes, settings);
    expect(renderCollectionInner(main, settings, { rest: [] })).not.toContain("fp-rest");
  });
  it("rest: table and rest: list reuse the existing displays", () => {
    const main = resolvePages(nodes, settings);
    const rest = resolveRest(nodes, settings, main);
    expect(renderCollectionInner(main, { ...settings, rest: "table" }, { rest })).toContain('<table class="fp-table">');
    expect(renderCollectionInner(main, { ...settings, rest: "list" }, { rest })).toContain('class="folder-preview__list"');
  });
  it("display: index works as a main display too", () => {
    const html = renderCollectionInner(nodes.slice(0, 3), { display: "index", group_by: "building_type", show_fields: "location" });
    expect(html).toContain('class="fp-index fp-index--grouped"');
    expect(html).toContain("fp-search-input");
  });
});
