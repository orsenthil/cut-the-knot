"use strict";

/*
 * The page for Spline Test: drawing and input only. The spline, its
 * derivative and its integral are computed in spline-test-core.js.
 *
 * The applet drew on a 400x300 canvas with Scale objects: x from the graph's
 * -5..5 across the margins, and y straight from the value, so a bigger value
 * is drawn lower (the applet's y axis points down). This page keeps that
 * mapping in an SVG viewBox: x across, y down, and the same three graphs.
 * The draggable points are Geom handles, so they take the mouse, a finger and
 * the arrow keys; pressing near the curve adds a point, as in the applet.
 */

(function () {
  const Core = SplineTestCore;

  const W = 640;
  const H = 400;
  const MARGIN_X = 48;
  const MARGIN_Y = 40;
  const AXIS_Y = H / 2;
  const PX = (W - 2 * MARGIN_X) / 10; // x pixels per graph unit
  const PY = (AXIS_Y - MARGIN_Y) / 25; // y pixels per graph unit
  const VALUE_MIN = -30;
  const VALUE_MAX = 30;
  const TANGENT_HALF = 44; // pixels each way
  const ADD_NEAR = 1.5; // graph units: how near the curve a press must be
  const MIN_GAP = 0.25; // graph units between two points
  const SAMPLES = 240;

  const xOf = (x) => W / 2 + x * PX;
  const yOf = (y) => AXIS_Y + y * PY;
  const xFrom = (px) => (px - W / 2) / PX;
  const yFrom = (py) => (py - AXIS_Y) / PY;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round2 = (v) => Math.round(v * 100) / 100;

  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const boxes = {
    derivative: document.getElementById("derivativeBox"),
    integral: document.getElementById("integralBox"),
    tangent: document.getElementById("tangentBox"),
    shade: document.getElementById("shadeBox"),
  };

  let pos = Core.start();
  let tangentX = null;
  let handles = [];

  /** Shows a line under the game. An illustration has no win or loss. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const layers = {
    grid: board.layer("grid"),
    shade: board.layer("shade"),
    curves: board.layer("curves"),
    tangent: board.layer("tangent"),
    points: board.layer("points"),
  };

  board.segment({ x: 0, y: AXIS_Y }, { x: W, y: AXIS_Y }, "axis", layers.grid);
  const shadePath = board.el("path", { d: "" }, "shade", layers.shade);
  const splinePath = board.el("path", { d: "" }, "spline", layers.curves);
  const derivativePath = board.el("path", { d: "" }, "derivative", layers.curves);
  const integralPath = board.el("path", { d: "" }, "integral", layers.curves);
  const tangentFn = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "tangent tangent-fn", layers.tangent);
  const tangentFnDot = board.point({ x: 0, y: 0 }, "tangent-dot tangent-fn", 4, layers.tangent);
  const tangentIn = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "tangent tangent-in", layers.tangent);
  const tangentInDot = board.point({ x: 0, y: 0 }, "tangent-dot tangent-in", 4, layers.tangent);

  /* ------------------------------------------------------------- the points */

  function buildHandles() {
    board.clear(layers.points);
    handles = pos.points.map((p, i) => {
      const fixedX = p.x;
      const handle = board.handle(`P${i + 1}`, { x: xOf(p.x), y: yOf(p.y) }, {
        r: 8,
        step: 4,
        shift: 5,
        cls: "geom-handle point-handle",
        layer: layers.points,
        label: `Point ${i + 1} of ${pos.points.length}. Drag it up or down, or focus it and use the arrow keys.`,
        describe: (q) => `height ${round2(yFrom(q.y))}.`,
        clamp: (q) => ({ x: xOf(fixedX), y: clamp(q.y, yOf(VALUE_MIN), yOf(VALUE_MAX)) }),
        onMove: (q) => {
          pos = Core.movePoint(pos, i, round2(yFrom(q.y)));
          render();
        },
      });
      handle.node.addEventListener("focus", () => {
        tangentX = fixedX;
        render();
      });
      return handle;
    });
  }

  /* -------------------------------------------------------------- the paths */

  function sample(fn) {
    const a = Core.firstX(pos);
    const b = Core.lastX(pos);
    const out = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const x = a + ((b - a) * i) / SAMPLES;
      out.push({ x: xOf(x), y: yOf(fn(x)) });
    }
    return out;
  }

  const toPath = (pts) =>
    pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");

  function shadeD(pts) {
    const a = pts[0];
    const b = pts[pts.length - 1];
    let d = `M${a.x.toFixed(1)} ${AXIS_Y}`;
    for (const p of pts) d += `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    return d + `L${b.x.toFixed(1)} ${AXIS_Y}Z`;
  }

  /* ------------------------------------------------------------- the tangent */

  function setTangent(lineShape, dotShape, t) {
    const px = xOf(t.x);
    const py = yOf(t.y);
    const dy = (PY * t.slope * TANGENT_HALF) / PX;
    lineShape.set({ x: px - TANGENT_HALF, y: py - dy }, { x: px + TANGENT_HALF, y: py + dy });
    dotShape.set({ x: px, y: py }, 4);
    lineShape.show(true);
    dotShape.show(true);
  }

  function drawTangent() {
    const on = boxes.tangent.checked && tangentX !== null;
    const x = on ? clamp(tangentX, Core.firstX(pos), Core.lastX(pos)) : 0;
    const showIntegral = on && boxes.integral.checked;
    const showCurve = on && (boxes.derivative.checked || !boxes.integral.checked);
    if (showIntegral) setTangent(tangentIn, tangentInDot, Core.tangent(pos, x, "integral"));
    else { tangentIn.show(false); tangentInDot.show(false); }
    if (showCurve) setTangent(tangentFn, tangentFnDot, Core.tangent(pos, x, "function"));
    else { tangentFn.show(false); tangentFnDot.show(false); }
  }

  /* ---------------------------------------------------------------- render */

  function statusText() {
    const n = pos.points.length;
    let text = `${n} point${n === 1 ? "" : "s"}. `;
    if (boxes.tangent.checked && tangentX !== null) {
      const x = clamp(tangentX, Core.firstX(pos), Core.lastX(pos));
      if (boxes.integral.checked) {
        text += `At x = ${x.toFixed(2)} the integral's tangent has slope ${Core.value(pos, x).toFixed(2)}, the curve's height there. `;
      }
      if (boxes.derivative.checked || !boxes.integral.checked) {
        text += `At x = ${x.toFixed(2)} the curve's tangent has slope ${Core.derivative(pos, x).toFixed(2)}.`;
      }
    } else {
      text += "Drag a dot up or down, or click the curve to add a point.";
    }
    return text.trim();
  }

  function render() {
    const curve = sample((x) => Core.value(pos, x));
    splinePath.setAttribute("d", toPath(curve));

    if (boxes.shade.checked) {
      shadePath.setAttribute("d", shadeD(curve));
      shadePath.style.display = "";
    } else shadePath.style.display = "none";

    if (boxes.derivative.checked) {
      derivativePath.setAttribute("d", toPath(sample((x) => Core.derivative(pos, x))));
      derivativePath.style.display = "";
    } else derivativePath.style.display = "none";

    if (boxes.integral.checked) {
      const prefix = Core.integralPrefix(pos);
      integralPath.setAttribute("d", toPath(sample((x) => Core.integral(pos, x, prefix))));
      integralPath.style.display = "";
    } else integralPath.style.display = "none";

    for (let i = 0; i < handles.length; i++) {
      handles[i].set({ x: xOf(pos.points[i].x), y: yOf(pos.points[i].y) });
    }

    drawTangent();
    say(statusText());

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state({
      points: pos.points.map((p) => ({ x: p.x, y: p.y })),
      derivative: boxes.derivative.checked,
      integral: boxes.integral.checked,
      tangent: boxes.tangent.checked,
      shade: boxes.shade.checked,
    });
  }

  /* ---------------------------------------------------------------- input */

  // Pressing near the curve adds a point there, as CubicSpline.CloseEnough did.
  board.root.addEventListener("pointerdown", (e) => {
    if (e.target.closest && e.target.closest(".geom-handle")) return;
    const q = board.toLocal(e.clientX, e.clientY);
    const added = Core.addPointNear(pos, xFrom(q.x), yFrom(q.y), ADD_NEAR, MIN_GAP);
    if (!added) return;
    pos = added.pos;
    buildHandles();
    render();
    handles[added.index].node.focus();
  });

  // The tangent follows the pointer (and the focused point).
  board.root.addEventListener("pointermove", (e) => {
    if (!boxes.tangent.checked) return;
    const q = board.toLocal(e.clientX, e.clientY);
    tangentX = clamp(xFrom(q.x), Core.firstX(pos), Core.lastX(pos));
    drawTangent();
    say(statusText());
  });

  for (const box of Object.values(boxes)) {
    box.addEventListener("change", () => {
      if (boxes.tangent.checked && tangentX === null) {
        tangentX = (Core.firstX(pos) + Core.lastX(pos)) / 2;
      }
      render();
    });
  }

  newBtn.addEventListener("click", () => {
    pos = Core.start();
    tangentX = null;
    buildHandles();
    render();
  });

  board.onTheme(render);
  buildHandles();
  render();
})();
