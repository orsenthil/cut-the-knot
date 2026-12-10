"use strict";

/*
 * Two Circumcircles in a Triangle — the drawing and input, with all the
 * geometry in two-circumcircles-in-triangle-core.js.
 *
 * A, B and C are draggable corners and P slides along AB (keeping its
 * fraction of AB when A or B moves).  The two circumcircles of APC and
 * BPC, their centres O and O', and the constructed points M and D are
 * redrawn on every move.  The "Names" checkbox shows the point labels;
 * the "Hint" checkbox — enabled only in the special position, as in the
 * applet — adds the line BD and the two right-angle marks.  Reset
 * restores the starting triangle.
 */

(function () {
  const Core = TwoCircumcirclesInTriangleCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const hintBox = document.getElementById("hint");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  /* Layers, back to front: circles, construction lines, marks, dots,
   * names, then the handles that stay on top and keep keyboard focus. */
  const back = board.layer("back");
  const guides = board.layer("guides");
  const marks = board.layer("marks");
  const dots = board.layer("dots");
  const names = board.layer("names");
  const top = board.layer("handles");

  const circleA = board.circle(state.A, 10, "circle-a", back);
  const circleB = board.circle(state.B, 10, "circle-b", back);
  const sides = [
    board.segment(state.A, state.B, "side", guides),
    board.segment(state.B, state.C, "side", guides),
    board.segment(state.C, state.A, "side", guides),
  ];
  const segAOp = board.segment(state.A, state.A, "construct-dashed", guides);
  const segAM = board.segment(state.A, state.A, "construct-a", guides);
  const segCD = board.segment(state.C, state.C, "construct-b", guides);
  const segBD = board.line(state.B, state.B, "hint-bd", guides);
  const tickCM = board.segment(state.A, state.A, "equal-tick", marks);
  const tickDM = board.segment(state.A, state.A, "equal-tick", marks);
  const cornerM = board.rightAngle(state.M || state.A, state.A, state.C, 13, "corner", marks);
  const cornerD = board.rightAngle(state.D || state.A, state.C, state.B, 13, "corner", marks);
  const dotO = board.point(state.A, "centre-a", 4, dots);
  const dotOp = board.point(state.B, "centre-b", 4, dots);
  const dotM = board.point(state.A, "point-m", 4, dots);
  const dotD = board.point(state.B, "point-d", 4, dots);

  const labelDefs = [
    ["A", -14, -10], ["B", 8, -10], ["C", -6, -14], ["P", -6, 20],
    ["O", -14, -10], ["Op", 8, -10], ["M", 8, -12], ["D", 8, 16],
  ];
  const labels = {};
  for (const [key, dx, dy] of labelDefs) {
    const text = key === "Op" ? "O′" : key;
    labels[key] = board.label(state.A, text, "point-label", dx, dy, names);
  }

  const shapes = [circleA, circleB, segAOp, segAM, segCD, segBD, tickCM, tickDM,
    cornerM, cornerD, dotO, dotOp, dotM, dotD, ...sides,
    ...Object.values(labels)];

  const clampPoint = (q, name) => (name === "P"
    ? Core.pointOnSegmentAB(state.A, state.B, q)
    : Core.clamp(q));

  function makeHandle(name, opts) {
    return board.handle(name, state[name], Object.assign({}, {
      layer: top,
      clamp: clampPoint,
      onMove: (p, n) => {
        state = Core.move(state, n, p);
        render();
      },
    }, opts || {}));
  }

  const handles = {
    A: makeHandle("A", {
      step: 5, shift: 15, r: 9,
      label: "Point A. Drag it, or focus it and use the arrow keys to move it.",
    }),
    B: makeHandle("B", {
      step: 5, shift: 15, r: 9,
      label: "Point B. Drag it, or focus it and use the arrow keys to move it.",
    }),
    C: makeHandle("C", {
      step: 5, shift: 15, r: 9,
      label: "Point C. Drag it, or focus it and use the arrow keys to move it.",
    }),
    P: makeHandle("P", {
      step: 1, shift: 5, r: 9, cls: "geom-handle p-handle",
      label: "Point P on side AB. Drag it along AB, or focus it and use the arrow keys to slide it along AB.",
    }),
  };

  /** `#status` is how the player's record sees a finished exploration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Short perpendicular tick across the midpoint of p-q, the usual way
   * to say "this length equals that one" on a diagram. */
  function tickEnds(p, q) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const n = Math.hypot(dx, dy);
    if (!n) return [p, p];
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    const ux = -dy / n * 6, uy = dx / n * 6;
    return [{ x: mx - ux, y: my - uy }, { x: mx + ux, y: my + uy }];
  }

  function render() {
    const g = Core.geometry(state);
    handles.A.set(state.A);
    handles.B.set(state.B);
    handles.C.set(state.C);
    handles.P.set(state.P);

    namesBox.checked = state.options.names;
    hintBox.checked = state.options.hint;

    if (!g) {
      for (const shape of shapes) shape.show(false);
      hintBox.disabled = true;
      board.root.classList.remove("finished");
      say(Core.describe(state), state.explored ? "done" : null);
      if (window.Track) window.Track.state(state);
      return;
    }

    circleA.set(g.circleA.c, g.circleA.r);
    circleB.set(g.circleB.c, g.circleB.r);
    sides[0].set(g.A, g.B);
    sides[1].set(g.B, g.C);
    sides[2].set(g.C, g.A);
    segAOp.set(g.A, g.Op);
    segAM.set(g.A, g.M);
    segCD.set(g.C, g.D);
    segBD.set(g.bd.p, g.bd.q);

    const showHint = !!(state.options.hint && g.finished);
    segBD.show(showHint);
    cornerM.set(g.M, g.A, g.C, 13);
    cornerD.set(g.D, g.C, g.B, 13);
    cornerM.show(showHint);
    cornerD.show(showHint);

    tickCM.set(...tickEnds(g.C, g.M));
    tickDM.set(...tickEnds(g.M, g.D));
    tickCM.show(g.finished);
    tickDM.show(g.finished);

    dotO.set(g.O);
    dotOp.set(g.Op);
    dotM.set(g.M);
    dotD.set(g.D);
    for (const [key] of labelDefs) {
      labels[key].set(g[key]);
      labels[key].show(state.options.names);
    }
    for (const shape of [circleA, circleB, segAOp, segAM, segCD, dotO, dotOp, dotM, dotD]) {
      shape.show(true);
    }
    for (const side of sides) side.show(true);

    board.root.classList.toggle("finished", g.finished);
    hintBox.disabled = !g.finished;

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, P: g.P, t: state.t,
        O: g.O, Op: g.Op, M: g.M, D: g.D,
        circleA: g.circleA, circleB: g.circleB,
        finished: g.finished, options: state.options,
      });
    }
  }

  function toggle(name, box) {
    box.addEventListener("change", () => {
      state = Core.setOption(state, name, box.checked);
      render();
    });
  }
  toggle("names", namesBox);
  toggle("hint", hintBox);
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
