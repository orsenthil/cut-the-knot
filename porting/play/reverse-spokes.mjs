// Reverse Spokes: sweep every option in both directions, drag and keyboard-move
// both marker handles, run and stop the wheel, then leave the demo explored.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs reverse-spokes
export default async ({ page, first, log, shot, idle, text }) => {
  const marker = (name) => page.locator(name === "dot" ? "#board .dot-marker" : "#board .spoke-marker");
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await marker(name).boundingBox();
    if (!dot || !svg) throw new Error(`no marker for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 320) * svg.height, { steps: 12 });
    await page.mouse.up();
  };
  const fill = async (id, value, expected = value) => {
    await page.fill(`#${id}`, String(value));
    await page.locator(`#${id}`).press("Tab");
    const got = await page.inputValue(`#${id}`);
    if (Number(got) !== expected) throw new Error(`${id} became ${got}, not ${expected}`);
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("open");

  // The dark run only needs a picture of the largest settings.
  if (!first) {
    await page.click("#dotsBtn");
    await fill("widthIn", 12);
    await fill("spokesIn", 60);
    await fill("speedIn", 200);
    log("dark, largest options:", await text("#status"));
    await shot("max");
    return;
  }

  // "Show dots" is the applet's checkbox: on, off, on again.
  await page.click("#dotsBtn");
  if ((await page.getAttribute("#dotsBtn", "aria-pressed")) !== "true")
    throw new Error("Show dots did not switch on");
  const dotsOn = await text("#status");
  log("dots on:", dotsOn);
  if (!dotsOn.includes("Dots on")) throw new Error("dots were not announced");
  await shot("dots");
  await page.click("#dotsBtn");
  if ((await page.getAttribute("#dotsBtn", "aria-pressed")) !== "false")
    throw new Error("Show dots did not switch off");
  log("dots off:", await text("#status"));
  await page.click("#dotsBtn");

  // Each spinner to its largest value, then below its minimum, then back to
  // the opening value, the way PVSpin/PVNumeric snap their values.
  await fill("widthIn", 12);
  log("pen width largest:", await text("#status"));
  await fill("widthIn", 0, 1);
  await fill("widthIn", 1);
  await fill("spokesIn", 60);
  log("spokes largest:", await text("#status"));
  await shot("sixty");
  await fill("spokesIn", 2, 4);
  await fill("spokesIn", 20);
  await fill("speedIn", 200);
  log("speed largest:", await text("#status"));
  await fill("speedIn", 1, 5);
  await fill("speedIn", 100);

  // Drag both focusable markers to new spokes/dots on the board.
  await drag("spoke", { x: 280, y: 235 });
  const spokeDrag = await text("#status");
  log("spoke marker dragged:", spokeDrag);
  if (!spokeDrag.includes("Watching spoke")) throw new Error("spoke drag did not select a spoke");
  await drag("dot", { x: 150, y: 85 });
  const dotDrag = await text("#status");
  log("dot marker dragged:", dotDrag);
  if (!dotDrag.includes("Watching dot")) throw new Error("dot drag did not select a dot");

  // Two keyboard-only moves on each marker; focus must survive the redraw.
  for (const name of ["spoke", "dot"]) {
    await marker(name).focus();
    const before = await text("#status");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    const after = await text("#status");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
    log(`${name} after two arrow keys:`, focused, "|", after);
    if (!focused.startsWith(name === "dot" ? "Dot marker." : "Spoke marker."))
      throw new Error(`${name} marker lost keyboard focus`);
    if (before === after) throw new Error(`${name} arrow keys did not move the marker`);
  }

  // Start: sectors turn, spokes do not; Speed is locked, as in the applet.
  const firstSector = await page.getAttribute("#board .wheel-sector", "d");
  await page.click("#startBtn");
  const running = await text("#status");
  log("started:", running);
  if (!running.includes("Wheel turning clockwise")) throw new Error("Start did not run the wheel");
  if ((await page.textContent("#startBtn")).trim() !== "Stop") throw new Error("button did not become Stop");
  if (!(await page.isDisabled("#speedIn"))) throw new Error("Speed was not locked while running");
  await page.waitForTimeout(260);
  const laterSector = await page.getAttribute("#board .wheel-sector", "d");
  if (firstSector === laterSector) throw new Error("the grey sectors did not turn");
  const spokeEnd = await page.getAttribute("#board .wheel-spoke", "x2");
  await shot("running");

  // Stop: the sectors freeze exactly where they were and Speed comes back.
  await page.click("#startBtn");
  const stopped = await text("#status");
  log("stopped:", stopped);
  if (!stopped.includes("Stopped:")) throw new Error("Stop did not halt the wheel");
  if (await page.isDisabled("#speedIn")) throw new Error("Speed stayed locked after Stop");
  const frozen = await page.getAttribute("#board .wheel-sector", "d");
  await page.waitForTimeout(220);
  if (frozen !== (await page.getAttribute("#board .wheel-sector", "d")))
    throw new Error("the sectors kept turning after Stop");
  if (spokeEnd !== (await page.getAttribute("#board .wheel-spoke", "x2")))
    throw new Error("a spoke moved");

  // Start and stop once more, then return to frame 0 with the options kept.
  await page.click("#startBtn");
  await page.click("#startBtn");
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("frame 0")) throw new Error("Reset did not restore frame 0");

  if (!(await page.locator("#status").getAttribute("class")).includes("done"))
    throw new Error("the demo was never marked explored");
  log("explored:", await text("#status"));
  await shot("explored");
};
