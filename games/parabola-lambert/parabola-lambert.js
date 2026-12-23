"use strict";

/*
 * The page for Parabola Lambert: drawing and input only. The construction is
 * in parabola-lambert-core.js, transcribed from the Java applet's bytecode.
 *
 * The board is the applet's own 560 x 500 canvas, so the two scrollbar values
 * (A at t1 = 180, B at t2 = -130 on -250..260 with step 10) keep their exact
 * positions. A and B are focusable handles: dragging one snaps it to the
 * scrollbar lattice, and the left/right arrow keys move it one step (Shift
 * moves five). The three checkboxes are the applet's names/angles/circle
 * switches. Everything is redrawn from the core's plain-data position.
 */

(function () {
  const Core = ParabolaLambertCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const layers = {
    curve: board.layer("curve"),
    guides: board.layer("guides"),
    shapes: board.layer("shapes"),
    angles: board.layer("angles"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  const initial = Core.compute(state);

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // The curve and the directrix never move; the sample step is the applet's Dt.
  const curve = Core.curve();
  const curveNode = board.el("path", {
    d: curve.map((p, i) => (i ? "L" : "M") + " " + p.x + " " + p.y).join(" "),
  }, "parabola", layers.curve);
  curveNode.setAttribute("aria-hidden", "true");
  const directrix = board.line({ x: 0, y: Core.HEIGHT - Core.DH },
    { x: Core.WIDTH, y: Core.HEIGHT - Core.DH }, "directrix", layers.guides);

  const tangentA = board.line(initial.A, initial.AT, "tangent tangent-a", layers.shapes);
  const tangentB = board.line(initial.B, initial.BT, "tangent tangent-b", layers.shapes);
  const guides = ["FA", "FB", "FAP", "FBP"].map(() =>
    board.line(initial.F, initial.A, "radius-guide", layers.guides));
  const circle = board.circle(initial.F, 10, "circumcircle", layers.shapes);
  const focusDot = board.point(initial.F, "focus-dot", 6, layers.shapes);
  const footDots = [0, 1].map(() => board.point(initial.AP, "foot-dot", 4, layers.shapes));
  const crossDot = board.point(initial.S, "cross-dot", 5, layers.shapes);

  // The applet draws arcs at A, B, S and (with the circle on) at the feet.
  const arcs = [0, 1, 2, 3, 4].map(() =>
    board.angleArc(initial.A, initial.F, initial.AT, 20, "angle-arc", layers.angles));

  const labelOffsets = {
    A: [-18, -10], B: [-18, -10], "A'": [8, -8], "B'": [8, -8], F: [-16, -10], S: [8, 18],
  };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(initial.A, name, "point-label", dx, dy, layers.labels);
  }

  function clampToCurve(q, which) {
    const t = Core.clampT(q.x - Core.WIDTH / 2);
    const fallback = which === "A" ? state.t1 : state.t2;
    return Core.pointAt(t === null ? fallback : t);
  }

  const handles = {};
  for (const name of ["A", "B"]) {
    handles[name] = board.handle(name, name === "A" ? initial.A : initial.B, {
      r: 11,
      step: Core.STEP,
      shift: 5,
      cls: "geom-handle curve-handle",
      layer: layers.handles,
      label: "Point " + name + " on the parabola. Drag it, or focus it and press the left and right arrow keys (Shift for bigger steps).",
      describe: (p) => "at board position " + Math.round(p.x - Core.WIDTH / 2) + ", " + Math.round(p.y) + ".",
      clamp: (q, which) => clampToCurve(q, which),
      onMove: (p, which) => apply({ type: "drag", name: which, point: p }),
    });
  }

  function visible(p) {
    return Number.isFinite(p.x) && Number.isFinite(p.y) &&
      p.x >= -20 && p.x <= Core.WIDTH + 20 && p.y >= -20 && p.y <= Core.HEIGHT + 20;
  }

  function draw() {
    const g = Core.compute(state);
    tangentA.set(g.A, g.AT);
    tangentB.set(g.B, g.BT);
    guides[0].set(g.F, g.A);
    guides[1].set(g.F, g.B);
    guides[2].set(g.F, g.AP);
    guides[3].set(g.F, g.BP);
    // Equal scrollbar positions give parallel tangents: S and the circle are
    // undefined then, so hide them without writing NaN into an SVG attribute.
    if (visible(g.circle.center)) {
      circle.set(g.circle.center, g.circle.radius).show(state.showCircle);
    } else circle.show(false);
    focusDot.set(g.F);
    footDots[0].set(g.AP);
    footDots[1].set(g.BP);
    if (visible(g.S)) crossDot.set(g.S).show(true);
    else crossDot.show(false);

    // Exact angles belong to the smooth curve; the arc positions use the
    // applet's rounded points, as its ShowAngles method does.
    const ideal = Core.ideal(state);
    const arcSets = [
      [g.A, ideal.F, g.AP], [g.B, ideal.F, g.BP], [g.S, ideal.F, g.B],
      [g.AP, ideal.F, g.BP], [g.BP, ideal.F, g.AP],
    ];
    arcs.forEach((arc, i) => {
      const [v, p, q] = arcSets[i];
      const on = state.showAngles && (i < 3 || state.showCircle) &&
        visible(v) && visible(p) && visible(q);
      if (on) arc.set(v, p, q, 22 + 5 * i).show(true);
      else arc.show(false);
    });

    const spots = { A: g.A, B: g.B, "A'": g.AP, "B'": g.BP, F: g.F, S: g.S };
    for (const name of Object.keys(spots)) {
      if (state.showNames && visible(spots[name])) labels[name].set(spots[name]).show(true);
      else labels[name].show(false);
    }
    handles.A.set(g.A);
    handles.B.set(g.B);
  }

  function statusText(g) {
    if (!visible(g.S)) {
      return "The two touching lines are parallel here. Move one of the points to bring them together again.";
    }
    const m = Core.measures(state);
    const orthoptic = Math.abs(m.sOnAprimeBprime) < 1e-7 && Math.abs(m.fOnAB) < 1e-7;
    if (orthoptic) {
      return "S lies on the directrix and F lies on AB: the two touching lines now meet at " +
        Math.round(m.asb) + "°.";
    }
    return "The two touching lines meet at S, " + Math.round(m.asb) +
      "° wide. On the smooth curve S sits equally far from F, A' and B'.";
  }

  function syncControls() {
    document.getElementById("t1").value = String(state.t1);
    document.getElementById("t2").value = String(state.t2);
    document.getElementById("t1Value").textContent = String(state.t1);
    document.getElementById("t2Value").textContent = String(state.t2);
    for (const name of Core.FLAGS) document.getElementById(name).checked = state[name];
  }

  /** Redraw, speak and save the position for the record and the tutor. */
  function render() {
    const g = Core.compute(state);
    draw();
    syncControls();
    say(statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return;
    state = next;
    render();
  }

  for (const id of ["t1", "t2"]) {
    document.getElementById(id).addEventListener("input", (e) =>
      apply({ type: id, t: Number(e.target.value) }));
  }
  for (const name of Core.FLAGS) {
    document.getElementById(name).addEventListener("change", (e) =>
      apply({ type: "show", name, on: e.target.checked }));
  }
  document.getElementById("resetBtn").addEventListener("click", () => apply({ type: "reset" }));

  // The SVG classes read the site's colour tokens, so a theme flip needs no
  // new colours; redrawing keeps the saved position and the focus in sync.
  board.onTheme(() => draw());
  render();
})();
