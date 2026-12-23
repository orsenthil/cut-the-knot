"use strict";

/*
 * Three Point Iterations on a Circle: SVG rendering and input only.
 * The geometry and Mobius classification live in
 * three-point-iterations-on-circle-core.js.
 *
 * P, Q, R are free draggable handles (inside or outside the circle) and X is
 * constrained to the circle c. Buttons step 1, 2, 10, or 100 single-chord
 * iterations, clear the trace (N = 0), or reset everything. Display options
 * match ThreePointIterationsOnCirclePanel: names, last point, 3 last points,
 * and 6 last points. There is nothing to win or lose: the applet is an
 * illustration.
 */

(() => {
  const Core = ThreePointIterationsOnCircleCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  // Main circle c
  board.circle(Core.CIRCLE.center, Core.CIRCLE.radius, "main-circle", circleLayer);

  // Dashed chord trace (all steps) and highlighted recent cycle (last 3 steps)
  const iterPath = board.el("path", { d: "" }, "iter-lines", lineLayer);
  const recentPath = board.el("path", { d: "" }, "recent-lines", lineLayer);

  // Up to 3 primary shown points and 3 secondary shown points (matching ShowPoints)
  const secondaryDots = [0, 1, 2].map(() =>
    board.point({ x: 0, y: 0 }, "dot dot-prev", 3.8, markLayer).show(false));
  const primaryDots = [0, 1, 2].map(() =>
    board.point({ x: 0, y: 0 }, "dot dot-last", 5.2, markLayer).show(false));

  // Labels for P, Q, R, X, Y
  const labelP = board.label({ x: 0, y: 0 }, "P", "pt-label pivot-label", 0, 0, labelLayer);
  const labelQ = board.label({ x: 0, y: 0 }, "Q", "pt-label pivot-label", 0, 0, labelLayer);
  const labelR = board.label({ x: 0, y: 0 }, "R", "pt-label pivot-label", 0, 0, labelLayer);
  const labelX = board.label({ x: 0, y: 0 }, "X", "pt-label start-label", 0, 0, labelLayer);
  const labelY = board.label({ x: 0, y: 0 }, "Y", "pt-label end-label", 0, 0, labelLayer);

  function outwardOffset(pt, from, dist) {
    const dx = pt.x - from.x;
    const dy = pt.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return [Math.round((dx / len) * dist), Math.round((dy / len) * dist) + 4];
  }

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function segmentsToPath(segs, fromIdx, toIdx) {
    let d = "";
    for (let i = fromIdx; i < toIdx; i++) {
      const s = segs[i];
      d += `M${s[0].x.toFixed(1)},${s[0].y.toFixed(1)}L${s[1].x.toFixed(1)},${s[1].y.toFixed(1)}`;
    }
    return d;
  }

  const makePivotHandle = (name) => board.handle(name, state[name], {
    r: 10, step: 5, shift: 15,
    cls: "geom-handle pivot-handle",
    layer: handleLayer,
    label: `Pivot ${name}. Drag it inside or outside the circle, or use the arrow keys.`,
    describe: (p) => `x ${Math.round(p.x)}, y ${Math.round(p.y)}`,
    clamp: (q) => Core.clampToBoard(q),
    onMove: (p) => {
      state = Core.withPoint(state, name, p);
      render();
    },
  });

  const handleP = makePivotHandle("P");
  const handleQ = makePivotHandle("Q");
  const handleR = makePivotHandle("R");

  const handleX = board.handle("X", state.X, {
    r: 10, step: 8, shift: 24,
    cls: "geom-handle start-handle",
    layer: handleLayer,
    label: "Starting point X on the circle. Drag it around the circle, or use the arrow keys.",
    describe: (p) => {
      const deg = Math.round(((Math.atan2(p.y - Core.CIRCLE.center.y, p.x - Core.CIRCLE.center.x) * 180) / Math.PI + 360) % 360);
      return `${deg} degrees`;
    },
    clamp: (q) => Core.projectToCircle(q, Core.CIRCLE),
    onMove: (p) => {
      state = Core.withPoint(state, "X", p);
      render();
    },
  });

  function formatStatus(g) {
    const n = g.steps;
    const a = g.analysis;
    if (n === 0) {
      return "N = 0. Press an iteration button to trace chords through P, Q, and R, or drag any point.";
    }
    const cycles = Math.floor(n / 3);
    const prefix = cycles >= 1
      ? `N = ${n} (${cycles} full ${cycles === 1 ? "cycle" : "cycles"}). `
      : `N = ${n}. `;

    if (a.regime === "singular") {
      return prefix + "A pivot lies right on the circle, so chords through it land on that pivot.";
    }
    if (a.regime === "elliptic") {
      if (Math.abs(a.tr) < 1e-6) {
        return prefix + "P, Q, and R are collinear: every point returns after 6 steps (2 cycles).";
      }
      return prefix + "No fixed point here (elliptic): the iterates rotate around the circle without converging.";
    }
    if (a.regime === "involution") {
      return prefix + "Collinear with exterior pivots: orbits alternate in a 6-step cycle (f² = id).";
    }
    if (a.regime === "parabolic") {
      return prefix + "Parabolic boundary: iterates converge slowly toward one fixed point on the circle.";
    }
    // hyperbolic or reversing-hyperbolic
    if (g.cycleStepDist !== null && g.cycleStepDist < 0.05) {
      return prefix + "Converged to the attracting fixed point X' (f(X') = X').";
    }
    const gap = g.cycleStepDist !== null ? ` (last cycle gap: ${g.cycleStepDist.toFixed(1)} px)` : "";
    return prefix + `Converging toward a fixed point on the circle${gap}.`;
  }

  function render() {
    const g = Core.compute(state);

    handleP.set(state.P);
    handleQ.set(state.Q);
    handleR.set(state.R);
    handleX.set(state.X);

    const split = Math.max(0, g.segments.length - 3);
    iterPath.setAttribute("d", segmentsToPath(g.segments, 0, split));
    recentPath.setAttribute("d", segmentsToPath(g.segments, split, g.segments.length));

    primaryDots.forEach((dot, i) => {
      if (i < g.shownPrimary.length) {
        dot.set(g.points[g.shownPrimary[i]]).show(true);
      } else {
        dot.show(false);
      }
    });
    secondaryDots.forEach((dot, i) => {
      if (i < g.shownSecondary.length) {
        dot.set(g.points[g.shownSecondary[i]]).show(true);
      } else {
        dot.show(false);
      }
    });

    const centroid = {
      x: (state.P.x + state.Q.x + state.R.x) / 3,
      y: (state.P.y + state.Q.y + state.R.y) / 3,
    };
    const [px, py] = outwardOffset(state.P, centroid, 16);
    const [qx, qy] = outwardOffset(state.Q, centroid, 16);
    const [rx, ry] = outwardOffset(state.R, centroid, 16);
    const [xx, xy] = outwardOffset(state.X, Core.CIRCLE.center, 18);
    const [yx, yy] = outwardOffset(g.last, Core.CIRCLE.center, 18);

    labelP.set(state.P, "P", px, py).show(state.showNames);
    labelQ.set(state.Q, "Q", qx, qy).show(state.showNames);
    labelR.set(state.R, "R", rx, ry).show(state.showNames);
    labelX.set(state.X, "X", xx, xy).show(state.showNames);
    labelY.set(g.last, "Y", yx, yy).show(state.showNames && g.showYLabel);

    say(formatStatus(g));

    if (window.Track) window.Track.state(state);
  }

  function syncControls() {
    nameBox.checked = state.showNames;
    for (const radio of showRadios) {
      radio.checked = radio.value === state.showWhich;
    }
  }

  const nameBox = document.getElementById("nameBox");
  const showRadios = Array.from(document.querySelectorAll('input[name="showWhich"]'));

  nameBox.addEventListener("change", () => {
    state = Core.withOption(state, "showNames", nameBox.checked);
    render();
  });

  showRadios.forEach((radio) => {
    radio.addEventListener("change", () => {
      if (radio.checked) {
        state = Core.withOption(state, "showWhich", radio.value);
        render();
      }
    });
  });

  const stepButtons = [
    ["step1Btn", 1],
    ["step2Btn", 2],
    ["step10Btn", 10],
    ["step100Btn", 100],
  ];
  stepButtons.forEach(([id, delta]) => {
    document.getElementById(id).addEventListener("click", () => {
      state = Core.addSteps(state, delta);
      render();
    });
  });

  document.getElementById("clearBtn").addEventListener("click", () => {
    state = Core.clearSteps(state);
    render();
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    syncControls();
    render();
  });

  syncControls();
  board.onTheme(render);
  render();
})();
