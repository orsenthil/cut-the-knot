// Neuberg Sangaku demo: two triangle configurations, no win or loss exists.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs neuberg-sangaku

export default async ({ page, first, log, shot, text }) => {
  const drag = async (label, fx, fy) => {
    const board = await page.locator("#board").boundingBox();
    const handle = await page.locator(`[aria-label^="${label}"]`).boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(board.x + board.width * fx, board.y + board.height * fy, { steps: 12 });
    await page.mouse.up();
  };

  log("start (equilateral, no fourth tangent):", await text("#status"));
  await shot("start");

  // Configuration 1: a slightly moved corner makes the triangle acute, so
  // the two highlighted circles share a centre and the radius formula holds.
  await drag("Corner A", 0.533, 0.499);
  log("acute:", await text("#status"));
  await shot("acute");

  // Keyboard play: focus must stay on the corner after the redraw.
  await page.locator('[aria-label^="Corner A"]').focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("focus after two arrow keys:",
    await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));
  log("after keyboard:", await text("#status"));
  await shot("keyboard");

  if (!first) return; // the dark run only needs the acute screenshot above

  // Every control in both directions, as a player would use them.
  await page.click("#namesCheck");
  log("names off:", await text("#status"));
  await shot("no-names");
  await page.click("#namesCheck");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));

  // Configuration 2: a larger move makes the triangle obtuse; the circle of
  // radius 2R+r is now an excircle of A'B'C' rather than its incircle.
  await drag("Corner A", 0.620, 0.415);
  log("obtuse:", await text("#status"));
  await shot("obtuse");

  await page.click("#namesCheck");
  await page.click("#resetBtn");
  log("final:", await text("#status"));
};
