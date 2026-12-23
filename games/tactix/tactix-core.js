"use strict";

/*
 * TacTix — Piet Hein's two-dimensional variant of Nim on a 4×4 board.
 *
 * On each turn, a player removes one or more contiguous chips from a single
 * row or a single column. In standard (misère) TacTix, the player forced to
 * take the last chip loses; in normal TacTix, the player who takes the last
 * chip wins.
 *
 * Exact solver: a 4×4 board has only 2^16 = 65,536 states, represented as a
 * 16-bit integer (bit r*4 + c is 1 when a chip is present). Every legal move
 * removes at least one chip, so the resulting bitmask is strictly smaller.
 * A single bottom-up pass from mask 0 to 65535 classifies every position as
 * winning (N-position) or losing (P-position) in both misère and normal play.
 *
 * This computer player is an original implementation based solely on the
 * published rules of Piet Hein's TacTix.
 */

const TactixCore = (function () {
  const N = 4;
  const CELLS = N * N;
  const FULL_MASK = (1 << CELLS) - 1;

  const HUMAN = 1;
  const COMPUTER = 2;

  const MODE_MISERE = "misere";
  const MODE_NORMAL = "normal";

  const LEVEL_BEGINNER = "beginner";
  const LEVEL_INTERMEDIATE = "intermediate";
  const LEVEL_EXPERT = "expert";

  // Precompute all 64 distinct contiguous-line move masks on the 4×4 board.
  const ALL_MOVES = (function buildMoves() {
    const seen = new Set();
    const moves = [];
    // Horizontal contiguous segments (includes all 16 single-cell moves)
    for (let r = 0; r < N; r++) {
      for (let c1 = 0; c1 < N; c1++) {
        let m = 0;
        for (let c2 = c1; c2 < N; c2++) {
          m |= 1 << (r * N + c2);
          if (!seen.has(m)) {
            seen.add(m);
            moves.push(m);
          }
        }
      }
    }
    // Vertical contiguous segments of length >= 2
    for (let c = 0; c < N; c++) {
      for (let r1 = 0; r1 < N; r1++) {
        let m = 1 << (r1 * N + c);
        for (let r2 = r1 + 1; r2 < N; r2++) {
          m |= 1 << (r2 * N + c);
          if (!seen.has(m)) {
            seen.add(m);
            moves.push(m);
          }
        }
      }
    }
    return moves;
  })();

  const MOVE_SET = new Set(ALL_MOVES);

  // Lazy-computed exact P/N tables: 1 = winning (N-position), 0 = losing (P-position).
  let tableMisere = null;
  let tableNormal = null;

  function computeTable(mode) {
    const win = new Uint8Array(1 << CELLS);
    // When mask === 0, the previous player just took the last chip.
    // In misère play, the previous player lost, so the side to move has won (1).
    // In normal play, the previous player won, so the side to move has lost (0).
    win[0] = mode === MODE_MISERE ? 1 : 0;

    const totalMoves = ALL_MOVES.length;
    for (let mask = 1; mask <= FULL_MASK; mask++) {
      let isWin = 0;
      for (let i = 0; i < totalMoves; i++) {
        const m = ALL_MOVES[i];
        if ((mask & m) === m && win[mask ^ m] === 0) {
          isWin = 1;
          break;
        }
      }
      win[mask] = isWin;
    }
    return win;
  }

  function getTable(mode) {
    if (mode === MODE_NORMAL) {
      if (!tableNormal) tableNormal = computeTable(MODE_NORMAL);
      return tableNormal;
    }
    if (!tableMisere) tableMisere = computeTable(MODE_MISERE);
    return tableMisere;
  }

  function popcount(x) {
    let c = 0;
    let v = x;
    while (v) {
      v &= v - 1;
      c++;
    }
    return c;
  }

  function idx(r, c) {
    return r * N + c;
  }

  function hasChip(mask, r, c) {
    return (mask & (1 << (r * N + c))) !== 0;
  }

  function other(side) {
    return side === HUMAN ? COMPUTER : HUMAN;
  }

  // Build the contiguous move mask between cell a and cell b if they lie in
  // the same row or column and every chip between them is present on `mask`.
  // Returns 0 if not a valid contiguous selection.
  function lineMask(mask, a, b) {
    if (a < 0 || a >= CELLS || b < 0 || b >= CELLS) return 0;
    const r1 = (a / N) | 0;
    const c1 = a % N;
    const r2 = (b / N) | 0;
    const c2 = b % N;
    if (r1 !== r2 && c1 !== c2) return 0;

    let m = 0;
    if (r1 === r2) {
      const lo = Math.min(c1, c2);
      const hi = Math.max(c1, c2);
      for (let c = lo; c <= hi; c++) {
        const bit = 1 << (r1 * N + c);
        if ((mask & bit) === 0) return 0;
        m |= bit;
      }
    } else {
      const lo = Math.min(r1, r2);
      const hi = Math.max(r1, r2);
      for (let r = lo; r <= hi; r++) {
        const bit = 1 << (r * N + c1);
        if ((mask & bit) === 0) return 0;
        m |= bit;
      }
    }
    return m;
  }

  function isLegalMove(mask, moveMask) {
    return moveMask > 0 && MOVE_SET.has(moveMask) && (mask & moveMask) === moveMask;
  }

  function legalMoves(mask) {
    const out = [];
    for (let i = 0; i < ALL_MOVES.length; i++) {
      const m = ALL_MOVES[i];
      if ((mask & m) === m) out.push(m);
    }
    return out;
  }

  // Returns true iff the player to move from `mask` has a forced win.
  function isWinning(mask, mode) {
    return getTable(mode)[mask] === 1;
  }

  // Returns all optimal (winning) move masks from `mask`, or [] if `mask` is losing.
  function winningMoves(mask, mode) {
    const win = getTable(mode);
    const out = [];
    for (let i = 0; i < ALL_MOVES.length; i++) {
      const m = ALL_MOVES[i];
      if ((mask & m) === m && win[mask ^ m] === 0) {
        out.push(m);
      }
    }
    return out;
  }

  // 180-degree central reflection of a move or board mask on 4×4.
  function mirrorMask(mask) {
    let out = 0;
    for (let i = 0; i < CELLS; i++) {
      if (mask & (1 << i)) out |= 1 << (CELLS - 1 - i);
    }
    return out;
  }

  function start(opts) {
    const o = opts || {};
    const mode = o.mode === MODE_NORMAL ? MODE_NORMAL : MODE_MISERE;
    const level =
      o.level === LEVEL_BEGINNER || o.level === LEVEL_INTERMEDIATE || o.level === LEVEL_EXPERT
        ? o.level
        : LEVEL_EXPERT;
    const humanFirst = o.humanFirst !== false;
    return {
      mask: FULL_MASK,
      mode,
      level,
      humanFirst,
      turn: humanFirst ? HUMAN : COMPUTER,
      winner: 0,
      lastMove: 0,
      lastBy: 0,
      moves: 0,
    };
  }

  function applyMove(state, moveMask) {
    if (state.winner !== 0) return false;
    if (!isLegalMove(state.mask, moveMask)) return false;

    const mover = state.turn;
    state.mask ^= moveMask;
    state.lastMove = moveMask;
    state.lastBy = mover;
    state.moves += 1;

    if (state.mask === 0) {
      state.winner = state.mode === MODE_MISERE ? other(mover) : mover;
    } else {
      state.turn = other(mover);
    }
    return true;
  }

  // Count how many non-winning (mistake) replies the opponent has from `nextMask`.
  // Used by Expert when stuck in a losing position to set the trickiest trap.
  function countOpponentTraps(nextMask, win) {
    let traps = 0;
    for (let i = 0; i < ALL_MOVES.length; i++) {
      const m = ALL_MOVES[i];
      if ((nextMask & m) === m && win[nextMask ^ m] === 1) {
        traps++;
      }
    }
    return traps;
  }

  function chooseMove(state, rand) {
    const r = rand || Math.random;
    const mask = state.mask;
    if (mask === 0) return 0;

    const legal = legalMoves(mask);
    if (legal.length === 0) return 0;

    const win = getTable(state.mode);
    const winning = [];
    for (let i = 0; i < legal.length; i++) {
      if (win[mask ^ legal[i]] === 0) winning.push(legal[i]);
    }

    const level = state.level || LEVEL_EXPERT;

    if (level === LEVEL_EXPERT) {
      if (winning.length > 0) {
        // In normal play, if the mirror of the opponent's last move is winning,
        // it's a clean, instructive reply; otherwise pick uniformly among winning moves.
        if (state.mode === MODE_NORMAL && state.lastMove) {
          const mirrored = mirrorMask(state.lastMove);
          if ((mask & mirrored) === mirrored && win[mask ^ mirrored] === 0) {
            return mirrored;
          }
        }
        return winning[Math.floor(r() * winning.length)];
      }
      // Losing position: prefer moves that leave the most tempting blunders for the opponent
      // and avoid immediately handing over the game on the next move if possible.
      let bestScore = -1;
      let best = [];
      for (let i = 0; i < legal.length; i++) {
        const m = legal[i];
        const next = mask ^ m;
        if (next === 0) continue; // never voluntarily lose on the spot if another move exists
        const score = countOpponentTraps(next, win) * 16 + popcount(next);
        if (score > bestScore) {
          bestScore = score;
          best = [m];
        } else if (score === bestScore) {
          best.push(m);
        }
      }
      if (best.length > 0) return best[Math.floor(r() * best.length)];
      return legal[Math.floor(r() * legal.length)];
    }

    if (level === LEVEL_INTERMEDIATE) {
      const chips = popcount(mask);
      if (winning.length > 0 && (chips <= 6 || r() < 0.72)) {
        return winning[Math.floor(r() * winning.length)];
      }
      // Avoid immediate self-loss if any safer move exists.
      const safe = legal.filter((m) => {
        const next = mask ^ m;
        return state.mode === MODE_MISERE ? next !== 0 : true;
      });
      const pool = safe.length > 0 ? safe : legal;
      return pool[Math.floor(r() * pool.length)];
    }

    // Beginner: plays winning move ~35% of the time (or if only <= 3 chips left),
    // otherwise picks a random move that doesn't immediately lose in misère.
    if (winning.length > 0 && (popcount(mask) <= 3 || r() < 0.35)) {
      return winning[Math.floor(r() * winning.length)];
    }
    const safe = legal.filter((m) => (state.mode === MODE_MISERE ? (mask ^ m) !== 0 : true));
    const pool = safe.length > 0 ? safe : legal;
    return pool[Math.floor(r() * pool.length)];
  }

  // Exact solver for an arbitrary square board size n×n (used to verify small-board
  // facts in the math section and logic tests, e.g. n = 2, 3, 4).
  function solveSquare(n, mode) {
    const total = n * n;
    const full = (1 << total) - 1;
    const moves = [];
    const seen = new Set();
    for (let r = 0; r < n; r++) {
      for (let c1 = 0; c1 < n; c1++) {
        let m = 0;
        for (let c2 = c1; c2 < n; c2++) {
          m |= 1 << (r * n + c2);
          if (!seen.has(m)) {
            seen.add(m);
            moves.push(m);
          }
        }
      }
    }
    for (let c = 0; c < n; c++) {
      for (let r1 = 0; r1 < n; r1++) {
        let m = 1 << (r1 * n + c);
        for (let r2 = r1 + 1; r2 < n; r2++) {
          m |= 1 << (r2 * n + c);
          if (!seen.has(m)) {
            seen.add(m);
            moves.push(m);
          }
        }
      }
    }
    const win = new Uint8Array(1 << total);
    win[0] = mode === MODE_MISERE ? 1 : 0;
    for (let mask = 1; mask <= full; mask++) {
      for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        if ((mask & m) === m && win[mask ^ m] === 0) {
          win[mask] = 1;
          break;
        }
      }
    }
    return win[full] === 1;
  }

  function cellsInMask(mask) {
    const out = [];
    for (let i = 0; i < CELLS; i++) {
      if (mask & (1 << i)) out.push(i);
    }
    return out;
  }

  return {
    N,
    CELLS,
    FULL_MASK,
    HUMAN,
    COMPUTER,
    MODE_MISERE,
    MODE_NORMAL,
    LEVEL_BEGINNER,
    LEVEL_INTERMEDIATE,
    LEVEL_EXPERT,
    ALL_MOVES,
    idx,
    hasChip,
    popcount,
    other,
    lineMask,
    isLegalMove,
    legalMoves,
    isWinning,
    winningMoves,
    mirrorMask,
    cellsInMask,
    start,
    applyMove,
    chooseMove,
    solveSquare,
  };
})();
