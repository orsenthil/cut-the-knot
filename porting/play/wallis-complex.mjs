// Wallis' Complex Picture: a drawing, not a game. The start is the real case;
// shrink the circle to get the complex case, where B and B' leave the line and
// sit on the circle on diameter PC. Then reset, toggle both boxes both ways,
// and move a handle with the keyboard alone.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs wallis-complex
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handlePos = (i) => page.evaluate((idx) => {
    const h = document.querySelectorAll("#board .geom-handle")[idx];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);

  const dragHandle = async (i, to) => {
    const from = await handlePos(i);
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 16 });
    await page.mouse.up();
    await idle();
  };

  // Configuration 1: the applet's start, the real case (PB longer than PC).
  log("start:", await text("#status"));
  await shot("real-case");

  // Configuration 2: pull the unmarked radius point T in to P: the circle is
  // now too small to reach the line, so B and B' move onto the PC circle.
  await dragHandle(2, { x: 250, y: 84 });
  log("after shrinking the circle:", await text("#status"));
  await shot("complex-case");

  if (!first) return; // the dark run only needs the two screenshots

  // Configuration 3: the boundary, where the circle just touches the line and
  // B, B' and C merge into one point.
  await page.click("#resetBtn");
  await dragHandle(2, { x: 456, y: 72 });
  log("at the boundary:", await text("#status"));
  await shot("tangent");

  // Reset, then grow the circle again: back to the real case.
  await page.click("#resetBtn");
  await dragHandle(2, { x: 430, y: 200 });
  log("after growing it:", await text("#status"));

  // Both checkboxes, both ways, and the reset button.
  for (const box of ["#names", "#hint"]) {
    await page.click(box);
    await page.click(box);
  }
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));

  // Keyboard: move A with the arrow keys and check the handle keeps focus.
  const before = await handlePos(0);
  await page.focus("#board .geom-handle");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const after = await handlePos(0);
  await idle();
  log("keyboard moved A:", before.x !== after.x || before.y !== after.y);
  log("focus stays on A:", await page.evaluate(
    () => !!document.activeElement && document.activeElement.classList.contains("geom-handle")));
  await shot("keyboard");
};
