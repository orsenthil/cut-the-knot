// Dynamic of an Orthodiagonal Quadrilateral is an illustration: no win and
// no loss. This scenario moves A with the keyboard alone (hinged), turns on
// the three Show options, slides A along its diagonal in Change lengths
// mode, then drags B too far for the hinge and back within reach, switches
// the mode both ways again, and resets.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs dynamic-of-orthodiagonal-quadrilateral
export default async ({ page, first, log, shot, text }) => {
  const focus = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  const visible = (sel) => page.locator(`${sel}:visible`).count();
  const pressed = (sel) => page.getAttribute(sel, "aria-pressed");
  const dragTo = async (index, bx, by) => {
    const handle = page.locator("#board .geom-handle").nth(index);
    const box = await handle.boundingBox();
    const boardBox = await page.locator("#board").boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      boardBox.x + (boardBox.width * bx) / 600,
      boardBox.y + (boardBox.height * by) / 450,
      { steps: 16 });
    await page.mouse.up();
  };

  log("opening:", await text("#status"));
  log("mode pressed — lengths:", await pressed("#lengthsBtn"), "location:", await pressed("#locationBtn"));
  await shot("start");

  // A is the first handle. Four small steps plus two shifted ones move it
  // 40 board units right in hinge mode; the handle keeps focus throughout.
  await page.locator("#board .geom-handle").nth(0).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowRight");
  for (let i = 0; i < 2; i++) await page.keyboard.press("Shift+ArrowRight");
  log("after keyboard on A:", await text("#status"));
  log("focus after keyboard:", (await focus()).slice(0, 60));
  await shot("keyboard");

  for (const id of ["namesBtn", "statementBtn", "premiseBtn"]) {
    await page.click(`#${id}`);
  }
  log("all Show options on:", await text("#status"));
  log("labels:", await visible("#board .point-label"),
    "| right-angle marks:", await visible("#board .angle-mark"),
    "| names pressed:", await pressed("#namesBtn"));
  await shot("options-on");

  if (!first) return; // the dark run only needs the screenshots above

  // Lengths mode: A now slides along its (horizontal) diagonal line.
  await page.click("#lengthsBtn");
  log("lengths pressed:", await pressed("#lengthsBtn"), "location pressed:", await pressed("#locationBtn"));
  await page.locator("#board .geom-handle").nth(0).focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown"); // perpendicular: the foot stays put
  log("after lengths keyboard on A:", await text("#status"));
  log("focus in lengths mode:", (await focus()).startsWith("Point A"));
  await shot("lengths");

  // Back to hinged location mode, then drag B to the bottom-left corner of
  // the board: too far from D for the frozen sides, so a neighbour stays.
  await page.click("#locationBtn");
  await dragTo(1, 40, 420);
  log("after dragging B too far:", await text("#status"));
  await shot("too-far");

  // Drag B back within reach: the frozen sides and the right angle return.
  await dragTo(1, 200, 300);
  log("after dragging B back:", await text("#status"));
  await shot("back-in-reach");

  // Every Show toggle off again, the mode switched both ways once more,
  // then Reset.
  for (const id of ["premiseBtn", "statementBtn", "namesBtn"]) {
    await page.click(`#${id}`);
  }
  await page.click("#lengthsBtn");
  await page.click("#locationBtn");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  log("after Reset — names pressed:", await pressed("#namesBtn"),
    "marks visible:", await visible("#board .angle-mark"),
    "location pressed:", await pressed("#locationBtn"));
  await shot("reset");
};
