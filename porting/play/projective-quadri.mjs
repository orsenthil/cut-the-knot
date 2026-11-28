// Projective Quadri: explore the construction, then sweep the one option both
// ways. Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs projective-quadri
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(
    `#board [aria-label^="${"KLMN".includes(name) ? "Point" : "Corner"} ${name}."]`);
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

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("E, P and E'")) throw new Error("the starting picture has no collinear claim");

  // Move a corner, then a side point; K's prime partner has to follow and the
  // three crossings must stay on the highlighted line.
  await drag("B", { x: 420, y: 110 });
  log("after dragging B:", await text("#status"));
  await drag("K", { x: 250, y: 300 });
  const explored = await text("#status");
  log("after sliding K:", explored);
  if (!explored.includes("E, P and E' stay on the highlighted line"))
    throw new Error("the status did not report the moved construction");
  await shot("explored");
  if (!first) return; // the dark run only needs the picture

  // Keyboard-only moves must keep focus on the moved handle after each redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  let focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Corner A.")) throw new Error("keyboard focus left corner A");
  await handle("L").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two rider keys:", focused);
  if (!focused.startsWith("Point L.")) throw new Error("keyboard focus left rider L");
  log("after keyboard moves:", await text("#status"));

  // The applet's only option, shown both ways and back again.
  await page.click("#namesBtn");
  const off = await text("#status");
  log("names off:", off);
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "false" || !off.includes("Names are off"))
    throw new Error("Show names did not switch off");
  await shot("names-off");
  await page.click("#namesBtn");
  const on = await text("#status");
  log("names on:", on);
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "true" || !on.includes("Names are on"))
    throw new Error("Show names did not switch back on");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the starting quadrilateral"))
    throw new Error("Reset did not restore the starting picture");
  await shot("reset");
};
