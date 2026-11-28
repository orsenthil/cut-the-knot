// Parahexagon: drag two corners, reveal the hint, sweep Cycle through all
// seven positions, toggle Hint both ways, then start a new random picture.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs parahexagon
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Corner ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for corner ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 300) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // Configuration 1: pull two corners away from the circle the applet starts
  // on, then show the medians of the second consecutive triangle.
  await drag("3", { x: 330, y: 55 });
  await drag("6", { x: 65, y: 235 });
  const moved = await text("#status");
  log("after two drags:", moved);
  if (!moved.includes("Corner 6 moved") || !moved.includes("parahexagon"))
    throw new Error("the drags did not report the new parahexagon");

  await page.click("#hintBtn");
  log("Hint on:", await text("#status"));
  if ((await page.getAttribute("#hintBtn", "aria-pressed")) !== "true")
    throw new Error("Hint did not switch on");
  await page.click("#cycleBtn");
  await page.click("#cycleBtn");
  const cycle2 = await text("#status");
  log("Cycle 2 with Hint:", cycle2);
  if (!cycle2.includes("Cycle 2 of 7") || !cycle2.includes("medians"))
    throw new Error("Cycle 2 did not name its triangle and medians");
  const doneClass = await page.getAttribute("#status", "class");
  if (!doneClass.includes("done")) throw new Error("the exploration was not recorded as done");
  await shot("construction");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Keyboard-only movement: focus must survive the redraw of all six handles.
  await handle("1").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Corner 1.")) throw new Error("keyboard focus left the corner");
  log("after keyboard moves:", await text("#status"));

  // Every option in both directions: Cycle wraps 2 -> 0 then a full lap, and
  // the Hint checkbox toggles off and on again.
  const seen = [];
  for (let i = 0; i < 12; i++) {
    seen.push((await text("#cycleBtn")).replace(/\s+/g, " "));
    await page.click("#cycleBtn");
  }
  log("Cycle sequence:", seen.join(" | "));
  const cycles = seen.map((s) => Number(s.split(" ")[1]));
  if (cycles.join(",") !== "2,3,4,5,6,0,1,2,3,4,5,6")
    throw new Error(`Cycle did not walk 0..6 twice: ${cycles.join(",")}`);
  const wrapped = await text("#cycleBtn");
  if (wrapped !== "Cycle 0 / 7") throw new Error(`Cycle did not wrap to 0: ${wrapped}`);

  await page.click("#hintBtn");
  log("Hint off:", await text("#status"));
  if ((await page.getAttribute("#hintBtn", "aria-pressed")) !== "false")
    throw new Error("Hint did not switch off");
  if (!(await text("#status")).includes("only the two hexagons"))
    throw new Error("Hint off kept the wrong message");
  await page.click("#hintBtn");
  if ((await page.getAttribute("#hintBtn", "aria-pressed")) !== "true")
    throw new Error("Hint did not switch back on");

  // The port's New picture button is the last control; the two applet options
  // keep their settings, and the status says so in words.
  await page.click("#resetBtn");
  const fresh = await text("#status");
  log("after New picture:", fresh);
  if (!fresh.includes("new random hexagon")) throw new Error("New picture did not reset");
  if ((await page.getAttribute("#hintBtn", "aria-pressed")) !== "true" ||
      (await text("#cycleBtn")) !== "Cycle 0 / 7")
    throw new Error("New picture lost an option setting");
};
