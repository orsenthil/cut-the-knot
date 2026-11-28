// Pizza: explore all three triangle types, drag the corners, and press every
// control in both directions.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pizza
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!svg || !dot) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 450) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const pressed = async (id) => await page.getAttribute(`#${id}`, "aria-pressed");
  const status = async () => await text("#status");

  await idle("#board .geom-handle");
  log("opening:", await status());

  // The three presets give the page's three verdicts, in both directions.
  await page.click("#acuteBtn");
  let s = await status();
  log("acute preset:", s, "pressed:", await pressed("acuteBtn"));
  if (!s.includes("Acute triangle") || (await pressed("acuteBtn")) !== "true")
    throw new Error("the acute preset did not report more pizza for the pair");
  await shot("acute");

  await page.click("#rightBtn");
  s = await status();
  log("right preset:", s);
  if (!s.includes("Right triangle") || (await pressed("rightBtn")) !== "true" ||
      (await pressed("acuteBtn")) !== "false") throw new Error("the right preset did not clear the acute one");
  await shot("right");

  await page.click("#obtuseBtn");
  s = await status();
  log("obtuse preset:", s);
  if (!s.includes("Obtuse triangle") || (await pressed("obtuseBtn")) !== "true")
    throw new Error("the obtuse preset did not report more pizza for the large one");
  await shot("obtuse");

  await page.click("#rightBtn");
  await page.click("#acuteBtn");
  log("swept back to acute:", await status(), "pressed:", await pressed("acuteBtn"));
  if ((await pressed("acuteBtn")) !== "true" || (await pressed("obtuseBtn")) !== "false")
    throw new Error("the preset buttons did not sweep back");

  // The labels option switches off, then on again.
  await page.click("#labelsBtn");
  if ((await pressed("labelsBtn")) !== "false" || !(await text("#labelsBtn")).includes("Show"))
    throw new Error("the labels button did not switch off");
  log("labels off:", await text("#labelsBtn"));
  await page.click("#labelsBtn");
  if ((await pressed("labelsBtn")) !== "true" || !(await text("#labelsBtn")).includes("Hide"))
    throw new Error("the labels button did not switch back on");
  log("labels on:", await text("#labelsBtn"));

  if (!first) return; // the dark run has taken its screenshots above

  // Dragging any corner leaves a preset and marks the picture explored.
  await drag("C", { x: 150, y: 210 });
  s = await status();
  log("after dragging C:", s);
  if (!s.includes("triangle") || !(await page.getAttribute("#status", "class")).includes("done"))
    throw new Error("a drag did not redraw and mark the picture explored");

  // Keyboard-only moves must leave focus on the board after the redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left the dragged point");
  log("after keyboard moves:", await status());

  // Reset clears the presets and the explored marker for a fresh picture.
  await page.click("#resetBtn");
  s = await status();
  log("after Reset:", s);
  if (!s.includes("New picture") || (await page.getAttribute("#status", "class") || "").includes("done"))
    throw new Error("Reset did not make a fresh picture");
  for (const id of ["acuteBtn", "rightBtn", "obtuseBtn"]) {
    if ((await pressed(id)) !== "false") throw new Error(`${id} stayed pressed after Reset`);
  }

  // One more exploration by pointer and by keyboard, ending on a verdict.
  await drag("B", { x: 95, y: 320 });
  await drag("C", { x: 420, y: 120 });
  log("after dragging B and C:", await status());
  await page.click("#obtuseBtn");
  await page.click("#labelsBtn");
  await page.click("#labelsBtn");
  await page.click("#resetBtn");
  log("final:", await status());
};
