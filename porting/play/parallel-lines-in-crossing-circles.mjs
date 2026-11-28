// Parallel Chords in Crossing Circles: explore an illustration (no win or
// loss). The first configuration shows the claim and the helper lines; the
// second lets A and D redefine the circles. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs parallel-lines-in-crossing-circles
export default async ({ page, first, log, shot, text }) => {
  const handle = (name) => page.locator(`#handle-${name}`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 640) * svg.width,
      svg.y + (target.y / 436) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await page.locator("#board .geom-handle").first().waitFor();
  log("opening:", await text("#status"));

  // Configuration 1: every display switch on, then a pointer drag of A.
  await page.click("#namesCheck");
  await page.click("#statementCheck");
  await page.click("#hintCheck");
  log("all displays on:", await text("#status"));
  if (await page.locator("#statementText").isHidden()) throw new Error("statement stayed hidden");
  await shot("claim");

  await drag("A", { x: 145, y: 120 });
  const afterDrag = await text("#status");
  log("after dragging A:", afterDrag);
  if (!afterDrag.includes("AB =") || !afterDrag.includes("CD ="))
    throw new Error("status does not report the two chords");
  const done = await page.evaluate(() => document.getElementById("status").classList.contains("done"));
  if (!done) throw new Error("exploring did not mark the illustration done");
  await shot("moved-A");

  // Keyboard-only movement must leave focus on the handle after each redraw.
  await handle("P").focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point P")) throw new Error("keyboard focus left the handle");
  log("after keyboard moves:", await text("#status"));

  if (!first) return; // dark has already taken the screenshots above

  // Configuration 2: the circles themselves may change; swing D far away.
  await page.click("input[name='adjust-mode'][value='circles']");
  log("adjust circles:", await text("#status"));
  await drag("D", { x: 470, y: 350 });
  const circles = await text("#status");
  log("after dragging D:", circles);
  if (!circles.includes("AB =")) throw new Error("the circles-mode chord vanished");
  await shot("other-circles");

  // Press every control in player order, in both directions.
  await page.click("#hintCheck");
  await page.click("#statementCheck");
  await page.click("#namesCheck");
  log("displays off:", await text("#status"));
  await page.click("input[name='adjust-mode'][value='chord']");
  await page.click("#namesCheck");
  await page.click("#statementCheck");
  await page.click("#hintCheck");
  await page.click("input[name='adjust-mode'][value='circles']");
  const mode = await page.locator("input[name='adjust-mode'][value='circles']").isChecked();
  if (!mode) throw new Error("the circles radio was switched off");
  log("displays back on:", await text("#status"));
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after reset:", reset);
  if (!reset.includes("Back to the opening picture")) throw new Error("reset did not restore the picture");
  await shot("reset");
};
