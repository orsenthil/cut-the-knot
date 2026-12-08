// Three Touching Circles: verify external mode with statement + hint, then internal mode.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-touching-circles
export default async ({ page, first, log, shot, text }) => {
  await page.click("#statementBox");
  await page.click("#hintBox");
  log("external + statement + hint:", await text("#status"));
  await shot("external-hint");
  if (!first) return; // dark run only needs the primary screenshot

  await page.click("#intRadio");
  log("internal + statement + hint:", await text("#status"));
  await shot("internal-hint");

  // Move center Q with keyboard to verify keyboard handle interaction
  await page.focus('.geom-handle.handle-q');
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("after moving Q:", await text("#status"));

  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};
