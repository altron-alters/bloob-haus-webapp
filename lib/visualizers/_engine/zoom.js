/**
 * Look closer (Leon, 2026-12-08: "objects are objects"). Two fingers on an object enlarge it in
 * place and move it with the fingers; the page stays where it is; letting go springs it back.
 * On a computer a trackpad pinch (ctrl + wheel, or Safari's gesture events) does the same. There
 * is no letting go on a trackpad, so the enlarged object follows the pointer like a magnifying
 * glass and springs back when the pointer leaves it, on a click, a plain scroll or Escape (Safari
 * also when the fingers lift).
 *
 *   the part that grows   the object's own [data-bloob-zoom] element, else its closed part
 *   opting out            data-bloob-zoom="off" (a shape that uses two fingers itself, a map)
 *   what the object hears bloob:zoom { scale, active }, on every change and once more with
 *                         { scale: 1, active: false } when it is back, so a canvas can hold
 *                         still and draw sharper while it is looked at
 *
 * Only the object grows: the browser's own pinch zoom still works everywhere else on the page.
 * Browser only, except the two pure helpers.
 */
export const ZOOM = { min: 1, max: 4, back: 380 };

const clamp = (s) => Math.min(ZOOM.max, Math.max(ZOOM.min, s));
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) || 1;

/**
 * Where two fingers have taken the object since they landed: how much larger (by how far they
 * spread, within 1 to 4 times), how far it moved (with their midpoint), and the point it grows
 * about (their first midpoint, in page coordinates). Pure.
 */
export function pinchTransform(start, now) {
  const m0 = mid(start[0], start[1]);
  const m1 = mid(now[0], now[1]);
  return { scale: clamp(gap(now[0], now[1]) / gap(start[0], start[1])), x: m1.x - m0.x, y: m1.y - m0.y, origin: m0 };
}

/** The size after one trackpad pinch step (a wheel deltaY in pixels; a mouse notch is capped). Pure. */
export function wheelScale(scale, deltaY) {
  const d = Math.max(-25, Math.min(25, deltaY));
  return clamp(scale * Math.exp(-d * 0.01));
}

const reduceMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
// An element that belongs to this object, not to an object nested inside it.
const own = (obj, sel) => [...obj.querySelectorAll(sel)].find((el) => el.closest(".bloob-object") === obj);

function zoomable(obj, part) {
  let scale = 1, x = 0, y = 0, origin = { x: 0, y: 0 }, box = null;
  let pinch = null, glass = null, gesture = null, backTimer = 0, setPosition = false;
  const tell = (active) => obj.dispatchEvent(new CustomEvent("bloob:zoom", { detail: { scale, active } }));
  const show = () => {
    part.style.transformOrigin = `${origin.x}px ${origin.y}px`;
    part.style.transform = `translate(${+x.toFixed(1)}px, ${+y.toFixed(1)}px) scale(${+scale.toFixed(3)})`;
    tell(true);
  };
  // Lifted over the page while it is large; its own box, measured at its normal size.
  function begin() {
    clearTimeout(backTimer);
    part.classList.remove("bh-zoom-return");
    part.style.transform = "";
    box = part.getBoundingClientRect();
    if (!part.classList.contains("bh-zooming")) {
      setPosition = getComputedStyle(part).position === "static";
      if (setPosition) part.style.position = "relative";
      part.classList.add("bh-zooming");
    }
    scale = 1; x = 0; y = 0;
  }
  function end() {
    if (!part.classList.contains("bh-zooming") || part.classList.contains("bh-zoom-return")) return;
    pinch = null; gesture = null; stopGlass();
    scale = 1; x = 0; y = 0;
    part.classList.add("bh-zoom-return");
    part.style.transform = "";
    backTimer = setTimeout(() => {
      part.classList.remove("bh-zooming", "bh-zoom-return");
      part.style.transformOrigin = "";
      if (setPosition) part.style.position = "";
      tell(false);
    }, reduceMotion() ? 0 : ZOOM.back);
  }

  // Two fingers.
  const points = (e) => [...e.touches].filter((t) => part.contains(t.target)).slice(0, 2).map((t) => ({ x: t.clientX, y: t.clientY }));
  part.style.touchAction ||= "pan-x pan-y"; // one finger still scrolls; two are this object's
  part.addEventListener("touchstart", (e) => {
    const p = points(e);
    if (p.length < 2 || e.bloobZoomTaken) return;
    e.bloobZoomTaken = true; // a nested object's part already took this pinch
    e.preventDefault();
    stopGlass();
    begin();
    pinch = p;
    const m = mid(p[0], p[1]);
    origin = { x: m.x - box.left, y: m.y - box.top };
    show();
  }, { passive: false });
  part.addEventListener("touchmove", (e) => {
    if (!pinch) return;
    e.preventDefault();
    const p = points(e);
    if (p.length < 2) return;
    ({ scale, x, y } = pinchTransform(pinch, p));
    show();
  }, { passive: false });
  const lift = (e) => { if (pinch && points(e).length < 2) end(); };
  part.addEventListener("touchend", lift);
  part.addEventListener("touchcancel", lift);

  // A trackpad: the magnifying glass.
  const aim = (cx, cy) => {
    origin = { x: Math.min(box.width, Math.max(0, cx - box.left)), y: Math.min(box.height, Math.max(0, cy - box.top)) };
  };
  const away = (e) => e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
  const onMove = (e) => { if (away(e)) end(); else { aim(e.clientX, e.clientY); show(); } };
  const onKey = (e) => { if (e.key === "Escape") end(); };
  const onWheel = (e) => { if (!e.ctrlKey) end(); };
  function startGlass(cx, cy) {
    if (glass) return;
    begin();
    aim(cx, cy);
    glass = true;
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerdown", end);
    document.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });
  }
  function stopGlass() {
    if (!glass) return;
    glass = null;
    document.removeEventListener("pointermove", onMove);
    document.removeEventListener("pointerdown", end);
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("wheel", onWheel);
  }
  part.addEventListener("wheel", (e) => {
    if (!e.ctrlKey || pinch) return; // a plain scroll belongs to the page
    e.preventDefault();
    startGlass(e.clientX, e.clientY);
    scale = wheelScale(scale, e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY);
    aim(e.clientX, e.clientY);
    show();
    if (scale === ZOOM.min) end();
  }, { passive: false });
  // Safari: gesture events instead of ctrl + wheel on a Mac; on a phone they come with the touches.
  part.addEventListener("gesturestart", (e) => {
    e.preventDefault();
    if (pinch) return;
    startGlass(e.clientX, e.clientY);
    gesture = { from: scale };
  });
  part.addEventListener("gesturechange", (e) => {
    e.preventDefault();
    if (pinch || !gesture) return;
    scale = clamp(gesture.from * e.scale);
    show();
  });
  part.addEventListener("gestureend", (e) => {
    e.preventDefault();
    if (!pinch && gesture) end();
  });
}

/** Lets every object on the page be looked at closer. */
export function startZoom(root = document) {
  root.querySelectorAll(".bloob-object").forEach((obj) => {
    if (obj.dataset.zoomWatched != null) return;
    obj.dataset.zoomWatched = "";
    const part = own(obj, "[data-bloob-zoom]") || own(obj, ".bloob-object__closed");
    if (part && part.dataset.bloobZoom !== "off") zoomable(obj, part);
  });
}
