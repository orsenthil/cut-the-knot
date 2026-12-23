"use strict";

/*
 * The page for Tangent Lines and Circles: drawing and input only; all the
 * geometry is in tangent-lines-and-circles-core.js. A 560x450 SVG board shows
 * the four quadrilateral sides, the four tangent circles, the tangent-chord
 * lines Mk, the E parallelogram, the diagonal A1A3 and the line E1E3 through
 * its midpoint M. Drag A0..A3 with a pointer, or focus a handle and use arrow
 * keys (Shift for bigger steps). "Show names", "Show statement" and "Show
 * extra" are the applet's three checkboxes; "Reset" restores the opening four
 * corners. This is an illustration: nothing to win, so the status line only
 * reads what the figure shows.
 */

(function () {
  const Core = TangentLinesAndCirclesCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const statementBox = document.getElementById("statementBox");
  const extraBox = document.getElementById("extraBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const quadLayer = board.layer("quad");
  const circleLayer = board.layer("circles");
  const mainLayer = board.layer("mains");
  const paraLayer = board.layer("parallelogram");
  const diagLayer = board.layer("diagonals");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const extraLayer = board.layer("extra");
  const handleLayer = board.layer("handles");

  let state = Core.start({
    showNames: namesBox.checked,
    showStatement: statementBox.checked,
    showExtra: extraBox.checked,
  });
  let cache = [null, null, null, null];

  /**
   * Shows a line under the figure. `kind` is "win", "lose", "done" or nothing;
   * those classes tell the player's record that a play ended. This is a demo,
   * so no ending is ever declared here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const initial = Core.compute(state, cache);
  const nowhere = { x: 0, y: 0 };
  const side = [0, 1, 2, 3].map((k) => board.line(initial.A[k], initial.A[(k + 1) % 4], "side", quadLayer));
  const tangentCircle = [0, 1, 2, 3].map(() => board.circle(nowhere, 1, "tcircle", circleLayer));
  const chord = [0, 1, 2, 3].map(() => board.line(nowhere, nowhere, "chord", mainLayer));
  const eEdge = [0, 1, 2, 3].map(() => board.segment(nowhere, nowhere, "e-edge", paraLayer));
  const diagA = board.segment(nowhere, nowhere, "diag-a", diagLayer);
  const diagE = board.segment(nowhere, nowhere, "diag-e", diagLayer);
  const tick1 = board.segment(nowhere, nowhere, "tick", diagLayer);
  const tick2 = board.segment(nowhere, nowhere, "tick", diagLayer);
  const centerEdge = [0, 1, 2, 3].map(() => board.segment(nowhere, nowhere, "center-edge", extraLayer));
  const centerCircle = board.circle(nowhere, 1, "center-circle", extraLayer);

  const tDot = [0, 1, 2, 3].map(() => [null, null, null, null].map(() => null));
  for (let k = 0; k < 4; k++) {
    for (const j of [(k + 3) % 4, k, (k + 1) % 4]) tDot[k][j] = board.point(nowhere, "t-dot", 3, dotLayer);
  }
  const eDot = [0, 1, 2, 3].map(() => board.point(nowhere, "e-dot", 3.5, dotLayer));
  const mDot = board.point(nowhere, "m-dot", 4, dotLayer);
  const cDot = [0, 1, 2, 3].map(() => board.point(nowhere, "c-dot", 3.5, extraLayer));
  const sDot = [0, 1].map(() => board.point(nowhere, "c-dot", 3.5, extraLayer));

  const labels = {};
  function label(key, text) {
    labels[key] = board.label(nowhere, text, "point-label", 7, -7, labelLayer);
  }
  for (const k of [0, 1, 2, 3]) {
    label("A" + k, "A" + k);
    label("E" + k, "E" + k);
    label("C" + k, "C" + k);
    for (const j of [(k + 3) % 4, k, (k + 1) % 4]) label("T" + k + j, "T" + k + j);
  }
  label("M", "M");
  label("S02", "S02");
  label("S13", "S13");

  const handles = [0, 1, 2, 3].map((k) => board.handle("A" + k, state.A[k], {
    r: 15,
    step: 3,
    shift: 15,
    cls: "geom-handle vertex-handle",
    label: "Corner A" + k + ". Drag it, or focus it and use the arrow keys to move it.",
    clamp: (q) => Core.clampPoint(state, "A" + k, q),
    onMove: (q) => {
      state = Core.move(state, "A" + k, q);
      render();
    },
    layer: handleLayer,
  }));

  /** A little cross-stroke marking one half of the diagonal. */
  function mark(a, b, shape) {
    const p = Core.mid(a, b);
    const d = Core.sub(b, a), n = Math.hypot(d.x, d.y) || 1;
    const v = { x: (-d.y / n) * 7, y: (d.x / n) * 7 };
    shape.set({ x: p.x - v.x, y: p.y - v.y }, { x: p.x + v.x, y: p.y + v.y });
  }

  function render() {
    const f = Core.compute(state, cache);
    cache = f.circles;

    for (let k = 0; k < 4; k++) side[k].set(f.A[k], f.A[(k + 1) % 4]);

    for (let k = 0; k < 4; k++) {
      const c = f.circles[k];
      tangentCircle[k].show(!!c);
      if (c) tangentCircle[k].set(c, c.r);
    }

    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4, p = (k + 3) % 4;
      const has = !!(f.T[k][p] && f.T[k][n]);
      chord[k].show(has);
      if (has) chord[k].set(f.T[k][p], f.T[k][n]);
    }

    for (let k = 0; k < 4; k++) {
      const has = !!(f.E[k] && f.E[(k + 1) % 4]);
      eEdge[k].show(has);
      if (has) eEdge[k].set(f.E[k], f.E[(k + 1) % 4]);
      eDot[k].show(!!f.E[k]);
      if (f.E[k]) eDot[k].set(f.E[k]);
    }

    diagA.set(f.A[1], f.A[3]);
    const hasE = !!(f.E[1] && f.E[3]);
    diagE.show(hasE);
    if (hasE) diagE.set(f.E[1], f.E[3]);
    const marks = state.showStatement && hasE;
    tick1.show(marks); tick2.show(marks);
    if (marks) {
      mark(f.A[1], f.M, tick1);
      mark(f.M, f.A[3], tick2);
    }

    mDot.set(f.M);
    for (let k = 0; k < 4; k++) {
      for (const j of [(k + 3) % 4, k, (k + 1) % 4]) {
        const p = f.T[k][j];
        tDot[k][j].show(!!p);
        if (p) tDot[k][j].set(p);
      }
    }

    const extra = state.showExtra && !!f.oneCircle;
    for (let k = 0; k < 4; k++) {
      const has = extra && !!f.circles[k] && !!f.circles[(k + 1) % 4];
      centerEdge[k].show(has);
      cDot[k].show(has);
      if (has) {
        centerEdge[k].set(f.circles[k], f.circles[(k + 1) % 4]);
        cDot[k].set(f.circles[k]);
      }
    }
    centerCircle.show(extra);
    if (extra) centerCircle.set(f.oneCircle, f.oneCircle.r);
    for (let i = 0; i < 2; i++) {
      const p = i === 0 ? f.S02 : f.S13;
      sDot[i].show(extra && !!p && Number.isFinite(p.x) && Number.isFinite(p.y));
      if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) sDot[i].set(p);
    }

    const spots = {
      M: [f.M, -6, -8],
      S02: [f.S02, 7, -8],
      S13: [f.S13, 7, -8],
    };
    for (let k = 0; k < 4; k++) {
      spots["A" + k] = [f.A[k], -13, -9];
      spots["E" + k] = [f.E[k], 8, 13];
      spots["C" + k] = [f.circles[k], 7, -8];
      for (const j of [(k + 3) % 4, k, (k + 1) % 4]) {
        spots["T" + k + j] = [f.T[k][j], 5, 14];
      }
    }
    const labelOn = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y) &&
      p.x > -10 && p.x < Core.WIDTH + 10 && p.y > -10 && p.y < Core.HEIGHT + 10;
    for (const key in labels) {
      const p = spots[key] && spots[key][0];
      const [dx, dy] = spots[key] ? [spots[key][1], spots[key][2]] : [7, -7];
      const more = key[0] === "E" || key[0] === "T" || key === "M";
      const show = state.showNames && labelOn(p) &&
        (more || key[0] === "A" || (state.showExtra && (key[0] === "C" || key[0] === "S")));
      labels[key].show(show);
      if (show) labels[key].set(p, key, dx, dy);
    }

    for (let k = 0; k < 4; k++) handles[k].set(state.A[k]);
    namesBox.checked = state.showNames;
    statementBox.checked = state.showStatement;
    extraBox.checked = state.showExtra;

    say(Core.describe(f, state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  for (const [box, key] of [[namesBox, "showNames"], [statementBox, "showStatement"],
    [extraBox, "showExtra"]]) {
    box.addEventListener("change", () => {
      state = Core.option(state, key, box.checked);
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start(state);
    cache = [null, null, null, null];
    render();
  });

  board.onTheme(render);
  render();
})();
