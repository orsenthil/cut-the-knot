// Equivalent Fractions: sweep the pointer across the strip (equal fractions,
// a mixed window, both edges), leave the board, then walk the cursor with the
// keyboard and reset. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs fractions
export default async ({ page, first, log, shot, text }) => {
  await page.locator("#board").scrollIntoViewIfNeeded();
  const box = await page.locator("#board").boundingBox();
  const moveTo = async (x) => {
    // Board units: the viewBox is 400 by 580; y = 280 is between two rows.
    await page.mouse.move(box.x + (box.width * x) / 400, box.y + (box.height * 280) / 580);
  };

  log("at the start:", await text("#status"));

  // 3/5, 6/10 and 9/15 share the column at 236.
  await moveTo(236);
  log("at 3/5:", await text("#status"));
  await shot("lit");

  // 1/15 (44) and 1/16 (42) are both within the four-unit window at 43.
  await moveTo(43);
  log("between 1/15 and 1/16:", await text("#status"));

  // The strip's ends: every row's 0/d meets at 20, every d/d at 380.
  await moveTo(20);
  log("at the left edge:", await text("#status"));
  await moveTo(380);
  log("at the right edge:", await text("#status"));

  // Leaving the board is the applet's mouseReleased: the lines go off.
  await page.mouse.move(5, 5);
  log("after leaving the board:", await text("#status"));

  if (!first) return; // the dark run only needs the screenshot above

  // Keyboard alone: Tab reaches the cursor under the rows; the arrows move it.
  const cursor = page.locator('circle[aria-label^="Cursor"]');
  await cursor.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  log("cursor moved right:", await text("#status"));
  for (let i = 0; i < 8; i++) await page.keyboard.press("Shift+ArrowLeft");
  log("cursor moved left:", await text("#status"));
  log("focus after moving:",
    await page.evaluate(() => document.activeElement && document.activeElement.getAttribute("aria-label")));

  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await shot("reset");
};
