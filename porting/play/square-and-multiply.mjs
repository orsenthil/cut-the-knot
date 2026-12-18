// Square and Multiply: solve Gardner's 920^17 mod 2773 at par, trigger an
// overshoot loss, undo back to safety, and check keyboard shortcuts.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs square-and-multiply
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#goalExpr"), "|", await text("#status"));

  // Switch to Gardner's encrypt: 920^17 mod 2773 (par 5: S, S, S, S, M).
  await page.selectOption("#puzzleSelect", "gardner-enc");
  await page.click("#squareBtn");
  await page.click("#squareBtn");
  await page.click("#squareBtn");
  await page.click("#squareBtn");
  await page.click("#mulBtn");
  log("gardner win:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("win");

  if (!first) return;

  // Reset and overshoot with keyboard shortcut 's' x 5 (k = 32 > 17).
  await page.click("#resetBtn");
  for (let i = 0; i < 5; i++) await page.keyboard.press("s");
  log("overshoot:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("lose");

  // Undo with 'u' and finish with 'm'.
  await page.keyboard.press("u");
  await page.keyboard.press("m");
  log("undo+finish:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
};
