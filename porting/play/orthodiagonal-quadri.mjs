// Orthodiagonal Quadri is an illustration: no win and no loss. This scenario
// opens the applet's starting cross, turns on all five Show options, moves B
// with the keyboard alone, and then drags C past P to make a crossed shape.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs orthodiagonal-quadri
export default async ({ page, first, log, shot, text }) => {
  const focus = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  const visible = (sel) => page.locator(`${sel}:visible`).count();

  log("opening:", await text("#status"));
  log("opening circles:", await visible("#board .feet-circle"), "feet,",
    await visible("#board .reflection-circle"), "reflections");
  await shot("start");

  for (const id of ["namesBtn", "statementBtn", "premiseBtn", "hint1Btn", "hint2Btn"]) {
    await page.click(`#${id}`);
  }
  log("all options on:", await text("#status"));
  log("labels:", await visible("#board .point-label"),
    "| right-angle marks:", await visible("#board .premise-mark"),
    "| hint circles:", await visible("#board .hint-circle"));

  // B is the second handle. Four small steps plus two shifted ones move it
  // up 60 board units; the handle keeps focus after each redraw.
  await page.locator("#board .geom-handle").nth(1).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowUp");
  for (let i = 0; i < 2; i++) await page.keyboard.press("Shift+ArrowUp");
  log("after keyboard on B:", await text("#status"));
  log("focus after keyboard:", (await focus()).slice(0, 55));
  await shot("all-options");

  if (!first) return; // the dark run only needs the two screenshots above

  // Drag C to the other side of P. The feet stay on the circle even though
  // the quadrilateral is no longer convex.
  const c = page.locator("#board .geom-handle").nth(2);
  const box = await c.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 110, box.y + box.height / 2, { steps: 12 });
  await page.mouse.up();
  log("after dragging C past P:", await text("#status"));
  log("crossed circles:", await visible("#board .feet-circle"), "feet,",
    await visible("#board .reflection-circle"), "reflections");
  await shot("crossed");

  for (const id of ["hint2Btn", "hint1Btn", "premiseBtn", "statementBtn", "namesBtn"]) {
    await page.click(`#${id}`);
  }
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  log("after Reset circles:", await visible("#board .feet-circle"), "feet,",
    await visible("#board .reflection-circle"), "reflections");
  await shot("reset");
};
