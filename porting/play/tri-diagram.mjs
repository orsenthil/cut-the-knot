// Tri Diagram: build Euler's example by clicking squares, then drag a
// counter and place one from the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tri-diagram
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const svg = document.getElementById("board");
    const m = svg.getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  // Premise counters for Euler's example: grays, then reds.
  await page.click("#grayBtn");
  for (const cell of ["8", "0", "2", "14"]) await page.click(`[data-cell="${cell}"]`);
  await page.click("#redBtn");
  for (const cell of ["9", "10"]) await page.click(`[data-cell="${cell}"]`);
  await idle();
  log("after building the example:", await text("#status"));
  log("small diagram reads:", await text("#bilRead"));
  await shot("done");
  if (!first) return; // the dark run only needs the screenshot above

  // Reset, then drag the gray counter onto the top-left square.
  await page.click("#newBtn");
  const from = await client(214, 356);
  const to = await client(72, 72);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
  await idle();
  log("after dragging the gray counter:",
    await page.getAttribute('[data-cell="0"]', "aria-label"));

  // Move a counter with the keyboard alone and place it with Enter.
  await page.focus(".chip-gray");
  for (let i = 0; i < 14; i++) await page.keyboard.press("Shift+ArrowUp");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await idle();
  log("after keyboard placement:",
    await page.getAttribute('[data-cell="2"]', "aria-label"));
  log("focus is still on the board:",
    await page.evaluate(() => document.activeElement.getAttribute("data-label") ||
      document.activeElement.getAttribute("class")));

  // The example button rebuilds the whole argument at once.
  await page.click("#exampleBtn");
  await idle();
  log("after the example button:", await text("#status"));
  await shot("example");
};
