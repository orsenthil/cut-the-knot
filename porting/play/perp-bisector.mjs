// PerpBisector: explore the construction, drive both checkboxes both ways,
// visit the impossible and degenerate pictures, and finish with a reset.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs perp-bisector
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(
    name === "R" ? '#board [aria-label^="Radius handle R."]' : `#board [aria-label^="Point ${name}."]`);
  const position = async (name) => {
    const h = handle(name);
    return page.evaluate((el) => ({ x: +el.getAttribute("cx"), y: +el.getAttribute("cy") }), await h.elementHandle());
  };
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
  const status = async () => text("#status");

  await idle("#board .geom-handle");
  const opening = await status();
  log("opening:", opening);
  if (first && !opening.includes("midpoint")) throw new Error("the opening circles did not cross");

  // A larger radius: still the same line, now with the crossings farther out.
  await drag("R", { x: 300, y: 20 });
  const wide = await status();
  log("radius handle moved out:", wide);
  if (first && (!wide.includes("midpoint") || !(await page.locator("#status.done").count())))
    throw new Error("exploration did not finish the picture");

  // Impossible construction: the circles no longer reach one another.
  await drag("R", { x: 160, y: 200 });
  const apart = await status();
  log("radius too small:", apart);
  if (first && !apart.includes("do not meet")) throw new Error("no warning about separate circles");
  await shot("no-crossings");

  // Restore a wide radius and show the construction at the largest board size.
  await drag("A", { x: 12, y: 390 });
  await drag("B", { x: 438, y: 390 });
  await drag("R", { x: 438, y: 12 });
  const largest = await status();
  log("largest arrangement:", largest);
  if (first && !largest.includes("midpoint")) throw new Error("the large arrangement lost its crossings");
  await shot("large");

  // Show every mark, then hide them again; each click must flip its checkbox.
  await page.click("#namesBox");
  log("names on:", await status());
  if (first && !(await page.isChecked("#namesBox"))) throw new Error("Show names did not switch on");
  await page.click("#hintBox");
  const hinted = await status();
  log("hint on:", hinted);
  if (first && (!hinted.includes("Hint:") || !(await page.isChecked("#hintBox"))))
    throw new Error("Show hint did not switch on");
  await shot("hints");

  // Keyboard-only movement leaves focus on the moved handle after the redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (first && !focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await status());

  // Degenerate picture: A and B on the same spot, where the applet stops.
  const a = await position("A");
  await drag("B", a);
  const degenerate = await status();
  log("A and B together:", degenerate);
  if (first && !degenerate.includes("almost on top")) throw new Error("no warning when A and B coincide");
  await shot("degenerate");
  await drag("B", { x: 300, y: 200 });

  // Press every remaining control in both directions.
  await page.click("#hintBox");
  log("hint off:", await status());
  if (first && (await page.isChecked("#hintBox"))) throw new Error("Show hint did not switch off");
  await page.click("#namesBox");
  log("names off:", await status());
  if (first && (await page.isChecked("#namesBox"))) throw new Error("Show names did not switch off");
  await page.click("#resetBtn");
  const reset = await status();
  log("after Reset:", reset);
  if (first && !reset.includes("opening two circles")) throw new Error("Reset did not restore the picture");
  if (first && (await page.isChecked("#namesBox")) !== false) throw new Error("Reset changed Show names");
  await shot("reset");
};
