"use strict";

/*
 * The page for PythInPara: drawing and input only; all geometry is in
 * pyth-in-para-core.js. Six focusable handles move the outer corners and the
 * two points A and B on the sides; the other points and the two pieces are
 * redrawn from the core every time. Step 0 to Step 4 repeat the applet's five
 * proof buttons, Show names repeats its checkbox, and Reset repeats its Reset.
 * There is no win or loss: the first change counts as explored.
 */

(function () {
  const Core = PythInParaCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const namesChk = document.getElementById("namesChk");
  const stepBtns = [0, 1, 2, 3, 4].map((k) => document.getElementById("step" + k + "Btn"));
  const resetBtn = document.getElementById("resetBtn");

  const layers = {
    guides: board.layer("guides"),
    pieces: board.layer("pieces"),
    outer: board.layer("outer"),
    inner: board.layer("inner"),
    slide: board.layer("slide"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** Status line and "done" marker for the player's record, in one place. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const empty = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];
  const shape = {
    qayk: board.polygon(empty, "piece piece-a", layers.pieces),
    bnsy: board.polygon(empty, "piece piece-b", layers.pieces),
    outer: board.polygon(empty, "outer-border", layers.outer),
    inner: board.polygon(empty, "inner-border", layers.inner),
    from: board.polygon(empty, "slide-from", layers.slide),
    to: board.polygon(empty, "slide-to", layers.slide),
    fixed: board.polygon(empty, "slide-fixed", layers.slide),
  };

  // The applets' Step 0 extends these helpers before sliding any parallelogram.
  const guideSpecs = [
    ["A", "K"], ["A", "W"], ["C", "F"], ["D", "E"], ["N", "Q"], ["M", "P"],
  ];
  const guides = guideSpecs.map(([a, b]) => board.line(state.points.Mm, state.points.Nm, "guide", layers.guides));

  const dotNames = Core.POINT_NAMES.filter((n) => !["M", "N", "P", "Q", "A", "B"].includes(n));
  const dots = {};
  for (const name of dotNames) dots[name] = board.point(state.points.Mm, "construction-dot", 3.5, layers.dots);

  const labelOffsets = {
    M: [-16, 16], N: [6, 16], P: [6, -8], Q: [-16, -8],
    A: [-17, -8], B: [-6, 18], C: [8, -8], D: [8, 18],
    E: [-16, 16], F: [6, 16], H: [6, -8], K: [-12, -8],
    L: [8, -8], S: [6, 16], T: [-16, -8], U: [-16, -8],
    V: [6, -8], W: [6, -8], X: [-16, -8], Y: [-12, 18],
  };
  const labels = {};
  for (const name of Core.POINT_NAMES) {
    labels[name] = board.label(state.points.Mm, name, "point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    const initial = name === "A" ? { x: 144, y: 180 }
      : name === "B" ? { x: 144, y: 300 } : state.points[name];
    handles[name] = board.handle(name, initial, {
      r: 11,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (Core.CORNERS.includes(name) ? "corner-handle" : "side-handle"),
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys; hold Shift for bigger steps.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q, which) => Core.CORNERS.includes(which) ? Core.clampPoint(q) : q,
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    const g = Core.compute(state);
    const ok = (pts) => pts.every(Core.finite);

    shape.outer.set(g.polygons.MNQP).show(ok(g.polygons.MNQP));
    shape.inner.set(g.polygons.ABCD).show(ok(g.polygons.ABCD));
    shape.qayk.set(g.polygons.QAYK).show(ok(g.polygons.QAYK));
    shape.bnsy.set(g.polygons.BNSY).show(ok(g.polygons.BNSY));

    const showGuides = state.step >= 1 && !g.noDraw;
    guides.forEach((line, i) => {
      const [a, b] = guideSpecs[i];
      line.set(g[a], g[b]).show(showGuides && Core.finite(g[a]) && Core.finite(g[b]));
    });

    const slide = Core.slide(state);
    shape.from.set(slide ? slide.from : empty).show(!!slide && ok(slide.from));
    shape.to.set(slide ? slide.to : empty).show(!!slide && ok(slide.to));
    shape.fixed.set(slide && slide.fixed ? slide.fixed : empty).show(!!slide && !!slide.fixed && ok(slide.fixed));

    for (const name of dotNames) {
      dots[name].set(g[name]).show(Core.visible(g[name]) && (state.names || state.step >= 1));
    }
    for (const name of Core.POINT_NAMES) {
      const at = ["M", "N", "P", "Q"].includes(name)
        ? state.points[{ M: "Mm", N: "Nm", P: "Pm", Q: "Qm" }[name]] : g[name];
      labels[name].set(at).show(state.names && Core.finite(at));
    }
    handles.A.set(g.A);
    handles.B.set(g.B);
    for (const name of Core.CORNERS) handles[name].set(state.points[name]);

    namesChk.checked = state.names;
    stepBtns.forEach((btn, k) => {
      btn.disabled = state.step !== k;
      btn.setAttribute("aria-pressed", String(state.step > k));
    });
    resetBtn.disabled = state.step !== 5;

    say(note || Core.describe(state), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; a refused move leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render(note || "That move is not possible here.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  namesChk.addEventListener("change", () => apply({ type: "names", value: namesChk.checked },
    namesChk.checked ? "Point names are on." : "Point names are off."));
  stepBtns.forEach((btn, k) => btn.addEventListener("click", () =>
    apply({ type: "step", step: k + 1 })));
  resetBtn.addEventListener("click", () => apply({ type: "reset" },
    "Proof restarted; the points stay where you put them."));

  // Class colours come from the site's tokens, so a theme flip needs no new
  // colours; redrawing anyway keeps the saved position and focus in sync.
  board.onTheme(() => render());
  render();
})();
