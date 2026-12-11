// EuilicQuad1Tri is a picture with nothing to win. The shots show the start,
// the construction marks after dragging, the hint, and S below AB where the
// triangle ABQ stops being equilateral.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs equilic-quad-one-triangle
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    await handle(name).scrollIntoViewIfNeeded();
    const box = await handle(name).boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 14 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  await drag("S", -150, -20);
  await drag("C", -25, -40);
  await page.click("#construction");
  log("construction:", await text("#status"));
  await shot("construction");

  await page.click("#hint");
  await drag("D", 20, -40);
  log("hint:", await text("#status"));
  await shot("hint");

  await page.click("#resetBtn");
  await drag("S", -80, 260);
  log("below AB:", await text("#status"));
  await shot("below");

  // The largest shape: S beside A, then C pulled to the edge of the board.
  await page.click("#resetBtn");
  await drag("C", 40, -300);
  log("long sides:", await text("#status"));
  await shot("long");

  if (!first) return;

  await page.click("#resetBtn");
  await handle("S").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  log("focus after arrows:", await page.evaluate(() => document.activeElement.getAttribute("aria-label")));
  log("after keys:", await text("#status"));
  await page.click("#names");
  await shot("no-names");
};
