"use strict";

/*
 * The page for Lemoine: drawing and input only. The geometry is in
 * lemoine-core.js.
 *
 * The stage holds a triangle ABC and a free point P as draggable SVG handles.
 * Clicking the board starts the applet's two walks at that spot: the red one
 * projects onto the side lines in the order BC, CA, AB and the blue one in
 * the order BC, AB, CA, one step at a time. The checkboxes are the applet's
 * four: which walk is drawn, the little circle at the constructed point with
 * spokes to the latest points, and the half-turn image of the triangle.
 */

(function () {
  const Core = LemoineCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const startBtn = document.getElementById("startBtn");
  const stepBtn = document.getElementById("stepBtn");
  const runBtn = document.getElementById("runBtn");
  const boxes = {
    red: document.getElementById("redBox"),
    blue: document.getElementById("blueBox"),
    pointCircle: document.getElementById("circleBox"),
    reflection: document.getElementById("reflectionBox"),
  };

  const WIDTH = 480, HEIGHT = 360, TICK = 100; // the applet repaints every 100 ms
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const onBoard = (p) => ({ x: clamp(p.x, 12, WIDTH - 12), y: clamp(p.y, 12, HEIGHT - 12) });
  const fmt = (p) => `(${Math.round(p.x)}, ${Math.round(p.y)})`;

  let state = Core.start({ width: WIDTH, height: HEIGHT });
  let timer = null;

  /* Layers in paint order: the walks go under the handles. */
  const guides = board.layer("guides");
  const walks = board.layer("walks");
  const extras = board.layer("extras");
  const labels = board.layer("labels");
  const tops = board.layer("handles");

  const sides = [0, 1, 2].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "side", guides));
  const redPath = board.el("path", null, "walk-red", walks);
  const bluePath = board.el("path", null, "walk-blue", walks);
  const spokes = [0, 1, 2, 3, 4, 5].map(() =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "spoke", extras));
  const blueCircle = board.circle({ x: 0, y: 0 }, 1, "walk-circle", extras);
  const mirror = board.polygon([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], "reflected", extras);
  const pointDot = board.point({ x: 0, y: 0 }, "center-dot", 4, extras);
  const pointName = board.label({ x: 0, y: 0 }, "H", "center-name", 10, -9, labels);
  const names = ["A", "B", "C", "P"].map((letter) =>
    board.label({ x: 0, y: 0 }, letter, "pt-name", 11, -10, labels));

  /**
   * Shows a line under the board. `kind` is "win", "lose", "done" or nothing;
   * those three classes are how the player's record learns a play has ended.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function stopAnimation() {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
    runBtn.setAttribute("aria-pressed", "false");
    runBtn.textContent = "Animate";
  }

  /* DrawIterationsNeg / DrawIterationsPos, as the applet draws them: from each
   * new point to the previous one, then the two segments to the corners of the
   * side it landed on. The corner pair depends on the walk and on (i-1) % 3. */
  function walkPath(points, positive) {
    let d = "";
    for (let i = 1; i < points.length; i++) {
      const p = points[i], q = points[i - 1];
      d += `M ${q.x.toFixed(2)} ${q.y.toFixed(2)} L ${p.x.toFixed(2)} ${p.y.toFixed(2)} `;
      const k = (i - 1) % 3;
      let pair;
      if (k === 0) pair = [1, 2];                          // B, C
      else if (positive) pair = k === 1 ? [0, 1] : [2, 0]; // A, B then C, A
      else pair = k === 1 ? [2, 0] : [0, 1];               // C, A then A, B
      for (const v of pair) {
        const c = state.ABC[v];
        d += `M ${p.x.toFixed(2)} ${p.y.toFixed(2)} L ${c.x.toFixed(2)} ${c.y.toFixed(2)} `;
      }
    }
    return d;
  }

  function render() {
    const [A, B, C] = state.ABC;
    state.ABC.forEach((p, i) => sides[i].set(p, state.ABC[(i + 1) % 3]));

    const H = Core.center(state.ABC);
    const hasH = Number.isFinite(H.x) && Number.isFinite(H.y);
    const w = state.walks;

    redPath.setAttribute("d", w && state.show.red ? walkPath(w.neg, false) : "");
    bluePath.setAttribute("d", w && state.show.blue ? walkPath(w.pos, true) : "");

    /* ShowLemoine: the little circle at the point and spokes to the last
     * three points of each walk; DrawCircle: the circle through the last
     * three blue points. */
    pointDot.show(state.show.pointCircle && hasH);
    pointName.show(state.show.pointCircle && hasH);
    if (hasH) {
      pointDot.set(H);
      pointName.set(H);
    }
    const recent = [];
    if (w) {
      for (let i = Math.max(0, w.neg.length - 3); i < w.neg.length; i++) recent.push(w.neg[i]);
      for (let i = Math.max(0, w.pos.length - 3); i < w.pos.length; i++) recent.push(w.pos[i]);
    }
    spokes.forEach((spoke, i) => {
      const on = state.show.pointCircle && hasH && i < recent.length;
      spoke.show(on);
      if (on) spoke.set(H, recent[i]);
    });
    const circle = state.show.pointCircle ? Core.walkCircle(state) : null;
    blueCircle.show(!!circle);
    if (circle) blueCircle.set(circle.center, circle.radius);

    /* DrawReflection: the triangle turned half-way round the point. */
    mirror.show(state.show.reflection && hasH);
    if (state.show.reflection && hasH) mirror.set(Core.reflectedTriangle(state.ABC, H));

    const pts = [A, B, C, state.point];
    pts.forEach((p, i) => {
      names[i].set(p);
      handles[i].set(p);
    });

    const settled = Core.settled(state);
    const steps = (n) => `${n} ${n === 1 ? "step" : "steps"}`;
    const bits = [hasH ? `The point is at ${fmt(H)}.`
      : "The point is undefined: spread the corners into a proper triangle."];
    if (w) bits.push(`Red walk ${steps(w.neg.length - 1)}, blue walk ${steps(w.pos.length - 1)}.`);
    if (settled) say(`The walks have settled into their three-point cycles. ${bits.join(" ")}`, "done");
    else say(bits.join(" "));

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function startWalks(p) {
    state = Core.move(state, { type: "start", point: p || state.point });
    render();
  }

  function advance() {
    state = Core.move(state, { type: "step" });
    render();
    if (Core.settled(state)) stopAnimation();
  }

  const handleNames = ["A", "B", "C", "P"];
  const handles = handleNames.map((name, i) => board.handle(name, i < 3 ? state.ABC[i] : state.point, {
    r: i < 3 ? 12 : 10,
    step: 4,
    shift: 12,
    cls: i < 3 ? "geom-handle" : "geom-handle start-handle",
    layer: tops,
    label: i < 3
      ? `Triangle corner ${name}: drag it, or focus it and use the arrow keys`
      : "Start point P for the two walks: drag it, or focus it and use the arrow keys; press Enter to start the walks",
    describe: (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`,
    clamp: onBoard,
    onMove: (p) => {
      if (i < 3) {
        stopAnimation();
        state = Core.move(state, { type: "vertex", index: i, point: p });
      } else {
        state = Core.move(state, { type: "point", point: p });
      }
      render();
    },
  }));

  /* Enter or Space on P starts the walks, so the board click has a key. */
  handles[3].node.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      startWalks();
    }
  });

  /* A click on the empty board starts the walks there, as the applet does. */
  board.root.addEventListener("pointerdown", (e) => {
    if (e.target.closest && e.target.closest(".geom-handle")) return;
    startWalks(onBoard(board.toLocal(e.clientX, e.clientY)));
  });

  newBtn.addEventListener("click", () => {
    stopAnimation();
    state = Core.move(state, { type: "reset", options: { width: WIDTH, height: HEIGHT } });
    render();
  });
  startBtn.addEventListener("click", () => {
    stopAnimation();
    startWalks();
  });
  stepBtn.addEventListener("click", () => {
    stopAnimation();
    advance();
  });
  runBtn.addEventListener("click", () => {
    if (timer !== null) {
      stopAnimation();
      return;
    }
    if (!state.walks) startWalks();
    runBtn.setAttribute("aria-pressed", "true");
    runBtn.textContent = "Stop";
    timer = setInterval(advance, TICK);
  });
  Object.keys(boxes).forEach((name) => {
    boxes[name].addEventListener("change", () => {
      state = Core.move(state, { type: "toggle", name, on: boxes[name].checked });
      render();
    });
  });
  board.onTheme(() => render());

  render();
})();
