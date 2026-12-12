// Para Ngon: drag a corner, step the Cycle, turn Hint on and off, change N in
// both directions, and move a corner with the keyboard alone.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs para-ngon
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (i) => page.locator(`#board [aria-label^="Corner ${i}:"]`);
  const drag = async (i, dx, dy) => {
    const box = await corner(i).boundingBox();
    if (!box) throw new Error(`no handle for corner ${i}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // Pull one corner in, so the polygon is irregular but still even-sided.
  await drag(1, 46, -34);
  log("after dragging corner 2:", await text("#status"));
  await shot("dragged");

  // Two Cycle steps: the highlighted half and its balance point move.
  await page.click("#cycleBtn");
  await page.click("#cycleBtn");
  log("after two Cycle presses:", await text("#status"));
  await shot("cycle");

  // Hint on, then off.
  await page.check("#hintBox");
  log("hint on:", await text("#status"));
  await shot("hint-on");
  await page.uncheck("#hintBox");
  log("hint off:", await text("#status"));

  // N both ways: up to the largest value, one step past it (the applet's
  // off-by-one wrap lands on an odd N), then down to the smallest.
  for (let i = 0; i < 7; i++) await page.click("#nPlus");
  log("at the top:", await text("#nValue"), "-", await text("#status"));
  await shot("biggest");
  await page.click("#nPlus");
  log("one more + (wrap):", await text("#nValue"), "-", await text("#status"));
  await shot("odd-wrap");
  await page.click("#nMinus");
  log("one - after the wrap:", await text("#nValue"));
  for (let i = 0; i < 8; i++) await page.click("#nMinus");
  log("at the bottom:", await text("#nValue"), "-", await text("#status"));
  await shot("smallest");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard: two arrows on a focused corner; focus must stay on it.
  await corner(1).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  await page.click("#shuffleBtn");
  log("after Shuffle:", await text("#status"));
  await shot("shuffled");
};
