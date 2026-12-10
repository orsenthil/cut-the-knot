// Wittenbauer: slide the shared setting to the thirds, then to the
// midpoints and the ends; move corners with mouse and with the keyboard.
// This is an illustration, so the "finish" is landing within 0.01 of a third.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs wittenbauer
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (labelPrefix) => page.locator(`#board [aria-label^="${labelPrefix}"]`);
  const drag = async (locator, dx, dy) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error("no handle to drag");
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };
  const setSlider = async (value) => {
    await page.evaluate((v) => {
      const el = document.getElementById("tSlider");
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };

  await idle("#board .div-handle");
  log("start:", await text("#status"));

  // Drag a corner into a different quadrilateral.
  await drag(handle("Corner B"), 26, -18);
  log("after dragging corner B:", await text("#status"));
  await shot("first");

  // Slide the shared setting to the thirds: the setting finishes.
  await setSlider(333);
  log("at the thirds:", await text("#status"));
  await shot("thirds");

  // The midpoints setting, where the full inner lines are drawn, and the far end.
  await setSlider(500);
  log("at the midpoints:", await text("#status"));
  await shot("midpoints");
  await setSlider(1000);
  log("at the far end:", await text("#status"));
  await shot("far-end");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard only: focus a marked point and move it along its side.
  await setSlider(220);
  await handle("Marked point on AB, near A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys on a marked point:", focused);
  log("status after keyboard:", await text("#status"));
  log("slider after keyboard:", await page.inputValue("#tSlider"));

  // Drag a marked point with the mouse: the setting follows along its side.
  await drag(handle("Marked point on AB, near A"), 18, 10);
  log("slider after dragging a marked point:", await page.inputValue("#tSlider"));

  // Show the diagonals both ways, then slide back to the thirds.
  await page.click("#diagonals");
  log("diagonals on:", await text("#status"));
  await page.click("#diagonals");
  await setSlider(333);
  log("back at the thirds:", await text("#status"));

  // Reset restores the starting diagram and setting.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  log("slider after Reset:", await page.inputValue("#tSlider"));
};
