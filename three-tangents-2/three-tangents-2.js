"use strict";

/*
 * Three Tangents Theorem II (ThreeTangents2): drawing and input only.
 * The geometry lives in three-tangents-2-core.js. Three draggable,
 * keyboard-accessible points A, B, X define a circle; its tangents at A, B, X
 * meet at E, F, W, and the three lines AF, BE, WX always meet at a single
 * point G. There is nothing to win or lose: the applet is an illustration.
 */

(() => {
  const Core = ThreeTangents2Core;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  // Circumcircle through A, B, X
  const mainCircle = board.circle({ x: 0, y: 0 }, 1, "main-circle", circleLayer);

  // Three concurrent lines: AF, BE, WX (clipped to viewBox)
  const lineAF = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "cevian-line", lineLayer);
  const lineBE = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "cevian-line", lineLayer);
  const lineWX = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "cevian-line", lineLayer);

  // Three tangent lines at A, B, X (clipped to viewBox)
  const tanA = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "tangent-line", lineLayer);
  const tanB = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "tangent-line", lineLayer);
  const tanX = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "tangent-line", lineLayer);

  // Constructed intersection points: E, F, W, and concurrency point G
  const dotE = board.point({ x: 0, y: 0 }, "dot dot-vertex", 4.5, markLayer);
  const dotF = board.point({ x: 0, y: 0 }, "dot dot-vertex", 4.5, markLayer);
  const dotW = board.point({ x: 0, y: 0 }, "dot dot-vertex-w", 4.5, markLayer);
  const dotG = board.point({ x: 0, y: 0 }, "dot dot-g", 5.5, markLayer);

  // Point labels: A, B, X, E, F, W, G
  const labels = {
    A: board.label({ x: 0, y: 0 }, "A", "pt-label handle-label", 0, 0, labelLayer),
    B: board.label({ x: 0, y: 0 }, "B", "pt-label handle-label", 0, 0, labelLayer),
    X: board.label({ x: 0, y: 0 }, "X", "pt-label handle-label", 0, 0, labelLayer),
    E: board.label({ x: 0, y: 0 }, "E", "pt-label vertex-label", 0, 0, labelLayer),
    F: board.label({ x: 0, y: 0 }, "F", "pt-label vertex-label", 0, 0, labelLayer),
    W: board.label({ x: 0, y: 0 }, "W", "pt-label vertex-label", 0, 0, labelLayer),
    G: board.label({ x: 0, y: 0 }, "G", "pt-label g-label", 0, 0, labelLayer),
  };

  /** Place a label slightly outward from a reference center (as in DoubPointSubscriptNice). */
  function outwardOffset(pt, from, dist) {
    const dx = pt.x - from.x;
    const dy = pt.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return [Math.round((dx / len) * dist), Math.round((dy / len) * dist) + 4];
  }

  /** Check whether a point lies inside (or close to) the viewBox so its label stays visible. */
  function inView(pt) {
    if (!pt) return false;
    return pt.x > -20 && pt.x < Core.APPLET.width + 20 &&
           pt.y > -20 && pt.y < Core.APPLET.height + 20;
  }

  /** Clamp a label's anchor slightly inward if it sits near a viewBox edge. */
  function placeLabel(lbl, pt, from, dist, visible) {
    if (!visible || !inView(pt)) {
      lbl.show(false);
      return;
    }
    const [dx, dy] = outwardOffset(pt, from, dist);
    const x = Math.max(12, Math.min(Core.APPLET.width - 12, pt.x + dx));
    const y = Math.max(16, Math.min(Core.APPLET.height - 8, pt.y + dy));
    lbl.set({ x, y }, undefined, 0, 0).show(true);
  }

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handles = ["A", "B", "X"].map((name) => board.handle(name, state[name], {
    r: 12, step: 4, shift: 10, cls: "geom-handle point-handle", layer: handleLayer,
    label: "Point " + name + ". Drag it, or focus it and use the arrow keys, to move the circle and its tangents.",
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p, n) => {
      state = Core.withPoint(state, n, p);
      render();
    },
  }));

  function render() {
    const g = Core.compute(state);

    handles[0].set(state.A);
    handles[1].set(state.B);
    handles[2].set(state.X);

    if (!g.valid) {
      mainCircle.show(false);
      [lineAF, lineBE, lineWX, tanA, tanB, tanX].forEach((l) => l.show(false));
      [dotE, dotF, dotW, dotG].forEach((d) => d.show(false));
      ["E", "F", "W", "G"].forEach((k) => labels[k].show(false));
      const mid = {
        x: (state.A.x + state.B.x + state.X.x) / 3,
        y: (state.A.y + state.B.y + state.X.y) / 3,
      };
      ["A", "B", "X"].forEach((k) => placeLabel(labels[k], state[k], mid, 16, state.showNames));

      say("Points A, B, and X lie on one line, so there is no circle through them. Move one point slightly.");
      if (window.Track) window.Track.state(state);
      return;
    }

    const O = g.circle.center;

    mainCircle.set(O, g.circle.radius).show(true);

    tanA.set(g.tangents.A[0], g.tangents.A[1]).show(true);
    tanB.set(g.tangents.B[0], g.tangents.B[1]).show(true);
    tanX.set(g.tangents.X[0], g.tangents.X[1]).show(true);

    lineAF.set(g.lines.AF[0], g.lines.AF[1]).show(true);
    lineBE.set(g.lines.BE[0], g.lines.BE[1]).show(true);
    lineWX.set(g.lines.WX[0], g.lines.WX[1]).show(true);

    if (g.E) dotE.set(g.E).show(true); else dotE.show(false);
    if (g.F) dotF.set(g.F).show(true); else dotF.show(false);
    if (g.W) dotW.set(g.W).show(true); else dotW.show(false);
    if (g.G) dotG.set(g.G).show(true); else dotG.show(false);

    placeLabel(labels.A, state.A, O, 18, state.showNames);
    placeLabel(labels.B, state.B, O, 18, state.showNames);
    placeLabel(labels.X, state.X, O, 18, state.showNames);
    placeLabel(labels.E, g.E, O, 15, state.showNames);
    placeLabel(labels.F, g.F, O, 15, state.showNames);
    placeLabel(labels.W, g.W, O, 15, state.showNames);
    placeLabel(labels.G, g.G, O, 16, state.showNames);

    if (g.role === "incircle") {
      say("Incircle: the circle sits inside triangle EFW, and AF, BE, and WX meet at its Gergonne point G.");
    } else if (g.role === "parallel") {
      say("Two tangents are parallel (one corner of EFW moved to infinity), and the three lines still meet at G.");
    } else {
      say("Excircle: the circle touches triangle EFW from outside, and AF, BE, and WX still meet at one point G.");
    }

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const nameBox = document.getElementById("nameBox");
  nameBox.checked = state.showNames;
  nameBox.addEventListener("change", () => {
    state = Core.withFlag(state, "showNames", nameBox.checked);
    render();
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    nameBox.checked = state.showNames;
    render();
  });

  board.onTheme(render);
  render();
})();
