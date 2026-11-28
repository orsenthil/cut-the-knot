// PythDroodle: drag all three corners, press every control, sweep the modes
// and Hint both ways, and take the largest reachable turn. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs pyth-droodle
export default async ({ page, first, log, shot, idle, text }) => {
  const statusClass = () => page.evaluate(() => document.getElementById("status").className);
  const idOf = (name) => ({
    triangle: "triangleBtn", go: "goBtn", stop: "stopBtn",
    hint: "hintBtn", turn: "turnBtn", reset: "resetBtn",
  })[name] || name;
  const pressed = (name) => page.locator(`#${idOf(name)}`).getAttribute("aria-pressed");
  const disabled = (name) => page.locator(`#${idOf(name)}`).isDisabled();
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);

  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 550) * svg.width,
      svg.y + (target.y / 500) * svg.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("Triangle:") || !opening.includes("2500 + 8100 = 10600"))
    throw new Error("the opening status did not describe the squares");
  if (await disabled("hint")) log("as in the applet, Hint is greyed out in Triangle mode");
  else throw new Error("Hint must be disabled while Triangle is selected");

  // Drag each corner: A shifts B's row, B translates, C shifts B's column.
  await drag("A", { x: 175, y: 215 });
  log("after dragging A:", await text("#status"));
  await drag("B", { x: 320, y: 205 });
  log("after dragging B:", await text("#status"));
  await drag("C", { x: 320, y: 70 });
  const explored = await text("#status");
  log("after dragging C:", explored);
  if (!explored.includes("a =") || !explored.includes("b =") || !explored.includes("c ="))
    throw new Error("the status did not follow the drags");
  if (!(await statusClass()).includes("done")) throw new Error("exploration did not set .done");
  await shot("explored");
  if (!first) return;

  // Keyboard-only movement must leave focus on the moved corner after redraw.
  await handle("A").focus();
  for (const key of ["ArrowRight", "ArrowUp", "ArrowLeft", "ArrowDown"]) await page.keyboard.press(key);
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after keyboard moves:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await text("#status"));

  // Press every button in a player's order, including the mode sweep both ways.
  await page.click("#goBtn");
  await page.waitForTimeout(350);
  const go = await text("#status");
  log("Go:", go);
  if (!go.includes("Go: the wheel is turning") || (await pressed("go")) !== "true")
    throw new Error("Go did not start the wheel");
  if (await disabled("hint")) throw new Error("Hint must be available once Go is selected");
  await page.click("#stopBtn");
  const held = await text("#status");
  log("Stop:", held);
  if (!held.includes("Stop: the wheel holds its angle") || (await pressed("stop")) !== "true")
    throw new Error("Stop did not hold the angle");

  await page.click("#hintBtn");
  const wet = await text("#status");
  log("Hint on:", wet);
  if (!wet.includes("Hint paints") || (await pressed("hint")) !== "true")
    throw new Error("Hint did not paint the water");
  await page.click("#turnBtn");
  const stepped = await text("#status");
  log("Turn once:", stepped);
  if (!stepped.includes("One small turn.")) throw new Error("Turn once did not advance the wheel");

  // Hold the largest angle reached by the controls and check the phone layout.
  for (let i = 0; i < 18; i++) await page.click("#turnBtn");
  const largest = await text("#status");
  log("after 18 more turns:", largest);
  if (!largest.includes("turn ") || !largest.includes("a² + b² = c²:"))
    throw new Error("the wheel lost its square areas at a large angle");
  await shot("turned-water");

  // Sweep back: Go from Stop keeps the angle, Triangle clears the rotor.
  await page.click("#goBtn");
  log("Go again:", await text("#status"));
  await page.click("#hintBtn");
  log("Hint off:", await text("#status"));
  await page.click("#triangleBtn");
  const triangle = await text("#status");
  log("Triangle again:", triangle);
  if (!triangle.includes("Triangle:") || (await pressed("triangle")) !== "true")
    throw new Error("Triangle did not restore the draggable corners");
  await handle("B").focus();
  await page.keyboard.press("ArrowDown");
  log("keyboard drag after Triangle:", await text("#status"));

  // Stop straight from Triangle is the applet's leftover: the triangle stays.
  await page.click("#stopBtn");
  const stopFirst = await text("#status");
  log("Stop from Triangle:", stopFirst);
  if (!stopFirst.includes("Triangle:")) throw new Error("Stop-from-Triangle quirk was lost");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("Reset:", reset);
  if (!reset.includes("Back to the opening triangle")) throw new Error("Reset did not act");
  await page.click("#goBtn");
  await page.click("#hintBtn");
  await shot("full-turn");
};
