"use strict";

/*
 * The page for Poncelet Chain: drawing and input only; the construction lives
 * in poncelet-chain-core.js. Five focusable handles reproduce the applet's
 * two circle centres, its two blue circumference points and the red starting
 * point. Every redraw recomputes the whole tangent chain from the plain-data
 * position, so dragging the red point on a closed pair of circles shows the
 * porism: the polygon changes but never breaks.
 *
 * There is no win or loss. The illustration counts as explored ("done") when
 * a chain closes, which is the moment the applet opens its three eyes.
 */

(() => {
  const Core = PonceletChainCore;
  const statusEl = document.getElementById("status");
  const ratioEl = document.getElementById("ratio");
  const ratioOut = document.getElementById("ratioValue");
  const board = Geom.board("board");

  const layers = {
    circles: board.layer("circles"),
    guides: board.layer("guides"),
    chain: board.layer("chain"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and the "done" marker the progress tracker reads. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const innerCircle = board.circle(state.innerCenter, 1, "circle-inner", layers.circles);
  const outerCircle = board.circle(state.outerCenter, 1, "circle-outer", layers.circles);
  const innerRadius = board.segment(state.innerCenter, state.innerPoint, "radius-guide", layers.guides);
  const outerRadius = board.segment(state.outerCenter, state.outerPoint, "radius-guide", layers.guides);
  const edges = [];
  for (let i = 0; i <= Core.LIMIT + 1; i++) {
    edges.push(board.segment(state.p, state.p, "chain-edge", layers.chain));
  }
  const startDot = board.point(state.p, "start-dot", 5, layers.labels);

  const descriptions = {
    innerCenter: "Small circle centre",
    innerPoint: "Small circle blue point",
    outerCenter: "Big circle centre",
    outerPoint: "Big circle blue point",
    p: "Red starting point",
  };
  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 15,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (name === "p" ? "red-handle" : "blue-handle"),
      layer: layers.handles,
      label: descriptions[name] + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "handle", name: which, point: p }),
    });
  }

  function statusText(g) {
    const r = Core.radii(state);
    if (g.closed) {
      return "The chain closes into a polygon, and the eyes open. Drag the red point: "
        + "the new polygon stays in the big circle and touches the small one without breaking.";
    }
    if (g.stops === "no-tangent") {
      return "There is no tangent from here: the red point is on or inside the small circle. "
        + "Move it outwards, or drag the small circle away.";
    }
    return "Open chain: " + g.edges + " tangents drawn so far. Small radius "
      + Math.round(r.inner) + ", big radius " + Math.round(r.outer)
      + ". Move a blue point to hunt for a closed polygon.";
  }

  function draw(g) {
    const r = Core.radii(state);
    innerCircle.set(state.innerCenter, r.inner);
    outerCircle.set(state.outerCenter, r.outer);
    innerRadius.set(state.innerCenter, state.innerPoint);
    outerRadius.set(state.outerCenter, state.outerPoint);
    edges.forEach((edge, i) => {
      const a = g.points[i], b = g.points[i + 1];
      edge.show(!!a && !!b).set(a || state.p, b || state.p);
    });
    startDot.set(state.p);
    for (const name of Core.HANDLES) handles[name].set(state[name]);
    board.root.classList.toggle("closed", g.closed);
    ratioOut.textContent = Math.round(Core.dist(state.innerCenter, state.innerPoint)
      / Math.max(1, r.outer) * 100) + "%";
  }

  /** Recompute, redraw, speak the result and save the position for the tutor. */
  function render(note) {
    const g = Core.chain(state);
    draw(g);
    const base = statusText(g);
    say(note ? base + " " + note : base, Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render(note);
    return true;
  }

  /** The slider resizes the small circle like dragging its blue point. */
  function resizeInner() {
    const outer = Core.radii(state).outer;
    const d = Core.sub(state.innerPoint, state.innerCenter);
    const len = Math.hypot(d.x, d.y);
    const u = len > 1e-9 ? { x: d.x / len, y: d.y / len } : { x: 1, y: 0 };
    const target = Core.add(state.innerCenter, Core.mul(u, outer * Number(ratioEl.value) / 100));
    apply({ type: "handle", name: "innerPoint", point: target },
      "Small circle resized; the chain was redrawn from the red point.");
    ratioEl.setAttribute("aria-valuetext", ratioEl.value + " percent of the big circle");
  }

  ratioEl.addEventListener("input", resizeInner);
  for (const [id, n] of [["triBtn", 3], ["squareBtn", 4], ["hexBtn", 6]]) {
    document.getElementById(id).addEventListener("click", () => apply(
      { type: "polygon", n },
      n + "-sided polygon preset: the circles share a centre, so every red start closes."));
  }
  document.getElementById("resetBtn").addEventListener("click", () => apply(
    { type: "reset" }, "New picture: the two circles and the red point are back where the applet put them."));

  board.onTheme(() => draw(Core.chain(state)));
  render();
})();
