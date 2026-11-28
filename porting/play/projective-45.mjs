// Projective 45: explore the picture, press every control and sweep both ways.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs projective-45
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = page.locator('#board [aria-label^="Point P on the circle."]');
  const drag = async (target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle.boundingBox();
    if (!dot || !svg) throw new Error("no P handle on the board");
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
  if (!opening.includes("Angle MAN is still 45.0°")) throw new Error("no 45 degree angle at the start");

  // Move P up to the top of the circle. Every overlay comes on, so the
  // screenshot shows the right angle, the tick marks and the rotated hint.
  await drag({ x: 200, y: 210 });
  for (const id of ["namesChk", "premiseChk", "statementChk", "hintChk"]) {
    if (!(await page.isChecked("#" + id))) await page.click("#" + id);
  }
  const explored = await text("#status");
  log("after dragging P and showing the overlays:", explored);
  if (!explored.includes("Angle MAN is still 45.0°")) throw new Error("the angle changed after a drag");
  if (!(await page.locator("#status.done").count())) throw new Error("the picture was not marked explored");
  await shot("explored");
  if (!first) return; // the dark run has its screenshot of the full picture

  // Keyboard-only movement: two arrow keys must leave focus on the handle.
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point P on the circle.")) throw new Error("keyboard focus left P");
  const keyboard = await text("#status");
  log("after keyboard moves:", keyboard);
  if (!keyboard.includes("Angle MAN is still 45.0°")) throw new Error("the angle changed after a key move");

  // Shift gives a bigger step, then sweep every checkbox back the other way.
  await handle.focus();
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowDown");
  log("after Shift+arrow moves:", await text("#status"));
  for (const id of ["namesChk", "premiseChk", "statementChk", "hintChk"]) {
    await page.click("#" + id); // off
    const off = await page.isChecked("#" + id);
    log("unchecked " + id + ":", off ? "still on" : "off", await text("#status"));
    await page.click("#" + id); // back on
    if (!(await page.isChecked("#" + id))) throw new Error(id + " did not switch back on");
  }

  // Drag onto N at the right end of the circle. A pointer lands a hair off
  // the exact endpoint, where the construction still holds; a further drag
  // brings P back into the usual arc.
  await drag({ x: 240, y: 250 });
  const edge = await text("#status");
  log("with P at the circle's right end:", edge);
  if (!edge.includes("P is at 240, 250")) throw new Error("the drag did not reach N");
  await drag({ x: 235, y: 225 });
  const recovered = await text("#status");
  log("after moving P away:", recovered);
  if (!recovered.includes("Angle MAN is still 45.0°")) throw new Error("the picture did not recover");

  // Fresh picture keeps the chosen overlays and gives P a new random spot.
  await page.click("#resetBtn");
  const fresh = await text("#status");
  log("after Fresh picture:", fresh);
  if (!fresh.includes("A fresh picture")) throw new Error("reset did not speak");
  for (const id of ["premiseChk", "statementChk"]) {
    if (!(await page.isChecked("#" + id))) throw new Error(id + " lost its setting on reset");
  }
};
