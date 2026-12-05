"use strict";

/*
 * Shadow — the page for Bogomolny's "Balls and Shadows Illusion". Drawing and
 * input only: all the geometry lives in shadow-core.js, which copies the
 * applet's Draw() exactly (integer-rounded tiles, balls and shadow ovals).
 *
 * The one control in the Java applet is a 0..50 scrollbar that moves only the
 * shadows. Here that scrollbar is a Geom handle on a vertical track, mirrored
 * by a native range input and a number box so a keyboard or screen-reader
 * player has the same control. The floor tiles and the three guide lines can
 * be switched off, which only changes what is drawn, never the puzzle.
 */

(function () {
  const Core = ShadowCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const moveRange = document.getElementById("moveRange");
  const moveNum = document.getElementById("moveNum");
  const minusBtn = document.getElementById("minusBtn");
  const plusBtn = document.getElementById("plusBtn");
  const newBtn = document.getElementById("newBtn");
  const floorBox = document.getElementById("floorBox");
  const guidesBox = document.getElementById("guidesBox");

  let state = Core.start({});

  /** The shared status line. "done" is how a demo's finished play is recorded. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Layers, created in paint order: floor, strip, guides, shadows, balls,
     slider track, and finally the focusable handle on top. */
  const floorLayer = board.layer("floor");
  const stripLayer = board.layer("strip");
  const guidesLayer = board.layer("guides");
  const shadowsLayer = board.layer("shadows");
  const ballsLayer = board.layer("balls");
  const trackLayer = board.layer("track");
  const handleLayer = board.layer("handles");

  /* The elements are made once and only their attributes change on a redraw,
     so the handle keeps keyboard focus while the shadows slide. */
  const tiles = [];
  for (let i = 0; i < Core.ROWS * Core.COLS; i++) {
    tiles.push(board.polygon([{ x: 0, y: 0 }], "tile-a", floorLayer));
  }
  const strip = board.el("rect", null, "strip", stripLayer);
  const guides = [0, 1, 2].map(() => board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "guide", guidesLayer));
  const shadowOvals = [0, 1, 2, 3].map(() => board.el("ellipse", null, "shadow", shadowsLayer));
  const ballOvals = [0, 1, 2, 3].map(() => board.el("ellipse", null, "ball", ballsLayer));

  const top = Core.sliderPoint(0);
  const bottom = Core.sliderPoint(Core.MAX_MOVE);
  board.segment(top, bottom, "track", trackLayer);
  for (let m = 0; m <= Core.MAX_MOVE; m += 10) {
    const q = Core.sliderPoint(m);
    board.segment({ x: q.x - 8, y: q.y }, { x: q.x + 8, y: q.y }, "tick", trackLayer);
  }

  function attrs(node, values) {
    for (const k in values) node.setAttribute(k, values[k]);
  }

  /** An applet fillOval(x,y,w,h) bounding box becomes an SVG ellipse. */
  function oval(node, e) {
    attrs(node, {
      cx: e.x + e.width / 2,
      cy: e.y + e.height / 2,
      rx: e.width / 2,
      ry: e.height / 2,
    });
  }

  /** Words for the slider's three telling positions, and everything between. */
  function describe(move) {
    if (move === 0) {
      return "Slider 0 of 50. Each shadow touches its own ball, so the four balls look as if they sit on the floor.";
    }
    if (move === Core.GROUND_MOVE) {
      return "Slider 30 of 50. All four shadows line up on one line and the balls look suspended at different heights.";
    }
    if (move === Core.MAX_MOVE) {
      return "Slider 50 of 50. The higher balls' shadows have sunk past that line; their gaps are the biggest.";
    }
    return "Slider " + move + " of 50. Only the shadows move; the balls stay exactly where they are.";
  }

  function render() {
    const p = Core.picture(state);

    let k = 0;
    for (const row of p.rows) {
      for (const t of row.tiles) {
        tiles[k].set(t.points);
        tiles[k].node.setAttribute("class", t.color === "pink" ? "tile-a" : "tile-b");
        k++;
      }
    }
    attrs(strip, p.strip);
    p.guides.forEach((g, i) => guides[i].set(g.a, g.b));
    p.balls.forEach((b, i) => {
      oval(shadowOvals[i], b.shadow);
      oval(ballOvals[i], b.ball);
    });
    slider.set(Core.sliderPoint(state.move));

    moveRange.value = String(state.move);
    moveNum.value = String(state.move);

    const finished = Core.result(state) === "done";
    say(
      describe(state.move) +
        (finished ? " You have seen both ends and the middle — exploration complete." : ""),
      finished ? "done" : null,
    );

    // Plain data, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        move: state.move,
        visited: state.visited.slice(),
        gaps: p.balls.map((b) => b.separation),
      });
    }
  }

  /* The scrollbar thumb: a focusable, draggable Geom handle. Dragging or
     arrow-key movement is snapped back onto the 0..50 integer values. */
  const slider = board.handle("Shadow slider", Core.sliderPoint(state.move), {
    r: 11,
    step: 4.4,          // 220 board units over 50 slider values
    shift: 22,          // five values at a time with Shift
    cls: "geom-handle",
    layer: handleLayer,
    label: "Shadow slider. Drag it, or focus it and use the arrow keys to move the shadows.",
    describe: (p) => "Value " + Core.sliderMove(p) + " of 50.",
    clamp: (q) => Core.sliderPoint(Core.sliderMove(q)),
    onMove: (p) => { state = Core.withMove(state, Core.sliderMove(p)); render(); },
  });

  /** Every input goes through the core so clamping lives in one place. */
  function setMove(raw) {
    state = Core.withMove(state, raw);
    render();
  }

  minusBtn.addEventListener("click", () => setMove(state.move - 1));
  plusBtn.addEventListener("click", () => setMove(state.move + 1));
  moveRange.addEventListener("input", () => setMove(Number(moveRange.value)));
  moveNum.addEventListener("change", () => {
    const v = Number(moveNum.value);
    if (Number.isFinite(v)) setMove(v);
    else render();
  });
  newBtn.addEventListener("click", () => { state = Core.start({}); render(); });
  document.querySelectorAll("[data-move]").forEach((btn) => {
    btn.addEventListener("click", () => setMove(Number(btn.dataset.move)));
  });
  floorBox.addEventListener("change", () => {
    floorLayer.style.display = floorBox.checked ? "" : "none";
  });
  guidesBox.addEventListener("change", () => {
    guidesLayer.style.display = guidesBox.checked ? "" : "none";
  });

  board.onTheme(render);
  render();
})();
