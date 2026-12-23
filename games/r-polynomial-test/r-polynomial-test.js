"use strict";

/*
 * The page for RPolynomial Test: drawing and input only. The Taylor
 * coefficients, the scales and the click rules live in
 * r-polynomial-test-core.js.
 *
 * The picture is an SVG with a 600 x 380 drawing size. It shows the true
 * cosine (a dashed line) and the first N Taylor polynomials of cos, each in
 * the same accent colour with a stronger opacity as the degree grows. Every
 * number is a real <button>: N under the picture, the four window bounds, and
 * a click on the right half raises a number while the left half lowers it.
 * Dragging repeats the step and the arrow keys do the same from the keyboard.
 */

(function () {
  const Core = RPolynomialTestCore;
  const WIDTH = 600;
  const HEIGHT = 380;

  const boardEl = document.getElementById("board");
  const statusEl = document.getElementById("status");
  const nBtn = document.getElementById("nBtn");
  const nHint = document.getElementById("nHint");
  const boundBtns = {
    minX: document.getElementById("minX"),
    maxX: document.getElementById("maxX"),
    minY: document.getElementById("minY"),
    maxY: document.getElementById("maxY"),
  };
  const resetBtn = document.getElementById("resetView");

  let state = Core.start({ width: WIDTH, height: HEIGHT });

  /** The line under the game. An illustration has no win or loss to report. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const board = Geom.board(boardEl);
  const frameLayer = board.layer("frame");
  const axes = board.layer("axes");
  const curves = board.layer("curves");
  board.el("rect", { x: 0.5, y: 0.5, width: WIDTH - 1, height: HEIGHT - 1 }, "frame", frameLayer);
  const axisX = board.line({ x: 0, y: 0 }, { x: WIDTH, y: 0 }, "axis", axes);
  const axisY = board.line({ x: 0, y: 0 }, { x: 0, y: HEIGHT }, "axis", axes);
  /** One path per polynomial, T0 first; unused ones are hidden by an empty d.
   *  They are drawn before the cosine, so the true wave stays on top, as in
   *  the applet's update(). */
  const polyPaths = [];
  for (let i = 0; i < Core.N_MAX; i++) {
    const node = board.el("path", null, "poly-line", curves);
    node.style.opacity = String(0.35 + (0.65 * i) / (Core.N_MAX - 1));
    polyPaths.push(node);
  }
  const cosPath = board.el("path", null, "cos-line", curves);

  const fmt = (v) => (v < 0 ? "\u2212" + Math.abs(v) : String(v));
  const pathOf = (segments) => segments.map(([x1, y1, x2, y2]) => `M ${x1} ${y1} L ${x2} ${y2}`).join(" ");

  /** A button's own box, for the core's hit test. */
  function localBox(btn) {
    const r = btn.getBoundingClientRect();
    return { x: 0, y: 0, width: r.width, height: r.height, left: r.left, top: r.top };
  }

  function targetValue(target) {
    if (target.kind === "n") return state.n;
    return state[target.which];
  }

  /** What to say after a number moved. */
  function describe(target) {
    if (target.kind === "n") {
      const n = state.n;
      return `N is ${n}: ${n} Taylor polynomial${n === 1 ? "" : "s"}, T0 to T${n - 1}, up to degree ${Core.degree(state)}.`;
    }
    if (state.minX === state.maxX || state.minY === state.maxY) {
      return "The window has no width or height: the picture collapses. Keep each lower end different from its upper end.";
    }
    return `The window runs x from ${state.minX} to ${state.maxX}, y from ${state.minY} to ${state.maxY}.`;
  }

  function act(target, up) {
    const before = targetValue(target);
    state = Core.change(state, { ...target, up });
    if (targetValue(target) !== before) render(describe(target));
  }

  /** Click, drag and arrow keys for one number button. */
  function wire(btn, target) {
    let dragging = false;

    const pressAt = (clientX, clientY) => {
      const box = localBox(btn);
      const r = Core.press(state, target, box, clientX - box.left, clientY - box.top);
      if (!r.hit) return;
      const before = targetValue(target);
      state = r.state;
      if (targetValue(target) !== before) render(describe(target));
    };

    btn.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      dragging = true;
      try { btn.setPointerCapture(e.pointerId); } catch (_) { /* older browsers */ }
      pressAt(e.clientX, e.clientY);
    });
    btn.addEventListener("pointermove", (e) => {
      if (!dragging || e.buttons === 0) return;
      pressAt(e.clientX, e.clientY);
    });
    const stop = () => { dragging = false; };
    btn.addEventListener("pointerup", stop);
    btn.addEventListener("pointercancel", stop);

    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); act(target, true); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); act(target, false); }
    });
    // Enter and Space on a button fire a click with detail 0: raise, like a
    // click on the right half. Pointer clicks are handled above.
    btn.addEventListener("click", (e) => {
      if (e.detail === 0) act(target, true);
    });
  }

  const boundName = {
    minX: "left end of the x window",
    maxX: "right end of the x window",
    minY: "bottom of the y window",
    maxY: "top of the y window",
  };

  function render(message) {
    const s = Core.scales(state, WIDTH, HEIGHT);
    const x0 = Core.apply(s.x, 0);
    const y0 = Core.apply(s.y, 0);
    axisX.set({ x: 0, y: y0 }, { x: WIDTH, y: y0 });
    axisY.set({ x: x0, y: 0 }, { x: x0, y: HEIGHT });

    cosPath.setAttribute("d", pathOf(Core.sampleCos(state, WIDTH, HEIGHT)));
    const polys = Core.sample(state, WIDTH, HEIGHT);
    for (let i = 0; i < polyPaths.length; i++) {
      polyPaths[i].setAttribute("d", i < polys.length ? pathOf(polys[i]) : "");
    }

    nBtn.textContent = String(state.n);
    nBtn.setAttribute(
      "aria-label",
      `N, the number of Taylor polynomials drawn: ${state.n}, from ${Core.N_MIN} to ${Core.N_MAX}. Click the right half to raise it, the left half to lower it; the arrow keys work too.`,
    );
    nHint.textContent = `T0 to T${state.n - 1}, up to degree ${Core.degree(state)}`;

    for (const [which, btn] of Object.entries(boundBtns)) {
      btn.textContent = fmt(state[which]);
      btn.setAttribute(
        "aria-label",
        `${boundName[which]}: ${state[which]}. Click the right half to raise it, the left half to lower it; the arrow keys work too.`,
      );
    }

    if (message) say(message);
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  wire(nBtn, { kind: "n" });
  for (const [which, btn] of Object.entries(boundBtns)) wire(btn, { kind: "bound", which });

  resetBtn.addEventListener("click", () => {
    state = Core.resetView(state, WIDTH, HEIGHT);
    render("The window is back to its opening size.");
  });

  board.onTheme(() => render());
  render("Change N to draw more polynomials, or click a number's right half to raise it and its left half to lower it. The dashed line is cos x.");
})();
