// Sangaku Iterations: a walk that closes into a triangle, then one that ends in
// the hexagon, then every control, the keyboard and the largest Rn and Rd.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs sangaku-iterations
export default async ({ page, first, log, shot, idle, text }) => {
  const board = page.locator("#board");
  await board.scrollIntoViewIfNeeded();
  const at = async (x, y) => {
    const box = await board.boundingBox();
    return [box.x + (x / 460) * box.width, box.y + (y / 300) * box.height];
  };
  const tap = async (x, y) => page.mouse.click(...(await at(x, y)));
  const drag = async (from, to) => {
    await page.mouse.move(...(await at(...from)));
    await page.mouse.down();
    await page.mouse.move(...(await at(...to)), { steps: 8 });
    await page.mouse.up();
  };
  const closed = () => idle(() => document.querySelector("#status").classList.contains("done"));

  log("opening:", await text("#status"), "|", await text("#fitLine"));
  await shot("opening");
  await tap(60, 50);
  await closed();
  log("closed:", await text("#status"));
  log("readout:", await text("#stepLine"), "|", await text("#sidesLine"), "|", await text("#fitLine"));
  await shot("triangle");

  // A very blunt triangle: the arrow tip. Dragging erases the walk.
  await drag([181, 64], [80, 200]);
  await drag([330, 150], [380, 200]);
  await drag([181, 236], [230, 170]);
  log("after dragging:", await text("#status"), "| walk disabled", await page.isDisabled("#walkBtn"));
  await tap(230, 60);
  await closed();
  log("blunt:", await text("#status"));
  await shot("hexagon");
  if (!first) return;

  await page.click("#walkBtn");
  log("pause:", await text("#walkBtn"), "|", await text("#stepLine"));
  await page.click("#stepBtn");
  log("one step:", await text("#stepLine"));
  await page.click("#walkBtn");
  log("walk:", await text("#walkBtn"));

  // Rn and Rd: both directions, the limits, typed values.
  const value = (id) => page.inputValue(id);
  await page.click('button[data-rate="rateN"][data-delta="-1"]');
  log("Rn below 1:", await value("#rateN"), "|", await text("#status"));
  await page.click('button[data-rate="rateN"][data-delta="1"]');
  await page.click('button[data-rate="rateD"][data-delta="1"]');
  log("raised:", await value("#rateN"), await value("#rateD"));
  await page.click('button[data-rate="rateD"][data-delta="-1"]');
  await page.fill("#rateN", "5000");
  await page.press("#rateN", "Enter");
  await page.fill("#rateD", "1000");
  await page.press("#rateD", "Enter");
  await page.locator("#rateD").blur();
  log("largest:", await value("#rateN"), await value("#rateD"));
  await page.click("#resetBtn");
  log("reset:", await value("#rateN"), await value("#rateD"), "|", await text("#status"));

  // Keyboard alone: the ring starts a walk, a corner moves, focus stays.
  const ring = page.locator("#board .start-ring");
  await ring.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowUp");
  await closed();
  log("keyboard walk:", await text("#status"));
  log("focus stays on ring:", await ring.evaluate((n) => n === document.activeElement));
  await page.keyboard.press("Enter");
  log("enter restarts:", await text("#stepLine"));
  const corner = page.locator("#board .corner").first();
  await corner.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("corner by keys:", await corner.getAttribute("aria-label"), "|", await text("#status"),
    "| focus", await corner.evaluate((n) => n === document.activeElement));

  // Largest Rn and Rd on screen.
  for (const id of ["#rateN", "#rateD"]) {
    await page.fill(id, "1000");
    await page.press(id, "Enter");
  }
  await tap(420, 270);
  await closed();
  await page.locator("#board").scrollIntoViewIfNeeded();
  log("1000:1000:", await text("#status"));
  await page.locator("#resetBtn").scrollIntoViewIfNeeded();
  await shot("largest");
  await page.click("#math summary");
  await page.locator("#math").scrollIntoViewIfNeeded();
  await shot("math");
};
