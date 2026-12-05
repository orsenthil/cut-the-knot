"use strict";

/*
 * The page for Six Concyclic Points II: drawing and input only; the geometry
 * lives in six-concyclic-points-2-core.js. The stage is a 500x418 SVG, the
 * applet's own canvas, holding triangle ABC with the points D, E, F on its
 * sides and Y, Z on the line through A parallel to BC. The five checkboxes are
 * the applet's: Names, Premises, Statement 1, Statement 2 and Hint. As in the
 * applet, a corner can be dragged alone, or the whole triangle by its inside.
 *
 * Elements are made once and moved on each redraw, so a handle keeps keyboard
 * focus. Letters are placed one by one where they cover the least.
 */

(function () {
  const Core = SixConcyclicPoints2Core;
  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const boxes = {
    showNames: document.getElementById("namesBox"),
    showPremises: document.getElementById("premisesBox"),
    showStatement1: document.getElementById("statement1Box"),
    showStatement2: document.getElementById("statement2Box"),
    showHint: document.getElementById("hintBox"),
  };
  let state = Core.start({});

  /* Layers, back to front. */
  const grab = board.layer("grab");
  const fills = board.layer("fills");
  const lines = board.layer("lines");
  const marks = board.layer("marks");
  const dots = board.layer("dots");
  const names = board.layer("names");
  const top = board.layer("handles");

  const origin = { x: 0, y: 0 };
  const seg = (cls, layer) => board.segment(origin, origin, cls, layer || lines);

  // The inside of the triangle drags the whole of it.
  const body = board.polygon([origin, origin, origin], "body", grab);
  body.node.setAttribute("tabindex", "0");
  body.node.setAttribute("role", "button");
  body.node.setAttribute("aria-label",
    "The whole triangle. Drag its inside, or focus it and use the arrow keys to slide it.");

  const incircle = board.circle(origin, 1, "incircle", fills);
  const six = board.circle(origin, 1, "six", fills);
  const longBC = seg("long");
  const longYZ = seg("long");
  const dashed = [seg("altitude"), seg("altitude"), seg("altitude")];
  const sides = [seg("side"), seg("side"), seg("side")];
  const extra = [seg("side"), seg("side"), seg("side")]; // YZ, DZ, DY

  // The applet's hint: two ticks on AY, AZ, AE, AF, and equal angles marked.
  const ticks = Array.from({ length: 8 }, () => seg("tick", marks));
  const ANGLES = [ // vertex, the two directions, number of arcs
    ["D", "C", "E", 2], ["E", "C", "D", 2], ["E", "A", "Z", 2], ["Z", "A", "E", 2],
    ["D", "B", "F", 1], ["F", "B", "D", 1], ["F", "A", "Y", 1], ["Y", "A", "F", 1],
  ];
  const arcs = ANGLES.map((spec) => Array.from({ length: spec[3] },
    () => board.angleArc(origin, { x: 1, y: 0 }, { x: 0, y: 1 }, 20, "arc", marks)));

  const MARKED = ["D", "E", "F", "Y", "Z", "Ep", "Fp", "H", "I"];
  const dot = {};
  for (const key of MARKED) dot[key] = board.point(origin, "dot", 5, dots);

  const TEXT = { A: "A", B: "B", C: "C", D: "D", E: "E", F: "F", Y: "Y", Z: "Z", Ep: "E′", Fp: "F′", H: "H", I: "I" };
  const label = {};
  for (const key of Object.keys(TEXT)) {
    label[key] = board.label(origin, TEXT[key], "pt-label", 0, 0, names);
    label[key].node.setAttribute("text-anchor", "middle");
    label[key].node.setAttribute("dominant-baseline", "central");
  }
  const sub = Geom.el("tspan", { dy: "0.3em", "font-size": "70%" }, null, null, "a");

  const clampToBoard = (p) => ({
    x: Geom.clamp(p.x, Core.EDGE, Core.VIEW.width - Core.EDGE),
    y: Geom.clamp(p.y, Core.EDGE, Core.VIEW.height - Core.EDGE),
  });
  const where = (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`;
  const corner = {};
  const handles = {};
  for (const key of Core.NAMES) {
    corner[key] = board.point(state[key], "corner", 7, dots);
    handles[key] = board.handle(key, state[key], {
      r: 17, step: 5, shift: 20, layer: top, cls: "geom-handle", clamp: clampToBoard,
      label: `Corner ${key} of the triangle. Drag it, or focus it and use the arrow keys`,
      describe: where,
      onMove: (p, name) => {
        state = Core.withPoint(state, name, p);
        render();
      },
    });
  }

  function slide(dx, dy) {
    state = Core.withShift(state, dx, dy);
    render();
  }
  let held = null; // where the pointer was, and the corners, when a slide began
  body.node.addEventListener("pointerdown", (e) => {
    held = { from: board.toLocal(e.clientX, e.clientY), A: state.A };
    body.node.setPointerCapture(e.pointerId);
    body.node.focus();
    e.preventDefault();
  });
  body.node.addEventListener("pointermove", (e) => {
    if (!held) return;
    const p = board.toLocal(e.clientX, e.clientY);
    // Measured from the start of the drag, so a stop at the edge does not drift.
    slide(held.A.x + p.x - held.from.x - state.A.x, held.A.y + p.y - held.from.y - state.A.y);
    e.preventDefault();
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    body.node.addEventListener(type, () => { held = null; });
  }
  const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  body.node.addEventListener("keydown", (e) => {
    const d = KEYS[e.key];
    if (!d) return;
    e.preventDefault();
    const step = e.shiftKey ? 20 : 5;
    slide(d[0] * step, d[1] * step);
  });

  /** The status line doubles as the record's "demo explored" signal. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const list = (words) => words.length < 2 ? words.join("") :
    `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;

  const offBoard = (p) => p.x < 0 || p.y < 0 || p.x > Core.VIEW.width || p.y > Core.VIEW.height;

  /** Say in words what the picture shows, and what it cannot. */
  function describe(d) {
    if (d.flat) {
      return "The corners are in one line, or on top of each other, or very nearly so: there is no triangle to build on. Drag a corner away.";
    }
    const out = [];
    if (!d.complete) {
      const lost = [];
      if (!Core.finite(d.Y) || !Core.finite(d.Z)) lost.push("Y and Z");
      if (!Core.finite(d.H)) lost.push("the point Hₐ");
      if (!Core.finite(d.incircle)) lost.push("the incircle");
      if (!Core.finite(d.circle)) lost.push("the circle through A, E′ and F′");
      out.push(`This triangle is so thin that the applet's arithmetic gives up on ${list(lost) || "part of the figure"}. Make it fatter to see everything.`);
    }
    if (state.showPremises && Core.finite(d.incircle)) {
      out.push("Premises: the circle inside the triangle touches its sides at D, E and F, and the line YZ through A is parallel to BC.");
    }
    if (state.showStatement1 && Core.finite(d.circle)) {
      const unmarked = state.showStatement2 ? "" : " (Statement 2 marks it)";
      let text = `Statement 1: the circle through A, E′ and F′ also passes through E, F and the incircle's centre I${unmarked}: six points on one circle.`;
      if (d.mergedE && d.mergedF) {
        text += " Here E and E′ share a spot, and so do F and F′ (as near as the picture can tell), so there are only four different places.";
      } else if (d.mergedE) {
        text += " Here E and E′ share a spot, as near as the picture can tell: that happens when AB = BC.";
      } else if (d.mergedF) {
        text += " Here F and F′ share a spot, as near as the picture can tell: that happens when AC = BC.";
      }
      out.push(text);
    }
    if (state.showStatement2 && Core.finite(d.H)) {
      out.push("Statement 2: the dashed lines EY, FZ and DHₐ are the three heights of triangle DYZ. They meet at Hₐ, and I is halfway from D to Hₐ.");
    }
    if (state.showHint && d.complete) {
      out.push("Hint: AY, AZ, AE and AF carry the same two ticks, so they are equal. Angles marked with the same number of arcs are equal.");
    }
    if (!out.length) {
      out.push("D, E and F sit on the sides of triangle ABC, and Y and Z on a line through A. Tick the boxes, or drag a corner, to explore.");
    }
    const shown = ["Y", "Z"]
      .concat(state.showStatement1 ? ["Ep", "Fp"] : [], state.showStatement2 ? ["H"] : []);
    const written = { H: "Hₐ", Ep: "E′", Fp: "F′" };
    const gone = shown.filter((k) => Core.finite(d[k]) && offBoard(d[k])).map((k) => written[k] || k);
    if (gone.length) out.push(`${list(gone)} ${gone.length > 1 ? "are" : "is"} off the board: slide the triangle by its inside.`);
    return out.join(" ");
  }

  /* ---- letters: each goes in the free place nearest the direction it likes */

  function placeLabels(wanted) {
    const taken = wanted.map((w) => ({ x: w.at.x, y: w.at.y, r: 6 }));
    for (const w of wanted) {
      const base = Math.atan2(w.at.y - w.from.y, w.at.x - w.from.x);
      let best = null;
      for (const [turn, far] of [0, 1, -1, 2, -2, 3, -3, 4].flatMap((t) => [[t, 17], [t, 28]])) {
        const a = base + (turn * Math.PI) / 4;
        const p = { x: w.at.x + far * Math.cos(a), y: w.at.y + far * Math.sin(a) };
        let cost = Math.abs(turn) + (far - 17) / 4;
        for (const t of taken) cost += 2 * Math.max(0, 10 + t.r - Geom.distance(p, t));
        if (p.x < 11 || p.y < 11 || p.x > Core.VIEW.width - 11 || p.y > Core.VIEW.height - 11) cost += 20;
        if (!best || cost < best.cost) best = { p, cost };
      }
      taken.push({ x: best.p.x, y: best.p.y, r: 9 });
      label[w.key].set(best.p);
    }
  }

  function render() {
    const d = Core.compute(state);
    const { A, B, C } = state;
    const P = Object.assign({ A, B, C }, d);
    const ok = (key) => !d.flat && Core.finite(P[key]);
    const line = (shape, p, q, on) => {
      const good = on && Core.finite(p) && Core.finite(q);
      if (good) shape.set(p, q);
      shape.show(good);
    };
    const round = (shape, c, on) => {
      const good = on && !d.flat && Core.finite(c) && Number.isFinite(c.r);
      if (good) shape.set(c, c.r);
      shape.show(good);
    };

    body.set([A, B, C]);
    round(incircle, d.incircle, state.showPremises);
    round(six, d.circle, state.showStatement1);

    const bc = state.showPremises && !d.flat && Core.clipLine(B, C);
    const yz = state.showPremises && ok("Y") && ok("Z") && Core.clipLine(d.Y, d.Z);
    line(longBC, bc ? bc[0] : origin, bc ? bc[1] : origin, !!bc);
    line(longYZ, yz ? yz[0] : origin, yz ? yz[1] : origin, !!yz);

    line(sides[0], A, B, true);
    line(sides[1], B, C, true);
    line(sides[2], C, A, true);
    line(extra[0], d.Y, d.Z, !d.flat);
    line(extra[1], d.D, d.Z, !d.flat);
    line(extra[2], d.D, d.Y, !d.flat);

    const alt = state.showStatement2 && !d.flat;
    line(dashed[0], d.F, d.Z, alt);
    line(dashed[1], d.E, d.Y, alt);
    line(dashed[2], d.H, d.D, alt);

    const hint = state.showHint && d.complete;
    ["Y", "Z", "E", "F"].forEach((key, i) => {
      const p = P[key];
      const n = hint ? Geom.distance(p, A) : 0;
      for (let j = 0; j < 2; j++) {
        const tick = ticks[2 * i + j];
        if (n < 12) { tick.show(false); continue; }
        const u = { x: (A.x - p.x) / n, y: (A.y - p.y) / n };
        const m = Geom.lerp(p, A, 0.5 + ((j ? 1 : -1) * 2.5) / n);
        line(tick, { x: m.x - 6 * u.y, y: m.y + 6 * u.x }, { x: m.x + 6 * u.y, y: m.y - 6 * u.x }, true);
      }
    });
    ANGLES.forEach(([v, p, q], i) => {
      const room = hint ? Math.min(Geom.distance(P[v], P[p]), Geom.distance(P[v], P[q])) : 0;
      const r = Math.min(20, 0.4 * room);
      arcs[i].forEach((arc, j) => {
        if (r >= 5) arc.set(P[v], P[p], P[q], r + 5 * j);
        arc.show(r >= 5);
      });
    });

    const visible = {
      D: true, E: true, F: true, Y: true, Z: true,
      Ep: state.showStatement1, Fp: state.showStatement1,
      H: state.showStatement2, I: state.showStatement2,
    };
    for (const key of MARKED) {
      const on = visible[key] && ok(key);
      if (on) dot[key].set(P[key]);
      dot[key].show(on);
      // Green for the marked points that Statement 1 puts on its circle.
      dot[key].node.classList.toggle("on",
        state.showStatement1 && ["E", "F", "I", "Ep", "Fp"].includes(key));
    }

    // Letters like to lie away from something nearby.
    const centre = ok("I") ? d.I : Geom.midpoint(B, C);
    const mid = { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 };
    const from = {
      A: { x: A.x, y: A.y + 1 }, B: mid, C: mid, D: centre, E: centre, F: centre,
      Y: A, Z: A, Ep: ok("circle") ? d.circle : centre, Fp: ok("circle") ? d.circle : centre,
      H: ok("D") ? d.D : mid, I: ok("I") ? { x: d.I.x - 1, y: d.I.y } : mid,
    };
    const wanted = [];
    for (const key of ["A", "B", "C", "D", "E", "F", "Y", "Z", "I", "H", "Ep", "Fp"]) {
      const there = Core.NAMES.includes(key) || (visible[key] && ok(key) && !offBoard(P[key]));
      const on = state.showNames && there;
      label[key].show(on);
      if (on) wanted.push({ key, at: P[key], from: from[key] });
    }
    placeLabels(wanted);
    label.H.node.appendChild(sub);

    for (const key of Core.NAMES) {
      corner[key].set(state[key]);
      handles[key].set(state[key]);
    }
    for (const key of Core.OPTION_KEYS) boxes[key].checked = state[key];

    say(describe(d), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      const point = (p) => Core.finite(p) && !d.flat ? { x: p.x, y: p.y } : null;
      const ring = (c) => Core.finite(c) && !d.flat ? { x: c.x, y: c.y, r: c.r } : null;
      const position = {
        A, B, C,
        showNames: state.showNames, showPremises: state.showPremises,
        showStatement1: state.showStatement1, showStatement2: state.showStatement2,
        showHint: state.showHint, moves: state.moves, explored: state.explored,
        flat: d.flat, complete: d.complete,
        circle: ring(d.circle), incircle: ring(d.incircle),
        distinct: d.complete ? d.distinct : null,
      };
      for (const key of MARKED) position[key] = point(d[key]);
      window.Track.state(position);
    }
  }

  for (const key of Core.OPTION_KEYS) {
    boxes[key].addEventListener("change", () => {
      state = Core.withOption(state, key, boxes[key].checked);
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    const explored = state.explored;
    state = Core.start({});
    if (explored) state = { ...state, explored: true };
    render();
  });

  board.onTheme(render);
  render();
})();
