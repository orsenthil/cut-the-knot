"use strict";

/*
 * Sierpinski Tremas, from Alexander Bogomolny's applet SierpinskiTremas.
 *
 * The middle triangle of a triangle is cut away; the same is done to each of
 * the three corner triangles, and so on. After k rounds 3^k closed triangles
 * of area 4^-k each remain. A click in one of them reveals its address: a
 * string of 1 (left), 2 (right) and 3 (top) saying which corner was kept at
 * every round. The key idea is that these maps shrink every triangle by a
 * factor of two, so an infinite address names exactly one point of the gasket.
 *
 * Transcribed from SierpinskiTremasCanvas.init / Triangle.Transform /
 * Triangle.Shrink / LocateSierpinski / DrawSierpinski: vertex 0 is bottom
 * left (address digit 1), vertex 1 bottom right (digit 2), vertex 2 the top
 * (digit 3). The child at vertex i has vertex j at the midpoint of vertex i
 * and vertex j, and its id is the parent id followed by i + 1. Steps run from
 * 0 to 8; Colorful fills each level with the next colour of a nine-colour
 * cycle (red, pink, blue, orange, dark green, magenta, cyan, gray, purple).
 * A click walks the same tree and flashes the deepest id containing the point.
 *
 * This file is the game's logic and nothing else: no document, no window, no
 * storage. It defines one global, SierpinskiTremasCore. The position is plain
 * data (numbers, strings, arrays, plain objects), so it can be saved for the
 * player's record and handed to the tutor as it is. Functions take a position
 * and return a new one; they do not change what they are given.
 */
const SierpinskiTremasCore = (() => {
  const BOARD = { width: 420, height: 320 };
  const STEPS = { min: 0, max: 8, def: 5 };
  const PALETTE = [
    "red", "pink", "blue", "orange", "dark green",
    "magenta", "cyan", "gray", "purple",
  ];
  const DIGITS = ["1", "2", "3"];

  const clampSteps = (v) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.max(STEPS.min, Math.min(STEPS.max, n)) : STEPS.def;
  };

  /** The triangle init() draws in a w x h canvas: two low corners, one high. */
  function defaultTriangle(w, h) {
    const insetX = w / 12;
    const insetY = Math.trunc(h / 12);
    return {
      A: { x: insetX, y: h - insetY },
      B: { x: w - insetX, y: h - insetY },
      C: { x: (insetX + 2 * (w - insetX)) / 3, y: insetY },
    };
  }

  /** The position a new picture starts from. */
  function start(options = {}) {
    const w = options.width || BOARD.width;
    const h = options.height || BOARD.height;
    const t = options.triangle || defaultTriangle(w, h);
    const centroid = {
      x: (t.A.x + t.B.x + t.C.x) / 3,
      y: (t.A.y + t.B.y + t.C.y) / 3,
    };
    return {
      steps: clampSteps(options.steps ?? STEPS.def),
      colorful: !!options.colorful,
      A: { x: t.A.x, y: t.A.y },
      B: { x: t.B.x, y: t.B.y },
      C: { x: t.C.x, y: t.C.y },
      address: null,
      addressAt: null,
      probe: centroid,
    };
  }

  const setSteps = (s, n) => {
    const steps = clampSteps(n);
    return steps === s.steps ? s : { ...s, steps, address: null, addressAt: null };
  };
  const setColorful = (s, on) => ({ ...s, colorful: !!on, address: null, addressAt: null });
  const setProbe = (s, p) => ({ ...s, probe: { x: p.x, y: p.y } });
  const withPoint = (s, name, p) => {
    if (!["A", "B", "C"].includes(name) || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return s;
    return { ...s, [name]: { x: p.x, y: p.y }, address: null, addressAt: null };
  };

  /** A triangle is three vertices and the id accumulated along its path. */
  function makeTriangle(v, id) {
    return {
      v: [{ x: v[0].x, y: v[0].y }, { x: v[1].x, y: v[1].y }, { x: v[2].x, y: v[2].y }],
      id: id || "",
    };
  }
  const root = (s) => makeTriangle([s.A, s.B, s.C], "");

  function midpoint(p, q) {
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  }

  /** Triangle.Transform(i): every new vertex is Midpoint(Vertex[i], Vertex[j]). */
  function transform(t, i) {
    const v = [];
    for (let j = 0; j < 3; j++) v.push(midpoint(t.v[i], t.v[j]));
    return makeTriangle(v, t.id + DIGITS[i]);
  }
  function shrink(t) {
    const kids = [];
    for (let i = 0; i < 3; i++) kids.push(transform(t, i));
    return kids;
  }

  /**
   * java.awt.Polygon.contains on the vertices rounded to integers, as
   * Triangle.Contains does. Even-odd crossing, with Java's truncating
   * division for the crossing abscissa.
   */
  function contains(t, p) {
    const v = t.v.map((q) => ({ x: Math.round(q.x), y: Math.round(q.y) }));
    const x = Math.round(p.x), y = Math.round(p.y);
    let inside = false;
    for (let i = 0, j = 2; i < 3; j = i++) {
      const yi = v[i].y, yj = v[j].y;
      if ((yi > y) !== (yj > y)) {
        const xi = v[i].x, xj = v[j].x;
        const crossing = Math.trunc(((xj - xi) * (y - yi)) / (yj - yi)) + xi;
        if (x < crossing) inside = !inside;
      }
    }
    return inside;
  }

  /**
   * LocateSierpinski: only triangles at depth `steps` are named. As in the
   * applet the walk visits every child, so on a rounded boundary the last
   * matching sibling wins.
   */
  function locate(s, p) {
    let address = null;
    function walk(t, depth) {
      if (depth < 0) return;
      if (depth === 0 && contains(t, p)) address = t.id;
      const kids = shrink(t);
      for (let i = 0; i < 3; i++) walk(kids[i], depth - 1);
    }
    walk(root(s), s.steps);
    return address;
  }
  const reveal = (s, p) => ({ ...s, address: locate(s, p), addressAt: { x: p.x, y: p.y }, probe: { x: p.x, y: p.y } });

  const centroid = (t) => ({
    x: (t.v[0].x + t.v[1].x + t.v[2].x) / 3,
    y: (t.v[0].y + t.v[1].y + t.v[2].y) / 3,
  });
  const twiceArea = (t) => {
    const [a, b, c] = t.v;
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  };
  const perimeter = (t) => {
    let p = 0;
    for (let i = 0; i < 3; i++) p += Math.hypot(t.v[(i + 1) % 3].x - t.v[i].x, t.v[(i + 1) % 3].y - t.v[i].y);
    return p;
  };

  /** The tree of drawn triangles, as one SVG path string per colour. */
  function drawGroups(s) {
    const groups = Array.from({ length: PALETTE.length }, () => []);
    function pathData(t) {
      const v = t.v.map((q) => `${Math.round(q.x)},${Math.round(q.y)}`);
      return `M${v[0]}L${v[1]}L${v[2]}Z`;
    }
    function walk(t, n) {
      // DrawSierpinski: with Colorful every level gets Colors[n % 9];
      // without it all levels but the last are painted with the background,
      // leaving just the deepest black triangles.
      if (s.colorful || n === 0) groups[s.colorful ? n % PALETTE.length : 0].push(pathData(t));
      if (n <= 0) return;
      for (const kid of shrink(t)) walk(kid, n - 1);
    }
    walk(root(s), s.steps);
    return groups.map((g) => g.join(""));
  }

  /** Barycentric coordinates of p in ABC (A, B, C weights). */
  function barycentric(s, p) {
    const { A, B, C } = s;
    const det = (B.y - C.y) * (A.x - C.x) + (C.x - B.x) * (A.y - C.y);
    const a = ((B.y - C.y) * (p.x - C.x) + (C.x - B.x) * (p.y - C.y)) / det;
    const b = ((C.y - A.y) * (p.x - C.x) + (A.x - C.x) * (p.y - C.y)) / det;
    return [a, b, 1 - a - b];
  }

  /** Address of the level-n triangle holding p, or null when p is in a trema. */
  function addressAt(s, p, n = s.steps, eps = 1e-10) {
    let [a, b, c] = barycentric(s, p);
    let code = "";
    for (let k = 0; k < n; k++) {
      if (a < -eps || b < -eps || c < -eps) return null;
      if (a >= 0.5 - eps) { code += "1"; a = 2 * a - 1; b *= 2; c *= 2; }
      else if (b >= 0.5 - eps) { code += "2"; b = 2 * b - 1; a *= 2; c *= 2; }
      else if (c >= 0.5 - eps) { code += "3"; c = 2 * c - 1; a *= 2; b *= 2; }
      else return null;
    }
    return code;
  }
  const inGasket = (s, p, levels = 16) => addressAt(s, p, levels) !== null;

  function triangleForPath(s, path) {
    let t = root(s);
    for (const digit of path) {
      if (!DIGITS.includes(digit)) return null;
      t = transform(t, DIGITS.indexOf(digit));
    }
    return t;
  }

  /** Exact counts on the applet's page: 3^k triangles of area 4^-k each. */
  function counts(k) {
    return {
      triangles: 3 ** k,
      areaEach: 4 ** -k,
      area: (3 / 4) ** k,
      removed: 1 - (3 / 4) ** k,
      perimeterFactor: (3 / 2) ** k,
    };
  }

  /** The sentence shown under the picture when something has been explored. */
  function describe(s) {
    const c = counts(s.steps);
    return `${s.colorful ? "Colourful, " : ""}${s.steps} step${s.steps === 1 ? "" : "s"}: ` +
      `${c.triangles} small triangles, each ${(c.areaEach).toPrecision(3)} of the whole.`;
  }

  return {
    BOARD, STEPS, PALETTE, DIGITS,
    clampSteps, defaultTriangle, start, setSteps, setColorful, setProbe, withPoint,
    makeTriangle, root, midpoint, transform, shrink, contains, locate, reveal,
    centroid, twiceArea, perimeter, drawGroups,
    barycentric, addressAt, inGasket, triangleForPath, counts, describe,
  };
})();
