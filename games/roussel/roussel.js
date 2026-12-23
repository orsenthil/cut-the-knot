"use strict";

/*
 * The page for Roussel's theorem: drawing and input only; the geometry is in
 * roussel-core.js. The SVG shows triangle ABC with its circle, the six angle
 * trisectors carried on to the circle, Morley's triangle A'B'C', the three
 * chords and the equilateral triangle A0B0C0 they make, and the applet's arc
 * marks (one at A, two at B, three at C for each third of the angle).
 * Corners drag, or move with the arrow keys; the inside slides the whole
 * triangle; "Show names" is the applet's one checkbox. Every element is made
 * once and moved, so keyboard focus stays where it is.
 */

(function () {
  const Core = RousselCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const newBtn = document.getElementById("newBtn");

  let state = Core.start();

  /** An illustration has no win or loss. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const O = { x: 0, y: 0 };
  const fillLayer = board.layer("fill");
  const circleLayer = board.layer("circle");
  const lineLayer = board.layer("lines");
  const shapeLayer = board.layer("shapes");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const body = board.polygon([O], "tri-body", fillLayer);
  body.node.setAttribute("tabindex", "0");
  body.node.setAttribute("role", "button");
  body.node.setAttribute("aria-label", "The whole triangle. Drag it, or use the arrow keys to slide it.");

  const circum = board.circle(O, 1, "circum", circleLayer);
  const trisectors = [0, 1, 2, 3, 4, 5].map(() => board.segment(O, O, "trisector", lineLayer));
  /* One list of arc marks per corner: [corner, from, to, radius]. */
  const arcPlan = [
    ["A", "C'", "B", 20], ["A", "B'", "C", 20], ["A", "B'", "C'", 22],
    ["B", "C'", "A", 20], ["B", "A'", "C", 20], ["B", "A'", "C'", 24],
    ["C", "A'", "B", 20], ["C", "B'", "A", 20], ["C", "A'", "B'", 26],
  ];
  const arcs = [];
  for (const [at, from, to, r] of arcPlan) {
    for (let k = 0; k <= Core.CORNERS.indexOf(at); k++) {
      arcs.push({ at, from, to, r: r + 3 * k, shape: board.angleArc(O, O, O, r, "angle-arc", lineLayer) });
    }
  }
  const outer = board.polygon([O], "outer", shapeLayer);
  const chords = [0, 1, 2].map(() => board.segment(O, O, "chord", shapeLayer));
  const morley = board.polygon([O], "morley", shapeLayer);
  const sides = board.polygon([O], "tri-side", shapeLayer);
  const circleDots = [0, 1, 2, 3, 4, 5].map(() => board.point(O, "circle-dot", 3.5, dotLayer));
  const outerDots = [0, 1, 2].map(() => board.point(O, "outer-dot", 4, dotLayer));

  const labels = {};
  for (const name of ["A", "B", "C", "A'", "B'", "C'", "A1", "A2", "B1", "B2", "C1", "C2", "A0", "B0", "C0"]) {
    const node = board.el("text", {}, "glabel", labelLayer, name[0] + (name[1] === "'" ? "′" : ""));
    if (/\d/.test(name)) {
      const sub = Geom.el("tspan", { dy: "5" }, "sub", node, name[1]);
      sub.setAttribute("class", "sub");
    }
    labels[name] = node;
  }

  /** Put a label a little beyond p, seen from `from`. */
  function place(name, p, from, gap) {
    const dx = p.x - from.x, dy = p.y - from.y, len = Math.hypot(dx, dy) || 1;
    labels[name].setAttribute("x", p.x + (dx / len) * gap);
    labels[name].setAttribute("y", p.y + (dy / len) * gap);
  }

  const centroid = (t) => ({ x: (t[0].x + t[1].x + t[2].x) / 3, y: (t[0].y + t[1].y + t[2].y) / 3 });

  /* A corner keeps the place where the finger caught it, as in the applet. */
  let hold = null;
  const handles = {};
  for (const n of Core.CORNERS) {
    handles[n] = board.handle(n, state[n], {
      layer: handleLayer, r: 9, step: 2, shift: 12,
      label: "Corner " + n + " of the triangle",
      describe: (p) => "At (" + Math.round(p.x) + ", " + Math.round(p.y) + ").",
      clamp: (q) => {
        const p = hold ? { x: q.x + hold.x, y: q.y + hold.y } : q;
        return Core.withPoint(state, n, p)[n];
      },
      onMove: (p) => { state = Core.withPoint(state, n, p); render(); },
    });
    handles[n].node.addEventListener("pointerdown", (e) => {
      const q = board.toLocal(e.clientX, e.clientY);
      hold = { x: state[n].x - q.x, y: state[n].y - q.y };
    });
  }

  /* Drag inside the triangle, or use the arrow keys on it, to slide it. */
  let grab = null;
  body.node.addEventListener("pointerdown", (e) => {
    grab = board.toLocal(e.clientX, e.clientY);
    if (board.root.setPointerCapture) board.root.setPointerCapture(e.pointerId);
    body.node.focus({ preventScroll: true });
    e.preventDefault();
  });
  board.root.addEventListener("pointermove", (e) => {
    if (!grab) return;
    const q = board.toLocal(e.clientX, e.clientY);
    state = Core.shift(state, q.x - grab.x, q.y - grab.y);
    grab = q;
    render();
  });
  const drop = () => { grab = null; hold = null; };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    board.root.addEventListener(type, drop);
  }
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  body.node.addEventListener("keydown", (e) => {
    const way = arrows[e.key];
    if (!way) return;
    e.preventDefault();
    const step = e.shiftKey ? 12 : 2;
    state = Core.shift(state, way[0] * step, way[1] * step);
    render();
  });

  function draw(g) {
    const V = Core.CORNERS.map((n) => state[n]);
    body.set(V);
    sides.set(V);
    for (const n of Core.CORNERS) handles[n].set(state[n]);
    const shapes = [circum, outer, morley, ...trisectors, ...chords, ...circleDots, ...outerDots,
      ...arcs.map((a) => a.shape)];
    for (const s of shapes) s.show(!!g);
    labelLayer.style.display = state.names ? "" : "none";
    for (const name in labels) labels[name].style.display = g || name.length === 1 ? "" : "none";
    const middle = centroid(V);
    for (const n of Core.CORNERS) place(n, state[n], middle, 24);
    if (!g) return;

    const P = Object.assign({ A: V[0], B: V[1], C: V[2] }, g.points);
    circum.set(g.center, g.radius);
    morley.set(g.morleys);
    outer.set(g.outer);
    g.edges.forEach((pair, i) => {
      chords[i].set(pair[0], pair[1]);
      /* pair[0] ends the trisector from corner i + 2, pair[1] from i + 1. */
      trisectors[2 * i].set(V[(i + 2) % 3], pair[0]);
      trisectors[2 * i + 1].set(V[(i + 1) % 3], pair[1]);
      circleDots[2 * i].set(pair[0]);
      circleDots[2 * i + 1].set(pair[1]);
      outerDots[i].set(g.outer[i]);
    });
    for (const a of arcs) a.shape.set(P[a.at], P[a.from], P[a.to], a.r);

    const small = centroid(g.morleys), big = centroid(g.outer);
    for (const n of ["A'", "B'", "C'"]) place(n, P[n], small, 15);
    for (const n of ["A0", "B0", "C0"]) place(n, P[n], big, 19);
    for (const n of ["A1", "A2", "B1", "B2", "C1", "C2"]) place(n, P[n], g.center, 21);
  }

  const three = (values) => values.map((v) => v.toFixed(1)).join(", ");
  const onBoard = (p) => p.x >= 0 && p.y >= 0 && p.x <= Core.WIDTH && p.y <= Core.HEIGHT;

  function describe(g) {
    if (!g) {
      return "The three corners are almost in one line, so there is no circle to draw. Pull one corner away.";
    }
    const angles = g.angles.map((a, i) => Core.CORNERS[i] + " " + Math.round(a * 180 / Math.PI) + "°");
    const outside = ["A0", "B0", "C0", "A1", "A2", "B1", "B2", "C1", "C2"].filter((n) => !onBoard(g.points[n]))
      .map((n) => n.replace("0", "\u2080").replace("1", "\u2081").replace("2", "\u2082"));
    return "Angles: " + angles.join(", ") + ". Big blue triangle sides: " + three(Core.sides(g.outer)) +
      ". Small green triangle sides: " + three(Core.sides(g.morleys)) + "." +
      (outside.length ? " Outside the picture: " + outside.join(", ") + "." : "");
  }

  function render() {
    const g = Core.derive(state);
    draw(g);
    namesBox.checked = state.names;
    say(describe(g));
    /* The position, for the player's record and the tutor, in board units. */
    if (window.Track) window.Track.state({ A: state.A, B: state.B, C: state.C, names: state.names });
  }

  namesBox.addEventListener("change", () => {
    state = Core.withNames(state, namesBox.checked);
    render();
  });
  newBtn.addEventListener("click", () => {
    state = Core.withNames(Core.start(), state.names);
    render();
  });
  /* A browser may restore a ticked box on reload. */
  state = Core.withNames(state, namesBox.checked);
  render();
})();
