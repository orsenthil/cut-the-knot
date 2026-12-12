// NGon Iterations: start walks, drag a corner, drive every control both ways,
// and leave N and the rates at their largest values for the last screenshot.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs n-gon-iterations
export default async ({ page, first, log, shot, idle, text }) => {
  const board = page.locator("#board");
  await board.scrollIntoViewIfNeeded();
  const at = async (x, y) => {
    const box = await board.boundingBox();
    return [box.x + (x / 460) * box.width, box.y + (y / 300) * box.height];
  };
  const tap = async (x, y) => page.mouse.click(...(await at(x, y)));
  const waitTrail = () => idle(() => {
    const t = document.querySelector("#board .trail");
    if (!t || t.style.display === "none") return false;
    return (t.getAttribute("points") || "").trim().split(/\s+/).filter(Boolean).length > 12;
  });
  const value = (sel) => page.inputValue(sel);
  const handle = (i) => page.locator(`#board circle.geom-handle[aria-label^="Corner ${i}."]`);
  const dragCorner = async (i, dx, dy) => {
    const box = await handle(i).boundingBox();
    if (!box) throw new Error(`no handle for corner ${i}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // A walk inside the triangle.
  await tap(250, 170);
  await waitTrail();
  log("walk:", await text("#status"));
  await shot("walk");

  // N up three times, down once: the polygon is rebuilt and the walk cleared.
  for (let i = 0; i < 3; i++) await page.click("#nPlus");
  log("N = 6:", await value("#nOut"), "|", await text("#status"));
  await page.click("#nMinus");
  log("N = 5:", await value("#nOut"));

  // Rates both ways, by button and by typing (the values clamp to 1..1000).
  await page.click("#rnPlus");
  await page.click("#rnPlus");
  await page.click("#rdPlus");
  log("rates 3:2:", await value("#rnOut"), ":", await value("#rdOut"));
  await page.fill("#rnOut", "5000");
  await page.press("#rnOut", "Enter");
  log("Rn typed 5000 clamps to:", await value("#rnOut"));
  await page.fill("#rdOut", "0");
  await page.press("#rdOut", "Enter");
  log("Rd typed 0 clamps to:", await value("#rdOut"));

  // A new walk, then Show hint.
  await tap(210, 130);
  await waitTrail();
  await page.click("#hintBox");
  log("hint on:", await text("#status"));
  await shot("hint");

  // Drag a corner: the polygon follows and the walk restarts from a click.
  await dragCorner(2, 26, -18);
  await tap(200, 140);
  await waitTrail();
  log("after drag:", await text("#status"));

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard alone: the ring starts a walk, a corner moves, focus stays.
  const ring = page.locator("#board .start-ring");
  await ring.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await waitTrail();
  const ringFocused = await ring.evaluate((n) => n === document.activeElement);
  log("keyboard walk:", await text("#status"), "| focus on ring:", ringFocused);
  await handle(1).focus();
  await page.keyboard.press("ArrowLeft");
  log("corner by keys:", await handle(1).getAttribute("aria-label"),
    "| focus:", await handle(1).evaluate((n) => n === document.activeElement));

  // Every option at its largest: N = 25, Rn = Rd = 1000.
  await page.fill("#nOut", "25");
  await page.press("#nOut", "Enter");
  await page.fill("#rnOut", "1000");
  await page.press("#rnOut", "Enter");
  await page.fill("#rdOut", "1000");
  await page.press("#rdOut", "Enter");
  await tap(230, 150);
  await waitTrail();
  log("largest:", await value("#nOut"), await value("#rnOut"), await value("#rdOut"), "|", await text("#status"));
  await shot("largest");

  // And at the smallest: the applet's limits hold when a button is pressed there.
  await page.fill("#nOut", "3");
  await page.press("#nOut", "Enter");
  await page.fill("#rnOut", "1");
  await page.press("#rnOut", "Enter");
  await page.fill("#rdOut", "1");
  await page.press("#rdOut", "Enter");
  await page.click("#nMinus");
  await page.click("#rnMinus");
  await page.click("#rdMinus");
  log("smallest (a press at the limit holds):", await value("#nOut"), await value("#rnOut"), await value("#rdOut"));
  await tap(230, 150);
  await waitTrail();
  await shot("smallest");

  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};
