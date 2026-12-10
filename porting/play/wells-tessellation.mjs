// Wells Tessellation: flex the rhombus, make it a square, sweep the options.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs wells-tessellation
export default async ({ page, first, log, shot, idle, text }) => {
  const setLayers = async (value) => {
    await page.evaluate((value) => {
      const el = document.getElementById("layersInput");
      el.value = String(value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Flex the rhombus by dragging A and C, in two colours at 6 layers.
  await drag("A", 36, -18);
  await drag("C", -24, 26);
  await page.click("#twoColors");
  await setLayers(6);
  log("flexed, two colours:", await text("#status"));
  await shot("flexed");

  // The finished position: the rhombus is a square.
  await page.click("#squareBtn");
  log("square:", await text("#status"));
  await shot("square");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard movement keeps focus on the moved handle.
  await handle("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Colour bands, then every option to its largest value.
  await page.click("#colorBands");
  log("colour bands:", await text("#status"));
  await setLayers(99);
  log("layers above maximum (clamped):", await text("#status"));
  await shot("max-layers");

  // And below the minimum: 0 layers leaves only the rhombus outline.
  await setLayers(-5);
  log("layers below minimum (clamped to 0):", await text("#status"));
  await shot("zero-layers");

  // Back to one colour and the opening shape; press every button.
  await page.click("#oneColor");
  await setLayers(4);
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await page.click("#squareBtn");
  log("square again:", await text("#status"));
  await shot("square-again");
};
