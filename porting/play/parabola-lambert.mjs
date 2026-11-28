// Parabola Lambert: move both points onto the orthoptic pair, then visit
// every slider, checkbox and button.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs parabola-lambert
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name} on the parabola."]`);
  const drag = async (name, t) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + ((280 + t) / 560) * svg.width,
      svg.y + (280 / 500) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };
  const slide = async (id, value) => {
    await page.locator(`#${id}`).evaluate((el, v) => {
      el.value = v;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, String(value));
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // The applet's own opening spots: A at 180, B at -130.
  if ((await page.textContent("#t1Value")) !== "180" ||
      (await page.textContent("#t2Value")) !== "-130") {
    throw new Error("the sliders did not start at the applet's 180 and -130");
  }

  // Drag A to 160 and B to -90: t1*t2 = -14400, the orthoptic condition.
  await drag("A", 160);
  log("after dragging A to 160:", await text("#t1Value"), await text("#status"));
  await drag("B", -90);
  const orthoptic = await text("#status");
  log("orthoptic pair (160, -90):", await text("#t1Value"), await text("#t2Value"), orthoptic);
  if (!orthoptic.includes("directrix") || !orthoptic.includes("90"))
    throw new Error("the right-angle case was not reported");
  if ((await page.getAttribute("#status", "class")) === null ||
      !(await page.getAttribute("#status", "class")).includes("done"))
    throw new Error("exploration did not mark the picture done");
  await shot("orthoptic");
  if (!first) return; // the dark run has taken the same screenshot

  // Keyboard only: focus must stay on A after both arrow moves.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after arrow and Shift+arrow:", focused);
  if (!focused.startsWith("Point A on the parabola.")) throw new Error("keyboard focus left point A");
  log("after keyboard steps:", await text("#status"));

  // Every slider, in both directions, including beyond the range.
  await slide("t1", -250);
  await slide("t2", 260);
  log("sliders at min/max:", await text("#status"));
  if ((await page.textContent("#t1Value")) !== "-250" ||
      (await page.textContent("#t2Value")) !== "260")
    throw new Error("the slider outputs did not follow their inputs");
  await slide("t1", 999);
  await slide("t2", -999);
  log("sliders clamped:", await text("#t1Value"), await text("#t2Value"));
  if ((await page.textContent("#t1Value")) !== "260" ||
      (await page.textContent("#t2Value")) !== "-250")
    throw new Error("out-of-range values were not clamped");

  // The three checkboxes in both directions, in player order.
  for (const id of ["showNames", "showAngles", "showCircle"]) {
    await page.click(`#${id}`);
    log(`${id} on:`, await text("#status"));
    if (!(await page.isChecked(`#${id}`))) throw new Error(`${id} did not turn on`);
  }
  await shot("all-overlays");
  for (const id of ["showCircle", "showAngles", "showNames"]) {
    await page.click(`#${id}`);
    log(`${id} off:`, await text("#status"));
    if (await page.isChecked(`#${id}`)) throw new Error(`${id} did not turn off`);
  }

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if ((await page.textContent("#t1Value")) !== "180" ||
      (await page.textContent("#t2Value")) !== "-130")
    throw new Error("Reset did not restore the opening spots");
  if (!reset.includes("S") || reset.includes("directrix"))
    throw new Error("Reset did not restore the opening picture");
};
