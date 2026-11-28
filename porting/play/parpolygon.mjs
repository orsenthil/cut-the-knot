// Parpolygon: drag two corners, reveal the Hint dissection, move by keyboard,
// toggle Hint both ways and start a fresh parpolygon with New picture.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs parpolygon
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Corner ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for corner ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 360) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  if (!(await text("#status")).includes("Drag any numbered corner"))
    throw new Error("the opening status did not explain the drag");

  await drag("3", { x: 60, y: 230 });
  await drag("6", { x: 205, y: 130 });
  const moved = await text("#status");
  log("after two drags:", moved);
  if (!moved.includes("Corner 6 moved") || !moved.includes("equal area"))
    throw new Error("the drags did not report the matching triangle areas");
  if (!(await page.getAttribute("#status", "class")).includes("done"))
    throw new Error("exploration was not recorded as done");

  await page.click("#hintBtn");
  const on = await text("#status");
  log("Hint on:", on);
  if ((await page.getAttribute("#hintBtn", "aria-pressed")) !== "true")
    throw new Error("Hint did not switch on");
  if (!on.includes("Hint on") || !on.includes("three parallelograms"))
    throw new Error("Hint on did not describe the dissection in words");
  await shot("hint dissection");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Keyboard-only movement: the same SVG node is re-set, so focus survives.
  await handle("1").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Corner 1.")) throw new Error("keyboard focus left the corner");
  const keys = await text("#status");
  log("after keyboard moves:", keys);
  if (!keys.includes("Corner 1 moved")) throw new Error("the arrow keys did not move the corner");

  // The only option: Hint off and on again, each way with a distinct message.
  await page.click("#hintBtn");
  const off = await text("#status");
  log("Hint off:", off);
  if ((await page.getAttribute("#hintBtn", "aria-pressed")) !== "false")
    throw new Error("Hint did not switch off");
  if (!off.includes("Hint off")) throw new Error("Hint off kept the wrong message");
  await page.click("#hintBtn");
  if ((await page.getAttribute("#hintBtn", "aria-pressed")) !== "true")
    throw new Error("Hint did not switch back on");

  // The port's New picture button is last; Hint keeps its setting.
  await page.click("#resetBtn");
  const fresh = await text("#status");
  log("after New picture:", fresh);
  if (!fresh.includes("New picture") || !fresh.includes("parallel opposite sides"))
    throw new Error("New picture did not describe the fresh parpolygon");
  if ((await page.getAttribute("#hintBtn", "aria-pressed")) !== "true")
    throw new Error("New picture lost the Hint setting");
  await shot("new picture");
};
