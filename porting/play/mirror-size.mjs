// Mirror Size: two configurations of the illustration, with screenshots.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs mirror-size
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="${name} point"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // Configuration 1: a short person with high eyes, with the virtual images
  // and names shown. The two green mirror dots move together and stay half a
  // body height apart.
  await drag("Head", 0, 26);
  await drag("Eye", -18, 18);
  await page.check("#namesBox");
  await page.check("#reflectionsBox");
  log("first configuration:", await text("#status"));
  await shot("reflections-on");

  // Configuration 2: hold the eye level, then pull the toe down. The eye keeps
  // its height while the body and the mirror segment stretch.
  await page.check("#fixEyeBox");
  await drag("Toe", 14, 24);
  log("second configuration:", await text("#status"));
  await shot("eye-fixed");

  if (!first) return; // the dark run only needs the two screenshots above

  // Every option in both directions.
  for (const id of ["namesBox", "reflectionsBox", "fixEyeBox"]) await page.uncheck(`#${id}`);
  for (const id of ["namesBox", "reflectionsBox", "fixEyeBox"]) await page.check(`#${id}`);
  log("all options on:", await text("#status"));
  await shot("options-on");

  // Keyboard alone: focus must stay on the eye handle after two arrow keys.
  await page.uncheck("#fixEyeBox");
  await handle("Eye").focus();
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
