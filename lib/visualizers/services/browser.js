/**
 * Services — runtime behavior only (markup comes from renderer.js at build time).
 *
 * style=path on phones is a CSS scroll-snap deck. This adds previous / next buttons, a
 * "1 / 4" counter and arrow keys. Without this script the deck still swipes and every
 * word is on the page.
 */

function initPath(path) {
  const nav = path.parentElement.querySelector(".services-path__nav");
  if (!nav) return;
  const prev = nav.querySelector(".services-path__prev");
  const next = nav.querySelector(".services-path__next");
  const count = nav.querySelector(".services-path__count");
  const stops = Array.from(path.querySelectorAll(".services-path__stop"));
  if (!stops.length) return;
  nav.hidden = false;

  const current = () => {
    const x = path.scrollLeft;
    let best = 0;
    let dist = Infinity;
    stops.forEach((s, i) => {
      const d = Math.abs(s.offsetLeft - stops[0].offsetLeft - x);
      if (d < dist) { dist = d; best = i; }
    });
    return best;
  };
  const sync = () => {
    const k = current();
    count.textContent = `${k + 1} / ${stops.length}`;
    prev.disabled = k === 0;
    next.disabled = k === stops.length - 1;
  };
  const go = (d) => {
    const k = Math.max(0, Math.min(stops.length - 1, current() + d));
    path.scrollTo({ left: stops[k].offsetLeft - stops[0].offsetLeft, behavior: "smooth" });
  };

  prev.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  path.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
  });
  path.addEventListener("scroll", () => requestAnimationFrame(sync), { passive: true });
  sync();
}

document.querySelectorAll(".services-path").forEach(initPath);
