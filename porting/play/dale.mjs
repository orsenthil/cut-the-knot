// Dale's Concurrency: an illustration with nothing to win or lose.
// Drag dots with the mouse to their extremes, move dots with the
// keyboard alone, and press Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs dale
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // Drag dot 1 with the mouse: a changes, and dots 2, 5 and 6 follow.
  const board = await page.locator("#board").boundingBox();
  const dot1 = await page.locator('[aria-label^="Point 1"]').boundingBox();
  await page.mouse.move(dot1.x + dot1.width / 2, dot1.y + dot1.height / 2);
  await page.mouse.down();
  await page.mouse.move(board.x + board.width * 0.62, board.y + board.height * 0.55, { steps: 12 });
  await page.mouse.up();
  log("after dragging dot 1:", await text("#status"));
  await shot("dragged");

  // The largest setting: dot 6 to the far top-right of the picture.
  // This changes a and c at once and pushes other dots toward the edges.
  const dot6 = await page.locator('[aria-label^="Point 6"]').boundingBox();
  await page.mouse.move(dot6.x + dot6.width / 2, dot6.y + dot6.height / 2);
  await page.mouse.down();
  await page.mouse.move(board.x + board.width * 0.86, board.y + board.height * 0.16, { steps: 12 });
  await page.mouse.up();
  log("after dragging dot 6 to the corner:", await text("#status"));
  await shot("extreme");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard alone: focus stays on the handle after the redraws.
  const focusDot = page.locator('[aria-label^="Point 4"]');
  await focusDot.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  log("focus after keyboard moves:",
    await page.evaluate(() => document.activeElement?.getAttribute("aria-label")?.split(".")[0] || ""));
  log("after keyboard moves:", await text("#status"));
  await shot("keyboard");

  // Reset, then drag dot 5 the other way: the smallest setting.
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  const dot5 = page.locator('[aria-label^="Point 5"]');
  await dot5.focus();
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowDown");
  log("after pushing dot 5 down-left with the keyboard:", await text("#status"));
  await shot("small");

  await page.click("#newBtn");
  log("after Reset again:", await text("#status"));
  await shot("reset");
};
