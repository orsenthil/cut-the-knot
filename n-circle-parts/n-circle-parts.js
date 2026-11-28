"use strict";

/*
 * The page for NCircle Parts: drawing and input only. The geometry lives in
 * n-circle-parts-core.js, which follows init() and Draw() in
 * NCirclePartsCanvas: a circle of radius R whose diameter is cut into N equal
 * slices, with one S-shaped curve per division point. Each S curve is a lower
 * semicircle followed by an upper one; the finished picture is N lens-shaped
 * regions of equal area. N comes from the applet's integer spinner (2..100).
 * The probe dot is a reading aid that highlights one region; it is not part of
 * the original applet, which had no mouse interaction at all.
 */

(function () {
  const Core = NCirclePartsCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const minusBtn = document.getElementById("minusBtn");
  const plusBtn = document.getElementById("plusBtn");
  const resetBtn = document.getElementById("resetBtn");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const centresBox = document.getElementById("centresBox");

  let state = Core.start();
  let g = Core.geometry(state);

  /** The line under the board. "done" tells the record a demo was explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // Paint order: the N region fills, the rim and diameter, the curve outlines,
  // the centres, the highlighted region, then the probe handle. The path
  // elements are made once (to the spinner's maximum) and only their `d` is
  // changed, so no focus is lost when N changes.
  const bandLayer = board.layer("bands");
  const markLayer = board.layer("marks");
  const curveLayer = board.layer("curves");
  const centreLayer = board.layer("centres");
  const highlightLayer = board.layer("highlight");
  const handleLayer = board.layer("handles");

  const bandPaths = Array.from({ length: Core.MAX_N }, () => board.el("path", null, "region", bandLayer));
  const curvePaths = Array.from({ length: Core.MAX_N + 1 }, () => board.el("path", null, "curve", curveLayer));
  const centreDots = Array.from({ length: 2 * Core.MAX_N }, () => board.point(g.A, "centre-dot", 2.6, centreLayer));
  const rim = board.circle({ x: Core.A.x + Core.R, y: Core.A.y }, Core.R, "rim", markLayer);
  const diameter = board.segment(Core.A, Core.B, "diameter", markLayer);
  const chosen = board.el("path", null, "selected", highlightLayer);

  /** One SVG arc command from a semicircle part, in the given direction. */
  function arcCommand(part, forward) {
    const { c, r, half } = part;
    // A lower half runs left->right with sweep 0; an upper half with sweep 1.
    const sweep = (half === 0) === forward ? 0 : 1;
    const endX = forward ? c.x + r : c.x - r;
    return `A ${r} ${r} 0 0 ${sweep} ${endX} ${c.y}`;
  }

  /** SVG arc commands for one S curve, walked from the left end to the right. */
  function curveCommands(geom, j, forward) {
    const p = geom.curves[j].parts;
    let out = "";
    const order = forward ? p : p.slice().reverse();
    order.forEach((part) => { out += " " + arcCommand(part, forward); });
    return out;
  }

  /** The closed lens between S_j (below) and S_{j+1} (above). */
  function bandPath(geom, j) {
    return `M ${geom.A.x} ${geom.A.y}` + curveCommands(geom, j, true)
      + " " + curveCommands(geom, j + 1, false) + " Z";
  }

  /** The open S curve, for the dark outline. */
  function curvePath(geom, j) {
    return `M ${geom.A.x} ${geom.A.y}` + curveCommands(geom, j, true);
  }

  const clampProbe = (q) => ({
    x: Math.max(g.A.x, Math.min(g.B.x, Number(q.x) || g.A.x)),
    y: g.A.y,
  });
  const describeProbe = (p) => {
    const b = Core.bandAt(g, p);
    return `over part ${g.n - b} of ${g.n}, at ${Math.round(p.x)} on the diameter`;
  };
  const probe = board.handle("Probe", Core.probePoint(g, 0), {
    r: 6, step: 9, shift: 27, layer: handleLayer, cls: "probe-handle",
    label: "Probe. Drag along the diameter, or focus it and use the arrow keys, to highlight a part.",
    describe: describeProbe, clamp: clampProbe,
    onMove: (p) => apply({ type: "probe", x: p.x, y: p.y }),
  });

  function statusText() {
    const area = ((Math.PI * g.R * g.R) / g.n).toFixed(1);
    const len = (Math.PI * g.R).toFixed(1);
    return `N = ${g.n}: ${g.n} equal parts. Each curve is ${len} units long, the same as the big semicircle; every part has area ${area} square units. Part ${g.n - state.probeBand} of ${g.n} is highlighted.`;
  }

  function render() {
    g = Core.geometry(state);
    nInput.value = String(g.n);
    centresBox.checked = state.showCentres;

    bandPaths.forEach((path, j) => {
      if (j >= g.n) { path.style.display = "none"; return; }
      path.setAttribute("d", bandPath(g, j));
      // The original used greys from 31 to 223; here accent tints read in both themes.
      path.style.fillOpacity = String(0.52 - (0.4 * j) / Math.max(1, g.n - 1));
      path.style.display = "";
    });
    curvePaths.forEach((path, j) => {
      if (j > g.n) { path.style.display = "none"; return; }
      path.setAttribute("d", curvePath(g, j));
      path.style.display = "";
    });

    rim.set({ x: g.A.x + g.R, y: g.A.y }, g.R);
    diameter.set(g.A, g.B);

    let dot = 0;
    for (let j = 1; j < g.n; j++) {
      for (const part of g.curves[j].parts) {
        centreDots[dot].set(part.c);
        centreDots[dot].show(state.showCentres);
        dot++;
      }
    }
    for (; dot < centreDots.length; dot++) centreDots[dot].show(false);

    chosen.setAttribute("d", bandPath(g, state.probeBand));
    const pp = Core.probePoint(g, state.probeBand);
    probe.set(pp);
    probe.node.setAttribute("aria-label", describeProbe(pp));

    // The position, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        n: g.n, probeBand: state.probeBand, showCentres: state.showCentres,
        probe: pp, A: g.A, B: g.B, radius: g.R,
      });
    }
    say(statusText(), Core.result(state));
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render();
    if (note) say(note, Core.result(state));
    return true;
  }

  nInput.addEventListener("change", () => apply({ type: "n", value: nInput.value }));
  minusBtn.addEventListener("click", () => apply({ type: "n", value: state.n - 1 }));
  plusBtn.addEventListener("click", () => apply({ type: "n", value: state.n + 1 }));
  resetBtn.addEventListener("click", () => {
    apply({ type: "reset" });
    say("Back to four parts. " + statusText(), Core.result(state));
  });
  prevBtn.addEventListener("click", () => apply({ type: "probe", band: state.probeBand + 1 }));
  nextBtn.addEventListener("click", () => apply({ type: "probe", band: state.probeBand - 1 }));
  centresBox.addEventListener("change", () => apply({ type: "centres", value: centresBox.checked }));

  // The colours are CSS classes, but redraw on a theme flip as the helper asks.
  board.onTheme(() => render());
  render();
})();
