"use strict";

/*
 * The page for Pappus: drawing and input only; the construction is in
 * pappus-core.js. Six focusable handles A, C, a, c, B and b stand on the two
 * base lines; the six joins and the three crossings are redrawn from them.
 * The Pappus/Dual buttons only swap which of the nine points and nine lines
 * carry names, exactly as the applet's two radio buttons do. There is no win
 * or loss: the picture counts as explored after the first change.
 */

(function () {
  const Core = PappusCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    base: board.layer("base"),
    joins: board.layer("joins"),
    axis: board.layer("axis"),
    crossings: board.layer("crossings"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const baseLines = [0, 1].map(() => board.line(state.A, state.C, "base-line", layers.base));
  const joinLines = Core.JOIN_NAMES.map(() => board.line(state.A, state.C, "join-line", layers.joins));
  const axis = board.line(state.A, state.C, "pappus-line", layers.axis);
  const crossDots = ["3", "1", "2"].map(() => board.point(state.A, "cross-dot", 5, layers.crossings));

  const pointOffsets = {
    A: [-16, -10], B: [-4, -11], C: [5, -10],
    a: [-16, 20], b: [-4, 20], c: [5, 20],
    "1": [8, -7], "2": [8, -7], "3": [8, -7],
  };
  const pointLabels = {};
  for (const name of Core.POINT_NAMES) {
    const [dx, dy] = pointOffsets[name];
    pointLabels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  // The base lines are named A and a; the six joins keep the applet's
  // m_Line2 names; the Pappus line is named 1.
  const lineNames = ["A", "a", ...Core.JOIN_NAMES, "1"];
  const lineLabels = {};
  for (const name of lineNames) {
    lineLabels[name] = board.label(state.A, name, "line-label", 5, -6, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 12,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (name === "A" || name === "B" || name === "C" ? "upper-handle" : "lower-handle"),
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** Where a line's name sits: halfway between its two ends, if on board. */
  function labelSpot(p, q) {
    if (!Core.finite(p) || !Core.finite(q)) return null;
    const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    if (mid.x < 12 || mid.x > Core.WIDTH - 12 || mid.y < 12 || mid.y > Core.HEIGHT - 12) return null;
    return mid;
  }

  function visible(p) {
    return Core.finite(p) && p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT;
  }

  function draw() {
    const g = Core.compute(state);
    const dual = state.mode === "dual";

    g.base.forEach((line, i) => {
      baseLines[i].set(line.a, line.b);
      const spot = labelSpot(line.a, line.b);
      lineLabels[line.name].set(spot || state.A).show(dual && !!spot);
    });
    g.joins.forEach((line, i) => {
      joinLines[i].set(line.a, line.b);
      const spot = labelSpot(line.a, line.b);
      lineLabels[line.name].set(spot || state.A).show(dual && !!spot);
    });
    axis.set(g.pappusLine.a, g.pappusLine.b).show(!g.pappusLine.nan);
    const axisSpot = labelSpot(g.pappusLine.a, g.pappusLine.b);
    lineLabels["1"].set(axisSpot || state.A).show(dual && !!axisSpot);

    ["3", "1", "2"].forEach((name, i) => {
      const c = g.crossings[name];
      crossDots[i].set(c.point).show(visible(c.point));
      pointLabels[name].set(c.point).show(!dual && visible(c.point));
    });
    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      pointLabels[name].set(state[name]).show(!dual);
    }
  }

  function statusText() {
    const g = Core.compute(state);
    const r = Core.residuals(state);
    if (["1", "2", "3"].some((n) => g.crossings[n].nan)) {
      return "A crossing has run off the board. Drag a point to bring the three crossings back.";
    }
    if (Number.isFinite(r.collinearity) && r.collinearity > 1e-5 * r.scale) {
      return "The two base lines share a marked point. Move that point away to leave the degenerate case.";
    }
    return state.mode === "dual"
      ? "Dual view: the same nine lines and points, now named as lines. The three crossings still line up."
      : "Pappus view: A, B, C sit on one line and a, b, c on another; the crossings 1, 2 and 3 lie on a third line.";
  }

  function updateButtons() {
    document.getElementById("pappusBtn").setAttribute("aria-pressed", String(state.mode === "pappus"));
    document.getElementById("dualBtn").setAttribute("aria-pressed", String(state.mode === "dual"));
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    draw();
    updateButtons();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("Put the two ends of that line apart before moving its middle point.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("pappusBtn").addEventListener("click", () => apply({ type: "mode", mode: "pappus" }));
  document.getElementById("dualBtn").addEventListener("click", () => apply({ type: "mode", mode: "dual" }));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "A new two-line picture; the view you chose stays."));

  // SVG classes read the site's tokens, so a theme flip needs no new colours;
  // redrawing anyway keeps the saved position and focus in sync.
  board.onTheme(() => draw());
  render();
})();
