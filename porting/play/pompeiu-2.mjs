// Pompeiu 2: move P, open every part of the diagram, reach the flat circle
// case, press every control in both directions, and finish with a reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pompeiu-2
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = () => page.locator('#board [aria-label^="Point P."]');
  const boardBox = async () => page.locator("#board").boundingBox();
  const drag = async (target) => {
    const svg = await boardBox();
    const dot = await handle().boundingBox();
    if (!dot || !svg) throw new Error("no handle for P");
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 250) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };
  const press = async (id) => {
    await page.click("#" + id);
    return text("#status");
  };
  const pressed = async (id) => await page.getAttribute("#" + id, "aria-pressed");

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  if (!(await text("#status")).startsWith("P is at")) throw new Error("no opening status");

  // Drag P outside the triangle and turn on every option: the busiest picture
  // must still fit at phone width.
  await drag({ x: 300, y: 180 });
  for (const id of ["namesBtn", "firstBtn", "secondBtn", "propellerBtn", "hintBtn"]) {
    log("press " + id + ":", await press(id));
  }
  for (const id of ["namesBtn", "firstBtn", "secondBtn", "propellerBtn", "hintBtn"]) {
    if ((await pressed(id)) !== "true") throw new Error(id + " did not stay pressed");
  }
  const busy = await text("#status");
  if (!busy.includes("Both triangles")) throw new Error("both triangles were not reported");
  await shot("everything");
  if (!first) return; // the dark run has its screenshot of the full diagram

  // Keyboard-only movement keeps focus on P after each redraw.
  await handle().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point P.")) throw new Error("keyboard focus left P");
  log("after keyboard moves:", await text("#status"));

  // Sweep every option back off, then on again.
  for (const id of ["hintBtn", "propellerBtn", "secondBtn", "firstBtn", "namesBtn"]) {
    log("release " + id + ":", await press(id));
    if ((await pressed(id)) !== "false") throw new Error(id + " did not release");
  }
  for (const id of ["firstBtn", "secondBtn", "namesBtn", "propellerBtn", "hintBtn"]) {
    await press(id);
    if ((await pressed(id)) !== "true") throw new Error(id + " did not press again");
  }

  // The circle button makes the degenerate case: the status must say so.
  const flat = await press("circleBtn");
  log("flat case:", flat);
  if (!flat.includes("straight line")) throw new Error("circumcircle case was not reported");
  await shot("flat");

  // Reset keeps the checkboxes and restores P; press every control once more
  // in the order a player would try to leave the page.
  log("after Reset:", await press("resetBtn"));
  for (const id of ["hintBtn", "propellerBtn", "secondBtn", "firstBtn", "namesBtn"]) await press(id);
  const after = await text("#status");
  log("after another sweep:", after);
  if (!after.startsWith("P is at")) throw new Error("status stopped reporting P");
  await page.click("#circleBtn");
  await page.click("#resetBtn");
  if ((await page.getAttribute("#resetBtn", "class")).indexOf("primary") < 0)
    throw new Error("Reset is not the primary action");
};
