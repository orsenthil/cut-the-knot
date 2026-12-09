// Tripolar Optimization: sweep every applet option in both directions, drag
// the vertices and P, move A twice with the keyboard without losing focus,
// then drag A to the tangency where AP bisects its angle (status "done").
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tripolar-optimization
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const done = async () => await page.evaluate(() =>
    document.getElementById("status").classList.contains("done"));
  const pressed = async (id) => await page.getAttribute(`#${id}`, "aria-pressed");

  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 300) * svg.height,
      { steps: 14 },
    );
    await page.mouse.up();
    await page.waitForTimeout(60);
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  if (await done()) throw new Error("a fresh picture must not be done yet");

  // Every applet option, in both directions: the mode pair, names and hint.
  await page.click("#adjustModeBtn");
  if ((await pressed("adjustModeBtn")) !== "true") throw new Error("Adjust circles did not switch on");
  log("adjust circles:", await text("#status"));
  await page.click("#moveModeBtn");
  if ((await pressed("moveModeBtn")) !== "true") throw new Error("Move points did not switch back on");
  log("move points:", await text("#status"));
  for (const [id, on] of [["namesBtn", "true"], ["hintBtn", "true"], ["namesBtn", "false"], ["hintBtn", "false"]]) {
    await page.click(`#${id}`);
    if ((await pressed(id)) !== on) throw new Error(`${id} did not become ${on}`);
    log(`${id} -> ${on}:`, await text("#status"));
  }
  await page.click("#namesBtn");
  await page.click("#hintBtn");
  log("names and hint on:", await text("#status"));

  // Drag the other vertices and P around, keeping the hint visible.
  await drag("B", { x: 305, y: 255 });
  log("dragged B:", await text("#status"));
  await drag("C", { x: 75, y: 255 });
  log("dragged C:", await text("#status"));
  await drag("P", { x: 205, y: 215 });
  log("dragged P:", await text("#status"));
  await shot("dragged");

  // Reset restores the opening triangle but keeps the option choices.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  if ((await pressed("hintBtn")) !== "true") throw new Error("Reset lost the hint choice");

  // Keyboard-only moves must keep focus on the same handle.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left point A");
  log("after keyboard moves:", await text("#status"));

  // Drag A to the tangency on its circle (AP then bisects angle BAC), which
  // the picture marks done; move away again and the mark must clear.
  await drag("A", { x: 195.87, y: 119.67 });
  log("at tangency:", await text("#status"));
  if (!(await done())) throw new Error("the tangency at A was not marked done");
  await shot("done");

  await drag("A", { x: 255, y: 105 });
  log("away from tangency:", await text("#status"));
  if (await done()) throw new Error("leaving the tangency kept the done mark");
  await shot("away");

  if (first) log("light run complete; dark run repeats the same scenario for screenshots");
};
