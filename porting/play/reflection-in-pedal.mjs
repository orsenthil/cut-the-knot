// Reflection In Pedal: sweep the four Show buttons on and off, drag every
// point, move two points with the keyboard, force a collapsed picture and
// finish at the opening picture with the exploration marker set.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs reflection-in-pedal
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const W = 400, H = 300;

  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / W) * svg.width,
      svg.y + (target.y / H) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  const pressed = async (id) => await page.getAttribute(`#${id}`, "aria-pressed");

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("radius")) throw new Error("the three radii were not announced");
  await shot("opening");

  // Each of the applet's four checkboxes, pressed in both directions. Names
  // starts checked in the applet; the other three start unchecked.
  await page.click("#namesBtn");
  if (await pressed("namesBtn") !== "false") throw new Error("names did not switch off");
  log("names off:", await text("#status"));
  await page.click("#namesBtn");
  if (await pressed("namesBtn") !== "true") throw new Error("names did not switch on");
  log("names on:", await text("#status"));
  for (const [id, label] of [
    ["midpointsBtn", "midpoints"], ["circumcircleBtn", "circumcircle"],
    ["rectanglesBtn", "rectangles"],
  ]) {
    await page.click(`#${id}`);
    if (await pressed(id) !== "true") throw new Error(`${label} did not switch on`);
    log(`${label} on:`, await text("#status"));
  }
  await shot("all-options");
  for (const [id, label] of [
    ["midpointsBtn", "midpoints"], ["circumcircleBtn", "circumcircle"],
    ["rectanglesBtn", "rectangles"],
  ]) {
    await page.click(`#${id}`);
    if (await pressed(id) !== "false") throw new Error(`${label} did not switch off`);
    log(`${label} off:`, await text("#status"));
  }

  // Drag every handle, using the board's own coordinates.
  await drag("P", { x: 155, y: 120 });
  log("P dragged:", await text("#status"));
  await drag("A", { x: 210, y: 65 });
  await drag("B", { x: 115, y: 215 });
  await drag("C", { x: 305, y: 205 });
  log("A, B and C dragged:", await text("#status"));
  await shot("dragged");

  // Two keyboard-only moves: focus must stay on the moved handle.
  await handle("P").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  let focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys on P:", focused);
  if (!focused.startsWith("Point P.")) throw new Error("keyboard focus left point P");
  await handle("B").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys on B:", focused);
  if (!focused.startsWith("Point B.")) throw new Error("keyboard focus left point B");
  log("after keyboard moves:", await text("#status"));

  // Put the Show buttons back on, including the rectangles, then take a shot.
  for (const id of ["midpointsBtn", "circumcircleBtn", "rectanglesBtn"]) await page.click(`#${id}`);
  await shot("overlays");
  log("all overlays back on:", await text("#status"));
  for (const id of ["midpointsBtn", "circumcircleBtn", "rectanglesBtn"]) await page.click(`#${id}`);

  // A collapsed picture: A, B and C on one horizontal line.
  await drag("B", { x: 110, y: 65 });
  await drag("C", { x: 330, y: 65 });
  const collinear = await text("#status");
  log("A, B and C almost collinear:", collinear);
  if (!collinear.includes("in a line")) throw new Error("the collinear case was not reported");
  await shot("collinear");

  // Reset restores the applet's opening picture while keeping the exploration.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("opening picture") || !reset.includes("radius"))
    throw new Error("Reset did not restore the equal-radius picture");
  const done = await page.evaluate(() => document.getElementById("status").classList.contains("done"));
  log("exploration marker set:", done);
  if (!done) throw new Error("the demo was not marked done");
  await shot("reset");

  if (!first) return; // the dark run repeats the actions and keeps its own shots
};
