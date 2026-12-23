"use strict";

/*
 * The page for Acute Angle Bisectors in a Right Triangle: drawing and input
 * only; the geometry is in ff-angle-in-right-triangle-core.js. A 550 by 418
 * SVG board holds the triangle, the two bisectors, the two perpendiculars
 * and the angle MCN. Drag A or B, drag C round its circle, or drag the
 * inside to slide the whole triangle; the arrow keys do the same. Four tick
 * boxes, as in the applet, add names, the given facts, a hint and an extra
 * circle. A demonstration: nothing is won or lost.
 */

(function () {
  const Core = FfAngleInRightTriangleCore;
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const boxes = {};
  for (const key of Core.FLAGS) boxes[key] = document.getElementById("show-" + key);

  const board = Geom.board(document.getElementById("board"));
  const fillLayer = board.layer("fill");
  const premiseLayer = board.layer("premises");
  const extraLayer = board.layer("extra");
  const hintLayer = board.layer("hint");
  const linesLayer = board.layer("lines");
  const dotsLayer = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();
  const O = { x: 0, y: 0 };

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ---- the elements, made once so focus survives a redraw ---- */

  const inside = board.polygon([O, O, O], "inside", fillLayer);
  inside.node.setAttribute("tabindex", "0");
  inside.node.setAttribute("role", "button");
  inside.node.setAttribute("aria-label",
    "The whole triangle. Drag its inside, or focus it and use the arrow keys to slide it.");

  const seg = (cls, layer) => board.segment(O, O, cls, layer || linesLayer);
  const sides = [seg("side"), seg("side"), seg("side")];
  const cuts = [seg("cut"), seg("cut"), seg("cut"), seg("cut")];
  const angle = [seg("sought"), seg("sought")];

  /* An angle marked with n arcs, so that equal angles share a count. */
  function marks(n, radius, cls, layer) {
    const arcs = [];
    for (let i = 0; i < n; i++) arcs.push(board.angleArc(O, O, O, radius, cls, layer));
    return (v, p, q) => arcs.forEach((a, i) => a.set(v, p, q, radius + i * 4.5));
  }

  // premises: three right angles and the halved angles at A and B
  const squares = [0, 1, 2].map(() => board.rightAngle(O, O, O, 15, "premise", premiseLayer));
  const halves = [
    marks(2, 30, "premise", premiseLayer), marks(2, 37, "premise", premiseLayer),
    marks(3, 30, "premise", premiseLayer), marks(3, 37, "premise", premiseLayer),
  ];

  // hint: the height CH and the equal angles at M, N and C
  const height = seg("height", hintLayer);
  const hintMarks = [
    marks(2, 20, "hint", hintLayer), marks(2, 36, "hint", hintLayer), marks(2, 52, "hint", hintLayer),
    marks(3, 20, "hint", hintLayer), marks(3, 36, "hint", hintLayer), marks(3, 52, "hint", hintLayer),
  ];

  // extra: the circle through C, M and N, and its three equal radii
  const ring = board.circle(O, 1, "ring", extraLayer);
  const radii = [seg("radius", extraLayer), seg("radius", extraLayer), seg("radius", extraLayer)];
  const ticks = [];
  for (let i = 0; i < 3; i++) ticks.push([seg("tick", extraLayer), seg("tick", extraLayer)]);

  const dots = {};
  for (const k of ["P", "Q", "M", "N", "H", "L"]) {
    dots[k] = board.point(O, "dot", k === "L" ? 5.5 : 4, dotsLayer);
  }
  const corner = {};
  for (const k of ["A", "B", "C"]) corner[k] = board.point(O, "corner", 8, dotsLayer);

  const names = {};
  for (const k of ["A", "B", "C", "P", "Q", "M", "N", "H", "L"]) {
    names[k] = board.label(O, k, "point-label", 0, 0, labelsLayer);
  }

  /* ---- handles: C is added last, so it is on top, as in the applet ---- */

  const describe = (p) => `It is at ${Math.round(p.x)} across, ${Math.round(p.y)} down.`;
  function handle(name, label, step) {
    return board.handle(name, state[name], {
      r: 34, step, shift: step * 3,
      cls: "geom-handle",
      label,
      describe,
      layer: handlesLayer,
      clamp: (q) => (name === "C" ? Core.moveC(state, q) : Core.moveEnd(state, name, q))[name],
      onMove: (p) => {
        state = name === "C" ? Core.moveC(state, p) : Core.moveEnd(state, name, p);
        render();
      },
    });
  }
  const handles = {
    A: handle("A", "Corner A. Drag it, or use the arrow keys; the angles stay the same", 5),
    B: handle("B", "Corner B. Drag it, or use the arrow keys; the angles stay the same", 5),
    C: handle("C", "Right-angle corner C. Drag it, or use the arrow keys, to slide it round the circle on AB", 8),
  };
  // the visible dot shows which (wider, unseen) handle has the keyboard
  for (const k of ["A", "B", "C"]) {
    const h = handles[k], dot = corner[k].node;
    h.node.addEventListener("focus", () => dot.classList.add("focused"));
    h.node.addEventListener("blur", () => dot.classList.remove("focused"));
  }

  /* ---- dragging and nudging the whole triangle ---- */

  let grab = null;
  inside.node.addEventListener("pointerdown", (e) => {
    grab = board.toLocal(e.clientX, e.clientY);
    inside.node.setPointerCapture(e.pointerId);
    inside.node.focus({ preventScroll: true });
    e.preventDefault();
  });
  inside.node.addEventListener("pointermove", (e) => {
    if (!grab) return;
    const p = board.toLocal(e.clientX, e.clientY);
    state = Core.translate(state, p.x - grab.x, p.y - grab.y);
    grab = p;
    render();
  });
  const drop = () => { grab = null; };
  inside.node.addEventListener("pointerup", drop);
  inside.node.addEventListener("pointercancel", drop);
  inside.node.addEventListener("lostpointercapture", drop);
  inside.node.addEventListener("keydown", (e) => {
    const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!k) return;
    e.preventDefault();
    const s = e.shiftKey ? 15 : 5;
    state = Core.translate(state, k[0] * s, k[1] * s);
    render();
  });

  /* ---- drawing ---- */

  /* Names sit away from the middle of the triangle; a name that would land
     on an earlier one is pushed further out. */
  function placeNames(f) {
    const mid = { x: (f.A.x + f.B.x + f.C.x) / 3, y: (f.A.y + f.B.y + f.C.y) / 3 };
    const taken = [];
    for (const k of ["A", "B", "C", "P", "Q", "M", "N", "H", "L"]) {
      const p = f[k];
      let dx = p.x - mid.x, dy = p.y - mid.y;
      if (k === "M" || k === "N" || k === "H") { // square to AB, on the far side from C
        dx = f.H.x - f.C.x;
        dy = f.H.y - f.C.y;
      }
      if (k === "L") { dx = f.C.x - f.H.x; dy = f.C.y - f.H.y; }
      const len = Math.hypot(dx, dy) || 1;
      let at, d = 19;
      for (; d <= 85; d += 11) {
        at = {
          x: Geom.clamp(p.x + (dx / len) * d, 10, Core.WIDTH - 10),
          y: Geom.clamp(p.y + (dy / len) * d, 12, Core.HEIGHT - 12),
        };
        if (!taken.some((t) => Math.abs(t.x - at.x) < 18 && Math.abs(t.y - at.y) < 21)) break;
      }
      const visible = state.show.names &&
        (k !== "H" || state.show.hint) && (k !== "L" || state.show.extra);
      names[k].set(at).show(visible);
      if (visible) taken.push(at);
    }
  }

  function render() {
    const f = Core.figure(state);
    const { A, B, C, P, Q, M, N, H, L } = f;
    const show = state.show;

    inside.set([A, B, C]);
    sides[0].set(A, B); sides[1].set(B, C); sides[2].set(C, A);
    cuts[0].set(A, P); cuts[1].set(B, Q); cuts[2].set(P, M); cuts[3].set(Q, N);
    angle[0].set(C, M); angle[1].set(C, N);

    premiseLayer.style.display = show.premises ? "" : "none";
    squares[0].set(C, A, B, 15);
    squares[1].set(M, P, A, 15);
    squares[2].set(N, B, Q, 15);
    halves[0](A, C, P); halves[1](A, P, B);
    halves[2](B, Q, C); halves[3](B, A, Q);

    hintLayer.style.display = show.hint ? "" : "none";
    height.set(C, H);
    hintMarks[0](M, P, C); hintMarks[1](C, M, P); hintMarks[2](C, H, M);
    hintMarks[3](N, Q, C); hintMarks[4](C, N, Q); hintMarks[5](C, H, N);

    extraLayer.style.display = show.extra ? "" : "none";
    ring.set(L, f.radius);
    [C, M, N].forEach((p, i) => {
      radii[i].set(L, p);
      const len = Math.hypot(p.x - L.x, p.y - L.y) || 1;
      const ux = (p.x - L.x) / len, uy = (p.y - L.y) / len;
      ticks[i].forEach((tick, j) => {
        const along = len * 0.55 + (j - 0.5) * 5;
        const x = L.x + ux * along, y = L.y + uy * along;
        tick.set({ x: x - uy * 6, y: y + ux * 6 }, { x: x + uy * 6, y: y - ux * 6 });
      });
    });

    for (const k in dots) dots[k].set(f[k]);
    dots.H.show(show.hint);
    dots.L.show(show.extra);
    for (const k of ["A", "B", "C"]) {
      corner[k].set(f[k]);
      handles[k].set(f[k]);
    }
    placeNames(f);
    for (const key of Core.FLAGS) boxes[key].checked = show[key];

    const atA = Math.round((state.angleA * 180) / Math.PI);
    let text = `Right angle at C; about ${atA}° at A and ${90 - atA}° at B. `;
    if (show.hint && show.extra) text += "The arcs show the equal angles, and the dashed circle through C, M and N is centred at L.";
    else if (show.hint) text += "Arcs with the same number of lines mark equal angles. How much of the right angle is MCN?";
    else if (show.extra) text += "The dashed circle through C, M and N has its centre at L, where the two bisectors cross.";
    else text += "How big is the angle between the two blue lines?";
    if (!show.names) text += " Tick names to see the letters.";
    say(text, Core.result(state));

    if (window.Track) window.Track.state(state);
  }

  for (const key of Core.FLAGS) {
    boxes[key].addEventListener("change", () => {
      state = Core.setShow(state, key, boxes[key].checked);
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  render();
})();
