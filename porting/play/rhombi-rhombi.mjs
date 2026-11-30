// Rhombi Rhombi: explore the illustration the way a player would.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs rhombi-rhombi
export default async ({ page, first, log, shot, idle, text }) => {
  const handles = () => page.locator('#board circle[role="button"]:visible');

  async function drag(index, dx, dy = 0) {
    const h = handles().nth(index);
    const box = await h.boundingBox();
    if (!box) throw new Error("handle " + index + " has no box");
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  }

  async function setRange(value) {
    await page.locator("#percentRange").evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  }

  log("opening:", await text("#status"));
  await shot("open");

  // Drag every base point that is on the board.
  const count = await handles().count();
  log("visible base points:", count);
  for (let i = 0; i < count; i++) {
    await drag(i, i % 2 === 0 ? 22 : -22);
    log("after drag " + (i + 1) + ":", (await text("#status")).slice(0, 110));
  }

  // Two keyboard moves; focus must survive the core redraw.
  const second = handles().nth(1);
  await second.focus();
  await page.evaluate(() => { window.__focusNode = document.activeElement; });
  await page.keyboard.press("ArrowRight");
  const afterFirst = await page.evaluate(() => document.activeElement === window.__focusNode);
  await page.keyboard.press("ArrowRight");
  const afterSecond = await page.evaluate(() => document.activeElement === window.__focusNode);
  log("keyboard focus kept:", afterFirst && afterSecond);
  if (!afterFirst || !afterSecond) throw new Error("focus lost after a keyboard move");

  // Sweep both options in both directions, including the largest setting.
  for (const n of ["10", "7", "3", "6"]) {
    await page.selectOption("#nSelect", n);
    log("points " + n + ":", (await text("#status")).slice(0, 100));
  }
  for (const pct of [105, 5, 50]) {
    await setRange(pct);
    log("size " + pct + ":", (await text("#status")).slice(0, 100));
  }
  await page.locator("#percentRange").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");

  // With the largest point count every handle exists: drag all ten of them.
  await page.selectOption("#nSelect", "10");
  const all = await handles().count();
  log("handles at ten points:", all);
  for (let i = 0; i < all; i++) {
    await drag(i, i % 2 === 0 ? 12 : -12);
  }
  // Largest picture with both overlays on, at a moment worth a screenshot.
  await setRange(105);
  await page.click("#statementCheck");
  await page.click("#hintCheck");
  await idle();
  await shot("max-options");
  log("with statement and hint:", (await text("#status")).slice(0, 130));

  // Sweep the checkboxes back and press the reset button the applet's spinner mimics.
  await page.click("#statementCheck");
  await page.click("#hintCheck");
  await page.click("#newBtn");
  await idle();
  log("after New ridge:", (await text("#status")).slice(0, 130));
  if (!(await page.locator("#status").getAttribute("class") || "").includes("done")) {
    throw new Error("the illustration was not marked explored");
  }
  await shot("explored");
  if (!first) return;
};
