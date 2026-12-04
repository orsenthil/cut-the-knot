"use strict";

/*
 * The page for Secant Angle: drawing and input only. The geometry is in
 * secant-angle-core.js. An SVG board holds the circle, the lines from A through
 * B and C, the two arcs they cut off and the angle marks of the applet. A, B
 * and C are Geom handles (pointer or arrow keys); B and C stay on the circle.
 * The checkboxes are the applet's "names", "arcs" and "angles".
 */

(function () {
  const Core = SecantAngleCore;
  const statusEl = document.getElementById("status");
  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const O = Core.CENTER;

  let state = Core.start({ u: [Math.random(), Math.random(), Math.random()] });
  let dragging = false; // a pointer drag may stick to special places; keys never do

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Everything is made once and re-set on each redraw, so handles keep focus. */
  const layer = (name) => board.layer(name);
  board.circle(O, Core.RADIUS, "given-circle", layer("circle"));
  const arcBC = board.el("path", {}, "arc arc-bc", layer("arcs"));
  const arcDE = board.el("path", {}, "arc arc-de", layer("arcs"));
  const lineB = board.segment(O, O, "secant-line", layer("lines"));
  const lineC = board.segment(O, O, "secant-line", layer("lines"));
  const chordDC = board.segment(O, O, "helper-line", layer("lines"));
  const past = board.segment(O, O, "helper-line", layer("lines"));
  const marks = (cls, radii) => radii.map((r) => ({ r, shape: board.angleArc(O, O, O, r, "mark " + cls, layer("marks")) }));
  const marksA = marks("mark-a", [16, 20, 24]);
  const marksD = marks("mark-d", [19]);
  const marksC = marks("mark-c", [22, 27]);
  const dotO = board.point(O, "dot", 3.5, layer("dots"));
  const dotD = board.point(O, "dot", 4, layer("dots"));
  const dotE = board.point(O, "dot", 4, layer("dots"));

  const labels = {};
  for (const name of ["O", "A", "B", "C", "D", "E"]) {
    labels[name] = board.label(O, name, "point-label", 0, 0, layer("labels"));
  }

  const HANDLE_TEXT = {
    A: "Point A, where the two lines meet. Drag it, or use the arrow keys; it can go anywhere.",
    B: "Point B on the circle. Drag it, or use the arrow keys to slide it round.",
    C: "Point C on the circle. Drag it, or use the arrow keys to slide it round.",
  };
  const handles = {};
  // A is made last, so it is on top when it sits on B or C.
  for (const name of ["B", "C", "A"]) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 3,
      shift: 12,
      layer: layer("handles"),
      cls: "geom-handle",
      label: HANDLE_TEXT[name],
      clamp: name === "A" ? Core.clampA : Core.projectToCircle,
      onMove: (p, which) => apply({ type: "point", which, point: p, snap: dragging }),
    });
  }
  svg.addEventListener("pointerdown", () => { dragging = true; }, true);
  svg.addEventListener("keydown", () => { dragging = false; }, true);

  const deg = (a) => (a * 180 / Math.PI).toFixed(1) + "°";

  function statusText(g) {
    if (g.touching) {
      return "A is sitting on " + g.touching + ", so there is no line to draw through them. Move one of the two away.";
    }
    let text;
    if (g.position === "on") {
      text = "A is on the circle, so D and E are A itself and there is one arc. Angle A = arc BC ÷ 2 = "
        + deg(g.arcBC.measure) + " ÷ 2 ≈ " + deg(g.angleA) + ".";
    } else if (g.position === "inside") {
      text = (g.oneLine && g.angleA > 1
        ? "The two lines are one straight line through A. " : "")
        + "A is inside the circle: add the arcs. Angle A = (arc BC + arc DE) ÷ 2 = ("
        + deg(g.arcBC.measure) + " + " + deg(g.arcDE.measure) + ") ÷ 2 ≈ " + deg(g.angleA) + ".";
    } else {
      const touches = [g.tangentB && "AB", g.tangentC && "AC"].filter(Boolean);
      text = (g.oneLine ? "The two lines lie on top of each other. " : "")
        + (touches.length ? "Line " + touches.join(" and line ") + (touches.length > 1 ? " only touch" : " only touches") + " the circle (a tangent). " : "")
        + "A is outside the circle: take the near arc from the far one. Angle A = (arc BC − arc DE) ÷ 2 = ("
        + deg(g.arcBC.measure) + " − " + deg(g.arcDE.measure) + ") ÷ 2 ≈ " + deg(g.angleA) + ".";
    }
    if (state.showAngles && g.position !== "on" && g.angleD !== null && g.angleC !== null) {
      const at = g.tangentB ? "at B, past the tangent" : "BDC";
      text += " Angle " + at + " = " + deg(g.angleD) + " and angle " + (g.tangentC ? "DCA" : "DCE") + " = " + deg(g.angleC) + "; "
        + (g.position === "inside" ? "they add up to" : "their difference is") + " angle A.";
    }
    return text;
  }

  function arcPath(a) {
    const r = Core.RADIUS;
    const p = Core.pointOnCircle(a.start), q = Core.pointOnCircle(a.start + a.sweep);
    return "M " + p.x + " " + p.y + " A " + r + " " + r + " 0 " + (a.measure > Math.PI ? 1 : 0)
      + " " + (a.sweep > 0 ? 1 : 0) + " " + q.x + " " + q.y;
  }

  function drawMarks(list, on, vertex, p, q) {
    for (const m of list) {
      if (on) m.shape.set(vertex, p, q, m.r);
      m.shape.show(on);
    }
  }

  /** Names sit just away from a spot a little below the centre, as in the applet. */
  function place(name, p, visible, gap) {
    const from = { x: O.x, y: O.y + 10 };
    const dx = p.x - from.x, dy = p.y - from.y, d = Math.hypot(dx, dy);
    const ux = d < 1 ? 0.7 : dx / d, uy = d < 1 ? -0.7 : dy / d;
    const at = {
      x: Math.max(8, Math.min(Core.WIDTH - 8, p.x + ux * gap)),
      y: Math.max(8, Math.min(Core.HEIGHT - 8, p.y + uy * gap)),
    };
    labels[name].set(at).show(state.showNames && visible);
  }

  function draw(g) {
    const inside = g.position === "inside";
    const live = !g.touching;
    for (const name of ["A", "B", "C"]) handles[name].set(g[name]);

    arcBC.setAttribute("d", arcPath(g.arcBC));
    arcBC.style.display = state.showArcs && live && g.arcBC.measure > 0 ? "" : "none";
    arcDE.setAttribute("d", arcPath(g.arcDE));
    arcDE.setAttribute("class", "arc arc-de " + (inside ? "added" : "taken"));
    arcDE.style.display = state.showArcs && live && g.arcDE.measure > 0 ? "" : "none";

    lineB.set(g.lines[0][0], g.lines[0][1]);
    lineC.set(g.lines[1][0], g.lines[1][1]);

    const angles = state.showAngles && live;
    const onward = { x: 2 * g.B.x - g.A.x, y: 2 * g.B.y - g.A.y };
    chordDC.set(g.D, g.C).show(angles);
    past.set(g.B, onward).show(angles && g.tangentB);
    drawMarks(marksA, angles && g.angleA > 0.01, g.A, g.B, g.C);
    const showD = angles && g.position !== "on" && g.angleD !== null && g.angleD > 0.01;
    if (g.tangentB) drawMarks(marksD, showD, g.B, g.C, onward);
    else drawMarks(marksD, showD, g.D, g.B, g.C);
    drawMarks(marksC, angles && g.angleC !== null && g.angleC > 0.01, g.C, g.D, g.A);
    for (const m of marksC) m.shape.node.setAttribute("class", "mark mark-c " + (inside ? "added" : "taken"));

    dotD.set(g.D).show(g.position !== "on");
    dotE.set(g.E).show(g.position !== "on");
    dotO.set(O);

    place("O", O, true, 14);
    place("A", g.A, true, 19);
    place("B", g.B, g.names.B, 20);
    place("C", g.C, g.names.C, 20);
    place("D", g.D, g.names.D, 16);
    place("E", g.E, g.names.E, 16);
  }

  /** Redraw, say what the picture shows and save the position. */
  function render(note) {
    const g = Core.compute(state);
    draw(g);
    say((note ? note + " " : "") + statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      say("That cannot be done from here.");
      return;
    }
    state = next;
    render(note);
  }

  const boxes = { names: "showNames", arcs: "showArcs", angles: "showAngles" };
  for (const which of Object.keys(boxes)) {
    const box = document.getElementById(which + "Box");
    box.checked = state[boxes[which]];
    box.addEventListener("change", () => apply({ type: "toggle", which, value: box.checked }));
  }

  function press(id, makeMove, note) {
    document.getElementById(id).addEventListener("click", () => {
      const before = Core.compute(state).A;
      const m = makeMove();
      const next = Core.move(state, m);
      const moved = next && Geom.distance(before, next.A) > 0.5;
      apply(m, note(moved));
    });
  }
  press("onBtn", () => ({ type: "preset", which: "onCircle" }), () => "A has been put on the circle.");
  press("tangentBtn", () => ({ type: "preset", which: "tangent" }),
    (moved) => (moved ? "A moved outside the circle and B" : "B") + " slid to where line AB only touches.");
  press("diameterBtn", () => ({ type: "preset", which: "diameter" }),
    (moved) => (moved ? "A moved outside the circle. " : "") + "AB now only touches, and C is straight across the circle from B.");
  press("newBtn", () => ({ type: "new", u: [Math.random(), Math.random(), Math.random()] }), () => "A new picture.");

  board.onTheme(() => draw(Core.compute(state)));
  render();
})();
