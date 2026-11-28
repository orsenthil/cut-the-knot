// Perp Indiameter: drag the triangle, then show every layer of the hint.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs perp-in-diameter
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
  const toScreen = async (p) => {
    const svg = await page.locator("#board").boundingBox();
    return { x: svg.x + (p.x / 500) * svg.width, y: svg.y + (p.y / 450) * svg.height };
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("AN and CL are both")) throw new Error("the equal lengths were not reported");

  // Move two corners: the equal-length claim must survive a new triangle.
  await drag("C", { x: 330, y: 120 });
  await drag("B", { x: 120, y: 220 });
  const moved = await text("#status");
  log("after dragging B and C:", moved);
  if (!moved.includes("AN and CL are both")) throw new Error("the claim disappeared after a drag");

  // Every option on, as the applet's four "Show" checkboxes allow.
  await page.check("#names");
  await page.check("#premises");
  await page.check("#statement");
  await page.check("#hint");
  const allOn = await text("#status");
  log("all four layers on:", allOn);
  if (!allOn.includes("right-angle marks") || !allOn.includes("crossbars") || !allOn.includes("Hint:"))
    throw new Error("one of the four switches did not change the drawing");
  await shot("all-on");
  if (!first) return; // the dark run has taken the same screenshot

  // Keyboard-only movement: focus must survive the redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await text("#status"));

  // Drag the whole triangle by grabbing its inside, as MoveablePoly did.
  const before = await page.evaluate(() =>
    [...document.querySelectorAll('#board [aria-label^="Point "]')].map((n) => n.getAttribute("cx") + "," + n.getAttribute("cy")).join(" "));
  const start = await toScreen({ x: 233, y: 244 });
  const end = await toScreen({ x: 250, y: 255 });
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 8 });
  await page.mouse.up();
  const after = await page.evaluate(() =>
    [...document.querySelectorAll('#board [aria-label^="Point "]')].map((n) => n.getAttribute("cx") + "," + n.getAttribute("cy")).join(" "));
  log("whole-triangle drag changed handles:", before !== after);
  if (before === after) throw new Error("dragging the inside did not move the triangle");

  // Press every switch in the other direction and back again.
  for (const id of ["#hint", "#statement", "#premises", "#names"]) await page.uncheck(id);
  log("all four layers off:", await text("#status"));
  for (const id of ["#names", "#premises", "#statement", "#hint"]) await page.check(id);
  log("all four layers on again:", await text("#status"));
  for (const id of ["#names", "#premises", "#statement", "#hint"]) {
    if (!(await page.isChecked(id))) throw new Error(`${id} lost its checked state`);
  }

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("New picture")) throw new Error("Reset did not report a fresh picture");
  if (!(await page.isChecked("#hint"))) throw new Error("Reset lost the hint switch");
};
