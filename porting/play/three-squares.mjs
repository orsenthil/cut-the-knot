// Three Squares: toggle names, angles and hint, then reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-squares
export default async ({ page, first, log, shot, text }) => {
  await page.click("#nameBox");
  await page.click("#angleBox");
  await page.click("#hintBox");
  log("with all overlays:", await text("#status"));
  await shot("overlays");
  if (!first) return; // the dark run only needs the screenshot above

  await page.click("#hintBox");
  log("angles only:", await text("#status"));

  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};
