// Perigal: explore the dissection, press every switch in both directions,
// and make keyboard-only moves. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs perigal
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const checked = (id) => page.evaluate((x) => document.getElementById(x).checked, id);

  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 480) * svg.width,
      svg.y + (target.y / 340) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // Turn on every switch (the densest picture) and move C, then A and B.
  for (const id of ["namesBox", "colorsBox", "hintBox"]) await page.click(`#${id}`);
  for (const id of ["namesBox", "colorsBox", "hintBox"]) {
    if (!(await checked(id))) throw new Error(`${id} did not switch on`);
  }
  log("all switches on:", await text("#status"));
  await drag("C", { x: 210, y: 250 });
  await drag("A", { x: 420, y: 250 });
  await drag("B", { x: 210, y: 70 });
  const explored = await text("#status");
  log("after dragging C, A and B:", explored);
  if (!explored.includes("c =") || !explored.includes("Showing: names, colors, hint"))
    throw new Error("the status line did not follow the drags and switches");
  await shot("perigal");
  if (!first) return; // both themes have their screenshot now

  // Keyboard-only movement must leave focus on the moved point after redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after keyboard moves:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await text("#status"));

  // Sweep every option back off and on again in player order.
  for (const id of ["hintBox", "colorsBox", "namesBox"]) {
    await page.click(`#${id}`);
    if (await checked(id)) throw new Error(`${id} did not switch off`);
    log(`${id} off:`, await text("#status"));
  }
  for (const id of ["namesBox", "colorsBox", "hintBox"]) {
    await page.click(`#${id}`);
    if (!(await checked(id))) throw new Error(`${id} did not switch back on`);
  }
  log("options swept both ways:", await text("#status"));

  // Cross the branch boundary: make the other leg longer and check the
  // status names that square instead.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the opening right triangle")) throw new Error("Reset did not act");
  await drag("A", { x: 205, y: 204 });
  const branch = await text("#status");
  log("other dissection branch:", branch);
  if (!branch.includes("square on a")) throw new Error("the branch did not change to a");

  // And back again, plus a final press of every button.
  await drag("A", { x: 430, y: 204 });
  const back = await text("#status");
  log("back to the b branch:", back);
  if (!back.includes("square on b")) throw new Error("the branch did not change back to b");
  await page.click("#resetBtn");
  log("final Reset:", await text("#status"));
};
