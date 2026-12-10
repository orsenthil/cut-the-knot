"use strict";

/*
 * Browser UI for the circle of six circumcenters. The geometry lives in
 * circle-of-6circum-core.js; this file only draws it and takes input.
 *
 * Drag a corner A, B or C and the medians are rebuilt (the M points return
 * to the side midpoints). Drag any M point, or use the slide, and all three
 * M points move together along their medians with one common slide value,
 * while the six circumcenters glide along the sides of the fixed triangle
 * S and stay on one circle. The checkboxes are the applet's display
 * options; "++" cycles through the three trapezoids made by opposite
 * sides of the hexagon, then highlights the whole hexagon.
 */

(() => {
  const C = CircleOf6circumCore;
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const pairBtn = document.getElementById("pairBtn");
  const slider = document.getElementById("uRange");
  const toggles = {
    names: document.getElementById("namesCheck"),
    circle: document.getElementById("circleCheck"),
    hexagon: document.getElementById("hexagonCheck"),
    bisectors: document.getElementById("bisectorsCheck"),
    triangles: document.getElementById("trianglesCheck"),
    moreCircles: document.getElementById("moreCirclesCheck"),
    diagonals: document.getElementById("diagonalsCheck"),
    symAxes: document.getElementById("symAxesCheck"),
    circum: document.getElementById("circumCheck"),
    homothety: document.getElementById("homothetyCheck"),
  };

  const board = Geom.board(document.getElementById("board"));
  const fill = board.layer("fill");
  const guides = board.layer("guides");
  const circles = board.layer("circles");
  const shapes = board.layer("shapes");
  const markers = board.layer("markers");
  const labels = board.layer("labels");
  const handles = board.layer("handles");

  let state = C.start({});

  /** Write the status line. "done" marks the exceptional case reached. */
  function say(text, kind) {
    statusEl.textContent = text;
    for (const k of ["win", "lose", "done"]) statusEl.classList.remove(k);
    if (kind) statusEl.classList.add(kind);
  }

  const dummy = { x: 0, y: 0 };
  const tri = board.polygon([state.A, state.B, state.C], "tri-fill", fill);
  const extLines = [];
  for (let i = 0; i < 6; i++) extLines.push(board.segment(dummy, dummy, "ext-line", guides));
  const medians = [0, 1, 2].map(() => board.segment(dummy, dummy, "median-line", guides));

  const mainCircle = board.circle(dummy, 1, "main-circle", circles);
  const extraCircles = [0, 1, 2, 3, 4, 5].map((i) =>
    board.circle(dummy, 1, i < 3 ? "extra-circle extra-po" : "extra-circle extra-qo", circles));

  const bisLines = [0, 1, 2, 3, 4, 5].map((i) =>
    board.line(dummy, dummy, i < 3 ? "bis-line bis-s" : "bis-line bis-d", shapes));
  const diagLines = [0, 1, 2].map(() => board.line(dummy, dummy, "diag-line", shapes));
  const symLines = [0, 1, 2].map(() => board.line(dummy, dummy, "sym-line", shapes));
  const triPO = [0, 1, 2].map(() => board.segment(dummy, dummy, "tri-seg tri-po", shapes));
  const triQO = [0, 1, 2].map(() => board.segment(dummy, dummy, "tri-seg tri-qo", shapes));
  const hexSegs = [0, 1, 2, 3, 4, 5].map(() => board.segment(dummy, dummy, "hex-seg", shapes));
  const trapPoly = board.polygon([dummy, dummy, dummy, dummy], "trapezoid", shapes);
  const homLines = [0, 1, 2].map(() => board.segment(dummy, dummy, "homothety-line", shapes));
  const diagSegs = [0, 1, 2].map(() => board.segment(dummy, dummy, "diag-seg", shapes));

  const ccDots = [0, 1, 2, 3, 4, 5].map((i) =>
    board.point(dummy, i < 3 ? "cc-dot cc-po" : "cc-dot cc-qo", 3.6, markers));
  const gDot = board.point(dummy, "g-dot", 4, markers);
  const centreDot = board.point(dummy, "centre-dot", 4.5, markers);
  const sDots = [0, 1, 2].map(() => board.point(dummy, "s-dot", 3, markers));
  const dDots = [0, 1, 2].map(() => board.point(dummy, "d-dot", 3, markers));
  const oSDots = [board.point(dummy, "circum-dot circum-s", 4.5, markers),
    board.point(dummy, "circum-dot circum-d", 4.5, markers)];
  const pivotDots = [0, 1].map(() => board.point(dummy, "pivot-dot", 4.5, markers));

  const labelNames = ["A", "B", "C", "MA", "MB", "MC", "G",
    "PO0", "PO1", "PO2", "QO0", "QO1", "QO2", "OS", "OD"];
  const labelText = {
    A: "A", B: "B", C: "C", MA: "MA", MB: "MB", MC: "MC", G: "G",
    PO0: "OBC", PO1: "OCA", PO2: "OAB", QO0: "OCB", QO1: "OAC", QO2: "OBA",
    OS: "OS", OD: "OD",
  };
  const offsets = {
    A: [-16, 18], B: [8, 18], C: [-8, -10],
    MA: [8, -8], MB: [-20, -8], MC: [8, 16], G: [8, 16],
    PO0: [8, -8], PO1: [8, -8], PO2: [-24, 16],
    QO0: [-24, -8], QO1: [-24, 16], QO2: [8, 16],
    OS: [8, -8], OD: [8, 16],
  };
  const text = {};
  for (const n of labelNames) {
    text[n] = board.label(dummy, labelText[n], "pt-label", offsets[n][0], offsets[n][1], labels);
  }

  const clamp = (p) => C.clampToBoard(p);
  const describe = (p) => `at x ${Math.round(p.x)}, y ${Math.round(p.y)} in the drawing`;
  const onVertex = (p, name) => {
    state = C.moveVertex(state, name, p);
    render();
  };
  const onM = (p, name) => {
    state = C.moveM(state, name, p);
    render();
  };
  const handlesById = {
    A: board.handle("A", state.A, { r: 9, step: 4, layer: handles, clamp, describe, onMove: onVertex,
      label: "Vertex A. Drag it, or focus it and use the arrow keys to move it." }),
    B: board.handle("B", state.B, { r: 9, step: 4, layer: handles, clamp, describe, onMove: onVertex,
      label: "Vertex B. Drag it, or focus it and use the arrow keys to move it." }),
  };
  handlesById.C = board.handle("C", state.C, { r: 9, step: 4, layer: handles, clamp, describe, onMove: onVertex,
    label: "Vertex C. Drag it, or focus it and use the arrow keys to move it." });
  ["MA", "MB", "MC"].forEach((n, i) => {
    const g0 = C.geometry(state);
    handlesById[n] = board.handle(n, g0.M[i], {
      r: 8, step: 4, layer: handles, clamp, describe, onMove: onM, cls: "geom-handle m-handle",
      label: `Point ${n}. Drag it along its median, or focus it and use the arrow keys; ` +
        "the other two M points follow with the same slide.",
    });
  });

  function showPair(shape, on, a, b) {
    if (on && a && b) {
      shape.set(a, b);
      shape.show(true);
    } else {
      shape.show(false);
    }
  }

  function render() {
    const g = C.geometry(state);
    const o = state.options;
    const V = g.V;

    tri.set(V);
    tri.show(true);

    const extPairs = [];
    for (let i = 0; i < 3; i++) {
      extPairs.push([g.M[i], V[(i + 1) % 3]], [g.M[i], V[(i + 2) % 3]]);
    }
    extLines.forEach((s, i) => showPair(s, true, extPairs[i][0], extPairs[i][1]));
    for (let i = 0; i < 3; i++) showPair(medians[i], true, V[i], g.M[i]);

    const mainOn = g.valid && o.circle;
    if (mainOn) {
      mainCircle.set(g.sixCircle.centre, g.sixCircle.radius);
      mainCircle.show(true);
    } else mainCircle.show(false);

    g.extraCircles.forEach((c, i) => {
      const on = g.valid && o.moreCircles && c;
      if (on) {
        extraCircles[i].set(c.centre, c.radius);
        extraCircles[i].show(true);
      } else extraCircles[i].show(false);
    });

    const bisOn = g.valid && o.bisectors;
    g.bisectorLines.forEach((ln, i) => showPair(bisLines[i], bisOn && ln.a && ln.b, ln.a, ln.b));
    if (!bisOn) bisLines.forEach((s) => s.show(false));

    for (let i = 0; i < 3; i++) {
      showPair(diagLines[i], g.valid && o.diagonals, g.PO[i], g.QO[i]);
      const segOn = g.valid && g.PO[i] && g.QO[i] &&
        (o.diagonals || (g.exceptional && state.u > 0));
      showPair(diagSegs[i], segOn, g.PO[i], g.QO[i]);
      if (g.PO.every(Boolean) && g.QO.every(Boolean)) {
        const a = C.midpoint(g.PO[(i + 1) % 3], g.QO[(i + 2) % 3]);
        const b = C.midpoint(g.QO[(i + 1) % 3], g.PO[(i + 2) % 3]);
        showPair(symLines[i], g.valid && o.symAxes, a, b);
      } else symLines[i].show(false);
    }

    for (let i = 0; i < 3; i++) {
      showPair(triPO[i], g.valid && o.triangles, g.PO[i], g.PO[(i + 1) % 3]);
      showPair(triQO[i], g.valid && o.triangles, g.QO[i], g.QO[(i + 1) % 3]);
      showPair(hexSegs[i], g.valid && o.hexagon, g.hexagon[i], g.hexagon[(i + 1) % 6]);
      showPair(hexSegs[i + 3], g.valid && o.hexagon, g.hexagon[i + 3], g.hexagon[(i + 4) % 6]);
      hexSegs[i].node.setAttribute("class", state.pair === 3 ? "hex-seg hex-hot" : "hex-seg");
      hexSegs[i + 3].node.setAttribute("class", state.pair === 3 ? "hex-seg hex-hot" : "hex-seg");
    }

    const trap = g.trapezoids[state.pair];
    if (g.valid && trap && state.pair < 3) {
      trapPoly.set(trap);
      trapPoly.show(true);
    } else trapPoly.show(false);

    const homOn = g.valid && o.bisectors && o.homothety;
    for (let i = 0; i < 3; i++) showPair(homLines[i], homOn, g.sP[i], g.sQ[i]);

    const six = g.PO.concat(g.QO);
    six.forEach((p, i) => {
      ccDots[i].show(g.valid && Boolean(p));
      if (p) ccDots[i].set(p);
    });
    gDot.set(g.G);
    gDot.show(true);
    centreDot.show(g.valid && Boolean(g.sixCircle));
    if (g.sixCircle) centreDot.set(g.sixCircle.centre);
    g.S.forEach((p, i) => {
      sDots[i].show(Boolean(bisOn && p));
      if (p) sDots[i].set(p);
    });
    g.D.forEach((p, i) => {
      dDots[i].show(Boolean(bisOn && p));
      if (p) dDots[i].set(p);
    });
    const circumOn = g.valid && o.bisectors && o.circum;
    [[g.oSbis, 0], [g.oDbis, 1]].forEach(([p, i]) => {
      oSDots[i].show(Boolean(circumOn && p));
      if (p) oSDots[i].set(p);
    });
    [g.pivotP, g.pivotQ].forEach((p, i) => {
      pivotDots[i].show(Boolean(g.valid && o.moreCircles && p));
      if (p) pivotDots[i].set(p);
    });

    // Handles follow the derived points (an M handle shows its projection
    // onto its median, which is where the core puts it).
    handlesById.A.set(state.A);
    handlesById.B.set(state.B);
    handlesById.C.set(state.C);
    ["MA", "MB", "MC"].forEach((n, i) => handlesById[n].set(g.M[i]));

    // Labels.
    const showNames = o.names;
    text.A.show(showNames); if (showNames) text.A.set(state.A, "A");
    text.B.show(showNames); if (showNames) text.B.set(state.B, "B");
    text.C.show(showNames); if (showNames) text.C.set(state.C, "C");
    ["MA", "MB", "MC"].forEach((n, i) => {
      text[n].show(showNames);
      if (showNames) text[n].set(g.M[i], labelText[n]);
    });
    text.G.show(showNames);
    if (showNames) text.G.set(g.G, "G");
    const sixLabels = ["PO0", "PO1", "PO2", "QO0", "QO1", "QO2"];
    sixLabels.forEach((n, i) => {
      const on = showNames && g.valid && Boolean(six[i]);
      text[n].show(on);
      if (on) text[n].set(six[i], labelText[n]);
    });
    text.OS.show(Boolean(circumOn && showNames && g.oSbis));
    if (circumOn && showNames && g.oSbis) text.OS.set(g.oSbis, "OS");
    text.OD.show(Boolean(circumOn && showNames && g.oDbis));
    if (circumOn && showNames && g.oDbis) text.OD.set(g.oDbis, "OD");

    // Controls follow the state.
    for (const name in toggles) toggles[name].checked = o[name];
    toggles.circum.disabled = !o.bisectors;
    toggles.homothety.disabled = !o.bisectors;
    if (document.activeElement !== slider) slider.value = String(Math.round(state.u * 100));

    // Status line.
    if (!g.valid) {
      if (Math.abs(state.u) < 1e-9) {
        say("All three M points have moved onto G, so the six small triangles have collapsed. " +
          "Slide the M points away from G, or drag one of them.");
      } else {
        say("Move A, B and C so they form a triangle; the six circumcenters cannot be drawn from a straight line.");
      }
    } else if (g.exceptional && state.u > 0) {
      say("Exceptional case: GMA = AG, and the other two match as well. " +
        "The trapezoids are rectangles, and the circle through the six circumcenters is centred at G.", "done");
    } else if (g.exceptional) {
      say("The M points sit on A, B and C, so the six circumcenters fall into the three corners of " +
        "triangle S, each corner twice. The circle is the circumcircle of S.");
    } else {
      let msg = `The six circumcenters lie on one circle (radius ${g.sixCircle.radius.toFixed(1)}). ` +
        "Drag an M point: they glide along the sides of the fixed triangle S and stay on the circle.";
      if (state.pair < 3) msg += ` Highlighting trapezoid pair ${state.pair + 1} of 3 — press ++ for the next.`;
      else msg += " All three trapezoid pairs are highlighted together — press ++ to start again.";
      say(msg);
    }

    // The position, for the player's record and the tutor (board units).
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, C: state.C, M: g.M, G: g.G,
        u: state.u, pair: state.pair, options: state.options,
        sixCircle: g.sixCircle,
      });
    }
  }

  for (const name in toggles) {
    const box = toggles[name];
    box.addEventListener("change", () => {
      state = C.setOption(state, name, box.checked);
      render();
    });
  }
  pairBtn.addEventListener("click", () => {
    state = C.cyclePair(state);
    render();
  });
  slider.addEventListener("input", () => {
    state = C.setU(state, Number(slider.value) / 100);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = C.start({});
    render();
  });

  board.onTheme(render);
  render();
})();
