"use strict";

/*
 * Equations of a Line, from Alexander Bogomolny's applet LinearFunc: a draggable
 * line on a coordinate plane, with the equation of the selected line written in
 * eight different forms (two points, general, normalized, intercepts,
 * point-slope, slope-intercept, parametric, implicit) and a "Reduce" switch
 * that divides coefficients by their common factor.
 *
 * This file is the applet's logic and nothing else: no document, no window,
 * no storage. It defines one global, LinearFuncCore. The position is plain
 * data: the lines' two points in model (grid) coordinates, which line is
 * selected, the equation form, the switches and the view (origin and tick
 * length). The equation formatter is a transcription of MoveableLine's
 * Equation/Term/OneIntercept/Format methods from classes.zip; the comments
 * name the Java method each block follows.
 *
 * The applet works in screen pixels and converts to model coordinates when it
 * prints an equation. This port keeps the points in model coordinates and
 * rounds them the same way (Math.round) before formatting, so the equation is
 * the same for every position the applet can reach on the grid.
 */

const LinearFuncCore = (() => {
  /* The eight equation forms, in the applet's Choice order. */
  const TYPES = [
    "Two points",
    "General",
    "Normalized",
    "Intercepts",
    "Point-slope",
    "Slope-intercept",
    "Parametric",
    "Implicit",
  ];
  const POINT_POINT = 0, GENERAL = 1, NORMALIZED = 2, INTERCEPT = 3,
    POINT_SLOPE = 4, SLOPE_INTERCEPT = 5, PARAMETRIC = 6, IMPLICIT = 7;

  /* Java integer division truncates towards zero; JS division does not. */
  function idiv(a, b) {
    if (b === 0) throw new RangeError("division by zero");
    return Math.trunc(a / b);
  }

  /* GCD.gcd from classes.zip: gcd(a, 0) = a, keeping the sign of a. */
  function gcd(a, b) {
    return b === 0 ? a : gcd(b, a % b);
  }

  /* Java's Double.toString for the integer-valued doubles CutDigits makes
   * (the applet's coordinates stay far below 10^7, where Java switches to
   * scientific notation). */
  function javaDouble(d) {
    if (Number.isInteger(d) && Math.abs(d) < 1e7) return d.toFixed(1);
    return String(d);
  }

  /* MoveableLine$Format.CutDigits: at most `digits` decimals, no leading
   * zero (".45"), with the applet's own zero padding quirks kept. */
  function cutDigits(value, digits) {
    let d = value;
    for (let i = 0; i < digits; i++) d *= 10;
    d = Math.round(d);
    if (Number.isNaN(d)) d = 0; // Java's Math.round(NaN) is 0
    if (d === 0) return "0";
    let s = javaDouble(d);
    let dot = s.indexOf(".");
    if (dot < 0) dot = s.length;
    if (d < 0) {
      if (dot - digits - 1 < 0) {
        let zeros = "";
        for (let i = 0; i < digits - dot + 1; i++) zeros += "0";
        s = "-" + zeros + s;
      }
    } else if (dot - digits < 0) {
      let zeros = "";
      for (let i = 0; i < digits - dot; i++) {
        zeros += "0";
        dot++;
      }
      s = zeros + s;
    }
    let intPart, frac;
    if (dot > digits) {
      intPart = s.substring(0, dot - digits);
      frac = s.substring(dot - digits, dot);
    } else {
      intPart = "";
      frac = s.substring(0, dot);
    }
    return intPart + "." + frac;
  }

  /* MoveableLine.Term(int a, int b, String var, int c, boolean flag): the
   * expression a*b*(var - c) as the applet prints it. */
  function termExpr(a, b, varName, c, reduced, flag) {
    if (b === 0 && reduced) return "0";
    let s1 = varName;
    if (c !== 0 || !reduced) s1 += (c < 0 ? " + " : " - ") + Math.abs(c);
    if (b === 1 && a >= 0 && reduced) return s1;
    let s2 = a < 0 ? " - " : "";
    if (b !== 1) s2 += b;
    if (flag || (reduced && c === 0)) s2 += s1;
    else s2 += "(" + s1 + ")";
    return s2;
  }

  /* MoveableLine.Term(int a, int b, int c, String var, int d): the fraction
   * a/b*(var - d) as the applet prints it. */
  function termFrac(a, b, c, varName, d, reduced) {
    if (b === 0 && reduced) return "0";
    let s1 = varName;
    if (d !== 0 || !reduced) s1 += (d < 0 ? " + " : " - ") + Math.abs(d);
    if (b === c && a >= 0 && reduced) return s1;
    let s2 = a < 0 ? " - " : "";
    if (b !== c || !reduced) {
      s2 += b;
      if (c !== 1 || !reduced) s2 += "/" + c;
    }
    if (d !== 0 || !reduced) s2 += "(" + s1 + ")";
    else s2 += s1;
    return s2;
  }

  /* MoveableLine.OneIntercept(int a, int c, String var): one term of the
   * intercept form, x/(c/a), with the applet's sign and bracket choices. */
  function oneIntercept(a, c, varName, reduced) {
    if (a === 0) {
      if (reduced) return "";
      return (c >= 0 ? "(" : "") + "0/" + c + (c >= 0 ? ")" : "") + varName;
    }
    let same = a * c > 0;
    if (!same) {
      if (a < 0) a = -a;
      if (c < 0) c = -c;
    }
    const g = gcd(a, c);
    if (reduced) {
      a = idiv(a, g);
      c = idiv(c, g);
    }
    let s = varName + "/";
    if (!same) s += "(-";
    else if (a !== 1) s += "(";
    s += c;
    if (a !== 1) s += "/" + a;
    if (a !== 1 || !same) s += ")";
    return s;
  }

  /**
   * The equation of a line, as MoveableLine.Equation(CTKAxesDoub, int) prints
   * it. `line` is { p1, p2 } in model coordinates, `type` one of TYPES' index,
   * `reduced` the Reduce switch. Returns null where the applet throws (a
   * degenerate line and a form that divides by gcd(x, y) == 0).
   */
  function equation(line, type, reduced) {
    const p1 = { x: Math.round(line.p1.x), y: Math.round(line.p1.y) };
    const p2 = { x: Math.round(line.p2.x), y: Math.round(line.p2.y) };
    let sb = "";
    if (p1.x === p2.x && type !== PARAMETRIC && type !== POINT_POINT &&
        type !== GENERAL && type !== NORMALIZED && type !== INTERCEPT) {
      return "x = " + p1.x;
    }
    if (p1.y === p2.y && type !== PARAMETRIC && type !== POINT_POINT &&
        type !== GENERAL && type !== NORMALIZED && type !== INTERCEPT) {
      return "y = " + p1.y;
    }
    let dx = p1.x - p2.x, dy = p1.y - p2.y;
    const pos = dx * dy >= 0;

    try {
      switch (type) {
        case POINT_POINT: {
          dx = Math.abs(dx);
          dy = Math.abs(dy);
          if (reduced) {
            const g = gcd(dy, dx);
            dy = idiv(dy, g);
            dx = idiv(dx, g);
          }
          sb += termExpr(1, dx, "y", p2.y, reduced, false);
          sb += " = ";
          sb += termExpr(pos ? 1 : -1, dy, "x", p2.x, reduced, false);
          break;
        }

        case GENERAL: {
          let A = dy, B = dx;
          let C = -p2.x * dy + p2.y * dx;
          let sA = A < 0 ? " - " : " + ";
          A = Math.abs(A);
          let sB = B < 0 ? " + " : " - ";
          B = Math.abs(B);
          let sC = C < 0 ? " - " : " + ";
          C = Math.abs(C);
          if (reduced) {
            let g = gcd(A, B);
            g = gcd(g, C);
            A = idiv(A, g);
            B = idiv(B, g);
            C = idiv(C, g);
          }
          if (sA === " - ") sb += "-";
          sb += A + "x";
          sb += sB + B + "y";
          sb += sC + C;
          sb += " = 0";
          break;
        }

        case NORMALIZED: {
          let A = dy, B = dx;
          let C = -p2.x * dy + p2.y * dx;
          const sA = A < 0 ? " - " : " + ";
          A = Math.abs(A);
          const sB = B < 0 ? " + " : " - ";
          B = Math.abs(B);
          const sC = C < 0 ? " - " : " + ";
          C = Math.abs(C);
          if (reduced) {
            let g = gcd(A, B);
            g = gcd(g, C);
            A = idiv(A, g);
            B = idiv(B, g);
            C = idiv(C, g);
          }
          const norm = Math.sqrt(A * A + B * B);
          if (sA === " - ") sb += "-";
          sb += cutDigits(A / norm, 2) + "x";
          sb += sB + cutDigits(B / norm, 2) + "y";
          sb += sC + cutDigits(C / norm, 2);
          sb += " = 0";
          break;
        }

        case INTERCEPT: {
          let A = dy, B = -dx;
          let C = p2.x * dy - p2.y * dx;
          if (reduced) {
            let g = gcd(A, Math.abs(B));
            g = gcd(g, Math.abs(C));
            A = idiv(A, g);
            B = idiv(B, g);
            C = idiv(C, g);
          }
          if (C < 0) {
            A = -A;
            B = -B;
            C = -C;
          }
          if (C === 0) {
            const s = (B > 0 && A !== 0) ? " - " : " + ";
            B = Math.abs(B);
            if (A !== 0 || !reduced) {
              if (A !== 1 || !reduced) sb += A;
              sb += "x";
            }
            if (B !== 0 || !reduced) {
              if (A !== 0 || s === " - " || !reduced) sb += s;
              if (B !== 1 || !reduced) sb += B;
              sb += "y";
            }
            sb += " = 0";
          } else {
            if (A !== 0 || !reduced) sb += oneIntercept(A, C, "x", reduced);
            if ((A !== 0 && B !== 0) || !reduced) sb += " + ";
            if (B !== 0 || !reduced) sb += oneIntercept(B, C, "y", reduced);
            sb += " = 1";
          }
          break;
        }

        case POINT_SLOPE: {
          let m = dy, n = dx;
          if (reduced) {
            const g = gcd(Math.abs(m), Math.abs(n));
            m = idiv(m, g);
            n = idiv(n, g);
          }
          const sign = m * n < 0 ? -1 : 1;
          m = Math.abs(m);
          n = Math.abs(n);
          sb += termExpr(1, 1, "y", p2.y, reduced, true);
          sb += " = ";
          sb += termFrac(sign, m, n, "x", p2.x, reduced);
          break;
        }

        case SLOPE_INTERCEPT: {
          let C = -p2.x * dy + p2.y * dx;
          let B = dx;
          const sC = C * B < 0 ? " - " : " + ";
          C = Math.abs(C);
          B = Math.abs(B);
          let m = dy, n = dx;
          const sM = m * n < 0 ? " - " : "";
          m = Math.abs(m);
          n = Math.abs(n);
          if (reduced) {
            let g = gcd(C, B);
            C = idiv(C, g);
            B = idiv(B, g);
            g = gcd(m, n);
            m = idiv(m, g);
            n = idiv(n, g);
          }
          sb += "y = ";
          if (m !== 0 || !reduced) {
            sb += sM;
            if (m !== n || !reduced) {
              sb += m;
              if (n !== 1 || !reduced) sb += "/" + n;
            }
            sb += " x";
          }
          if (C !== 0 || !reduced) {
            if (m !== 0 || sC === " - ") sb += sC;
            if (C !== B || !reduced) {
              sb += C;
              if (B !== 1 || !reduced) sb += "/" + B;
            } else {
              sb += "1";
            }
          }
          break;
        }

        case PARAMETRIC: {
          sb += "(x, y) = (" + p1.x + ", " + p1.y + ")";
          if (pos && (dx < 0 || dy < 0)) {
            dx = Math.abs(dx);
            dy = Math.abs(dy);
          }
          if (reduced) {
            const g = gcd(dy, dx);
            dy = idiv(dy, g);
            dx = idiv(dx, g);
          }
          sb += " + t(" + dx + ", " + dy + ")";
          break;
        }

        case IMPLICIT: {
          dx = Math.abs(dx);
          dy = Math.abs(dy);
          if (reduced) {
            const g = gcd(dy, dx);
            dy = idiv(dy, g);
            dx = idiv(dx, g);
          }
          sb += termExpr(1, dx, "y", p2.y, reduced, false);
          if (!pos) sb += " + ";
          sb += termExpr(pos ? -1 : 1, dy, "x", p2.x, reduced, false);
          sb += " = 0";
          break;
        }

        default:
          sb += equation(line, POINT_POINT, reduced);
      }
    } catch (e) {
      if (e instanceof RangeError) return null;
      throw e;
    }
    return sb;
  }

  /* ---------------------------------------------------------- the position */

  /** The position a new page starts from: the applet's own first line,
   * from (-1, 0) to (3, 2), with the page's 30px grid and origin. */
  function start() {
    return {
      lines: [{ p1: { x: -1, y: 0 }, p2: { x: 3, y: 2 } }],
      selected: 0,
      type: POINT_POINT,
      reduced: false,
      duplicate: true,   // the applet's canvas starts with duplication on
      showGrid: false,
      trace: false,
      axes: { originX: 150, originY: 250, tick: 30, minTick: 15 },
    };
  }

  const clone = (state) => JSON.parse(JSON.stringify(state));

  function selectLine(state, index) {
    if (index < 0 || index >= state.lines.length) return state;
    const next = clone(state);
    next.selected = index;
    return next;
  }

  /** Add a copy of the selected line, as the applet's Duplicate box does. */
  function duplicateLine(state) {
    if (state.selected === null) return state;
    const next = clone(state);
    next.lines.push(clone(state.lines[state.selected]));
    next.selected = next.lines.length - 1;
    return next;
  }

  /** Remove the last line; the applet keeps at least one. */
  function removeLastLine(state) {
    if (state.lines.length <= 1) return state;
    const next = clone(state);
    next.lines.pop();
    if (next.selected !== null && next.selected >= next.lines.length) {
      next.selected = next.lines.length - 1;
    }
    return next;
  }

  /** Move one endpoint of a line by (dx, dy) model units. */
  function moveEndpoint(state, index, which, dx, dy) {
    if (index < 0 || index >= state.lines.length) return state;
    if (which !== "p1" && which !== "p2") return state;
    const next = clone(state);
    const p = next.lines[index][which];
    p.x += dx;
    p.y += dy;
    return next;
  }

  /** Move a whole line (both endpoints) by (dx, dy) model units. */
  function moveLine(state, index, dx, dy) {
    return moveEndpoint(moveEndpoint(state, index, "p1", dx, dy), index, "p2", dx, dy);
  }

  function setLine(state, index, p1, p2) {
    if (index < 0 || index >= state.lines.length) return state;
    const next = clone(state);
    next.lines[index] = { p1: { x: p1.x, y: p1.y }, p2: { x: p2.x, y: p2.y } };
    return next;
  }

  function setOption(state, name, value) {
    const next = clone(state);
    if (name === "axes") next.axes = { ...next.axes, ...value };
    else next[name] = value;
    return next;
  }

  /* ----------------------------------------------------- view and geometry */

  /** Model point to board (SVG user-unit) point. */
  function modelToReal(axes, p) {
    return { x: axes.originX + p.x * axes.tick, y: axes.originY - p.y * axes.tick };
  }

  /** Board point to the nearest model grid point (CTKAxesDoub.GetNearest). */
  function nearest(axes, q) {
    return {
      x: Math.round((q.x - axes.originX) / axes.tick),
      y: Math.round((axes.originY - q.y) / axes.tick),
    };
  }

  /** Board point to exact model coordinates (CTKAxesDoub.ModelCoordinates). */
  function toModel(axes, q) {
    return { x: (q.x - axes.originX) / axes.tick, y: (axes.originY - q.y) / axes.tick };
  }

  /** The slope of a line, or null when it is vertical. */
  function slope(line) {
    const dx = line.p2.x - line.p1.x;
    if (dx === 0) return null;
    return (line.p2.y - line.p1.y) / dx;
  }

  /** The x- and y-intercepts, or null where the line is parallel to an axis. */
  function intercepts(line) {
    const m = slope(line);
    if (m === null) return { x: line.p1.x, y: null };
    if (m === 0) return { x: null, y: line.p1.y };
    return { x: line.p1.x - line.p1.y / m, y: line.p1.y - m * line.p1.x };
  }

  /** The equation of the selected line, or null when nothing is selected. */
  function selectedEquation(state) {
    if (state.selected === null) return null;
    return equation(state.lines[state.selected], state.type, state.reduced);
  }

  return {
    TYPES, POINT_POINT, GENERAL, NORMALIZED, INTERCEPT, POINT_SLOPE,
    SLOPE_INTERCEPT, PARAMETRIC, IMPLICIT,
    idiv, gcd, cutDigits,
    equation, selectedEquation,
    start, selectLine, duplicateLine, removeLastLine,
    moveEndpoint, moveLine, setLine, setOption,
    modelToReal, nearest, toModel, slope, intercepts,
  };
})();
