"use strict";

/*
 * The page for Polynomial Test: drawing and input only. The curve, the scales
 * and the click rules live in polynomial-test-core.js.
 *
 * The picture is an SVG with the same 600 x 380 drawing size as the applet's
 * page. Every number in it is a real <button>: the coefficients in the formula
 * under the graph, the degree, and the four window bounds. A click on the right
 * half raises the number by one, a click on the left half lowers it, dragging
 * repeats the step, and the arrow keys do the same from the keyboard.
 */

(function () {
  const Core = PolynomialTestCore;
  const WIDTH = 600;
  const HEIGHT = 380;

  const boardEl = document.getElementById("board");
  const formulaEl = document.getElementById("formula");
  const statusEl = document.getElementById("status");
  const degreeBtn = document.getElementById("degree");
  const boundBtns = {
    minX: document.getElementById("minX"),
    maxX: document.getElementById("maxX"),
    minY: document.getElementById("minY"),
    maxY: document.getElementById("maxY"),
  };
  const resetBtn = document.getElementById("resetView");
  const newBtn = document.getElementById("newBtn");

  let state = Core.start({ width: WIDTH, height: HEIGHT });
  /** Coefficient buttons and the operator before each, by power. */
  let formulaParts = [];

  /** The line under the game. An illustration has no win or loss to report. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const board = Geom.board(boardEl);
  const axes = board.layer("axes");
  const curve = board.layer("curve");
  const axisX = board.line({ x: 0, y: 0 }, { x: WIDTH, y: 0 }, "axis", axes);
  const axisY = board.line({ x: 0, y: 0 }, { x: 0, y: HEIGHT }, "axis", axes);
  const curveNode = board.el("path", null, "curve-line", curve);

  const fmt = (v) => (v < 0 ? "\u2212" + Math.abs(v) : String(v));
  const powerName = (i) => (i === 0 ? "the constant term" : i === 1 ? "x" : `x to the power ${i}`);

  /** A button's own box, in its own coordinates, for the core's hit test. */
  function localBox(btn) {
    const r = btn.getBoundingClientRect();
    return { x: 0, y: 0, width: r.width, height: r.height, left: r.left, top: r.top };
  }

  function targetValue(target) {
    if (target.kind === "coef") return state.coef[target.index];
    if (target.kind === "degree") return Core.degree(state);
    return state[target.which];
  }

  /** What to say after a number moved. */
  function describe(target) {
    if (target.kind === "coef") return `The coefficient of ${powerName(target.index)} is now ${fmt(state.coef[target.index])}.`;
    if (target.kind === "degree") return `Degree ${Core.degree(state)}: a fresh random polynomial.`;
    if (state.minX === state.maxX || state.minY === state.maxY) {
      return "The window has no width or height: keep each lower end different from its upper end.";
    }
    return `The window runs x from ${state.minX} to ${state.maxX}, y from ${state.minY} to ${state.maxY}.`;
  }

  function act(target, up) {
    const before = targetValue(target);
    state = Core.change(state, { ...target, up }, { random: Math.random });
    const changed = targetValue(target) !== before;
    if (target.kind === "degree") {
      // A degree press always redraws the coefficients, even at a limit.
      buildFormula();
      render(describe(target));
    } else if (changed) {
      render(describe(target));
    }
  }

  /** Click, drag and arrow keys for one number button. */
  function wire(btn, target) {
    let dragging = false;

    const pressAt = (clientX, clientY) => {
      const box = localBox(btn);
      const r = Core.press(state, target, box, clientX - box.left, clientY - box.top, { random: Math.random });
      if (!r.hit) return;
      const before = targetValue(target);
      state = r.state;
      const changed = targetValue(target) !== before;
      if (target.kind === "degree") {
        buildFormula();
        render(describe(target));
      } else if (changed) {
        render(describe(target));
      }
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

  /** The formula line: P(x) = [2]x³ + [−1]x² + ... with one button per coefficient. */
  function buildFormula() {
    formulaEl.textContent = "P(x) = ";
    formulaParts = [];
    const n = state.coef.length;
    for (let i = n - 1; i >= 0; i--) {
      const op = document.createElement("span");
      op.className = "op";
      formulaEl.append(op);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "num coef";
      btn.dataset.power = String(i);
      wire(btn, { kind: "coef", index: i });
      formulaEl.append(btn);
      formulaParts[i] = { op, btn };

      if (i > 0) {
        const x = document.createElement("span");
        x.className = "x";
        x.textContent = "x";
        formulaEl.append(x);
        if (i > 1) {
          const sup = document.createElement("sup");
          sup.textContent = String(i);
          formulaEl.append(sup);
        }
      }
    }
  }

  function render(message) {
    const x0 = Core.apply(Core.getScale(state.minX, state.maxX, 0, WIDTH), 0);
    const y0 = Core.apply(Core.getScale(state.maxY, state.minY, 0, HEIGHT), 0);
    axisX.set({ x: 0, y: y0 }, { x: WIDTH, y: y0 });
    axisY.set({ x: x0, y: 0 }, { x: x0, y: HEIGHT });

    const segments = Core.sample(state, WIDTH, HEIGHT);
    curveNode.setAttribute(
      "d",
      segments.map(([x1, y1, x2, y2]) => `M ${x1} ${y1} L ${x2} ${y2}`).join(" "),
    );
    curveNode.style.display = segments.length ? "" : "none";

    const n = state.coef.length;
    for (let i = 0; i < n; i++) {
      const part = formulaParts[i];
      if (!part) continue;
      part.op.textContent = i !== n - 1 && state.coef[i] >= 0 ? " + " : " ";
      part.btn.textContent = fmt(state.coef[i]);
      part.btn.setAttribute(
        "aria-label",
        `Coefficient of ${powerName(i)}: ${state.coef[i]}. Click the right half to raise it by one, the left half to lower it; the arrow keys work too.`,
      );
    }
    degreeBtn.textContent = String(Core.degree(state));
    degreeBtn.setAttribute(
      "aria-label",
      `Degree of the polynomial: ${Core.degree(state)}, from ${Core.MIN_DEGREE} to ${Core.MAX_DEGREE}. Click the right half to raise it, the left half to lower it; every press gives fresh random coefficients.`,
    );
    const boundName = {
      minX: "left end of the x window",
      maxX: "right end of the x window",
      minY: "bottom of the y window",
      maxY: "top of the y window",
    };
    for (const [which, btn] of Object.entries(boundBtns)) {
      btn.textContent = fmt(state[which]);
      btn.setAttribute(
        "aria-label",
        `${boundName[which]}: ${state[which]}. Click the right half to raise it by one, the left half to lower it; the arrow keys work too.`,
      );
    }

    if (message) say(message);
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  buildFormula();
  wire(degreeBtn, { kind: "degree" });
  for (const [which, btn] of Object.entries(boundBtns)) wire(btn, { kind: "bound", which });

  resetBtn.addEventListener("click", () => {
    state = Core.resetView(state, WIDTH, HEIGHT);
    render("The window is back to its opening size.");
  });
  newBtn.addEventListener("click", () => {
    state = Core.start({
      degree: Core.degree(state),
      minX: state.minX, maxX: state.maxX, minY: state.minY, maxY: state.maxY,
      width: WIDTH, height: HEIGHT,
    });
    buildFormula();
    render("A new random polynomial of the same degree.");
  });

  board.onTheme(() => render());
  render("Drag a number, or click its right half to raise it and its left half to lower it. The curve is P(x).");
})();
