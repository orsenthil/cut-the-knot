"use strict";

/*
 * Touching Circles: drawing and input only. The geometry lives in
 * touching-circles-core.js. Up to 40 polygon vertices are draggable,
 * keyboard-accessible SVG handles. Controls match TouchingCirclesPanel:
 * vertex count N (3..40), first-circle radius slider X (0..200, enabled only
 * when N is even), and Reset. There is nothing to win or lose: the applet is
 * an illustration.
 */

(() => {
  const Core = TouchingCirclesCore;
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const nDecBtn = document.getElementById("nDecBtn");
  const nIncBtn = document.getElementById("nIncBtn");
  const xRange = document.getElementById("xRange");
  const xValEl = document.getElementById("xVal");
  const xWrap = document.getElementById("xWrap");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  let state = Core.start();

  const circleLayer = board.layer("circles");
  const edgeLayer = board.layer("edges");
  const markLayer = board.layer("marks");
  const handleLayer = board.layer("handles");

  const MAX_N = Core.MAX_N;

  // Pre-create up to MAX_N SVG elements so handles keep keyboard focus across redraws.
  const circleEls = Array.from({ length: MAX_N }, () =>
    board.circle({ x: 0, y: 0 }, 1, "touch-circle", circleLayer)
  );
  const edgeEls = Array.from({ length: MAX_N }, () =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "poly-edge", edgeLayer)
  );
  const touchEls = Array.from({ length: MAX_N }, () =>
    board.point({ x: 0, y: 0 }, "touch-dot", 3.2, markLayer)
  );
  const handles = Array.from({ length: MAX_N }, (_, idx) =>
    board.handle(String(idx + 1), { x: 0, y: 0 }, {
      r: 8,
      step: 4,
      shift: 12,
      cls: "geom-handle vertex-handle",
      layer: handleLayer,
      label: "Vertex " + (idx + 1) + ". Drag it, or focus it and use the arrow keys, to move the circle center.",
      describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
      onMove: (p) => {
        state = Core.withVertex(state, idx, p);
        render();
      },
    })
  );

  const fmt = (n) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function syncControls() {
    nInput.value = String(state.n);
    nDecBtn.disabled = state.n <= Core.MIN_N;
    nIncBtn.disabled = state.n >= Core.MAX_N;
    const isEven = state.n % 2 === 0;
    xRange.disabled = !isEven;
    xRange.value = String(Math.round(state.x));
    xValEl.textContent = String(Math.round(state.x));
    xWrap.classList.toggle("is-disabled", !isEven);
  }

  function render() {
    const g = Core.compute(state);
    const n = g.n;
    const handleR = n > 18 ? 5.5 : n > 10 ? 7 : 8.5;

    for (let i = 0; i < MAX_N; i++) {
      const visible = i < n;
      circleEls[i].show(visible);
      edgeEls[i].show(visible);
      handles[i].show(visible);
      if (!visible) {
        touchEls[i].show(false);
        continue;
      }

      const c = g.circles[i];
      circleEls[i].set(c.center, c.radius);
      circleEls[i].node.setAttribute(
        "class",
        c.internal ? "touch-circle is-internal" : "touch-circle"
      );

      const j = (i + 1) % n;
      edgeEls[i].set(state.V[i], state.V[j]);
      const isClosingEdge = i === n - 1 && !g.isOdd;
      edgeEls[i].node.setAttribute(
        "class",
        isClosingEdge
          ? (g.isClosed ? "poly-edge is-closed" : "poly-edge is-gap")
          : "poly-edge"
      );

      handles[i].set(state.V[i]);
      handles[i].node.setAttribute("r", String(handleR));

      const tp = g.touchPoints[i];
      if (tp) {
        touchEls[i].set(tp).show(true);
        touchEls[i].node.setAttribute(
          "class",
          tp.closing && !g.isOdd
            ? "touch-dot is-closed"
            : tp.internal
              ? "touch-dot is-internal"
              : "touch-dot"
        );
      } else {
        touchEls[i].show(false);
      }
    }

    syncControls();

    let message;
    if (g.isOdd) {
      message = `N = ${n} (odd): unique touching chain, r₁ = ${fmt(g.signedRadii[0])}.`;
      if (g.negativeCount > 0) {
        message += ` ${g.negativeCount} circle${g.negativeCount === 1 ? " has" : "s have"} a negative radius (dashed) and touch internally.`;
      }
    } else if (g.isClosed) {
      message = `N = ${n} (even): alternating side sum ≈ 0 — the chain closes! Slide r₁ = ${Math.round(state.x)} to see infinitely many solutions.`;
      if (g.negativeCount > 0) {
        message += ` (${g.negativeCount} dashed internal circle${g.negativeCount === 1 ? "" : "s"}.)`;
      }
    } else {
      message = `N = ${n} (even): alternating side sum = ${fmt(g.altSum)} (closing gap ${fmt(Math.abs(g.closingGap))}). Drag a vertex toward 0 to close the chain, or slide r₁ = ${Math.round(state.x)}.`;
    }
    say(message);

    if (window.Track) window.Track.state(state);
  }

  function setN(nextN) {
    const parsed = Number(nextN);
    if (!Number.isFinite(parsed)) {
      syncControls();
      return;
    }
    state = Core.withN(state, parsed, Math.random);
    render();
  }

  nDecBtn.addEventListener("click", () => setN(state.n - 1));
  nIncBtn.addEventListener("click", () => setN(state.n + 1));
  nInput.addEventListener("change", () => setN(nInput.value));

  xRange.addEventListener("input", () => {
    state = Core.withX(state, xRange.value);
    render();
  });

  resetBtn.addEventListener("click", () => {
    state = Core.reset(state, Math.random);
    render();
  });

  board.onTheme(render);
  render();
})();
