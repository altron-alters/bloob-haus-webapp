/**
 * services parser — pure function
 *
 * Input:  raw markdown content of a ::: services container
 * Output: { heading, level, description, items, groups }
 *
 * Flat format (unchanged since the WordPress port):
 *
 *   ## Our Services
 *
 *   Short description paragraph about the services.
 *
 *   - Service item one
 *   - Service item two
 *
 * Grouped format (2026-11-30): headings ONE level below the title start groups. Heading
 * levels are relative, never fixed: `## Our Services` takes `###` groups, `# Our Services`
 * takes `##` groups. A group's plain lines are its one-line intro; its list items are its
 * services.
 *
 *   ## Our Services
 *   Intro.
 *
 *   ### Plan
 *   Before the drawings start.
 *   - MEP concept development
 *
 * The first heading becomes the title (its level is kept). Lines before the first group or
 * list item are the description. List items before any group stay in `items`.
 */

const HEADING = /^(#{1,6})\s+(.*)$/;

/**
 * @param {string} raw  Raw markdown content of the ::: services block
 * @returns {{ heading: string, level: number, description: string, items: string[],
 *             groups: { name: string, text: string, items: string[] }[] }}
 */
export function parse(raw) {
  const lines = raw.split("\n").map((l) => l.trim()).filter((l) => l);

  let heading = "";
  let level = 0;
  const descLines = [];
  const items = [];
  const groups = [];
  let group = null;
  let inList = false;

  for (const line of lines) {
    const h = line.match(HEADING);
    if (h) {
      const n = h[1].length;
      if (!heading) {
        heading = h[2].trim();
        level = n;
      } else if (n === level + 1) {
        group = { name: h[2].trim(), textLines: [], items: [] };
        groups.push(group);
      }
      continue;
    }
    if (/^[-*+]\s+/.test(line)) {
      const item = line.replace(/^[-*+]\s+/, "").trim();
      if (group) group.items.push(item);
      else {
        inList = true;
        items.push(item);
      }
      continue;
    }
    if (group) group.textLines.push(line);
    else if (!inList) descLines.push(line);
  }

  return {
    heading,
    level: level || 2,
    description: descLines.join(" "),
    items,
    groups: groups.map((g) => ({ name: g.name, text: g.textLines.join(" "), items: g.items })),
  };
}
