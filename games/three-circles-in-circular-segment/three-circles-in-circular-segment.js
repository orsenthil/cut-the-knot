"use strict";

/*
 * Three Circles in a Circular Segment: SVG drawing and input only.
 * The geometry lives in three-circles-in-circular-segment-core.js.
 *
 * Points A, B and C are draggable, keyboard-accessible SVG handles constrained
 * to the circumcircle O(R); moving A or B mirrors the other horizontally so AB
 * stays a horizontal chord. Two checkboxes toggle point names and the applet's
 * hint lines, and Reset restores the starting triangle.
 */

(() => {
  const Core = ThreeCirclesInCircularSegmentCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start();

  const circleLayer = board.layer("circles");
  const guideLayer = board.layer("guides");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const outerCircle = board.circle(Core.APPLET.center, Core.APPLET.radius, "outer-circle", circleLayer);
  const incircleShape = board.circle({ x: 0, y: 0 }, 1, "incircle", circleLayer);
  const circleLShape = board.circle({ x: 0, y: 0 }, 1, "side-circle", circleLayer);
  const circleRShape = board.circle({ x: 0, y: 0 }, 1, "side-circle", circleLayer);

  const radialL = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "hint-line", guideLayer);
  const radialR = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "hint-line", guideLayer);
  const lineLeft = board.line({ x: 0, y: 0 }, { x: 0, y: 1 }, "hint-line", guideLayer);
  const lineMiddle = board.line({ x: 0, y: 0 }, { x: 0, y: 1 }, "hint-line", guideLayer);
  const lineRight = board.line({ x: 0, y: 0 }, { x: 0, y: 1 }, "hint-line", guideLayer);
  const segUV = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "hint-line hint-uv", guideLayer);

  const segBase = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "tri-edge", lineLayer);
  const segCA = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "tri-edge", lineLayer);
  const segCB = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "tri-edge", lineLayer);
  const segCK = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "alt-line", lineLayer);
  const lineCK = board.line({ x: 0, y: 0 }, { x: 0, y: 1 }, "alt-line", lineLayer);
  const rightAngleK = board.rightAngle({ x: 0, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 0 }, 8, "right-angle", lineLayer);
  const segPQ = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "pq-segment", lineLayer);

  const dotI = board.point({ x: 0, y: 0 }, "dot dot-incenter", 4.2, markLayer);
  const dotP = board.point({ x: 0, y: 0 }, "dot dot-side", 4, markLayer);
  const dotQ = board.point({ x: 0, y: 0 }, "dot dot-side", 4, markLayer);
  const dotK = board.point({ x: 0, y: 0 }, "dot dot-foot", 3.8, markLayer);

  const dotO = board.point(Core.APPLET.center, "dot dot-hint", 3.4, markLayer);
  const dotU = board.point({ x: 0, y: 0 }, "dot dot-hint", 3.4, markLayer);
  const dotV = board.point({ x: 0, y: 0 }, "dot dot-hint", 3.4, markLayer);
  const dotW = board.point({ x: 0, y: 0 }, "dot dot-hint", 3.4, markLayer);
  const dotS = board.point({ x: 0, y: 0 }, "dot dot-hint", 3.4, markLayer);
  const dotT = board.point({ x: 0, y: 0 }, "dot dot-hint", 3.4, markLayer);
  const dotTouchL = board.point({ x: 0, y: 0 }, "dot dot-hint", 3.4, markLayer);
  const dotTouchR = board.point({ x: 0, y: 0 }, "dot dot-hint", 3.4, markLayer);

  const lblA = board.label({ x: 0, y: 0 }, "A", "pt-label vertex-label", -18, 5, labelLayer);
  const lblB = board.label({ x: 0, y: 0 }, "B", "pt-label vertex-label", 11, 5, labelLayer);
  const lblC = board.label({ x: 0, y: 0 }, "C", "pt-label vertex-label", 8, -10, labelLayer);
  const lblK = board.label({ x: 0, y: 0 }, "K", "pt-label", 6, 16, labelLayer);
  const lblP = board.label({ x: 0, y: 0 }, "P", "pt-label side-label", -14, -8, labelLayer);
  const lblQ = board.label({ x: 0, y: 0 }, "Q", "pt-label side-label", 8, -8, labelLayer);
  const lblI = board.label({ x: 0, y: 0 }, "I", "pt-label incenter-label", 6, -9, labelLayer);

  const lblO = board.label(Core.APPLET.center, "O", "pt-label hint-label", -15, 14, labelLayer);
  const lblU = board.label({ x: 0, y: 0 }, "U", "pt-label hint-label", -15, 4, labelLayer);
  const lblV = board.label({ x: 0, y: 0 }, "V", "pt-label hint-label", 7, 4, labelLayer);
  const lblW = board.label({ x: 0, y: 0 }, "W", "pt-label hint-label", 5, 16, labelLayer);
  const lblS = board.label({ x: 0, y: 0 }, "S", "pt-label hint-label", -14, 16, labelLayer);
  const lblT = board.label({ x: 0, y: 0 }, "T", "pt-label hint-label", 6, 16, labelLayer);

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  /** A demo has no win/loss result: the status line describes the current diagram. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const handleMeta = [
    ["A", "Point A on the circle. Drag it, or use the arrow keys, to raise or lower the horizontal chord AB."],
    ["B", "Point B on the circle. Drag it, or use the arrow keys, to raise or lower the horizontal chord AB."],
    ["C", "Point C on the circle. Drag it, or use the arrow keys, to move the top corner around the circle."],
  ];

  const handles = handleMeta.map(([name, label]) =>
    board.handle(name, state[name], {
      r: 12,
      step: 8,
      shift: 20,
      cls: "geom-handle vertex-handle",
      layer: handleLayer,
      label,
      describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
      clamp: (p) => Core.projectToCircle(p, state[name]),
      onMove: (p, ptName) => {
        state = Core.withPoint(state, ptName, p);
        render();
      },
    })
  );

  /** Segment spanning the three collinear horizontal points A, B, K (applet DrawLine). */
  function baseEndpoints(A, B, K) {
    const pts = [A, B, K].sort((p, q) => p.x - q.x);
    return [pts[0], pts[2]];
  }

  /** Outward radial label offset for a vertex on O(R). */
  function outwardOffset(p, O, dist) {
    const dx = p.x - O.x;
    const dy = p.y - O.y;
    const len = Math.hypot(dx, dy) || 1;
    return [
      (dx / len) * dist - (dx < 0 ? 10 : 2),
      (dy / len) * dist + (dy > 0 ? 8 : 2),
    ];
  }

  function render() {
    const g = Core.compute(state);
    const ok = !g.degenerate;
    const hint = ok && state.showHint;
    const names = state.showNames;

    outerCircle.set(g.O, g.R);
    handles[0].set(state.A);
    handles[1].set(state.B);
    handles[2].set(state.C);

    const [baseL, baseR] = baseEndpoints(g.A, g.B, g.K || g.A);
    segBase.set(baseL, baseR);
    segCA.set(g.C, g.A);
    segCB.set(g.C, g.B);

    incircleShape.set(ok ? g.incircle.center : g.O, ok ? g.incircle.radius : 1).show(ok);
    circleLShape.set(ok ? g.circleL.center : g.O, ok ? g.circleL.radius : 1).show(ok);
    circleRShape.set(ok ? g.circleR.center : g.O, ok ? g.circleR.radius : 1).show(ok);

    segCK.set(g.C, g.K || g.C).show(ok && g.kInside);
    lineCK.set(g.C, g.K || { x: g.C.x, y: g.C.y + 1 }).show(ok && !g.kInside);
    const refForRightAngle = ok && Math.abs(g.K.x - g.A.x) > 10 ? g.A : g.B;
    rightAngleK.set(g.K || g.O, g.C, refForRightAngle, 8).show(ok && Core.distance(g.C, g.K) > 12);
    segPQ.set(ok ? g.circleL.center : g.O, ok ? g.circleR.center : g.O).show(ok);

    if (hint) {
      const P = g.circleL.center;
      const Q = g.circleR.center;
      const I = g.incircle.center;
      const endL = g.circleL.internal ? g.touchL : P;
      const endR = g.circleR.internal ? g.touchR : Q;
      radialL.set(g.O, endL || P).show(Boolean(endL));
      radialR.set(g.O, endR || Q).show(Boolean(endR));
      lineLeft.set(P, { x: P.x, y: P.y + 100 }).show(true);
      lineMiddle.set(I, { x: I.x, y: I.y + 100 }).show(true);
      lineRight.set(Q, { x: Q.x, y: Q.y + 100 }).show(true);
      segUV.set(g.U, g.V).show(true);
    } else {
      radialL.show(false);
      radialR.show(false);
      lineLeft.show(false);
      lineMiddle.show(false);
      lineRight.show(false);
      segUV.show(false);
    }

    dotI.set(ok ? g.incircle.center : g.O).show(ok);
    dotP.set(ok ? g.circleL.center : g.O).show(ok);
    dotQ.set(ok ? g.circleR.center : g.O).show(ok);
    dotK.set(g.K || g.O).show(ok);

    dotO.set(g.O).show(hint);
    dotU.set(hint ? g.U : g.O).show(hint);
    dotV.set(hint ? g.V : g.O).show(hint);
    dotW.set(hint ? g.W : g.O).show(hint);
    dotS.set(hint ? g.S : g.O).show(hint);
    dotT.set(hint ? g.T : g.O).show(hint);
    dotTouchL.set(hint && g.touchL ? g.touchL : g.O).show(hint && Boolean(g.touchL));
    dotTouchR.set(hint && g.touchR ? g.touchR : g.O).show(hint && Boolean(g.touchR));

    const [ax, ay] = outwardOffset(g.A, g.O, 17);
    const [bx, by] = outwardOffset(g.B, g.O, 17);
    const [cx, cy] = outwardOffset(g.C, g.O, 17);
    const kBelow = !ok || g.C.y <= g.K.y;
    const kDy = kBelow ? 17 : -9;

    lblA.set(g.A, "A", ax, ay).show(names);
    lblB.set(g.B, "B", bx, by).show(names);
    lblC.set(g.C, "C", cx, cy).show(names);
    lblK.set(g.K || g.O, "K", 5, kDy).show(names && ok);
    lblP.set(ok ? g.circleL.center : g.O, "P", -15, -8).show(names && ok);
    lblQ.set(ok ? g.circleR.center : g.O, "Q", 8, -8).show(names && ok);
    lblI.set(ok ? g.incircle.center : g.O, "I", 6, -9).show(names && ok);

    lblO.set(g.O, "O", -15, 14).show(names && hint);
    lblU.set(hint ? g.U : g.O, "U", -15, 4).show(names && hint);
    lblV.set(hint ? g.V : g.O, "V", 7, 4).show(names && hint);
    lblS.set(hint ? g.S : g.O, "S", -14, kDy).show(names && hint);
    lblT.set(hint ? g.T : g.O, "T", 6, kDy).show(names && hint);
    lblW.set(hint ? g.W : g.O, "W", 5, kDy).show(names && hint && g.showWName);

    if (!ok) {
      say("These points make a flat triangle, so there are no circles to compare. Drag A, B or C along the circle.");
    } else {
      const r = g.incircle.radius;
      const r1 = g.circleL.radius;
      const r2 = g.circleR.radius;
      if (g.kInside) {
        say(
          `r\u2081 = ${fmt(r1)}, r\u2082 = ${fmt(r2)}, and r = ${fmt(r)}: ` +
          `r\u2081 + r\u2082 = ${fmt(r1 + r2)} = 2r, and I is the exact midpoint of PQ.`
        );
      } else if (g.isMidpoint) {
        say(
          `K lies outside AB: one circle crosses AB to touch the big circle externally, so ` +
          `|r\u2081 \u2212 r\u2082| = ${fmt(Math.abs(r1 - r2))} = 2r (r = ${fmt(r)}), and I is still the midpoint of PQ.`
        );
      } else {
        say(
          `K lies outside AB with C between AB and the diameter: ` +
          `r\u2081 = ${fmt(r1)}, r\u2082 = ${fmt(r2)}, r = ${fmt(r)}. Here P and Q belong to the opposite point where CK meets the circle, so I is not the midpoint of PQ.`
        );
      }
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
    boxes.forEach(([id, flag]) => {
      document.getElementById(id).checked = state[flag];
    });
    render();
  });

  board.onTheme(render);
  render();
})();
