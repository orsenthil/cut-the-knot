// Right Angle: walk, drag every handle, move by keyboard, sweep every option
// both ways, and finish on an explored illustration.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs right-angle
export default async ({ page, first, log, shot, text, idle }) => {
  const handle = (name) => page.locator(`#board circle.geom-handle[aria-label^="Point ${name}."]`);
  const statusClass = () => page.locator("#status").getAttribute("class");

  async function drag(name, dx, dy) {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error("no handle for " + name);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 6 });
    await page.mouse.up();
    const note = await text("#status");
    log(`dragged ${name}:`, note);
    if (!note.startsWith("Moved " + name + ";")) {
      throw new Error(`drag of ${name} actually moved something else: ${note}`);
    }
  }

  async function setAngle(value) {
    await page.locator("#angle").evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
    log(`angle ${value}:`, await text("#status"));
  }

  async function toggle(id) {
    await page.locator("#" + id).click();
    log(`${id} on:`, await text("#status"));
    await page.locator("#" + id).click();
    log(`${id} off:`, await text("#status"));
  }

  await idle();
  log("initial:", await text("#status"));
  await shot("start");

  await page.click("#oneBtn");
  await page.click("#oneBtn");
  log("after two single steps:", await text("#status"));
  await shot("steps");

  if (first) {
    // At the opening 60° the B handle sits just above the viewBox; 160° puts
    // all five dots inside the board so each pointer drag hits its own dot.
    // Scroll back to the top so the sticky header cannot cover the board.
    await page.evaluate(() => window.scrollTo(0, 0));
    await setAngle(160);
    for (const [name, dx, dy] of [
      ["O", 8, -6], ["A", -10, 8], ["B", 12, 10], ["C", -9, -9], ["D", 11, 7],
    ]) await drag(name, dx, dy);

    // Two keyboard moves; the arrow key handler must keep focus on the dot.
    for (const [name, key] of [["A", "ArrowRight"], ["C", "ArrowDown"]]) {
      await handle(name).focus();
      await page.keyboard.press(key);
      await page.keyboard.press(key);
      const focused = await page.evaluate(() =>
        document.activeElement && document.activeElement.getAttribute("aria-label"));
      log(`keyboard ${name} ${key}, focus kept:`, focused);
      if (!focused || !focused.startsWith(`Point ${name}.`)) {
        throw new Error(`focus left ${name} after arrow keys: ${focused}`);
      }
    }

    for (const id of ["foldsToggle", "phantomLinesToggle", "stepsToggle",
      "phantomStepsToggle", "distancesToggle", "phantomDistancesToggle"]) await toggle(id);

    await setAngle(0);
    await setAngle(189);
    await setAngle(45);
    await page.click("#threeBtn");
    log("three steps:", await text("#status"));
    await page.click("#tenBtn");
    log("ten steps:", await text("#status"));
    await page.click("#resetBtn");
    log("reset:", await text("#status"));
  }

  await setAngle(60);
  await page.click("#tenBtn");
  log("final:", await text("#status"), "status class:", await statusClass());
  if (!(await statusClass()).includes("done")) throw new Error("status is not marked done");
  await shot("explored");
};
