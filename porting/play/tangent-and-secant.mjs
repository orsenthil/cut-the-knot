// Tangent and Secant: toggle all four options both ways, drag every corner,
// use the keyboard, reach the parallel (no-T) case, and finish on the theorem.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tangent-and-secant
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const box = () => page.locator("#board").boundingBox();
  const toClient = async (x, y) => {
    const b = await box();
    if (!b) throw new Error("no board");
    return { x: b.x + (x / 400) * b.width, y: b.y + ((y + 60) / 400) * b.height };
  };
  const dragUser = async (name, x, y) => {
    const h = await handle(name).boundingBox();
    if (!h) throw new Error(`no handle for point ${name}`);
    const to = await toClient(x, y);
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // Every checkbox in both directions, with a screenshot of the marked figure.
  for (const id of ["#namesBox", "#premiseBox", "#conclusionBox", "#proofBox"]) {
    await page.check(id);
    await page.uncheck(id);
  }
  await page.check("#premiseBox");
  await page.check("#conclusionBox");
  await page.check("#proofBox");
  log("all marks on:", await text("#status"));
  await shot("marks");

  await page.click("#resetBtn");
  await dragUser("B", 290, 130);
  await dragUser("C", 265, 280);
  log("after dragging B and C:", await text("#status"));
  await shot("dragged");

  if (first) {
    await handle("A").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Shift+ArrowDown");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
    log("focus after three arrow keys:", focused);
    log("status after keyboard:", await text("#status"));
    await shot("keyboard");
  }

  await page.click("#resetBtn");
  // Aim A at the perpendicular bisector of BC: AB = AC makes the tangent at
  // A parallel to BC, so T runs off past the applet's drawing limit.
  await dragUser("A", 200, 229.2375);
  log("no-T case:", await text("#status"));
  await shot("parallel");

  await page.click("#resetBtn");
  await page.uncheck("#premiseBox");
  await page.uncheck("#proofBox");
  await page.check("#namesBox");
  await page.check("#conclusionBox");
  log("final:", await text("#status"));
  await shot("final");
};
