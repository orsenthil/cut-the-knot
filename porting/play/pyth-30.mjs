// Pyth30: explore the proof, drag all three corners, press Reset and make
// keyboard-only moves. Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pyth-30
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const statusClass = () => page.evaluate(() => document.getElementById("status").className);

  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 480) * svg.width,
      svg.y + (target.y / 400) * svg.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("b²/4")) throw new Error("the opening status did not describe the triangles");

  // Drag every handle: A shifts B vertically, B translates, C shifts B sideways.
  await drag("A", { x: 160, y: 210 });
  log("after dragging A:", await text("#status"));
  await drag("B", { x: 290, y: 190 });
  log("after dragging B:", await text("#status"));
  await drag("C", { x: 290, y: 60 });
  const explored = await text("#status");
  log("after dragging C:", explored);
  if (!explored.includes("c =") || !explored.includes("a² + b² = c²"))
    throw new Error("the status did not follow the drags");
  if (!(await statusClass()).includes("done")) throw new Error("exploration did not set .done");
  await shot("pyth-30");
  if (!first) return; // both themes have their screenshot now

  // Keyboard-only movement must leave focus on the moved point after redraw.
  await handle("A").focus();
  for (const key of ["ArrowRight", "ArrowUp", "ArrowLeft", "ArrowDown"]) await page.keyboard.press(key);
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after keyboard moves:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await text("#status"));

  // Make the other leg longer: the midpoint claim changes, and the status says so.
  await drag("A", { x: 130, y: 200 });
  const shortLeg = await text("#status");
  log("a > b:", shortLeg);
  if (!shortLeg.includes("ends early")) throw new Error("the a > b branch was not described");

  // Press the only button twice, as a player would: reset, explore, reset again.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the opening right triangle")) throw new Error("Reset did not act");
  await drag("C", { x: 265, y: 330 });
  log("after exploring again:", await text("#status"));
  await page.click("#resetBtn");
  log("final Reset:", await text("#status"));
};
