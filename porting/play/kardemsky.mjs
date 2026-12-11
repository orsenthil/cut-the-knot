// Kardemsky: the extremes of every option, a take and its Put back, two moves
// with the keyboard alone, then a whole 2x2 board cleared.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs kardemsky
const readBoard = (page) => page.$$eval(".cell-num", (els) => els.map((e) => Number(e.textContent)));
const cellIndex = (m, i, j) => i * m + j;

// A sequence of neighbouring pairs that clears a 2x2 board (D = 1, Speed off).
function clearSequence(values) {
  const start = values.slice();
  const seen = new Set();
  const path = [];
  const key = (v) => v.join(",");
  function dfs(v) {
    if (v.every((x) => x === 0)) return true;
    if (seen.has(key(v))) return false;
    seen.add(key(v));
    const pairs = [[0, 1], [0, 2], [1, 3], [2, 3]]; // 2x2 neighbours
    for (const [a, b] of pairs) {
      if (v[a] > 0 && v[b] > 0) {
        const w = v.slice();
        w[a]--; w[b]--;
        path.push([a, b]);
        if (dfs(w)) return true;
        path.pop();
      }
    }
    return false;
  }
  return dfs(start) ? path : null;
}

export default async ({ page, first, log, shot, text }) => {
  // Every option at its largest.
  await page.selectOption("#nSel", "10");
  await page.selectOption("#mSel", "10");
  await page.selectOption("#dSel", "20");
  log("largest board:", await text("#tally"));
  await shot("max-size");
  if (!first) return; // the dark run only needs the screenshot above

  // Speed subtraction both ways.
  await page.check("#fastChk");
  log("speed on:", await text("#status"));
  await page.uncheck("#fastChk");
  log("speed off:", await text("#status"));

  // Every option at its smallest.
  await page.selectOption("#nSel", "2");
  await page.selectOption("#mSel", "2");
  await page.selectOption("#dSel", "1");
  log("smallest board:", await text("#tally"));

  // A take by mouse, then Put back.
  let values = await readBoard(page);
  let pair = null;
  for (let i = 0; i < 4 && !pair; i++) {
    for (let j = i + 1; j < 4 && !pair; j++) {
      const adjacent = Math.abs(Math.floor(i / 2) - Math.floor(j / 2)) + Math.abs((i % 2) - (j % 2)) === 1;
      if (adjacent && values[i] > 0 && values[j] > 0) pair = [i, j];
    }
  }
  if (!pair) {
    await page.click("#resetBtn");
    values = await readBoard(page);
    pair = [0, 1];
  }
  await page.locator(".cell").nth(pair[0]).click();
  log("picked:", await text("#status"));
  await page.locator(".cell").nth(pair[1]).click();
  log("took:", await text("#status"));
  const afterTake = await readBoard(page);
  await page.click("#undoBtn");
  const afterUndo = await readBoard(page);
  log("put back:", await text("#status"), afterUndo.join("") === values.join("") ? "(exact)" : "(CHANGED)");
  log("the take changed the pair:", afterTake[pair[0]] < values[pair[0]] && afterTake[pair[1]] < values[pair[1]]);

  // Two takes with the keyboard alone: pick a cell with a positive neighbour,
  // press Enter, walk to the neighbour, press Enter.
  await page.evaluate(() => document.querySelectorAll(".cell")[0].focus());
  values = await readBoard(page);
  const neighbourOf = (k) => {
    const i = Math.floor(k / 2), j = k % 2;
    return [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]
      .filter(([r, c]) => r >= 0 && r < 2 && c >= 0 && c < 2)
      .map(([r, c]) => cellIndex(2, r, c));
  };
  for (let round = 0; round < 2; round++) {
    values = await readBoard(page);
    let from = -1, to = -1;
    for (let k = 0; k < 4 && from < 0; k++) {
      if (values[k] > 0) {
        const n = neighbourOf(k).find((x) => values[x] > 0);
        if (n !== undefined) { from = k; to = n; }
      }
    }
    if (from < 0) break;
    await page.evaluate((k) => document.querySelectorAll(".cell")[k].focus(), from);
    await page.keyboard.press("Enter");
    const dr = Math.floor(to / 2) - Math.floor(from / 2);
    const dc = (to % 2) - (from % 2);
    const arrow = dr < 0 ? "ArrowUp" : dr > 0 ? "ArrowDown" : dc < 0 ? "ArrowLeft" : "ArrowRight";
    await page.keyboard.press(arrow);
    await page.keyboard.press("Enter");
    log(`keyboard take ${round + 1}:`, await text("#status"));
  }

  // Clear the rest of the 2x2 board.
  values = await readBoard(page);
  const sequence = clearSequence(values);
  if (sequence) {
    for (const [a, b] of sequence) {
      await page.locator(".cell").nth(a).click();
      await page.locator(".cell").nth(b).click();
    }
  }
  log("after clearing:", await text("#status"));
  await shot("cleared");

  // A new board.
  const before = await readBoard(page);
  await page.click("#resetBtn");
  const after = await readBoard(page);
  log("new board differs:", before.join("") !== after.join(""), "|", await text("#tally"));
  await shot("new-board");
};
