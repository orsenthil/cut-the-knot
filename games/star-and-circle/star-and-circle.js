"use strict";

/*
 * Star And Circle: drawing and input only; the geometry is in
 * star-and-circle-core.js. One SVG board: the five star lines, the five tip
 * circles, the five second points and the circle through them, with the five
 * tips as draggable, focusable handles on top.
 */

(function () {
  const Core = StarAndCircleCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const sixBox = document.getElementById("sixBox");

  let state = Core.start();

  /* Layers, back to front. */
  const circleLayer = board.layer("circles");
  const lineLayer = board.layer("lines");
  const sixLayer = board.layer("six");
  const dotLayer = board.layer("dots");
  const handleLayer = board.layer("handles");

  const origin = { x: 0, y: 0 };
  const make = (n, fn) => Array.from({ length: n }, fn);
  const circles = make(5, () => board.circle(origin, 1, "tip-circle", circleLayer));
  const sides = make(5, () => board.segment(origin, origin, "side", lineLayer));
  const extensions = make(10, () => board.segment(origin, origin, "extension", lineLayer));
  const sixCircle = board.circle(origin, 1, "six", sixLayer);
  const sixLine = board.line(origin, { x: 1, y: 0 }, "six", sixLayer);
  const corners = make(5, () => board.point(origin, "corner", 3, dotLayer));
  const others = make(5, () => board.point(origin, "other", 5.5, dotLayer));

  const handles = state.points.map((p, i) => board.handle("tip " + (i + 1), p, {
    r: 9, step: 2, shift: 12, layer: handleLayer,
    label: "Star tip " + (i + 1) + ". Drag it, or focus it and use the arrow keys to move it.",
    clamp: (q) => Core.clampPoint(q),
    onMove: (q) => {
      const next = Core.movePoint(state, i, q);
      if (next) state = next;
      render();
    },
  }));

  /** The shared status line; "done" is how the record sees a finished demo. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);
    const showSix = sixBox.checked;

    g.circles.forEach((c, i) => {
      if (c) circles[i].set(c.c, c.r);
      circles[i].show(Boolean(c));
    });

    let used = 0;
    Core.starLines(state, g).forEach((l, k) => {
      sides[k].set(l.a, l.b);
      for (const [a, b] of l.extensions) extensions[used++].set(a, b).show(true);
    });
    for (; used < extensions.length; used++) extensions[used].show(false);

    for (let i = 0; i < 5; i++) {
      if (g.inner[i]) corners[i].set(g.inner[i]);
      corners[i].show(Boolean(g.inner[i]));
      if (g.others[i]) others[i].set(g.others[i]);
      others[i].show(Boolean(g.others[i]));
      handles[i].set(state.points[i]);
    }

    const six = g.six;
    if (six.circle) sixCircle.set(six.circle.c, six.circle.r);
    sixCircle.show(showSix && six.kind === "circle");
    if (six.line) sixLine.set(six.line[0], six.line[1]);
    sixLine.show(showSix && six.kind === "line");

    say(Core.describe(state, showSix), Core.result(state));

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        points: state.points,
        explored: state.explored,
        sixShown: showSix,
        corners: g.inner,
        circles: g.circles,
        others: g.others,
        six: { kind: six.kind, circle: six.circle },
        commonStar: g.common,
      });
    }
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    sixBox.checked = true;
    render();
  });
  sixBox.addEventListener("change", render);

  board.onTheme(render);
  render();
})();
