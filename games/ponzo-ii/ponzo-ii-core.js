"use strict";

/*
 * Ponzo II, from Alexander Bogomolny's Java applet PonzoII (cut-the-knot.org's
 * "Ponzo illusion II"). A row of equal red circles sits on one horizontal
 * line; V-shaped fat lines lean across them. The page says the circles "do
 * not necessarily look aligned, although they always are", and that is the
 * one checkable claim: every centre is painted at the same int y = height/2,
 * whatever the four scrollbars say.
 *
 * This is a line-by-line port of PonzoIICanvas.Draw(), DrawFatLine() and the
 * four java.awt.Scrollbars in PonzoIIPanel. The page embeds the applet at
 * 500x300; its control strip asks for 200x66 and CTKImprint1 for 100x10, so
 * the canvas is 500x224. Java ints truncate towards zero and Math.round of a
 * positive double is floor(x + 0.5), both kept explicitly below. The scrollbar
 * constructor is (orientation, value, visible, minimum, maximum): AWT stops
 * the reachable value at maximum - visible, which is why the port's ranges
 * end at 9, 100, 40 and 9 rather than at the raw 10, 110, 50 and 11.
 *
 * No document, no window, no storage: one global, plain-data positions. The
 * two draggable handles and Reset are exploration aids added by this port;
 * the applet had only the four scrollbars. They cannot move a circle off the
 * shared line or change a radius.
 */
const PonzoIiCore = (() => {
  const APPLET_WIDTH = 500;     // <APPLET CODE="PonzoII" WIDTH=500 HEIGHT=300>
  const APPLET_HEIGHT = 300;
  const PANEL_HEIGHT = 66;      // PonzoIIPanel.getPreferredSize(): 200 by 66
  const IMPRINT_HEIGHT = 10;    // CTKImprint1.m_Size: 100 by 10
  const WIDTH = APPLET_WIDTH;
  const HEIGHT = APPLET_HEIGHT - PANEL_HEIGHT - IMPRINT_HEIGHT;

  // Scrollbar(0, value, visible, minimum, maximum), then value <= max-visible.
  const OPTIONS = {
    N: { min: 3, max: 9, initial: 5, visible: 1, rawMax: 10, label: "Circles" },
    r: { min: 5, max: 100, initial: 10, visible: 10, rawMax: 110, label: "Red ring" },
    A: { min: 0, max: 40, initial: 10, visible: 10, rawMax: 50, label: "V lean" },
    E: { min: 1, max: 9, initial: 2, visible: 2, rawMax: 11, label: "Line thickness" },
  };
  const OPTION_NAMES = ["N", "r", "A", "E"];

  const idiv = (a, b) => Math.trunc(a / b);                 // Java int division
  const jround = (x) => Math.floor(x + 0.5);                 // Java Math.round(double)
  const finitePoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** The value a java.awt.Scrollbar would report after a drag. */
  function clampOption(name, value) {
    const range = OPTIONS[name];
    if (!range || value === null || value === undefined || value === "") return null;
    const n = Number(value);
    if (!Number.isFinite(n)) return null;
    return Math.max(range.min, Math.min(range.max, Math.round(n)));
  }

  /** The applet's four constructor values, as plain data. */
  function start(options) {
    const o = options || {};
    const s = { moves: 0, explored: false };
    for (const name of OPTION_NAMES) {
      const given = o[name] === undefined ? OPTIONS[name].initial : o[name];
      const v = clampOption(name, given);
      s[name] = v === null ? OPTIONS[name].initial : v;
    }
    if (typeof o.explored === "boolean") s.explored = o.explored;
    if (Number.isFinite(o.moves)) s.moves = Math.max(0, Math.trunc(o.moves));
    return s;
  }

  /**
   * PonzoIICanvas.Draw(), from `javap -c -p`. R is a double division followed
   * by Math.round; x0 and ymid are Java int divisions; every V endpoint is an
   * int sum. Draw sets the canvas size itself, so a size override is allowed
   * for the logic test but never used by the page.
   */
  function compute(s, size) {
    const w = size && Number.isFinite(size.width) ? size.width : WIDTH;
    const h = size && Number.isFinite(size.height) ? size.height : HEIGHT;
    const N = s.N, r = s.r, A = s.A, E = s.E;
    const R = jround(w / (3 * N + 1));
    const x0 = idiv(w - R * (3 * N + 1), 2);
    const ymid = idiv(h, 2);
    const inner = jround(((100 - r) * R) / 100);

    // fillOval(x - R, ymid - R, 2R, 2R), then the background fillOval.
    const circles = [];
    for (let i = 0; i < N; i++) {
      const x = x0 + 3 * i * R + R;
      circles.push({
        i, x, y: ymid, radius: R, inner,
        outerBox: { x: x - R, y: ymid - R, w: 2 * R, h: 2 * R },
        innerBox: { x: x - inner, y: ymid - inner, w: 2 * inner, h: 2 * inner },
      });
    }

    // The V loop runs to N when N is odd and to N+1 when N is even. Two Vs
    // are drawn for each even i (j = 0 above the circles, j = 1 below).
    const count = N % 2 === 1 ? N : N + 1;
    const vs = [];
    for (let i = 0; i < count; i++) {
      const x = x0 + 3 * i * R + R;
      for (let j = 0; j < 2; j++) {
        const y = ymid + (j === 0 ? -R : R);
        vs.push({
          i, j, x, y,
          left: { a: { x: x - 3 * R, y: y + A }, b: { x, y: y - A } },
          right: { a: { x, y: y - A }, b: { x: x + 3 * R, y: y + A } },
        });
      }
    }

    return {
      w, h, N, r, A, E, R, x0, ymid, inner, count, circles, vs,
      // The page's "always aligned" claim, checked on every circle.
      aligned: circles.length > 0 && circles.every((c) => c.y === ymid),
      equalRadii: circles.length > 0 && circles.every((c) => c.radius === R && c.inner === inner),
    };
  }

  /**
   * DrawFatLine(g, x1, y1, x2, y2), transcribed literally. For k from 1-E to
   * E-1 it draws a diagonal copy of the segment and a second stroke skewed
   * the other way; the offset starts below zero, so the thickening is not
   * symmetric. Returned as plain [x1,y1,x2,y2] segments for the SVG path.
   */
  function fatStrokes(g) {
    const out = [];
    for (const v of g.vs) {
      for (const seg of [v.left, v.right]) {
        for (let k = 1 - g.E; k < g.E; k++) {
          out.push([seg.a.x + k, seg.a.y + k, seg.b.x + k, seg.b.y + k]);
          out.push([seg.a.x, seg.a.y + k, seg.b.x + k, seg.b.y]);
        }
      }
    }
    return out;
  }

  /** The four scrollbars and Reset; the handles only set A and r. */
  function legalMoves(state) {
    if (!state) return [];
    return [...OPTION_NAMES.map((name) => ({ type: "option", name })), { type: "reset" }];
  }

  /** One move returns a fresh position, or null when refused. */
  function move(state, m) {
    if (!state || !m) return null;
    let next = null;
    if (m.type === "option") {
      const value = clampOption(m.name, m.value);
      if (value === null) return null;
      next = { ...state, [m.name]: value };
    } else if (m.type === "reset") {
      return start({});
    } else {
      return null;
    }
    return { ...next, moves: (state.moves || 0) + 1, explored: true };
  }

  /** Reset restores the four constructor values and the un-explored marker. */
  function reset(state) {
    return start({});
  }

  /** There is no win or loss: the first change finishes the exploration. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** What the status line says, in plain words. */
  function describe(state) {
    const g = compute(state);
    return `${g.N} circles, all on the same horizontal line at y = ${g.ymid}. ` +
      `Each has radius ${g.R} and an inner spot of radius ${g.inner}. ` +
      `The V lines lean by ${g.A} and have thickness ${g.E}.`;
  }

  return {
    APPLET_WIDTH, APPLET_HEIGHT, PANEL_HEIGHT, IMPRINT_HEIGHT, WIDTH, HEIGHT,
    OPTIONS, OPTION_NAMES, idiv, jround, clampOption, start, compute,
    fatStrokes, legalMoves, move, reset, result, describe,
  };
})();
