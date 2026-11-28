// Para From Tri: move two corners, show both overlays, slide the whole
// quadrilateral, move with the keyboard, then press every control both ways.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs para-from-tri
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Corner ${name}."]`);
  const boardPoint = async (p) => {
    const svg = await page.locator("#board").boundingBox();
    if (!svg) throw new Error("no board");
    return { x: svg.x + (p.x / 600) * svg.width, y: svg.y + (p.y / 420) * svg.height };
  };
  const dragCorner = async (name, target) => {
    const dot = await handle(name).boundingBox();
    const to = await boardPoint(target);
    if (!dot) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
  };
  const slide = async (from, to) => {
    const a = await boardPoint(from), b = await boardPoint(to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // Make a skew quadrilateral; the four apices must follow their sides.
  await dragCorner("C", { x: 90, y: 300 });
  await dragCorner("D", { x: 420, y: 60 });
  const moved = await text("#status");
  log("after moving corners C and D:", moved);
  if (!moved.includes("Moved corner D")) throw new Error("corner drag did not redraw");

  // Both display options on: names and the parallelogram outline.
  await page.click("#namesBtn");
  await page.click("#paraBtn");
  const overlays = await text("#status");
  log("both overlays on:", overlays);
  if (!overlays.includes("Parallelogram on")) throw new Error("the parallelogram button did not switch on");
  await shot("explored");
  if (!first) return; // the dark run has the same screenshot

  // A pointer inside the pale quadrilateral slides all four corners.
  await slide({ x: 250, y: 200 }, { x: 290, y: 170 });
  const slid = await text("#status");
  log("after sliding the whole shape:", slid);
  if (!slid.includes("Slid the whole quadrilateral")) throw new Error("interior drag did not slide the shape");

  // Keyboard-only movement must leave focus on the moved corner.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Corner A.")) throw new Error("keyboard focus left the corner");
  const keyed = await text("#status");
  log("after keyboard moves:", keyed);
  if (!keyed.includes("Moved corner A")) throw new Error("arrow keys did not move the corner");

  // Press every control in both directions, in a player's order.
  await page.click("#namesBtn");
  log("names off:", await text("#status"));
  await page.click("#namesBtn");
  log("names on again:", await text("#status"));
  await page.click("#paraBtn");
  log("parallelogram off:", await text("#status"));
  await page.click("#paraBtn");
  const paraOn = await page.getAttribute("#paraBtn", "aria-pressed");
  log("parallelogram on again:", await text("#status"));
  if (paraOn !== "true") throw new Error("the parallelogram button lost its pressed state");

  await page.click("#newBtn");
  const reset = await text("#status");
  log("after New quadrilateral:", reset);
  if (!reset.includes("Back to the opening quadrilateral")) throw new Error("reset did not restore the picture");
  const namesOn = await page.getAttribute("#namesBtn", "aria-pressed");
  if (namesOn !== "true") throw new Error("reset changed the names choice");
  const statusClass = await page.getAttribute("#status", "class");
  log("status class:", statusClass || "");
  if (!statusClass || !statusClass.includes("done")) throw new Error("the record never saw a finished play");
};
