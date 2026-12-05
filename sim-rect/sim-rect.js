"use strict";

/*
 * The page for Similar Rectangles: drawing and input only; the geometry lives
 * in sim-rect-core.js. The stage is a 600x390 SVG with the big rectangle in the
 * middle, the blue copy on top of it, eight draggable corners and the common
 * point P. The slider and the two checkboxes are the applet's scrollbar,
 * "Show circles" and "Extend lines"; Reset puts the opening picture back.
 *
 * Everything is made once and then moved on each redraw, so a handle keeps
 * keyboard focus. All colours are classes styled from the site's tokens.
 */

(function () {
  const Core = SimRectCore;
  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const statusEl = document.getElementById("status");
  const readoutEl = document.getElementById("readout");
  const slider = document.getElementById("kRange");
  const kOut = document.getElementById("kOut");
  const circlesBox = document.getElementById("circlesBox");
  const linesBox = document.getElementById("linesBox");
  const resetBtn = document.getElementById("resetBtn");

  const DEG = Math.PI / 180;
  const REACH = 2000; // longest piece of a line towards a far-away P
  let state = Core.start();

  /* Layers, back to front. */
  const longLayer = board.layer("long");
  const sheetLayer = board.layer("sheet");
  const circleLayer = board.layer("circles");
  const rayLayer = board.layer("rays");
  const sideLayer = board.layer("sides");
  const dotLayer = board.layer("dot");
  const handleLayer = board.layer("handles");

  const each = (fn) => [0, 1, 2, 3].map(fn);
  const O = Core.O;

  const longLines = Array.from({ length: 8 }, () => board.segment(O, O, "long", longLayer));
  const sheet = board.polygon(Core.smallCorners(state), "sheet", sheetLayer);
  const circles = each((i) => board.circle(O, 1, "ring c" + i, circleLayer));
  const toBig = each((i) => board.segment(O, O, "ray c" + i, rayLayer));
  const toSmall = each((i) => board.segment(O, O, "ray c" + i, rayLayer));
  const bigSides = each(() => board.segment(O, O, "side", sideLayer));
  const dot = board.point(O, "common", 7, dotLayer);

  const clampToBoard = (p) => ({
    x: Math.max(Core.EDGE, Math.min(Core.VIEW.width - Core.EDGE, p.x)),
    y: Math.max(Core.EDGE, Math.min(Core.VIEW.height - Core.EDGE, p.y)),
  });
  const where = (p) => `Now at ${Math.round(p.x)} across, ${Math.round(p.y)} down`;

  // The copy's corners are made first so that the big ones sit on top, as the
  // applet tries the big corners first.
  const smallHandles = each((i) => board.handle("small" + i, Core.smallCorners(state)[i], {
    r: 11, layer: handleLayer, cls: "geom-handle small",
    label: `Corner ${Core.NAMES[i]}' of the blue copy. Drag it, or use the arrow keys, to turn the copy`,
    describe: where,
    onMove: (p) => { state = Core.turnSmall(state, i, p); render(); },
  }));
  const bigHandles = each((i) => board.handle("big" + i, Core.bigCorners(state)[i], {
    r: 11, step: 5, shift: 20, layer: handleLayer, cls: "geom-handle big", clamp: clampToBoard,
    label: `Corner ${Core.NAMES[i]} of the big rectangle. Drag it, or use the arrow keys, to reshape both`,
    describe: where,
    onMove: (p) => { state = Core.dragBig(state, i, p); render(); },
  }));

  // On a corner of the copy the arrow keys turn it: a straight step would only
  // be pulled back onto the circle the corner rides on.
  const TURN = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
  svg.addEventListener("keydown", (e) => {
    if (!TURN[e.key] || !smallHandles.some((h) => h.node === e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    state = Core.rotate(state, TURN[e.key] * (e.shiftKey ? 15 : 1) * DEG);
    render();
  }, true);

  /* The blue rectangle itself slides. */
  const sheetEl = sheet.node;
  sheetEl.setAttribute("tabindex", "0");
  sheetEl.setAttribute("role", "button");
  let grab = null;
  sheetEl.addEventListener("pointerdown", (e) => {
    const p = board.toLocal(e.clientX, e.clientY);
    grab = { id: e.pointerId, dx: state.x - p.x, dy: state.y - p.y };
    sheetEl.setPointerCapture(e.pointerId);
    sheetEl.focus();
    e.preventDefault();
  });
  sheetEl.addEventListener("pointermove", (e) => {
    if (!grab || grab.id !== e.pointerId) return;
    const p = board.toLocal(e.clientX, e.clientY);
    state = Core.moveSmall(state, { x: p.x + grab.dx, y: p.y + grab.dy });
    render();
  });
  const drop = () => { grab = null; };
  sheetEl.addEventListener("pointerup", drop);
  sheetEl.addEventListener("pointercancel", drop);
  sheetEl.addEventListener("lostpointercapture", drop);
  const SLIDE = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  sheetEl.addEventListener("keydown", (e) => {
    const d = SLIDE[e.key];
    if (!d) return;
    e.preventDefault();
    const s = e.shiftKey ? 20 : 5;
    state = Core.moveSmall(state, { x: state.x + d[0] * s, y: state.y + d[1] * s });
    render();
  });

  /** The status line doubles as the record's "demo explored" signal. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function turnWords() {
    const a = Math.abs(state.theta) / DEG;
    const way = state.theta > 0 ? "clockwise" : "anticlockwise";
    if (a > 179.5) return "almost half way round";
    if (a < 0.5) return "by less than 1°";
    return `${Math.round(a)}° ${way}`;
  }

  /** The picture in words. */
  function describe(d) {
    if (d.kind === "identity") {
      return "The copy lies exactly on the big rectangle: every point is on its own twin.";
    }
    if (d.kind === "translation") {
      return "Same size and the same way up, only shifted: no point is on its own twin, so there is no P.";
    }
    const equal = Math.abs(d.ratio - 1) < 1e-9;
    let text;
    if (d.exact && !d.halfTurned) {
      text = "Sides are parallel: P is where the lines through matching corners all meet.";
    } else if (d.exact && equal) {
      text = "Same size, turned half way round: P is the centre of the half-turn.";
    } else if (d.exact) {
      text = "The copy is upside down with parallel sides: P is between each corner and its twin.";
    } else if (d.parallel) {
      text = "Sides are parallel to within one unit, so the circles are left out.";
    } else if (equal) {
      text = `Same size, turned ${turnWords()}: turning about P carries one onto the other.`;
    } else {
      text = `Copy turned ${turnWords()}: turning and resizing about P makes it from the big one.`;
    }
    if (!d.onBoard) return text + " P is far off the picture.";
    if (d.nested && d.ratio < 1) return text + " The copy is wholly inside, and so is P.";
    return text + (d.pointInside ? " P is inside both rectangles." : " P is outside both rectangles.");
  }

  /** The end of the piece from a corner towards P, kept to a drawable length. */
  function towards(from, p) {
    const n = Core.dist(from, p);
    if (n <= REACH) return p;
    return { x: from.x + ((p.x - from.x) * REACH) / n, y: from.y + ((p.y - from.y) * REACH) / n };
  }

  function render() {
    const d = Core.compute(state);

    sheet.set(d.small);
    sheetEl.setAttribute("aria-label",
      `The blue copy, centred at ${Math.round(state.x)} across, ${Math.round(state.y)} down. Drag it, or use the arrow keys, to slide it.`);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      bigSides[i].set(d.big[i], d.big[j]);
      [d.big, d.small].forEach((q, n) => {
        const ends = Core.clipLine(q[i], q[j]);
        const line = longLines[4 * n + i];
        if (ends) line.set(ends[0], ends[1]);
        line.show(state.extendLines && !!ends);
      });
      toBig[i].show(!!d.point);
      toSmall[i].show(!!d.point);
      if (d.point) {
        toBig[i].set(d.big[i], towards(d.big[i], d.point));
        toSmall[i].set(d.small[i], towards(d.small[i], d.point));
      }
      const c = d.circles && d.circles[i];
      const drawable = state.showCircles && !!c && c.r < 1e5;
      if (drawable) circles[i].set(c, c.r);
      circles[i].show(drawable);
      bigHandles[i].set(d.big[i]);
      smallHandles[i].set(d.small[i]);
    }
    if (d.point && d.onBoard) dot.set(d.point);
    dot.show(!!d.point && d.onBoard);

    slider.value = String(state.k);
    kOut.textContent = (state.k / 100).toFixed(2);
    slider.setAttribute("aria-valuetext", `${(state.k / 100).toFixed(2)} of the big rectangle`);
    circlesBox.checked = state.showCircles;
    linesBox.checked = state.extendLines;

    let note = `The copy is ${d.ratio.toFixed(2)} times the size of the big rectangle.`;
    if (state.showCircles && !d.circles) {
      note += d.point ? " No circles while the sides are parallel." : " No circles without a P.";
    }
    readoutEl.textContent = note;

    say(describe(d), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        w: state.w, h: state.h, x: state.x, y: state.y, r: state.r, theta: state.theta,
        k: state.k, showCircles: state.showCircles, extendLines: state.extendLines,
        explored: state.explored, moves: state.moves,
        ratio: d.ratio, kind: d.kind, point: d.point,
      });
    }
  }

  slider.addEventListener("input", () => {
    state = Core.setK(state, Number(slider.value));
    render();
  });
  circlesBox.addEventListener("change", () => {
    state = Core.withOption(state, "showCircles", circlesBox.checked);
    render();
  });
  linesBox.addEventListener("change", () => {
    state = Core.withOption(state, "extendLines", linesBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    const { explored, moves } = state;
    state = { ...Core.start(), explored, moves };
    render();
  });

  board.onTheme(render);
  render();
})();
