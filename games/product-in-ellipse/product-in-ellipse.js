"use strict";

/*
 * The page for Product In Ellipse: drawing and input only; all the geometry
 * lives in product-in-ellipse-core.js. Four corner handles resize the oval,
 * the handle T slides along it, and three buttons show or hide the names,
 * the geometric-mean hint and the major circle. There is no win or loss: the
 * picture counts as explored after the first change.
 */

(function () {
  const Core = ProductInEllipseCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    frame: board.layer("frame"),
    circles: board.layer("circles"),
    guides: board.layer("guides"),
    tangents: board.layer("tangents"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the record's "done" marker, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Drawn once, then changed with .set(...) so keyboard focus survives.
  const ellipseNode = board.el("ellipse", {}, "ellipse", layers.circles);
  const majorCircle = board.circle(state.center, 1, "major-circle", layers.circles);
  const diameterCircle = board.circle(state.center, 1, "diameter-circle", layers.circles);
  const frameEdges = [0, 1, 2, 3].map(() => board.segment(state.V[0], state.V[1], "frame-edge", layers.frame));
  const tangents = [0, 1].map(() => board.line(state.center, state.T, "tangent", layers.tangents));
  const drops = [0, 1, 2].map(() => board.segment(state.center, state.T, "drop", layers.guides));
  const hintChord = board.segment(state.center, state.T, "hint-chord", layers.guides);
  const hintJoins = [0, 1, 2, 3].map(() => board.segment(state.center, state.T, "hint-join", layers.guides));
  const focusDots = [0, 1].map(() => board.point(state.center, "focus-dot", 6, layers.dots));
  const oppositeDot = board.point(state.center, "opposite-dot", 4, layers.dots);
  const footDots = [0, 1, 2].map(() => board.point(state.center, "foot-dot", 5, layers.dots));
  const hintDots = [0, 1].map(() => board.point(state.center, "hint-dot", 5, layers.dots));
  const centreDot = board.point(state.center, "centre-dot", 4, layers.dots);

  const offsets = {
    F1: [-24, -12], F2: [7, -12], T: [7, -11], P1: [-28, 18], P2: [7, -10],
    P3: [7, 18], U: [-25, -12], V: [7, 18], O: [7, 18],
  };
  const labelText = {
    F1: "F₁", F2: "F₂", T: "T", P1: "P₁", P2: "P₂", P3: "P′", U: "U", V: "V", O: "O",
  };
  const labels = {};
  for (const name of Object.keys(offsets)) {
    labels[name] = board.label(state.center, labelText[name], "point-label",
      offsets[name][0], offsets[name][1], layers.labels);
  }

  const cornerLabel = ["bottom-left", "bottom-right", "top-right", "top-left"];
  const handles = {};
  Core.CORNERS.forEach((name, i) => {
    handles[name] = board.handle(name, state.V[i], {
      r: 10, step: 3, shift: 5, cls: "geom-handle frame-handle",
      layer: layers.handles,
      label: "Ellipse frame, " + cornerLabel[i] + " corner. Drag it, or use arrow keys.",
      describe: (p) => "at " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "corner", name: which, point: p }),
    });
  });
  handles.T = board.handle("T", state.T, {
    r: 11, step: 3, shift: 5, cls: "geom-handle point-handle",
    layer: layers.handles,
    label: "Point T on the ellipse. Drag it, or focus it and use the arrow keys to move it.",
    describe: (p) => "at " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (q) => Core.clampPoint(q),
    onMove: (p) => apply({ type: "point", name: "T", point: p }),
  });

  const visible = (p) => Core.finite(p) && p.x >= -4 && p.x <= Core.WIDTH + 4 &&
    p.y >= -4 && p.y <= Core.HEIGHT + 4;
  const fmt = (v) => Number.isFinite(v) ? v.toFixed(2).replace(/\.00$/, "") : "—";

  function draw() {
    const g = Core.compute(state);
    const e = g.ellipse;
    ellipseNode.setAttribute("cx", e.center.x);
    ellipseNode.setAttribute("cy", e.center.y);
    ellipseNode.setAttribute("rx", Math.abs(e.a));
    ellipseNode.setAttribute("ry", Math.abs(e.b));
    for (let i = 0; i < 4; i++) frameEdges[i].set(state.V[i], state.V[(i + 1) % 4]);
    Core.CORNERS.forEach((name, i) => handles[name].set(state.V[i]));
    handles.T.set(state.T);

    const live = !g.nan && g.P && g.P.every(visible);
    majorCircle.set(e.center, g.major || 1).show(!g.nan && state.showCircle && Number.isFinite(g.major));
    diameterCircle.set(live ? g.circle.center : e.center, live ? g.circle.radius : 1)
      .show(live && (state.showHint || state.showCircle));
    tangents[0].set(live ? g.tangent.a : e.center, live ? g.tangent.b : e.center).show(live);
    tangents[1].set(live ? g.secondTangent.a : e.center, live ? g.secondTangent.b : e.center).show(live);
    drops[0].set(live ? g.F[0] : e.center, live ? g.P[0] : e.center).show(live);
    drops[1].set(live ? g.F[1] : e.center, live ? g.P[1] : e.center).show(live);
    drops[2].set(live ? g.F[1] : e.center, live ? g.P[2] : e.center).show(live && (state.showHint || state.showCircle));

    focusDots.forEach((dot, i) => dot.set(live ? g.F[i] : e.center).show(live));
    oppositeDot.set(live ? g.S : e.center).show(live);
    footDots.forEach((dot, i) => dot.set(live ? g.P[i] : e.center).show(live));
    centreDot.set(e.center).show(true);

    const showHint = live && state.showHint && g.hint.every(visible);
    hintChord.set(showHint ? g.hint[0] : e.center, showHint ? g.hint[1] : e.center).show(showHint);
    hintJoins.forEach((join, i) => {
      const from = i < 2 ? g.hint[0] : g.hint[1];
      const to = g.P[i < 2 ? 1 : 2];
      join.set(showHint ? from : e.center, showHint ? to : e.center).show(showHint);
    });
    hintDots.forEach((dot, i) => dot.set(showHint ? g.hint[i] : e.center).show(showHint));

    const name = (which, p, on) => labels[which].set(visible(p) ? p : e.center).show(!!on && visible(p));
    name("F1", live && g.F[0], live && state.showNames);
    name("F2", live && g.F[1], live && state.showNames);
    name("T", state.T, state.showNames);
    name("P1", live && g.P[0], live && state.showNames);
    name("P2", live && g.P[1], live && state.showNames);
    name("P3", live && g.P[2], live && state.showNames);
    name("U", showHint && g.hint[0], showHint && state.showNames);
    name("V", showHint && g.hint[1], showHint && state.showNames);
    name("O", e.center, state.showNames && state.showCircle);
  }

  function statusText() {
    const g = Core.compute(state);
    if (g.nan) return "The oval has collapsed. Drag a grey corner out to bring the tangents back.";
    if (!Number.isFinite(g.product)) return "Drag T away from the tip of the oval to make a proper tangent.";
    return "F₁P₁ × F₂P₂ = " + fmt(g.product) + " and F₂P₂ × F₂P′ = " + fmt(g.product2) +
      ". Both equal b² = " + fmt(g.minor * g.minor) + ", whatever T you choose.";
  }

  function render(note) {
    draw();
    for (const [id, on, yes, no] of [
      ["namesBtn", state.showNames, "Hide names", "Show names"],
      ["hintBtn", state.showHint, "Hide hint", "Show hint"],
      ["circleBtn", state.showCircle, "Hide major circle", "Show major circle"],
    ]) {
      const button = document.getElementById(id);
      button.setAttribute("aria-pressed", String(on));
      button.textContent = on ? yes : no;
    }
    say(note || statusText(), Core.result(state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That corner is too close to the centre. Drag it a little further out.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  document.getElementById("namesBtn").addEventListener("click", () =>
    apply({ type: "toggle", name: "names" }, state.showNames
      ? "Names hidden. The two products still match."
      : "Names F, P, T and O are back on the picture."));
  document.getElementById("hintBtn").addEventListener("click", () =>
    apply({ type: "toggle", name: "hint" }, state.showHint
      ? "Hint hidden: the diameter circle is gone."
      : "Hint shown: the chord through F₂ is twice as long as the short half-axis."));
  document.getElementById("circleBtn").addEventListener("click", () =>
    apply({ type: "toggle", name: "circle" }, state.showCircle
      ? "Major circle hidden. The feet still lie on it."
      : "Major circle shown: both perpendiculars end on this circle."));
  document.getElementById("resetBtn").addEventListener("click", () => {
    const fresh = Core.compute(Core.move(state, { type: "reset" }));
    apply({ type: "reset" }, "Back to the opening oval and its first tangent. Buttons keep their settings. " +
      "F₁P₁ × F₂P₂ = " + fmt(fresh.product) + " and F₂P₂ × F₂P′ = " + fmt(fresh.product2) + " again.");
  });

  board.onTheme(() => draw());
  render();
})();
