// Asymmetric Propeller: drag the points, move by keyboard, sweep the slider
// both ways and flip the parallelogram box, then start a new picture.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs propeller
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 400) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // Mouse: drag one of the three points and then L.
  await drag("P1", { x: 300, y: 300 });
  const moved = await text("#status");
  log("after dragging P1:", moved);
  if (!moved.includes("Moved P1")) throw new Error("dragging P1 was not reported");
  await drag("L", { x: 130, y: 120 });
  const movedL = await text("#status");
  log("after dragging L:", movedL);
  if (!movedL.includes("Moved L")) throw new Error("dragging L was not reported");

  // Keyboard only: arrows, one with Shift, must keep focus on the handle.
  await handle("P2").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point P2.")) throw new Error("keyboard focus left point P2");
  const keys = await text("#status");
  log("after keyboard moves:", keys);
  if (!keys.includes("Moved P2")) throw new Error("arrow keys did not move P2");

  await shot("explored");
  if (!first) return; // the dark run has all the screenshots it needs

  // The slider, both directions: Home to 0, End to 1, then a step back.
  await page.locator("#lambda").focus();
  await page.keyboard.press("Home");
  let s = await text("#status");
  log("slider at Home:", s);
  if (!s.includes("slider is at 0")) throw new Error("slider did not reach 0");
  await shot("slider-0");
  await page.keyboard.press("End");
  s = await text("#status");
  log("slider at End:", s);
  if (!s.includes("slider is at 1.00")) throw new Error("slider did not reach 1");
  await shot("slider-1");
  await page.keyboard.press("ArrowLeft");
  log("slider one step back:", await page.inputValue("#lambda"));
  await page.evaluate(() => {
    const el = document.getElementById("lambda");
    el.value = "100";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  log("slider back at the middle:", await text("#status"));

  // The parallelogram box, on and off.
  await page.locator("#para").check();
  if (!(await page.locator("#board .para-tri").isVisible())) throw new Error("parallelograms did not appear");
  log("parallelograms on:", await text("#status"));
  await shot("parallelograms");
  await page.locator("#para").uncheck();
  if (await page.locator("#board .para-tri").isVisible()) throw new Error("parallelograms did not go away");
  log("parallelograms off:", await text("#status"));

  // New points: P0 must move somewhere else.
  const before = await handle("P0").getAttribute("cx");
  await page.click("#newBtn");
  const after = await handle("P0").getAttribute("cx");
  log("New points moved P0 from", before, "to", after);
  if (before === after) throw new Error("New points did not move P0");

  // Finish at the far end: parallelograms on, slider at 1, so the blue
  // triangle sits on the amber one.
  await page.locator("#para").check();
  await page.locator("#lambda").focus();
  await page.keyboard.press("End");
  log("final:", await text("#status"));
  await shot("final");
};
