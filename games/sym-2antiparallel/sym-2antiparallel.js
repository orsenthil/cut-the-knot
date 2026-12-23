"use strict";

/*
 * The page for Symmedian and 2 Antiparallels: drawing and input only; the
 * geometry is in sym-2antiparallel-core.js. One SVG shows triangle ABC, the
 * symmedian from C (C to S on AB), the point T on it, and the antiparallels
 * MR and LN through T (and, with "Show hint", the third one, UV). Equal angles
 * carry the same number of arcs: one at B, two at C, three at A, and again
 * where an antiparallel cuts off a small triangle. A, B, C and T are draggable
 * (T slides along the symmedian) and move with the arrow keys.
 */

(function () {
  const Core = Sym2antiparallelCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesBox = document.getElementById("namesBox");
  const hintBox = document.getElementById("hintBox");
  const kBtn = document.getElementById("kBtn");

  let state = Core.start();

  /** An illustration has no win or loss; the record reads Track.state. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const fillLayer = board.layer("fill");
  const lineLayer = board.layer("lines");
  const arcLayer = board.layer("arcs");
  const sideLayer = board.layer("sides");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const body = board.polygon([state.A, state.B, state.C], "tri-body", fillLayer);
  const sides = [0, 1, 2].map(() => board.segment(state.A, state.B, "tri-side", sideLayer));
  const symLine = board.segment(state.A, state.B, "sym-line", lineLayer);
  const anti = {
    MR: board.segment(state.A, state.B, "anti anti-mr", lineLayer),
    LN: board.segment(state.A, state.B, "anti anti-ln", lineLayer),
    UV: board.segment(state.A, state.B, "anti anti-uv", lineLayer),
  };

  /* A mark of equal angles: up to three concentric arcs at one corner. */
  const mark = () => [0, 1, 2].map(() => board.angleArc(state.A, state.B, state.C, 14, "angle-arc", arcLayer));
  const marks = {};
  for (const k of ["A", "B", "C", "R", "M", "L", "N", "U", "V"]) marks[k] = mark();
  function setMark(key, vertex, p, q, n, show) {
    marks[key].forEach((a, k) => {
      a.show(show && k < n);
      if (show && k < n) a.set(vertex, p, q, 13 + 3.5 * k);
    });
  }

  const dots = {};
  for (const k of ["S", "M", "R", "L", "N", "U", "V"]) dots[k] = board.point(state.A, "dot dot-" + k, 3.5, markLayer);
  const NAMES = ["A", "B", "C", "T", "S", "M", "R", "L", "N", "U", "V"];
  const labels = {};
  for (const k of NAMES) labels[k] = board.label(state.A, k, "glabel" + (k === "T" ? " t-label" : ""), 0, 0, labelLayer);

  const fmt = (v) => Math.round(v);
  const clampToBoard = (q) => ({
    x: Math.max(4, Math.min(board.viewBox.width - 4, q.x)),
    y: Math.max(4, Math.min(board.viewBox.height - 4, q.y)),
  });
  const handles = {};
  for (const name of ["A", "B", "C", "T"]) {
    handles[name] = board.handle(name, name === "T" ? Core.tPoint(state) : state[name], {
      layer: handleLayer,
      r: 8,
      step: 2,
      shift: 10,
      cls: name === "T" ? "geom-handle t-handle" : "geom-handle",
      label: name === "T" ? "Point T on the symmedian" : `Corner ${name} of the triangle`,
      describe: (p) => `At (${fmt(p.x)}, ${fmt(p.y)}).`,
      clamp: name === "T" ? projectOnSymmedian : clampToBoard,
      onMove: (p) => { state = Core.withPoint(state, name, p); render(); },
    });
  }

  /** T may only slide along the line CS, and stay on the board. */
  function projectOnSymmedian(q) {
    const next = Core.withPoint(state, "T", q);
    const p = Core.tPoint(next);
    const c = clampToBoard(p);
    return (c.x === p.x && c.y === p.y) ? p : Core.tPoint(state);
  }

  /** A label a little way beyond p, away from `from`. */
  function labelAway(key, p, from, gap) {
    const dx = p.x - from.x, dy = p.y - from.y, d = Math.hypot(dx, dy) || 1;
    labels[key].set(p, undefined, (dx / d) * gap - 4, (dy / d) * gap + 5);
  }

  const f1 = (v) => v.toFixed(1);

  function render() {
    const s = state;
    const m = Core.measurements(s);
    const ok = !m.degenerate;
    const g = { x: (s.A.x + s.B.x + s.C.x) / 3, y: (s.A.y + s.B.y + s.C.y) / 3 };

    body.set([s.A, s.B, s.C]);
    [[s.A, s.B], [s.B, s.C], [s.C, s.A]].forEach((e, i) => sides[i].set(e[0], e[1]));
    for (const k of Object.keys(anti)) anti[k].show(ok && (k !== "UV" || s.hint));
    symLine.show(ok);
    for (const k of Object.keys(dots)) dots[k].show(false);
    for (const k of NAMES) labels[k].show(false);
    for (const k of Object.keys(marks)) setMark(k, s.A, s.B, s.C, 0, false);

    for (const name of ["A", "B", "C"]) handles[name].set(s[name]);
    handles.T.show(ok);

    if (ok) {
      // The symmedian runs from C to S, and on to T when T is past either end.
      const ends = [s.C, m.S, m.T].sort((p, q) => (p.x - q.x) || (p.y - q.y));
      const far = Core.distance(ends[0], ends[2]) > 0 ? [ends[0], ends[2]] : [s.C, m.S];
      symLine.set(far[0], far[1]);
      anti.MR.set(m.M, m.R);
      anti.LN.set(m.L, m.N);
      anti.UV.set(m.U, m.V);
      handles.T.set(m.T);

      const pos = { S: m.S, M: m.M, R: m.R, L: m.L, N: m.N, U: m.U, V: m.V };
      for (const k of Object.keys(pos)) {
        if (k === "U" || k === "V") { dots[k].show(s.hint); if (s.hint) dots[k].set(pos[k]); }
        else { dots[k].show(true); dots[k].set(pos[k]); }
      }

      // Equal angles: one arc at B, two at C, three at A, and where an
      // antiparallel cuts off a small triangle (A R M, B N L, C U V).
      setMark("A", s.A, s.B, s.C, 3, true);
      setMark("B", s.B, s.C, s.A, 1, true);
      setMark("C", s.C, s.A, s.B, 2, true);
      setMark("R", m.R, s.A, m.M, 2, true);
      setMark("M", m.M, s.A, m.R, 1, true);
      setMark("N", m.N, s.B, m.L, 2, true);
      setMark("L", m.L, s.B, m.N, 3, true);
      setMark("U", m.U, s.C, m.V, 1, s.hint);
      setMark("V", m.V, s.C, m.U, 3, s.hint);

      if (s.names) {
        for (const k of ["A", "B", "C"]) labelAway(k, s[k], g, 16);
        labelAway("T", m.T, g, 15);
        labelAway("S", m.S, s.C, 15);
        for (const [k, other] of [["M", m.R], ["R", m.M], ["L", m.N], ["N", m.L]]) labelAway(k, m[k], other, 15);
        if (s.hint) { labelAway("U", m.U, m.V, 15); labelAway("V", m.V, m.U, 15); }
        for (const k of NAMES) labels[k].show(k !== "U" && k !== "V" ? true : s.hint);
      }
    } else {
      handles.T.show(false);
    }

    const l = m.len;
    if (!ok) {
      say("A, B and C are in one line: pull a corner away to make a triangle again.");
    } else if (m.allEqual) {
      say(`T is the symmedian point: all three antiparallels are ${f1(l.MR)} long.`);
    } else if (s.hint) {
      say(`MR = ${f1(l.MR)} and LN = ${f1(l.LN)}: equal. TR = ${f1(l.TR)} = TN = ${f1(l.TN)}. The third antiparallel, UV, is ${f1(l.UV)} long and T is its midpoint.`);
    } else {
      say(`MR = ${f1(l.MR)} and LN = ${f1(l.LN)}: equal. TR = ${f1(l.TR)} = TN = ${f1(l.TN)}, and TM = ${f1(l.TM)} = TL = ${f1(l.TL)}.`);
    }

    // The position, for the player's record and the tutor, in board units.
    if (window.Track) window.Track.state({
      A: s.A, B: s.B, C: s.C, t: s.t, T: ok ? m.T : null, names: s.names, hint: s.hint,
    });
  }

  namesBox.addEventListener("change", () => { state = Core.withOptions(state, { names: namesBox.checked }); render(); });
  hintBox.addEventListener("change", () => { state = Core.withOptions(state, { hint: hintBox.checked }); render(); });

  /* Slide T to the symmedian point K, where all three antiparallels are equal. */
  kBtn.addEventListener("click", () => {
    const t = Core.tOfSymmedianPoint(state);
    if (t === null || !Number.isFinite(t)) return;
    state = Object.assign({}, state, { t });
    render();
  });

  function newGame() {
    state = Core.start();
    namesBox.checked = state.names;
    hintBox.checked = state.hint;
    render();
  }
  newBtn.addEventListener("click", newGame);
  document.addEventListener("keydown", (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "r" || e.key === "R") newGame();
  });

  newGame();
})();
