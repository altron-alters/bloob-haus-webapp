import { describe, it, expect } from "vitest";
import { filterImages, resolvePages } from "./resolve.js";
import { renderTableHtml, renderCollectionInner } from "./renderer.js";

const nodes = [
  { id: "/projects/a/", title: "A", section: "projects", type: "page", image: "/og/a.jpg", location: "Oakland, CA" },
  { id: "/projects/b/", title: "B", subtitle: "Sub B", section: "projects", type: "page", location: "Berkeley, CA", sqft: 1200 },
  { id: "/projects/c/", title: "C", section: "projects", type: "page" },
];

describe("collection images: filter", () => {
  it("with / without / unset", () => {
    expect(filterImages(nodes, "with").map((n) => n.title)).toEqual(["A"]);
    expect(filterImages(nodes, "without").map((n) => n.title)).toEqual(["B", "C"]);
    expect(filterImages(nodes, undefined)).toHaveLength(3);
    expect(filterImages(nodes, "bogus")).toHaveLength(3);
  });
  it("applies through resolvePages for a folder source", () => {
    const out = resolvePages(nodes, { source: "folder=projects", images: "without" });
    expect(out.map((n) => n.title).sort()).toEqual(["B", "C"]);
  });
});

describe("collection display: table", () => {
  it("one row per page: link + subtitle, then a cell per show_fields entry", () => {
    const html = renderTableHtml(nodes.slice(1), { showFields: ["location", "sqft"], titleLabel: "Project" });
    expect(html).toContain('<th scope="col">Project</th><th scope="col">Location</th><th scope="col">sqft</th>');
    expect(html).toContain('href="/projects/b/"');
    expect(html).toContain('<span class="fp-table__subtitle">Sub B</span>');
    expect(html).toContain('<td data-label="Location">Berkeley, CA</td><td data-label="sqft">1200</td>');
    expect((html.match(/<tr data-tags|<tr>/g) || []).length).toBeGreaterThan(0);
  });
  it("is reachable from renderCollectionInner", () => {
    const html = renderCollectionInner(nodes.slice(1), { display: "table", show_fields: "location", search: "off" });
    expect(html).toContain('<table class="fp-table">');
    expect(html).toContain("C</span>");
  });
});
