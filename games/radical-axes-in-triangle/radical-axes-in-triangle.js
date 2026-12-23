"use strict";

/*
 * The page for Radical Axes In Triangle: drawing and input only. Four focusable
 * handles A, B, C and P drive the construction in the core. The two buttons
 * mirror the applet's "Show names" and "Show hint" checkboxes; Reset is a
 * modern convenience, since the applet offered no way to start again. Nothing
 * is won or lost: the picture counts as explored after the first change.
 */

(function () {
  const Core = RadicalAxesInTriangleCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    hint: board.layer("hint"),
    circles: board.layer("circles"),
    triangle: board.layer("triangle"),
    axis: board.layer("axis"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** The status line is also how the record hears that the play has ended. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Every element is made once and changed in place, so a focused handle
  // keeps its focus when the picture is redrawn.
  const circum = board.circle(state.A, 1, "circle-circum", layers.hint);
  const chordAQ = board.line(state.A, state.B, "hint-chord", layers.hint);
  const chordBQ = board.line(state.A, state.B, "hint-chord", layers.hint);
  const cxLine = board.line(state.A, state.B, "hint-cx", layers.hint);
  const angleShapes = [
    board.angleArc(state.A, state.B, state.C, 18, "hint-angle", layers.hint),
    board.angleArc(state.A, state.B, state.C, 14, "hint-angle", layers.hint),
    board.angleArc(state.A, state.B, state.C, 14, "hint-angle", layers.hint),
    board.angleArc(state.A, state.B, state.C, 12, "hint-angle", layers.hint),
  ];
  const circleA = board.circle(state.A, 1, "circle-tangent", layers.circles);
  const circleB = board.circle(state.A, 1, "circle-tangent circle-b", layers.circles);
  const sides = [0, 1, 2].map(() => board.segment(state.A, state.B, "triangle-side", layers.triangle));
  const pqLine = board.line(state.A, state.B, "line-pq", layers.axis);
  const dotQ = board.point(state.A, "dot-q", 6, layers.dots);
  const dotX = board.point(state.A, "dot-x", 6, layers.dots);

  const offsets = {
    A: [-15, -10], B: [-7, 19], C: [8, -9],
    P: [-16, 15], Q: [8, 16], X: [9, -8],
  };
  const labels = {};
  for (const name of ["A", "B", "C", "P", "Q", "X"]) {
    labels[name] = board.label(state.A, name, "point-label", offsets[name][0], offsets[name][1], layers.labels);
  }

  function clampFor(name, q) {
    const p = Core.clampPoint(q);
    if (!p) return state[name];
    if (name !== "P") return p;
    const t = Core.coefficient(state.A, state.B, p);
    return Number.isFinite(t) ? Core.lerp(state.A, state.B, t) : state.P;
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 10,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (name === "P" ? "handle-p" : "handle-triangle"),
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (p) => clampFor(name, p),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function draw(g) {
    const ends = [[state.A, state.B], [state.B, state.C], [state.C, state.A]];
    ends.forEach((pair, i) => sides[i].set(pair[0], pair[1]));

    const shown = !g.noDraw;
    circleA.set(g.circleA ? g.circleA.c : state.A, g.circleA ? g.circleA.r : 1).show(shown);
    circleB.set(g.circleB ? g.circleB.c : state.B, g.circleB ? g.circleB.r : 1).show(shown);
    pqLine.set(g.line ? g.line[0] : state.A, g.line ? g.line[1] : state.B).show(shown);
    dotQ.set(g.Q || state.A).show(shown && Core.finite(g.Q));
    dotX.set(g.X || state.A).show(shown && Core.finite(g.X));

    const hint = shown && state.showHint && !!g.circleQ && Core.finite(g.circleQ.c);
    circum.set(g.circleQ ? g.circleQ.c : state.A, g.circleQ ? g.circleQ.r : 1).show(hint);
    chordAQ.set(state.A, g.Q || state.B).show(hint);
    chordBQ.set(state.B, g.Q || state.A).show(hint);
    cxLine.set(g.cx ? g.cx[0] : state.C, g.cx ? g.cx[1] : state.C).show(hint);
    angleShapes[0].set(g.Q || state.A, state.A, state.P, 18).show(hint);
    angleShapes[1].set(state.A, state.P, state.C, 14).show(hint);
    angleShapes[2].set(g.Q || state.B, state.B, state.P, 14).show(hint);
    angleShapes[3].set(state.B, state.P, state.C, 12).show(hint);

    for (const name of Core.HANDLES) handles[name].set(state[name]);
    for (const name of ["A", "B", "C"]) labels[name].set(state[name]).show(state.showNames);
    const extra = state.showNames && shown;
    labels.P.set(state.P).show(extra && Core.dist(state.P, state.A) > 10 && Core.dist(state.P, state.B) > 10);
    labels.Q.set(g.Q || state.A).show(extra && Core.finite(g.Q) && Core.dist(state.P, g.Q) > 10);
    labels.X.set(g.X || state.A).show(extra && Core.finite(g.X));
  }

  function statusText(g) {
    if (g.noDraw) {
      if (!Core.inside(state.P, state.A, state.B)) {
        return "P is off side AB. Bring it back between A and B to see the two circles.";
      }
      return "P is almost on top of A or B. Move it towards the middle of AB.";
    }
    if (g.fallbackPQ) {
      return "Q has come within a pixel of P. The applet now draws the perpendicular at P instead of the line PQ; move P away from the corner.";
    }
    return "Q is where the two circles meet again. The line through P and Q always passes through the same X, the point where the line through C parallel to AB meets the circumcircle.";
  }

  function updateButtons() {
    document.getElementById("namesBtn").setAttribute("aria-pressed", String(state.showNames));
    document.getElementById("hintBtn").setAttribute("aria-pressed", String(state.showHint));
  }

  /** Redraw, speak the picture and save the position for the player's record. */
  function render(note) {
    const g = Core.compute(state);
    draw(g);
    updateButtons();
    say(note || statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move is not possible on this board.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the starting triangle and point P; your display choices stay."));
  document.getElementById("namesBtn").addEventListener("click", () =>
    apply({ type: "names" }, state.showNames ? "Point names hidden." : "Point names shown."));
  document.getElementById("hintBtn").addEventListener("click", () =>
    apply({ type: "hint" }, state.showHint ? "Hint lines hidden." : "Hint lines shown: the circumcircle, the line through C and the equal angles."));

  // SVG classes read the site's tokens, so a theme flip needs no new colours;
  // redrawing also keeps the saved position and focus in sync.
  board.onTheme(() => draw(Core.compute(state)));
  render();
})();
