// Tricky Quickie demo (nothing to win): show the points on the starting
// pentagon, switch to 6 sides (the thick orange gaps), slide B0 with the
// keyboard, push the side count to both ends of its range, and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tricky-quickie

export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));
  await shot("start");

  // Show the applet's points and names on the pentagon.
  await page.click("#pointsCheck");
  await page.click("#namesCheck");
  log("points and names on:", await text("#status"));
  await shot("points-names");

  const dragB0 = async (fx, fy) => {
    const board = await page.locator("#board").boundingBox();
    const handle = await page.locator('[aria-label^="Starting point B0"]').boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(board.x + board.width * fx, board.y + board.height * fy, { steps: 10 });
    await page.mouse.up();
  };
  await dragB0(0.55, 0.62);
  log("after sliding B0:", await text("#status"));
  await shot("slid-b0");

  // Even number of sides: the orange B-C segments appear.
  await page.fill("#sidesInput", "6");
  await page.locator("#sidesInput").press("Enter");
  await page.locator("#sidesInput").blur();
  log("6 sides:", await text("#status"));
  await shot("six-sides");

  if (first) {
    // Keyboard: focus a corner, move it twice, focus must stay on it.
    await page.locator('[aria-label^="Corner A1."]').focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
    log("focused after keyboard moves:", focused);
    log("after keyboard:", await text("#status"));
    await shot("keyboard");

    // Largest side count, then smallest; the internal-touch option both ways.
    await page.fill("#sidesInput", "20");
    await page.locator("#sidesInput").press("Enter");
    await page.locator("#sidesInput").blur();
    log("20 sides:", await text("#status"));
    await shot("twenty-sides");

    await page.click("#internalCheck");
    log("internal touch on:", await text("#status"));
    await page.click("#internalCheck");

    await page.fill("#sidesInput", "3");
    await page.locator("#sidesInput").press("Enter");
    await page.locator("#sidesInput").blur();
    log("3 sides:", await text("#status"));
    await shot("three-sides");

    await page.click("#resetBtn");
    log("after reset:", await text("#status"));
  }

  await shot("final");
};
