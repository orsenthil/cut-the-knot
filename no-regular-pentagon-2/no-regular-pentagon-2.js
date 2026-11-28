"use strict";

/*
 * The page for No Regular Pentagon 2: drawing and input only. The geometry
 * lives in no-regular-pentagon-2-core.js. Three round handles A, B and C sit
 * on an SVG board in the applet's own 500-by-500 coordinates: drag one (or
 * focus it and use the arrow keys) and the pentagon, its five diagonals and
 * their golden-ratio crossings are rebuilt at once, as in the Java applet.
 * The checkbox replaces the applet's "Show names" checkbox.
 */

(function () {
  const Core = NoRegularPentagon2Core;
  const statusEl = document.getElementById("status");
  const readoutEl = document.getElementById("readout");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  const board = Geom.board(document.getElementById("board"));
  const fills = board.layer("fills");
  const guides = board.layer("guides");
  const edges = board.layer("edges");
  const dots = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const pentFill = board.polygon([], "pent-fill", fills);
  const pentagon = board.polygon([], "pent-outline", edges);
  const major = ["AD", "CE"].map(() => board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "diag-major", guides));
  const lmLine = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "diag-lm", guides);
  const minor = ["BD", "AC", "EB"].map(() => board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "diag-minor", guides));
  const markers = ["D", "E", "K", "L", "M", "N", "P"].map(() => board.point({ x: 0, y: 0 }, "cross-dot", 4, dots));
  const labelNames = ["A", "B", "C", "D", "E", "K", "L", "M", "N", "P"];
  const labels = labelNames.map((n) => board.label({ x: 0, y: 0 }, n, "point-label", 0, 0, labelsLayer));

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const fmt = (n) => n.toFixed(4);

  /**
   * Shows a line under the game. Without a kind this is just information;
   * "done" marks an illustration that has been explored (there is no win or
   * loss in this applet), which is how the player's record sees the result.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function setPolygon(shape, points) {
    if (points.every(finite)) shape.set(points).show(true);
    else shape.show(false);
  }

  function setSegment(shape, p, q) {
    if (finite(p) && finite(q)) shape.set(p, q).show(true);
    else shape.show(false);
  }

  function setLabel(shape, p, text, dx, dy) {
    if (!finite(p)) { shape.show(false); return; }
    shape.set(p, text, dx, dy).show(namesBox.checked);
  }

  function render() {
    const b = Core.construct(state);
    const pentagonPoints = [b.A, b.B, b.C, b.D, b.E];
    setPolygon(pentFill, pentagonPoints);
    setPolygon(pentagon, pentagonPoints);

    setSegment(major[0], b.A, b.D);
    setSegment(major[1], b.C, b.E);
    setSegment(lmLine, b.L, b.M);
    setSegment(minor[0], b.B, b.D);
    setSegment(minor[1], b.A, b.C);
    setSegment(minor[2], b.E, b.B);
    ["D", "E", "K", "L", "M", "N", "P"].forEach((name, i) => {
      const shape = markers[i];
      if (finite(b[name])) shape.set(b[name]).show(true);
      else shape.show(false);
    });

    // Names of the outer five are pushed away from the middle of the figure.
    const c = {
      x: pentagonPoints.reduce((s, p) => s + (finite(p) ? p.x : 0), 0) / 5,
      y: pentagonPoints.reduce((s, p) => s + (finite(p) ? p.y : 0), 0) / 5,
    };
    const offsets = { K: [-16, -10], L: [-18, 6], M: [14, -8], N: [0, -16], P: [0, 19] };
    labels.forEach((shape, i) => {
      const name = labelNames[i], p = b[name];
      if (!finite(p)) { shape.show(false); return; }
      if (i < 5) {
        const dx = p.x - c.x, dy = p.y - c.y, len = Math.hypot(dx, dy) || 1;
        setLabel(shape, p, name, (dx / len) * 16, (dy / len) * 16 + 5);
      } else {
        setLabel(shape, p, name, offsets[name][0], offsets[name][1]);
      }
    });

    handles.A.set(state.A);
    handles.B.set(state.B);
    handles.C.set(state.C);

    const checked = Core.verify(b);
    if (checked.ok) {
      const v = Object.fromEntries(Core.ratioClaims(b).map((claim) => [claim.name, claim.value]));
      readoutEl.textContent =
        `AD/AK = ${fmt(v["AD/AK"])}   ·   BD/BM = ${fmt(v["BD/BM"])}   ·   DE/LM = ${fmt(v["DE/LM"])}   ·   phi = ${fmt(Core.PHI)}`;
      say("A pentagon is built: each diagonal is parallel to a side and cut in the golden ratio.", "done");
    } else {
      readoutEl.textContent = "The three points are almost on one line, so the pentagon cannot be drawn.";
      say("Move A, B or C away from the straight line to build the pentagon.");
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const limit = (q) => ({ x: clamp(q.x, 25, 475), y: clamp(q.y, 25, 475) });
  const labelFor = (name) => `Point ${name}. Drag it, or focus it and use the arrow keys, to change the pentagon.`;
  const describe = (p) => `x ${Math.round(p.x)}, y ${Math.round(p.y)}`;
  const drag = (name) => (p) => { state = Core.move(state, name, p); render(); };

  const handles = {
    A: board.handle("A", state.A, { r: 13, step: 5, shift: 5, layer: handlesLayer, label: labelFor("A"), describe, clamp: limit, onMove: drag("A") }),
    B: board.handle("B", state.B, { r: 13, step: 5, shift: 5, layer: handlesLayer, label: labelFor("B"), describe, clamp: limit, onMove: drag("B") }),
    C: board.handle("C", state.C, { r: 13, step: 5, shift: 5, layer: handlesLayer, label: labelFor("C"), describe, clamp: limit, onMove: drag("C") }),
  };

  namesBox.addEventListener("change", render);
  resetBtn.addEventListener("click", () => { state = Core.start(); render(); });
  board.onTheme(render);

  render();
})();
