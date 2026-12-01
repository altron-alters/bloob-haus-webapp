/**
 * services renderer — pure function
 *
 * Input:  { heading, level, description, items, groups } from parser.parse()
 *         + settings object { id, bg, color, style }
 * Output: HTML string
 *
 * Three layouts:
 *   - flat (no groups): the original two-column WordPress layout, items as h3 rows.
 *   - grouped, default: one column per group, items as a plain list.
 *   - grouped, style=path: a timeline. A line runs through one stop per group; on phones
 *     it becomes a swipe deck (browser.js adds previous / next and a "1 / 4" counter).
 *
 * Headings are relative: the title renders at the level the author wrote (`##` → h2) and
 * group names one level below it. Every word is real markup at build time.
 *
 * bg / color parameters follow the shared color pair contract (see bg-color.js).
 *
 * Pure — no DOM, no file system, no side effects.
 */

import { resolveBg } from "../_utils/bg-color.js";

const clampLevel = (n) => Math.min(6, Math.max(1, n));

function titleBlock(heading, description, level) {
  const t = clampLevel(level);
  return `        <div class="services__title-text">
            <h${t} class="services__title section-title">${heading}</h${t}>
            <p class="services__text">${description}</p>
        </div>`;
}

function renderFlat(data, level) {
  const listItems = data.items.map((item) => `                <li><h3>${item}</h3></li>`).join("\n");
  return `    <div class="services__wrapper">
${titleBlock(data.heading, data.description, level)}
        <div class="services__list">
            <ul>
${listItems}
            </ul>
        </div>
    </div>`;
}

// itemCls: the stop / column element; base: the block its __name and __text belong to.
function groupHtml(g, level, itemCls, base) {
  const h = clampLevel(level + 1);
  const text = `<p class="${base}__text">${g.text || ""}</p>`;
  const items = g.items.map((i) => `<li>${i}</li>`).join("");
  return `<li class="${itemCls}"><h${h} class="${base}__name">${g.name}</h${h}>${text}<ul class="services__items">${items}</ul></li>`;
}

function renderGrouped(data, level, style) {
  if (style === "path") {
    const stops = data.groups.map((g) => groupHtml(g, level, "services-path__stop", "services-path")).join("\n");
    return `    <div class="services__wrapper services__wrapper--stacked">
${titleBlock(data.heading, data.description, level)}
        <ol class="services-path" style="--services-steps: ${data.groups.length}" tabindex="0">
${stops}
        </ol>
        <div class="services-path__nav" hidden>
            <button type="button" class="services-path__prev" aria-label="Previous step">&larr;</button>
            <span class="services-path__count" aria-live="polite"></span>
            <button type="button" class="services-path__next" aria-label="Next step">&rarr;</button>
        </div>
    </div>`;
  }
  const cols = data.groups.map((g) => groupHtml(g, level, "services-group", "services-group")).join("\n");
  return `    <div class="services__wrapper services__wrapper--stacked">
${titleBlock(data.heading, data.description, level)}
        <ul class="services-groups">
${cols}
        </ul>
    </div>`;
}

/**
 * @param {{ heading: string, level?: number, description: string, items: string[], groups?: object[] }} data
 * @param {{ id?: string, bg?: string, color?: string, style?: string }} settings
 * @returns {string} HTML string
 */
export function render(data, settings = {}) {
  const id = settings.id || "services";
  const { extraClass, style } = resolveBg(settings);
  const styleAttr = style ? ` style="${style}"` : "";
  const groups = data.groups || [];
  const level = data.level || 1;
  const layout = String(settings.style || "").trim().toLowerCase();
  const isPath = groups.length > 0 && layout === "path";
  const cls = `services${isPath ? " services--path" : groups.length ? " services--grouped" : ""}${extraClass}`;
  const inner = groups.length ? renderGrouped(data, level, isPath ? "path" : "") : renderFlat(data, level);

  return `<section class="${cls}" id="${id}"${styleAttr}>
${inner}
</section>`;
}
