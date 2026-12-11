// Fibonacci Dissection: carry the four pieces over (mouse, then arrow keys), then try the extreme sizes.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs fibonacci-dissection
export default async ({ page, first, log, shot, text }) => {
  await shot("start");

  // Where a board point is on the screen.
  const client = (p) => page.evaluate((q) => {
    const svg = document.getElementById("board");
    const r = new DOMPoint(q.x, q.y).matrixTransform(svg.getScreenCTM());
    return { x: r.x, y: r.y };
  }, p);
  // Drag piece `id` by its dot onto its goal.
  const carry = async (id) => {
    const { from, to } = await page.evaluate((i) => {
      const n = Number(document.getElementById("size").value);
      const p = FibonacciDissectionCore.pieces(n)[i];
      return { from: p.from, to: p.to };
    }, id);
    const a = await client(from), b = await client(to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up();
  };

  await carry(0);
  log("one in:", await text("#status"));
  await shot("one");
  for (const id of [1, 2, 3]) await carry(id);
  log("all in:", await text("#status"));
  await shot("done");

  await page.selectOption("#size", "2");
  for (const id of [0, 1, 2, 3]) await carry(id);
  log("N=2:", await text("#status"));
  await shot("n2");

  await page.selectOption("#size", "10");
  await shot("n10");
  for (const id of [0, 1, 2, 3]) await carry(id);
  log("N=10:", await text("#status"));
  await shot("n10done");
  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard only: walk the blue piece to its place, N = 5.
  await page.selectOption("#size", "5");
  const need = await page.evaluate(() => {
    const p = FibonacciDissectionCore.pieces(5)[2];
    return { x: Math.round((p.to.x - p.from.x) / 5), y: Math.round((p.to.y - p.from.y) / 5) };
  });
  await page.focus(".handle-blue");
  for (const [n, key] of [[Math.abs(need.x), need.x > 0 ? "ArrowRight" : "ArrowLeft"], [Math.abs(need.y), need.y > 0 ? "ArrowDown" : "ArrowUp"]]) {
    for (let i = 0; i < n; i++) await page.keyboard.press(key);
  }
  log("keyboard:", await text("#status"));
  log("focus kept:", await page.evaluate(() => document.activeElement.getAttribute("class")));
  await page.keyboard.press("Shift+ArrowLeft");
  log("keyboard out:", await text("#status"));

  // Drag the red triangle by its body, half way: it should be half turned.
  const mid = await page.evaluate(() => FibonacciDissectionCore.pieces(5)[0]);
  const a = await client({ x: mid.from.x + 30, y: mid.from.y - 8 });
  const b = await client({ x: (mid.from.x + mid.to.x) / 2 + 30, y: (mid.from.y + mid.to.y) / 2 - 8 });
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 6 });
  await page.mouse.up();
  await shot("half");
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
};
