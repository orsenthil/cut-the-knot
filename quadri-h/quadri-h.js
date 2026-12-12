"use strict";

/*
 * Complete Quadrilateral — drawing and input only.  The geometry lives in
 * quadri-h-core.js: four lines through eight draggable points, the four
 * triangles they make, and all the centres, circles and lines the page
 * explains.
 *
 * Every SVG object is created once and only updated on a redraw, so a handle
 * keeps keyboard focus while a point moves.  A line can be dragged too (the
 * applet allows it): grab it anywhere away from its two points.  Hovering a
 * translated triangle highlights it, as in the applet.
 */

(function () {
  const Core = QuadriHCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const boxes = {};
  for (const key of Core.OPTION_KEYS) boxes[key] = document.getElementById("opt-" + key);

  const ZERO = Core.point(0, 0);
  const THREE = [ZERO, ZERO, ZERO];
  const range = (n) => Array.from({ length: n }, (_, i) => i);

  let state = Core.start();
  let picture = null;
  let hovered = -1;

  /* Layers, back to front. */
  const copyLayer = board.layer("copies");
  const copyDotLayer = board.layer("copy-dots");
  const copyLineLayer = board.layer("copy-lines");
  const copyCircleLayer = board.layer("copy-circles");
  const triangleLayer = board.layer("triangles");
  const centerLayer = board.layer("centers");
  const triangleLineLayer = board.layer("triangle-lines");
  const circleLayer = board.layer("circumcircles");
  const guideLayer = board.layer("guides");
  const diagonalLayer = board.layer("diagonals");
  const morleyLayer = board.layer("morleys");
  const lineLayer = board.layer("lines");
  const hitLayer = board.layer("hits");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  /* One triangle's worth of optional objects, for the real triangles and for
   * the four translated copies alike. */
  function triangleSet(polyClass, polyLayer, dotLayer, lineLayer, circleLayer) {
    return {
      poly: board.polygon(THREE, polyClass, polyLayer),
      dots: {
        orthocenters: board.point(ZERO, "dot-orthocenter", 4, dotLayer),
        circumcenters: board.point(ZERO, "dot-circumcenter", 4, dotLayer),
        centroids: board.point(ZERO, "dot-centroid", 4, dotLayer),
        ninePointCenters: board.point(ZERO, "dot-nine", 4, dotLayer),
      },
      altitude: range(3).map(() => board.segment(ZERO, ZERO, "altitude", lineLayer)),
      perpBisector: range(3).map(() => board.segment(ZERO, ZERO, "perpbisector", lineLayer)),
      median: range(3).map(() => board.segment(ZERO, ZERO, "median", lineLayer)),
      euler: board.line(ZERO, ZERO, "euler", lineLayer),
      circumcircle: board.circle(ZERO, 1, "circumcircle", circleLayer),
    };
  }

  const copies = range(4).map(() => triangleSet("copy", copyLayer, copyDotLayer, copyLineLayer, copyCircleLayer));
  const actual = range(4).map(() => triangleSet("triangle", triangleLayer, centerLayer, triangleLineLayer, circleLayer));

  const mainLines = range(4).map(() => board.line(ZERO, ZERO, "main-line", lineLayer));
  const hitLines = range(4).map(() => board.line(ZERO, ZERO, "hit-line", hitLayer));

  const orthoLine = board.line(ZERO, ZERO, "ortholine", guideLayer);
  const midLine = board.line(ZERO, ZERO, "midline", guideLayer);
  const diagonals = range(3).map(() => board.line(ZERO, ZERO, "diagonal", diagonalLayer));
  const diagonalCircles = range(3).map(() => board.circle(ZERO, 1, "diagonal-circle", diagonalLayer));
  const midDots = range(3).map(() => board.point(ZERO, "dot-mid", 4, diagonalLayer));
  const morleyLines = range(4).map(() => board.segment(ZERO, ZERO, "morley", morleyLayer));

  const labels = range(8).map(() => board.label(ZERO, "", "point-label", 0, 0, labelLayer));

  const handles = range(8).map((i) => board.handle(Core.POINT_NAMES[i], state.points[i], {
    step: 4, shift: 16, r: 8, layer: handleLayer,
    clamp: (p) => Core.clampPoint(p),
    label: `Point ${Core.POINT_NAMES[i]} on line ${Math.floor(i / 2) + 1}.`
      + " Drag it, or focus it and use the arrow keys, to move the line.",
    describe: (p) => `At (${Math.round(p.x)}, ${Math.round(p.y)}).`,
    onMove: (p, name) => {
      state = Core.movePoint(state, i, p);
      render();
    },
  }));

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Colour and move one triangle's family of objects. */
  function drawTriangle(set, vertices, options) {
    const ok = vertices.every(Core.finite);
    set.poly.show(ok);
    if (ok) set.poly.set(vertices);
    const centers = ok ? Core.triangleCenters(vertices[0], vertices[1], vertices[2]) : null;
    const h = centers && centers.orthocenter;
    const o = centers && centers.circumcenter;
    const g = centers && centers.centroid;
    const n = centers && centers.ninePointCenter;
    const cc = centers && centers.circumcircle;

    set.dots.orthocenters.set(h || ZERO).show(!!options.orthocenters && !!h);
    set.dots.circumcenters.set(o || ZERO).show(!!options.circumcenters && !!o);
    set.dots.centroids.set(g || ZERO).show(!!options.centroids && !!g);
    set.dots.ninePointCenters.set(n || ZERO).show(!!options.ninePointCenters && !!n);

    for (let k = 0; k < 3; k++) {
      const a = vertices[k], b = vertices[(k + 1) % 3], c = vertices[(k + 2) % 3];
      const foot = ok ? Core.altitudeFoot(a, b, c) : null;
      set.altitude[k].set(a, foot || ZERO).show(!!options.altitudes && !!foot);
      const m = ok ? Core.midpoint(a, b) : ZERO;
      set.perpBisector[k].set(m, o || ZERO).show(!!options.perpBisectors && !!o);
      set.median[k].set(a, ok ? Core.midpoint(b, c) : ZERO).show(!!options.medians && ok);
    }
    set.euler.set(h || ZERO, o || ZERO).show(!!options.eulerLines && !!h && !!o);
    set.circumcircle.set(cc ? cc.center : ZERO, cc ? cc.radius : 1)
      .show(!!options.circumcircles && !!cc);
  }

  function render() {
    picture = Core.compute(state);
    const g = picture;
    const options = state.options;

    for (let i = 0; i < 8; i++) {
      handles[i].set(state.points[i]);
      const p = state.points[i];
      labels[i].set(p, Core.POINT_NAMES[i], i % 2 === 0 ? -13 : 9, i % 2 === 0 ? -9 : 15);
    }
    for (let i = 0; i < 4; i++) {
      mainLines[i].set(state.points[2 * i], state.points[2 * i + 1]);
      hitLines[i].set(state.points[2 * i], state.points[2 * i + 1]);
    }

    for (let i = 0; i < 4; i++) {
      const copy = g && g.copies[i];
      drawTriangle(copies[i], copy ? copy.vertices : THREE.map(() => null), options);
      const tri = g && g.triangles[i];
      drawTriangle(actual[i], tri ? tri.vertices : THREE.map(() => null), options);
    }

    const hasOrtho = g && g.ortholine;
    orthoLine.set(hasOrtho ? g.ortholine[0] : ZERO, hasOrtho ? g.ortholine[1] : ZERO)
      .show(!!options.ortholine && !!hasOrtho);
    const hasMid = g && g.midline;
    midLine.set(hasMid ? g.midline[0] : ZERO, hasMid ? g.midline[1] : ZERO)
      .show(!!options.midline && !!hasMid);

    for (let i = 0; i < 3; i++) {
      const d = g && g.diagonals[i];
      const ok = d && d.from && d.to;
      diagonals[i].set(ok ? d.from : ZERO, ok ? d.to : ZERO).show(!!options.diagonals && !!ok);
      const c = d && d.circle;
      diagonalCircles[i].set(c ? c.center : ZERO, c ? c.radius : 1).show(!!options.diagonalCircles && !!c);
      midDots[i].set(d && d.midpoint ? d.midpoint : ZERO).show(!!options.midDiagonals && !!(d && d.midpoint));
    }

    for (let i = 0; i < 4; i++) {
      const l = g && g.ninePerpendiculars[i];
      const ok = l && Core.finite(l[0]) && Core.finite(l[1]);
      morleyLines[i].set(ok ? l[0] : ZERO, ok ? l[1] : ZERO).show(!!options.morleys && !!ok);
    }

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        points: state.points, options: Object.assign({}, state.options), explored: state.explored,
      });
    }
  }

  /* ------------------------------------------------------------- input */

  /* Dragging a line translates it: the applet's Mover does the same. */
  let lineDrag = null;
  for (let i = 0; i < 4; i++) {
    hitLines[i].node.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      lineDrag = {
        index: i,
        start: board.toLocal(e.clientX, e.clientY),
        a: state.points[2 * i],
        b: state.points[2 * i + 1],
      };
      board.root.setPointerCapture(e.pointerId);
      hovered = -1;
      for (const copy of copies) copy.poly.node.classList.remove("copy-hover");
    });
  }
  board.root.addEventListener("pointermove", (e) => {
    if (lineDrag) {
      const p = board.toLocal(e.clientX, e.clientY);
      const dx = p.x - lineDrag.start.x, dy = p.y - lineDrag.start.y;
      state = Core.setLine(state, lineDrag.index,
        Core.point(lineDrag.a.x + dx, lineDrag.a.y + dy),
        Core.point(lineDrag.b.x + dx, lineDrag.b.y + dy));
      render();
      return;
    }
    hover(e);
  });
  const endLineDrag = () => { lineDrag = null; };
  board.root.addEventListener("pointerup", endLineDrag);
  board.root.addEventListener("pointercancel", endLineDrag);
  board.root.addEventListener("lostpointercapture", endLineDrag);

  /* Hovering a translated triangle makes it stand out. */
  function hover(e) {
    if (!picture) return;
    const p = board.toLocal(e.clientX, e.clientY);
    let next = -1;
    for (let i = 0; i < 4; i++) {
      const copy = picture.copies[i];
      if (copy.vertices.every(Core.finite) && Core.insideTriangle(p, copy.vertices[0], copy.vertices[1], copy.vertices[2])) {
        next = i;
        break;
      }
    }
    if (next === hovered) return;
    hovered = next;
    copies.forEach((copy, i) => copy.poly.node.classList.toggle("copy-hover", i === hovered));
  }
  board.root.addEventListener("pointerleave", () => {
    hovered = -1;
    for (const copy of copies) copy.poly.node.classList.remove("copy-hover");
  });

  for (const key of Core.OPTION_KEYS) {
    boxes[key].checked = state.options[key];
    boxes[key].addEventListener("change", () => {
      state = Core.setOption(state, key, boxes[key].checked);
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    for (const key of Core.OPTION_KEYS) boxes[key].checked = state.options[key];
    render();
  });

  board.onTheme(render);
  render();
})();
