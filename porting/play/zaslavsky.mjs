// Zaslavsky: drag the centre, a corner and the direction dot, then toggle
// every option both ways and play with the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs zaslavsky
export default async ({ page, first, log, shot, idle, text }) => {
  const label = { A: "Point A", B: "Point B", C: "Point C", P: "Centre point P", R: "Direction point R" };
  const handle = (name) => page.locator(`#board [aria-label^="${label[name]}"]`);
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

  // Move the centre and a corner: X, Y and Z move, but stay on one line.
  await drag("P", -30, 18);
  await drag("A", -20, -16);
  log("after dragging P and A:", await text("#status"));
  await shot("moved");

  // Turn the parallels by dragging the direction dot round its circle.
  await drag("R", 6, 26);
  log("after turning the direction:", await text("#status"));
  await shot("direction");

  if (!first) return; // the dark run only needs the screenshots above

  // Every option, in both directions.
  await page.check("#extrasBox");
  log("extras on:", await text("#status"));
  await shot("extras-on");
  for (const id of ["parallelsBox", "lineBox", "namesBox"]) await page.uncheck(`#${id}`);
  log("parallels, line and names off:", await text("#status"));
  await shot("options-off");
  for (const id of ["parallelsBox", "lineBox", "namesBox"]) await page.check(`#${id}`);
  await page.uncheck("#extrasBox");
  log("options restored:", await text("#status"));
  await shot("options-restored");

  // Keyboard only: focus must stay on the dragged handle after two arrows.
  await handle("R").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
