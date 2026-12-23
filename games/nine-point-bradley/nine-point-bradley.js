"use strict";

/*
 * The page for Nine Point Bradley: drawing and input only; the geometry is in
 * nine-point-bradley-core.js. An SVG holds triangle ABC with three draggable
 * corners, the Fermat/isogonic point F, the three nine-point circles built
 * from F and two corners, their centres Ta, Tb, Tc, the Euler lines through
 * the corresponding centroids, and the circle through the five points.
 *
 * The three checkboxes are the applet's "names", "statement" and "premises"
 * boxes. Only "names" starts ticked (the applet's show=1 parameter). This is
 * an illustration: no move wins or loses, so the status line reports the
 * configuration instead of a result.
 */

(function () {
  const Core = NinePointBradleyCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesBox = document.getElementById("showNames");
  const premiseBox = document.getElementById("showPremise");
  const statementBox = document.getElementById("showStatement");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 12, view.x + view.width - 12),
    y: Geom.clamp(p.y, view.y + 12, view.y + view.height - 12),
  });
  const ok = (p) => Core.finite(p);

  let state = Core.start();
  const initial = Core.measure(state); // finite placeholders for the SVG objects

  const circlesLayer = board.layer("ninepoint-circles");
  const premiseLayer = board.layer("premise-lines");
  const eulerLayer = board.layer("euler-lines");
  const sideLayer = board.layer("triangle");
  const tLayer = board.layer("centre-triangle");
  const bigCircleLayer = board.layer("statement-circle");
  const arcLayer = board.layer("angle-marks");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const segment = (cls, layer) => board.segment(initial.A[0], initial.A[1], cls, layer || sideLayer);
  const line = (cls, layer) => board.line(initial.A[0], initial.A[1], cls, layer || premiseLayer);
  const circle = (c, r, cls, layer) => board.circle(c, r, cls, layer);
  const dot = (cls, r) => board.point(initial.F, cls, r, dotLayer);
  const label = (text, dx, dy) => board.label(initial.F, text, "point-label", dx, dy, labelLayer);

  function setLine(shape, p, q, on) {
    if (ok(p) && ok(q)) { shape.set(p, q); shape.show(Boolean(on)); }
    else shape.show(false);
  }
  function setDot(shape, p, on) {
    if (ok(p)) { shape.set(p); shape.show(Boolean(on)); }
    else shape.show(false);
  }
  function setLabel(shape, p, text, on) {
    if (ok(p)) { shape.set(p, text); shape.show(Boolean(on)); }
    else shape.show(false);
  }

  /* The applet always draws the three Euler lines and the T triangle. */
  const eulerLines = [0, 1, 2].map(() => line("euler-line", eulerLayer));
  const sides = [0, 1, 2].map(() => segment("side-line"));
  const cevians = [0, 1, 2].map(() => segment("cevian-line"));
  const tSides = [0, 1, 2].map(() => segment("t-side", tLayer));

  /* "Premises": the three nine-point circles and the Napoleon cevians. */
  const npCircles = [0, 1, 2].map((i) => circle(initial.T[i].center, initial.T[i].radius,
    "np-circle", circlesLayer));
  const napoleonLines = [];
  for (let i = 0; i < 9; i++) napoleonLines.push(line("napoleon-line"));
  const fpLines = [0, 1, 2].map(() => segment("fp-line", premiseLayer));
  const faLines = [0, 1, 2].map(() => segment("fa-line", premiseLayer));

  /* "Statement": the circle through F, G, Ta, Tb, Tc and the 60-degree arcs. */
  const bigCircle = circle(initial.Circle.center, initial.Circle.radius, "big-circle", bigCircleLayer);
  const arcs = [0, 1, 2].map(() => board.angleArc(initial.T[0].center, initial.T[1].center,
    initial.T[2].center, 14, "angle-arc", arcLayer));
  const arcLabels = [0, 1, 2].map(() => label("", 15, -10, "angle-label"));
  arcLabels.forEach((l) => l.node.setAttribute("class", "angle-label"));

  const dots = {
    F: dot("f-dot", 6), G: dot("centroid-dot", 6),
    G0: dot("g-dot", 5), G1: dot("g-dot", 5), G2: dot("g-dot", 5),
    T0: dot("t-dot", 5.5), T1: dot("t-dot", 5.5), T2: dot("t-dot", 5.5),
    M0: dot("m-dot", 4), M1: dot("m-dot", 4), M2: dot("m-dot", 4),
    N0: dot("n-dot", 4), N1: dot("n-dot", 4), N2: dot("n-dot", 4),
  };
  const labelSpecs = [
    ["A", 0, -17, 22], ["B", 1, -18, -9], ["C", 2, 11, 2],
    ["T\u2090", "T0", 9, -8], ["T\u1d66", "T1", 9, -8], ["T\u1d63", "T2", 9, -8],
    ["G\u2090", "G0", 9, -8], ["G\u1d66", "G1", 9, -8], ["G\u1d63", "G2", 9, -8],
    ["F", "F", -17, -9], ["G", "G", -17, -9],
    ["L", "M0", -17, 19], ["M", "M1", -17, 19], ["N", "M2", -17, 19],
    ["U", "N0", 8, -8], ["V", "N1", 8, -8], ["W", "N2", 8, -8],
  ];
  const pointLabels = labelSpecs.map(([text, key, dx, dy]) => ({
    text: text, key: key, node: label(text, dx, dy),
  }));

  /** Status line under the board. An illustration has no win or loss. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    /* Keep the draggable dots on the position being drawn, including after
       Reset, and speak the current coordinates to keyboard players. */
    hA.set(state.A);
    hB.set(state.B);
    hC.set(state.C);
    const m = Core.measure(state);
    const cl = Core.claims(state);
    const usable = cl.usable;
    const T = m.T.map((c) => c.center);

    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      setLine(sides[i], m.A[i], m.A[j], true);
      setLine(cevians[i], m.A[i], m.F, usable);
      setLine(eulerLines[i], T[i], m.G[i], usable);
      setLine(tSides[i], T[i], T[j], usable);
    }
    for (let i = 0; i < npCircles.length; i++) {
      if (usable && ok(T[i]) && Number.isFinite(m.T[i].radius)) {
        npCircles[i].set(T[i], m.T[i].radius);
        npCircles[i].show(state.showPremise);
      } else npCircles[i].show(false);
    }
    for (let i = 0; i < 9; i++) {
      const a = m.A[Math.floor(i / 3)];
      setLine(napoleonLines[i], a, m.Ap[i % 3], usable && state.showPremise);
    }
    for (let i = 0; i < 3; i++) {
      setLine(fpLines[i], m.F, m.M[i], usable && state.showPremise);
      setLine(faLines[i], m.A[i], m.N[(i + 1) % 3], usable && state.showPremise);
    }
    if (usable && ok(m.Circle.center) && Number.isFinite(m.Circle.radius)) {
      bigCircle.set(m.Circle.center, m.Circle.radius);
      bigCircle.show(state.showStatement);
    } else bigCircle.show(false);

    for (let i = 0; i < 3; i++) {
      const on = usable && state.showStatement && ok(T[i]) && ok(T[(i + 1) % 3]) && ok(T[(i + 2) % 3]);
      if (on) {
        arcs[i].set(T[i], T[(i + 1) % 3], T[(i + 2) % 3], 14);
        const a = Core.angle(T[(i + 1) % 3], T[i], T[(i + 2) % 3]);
        arcLabels[i].set(T[i], `${Math.round(a * 180 / Math.PI)}\u00b0`);
      }
      arcs[i].show(on);
      arcLabels[i].show(on);
    }

    const dotPoints = {
      F: m.F, G: m.Gr,
      G0: m.G[0], G1: m.G[1], G2: m.G[2],
      T0: T[0], T1: T[1], T2: T[2],
      M0: m.M[0], M1: m.M[1], M2: m.M[2],
      N0: m.N[0], N1: m.N[1], N2: m.N[2],
    };
    for (const name of Object.keys(dots)) {
      const premiseOnly = name[0] === "M" || name[0] === "N";
      setDot(dots[name], dotPoints[name], usable &&
        (name === "G" ? state.showStatement : !(premiseOnly && !state.showPremise)));
    }
    for (const spec of pointLabels) {
      const p = dotPoints[spec.key] || spec.key;
      const premiseOnly = /^[MN][012]$/.test(spec.key);
      const on = state.showNames && usable &&
        (spec.key === "G" ? state.showStatement : !(premiseOnly && !state.showPremise));
      setLabel(spec.node, p, spec.text, on);
    }

    namesBox.checked = state.showNames;
    premiseBox.checked = state.showPremise;
    statementBox.checked = state.showStatement;
    if (!usable) {
      say("The construction collapses for these corners. Drag one away to bring it back.", null);
    } else if (cl.isFermat) {
      say("The three dashed lines meet at the centroid, the three bright centres form an equilateral triangle, and F, the centroid and the centres share one circle with FG across it.", null);
    } else {
      say("The same four patterns hold, but F is now the isogonic point from the fixed 60-degree turn, not the closest-point Fermat corner.", null);
    }
    /* The position, for the player's record and the tutor. */
    if (window.Track) window.Track.state(state);
  }

  const handleOpts = (name) => ({
    r: 9, step: 4, shift: 14, layer: handlesLayer, clamp: inside,
    label: `Corner ${name}. Drag it, or focus it and use the arrow keys to move it`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => {
      state = Core.withPoint(state, name, p);
      render();
    },
  });
  const hA = board.handle("A", state.A, handleOpts("A"));
  const hB = board.handle("B", state.B, handleOpts("B"));
  const hC = board.handle("C", state.C, handleOpts("C"));

  function reset() {
    state = Core.start();
    render();
    hA.node.focus();
  }
  newBtn.addEventListener("click", reset);
  namesBox.addEventListener("change", (e) => {
    state = Core.withOptions(state, { showNames: e.target.checked });
    render();
  });
  premiseBox.addEventListener("change", (e) => {
    state = Core.withOptions(state, { showPremise: e.target.checked });
    render();
  });
  statementBox.addEventListener("change", (e) => {
    state = Core.withOptions(state, { showStatement: e.target.checked });
    render();
  });
  document.addEventListener("keydown", (e) => {
    if (e.target && /^(INPUT|BUTTON|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === "r" || e.key === "R") reset();
    if (e.key === "1") hA.node.focus();
    if (e.key === "2") hB.node.focus();
    if (e.key === "3") hC.node.focus();
  });

  board.onTheme(render);
  render();
})();
