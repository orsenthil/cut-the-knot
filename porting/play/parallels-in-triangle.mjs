// Two Parallels in a Triangle: slide X along BC, try both checkboxes in both
// directions, use the keyboard, then reset. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs parallels-in-triangle
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 400) * svg.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  if (await page.locator("#statementBox").isChecked() !== false)
    throw new Error("Statement should start unchecked");
  if (await page.locator("#namesBox").isChecked() !== true)
    throw new Error("Names should start checked, as in the Show=1 applet");

  // The midpoint of BC is x = 250: DE is longest there and the identity holds.
  await drag("X", { x: 250, y: 333 });
  const mid = await text("#status");
  log("X at the midpoint of BC:", mid);
  if (!mid.includes("1/DE = 1/BX + 1/CX")) throw new Error("the formula was not reported");
  if (await page.getAttribute("#status", "class") !== "done")
    throw new Error("exploring the diagram did not mark it done");
  await shot("midpoint");

  // Every option at its largest value, for the screenshot in both themes.
  await page.click("#namesBox"); // off
  if (await page.locator("#namesBox").isChecked() !== false)
    throw new Error("Names did not switch off");
  await page.click("#namesBox"); // back on
  await page.click("#statementBox"); // on
  if (await page.locator("#namesBox").isChecked() !== true ||
      await page.locator("#statementBox").isChecked() !== true)
    throw new Error("the checkboxes did not switch back on");
  log("both checkboxes on:", await text("#status"));
  await shot("statement");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Two keyboard-only moves must leave focus on the board after the redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() =>
    document.activeElement?.getAttribute("aria-label") || "");
  log("focus after keyboard moves:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await text("#status"));

  // Past C: the parallel survives but the page's reciprocal identity fails.
  await drag("X", { x: 460, y: 333 });
  const out = await text("#status");
  log("X past C:", out);
  if (!out.includes("past B or C")) throw new Error("outside state was not reported");
  await shot("outside");
  await drag("X", { x: 350, y: 333 });
  log("X back on BC:", await text("#status"));
  if (!(await text("#status")).includes("1/DE = 1/BX + 1/CX"))
    throw new Error("the formula did not come back");

  // Move the two ends of the base: UpgradePoints levels all three y values.
  await drag("B", { x: 120, y: 290 });
  await drag("C", { x: 390, y: 265 });
  const ys = await page.evaluate(() => {
    const cy = (name) => Number(document.querySelector(`#board [aria-label^="Point ${name}."]`)
      .getAttribute("cy"));
    return [cy("B"), cy("C"), cy("X")];
  });
  log("B, C and X y coordinates:", ys.join(", "));
  if (Math.max(...ys) - Math.min(...ys) > 1)
    throw new Error("moving B or C did not level the base with X");
  log("after moving the base:", await text("#status"));

  // Press every control in both directions, in playing order.
  await page.click("#statementBox");
  if (await page.locator("#statementBox").isChecked() !== false)
    throw new Error("Statement did not switch off");
  await page.click("#statementBox");
  await page.click("#namesBox");
  if (await page.locator("#namesBox").isChecked() !== false)
    throw new Error("Names did not switch off");
  await page.click("#namesBox");
  if (await page.locator("#namesBox").isChecked() !== true)
    throw new Error("Names did not switch back on");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset diagram:", reset);
  if (!reset.includes("BX = 233.0")) throw new Error("reset did not restore the opening picture");
  const bx = await handle("B").boundingBox();
  const svg = await page.locator("#board").boundingBox();
  if (!bx || !svg || Math.abs(bx.x + bx.width / 2 - (svg.x + (100 / 500) * svg.width)) > 3)
    throw new Error("reset did not restore point B");
};
