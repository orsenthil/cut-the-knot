"use strict";

/*
 * The page for PythagoreanSegmentDivision: drawing and input only. The core
 * builds the two circles, their intersections E and D, the projection P and
 * the dots that mark AC in N equal steps; this file turns that plain data into
 * SVG. A and B are focusable Geom handles and stay level, as in the applet's
 * mouse drags. The N spinner and the two Show boxes are the applet's options;
 * Reset is an addition. There is no win or loss: the picture is "done" after
 * the first change.
 */

(function () {
  const Core = PythagoreanSegmentDivisionCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const nOut = document.getElementById("nOut");
  const minusBtn = document.getElementById("minusBtn");
  const plusBtn = document.getElementById("plusBtn");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const layers = {
    circles: board.layer("circles"),
    guides: board.layer("guides"),
    hint: board.layer("hint"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  const origin = { x: 0, y: 0 };
  const circleAB = board.circle(origin, 1, "circle-ab", layers.circles);
  const circleAC = board.circle(origin, 1, "circle-ac", layers.circles);
  const diameter = board.line(origin, origin, "diameter", layers.guides);
  const chord = board.segment(origin, origin, "chord", layers.guides);
  const hintLines = [0, 1].map(() => board.segment(origin, origin, "hint-line", layers.hint));
  const ticks = Array.from({ length: Core.MAX_N + 1 }, () =>
    board.segment(origin, origin, "tick", layers.hint));

  const dotOffsets = { P: [0, 0], E: [0, 0], D: [0, 0] };
  const divisionDots = Array.from({ length: Core.MAX_N - 1 }, () =>
    board.point(origin, "division-dot", 3.2, layers.dots));
  const specialDots = Object.keys(dotOffsets).map((name) =>
    board.point(origin, "special-dot", 4.4, layers.dots));

  const labelOffsets = { A: [-16, -9], B: [-4, -10], C: [6, -9], P: [6, 16], E: [7, -6] };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(origin, name, "point-label", dx, dy, layers.labels);
  }

  const clamp = (q) => Core.clampPoint(q);
  const describe = (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".";
  const onMove = (p, name) => apply({ type: "point", name, point: p });
  const handles = {
    A: board.handle("A", state.A, { r: 10, step: 3, shift: 12, clamp, describe, onMove,
      layer: layers.handles,
      label: "Point A. Drag it, or focus it and use the arrow keys; Shift takes bigger steps." }),
    B: board.handle("B", state.B, { r: 10, step: 3, shift: 12, clamp, describe, onMove,
      layer: layers.handles,
      label: "Point B. Drag it, or focus it and use the arrow keys; Shift takes bigger steps." }),
  };

  /** A little cross-stroke across a segment, as the applet's LineID.Mark does. */
  function tickAt(shape, p, q, size) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const length = Math.hypot(dx, dy) || 1;
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    const ux = (-dy / length) * size, uy = (dx / length) * size;
    shape.set({ x: mx - ux, y: my - uy }, { x: mx + ux, y: my + uy }).show(true);
  }

  function visible(p) {
    return Core.finite(p) && p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT;
  }

  function draw() {
    const g = Core.compute(state);
    if (!g) return;

    circleAB.set(g.circleAB.c, g.circleAB.r);
    circleAC.set(g.circleAC.c, g.circleAC.r);
    diameter.set(g.A, g.C);
    if (g.E && g.D && g.finiteGeometry) {
      chord.set(g.E, g.D).show(true);
    } else {
      chord.show(false);
    }

    // Hint: the two sides of the big right triangle AEC and one tick per equal
    // stretch A->B->...->C, plus the tick that says AE has the same length.
    const marks = [g.A, g.B, ...g.dots];
    const drawn = !!g.E && g.finiteGeometry;
    if (state.hint && drawn) {
      hintLines[0].set(g.E, g.A).show(true);
      hintLines[1].set(g.E, g.C).show(true);
      tickAt(ticks[0], g.A, g.E, 4);
      for (let i = 0; i < marks.length - 1; i++) tickAt(ticks[i + 1], marks[i], marks[i + 1], 4);
    } else {
      hintLines.forEach((s) => s.show(false));
    }
    ticks.forEach((t, i) => {
      if (!state.hint || !drawn || i >= marks.length) t.show(false);
    });

    for (let i = 0; i < Core.MAX_N - 1; i++) {
      if (i < g.dots.length) divisionDots[i].set(g.dots[i]).show(true);
      else divisionDots[i].show(false);
    }
    const specials = { P: g.P, E: g.E, D: g.D };
    Object.keys(dotOffsets).forEach((name, i) => {
      const p = specials[name];
      specialDots[i].set(p || origin).show(state.hint && visible(p));
    });

    const named = { A: g.A, B: g.B, C: g.C, P: g.P, E: g.E };
    for (const name of Object.keys(labels)) {
      const p = named[name];
      labels[name].set(p || origin).show(state.names && visible(p));
    }
    handles.A.set(state.A);
    handles.B.set(state.B);
  }

  function statusText() {
    const g = Core.compute(state);
    const f = Core.facts(state);
    if (!g || !f || !g.finiteGeometry) return "Move A and B apart to draw the two circles.";
    if (state.n * g.AB / 2 <= 1) {
      return "A and B are within a pixel: the applet's circle intersection collapses, so E = D = P = A. Spread them apart to see the division.";
    }
    let text = "N = " + state.n + ": AC = " + f.AC.toFixed(1) + " = " + state.n + " × AB, so AP = AB/N = " +
      f.AP.toFixed(2) + ". E and D share the same point P on AB.";
    if (state.B.x < state.A.x) {
      text += " B is now left of A, so C stays to the right but B is no longer a marked step on AC.";
    }
    return text;
  }

  function updateControls() {
    nOut.value = "N = " + state.n;
    minusBtn.setAttribute("aria-label", "Use one less part, N = " + state.n);
    plusBtn.setAttribute("aria-label", "Use one more part, N = " + state.n);
    namesBox.checked = state.names;
    hintBox.checked = state.hint;
  }

  /** Redraw, speak what changed and save the position for the record. */
  function render(note) {
    const g = Core.compute(state);
    draw();
    updateControls();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state({
      A: state.A, B: state.B, n: state.n, names: state.names, hint: state.hint,
      C: g && g.C, E: g && g.E, D: g && g.D, P: g && g.P,
      AB: g && g.AB, AP: g && g.AP,
    });
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render(note);
    return true;
  }

  minusBtn.addEventListener("click", () => {
    if (state.n <= Core.MIN_N) say("The applet allows N from 2 to 20.", Core.result(state));
    else apply({ type: "n", value: state.n - 1 });
  });
  plusBtn.addEventListener("click", () => {
    if (state.n >= Core.MAX_N) say("The applet allows N from 2 to 20.", Core.result(state));
    else apply({ type: "n", value: state.n + 1 });
  });
  namesBox.addEventListener("change", () => apply({ type: "names", value: namesBox.checked }));
  hintBox.addEventListener("change", () => apply({ type: "hint", value: hintBox.checked }));
  resetBtn.addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening picture. Drag A or B to explore it again."));

  board.onTheme(() => draw());
  render();
})();
