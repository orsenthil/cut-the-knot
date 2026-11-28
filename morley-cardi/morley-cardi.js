"use strict";

/*
 * The page for Morley Cardi: drawing and input only. All the geometry is in
 * morley-cardi-core.js. The SVG holds a five-cusped hypocycloid, up to five
 * red tangents, up to five blue cardioids, optional generating circles and
 * centres, the small control circle at the lower left, and five draggable
 * turn dots. The selector omits one tangent as the applet's Choice did; the
 * three checkboxes are the applet's Circles / Centers / 5-point circle boxes.
 */

(function () {
  const Core = MorleyCardiCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const omitSel = document.getElementById("omitSel");
  const resetBtn = document.getElementById("resetBtn");
  const circlesChk = document.getElementById("circlesChk");
  const centersChk = document.getElementById("centersChk");
  const morleyChk = document.getElementById("morleyChk");

  let state = Core.start({});

  /** `#status` is read by the player's record; "done" means the picture was explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Back to front: the fixed curve, the five cardioid paths, the generating
   * circles and centre dots, the tangents and spokes, then the control circle
   * and its five handles. */
  const curveLayer = board.layer("curves");
  const circleLayer = board.layer("circles");
  const dotLayer = board.layer("dots");
  const lineLayer = board.layer("lines");
  const guideLayer = board.layer("guides");
  const handleLayer = board.layer("handles");

  const hypocycloid = board.el("path", { d: "" }, "hypo-curve", curveLayer);
  const cardPaths = Core.OMIT_LABELS.slice(1).map(() => board.el("path", { d: "" }, "cardioid", curveLayer));
  const generating = Core.OMIT_LABELS.slice(1).map(() => board.circle({ x: 0, y: 0 }, 1, "generating", circleLayer));
  const centreDots = Core.OMIT_LABELS.slice(1).map(() => board.point({ x: 0, y: 0 }, "centre-dot", 4, dotLayer));
  const tangentLines = Core.OMIT_LABELS.slice(1).map(() => board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "tangent", lineLayer));
  const spokes = Core.OMIT_LABELS.slice(1).map(() => board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "spoke", guideLayer));
  const control = board.circle(Core.CONTROL, Core.CONTROL.r, "control-circle", guideLayer);
  const morleyCircle = board.circle({ x: 0, y: 0 }, 1, "morley-circle", circleLayer);
  board.label({ x: 20, y: 244 }, "Turns", "caption", 0, 0, guideLayer);

  const pathData = (points) => points
    .map((p, i) => `${i ? "L" : "M"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(" ") + " Z";
  const pointAt = (line, distance) => ({
    x: line.p.x + line.dir.x * distance,
    y: line.p.y + line.dir.y * distance,
  });
  /* DoubComplex.Div returns Infinity when the denominator is tiny (a turn
   * sitting almost on a cusp). The applet then has no finite line or circle
   * to draw; skip that mark instead of writing "Infinity" into an SVG. */
  const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /* Every glider is constrained to the control circle, as CTKMoveableDoub's
   * RestrictToCircle did. Arrow keys move it by three board units; focus stays
   * on the same node through every redraw. */
  const handles = state.turns.map((t, i) => board.handle(`T${i + 1}`, Core.handlePoint(t), {
    r: 12, step: 3, shift: 12, cls: "geom-handle turn-handle", layer: handleLayer,
    label: `Turn ${i + 1} on the control circle. Drag it, or focus it and use the arrow keys to turn the tangent.`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    clamp: (p) => Core.clampHandle(p),
    onMove: (p, name) => apply({ type: "turn", index: Number(name.slice(1)) - 1, angle: Core.angleFrom(p) }),
  }));

  function render() {
    const g = Core.geometry(state);

    hypocycloid.setAttribute("d", pathData(g.hypocycloid));
    for (let i = 0; i < Core.N; i++) {
      const card = g.cards[i];
      cardPaths[i].setAttribute("d", card ? pathData(card.path) : "");
      cardPaths[i].style.display = card ? "" : "none";

      const circle = card && card.generating;
      const drawCircle = state.showCircles && circle && finite(circle.centre)
        && Number.isFinite(circle.radius);
      generating[i].show(Boolean(drawCircle));
      if (drawCircle) generating[i].set(circle.centre, circle.radius);

      centreDots[i].show(Boolean(card && state.showCenters && finite(card.centre)));
      if (card && finite(card.centre)) centreDots[i].set(card.centre);

      const line = g.lines[i];
      const drawLine = line && finite(line.p) && finite(line.dir);
      tangentLines[i].show(Boolean(drawLine));
      if (drawLine) tangentLines[i].set(line.p, pointAt(line, 1));

      const spoke = g.spokes[i];
      spokes[i].show(Boolean(spoke));
      if (spoke) spokes[i].set(spoke.p, spoke.q);

      handles[i].set(g.handles[i]);
    }

    control.set(Core.CONTROL, Core.CONTROL.r);
    const showMorley = g.morleyCircle && finite(g.morleyCircle.centre)
      && Number.isFinite(g.morleyCircle.radius);
    morleyCircle.show(Boolean(showMorley));
    if (showMorley) morleyCircle.set(g.morleyCircle.centre, g.morleyCircle.radius);

    omitSel.value = state.omit === null ? "0" : String(state.omit + 1);
    circlesChk.checked = state.showCircles;
    centersChk.checked = state.showCenters;
    morleyChk.checked = state.showMorley;
    morleyChk.disabled = state.omit !== null;

    say(Core.describe(state), Core.result(state));
    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render();
    return true;
  }

  omitSel.addEventListener("change", () => {
    const value = Number(omitSel.value);
    apply({ type: "omit", value: value === 0 ? null : value - 1 });
  });
  circlesChk.addEventListener("change", () => apply({ type: "toggle", key: "showCircles", value: circlesChk.checked }));
  centersChk.addEventListener("change", () => apply({ type: "toggle", key: "showCenters", value: centersChk.checked }));
  morleyChk.addEventListener("change", () => apply({ type: "toggle", key: "showMorley", value: morleyChk.checked }));
  resetBtn.addEventListener("click", () => apply({ type: "reset" }));

  board.onTheme(render);
  render();
})();
