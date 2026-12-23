"use strict";

/*
 * The page for Poncelet Theorem: drawing and input only; the construction
 * lives in poncelet-core.js. Two polygons are inscribed in one circle. The
 * filled dots are corners of the first polygon, the rings corners of the
 * second, and every dot is a focusable handle that can be dragged or moved
 * with the arrow keys along the circle.
 *
 * With "Auto update" on (as in the applet), dragging a corner rebuilds the
 * rest of that polygon so its sides stay parallel to the other polygon's.
 * With it off, one corner of the other polygon follows instead. There is no
 * win or loss; the picture counts as explored once a corner has been moved,
 * and the status line reports how many pairs of sides are parallel.
 */

(() => {
  const Core = PonceletCore;
  const statusEl = document.getElementById("status");
  const nEl = document.getElementById("n");
  const nOut = document.getElementById("nValue");
  const autoEl = document.getElementById("auto");
  const resetEl = document.getElementById("resetBtn");
  const board = Geom.board("board");

  const layers = {
    circle: board.layer("circle"),
    second: board.layer("second"),
    first: board.layer("first"),
    rings: board.layer("rings"),
    dots: board.layer("dots"),
  };

  let state = Core.start();
  let explored = false;
  const circleShape = board.circle(state.circle, state.circle.r, "circle", layers.circle);
  let polyA = null, polyB = null;
  let handlesA = [], handlesB = [];

  /** Status line and the "done" marker the progress tracker reads. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const round = (p) => ({ x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 });

  function statusText(sum, note) {
    const n = sum.n;
    let text;
    if (sum.parallel === n) {
      text = `All ${n} pairs of matching sides are parallel.`;
      if (explored && n % 2 === 0) {
        text += " That is the theorem: with an even number of sides the remaining pair is parallel too.";
      }
    } else {
      text = `${sum.parallel} of ${n} pairs of matching sides are parallel.`;
      if (sum.equalOnly) {
        text += ` ${sum.equalOnly} pair${sum.equalOnly > 1 ? "s" : ""} `
          + `${sum.equalOnly > 1 ? "have" : "has"} equal lengths but `
          + `${sum.equalOnly > 1 ? "are" : "is"} not parallel.`;
      }
      if (sum.broken) {
        text += ` ${sum.broken} pair${sum.broken > 1 ? "s" : ""} `
          + `${sum.broken > 1 ? "are" : "is"} neither parallel nor equal.`;
      }
      if (explored && n % 2 === 1 && sum.equalOnly === 1 && sum.broken === 0) {
        text += " That is the theorem: with an odd number of sides the remaining pair is equal, not parallel.";
      }
    }
    if (!explored) text += " Drag a dot to move a corner.";
    return note ? text + " " + note : text;
  }

  function render(note) {
    circleShape.set(state.circle, state.circle.r);
    if (polyA) polyA.set(state.points);
    if (polyB) polyB.set(state.second);
    for (let i = 0; i < state.n; i++) {
      handlesA[i].set(state.points[i]);
      handlesB[i].set(state.second[i]);
    }
    const sum = Core.summary(state);
    say(statusText(sum, note), explored ? "done" : undefined);
    if (window.Track) {
      window.Track.state({
        n: state.n,
        auto: state.auto,
        points: state.points.map(round),
        second: state.second.map(round),
      });
    }
  }

  const describe = (p) => {
    const deg = Math.round((Core.angle(p, state.circle) * 180) / Math.PI);
    return `At ${deg} degrees round the circle.`;
  };
  const clampHandle = (q) => Core.clampToCircle(state.circle, q);

  function onMove(point, name) {
    const which = name[0] === "A" ? "points" : "second";
    const index = Number(name.slice(1)) - 1;
    const next = Core.drag(state, which, index, point);
    if (!next) return;
    state = next;
    explored = true;
    render();
  }

  /** Rebuild the polygons and their 2N handles for the current n. */
  function build() {
    for (const name of ["second", "first", "rings", "dots"]) board.clear(layers[name]);
    polyB = board.polygon(state.second, "poly-b", layers.second);
    polyA = board.polygon(state.points, "poly-a", layers.first);
    const spacing = (2 * Math.PI * state.circle.r) / state.n;
    const ringR = Math.max(8, Math.min(20, spacing * 0.44));
    const dotR = Math.max(3.5, Math.min(8, ringR * 0.5));
    handlesA = [];
    handlesB = [];
    for (let i = 0; i < state.n; i++) {
      handlesB.push(board.handle(`B${i + 1}`, state.second[i], {
        r: ringR,
        step: 4,
        shift: 5,
        cls: "geom-handle ring-b",
        layer: layers.rings,
        label: `Second polygon corner ${i + 1} of ${state.n}. Drag it, or focus it and use the arrow keys`,
        describe,
        clamp: clampHandle,
        onMove,
      }));
      handlesA.push(board.handle(`A${i + 1}`, state.points[i], {
        r: dotR,
        step: 4,
        shift: 5,
        cls: "geom-handle dot-a",
        layer: layers.dots,
        label: `First polygon corner ${i + 1} of ${state.n}. Drag it, or focus it and use the arrow keys`,
        describe,
        clamp: clampHandle,
        onMove,
      }));
    }
  }

  nEl.addEventListener("input", () => {
    state = Core.setN(state, Number(nEl.value));
    nOut.textContent = String(state.n);
    build();
    render();
  });

  autoEl.addEventListener("change", () => {
    state = Core.setAuto(state, autoEl.checked);
    render(autoEl.checked
      ? "Auto update is on: the polygon you drag reshapes."
      : "Auto update is off: one corner of the other polygon follows.");
  });

  resetEl.addEventListener("click", () => {
    state = Core.start({ n: state.n, auto: state.auto, circle: state.circle });
    build();
    render("Reset: both polygons are regular again.");
  });

  build();
  render();
})();
