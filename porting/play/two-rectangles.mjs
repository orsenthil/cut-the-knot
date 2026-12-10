// Two Rectangles: a demo. Drag the bottom dots sideways, colour and hint
// the pieces, run the area slider to both ends, then use the keyboard,
// every control both ways, and the coincident-dots dead end.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-rectangles
export default async ({ page, first, log, shot, idle, text }) => {
  const dot = (word) => page.locator(`#board [aria-label^="Point for the ${word}"]`);
  const drag = async (word, dx, dy) => {
    const box = await dot(word).boundingBox();
    if (!box) throw new Error(`no handle for ${word}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // Colour the pieces and show the hint marks and perpendicular drops.
  await page.click("#colorBox");
  await page.click("#hintBox");
  log("colorful and hint on:", await text("#status"));
  await shot("colorful");

  // The area slider at both ends of its range, then back to the middle.
  const slider = page.locator("#areaSlider");
  await slider.focus();
  await page.keyboard.press("End");
  log("area at maximum, output:", await text("#areaOut"), "-", await text("#status"));
  await shot("area-max");
  await page.keyboard.press("Home");
  log("area at minimum, output:", await text("#areaOut"), "-", await text("#status"));
  await slider.fill("50");
  log("area back to 50, output:", await text("#areaOut"));

  // Slide both right-hand dots: the widths and heights change, the shared
  // area does not. (Outward for the first, inward for the second, so both
  // tops stay on the board at this width.)
  await drag("first rectangle, right bottom dot", 28, 0);
  await drag("second rectangle, right bottom dot", -38, 0);
  log("after sliding N0 and N1:", await text("#status"));
  await shot("dragged");

  if (!first) return; // the dark run only needs the screenshots above

  // Two keyboard moves: focus must stay on the moved dot.
  await dot("second rectangle, left bottom dot").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Every control, in a player's order, in both directions.
  await page.click("#hintBox");
  log("hint off:", await text("#status"));
  await page.click("#hintBox");
  log("hint on again:", await text("#status"));
  await page.click("#colorBox");
  log("colorful off:", await text("#status"));
  await page.click("#colorBox");
  log("colorful on again:", await text("#status"));
  await page.click("#resetBtn");
  log("after Reset diagram:", await text("#status"));

  // Drag the first rectangle's left dot onto its right dot (16 presses of
  // 5 units from the opening 80-unit width): the rectangle collapses.
  await dot("first rectangle, left bottom dot").focus();
  for (let i = 0; i < 16; i++) await page.keyboard.press("ArrowRight");
  log("dots together:", await text("#status"));
  await shot("collapsed");
  await page.keyboard.press("ArrowLeft");
  log("one step apart again:", await text("#status"));
};
