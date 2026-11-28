// Parallel Chords 2: sweep D to leave parallel chords, clear them by moving a
// triangle vertex, then press every control and check keyboard focus.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs parallel-chords-2
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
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
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("Circle through B, C and D:")) throw new Error("no opening chord reported");
  await shot("open");

  // Move D several times: each circle adds one chord to the fading history.
  for (const target of [{ x: 320, y: 330 }, { x: 300, y: 300 }, { x: 180, y: 320 }]) {
    await drag("D", target);
    log("after moving D:", await text("#status"));
  }
  const swept = await text("#status");
  // A pointer drag sends several moves: each one adds a chord, up to the
  // applet's ten-line limit.
  const older = Number(swept.match(/parallel to the (\d+) earlier chords?/)?.[1]);
  if (!(older >= 3)) throw new Error("the chords did not accumulate");
  await shot("parallel-chords");

  // The page's degenerate case: B, C and D on one line have no circle.
  await drag("D", { x: 225, y: 250 });
  const flat = await text("#status");
  log("B, C and D in line:", flat);
  if (!flat.includes("line up") && !flat.includes("less than one pixel"))
    throw new Error("the degenerate circle was not reported");

  // Back off the line, then move a triangle vertex: the applet clears the
  // old chords whenever A, B or C moves.
  await drag("D", { x: 200, y: 320 });
  await drag("A", { x: 240, y: 80 });
  const clearedByDrag = await text("#status");
  log("after moving A:", clearedByDrag);
  if (!clearedByDrag.includes("parallel to the 0 earlier chords"))
    throw new Error("moving A did not clear the trail");
  await shot("fresh-triangle");

  // Keyboard-only movement must leave focus on the moved point after redraw.
  await handle("D").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point D.")) throw new Error("keyboard focus left point D");
  log("after keyboard moves:", await text("#status"));

  // Press every control, each option in both directions.
  await page.click("#namesBtn");
  log("names hidden:", await text("#status"));
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "false")
    throw new Error("Hide names did not toggle");
  await shot("no-names");
  await page.click("#namesBtn");
  log("names shown:", await text("#status"));
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "true")
    throw new Error("Show names did not toggle back");
  await page.click("#clearBtn");
  log("after Clear trails:", await text("#status"));
  if (!(await text("#status")).includes("Old chords cleared"))
    throw new Error("Clear trails did not run");
  await page.click("#resetBtn");
  log("after New picture:", await text("#status"));
  if (!(await text("#status")).includes("fresh triangle"))
    throw new Error("New picture did not run");
  await shot("new-picture");

  if (!first) return; // the dark run has taken its own screenshots
};
