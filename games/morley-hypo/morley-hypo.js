"use strict";

/*
 * The page for Morley Hypo: drawing and input only. All the geometry is in
 * morley-hypo-core.js. The SVG holds up to 32 curves (one for every way of
 * keeping some of the chosen turns, coloured by how many are kept) and, at the
 * lower left, the small control circle with one draggable dot per turn. The two
 * radio groups are the applet's Turns and Cusps check-box groups.
 */

(function () {
  const Core = MorleyHypoCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const turnRadios = Array.from(document.querySelectorAll('input[name="turns"]'));
  const cuspRadios = Array.from(document.querySelectorAll('input[name="cusps"]'));

  let state = Core.start({});

  /** `#status` is read by the player's record; "done" means the picture was explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Back to front: the curves, then the control circle, its spokes and dots. */
  const curveLayer = board.layer("curves");
  const guideLayer = board.layer("guides");
  const handleLayer = board.layer("handles");

  const maxCurves = 2 ** Core.TURN_CHOICES.length;
  const curves = Array.from({ length: maxCurves }, () => board.el("path", { d: "" }, "curve", curveLayer));
  const control = board.circle(Core.CONTROL, Core.CONTROL.r, "control-circle", guideLayer);
  const spokes = Core.TURN_CHOICES.map(() => board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "spoke", guideLayer));
  board.label({ x: 12, y: 150 }, "Turns", "caption", 0, 0, guideLayer);

  const handles = Core.TURN_CHOICES.map((_, i) => board.handle(`T${i + 1}`, Core.handlePoint(Core.unit(Core.defaultAngle(i))), {
    r: 12, step: 3, shift: 12, cls: "geom-handle turn-handle", layer: handleLayer,
    label: `Turn ${i + 1} on the small circle. Drag it, or focus it and use the arrow keys`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    clamp: (p) => Core.clampHandle(p),
    onMove: (p, name) => apply({ type: "turn", index: Number(name.slice(1)) - 1, angle: Core.angleFrom(p) }),
  }));

  const pathData = (points) => points
    .map((p, i) => `${i ? "L" : "M"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(" ");
  /* DoubComplex.Div gives Infinity when a turn lands on a cusp of a curve;
   * the applet then draws a line to nowhere. Skip such a sample instead. */
  const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
  const pathOf = (points) => {
    let d = "", pen = false;
    for (const p of points) {
      if (!finite(p)) { pen = false; continue; }
      d += `${pen ? "L" : "M"} ${p.x.toFixed(2)} ${p.y.toFixed(2)} `;
      pen = true;
    }
    return d;
  };

  function render() {
    const g = Core.geometry(state);
    curves.forEach((node, i) => {
      const c = g.curves[i];
      node.style.display = c ? "" : "none";
      if (!c) return;
      node.setAttribute("d", pathOf(c.path));
      node.setAttribute("class", `curve kept-${c.size}`);
    });

    control.set(Core.CONTROL, Core.CONTROL.r);
    handles.forEach((h, i) => {
      const on = i < state.count;
      h.show(on);
      spokes[i].show(on);
      if (on) {
        h.set(g.handles[i]);
        spokes[i].set(Core.CONTROL, g.handles[i]);
      }
    });

    const max = Core.maxTurns(state.cusps);
    turnRadios.forEach((r) => {
      const v = Number(r.value);
      r.checked = v === state.count;
      r.disabled = v > max;
    });
    cuspRadios.forEach((r) => { r.checked = Number(r.value) === state.cusps; });

    say(Core.describe(state), Core.result(state));
    // The position, in radians on the small circle, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render();
    return true;
  }

  turnRadios.forEach((r) => r.addEventListener("change", () => apply({ type: "turns", value: Number(r.value) })));
  cuspRadios.forEach((r) => r.addEventListener("change", () => apply({ type: "cusps", value: Number(r.value) })));
  resetBtn.addEventListener("click", () => apply({ type: "reset" }));

  board.onTheme(render);
  render();
})();
