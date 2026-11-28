// Pyth AG: explore the Colburn construction, press every control in both
// directions, then reset.  Run with:
//   export NODE_PATH=$(npm root -g) && node porting/play.mjs pyth-ag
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
      svg.y + (target.y / 450) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const dragBody = async (from, to) => {
    const svg = await page.locator("#board").boundingBox();
    if (!svg) throw new Error("no board");
    const at = (p) => ({ x: svg.x + (p.x / 500) * svg.width, y: svg.y + (p.y / 450) * svg.height });
    const start = at(from), end = at(to);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("y² = 2xz") || !opening.includes("x ="))
    throw new Error("the split of the slanted side is not reported");

  // Move C first: A follows its y and B follows its x, keeping the right angle.
  await drag("C", { x: 150, y: 330 });
  const afterC = await text("#status");
  log("after dragging C:", afterC);
  if (!afterC.includes("a =") || !afterC.includes("c =")) throw new Error("no lengths after C");

  // A slides horizontally, B vertically, exactly as in the Java applet.
  await drag("A", { x: 390, y: 330 });
  await drag("B", { x: 150, y: 140 });
  const afterLegs = await text("#status");
  log("after dragging A and B:", afterLegs);
  if (!(await page.locator("#status.done").count())) throw new Error("exploring did not finish the demo");

  // Both switches on (the largest amount of drawing the page offers).
  await page.click("#namesBox");
  await page.click("#hintBox");
  const withHint = await text("#status");
  log("names and hint on:", withHint);
  if (!withHint.includes("five circles")) throw new Error("the hint did not speak");
  if (!(await page.isChecked("#namesBox")) || !(await page.isChecked("#hintBox")))
    throw new Error("the switches did not stay on");
  if (!(await page.locator("#board .hint-circle:visible").count()))
    throw new Error("the hint circles are not drawn");
  await shot("pyth-ag");
  if (!first) return; // the dark run has taken the screenshot of the full picture

  // Keyboard-only movement must leave focus on the moved handle after redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await text("#status"));

  // The whole triangle is draggable by its interior, as in the applet.
  await dragBody({ x: 230, y: 260 }, { x: 250, y: 275 });
  log("after dragging the triangle:", await text("#status"));

  // Press every control again, in the other direction.
  await page.click("#hintBox");
  await page.click("#namesBox");
  if (await page.isChecked("#hintBox") || await page.isChecked("#namesBox"))
    throw new Error("the switches did not turn off again");
  log("switches off:", await text("#status"));
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("opening right triangle")) throw new Error("Reset did not restore the picture");
  if (!reset.includes("y² = 2xz")) throw new Error("Reset left an invalid picture");
};
