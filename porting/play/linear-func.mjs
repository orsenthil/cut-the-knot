// Equations of a Line: every form, every switch both ways, a vertical line,
// the minimum grid size, and the keyboard. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs linear-func
export default async ({ page, first, log, shot, text }) => {
  const status = () => text("#status");
  log("start:", await status());
  await shot("start");

  // Every equation form, on the first line.
  for (const t of ["1", "2", "3", "4", "5", "6", "7", "0"]) {
    await page.selectOption("#eqType", t);
    log(`form ${t}:`, await status());
  }
  await page.selectOption("#eqType", "3");

  // Reduce on and off.
  await page.check("#reduceBox");
  log("intercepts, reduced:", await status());
  await shot("reduced");
  await page.uncheck("#reduceBox");
  log("intercepts, not reduced:", await status());

  // Show grid and trace cursor, on and off.
  await page.check("#gridBox");
  await page.check("#traceBox");
  await shot("grid-and-trace");
  await page.uncheck("#gridBox");
  await page.uncheck("#traceBox");

  // Move a point with the keyboard.
  const pointA = page.locator('#board circle[aria-label^="Point A of line 1"]');
  await pointA.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("after moving point A:", await status());
  await shot("moved-point");

  // A vertical line: push B onto A's x.
  const pointB = page.locator('#board circle[aria-label^="Point B of line 1"]');
  await pointB.focus();
  await page.keyboard.press("ArrowLeft");
  await page.selectOption("#eqType", "0");
  log("vertical, two points:", await status());
  await page.selectOption("#eqType", "4");
  log("vertical, point-slope:", await status());
  await page.selectOption("#eqType", "3");
  await shot("vertical");

  // Duplicate by keyboard (Duplicate starts on), move the copy, remove it.
  const hit = page.locator("#board .line-hit").first();
  await hit.focus();
  await page.keyboard.press("Enter");
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowDown");
  log("after duplicating and moving the copy:", await status());
  log("remove enabled:", String(await page.locator("#removeBtn").isEnabled()));
  await shot("duplicate");
  await page.click("#removeBtn");
  log("remove disabled again:", String(await page.locator("#removeBtn").isDisabled()));
  await shot("removed");

  // The origin and the scale dot; the scale has a smallest grid step.
  const origin = page.locator('#board circle[aria-label^="The origin"]');
  await origin.focus();
  for (let i = 0; i < 2; i++) await page.keyboard.press("ArrowLeft");
  const scale = page.locator('#board circle[aria-label^="The scale"]');
  await scale.focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await page.selectOption("#eqType", "5");
  log("after moving the origin and the scale:", await status());
  for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowLeft");
  log("scale pressed 20 times left (stops at 15):", await status());
  await shot("view-moved");

  if (!first) return;
};
