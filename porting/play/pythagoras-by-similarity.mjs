// Pythagoras By Similarity: explore the three houses, drag every handle,
// sweep Show hint both ways and Reset. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs pythagoras-by-similarity
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(
    name === "triangle"
      ? '#board [aria-label^="Triangle centre."]'
      : `#board [aria-label^="Point ${name}."]`);
  const statusClass = () => page.evaluate(() => document.getElementById("status").className);
  const pressed = () => page.getAttribute("#hintBtn", "aria-pressed");

  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 560) * svg.width,
      svg.y + (target.y / 500) * svg.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("Side lengths") || !opening.includes("living rooms"))
    throw new Error("the opening status did not describe the houses");
  if ((await statusClass()).includes("done")) throw new Error("a fresh picture is already explored");

  // Drag every handle in turn: A sideways, B vertically, C freely, and the
  // grey centre handle translating the whole triangle.
  await drag("A", { x: 300, y: 166 });
  const aStatus = await text("#status");
  log("after dragging A:", aStatus);
  if (!aStatus.includes("A slid sideways")) throw new Error("A's move was not described");
  await drag("B", { x: 140, y: 320 });
  const bStatus = await text("#status");
  log("after dragging B:", bStatus);
  if (!bStatus.includes("B slid")) throw new Error("B's move was not described");
  await drag("C", { x: 205, y: 190 });
  const cStatus = await text("#status");
  log("after dragging C:", cStatus);
  if (!cStatus.includes("C moved")) throw new Error("C's move was not described");
  if (!(await statusClass()).includes("done")) throw new Error("exploration did not set .done");
  await drag("triangle", { x: 250, y: 210 });
  log("after moving the whole triangle:", await text("#status"));

  // Option swept in both directions, as a player would press it.
  await page.click("#hintBtn");
  const hintOn = await text("#status");
  log("Show hint on:", hintOn);
  if ((await pressed()) !== "true" || !hintOn.includes("Show hint is on") ||
      !(await page.locator("#board .hint-red").first().isVisible()))
    throw new Error("Show hint did not reveal the split pieces");
  await shot("pythagoras-by-similarity");
  if (!first) return; // both themes have their screenshot now

  await page.click("#hintBtn");
  const hintOff = await text("#status");
  log("Show hint off:", hintOff);
  if ((await pressed()) !== "false" || !hintOff.includes("Show hint is off"))
    throw new Error("Hide hint did not switch off");
  await page.click("#hintBtn");
  log("Show hint on again:", await text("#status"));
  if ((await pressed()) !== "true") throw new Error("the hint button lost its pressed state");

  // Keyboard-only movement: two plain arrows and Shift+arrow, with focus
  // still on the moved point after each redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after keyboard moves:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await text("#status"));

  // Make a leg shorter than two pixels: read C's live position, then bring
  // A onto its column; the applet's NoDraw guard must be spoken.
  const cpos = await page.evaluate(() => {
    const h = document.querySelector('#board [aria-label^="Point C."]');
    return { x: parseFloat(h.getAttribute("cx")), y: parseFloat(h.getAttribute("cy")) };
  });
  await drag("A", { x: cpos.x, y: cpos.y });
  const shortLeg = await text("#status");
  log("a very short leg:", shortLeg);
  if (!shortLeg.includes("stopped drawing the houses")) throw new Error("the NoDraw guard was not described");

  // Reset keeps the hint setting and restores the exact starting points.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Reset:") || (await pressed()) !== "true")
    throw new Error("Reset lost the hint setting");
  await drag("C", { x: 260, y: 230 });
  log("after exploring again:", await text("#status"));
  await page.click("#hintBtn");
  await page.click("#hintBtn");
  if ((await pressed()) !== "true") throw new Error("the hint option did not sweep back");
  await page.click("#resetBtn");
  log("final Reset:", await text("#status"));
};
