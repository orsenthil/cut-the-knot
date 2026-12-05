"use strict";

/*
 * The page for The Cleavance Center: drawing and input only; the geometry is
 * in spieker-core.js. The SVG is the applet's 600 x 418 canvas (with a little
 * margin for the handles). The three cleavers are always drawn; the four
 * boxes are the applet's: "names" letters the points, "premise" adds the
 * angle bisectors, angle marks and equal half-sides, "statement" marks the
 * meeting point, and "circle" draws the medial triangle and its incircle.
 * Corners drag (or move with the arrow keys); the inside drags the triangle.
 */

(function () {
  const Core = SpiekerCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const boxes = {};
  for (const name of Core.OPTIONS) boxes[name] = document.getElementById(name + "Box");

  let state = Core.start();

  /** An illustration has no win or loss; "done" tells the record it was explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const layers = {};
  for (const name of ["fill", "premise", "circle", "cleavers", "sides", "dots", "names", "handles"]) {
    layers[name] = board.layer(name);
  }

  const s0 = state;
  const times = (n, make) => Array.from({ length: n }, (_, i) => make(i));
  const body = board.polygon([s0.A, s0.B, s0.C], "tri-body", layers.fill);
  const sides = times(3, () => board.segment(s0.A, s0.B, "tri-side", layers.sides));
  const cleavers = times(3, () => board.segment(s0.A, s0.B, "cleaver", layers.cleavers));

  /* Premise: A has two arcs, B three, C one; each opposite side's halves carry as many ticks. */
  const ARCS = { A: 2, B: 3, C: 1 };
  const OTHERS = { A: ["B", "C"], B: ["C", "A"], C: ["A", "B"] };
  const premise = {};
  for (const n of Core.CORNERS) {
    premise[n] = {
      bisector: board.segment(s0.A, s0.B, "bisector", layers.premise),
      arcs: times(ARCS[n], () => board.angleArc(s0.A, s0.B, s0.C, 28, "angle-arc", layers.premise)),
      ticks: times(2, () => times(ARCS[n], () => board.segment(s0.A, s0.B, "tick", layers.premise))),
    };
  }

  const medial = board.polygon([s0.A, s0.B, s0.C], "medial", layers.circle);
  const incircle = board.circle(s0.A, 1, "incircle", layers.circle);

  const mids = times(3, () => board.point(s0.A, "mid-dot", 5, layers.dots));
  const ends = times(3, () => board.point(s0.A, "end-dot", 5, layers.dots));
  const center = board.point(s0.A, "center-dot", 10, layers.dots);

  /* The applet's letters: midpoints D E F, bisector feet K L M, cleaver ends P R T. */
  const LETTERS = [
    ["A", "A"], ["B", "B"], ["C", "C"],
    ["MA", "D"], ["MB", "E"], ["MC", "F"],
    ["LA", "K"], ["LB", "L"], ["LC", "M"],
    ["DA", "P"], ["DB", "R"], ["DC", "T"],
  ];
  const letters = LETTERS.map(([key, text]) => ({
    key, text, label: board.label(s0.A, text, "glabel " + (key.length === 1 ? "corner" : key[0]), 0, 0, layers.names),
  }));

  const view = board.viewBox;
  const handles = {};
  for (const n of Core.CORNERS) {
    handles[n] = board.handle(n, state[n], {
      layer: layers.handles, r: 17, step: 3, shift: 15,
      label: `Corner ${n} of the triangle. Drag it, or use the arrow keys`,
      describe: (p) => `At ${Math.round(p.x)} across, ${Math.round(p.y)} down.`,
      clamp: (q) => ({
        x: Geom.clamp(q.x, Core.EDGE, Core.WIDTH - Core.EDGE),
        y: Geom.clamp(q.y, Core.EDGE, Core.HEIGHT - Core.EDGE),
      }),
      onMove: (p) => { state = Core.withPoint(state, n, p); render(); },
    });
  }

  /** `count` short strokes across the middle of segment pq. */
  function setTicks(strokes, p, q) {
    const mid = Core.midpoint(p, q), d = Core.distance(p, q) || 1;
    const u = { x: (q.x - p.x) / d, y: (q.y - p.y) / d }, n = { x: -u.y * 9, y: u.x * 9 };
    strokes.forEach((stroke, i) => {
      const o = (i - (strokes.length - 1) / 2) * 6;
      const c = { x: mid.x + u.x * o, y: mid.y + u.y * o };
      stroke.set({ x: c.x - n.x, y: c.y - n.y }, { x: c.x + n.x, y: c.y + n.y });
      stroke.show(d > 24);
    });
  }

  /**
   * Letters sit away from the middle of the triangle, as in the applet; when
   * that spot is taken by another letter or dot, the next one round is tried.
   */
  function placeLetters(m) {
    const g = { x: (state.A.x + state.B.x + state.C.x) / 3, y: (state.A.y + state.B.y + state.C.y) / 3 };
    const at = (key) => (key.length === 1 ? state[key] : m[key]);
    const shown = letters.map((l) => {
      const p = at(l.key);
      let on = Boolean(p) && p.x >= view.x && p.x <= view.x + view.width && p.y >= view.y && p.y <= view.y + view.height;
      if (on && l.key[0] === "L") on = state.premise && Core.footNamed(p, m["M" + l.key[1]]);
      l.label.show(on);
      return on ? { l, p } : null;
    }).filter(Boolean);
    const taken = shown.map((e) => ({ x: e.p.x, y: e.p.y, r: e.l.key.length === 1 ? 16 : 7 }));
    for (const { l, p } of shown) {
      const base = Math.atan2(p.y - g.y, p.x - g.x);
      const gap = l.key.length === 1 ? 29 : 20;
      let best = null, bestScore = Infinity;
      for (const extra of [0, 14]) {
        for (const turn of [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 3.14]) {
          const q = Geom.pointOnCircle(p, gap + extra, base + turn);
          let score = Math.abs(turn) + extra / 8;
          if (q.x < view.x + 10 || q.x > view.x + view.width - 10 ||
              q.y < view.y + 13 || q.y > view.y + view.height - 13) score += 1000;
          for (const t of taken) score += Math.max(0, t.r + 11 - Geom.distance(q, t)) * 10;
          if (score < bestScore) { bestScore = score; best = q; }
        }
      }
      taken.push({ x: best.x, y: best.y, r: 11 });
      l.label.set(best);
    }
  }

  function describe(m) {
    const t = Core.sideLengths(state);
    const longest = Math.max(t.a, t.b, t.c);
    const height = Math.abs(Core.cross(state.A, state.B, state.C)) / (longest || 1);
    if (m.degenerate || (height < 0.5 && (!m.S || !m.DA || !m.DB || !m.DC))) {
      return "The three corners are in one line, or as good as, so there are no cleavers to draw. Pull one corner away.";
    }
    if (!m.S || !m.DA || !m.DB || !m.DC) {
      return "This triangle is too thin or too small for the applet's arithmetic, so some lines are missing. Make it bigger.";
    }
    let text = "The three thick lines, the cleavers, meet at one point.";
    text += state.statement ? " The big dot marks it: the Spieker center." : " Tick \"statement\" to mark it.";
    if (state.circle) text += " It is the center of the circle that fits inside the middle triangle.";
    const equal = Core.equalSidesAt(state, 0.5);
    if (equal.length === 3) {
      text += " All three sides are equal, so each cleaver runs to a corner.";
    } else if (equal.length === 1) {
      const n = equal[0], [p, q] = OTHERS[n];
      text += ` Sides ${n}${p} and ${n}${q} are equal, so one cleaver runs to corner ${n}.`;
    }
    return text;
  }

  function render() {
    const s = state;
    const m = Core.compute(s);

    body.set([s.A, s.B, s.C]);
    [[s.A, s.B], [s.B, s.C], [s.C, s.A]].forEach((e, i) => sides[i].set(e[0], e[1]));

    Core.CORNERS.forEach((n, i) => {
      const mid = m["M" + n], end = m["D" + n], foot = m["L" + n];
      const [p, q] = OTHERS[n];
      cleavers[i].show(Boolean(end));
      if (end) cleavers[i].set(mid, end);
      mids[i].set(mid);
      mids[i].show(!m.degenerate);
      ends[i].show(Boolean(end));
      if (end) ends[i].set(end);

      const mark = premise[n];
      mark.bisector.show(Boolean(foot));
      if (foot) mark.bisector.set(s[n], foot);
      const room = Math.min(Core.distance(s[n], s[p]), Core.distance(s[n], s[q]));
      const radius = Math.min(32, room * 0.4);
      mark.arcs.forEach((arc, k) => {
        arc.show(!m.degenerate && radius > 10);
        if (!m.degenerate) arc.set(s[n], s[p], s[q], radius + 6 * k);
      });
      setTicks(mark.ticks[0], s[p], mid);
      setTicks(mark.ticks[1], mid, s[q]);
    });

    layers.premise.style.display = s.premise && !m.degenerate ? "" : "none";
    layers.circle.style.display = s.circle && m.circle ? "" : "none";
    if (m.circle) {
      medial.set([m.MA, m.MB, m.MC]);
      incircle.set(m.circle, m.circle.r);
    }
    center.show(s.statement && Boolean(m.S));
    if (m.S) center.set(m.S);

    layers.names.style.display = s.names ? "" : "none";
    placeLetters(m);
    for (const n of Core.CORNERS) handles[n].set(s[n]);
    for (const name of Core.OPTIONS) boxes[name].checked = s[name];

    say(describe(m), s.explored ? "done" : null);

    // The position, in the applet's canvas units, for the record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: s.A, B: s.B, C: s.C,
        names: s.names, premise: s.premise, statement: s.statement, circle: s.circle,
        moves: s.moves, explored: s.explored,
        cleaverEnds: { fromMidBC: m.DA, fromMidCA: m.DB, fromMidAB: m.DC },
        center: m.S, medialIncircle: m.circle, perimeter: Core.perimeter(s),
      });
    }
  }

  /* Drag inside the triangle to move all three corners together. */
  let grab = null;
  body.node.addEventListener("pointerdown", (e) => {
    grab = board.toLocal(e.clientX, e.clientY);
    if (board.root.setPointerCapture) board.root.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  board.root.addEventListener("pointermove", (e) => {
    if (!grab) return;
    const q = board.toLocal(e.clientX, e.clientY);
    state = Core.shift(state, q.x - grab.x, q.y - grab.y);
    grab = q;
    render();
  });
  const drop = () => { grab = null; };
  board.root.addEventListener("pointerup", drop);
  board.root.addEventListener("pointercancel", drop);

  for (const name of Core.OPTIONS) {
    boxes[name].addEventListener("change", () => {
      state = Core.withOption(state, name, boxes[name].checked);
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    state = { ...Core.start(), explored: state.explored };
    render();
  });

  board.onTheme(render);
  render();
})();
