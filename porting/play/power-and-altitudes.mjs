// Power And Altitudes: explore the arc, reach the midpoint, press every switch.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs power-and-altitudes
const VB = { w: 480, h: 400 };
const CENTER = { x: 240, y: 400 * 5 / 6 };
const R = 120;
const onArc = (deg) => ({
  x: CENTER.x + R * Math.cos(deg * Math.PI / 180),
  y: CENTER.y + R * Math.sin(deg * Math.PI / 180),
});

export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const toScreen = async (p) => {
    const svg = await page.locator("#board").boundingBox();
    if (!svg) throw new Error("no board");
    return { x: svg.x + (p.x / VB.w) * svg.width, y: svg.y + (p.y / VB.h) * svg.height };
  };
  const drag = async (name, target) => {
    const dot = await handle(name).boundingBox();
    if (!dot) throw new Error(`no handle for ${name}`);
    const from = { x: dot.x + dot.width / 2, y: dot.y + dot.height / 2 };
    const to = await toScreen(target);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("GH²") || !opening.includes("EH·FH"))
    throw new Error("the power invariant was not reported on opening");

  // Switch on all four applet layers before moving the picture.
  for (const id of ["#names", "#statement", "#premise", "#hint"]) await page.check(id);
  const allOn = await text("#status");
  log("every layer on:", allOn);
  if (!allOn.includes("Names") || !allOn.includes("Hint:") || !allOn.includes("crossbars"))
    throw new Error("one of the four switches did not change the drawing");
  await shot("all-on");
  if (!first) return; // the dark run has the same screenshot

  // Keyboard-only movement: the redraw must not take focus off the handle.
  await handle("C").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point C.")) throw new Error("keyboard focus left point C");
  log("after keyboard moves:", await text("#status"));

  // Drag C to 13 degrees and D to 49 degrees: E becomes the midpoint of GH.
  await drag("C", onArc(-13));
  await drag("D", onArc(-49));
  const midpoint = await text("#status");
  log("at the midpoint:", midpoint);
  if (!midpoint.includes("Midpoint found!"))
    throw new Error("the midpoint condition was not reached by dragging");
  const marks = await page.evaluate(() =>
    [...document.querySelectorAll("#board .equal-mark")].filter((n) => n.style.display !== "none").length);
  log("visible crossbars:", marks);
  if (marks !== 8) throw new Error("the statement and premise crossbars did not appear");
  await shot("midpoint");

  // Every switch off, then back on: the picture follows both directions.
  for (const id of ["#hint", "#premise", "#statement", "#names"]) await page.uncheck(id);
  const allOff = await text("#status");
  log("every layer off:", allOff);
  if (/Names|Hint:|crossbars appear/.test(allOff)) throw new Error("a switch ignored being turned off");
  for (const id of ["#names", "#statement", "#premise", "#hint"]) await page.check(id);
  for (const id of ["#names", "#statement", "#premise", "#hint"]) {
    if (!(await page.isChecked(id))) throw new Error(`${id} lost its checked state`);
  }
  log("every layer on again:", await text("#status"));

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("New picture")) throw new Error("Reset did not report a fresh picture");
  for (const id of ["#names", "#statement", "#premise", "#hint"]) {
    if (!(await page.isChecked(id))) throw new Error(`Reset lost the switch ${id}`);
  }
  if ((await text("#status")).includes("Midpoint found!"))
    throw new Error("Reset kept the midpoint");
};
