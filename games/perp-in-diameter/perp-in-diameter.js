"use strict";

/*
 * The page for Perp Indiameter: drawing and input only; the construction is in
 * perp-in-diameter-core.js. Three focusable handles A, B and C carry the
 * triangle; the incircle, the perpendicular diameter MN, the crossing L and
 * the optional tangency/homothety hints are redrawn from the core on every
 * move. Dragging the inside of the triangle moves all three corners, as the
 * applet's MoveablePoly did. There is no win or loss: the picture counts as
 * explored after the first change.
 */

(function () {
  const Core = PerpInDiameterCore;
  const statusEl = document.getElementById("status");
  const svg = document.getElementById("board");
  const board = Geom.board(svg);

  const layers = {
    circles: board.layer("circles"),
    base: board.layer("base"),
    hint: board.layer("hint"),
    marks: board.layer("marks"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* --------------------------------------------------- elements, created once */

  const incircle = board.circle(state.A, 1, "incircle", layers.circles);
  const excircle = board.circle(state.A, 1, "excircle", layers.circles);
  const sides = [0, 1, 2].map(() => board.segment(state.A, state.B, "triangle-side", layers.base));
  const bm = board.segment(state.A, state.B, "bm-line", layers.base);
  const mn = board.segment(state.A, state.B, "mn-line", layers.base);
  const hintEdges = [0, 1, 2].map(() => board.line(state.A, state.B, "hint-edge", layers.hint));
  const hintRadii = [0, 1, 2, 3].map(() => board.segment(state.A, state.B, "hint-radius", layers.hint));
  const rightAngles = [0, 1].map(() =>
    board.rightAngle(state.A, state.B, state.C, 14, "right-mark", layers.marks));
  const ticks = [0, 1, 2, 3].map(() =>
    board.segment(state.A, state.B, "equal-mark", layers.marks));

  const dotNames = ["M", "N", "L", "E", "F", "X", "Y", "Z", "W", "I", "Ib"];
  const dots = {};
  for (const name of dotNames) {
    dots[name] = board.point(state.A, name === "I" || name === "Ib" ? "center-dot" : "aux-dot",
      name === "I" || name === "Ib" ? 4.5 : 5.5, layers.dots);
  }

  const offsets = {
    A: [-8, -12], B: [-13, -12], C: [-13, -12],
    M: [7, -8], N: [7, -8], L: [7, -8],
    E: [-14, -8], F: [7, -8], X: [-14, 17], Y: [-14, 17], Z: [7, 17], W: [7, 17],
    I: [7, -8], Ib: [7, -8],
  };
  const labels = {};
  for (const name of [...Core.POINTS.filter((n) => !Core.HANDLES.includes(n)), "I", "Ib"]) {
    labels[name] = board.label(state.A,
      name === "Ib" ? "I_b" : name, "point-label",
      offsets[name][0], offsets[name][1], layers.labels);
  }
  const cornerLabels = {};
  for (const name of Core.HANDLES) {
    cornerLabels[name] = board.label(state.A, name, "point-label",
      offsets[name][0], offsets[name][1], layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 12,
      step: 3,
      shift: 5,
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (p) => Core.clampPoint(p),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  const visible = (p) => Core.finite(p) &&
    p.x >= -10 && p.x <= Core.WIDTH + 10 && p.y >= -10 && p.y <= Core.HEIGHT + 10;

  function setSegment(shape, p, q, show) {
    if (show && Core.finite(p) && Core.finite(q)) shape.set(p, q).show(true);
    else shape.show(false);
  }

  function setDot(shape, p, show) {
    if (show && visible(p)) shape.set(p).show(true);
    else shape.show(false);
  }

  function setLabel(labelShape, p, show) {
    if (show && visible(p)) labelShape.set(p).show(true);
    else labelShape.show(false);
  }

  /** Two short crossbars at the same fraction of AN and LC, like LineID. */
  function tickPair(index, p, q, show) {
    const d = Core.sub(q, p);
    const len = Math.hypot(d.x, d.y);
    if (!show || !len || !Core.finite(p) || !Core.finite(q)) {
      ticks[index].show(false);
      ticks[index + 1].show(false);
      return;
    }
    const n = { x: (-d.y / len) * 5, y: (d.x / len) * 5 };
    for (let k = 0; k < 2; k++) {
      const at = Core.add(p, Core.mul(d, 0.45 + k * 0.1));
      setSegment(ticks[index + k], Core.sub(at, n), Core.add(at, n), true);
    }
  }

  function draw() {
    const g = Core.compute(state);
    const { A, B, C } = state;
    const opt = state;

    incircle.show(Core.finite(g.inc.center) && Number.isFinite(g.inc.radius));
    if (incircle.node.style.display !== "none") incircle.set(g.inc.center, g.inc.radius);
    excircle.show(opt.hint && Core.finite(g.ex.center) && Number.isFinite(g.ex.radius));
    if (excircle.node.style.display !== "none") excircle.set(g.ex.center, g.ex.radius);

    setSegment(sides[0], A, B, true);
    setSegment(sides[1], B, C, true);
    setSegment(sides[2], C, A, true);
    setSegment(bm, B, g.M, Core.finite(g.M));
    setSegment(mn, g.M, g.N, Core.finite(g.M) && Core.finite(g.N));

    setSegment(hintEdges[0], A, g.Y, opt.hint);
    setSegment(hintEdges[1], C, g.W, opt.hint);
    setSegment(hintEdges[2], g.E, g.F, opt.hint);
    const radii = [g.inc.center, g.inc.center, g.ex.center, g.ex.center];
    const touches = [g.X, g.Z, g.Y, g.W];
    for (let k = 0; k < 4; k++) {
      setSegment(hintRadii[k], radii[k], touches[k], opt.hint);
    }

    for (let k = 0; k < 2; k++) {
      rightAngles[k].show(opt.premises && Core.finite(g.N) && Core.finite(g.M));
      if (rightAngles[k].node.style.display !== "none") {
        rightAngles[k].set(k === 0 ? g.N : g.N,
          k === 0 ? A : g.M, k === 0 ? g.M : C, 14);
      }
    }
    tickPair(0, A, g.N, opt.statement);
    tickPair(2, g.L, C, opt.statement);

    setDot(dots.M, g.M, true);
    setDot(dots.N, g.N, true);
    setDot(dots.L, g.L, true);
    for (const name of ["E", "F", "X", "Y", "Z", "W"]) setDot(dots[name], g[name], opt.hint);
    setDot(dots.I, g.inc.center, opt.premises || opt.hint);
    setDot(dots.Ib, g.ex.center, opt.hint);

    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      cornerLabels[name].set(state[name]).show(opt.names);
    }
    for (const name of ["M", "N", "L"]) setLabel(labels[name], g[name], opt.names);
    for (const name of ["E", "F", "X", "Y", "Z", "W"]) {
      setLabel(labels[name], g[name], opt.names && opt.hint);
    }
    setLabel(labels.I, g.inc.center, opt.names && (opt.premises || opt.hint));
    setLabel(labels.Ib, g.ex.center, opt.names && opt.hint);
  }

  function statusText() {
    const g = Core.compute(state);
    const r = Core.residuals(state);
    if (g.nan || !r) {
      return "The construction has broken down here. Drag a corner away from the others to bring it back.";
    }
    let text = "AN and CL are both " + r.AN.toFixed(1) +
      " units long, so the two lengths stay equal. Drag a corner to try another triangle.";
    if (state.premises) text += " The right-angle marks show MN meeting AC squarely.";
    if (state.statement) text += " The matching crossbars mark AN and CL.";
    if (state.hint) {
      text += " Hint: the line through M parallel to AC meets the sides at E and F, " +
        "and the green circle is the excircle opposite B.";
    }
    return text;
  }

  function updateControls() {
    for (const key of Core.OPTIONS) {
      document.getElementById(key).checked = state[key];
    }
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    draw();
    updateControls();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That move could not be drawn; try a different spot.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  for (const key of Core.OPTIONS) {
    document.getElementById(key).addEventListener("change", (e) =>
      apply({ type: "option", key, value: e.target.checked }));
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "New picture: the triangle is back where it started, and your switches are kept."));

  /* Drag the whole triangle by grabbing its inside, as MoveablePoly did. */
  let shapeDrag = null;
  svg.addEventListener("pointerdown", (e) => {
    if (e.target.closest && e.target.closest(".geom-handle")) return;
    const p = board.toLocal(e.clientX, e.clientY);
    if (!Core.insideTriangle(p, state)) return;
    shapeDrag = { at: p };
    if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  svg.addEventListener("pointermove", (e) => {
    if (!shapeDrag) return;
    const p = board.toLocal(e.clientX, e.clientY);
    const dx = p.x - shapeDrag.at.x, dy = p.y - shapeDrag.at.y;
    if (Math.abs(dx) + Math.abs(dy) > 0.5) {
      apply({ type: "shape", dx, dy });
      shapeDrag.at = p;
    }
    e.preventDefault();
  });
  const endShape = () => { shapeDrag = null; };
  svg.addEventListener("pointerup", endShape);
  svg.addEventListener("pointercancel", endShape);
  svg.addEventListener("lostpointercapture", endShape);

  // SVG classes read the site's tokens, so a theme flip needs no new colours.
  board.onTheme(() => draw());
  render();
})();
