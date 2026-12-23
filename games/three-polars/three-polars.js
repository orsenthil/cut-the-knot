"use strict";

/*
 * Three Polars (La Hire's Theorem): drawing and input only. The geometry is in
 * three-polars-core.js. Circle center O, radius point R, and exterior points A
 * and B are draggable, keyboard-accessible SVG handles. The "Show names"
 * checkbox matches ThreePolarsPanel. There is nothing to win or lose: the
 * applet is an illustration.
 */

(() => {
  const Core = ThreePolarsCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const tangentLayer = board.layer("tangents");
  const polarLayer = board.layer("polars");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const mainCircle = board.circle({ x: 0, y: 0 }, 1, "main-circle", circleLayer);

  const tanAC = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tangent tangent-a", tangentLayer);
  const tanAD = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tangent tangent-a", tangentLayer);
  const tanBE = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tangent tangent-b", tangentLayer);
  const tanBF = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tangent tangent-b", tangentLayer);

  const lineCD = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "polar polar-a", polarLayer);
  const lineEF = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "polar polar-b", polarLayer);

  const dotC = board.point({ x: 0, y: 0 }, "dot dot-a", 4, markLayer);
  const dotD = board.point({ x: 0, y: 0 }, "dot dot-a", 4, markLayer);
  const dotE = board.point({ x: 0, y: 0 }, "dot dot-b", 4, markLayer);
  const dotF = board.point({ x: 0, y: 0 }, "dot dot-b", 4, markLayer);

  const labelO = board.label({ x: 0, y: 0 }, "O", "pt-label label-circle", 0, 0, labelLayer);
  const labelR = board.label({ x: 0, y: 0 }, "R", "pt-label label-circle", 0, 0, labelLayer);
  const labelA = board.label({ x: 0, y: 0 }, "A", "pt-label label-a", 0, 0, labelLayer);
  const labelB = board.label({ x: 0, y: 0 }, "B", "pt-label label-b", 0, 0, labelLayer);
  const labelC = board.label({ x: 0, y: 0 }, "C", "pt-label label-a", 0, 0, labelLayer);
  const labelD = board.label({ x: 0, y: 0 }, "D", "pt-label label-a", 0, 0, labelLayer);
  const labelE = board.label({ x: 0, y: 0 }, "E", "pt-label label-b", 0, 0, labelLayer);
  const labelF = board.label({ x: 0, y: 0 }, "F", "pt-label label-b", 0, 0, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0.0" : n.toFixed(1));

  /** Place a label slightly outward from a reference point. */
  function outwardOffset(pt, from, dist) {
    const dx = pt.x - from.x;
    const dy = pt.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return [Math.round((dx / len) * dist), Math.round((dy / len) * dist) + 4];
  }

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handleSpecs = [
    {
      name: "O",
      r: 9,
      cls: "geom-handle handle-circle",
      label: "Circle center O. Drag it, or focus it and use the arrow keys, to move the circle.",
    },
    {
      name: "R",
      r: 9,
      cls: "geom-handle handle-circle",
      label: "Radius point R. Drag it, or focus it and use the arrow keys, to resize the circle.",
    },
    {
      name: "A",
      r: 11,
      cls: "geom-handle handle-a",
      label: "Point A. Drag it, or focus it and use the arrow keys, to move A and its polar line CD.",
    },
    {
      name: "B",
      r: 11,
      cls: "geom-handle handle-b",
      label: "Point B. Drag it, or focus it and use the arrow keys, to move B and its polar line EF.",
    },
  ];

  const handles = Object.create(null);
  handleSpecs.forEach((spec) => {
    handles[spec.name] = board.handle(spec.name, state[spec.name], {
      r: spec.r,
      step: 4,
      shift: 10,
      cls: spec.cls,
      layer: handleLayer,
      label: spec.label,
      describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
      onMove: (p, name) => {
        state = Core.withPoint(state, name, p);
        render();
      },
    });
  });

  function render() {
    const g = Core.compute(state);
    const { O, R, A, B } = state;

    mainCircle.set(O, g.r).show(true);

    handles.O.set(O);
    handles.R.set(R);
    handles.A.set(A);
    handles.B.set(B);

    const hasA = Boolean(g.C && g.D);
    const hasB = Boolean(g.E && g.F);

    if (hasA) {
      tanAC.set(A, g.C).show(true);
      tanAD.set(A, g.D).show(true);
      dotC.set(g.C).show(true);
      dotD.set(g.D).show(true);
    } else {
      tanAC.show(false);
      tanAD.show(false);
      dotC.show(false);
      dotD.show(false);
    }

    if (hasB) {
      tanBE.set(B, g.E).show(true);
      tanBF.set(B, g.F).show(true);
      dotE.set(g.E).show(true);
      dotF.set(g.F).show(true);
    } else {
      tanBE.show(false);
      tanBF.show(false);
      dotE.show(false);
      dotF.show(false);
    }

    if (g.lineCD) {
      lineCD.set(g.lineCD.p1, g.lineCD.p2).show(true);
    } else {
      lineCD.show(false);
    }

    if (g.lineEF) {
      lineEF.set(g.lineEF.p1, g.lineEF.p2).show(true);
    } else {
      lineEF.show(false);
    }

    lineCD.node.classList.toggle("aligned", g.aligned);
    lineEF.node.classList.toggle("aligned", g.aligned);

    const names = state.showNames;
    labelO.set(O, "O", 0, 20).show(names);
    const [rx, ry] = outwardOffset(R, O, 17);
    labelR.set(R, "R", rx, ry).show(names);
    const [ax, ay] = outwardOffset(A, O, 18);
    labelA.set(A, "A", ax, ay).show(names);
    const [bx, by] = outwardOffset(B, O, 18);
    labelB.set(B, "B", bx, by).show(names);

    if (hasA && names) {
      const [cx, cy] = outwardOffset(g.C, O, 14);
      const [dx, dy] = outwardOffset(g.D, O, 14);
      labelC.set(g.C, "C", cx, cy).show(true);
      labelD.set(g.D, "D", dx, dy).show(Core.dist(g.C, g.D) >= 1);
    } else {
      labelC.show(false);
      labelD.show(false);
    }

    if (hasB && names) {
      const [ex, ey] = outwardOffset(g.E, O, 14);
      const [fx, fy] = outwardOffset(g.F, O, 14);
      labelE.set(g.E, "E", ex, ey).show(true);
      labelF.set(g.F, "F", fx, fy).show(Core.dist(g.E, g.F) >= 1);
    } else {
      labelE.show(false);
      labelF.show(false);
    }

    if (g.aInside && g.bInside) {
      say("Both A and B are inside the circle, so neither has tangents. Drag A and B outside the circle.");
    } else if (g.aInside) {
      say("A is inside the circle, so tangents AC and AD disappear. Drag A outside the circle.");
    } else if (g.bInside) {
      say("B is inside the circle, so tangents BE and BF disappear. Drag B outside the circle.");
    } else if (g.aligned) {
      say("La Hire's coincidence! B lies on CD and A lies on EF at the exact same moment.");
    } else {
      say(`Distance from B to CD: ${fmt(g.distBToCD)} · distance from A to EF: ${fmt(g.distAToEF)}. Drag B onto line CD (or A onto line EF).`);
    }

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const nameBox = document.getElementById("nameBox");
  nameBox.checked = state.showNames;
  nameBox.addEventListener("change", () => {
    state = Core.withFlag(state, "showNames", nameBox.checked);
    render();
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    nameBox.checked = state.showNames;
    render();
  });

  board.onTheme(render);
  render();
})();
