// Pyth I47PWWUnfolded: shear the unfolded leg squares into parallelograms and
// then into the rectangles on the hypotenuse, drag all three points, press
// every control, sweep the checkbox both ways and finish a full round trip.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pyth-i47-pww-unfolded
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const shownLabels = () => page.locator("#board .point-label").evaluateAll((nodes) =>
    nodes.filter((n) => n.style.display !== "none").length);

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("Press Move")) throw new Error("the opening message did not ask for Move");
  if (await page.isDisabled("#moveBtn")) throw new Error("Move is disabled before the first press");

  // First two presses: unfolded squares -> parallelograms -> rectangles.
  await page.click("#moveBtn");
  await idle("#moveBtn:not([disabled])");
  const shear = await text("#status");
  log("after the first Move:", shear);
  if (!shear.includes("parallelogram") || !shear.includes("area")) {
    throw new Error("the shear message did not say what stayed the same");
  }
  await shot("parallelograms");

  await page.click("#moveBtn");
  await idle("#moveBtn:not([disabled])");
  const rects = await text("#status");
  log("after the second Move:", rects);
  if (!rects.includes("a² + b² = c²")) throw new Error("the rectangle message lost the theorem");
  await shot("rectangles");
  if (!first) return; // both themes have their screenshots now

  // Checkbox on, then keyboard-only moves; focus must stay on the handle.
  await page.click("#namesBox");
  log("Names on:", await text("#status"));
  if (!(await text("#status")).includes("Names are shown")) throw new Error("Names did not change the status");
  if ((await shownLabels()) < 3) throw new Error("the point labels did not appear");

  await handle("A").focus();
  const before = await handle("A").getAttribute("cx");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.up("Shift");
  const after = await handle("A").getAttribute("cx");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("keyboard focus after four arrows:", focused);
  log("A moved from", before, "to", after);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  if (before === after) throw new Error("arrow keys did not move A");

  // Drag each vertex: A and B rebuild the right triangle, C stays on its circle.
  const svg = await page.locator("#board").boundingBox();
  const drag = async (name, target) => {
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(svg.x + (target.x / 450) * svg.width,
      svg.y + (target.y / 400) * svg.height, { steps: 8 });
    await page.mouse.up();
  };
  await drag("C", { x: 190, y: 190 });
  log("after dragging C:", await text("#status"));
  await drag("A", { x: 110, y: 320 });
  log("after dragging A:", await text("#status"));
  await drag("B", { x: 370, y: 315 });
  log("after dragging B:", await text("#status"));
  if (!((await text("#status")).includes("right angle") ||
        (await text("#status")).includes("Press Move"))) {
    throw new Error("the status stopped describing the construction");
  }

  // Sweep the checkbox and the button in both directions.
  await page.click("#namesBox");
  if ((await shownLabels()) !== 0) throw new Error("Names did not switch off");
  log("Names off:", await text("#status"));
  await page.click("#namesBox");
  if ((await shownLabels()) < 3) throw new Error("Names did not switch back on");
  log("Names back on:", await text("#status"));

  // Reset in the middle of a slide: the applet's Reset stops the thread.
  await page.click("#moveBtn");
  if (await page.isDisabled("#moveBtn") !== true) {
    throw new Error("Move did not lock while its slide was running");
  }
  await page.click("#resetBtn");
  const stopped = await text("#status");
  log("Reset during a slide:", stopped);
  if (!(await page.isDisabled("#moveBtn") === false)) {
    throw new Error("Reset did not re-enable Move");
  }
  if (!stopped.includes("Press Move") && !stopped.includes("Press Move to slide")) {
    throw new Error("Reset did not restore a resting picture");
  }

  // Keep pressing Move until the interrupted cycle closes; the panel's Up
  // flag decides which slide comes next after the reset.
  let home = "";
  for (let i = 0; i < 5; i++) {
    await page.click("#moveBtn");
    await idle("#moveBtn:not([disabled])");
    home = await text("#status");
    log(`Move ${i + 1} after Reset:`, home);
    if (home.includes("round trip")) break;
  }
  if (!home.includes("round trip")) throw new Error("the full cycle did not announce itself");
  await shot("round-trip");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Press Move")) throw new Error("Reset did not leave the opening slide ready");
  if (await page.isDisabled("#moveBtn")) throw new Error("Move stayed disabled after Reset");
};
