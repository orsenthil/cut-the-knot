// Projective Maxwell: arrange the theorem, drag every kind of handle, sweep the
// checkbox both ways and reset. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs projective-maxwell
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (prefix) => page.locator(`#board [aria-label^="${prefix}"]`);
  const drag = async (prefix, dx, dy) => {
    const dot = await handle(prefix).boundingBox();
    if (!dot) throw new Error(`no handle for ${prefix}`);
    const x = dot.x + dot.width / 2, y = dot.y + dot.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // The study aid builds a figure in which both triples of cevians meet.
  await page.click("#arrangeBtn");
  const meeting = await text("#status");
  log("after Arrange a meeting:", meeting);
  if (!meeting.includes("both sets of three cevians meet"))
    throw new Error("the study aid did not produce two meeting points");
  await shot("meeting");

  // Drag a vertex, a crossing on L, an end of L and a whole triangle.
  await drag("Vertex C of triangle ABC", 34, -26);
  await drag("Point A₀ on line L", 22, 0);
  await drag("End a of line L", 0, 30);
  await drag("Middle of triangle MNP", -28, 18);
  const dragged = await text("#status");
  log("after four drags:", dragged);
  if (!/Projective Maxwell|crossing has run off|cevians are parallel/.test(dragged))
    throw new Error("the status did not describe the dragged figure");
  await shot("dragged");
  if (!first) return; // the dark run has taken the screenshots it needs

  // Keyboard-only movement must keep focus after the redraw.
  await handle("Vertex A of triangle ABC").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Vertex A of triangle ABC."))
    throw new Error("keyboard focus left the vertex");
  log("status after keyboard:", await text("#status"));

  // The applet's only option, in both directions.
  await page.uncheck("#namesCheck");
  log("names hidden:", await text("#status"));
  const hidden = await page.locator("#board .point-label:visible").count();
  await page.check("#namesCheck");
  log("names shown:", await text("#status"));
  const shown = await page.locator("#board .point-label:visible").count();
  if (!(shown > hidden)) throw new Error(`name labels did not come back (${hidden} -> ${shown})`);

  await page.click("#arrangeBtn");
  log("meeting restored:", await text("#status"));
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("drag a point on L until one set"))
    throw new Error("Reset did not restore the opening figure");
  await shot("reset");
};
