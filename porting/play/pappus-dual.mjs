// Pappus Dual: drag the grid, switch both name views, move with the keyboard
// and restore the opening grid. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs pappus-dual
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Crossing ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 300) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("red joins still meet at (240, 140)") ||
      !opening.includes("blue joins at (32, 252)"))
    throw new Error("the opening meeting points were not reported");

  // Move a middle dot and a corner: one drag slides a row and a column.
  await drag("E", { x: 250, y: 90 });
  await drag("G", { x: 350, y: 280 });
  const moved = await text("#status");
  log("after dragging E and G:", moved);
  if (!moved.includes("red joins still meet at") || !/After [1-9]\d* changes/.test(moved))
    throw new Error("the meeting points did not follow the grid");
  await shot("grid1");

  // The Line names view only changes labels; the same two dots remain.
  await page.click("#linesBtn");
  const lines = await text("#status");
  log("line names:", lines);
  if ((await page.getAttribute("#linesBtn", "aria-pressed")) !== "true" ||
      !lines.includes("red joins still meet at"))
    throw new Error("the Line names view did not switch");
  await shot("lines");

  // Two keyboard-only moves must leave focus on the same crossing.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Crossing A.")) throw new Error("keyboard focus left the crossing");
  log("after keyboard moves:", await text("#status"));

  // Press every control again, in the order a player would.
  await page.click("#pointsBtn");
  log("back to point names:", await text("#status"));
  await page.click("#linesBtn");
  log("back to line names:", await text("#status"));
  if ((await page.getAttribute("#linesBtn", "aria-pressed")) !== "true")
    throw new Error("the Line names button lost its pressed state");

  // Extreme drag on a phone-width board: the joins and labels stay visible.
  await drag("I", { x: 398, y: 6 });
  const extreme = await text("#status");
  log("after an extreme drag:", extreme);
  if (!extreme.includes("red joins still meet at"))
    throw new Error("the extreme drag lost the meeting points");
  await shot("extreme");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after New grid:", reset);
  if (!reset.includes("A fresh three-by-three grid"))
    throw new Error("New grid did not restore the picture");
  if ((await page.getAttribute("#linesBtn", "aria-pressed")) !== "true")
    throw new Error("New grid changed the chosen view");
  if (!first) return; // both schemes have taken their screenshots
};
