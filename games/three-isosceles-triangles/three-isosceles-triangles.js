"use strict";

/*
 * Three Isosceles Triangles: drawing and input only. The geometry lives in
 * three-isosceles-triangles-core.js. Points A, B, C on the base line and the
 * apex X are draggable, keyboard-accessible SVG handles. Two checkboxes
 * toggle the applet's Show names and Show hint overlays (equal-leg tick marks
 * and double apex angle arcs). There is nothing to win or lose.
 */

(() => {
  const Core = ThreeIsoscelesTrianglesCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const baseLayer = board.layer("base");
  const triLayer = board.layer("triangles");
  const hintLayer = board.layer("hints");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const baseLine = board.line({ x: 0, y: 200 }, { x: 400, y: 200 }, "base-line", baseLayer);

  // Triangle 1: ABX (foreground ink)
  const segAX = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tri-edge tri-abx", triLayer);
  const segBX = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tri-edge tri-abx", triLayer);
  // Triangle 2: BCY (red / --bad)
  const segBY = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tri-edge tri-bcy", triLayer);
  const segCY = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tri-edge tri-bcy", triLayer);
  // Triangle 3: XYZ (green / --good)
  const segXY = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tri-edge tri-xyz-base", triLayer);
  const segXZ = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tri-edge tri-xyz", triLayer);
  const segYZ = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tri-edge tri-xyz", triLayer);

  // Hint overlays: 1-, 2-, 3-bar tick marks and double apex angle arcs.
  const tickAX = board.el("path", { d: "" }, "hint-tick tick-abx", hintLayer);
  const tickBX = board.el("path", { d: "" }, "hint-tick tick-abx", hintLayer);
  const tickBY = board.el("path", { d: "" }, "hint-tick tick-bcy", hintLayer);
  const tickCY = board.el("path", { d: "" }, "hint-tick tick-bcy", hintLayer);
  const tickXZ = board.el("path", { d: "" }, "hint-tick tick-xyz", hintLayer);
  const tickYZ = board.el("path", { d: "" }, "hint-tick tick-xyz", hintLayer);

  const arcX1 = board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 12, "hint-arc arc-abx", hintLayer);
  const arcX2 = board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 16, "hint-arc arc-abx", hintLayer);
  const arcY1 = board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 12, "hint-arc arc-bcy", hintLayer);
  const arcY2 = board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 16, "hint-arc arc-bcy", hintLayer);
  const arcZ1 = board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 12, "hint-arc arc-xyz", hintLayer);
  const arcZ2 = board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, 16, "hint-arc arc-xyz", hintLayer);

  // Computed points Y and Z.
  const yDot = board.point({ x: 0, y: 0 }, "dot dot-y", 4.5, markLayer);
  const zDot = board.point({ x: 0, y: 0 }, "dot dot-z", 5.5, markLayer);

  // Point labels (toggled by Show names).
  const lblA = board.label({ x: 0, y: 0 }, "A", "pt-label lbl-base", -4, 22, labelLayer);
  const lblB = board.label({ x: 0, y: 0 }, "B", "pt-label lbl-base", -4, 22, labelLayer);
  const lblC = board.label({ x: 0, y: 0 }, "C", "pt-label lbl-base", -4, 22, labelLayer);
  const lblX = board.label({ x: 0, y: 0 }, "X", "pt-label lbl-x", 10, -8, labelLayer);
  const lblY = board.label({ x: 0, y: 0 }, "Y", "pt-label lbl-y", 10, -8, labelLayer);
  const lblZ = board.label({ x: 0, y: 0 }, "Z", "pt-label lbl-z", 8, -10, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Build SVG path for `count` perpendicular tick bars at the midpoint of pq. */
  function tickPath(p, q, count) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const len = Math.hypot(dx, dy);
    if (len < 14) return "";
    const ux = dx / len, uy = dy / len;
    const nx = -uy, ny = ux;
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    const half = 4.5, gap = 4;
    let d = "";
    for (let i = 0; i < count; i++) {
      const off = (i - (count - 1) / 2) * gap;
      const cx = mx + ux * off, cy = my + uy * off;
      d += `M ${(cx - nx * half).toFixed(2)} ${(cy - ny * half).toFixed(2)} ` +
           `L ${(cx + nx * half).toFixed(2)} ${(cy + ny * half).toFixed(2)} `;
    }
    return d;
  }

  function setTick(node, p, q, count, visible) {
    if (!visible) {
      node.style.display = "none";
      return;
    }
    const d = tickPath(p, q, count);
    node.setAttribute("d", d);
    node.style.display = d ? "" : "none";
  }

  function setDoubleArc(a1, a2, v, p, q, visible) {
    if (!visible) {
      a1.show(false);
      a2.show(false);
      return;
    }
    const minLeg = Math.min(Core.distance(v, p), Core.distance(v, q));
    if (minLeg < 12) {
      a1.show(false);
      a2.show(false);
      return;
    }
    const r2 = Math.min(18, minLeg * 0.38);
    const r1 = Math.max(6, r2 - 4);
    a1.set(v, p, q, r1).show(true);
    a2.set(v, p, q, r2).show(true);
  }

  const handleDefs = [
    ["A", "Point A on the base line. Drag it, or focus it and use the arrow keys, to slide A or move the line up and down."],
    ["B", "Point B on the base line. Drag it, or focus it and use the arrow keys, to slide B or move the line up and down."],
    ["C", "Point C on the base line. Drag it, or focus it and use the arrow keys, to slide C or move the line up and down."],
    ["X", "Apex X of triangle ABX. Drag up or down, or focus it and use the Up and Down arrow keys, to change the apex angle."],
  ];

  const handles = handleDefs.map(([name, label]) => board.handle(name, state[name], {
    r: 12,
    step: 4,
    shift: 10,
    cls: name === "X" ? "geom-handle apex-handle" : "geom-handle base-handle",
    layer: handleLayer,
    label,
    describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
    onMove: (p, n) => {
      state = Core.withPoint(state, n, p);
      render();
    },
  }));

  function render() {
    const g = Core.compute(state);
    const { A, B, C, X, Y, Z, baseY } = g;

    baseLine.set({ x: 0, y: baseY }, { x: Core.APPLET.width, y: baseY });

    segAX.set(A, X);
    segBX.set(B, X);

    const hasY = Boolean(Y);
    const hasZ = Boolean(Y && Z);

    segBY.set(B, Y || B).show(hasY);
    segCY.set(C, Y || C).show(hasY);
    yDot.set(Y || { x: 0, y: 0 }).show(hasY);

    segXY.set(X, Y || X).show(hasZ);
    segXZ.set(X, Z || X).show(hasZ);
    segYZ.set(Y || X, Z || X).show(hasZ);
    zDot.set(Z || { x: 0, y: 0 }).show(hasZ);

    // Hint marks.
    const hint = state.showHint;
    setTick(tickAX, A, X, 1, hint);
    setTick(tickBX, B, X, 1, hint);
    setDoubleArc(arcX1, arcX2, X, A, B, hint && hasY);

    setTick(tickBY, B, Y || B, 2, hint && hasY);
    setTick(tickCY, C, Y || C, 2, hint && hasY);
    setDoubleArc(arcY1, arcY2, Y || B, B, C, hint && hasY);

    setTick(tickXZ, X, Z || X, 3, hint && hasZ);
    setTick(tickYZ, Y || X, Z || X, 3, hint && hasZ);
    setDoubleArc(arcZ1, arcZ2, Z || X, X, Y || X, hint && hasZ);

    // Labels: flip A, B, C above the line if the line is near the bottom edge.
    const baseDy = baseY > Core.APPLET.height - 26 ? -14 : 22;
    const xDy = X.y < baseY ? -10 : 20;
    const yDy = Y && Y.y < baseY ? -10 : 20;
    const zDy = baseY > Core.APPLET.height - 26 ? -14 : -11;

    lblA.set(A, "A", -5, baseDy).show(state.showNames);
    lblB.set(B, "B", -5, baseDy).show(state.showNames);
    lblC.set(C, "C", -5, baseDy).show(state.showNames);
    lblX.set(X, "X", 10, xDy).show(state.showNames);
    lblY.set(Y || { x: 0, y: 0 }, "Y", 10, yDy).show(state.showNames && hasY);
    lblZ.set(Z || { x: 0, y: 0 }, "Z", 8, zDy).show(state.showNames && hasZ);

    handles.forEach((h) => h.set(state[h.name]));

    if (!hasZ) {
      if (Core.distance(A, B) < 0.1) {
        say("Points A and B are on top of each other, so triangle ABX has collapsed. Drag A or B apart.");
      } else if (Core.distance(B, C) < 0.1) {
        say("Points B and C are on top of each other, so triangle BCY has collapsed. Drag B or C apart.");
      } else {
        say("Apex X lies on the base line, so the triangles are flat. Drag X up or down off the line.");
      }
    } else {
      let msg = `Shared apex angle ${fmt(g.apexAngleDeg)}°. Z (${fmt(Z.x)}, ${fmt(Z.y)}) lies on the line y = ${fmt(baseY)} through A, B, and C.`;
      if (!g.zInView) {
        msg += " Z is off the edge of the board along that same line — drag X closer to the line to bring it into view.";
      }
      if (state.showHint) {
        msg += " Matching tick marks show the equal legs of each triangle, and the double arcs mark the three equal apex angles.";
      }
      say(msg);
    }

    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["nameBox", "showNames"],
    ["hintBox", "showHint"],
  ];
  boxes.forEach(([id, flag]) => {
    const box = document.getElementById(id);
    box.checked = state[flag];
    box.addEventListener("change", () => {
      state = Core.withFlag(state, flag, box.checked);
      render();
    });
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.start();
    boxes.forEach(([id, flag]) => { document.getElementById(id).checked = state[flag]; });
    render();
  });

  board.onTheme(render);
  render();
})();
