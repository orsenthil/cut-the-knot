"use strict";

/*
 * The page for Chebyshev Polynomials: drawing and input only; the
 * mathematics is in chebyshev-core.js. One SVG diagram holds the curves
 * T_n for every degree from Min to Max on -1 <= x <= 1. A probe dot slides
 * along the x-axis (drag it, or focus it and use the arrow keys); a dashed
 * line and a dot on each curve show the values at that x. The Min and Max
 * boxes set the degree range, 1 to 100, and can be hidden, which draws
 * degrees 1 to 25 instead.
 */

(function () {
  const Core = ChebyshevCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const readoutEl = document.getElementById("readout");
  const minIn = document.getElementById("minIn");
  const maxIn = document.getElementById("maxIn");
  const hideBox = document.getElementById("hideBox");
  const rangeBox = document.getElementById("rangeBox");
  const newBtn = document.getElementById("newBtn");
  const checkBtn = document.getElementById("checkBtn");

  /* Plot rectangle inside the 640 x 400 viewBox, in board units. */
  const PL = 52, PR = 624, PT = 28, PB = 348;
  const bx = (x) => PL + ((x + 1) / 2) * (PR - PL);
  const by = (y) => PT + ((1 - y) / 2) * (PB - PT);
  const dataX = (p) => -1 + (2 * (p.x - PL)) / (PR - PL);
  const fmt = (v) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(2);

  let state = Core.start({});
  let checked = false;
  let transient = null; // a one-off status note, spent by the next render

  const shapes = board.layer("shapes");
  const curvesLayer = board.layer("curves");
  const marks = board.layer("marks");
  const handlesLayer = board.layer("handles");

  /* Frame and axes, drawn once. */
  board.el("rect", { x: PL, y: PT, width: PR - PL, height: PB - PT }, "plot-frame", shapes);
  board.segment({ x: PL, y: by(0) }, { x: PR, y: by(0) }, "axis", shapes);
  board.segment({ x: bx(0), y: PT }, { x: bx(0), y: PB }, "axis", shapes);
  board.label({ x: PL, y: PB }, "−1", "glabel", -4, 20, shapes);
  board.label({ x: bx(0), y: PB }, "0", "glabel", -4, 20, shapes);
  board.label({ x: PR, y: PB }, "1", "glabel", -4, 20, shapes);
  board.label({ x: PL, y: PT }, "1", "glabel", -18, 5, shapes);
  board.label({ x: PL, y: PB }, "−1", "glabel", -18, 5, shapes);
  board.label({ x: PL, y: by(0) }, "0", "glabel", -18, 5, shapes);

  /* One polyline and one probe dot per degree that could be drawn.
     Points are spaced evenly in the angle theta (x = cos theta), so the
     fast wiggles near the edges are drawn as faithfully as the middle,
     and a polyline is only built the first time its degree is shown. */
  function buildPoints(n) {
    const count = Math.min(1601, Math.max(241, 12 * n + 1));
    const parts = [];
    for (let i = 0; i < count; i++) {
      const x = Math.cos((Math.PI * i) / (count - 1));
      parts.push(`${bx(x).toFixed(1)},${by(Core.value(n, x)).toFixed(1)}`);
    }
    return parts.join(" ");
  }
  const curveLines = [];
  const probeDots = [];
  for (let n = Core.MIN_DEGREE; n <= Core.MAX_DEGREE; n++) {
    const line = board.el("polyline", { points: "" }, `curve curve-${n % 3}`, curvesLayer);
    curveLines.push({ n, node: line, built: false });
    probeDots.push({ n, dot: board.point({ x: bx(0), y: by(0) }, "probe-dot", 3.2, marks) });
  }
  const probeLine = board.segment({ x: bx(state.probeX), y: PT }, { x: bx(state.probeX), y: PB }, "probe-line", marks);

  /**
   * Shows the status line. `kind` is "done" when the claims have been
   * checked, or nothing while the player is exploring; the shared record
   * reads the class. There is nothing to win or lose.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const degs = Core.degrees(state);
    const shown = new Set(degs);

    for (const c of curveLines) {
      const on = shown.has(c.n);
      c.node.style.display = on ? "" : "none";
      if (on && !c.built) {
        c.node.setAttribute("points", buildPoints(c.n));
        c.built = true;
      }
    }
    for (const { n, dot } of probeDots) {
      const on = shown.has(n);
      dot.show(on);
      if (on) dot.set({ x: bx(state.probeX), y: by(Core.value(n, state.probeX)) });
    }
    probeLine.set({ x: bx(state.probeX), y: PT }, { x: bx(state.probeX), y: PB });
    if (probeHandle) probeHandle.set({ x: bx(state.probeX), y: by(0) });

    if (document.activeElement !== minIn) minIn.value = String(state.nMin);
    if (document.activeElement !== maxIn) maxIn.value = String(state.nMax);
    hideBox.checked = !state.displayNums;
    rangeBox.disabled = !state.displayNums;

    const pv = Core.probeValues(state);
    if (pv.length === 0) {
      readoutEl.textContent = "No curves drawn.";
    } else if (pv.length <= 8) {
      readoutEl.textContent = `x = ${fmt(state.probeX)}: ` +
        pv.map((p) => `T${p.n} = ${fmt(p.y)}`).join(", ") + ".";
    } else {
      readoutEl.textContent = `x = ${fmt(state.probeX)}: ${pv.length} curves drawn (degrees ${pv[0].n} to ${pv[pv.length - 1].n}), ` +
        "each value between −1 and 1.";
    }

    if (transient) {
      say(transient, checked && degs.length ? "done" : null);
      transient = null;
    } else if (checked && degs.length) {
      say("Checked: every drawn curve stays between −1 and 1, equals 1 at x = 1, and follows the two-steps-back rule. " +
        "The pale gaps are where the curves fan out from shared points.", "done");
    } else if (degs.length === 0) {
      say("Min is larger than Max, so no curves are drawn. Lower Min or raise Max.");
    } else if (!state.displayNums) {
      say("The Min and Max boxes are hidden, so degrees 1 to 25 are drawn. Drag the probe dot along the axis.");
    } else {
      say(`Showing degrees ${degs[0]} to ${degs[degs.length - 1]}. Drag the probe dot along the axis, or press Check the claims.`);
    }
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    checked = false;
    transient = note || null;
    render();
    return true;
  }

  let probeHandle = null;
  probeHandle = board.handle("probe", { x: bx(state.probeX), y: by(0) }, {
    r: 11, step: 3, shift: 15, layer: handlesLayer,
    label: "Probe point on the x-axis. Drag it sideways, or focus it and use the arrow keys to move it.",
    describe: (p) => `at x = ${fmt(dataX(p))}`,
    clamp: (p) => ({ x: Geom.clamp(p.x, PL, PR), y: by(0) }),
    onMove: (p) => apply({ type: "probe", x: dataX(p) }),
  });

  function degreeInput(which, input) {
    const raw = input.value.trim() === "" ? NaN : Number(input.value);
    if (!Number.isFinite(raw) || !apply({ type: which, value: raw })) {
      input.value = String(which === "min" ? state.nMin : state.nMax);
      say("Type a whole number from 1 to 100.");
      return;
    }
    const clamped = which === "min" ? state.nMin : state.nMax;
    if (Number.isFinite(raw) && Math.round(raw) !== clamped) {
      transient = `${which === "min" ? "Min" : "Max"} is ${clamped}: degrees run from 1 to 100.`;
      render();
    }
  }
  minIn.addEventListener("change", () => degreeInput("min", minIn));
  maxIn.addEventListener("change", () => degreeInput("max", maxIn));

  hideBox.addEventListener("change", () => {
    apply({ type: "displayNums", value: !hideBox.checked });
  });

  newBtn.addEventListener("click", () => {
    state = Core.start({});
    checked = false;
    transient = "Back to degrees 1 to 3, with the probe at x = 0.50.";
    render();
  });

  checkBtn.addEventListener("click", () => {
    const degs = Core.degrees(state);
    if (degs.length === 0) {
      say("There is nothing to check: Min is larger than Max, so no curves are drawn.");
      return;
    }
    const cl = Core.claims(state);
    checked = Object.values(cl).every(Boolean);
    render();
    if (!checked) say("Something did not check out; slide the probe and try again.");
  });

  board.onTheme(render);
  render();
})();
