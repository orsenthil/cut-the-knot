// Para And Sim Try: explore the parallelogram picture, then every Show switch.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs para-and-sim-try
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
      svg.y + (target.y / 380) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));

  // Move the two corners that shape the given triangles; D and Q follow.
  await drag("A", { x: 200, y: 65 });
  await drag("Q", { x: 415, y: 145 });
  const figure = await text("#status");
  log("after dragging A and Q:", figure);
  if (!figure.includes("Triangle PDQ keeps the same shape")) throw new Error("no construction reported");
  await shot("figure");
  if (!first) return; // the dark run has its screenshot of the same state

  // Names off, then on; each of the four angle/hint switches on and off.
  for (const [id, word] of [
    ["namesBox", "Names"], ["premiseBox", "Premise"], ["statementBox", "Statement"],
    ["hint1Box", "Hint 1"], ["hint2Box", "Hint 2"],
  ]) {
    await page.click(`#${id}`);
    const note = await text("#status");
    log(`${id} off:`, note);
    if (!note.includes(word)) throw new Error(`${id} did not speak its state`);
    await page.click(`#${id}`);
    const back = await text("#status");
    log(`${id} on:`, back);
    if (!back.includes(word)) throw new Error(`${id} did not switch back`);
  }
  await page.click("#hint2Box");
  log("hint 2 on again:", await text("#status"));
  await shot("hints");

  // Move the remaining handles and check that the picture still follows.
  await drag("B", { x: 340, y: 90 });
  await drag("C", { x: 280, y: 275 });
  await drag("D", { x: 110, y: 250 });
  const moved = await text("#status");
  log("after dragging B, C and D:", moved);
  if (!moved.includes("Hint 2")) throw new Error("a drag lost the chosen hints");
  await shot("moved");

  // Keyboard-only movement must leave focus on the moved point after redraw.
  await handle("Q").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point Q.")) throw new Error("keyboard focus left the point");

  // Reset restores the starting spots but keeps the switches the player chose.
  await page.click("#newBtn");
  const afterReset = await text("#status");
  log("after Reset:", afterReset);
  if (!afterReset.includes("back at its starting spots")) throw new Error("Reset did not speak");
  if (!(await page.isChecked("#hint2Box"))) throw new Error("Reset switched off a chosen hint");
  await shot("reset");
};
