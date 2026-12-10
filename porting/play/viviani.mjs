// Viviani: an inside view, the hint, keyboard moves, then P outside.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs viviani
export default async ({ page, first, log, shot, text }) => {
  const dragP = async (target) => {
    const svg = page.locator("#board");
    const box = await svg.boundingBox();
    const handle = page.locator('[aria-label^="Point P."]');
    const dot = await handle.boundingBox();
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      box.x + (target.x / 560) * box.width,
      box.y + (target.y / 340) * box.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  log("opening:", await text("#status"));

  // Inside the triangle, with the hint's equal segments made thick.
  await dragP({ x: 330, y: 190 });
  log("inside, statement on:", await text("#status"));
  await page.click("#hintBox");
  log("hint on:", await text("#status"));
  await shot("inside-hint");
  if (!first) return; // the dark run has taken its screenshot of the same view

  // Turn the boxes off and on again. With the statement off, the hint box
  // must be disabled, as it was in the original panel.
  await page.click("#namesBox");
  log("names off:", await text("#status"));
  await page.click("#hintBox");
  await page.click("#statementBox");
  const hintEnabled = await page.evaluate(() => !document.querySelector("#hintBox").disabled);
  log("hint enabled with statement off:", hintEnabled);
  if (hintEnabled) throw new Error("hint box should be disabled while the statement is off");
  await page.click("#statementBox");
  await page.click("#namesBox");
  log("statement and names back on:", await text("#status"));

  // Keyboard movement must keep the focus on P.
  const handle = page.locator('[aria-label^="Point P."]');
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowLeft");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("after arrow keys, focus is on:", focused);
  if (!focused.startsWith("Point P.")) throw new Error("keyboard focus left P");

  // Outside the triangle the ordinary distances no longer add to the altitude.
  await dragP({ x: 510, y: 120 });
  log("outside:", await text("#status"));
  await shot("outside");

  // Back inside, then reset to the opening point.
  await dragP({ x: 360, y: 185 });
  log("back inside:", await text("#status"));
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};
