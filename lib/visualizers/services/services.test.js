import { describe, it, expect } from "vitest";
import { parse } from "./parser.js";
import { render } from "./renderer.js";

const flat = `## Our Services

Intro sentence.

- One
- Two`;

const grouped = `## Our Services

Intro sentence.

### Plan
Before the drawings start.
- MEP concept development
- Master Planning

### Design
- Engineer of record`;

describe("services parser", () => {
  it("flat block: title, level, description, items, no groups", () => {
    const d = parse(flat);
    expect(d).toMatchObject({ heading: "Our Services", level: 2, description: "Intro sentence.", items: ["One", "Two"], groups: [] });
  });
  it("groups start one level below the title", () => {
    const d = parse(grouped);
    expect(d.groups).toEqual([
      { name: "Plan", text: "Before the drawings start.", items: ["MEP concept development", "Master Planning"] },
      { name: "Design", text: "", items: ["Engineer of record"] },
    ]);
    expect(d.items).toEqual([]);
  });
  it("heading levels are relative: # title takes ## groups, ### is ignored", () => {
    const d = parse("# Services\n## A\n- x\n### not a group\n- y");
    expect(d.level).toBe(1);
    expect(d.groups.map((g) => g.name)).toEqual(["A"]);
    expect(d.groups[0].items).toEqual(["x", "y"]);
  });
});

describe("services renderer", () => {
  it("flat: title at the authored level, items as before", () => {
    const html = render(parse(flat));
    expect(html).toContain('<h2 class="services__title section-title">Our Services</h2>');
    expect(html).toContain("<li><h3>One</h3></li>");
    expect(html).not.toContain("services-path");
  });
  it("grouped default: columns, group names one level below, items are plain list items", () => {
    const html = render(parse(grouped));
    expect(html).toContain('class="services services--grouped"');
    expect(html).toContain('<h3 class="services-group__name">Plan</h3>');
    expect(html).toContain("<li>MEP concept development</li>");
    expect(html).not.toContain("<h3>MEP");
  });
  it("style=path: a timeline with one stop per group and a hidden phone nav", () => {
    const html = render(parse(grouped), { style: "path" });
    expect(html).toContain('class="services services--path"');
    expect(html).toContain('style="--services-steps: 2"');
    expect((html.match(/class="services-path__stop"/g) || []).length).toBe(2);
    expect(html).toContain('<div class="services-path__nav" hidden>');
    // the class names styles.css targets
    expect(html).toContain('<h3 class="services-path__name">Plan</h3><p class="services-path__text">Before the drawings start.</p>');
  });
  it("style=path without groups falls back to the flat layout", () => {
    expect(render(parse(flat), { style: "path" })).not.toContain("services-path");
  });
});
