// Vecten: drag the corners into two shapes, run through every property,
// the rotate slider, the checkboxes and the keyboard, then check.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs vecten
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name} "]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };
  const setRotate = async (deg) => {
    await page.evaluate((d) => {
      const r = document.querySelector("#rotateRange");
      r.value = String(d);
      r.dispatchEvent(new Event("input", { bubbles: true }));
    }, deg);
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // A lopsided acute triangle first.
  await drag("A", -36, -28);
  await drag("C", 30, 8);
  log("lopsided:", await text("#status"));
  await shot("lopsided");

  // Then pull C below AB: the corners are now the other way round and the
  // squares still stand outward, on the far side of each side.
  await drag("C", -10, 130);
  log("flipped:", await text("#status"));
  await shot("flipped");

  if (!first) return; // the dark run only needs the screenshots above

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));

  // Every property in turn, with its measured status line.
  for (const mode of ["1", "2", "3", "4", "0"]) {
    await page.selectOption("#modeSel", mode);
    log(`property ${mode}:`, await text("#status"));
    if (mode === "2" || mode === "4") await shot(`property${mode}`);
  }
  await shot("overview-again");

  // Names and extra info, both ways.
  await page.check("#namesBox");
  await page.check("#hintBox");
  await page.selectOption("#modeSel", "1");
  log("names and extra info on, property 1:", await text("#status"));
  await shot("names-hint");
  await page.uncheck("#namesBox");
  await page.uncheck("#hintBox");
  log("names and extra info off:", await text("#status"));

  // The rotate slider reaches 90 degrees in Property 2 ...
  await page.selectOption("#modeSel", "2");
  await setRotate(90);
  log("rotate 90 in property 2:", await text("#rotateOut"), await text("#status"));
  await shot("rotate90");

  // ... and part-way in Property 1, then back to 0.
  await page.selectOption("#modeSel", "1");
  await setRotate(45);
  log("rotate 45 in property 1:", await text("#rotateOut"));
  await shot("rotate45");
  await setRotate(0);
  log("rotate back to 0:", await text("#rotateOut"));

  // Keyboard only: focus must stay on the dragged handle after two arrows.
  await handle("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  // The check button verifies all six properties for this triangle.
  await page.click("#checkBtn");
  log("after Check properties:", await text("#status"));
  await shot("checked");

  await page.click("#resetBtn");
  log("after final Reset:", await text("#status"));
  await shot("reset");
};
