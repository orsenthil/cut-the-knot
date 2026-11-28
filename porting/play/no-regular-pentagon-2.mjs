// No Regular Pentagon 2: two configurations of the same golden pentagon.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs no-regular-pentagon-2
export default async ({ page, first, log, shot, text }) => {
  log("starting pentagon:", await text("#readout"));
  log("starting status:", await text("#status"));
  await shot("start");

  const a = page.locator('#board circle[aria-label^="Point A."]');
  await a.focus();
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowUp");
  for (let i = 0; i < 12; i++) await page.keyboard.press("ArrowRight");
  log("after moving A:", await text("#readout"));
  log("after moving A, status:", await text("#status"));
  await shot("moved-a");

  if (!first) return;

  await page.click("#resetBtn");
  await page.uncheck("#namesBox");
  const c = page.locator('#board circle[aria-label^="Point C."]');
  await c.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowDown");
  for (let i = 0; i < 14; i++) await page.keyboard.press("ArrowLeft");
  log("after moving C:", await text("#readout"));
  log("focus kept after keyboard moves:", await page.evaluate(
    () => document.activeElement && document.activeElement.getAttribute("aria-label")));
  await page.check("#namesBox");
  await shot("moved-c");
};
