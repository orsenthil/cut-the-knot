// Propeller Tiling: explore the picture, exercise every control, and check
// that keyboard and pointer input keep the geometry in sync.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs propeller-tiling
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 600) * svg.width,
      svg.y + (target.y / 420) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // Move one A corner and one free P corner: both rebuild the whole tiling.
  await drag("A2", { x: 330, y: 330 });
  const movedA = await text("#status");
  log("after dragging A2:", movedA);
  if (!movedA.includes("Moved A2")) throw new Error("dragging A2 was not reported");
  await drag("P1", { x: 430, y: 70 });
  const movedP = await text("#status");
  log("after dragging P1:", movedP);
  if (!movedP.includes("Moved P1")) throw new Error("dragging P1 was not reported");
  await shot("explored");

  if (!first) return; // the dark run has all the screenshots it needs

  // Keyboard only: two arrows, one with Shift, must keep focus on the handle.
  await handle("A0").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point A0.")) throw new Error("keyboard focus left point A0");
  const keys = await text("#status");
  log("after keyboard moves:", keys);
  if (!keys.includes("Moved A0")) throw new Error("arrow keys did not move A0");

  // Drag the hexagon itself: all six handles must travel together.
  const centre = await page.evaluate(() => {
    const dots = [...document.querySelectorAll("#board .geom-handle")];
    const xs = dots.map((d) => d.getBoundingClientRect().x + d.getBoundingClientRect().width / 2);
    const ys = dots.map((d) => d.getBoundingClientRect().y + d.getBoundingClientRect().height / 2);
    return { x: xs.reduce((a, b) => a + b, 0) / xs.length,
             y: ys.reduce((a, b) => a + b, 0) / ys.length };
  });
  await page.mouse.move(centre.x, centre.y);
  await page.mouse.down();
  await page.mouse.move(centre.x + 12, centre.y + 8, { steps: 5 });
  await page.mouse.up();
  const figure = await text("#status");
  log("after dragging the hexagon:", figure);
  if (!figure.includes("Dragged the whole six-point figure")) throw new Error("shape drag was not reported");

  // Press every control, then sweep each switch both ways.
  await page.click("#namesBtn");
  const namesOn = await text("#status");
  log("names on:", namesOn);
  if (!(await page.getAttribute("#namesBtn", "aria-pressed"))) throw new Error("names switch did not turn on");
  await page.click("#namesBtn");
  log("names off:", await text("#status"));
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "false") throw new Error("names switch did not turn off");

  await page.click("#tilingBtn");
  const tilingOff = await text("#status");
  log("tiling off:", tilingOff);
  if (!tilingOff.includes("Only the home cell")) throw new Error("tiling switch did not hide the cells");
  await page.click("#tilingBtn");
  const tilingOn = await text("#status");
  log("tiling on:", tilingOn);
  if ((await page.getAttribute("#tilingBtn", "aria-pressed")) !== "true") throw new Error("tiling switch did not turn back on");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the opening triangle")) throw new Error("Reset did not restore the picture");
  await page.click("#randomBtn");
  const fresh = await text("#status");
  log("after New triangle:", fresh);
  if (!fresh.includes("fresh random triangle")) throw new Error("New triangle did not rebuild the picture");
  await shot("final");
};
