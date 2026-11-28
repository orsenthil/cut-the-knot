"use strict";

/*
 * The page for Perp Bi In Quadri: drawing and input only. All the geometry is
 * in perp-bi-in-quadri-core.js. Four focusable corner handles sit on a
 * quadrilateral; the bisectors (or their perpendiculars), their crossings
 * X, Y, Z, W, the circumcircle and the optional incircle are redrawn from
 * the saved state. The four buttons mirror the applet's checkbox group.
 * There is no win or loss: the picture counts as explored after one change.
 */

(function () {
  const Core = PerpBiInQuadriCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    quad: board.layer("quad"),
    circles: board.layer("circles"),
    perp: board.layer("perp"),
    rays: board.layer("rays"),
    angles: board.layer("angles"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** The status line and the record's "done" marker, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const sides = [["A", "B"], ["B", "C"], ["C", "D"], ["D", "A"]];
  const sideLines = sides.map(() => board.segment(state.A, state.B, "quad-side", layers.quad));
  const rayPairs = [["A", "X"], ["A", "W"], ["B", "Y"], ["B", "X"],
    ["C", "Y"], ["C", "Z"], ["D", "W"], ["D", "Z"]];
  const rayLines = rayPairs.map(() => board.segment(state.A, state.B, "bisector-ray", layers.rays));
  const perpNames = ["X", "Y", "Z", "W"];
  const perpLines = perpNames.map(() => board.line(state.A, state.B, "perp-line", layers.perp));
  const circumcircle = board.circle(state.A, 1, "circumcircle", layers.circles);
  const incircle = board.circle(state.A, 1, "incircle", layers.circles);
  const crossingDots = perpNames.map(() => board.point(state.A, "crossing-dot", 6, layers.dots));
  const footDots = perpNames.map(() => board.point(state.A, "foot-dot", 4, layers.dots));
  const inFootDots = ["X1", "Y1", "Z1", "W1"].map(() =>
    board.point(state.A, "infoot-dot", 4, layers.dots));
  const centreDot = board.point(state.A, "centre-dot", 6, layers.dots);
  const angleArcs = [];
  for (let i = 0; i < 8; i++) angleArcs.push(board.angleArc(state.A, state.B, state.C, 22, "angle-arc", layers.angles));

  // Only the nine named points of the page get labels. The feet X', Y',
  // Z', W' and X1, ... are drawn as dots: their names would pile up in the
  // middle of a small screen, and the status line explains what they are.
  const offsets = {
    A: [-15, -11], B: [-7, -12], C: [7, -11], D: [7, -11], M: [8, -9],
    X: [8, -8], Y: [8, -8], Z: [8, -8], W: [8, -8],
  };
  const labelNames = ["A", "B", "C", "D", "X", "Y", "Z", "W", "M"];
  const labels = {};
  for (const name of labelNames) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 12,
      step: 4,
      shift: 5,
      cls: "geom-handle corner-handle",
      layer: layers.handles,
      label: "Corner " + name + ". Drag it, or focus it and use the arrow keys to move it; hold Shift for larger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q, state.width, state.height),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  const buttons = {
    external: document.getElementById("externalBtn"),
    internal: document.getElementById("internalBtn"),
    names: document.getElementById("namesBtn"),
    angles: document.getElementById("anglesBtn"),
    incircle: document.getElementById("incircleBtn"),
  };

  function finitePoint(p) {
    return p && Number.isFinite(p.x) && Number.isFinite(p.y);
  }

  function onBoard(p) {
    return finitePoint(p) && p.x >= -5 && p.x <= state.width + 5 &&
      p.y >= -5 && p.y <= state.height + 5;
  }

  function showLabel(name, p) {
    labels[name].set(onBoard(p) ? p : state.A).show(state.names && onBoard(p));
  }

  function draw() {
    const g = Core.compute(state);
    const v = g.vertices;

    sides.forEach(([a, b], i) => sideLines[i].set(v[a], v[b]));

    rayPairs.forEach(([from, to], i) => {
      const p = g.crossings[to];
      const ok = finitePoint(p) && finitePoint(v[from]);
      rayLines[i].set(v[from], ok ? p : v[from]).show(ok);
    });

    perpNames.forEach((name, i) => {
      const a = g.crossings[name], b = g.feet[name];
      const ok = finitePoint(a) && finitePoint(b);
      perpLines[i].set(ok ? a : state.A, ok ? b : state.B).show(ok);
      footDots[i].set(ok ? b : state.A).show(ok && state.names);
    });

    const circleOk = !g.nan.circle && g.radius < 2000;
    circumcircle.set(g.M, g.radius).show(circleOk);
    const incircleOk = state.incircle && !g.nan.incircle && g.inradius < 2000;
    incircle.set(g.M, g.inradius).show(incircleOk);

    // Internal bisectors can squeeze the five named points into a tiny area;
    // then their labels would sit on top of one another on a phone, so only
    // the dots are drawn and the status line tells the player what they are.
    const named = [...perpNames.map((name) => g.crossings[name]), g.M];
    let crowded = false;
    for (let i = 0; i < named.length && !crowded; i++) {
      for (let j = i + 1; j < named.length; j++) {
        if (!finitePoint(named[i]) || !finitePoint(named[j])) continue;
        if (Core.dist(named[i], named[j]) < 55) { crowded = true; break; }
      }
    }
    perpNames.forEach((name, i) => {
      const p = g.crossings[name];
      crossingDots[i].set(onBoard(p) ? p : state.A).show(onBoard(p));
      showLabel(name, p);
      if (crowded) labels[name].show(false);
    });
    centreDot.set(finitePoint(g.M) ? g.M : state.A).show(circleOk);
    showLabel("M", g.M);
    if (crowded) labels.M.show(false);

    ["X1", "Y1", "Z1", "W1"].forEach((name, i) => {
      const p = g.inFeet[name];
      inFootDots[i].set(onBoard(p) ? p : state.A).show(incircleOk && onBoard(p));
    });

    // The applet draws two angle marks at each corner when "angles" is on;
    // in the external setting the second mark uses the reversed ray.
    const neighbour = { A: ["D", "B"], B: ["A", "C"], C: ["B", "D"], D: ["C", "A"] };
    Core.HANDLES.forEach((name, i) => {
      const ray = g.rays[name], vertex = v[name];
      const [u, w] = neighbour[name].map((n) => v[n]);
      const tip = state.internal ? ray : { x: 2 * vertex.x - ray.x, y: 2 * vertex.y - ray.y };
      const ok = state.angles && finitePoint(ray);
      angleArcs[2 * i].set(vertex, u, ray, 22).show(ok);
      angleArcs[2 * i + 1].set(vertex, tip, w, 28).show(ok);
    });

    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      labels[name].set(state[name]).show(state.names);
    }
    buttons.external.setAttribute("aria-pressed", String(!state.internal));
    buttons.internal.setAttribute("aria-pressed", String(state.internal));
    buttons.names.setAttribute("aria-pressed", String(state.names));
    buttons.angles.setAttribute("aria-pressed", String(state.angles));
    buttons.incircle.setAttribute("aria-pressed", String(state.incircle));
  }

  function statusText() {
    const g = Core.compute(state);
    if (g.nan.circle || !Number.isFinite(g.radius) || g.radius > 2000) {
      return "Two of the bisectors are parallel here, so the crossings have run off the board. " +
        "Drag a corner back, or press Reset.";
    }
    const kind = state.internal ? "Internal bisectors" : "External bisectors";
    const extra = state.incircle
      ? " The orange circle touches all four pink perpendiculars at X1, Y1, Z1 and W1; M is its centre too."
      : " Switch on the incircle to see the second circle, centred at the same point M.";
    return kind + ": X, Y, Z and W lie on the red circle. Drag any corner to move them." + extra;
  }

  /** Redraw, speak the current picture and save the position for the tutor. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("That point must stay inside the picture.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  buttons.external.addEventListener("click", () =>
    apply({ type: "option", name: "internal", value: false },
      "External bisectors: each blue line is at right angles to the corner's angle bisector. X, Y, Z and W still lie on one circle."));
  buttons.internal.addEventListener("click", () =>
    apply({ type: "option", name: "internal", value: true },
      "Internal bisectors: each blue line now splits its corner angle into two equal parts. X, Y, Z and W still lie on one circle."));
  buttons.names.addEventListener("click", () =>
    apply({ type: "option", name: "names", value: !state.names },
      state.names ? "Names hidden; the picture is unchanged." : "Names shown: A, B, C, D, X, Y, Z, W and M."));
  buttons.angles.addEventListener("click", () =>
    apply({ type: "option", name: "angles", value: !state.angles },
      state.angles ? "Angle marks hidden." : "Angle marks on: the two coloured arcs at each corner match."));
  buttons.incircle.addEventListener("click", () =>
    apply({ type: "option", name: "incircle", value: !state.incircle },
      state.incircle ? "Incircle hidden; the circumcircle is unchanged."
        : "Incircle shown: the four pink perpendiculars touch the orange circle, which shares its centre M with the red one."));
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "The four corners are back at the start; your choices of lines and labels stayed."));

  board.onTheme(() => draw());
  render();
})();
