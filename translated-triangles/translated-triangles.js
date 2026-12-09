"use strict";

/*
 * Translated Triangles: drawing and input only; the geometry is in
 * translated-triangles-core.js. One SVG board holds triangle ABC (corners
 * are draggable handles, and a fourth handle at the middle slides the whole
 * triangle, as in the applet), the midpoint triangle DEF, and, on request,
 * triangle S of the three incenters, triangle T of the three circumcenters,
 * and the circles they come from. Four checkboxes match the applet's:
 * Incenters, Circumcenters, names, hint (the circles). It is a demo: there is
 * nothing to win or lose, so the status line only says what is on screen.
 */

(() => {
  const Core = TranslatedTrianglesCore;
  const statusEl = document.getElementById("status");
  const incBox = document.getElementById("incBox");
  const circBox = document.getElementById("circBox");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  let state = Core.start(Math.random);

  const hintLayer = board.layer("hints");
  const edgeLayer = board.layer("edges");
  const triLayer = board.layer("centres");
  const markLayer = board.layer("marks");
  const nameLayer = board.layer("names");
  const handleLayer = board.layer("handles");

  const zero = { x: 0, y: 0 };
  const medial = board.polygon([zero, zero, zero], "tri-medial", edgeLayer);
  const outer = board.polygon([zero, zero, zero], "tri-abc", edgeLayer);
  const triS = board.polygon([zero, zero, zero], "tri-s", triLayer);
  const triT = board.polygon([zero, zero, zero], "tri-t", triLayer);
  const incCircles = [0, 1, 2].map(() => board.circle(zero, 1, "hint-circle hint-inc", hintLayer));
  const circCircles = [0, 1, 2].map(() => board.circle(zero, 1, "hint-circle hint-circ", hintLayer));
  const incDots = [0, 1, 2].map(() => board.point(zero, "dot-s", 4.2, markLayer));
  const circDots = [0, 1, 2].map(() => board.point(zero, "dot-t", 4.2, markLayer));
  const midDots = [0, 1, 2].map(() => board.point(zero, "dot-mid", 3.2, markLayer));
  const NAMES = ["A", "B", "C", "D", "E", "F"];
  const nameEls = NAMES.map((n) => board.label(zero, n, "pt-name", 0, 0, nameLayer));
  const sLabel = board.label(zero, "S", "tri-label tri-label-s", 0, 0, nameLayer);
  const tLabel = board.label(zero, "T", "tri-label tri-label-t", 0, 0, nameLayer);

  const describe = (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y);
  const handles = ["A", "B", "C"].map((name, i) =>
    board.handle(name, state.V[i], {
      r: 9,
      step: 4,
      shift: 14,
      cls: "geom-handle vertex-handle",
      layer: handleLayer,
      label: "Corner " + name + ". Drag it, or focus it and use the arrow keys",
      describe,
      clamp: Core.clampPoint,
      onMove: (p) => {
        state = Core.withVertex(state, i, p);
        render();
      },
    })
  );
  let lastCentre = null;
  const mover = board.handle("whole triangle", { x: 0, y: 0 }, {
    r: 7,
    step: 4,
    shift: 14,
    cls: "geom-handle move-handle",
    layer: handleLayer,
    label: "Middle of triangle ABC. Drag it, or focus it and use the arrow keys, to slide the whole triangle",
    describe,
    onMove: (p) => {
      if (lastCentre) state = Core.translate(state, p.x - lastCentre.x, p.y - lastCentre.y);
      render();
    },
  });

  const fmt = (n) => n.toFixed(1);

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** The point `d` units out from `c` through `p`, for placing a name outside a corner. */
  function away(p, c, d) {
    const dx = p.x - c.x, dy = p.y - c.y, len = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dx / len) * d, y: p.y + (dy / len) * d + 5 };
  }

  function render() {
    const g = Core.compute(state);
    const V = state.V;
    const showInc = incBox.checked && !!g.inc;
    const showCirc = circBox.checked && !!g.circ;
    const centre = { x: (V[0].x + V[1].x + V[2].x) / 3, y: (V[0].y + V[1].y + V[2].y) / 3 };
    lastCentre = centre;

    for (let i = 0; i < 3; i++) handles[i].set(V[i]);
    mover.set(centre);

    outer.set(V);
    medial.set(g.M);
    for (let i = 0; i < 3; i++) midDots[i].set(g.M[i]);

    triS.set(g.inc || [zero, zero, zero]).show(showInc);
    triT.set(g.circ || [zero, zero, zero]).show(showCirc);
    for (let i = 0; i < 3; i++) {
      incDots[i].set(g.inc ? g.inc[i] : zero).show(showInc);
      circDots[i].set(g.circ ? g.circ[i] : zero).show(showCirc);
      incCircles[i].set(g.inc ? g.inc[i] : zero, g.inradii[i]).show(hintBox.checked && showInc);
      circCircles[i].set(g.circ ? g.circ[i] : zero, g.circumradii[i]).show(hintBox.checked && showCirc);
    }

    const names = namesBox.checked;
    const points = [V[0], V[1], V[2], g.M[0], g.M[1], g.M[2]];
    for (let i = 0; i < 6; i++) {
      const at = i < 3 ? away(points[i], centre, 17) : away(points[i], centre, 12);
      nameEls[i].set(at, undefined, 0, 0).show(names);
    }
    const sc = showInc ? Core.triangleCentre(g.inc) : null;
    const tc = showCirc ? Core.triangleCentre(g.circ) : null;
    sLabel.set(sc ? { x: sc.x, y: sc.y + 4 } : zero, undefined, 0, 0).show(names && showInc);
    tLabel.set(tc ? { x: tc.x, y: tc.y + 4 } : zero, undefined, 0, 0).show(names && showCirc);

    let message;
    if (g.flat) {
      message = "The three corners are on one line, so the triangle is flat and has no incenters or circumcenters. Drag a corner away from that line.";
    } else if (!showInc && !showCirc) {
      message = "Tick Incenters and Circumcenters to see the triangle S of incenters and the triangle T of circumcenters.";
    } else if (showInc && showCirc) {
      const s = Core.sides(g.inc).map(fmt).join(", ");
      const sh = Core.shift(g);
      const same = Math.hypot(sh.x, sh.y) < 0.05;
      message = "S and T have the same sides (" + s + "), parallel and in the same direction. " +
        (same ? "Here they sit exactly on top of each other: this triangle is equilateral." :
          "T is S slid " + fmt(Math.hypot(sh.x, sh.y)) + " units; they only coincide for an equilateral triangle.");
    } else if (showInc) {
      message = "S, the incenters of AEF, BFD and CDE, has sides " + Core.sides(g.inc).map(fmt).join(", ") + ": half of the sides of ABC.";
    } else {
      message = "T, the circumcenters of AEF, BFD and CDE, has sides " + Core.sides(g.circ).map(fmt).join(", ") + ": half of the sides of ABC.";
    }
    say(message);

    if (window.Track) window.Track.state(state);
  }

  [incBox, circBox, namesBox, hintBox].forEach((b) => b.addEventListener("change", render));
  resetBtn.addEventListener("click", () => {
    state = Core.start(Math.random);
    render();
  });

  board.onTheme(render);
  render();
})();
