"use strict";

/*
 * The page for Tripolar Optimization: drawing and input only; the geometry is
 * in tripolar-optimization-core.js. A 400 by 300 SVG board holds triangle ABC,
 * the three segments from P, P's three circles, the circumcircle, and — while
 * a vertex is tracked — the ellipse through it with the other two vertices as
 * foci and the common tangent. P is always free; in "Move points" mode A, B
 * and C stay on their circles, in "Adjust circles" mode they move freely.
 * Drag a dot with a pointer, or focus it and use the arrow keys.
 */

(function () {
  const Core = TripolarOptimizationCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");
  const svg = document.getElementById("board");

  const layers = {
    guides: board.layer("guides"),
    shapes: board.layer("shapes"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /**
   * Shows a line under the picture. "done" tells the player's record that a
   * tangency was reached; there is no win or loss in this applet.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Circles about P (one per vertex), the circumcircle, ellipse family.
  const circles = {};
  for (const name of Core.VERTICES) {
    circles[name] = board.circle(state.P, state.radii[name], "vertex-circle", layers.guides);
  }
  const circum = board.circle(state.P, 10, "circum-circle", layers.guides);
  const familyEllipses = [];
  for (let i = 0; i < 7; i++) {
    familyEllipses.push(board.el("ellipse",
      { cx: 0, cy: 0, rx: 0, ry: 0 }, "hint-ellipse", layers.guides));
  }
  const mainEllipse = board.el("ellipse",
    { cx: 0, cy: 0, rx: 0, ry: 0 }, "main-ellipse", layers.guides);

  const sides = {
    AB: board.segment(state.A, state.B, "triangle-side", layers.shapes),
    BC: board.segment(state.B, state.C, "triangle-side", layers.shapes),
    CA: board.segment(state.C, state.A, "triangle-side", layers.shapes),
  };
  const radiiSegs = {};
  for (const name of Core.VERTICES) {
    radiiSegs[name] = board.segment(state.P, state[name], "radius-line", layers.shapes);
  }
  const tangent = board.line(state.A, state.B, "tangent-line", layers.shapes);
  const angleArcs = [
    board.angleArc(state.A, state.B, state.P, 22, "angle-arc", layers.shapes),
    board.angleArc(state.A, state.P, state.C, 22, "angle-arc", layers.shapes),
  ];

  const labelOffsets = { A: [10, -10], B: [10, 18], C: [-22, 18], P: [10, 20] };
  const labels = {};
  for (const name of Core.POINTS) {
    labels[name] = board.label(state[name], name, "point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  const clampPoint = (q) => ({
    x: Math.max(6, Math.min(Core.WIDTH - 6, q.x)),
    y: Math.max(6, Math.min(Core.HEIGHT - 6, q.y)),
  });

  const handles = {};
  for (const name of Core.POINTS) {
    handles[name] = board.handle(name, state[name], {
      r: 13,
      step: 3,
      shift: 5,
      cls: "geom-handle handle-" + name,
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys" +
        (name === "P" ? " to move the centre." : " to move it round its circle."),
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: clampPoint,
      onMove: (p, which) => {
        let next = state.active === which ? state : Core.press(state, which);
        next = Core.move(next, which, p);
        state = next;
        render();
      },
    });
  }

  const buttons = {
    move: document.getElementById("moveModeBtn"),
    adjust: document.getElementById("adjustModeBtn"),
    names: document.getElementById("namesBtn"),
    hint: document.getElementById("hintBtn"),
    reset: document.getElementById("resetBtn"),
  };

  function setEllipse(node, e, show) {
    const ok = show && e && Number.isFinite(e.center.x) && Number.isFinite(e.center.y) &&
      Number.isFinite(e.a) && Number.isFinite(e.b) && e.a > 0 && e.b > 0;
    node.style.display = ok ? "" : "none";
    if (!ok) return;
    node.setAttribute("cx", e.center.x);
    node.setAttribute("cy", e.center.y);
    node.setAttribute("rx", e.a);
    node.setAttribute("ry", e.b);
    const deg = (e.rotation * 180) / Math.PI;
    node.setAttribute("transform",
      "rotate(" + deg + " " + e.center.x + " " + e.center.y + ")");
  }

  /** Repaint every object from the position, leaving handle nodes in place. */
  function draw() {
    const f = Core.compute(state);
    const tracked = f.vertex;
    const showHintArt = !!tracked && (state.showHint || f.finished);

    for (const name of Core.VERTICES) {
      circles[name].set(state.P, state.radii[name]);
      circles[name].node.classList.toggle("active-circle", tracked === name);
      radiiSegs[name].set(state.P, state[name]);
      radiiSegs[name].node.classList.toggle("active-radius", tracked === name);
    }
    sides.AB.set(state.A, state.B);
    sides.BC.set(state.B, state.C);
    sides.CA.set(state.C, state.A);

    const circumOk = Number.isFinite(f.circum.center.x) &&
      Number.isFinite(f.circum.radius) && f.circum.radius < 2000;
    circum.show(circumOk);
    if (circumOk) circum.set(f.circum.center, f.circum.radius);

    tangent.show(showHintArt && !!f.tangent);
    if (f.tangent) tangent.set(f.tangent.p, f.tangent.q);

    const [u, v] = tracked ? Core.others(tracked) : ["B", "C"];
    const arcShow = showHintArt && !!tracked;
    angleArcs[0].show(arcShow);
    angleArcs[1].show(arcShow);
    if (tracked) {
      angleArcs[0].set(state[tracked], state[u], state.P, 22);
      angleArcs[1].set(state[tracked], state.P, state[v], 22);
    }

    mainEllipse.style.display = "none";
    for (const node of familyEllipses) node.style.display = "none";
    if (f.ellipse && showHintArt) {
      setEllipse(mainEllipse, {
        center: f.ellipse.center, rotation: f.ellipse.rotation,
        a: f.ellipse.major, b: f.ellipse.minor,
      }, true);
      f.ellipse.family.forEach((item, i) => {
        if (i < familyEllipses.length) {
          setEllipse(familyEllipses[i], item, state.showHint);
          familyEllipses[i].classList.toggle("through-ellipse", !!item.through);
        }
      });
    }

    for (const name of Core.POINTS) {
      handles[name].set(state[name]);
      labels[name].set(state[name], name).show(state.showNames);
    }

    buttons.move.setAttribute("aria-pressed", String(state.mode === "move"));
    buttons.adjust.setAttribute("aria-pressed", String(state.mode === "adjust"));
    buttons.names.setAttribute("aria-pressed", String(state.showNames));
    buttons.hint.setAttribute("aria-pressed", String(state.showHint));
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render() {
    draw();
    say(Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  buttons.move.addEventListener("click", () => {
    state = Core.option(state, "mode", "move");
    render();
  });
  buttons.adjust.addEventListener("click", () => {
    state = Core.option(state, "mode", "adjust");
    render();
  });
  buttons.names.addEventListener("click", () => {
    state = Core.option(state, "showNames", !state.showNames);
    render();
  });
  buttons.hint.addEventListener("click", () => {
    state = Core.option(state, "showHint", !state.showHint);
    render();
  });
  buttons.reset.addEventListener("click", () => {
    state = Core.start({
      mode: state.mode, showNames: state.showNames, showHint: state.showHint,
    });
    render();
  });

  svg.addEventListener("pointerup", () => {
    state = Core.release(state);
    render();
  });

  // Class-styled SVG needs no colour recomputation, but redrawing keeps focus
  // and the saved position in sync after a theme flip.
  board.onTheme(() => draw());
  render();
})();
