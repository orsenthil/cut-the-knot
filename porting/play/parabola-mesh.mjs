// Parabola Mesh: reshape the mesh by dragging, then press every control and
// put every option at its largest value. No win or loss: the picture is a demo.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs parabola-mesh
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 600) * svg.width,
      svg.y + (target.y / 500) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const status = async (label) => {
    const s = await text("#status");
    log(label + ":", s);
    return s;
  };

  await idle("#board .geom-handle");
  await status("opening");

  // Move all three starting handles: S, A and B.
  await drag("O", { x: 325, y: 275 });
  await drag("A", { x: 155, y: 85 });
  await drag("B", { x: 425, y: 95 });
  const moved = await status("after dragging S, A and B");
  if (!/mesh(?:es)? of 5 lines/.test(moved) || !moved.includes("lines, 5 in all"))
    throw new Error("the mesh did not follow the dragged points");
  const at = async (name) => Number(await handle(name).getAttribute("cx"));
  if (Math.abs(await at("O") - 325) > 8 || Math.abs(await at("A") - 155) > 8 ||
      Math.abs(await at("B") - 425) > 8)
    throw new Error("a dragged handle stayed at its old spot");
  await shot("mesh");
  if (!first) return; // both themes have a screenshot of the reshaped mesh

  // Keyboard-only movement: the same handle must keep focus after a redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left the handle");
  await status("after keyboard moves");

  // The spinner, its buttons, and clamped typed values.
  await page.click("#minusBtn");
  await status("one fewer line");
  await page.click("#plusBtn");
  await page.click("#plusBtn");
  await page.locator("#nInput").fill("1");
  await page.locator("#nInput").blur();
  const low = await status("typed a number below the minimum");
  if (!low.includes("2 lines")) throw new Error("minimum of 2 lines was not enforced");
  await page.locator("#nInput").fill("100");
  await page.locator("#nInput").blur();
  const high = await status("typed a number above the maximum");
  if (!high.includes("100 lines")) throw new Error("maximum of 100 lines was not enforced");

  // Add points, then remove the newest one: the button must disable at two.
  await page.click("#addBtn");
  const added = await status("after Add point");
  if (!added.includes("new point joins the stack")) throw new Error("Add point did not report the new mesh");
  await page.click("#addBtn");
  await page.click("#addBtn");
  await page.click("#removeBtn");
  await status("after Remove last");
  if (await page.locator("#removeBtn").isDisabled()) throw new Error("Remove last disabled too early");

  // Both colour switches, in both directions.
  await page.check("#alt1");
  const green = await status("alternate colours on");
  if (!green.includes("green")) throw new Error("the green-line option did not report itself");
  await page.check("#alt2");
  const red = await status("recolour meshes on");
  if (!red.includes("red")) throw new Error("the red-mesh option did not report itself");
  // Clicking the controls scrolls the page; bring the board back into view so
  // the largest-setting screenshot actually shows the dense mesh.
  await page.evaluate(() => {
    const top = document.getElementById("stage").getBoundingClientRect().top;
    window.scrollBy(0, top - 155); // leave room for the sticky header
  });
  await shot("maximum-options");

  await page.uncheck("#alt2");
  await page.uncheck("#alt1");
  await status("both colour switches off again");
  await page.click("#addBtn");
  await page.click("#resetBtn");
  const reset = await status("after Reset");
  if (!reset.includes("Back to the three starting points")) throw new Error("Reset did not restore the picture");
  if (await page.locator("#removeBtn").isEnabled()) throw new Error("Remove last should be disabled at two points");
};
