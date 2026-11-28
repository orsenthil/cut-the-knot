// Para In Triangle: reach the target, open the hint, then move every handle
// and press every control. Run with:
//   export NODE_PATH=$(npm root -g) && node porting/play.mjs para-in-triangle
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 450) * svg.width,
      svg.y + (target.y / 400) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  if (await page.locator("#hintBox").isDisabled() !== true)
    throw new Error("Hint should start disabled away from the target");

  // The target is the centroid of the opening triangle, (285, 800/3).
  await drag("O", { x: 285, y: 800 / 3 });
  const atTarget = await text("#status");
  log("O on the target:", atTarget);
  if (!atTarget.includes("on the target")) throw new Error("O did not reach the target");
  if (await page.locator("#hintBox").isDisabled() !== false)
    throw new Error("Hint did not become enabled at the target");

  await page.click("#hintBox");
  const hinted = await text("#status");
  log("hint ticked:", hinted);
  if (!hinted.includes("hint shows")) throw new Error("the hint did not appear");
  if (await page.getAttribute("#status", "class") !== "done")
    throw new Error("the picture was not marked explored");
  await shot("target-hint");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Keyboard-only moves must leave focus on the point after the redraw.
  await handle("O").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point O.")) throw new Error("keyboard focus left the point");
  log("after keyboard moves:", await text("#status"));
  if (await page.locator("#hintBox").isDisabled() !== true)
    throw new Error("moving off the target should disable Hint again");

  // Back to the target; the checkbox keeps its tick, as in the applet.
  await drag("O", { x: 285, y: 800 / 3 });
  if (await page.locator("#hintBox").isChecked() !== true)
    throw new Error("the hint tick was lost when O left the target");
  log("back on target:", await text("#status"));

  // Move the three corners; O keeps its barycentric mix and the target moves.
  await drag("A", { x: 130, y: 300 });
  await drag("B", { x: 390, y: 290 });
  await drag("C", { x: 240, y: 70 });
  const moved = await text("#status");
  log("after moving A, B and C:", moved);
  if (!moved.includes("target")) throw new Error("O should stay at the target while corners move");
  await shot("new-triangle");

  // Press every control in both directions.
  await page.click("#namesBox");
  log("names off:", await text("#status"));
  if (await page.locator("#namesBox").isChecked() !== false)
    throw new Error("Names did not switch off");
  await page.click("#namesBox");
  if (await page.locator("#namesBox").isChecked() !== true)
    throw new Error("Names did not switch back on");
  await page.click("#hintBox");
  if (await page.locator("#hintBox").isChecked() !== false)
    throw new Error("Hint did not switch off");
  await page.click("#hintBox");
  if (await page.locator("#hintBox").isChecked() !== true)
    throw new Error("Hint did not switch back on");

  // Drag O outside the triangle: the applet hides the parallels there.
  await drag("O", { x: 60, y: 60 });
  const outside = await text("#status");
  log("O outside:", outside);
  if (!outside.includes("outside ABC")) throw new Error("outside state was not reported");
  await drag("O", { x: 250, y: 220 });
  log("O back inside:", await text("#status"));

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset diagram:", reset);
  if (!reset.includes("Areas BOL")) throw new Error("reset did not restore the opening picture");
  const resetA = await handle("A").boundingBox();
  if (!resetA || Math.abs(resetA.x + resetA.width / 2 -
      ((await page.locator("#board").boundingBox()).x + (90 / 450) *
       (await page.locator("#board").boundingBox()).width)) > 2)
    throw new Error("reset did not restore point A");
};
