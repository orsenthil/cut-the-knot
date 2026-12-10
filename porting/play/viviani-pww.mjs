// Viviani PWW: a drawing, not a game. Drag P inside, outside, and to the
// centre, toggle names/hint/statement both ways, then move P with the
// keyboard alone.
// Run with: export NODE_PATH=$(npm root -g); node porting/play.mjs viviani-pww
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handlePos = () => page.evaluate(() => {
    const h = document.querySelector("#board .geom-handle");
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  });

  const dragP = async (toX, toY) => {
    const from = await handlePos();
    const a = await client(from.x, from.y);
    const b = await client(toX, toY);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 16 });
    await page.mouse.up();
    await idle();
  };

  await shot("start");

  // Inside, near the right side: the three distances still add to 195.0.
  await dragP(230, 95);
  log("inside near CA:", await text("#status"));
  await shot("inside");

  // Outside the triangle: plain distances overshoot, signed ones do not.
  await dragP(50, 50);
  log("outside:", await text("#status"));
  await shot("outside");

  // Statement on: the equal-length pairs are coloured.
  await page.click("#statementChk");
  log("statement on:", await text("#status"));
  await shot("statement");

  // Statement off, then hint off (which disables the statement box).
  await page.click("#statementChk");
  await page.click("#hintChk");
  log("hint off, statement disabled:", await page.evaluate(() => {
    const s = document.querySelector("#statementChk");
    return s.disabled && !s.checked;
  }));
  await shot("no-hint");

  // Hint back on, names off and on again.
  await page.click("#hintChk");
  await page.click("#namesChk");
  log("names off:", await page.evaluate(() =>
    getComputedStyle(document.querySelector("#board .point-label")).display));
  await page.click("#namesChk");

  // Reset puts P back at its starting place.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));

  // Keyboard alone: two arrow moves, and focus stays on the handle.
  const before = await handlePos();
  await page.focus("#board .geom-handle");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const after = await handlePos();
  await idle();
  log("keyboard moved P:", before.x !== after.x || before.y !== after.y);
  log("focus stays on P:", await page.evaluate(
    () => !!document.activeElement && document.activeElement.classList.contains("geom-handle")));

  if (!first) return;
  await dragP(200, 150);
  log("at the centre:", await text("#status"));
  await shot("centre");
};
