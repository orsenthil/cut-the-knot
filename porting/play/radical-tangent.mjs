// Radical Tangent: show the labels and the hint circle, drag T to a touching
// point, move every handle with the keyboard and the pointer, sweep both
// buttons in both directions, then force the impossible parallel case.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs radical-tangent
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(
    name === "O" ? '#board [aria-label^="Base circle centre."]'
      : `#board [aria-label^="Point ${name}."]`);

  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 280) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // The two applet checkboxes, each pressed on and then off again later.
  await page.click("#namesBtn");
  log("names on:", await text("#status"));
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "true")
    throw new Error("the names button did not press");
  await shot("names");

  await page.click("#hintBtn");
  log("hint on:", await text("#status"));
  if (!(await text("#status")).includes("dashed circle"))
    throw new Error("the hint circle was not announced");

  // A point of the hint circle computed from the same core the page uses.
  const locus = await page.evaluate(() => {
    const g = RadicalTangentCore.geometry(RadicalTangentCore.start());
    const a = (200 * Math.PI) / 180;
    return { x: g.j.x + g.radius * Math.cos(a), y: g.j.y + g.radius * Math.sin(a) };
  });
  await drag("T", locus);
  const touching = await text("#status");
  log("T dragged onto the guide circle:", touching);
  if (!touching.includes("T is now I")) throw new Error("the circles did not touch");
  await shot("touching");

  // Keyboard-only moves must leave focus on the moved dot after the snap.
  await handle("T").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point T.")) throw new Error("keyboard focus left point T");
  log("after keyboard moves:", await text("#status"));

  // Drag every point handle and the base circle in turn.
  await drag("P", { x: 110, y: 185 });
  await drag("Q", { x: 280, y: 180 });
  await drag("R", { x: 268, y: 95 });
  await drag("S", { x: 190, y: 72 });
  log("after dragging P, Q, R, S:", await text("#status"));
  await drag("O", { x: 220, y: 150 });
  log("after moving the base circle:", await text("#status"));
  await shot("moved");

  // Sweep both options backwards and forwards.
  await page.click("#hintBtn");
  if ((await page.getAttribute("#hintBtn", "aria-pressed")) !== "false")
    throw new Error("the hint button lost its pressed state");
  log("hint off:", await text("#status"));
  await drag("T", { x: 240, y: 100 });
  await page.click("#hintBtn");
  log("hint on again:", await text("#status"));
  await page.click("#namesBtn");
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "false")
    throw new Error("the names button lost its pressed state");
  log("names off:", await text("#status"));
  await page.click("#namesBtn");
  log("names on again:", await text("#status"));

  // Reset restores the opening picture but keeps both choices.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("opening picture")) throw new Error("reset did not restore the picture");

  // An impossible state for the problem: make PQ and RS parallel chords.
  await page.click("#hintBtn"); // off, so T cannot be snapped during the drags
  const x = Math.sqrt(70 * 70 - 20 * 20);
  await drag("P", { x: 200 + x, y: 160 });
  await drag("Q", { x: 200 - x, y: 160 });
  await drag("R", { x: 200 + x, y: 120 });
  await drag("S", { x: 200 - x, y: 120 });
  const parallel = await text("#status");
  log("PQ parallel to RS:", parallel);
  if (!parallel.includes("parallel")) throw new Error("the parallel case was not reported");
  await shot("parallel");

  await page.click("#resetBtn");
  log("after the last Reset:", await text("#status"));
};
