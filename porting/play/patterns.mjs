// Dot Patterns: click, undo, keyboard, and every option both ways.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs patterns
const expect = (what, ok) => { if (!ok) throw new Error(what); };

export default async ({ page, log, shot, text }) => {
  log("opens:", await text("#status"));

  const mid = await page.evaluate(() => {
    const dots = [...document.querySelectorAll("#board [data-top]")];
    const dot = dots[Math.floor(dots.length / 2)];
    return { col: dot.getAttribute("data-top"), value: dot.getAttribute("aria-label") };
  });
  log(`middle top dot ${mid.col}:`, mid.value);

  // Two clicks: the modulo is 2, so the value is back where it started.
  for (let i = 0; i < 2; i++) await page.click(`#board [data-top="${mid.col}"]`);
  expect("the middle dot did not cycle", (await page.getAttribute(`#board [data-top="${mid.col}"]`, "aria-label")) === mid.value);
  expect("Undo is not enabled after a click", !(await page.isDisabled("#undoBtn")));
  await page.click("#undoBtn");
  log("after one undo:", await text("#status"));
  expect("Undo is not enabled with one click left", !(await page.isDisabled("#undoBtn")));
  await page.click("#undoBtn");
  expect("Undo is enabled with nothing left", await page.isDisabled("#undoBtn"));
  log("after the last undo:", await text("#status"));

  // Keyboard: arrow to the next dot, then Enter changes it.
  await page.focus(`#board [data-top="${mid.col}"]`);
  await page.keyboard.press("ArrowRight");
  const moved = await page.evaluate(() => document.activeElement.getAttribute("data-top"));
  expect("ArrowRight did not move the focus", moved !== mid.col);
  await page.keyboard.press("Enter");
  log("after ArrowRight + Enter:", await text("#status"));
  expect("focus left the board", (await page.evaluate(() => document.activeElement.getAttribute("data-top"))) === moved);
  await shot("keyboard");

  // Modulo both ways, then back.
  for (const v of ["10", "2"]) {
    await page.fill("#modulo", v);
    await page.dispatchEvent("#modulo", "input");
    log(`modulo ${v}:`, await text("#status"));
  }
  // Rows both ways.
  for (const v of ["50", "5", "11"]) {
    await page.fill("#rows", v);
    await page.dispatchEvent("#rows", "input");
    log(`rows ${v}:`, await page.textContent("#rowsOut"));
  }
  // Shape both ways; the first row is only offered in the rectangle.
  await page.check('input[name="shape"][value="triangle"]');
  expect("First row is still enabled in the triangle", await page.isDisabled('input[name="first"][value="single"]'));
  log("triangle:", await text("#status"));
  await shot("triangle");
  await page.check('input[name="shape"][value="rectangle"]');
  expect("First row did not come back", !(await page.isDisabled('input[name="first"][value="single"]')));

  // First row: all three, then back to single.
  for (const v of ["random", "all", "single"]) {
    await page.check(`input[name="first"][value="${v}"]`);
    log(`first ${v}:`, await text("#status"));
  }
  // Appearance: each on, then off.
  await page.check("#digits");
  expect("digits did not appear", (await page.locator("#board .digit").count()) > 0);
  await page.check("#multiples");
  await page.check("#skipZeros");
  await shot("digits");
  await page.uncheck("#digits");
  await page.uncheck("#multiples");
  await page.uncheck("#skipZeros");
  log("all appearance boxes off again:", await text("#status"));

  // The biggest picture the page allows, for the phone-width check.
  await page.fill("#modulo", "10");
  await page.dispatchEvent("#modulo", "input");
  await page.fill("#rows", "50");
  await page.dispatchEvent("#rows", "input");
  await shot("big");
  log("big:", await text("#status"));
};
