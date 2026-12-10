"use strict";

/*
 * The page for Two Tangent Circles in a Parallelogram: drawing and input
 * only; all geometry lives in two-tangent-circles-in-para-core.js. Corners
 * A, B, C and D reshape the parallelogram (dragging one reflects the
 * opposite corner and levels the sides); the centre O slides on the dashed
 * bisector at A. The second centre Q is worked out so that its circle
 * touches the first at T on the diagonal, and the dashed line between the
 * centres keeps its length and slant as O slides. There is no win or loss:
 * exploring the picture counts as a finished play.
 */

(function () {
  const Core = TwoTangentCirclesInParaCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBtn = document.getElementById("namesBtn");
  const resetBtn = document.getElementById("resetBtn");

  const layers = {
    circles: board.layer("circles"),
    figure: board.layer("figure"),
    guides: board.layer("guides"),
    centreline: board.layer("centreline"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** The status line. Its three classes are also how the record sees a result. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Every piece is made once and then moved by .set(), so a focused handle
     keeps focus through a redraw. */
  const circleO = board.circle(state.A, 1, "circle-o", layers.circles);
  const circleQ = board.circle(state.A, 1, "circle-q", layers.circles);
  const fill = board.polygon([state.A, state.B, state.C, state.D], "para-fill", layers.figure);
  const sides = [0, 1, 2, 3].map(() => board.segment(state.A, state.B, "side", layers.figure));
  const diagonal = board.segment(state.A, state.C, "diagonal", layers.figure);
  const bisA = board.line(state.A, state.A, "bisector", layers.guides);
  const bisC = board.line(state.C, state.C, "bisector", layers.guides);
  const centreLine = board.segment(state.A, state.C, "centre-line", layers.centreline);
  const touchDot = board.point(state.A, "touch-dot", 5, layers.dots);
  const qDot = board.point(state.A, "centre-dot", 4, layers.dots);

  const offsets = {
    A: [-16, 19], B: [8, 19], C: [8, -10], D: [-17, -10],
    O: [-26, 22], Q: [10, 18], T: [-26, -6],
  };
  const labels = {};
  for (const name of Object.keys(offsets)) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  function handlePoint(q) {
    return !!q && Number.isFinite(q.x) && Number.isFinite(q.y) &&
      q.x >= -20 && q.x <= Core.WIDTH + 20 && q.y >= -20 && q.y <= Core.HEIGHT + 20;
  }

  const cornerLabel = (name) =>
    "Point " + name + ", a corner of the parallelogram. Drag it, or focus it and use the arrow keys.";
  const handles = {};
  for (const name of ["A", "B", "C", "D"]) {
    handles[name] = board.handle(name, state[name], {
      r: 11, step: 3, shift: 12, layer: layers.handles,
      cls: "geom-handle corner-handle",
      label: cornerLabel(name),
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }
  handles.O = board.handle("O", state.A, {
    r: 11, step: 1, shift: 6, layer: layers.handles,
    cls: "geom-handle centre-handle",
    label: "Point O, the centre of the circle in corner A. " +
      "Drag it along the dashed bisector, or focus it and use the arrow keys.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (q) => {
      const got = Core.centreFromPoint(state, q);
      return got ? got.centre : q;
    },
    onMove: (p, which) => apply({ type: "point", name: which, point: p }),
  });

  function draw(g) {
    circleO.set(g.O || state.A, g.O && g.rO > 0 ? g.rO : 1).show(g.ok && !!g.O);
    circleQ.set(g.Q || state.A, g.Q && g.rQ > 0 ? g.rQ : 1).show(g.ok && !!g.Q);

    fill.set([state.A, state.B, state.C, state.D]);
    [[state.A, state.B], [state.B, state.C], [state.C, state.D], [state.D, state.A]]
      .forEach((pair, i) => sides[i].set(pair[0], pair[1]));
    diagonal.set(state.A, state.C);

    if (g.meetO) bisA.set(state.A, g.meetO).show(true); else bisA.show(false);
    if (g.meetQ) bisC.set(state.C, g.meetQ).show(true); else bisC.show(false);

    /* The applet draws the line through the two extreme points among the
       centres and the touch point; normally that is simply OQ itself. */
    centreLine.set(g.segA || state.A, g.segB || state.A).show(g.ok && !!g.segA);
    touchDot.set(g.T || state.A).show(g.ok && !!g.T && handlePoint(g.T));
    qDot.set(g.Q || state.A).show(g.ok && !!g.Q && handlePoint(g.Q));

    const spots = { A: state.A, B: state.B, C: state.C, D: state.D, O: g.O, Q: g.Q, T: g.T };
    for (const name of Object.keys(offsets)) {
      labels[name].set(spots[name] || state.A).show(state.showNames && handlePoint(spots[name]));
    }
    handles.A.set(state.A);
    handles.B.set(state.B);
    handles.C.set(state.C);
    handles.D.set(state.D);
    if (g.O) handles.O.set(g.O).show(true); else handles.O.show(false);
  }

  /** Redraw, speak the picture, update the buttons and save the position. */
  function render(note) {
    const g = Core.compute(state);
    draw(g);
    namesBtn.setAttribute("aria-pressed", String(state.showNames));
    say(note || Core.describe(state), Core.result(state));
    /* The picture, in board units, for the player's record and the tutor. */
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, C: state.C, D: state.D, coef: state.coef,
        O: g.O, Q: g.Q, T: g.T, rO: g.rO, rQ: g.rQ,
        dOQ: g.dOQ, paramT: g.paramT, ok: g.ok,
      });
    }
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render(note);
    return true;
  }

  namesBtn.addEventListener("click", () => apply({ type: "names" },
    state.showNames ? "Point names are hidden." : "Point names are shown."));
  resetBtn.addEventListener("click", () => apply({ type: "reset" },
    "Back to the opening parallelogram, with O at its starting spot. The circles touch at T again."));

  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const el = document.activeElement;
    if (el && el.tagName === "INPUT") return;
    const k = e.key.toLowerCase();
    if (k === "r") apply({ type: "reset" },
      "Back to the opening parallelogram, with O at its starting spot. The circles touch at T again.");
    else if (k === "n") apply({ type: "names" });
  });

  // Colours come from the site's tokens, so a theme flip needs no redraw of
  // colours; the hook keeps the saved position in sync.
  board.onTheme(() => draw(Core.compute(state)));
  render();
})();
