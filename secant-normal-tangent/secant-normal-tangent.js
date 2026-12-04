"use strict";

/*
 * The page for Secant, Normal, Tangent: drawing and input only; the geometry
 * is in secant-normal-tangent-core.js. One SVG board holds the circle through
 * P, Q and S, the secant PQ, and the line through S square to it, with N at
 * the foot. When that line touches the circle the dashed lines and the double
 * angle marks of the applet appear, with T and the centre O.
 *
 * P, Q and S are Geom handles. With "Move S on circle" the arrow keys turn S
 * round the circle, and a pointer drag that comes within a few pixels of a
 * touching spot sticks to it: the exact spot is too fine for a fingertip.
 */

(function () {
  const Core = SecantNormalTangentCore;
  const statusEl = document.getElementById("status");
  const svg = document.getElementById("board");
  const board = Geom.board(svg);

  const layers = {};
  for (const name of ["circle", "lines", "finish", "marks", "dots", "labels", "handles"]) {
    layers[name] = board.layer(name);
  }

  let state = Core.start();
  let pointerDown = false;
  let scale = 1; // board units per screen pixel

  /** Status line; "done" is how a demo tells the player's record it was explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const zero = { x: 0, y: 0 };
  const circle = board.circle(zero, 1, "circle", layers.circle);
  const secant = board.line(state.P, state.Q, "secant", layers.lines);
  const normal = board.line(state.P, state.Q, "normal", layers.lines);
  const corner = board.rightAngle(zero, state.S, state.Q, 10, "corner", layers.lines);
  const diameter = board.line(state.P, state.Q, "dashed", layers.finish);
  const radius = board.line(state.P, state.Q, "dashed", layers.finish);
  const transversal = board.line(state.P, state.Q, "dashed", layers.finish);
  const arcs = [];
  for (const cls of ["arc a", "arc a", "arc b", "arc b", "arc c", "arc c"]) {
    arcs.push(board.angleArc(zero, state.P, state.Q, 15, cls, layers.marks));
  }
  const dots = {};
  const labels = {};
  for (const name of ["N", "T", "O"]) dots[name] = board.point(zero, "dot", 3.5, layers.dots);
  for (const name of ["P", "Q", "S", "N", "T", "O"]) {
    labels[name] = board.label(zero, name, "point-label", 0, 0, layers.labels);
  }

  const describe = {
    P: "Point P, one end of the secant. Drag it or use the arrow keys",
    Q: "Point Q, the other end of the secant. Drag it or use the arrow keys",
    S: "Point S. Drag it or use the arrow keys",
  };
  const handles = {};
  // The applet's order: S is added last, so it is picked up first.
  for (const name of ["P", "Q", "S"]) {
    handles[name] = board.handle(name, state[name], {
      step: 1,
      shift: 10,
      layer: layers.handles,
      label: describe[name],
      describe: (p) => "At " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      onMove: (p) => play({ type: "point", name, to: p, snap: pointerDown ? 7 * scale : 0 }),
    });
    handles[name].node.classList.add(name === "S" ? "handle-s" : "handle-pq");
  }

  svg.addEventListener("pointerdown", () => { pointerDown = true; });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    svg.addEventListener(type, () => { pointerDown = false; });
  }
  // On the circle the arrows turn S, so that no press is wasted pushing outwards.
  const TURNS = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
  svg.addEventListener("keydown", (e) => {
    if (e.target !== handles.S.node || state.mode !== "circle" || !TURNS[e.key]) return;
    e.preventDefault();
    e.stopPropagation();
    play({ type: "turn", dir: TURNS[e.key], big: e.shiftKey });
  }, true);

  const REFUSALS = {
    tooClose: "Two points cannot sit on top of each other.",
    offBoard: "That part of the circle is outside the picture.",
    noCircle: "There is no circle to move S along. Drag P or Q, or choose Adjust circle.",
    centre: "S has to stay on the circle.",
  };

  const degrees = (rad) => (rad * 180 / Math.PI).toFixed(1) + "°";

  function statusText(g) {
    if (!g.valid) {
      return "P, Q and S are in one straight line, so no circle goes through them. Move one of them off the line.";
    }
    if (g.finished) {
      const v = g.from, w = g.other;
      return "SN touches the circle at S, and OS is parallel to PQ. S is nearer " + w +
        ", so angle " + w + v + "S = angle S" + v + "T = " + degrees(g.withPQ) +
        ", where " + v + "T is a diameter.";
    }
    const off = g.gap * 180 / Math.PI;
    const text = "SN cuts through the circle. OS is " + (off < 1 ? off.toFixed(2) : off.toFixed(1)) +
      "° away from parallel to PQ.";
    return g.isDiameter ? text + " PQ is a diameter, so the only touching spots are next to P and Q." : text;
  }

  const unit = (from, to) => {
    const d = Core.dist(from, to) || 1;
    return { x: (to.x - from.x) / d, y: (to.y - from.y) / d };
  };

  /** A name beside its point, on the side away from the centre. */
  function place(name, p, centre, on) {
    labels[name].show(on && state.names);
    if (!on) return;
    const u = centre && Core.dist(centre, p) > 1 ? unit(centre, p) : { x: 0.6, y: 0.8 };
    // Kept inside the board, so that a point in a corner keeps its name.
    const V = Core.VIEW, m = 9 * scale;
    labels[name].set({
      x: Math.max(V.x + m, Math.min(V.x + V.width - m, p.x + u.x * 20 * scale)),
      y: Math.max(V.y + m, Math.min(V.y + V.height - m, p.y + u.y * 20 * scale)),
    });
  }

  function draw(g) {
    const { P, Q, S } = state;
    for (const name of ["P", "Q", "S"]) handles[name].set(state[name]);
    const N = g.N;
    secant.set(P, Q);
    // The line through S square to PQ, defined even when S is on PQ.
    normal.set(S, { x: S.x - (P.y - Q.y), y: S.y + (P.x - Q.x) });
    const cornerOk = Core.dist(N, S) >= 2 && Core.dist(N, Q) >= 2;
    if (cornerOk) corner.set(N, S, Q, 10 * scale);
    corner.show(cornerOk);
    dots.N.set(N, 3.5 * scale);

    circle.show(g.valid);
    if (g.valid) circle.set(g.O, g.R);
    const O = g.valid ? g.O : null;
    const done = !!g.finished;
    for (const shape of [diameter, radius, transversal, ...arcs]) shape.show(done);
    dots.T.show(done);
    dots.O.show(done);
    if (done) {
      const V = state[g.from], W = state[g.other];
      diameter.set(V, g.T);
      radius.set(g.O, S);
      transversal.set(V, S);
      // The applet's three equal angles, each with a double arc, sized so
      // that they show outside the handles.
      [[V, g.T, S, 17], [V, W, S, 19], [S, g.O, V, 19]].forEach((m, i) => {
        arcs[2 * i].set(m[0], m[1], m[2], m[3] * scale);
        arcs[2 * i + 1].set(m[0], m[1], m[2], (m[3] + 5) * scale);
      });
      dots.T.set(g.T, 3.5 * scale);
      dots.O.set(g.O, 3.5 * scale);
    }
    place("P", P, O, true);
    place("Q", Q, O, true);
    place("S", S, O, true);
    place("N", N, O, Core.dist(S, N) > 8);
    place("T", done ? g.T : zero, O, done);
    place("O", done ? { x: g.O.x, y: g.O.y } : zero, done ? S : null, done);
    if (done) {
      const u = unit(S, g.O);
      labels.O.set({ x: g.O.x + u.x * 18 * scale, y: g.O.y + u.y * 18 * scale });
    }
  }

  function render() {
    const g = Core.compute(state);
    draw(g);
    say(statusText(g), g.finished ? "done" : "");
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function play(m) {
    const r = Core.attempt(state, m);
    if (!r.state) {
      draw(Core.compute(state)); // put the handle back
      say(REFUSALS[r.reason] || "That move is not allowed.");
      return;
    }
    state = r.state;
    render();
  }

  /* Handles and names keep the same size on the screen however small the board. */
  function resize() {
    const width = svg.getBoundingClientRect().width;
    if (!width) return;
    scale = Core.VIEW.width / width;
    for (const name of ["P", "Q", "S"]) handles[name].node.setAttribute("r", 11 * scale);
    for (const name of ["N", "T", "O"]) dots[name].node.setAttribute("r", 3.5 * scale);
    for (const name of Object.keys(labels)) labels[name].node.style.fontSize = 15 * scale + "px";
    draw(Core.compute(state));
  }

  const modeBoxes = Array.from(document.querySelectorAll('input[name="mode"]'));
  for (const box of modeBoxes) {
    box.checked = box.value === state.mode;
    box.addEventListener("change", () => play({ type: "mode", mode: box.value }));
  }
  const namesBox = document.getElementById("namesBox");
  namesBox.checked = state.names;
  namesBox.addEventListener("change", () => play({ type: "names", value: namesBox.checked }));
  document.getElementById("resetBtn").addEventListener("click", () => play({ type: "reset" }));

  window.addEventListener("resize", resize);
  if (window.ResizeObserver) new ResizeObserver(resize).observe(svg);
  board.onTheme(() => draw(Core.compute(state)));

  resize();
  render();
})();
