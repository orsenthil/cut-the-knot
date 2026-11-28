// Phantom Circle: explore the circle, then press every control in both directions.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs phantom-circle
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const centre = async (name) => {
    const dot = await handle(name).boundingBox();
    if (!dot) throw new Error(`no handle for ${name}`);
    return { x: dot.x + dot.width / 2, y: dot.y + dot.height / 2 };
  };
  const dragTo = async (name, target) => {
    const from = await centre(name);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 8 });
    await page.mouse.up();
  };
  const dragBoard = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    if (!svg) throw new Error("no board");
    await dragTo(name, {
      x: svg.x + (target.x / 480) * svg.width,
      y: svg.y + (target.y / 400) * svg.height,
    });
  };
  const pressed = (id) => page.getAttribute(id, "aria-pressed");

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("the same angle")) throw new Error("no equality reported at the start");

  // Move P around the circle, then move A and B: the two angles stay equal.
  await dragBoard("P", { x: 320, y: 120 });
  log("after dragging P:", await text("#status"));
  await dragBoard("A", { x: 240, y: 235 });
  await dragBoard("B", { x: 240, y: 70 });
  const moved = await text("#status");
  log("after dragging A and B:", moved);
  if (!moved.includes("the same angle")) throw new Error("the angles stopped matching");
  await shot("explore");
  if (!first) return; // the dark run only needs the screenshot of this view

  // Keyboard-only movement: focus must stay on the point after redraws.
  await handle("P").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point P.")) throw new Error("keyboard focus left point P");
  log("after keyboard moves:", await text("#status"));

  // Press every control in both directions, in a player's order.
  for (const [id, label] of [["namesBtn", "names"], ["statementBtn", "statement"], ["hintBtn", "hint"]]) {
    const initial = await pressed(`#${id}`);
    await page.click(`#${id}`);
    const flipped = initial === "true" ? "false" : "true";
    log(`${label} ${flipped}:`, await text("#status"), "aria-pressed", await pressed(`#${id}`));
    if (await pressed(`#${id}`) !== flipped) throw new Error(`${label} did not switch`);
    await page.click(`#${id}`);
    log(`${label} ${initial}:`, await text("#status"), "aria-pressed", await pressed(`#${id}`));
    if (await pressed(`#${id}`) !== initial) throw new Error(`${label} did not switch back`);
  }
  if (await pressed("#statementBtn") !== "true") await page.click("#statementBtn");
  const statement = await text("#status");
  log("statement on:", statement);
  if (!statement.startsWith("Statement:")) throw new Error("Show statement did not speak the claim");
  await shot("statement");

  // The applet's degenerate places: P on B hides Q and the phantom circle.
  await dragTo("P", await centre("B"));
  const degenerate = await text("#status");
  log("P on B:", degenerate);
  if (!degenerate.includes("phantom circle have disappeared")) throw new Error("degenerate case not reported");
  await dragTo("P", { x: (await centre("P")).x + 26, y: (await centre("P")).y + 26 });
  log("P off B again:", await text("#status"));

  // Collapsing k: a pointer that lands exactly on B is refused; a near miss
  // leaves a very small circle, whose line AP still hides Q. Either way no
  // shape may be left with a NaN attribute.
  await dragTo("A", await centre("B"));
  const refused = await text("#status");
  log("A dragged onto B:", refused);
  if (!refused.includes("Put A and B apart") && !refused.includes("phantom circle have disappeared"))
    throw new Error("a collapsed circle was not handled");
  const bad = await page.evaluate(() =>
    [...document.querySelectorAll("#board [cx], #board [x1], #board [x2]")]
      .some((n) => ["cx", "cy", "x1", "y1", "x2", "y2"].some((a) =>
        (n.getAttribute(a) || "").includes("NaN"))));
  if (bad) throw new Error("a shape was left with NaN coordinates");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("opening circle")) throw new Error("Reset did not restore the picture");
  if (await pressed("#hintBtn") !== "true" || await pressed("#namesBtn") !== "true")
    throw new Error("Reset lost the checkbox choices");
};
