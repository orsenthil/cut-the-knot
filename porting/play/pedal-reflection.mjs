// Pedal Reflection: drag the dot and a corner, tick both options in both
// directions, then move a handle with the keyboard alone.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pedal-reflection
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // Slide the dot along its side and pull a corner: the red path still closes.
  await drag("P", 50, 0);
  await drag("C", -25, 25);
  log("after dragging:", await text("#status"));
  await shot("dragged");

  if (!first) return; // the dark run only needs the two screenshots above

  // Both options, on and then off again.
  for (const id of ["pedalBox", "altitudesBox"]) await page.check(`#${id}`);
  log("options on:", await text("#status"));
  await shot("options-on");
  for (const id of ["pedalBox", "altitudesBox"]) await page.uncheck(`#${id}`);
  log("options off:", await text("#status"));
  await shot("options-off");

  // Keyboard only: focus must stay on the moved handle after two arrows.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
