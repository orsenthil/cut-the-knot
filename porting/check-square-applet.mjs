#!/usr/bin/env node
"use strict";

/*
 * Logic test for square-applet/square-applet-core.js.
 *
 *   node porting/check-square-applet.mjs
 *
 * The applet is Square/SquareCanvas: an N by N square of dots split into two
 * staircases. Three things are checked here:
 *
 *   1. the start position and the applet's constants;
 *   2. SquareCanvas.SetCircles and DrawCircles written a second time, straight
 *      from the bytecode, against the core for every N from 3 to 9 and a grid
 *      of canvas sizes, and SquareCanvas.mouseClicked against the core's next;
 *   3. every claim on the cut-the-knot page, exhaustively where it can be:
 *      N^2 = N(N+1)/2 + (N-1)N/2, T(n) - T(n-1) = n, and the picture's counts.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("square-applet/square-applet-core.js", "SquareAppletCore");

/* ------------------------------------------------ 1. the start and constants */

{
  const s = C.start();
  equal("a new picture is the applet's N = 6 with no colour swap", s, { n: 6, whichUp: false });
  check("the applet's N range is 3 to 9", C.MIN_N === 3 && C.MAX_N === 9 && C.DEFAULT_N === 6);
  check("the applet's dot gap is 10 and its margin 20", C.GAP === 10 && C.MARGIN === 20);
  // Square's own m_N = 4 is never read: SquareCanvas has its own m_N, 6, and
  // that is what DrawCircles draws. The port starts at the canvas's 6.
  check("the picture starts at the canvas's N = 6, not the parent applet's unused 4", C.start().n === 6);
}

/* ---------------------------- 2. the applet's drawing, again from bytecode */

/*
 * SquareCanvas's constructor sets m_Margin = 20, m_a = 10 and m_N = 6;
 * m_WhichUp starts false. This follows SetCircles and DrawCircles line by
 * line, including Java's truncating (int) cast and integer division. `special`
 * is true when the applet paints the dot with m_SpecColor.
 */
function appletPicture(width, height, n, whichUp) {
  const m_Margin = 20;
  const m_a = 10;

  /* SetCircles */
  const L2 = m_a * (n - 1);
  const L3 = m_a * (n - 1);
  const R = Math.trunc(
    Math.trunc(
      Math.min((width - L2 - 2 * m_Margin) / n, (height - 2 * m_Margin - L3) / n) + 0.5,
    ) / 2,
  );
  const L4 = 2 * R * n;
  const L5 = 2 * R * n;
  const marginX = Math.trunc((width - L4 - L2) / 2);
  const marginY = Math.trunc((height - L5 - L3) / 2);

  /* DrawCircles */
  const circles = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const x = marginX + i * (2 * R + m_a);
      const y = marginY + j * (2 * R + m_a);
      const special = n - i > j ? !whichUp : whichUp;
      circles.push({ i, j, x, y, r: R, special });
    }
  }
  return { r: R, marginX, marginY, circles };
}

{
  const sizes = [];
  for (let w = 100; w <= 500; w += 37) {
    for (let h = 100; h <= 500; h += 41) sizes.push([w, h]);
  }
  sizes.push([200, 200], [360, 360], [375, 812], [500, 350]);

  let badLayout = null;
  let badDot = null;
  let badColour = null;
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    for (const [w, h] of sizes) {
      const l = C.layout(n, w, h);
      for (const whichUp of [false, true]) {
        const a = appletPicture(w, h, n, whichUp);
        if (!badLayout && (a.r !== l.r || a.marginX !== l.marginX || a.marginY !== l.marginY)) {
          badLayout =
            `N=${n} in ${w}x${h}: applet r=${a.r}, margins ${a.marginX},${a.marginY}; ` +
            `core r=${l.r}, margins ${l.marginX},${l.marginY}`;
        }
        for (const c of a.circles) {
          const p = C.position(l, c.i, c.j);
          // The applet passes the bounding box's corner to fillOval; the
          // core returns the centre, half a diameter further in.
          if (!badDot && (p.x !== c.x + c.r || p.y !== c.y + c.r || p.r !== c.r)) {
            badDot =
              `N=${n} in ${w}x${h}, dot ${c.i},${c.j}: applet corner ${c.x},${c.y} r=${c.r}; ` +
              `core centre ${p.x},${p.y} r=${p.r}`;
          }
          const special = C.side(c.i, c.j, n) === C.highlighted({ n, whichUp });
          if (!badColour && special !== c.special) {
            badColour = `N=${n} in ${w}x${h}, whichUp=${whichUp}, dot ${c.i},${c.j}: applet special=${c.special}; core=${special}`;
          }
        }
      }
    }
  }
  check("SetCircles matches the core for every N from 3 to 9 and every size tried", !badLayout, badLayout || "");
  check("DrawCircles puts every dot where the core does", !badDot, badDot || "");
  check("DrawCircles colours the same staircase as the core for both colours", !badColour, badColour || "");

  // The applet's page draws it in a 200 by 200 canvas: pin that one picture.
  const p = appletPicture(200, 200, 6, false);
  equal("the applet's own 200x200, N=6 picture has R=9 and margins 21,21", { r: p.r, x: p.marginX, y: p.marginY }, { r: 9, x: 21, y: 21 });
}

/* ------------------------------ 3. the applet's click, again from bytecode */

/* mouseClicked: m_N = (m_N - 2) % 7 + 3; m_WhichUp = !m_WhichUp. */
function appletClick(n) {
  return ((n - 2) % 7) + 3;
}

{
  let bad = null;
  for (let n = C.MIN_N; n <= C.MAX_N && !bad; n++) {
    for (const whichUp of [false, true]) {
      const t = C.next({ n, whichUp });
      if (t.n !== appletClick(n) || t.whichUp !== !whichUp) {
        bad = `from N=${n}, whichUp=${whichUp}: applet ${appletClick(n)},${!whichUp}; core ${t.n},${t.whichUp}`;
      }
    }
  }
  check("one press matches mouseClicked in all 14 states", !bad, bad || "");
}

{
  let s = C.start();
  const seen = [];
  for (let k = 0; k < 7; k++) {
    seen.push(s.n);
    s = C.next(s);
  }
  equal("seven presses visit each size 3..9 once", seen.slice().sort((a, b) => a - b), [3, 4, 5, 6, 7, 8, 9]);
  check("after seven presses N is back to 6 and the colour has swapped", s.n === 6 && s.whichUp === true, JSON.stringify(s));
  for (let k = 0; k < 7; k++) s = C.next(s);
  check("the full state cycle is 14 presses", s.n === 6 && s.whichUp === false, JSON.stringify(s));
}

/* ------------------------------------ 4. the page's claims, exhaustively */

/*
 * The page: N^2 = N(N+1)/2 + (N-1)N/2, T_n = n(n+1)/2, T_n - T_{n-1} = n,
 * and T_{n-1} + T_n = (T_n - T_{n-1})^2.
 */
{
  let bad = null;
  for (let n = 1; n <= 1000 && !bad; n++) {
    const sum = (n * (n + 1)) / 2 + ((n - 1) * n) / 2;
    if (sum !== n * n) bad = `N=${n}: N(N+1)/2 + (N-1)N/2 = ${sum}, not ${n * n}`;
    else if (C.triangular(n) - C.triangular(n - 1) !== n) bad = `N=${n}: T(N) - T(N-1) is not ${n}`;
    else if (C.triangular(n - 1) + C.triangular(n) !== (C.triangular(n) - C.triangular(n - 1)) ** 2) {
      bad = `N=${n}: T(N-1)+T(N) is not (T(N)-T(N-1))^2`;
    }
  }
  check("N^2 = T(N-1) + T(N) = (T(N) - T(N-1))^2 for N = 1..1000", !bad, bad || "");
}

{
  let running = 0;
  let bad = null;
  for (let n = 1; n <= 100 && !bad; n++) {
    running += n;
    if (C.triangular(n) !== running) bad = `N=${n}: triangular is ${C.triangular(n)}, the sum is ${running}`;
  }
  check("T(N) is 1 + 2 + ... + N for N = 1..100", !bad, bad || "");
}

{
  let bad = null;
  for (let n = 1; n <= 60 && !bad; n++) {
    const c = C.counts(n);
    const up = C.cells(n).filter((d) => d.side === "upper").length;
    const low = n * n - up;
    if (up !== c.upper || low !== c.lower || c.total !== n * n) {
      bad = `N=${n}: picture has ${up} upper and ${low} lower; counts says ${c.upper}, ${c.lower}`;
    }
  }
  check("the drawn staircases hold T(N) and T(N-1) dots for N = 1..60", !bad, bad || "");
}

{
  let bad = null;
  for (let n = C.MIN_N; n <= C.MAX_N && !bad; n++) {
    for (let i = 0; i < n; i++) {
      if (C.side(i, n - 1 - i, n) !== "upper") bad = `N=${n}: anti-diagonal dot ${i},${n - 1 - i} is not upper`;
      else if (n - i < n && C.side(i, n - i, n) !== "lower") bad = `N=${n}: dot ${i},${n - i} is not lower`;
    }
  }
  check("the anti-diagonal is counted in the upper staircase", !bad, bad || "");
}

/* -------------------------- 5. the page's own 360 by 360 board stays usable */

{
  const bad = [];
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    const l = C.layout(n, 360, 360);
    if (l.r < 5) bad.push(`N=${n}: radius ${l.r}`);
    for (const d of C.cells(n)) {
      const p = C.position(l, d.i, d.j);
      if (p.x - p.r < 0 || p.x + p.r > 360 || p.y - p.r < 0 || p.y + p.r > 360) {
        bad.push(`N=${n}: dot ${d.i},${d.j} at ${p.x},${p.y} r=${p.r} leaves the board`);
        break;
      }
    }
  }
  check("at the page's 360 by 360 viewBox every dot is on the board and at least 5 units across", bad.length === 0, bad[0] || "");
}

done("square-applet");
