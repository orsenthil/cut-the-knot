// Adams' dissection: explore the picture, press both checkboxes in both
// directions, reset, and keep keyboard focus on the moved corner.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pyth-loomis-27g
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const statusClass = () => page.getAttribute("#status", "class");
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(svg.x + (target.x / 550) * svg.width,
      svg.y + (target.y / 500) * svg.height, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  log("initial status class:", await statusClass());

  // Move C around the Thales circle: the right angle is kept by the core.
  await drag("C", { x: 130, y: 180 });
  const moved = await text("#status");
  log("after dragging C:", moved);
  if (!moved.includes("square on every side")) throw new Error("no status after dragging C");
  if (!String(await statusClass()).includes("done")) throw new Error("exploration did not end");
  await shot("explored");

  if (!first) return; // the dark run has taken its screenshot of this view

  // Both options on, then both off again, pressing every button a player sees.
  await page.click("#colorsBtn");
  log("colors on:", await text("#status"));
  if (await page.getAttribute("#colorsBtn", "aria-pressed") !== "true")
    throw new Error("Show colors lost its pressed state");
  await page.click("#hintBtn");
  log("hint on:", await text("#status"));
  if (await page.getAttribute("#hintBtn", "aria-pressed") !== "true")
    throw new Error("Show hint lost its pressed state");
  const pieces = await page.locator("#board .piece").count();
  const dashes = await page.locator("#board .hint-line").count();
  log("visible pieces and hint lines:", pieces, dashes);
  if (pieces !== 20 || dashes !== 1) throw new Error("the picture did not show its pieces and hint");
  await shot("colors-and-hint");

  await page.click("#hintBtn");
  log("hint off:", await text("#status"));
  await page.click("#colorsBtn");
  log("colors off:", await text("#status"));
  if (await page.getAttribute("#colorsBtn", "aria-pressed") !== "false" ||
      await page.getAttribute("#hintBtn", "aria-pressed") !== "false")
    throw new Error("a checkbox did not switch off");

  // Keyboard-only movement must keep focus on the dragged corner after redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left corner A");
  log("after keyboard moves:", await text("#status"));

  // Move B the other way; the angle at C stays right and the status still speaks.
  await drag("B", { x: 410, y: 190 });
  log("after dragging B:", await text("#status"));

  // Reset restores the start but remembers the checkbox choices (both off).
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  if (!(await text("#status")).includes("starting right triangle"))
    throw new Error("Reset did not restore the starting picture");
};
