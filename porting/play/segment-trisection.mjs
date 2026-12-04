// Segment Trisection: a picture with nothing to win. Both boxes, T dragged to
// the middle and to both ends, corners dragged (one into line with the others),
// the keyboard, and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs segment-trisection
export default async ({ page, first, log, shot, idle, text }) => {
  const expect = async (label, part) => {
    const s = await text("#status");
    log(`${label}: ${s}`);
    if (!s.includes(part)) throw new Error(`${label}: expected "${part}"`);
  };
  const handle = (name) => page.locator(`#board [aria-label^="${name}."]`);
  const T = "Point T on side AB";
  // From board coordinates (viewBox -20 -20 440 290) to the screen.
  const drag = async (label, x, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const board = await page.locator("#board").boundingBox();
    const from = await handle(label).boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(board.x + ((x + 20) / 440) * board.width,
      board.y + ((y + 20) / 290) * board.height, { steps: 20 });
    await page.mouse.up();
  };
  const shoot = async (name) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    await shot(name);
  };

  await idle("#board .geom-handle");
  await expect("opening", "T is 30% of the way from A to B");
  await shoot("opening");

  await page.check("#namesCheck");
  await page.check("#hintCheck");
  await shoot("names-and-hint");

  await drag(T, 206, 220);
  await expect("middle", "T is 50% of the way");
  await shoot("middle");

  await drag(T, -15, 260);
  await expect("T at A", "T is at A.");
  await shoot("at-A");
  await drag(T, 410, 200);
  await expect("T at B", "T is at B.");
  await shoot("at-B");

  await page.click("#resetBtn");
  await expect("reset", "T is 30%");
  if (!(await page.isChecked("#namesCheck"))) throw new Error("Reset cleared a box");
  await drag("Corner C", 390, 10);
  await expect("slanted", "DH is");
  await shoot("slanted");

  const size = await handle(T).boundingBox();
  log("touch target px:", size.width.toFixed(1));
  if (size.width < 30) throw new Error("touch target too small");

  await page.uncheck("#namesCheck");
  await page.uncheck("#hintCheck");
  if (await page.locator("#board text").count()) throw new Error("names still shown");

  if (!first) return;

  // A corner dragged far outside is held in the picture; then into line.
  await drag("Corner C", 600, -200);
  const c = await handle("Corner C").getAttribute("cx");
  if (Number(c) !== 394) throw new Error(`C not held inside: ${c}`);
  await drag("Corner A", 100, 200);
  await drag("Corner B", 300, 200);
  await page.evaluate(() => scrollTo(0, 0));
  await handle("Corner C").focus();
  await drag("Corner C", 200, 200);
  // Walk C onto the line with the arrow keys, whatever pixel the drag gave.
  for (const name of ["Corner A", "Corner B", "Corner C"]) {
    log(name, await handle(name).getAttribute("cx"), await handle(name).getAttribute("cy"));
  }
  // Exactly in line: two corners on one spot.
  const at = async (name) => [Number(await handle(name).getAttribute("cx")), Number(await handle(name).getAttribute("cy"))];
  await drag("Corner C", 394, 244);
  await drag("Corner A", 600, 600);
  log("A and C:", String(await at("Corner A")), String(await at("Corner C")));
  await expect("flat", "in one line");
  await shoot("flat");

  // Keyboard alone.
  await page.click("#resetBtn");
  await handle(T).focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await expect("keys on T", "T is 39%");
  let focused = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
  if (!focused.startsWith(T)) throw new Error("focus left T");
  for (let i = 0; i < 20; i++) await page.keyboard.press("Shift+ArrowLeft");
  await expect("keys to A", "T is at A.");
  await handle("Corner C").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  focused = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
  if (!focused.startsWith("Corner C.")) throw new Error("focus left C");
  const moved = await at("Corner C");
  if (moved[0] !== 162 || moved[1] !== 43) throw new Error(`keys moved C to ${moved}`);
};
