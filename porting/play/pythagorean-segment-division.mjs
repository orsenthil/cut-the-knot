// Pythagorean Segment Division: drag both endpoints, explore with the keyboard,
// press every control and sweep N past both ends of the applet's range.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pythagorean-segment-division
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
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 250) * svg.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("AP = AB/N")) throw new Error("the opening status did not describe the division");
  await shot("opening");

  // Drag each handle: the other endpoint follows vertically, as in the applet.
  await drag("A", { x: 70, y: 140 });
  log("after dragging A:", await text("#status"));
  await drag("B", { x: 190, y: 85 });
  const explored = await text("#status");
  log("after dragging B:", explored);
  if (!explored.includes("AP = AB/N")) throw new Error("the status did not follow the drags");
  if (!(await statusClass()).includes("done")) throw new Error("exploration did not set .done");
  await shot("explored");
  if (!first) return; // both themes have their screenshots now

  // Keyboard-only movement must leave focus on the moved point after redraw.
  await handle("A").focus();
  for (const key of ["ArrowRight", "ArrowUp", "ArrowLeft", "ArrowDown"]) await page.keyboard.press(key);
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after keyboard moves:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");

  // N below the minimum, then above the maximum: the readout must hold the range.
  for (let i = 0; i < 8; i++) await page.click("#minusBtn");
  const atMin = await text("#nOut");
  log("after pressing minus past the minimum:", atMin, "|", await text("#status"));
  for (let i = 0; i < 30; i++) await page.click("#plusBtn");
  const atMax = await text("#nOut");
  log("after pressing plus past the maximum:", atMax);
  if (!atMin.includes("2") || !atMax.includes("20")) throw new Error("N did not stay in 2..20");
  await shot("max-n");

  // Both Show boxes in both directions.
  await page.click("#namesBox");
  await page.click("#hintBox");
  log("both boxes off:", await text("#status"));
  await page.click("#namesBox");
  await page.click("#hintBox");
  log("both boxes on:", await text("#status"));

  // Drag A past B: the construction still gives AP = AB/N, but B is no longer a step.
  await drag("A", { x: 260, y: 120 });
  const reversed = await text("#status");
  log("A right of B:", reversed);
  if (!reversed.includes("B is now left of A")) throw new Error("the reversed drag was not described");

  // Put A and B nearly on top of each other: the applet's one-pixel quirk.
  // At N = 2 the two centres are AB apart, so half a board unit is enough.
  for (let i = 0; i < 18; i++) await page.click("#minusBtn");
  await drag("A", { x: 189.5, y: 85 });
  const tiny = await text("#status");
  log("A and B almost together:", tiny);
  if (!tiny.includes("within a pixel")) throw new Error("the short-circuit case was not described");
  await shot("tiny");

  // Reset, explore again, reset again.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the opening picture")) throw new Error("Reset did not act");
  await drag("B", { x: 215, y: 100 });
  log("after exploring again:", await text("#status"));
  await page.click("#resetBtn");
  log("final Reset:", await text("#status"));
};
