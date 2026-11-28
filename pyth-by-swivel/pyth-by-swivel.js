"use strict";

/*
 * The page for PythBySwivel: drawing and input only. The geometry, the four
 * stages and the 90-degree turn are in pyth-by-swivel-core.js. A, B and C are
 * focusable Geom handles; the triangle itself can be dragged too. There is no
 * win or loss: the picture counts as explored after the first change.
 */

(function () {
  const Core = PythBySwivelCore;
  const statusEl = document.getElementById("status");
  const stepBtn = document.getElementById("stepBtn");
  const board = Geom.board("board");

  const layers = {
    guides: board.layer("guides"),
    axis: board.layer("axis"),
    fills: board.layer("fills"),
    edges: board.layer("edges"),
    labels: board.layer("labels"),
    hit: board.layer("hit"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let note = "";
  let timer = null;

  /** Status line and the "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Elements are created once and updated in place, so focus is never lost. */
  const baseFills = [0, 1, 2, 3].map((i) =>
    board.polygon([state.A, state.B, state.C], "piece piece-a", layers.fills));
  const slideFills = [0, 1].map(() =>
    board.polygon([state.A, state.B, state.C], "piece piece-b", layers.fills));
  const oneFills = [0, 1, 2, 3].map(() =>
    board.polygon([state.A, state.B, state.C], "piece piece-a", layers.fills));
  const eightFills = [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
    board.polygon([state.A, state.B, state.C], "piece piece-fade", layers.fills));
  const blueFills = [0, 1, 2, 3].map(() =>
    board.polygon([state.A, state.B, state.C], "piece piece-blue", layers.fills));
  const redFills = [0, 1, 2, 3].map(() =>
    board.polygon([state.A, state.B, state.C], "piece piece-red", layers.fills));
  const turnedFills = [0, 1, 2, 3].map(() =>
    board.polygon([state.A, state.B, state.C], "piece piece-blue", layers.fills));
  const finalFills = [0, 1, 2, 3, 5].map(() =>
    board.polygon([state.A, state.B, state.C], "piece piece-blue", layers.fills));

  const axis = board.line(state.A, state.B, "axis-line", layers.axis);
  const thales = board.circle(state.A, 1, "thales-circle", layers.guides);
  const rightMark = board.rightAngle(state.C, state.A, state.B, 13,
    "right-mark", layers.guides);
  const edges = Array.from({ length: 18 }, () =>
    board.segment(state.A, state.B, "edge", layers.edges));

  const labelNames = ["A", "B", "C", "D", "E", "F", "G", "C'", "D'", "G'"];
  const labelOffsets = {
    A: [-20, 18], B: [7, 18], C: [-6, -12], D: [-18, -8], E: [-20, 6],
    F: [7, -8], G: [7, 16], "C'": [7, -8], "D'": [7, -8], "G'": [-22, -8],
  };
  const labels = labelNames.map((n) =>
    board.label(state.A, n, "point-label", 0, 0, layers.labels));

  function limit(p) {
    return {
      x: Math.max(2, Math.min(Core.WIDTH - 2, p.x)),
      y: Math.max(2, Math.min(Core.HEIGHT - 2, p.y)),
    };
  }
  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 11, step: 3, shift: 5, cls: "geom-handle vertex-handle", layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys; Shift takes bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => limit(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  // The triangle itself is draggable as well: an invisible polygon under the
  // handles catches a pointer drag and translates A and B together.
  const shapeHit = board.el("polygon", { "pointer-events": "all" }, "shape-hit", layers.hit);
  let shapeDrag = null;
  shapeHit.addEventListener("pointerdown", (e) => {
    shapeDrag = { start: board.toLocal(e.clientX, e.clientY), A: { ...state.A }, B: { ...state.B } };
    if (board.root.setPointerCapture) board.root.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  board.root.addEventListener("pointermove", (e) => {
    if (!shapeDrag) return;
    const p = board.toLocal(e.clientX, e.clientY);
    apply({ type: "shape", delta: { x: p.x - shapeDrag.start.x, y: p.y - shapeDrag.start.y } });
    e.preventDefault();
  });
  const dropShape = () => { shapeDrag = null; };
  board.root.addEventListener("pointerup", dropShape);
  board.root.addEventListener("pointercancel", dropShape);
  board.root.addEventListener("lostpointercapture", dropShape);

  function showAll(list, on) {
    for (const item of list) item.show(on);
  }

  function draw() {
    const g = Core.geometry(state);
    const stage = state.stage;
    const t = Core.frame(state);

    showAll(baseFills, false);
    showAll(slideFills, false);
    showAll(oneFills, false);
    showAll(eightFills, false);
    showAll(blueFills, false);
    showAll(redFills, false);
    showAll(turnedFills, false);
    showAll(finalFills, false);
    for (const edge of edges) edge.show(false);
    rightMark.show(true).set(g.C, g.A, g.B, 13);

    let ei = 0;
    const edge = (p, q, cls) => {
      if (ei >= edges.length) return;
      const e = edges[ei++];
      e.set(p, q).show(true);
      e.node.setAttribute("class", cls || "edge");
    };
    const triangle = () => { edge(g.A, g.C); edge(g.C, g.B); };
    const legSquares = () => {
      edge(g.A, g.E, "edge-soft"); edge(g.E, g.D, "edge-soft"); edge(g.D, g.C, "edge-soft");
      edge(g.B, g.F, "edge-soft"); edge(g.F, g.G, "edge-soft"); edge(g.G, g.C, "edge-soft");
    };
    const hypSquare = () => {
      edge(g.A, g.B); edge(g.B, g.Dp); edge(g.Dp, g.Gp); edge(g.Gp, g.A);
    };
    const hexagon = () => {
      triangle(); edge(g.B, g.F); edge(g.F, g.Dp); edge(g.Dp, g.Cp);
      edge(g.Cp, g.Gp); edge(g.Gp, g.E); edge(g.E, g.A);
    };

    if (stage === 0) {
      thales.show(true).set(g.circle.centre, g.circle.radius);
      baseFills[0].set([g.A, g.C, g.E]).show(true);
      baseFills[1].set([g.B, g.F, g.C]).show(true);
      if (state.running) {
        const sliding = Core.slidingPolys(state, t);
        sliding.forEach((poly, i) => slideFills[i].set(poly).show(true));
        baseFills[2].set([g.C, g.D, g.E]).show(true);
        baseFills[3].set([g.C, g.F, g.G]).show(true);
        axis.set(g.Axis.a, g.Axis.b).show(true);
        triangle(); legSquares(); edge(sliding[0][1], sliding[1][1], "edge-strong");
      } else {
        axis.show(false);
        baseFills[2].set([g.C, g.D, g.E]).show(true);
        baseFills[3].set([g.C, g.F, g.G]).show(true);
        triangle(); legSquares(); edge(g.A, g.B, "edge-strong");
      }
    } else if (stage === 1) {
      thales.show(false);
      axis.set(g.Axis.a, g.Axis.b).show(true);
      const four = [
        [g.Cp, g.F, g.Dp], [g.Cp, g.E, g.Gp], [g.A, g.C, g.E], [g.B, g.F, g.C],
      ];
      four.forEach((poly, i) => oneFills[i].set(poly).show(!state.running));
      if (state.running) {
        const polys = Core.fillPolys(g);
        polys.forEach((poly, i) => {
          eightFills[i].set(poly).show(true);
          eightFills[i].node.setAttribute("class",
            "piece piece-fade " + (i % 2 ? "piece-warm" : "piece-cool"));
        });
      }
      hexagon();
    } else if (stage === 2) {
      thales.show(false);
      axis.show(false);
      const blue = [[g.E, g.Gp, g.L], [g.E, g.A, g.L],
        [g.B, g.F, g.M], [g.F, g.Dp, g.M]];
      const red = [[g.A, g.L, g.C], [g.Cp, g.Gp, g.L],
        [g.C, g.B, g.M], [g.Cp, g.Dp, g.M]];
      blue.forEach((poly, i) => blueFills[i].set(poly).show(!state.running));
      red.forEach((poly, i) => redFills[i].set(poly).show(true));
      if (state.running) {
        const angle = t * Core.RIGHT;
        const turned = Core.turnedPolys(state, angle);
        turned.flatMap((group) => group.polys).forEach((poly, i) =>
          turnedFills[i].set(poly).show(true));
      }
      hypSquare(); triangle();
      edge(g.Dp, g.Cp, "edge-soft"); edge(g.Cp, g.Gp, "edge-soft");
      edge(g.A, g.Gp, "edge-soft"); edge(g.B, g.Dp, "edge-soft");
    } else {
      thales.show(false);
      axis.show(false);
      const red = [[g.A, g.L, g.C], [g.Cp, g.Gp, g.L],
        [g.C, g.B, g.M], [g.Cp, g.Dp, g.M]];
      red.forEach((poly, i) => redFills[i].set(poly).show(true));
      finalFills[0].set([g.Gp, g.Cp, g.Dp]).show(true);
      finalFills[1].set([g.A, g.B, g.C]).show(true);
      hypSquare(); triangle();
      edge(g.Dp, g.Cp, "edge-soft"); edge(g.Cp, g.Gp, "edge-soft");
      edge(g.Cp, g.Mp, "edge-dash"); edge(g.C, g.Lp, "edge-dash");
    }

    shapeHit.setAttribute("points", [g.A, g.B, g.C]
      .map((p) => p.x + "," + p.y).join(" "));
    const visibleNames = state.showNames ? Core.namedPoints(state) : {};
    const names = Core.names(state);
    labels.forEach((label, i) => {
      const name = labelNames[i];
      const p = visibleNames[name];
      label.set(p || state.A, name, labelOffsets[name][0], labelOffsets[name][1])
        .show(names.includes(name) && !!p);
    });
    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);
  }

  function statusText() {
    if (state.stage === 0) {
      return state.running
        ? "The two halves of the leg squares are sliding towards the dashed axis."
        : "Step 1 of 4: the squares on the two legs are cut in half. Press Step to slide them.";
    }
    if (state.stage === 1) {
      return state.running
        ? "The eight pieces are changing colour, ready for the last turn."
        : "Step 2 of 4: the pieces are recoloured. The dashed line is the axis of an out-of-plane half turn.";
    }
    if (state.stage === 2) {
      return state.running
        ? "Two blue pieces are turning through 90 degrees about A and D'."
        : "Step 3 of 4: the two blue pieces are ready to turn 90 degrees into the holes.";
    }
    return "Step 4 of 4: four red and two blue triangles fill the square on the hypotenuse. Press Step to start again.";
  }

  /** Redraw, speak what happened and save the position for the tutor. */
  function render() {
    draw();
    stepBtn.disabled = state.running;
    stepBtn.setAttribute("aria-disabled", String(state.running));
    say(note ? note + " " + statusText() : statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, message) {
    const next = Core.move(state, m);
    if (!next) {
      render();
      return false;
    }
    state = next;
    note = message || (m.type === "point" ? "You moved point " + m.name + "." : "");
    render();
    return true;
  }

  function animate() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    const reduced = window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      state = Core.finish(state);
      note = "The step ran at once because reduced motion is on.";
      render();
      return;
    }
    timer = window.setInterval(() => {
      state = Core.tick(state);
      if (!state.running) {
        clearInterval(timer);
        timer = null;
        note = "Step finished: the picture is now at stage " + (state.stage + 1) + " of 4.";
      }
      render();
    }, 20);
  }

  stepBtn.addEventListener("click", () => {
    if (apply({ type: "step" }, "Step started.")) animate();
  });
  document.getElementById("namesBtn").addEventListener("change", (e) =>
    apply({ type: "names" }, e.target.checked ? "Point names shown." : "Point names hidden."));
  document.getElementById("resetBtn").addEventListener("click", () => {
    if (timer) { clearInterval(timer); timer = null; }
    apply({ type: "reset" }, "Back to the opening right triangle.");
  });

  // SVG colours come from the site's tokens, so a theme flip needs no change;
  // redrawing anyway keeps the saved position and focus in sync.
  board.onTheme(() => draw());
  render();
})();
