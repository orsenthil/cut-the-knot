// Mixtilinear Concurrence: two configurations of the triangle and its three
// circles, with the applet's own checkboxes exercised in both directions.
// Run with: export NODE_PATH=$(npm root -g); node porting/play.mjs mixtilinear-concurrence
export default async ({ page, first, log, shot, text }) => {
  async function drag(index, dx, dy) {
    const handle = page.locator("#board .geom-handle").nth(index);
    const box = await handle.boundingBox();
    if (!box) throw new Error("handle " + index + " is not on the board");
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  }

  // Configuration 1: the applet's starting triangle, circles and three lines.
  await shot("start");
  log("at the start:", await text("#status"));

  // Configuration 2: move two corners, then reveal the incircle and the O–I line.
  await drag(0, 34, 16);
  await drag(1, -20, -10);
  await page.click("#lineChk");
  await page.click("#incircleChk");
  log("after moving A and B:", await text("#status"));
  await shot("moved");

  if (!first) return;

  // Keyboard alone: move A twice and check that focus stays on the board.
  const aHandle = page.locator("#board .geom-handle").nth(0);
  await aHandle.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  const focus = await page.evaluate(() =>
    document.activeElement && document.activeElement.getAttribute("aria-label"));
  log("focus after two arrow keys:", focus);
  log("after keyboard moves:", await text("#status"));

  // Press every control the page has, in a player's order.
  await page.click("#namesChk");
  log("names off:", await text("#status"));
  await page.click("#namesChk");
  await page.click("#lineChk");
  await page.click("#incircleChk");
  log("all overlays off:", await text("#status"));
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
