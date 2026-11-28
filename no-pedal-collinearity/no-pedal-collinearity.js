"use strict";

/*
 * No-Pedal Collinearity — the drawing and the input. The core holds the
 * geometry: a triangle ABC, a point O off its sides and a crossing line that
 * meets them at P, Q and R. The stage shows the cevians through O, the lines
 * AP, BQ, CR and B'C', C'A', A'B', their meetings X, Y, Z and the green line
 * those three points always share. A, B, C, O, the line's two ends and its
 * middle are focusable handles; arrow keys move them. There is nothing to win.
 */

(function () {
  const Core = NoPedalCollinearityCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("names");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});

  // Back to front: the crossing line, the final collinear line, the triangle,
  // cevians, the two triples of joining lines, marked points, labels, and
  // lastly the handles, which keep keyboard focus when the rest is redrawn.
  const guides = board.layer("guides");
  const sidesLayer = board.layer("sides");
  const cevianLayer = board.layer("cevians");
  const joinsLayer = board.layer("joins");
  const marks = board.layer("marks");
  const namesLayer = board.layer("names");
  const handlesLayer = board.layer("handles");

  const OFF = { x: -100, y: -100 };
  const transversal = board.line(OFF, { x: -99, y: -99 }, "transversal", guides);
  const collinear = board.line(OFF, { x: -99, y: -99 }, "collinear-line", guides);
  const triangle = board.polygon([OFF, OFF, OFF], "side", sidesLayer);
  const cevians = Array.from({ length: 3 }, () =>
    board.segment(OFF, OFF, "cevian", cevianLayer));
  const vertexJoins = Array.from({ length: 3 }, () =>
    board.segment(OFF, OFF, "vertex-join", joinsLayer));
  const primeJoins = Array.from({ length: 3 }, () =>
    board.segment(OFF, OFF, "prime-join", joinsLayer));
  const crossDots = Array.from({ length: 3 }, () =>
    board.point(OFF, "cross-dot", 4, marks));
  const primeDots = Array.from({ length: 3 }, () =>
    board.point(OFF, "prime-dot", 4, marks));
  const finalDots = Array.from({ length: 3 }, () =>
    board.point(OFF, "final-dot", 5, marks));
  const labels = {};
  for (const name of ["A", "B", "C", "O", "P", "Q", "R", "A'", "B'", "C'", "X", "Y", "Z"]) {
    labels[name] = board.label(OFF, name, "point-label", 8, -9, namesLayer);
  }

  /** `#status` is how the player's record sees that the picture was explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    const opts = state.options;

    uiHandles.A.set(g.A);
    uiHandles.B.set(g.B);
    uiHandles.C.set(g.C);
    uiHandles.O.set(g.O);
    uiHandles.line1.set(state.line[0]);
    uiHandles.line2.set(state.line[1]);
    uiHandles.lineMid.set(Core.midpoint(state.line[0], state.line[1]));

    triangle.set([g.A, g.B, g.C]);
    transversal.set(state.line[0], state.line[1]);
    if (g.collinear) collinear.set(g.collinear[0], g.collinear[1]).show(true);
    else collinear.show(false);

    const crossings = [g.P, g.Q, g.R];
    const primes = [g.Ap, g.Bp, g.Cp];
    const finals = [g.X, g.Y, g.Z];
    for (let i = 0; i < 3; i++) {
      const after = (i + 1) % 3, before = (i + 2) % 3;
      const origin = [g.A, g.B, g.C][i];
      if (crossings[i]) vertexJoins[i].set(origin, crossings[i]).show(true);
      else vertexJoins[i].show(false);
      cevians[i].set(origin, primes[i] || g.O).show(true);
      if (primes[after] && primes[before]) {
        primeJoins[i].set(primes[after], primes[before]).show(true);
      } else primeJoins[i].show(false);
      crossDots[i].set(crossings[i] || OFF).show(Boolean(crossings[i]));
      primeDots[i].set(primes[i] || OFF).show(Boolean(primes[i]));
      finalDots[i].set(finals[i] || OFF).show(Boolean(finals[i]));
    }

    const marked = {
      A: g.A, B: g.B, C: g.C, O: g.O,
      P: g.P, Q: g.Q, R: g.R,
      "A'": g.Ap, "B'": g.Bp, "C'": g.Cp,
      X: g.X, Y: g.Y, Z: g.Z,
    };
    for (const name of Object.keys(labels)) {
      labels[name].set(marked[name] || OFF).show(opts.names && Boolean(marked[name]));
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: g.A, B: g.B, C: g.C, O: g.O, line: g.line,
        P: g.P, Q: g.Q, R: g.R, Ap: g.Ap, Bp: g.Bp, Cp: g.Cp,
        X: g.X, Y: g.Y, Z: g.Z, collinear: g.collinear, options: opts,
      });
    }
  }

  const handleOptions = {
    step: 5, shift: 15, r: 10, layer: handlesLayer,
    clamp: (p) => Core.clampPoint(p),
  };
  const uiHandles = {};
  for (const name of ["A", "B", "C", "O"]) {
    uiHandles[name] = board.handle(name, state[name], Object.assign({}, handleOptions, {
      label: name === "O"
        ? "Point O. Drag it, or focus it and use the arrow keys, to move the point the cevians pass through."
        : `Point ${name} of the triangle. Drag it, or focus it and use the arrow keys to move the triangle.`,
      onMove: (p) => { state = Core.move(state, name, p); render(); },
    }));
  }
  uiHandles.line1 = board.handle("line1", state.line[0], Object.assign({}, handleOptions, {
    label: "First end of the crossing line. Drag or use arrow keys near the border to turn the line.",
    onMove: (p) => { state = Core.move(state, "line1", p); render(); },
  }));
  uiHandles.line2 = board.handle("line2", state.line[1], Object.assign({}, handleOptions, {
    label: "Second end of the crossing line. Drag or use arrow keys near the border to turn the line.",
    onMove: (p) => { state = Core.move(state, "line2", p); render(); },
  }));
  uiHandles.lineMid = board.handle("lineMid", Core.midpoint(state.line[0], state.line[1]),
    Object.assign({}, handleOptions, {
      r: 8,
      label: "Middle of the crossing line. Drag or use arrow keys to slide the whole line.",
      onMove: (p) => { state = Core.move(state, "lineMid", p); render(); },
    }));

  namesBox.addEventListener("change", () => {
    state = Core.setOption(state, "names", namesBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    namesBox.checked = state.options.names;
    render();
  });

  // Colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
