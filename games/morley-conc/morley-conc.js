"use strict";

/*
 * Morley Conc: drawing and input only. The geometry is in morley-conc-core.js.
 *
 * The stage is one SVG, 400 by 250 like the applet's canvas. The corners of ABC
 * are handles: drag one, or focus it and use the arrow keys. Around them the
 * applet's own construction is drawn: the six trisector rays from each corner
 * for the two Morley triangles (the second only when the box is ticked), the
 * two chosen triangles, the three lines joining matching corners, and the
 * little triangle where those lines fail to meet. The two numbers at the
 * bottom are the applet's clickable fraction; the plus and minus buttons do
 * what clicking left or right of the number did.
 *
 * Every shape is created once and updated on a redraw, so a dragged corner
 * keeps keyboard focus.
 */

(function () {
  const Core = MorleyConcCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const tri1Sel = document.getElementById("tri1");
  const tri2Sel = document.getElementById("tri2");
  const denOut = document.getElementById("denOut");
  const numOut = document.getElementById("numOut");
  const boxes = {
    second: document.getElementById("second"),
    extend: document.getElementById("extend"),
    details: document.getElementById("details"),
    area: document.getElementById("area"),
  };
  const steppers = {
    denDown: document.getElementById("denDown"),
    denUp: document.getElementById("denUp"),
    numDown: document.getElementById("numDown"),
    numUp: document.getElementById("numUp"),
  };
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();
  let explored = false; // has a corner been dragged since the page opened?

  /* ---- the two dropdowns: the applet's 27 Choice entries, in order ---- */
  for (const [i, name] of Core.NAMES.entries()) {
    for (const sel of [tri1Sel, tri2Sel]) {
      const option = document.createElement("option");
      option.value = String(i);
      option.textContent = name;
      sel.appendChild(option);
    }
  }

  /* ---- back to front ---- */
  const rayLayer = board.layer("rays");
  const morleyLayer = board.layer("morley");
  const abcLayer = board.layer("abc");
  const triLayer = board.layer("tris");
  const connLayer = board.layer("connectors");
  const areaLayer = board.layer("area");
  const markLayer = board.layer("marks");
  const dotLayer = board.layer("dots");
  const textLayer = board.layer("texts");
  const handleLayer = board.layer("handles");

  const O = { x: 0, y: 0 };
  const abcPoly = board.polygon([O, O, O], "abc", abcLayer);
  const triPolys = [board.polygon([O, O, O], "tri1", triLayer), board.polygon([O, O, O], "tri2", triLayer)];
  const connectors = [0, 1, 2].map(() => board.segment(O, O, "connector", connLayer));
  const connectorsLong = [0, 1, 2].map(() => board.line(O, O, "connector", connLayer));
  const areaPoly = board.polygon([O, O, O], "area-tri", areaLayer);
  const crossDots = [0, 1, 2].map(() => board.point(O, "cross-dot", 3.5, dotLayer));
  const areaLabel = board.label(O, "", "area-label", 0, 0, textLayer);
  const vertexLabels = ["A", "B", "C"].map(() => board.label(O, "", "vertex-label", 0, 0, textLayer));
  const rays = [0, 1].map(() => Array.from({ length: 6 }, () => board.segment(O, O, "ray", rayLayer)));
  const morleySides = [0, 1].map(() => [0, 1, 2].map(() => board.segment(O, O, "morley-side", morleyLayer)));
  const arcs = [0, 1].map((k) => [0, 1, 2].map(() => board.angleArc(O, O, O, 14 + 6 * k, "angle-mark", markLayer)));

  const VERTEX_NAMES = ["A", "B", "C"];
  const handles = VERTEX_NAMES.map((name, i) => board.handle(name, state.V[i], {
    step: 5, shift: 15, r: 12, layer: handleLayer,
    clamp: (p) => ({ x: Geom.clamp(p.x, 6, Core.W - 6), y: Geom.clamp(p.y, 6, Core.H - 6) }),
    label: `Point ${name} of triangle ABC. Drag it, or focus it and use the arrow keys.`,
    onMove: (p) => {
      state = Core.move(state, { type: "drag", i, x: p.x, y: p.y });
      explored = true;
      render();
    },
  }));

  /* ---- status: #status is how the player's record sees the page ---- */

  /** Shows a line under the game; `kind` is "win", "lose", "done" or nothing. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
  /** Draw a segment only when both ends are real points; hide it otherwise. */
  const drawSeg = (seg, a, b, on = true) => {
    const ok = on && finite(a) && finite(b);
    seg.show(ok);
    if (ok) seg.set(a, b);
  };
  /** Draw a polygon only when every corner is a real point. */
  const drawPoly = (poly, pts, on = true) => {
    const ok = on && pts.every(finite);
    poly.show(ok);
    if (ok) poly.set(pts);
  };

  function render() {
    const V = state.V;
    handles.forEach((h, i) => h.set(V[i]));
    abcPoly.set(V);
    const mid = { x: (V[0].x + V[1].x + V[2].x) / 3, y: (V[0].y + V[1].y + V[2].y) / 3 };
    vertexLabels.forEach((label, i) => {
      const dx = V[i].x - mid.x, dy = V[i].y - mid.y, d = Math.hypot(dx, dy) || 1;
      label.set(V[i], VERTEX_NAMES[i], (dx / d) * 18 - 4, (dy / d) * 18 + 5);
    });

    /* The Morley rays, as DrawMorleys draws them: first triangle always, second on request. */
    const M = Core.morleys(state);
    for (let k = 0; k < 2; k++) {
      const show = k === 0 || state.second;
      const raySegs = Core.rays(state, k);
      rays[k].forEach((seg, i) => drawSeg(seg, raySegs[i][0], raySegs[i][1], show));
      const sideSegs = Core.sides(M[k]);
      morleySides[k].forEach((seg, i) => drawSeg(seg, sideSegs[i][0], sideSegs[i][1], show));
    }

    /* The two chosen triangles and the three joining lines. */
    const t1 = Core.triangle(state, state.which1);
    const t2 = Core.triangle(state, state.which2);
    drawPoly(triPolys[0], t1);
    drawPoly(triPolys[1], t2);
    const joins = Core.connectors(t1, t2);
    connectors.forEach((seg, i) => drawSeg(seg, joins[i][0], joins[i][1], !state.extend));
    connectorsLong.forEach((seg, i) => {
      const ok = state.extend && finite(joins[i][0]) && finite(joins[i][1]);
      seg.show(ok);
      if (ok) seg.set(joins[i][0], joins[i][1]);
    });

    /* Where the joining lines cross: one dot each, and the little triangle. */
    const cross = Core.crossings(t1, t2);
    const ok = cross.every(finite);
    crossDots.forEach((dot, i) => { dot.show(ok); if (ok) dot.set(cross[i]); });
    drawPoly(areaPoly, cross, ok);
    const area = Core.area(t1, t2);
    areaLabel.show(state.area && Number.isFinite(area));
    if (Number.isFinite(area)) areaLabel.set({ x: 10, y: 20 }, `Area: ${area.toFixed(2)}`);

    /* Details: the angles at the corners of both chosen triangles. */
    [t1, t2].forEach((t, k) => {
      arcs[k].forEach((arc, i) => {
        const p = t[(i + 1) % 3], q = t[(i + 2) % 3];
        const on = state.details && finite(t[i]) && finite(p) && finite(q);
        arc.show(on);
        if (on) arc.set(t[i], p, q, 14 + 6 * k);
      });
    });

    say(Core.describe(state), explored ? "done" : null);

    // Board units, not screen pixels, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        which1: state.which1, which2: state.which2, num: state.num, den: state.den,
        second: state.second, extend: state.extend, details: state.details, area: state.area,
        A: V[0], B: V[1], C: V[2],
      });
    }
  }

  /** Copies the position back into the form controls (after Reset or a click). */
  function syncControls() {
    tri1Sel.value = String(state.which1);
    tri2Sel.value = String(state.which2);
    denOut.textContent = String(state.den);
    numOut.textContent = String(state.num);
    for (const key of Object.keys(boxes)) boxes[key].checked = state[key];
  }

  function apply(m) {
    state = Core.move(state, m);
    syncControls();
    render();
  }

  tri1Sel.addEventListener("change", () => apply({ type: "which1", value: Number(tri1Sel.value) }));
  tri2Sel.addEventListener("change", () => apply({ type: "which2", value: Number(tri2Sel.value) }));
  steppers.denDown.addEventListener("click", () => apply({ type: "den", right: false }));
  steppers.denUp.addEventListener("click", () => apply({ type: "den", right: true }));
  steppers.numDown.addEventListener("click", () => apply({ type: "num", right: false }));
  steppers.numUp.addEventListener("click", () => apply({ type: "num", right: true }));
  /* The applet's numbers themselves are clickable: left half down, right half up. */
  const clickNumber = (out, type) => out.addEventListener("click", (e) => {
    apply({ type, right: Core.hitRight(e.offsetX, 0, out.offsetWidth) });
  });
  clickNumber(denOut, "den");
  clickNumber(numOut, "num");
  for (const key of Object.keys(boxes)) {
    boxes[key].addEventListener("change", () => apply({ type: "toggle", key }));
  }
  resetBtn.addEventListener("click", () => apply({ type: "reset" }));

  board.onTheme(render);
  syncControls();
  render();
})();
