"use strict";

/*
 * The page for Sixty Ninety: drawing and input only; the geometry lives in
 * sixty-ninety-core.js. The 550x300 SVG holds the base line, the triangle ABC
 * with its three bisectors AF, BG, CH, and the two lines FG and FH. The three
 * checkboxes are the applet's "names", "premise" and "statement".
 *
 * Every shape is made once and moved with .set(...) on each redraw, so a
 * handle keeps keyboard focus. Points that do not exist (A on the base line)
 * hide whatever hangs on them, so nothing is ever drawn at NaN.
 */

(function () {
  const Core = SixtyNinetyCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const boxes = {
    showNames: document.getElementById("namesBox"),
    showPremise: document.getElementById("premiseBox"),
    showStatement: document.getElementById("statementBox"),
  };
  const resetBtn = document.getElementById("resetBtn");
  const HANDLE_R = 12;
  let state = Core.start({});

  /* Layers, back to front. */
  const back = board.layer("back");
  const lines = board.layer("lines");
  const marks = board.layer("marks");
  const dots = board.layer("dots");
  const top = board.layer("handles");
  const names = board.layer("names");

  const origin = { x: 0, y: 0 };
  const seg = (cls, layer) => board.segment(origin, origin, cls, layer || lines);

  board.segment(Core.BASE[0], Core.BASE[1], "base", back);
  const extension = seg("extension", back);
  const bisectorB = seg("bisector");
  const bisectorC = seg("bisector");
  const sideAB = seg("side");
  const sideAC = seg("side");
  const sideBC = seg("side");
  const bisectorA = seg("side");
  const legG = seg("leg");
  const legH = seg("leg");

  /* The premise: one arc at B, two at C, three on each 60° angle at A. */
  const arcSpecs = [["B", "A", "C", 1], ["C", "A", "B", 2],
    ["A", "B", "F", 3], ["A", "F", "C", 3], ["A", "C", "X", 3]];
  const arcs = arcSpecs.map(([v, p, q, n]) => ({
    v, p, q,
    shapes: Array.from({ length: n }, () => board.angleArc(origin, origin, origin, 1, "arc", marks)),
  }));
  const corner = board.rightAngle(origin, origin, origin, 15, "right-mark", marks);

  const dotB = board.point(origin, "dot", 5, dots);
  const dotC = board.point(origin, "dot", 5, dots);

  const label = {};
  for (const key of ["A", "B", "C", "F", "G", "H", "X"]) {
    label[key] = board.label(origin, key, "pt-label", 0, 0, names);
  }

  const handles = {};
  const handleOpts = (name, text, describe) => ({
    r: HANDLE_R, step: 2, shift: 10, layer: top, cls: "geom-handle",
    label: text, describe,
    clamp: (p) => Core.place(name, p),
    onMove: (p) => {
      state = Core.withPoint(state, name, p);
      render();
    },
  });
  handles.A = board.handle("A", state.A, handleOpts("A",
    "Corner A. Drag it, or focus it and use the arrow keys",
    (p) => `At ${Math.round(p.x)} across, ${Math.round(p.y)} down`));
  handles.F = board.handle("F", state.F, handleOpts("F",
    "Point F on the base line. Drag it, or focus it and use the left and right arrow keys",
    (p) => `At ${Math.round(p.x)} across`));

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function describe(d) {
    if (d.kind === "flat") {
      return "A is on the base line, so there is no triangle. Drag A up or down.";
    }
    if (d.kind === "parallel") {
      return "One side from A runs level with the base line and never meets it. Move F or A a little.";
    }
    if (!d.G || !d.H) {
      return "A is all but on the base line: the triangle is too flat to find G and H. Drag A up or down.";
    }
    const off = d.offBoard.length
      ? ` ${d.offBoard.join(" and ")} ${d.offBoard.length > 1 ? "are" : "is"} off the picture.`
      : "";
    if (d.kind === "outside") {
      return "F is too far to one side: B or C has swung round behind A, so the angle at A is 60°, " +
        "not 120°. The two purple lines now lie along one straight line, with no right angle at F. " +
        "Bring F back under A." + off;
    }
    if (state.showStatement) {
      return "The angle at A is 120°, and the angle GFH between the purple lines is a right angle (90°)." + off;
    }
    return "The angle at A is 120°, cut into two halves of 60° by AF. " +
      "What is the angle between the two purple lines at F?" + off;
  }

  /* The applet's label rule: push each name away from the triangle's middle. */
  function putLabel(key, p, centre, show) {
    const l = label[key];
    const on = show && !!p && Core.inView(p);
    l.show(on);
    if (!on) return;
    const pad = key === "A" || key === "F" ? HANDLE_R - 2 : 3;
    const right = p.x > centre.x, below = p.y > centre.y;
    let x = p.x + (right ? pad : -pad);
    let y = below ? p.y + 19 + pad : p.y - 4 - pad;
    x = Geom.clamp(x, right ? 2 : 18, right ? Core.VIEW.width - 18 : Core.VIEW.width - 2);
    y = Geom.clamp(y, 18, Core.VIEW.height - 5);
    l.set({ x, y });
    l.node.setAttribute("text-anchor", right ? "start" : "end");
  }

  function link(shape, p, q, show) {
    const on = show !== false && !!p && !!q;
    shape.show(on);
    if (on) shape.set(p, q);
  }

  function render() {
    const d = Core.compute(state);
    const pts = { A: state.A, F: state.F, B: d.B, C: d.C, G: d.G, H: d.H, X: d.X };
    const { A, F, B, C, G, H, X } = pts;

    link(extension, A, X, state.showPremise);
    link(bisectorB, B, G);
    link(bisectorC, C, H);
    link(sideAB, A, B);
    link(sideAC, A, C);
    link(sideBC, B, C);
    link(bisectorA, A, F);
    link(legG, F, G);
    link(legH, F, H);

    for (const a of arcs) {
      const v = pts[a.v], p = pts[a.p], q = pts[a.q];
      const on = state.showPremise && !!d.G && !!d.H && Core.degrees(v, p, q) !== null;
      a.shapes.forEach((s, i) => {
        s.show(on);
        if (on) s.set(v, p, q, 20 + 5 * i);
      });
    }
    // The applet draws its corner mark whatever the angle; here only when true.
    const mark = state.showStatement && d.right &&
      Geom.distance(F, G) >= 2 && Geom.distance(F, H) >= 2;
    corner.show(mark);
    if (mark) corner.set(F, G, H, 15);

    for (const [dot, p] of [[dotB, B], [dotC, C]]) {
      dot.show(!!p);
      if (p) dot.set(p);
    }

    const centre = B && C ? { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 } : A;
    for (const key of Object.keys(label)) {
      putLabel(key, pts[key], centre, state.showNames && (key !== "X" || state.showPremise));
    }
    handles.A.set(A);
    handles.F.set(F);
    for (const key of Object.keys(boxes)) boxes[key].checked = state[key];

    say(describe(d), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A, F, B, C, G, H, X,
        showNames: state.showNames, showPremise: state.showPremise,
        showStatement: state.showStatement,
        explored: state.explored, moves: state.moves,
        kind: d.kind, angleA: d.angleA, angleGFH: d.angleF,
      });
    }
  }

  for (const key of Object.keys(boxes)) {
    boxes[key].addEventListener("change", () => {
      state = Core.withOption(state, key, boxes[key].checked);
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    const explored = state.explored;
    state = Core.start({});
    if (explored) state = Core.afterAction(state);
    render();
  });

  board.onTheme(render);
  render();
})();
