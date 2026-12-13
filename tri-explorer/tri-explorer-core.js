"use strict";

/*
 * Tri: "Triangle's Treasures", Alexander Bogomolny's triangle-centres
 * explorer. Drag the corners A, B, C of a triangle and the pedal point P,
 * and switch on any of the remarkable points, lines, circles and triangles
 * of triangle geometry.
 *
 * The applet's own twist is the WRT menu ("with respect to"): the same named
 * element can mean different things when the triangle it is measured in is
 * not ABC but one of its derivatives - the medial, anticomplementary,
 * tangential, incentral, excentral or pedal triangle. Each family keeps its
 * own list of switched-on elements, and the last family with anything on it
 * (or the one chosen in the WRT menu) is the reference triangle that is
 * drawn.
 *
 * The geometry is the applet's, ported formula by formula from TriCanvas and
 * from the shared GeoSDoub library (the comments name the Java method each
 * helper came from). The position is plain data, so it can be saved for the
 * player's record and the tutor as it is. This file has no document and no
 * window: it defines one global, TriExplorerCore.
 */
const TriExplorerCore = (() => {
  const PI = Math.PI;

  /* ------------------------------------------------------------------ points
   * DoubPoint is just an (x, y) pair; these are the vector operations the
   * applet's geometry library spells out one by one.
   */
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
  const mid = (p, q) => mul(add(p, q), 0.5);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sqDist = (p, q) => {
    const d = sub(p, q);
    return dot(d, d);
  };
  const dist = (p, q) => Math.sqrt(sqDist(p, q));

  /* ------------------------------------------------ GeoSDoub, transcribed */

  /** GeoSDoub.FindOrientation: +1 when p3 is left of p1->p2, else -1. */
  function orientation(p1, p2, p3) {
    const v = cross(sub(p2, p1), sub(p3, p1));
    return v > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate: turn q about the pivot p, clockwise for orient = -1. */
  function rotate(p, q, angle, orient) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const d = sub(q, p);
    return {
      x: p.x + c * d.x - orient * s * d.y,
      y: p.y + orient * s * d.x + c * d.y,
    };
  }

  /**
   * GeoSDoub.Intersect(DoubPoint, DoubPoint, DoubPoint, DoubPoint): the
   * crossing of the lines p1p2 and p3p4, or (NaN, NaN) when the applet's
   * determinant is under one square unit (its test for "parallel").
   */
  function intersect(p1, p2, p3, p4) {
    const d4 = p1.y - p2.y;
    const d6 = p2.x - p1.x;
    const d8 = p1.x * p2.y - p1.y * p2.x;
    const d10 = p3.y - p4.y;
    const d12 = p4.x - p3.x;
    const d14 = p3.x * p4.y - p3.y * p4.x;
    const d16 = d6 * d14 - d12 * d8;
    const d18 = d8 * d10 - d14 * d4;
    const d20 = d4 * d12 - d10 * d6;
    if (Math.abs(d20) < 1) return { x: NaN, y: NaN };
    return { x: d16 / d20, y: d18 / d20 };
  }

  /** GeoSDoub.NearestPoint: the foot of the perpendicular from p to line ab. */
  function nearest(p, a, b) {
    const d = sub(b, a);
    if (sqDist(a, p) < 0.1) return p;
    const t = dot(d, sub(p, a)) / dot(d, d);
    return { x: a.x + d.x * t, y: a.y + d.y * t };
  }

  /** GeoSDoub.ReflectPointInLine: mirror p in the line ab. */
  function reflect(p, a, b) {
    const angle = angleAt(a, b, p);
    const orient = orientation(a, b, p);
    return rotate(a, b, 2 * angle, orient);
  }

  /** GeoSDoub.ComputeAngle: the angle at p between q and r, in radians. */
  function angleAt(p, q, r) {
    const a = sqDist(p, r);
    const b = sqDist(p, q);
    const c = sqDist(q, r);
    const cos = (a + b - c) / 2 / dist(p, r) / dist(p, q);
    return Math.acos(Math.max(-1, Math.min(1, cos)));
  }

  /** GeoSDoub.FindCircumcenter, byte for byte (perpendicular bisectors). */
  function circumcenter(A, B, C) {
    const mAB = mid(A, B);
    const mAC = mid(A, C);
    const dAB = { x: mAB.x + (A.y - B.y), y: mAB.y - (A.x - B.x) };
    const dAC = { x: mAC.x + (A.y - C.y), y: mAC.y - (A.x - C.x) };
    return intersect(mAB, dAB, mAC, dAC);
  }

  /** GeoSDoub.FindIncenter: two half-angle rotations and their crossing. */
  function incenter(A, B, C) {
    const a = angleAt(A, B, C);
    const b = angleAt(B, C, A);
    const orient = orientation(A, B, C);
    const p = rotate(A, B, a / 2, orient);
    const q = rotate(B, C, b / 2, orient);
    return intersect(A, p, B, q);
  }

  /**
   * GeoSDoub.FindExcenter(A, B, C): the applet's own construction. Its
   * ShowExcircles calls it three times and names the results Ia, Ib, Ic, so
   * that is what they are here - the check script tests them against the
   * excentres computed from side lengths.
   */
  function excenter(A, B, C) {
    const b = angleAt(B, A, C);
    const c = angleAt(C, A, B);
    const orient = orientation(B, A, C);
    const p = rotate(B, C, (PI - b) / 2, orient);
    const q = rotate(C, B, (PI - c) / 2, -orient);
    return intersect(B, p, C, q);
  }

  /* ------------------------------------------------------------------ circles */

  const circle = (center, radius) => ({ c: center, r: radius });
  const circleThrough = (center, p) => circle(center, dist(center, p));

  /**
   * TriCanvas.CommonTangent: the radical axis of two circles as
   * a*x + b*y = c, exactly as the bytecode computes it.
   */
  function commonTangent(c1, c2) {
    return {
      a: 2 * (c1.c.x - c2.c.x),
      b: 2 * (c1.c.y - c2.c.y),
      c:
        c2.r * c2.r - c1.r * c1.r +
        c1.c.x * c1.c.x - c2.c.x * c2.c.x +
        c1.c.y * c1.c.y - c2.c.y * c2.c.y,
    };
  }

  /**
   * TriCanvas.CirclesTouch: the foot of the perpendicular from the first
   * centre onto the radical axis. For two circles that touch it is their
   * point of tangency (the axis is the common tangent there).
   */
  function circlesTouch(c1, c2) {
    const l = commonTangent(c1, c2);
    if (l.b === 0) {
      const t = -l.b / l.a;
      const u = l.c / l.a;
      const s = 1 + t * t;
      const y = (c1.c.y - t * u + t * c1.c.x) / s;
      return { x: t * y + u, y };
    }
    const t = -l.a / l.b;
    const u = l.c / l.b;
    const s = 1 + t * t;
    const x = (c1.c.x - t * u + t * c1.c.y) / s;
    return { x, y: t * x + u };
  }

  /* -------------------------------------------------------------- triangles */

  /**
   * Everything the explorer needs about one triangle. The centres are built
   * the way the applet builds them: its library's constructions, not
   * trilinear-coordinate shortcuts.
   */
  function triangle(A, B, C) {
    const a = dist(B, C);
    const b = dist(C, A);
    const c = dist(A, B);
    const s = (a + b + c) / 2;
    const area = Math.abs(cross(sub(B, A), sub(C, A))) / 2;
    const G = mul(add(add(A, B), C), 1 / 3);
    const O = circumcenter(A, B, C);
    // The applet's orthocenter: two altitudes, crossed.
    const Ha = nearest(A, B, C);
    const Hb = nearest(B, C, A);
    const H = intersect(A, Ha, B, Hb);
    const I = incenter(A, B, C);
    const Ia = excenter(A, B, C);
    const Ib = excenter(B, C, A);
    const Ic = excenter(C, A, B);
    const N = mid(O, H);
    const R = dist(O, A);
    const r = area / s;
    const Ma = mid(B, C);
    const Mb = mid(C, A);
    const Mc = mid(A, B);
    const Sp = incenter(Ma, Mb, Mc);
    const K = mul(add(add(mul(A, a * a), mul(B, b * b)), mul(C, c * c)), 1 / (a * a + b * b + c * c));
    return { A, B, C, a, b, c, s, area, G, O, H, I, Ia, Ib, Ic, N, R, r, Ma, Mb, Mc, Sp, K };
  }

  /* ---------------------------------------------------------- the families
   *
   * TriCanvas.update sets (A, B, C) to the vertices of the last family that
   * has anything switched on - or the one selected in the WRT menu - and
   * draws every element with respect to that triangle. The order is the
   * bytecode's; the applet leaves the Excentral family out of update (a
   * leftover: it fills ExcentralH but never reads it). This port treats it
   * like the others, so the WRT entry does what its name says.
   */
  const FAMILIES = [
    { id: "main", label: "ABC", menu: "ABC - reference triangle" },
    { id: "medial", label: "Medial", menu: "Medial" },
    { id: "pedal", label: "Pedal", menu: "Pedal" },
    { id: "anticomplementary", label: "Anticomplementary", menu: "Anticomplimentary" },
    { id: "tangential", label: "Tangential", menu: "Tangential" },
    { id: "incentral", label: "Incentral", menu: "Incentral" },
    { id: "excentral", label: "Excentral", menu: "Excentral" },
  ];
  const FAMILY_ORDER = FAMILIES.map((f) => f.id);

  /** The triangle the current family is drawn in, and the applet's dot size. */
  function familyTriangle(state) {
    const { A, B, C, P } = state;
    const t = triangle(A, B, C);
    let id = "main";
    for (const f of FAMILY_ORDER) {
      if (state.sets[f].length > 0 || state.wrt === f) id = f;
    }
    switch (id) {
      case "medial":
        return { id, A: t.Ma, B: t.Mb, C: t.Mc, r: 4 };
      case "pedal": {
        const Pa = nearest(P, B, C);
        const Pb = nearest(P, C, A);
        const Pc = nearest(P, A, B);
        return { id, A: Pa, B: Pb, C: Pc, r: 1 };
      }
      case "anticomplementary":
        return {
          id,
          A: add(sub(C, B), A),
          B: add(sub(A, C), B),
          C: add(sub(B, A), C),
          r: 2,
        };
      case "tangential": {
        const O = t.O;
        const tan = (p) => {
          const d = sub(p, O);
          return { x: p.x - d.y * 10, y: p.y + d.x * 10 };
        };
        const ta = { p: A, q: tan(A) };
        const tb = { p: B, q: tan(B) };
        const tc = { p: C, q: tan(C) };
        return {
          id,
          A: intersect(ta.p, ta.q, tb.p, tb.q),
          B: intersect(ta.p, ta.q, tc.p, tc.q),
          C: intersect(tc.p, tc.q, tb.p, tb.q),
          r: 3,
        };
      }
      case "incentral": {
        const I = t.I;
        return {
          id,
          A: intersect(A, I, B, C),
          B: intersect(B, I, C, A),
          C: intersect(C, I, A, B),
          r: 3,
        };
      }
      case "excentral":
        return { id, A: t.Ia, B: t.Ib, C: t.Ic, r: 3 };
      default:
        return { id, A, B, C, r: 6 };
    }
  }

  /* ------------------------------------------------------------------ items
   *
   * Every switch in the applet's four menus. `menu` is the AWT menu it lives
   * in; the port draws each in the family triangle currently in force.
   */
  const ITEMS = [
    // Points
    { id: "ninepointcenter", label: "9-Point Center", menu: "Points" },
    { id: "centroid", label: "Centroid", menu: "Points" },
    { id: "circumcenter", label: "Circumcenter", menu: "Points" },
    { id: "longchamps", label: "De Longchamps Point", menu: "Points" },
    { id: "excenters", label: "Excenters", menu: "Points" },
    { id: "feuerbach", label: "Feuerbach Point", menu: "Points" },
    { id: "gergonne", label: "Gergonne Point", menu: "Points" },
    { id: "incenter", label: "Incenter", menu: "Points" },
    { id: "lemoine", label: "Lemoine Point", menu: "Points" },
    { id: "midpoints", label: "Midpoints", menu: "Points" },
    { id: "nagel", label: "Nagel Point", menu: "Points" },
    { id: "orthocenter", label: "Orthocenter", menu: "Points" },
    { id: "pedalpoint", label: "Pedal Point", menu: "Points" },
    { id: "spieker", label: "Spieker Center", menu: "Points" },
    // Lines
    { id: "altitudes", label: "Altitudes", menu: "Lines" },
    { id: "anglebisectors", label: "Angle Bisectors", menu: "Lines" },
    { id: "eulerline", label: "Euler Line", menu: "Lines" },
    { id: "gergonnelines", label: "Gergonne Lines", menu: "Lines" },
    { id: "medians", label: "Medians", menu: "Lines" },
    { id: "midlines", label: "Midlines", menu: "Lines" },
    { id: "nagellines", label: "Nagel Lines", menu: "Lines" },
    { id: "perpendicularbisectors", label: "Perpendicular Bisectors", menu: "Lines" },
    { id: "symmedians", label: "Symmedians", menu: "Lines" },
    // Circles
    { id: "ninepointcircle", label: "9-Point Circle", menu: "Circles" },
    { id: "circumcircle", label: "Circumcircle", menu: "Circles" },
    { id: "excircles", label: "Excircles", menu: "Circles" },
    { id: "incircle", label: "Incircle", menu: "Circles" },
    { id: "spiekercircle", label: "Spieker Circle", menu: "Circles" },
    // Triangles
    { id: "anticomplementary", label: "Anticomplementary Triangle", menu: "Triangles" },
    { id: "excentral", label: "Excentral Triangle", menu: "Triangles" },
    { id: "extouch", label: "Extouch Triangle", menu: "Triangles" },
    { id: "gergonnetriangle", label: "Gergonne Triangle", menu: "Triangles" },
    { id: "incentral", label: "Incentral Triangle", menu: "Triangles" },
    { id: "medial", label: "Medial Triangle", menu: "Triangles" },
    { id: "orthic", label: "Orthic Triangle", menu: "Triangles" },
    { id: "tangential", label: "Tangential Triangle", menu: "Triangles" },
  ];
  const ITEM_IDS = ITEMS.map((i) => i.id);
  const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

  /* ------------------------------------------------------------------ state */

  function start() {
    const A = { x: 110, y: 330 };
    const B = { x: 400 , y: 300 };
    const C = { x: 250, y: 70 };
    const P = mul(add(add(A, B), C), 1 / 3);
    const sets = {};
    for (const f of FAMILY_ORDER) sets[f] = [];
    // The applet opens with ABC checked in the WRT menu and nothing drawn.
    sets.main = ["incenter", "circumcircle"];
    return {
      A,
      B,
      C,
      P,
      wrt: "main",
      sets,
      names: { vertices: true, otherPoints: true },
    };
  }

  const clone = (state) => ({
    A: { ...state.A },
    B: { ...state.B },
    C: { ...state.C },
    P: { ...state.P },
    wrt: state.wrt,
    sets: Object.fromEntries(FAMILY_ORDER.map((f) => [f, state.sets[f].slice()])),
    names: { ...state.names },
  });

  /** The family whose list is on screen (TriFrame.CurrentTriangle). */
  function currentFamily(state) {
    return state.wrt;
  }

  const isChecked = (state, id) => state.sets[state.wrt].includes(id);

  /** TriFrame.InsertItem / RemoveItem: one checkbox of the current family. */
  function toggle(state, id) {
    if (!ITEM_BY_ID[id]) return state;
    const next = clone(state);
    const set = next.sets[next.wrt];
    const at = set.indexOf(id);
    if (at >= 0) set.splice(at, 1);
    else set.push(id);
    return next;
  }

  /**
   * TriFrame.ResetWRT + ClearItemChecks + UpdateItemChecks: exactly one WRT
   * entry stays checked, and the visible checkboxes become that family's.
   */
  function setFamily(state, id) {
    if (!FAMILY_ORDER.includes(id)) return state;
    const next = clone(state);
    next.wrt = id;
    return next;
  }

  function setNames(state, which, on) {
    const next = clone(state);
    next.names[which] = !!on;
    return next;
  }

  /** Move any of A, B, C, P (the position is plain data). */
  function setPoint(state, name, p) {
    if (!["A", "B", "C", "P"].includes(name)) return state;
    const next = clone(state);
    next[name] = { x: p.x, y: p.y };
    return next;
  }

  /* --------------------------------------------------------------- features
   *
   * What to draw, as plain data: the reference triangle, then one entry per
   * switched-on element, each with a class the page styles. The UI does no
   * geometry at all.
   */
  function features(state) {
    const fam = familyTriangle(state);
    const A = fam.A;
    const B = fam.B;
    const C = fam.C;
    const out = {
      family: fam.id,
      radius: fam.r,
      triangle: { A, B, C },
      valid: false,
      points: [],
      segments: [],
      lines: [],
      circles: [],
      polygons: [],
    };
    if (!isFinite(A.x) || !isFinite(B.x) || !isFinite(C.x)) return out;
    if (Math.abs(cross(sub(B, A), sub(C, A))) < 1e-6) return out;
    out.valid = true;

    const t = triangle(A, B, C);
    const { a, b, c, s } = t;
    const set = state.sets[state.wrt];
    const on = (id) => set.includes(id);
    const nameOn = state.names.otherPoints;

    const point = (p, name, cls) => {
      if (!p || !isFinite(p.x) || !isFinite(p.y)) return;
      out.points.push({ p, name: nameOn ? name : null, cls: cls || "centre" });
    };
    const seg = (p, q, cls) => {
      if (!isFinite(p.x) || !isFinite(q.x)) return;
      out.segments.push({ a: p, b: q, cls: cls || "seg" });
    };
    const line = (p, q, cls) => {
      if (!isFinite(p.x) || !isFinite(q.x)) return;
      out.lines.push({ a: p, b: q, cls: cls || "line" });
    };
    const circ = (cc, cls) => {
      if (!cc || !isFinite(cc.c.x) || !isFinite(cc.r) || cc.r <= 0) return;
      out.circles.push({ c: cc.c, r: cc.r, cls: cls || "circle" });
    };
    const poly = (pts, cls) => {
      if (pts.some((p) => !isFinite(p.x))) return;
      out.polygons.push({ pts, cls: cls || "aux" });
    };

    // The three sides and their touch points, shared by several elements.
    const touch = {
      // incircle touch point on BC, CA, AB
      D: mul(add(mul(B, s - c), mul(C, s - b)), 1 / a),
      E: mul(add(mul(C, s - a), mul(A, s - c)), 1 / b),
      F: mul(add(mul(A, s - b), mul(B, s - a)), 1 / c),
      // excircle touch point on BC, CA, AB (opposite A, B, C)
      Da: mul(add(mul(B, s - b), mul(C, s - c)), 1 / a),
      Db: mul(add(mul(C, s - c), mul(A, s - a)), 1 / b),
      Dc: mul(add(mul(A, s - a), mul(B, s - b)), 1 / c),
    };
    const bisFoot = {
      A: intersect(A, t.I, B, C),
      B: intersect(B, t.I, C, A),
      C: intersect(C, t.I, A, B),
    };
    const symFoot = {
      A: mul(add(mul(B, b * b), mul(C, c * c)), 1 / (b * b + c * c)),
      B: mul(add(mul(C, c * c), mul(A, a * a)), 1 / (c * c + a * a)),
      C: mul(add(mul(A, a * a), mul(B, b * b)), 1 / (a * a + b * b)),
    };
    const tangentTri = () => {
      const circO = circleThrough(t.O, A);
      const tan = (p) => {
        const d = sub(p, t.O);
        return { x: p.x - d.y * 10, y: p.y + d.x * 10 };
      };
      return [
        intersect(A, tan(A), B, tan(B)),
        intersect(A, tan(A), C, tan(C)),
        intersect(C, tan(C), B, tan(B)),
      ];
    };

    /* ---- Points */
    if (on("midpoints")) {
      point(t.Ma, "Ma", "foot");
      point(t.Mb, "Mb", "foot");
      point(t.Mc, "Mc", "foot");
    }
    if (on("centroid")) point(t.G, "G");
    if (on("circumcenter")) point(t.O, "O");
    if (on("orthocenter")) point(t.H, "H");
    if (on("incenter")) point(t.I, "I");
    if (on("excenters")) {
      point(t.Ia, "Ia");
      point(t.Ib, "Ib");
      point(t.Ic, "Ic");
    }
    if (on("ninepointcenter")) point(t.N, "N");
    if (on("spieker")) point(t.Sp, "Sp");
    if (on("nagel")) {
      point(mul(add(add(mul(A, s - a), mul(B, s - b)), mul(C, s - c)), 1 / s), "Ng");
    }
    if (on("gergonne")) {
      point(intersect(A, touch.D, B, touch.E), "Ge");
    }
    if (on("lemoine")) point(t.K, "K");
    if (on("longchamps")) point(sub(mul(t.O, 2), t.H), "L");
    if (on("feuerbach")) {
      const F = circlesTouch(circle(t.N, t.R / 2), circle(t.I, t.r));
      point(F, "F", "special");
    }
    if (on("pedalpoint")) {
      seg(state.P, nearest(state.P, B, C), "dash");
      seg(state.P, nearest(state.P, C, A), "dash");
      seg(state.P, nearest(state.P, A, B), "dash");
      point(state.P, "P", "foot");
    }

    /* ---- Lines */
    if (on("medians")) {
      seg(A, t.Ma);
      seg(B, t.Mb);
      seg(C, t.Mc);
    }
    if (on("altitudes")) {
      seg(A, nearest(A, B, C));
      seg(B, nearest(B, C, A));
      seg(C, nearest(C, A, B));
    }
    if (on("anglebisectors")) {
      seg(A, bisFoot.A);
      seg(B, bisFoot.B);
      seg(C, bisFoot.C);
    }
    if (on("perpendicularbisectors")) {
      const perp = (m, u) => {
        const d = sub(u, m);
        return { x: m.x - d.y, y: m.y + d.x };
      };
      line(t.Ma, perp(t.Ma, sub(B, C)));
      line(t.Mb, perp(t.Mb, sub(C, A)));
      line(t.Mc, perp(t.Mc, sub(A, B)));
    }
    if (on("midlines")) {
      seg(t.Ma, t.Mb, "faint");
      seg(t.Mb, t.Mc, "faint");
      seg(t.Mc, t.Ma, "faint");
    }
    if (on("eulerline")) line(t.O, t.H);
    if (on("gergonnelines")) {
      seg(A, touch.D);
      seg(B, touch.E);
      seg(C, touch.F);
    }
    if (on("nagellines")) {
      seg(A, touch.Da);
      seg(B, touch.Db);
      seg(C, touch.Dc);
    }
    if (on("symmedians")) {
      seg(A, symFoot.A);
      seg(B, symFoot.B);
      seg(C, symFoot.C);
    }

    /* ---- Circles */
    if (on("circumcircle")) circ(circleThrough(t.O, A), "circle circum");
    if (on("incircle")) circ(circle(t.I, t.r), "circle incircle");
    if (on("excircles")) {
      circ(circle(t.Ia, dist(t.Ia, nearest(t.Ia, B, C))), "circle excircle");
      circ(circle(t.Ib, dist(t.Ib, nearest(t.Ib, C, A))), "circle excircle");
      circ(circle(t.Ic, dist(t.Ic, nearest(t.Ic, A, B))), "circle excircle");
    }
    if (on("ninepointcircle")) circ(circle(t.N, t.R / 2), "circle ninepoint");
    if (on("spiekercircle")) {
      const sp = triangle(t.Ma, t.Mb, t.Mc);
      circ(circle(sp.I, sp.r), "circle spieker");
    }

    /* ---- Triangles */
    if (on("medial")) poly([t.Ma, t.Mb, t.Mc]);
    if (on("orthic")) {
      poly([nearest(A, B, C), nearest(B, C, A), nearest(C, A, B)]);
    }
    if (on("anticomplementary")) {
      poly([add(sub(C, B), A), add(sub(A, C), B), add(sub(B, A), C)]);
    }
    if (on("excentral")) poly([t.Ia, t.Ib, t.Ic]);
    if (on("incentral")) poly([bisFoot.A, bisFoot.B, bisFoot.C]);
    if (on("tangential")) poly(tangentTri());
    if (on("gergonnetriangle")) poly([touch.D, touch.E, touch.F]);
    if (on("extouch")) poly([touch.Da, touch.Db, touch.Dc]);

    return out;
  }

  /** What the record and the tutor keep: the points and the switches. */
  function position(state) {
    return {
      A: state.A,
      B: state.B,
      C: state.C,
      P: state.P,
      wrt: state.wrt,
      checked: Object.fromEntries(FAMILY_ORDER.map((f) => [f, state.sets[f].slice()])),
      names: state.names,
    };
  }

  return {
    FAMILIES,
    FAMILY_ORDER,
    ITEMS,
    ITEM_IDS,
    start,
    toggle,
    setFamily,
    setNames,
    setPoint,
    isChecked,
    currentFamily,
    familyTriangle,
    triangle,
    features,
    position,
    // the geometry, for the check script and the tutor
    orientation,
    rotate,
    intersect,
    nearest,
    reflect,
    angleAt,
    circumcenter,
    incenter,
    excenter,
    circlesTouch,
    commonTangent,
  };
})();
