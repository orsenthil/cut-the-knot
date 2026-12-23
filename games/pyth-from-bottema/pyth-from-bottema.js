"use strict";

/*
 * The page for PythFromBottema: drawing and input only; the construction is
 * in pyth-from-bottema-core.js. One focusable handle drags C around the
 * circumcircle with AB as diameter; the two flank triangles, the line A'B'
 * through C and the moving apex M are redrawn from plain data. The two
 * buttons reproduce the applet's "names" and "extra" checkboxes, and Reset
 * puts C back at the top while keeping the checkbox choices. There is no win
 * or loss: the picture counts as explored after the first change.
 */

(function () {
  const Core = PythFromBottemaCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    fills: board.layer("fills"),
    circle: board.layer("circle"),
    lines: board.layer("lines"),
    extra: board.layer("extra"),
    corners: board.layer("corners"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let note = "";

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // The two flank triangles are filled so the area identity is visible.
  const flankA = board.polygon([state.A, state.C, state.A], "flank-fill flank-a", layers.fills);
  const flankB = board.polygon([state.B, state.C, state.B], "flank-fill flank-b", layers.fills);
  const coreTriangle = board.polygon([state.A, state.B, state.C], "core-triangle", layers.fills);
  const circleShape = board.circle(state.O, state.radius, "circumcircle", layers.circle);

  const segmentOf = {};
  for (const seg of Core.compute(state).segments) {
    segmentOf[seg.name] = board.segment(seg.a, seg.b, "line-" + seg.cls,
      seg.extra ? layers.extra : layers.lines);
  }
  const cornerNames = { C: "corner-C", A: "corner-A", B: "corner-B", M: "corner-M" };
  const corners = {};
  for (const key of Object.keys(cornerNames)) {
    corners[key] = board.rightAngle(state.A, state.B, state.C, 11, cornerNames[key], layers.corners);
  }

  const fixedDots = {};
  for (const name of ["O", "A", "B", "Ap", "Bp", "M"]) {
    fixedDots[name] = board.point(state.A, "dot dot-" + name, name === "M" ? 7 : 5, layers.dots);
  }

  const names = { A: "A", B: "B", C: "C", Ap: "A'", Bp: "B'", M: "M", O: "O" };
  const offsets = {
    A: [-15, -9], B: [6, -9], C: [-5, -12], Ap: [-19, -9],
    Bp: [7, -9], M: [-6, 19], O: [-6, -10],
  };
  const labels = {};
  for (const key of Object.keys(names)) {
    labels[key] = board.label(state.A, names[key], "point-label", offsets[key][0], offsets[key][1], layers.labels);
  }

  const handle = board.handle("C", state.C, {
    r: 11,
    step: 3,
    shift: 5,
    cls: "geom-handle point-handle",
    layer: layers.handles,
    label: "Point C. Drag it around the circle, or focus it and use the arrow keys; Shift takes bigger steps.",
    describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
    clamp: (q) => Core.project(q, state) || state.C,
    onMove: (p) => apply({ type: "point", name: "C", point: p }),
  });

  function rightCorner(g) {
    const make = (vertex, p, q, size) => {
      const u = Core.sub(p, vertex), v = Core.sub(q, vertex);
      const ul = Math.hypot(u.x, u.y) || 1, vl = Math.hypot(v.x, v.y) || 1;
      const a = { x: vertex.x + (u.x / ul) * size, y: vertex.y + (u.y / ul) * size };
      const b = { x: vertex.x + (v.x / vl) * size, y: vertex.y + (v.y / vl) * size };
      const r = { x: a.x + (v.x / vl) * size, y: a.y + (v.y / vl) * size };
      return "M " + a.x + " " + a.y + " L " + r.x + " " + r.y + " L " + b.x + " " + b.y;
    };
    return {
      C: make(g.C, g.A, g.B, 12),
      A: make(g.A, g.Ap, g.C, 10),
      B: make(g.B, g.Bp, g.C, 10),
      M: make(g.M, g.A, g.B, 10),
    };
  }

  function draw() {
    const g = Core.compute(state);
    if (!g) return;
    flankA.set([g.A, g.Ap, g.C]);
    flankB.set([g.B, g.Bp, g.C]);
    coreTriangle.set([g.A, g.B, g.C]);
    circleShape.set(g.circle.center, g.circle.radius);
    g.segments.forEach((seg) => segmentOf[seg.name].set(seg.a, seg.b));
    const paths = rightCorner(g);
    for (const key of Object.keys(corners)) {
      corners[key].node.setAttribute("d", paths[key]);
    }
    corners.M.show(state.extra && g.showNameM);
    fixedDots.O.set(g.O);
    fixedDots.A.set(g.A);
    fixedDots.B.set(g.B);
    fixedDots.Ap.set(g.Ap);
    fixedDots.Bp.set(g.Bp);
    fixedDots.M.set(g.M);
    const spots = { A: g.A, B: g.B, C: g.C, Ap: g.Ap, Bp: g.Bp, M: g.M, O: g.O };
    for (const key of Object.keys(names)) {
      const show = state.names && (key !== "M" || g.showNameM);
      labels[key].set(spots[key]).show(show);
    }
    handle.set(g.C);
  }

  function statusText() {
    const f = Core.facts(state);
    const g = Core.compute(state);
    if (!f || !g) return "The picture cannot be drawn here; press Reset to start again.";
    const shape = Math.abs(f.angleC - 90) < 1e-6
      ? "ABC is right-angled at C"
      : "ABC is no longer right-angled at C";
    const apex = Core.dist(g.C, g.M) <= Core.LABEL_GAP
      ? "C is sitting on M, the midpoint of the arc"
      : "M stays at the arc midpoint while C moves";
    const shown = state.names ? " Point names are shown." : "";
    const extra = state.extra ? " Dashed lines MA and MB are shown." : "";
    return shape + ". AC is " + f.AC.toFixed(1) + ", BC is " + f.BC.toFixed(1) +
      ", AB is " + f.AB.toFixed(1) + ". " + apex +
      "; A' and B' line up through C, and the two flank areas equal twice the area of ABM." +
      shown + extra;
  }

  /** Redraw, speak what changed and save the position for the record. */
  function render(message) {
    draw();
    say((message ? message + " " : "") + statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, message) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render(message);
    return true;
  }

  const namesBtn = document.getElementById("namesBtn");
  const extraBtn = document.getElementById("extraBtn");
  const resetBtn = document.getElementById("resetBtn");

  function buttons() {
    namesBtn.setAttribute("aria-pressed", String(state.names));
    extraBtn.setAttribute("aria-pressed", String(state.extra));
  }

  namesBtn.addEventListener("click", () => {
    apply({ type: "toggle", option: "names" });
    buttons();
  });
  extraBtn.addEventListener("click", () => {
    apply({ type: "toggle", option: "extra" });
    buttons();
  });
  resetBtn.addEventListener("click", () => {
    apply({ type: "reset" }, "C is back at the top of the circle.");
  });

  // SVG classes read the site's tokens; redrawing also keeps state in sync.
  board.onTheme(() => draw());
  buttons();
  render();
})();
