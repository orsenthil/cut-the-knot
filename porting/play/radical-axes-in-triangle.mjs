// Radical Axes In Triangle: explore the drawing, press every control and move
// every handle, then drag P off the side and back. There is no win or loss.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs radical-axes-in-triangle
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(svg.x + (target.x / 450) * svg.width,
      svg.y + (target.y / 378) * svg.height, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("always passes through the same X"))
    throw new Error("the opening picture did not describe the fixed point");

  // Slide P to a fresh place on AB: the two circles and X redraw from state.
  await drag("P", { x: 190, y: 245 });
  const afterP = await text("#status");
  log("after dragging P:", afterP);
  if (!afterP.includes("same X")) throw new Error("dragging P did not redraw the picture");
  if ((await page.locator("#status").getAttribute("class") || "").indexOf("done") < 0)
    throw new Error("exploration did not mark the picture done");
  await shot("explored");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Move every other handle; the status still reports the construction.
  await drag("A", { x: 70, y: 130 });
  log("after dragging A:", await text("#status"));
  await drag("B", { x: 260, y: 320 });
  log("after dragging B:", await text("#status"));
  await drag("C", { x: 385, y: 70 });
  const moved = await text("#status");
  log("after dragging C:", moved);
  if (!moved.includes("Q is where")) throw new Error("moving the triangle lost the construction");
  await shot("moved");

  // Keyboard only: two arrow moves, Shift for a bigger one, focus must stay.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await text("#status"));

  // Press every button in both directions and check its pressed state.
  await page.click("#hintBtn");
  let hint = await text("#status");
  log("hint off:", hint);
  if (!hint.includes("hidden") || await page.getAttribute("#hintBtn", "aria-pressed") !== "false")
    throw new Error("Hint did not switch off");
  await page.click("#hintBtn");
  hint = await text("#status");
  log("hint on:", hint);
  if (!hint.includes("circumcircle") || await page.getAttribute("#hintBtn", "aria-pressed") !== "true")
    throw new Error("Hint did not switch back on");
  await page.click("#namesBtn");
  let names = await text("#status");
  log("names off:", names);
  if (!names.includes("hidden") || await page.getAttribute("#namesBtn", "aria-pressed") !== "false")
    throw new Error("Names did not switch off");
  await page.click("#namesBtn");
  names = await text("#status");
  log("names on:", names);
  if (!names.includes("shown") || await page.getAttribute("#namesBtn", "aria-pressed") !== "true")
    throw new Error("Names did not switch back on");

  // Drag P beyond A: the applet hides the construction off side AB.
  await drag("P", { x: 30, y: 45 });
  const offSide = await text("#status");
  log("P off side AB:", offSide);
  if (!offSide.includes("off side AB")) throw new Error("the off-side picture was not reported");
  await shot("off-side");
  await drag("P", { x: 170, y: 210 });
  log("P back on AB:", await text("#status"));

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("starting triangle")) throw new Error("Reset did not restore the picture");
  if (await page.getAttribute("#hintBtn", "aria-pressed") !== "true" ||
      await page.getAttribute("#namesBtn", "aria-pressed") !== "true")
    throw new Error("Reset changed the display choices");
};
