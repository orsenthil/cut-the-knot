// TwoLinePencils: both modes, every control in both directions, and the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-line-pencils
export default async ({ page, first, log, shot, idle, text }) => {
  const setRange = (id, value) => page.evaluate(([sel, v]) => {
    const el = document.getElementById(sel);
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, [id, value]);
  const drag = async (locator, dx) => {
    const box = await locator.boundingBox();
    if (!box) throw new Error("no handle to drag");
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("start");

  // Circle mode at the top of both ranges, then at the bottom.
  await setRange("nInput", 200);
  await setRange("shiftInput", 60);
  log("circle, 200 lines, shift 60:", await text("#status"));
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("circle-max");
  await setRange("nInput", 5);
  await setRange("shiftInput", -40);
  log("circle, 5 lines, shift -40:", await text("#status"));

  // Hyperbola mode, both directions.
  await page.check('input[name="mode"][value="hyperbola"]');
  log("hyperbola, 5 lines, shift -40:", await text("#status"));
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("hyperbola");
  await setRange("nInput", 41);
  await setRange("shiftInput", 5);
  log("hyperbola, 41 lines, shift 5:", await text("#status"));
  await setRange("shiftInput", 0);
  log("hyperbola, shift 0 (it flattens to two lines):", await text("#status"));

  // Back to Circle, where shift 0 has no crossings at all.
  await page.check('input[name="mode"][value="circle"]');
  log("circle, shift 0 (every pair parallel):", await text("#status"));

  if (!first) return; // the dark run only needs the screenshots

  // Shift back to a visible picture, then drag the right vertex left and
  // nudge the left one with the keyboard.
  await setRange("shiftInput", 5);
  const right = page.locator('#board [aria-label^="Right pencil vertex"]');
  const left = page.locator('#board [aria-label^="Left pencil vertex"]');
  await drag(right, -30);
  log("after dragging the right vertex left:", await text("#status"));
  log("right vertex label:", await page.evaluate(() =>
    document.querySelector('#board [aria-label^="Right pencil vertex"]')?.getAttribute("aria-label") || ""));

  await left.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  log("focus after two arrows:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));
  log("status after keyboard:", await text("#status"));
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("moved");

  // Every remaining control once more, then Reset.
  await setRange("shiftInput", 20);
  await setRange("shiftInput", -20);
  await page.check('input[name="mode"][value="hyperbola"]');
  await page.check('input[name="mode"][value="circle"]');
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};
