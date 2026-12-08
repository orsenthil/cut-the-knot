// Tangent and Equilateral Triangle: there is no win or loss, so the scenario
// turns the line, presses every control in both directions, checks keyboard
// focus and finishes with the line outside the base.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tangent-and-equilateral-triangle
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = page.locator('#board [aria-label^="Point P"]');
  await idle("#board .geom-handle");

  const dragTo = async (x, y) => {
    const box = await handle.boundingBox();
    const board = await page.locator("#board").boundingBox();
    if (!box || !board) throw new Error("no P handle or board");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(board.x + (x / 500) * board.width, board.y + (y / 300) * board.height, { steps: 12 });
    await page.mouse.up();
  };

  log("start:", await text("#status"));
  await shot("start");

  await page.uncheck("#namesBox");
  await page.uncheck("#hintBox");
  log("names and hint off:", await text("#status"));
  await shot("bare");

  await page.check("#namesBox");
  await page.check("#hintBox");
  await page.check("#stmtBox");
  await dragTo(250, 20);
  log("line cuts the base:", await text("#status"));
  await shot("inside");

  if (first) {
    await handle.focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Shift+ArrowDown");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
    log("focus after two key presses:", focused);
    log("after keyboard:", await text("#status"));
    if (!/^Point P/.test(focused)) throw new Error("keyboard focus left the P handle");
    await shot("keyboard");
  }

  await page.uncheck("#stmtBox");
  await dragTo(460, 260);
  log("line outside the base:", await text("#status"));
  await shot("outside");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
