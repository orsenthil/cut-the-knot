// Sum Of Arctangents: a demo. Find a right angle by dragging, push N to its
// extremes, move a corner by keyboard, press Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs sum-of-arctangents
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  let box = await board.boundingBox();
  // Logical drawing is 400 x 400 with a 26 px margin; N = 10 at the start.
  const at = (gx, gy, m = 10) => ({
    x: box.x + (box.width * (26 + (gx * 348) / m)) / 400,
    y: box.y + (box.height * (400 - 26 - (gy * 348) / m)) / 400,
  });
  const drag = async (from, to) => {
    await board.scrollIntoViewIfNeeded();
    box = await board.boundingBox();
    const a = at(...from), b = at(...to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up();
  };
  log("start:", await text("#status"));
  // C (1,2) is the right-isosceles apex for A (3,7): drag B to (6,0).
  await drag([8, 1], [6, 0]);
  log("after dragging B to (6,0):", await text("#status"));
  await shot("win");
  if (!first) return;

  await page.fill("#nInput", "100");
  await page.dispatchEvent("#nInput", "change");
  log("N = 100:", await text("#status"));
  await shot("n100");
  await page.fill("#nInput", "3");
  await page.dispatchEvent("#nInput", "change");
  log("N = 3 (corners kept outside the grid):", await text("#status"));
  await shot("n3");

  await board.focus();
  await page.keyboard.press("3");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.id);
  log("focus after two keyboard moves:", focused, "|", await text("#status"));

  await page.fill("#nInput", "10");
  await page.dispatchEvent("#nInput", "change");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await drag([8, 1], [3, 7]);
  log("B on A (no triangle):", await text("#status"));
  await shot("loss");
};
