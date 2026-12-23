"use strict";

/*
 * The page for Pivot: drawing and input only; the construction lives in
 * pivot-core.js. Three corner handles A, B, C and three side handles D, E, F
 * drive the picture. The applet has no controls of its own; the two buttons
 * here only start a fresh random picture and mark the common point O. There
 * is no win or loss: the picture counts as explored after the first change.
 */

(function () {
  const Core = PivotCore;
  const statusEl = document.getElementById("status");
  const markBtn = document.getElementById("markBtn");
  const newBtn = document.getElementById("newBtn");
  const board = Geom.board("board");

  const layers = {
    sides: board.layer("sides"),
    spokes: board.layer("spokes"),
    circles: board.layer("circles"),
    centres: board.layer("centres"),
    pivot: board.layer("pivot"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the record's "done" marker, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const sideSegments = [0, 1, 2].map(() => board.segment(state.A, state.B, "triangle-side", layers.sides));
  const spokes = [0, 1, 2, 3, 4, 5].map(() =>
    board.segment(state.A, state.B, "spoke", layers.spokes));
  const circles = Core.CIRCLES.map((c) =>
    board.circle(state.A, 5, "pivot-circle circle-" + c.name, layers.circles));
  const centres = Core.CIRCLES.map(() => board.point(state.A, "circle-centre", 4, layers.centres));
  const pivotDot = board.point(state.A, "pivot-dot", 7, layers.pivot);
  const pivotHalo = board.circle(state.A, 13, "pivot-halo", layers.pivot);

  const offsets = {
    A: [-17, -12], B: [7, -12], C: [-5, 21],
    D: [7, -9], E: [-19, -8], F: [7, -8],
  };
  const labels = {};
  for (const name of Core.HANDLES) {
    labels[name] = board.label(state[name], name, "point-label",
      offsets[name][0], offsets[name][1], layers.labels);
  }
  const pivotLabel = board.label(state.A, "O", "pivot-label", 11, -10, layers.labels);

  // The applet tests side points before corners on a click, so side handles
  // are created last and sit on top.
  const handles = {};
  const cornerNames = Core.VERTEX_NAMES;
  for (const name of [...cornerNames, ...Core.SIDE_NAMES]) {
    const isSide = Core.SIDE_NAMES.includes(name);
    handles[name] = board.handle(name, state[name], {
      r: 12,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (isSide ? "side-handle" : "corner-handle"),
      layer: layers.handles,
      label: (isSide ? "Side point " : "Corner ") + name +
        ". Drag it, or focus it and use the arrow keys" +
        (isSide ? "; it stays on the side of the triangle" : ""),
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (p) => Core.clampPoint(p),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** A circle this large has left the board; the applet's oval is invisible. */
  function drawableCircle(circle) {
    return circle.finite && Number.isFinite(circle.radius) && circle.radius < 5 * Core.WIDTH;
  }

  function draw() {
    const g = Core.compute(state);
    Core.SIDES.forEach((side, i) => {
      sideSegments[i].set(g.points[side.first], g.points[side.second]);
    });
    let k = 0;
    for (const side of Core.SIDES) {
      spokes[k++].set(g.points[side.name], g.points[side.first]);
      spokes[k++].set(g.points[side.name], g.points[side.second]);
    }
    g.circles.forEach((circle, i) => {
      if (drawableCircle(circle)) circles[i].set(circle.center, circle.radius).show(true);
      else circles[i].set(state.A, 0).show(false); // never write NaN into an SVG attribute
      const centreOnBoard = Core.finite(circle.center) &&
        circle.center.x >= 0 && circle.center.x <= Core.WIDTH &&
        circle.center.y >= 0 && circle.center.y <= Core.HEIGHT;
      centres[i].set(centreOnBoard ? circle.center : state.A)
        .show(state.marks && circle.finite && centreOnBoard);
    });
    const found = !!g.pivot && Number.isFinite(g.pivot.x);
    pivotDot.set(g.pivot || state.A).show(state.marks && found);
    pivotHalo.set(g.pivot || state.A, 13).show(state.marks && found);
    pivotLabel.set(g.pivot || state.A).show(state.marks && found);
    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      labels[name].set(state[name]);
    }
  }

  function statusText(stateAfter) {
    const g = Core.compute(stateAfter);
    if (g.circles.some((c) => !c.finite)) {
      return "A side point has reached a corner, so one circle is no longer defined. Drag it back along its side.";
    }
    if (!g.pivot) {
      return "These three circles do not have a separate meeting point just now. Move a point a little.";
    }
    const x = Math.round(g.pivot.x), y = Math.round(g.pivot.y);
    return stateAfter.marks
      ? "The three circles meet again at the marked point O, near " + x + ", " + y + "."
      : "Three circles, one at each corner and its two side points, all meet at one more point near " +
        x + ", " + y + ".";
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    draw();
    markBtn.setAttribute("aria-pressed", String(state.marks));
    say(note || statusText(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That point has to stay inside the board.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  markBtn.addEventListener("click", () =>
    apply({ type: "marks" }, state.marks
      ? "The meeting point is hidden again."
      : "Marked the point where all three circles meet."));
  newBtn.addEventListener("click", () =>
    apply({ type: "reset" }, "A fresh triangle with three new points on its sides."));

  // SVG colours come from the site's tokens, so a theme flip needs no work;
  // redrawing keeps the saved position and each handle's focus in sync.
  board.onTheme(() => draw());
  render();
})();
