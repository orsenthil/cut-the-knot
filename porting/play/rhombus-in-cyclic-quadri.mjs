// Rhombus in a Cyclic Quadrilateral: an illustration, so the scenario explores
// both conclusions — a rhombus and a bisector that took the wrong turn — and
// ends with the "explored" (done) status. Drags move every handle, keyboard
// moves keep focus, and each button is swept in both directions.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs rhombus-in-cyclic-quadri
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(
    name === "O" ? '#board [aria-label^="Turn all four corners."]'
      : `#board [aria-label^="Corner ${name}."]`);

  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 280) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // The two checkboxes of the original panel, on first.
  await page.click("#rhombusBtn");
  await page.click("#namesBtn");
  log("rhombus and names on:", await text("#status"));
  if ((await page.getAttribute("#rhombusBtn", "aria-pressed")) !== "true" ||
      (await page.getAttribute("#namesBtn", "aria-pressed")) !== "true")
    throw new Error("the two buttons did not press");
  await shot("shown");

  // Drag each corner; the corners must stay on the dashed circle.
  await drag("A", { x: 214, y: 112 });
  await drag("B", { x: 145, y: 128 });
  await drag("C", { x: 155, y: 95 });
  await drag("D", { x: 192, y: 80 });
  log("after dragging A, B, C, D:", await text("#status"));
  await shot("dragged");

  // Two keyboard-only moves; focus must remain on the moved corner.
  await handle("C").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Corner C.")) throw new Error("keyboard focus left corner C");
  log("after keyboard moves:", await text("#status"));

  // Turn all four corners with the middle dot (an addition for touch players).
  await drag("O", { x: 230, y: 160 });
  log("after turning all four:", await text("#status"));
  await shot("turned");

  // Sweep both options backwards and forwards.
  await page.click("#rhombusBtn");
  if ((await page.getAttribute("#rhombusBtn", "aria-pressed")) !== "false")
    throw new Error("Show rhombus did not switch off");
  await page.click("#namesBtn");
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "false")
    throw new Error("Show names did not switch off");
  await page.click("#rhombusBtn");
  await page.click("#namesBtn");
  log("options swept both ways:", await text("#status"));

  // Reset restores the opening picture and keeps both choices.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("rhombus")) throw new Error("Reset did not restore the rhombus picture");
  await shot("reset");

  // A position from the logic test where the applet picks an outer bisector.
  const angles = [0, Math.PI / 8, Math.PI / 4, Math.PI / 2];
  const targets = await page.evaluate((a) => {
    const C = RhombusInCyclicQuadriCore;
    return a.map((angle) => C.pointOnCircle(C.BASE_CENTER, C.BASE_RADIUS, angle));
  }, angles);
  for (let i = 0; i < 4; i++) await drag("ABCD"[i], targets[i]);
  const outer = await text("#status");
  log("outer-bisector example:", outer);
  if (!outer.includes("not a rhombus")) throw new Error("the wrong-turn case was not announced");
  await shot("wrong-turn");
  if ((await page.getAttribute("#status", "class")).includes("done") === false)
    throw new Error("the illustration never became explored");

  // Put the opening picture back for the final screenshot.
  await page.click("#resetBtn");
  log("final:", await text("#status"));
  await shot("final");
};
