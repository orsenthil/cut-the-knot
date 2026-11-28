// Sliding Pythagoras: explore both slide directions, press every control and
// sweep both switches in both directions, with pointer and keyboard moves.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pyth-69-pww
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const checked = (id) => page.evaluate((x) => document.getElementById(x).checked, id);
  const statusClass = () => page.evaluate(() => document.getElementById("status").className);

  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 450) * svg.width,
      svg.y + (target.y / 378) * svg.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };
  const moveAndWait = async () => {
    await idle("#moveBtn:not([disabled])");
    await page.click("#moveBtn");
    await idle("#moveBtn:not([disabled])");
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("a =") || !opening.includes("c ="))
    throw new Error("the opening status did not report the three sides");

  // The page says to keep pressing Move: first out, then back again.
  await moveAndWait();
  const out = await text("#status");
  log("first slide:", out);
  if (!out.includes("hypotenuse square")) throw new Error("first slide did not describe the big square");
  await shot("out");

  await moveAndWait();
  const back = await text("#status");
  log("second slide:", back);
  if (!back.includes("leg squares")) throw new Error("second slide did not describe the two small squares");
  if (!(await statusClass()).includes("done")) throw new Error("the demo was not marked done after Move");

  // A slide can be interrupted by pressing the empty canvas, like the applet.
  await page.click("#moveBtn");
  await page.waitForTimeout(80);
  const svg = await page.locator("#board").boundingBox();
  await page.mouse.click(svg.x + 8, svg.y + 8);
  const stopped = await text("#status");
  log("after interrupting a slide:", stopped);
  if (!stopped.includes("Sliding stopped")) throw new Error("the empty canvas did not stop the slide");
  await idle("#moveBtn:not([disabled])");

  // Pointer moves of all three corners, with the densest switch setting on.
  for (const id of ["namesBox", "completeBox"]) await page.click(`#${id}`);
  for (const id of ["namesBox", "completeBox"]) {
    if (!(await checked(id))) throw new Error(`${id} did not switch on`);
  }
  log("both switches on:", await text("#status"));
  await drag("C", { x: 200, y: 250 });
  await drag("A", { x: 160, y: 300 });
  await drag("B", { x: 300, y: 295 });
  const dragged = await text("#status");
  log("after dragging C, A and B:", dragged);
  if (!dragged.includes("Names are on.") || !dragged.includes("Complete view") || !dragged.includes("b ="))
    throw new Error("the status line did not follow the drags and switches");
  await shot("explored");

  if (!first) return; // both themes have their screenshots now

  // Keyboard-only movement must leave focus on the moved point after redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after keyboard moves:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await text("#status"));

  // Sweep every switch off and back on again in player order.
  for (const id of ["completeBox", "namesBox"]) {
    await page.click(`#${id}`);
    if (await checked(id)) throw new Error(`${id} did not switch off`);
    log(`${id} off:`, await text("#status"));
  }
  for (const id of ["namesBox", "completeBox"]) {
    await page.click(`#${id}`);
    if (!(await checked(id))) throw new Error(`${id} did not switch back on`);
  }
  log("options swept both ways:", await text("#status"));

  // Reset restores the opening picture but keeps the switches.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the opening right triangle") ||
      !(await checked("namesBox")) || !(await checked("completeBox")))
    throw new Error("Reset did not restore the opening or keep the switches");

  // Final full slide in the Complete view, then leave the picture explored.
  await moveAndWait();
  log("final slide:", await text("#status"));
  await page.click("#resetBtn");
  log("final Reset:", await text("#status"));
};
