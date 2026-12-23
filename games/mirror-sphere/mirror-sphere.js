"use strict";

/*
 * The page for Mirror Sphere. All the geometry lives in mirror-sphere-core.js;
 * this file only turns its traced path into an SVG picture and takes input.
 *
 * The 400 by 250 board holds the mirror circle, the vertical body line, an eye
 * handle that glides on that line and a spot handle that glides on the circle.
 * Red segments are the path the applet draws; grey ones are the radii it
 * draws at each bounce; a green dot marks the point where the path reaches the
 * body. Drag a handle with a pointer or focus it and use the arrow keys (Shift
 * for a bigger step). There is no win or loss: this is an illustration.
 */

(function () {
  const Core = MirrorSphereCore;
  const G = Core.geometry();
  const statusEl = document.getElementById("status");
  const heightEl = document.getElementById("height");
  const heightOut = document.getElementById("heightOut");
  const maxItEl = document.getElementById("maxIt");
  const normalsBox = document.getElementById("normalsBox");
  const newBtn = document.getElementById("newBtn");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /**
   * Shows a line under the board. `kind` is "win", "lose", "done" or nothing;
   * this illustration never ends, so no kind is passed and the record counts
   * a visit as explored when the page has been looked at.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const board = Geom.board(document.getElementById("board"));
  const grid = board.layer("grid");
  const normalsLayer = board.layer("normals");
  const raysLayer = board.layer("rays");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const mirror = board.circle(G.center, G.radius, "mirror", grid);
  const body = board.segment(G.bottom, G.top, "body", grid);
  const centreDot = board.point(G.center, "centre-dot", 3, dots);
  const hitDot = board.point(G.center, "hit-dot", 5.5, dots);
  const text = {
    C: board.label(G.center, "C", "point-label", 7, -8, labels),
    eye: board.label(state.head, "eye", "point-label", 8, 16, labels),
    spot: board.label(state.up, "look", "point-label", 8, -10, labels),
  };

  // The Java applet draws at most MaxIt segments and one radius per bounce.
  // Build the objects once and only change their endpoints, so a focused
  // handle keeps its focus across every redraw.
  const rays = [];
  const radii = [];
  function pool(list, count, cls, layer) {
    while (list.length < count) {
      list.push(board.segment(G.center, G.center, cls, layer));
    }
  }

  // Geom's clamp hook must return a point, not the whole position.
  const clampUp = (q) => Core.moveUp(state, q).up;
  const clampEye = (q) => Core.moveHead(state, q).head;
  const spot = board.handle("spot", state.up, {
    r: 8, step: 2, shift: 10, cls: "geom-handle spot-handle", layer: handlesLayer,
    label: "Mirror spot. Drag it around the circle, or focus it and use the arrow keys.",
    clamp: clampUp,
    onMove: (p) => { state = Core.moveUp(state, p); render(); },
  });
  const eye = board.handle("eye", state.head, {
    r: 8, step: 2, shift: 10, cls: "geom-handle eye-handle", layer: handlesLayer,
    label: "Eye on the vertical line. Drag it up or down, or focus it and use the arrow keys.",
    clamp: clampEye,
    onMove: (p) => { state = Core.moveHead(state, p); render(); },
  });

  function render() {
    const f = Core.trace(state);
    pool(rays, f.segments.length, "ray", raysLayer);
    pool(radii, state.showRadii ? f.radii.length : 0, "normal", normalsLayer);

    for (let i = 0; i < rays.length; i++) {
      const s = f.segments[i];
      const ok = !!s && Number.isFinite(s.to.x) && Number.isFinite(s.to.y);
      rays[i].show(ok);
      if (ok) rays[i].set(s.from, s.to);
    }
    for (let i = 0; i < radii.length; i++) {
      const s = f.radii[i];
      const ok = !!s && state.showRadii && Number.isFinite(s.to.x) && Number.isFinite(s.to.y);
      radii[i].show(ok);
      if (ok) radii[i].set(s.from, s.to);
    }

    const hasHit = !!f.hit && Number.isFinite(f.hit.x) && Number.isFinite(f.hit.y);
    hitDot.show(hasHit);
    if (hasHit) hitDot.set(f.hit);

    mirror.set(G.center, G.radius);
    body.set(G.bottom, G.top);
    spot.set(state.up);
    eye.set(state.head);
    text.eye.set(state.head);
    text.spot.set(state.up);

    const height = Math.round(100 * (1 - state.t));
    heightEl.value = String(height);
    heightOut.textContent = height + "%";
    maxItEl.value = String(state.maxIt);
    normalsBox.checked = state.showRadii;

    say(Core.describe(f));
    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  heightEl.addEventListener("input", () => {
    // The slider reads height from the bottom; the applet's parameter t is
    // measured from the top (DoubLine.CreateMidPoint weights Bottom by t).
    state = Core.setHeight(state, 1 - Number(heightEl.value) / 100);
    render();
  });
  maxItEl.addEventListener("change", () => {
    state = Core.setMaxIt(state, Number(maxItEl.value));
    render();
  });
  normalsBox.addEventListener("change", () => {
    state = Core.setShowRadii(state, normalsBox.checked);
    render();
  });
  newBtn.addEventListener("click", () => {
    state = Core.setAngle(state, Core.randomAngle(Math.random));
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
