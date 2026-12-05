// Square Tremas: the three examples, every option at its largest, the keyboard,
// every button. Run with: NODE_PATH=$(npm root -g) node porting/play.mjs sq-str-fsm
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");
  const status = async (what) => log(what + ":", await text("#status"));
  await status("start");
  await shot("start");

  await page.click('[data-preset="dragon"]');
  await status("square dragon");
  await shot("dragon");

  await page.click('[data-preset="carpet"]');
  await status("carpet");

  // Every option at its largest value.
  await page.selectOption("#split", "9");
  await page.selectOption("#length", "5");
  await page.selectOption("#steps", "12");
  await page.selectOption("#mode", "rich");
  await page.check("#colorful");
  await page.check("#longest");
  await status("all largest");
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("largest");
  await page.locator("#orders").scrollIntoViewIfNeeded();
  await shot("orders9");
  if (!first) return;

  await page.uncheck("#longest");
  await page.selectOption("#length", "1");
  await page.selectOption("#mode", "fill");
  await status("one digit, colourful fill");
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("colour");

  await page.selectOption("#steps", "0");
  await status("0 steps");
  await page.click("#more");
  await status("one more");
  await page.click("#fewer");
  await status("one fewer");
  await page.selectOption("#length", "5");
  await page.selectOption("#steps", "3");
  await status("steps below length");

  for (const m of ["3", "4", "5"]) {
    await page.selectOption("#split", m);
    await page.selectOption("#length", "2");
    await page.selectOption("#steps", "6");
    await status("split " + m);
    await page.locator("#places li:nth-child(2) .next").click();
    await page.locator("#places li:nth-child(2) .next").click();
    await page.locator("#places li:nth-child(2) .turn").first().click();
    log("place 1:", await text("#places li:nth-child(2) span"));
    await page.locator("#orders").scrollIntoViewIfNeeded();
    await shot("split" + m);
  }
  // The tool picture itself: a piece and an arrow.
  await page.locator("#tool .place").first().click({ position: { x: 8, y: 8 }, force: true });
  log("place 0 after tapping the picture:", await text("#places li:first-child span"));

  await page.locator("#digits button").first().click();
  await page.locator("#digits .digit").first().locator("button").last().click();
  await status("digit up and down");
  await page.locator("#digits .value").first().focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowDown");
  log("focus on digit:", await page.evaluate(() => document.activeElement.getAttribute("aria-label")));

  await page.click("#newBtn");
  await status("reset");
  await page.selectOption("#mode", "fill");
  await page.locator("#board .geom-handle").first().focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  log("focus:", await page.evaluate(() => document.activeElement.getAttribute("class")));
  await status("corner moved by keys");
  await page.locator("#board .frame").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("focus:", await page.evaluate(() => document.activeElement.getAttribute("class")));

  // Drag a corner with the mouse.
  await page.locator("#board").scrollIntoViewIfNeeded();
  const box = await page.locator("#board .geom-handle").nth(2).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x - 90, box.y + 70, { steps: 5 });
  await page.mouse.up();
  await status("corner dragged");
  await shot("dragged");
};
