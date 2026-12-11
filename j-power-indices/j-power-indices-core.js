"use strict";

/*
 * Power indices for weighted voting, from Alexander Bogomolny's applet
 * JPowerIndices (the PowerIndicesApplet behind the Banzhaf and
 * Shapley-Shubik power index calculators on cut-the-knot.org).
 *
 * A weighted voting system: named players with weights, and a quota q. A
 * coalition wins when its total weight reaches q.
 *
 *   Banzhaf: player i is critical in a winning coalition when dropping i
 *   makes the coalition lose. i's power is its critical count over the sum
 *   of all the critical counts.
 *
 *   Shapley-Shubik: the players join in some order; the one who first pushes
 *   the running total to q is pivotal. i's power is i's pivotal count over
 *   n!, and every order has exactly one pivotal player.
 *
 * Neither is counted by listing coalitions or orders (2^51 and 51! for the
 * Electoral College). The applet uses generating functions instead:
 *
 *   the coefficient of x^s in the product over the other players of
 *   (1 + x^w) is the number of coalitions of those players weighing s, so
 *   player i swings exactly the coefficients with q - w_i <= s < q.
 *
 * Keeping a second variable y for the coalition size, c[k][s] counts the
 * coalitions of k others weighing s; a swing of size k is pivotal in
 * k! (n-1-k)! of the orders, which gives Shapley-Shubik.
 *
 * The applet truncates every polynomial at the player's own weight + 1 and
 * reads only degrees below the quota; this port does the same. Its Java
 * longs are mirrored with BigInt, so the counts are exact.
 *
 * The position is plain data: { set, mode, quota, players: [[name, weight], ...] }
 * where mode is "Banzhaf" or "SS" and a weight may be null (an empty box).
 * This file is the logic and nothing else: no document, no window.
 */

const JPowerIndicesCore = (() => {
  /* The six voting bodies the two applet pages pass as parameters. */
  const SAMPLES = [
    { name: "Electoral College (1990)", text: "QUOTA,270,California,54,New York,33,Texas,32,Florida,25,Pennsylvania,23,Illinois,22,Ohio,21,Michigan,18,New Jersey,15,N. Carolina,14,Georgia,13,Virginia,13,Massachusetts,12,Indiana,12,Missouri,11,Wisconsin,11,Tennessee,11,Washington,11,Maryland,10,Minnesota,10,Louisiana,9,Alabama,9,Kentucky,8,Arizona,8,S. Carolina,8,Colorado,8,Connecticut,8,Oklahoma,8,Oregon,7,Iowa,7,Mississippi,7,Kansas,6,Arkansas,6,W. Virginia,5,Utah,5,Nebraska,5,New Mexico,5,Maine,4,Nevada,4,New Hampshire,4,Hawaii,4,Idaho,4,Rhode Island,4,Montana,3,S. Dakota,3,Delaware,3,N. Dakota,3,Vermont,3,Alaska,3,Wyoming,3,D.C.,3" },
    { name: "Electoral College (2000)", text: "QUOTA,270,California,55,Texas,34,New York,31,Florida,27,Pennsylvania,21,Illinois,21,Ohio,20,Michigan,17,Georgia,15,New Jersey,15,N. Carolina,15,Virginia,13,Massachusetts,12,Indiana,11,Missouri,11,Tennessee,11,Washington,11,Arizona,10,Maryland,10,Minnesota,10,Wisconsin,10,Alabama,9,Colorado,9,Louisiana,9,Kentucky,8,S. Carolina,8,Connecticut,7,Iowa,7,Oklahoma,7,Oregon,7,Arkansas,6,Kansas,6,Mississippi,6,Nebraska,5,Nevada,5,New Mexico,5,Utah,5,W. Virginia,5,Maine,4,New Hampshire,4,Hawaii,4,Idaho,4,Rhode Island,4,Montana,3,S. Dakota,3,Delaware,3,N. Dakota,3,Vermont,3,Alaska,3,Wyoming,3,D.C.,3" },
    { name: "European Union (1995)", text: "quota,62,France,10,Germany,10,Italy,10,United Kingdom,10,Spain,8,Belgium,5,Greece,5,Netherlands,5,Portugal,5,Austria,4,Sweden,4,Denmark,3,Finland,3,Ireland,3,Luxemburg,2" },
    { name: "European Union (2004)", text: "quota,232,France,29,Germany,29,Italy,29,United Kingdom,29,Spain,27,Poland,27,Netherlands,13,Belgium,12,Greece,12,Portugal,12,Chech Republic,12,Hungary,12,Austria,10,Sweden,10,Denmark,7,Finland,7,Ireland,7,Slovakia,7,Lithuania,7,Latvia,4,Slovenia,4,Estonia,4,Cyprus,4,Luxemburg,4,Malta,2" },
    { name: "European Union (2007)", text: "quota,255,France,29,Germany,29,Italy,29,United Kingdom,29,Spain,27,Poland,27,Romania,14,Netherlands,13,Belgium,12,Greece,12,Portugal,12,Chech Republic,12,Hungary,12,Austria,10,Sweden,10,Bulgaria,10,Slovakia,7,Denmark,7,Finland,7,Ireland,7,Lithuania,7,Latvia,4,Slovenia,4,Estonia,4,Cyprus,4,Luxemburg,4,Malta,3" },
    { name: "Security Council", text: "quota,39,United States,7,Russia,7,China,7,United Kingdom,7,France,7,Nonpermanent member 1,1,Nonpermanent member 2,1,Nonpermanent member 3,1,Nonpermanent member 4,1,Nonpermanent member 5,1,Nonpermanent member 6,1,Nonpermanent member 7,1,Nonpermanent member 8,1,Nonpermanent member 9,1,Nonpermanent member 10,1" },
  ];

  const CUSTOM = "Custom";
  const MODES = ["Banzhaf", "SS"];
  const MAX_PLAYERS = 59; // Factorial.F in the applet has 60 entries, 0!..59!
  const MAX_WEIGHT = 1000;
  const MAX_QUOTA = 60000; // above 59 players of weight 1000

  /* ------------------------------------------------------------ positions */

  /** PowerIndicesDataFile: "quota,62,France,10,..." as name/value pairs. */
  function parseData(text) {
    const tokens = String(text).split(",").map((t) => t.trim()).filter((t) => t !== "");
    const data = { quota: 0, players: [] };
    for (let i = 0; i + 1 < tokens.length; i += 2) {
      if (tokens[i].toLowerCase() === "quota") data.quota = parseInt(tokens[i + 1], 10);
      else data.players.push([tokens[i], parseInt(tokens[i + 1], 10)]);
    }
    if (!data.players.length) data.players.push(["P_1", 0]);
    return data;
  }

  /** A position: a sample, the Custom table, or explicit players. */
  function start(options) {
    const o = options || {};
    const mode = MODES.includes(o.mode) ? o.mode : "Banzhaf";
    if (o.set === CUSTOM) return { set: CUSTOM, mode, quota: 0, players: [["P_1", 0]] };
    if (o.set) {
      const sample = SAMPLES.find((s) => s.name === o.set);
      if (sample) {
        const data = parseData(sample.text);
        return { set: sample.name, mode, quota: data.quota, players: data.players };
      }
    }
    if (Array.isArray(o.players)) {
      const players = o.players.slice(0, MAX_PLAYERS).map((p) => [
        String(p[0]).slice(0, 40),
        Number.isFinite(p[1]) ? p[1] : null,
      ]);
      return {
        set: typeof o.set === "string" ? o.set : CUSTOM,
        mode,
        quota: Number.isFinite(o.quota) ? Math.max(0, Math.min(MAX_QUOTA, Math.round(o.quota))) : 0,
        players: players.length ? players : [["P_1", 0]],
      };
    }
    return start({ set: SAMPLES[0].name, mode });
  }

  /**
   * Moves: { type: "set", name }, { type: "mode", mode }, { type: "quota", value },
   * { type: "weight", index, value }, { type: "add" }, { type: "remove", index }.
   * Anything else (or an out-of-range index) is refused with null.
   */
  function move(state, m) {
    if (!m) return null;
    if (m.type === "set") {
      if (m.name === CUSTOM) return { ...state, set: CUSTOM, quota: 0, players: [["P_1", 0]] };
      const sample = SAMPLES.find((s) => s.name === m.name);
      return sample ? start({ set: sample.name, mode: state.mode }) : null;
    }
    if (m.type === "mode") return MODES.includes(m.mode) ? { ...state, mode: m.mode } : null;
    if (m.type === "quota" && Number.isFinite(m.value)) {
      return { ...state, set: CUSTOM, quota: Math.max(0, Math.min(MAX_QUOTA, Math.round(m.value))) };
    }
    if (m.type === "weight" && Number.isInteger(m.index) && m.index >= 0 && m.index < state.players.length) {
      const players = state.players.map((p) => p.slice());
      const v = m.value === null || m.value === "" ? null : Number(m.value);
      players[m.index][1] = v === null || !Number.isFinite(v) ? null : v;
      return { ...state, set: CUSTOM, players };
    }
    if (m.type === "add" && state.players.length < MAX_PLAYERS) {
      let k = state.players.length + 1;
      while (state.players.some((p) => p[0] === `P_${k}`)) k++;
      return { ...state, set: CUSTOM, players: [...state.players.map((p) => p.slice()), [`P_${k}`, 0]] };
    }
    if (m.type === "remove" && Number.isInteger(m.index) && m.index >= 0 && m.index < state.players.length) {
      return { ...state, set: CUSTOM, players: state.players.filter((_, i) => i !== m.index).map((p) => p.slice()) };
    }
    return null;
  }

  /** The votes in all (an empty weight counts as none). */
  function total(state) {
    return state.players.reduce((a, p) => a + (Number.isInteger(p[1]) ? p[1] : 0), 0);
  }

  /* --------------------------------------------------------- arithmetic */

  const FACT = [1n];

  /** n! exactly (the applet keeps it in a double array, Factorial.F). */
  function fact(n) {
    while (FACT.length <= n) FACT.push(FACT[FACT.length - 1] * BigInt(FACT.length));
    return FACT[n];
  }

  /**
   * JIntPoly: coefficients of the product over the other players of
   * (1 + x^w), up to the total weight of those others. Degrees at or above
   * the quota never swing, so the applet's long array is cut there.
   */
  function poly(weights, skip, quota) {
    let others = 0;
    for (let j = 0; j < weights.length; j++) if (j !== skip) others += weights[j];
    const len = Math.min(quota, others + 1);
    if (len < 1) return [];
    const c = new Array(len).fill(0n);
    c[0] = 1n;
    let max = 0;
    for (let j = 0; j < weights.length; j++) {
      if (j === skip) continue;
      const w = weights[j];
      for (let d = Math.min(max, len - 1 - w); d >= 0; d--) {
        if (c[d] !== 0n) c[d + w] += c[d];
      }
      max = Math.min(max + w, len - 1);
    }
    return c;
  }

  /**
   * JIndexedJIntPoly: res[k] = the number of coalitions of k other players
   * weighing between quota - own and quota - 1.
   */
  function indexedPoly(weights, skip, quota) {
    const own = weights[skip];
    let others = 0;
    for (let j = 0; j < weights.length; j++) if (j !== skip) others += weights[j];
    const len = Math.min(quota, others + 1);
    const n = weights.length - 1;
    if (len < 1) return new Array(n + 1).fill(0n);
    const rows = Array.from({ length: n + 1 }, () => new Array(len).fill(0n));
    rows[0][0] = 1n;
    const maxDeg = new Array(n + 1).fill(-1);
    maxDeg[0] = 0;
    let maxK = 0;
    for (let j = 0; j < weights.length; j++) {
      if (j === skip) continue;
      const w = weights[j];
      for (let k = maxK; k >= 0; k--) {
        const row = rows[k];
        const up = rows[k + 1];
        const top = Math.min(maxDeg[k], len - 1 - w);
        for (let d = 0; d <= top; d++) {
          if (row[d] !== 0n) up[d + w] += row[d];
        }
        if (top >= 0) maxDeg[k + 1] = Math.max(maxDeg[k + 1], top + w);
      }
      maxK = Math.min(maxK + 1, n);
    }
    const lo = Math.max(0, quota - own);
    return rows.map((row) => {
      let sum = 0n;
      for (let d = lo; d < len; d++) sum += row[d];
      return sum;
    });
  }

  /* ------------------------------------------------------------- indices */

  /** ComputeBanzhaf: critical counts, their total, and the shares. */
  function banzhaf(weights, quota) {
    const counts = weights.map((w, i) => {
      const c = poly(weights, i, quota);
      let sum = 0n;
      for (let d = Math.max(0, quota - w); d < c.length; d++) sum += c[d];
      return sum;
    });
    const totalCount = counts.reduce((a, b) => a + b, 0n);
    const powers = counts.map((c) => (totalCount ? Number(c) / Number(totalCount) : 0));
    return { counts, total: totalCount, powers };
  }

  /** ComputeSS: pivotal counts, n!, and the shares. Equal weights share one poly. */
  function shapley(weights, quota) {
    const n = weights.length;
    const swings = [];
    for (let i = 0; i < n; i++) {
      swings.push(i > 0 && weights[i - 1] === weights[i] ? swings[i - 1] : indexedPoly(weights, i, quota));
    }
    const counts = swings.map((s) => s.reduce((acc, c, k) => acc + c * fact(k) * fact(n - 1 - k), 0n));
    const totalCount = fact(n);
    const powers = counts.map((c) => (totalCount ? Number(c) / Number(totalCount) : 0));
    return { counts, total: totalCount, powers };
  }

  /* ------------------------------------------------------------- compute */

  /**
   * The applet's Compute, with its messages: quota first (JPowerIndicesPanel
   * warns before calling), then each weight row. Returns
   * { ok: true, mode, quota, counts, total, powers, reached, totalWeight }
   * or { ok: false, mode, errors: [{ caption, message }] }.
   */
  function compute(state) {
    const errors = [];
    if (!Number.isInteger(state.quota) || state.quota < 1) {
      errors.push({ caption: "Please check quota", message: "Quota must be a positive integer" });
    }
    if (!state.players.length) {
      errors.push({ caption: "Check the table", message: "there is no player" });
    } else if (state.players.length > MAX_PLAYERS) {
      errors.push({ caption: "Check the table", message: `at most ${MAX_PLAYERS} players fit` });
    }
    state.players.forEach((p, i) => {
      if (p[1] === null || p[1] === undefined) {
        errors.push({ caption: "Check the table", message: `weight at row ${i + 1} is empty` });
      } else if (!Number.isInteger(p[1]) || p[1] < 0 || p[1] > MAX_WEIGHT) {
        errors.push({ caption: "Check the table", message: `weight at row ${i + 1} is inacceptable` });
      }
    });
    if (errors.length) return { ok: false, mode: state.mode, errors };

    const weights = state.players.map((p) => p[1]);
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    const r = state.mode === "SS" ? shapley(weights, state.quota) : banzhaf(weights, state.quota);
    return {
      ok: true,
      mode: state.mode,
      quota: state.quota,
      counts: r.counts,
      total: r.total,
      powers: r.powers,
      reached: totalWeight >= state.quota,
      totalWeight,
    };
  }

  return {
    SAMPLES, CUSTOM, MODES, MAX_PLAYERS, MAX_WEIGHT, MAX_QUOTA,
    parseData, start, move, total, fact, poly, indexedPoly, banzhaf, shapley, compute,
  };
})();
