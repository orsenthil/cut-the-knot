// Proizvolov Brainteaser: reshape the rectangle, show every layer, use the
// keyboard, and finish on the applet's starting picture.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs proizvolov-brainteaser
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Corner ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 450) * svg.width,
      svg.y + (target.y / 400) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // Move two corners: the rectangle stays a rectangle and the angle claim holds.
  await drag("C", { x: 400, y: 60 });
  await drag("A", { x: 110, y: 330 });
  const moved = await text("#status");
  log("reshaped rectangle:", moved);
  if (!moved.includes("still equal")) throw new Error("the two angles were not reported as equal");
  if (await page.getAttribute("#status", "class") !== "done") throw new Error("exploring did not mark the illustration done");
  await shot("explored");
  if (!first) return; // the dark run only needs the same screenshot

  // Keyboard-only movement: focus must survive the redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowLeft");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Corner A.")) throw new Error("keyboard focus left the corner");
  log("after keyboard moves:", await text("#status"));

  // Press every Show box in both directions, in the order a player would.
  // names starts on in the applet; the other three start off.
  for (const name of ["names", "premise", "statement", "extra"]) {
    const before = await page.isChecked("#opt-" + name);
    await page.click("#opt-" + name);
    log(name + " toggled:", await text("#status"));
    if ((await page.isChecked("#opt-" + name)) === before) throw new Error(name + " did not toggle");
    await page.click("#opt-" + name);
    if ((await page.isChecked("#opt-" + name)) !== before) throw new Error(name + " did not toggle back");
  }

  // Leave all four overlays visible for the visual check.
  for (const name of ["names", "premise", "statement", "extra"]) {
    if (!(await page.isChecked("#opt-" + name))) await page.click("#opt-" + name);
  }
  await shot("all-options");

  // The applet's two-unit guard: squeeze AB and the construction freezes.
  const aLabel = await handle("A").getAttribute("aria-label");
  const [, ax, ay] = /at board position (-?\d+), (-?\d+)/.exec(aLabel) || [];
  if (!ax) throw new Error("no board position for corner A");
  await drag("B", { x: Number(ax) + 1, y: Number(ay) });
  const squeezed = await text("#status");
  log("squeezed side:", squeezed);
  if (!squeezed.includes("under 2 units")) throw new Error("the two-unit guard was not reported");
  await shot("frozen");

  // Reset restores the starting rectangle but keeps the Show boxes.
  const beforeReset = {};
  for (const name of ["names", "premise", "statement", "extra"]) beforeReset[name] = await page.isChecked("#opt-" + name);
  await page.click("#resetBtn");
  const afterReset = await text("#status");
  log("after Reset:", afterReset);
  if (!afterReset.includes("starting rectangle")) throw new Error("Reset did not restore the picture");
  for (const name of Object.keys(beforeReset)) {
    if ((await page.isChecked("#opt-" + name)) !== beforeReset[name]) throw new Error("Reset changed " + name);
  }
  await shot("reset");
};
