// Angle Bisectors in Ellipse: drag A, B and the frame corners, flip every
// Show button both ways, move B with the keyboard without losing focus,
// drag B to the point opposite A (parallel tangents, no S), nudge it back,
// then Reset. This is an illustration, so there is no win or loss to play
// through; the explored picture ends up marked done.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs angle-bisectors-in-ellpse
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}"]`);
  const pressed = async (id) => await page.getAttribute(`#${id}`, "aria-pressed");
  const isDone = async () =>
    await page.evaluate(() => document.getElementById("status").classList.contains("done"));

  const dragTo = async (label, tx, ty) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(label).boundingBox();
    if (!svg || !dot) throw new Error(`no handle for ${label}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (tx / 400) * svg.width,
      svg.y + (ty / 300) * svg.height,
      { steps: 14 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  if (await isDone()) throw new Error("a fresh picture must not be done yet");
  await shot("start");

  // Move the two points on the ellipse, in both directions.
  await dragTo("Point A on the ellipse.", 105, 82);
  await dragTo("Point B on the ellipse.", 268, 66);
  log("A and B moved:", await text("#status"));
  if (!(await isDone())) throw new Error("dragging did not mark the exploration done");
  await shot("dragged");

  // Every Show button, on and off again.
  for (const id of ["namesBtn", "statementBtn", "hintBtn"]) {
    const before = await pressed(id);
    await page.click(`#${id}`);
    const mid = await pressed(id);
    if (before === mid) throw new Error(`${id} did not change`);
    log(`${id} ${before} -> ${mid}:`, await text("#status"));
    if (id === "hintBtn") await shot("hint");
    await page.click(`#${id}`);
    const after = await pressed(id);
    if (after !== before) throw new Error(`${id} did not change back`);
    log(`${id} back to ${after}:`, await text("#status"));
  }

  // The keyboard alone: focus must stay on B after two arrow keys.
  await handle("Point B on the ellipse.").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point B on the ellipse.")) throw new Error("keyboard focus left point B");
  log("after keyboard:", await text("#status"));

  // Back to the opening picture (Show choices are kept), then B opposite A.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await dragTo("Point B on the ellipse.", 256.5685424949238, 192.42640687119285);
  const noS = await text("#status");
  log("B opposite A:", noS);
  if (!/parallel/.test(noS)) throw new Error("antipodal B did not report parallel tangents");
  await shot("parallel");

  // Nudge B off the antipode with the keyboard: S comes back.
  await handle("Point B on the ellipse.").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const back = await text("#status");
  log("B nudged off the antipode:", back);
  if (!/At E, angles AES and SEB are both/.test(back)) throw new Error("S did not return after the nudge");

  // Resize the ellipse with opposite corners, then restore it.
  await page.click("#resetBtn");
  await dragTo("Rectangle corner 2.", 322, 58);
  await dragTo("Rectangle corner 0.", 78, 242);
  log("ellipse resized:", await text("#status"));
  await shot("resized");

  await page.click("#resetBtn");
  await page.click("#hintBtn");
  await dragTo("Point A on the ellipse.", 150, 96);
  log("final:", await text("#status"));
  await shot("final");

  if (first) log("light run complete; dark run repeats the same scenario for screenshots");
};
