"use strict";

/*
 * The page for Reflection In Ellipse: drawing and input only; the geometry is
 * in reflection-in-ellipse-core.js. Four focusable corner dots stretch the
 * rectangle that fixes the ellipse, a fifth dot T rides on the curve, and
 * five buttons reproduce the applet's Show checkboxes. There is no winner:
 * the picture is marked "done" after the first change.
 */

(function () {
  const Core = ReflectionInEllipseCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    levels: board.layer("levels"),
    circles: board.layer("circles"),
    ellipse: board.layer("ellipse"),
    guides: board.layer("guides"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start({});

  /**
   * Shows a line under the picture. "done" tells the player's record that an
   * exploration finished; there is no win or loss in this applet.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const levelShapes = Core.LEVEL_KS.map(() =>
    board.el("ellipse", { cx: 0, cy: 0, rx: 0, ry: 0 }, "level-curve", layers.levels));
  const ellipseShape = board.el("ellipse", { cx: 0, cy: 0, rx: 0, ry: 0 }, "ellipse-shape", layers.ellipse);
  const majorCircle = board.circle(state.center, Core.INITIAL_A, "major-circle", layers.circles);

  const startCorners = Core.corners(state);
  const frame = [0, 1, 2, 3].map((i) => board.line(
    startCorners["V" + i], startCorners["V" + ((i + 1) % 4)], "frame-line", layers.guides));
  const tangentLine = board.line(state.T, { x: state.T.x + 1, y: state.T.y }, "tangent-line", layers.guides);
  const focalLines = [0, 1].map(() => board.line(state.center, state.T, "focal-line", layers.guides));
  const reflectionLines = [0, 1].map(() => board.line(state.center, state.T, "reflection-line", layers.guides));
  const footLines = [0, 1].map(() => board.line(state.center, state.T, "foot-line", layers.guides));
  const axisLine = board.line(state.center, state.center, "axis-line", layers.guides);
  const radiusLine = board.line(state.center, state.center, "axis-line", layers.guides);
  const angleArcs = [0, 1].map(() =>
    board.angleArc(state.T, state.center, state.T, 30, "angle-arc", layers.guides));

  const focusDots = [0, 1].map(() => board.point(state.center, "focus-dot", 6, layers.dots));
  const reflectDots = [0, 1].map(() => board.point(state.center, "reflect-dot", 5, layers.dots));
  const pedalDots = [0, 1].map(() => board.point(state.center, "pedal-dot", 5, layers.dots));
  const centerDot = board.point(state.center, "center-dot", 5, layers.dots);

  const labelOffsets = {
    F1: [-30, 20], F2: [8, 20], T: [8, -12],
    R1: [-32, -14], R2: [8, -14], P1: [-32, 18], P2: [8, 18], O: [8, 22],
  };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    labels[name] = board.label(state.center, name, "point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  /** Set an <ellipse> whose axes are stored in board units. */
  function setEllipse(node, c, rx, ry, show) {
    const ok = show && c && Number.isFinite(c.x) && Number.isFinite(c.y) &&
      Number.isFinite(rx) && Number.isFinite(ry) && rx > 0 && ry > 0 && rx < 5000 && ry < 5000;
    node.style.display = ok ? "" : "none";
    if (ok) {
      node.setAttribute("cx", c.x);
      node.setAttribute("cy", c.y);
      node.setAttribute("rx", rx);
      node.setAttribute("ry", ry);
    }
  }

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const clampPoint = (q, pad) => ({
    x: clamp(q.x, pad, Core.WIDTH - pad),
    y: clamp(q.y, pad, Core.HEIGHT - pad),
  });
  // Keep a corner at least 8 units from each centre line: at zero width or
  // height the applet's tangent would divide by zero.
  function clampCorner(q) {
    const p = clampPoint(q, 8);
    return {
      x: Math.abs(p.x - Core.CENTER.x) < 8
        ? Core.CENTER.x + (p.x >= Core.CENTER.x ? 8 : -8) : p.x,
      y: Math.abs(p.y - Core.CENTER.y) < 8
        ? Core.CENTER.y + (p.y >= Core.CENTER.y ? 8 : -8) : p.y,
    };
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    const isT = name === "T";
    handles[name] = board.handle(name, name === "T" ? state.T : startCorners[name], {
      r: isT ? 15 : 14,
      step: 4,
      shift: 5,
      cls: "geom-handle " + (isT ? "t-handle" : "corner-handle"),
      layer: layers.handles,
      label: isT
        ? "Point T. Drag it, or focus it and use the arrow keys, to move it along the ellipse"
        : `Corner ${name}. Drag it, or focus it and use the arrow keys, to change the ellipse`,
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => (isT ? clampPoint(q, 6) : clampCorner(q)),
      onMove: (p, which) => apply({ type: "handle", name: which, point: p }),
    });
  }

  const toggleButtons = {
    names: document.getElementById("namesBtn"),
    angles: document.getElementById("anglesBtn"),
    levels: document.getElementById("levelsBtn"),
    reflections: document.getElementById("reflectionsBtn"),
    circle: document.getElementById("circleBtn"),
  };

  /** Repaint every object from the position, leaving handle nodes in place. */
  function draw() {
    const g = Core.geometry(state);
    const V = Core.corners(state);
    const f = state.flags;

    setEllipse(ellipseShape, state.center, Math.abs(state.A), Math.abs(state.B), true);
    majorCircle.set(state.center, g ? g.major : 0).show(f.circle && !!g && g.major > 0);
    Core.LEVEL_KS.forEach((k, i) => {
      const r = g && g.levels[i];
      const show = f.levels && r && Number.isFinite(r.width) && Number.isFinite(r.height);
      setEllipse(levelShapes[i],
        show ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null,
        show ? Math.abs(r.width / 2) : 0,
        show ? Math.abs(r.height / 2) : 0, !!show);
    });

    for (let i = 0; i < 4; i++) {
      frame[i].set(V["V" + i], V["V" + ((i + 1) % 4)]);
    }

    if (g && g.tangent) {
      const d = g.tangent.dir;
      const len = Math.hypot(d.x, d.y) || 1;
      const ux = (d.x / len) * 1400, uy = (d.y / len) * 1400;
      tangentLine.set(
        { x: state.T.x - ux, y: state.T.y - uy },
        { x: state.T.x + ux, y: state.T.y + uy }).show(true);
    } else tangentLine.show(false);

    for (let i = 0; i < 2; i++) {
      focalLines[i].set(g ? g.F[i] : state.center, state.T).show(!!g);
      reflectionLines[i].set(g && g.F[i] ? g.F[i] : state.center,
        g && g.R[i] ? g.R[i] : state.center).show(f.reflections && !!g && !!g.R[i]);
      footLines[i].set(g && g.F[i] ? g.F[i] : state.center,
        g && g.P[i] ? g.P[i] : state.center).show(f.angles && !!g && !!g.P[i]);
      angleArcs[i].set(state.T,
        g && g.F[i] ? g.F[i] : state.T,
        g && g.P[i] ? g.P[i] : state.T, 30).show(f.angles && !!g && !!g.P[i]);
      focusDots[i].set(g ? g.F[i] : state.center).show(!!g);
      reflectDots[i].set(g && g.R[i] ? g.R[i] : state.center).show(f.reflections && !!g && !!g.R[i]);
      pedalDots[i].set(g && g.P[i] ? g.P[i] : state.center).show(f.reflections && !!g && !!g.P[i]);
    }
    axisLine.set(g ? g.F[0] : state.center, g ? g.F[1] : state.center)
      .show(f.circle && f.reflections && !!g);
    radiusLine.set(state.center, g && g.P[1] ? g.P[1] : state.center)
      .show(f.circle && f.reflections && !!g && !!g.P[1]);
    centerDot.set(state.center).show(f.circle);

    for (const name of Core.HANDLES) {
      handles[name].set(name === "T" ? state.T : V[name]);
    }

    const at = {
      F1: g && g.F[0], F2: g && g.F[1], T: state.T,
      R1: g && g.R[0], R2: g && g.R[1],
      P1: g && g.P[0], P2: g && g.P[1], O: state.center,
    };
    for (const name of Object.keys(labels)) {
      const show = !!at[name] && f.names &&
        (name.startsWith("R") || name.startsWith("P") ? f.reflections
          : name === "O" ? f.circle : true);
      labels[name].set(at[name] || state.center, name).show(show);
    }
    for (const [key, button] of Object.entries(toggleButtons)) {
      button.setAttribute("aria-pressed", String(!!f[key]));
    }
  }

  function statusText() {
    const g = Core.geometry(state);
    const prefix = state.explored ? "Explored: " : "";
    if (!g || !g.tangent) return "Pull a corner away from the centre: this shape has no tangent to show.";
    if (!state.explored) {
      return "Drag a corner or the green dot to reshape the picture; tick a box to show more.";
    }
    if (state.flags.angles) {
      return prefix + "the two arcs where the focal radii meet the tangent are equal at T.";
    }
    if (state.flags.levels) {
      return prefix + "the dotted confocal ellipses share the same two foci as the solid one.";
    }
    if (state.flags.circle && state.flags.reflections) {
      return prefix + "the green reflections sit on a circle about one focus, and the feet sit on the major circle.";
    }
    return prefix + "the ellipse changed, but the two focal radii still meet the tangent in equal angles.";
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    draw();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      const current = Core.corners(state);
      for (const name of Core.HANDLES) {
        handles[name].set(name === "T" ? state.T : current[name]);
      }
      render("That spot would flatten the ellipse; keep the corner away from the centre.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  for (const [key, button] of Object.entries(toggleButtons)) {
    button.addEventListener("click", () => apply({ type: "toggle", key }));
  }
  document.getElementById("resetBtn").addEventListener("click", () =>
    apply({ type: "reset" }, "Back to the opening picture; your Show boxes stay as they are."));

  // Class-styled SVG needs no colour recomputation, but redrawing keeps focus
  // and the saved position in sync after a theme flip.
  board.onTheme(() => draw());
  render();
})();
