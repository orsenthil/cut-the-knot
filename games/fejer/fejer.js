"use strict";

/*
 * The page for Fejér's Solution: drawing and input only; the geometry is in
 * fejer-core.js. An SVG board, the applet's 500 by 350 canvas and a small margin, holds triangle
 * ABC, the inscribed triangle PQR, the two mirror images P' and P'', the red
 * path P' Q R P'' and the straight line P'P''. Drag A, B or C to change the
 * triangle, or P, Q or R to slide it along its line, with a pointer or the
 * arrow keys. Hint draws the altitudes. This is a demonstration, so there is
 * no win or loss.
 */

(function () {
  const Core = FejerCore;
  const statusEl = document.getElementById("status");
  const hintBox = document.getElementById("hintBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guideLayer = board.layer("guides");
  const shapeLayer = board.layer("shapes");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  let state = Core.start();

  /**
   * Shows a line under the picture. There is nothing to win or lose here, so
   * no "win", "lose" or "done" kind is ever passed.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Objects are made once and only updated, so a focused dot keeps focus. */
  const O = { x: 0, y: 0 };
  const seg = (cls, layer) => board.segment(O, O, cls, layer);

  const altitudes = [];
  for (let i = 0; i < 9; i++) altitudes.push(seg("altitude", guideLayer));
  const extensions = { P: seg("extension", guideLayer), Q: seg("extension", guideLayer), R: seg("extension", guideLayer) };
  const arms = [seg("arm", shapeLayer), seg("arm", shapeLayer)];
  const sides = [seg("side", shapeLayer), seg("side", shapeLayer), seg("side", shapeLayer)];
  const inner = [seg("inner", shapeLayer), seg("inner", shapeLayer)];
  const straight = seg("straight", shapeLayer);
  const path = [seg("path", shapeLayer), seg("path", shapeLayer), seg("path", shapeLayer)];
  const images = [board.point(O, "image", 4, shapeLayer), board.point(O, "image", 4, shapeLayer)];

  const labels = {};
  for (const name of ["A", "B", "C", "P", "Q", "R", "P1", "P2"]) {
    const text = name === "P1" ? "P′" : name === "P2" ? "P″" : name;
    labels[name] = board.label(O, text, "point-label", 0, 0, labelLayer);
  }

  /* P, Q and R come last: where dots overlap, the applet picks them first. */
  const handles = {};
  for (const name of ["A", "B", "C", "P", "Q", "R"]) {
    const corner = Core.VERTICES.includes(name);
    handles[name] = board.handle(name, O, {
      r: 7,
      step: 2,
      shift: 10,
      layer: handleLayer,
      cls: "geom-handle " + (corner ? "corner" : "mover"),
      label: corner
        ? "Corner " + name + ". Drag it, or use the arrow keys."
        : "Point " + name + ". Drag it along its line, or use the arrow keys.",
      onMove: (p) => {
        const next = corner ? Core.moveVertex(state, name, p) : Core.slide(state, name, p);
        if (next) state = next;
        render();
      },
    });
  }

  /** Puts a label beside p, on the side facing away from `from`. */
  function place(name, p, from) {
    const dx = p.x - from.x, dy = p.y - from.y;
    const d = Math.hypot(dx, dy) || 1;
    labels[name].set({
      x: Geom.clamp(p.x + (dx / d) * 21, 12, Core.WIDTH - 12),
      y: Geom.clamp(p.y + (dy / d) * 21 + 7, 18, Core.HEIGHT - 6),
    });
  }

  function describe(m) {
    const f = (v) => v.toFixed(1);
    const parts = [];
    if (m.isStraight) {
      parts.push(`The red path is straight: PQR is ${f(m.perimeter)} round, the same as P′P″.`);
      if (m.atFoot && m.acute && m.inside) {
        parts.push("P is also at the foot of the height from A: this is the shortest inside triangle of all.");
      } else {
        parts.push("No Q and R give a shorter way round for this P.");
      }
    } else {
      parts.push(`Round PQR, and along the red path: ${f(m.perimeter)}. Straight from P′ to P″: ${f(m.straight)}.`);
    }
    if (!m.inside) parts.push("A point is off its side, so PQR is not inside ABC now.");
    return parts.join(" ");
  }

  function render() {
    const { A, B, C } = state;
    const m = Core.measure(state);
    const { P, Q, R, P1, P2 } = m;
    const at = { A, B, C, P, Q, R };

    [[A, B], [B, C], [C, A]].forEach((e, i) => sides[i].set(e[0], e[1]));
    [[R, P], [P, Q]].forEach((e, i) => inner[i].set(e[0], e[1]));
    [[P1, Q], [Q, R], [R, P2]].forEach((e, i) => path[i].set(e[0], e[1]));
    straight.set(P1, P2);
    arms[0].set(A, P1);
    arms[1].set(A, P2);
    images[0].set(P1);
    images[1].set(P2);

    /* The applet's hint joins every corner to every altitude foot, which also
       draws a side out to a foot that falls beyond it. */
    let i = 0;
    for (const v of [A, B, C]) {
      for (const h of m.feet) altitudes[i++].set(v, h).show(state.hint);
    }

    /* A dashed piece of line to a point that has slid past a corner. */
    for (const name of ["P", "Q", "R"]) {
      const side = Core.SIDE[name];
      const t = state[side.t];
      extensions[name].set(at[name], t > 1 ? state[side.one] : state[side.two]).show(t > 1 || t < 0);
    }

    for (const name of ["A", "B", "C", "P", "Q", "R"]) handles[name].set(at[name]);

    const centre = { x: (A.x + B.x + C.x) / 3, y: (A.y + B.y + C.y) / 3 };
    for (const name of ["A", "B", "C", "P", "Q", "R"]) place(name, at[name], centre);
    place("P1", P1, centre);
    place("P2", P2, centre);

    hintBox.checked = state.hint;
    say(describe(m));
    if (window.Track) window.Track.state(state);
  }

  hintBox.addEventListener("change", () => {
    state = Core.setHint(state, hintBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.setHint(Core.start(), hintBox.checked);
    render();
  });

  render();
})();
