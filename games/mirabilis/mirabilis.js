"use strict";

/*
 * The page for Mirabilis: drawing and input only. All the spiral maths lives
 * in mirabilis-core.js.
 *
 * The SVG has three focusable handles: O at the shared centre, P on the
 * visible spiral and Q on the hidden spiral. A range input slides Q along its
 * own spiral (the page's "radius" control), another turns it round O (the
 * page's "phase" control), and a checkbox shows the second spiral. Each
 * redraw throws away the old polylines and builds new ones from the core's
 * sampled segments, while leaving the handles' nodes — and their focus — in
 * place.
 */

(function () {
  const Core = MirabilisCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const checkbox = document.getElementById("showSecond");
  const radiusInput = document.getElementById("radiusControl");
  const phaseInput = document.getElementById("phaseControl");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  const guide = board.layer("guide");
  const spirals = board.layer("spirals");
  const marks = board.layer("marks");
  const knobs = board.layer("knobs");

  /* A guide ring through P, so a drag "along the ring" reads as a turn. */
  const guideCircle = board.circle(state.center, 1, "guide-ring", guide);

  /* One path per spiral; both are rebuilt under the shapes layer. */
  const mainPath = board.el("path", null, "spiral main", spirals);
  const otherPath = board.el("path", null, "spiral other", spirals);
  const centreDot = board.point(state.center, "centre-dot", 4.5, marks);
  const centreLabel = board.label(state.center, "O", "n-label", -16, -11, marks);
  const pDot = board.point(state.point, "point-dot", 4, marks);
  const pLabel = board.label(state.point, "P", "n-label", 9, -8, marks);
  const qDot = board.point(state.second, "point-dot second-dot", 4, marks);
  const qLabel = board.label(state.second, "Q", "n-label second-label", 9, -8, marks);

  const fmt = (v) => Number.isFinite(v) ? v.toFixed(1) : "—";

  /**
   * Shows the line under the game. "done", "win" and "lose" tell the record
   * that a play is over; this demonstration has none, so kind stays empty.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function pathData(segs) {
    let d = "";
    for (const s of segs) d += `M ${s[0]} ${s[1]} L ${s[2]} ${s[3]} `;
    return d;
  }

  function drawCurve(path, which) {
    const drawn = Core.trace(Core.constants(state, which), state.center);
    path.setAttribute("d", pathData(drawn.segments));
    path.setAttribute("aria-hidden", "true");
    return drawn;
  }

  function render() {
    const k = Core.constants(state, "point");
    const valid = k && !k.stuck;

    if (valid) {
      mainPath.style.display = "";
      const steps = drawCurve(mainPath, "point").segments.length;
      guideCircle.set(state.center, Core.radius(state.point, state.center));
      const gap = Core.rotationGap(state);
      const shared = gap !== null && Math.abs(Math.cos(gap) - 1) < 1e-12 && Math.abs(Math.sin(gap)) < 1e-12;
      if (state.showSecond) {
        otherPath.style.display = "";
        drawCurve(otherPath, "second");
      } else {
        otherPath.style.display = "none";
      }
      say(`P is ${fmt(k.radius)} px from O (one turn is 2*pi radians). ` +
        (state.showSecond
          ? (shared ? "Moving Q has only rotated the same curve: the two still lie on top of one another."
            : "The second spiral is a turn of the same curve about O: it still crosses the first.")
          : "Turn on the second spiral to see it follow the first.") +
        ` ${steps} short line pieces were drawn.`, null);
    } else {
      mainPath.style.display = "none";
      otherPath.style.display = "none";
      guideCircle.show(false);
      say("Put P away from O to draw the spiral.", null);
    }
    guideCircle.show(valid);

    centreDot.set(state.center);
    centreLabel.set(state.center);
    pDot.set(state.point);
    pLabel.set(state.point);
    qDot.set(state.second);
    qDot.show(state.showSecond);
    qLabel.set(state.second);
    qLabel.show(state.showSecond);
    hQ.show(state.showSecond);
    hO.set(state.center);
    hP.set(state.point);
    hQ.set(state.second);

    checkbox.checked = state.showSecond;
    radiusInput.value = String(Math.round(Core.radius(state.second, state.center)));
    phaseInput.value = String(Math.round(((Math.atan2(state.second.y - state.center.y,
      state.second.x - state.center.x) + 2 * Math.PI) % (2 * Math.PI)) * 180 / Math.PI));

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const handleOpts = (name, label) => ({
    r: 13, step: 4, shift: 16, layer: knobs, label,
    clamp: (p) => ({
      x: Math.max(6, Math.min(314, p.x)),
      y: Math.max(6, Math.min(234, p.y)),
    }),
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => {
      const next = Core.withPoint(state, name, p);
      if (next !== state) state = next;
      render();
    },
  });

  const hO = board.handle("center", state.center, handleOpts(
    "center", "O, the spiral centre. Drag it, or focus it and use the arrow keys"));
  const hP = board.handle("point", state.point, handleOpts(
    "point", "P on the spiral. Drag it round O, or focus it and use the arrow keys to turn the curve"));
  const hQ = board.handle("second", state.second, handleOpts(
    "second", "Q on the second spiral. Drag it, or focus it and use the arrow keys"));

  function onPolarInput() {
    const r = Number(radiusInput.value);
    const angle = Number(phaseInput.value) * Math.PI / 180;
    const next = Core.withPolar(state, "second", r, angle);
    if (next !== state) state = next;
    render();
  }

  checkbox.addEventListener("change", () => {
    state = Core.withShowSecond(state, checkbox.checked);
    render();
  });
  radiusInput.addEventListener("input", onPolarInput);
  phaseInput.addEventListener("input", onPolarInput);
  resetBtn.addEventListener("click", () => {
    state = Core.start({ showSecond: state.showSecond });
    render();
    hP.node.focus();
  });

  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "s" || e.key === "S") {
      state = Core.withShowSecond(state, !state.showSecond);
      render();
    } else if (e.key === "r" || e.key === "R") {
      state = Core.reset(state);
      render();
    }
  });

  board.onTheme(render);
  render();
})();
