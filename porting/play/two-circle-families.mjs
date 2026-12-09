// Two Circle Families is a demo, so configurations stand in for a win and a
// loss: the default ellipse, the hyperbola's two branches, and the parabola
// including its collapsed Shift 0 case. Also drags a focus dot, moves both
// foci with the arrow keys (checking focus stays on the board), presses
// every mode button, and pushes every slider to both extremes.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-circle-families
export default async ({ page, first, log, shot, text }) => {
  const setRange = (id, value) => page.locator("#" + id).evaluate((el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
  const statusClass = () => page.evaluate(() => document.getElementById("status").className);
  const focused = () => page.evaluate(() => document.activeElement && document.activeElement.getAttribute("aria-label"));
  const distNow = () => page.evaluate(() => document.getElementById("distRange").value);

  log("start:", await text("#status"));
  await shot("ellipse-default");

  // Hyperbola, positive Shift: one branch (the left one).
  await page.click('[data-which="hyperbola"]');
  log("hyperbola Shift +5:", await text("#status"), "|", await statusClass());
  await shot("hyperbola");

  // Two arrow-key moves on F2 must change Dist and keep focus on the handle.
  const f2 = page.locator('[aria-label^="Right focus F2"]');
  await f2.focus();
  await page.keyboard.press("ArrowRight");
  log("after ArrowRight on F2, Dist:", await distNow(), "| focus:", await focused());
  await page.keyboard.press("ArrowRight");
  log("after second ArrowRight, Dist:", await distNow(), "| focus:", await focused());

  // Drag F1 sideways: Dist follows, midpoint stays (status counts the dots).
  await page.evaluate(() => document.getElementById("board").scrollIntoView({ block: "center" }));
  const boardBox = await page.locator("#board").boundingBox();
  const f1 = page.locator('[aria-label^="Left focus F1"]');
  const f1Box = await f1.boundingBox();
  await page.mouse.move(f1Box.x + f1Box.width / 2, f1Box.y + f1Box.height / 2);
  await page.mouse.down();
  await page.mouse.move(boardBox.x + boardBox.width * 0.34, f1Box.y + f1Box.height / 2, { steps: 8 });
  await page.mouse.up();
  log("after dragging F1, Dist:", await distNow(), "|", await text("#status"));

  if (!first) return; // the dark run only needs the screenshots above

  // The other branch: negative Shift mirrors the hyperbola.
  await setRange("shiftRange", -5);
  log("hyperbola Shift -5 (other branch):", await text("#status"));

  // Parabola, including the collapsed Shift 0 case (Dist back to the default
  // first: a very large Dist puts the focus off the applet's canvas).
  await setRange("distRange", 20);
  await page.click('[data-which="parabola"]');
  await setRange("shiftRange", 5);
  log("parabola Shift +5:", await text("#status"));
  await shot("parabola");
  await setRange("shiftRange", 0);
  log("parabola Shift 0 (collapsed):", await text("#status"));

  // Back to ellipse, then every slider to its largest, then its smallest.
  await page.click('[data-which="ellipse"]');
  log("ellipse again:", await text("#status"));
  for (const [id, v] of [["unitRange", 25], ["distRange", 50], ["shiftRange", 40]]) await setRange(id, v);
  log("all options at maximum:", await text("#status"));
  await shot("max-options");
  for (const [id, v] of [["unitRange", 5], ["distRange", 1], ["shiftRange", -40]]) await setRange(id, v);
  log("all options at minimum:", await text("#status"));
  await page.click('[data-which="hyperbola"]');
  log("hyperbola at minimum options:", await text("#status"));
  await shot("min-options");

  // Reset restores the applet defaults.
  await page.click("#newBtn");
  log("after Reset:", await text("#status"), "| Dist:", await distNow());
  await shot("reset");
};
