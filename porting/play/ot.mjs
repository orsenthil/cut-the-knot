// One-Two: a round to a win and a round to a loss (with two shapes a round is
// a single merge, and the leftover shape decides), keyboard for the win and
// the mouse for the loss. Then the Go button, the largest and smallest boards
// and the Random option, once.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs ot
export default async ({ page, first, log, shot, text }) => {
  const status = () => text("#status");
  const remaining = () => page.locator(".shape:not(.gone)");
  const setShapes = async (n) => {
    await page.uncheck("#randomBox");
    await page.fill("#nInput", String(n));
    await page.click("#resetBtn");
  };

  // A win: two shapes, merged by keyboard alone.
  let tries = 0;
  while (!/you win/.test(await status()) && tries++ < 12) {
    await setShapes(2);
    await remaining().nth(0).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
  }
  log("win after", tries, "tries:", await status());
  await shot("win");

  // A loss: the same, with the mouse.
  tries = 0;
  while (!/computer wins/.test(await status()) && tries++ < 12) {
    await setShapes(2);
    await remaining().nth(0).click();
    await remaining().nth(1).click();
  }
  log("loss after", tries, "tries:", await status());
  await shot("loss");

  if (!first) return; // the dark run only repeats the two rounds above

  // The Go button hands a move to the computer on a full board.
  await setShapes(5);
  await page.click("#goBtn");
  await page.waitForTimeout(750);
  log("after Go:", await status(), "| Go off:", await page.locator("#goBtn").isDisabled());

  // Largest board: twenty shapes.
  await setShapes(20);
  log("twenty shapes:", await remaining().count());
  await shot("max");

  // Smallest board: one shape, nothing to merge, Go is off.
  await setShapes(1);
  log("one shape:", await status(), "| Go off:", await page.locator("#goBtn").isDisabled());
  await shot("min");

  // Random size picks a length from 3 to 20 and fills the input in.
  await page.check("#randomBox");
  await page.click("#resetBtn");
  log("random shapes:", await remaining().count(), "input:", await page.inputValue("#nInput"));
};
