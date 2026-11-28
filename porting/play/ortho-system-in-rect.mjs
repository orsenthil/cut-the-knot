// Ortho System In Rect: an illustration, so there is no win or loss.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs ortho-system-in-rect
export default async ({ page, first, log, shot, idle, text }) => {
  await idle();
  log("configuration 1 (applet's ShowNames=1):", await text("#status"));
  await shot("names-and-hint");
  if (!first) return; // the dark run has the same first screenshot

  // Press every option in both directions, as a player exploring them would.
  await page.click("#namesBtn");   // off
  await page.click("#namesBtn");   // on
  await page.click("#statementBtn"); // on
  await page.click("#statementBtn"); // off
  await page.click("#statementBtn"); // on
  await page.click("#premiseBtn");   // on
  await page.click("#premiseBtn");   // off
  await page.click("#premiseBtn");   // on
  await page.click("#hintBtn");     // off
  await page.click("#hintBtn");     // on

  // Two keyboard-only drags: focus must stay on the handle after each redraw.
  const handles = page.locator('#board circle[role="button"]');
  await handles.nth(4).focus(); // P
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("P focus after two arrow keys:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));
  await handles.nth(0).focus(); // A
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  log("A focus after two arrow keys:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label")));

  await page.click("#checkBtn");
  log("configuration 2 (all four overlays, checked):", await text("#status"));
  log("status class:", await page.getAttribute("#status", "class"));
  await shot("all-overlays-checked");

  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await page.click("#newBtn"); // a second press is harmless
};
