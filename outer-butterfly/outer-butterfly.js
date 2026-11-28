"use strict";

/*
 * The page for Outer Butterfly: drawing and input only; the geometry and the
 * claim are in outer-butterfly-core.js. The SVG holds a circle (O and P), a
 * point M outside it, two secants M-A and M-C, and a horizontal classifier
 * line. Its four crossings with the circle make the two pairs of wings; the
 * wing tips X and Y sit on the classifier.
 */

(function () {
  const Core = OuterButterflyCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const checkBtn = document.getElementById("checkBtn");
  const resetBtn = document.getElementById("resetBtn");
  const pointsBox = document.getElementById("showPoints");
  const colourBox = document.getElementById("colorIt");
  const xorBox = document.getElementById("xor");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 8, view.x + view.width - 8),
    y: Geom.clamp(p.y, view.y + 8, view.y + view.height - 8),
  });
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(3) : "—");
  const lineMiddle = (line) => ({
    x: (line.p.x + line.q.x) / 2,
    y: (line.p.y + line.q.y) / 2,
  });

  let state = Core.start({ seed: 7072 });
  let checked = false;

  const circleLayer = board.layer("circle");
  const guideLayer = board.layer("guides");
  const fillLayer = board.layer("wings");
  const edgeLayer = board.layer("edges");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  /* Every object is created once and then only .set(...) or .show(...). */
  const circle = board.circle(state.center, Core.radius(state), "ob-circle", circleLayer);
  const classifier = board.line(state.line.p, state.line.q, "ob-classifier", guideLayer);
  const spikes = [
    board.line(state.M, state.A, "ob-spike", guideLayer),
    board.line(state.M, state.C, "ob-spike", guideLayer),
  ];
  const rightMark = board.rightAngle(
    state.M, state.center, lineMiddle(state.line), 9, "ob-right", markLayer);
  const fills = Array.from({ length: 4 }, (_, i) =>
    board.polygon([state.M, state.M, state.M],
      i < 2 ? "ob-fill-a" : "ob-fill-b", fillLayer));
  const edges = Array.from({ length: 4 }, () =>
    board.segment(state.M, state.M, "ob-wing-edge", edgeLayer));
  const crossDots = Array.from({ length: 4 }, () =>
    board.point(state.M, "ob-point", 3.5, markLayer));
  const tipX = board.point(state.M, "ob-x", 5, markLayer);
  const tipY = board.point(state.M, "ob-y", 5, markLayer);
  const labels = [
    board.label(state.M, "M", "ob-label", -18, -10, labelLayer),
    board.label(state.center, "O", "ob-label", 8, -8, labelLayer),
    board.label(state.A, "A", "ob-label", 8, -8, labelLayer),
    board.label(state.C, "C", "ob-label", 8, -8, labelLayer),
    board.label(state.P, "P", "ob-label", 7, 14, labelLayer),
    board.label(state.M, "X", "ob-label", 8, 18, labelLayer),
    board.label(state.M, "Y", "ob-label", -20, 18, labelLayer),
  ];

  /**
   * The status line also tells the player's record that this illustration has
   * been explored: "done" is the only result a demo can have.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const m = Core.measurements(state);
    const cl = Core.claims(state);
    const on = cl.defined;

    circle.set(state.center, Core.radius(state));
    classifier.set(state.line.p, state.line.q);
    spikes[0].set(state.M, state.A);
    spikes[1].set(state.M, state.C);

    /* The applet's four coloured polygons and the magenta wing outlines. */
    const corners = [
      [state.M, m.D, m.Y], [state.M, m.B, m.X],
      [state.M, m.A, m.Y], [state.M, m.C, m.X],
    ];
    const outlines = [
      [m.A, m.Y], [m.Y, m.D], [m.C, m.X], [m.X, m.B],
    ];
    fills.forEach((shape, i) => {
      const draw = on && corners[i].every(Boolean);
      shape.show(draw && (state.flags.colorIt || state.flags.xor));
      if (draw) shape.set(corners[i]);
    });
    edges.forEach((shape, i) => {
      const draw = on && outlines[i].every(Boolean);
      shape.show(draw);
      if (draw) shape.set(outlines[i][0], outlines[i][1]);
    });

    const crossings = [m.A, m.B, m.C, m.D];
    crossDots.forEach((dot, i) => {
      dot.show(on && Boolean(crossings[i]));
      if (crossings[i]) dot.set(crossings[i]);
    });
    tipX.show(on && Boolean(m.X));
    tipY.show(on && Boolean(m.Y));
    if (m.X) tipX.set(m.X);
    if (m.Y) tipY.set(m.Y);

    rightMark.show(m.aligned && Boolean(state.M && state.center));
    if (m.aligned) rightMark.set(state.M, state.center, lineMiddle(state.line), 9);

    labels[0].set(state.M);
    labels[1].set(state.center);
    labels[2].set(state.A);
    labels[3].set(state.C);
    labels[4].set(state.P);
    labels[5].set(m.X || state.M);
    labels[6].set(m.Y || state.M);
    labels[5].show(on && Boolean(m.X));
    labels[6].show(on && Boolean(m.Y));

    hM.set(state.M);
    hA.set(state.A);
    hC.set(state.C);
    hO.set(state.center);
    hP.set(state.P);
    hL.set(lineMiddle(state.line));
    hM.show(state.flags.showPoints);
    hA.show(state.flags.showPoints);
    hC.show(state.flags.showPoints);
    hO.show(state.flags.showPoints);
    hP.show(state.flags.showPoints);
    hL.show(state.flags.showPoints);

    board.root.classList.toggle("xor-mode", state.flags.xor);
    xorBox.disabled = !state.flags.colorIt;

    if (!on) {
      say("Both lines need to cross the circle twice before there is a butterfly.", null);
    } else if (checked && cl.aligned) {
      say(`Checked: MX = MY = ${fmt(m.mx)} and OX = OY = ${fmt(m.ox)}. M is the midpoint of XY.`, "done");
    } else if (!cl.aligned) {
      say(`MX = ${fmt(m.mx)}, MY = ${fmt(m.my)}. Put M on the line through O and slide the grey line onto M.`, null);
    } else {
      say(`MX = MY = ${fmt(m.mx)}. Press Check the claim.`, null);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function move(name, p) {
    state = name === "L" ? Core.withLine(state, p) : Core.withPoint(state, name, p);
    checked = false;
    render();
  }

  const hM = board.handle("M", state.M, {
    r: 9, step: 3, shift: 12, layer: handleLayer,
    label: "Nexus M. Drag, or focus and use the arrow keys to move it",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    clamp: inside,
    onMove: (p) => move("M", p),
  });
  const hA = board.handle("A", state.A, {
    r: 8, step: 3, shift: 12, layer: handleLayer,
    label: "Point A on the circle. Drag, or focus and use the arrow keys to move it",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    clamp: (p) => Core.onCircle(state, inside(p)),
    onMove: (p) => move("A", p),
  });
  const hC = board.handle("C", state.C, {
    r: 8, step: 3, shift: 12, layer: handleLayer,
    label: "Point C on the circle. Drag, or focus and use the arrow keys to move it",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    clamp: (p) => Core.onCircle(state, inside(p)),
    onMove: (p) => move("C", p),
  });
  const hO = board.handle("O", state.center, {
    r: 7, step: 3, shift: 12, layer: handleLayer,
    label: "Centre O. Drag up or down, or focus and use the arrow keys to move it",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    clamp: (p) => ({ x: state.center.x, y: Geom.clamp(p.y, view.y + 8, view.y + view.height - 8) }),
    onMove: (p) => move("O", p),
  });
  const hP = board.handle("P", state.P, {
    r: 7, step: 3, shift: 12, layer: handleLayer,
    label: "Radius point P. Drag, or focus and use the arrow keys to resize the circle.",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    clamp: inside,
    onMove: (p) => move("P", p),
  });
  const hL = board.handle("L", lineMiddle(state.line), {
    r: 7, step: 3, shift: 12, layer: handleLayer,
    label: "Classifier line. Drag up or down, or focus and use the arrow keys to slide it.",
    describe: (p) => `at height ${Math.round(p.y)}`,
    clamp: (p) => ({ x: state.center.x, y: Geom.clamp(p.y, view.y + 8, view.y + view.height - 8) }),
    onMove: (p) => move("L", p),
  });

  function checkClaim() {
    const cl = Core.claims(state);
    checked = cl.defined && cl.aligned;
    render();
  }

  function newDiagram() {
    state = Core.reset(state);
    checked = false;
    render();
    hM.node.focus();
  }

  checkBtn.addEventListener("click", checkClaim);
  resetBtn.addEventListener("click", newDiagram);
  pointsBox.addEventListener("change", () => {
    state = Core.withOption(state, "showPoints", pointsBox.checked);
    render();
  });
  colourBox.addEventListener("change", () => {
    state = Core.withOption(state, "colorIt", colourBox.checked);
    render();
  });
  xorBox.addEventListener("change", () => {
    state = Core.withOption(state, "xor", xorBox.checked);
    render();
  });
  document.addEventListener("keydown", (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === "c" || e.key === "C") checkClaim();
    if (e.key === "r" || e.key === "R") newDiagram();
  });

  board.onTheme(render);
  render();
})();
