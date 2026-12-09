"use strict";

/*
 * Triangle Rectangle: drawing and input only; the geometry is in
 * triangle-rectangle-core.js. One SVG board (400 x 300, as the applet's
 * canvas): the triangle with its three draggable corners (drag the inside to
 * slide the whole triangle), the midline and the cuts, and the rectangle that
 * the pieces fill. The two check boxes are the applet's "Colorful" and "hint".
 */

(function () {
  const Core = TriangleRectangleCore;
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const colorBox = document.getElementById("colorBox");
  const hintBox = document.getElementById("hintBox");

  const board = Geom.board(document.getElementById("board"));
  const fillLayer = board.layer("fills");
  const lineLayer = board.layer("lines");
  const tickLayer = board.layer("ticks");
  const bodyLayer = board.layer("body");
  const handleLayer = board.layer("handles");

  let state = Core.start();

  const fillEls = Array.from({ length: 5 }, () => board.polygon([{ x: 0, y: 0 }], "piece", fillLayer));
  const lineEls = Array.from({ length: 6 }, () => board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "cut-line", lineLayer));
  const tickEls = Array.from({ length: 10 }, () => board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "tick", tickLayer));
  const body = board.polygon([{ x: 0, y: 0 }], "body", bodyLayer);

  const NAMES = ["A", "B", "C"];
  const handles = NAMES.map((name, i) =>
    board.handle(name, state[name], {
      r: 9,
      step: 4,
      shift: 14,
      cls: "geom-handle",
      layer: handleLayer,
      label: "Corner " + name,
      describe: (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y),
      onMove: (p) => {
        state = Core.withVertex(state, i, p);
        render();
      },
    })
  );

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Short strokes across a segment's middle: n of them mark equal halves. */
  function ticksFor(a, b, n, out) {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
    for (let k = 0; k < n; k++) {
      const s = (k - (n - 1) / 2) * 5;
      const cx = mx + ux * s, cy = my + uy * s;
      out.push([{ x: cx - uy * 5, y: cy + ux * 5 }, { x: cx + uy * 5, y: cy - ux * 5 }]);
    }
  }

  const ROLE_NOTE = {
    1: "Cut the cap along the altitude from the apex and turn each half about a midpoint.",
    2: "Keep the cap whole and turn it about the left midpoint; slide the small right triangle across.",
    3: "Keep the cap whole and turn it about the right midpoint; slide the small right triangle across.",
  };

  function render() {
    const g = Core.compute(state);
    handles.forEach((h, i) => h.set(state[NAMES[i]]));
    body.set([state.A, state.B, state.C]);

    // Pieces, only when "Colorful" is on.
    fillEls.forEach((el, i) => {
      const f = state.colorful && g.fills[i];
      el.show(!!f);
      if (f) {
        el.set(f.pts);
        el.node.setAttribute("class", "piece piece-" + f.color);
      }
    });
    lineEls.forEach((el, i) => {
      const l = g.lines[i];
      el.show(!!l);
      if (l) {
        el.set(l.a, l.b);
        el.node.setAttribute("class", "cut-line " + (l.kind === "cut" ? "is-cut" : "is-ink"));
      }
    });

    // Hint: two ticks on A-Ma and Ma-C, three on B-Mb and Mb-C.
    const ticks = [];
    if (state.hint && g.plan) {
      ticksFor(g.A, g.Ma, 2, ticks); ticksFor(g.Ma, g.C, 2, ticks);
      ticksFor(g.B, g.Mb, 3, ticks); ticksFor(g.Mb, g.C, 3, ticks);
    }
    tickEls.forEach((el, i) => {
      el.show(!!ticks[i]);
      if (ticks[i]) el.set(ticks[i][0], ticks[i][1]);
    });

    colorBox.checked = state.colorful;
    hintBox.checked = state.hint;

    const s = Core.summary(state);
    if (!s) {
      say("The three corners are in a line: there is no triangle to cut.");
    } else {
      const aT = Math.round(s.triangleArea), aR = Math.round(s.rectangleArea);
      say(
        "The triangle has area " + aT + " and the rectangle has area " + aR + ". " +
        ROLE_NOTE[s.plan] +
        (s.tiles ? "" : " For this obtuse triangle the applet's choice of base fails: a piece sticks out, so the pieces do not fill the rectangle. Try making the triangle less lopsided.")
      );
    }
    if (window.Track) window.Track.state(state);
  }

  // Dragging inside the triangle slides all three corners together.
  let grab = null;
  const svg = board.root;
  body.node.addEventListener("pointerdown", (e) => {
    grab = board.toLocal(e.clientX, e.clientY);
    svg.setPointerCapture && svg.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  svg.addEventListener("pointermove", (e) => {
    if (!grab) return;
    const q = board.toLocal(e.clientX, e.clientY);
    state = Core.withShift(state, q.x - grab.x, q.y - grab.y);
    grab = q;
    render();
  });
  const drop = () => { grab = null; };
  svg.addEventListener("pointerup", drop);
  svg.addEventListener("pointercancel", drop);

  colorBox.addEventListener("change", () => { state = Core.withColorful(state, colorBox.checked); render(); });
  hintBox.addEventListener("change", () => { state = Core.withHint(state, hintBox.checked); render(); });
  newBtn.addEventListener("click", () => {
    state = { ...Core.start(), colorful: state.colorful, hint: state.hint };
    render();
    handles[0].node.focus();
  });

  render();
})();
