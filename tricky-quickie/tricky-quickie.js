"use strict";

/*
 * Browser UI for Tricky Quickie. The construction lives in
 * tricky-quickie-core.js; this file only draws it and takes input.
 *
 * Drag any corner A(i) of the polygon, or the starting point B0 on the last
 * side. Two chains of circles are rebuilt after every move: the first
 * (red circles, blue dots B(i)) and the second (blue circles, red dots C(i)).
 * "Show points" adds the applet's marks: yellow midpoint dots for an odd
 * number of sides, a thick orange segment B(i)C(i) for an even number.
 * "Show names" labels the vertices and, when the gap is wide enough, the
 * chain points. The side-count box is the applet's 3..20 spinner; New
 * polygon is its Reset().
 */

(() => {
  const C = TrickyQuickieCore;
  const statusEl = document.getElementById("status");
  const sidesInput = document.getElementById("sidesInput");
  const namesCheck = document.getElementById("namesCheck");
  const pointsCheck = document.getElementById("pointsCheck");
  const internalCheck = document.getElementById("internalCheck");
  const resetBtn = document.getElementById("resetBtn");
  const MAX = C.MAX_N;

  const board = Geom.board(document.getElementById("board"));
  const fill = board.layer("fill");
  const circlesL = board.layer("circles");
  const guides = board.layer("guides");
  const markers = board.layer("markers");
  const labels = board.layer("labels");
  const handlesL = board.layer("handles");

  let state = C.start({});

  /** Write the status line. "win", "lose" and "done" are the record's signals. */
  function say(text, kind) {
    statusEl.textContent = text;
    for (const k of ["win", "lose", "done"]) statusEl.classList.remove(k);
    if (kind) statusEl.classList.add(kind);
  }

  /* Every object is made once (for the largest polygon) and then moved with
     .set() or hidden with .show(), so a handle keeps keyboard focus. */
  const poly = board.polygon(state.A, "poly-fill", fill);
  const circ1 = [];
  const circ2 = [];
  const bDots = [];
  const cDots = [];
  const mpDots = [];
  const gapSegs = [];
  const aLabels = [];
  const bLabels = [];
  const cLabels = [];
  const mLabels = [];
  for (let i = 0; i < MAX; i++) {
    circ1.push(board.circle(state.A[0], 1, "circ1", circlesL));
    circ2.push(board.circle(state.A[0], 1, "circ2", circlesL));
    gapSegs.push(board.segment(state.A[0], state.A[0], "gap-seg", guides));
    bDots.push(board.point(state.A[0], "b-dot", 3.6, markers));
    cDots.push(board.point(state.A[0], "c-dot", 3.6, markers));
    mpDots.push(board.point(state.A[0], "mp-dot", 4.2, markers));
    aLabels.push(board.label(state.A[0], "A" + i, "pt-label", 8, -8, labels));
    bLabels.push(board.label(state.A[0], "B" + i, "pt-label", 8, -8, labels));
    cLabels.push(board.label(state.A[0], "C" + i, "pt-label", 8, -8, labels));
    mLabels.push(board.label(state.A[0], "M" + i, "pt-label mp-label", 8, -8, labels));
  }
  const dDot = board.point(state.A[0], "d-dot", 4, markers);
  const dLabel = board.label(state.A[0], "D", "pt-label", 8, -8, labels);

  const describe = (p) => `at x ${Math.round(p.x)}, y ${Math.round(p.y)} in the drawing`;
  const onVertex = (p, name) => {
    state = C.moveVertex(state, name, p);
    render();
  };
  const vertexHandles = [];
  for (let i = 0; i < MAX; i++) {
    vertexHandles.push(board.handle("A" + i, state.A[0], {
      r: 9, step: 5, layer: handlesL, describe, onMove: onVertex,
      label: `Corner A${i}. Drag it, or focus it and use the arrow keys to move it.`,
    }));
  }
  const b0Handle = board.handle("B0", state.A[0], {
    r: 9, step: 5, layer: handlesL, describe,
    label: "Starting point B0 on the last side. Drag it, or focus it and use the arrow keys to slide it along the side.",
    onMove: (p) => {
      state = C.moveB0(state, p);
      render();
    },
  });

  function render() {
    const g = C.geometry(state);
    const o = state.options;
    const n = state.n;
    const odd = n % 2 === 1;

    poly.set(state.A);
    b0Handle.set(g.B[0]);

    for (let i = 0; i < MAX; i++) {
      const on = i < n;
      vertexHandles[i].show(on);
      if (on) vertexHandles[i].set(state.A[i]);
      circ1[i].show(on && g.valid);
      circ2[i].show(on && g.valid);
      if (on && g.valid) {
        circ1[i].set(g.circle1[i], g.circle1[i].r);
        circ2[i].set(g.circle2[i], g.circle2[i].r);
      }
      const showPts = on && g.valid && o.points;
      bDots[i].show(showPts);
      cDots[i].show(showPts);
      if (showPts) {
        bDots[i].set(g.B[i]);
        cDots[i].set(g.C[i]);
      }
      // Odd n: a yellow midpoint dot. Even n: a thick B(i)C(i) segment.
      mpDots[i].show(showPts && odd);
      gapSegs[i].show(showPts && !odd);
      if (showPts && odd) mpDots[i].set(g.MP[i]);
      if (showPts && !odd) gapSegs[i].set(g.B[i], g.C[i]);

      aLabels[i].show(on && o.names);
      if (on && o.names) aLabels[i].set(state.A[i], "A" + i, 9, -9);
      const wide = showPts && g.gaps[i] > 20;
      bLabels[i].show(wide && o.names);
      cLabels[i].show(wide && o.names);
      mLabels[i].show(showPts && odd && o.names);
      if (wide && o.names) {
        bLabels[i].set(g.B[i], "B" + i, 9, -9);
        cLabels[i].set(g.C[i], "C" + i, 9, 16);
      }
      if (showPts && odd && o.names) mLabels[i].set(g.MP[i], "M" + i, 9, -9);
    }

    const showD = g.valid && o.points;
    dDot.show(showD);
    dLabel.show(showD && o.names);
    if (showD) {
      dDot.set(g.D);
      dLabel.set(g.D, "D", 9, -9);
    }

    if (!g.valid) {
      say("A circle misses its side line, so the chain stops there. " +
        "Slide B0 along the last side, or move a corner, until every circle meets the next side.");
    } else {
      const gap = g.gaps[0];
      const spread = Math.max(...g.gaps) - Math.min(...g.gaps);
      if (odd) {
        say(`Odd: ${n} sides. D lands back on B0, and every B–C gap is ${gap.toFixed(1)} ` +
          `drawing units (largest difference ${spread.toExponential(1)}); the yellow midpoints never move. ` +
          "Slide B0 and watch them stay put.");
      } else {
        say(`Even: ${n} sides. Every B–C gap is t = ${gap.toFixed(1)} drawing units ` +
          `(the same for any B0); D ends up elsewhere on the last side. ` +
          "The thick orange segments are all that same thickness.");
      }
    }

    // The position, for the player's record and the tutor (board units).
    if (window.Track) {
      window.Track.state({ n: state.n, A: state.A, coefM: state.coefM, options: state.options });
    }
  }

  namesCheck.checked = state.options.names;
  pointsCheck.checked = state.options.points;
  internalCheck.checked = state.options.allowInternalTouch;
  sidesInput.value = String(state.n);

  namesCheck.addEventListener("change", () => {
    state = C.setOption(state, "names", namesCheck.checked);
    render();
  });
  pointsCheck.addEventListener("change", () => {
    state = C.setOption(state, "points", pointsCheck.checked);
    render();
  });
  internalCheck.addEventListener("change", () => {
    state = C.setOption(state, "allowInternalTouch", internalCheck.checked);
    render();
  });

  sidesInput.addEventListener("change", () => {
    const next = C.setN(state, Number(sidesInput.value));
    if (next !== state) state = next;
    sidesInput.value = String(state.n);
    render();
  });

  resetBtn.addEventListener("click", () => {
    state = C.reset(state);
    sidesInput.value = String(state.n);
    render();
  });

  board.onTheme(render);
  render();
})();
