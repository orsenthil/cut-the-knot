"use strict";

/*
 * The page for Two Parallels in a Triangle: drawing and input only; all the
 * construction is in parallels-in-triangle-core.js. Four focusable SVG handles
 * stand for A, B, C and the point X on line BC. Everything else is rebuilt
 * from the core on each redraw, using Geom, so a handle keeps focus after an
 * arrow-key move. The two checkboxes mirror the applet's "Show: names" and
 * "statement" controls; the Reset diagram button is a modern convenience.
 */

(function () {
  const Core = ParallelsInTriangleCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const statementBox = document.getElementById("statementBox");
  const resetBtn = document.getElementById("resetBtn");

  const layers = {
    fill: board.layer("fill"),
    guides: board.layer("guides"),
    edges: board.layer("edges"),
    de: board.layer("de"),
    marks: board.layer("marks"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** The status line; .win/.lose/.done also tell the record a play ended. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const triangle = board.polygon([state.A, state.B, state.C], "tri-area", layers.fill);

  const guideNames = ["XV", "XW", "BV", "CW"];
  const guides = guideNames.map(() => board.line(state.X, state.X, "guide", layers.guides));
  const sides = [
    board.line(state.B, state.C, "side", layers.edges),
    board.line(state.A, state.C, "side", layers.edges),
    board.line(state.A, state.B, "side", layers.edges),
  ];
  const statementLine = board.line(state.D || state.X, state.E || state.X,
    "statement-line", layers.de);
  const deLine = board.segment(state.X, state.X, "de-line", layers.de);

  const derivedNames = ["V", "W", "D", "E", "P", "Q"];
  const marks = {};
  const labels = {};
  const offsets = {
    A: [-6, -13], B: [-16, 20], C: [8, 20], X: [-8, 20],
    V: [8, -8], W: [-18, -8], D: [8, -10], E: [8, -10],
    P: [-18, -10], Q: [8, -10],
  };
  for (const name of derivedNames) {
    marks[name] = board.point(state.X, "derived-point", 4.5, layers.marks);
  }
  for (const name of ["A", "B", "C", "X", ...derivedNames]) {
    labels[name] = board.label(state.X, name, "point-label",
      offsets[name][0], offsets[name][1], layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 2,
      shift: 10,
      cls: "geom-handle " + (name === "X" ? "inner-handle" : "corner-handle"),
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p, which) => which === "X"
        ? "on line BC at " + Math.round(p.x) + ", " + Math.round(p.y)
        : "at board position " + Math.round(p.x) + ", " + Math.round(p.y),
      clamp: (p, which) => which === "X"
        ? { x: Core.clampPoint(p).x, y: state.B.y }
        : Core.clampPoint(p),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function draw() {
    const g = Core.compute(state);
    triangle.set([g.A, g.B, g.C]);
    const guidePairs = [[g.X, g.V], [g.X, g.W], [g.B, g.V], [g.C, g.W]];
    guides.forEach((line, i) => {
      const [p, q] = guidePairs[i];
      const ok = Core.finite(p) && Core.finite(q) && g.valid;
      line.show(ok).set(ok ? p : g.X, ok ? q : g.X);
    });
    sides[0].set(g.B, g.C);
    sides[1].set(g.A, g.C);
    sides[2].set(g.A, g.B);

    const okDE = g.shown.D && g.shown.E;
    deLine.show(okDE).set(g.D, g.E);
    deLine.node.setAttribute("class", "de-line " + (g.onSegment ? "de-ok" : "de-out"));
    statementLine.show(g.statement && okDE && g.shown.P && g.shown.Q).set(g.D, g.E);

    for (const name of derivedNames) {
      const p = g[name];
      const on = g.shown[name] && (name !== "P" && name !== "Q" ? true : g.statement);
      marks[name].show(on);
      if (on) marks[name].set(p);
      labels[name].show(g.names && on);
      if (on) labels[name].set(p);
    }
    for (const name of Core.HANDLES) {
      labels[name].show(g.names).set(g[name]);
      handles[name].set(state[name]);
    }
    namesBox.checked = g.names;
    statementBox.checked = g.statement;
  }

  /** Redraw, speak the result and save the plain-data position for the tutor. */
  function render() {
    draw();
    say(Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) {
      for (const name of Core.HANDLES) handles[name].set(state[name]);
      return false; // a refused move leaves the picture exactly as it was
    }
    state = next;
    render();
    return true;
  }

  namesBox.addEventListener("change", () =>
    apply({ type: "option", name: "names", value: namesBox.checked }));
  statementBox.addEventListener("change", () =>
    apply({ type: "option", name: "statement", value: statementBox.checked }));
  resetBtn.addEventListener("click", () => apply({ type: "reset" }));

  board.onTheme(() => draw());
  render();
})();
