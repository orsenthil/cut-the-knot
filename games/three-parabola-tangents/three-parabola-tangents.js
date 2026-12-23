"use strict";

/*
 * Three Parabola Tangents: drawing and input only. The geometry lives in
 * three-parabola-tangents-core.js.
 *
 * Points A, B and C are draggable, keyboard-accessible SVG handles constrained
 * to the parabola with B <= C <= A, matching the applet's three scrollbars.
 * Three checkboxes toggle names, the circumcircle of triangle SVU, and the
 * equal-angle arcs with focal rays. There is nothing to win or lose.
 */

(() => {
  const Core = ThreeParabolaTangentsCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const backLayer = board.layer("back");
  const guideLayer = board.layer("guides");
  const lineLayer = board.layer("lines");
  const angleLayer = board.layer("angles");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  // Static reference elements: directrix and parabola curve
  board.segment(
    { x: 0, y: Core.HEIGHT - Core.DH },
    { x: Core.WIDTH, y: Core.HEIGHT - Core.DH },
    "directrix",
    backLayer
  );
  const curvePts = Core.parabolaCurve();
  const parabolaD = curvePts
    .map((p, i) => (i === 0 ? "M" : "L") + " " + p.x.toFixed(2) + " " + p.y.toFixed(2))
    .join(" ");
  board.el("path", { d: parabolaD }, "parabola", backLayer);

  const tangentTri = board.polygon(
    [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }],
    "tangent-tri",
    backLayer
  );
  const circumCircle = board.circle({ x: 0, y: 0 }, 1, "circumcircle", backLayer);

  const focalRaysToPts = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "focal-ray", guideLayer)
  );
  const focalRaysToVtx = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "focal-ray", guideLayer)
  );

  const tangentLines = [0, 1, 2].map(() =>
    board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "tangent", lineLayer)
  );

  // Two groups of equal angles: 3 angles with 2 concentric arcs, 3 angles with 3 concentric arcs.
  const arcRadii2 = [15, 20];
  const arcRadii3 = [15, 20, 25];
  const group2Arcs = [0, 1, 2].map(() =>
    arcRadii2.map((r) => board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, r, "angle-arc angle-arc-2", angleLayer))
  );
  const group3Arcs = [0, 1, 2].map(() =>
    arcRadii3.map((r) => board.angleArc({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, r, "angle-arc angle-arc-3", angleLayer))
  );

  const focusDot = board.point({ x: 0, y: 0 }, "dot dot-focus", 5.5, markLayer);
  const vertexDots = [0, 1, 2].map(() =>
    board.point({ x: 0, y: 0 }, "dot dot-vertex", 4.5, markLayer)
  );

  const ptLabels = [
    board.label({ x: 0, y: 0 }, "A", "pt-label pt-label-p", 12, -10, labelLayer),
    board.label({ x: 0, y: 0 }, "B", "pt-label pt-label-p", -20, -10, labelLayer),
    board.label({ x: 0, y: 0 }, "C", "pt-label pt-label-p", 12, -10, labelLayer),
  ];
  const vtxLabels = [
    board.label({ x: 0, y: 0 }, "S", "pt-label pt-label-v", 8, 17, labelLayer),
    board.label({ x: 0, y: 0 }, "V", "pt-label pt-label-v", -18, 16, labelLayer),
    board.label({ x: 0, y: 0 }, "U", "pt-label pt-label-v", 9, 16, labelLayer),
  ];
  const focusLabel = board.label({ x: 0, y: 0 }, "F", "pt-label pt-label-f", 9, -9, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const pointNames = ["A", "B", "C"];
  const handles = [0, 1, 2].map((k) => {
    const p0 = Core.pointOnParabola(state.t[k]);
    return board.handle(pointNames[k], p0, {
      r: 11,
      step: 5,
      shift: 20,
      cls: "geom-handle",
      layer: handleLayer,
      label: "Point " + pointNames[k] + " on the parabola. Drag it, or focus it and use the left and right arrow keys.",
      describe: () => "t = " + state.t[k],
      clamp: (q) => {
        const next = Core.withT(state, k, q.x - Core.AXIS_X);
        return Core.pointOnParabola(next.t[k]);
      },
      onMove: (q) => {
        state = Core.withT(state, k, q.x - Core.AXIS_X);
        render();
      },
    });
  });

  function render() {
    const g = Core.compute(state);
    const [A0, B1, C2] = g.points;
    const [S, V, U] = g.vertices;
    const F = g.F;
    const ok = !g.degenerate;

    tangentLines.forEach((line, k) => line.set(g.points[k], g.tangentPts[k]));

    tangentTri.set(ok ? [S, V, U] : [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]).show(ok);

    circumCircle
      .set(g.circle ? g.circle.center : { x: 0, y: 0 }, g.circle ? g.circle.radius : 1)
      .show(state.showCircle && Boolean(g.circle));

    focalRaysToPts.forEach((seg, k) => seg.set(F, g.points[k]).show(state.showAngles && ok));
    focalRaysToVtx.forEach((seg, k) =>
      seg.set(F, g.vertices[k] || F).show(state.showAngles && ok && Boolean(g.vertices[k]))
    );

    const g2Spec = ok ? [[A0, F, S], [S, F, B1], [U, F, C2]] : null;
    group2Arcs.forEach((arcs, i) => {
      arcs.forEach((arc, j) => {
        if (state.showAngles && g2Spec) {
          const [vtx, p, q] = g2Spec[i];
          arc.set(vtx, p, q, arcRadii2[j]).show(true);
        } else {
          arc.show(false);
        }
      });
    });

    const g3Spec = ok ? [[B1, F, V], [V, F, C2], [S, F, A0]] : null;
    group3Arcs.forEach((arcs, i) => {
      arcs.forEach((arc, j) => {
        if (state.showAngles && g3Spec) {
          const [vtx, p, q] = g3Spec[i];
          arc.set(vtx, p, q, arcRadii3[j]).show(true);
        } else {
          arc.show(false);
        }
      });
    });

    focusDot.set(F);
    vertexDots.forEach((dot, k) => dot.set(g.vertices[k] || { x: 0, y: 0 }).show(Boolean(g.vertices[k])));

    ptLabels.forEach((lbl, k) => lbl.set(g.points[k]).show(state.showNames));
    vtxLabels.forEach((lbl, k) => lbl.set(g.vertices[k] || { x: 0, y: 0 }).show(state.showNames && Boolean(g.vertices[k])));
    focusLabel.set(F).show(state.showNames);

    handles.forEach((h, k) => h.set(g.points[k]));

    if (!ok) {
      say("Two tangents coincide, so there is no triangle to form a circumcircle. Slide A, B and C apart.");
    } else {
      let msg = `The circumcircle of triangle SVU (radius ${fmt(g.circle.radius)}) passes through the focus F.`;
      if (state.showCircle) msg += " The green dashed circle goes through S, V, U and F.";
      if (state.showAngles && g.angles) {
        msg += ` Equal angles: ∠FSU = ∠FBS = ∠FVU = ${fmt(g.angles.group3.FSU)}° (triple arcs) and ∠FAS = ∠FSB = ∠FUC = ${fmt(g.angles.group2.FAS)}° (double arcs).`;
      }
      if (state.showNames) msg += " A, B, C lie on the parabola; S, V, U are where the tangents meet.";
      say(msg);
    }

    if (window.Track) window.Track.state(state);
  }

  const boxes = [
    ["nameBox", "showNames"],
    ["circleBox", "showCircle"],
    ["angleBox", "showAngles"],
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
