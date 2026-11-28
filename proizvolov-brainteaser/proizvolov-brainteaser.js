"use strict";

/*
 * The page for Proizvolov's Brainteaser: drawing and input only. The rectangle,
 * its midpoints, crossings and circles all come from proizvolov-brainteaser-core.js.
 * Four focusable corner handles keep the shape a rectangle (as UpgradePoints
 * does in the applet); arrow keys move a corner, Shift takes bigger steps, and
 * a pointer drag is mapped through the SVG viewBox by Geom.
 *
 * The four Show checkboxes are the applet's own options. names starts on;
 * premise, statement and extra start off. Reset is a convenience the applet
 * does not have: it restores its starting rectangle but keeps the Show boxes.
 * There is no win or loss: the first change marks the illustration as explored.
 */

(function () {
  const Core = ProizvolovBrainteaserCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    rect: board.layer("rect"),
    cevians: board.layer("cevians"),
    circle: board.layer("circle"),
    ticks: board.layer("ticks"),
    angles: board.layer("angles"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the shared "done" marker for the player's record. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ----------------------------------------------------------- SVG objects */

  const edges = ["AB", "BC", "CD", "DA"].map(() => board.segment(state.A, state.B, "rect-edge", layers.rect));
  const solidCevians = [0, 1].map(() => board.segment(state.A, state.B, "cevian", layers.cevians));
  const guideCevians = [0, 1].map(() => board.segment(state.A, state.B, "guide", layers.cevians));
  const extraCircle = board.circle(state.A, 10, "extra-circle", layers.circle);

  // LineID(2,4,4) marks DY and YC with three ticks, BX and XC with two.
  const tickSpec = [["D", "Y", 3], ["Y", "C", 3], ["B", "X", 2], ["X", "C", 2]];
  const tickCount = tickSpec.reduce((n, t) => n + t[2], 0);
  const ticks = Array.from({ length: tickCount }, () => board.segment(state.A, state.B, "tick", layers.ticks));

  const angleArcs = [
    [0, "A", "X", "Y"], [1, "A", "X", "Y"],
    [2, "P", "Y", "D"], [3, "P", "Y", "D"],
  ].map(([i, v, p, q]) => board.angleArc(state[v], state[p], state[q], i % 2 ? 35 : 30, "angle-arc", layers.angles));

  const dotNames = ["X", "Y", "P", "S", "T"];
  const dots = {};
  for (const name of dotNames) dots[name] = board.point(state.A, "derived-dot", 5, layers.dots);

  const labelNames = ["A", "B", "C", "D", "P", "X", "Y", "S", "T"];
  const labelOffsets = {
    A: [-17, 19], B: [9, 19], C: [9, -9], D: [-17, -9],
    P: [8, -9], X: [9, 4], Y: [7, -11], S: [-19, -9], T: [9, -9],
  };
  const labels = {};
  for (const name of labelNames) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(state[name], name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.CORNERS) {
    handles[name] = board.handle(name, state[name], {
      r: 12,
      step: 3,
      shift: 5,
      cls: "geom-handle corner-handle",
      layer: layers.handles,
      label: "Corner " + name + ". Drag it, or focus it and use the arrow keys; hold Shift for bigger steps",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /* ------------------------------------------------------------- drawing */

  /** Short equal marks across a segment, as the applet's LineID marks them. */
  function tickSegments(p, q, count) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const out = [];
    for (let i = 0; i < count; i++) {
      const t = (i - (count - 1) / 2) * 4;
      const at = { x: mid.x + ux * t, y: mid.y + uy * t };
      out.push([
        { x: at.x - nx * 4, y: at.y - ny * 4 },
        { x: at.x + nx * 4, y: at.y + ny * 4 },
      ]);
    }
    return out;
  }

  function draw() {
    const g = state;
    const corners = { A: g.A, B: g.B, C: g.C, D: g.D, X: g.X, Y: g.Y, P: g.P, S: g.S, T: g.T };
    // Compute() returns early on a very short side; the applet keeps drawing
    // the last good construction, so show those stale points rather than
    // clearing the picture. The status line explains why they stop moving.
    const ready = g.circle.valid;

    const ring = [["A", "B"], ["B", "C"], ["C", "D"], ["D", "A"]];
    ring.forEach(([p, q], i) => edges[i].set(corners[p], corners[q]));
    solidCevians[0].set(g.B, g.Y);
    solidCevians[1].set(g.D, g.X);
    guideCevians[0].set(g.A, g.X);
    guideCevians[1].set(g.A, g.Y);
    for (const edge of [...edges, ...solidCevians, ...guideCevians]) edge.show(ready);

    extraCircle.set(g.circle.center || g.A, g.circle.radius || 1).show(ready && g.options.extra);

    if (ready) {
      let i = 0;
      for (const [p, q, count] of tickSpec) {
        for (const [u, v] of tickSegments(corners[p], corners[q], count)) ticks[i++].set(u, v);
      }
    }
    for (const tick of ticks) tick.show(ready && g.options.premise);

    angleArcs.forEach((arc, i) => {
      const which = i < 2 ? "A" : "P";
      const from = i < 2 ? "X" : "Y";
      const to = i < 2 ? "Y" : "D";
      arc.set(corners[which], corners[from], corners[to], i % 2 ? 35 : 30);
      arc.show(ready && g.options.statement);
    });

    for (const name of dotNames) {
      dots[name].set(g[name] || g.A).show(ready);
      labels[name].set(corners[name] || g.A).show(ready && g.options.names);
    }
    for (const name of Core.CORNERS) {
      handles[name].set(g[name]);
      labels[name].set(g[name]).show(g.options.names);
    }
  }

  function syncControls() {
    for (const name of Core.OPTIONS) {
      document.getElementById("opt-" + name).checked = state.options[name];
    }
  }

  function statusText() {
    if (state.frozen) {
      return "A side is under 2 units, so the applet keeps the last construction on screen. Drag a corner apart to bring the picture up to date.";
    }
    if (!state.circle.valid) {
      return "The lines have run together. Drag a corner to separate them.";
    }
    const a = Core.angle(state.A, state.X, state.Y) * 180 / Math.PI;
    const b = Core.angle(state.P, state.D, state.Y) * 180 / Math.PI;
    return `Angle XAY is ${a.toFixed(1)}° and angle DPY is ${b.toFixed(1)}°: still equal.`;
  }

  /** Redraw, say what is on screen and save the plain-data position for the tutor. */
  function render(note) {
    draw();
    syncControls();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move is not available here.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  for (const name of Core.OPTIONS) {
    document.getElementById("opt-" + name).addEventListener("change", (e) => {
      const on = e.target.checked;
      const words = { names: "point names", premise: "midpoint tick marks", statement: "the two angle arcs", extra: "the circle through A, S, T" };
      apply({ type: "option", name, value: on }, (on ? "Showing " : "Hiding ") + words[name] + ".");
    });
  }

  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the starting rectangle; the four Show boxes stayed as they were."));

  // Class-based SVG colours follow the theme on their own; redraw anyway so
  // the saved position and the visible figure stay in step.
  board.onTheme(() => draw());
  render();
})();
