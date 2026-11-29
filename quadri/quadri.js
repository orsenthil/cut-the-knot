"use strict";

/*
 * The page for Quadri: drawing and input only. The construction lives in
 * quadri-core.js. Four focusable handles A-D move the four lines; the eight
 * grey lines run from each handle to the diagonal crossings E and F, red lines
 * are the three diagonals, and the blue segment joins the three midpoints.
 * Hint #1 adds V, H and the parallelograms of the first proof; Hint #2 adds
 * the triangle PQR and the medial triangle of the second proof.
 *
 * There is no win or loss. A picture counts as explored after the first
 * change, and every redraw saves the plain position for the tutor.
 */

(function () {
  const Core = QuadriCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const width = Core.WIDTH, height = Core.HEIGHT;

  const layers = {
    construction: board.layer("construction"),
    hints: board.layer("hints"),
    main: board.layer("main"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** The status line is also how the player's record sees a finished play. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const quadLines = Array.from({ length: 8 }, () => board.line(state.A, state.B, "ql", layers.construction));
  const sides = board.polygon([state.A, state.B, state.C, state.D], "side", layers.main);
  const diagonals = Array.from({ length: 3 }, () => board.line(state.A, state.B, "diag", layers.main));
  const midLines = Array.from({ length: 2 }, () => board.segment(state.A, state.B, "mid-line", layers.main));

  const h1Lines = Array.from({ length: 8 }, () => board.line(state.A, state.B, "hint-line", layers.hints));
  const h1Joins = Array.from({ length: 4 }, () => board.line(state.A, state.B, "hint-join", layers.hints));
  const h2Lines = Array.from({ length: 6 }, () => board.line(state.A, state.B, "hint-line", layers.hints));
  const h2Joins = Array.from({ length: 12 }, () => board.line(state.A, state.B, "hint-join", layers.hints));
  const medial = Array.from({ length: 3 }, () => board.segment(state.A, state.B, "medial", layers.hints));

  function dot(cls, r) {
    return board.point(state.A, cls, r, layers.dots);
  }
  const crossDots = [dot("cross-dot", 6), dot("cross-dot", 6)];
  const midDots = [dot("mid-dot", 7), dot("mid-dot", 7), dot("mid-dot", 7)];
  const h1Dots = [dot("aux-dot", 6), dot("aux-dot", 6)];
  const h2Dots = [dot("aux-dot", 5), dot("aux-dot", 5), dot("aux-dot", 5)];

  const labelNames = ["A", "B", "C", "D", "E", "F", "M", "K", "L", "V", "H", "P", "Q", "R"];
  const labelOffsets = {
    A: [-16, -12], B: [-3, -14], C: [8, -10], D: [-16, 18],
    E: [8, -8], F: [8, -8], M: [8, -8], K: [8, 16], L: [8, -8],
    V: [8, -8], H: [8, 16], P: [8, -8], Q: [8, -8], R: [8, -8],
  };
  const labels = {};
  for (const name of labelNames) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 15,
      step: 4,
      shift: 5,
      cls: "geom-handle corner-handle",
      layer: layers.handles,
      label: "Corner " + name + ". Drag it, or focus it and use the arrow keys; hold Shift for a bigger step.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p },
        which + " moved to (" + Math.round(p.x) + ", " + Math.round(p.y) +
        "). The three red midpoints still line up on the blue segment."),
    });
  }

  const btnHint1 = document.getElementById("hint1Btn");
  const btnHint2 = document.getElementById("hint2Btn");
  const btnNames = document.getElementById("namesBtn");

  function visible(p) {
    return Core.finite(p) && p.x >= -10 && p.x <= width + 10 && p.y >= -10 && p.y <= height + 10;
  }

  function setLine(shape, line, show) {
    shape.set(line.a, line.b).show(show && Core.finite(line.a) && Core.finite(line.b));
  }

  function setDot(shape, p, show) {
    shape.set(p).show(show && visible(p));
  }

  function setLabel(name, p, show) {
    labels[name].set(visible(p) ? p : state.A).show(show && visible(p));
  }

  /** Rebuild every drawn object from the plain position; no nodes are replaced. */
  function draw() {
    const g = Core.compute(state);
    const p = g.points;

    g.quadLines.forEach((line, i) => setLine(quadLines[i], line, true));
    sides.set([p.A, p.B, p.C, p.D]);
    g.diagonals.forEach((line, i) => setLine(diagonals[i], line, true));
    g.midLines.forEach((line, i) => setLine(midLines[i], line, true));

    g.hint1.parallels.forEach((line, i) => setLine(h1Lines[i], line, state.hint1));
    g.hint1.connectors.forEach((line, i) => setLine(h1Joins[i], line, state.hint1));
    g.hint2.parallels.forEach((item, i) => {
      setLine(h2Lines[i], item.main, state.hint2);
      item.joins.forEach((line, j) => setLine(h2Joins[i * 2 + j], line, state.hint2));
    });
    g.hint2.medial.forEach((line, i) => setLine(medial[i], line, state.hint2));

    setDot(crossDots[0], p.E, true);
    setDot(crossDots[1], p.F, true);
    ["M", "K", "L"].forEach((name, i) => setDot(midDots[i], p[name], true));
    setDot(h1Dots[0], p.V, state.hint1);
    setDot(h1Dots[1], p.H, state.hint1);
    ["P", "Q", "R"].forEach((name, i) => setDot(h2Dots[i], p[name], state.hint2));

    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      setLabel(name, p[name], state.names);
    }
    for (const name of ["E", "F", "M", "K", "L"]) setLabel(name, p[name], state.names);
    for (const name of ["V", "H"]) setLabel(name, p[name], state.names && state.hint1);
    for (const name of ["P", "Q", "R"]) setLabel(name, p[name], state.names && state.hint2);
  }

  function statusText() {
    const g = Core.compute(state);
    if (!Core.finite(g.points.E) || !Core.finite(g.points.F)) {
      return "Two opposite sides are parallel, so a crossing has left the picture. " +
        "Move a corner to bring it back; the midpoints that remain still line up.";
    }
    return "The red midpoints M, K and L stay on one blue line. Press Hint #1 or Hint #2 " +
      "to see how each proof builds it.";
  }

  /** Redraw, speak the picture and save the plain position for the tutor. */
  function render(note) {
    draw();
    btnHint1.setAttribute("aria-pressed", String(state.hint1));
    btnHint2.setAttribute("aria-pressed", String(state.hint2));
    btnNames.setAttribute("aria-pressed", String(state.names));
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      say("That move is not allowed here.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  btnHint1.addEventListener("click", () => apply({ type: "option", name: "hint1", value: !state.hint1 },
    state.hint1
      ? "Hint #1 off: only the four lines, three diagonals and midpoints are shown."
      : "Hint #1 on: V completes parallelogram VBCD and H completes parallelogram FHEC; " +
        "the midpoints of CV, CH and CA line up."));
  btnHint2.addEventListener("click", () => apply({ type: "option", name: "hint2", value: !state.hint2 },
    state.hint2
      ? "Hint #2 off: the triangle and its medial triangle are hidden."
      : "Hint #2 on: P, Q and R form a triangle whose sides pass through K, L and M; " +
        "the three ratios multiply to one."));
  btnNames.addEventListener("click", () => apply({ type: "option", name: "names", value: !state.names },
    state.names ? "Names off: the picture is unlabelled, as in the original applet."
      : "Names on: E, F, M, K, L and the helper points are labelled."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the starting quadrilateral; the two hints and the names stay as you set them."));

  // Class colours come from the site's CSS tokens; redrawing keeps focus and
  // the saved position in sync when the theme changes.
  board.onTheme(() => draw());
  render();
})();
