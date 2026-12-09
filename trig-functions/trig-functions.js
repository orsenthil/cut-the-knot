"use strict";

/*
 * The page for Trig Functions: drawing and input only. The circular definitions
 * live in trig-functions-core.js. The stage is a 400x300 viewBox, the applet's
 * own working size; the seven coloured segments are the ones its checkboxes
 * drew. The handle on the circle takes the place of the old animation-only
 * angle, so a point can also be dragged or moved with the arrow keys.
 */

(function () {
  const Core = TrigFunctionsCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const runBtn = document.getElementById("runBtn");
  const newBtn = document.getElementById("newBtn");
  const angleInput = document.getElementById("angleInput");
  const plusBox = document.getElementById("plusBox");
  const minusBox = document.getElementById("minusBox");
  const functionBoxes = {};
  for (const name of Core.FUNCTIONS) functionBoxes[name] = document.getElementById(`show-${name}`);

  const WIDTH = 400;
  const HEIGHT = 300;
  const center = { x: Math.trunc(WIDTH / 2), y: Math.trunc(HEIGHT / 2) };
  let state = Core.start({});
  let timer = null;

  /** The line under the board. "done" marks an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Layers in paint order: guides, the drawn functions, labels, the handle. */
  const guides = board.layer("guides");
  const segments = board.layer("segments");
  const marks = board.layer("marks");
  const textLayer = board.layer("text");
  const handles = board.layer("handles");

  board.line({ x: 0, y: center.y }, { x: WIDTH, y: center.y }, "axis", guides);
  board.line({ x: center.x, y: 0 }, { x: center.x, y: HEIGHT }, "axis", guides);
  const circle = board.circle(center, 60, "unit-circle", guides);
  const radius = board.segment(center, { x: center.x + 60, y: center.y }, "radius", guides);
  const guideT = board.segment(center, center, "guide", guides);
  const guideS = board.segment(center, center, "guide", guides);
  const guideV = board.segment(center, center, "guide", guides);
  const guideC = board.segment(center, center, "guide", guides);
  const versinMark = board.segment(center, center, "versin-mark", segments);
  const arcNode = board.el("path", null, "angle-arc", marks);

  const lineFor = {};
  const labelFor = {};
  for (const name of Core.FUNCTIONS) {
    lineFor[name] = board.segment(center, center, `fn ${name}-col`, segments);
    labelFor[name] = board.label(center, name, `fn-label ${name}-col`, 4, -5, textLayer);
  }
  const centerDot = board.point(center, "center-dot", 3, marks);
  const pLabel = board.label(center, "P", "fn-label", 8, -9, textLayer);

  const pHandle = board.handle("P", { x: center.x + 60, y: center.y }, {
    r: 10, step: 2, shift: 5, cls: "geom-handle", layer: handles,
    label: "Point P on the circle. Drag it, or focus it and use the arrow keys to set the angle.",
    describe: (p) => `at ${Core.angleOf(center, p)} degrees`,
    clamp: (p) => Core.onCircle(center, 60, p),
    onMove: (p) => {
      state = Core.setAngle(state, Core.angleOf(center, p));
      render();
    },
  });

  const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
  const showIf = (shape, on) => shape.show(Boolean(on));
  const place = (shape, a, b, on) => {
    const canDraw = Boolean(on) && finite(a) && finite(b);
    const fallback = finite(a) ? a : finite(b) ? b : center;
    const from = canDraw ? a : fallback;
    const to = canDraw ? b : fallback;
    shape.set(from, to);
    showIf(shape, canDraw);
  };

  /** The Java applet drew its angle arc from 0 to Angle (+), or from Angle
      back to 360 (-); the complementary arc is kept here on purpose. */
  function arcPath(g) {
    const from = state.plus ? 0 : state.angle;
    const to = state.plus ? state.angle : 360;
    if (to <= from) return "";
    const steps = Math.max(1, Math.ceil((to - from) / 4));
    const r = g.r / 5;
    let d = "";
    for (let i = 0; i <= steps; i++) {
      const t = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
      const p = { x: g.cx + r * Math.cos(t), y: g.cy - r * Math.sin(t) };
      d += `${i ? " L " : "M "}${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
    }
    return d;
  }

  function placeLabel(shape, a, b, on, dx, dy) {
    const canDraw = Boolean(on) && finite(a) && finite(b);
    const at = canDraw
      ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      : finite(a) ? a : finite(b) ? b : center;
    shape.set(at, undefined, dx, dy);
    showIf(shape, canDraw);
  }

  function render() {
    const g = Core.geometry(state, WIDTH, HEIGHT);
    const o = { x: g.cx, y: g.cy };
    const on = state.show;

    circle.set(o, g.r);
    radius.set(o, g.P);
    place(guideT, o, g.T, on.tan);
    place(guideS, g.P, g.S, on.sec || on.versin);
    place(guideV, g.P, g.V, on.csc);
    place(guideC, o, g.C, on.cot);

    place(lineFor.sin, g.P, g.X, on.sin);
    place(lineFor.cos, g.P, g.Y, on.cos);
    place(lineFor.tan, g.B, g.T, on.tan);
    place(lineFor.cot, g.A, g.C, on.cot);
    place(lineFor.sec, o, g.S, on.sec);
    place(lineFor.csc, o, g.V, on.csc);
    place(lineFor.versin, g.B, g.X, on.versin);
    place(versinMark, g.S1, g.S2, on.versin);
    placeLabel(labelFor.sin, g.P, g.X, on.sin, -14, 0);
    placeLabel(labelFor.cos, g.P, g.Y, on.cos, 0, -6);
    placeLabel(labelFor.tan, g.B, g.T, on.tan, 7, 0);
    placeLabel(labelFor.cot, g.A, g.C, on.cot, -18, 0);
    placeLabel(labelFor.sec, o, g.S, on.sec, 0, -6);
    placeLabel(labelFor.csc, o, g.V, on.csc, 7, 0);
    placeLabel(labelFor.versin, g.B, g.X, on.versin, -4, 14);

    arcNode.setAttribute("d", arcPath(g));
    arcNode.style.display = state.angle === 0 ? "none" : "";
    pHandle.set(g.P);
    pLabel.set(g.P);
    centerDot.set(o, 3);

    if (document.activeElement !== angleInput) angleInput.value = String(state.angle);
    plusBox.checked = state.plus;
    minusBox.checked = !state.plus;
    for (const name of Core.FUNCTIONS) functionBoxes[name].checked = on[name];
    runBtn.textContent = state.running ? "Stop" : "Start";
    runBtn.setAttribute("aria-label", state.running ? "Stop the turning radius" : "Start the turning radius");

    say(Core.label(state), Core.result(state));
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function setRunning(go) {
    if (go && !timer) timer = setInterval(() => {
      state = Core.advance(state, 1);
      render();
    }, Core.TICK_MS);
    if (!go && timer) {
      clearInterval(timer);
      timer = null;
    }
    state = Core.setRunning(state, go);
    render();
  }

  function reset() {
    setRunning(false);
    state = Core.start({ plus: state.plus, show: state.show });
    render();
  }

  runBtn.addEventListener("click", () => setRunning(!state.running));
  newBtn.addEventListener("click", reset);
  plusBox.addEventListener("change", () => { if (plusBox.checked) { state = Core.setDirection(state, true); render(); } });
  minusBox.addEventListener("change", () => { if (minusBox.checked) { state = Core.setDirection(state, false); render(); } });
  angleInput.addEventListener("change", () => {
    const n = Number(angleInput.value);
    if (Number.isFinite(n)) state = Core.setAngle(state, n);
    render();
  });
  for (const name of Core.FUNCTIONS) {
    functionBoxes[name].addEventListener("change", () => {
      state = Core.toggle(state, name);
      render();
    });
  }
  window.addEventListener("themechange", render);
  render();
})();
