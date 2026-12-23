"use strict";

/*
 * The page for ProjectiveMaxwell: drawing and input only; the geometry is in
 * projective-maxwell-core.js. A 600 by 500 SVG board holds two triangles and a
 * line L with six crossings on it. Dashed lines are the cevians through those
 * crossings; the two halo dots appear only when one triple of cevians has been
 * arranged to meet. Drag a vertex, a crossing, an end of L, or a triangle's
 * middle dot; arrow keys work on every dot (Shift for a bigger step). The
 * checkbox, the study-aid button and Reset are page additions - the Java
 * applet had only the "Show names" checkbox.
 */

(function () {
  const Core = ProjectiveMaxwellCore;
  const statusEl = document.getElementById("status");
  const namesCheck = document.getElementById("namesCheck");
  const arrangeBtn = document.getElementById("arrangeBtn");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board(document.getElementById("board"));

  const layers = {
    cevians: board.layer("cevians"),
    line: board.layer("line"),
    triangles: board.layer("triangles"),
    feet: board.layer("feet"),
    centres: board.layer("centres"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let explored = false;

  /** Status line and the record's "done" marker, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const centroid = (which) => {
    const names = which === "ABC" ? Core.SIDES : Core.M_SIDES;
    const sum = names.reduce((acc, n) => ({
      x: acc.x + state.vertices[n].x, y: acc.y + state.vertices[n].y,
    }), { x: 0, y: 0 });
    return { x: sum.x / 3, y: sum.y / 3 };
  };
  const offset = {
    A: [-13, -11], B: [-13, -11], C: [-13, -11],
    M: [8, -10], N: [8, -10], P: [8, -10],
    A0: [7, -9], B0: [7, -9], C0: [7, -9],
    A1: [7, -9], B1: [7, -9], C1: [7, -9],
  };

  const vertexHandles = {};
  const vertexLabels = {};
  for (const name of [...Core.SIDES, ...Core.M_SIDES]) {
    const base = Core.SIDES.includes(name);
    vertexLabels[name] = board.label(state.vertices[name], name,
      "point-label " + (base ? "label-base" : "label-prime"), ...offset[name], layers.labels);
    vertexHandles[name] = board.handle(name, state.vertices[name], {
      r: 10, step: 3, shift: 12,
      cls: "geom-handle vertex-handle " + (base ? "base-handle" : "prime-handle"),
      label: "Vertex " + name + " of triangle " + (base ? "ABC" : "MNP") +
        ". Drag it, or focus it and use the arrow keys.",
      clamp: Core.clampPoint,
      layer: layers.handles,
      onMove: (p) => {
        state = Core.moveVertex(state, name, p);
        explored = true;
        render();
      },
    });
  }

  const onHandles = {};
  const onLabels = {};
  for (const name of Core.ON) {
    const written = name[0] + (name[1] === "0" ? "\u2080" : "\u2081");
    onLabels[name] = board.label(state.onLine[name], written,
      "point-label label-cross " + (name[1] === "0" ? "label-cross-a" : "label-cross-b"),
      8, -8, layers.labels);
    onHandles[name] = board.handle(name, state.onLine[name], {
      r: 8, step: 3, shift: 12,
      cls: "geom-handle cross-handle " + (name[1] === "0" ? "cross-a" : "cross-b"),
      label: "Point " + written + " on line L. Drag it along L, or use the arrow keys.",
      clamp: Core.clampPoint,
      layer: layers.handles,
      onMove: (p) => {
        state = Core.moveOnLine(state, name, p);
        explored = true;
        render();
      },
    });
  }

  const lineHandles = {};
  for (const end of ["a", "b"]) {
    lineHandles[end] = board.handle("L" + end, state.line[end], {
      r: 8, step: 3, shift: 12,
      cls: "geom-handle line-handle",
      label: "End " + end + " of line L. Drag it, or use the arrow keys to tilt L.",
      clamp: Core.clampPoint,
      layer: layers.handles,
      onMove: (p) => {
        state = Core.moveLineEnd(state, end, p);
        explored = true;
        render();
      },
    });
  }

  const triangleHandles = {};
  for (const which of ["ABC", "MNP"]) {
    triangleHandles[which] = board.handle("move" + which, centroid(which), {
      r: 9, step: 3, shift: 12,
      cls: "geom-handle move-handle " + (which === "ABC" ? "base-handle" : "prime-handle"),
      label: "Middle of triangle " + which + ". Drag it, or use the arrow keys, to move the whole triangle.",
      clamp: Core.clampPoint,
      layer: layers.handles,
      onMove: (p) => {
        const before = centroid(which);
        state = Core.moveTriangle(state, which, { x: p.x - before.x, y: p.y - before.y });
        explored = true;
        render();
      },
    });
  }

  const cevianA = [0, 1, 2].map((i) =>
    board.line(state.vertices[Core.SIDES[i]], state.onLine[Core.ON[i + 3]],
      "cevian cevian-base", layers.cevians));
  const cevianM = [0, 1, 2].map((i) =>
    board.line(state.vertices[Core.M_SIDES[i]], state.onLine[Core.ON[i]],
      "cevian cevian-prime", layers.cevians));
  const triABC = board.polygon([], "triangle triangle-base", layers.triangles);
  const triMNP = board.polygon([], "triangle triangle-prime", layers.triangles);
  const guideLine = board.line(state.line.a, state.line.b, "line-l", layers.line);
  const lineLabel = board.label(state.line.a, "L", "point-label line-label", 8, -8, layers.labels);
  const feet = Core.DERIVED.slice(0, 6).map((name) =>
    board.point(state.derived[name], "foot-dot", 3.5, layers.feet));
  const haloABC = board.circle({ x: 0, y: 0 }, 15, "centre-halo halo-base", layers.centres);
  const haloMNP = board.circle({ x: 0, y: 0 }, 15, "centre-halo halo-prime", layers.centres);
  const centreLabelABC = board.label({ x: 0, y: 0 }, "X", "point-label centre-label", 9, -9, layers.labels);
  const centreLabelMNP = board.label({ x: 0, y: 0 }, "Y", "point-label centre-label", 9, -9, layers.labels);

  /** Redraw every element from the state; never rebuild a focused handle. */
  function draw() {
    for (let i = 0; i < 3; i++) {
      cevianA[i].set(state.vertices[Core.SIDES[i]], state.onLine[Core.ON[i + 3]]);
      cevianM[i].set(state.vertices[Core.M_SIDES[i]], state.onLine[Core.ON[i]]);
    }
    triABC.set(Core.SIDES.map((n) => state.vertices[n]));
    triMNP.set(Core.M_SIDES.map((n) => state.vertices[n]));
    guideLine.set(state.line.a, state.line.b);
    lineLabel.set({ x: state.line.b.x - 18, y: state.line.b.y });

    Core.DERIVED.slice(0, 6).forEach((name, i) => {
      const p = state.derived[name];
      feet[i].set(p).show(Core.finite(p));
    });
    const X = state.derived.ABC, Y = state.derived.MNP;
    haloABC.set(X || { x: 0, y: 0 }).show(!!X);
    haloMNP.set(Y || { x: 0, y: 0 }).show(!!Y);
    centreLabelABC.set(X || { x: 0, y: 0 }).show(!!X && state.showNames);
    centreLabelMNP.set(Y || { x: 0, y: 0 }).show(!!Y && state.showNames);

    for (const name of [...Core.SIDES, ...Core.M_SIDES]) {
      vertexHandles[name].set(state.vertices[name]);
      vertexLabels[name].set(state.vertices[name]).show(state.showNames);
    }
    for (const name of Core.ON) {
      onHandles[name].set(state.onLine[name]);
      onLabels[name].set(state.onLine[name]).show(state.showNames);
    }
    for (const end of ["a", "b"]) lineHandles[end].set(state.line[end]);
    for (const which of ["ABC", "MNP"]) triangleHandles[which].set(centroid(which));
    lineLabel.show(state.showNames);
  }

  function render() {
    draw();
    say(Core.describe(state), explored ? "done" : null);
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  namesCheck.addEventListener("change", () => {
    state = Core.setShowNames(state, namesCheck.checked);
    explored = true;
    render();
  });
  arrangeBtn.addEventListener("click", () => {
    state = Core.arrange(state);
    explored = true;
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start({ showNames: namesCheck.checked });
    explored = false;
    render();
  });

  board.onTheme(render);
  render();
})();
