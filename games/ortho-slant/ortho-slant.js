"use strict";

/*
 * Ortho Slant: drawing and input only. The rules are in ortho-slant-core.js.
 *
 * The stage is one SVG, 400 by 250 like the applet's canvas. The triangle
 * ABC sits on its circumcircle, P slides on the same circle, and Q is the
 * point opposite P. From each of P and Q a line is drawn to every side so
 * that it meets the side at the slider's angle; the three meeting points
 * (feet) always lie on one line, drawn here across the board. The two lines
 * for P and Q cross at a right angle, and the crossing leaves the trail of
 * dots that shows the circle it travels on. Dragging A, B, C or P slides it
 * along the circle, as the applet's RestrictToCircle does; the slider changes
 * the angle. Every shape is made once and updated on a redraw, so a dragged
 * point keeps keyboard focus.
 */

(function () {
  const Core = OrthoSlantCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const angleIn = document.getElementById("angle");
  const angleOut = document.getElementById("angleOut");
  const resetBtn = document.getElementById("resetBtn");
  const clearBtn = document.getElementById("clearBtn");

  let state = Core.start();
  let explored = false; // has the player moved anything yet?

  /* Back to front. */
  const circleLayer = board.layer("circle");
  const trailLayer = board.layer("trail");
  const sideLayer = board.layer("sides");
  const rayLayer = board.layer("rays");
  const arcLayer = board.layer("arcs");
  const lineLayer = board.layer("lines");
  const feetLayer = board.layer("feet");
  const handleLayer = board.layer("handles");
  const textLayer = board.layer("texts");

  const O = { x: 0, y: 0 };
  const circum = board.circle(O, 1, "circum", circleLayer);
  const triangle = board.polygon([O, O, O], "abc", sideLayer);
  const trail = board.el("path", null, "trail", trailLayer);

  /* Two sets of feet and rays: [0] from P, [1] from Q. */
  const feet = [0, 1].map(() => [0, 1, 2].map(() => board.point(O, "foot", 3.5, feetLayer)));
  const rays = [0, 1].map(() => [0, 1, 2].map(() => board.segment(O, O, "slant-ray", rayLayer)));
  const marks = [0, 1, 2].map(() => board.angleArc(O, O, O, 15, "angle-mark", arcLayer));
  const lines = [
    board.line(O, O, "slant-line", lineLayer),
    board.line(O, O, "slant-line-q", lineLayer),
  ];
  const qDot = board.point(O, "qdot", 4.5, feetLayer);

  const handles = [
    ["A", state.A], ["B", state.B], ["C", state.C], ["P", state.P],
  ].map(([name, p]) => board.handle(name, p, {
    step: 3, shift: 12, r: 12, layer: handleLayer,
    label: `Point ${name}. Drag it, or focus it and use the arrow keys to slide it around the circle.`,
    onMove: (q) => {
      state = Core.move(state, name, q.x, q.y);
      explored = true;
      render();
    },
  }));
  const handleOf = (name) => handles[Core.NAMES.indexOf(name)];
  const labels = ["A", "B", "C", "P"].map((name) => board.label(O, name, "point-label", 0, 0, textLayer));
  const qLabel = board.label(O, "Q", "point-label", 0, 0, textLayer);

  /** #status is how the player's record sees an explored illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const away = (p, from) => {
    const dx = p.x - from.x, dy = p.y - from.y, d = Math.hypot(dx, dy) || 1;
    return { dx: (dx / d) * 14, dy: (dy / d) * 14 };
  };

  function render() {
    const circle = state.circle;
    const Q = Core.antipode(state);
    circum.set(circle, circle.r);
    triangle.set([state.A, state.B, state.C]);

    /* The trail: one dot per meeting point, as the applet's 400 green ovals. */
    trail.setAttribute("d", state.trail.map((p) => `M${p.x.toFixed(2)} ${p.y.toFixed(2)}l0.01 0`).join(" "));

    const centre = { x: circle.x, y: circle.y };
    for (const [i, from] of [[0, state.P], [1, Q]]) {
      const sl = Core.slantLine(from, state);
      for (let j = 0; j < 3; j++) {
        const f = sl.feet[j];
        const ok = Number.isFinite(f.x) && Number.isFinite(f.y);
        feet[i][j].show(ok);
        rays[i][j].show(ok);
        if (ok) {
          feet[i][j].set(f);
          rays[i][j].set(from, f);
        }
      }
      lines[i].set(sl.line[0], sl.line[1]);
    }

    /* The angle marks at P's three feet, between the side and the ray. */
    const sl = Core.slantLine(state.P, state);
    const sides = [[state.B, state.C], [state.C, state.A], [state.A, state.B]];
    marks.forEach((m, j) => {
      const ok = Number.isFinite(sl.feet[j].x);
      m.show(ok);
      if (ok) m.set(sl.feet[j], sides[j][0], state.P, 15 + 4 * j);
    });

    qDot.set(Q);
    handles.forEach((h, i) => h.set(state[Core.NAMES[i]]));
    labels.forEach((l, i) => {
      const p = state[Core.NAMES[i]];
      const off = away(p, centre);
      l.set(p, Core.NAMES[i], off.dx, off.dy + 4);
    });
    const qOff = away(Q, centre);
    qLabel.set(Q, "Q", qOff.dx, qOff.dy + 4);

    angleIn.value = String(state.angle);
    angleOut.textContent = `${state.angle}\u00B0`;
    say(Core.describe(state), explored ? "done" : null);

    // Board units, not screen pixels, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        angle: state.angle, A: state.A, B: state.B, C: state.C, P: state.P,
        Q, meet: Core.meet(state), trailPoints: state.trail.length,
      });
    }
  }

  /* A press on a point starts a new trail, as the applet's mousePressed does. */
  board.root.addEventListener("pointerdown", (e) => {
    if (e.target.classList && e.target.classList.contains("geom-handle")) {
      state = Core.beginDrag(state);
      render();
    }
  });

  angleIn.addEventListener("input", () => {
    state = Core.setAngle(state, Number(angleIn.value));
    explored = true;
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    explored = false;
    render();
  });
  clearBtn.addEventListener("click", () => {
    state = Core.clearTrail(state);
    render();
  });

  board.onTheme(render);
  render();
})();
