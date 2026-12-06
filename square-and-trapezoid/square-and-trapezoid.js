"use strict";

/*
 * The page for Square, Similarity and Slopes: drawing and input only. The
 * geometry is in square-and-trapezoid-core.js. E is a Geom handle that slides
 * along the line AB; the square itself can be dragged (or moved with the arrow
 * keys) to bring far-off points into view. Three boxes are the applet's: names,
 * statement (the right angle at H) and extra (the proof's dashed lines with L
 * and M). Nothing is won or lost: exploring the picture finishes a play.
 */

(function () {
  const Core = SquareAndTrapezoidCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("newBtn");
  const boxes = {
    names: document.getElementById("namesCheck"),
    statement: document.getElementById("statementCheck"),
    extra: document.getElementById("extraCheck"),
  };

  let state = Core.start();
  let explored = false;

  const MARK = 18; // side of the right-angle corner at H, in board units

  const squareLayer = board.layer("square");
  const lineLayer = board.layer("lines");
  const extraLayer = board.layer("extra");
  const markLayer = board.layer("mark");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const zero = { x: 0, y: 0 };
  const square = board.polygon([zero, zero, zero, zero], "square", squareLayer);
  square.node.setAttribute("tabindex", "0");
  square.node.setAttribute("role", "button");

  // The last two solid lines, DEF and BGH, are the pair the claim is about.
  const solid = [0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
    board.segment(zero, zero, i >= 6 ? "line claim" : "line", lineLayer));
  const dashed = [0, 1, 2, 3, 4].map(() => board.segment(zero, zero, "extra", extraLayer));
  const mark = board.rightAngle(zero, { x: 1, y: 0 }, { x: 0, y: 1 }, MARK, "mark", markLayer);

  const NAMES = ["A", "B", "C", "D", "E", "F", "G", "H", "L", "M"];
  const dots = {}, labels = {};
  NAMES.forEach((n) => {
    if (n !== "E") dots[n] = board.point(zero, "dot", 4.5, dotLayer);
    labels[n] = board.label(zero, n, "point-label", 0, 0, labelLayer);
  });

  const handle = board.handle("E", Core.points(state).E, {
    r: 10, step: 1, shift: 12, layer: handleLayer,
    label: "Point E. Drag it along the line AB, or use the left and right arrow keys",
    clamp: (q) => Core.points(Core.dragE(state, q.x)).E,
    onMove: (q) => {
      state = Core.dragE(state, q.x);
      explored = true;
      render();
    },
  });

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ---- label placement: the roomiest of sixteen spots around each point ---- */

  function toSegment(q, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
    const t = len ? Geom.clamp(((q.x - a.x) * dx + (q.y - a.y) * dy) / len, 0, 1) : 0;
    return Math.hypot(q.x - a.x - t * dx, q.y - a.y - t * dy);
  }

  function placeLabels(p, segs, shown, avoid) {
    const taken = avoid.slice();
    const centre = Geom.midpoint(p.A, p.C);
    NAMES.forEach((n) => {
      const at = p[n];
      if (!shown(n)) { labels[n].show(false); return; }
      let best = null, score = -Infinity;
      const away = Math.atan2(at.y - centre.y, at.x - centre.x);
      for (const radius of [19, 28]) {
        for (let i = 0; i < 16; i++) {
          const a = away + (i * Math.PI) / 8;
          const q = Geom.pointOnCircle(at, radius, a);
          if (q.x < 10 || q.x > Core.WIDTH - 10 || q.y < 12 || q.y > Core.HEIGHT - 12) continue;
          let room = 14;
          segs.forEach((s) => { room = Math.min(room, toSegment(q, s[0], s[1])); });
          NAMES.forEach((m) => {
            if (m !== n && shown(m)) room = Math.min(room, Geom.distance(q, p[m]) - (m === "E" ? 12 : 7));
          });
          taken.forEach((t) => { room = Math.min(room, Geom.distance(q, t) - 7); });
          // Prefer close, and pointing away from the middle of the square.
          const value = room + Math.cos(a - away) * 1.5 - (radius > 19 ? 3 : 0);
          if (value > score) { score = value; best = q; }
        }
      }
      if (!best) { labels[n].show(false); return; }
      taken.push(best);
      labels[n].set(best, n).show(true);
    });
  }

  function render() {
    const p = Core.points(state);

    square.set([p.A, p.B, p.C, p.D]);
    square.node.setAttribute("aria-label",
      "The square ABCD, with its corner A at " + Math.round(p.A.x) + ", " + Math.round(p.A.y) +
      ". Drag it, or use the arrow keys, to move the whole picture.");

    const drawn = [];
    Core.segments(state).forEach((seg, i) => {
      solid[i].show(!!seg);
      if (seg) { solid[i].set(seg[0], seg[1]); drawn.push(seg); }
    });

    const extras = state.extra ? Core.extraSegments(state) : [];
    dashed.forEach((line, i) => {
      const pair = extras[i];
      line.show(!!pair);
      if (pair) {
        const seg = [p[pair[0]], p[pair[1]]];
        line.set(seg[0], seg[1]);
        drawn.push(seg);
      }
    });

    const marked = state.statement && Core.canMark(state);
    mark.show(marked);
    const avoid = []; // places the labels should leave free
    if (marked) {
      const size = Math.min(MARK, Geom.distance(p.H, p.B), Geom.distance(p.H, p.E));
      mark.set(p.H, p.B, p.E, size);
      const u = Geom.lerp(p.H, p.B, size / Geom.distance(p.H, p.B));
      const w = Geom.lerp(p.H, p.E, size / Geom.distance(p.H, p.E));
      avoid.push({ x: u.x + w.x - p.H.x, y: u.y + w.y - p.H.y });
    }

    const exists = (n) => !!p[n] && (state.extra || (n !== "L" && n !== "M")) &&
      p[n].x >= 0 && p[n].x <= Core.WIDTH && p[n].y >= 0 && p[n].y <= Core.HEIGHT;
    Object.keys(dots).forEach((n) => {
      dots[n].show(exists(n));
      if (exists(n)) dots[n].set(p[n]);
    });
    handle.set(p.E);
    placeLabels(p, drawn, (n) => state.names && exists(n), avoid);

    Core.OPTIONS.forEach((n) => { boxes[n].checked = state[n]; });

    say(Core.describe(state), explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function moveSquare(dx, dy) {
    state = Core.moveSquare(state, dx, dy);
    explored = true;
    render();
  }

  let dragFrom = null;
  square.node.addEventListener("pointerdown", (e) => {
    dragFrom = board.toLocal(e.clientX, e.clientY);
    square.node.setPointerCapture(e.pointerId);
    square.node.focus();
    e.preventDefault();
  });
  square.node.addEventListener("pointermove", (e) => {
    if (!dragFrom) return;
    const q = board.toLocal(e.clientX, e.clientY);
    const before = state;
    moveSquare(q.x - dragFrom.x, q.y - dragFrom.y);
    // Keep the grip where the square really went, so it stays under the finger.
    dragFrom = { x: dragFrom.x + state.x - before.x, y: dragFrom.y + state.y - before.y };
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) =>
    square.node.addEventListener(type, () => { dragFrom = null; }));
  square.node.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const s = e.shiftKey ? 20 : 4;
    moveSquare(d[0] * s, d[1] * s);
  });

  Core.OPTIONS.forEach((n) => {
    boxes[n].addEventListener("change", () => {
      state = Core.option(state, n, boxes[n].checked);
      explored = true;
      render();
    });
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    explored = false;
    render();
  });

  board.onTheme(render);
  render();
})();
