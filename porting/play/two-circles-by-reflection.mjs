// Two Circles By Reflection: drag X, move B with the keyboard, show every
// extra, then hide two of them again and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-circles-by-reflection
export default async ({ page, first, log, shot, text }) => {
  async function drag(selector, dx, dy) {
    const handle = page.locator(selector);
    const box = await handle.boundingBox();
    if (!box) throw new Error("handle " + selector + " is not on the board");
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  }

  await shot("start");

  // Drag X: both circles move, but the status still reports equal radii.
  await drag("#board .x-handle", -30, 25);
  log("after dragging X:", await text("#status"));
  await shot("drag-x");

  // Keyboard alone: focus B and nudge it; focus must stay on the B handle.
  const bHandle = page.locator("#board .geom-handle").nth(1);
  await bHandle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowLeft");
  const focused = await page.evaluate(() => document.activeElement && document.activeElement.getAttribute("aria-label"));
  log("after keyboard moves of B, focused:", focused);
  log("status:", await text("#status"));
  await shot("keyboard-b");

  if (!first) return;

  // Every option on, both ways: all extras on, then extra/bigCircles off.
  await page.check("#bisectorsChk");
  await page.check("#reflectionsChk");
  await page.check("#extraChk");
  await page.check("#bigCirclesChk");
  log("after showing everything:", await text("#status"));
  await shot("all-on");

  await page.uncheck("#extraChk");
  await page.uncheck("#bigCirclesChk");
  log("after hiding extra reflection and big circles:", await text("#status"));
  await shot("some-off");

  await page.uncheck("#namesChk");
  await page.check("#namesChk");
  log("after toggling names off and on:", await text("#status"));

  // The one button: back to the applet's starting diagram.
  await page.click("#newBtn");
  log("after New diagram:", await text("#status"));
  await shot("reset");
};
