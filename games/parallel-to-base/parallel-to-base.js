"use strict";

/*
 * The page for Two Circles on Angle Bisector: drawing and input only; the
 * geometry is in parallel-to-base-core.js. Four focusable handles A, B, C and P
 * drive the picture. P is projected back onto the angle bisector after every
 * move, and moving a triangle vertex carries P to the same point of the new
 * bisector, exactly as the applet's RestrictToLine and GetUpcircle(null) do.
 * There is no win or loss: the first change marks the illustration explored.
 */

(function () {
  const Core = ParallelToBaseCore;
  const statusEl = document.getElementById("status");
  const namesBtn = document.getElementById("namesBtn");
  const hintBtn = document.getElementById("hintBtn");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    circles: board.layer("circles"),
    sides: board.layer("sides"),
    tangents: board.layer("tangents"),
    chords: board.layer("chords"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the record's "done" marker in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const at = state.A;
  const sides = {
    AB: board.segment(at, state.B, "side side-ab", layers.sides),
    AC: board.segment(at, state.C, "side side-ac", layers.sides),
    BC: board.segment(state.B, state.C, "base side-base", layers.sides),
  };
  const bisector = board.line(at, at, "bisector", layers.guides);
  const centerLines = [0, 1].map(() => board.segment(at, at, "center-line", layers.guides));
  const circles = {
    incircle: board.circle(at, 10, "circle circle-incircle", layers.circles),
    up: board.circle(at, 10, "circle circle-up", layers.circles),
    mongrel: board.circle(at, 10, "circle circle-mongrel", layers.circles),
    mongrelest: board.circle(at, 10, "circle circle-mongrelest", layers.circles),
  };
  const tangents = [0, 1].map(() => board.line(at, at, "tangent", layers.tangents));
  const chords = [0, 1].map(() => board.segment(at, at, "chord", layers.chords));
  const dots = {};
  for (const name of ["M", "I", "T", "S", "D", "E", "F", "G"]) {
    dots[name] = board.point(at, "guide-dot " + name.toLowerCase() + "-dot", 5, layers.dots);
  }
  const labelOffsets = {
    A: [-4, -16], B: [-18, 20], C: [6, 20], P: [9, -10], I: [9, 14],
    M: [8, -10], O: [8, -12], "O'": [8, 20], T: [8, 16], S: [8, -12],
    D: [8, -8], E: [8, -8], F: [8, -8], G: [8, -8],
  };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(at, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    const purpose = name === "P"
      ? "the centre of the circle touching AB and AC; it slides along the angle bisector"
      : "a vertex of the triangle";
    handles[name] = board.handle(name, state[name], {
      r: 15,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (name === "P" ? "p-handle" : "vertex-handle"),
      layer: layers.handles,
      label: "Point " + name + ". " + purpose + ". Drag it, or focus it and use the arrow keys; hold Shift for bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function visible(p) {
    return Core.finite(p) && p.x >= -20 && p.x <= Core.WIDTH + 20 &&
      p.y >= -20 && p.y <= Core.HEIGHT + 20;
  }

  function drawCircle(shape, circle) {
    shape.show(!!circle && Number.isFinite(circle.radius));
    if (circle && Number.isFinite(circle.radius)) shape.set(circle.center, circle.radius);
  }

  function putLabel(name, point, show) {
    const label = labels[name];
    label.set(visible(point) ? point : state.A).show(show && visible(point));
  }

  function draw() {
    const g = Core.construct(state);
    sides.AB.set(state.A, state.B);
    sides.AC.set(state.A, state.C);
    sides.BC.set(state.B, state.C);
    sides.BC.node.setAttribute("class", "base side-base" + (g.gotIt ? " matched" : ""));
    bisector.set(g.I, state.A);
    drawCircle(circles.incircle, g.incircle);
    drawCircle(circles.up, g.up);
    drawCircle(circles.mongrel, g.Circle);
    drawCircle(circles.mongrelest, g.Ecircle);

    centerLines[0].set(g.incircle.center, g.Circle ? g.Circle.center : g.incircle.center)
      .show(state.showHint && !!g.Circle);
    centerLines[1].set(g.up.center, g.Ecircle ? g.Ecircle.center : g.up.center)
      .show(state.showHint && !!g.Ecircle);

    g.tangents.forEach((line, i) => {
      if (line) tangents[i].set(line.a, line.b).show(true);
      else tangents[i].show(false);
    });
    chords[0].set(g.chord.a, g.chord.b).show(Core.finite(g.D) && Core.finite(g.E));
    chords[1].set(g.mirrorChord.a, g.mirrorChord.b)
      .show(state.showHint && Core.finite(g.F) && Core.finite(g.G));

    const showExtra = state.showHint;
    const putDot = (dot, point, show) => {
      if (Core.finite(point)) dot.set(point).show(show);
      else dot.show(false);
    };
    putDot(dots.M, g.M, showExtra);
    putDot(dots.I, g.I, showExtra);
    putDot(dots.T, g.T, showExtra);
    putDot(dots.S, g.S, showExtra);
    for (const name of ["D", "E", "F", "G"]) putDot(dots[name], g[name], showExtra);

    for (const name of Core.HANDLES) handles[name].set(state[name]);
    putLabel("A", state.A, state.showNames);
    putLabel("B", state.B, state.showNames);
    putLabel("C", state.C, state.showNames);
    putLabel("P", state.P, state.showNames);
    putLabel("I", g.I, state.showNames);
    putLabel("M", g.M, state.showNames && showExtra);
    putLabel("T", g.T, state.showNames && showExtra);
    putLabel("S", g.S, state.showNames && showExtra);
    putLabel("D", g.D, state.showNames);
    putLabel("E", g.E, state.showNames);
    putLabel("F", g.F, state.showNames && showExtra);
    putLabel("G", g.G, state.showNames && showExtra);
    putLabel("O", g.Circle ? g.Circle.center : state.A, state.showNames && !!g.Circle);
    putLabel("O'", g.Ecircle ? g.Ecircle.center : state.A, state.showNames && !!g.Ecircle);
  }

  const one = (x) => Number(x).toFixed(1);

  function statusText() {
    const g = Core.construct(state);
    if (!g.Circle || !g.Ecircle) {
      return "No circle through B and C touches both circles here. Move P nearer to A.";
    }
    if (g.gotIt) {
      return "The two circles through B and C now coincide (radius " + one(g.Circle.radius) +
        "). One of the two blue tangents is parallel to BC, and the other is antiparallel to it.";
    }
    const sum = g.incircle.radius + g.up.radius;
    const gap = Core.distanceToLine(state.P, state.B, state.C) - sum -
      g.incircle.radius;
    return "Circle touching (I) has radius " + one(g.Circle.radius) +
      "; the one touching (P) has radius " + one(g.Ecircle.radius) +
      ". Drag P " + (gap > 0 ? "towards A" : "away from A") +
      " until the two radii match.";
  }

  /** Redraw, speak what happened and save the position for the record. */
  function render(note) {
    draw();
    namesBtn.setAttribute("aria-pressed", String(state.showNames));
    hintBtn.setAttribute("aria-pressed", String(state.showHint));
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That point cannot be moved there.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  namesBtn.addEventListener("click", () =>
    apply({ type: "toggle", name: "showNames" },
      state.showNames ? "Names hidden." : "Point names shown: A, B, C, I, P and the two circles O and O'."));
  hintBtn.addEventListener("click", () =>
    apply({ type: "toggle", name: "showHint" },
      state.showHint ? "Extra guide lines hidden." : "Guide lines on: the circle centres, M, T, S and the reflected chord."));
  resetBtn.addEventListener("click", () =>
    apply({ type: "reset" }, "New triangle and a fresh point P; the names and hint switches stay as they were."));

  // The SVG uses token-styled classes, so a theme flip needs no new colours.
  board.onTheme(() => draw());
  render();
})();
