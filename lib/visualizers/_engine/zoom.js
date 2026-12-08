/**
 * Look closer (Leon, 2026-12-08: "objects are objects"). Two fingers on an object enlarge it in
 * place and move it with the fingers; once it is large, one finger is enough to move it around
 * ("so i can move the object to look at different things"), and putting a second finger back
 * carries on from there. The page stays where it is. Lifting the last finger springs it back.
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
const centre = (pts) => (pts.length > 1 ? { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 } : pts[0]);
const gap = (pts) => Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;

/**
 * Where the fingers have taken the object since they took hold. `from` is how it was then: its
 * size, and where its top-left corner sat (x, y, from its own box's corner). `start` and `now`
 * are one or two finger points, also from the box's corner. Two fingers spread it (by how far
 * they moved apart, within 1 to 4 times); one or two move it. Whatever was under the fingers
 * stays under them. Pure.
 */
export function followFingers(from, start, now) {
  const c0 = centre(start), c1 = centre(now);
  const scale = clamp(from.scale * (start.length > 1 && now.length > 1 ? gap(now) / gap(start) : 1));
  const held = { x: (c0.x - from.x) / from.scale, y: (c0.y - from.y) / from.scale }; // the object's own point under the fingers
  return { scale, x: c1.x - scale * held.x, y: c1.y - scale * held.y };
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
  let now = { scale: 1, x: 0, y: 0 }, box = null;
  let hold = null, glass = null, gesture = null, backTimer = 0, setPosition = false;
  const tell = (active) => obj.dispatchEvent(new CustomEvent("bloob:zoom", { detail: { scale: now.scale, active } }));
  const show = () => {
    part.style.transform = `translate(${+now.x.toFixed(1)}px, ${+now.y.toFixed(1)}px) scale(${+now.scale.toFixed(3)})`;
    tell(true);
  };
  const large = () => part.classList.contains("bh-zooming") && !part.classList.contains("bh-zoom-return");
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
    part.style.transformOrigin = "0 0";
    now = { scale: 1, x: 0, y: 0 };
  }
  function end() {
    if (!large()) return;
    hold = null; gesture = null; stopGlass();
    now = { scale: 1, x: 0, y: 0 };
    part.classList.add("bh-zoom-return");
    part.style.transform = "";
    backTimer = setTimeout(() => {
      part.classList.remove("bh-zooming", "bh-zoom-return");
      part.style.transformOrigin = "";
      if (setPosition) part.style.position = "";
      tell(false);
    }, reduceMotion() ? 0 : ZOOM.back);
  }

  // Fingers. Two take hold; while it is large one is enough; each time a finger lands or lifts
  // the hold starts again from where the object is, so nothing jumps.
  const fingers = (e) => [...e.touches].filter((t) => part.contains(t.target)).slice(0, 2).map((t) => ({ x: t.clientX - box.left, y: t.clientY - box.top }));
  part.style.touchAction ||= "pan-x pan-y"; // one finger still scrolls the page; two are this object's
  part.addEventListener("touchstart", (e) => {
    if (e.bloobZoomTaken) return; // a nested object's part already took these fingers
    if (!hold) {
      if ([...e.touches].filter((t) => part.contains(t.target)).length < 2) return;
      stopGlass();
      begin();
      show();
    }
    e.bloobZoomTaken = true;
    e.preventDefault();
    hold = { from: { ...now }, start: fingers(e) };
  }, { passive: false });
  part.addEventListener("touchmove", (e) => {
    if (!hold) return;
    e.preventDefault();
    const p = fingers(e);
    if (p.length !== hold.start.length) return;
    now = followFingers(hold.from, hold.start, p);
    show();
  }, { passive: false });
  const lift = (e) => {
    if (!hold) return;
    const p = fingers(e);
    if (!p.length) return end();
    hold = { from: { ...now }, start: p };
  };
  part.addEventListener("touchend", lift);
  part.addEventListener("touchcancel", lift);

  // A trackpad: the magnifying glass. The object's point that sits under the pointer at its
  // normal size is the one under the pointer when large, so moving the pointer looks around it.
  const aim = (cx, cy) => {
    const p = { x: Math.min(box.width, Math.max(0, cx - box.left)), y: Math.min(box.height, Math.max(0, cy - box.top)) };
    now = { scale: now.scale, x: p.x * (1 - now.scale), y: p.y * (1 - now.scale) };
  };
  const away = (e) => e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
  const onMove = (e) => { if (away(e)) end(); else { aim(e.clientX, e.clientY); show(); } };
  const onKey = (e) => { if (e.key === "Escape") end(); };
  const onWheel = (e) => { if (!e.ctrlKey) end(); };
  function startGlass() {
    if (glass) return;
    begin();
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
    if (!e.ctrlKey || hold) return; // a plain scroll belongs to the page
    e.preventDefault();
    startGlass();
    now.scale = wheelScale(now.scale, e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY);
    aim(e.clientX, e.clientY);
    show();
    if (now.scale === ZOOM.min) end();
  }, { passive: false });
  // Safari: gesture events instead of ctrl + wheel on a Mac; on a phone they come with the touches.
  part.addEventListener("gesturestart", (e) => {
    e.preventDefault();
    if (hold) return;
    startGlass();
    gesture = { from: now.scale };
    aim(e.clientX, e.clientY);
  });
  part.addEventListener("gesturechange", (e) => {
    e.preventDefault();
    if (hold || !gesture) return;
    now.scale = clamp(gesture.from * e.scale);
    aim(e.clientX, e.clientY);
    show();
  });
  part.addEventListener("gestureend", (e) => {
    e.preventDefault();
    if (!hold && gesture) end();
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
