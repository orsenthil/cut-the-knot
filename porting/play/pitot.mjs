// Pitot: explore the inside-circle and outside-circle sums, then every control.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs pitot
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Contact point ${name}."]`);
  const onCircle = (angle) => ({ x: 275 + 90 * Math.cos(angle), y: 225 + 90 * Math.sin(angle) });
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 550) * svg.width,
      svg.y + (target.y / 450) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening (circle inside):", opening);
  if (!opening.includes("Inside circle:") || !opening.includes("Opposite sides"))
    throw new Error("the opening figure did not report Pitot's sum");
  await shot("inside");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Move B between D and C: the circle becomes an excircle and the adjacent
  // sides now have equal totals.
  await drag("B", onCircle(2.0));
  const outside = await text("#status");
  log("B between D and C (circle outside):", outside);
  if (!outside.includes("Outside circle:") || !outside.includes("Neighbouring sides"))
    throw new Error("the outside-circle sum was not reported");
  await shot("outside");

  // Keyboard-only movement must keep focus on the handle after the redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Contact point A.")) throw new Error("keyboard focus left the point");
  log("after keyboard moves:", await text("#status"));

  // Press every option in both directions.
  for (const id of ["#showSegments", "#showTangency", "#showVertices"]) {
    await page.click(id);
    log(`${id} on:`, await text("#status"));
  }
  for (const id of ["#showVertices", "#showTangency", "#showSegments"]) {
    await page.click(id);
    log(`${id} off:`, await text("#status"));
  }
  for (const id of ["#showVertices", "#showTangency", "#showSegments"]) {
    await page.click(id);
  }

  // Reset restores the opening angles while keeping the labels just chosen;
  // New picture restores the applet's random angle for B.
  const beforeReset = [];
  for (const id of ["#showVertices", "#showTangency", "#showSegments"]) {
    beforeReset.push(await page.isChecked(id));
  }
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Inside circle:")) throw new Error("Reset did not restore the opening figure");
  for (let i = 0; i < 3; i++) {
    const id = ["#showVertices", "#showTangency", "#showSegments"][i];
    const checked = await page.isChecked(id);
    if (checked !== beforeReset[i]) throw new Error(`${id} changed its checked state on Reset`);
  }
  for (let i = 0; i < 5; i++) {
    await page.click("#randomBtn");
    log(`New picture ${i + 1}:`, await text("#status"));
  }
  await page.click("#resetBtn");
  log("final:", await text("#status"));
};
