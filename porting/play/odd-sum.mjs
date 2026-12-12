// Odd Sum: the size slider at its largest, a press-and-drag to a corner, then
// the ring moved with the arrow keys; finally the smallest size and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs odd-sum
export default async ({ page, first, log, shot, idle, text }) => {
  const setSize = (n) => page.evaluate((value) => {
    const el = document.getElementById("nRange");
    el.value = String(value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, n);

  // Screen coordinates of two cells' dot centres, through the SVG transform.
  const cellPoints = (from, to) => page.evaluate(([a, b]) => {
    const n = Number(document.getElementById("nRange").value);
    const L = OddSumCore.layout({ n: n });
    const m = document.getElementById("board").getScreenCTM();
    const at = (c) => {
      const p = OddSumCore.centre(L, c[0], c[1]);
      return { x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f };
    };
    return { from: at(a), to: at(b) };
  }, [from, to]);

  await setSize(12);
  log("largest size:", await text("#status"));

  const pts = await cellPoints([11, 11], [7, 7]);
  await page.mouse.move(pts.from.x, pts.from.y);
  await page.mouse.down();
  await page.mouse.move(pts.to.x, pts.to.y, { steps: 12 });
  await idle();
  log("holding at cell 8,8:", await text("#status"));
  await shot("pressed-12");
  await page.mouse.up();
  log("after release:", await text("#status"));

  await page.focus("#board .cursor-handle");
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await idle();
  log("after the arrow keys:", await text("#status"));
  await shot("keyboard");

  if (!first) return; // the dark run only needs the screenshots above

  await setSize(1);
  log("smallest size:", await text("#status"));
  await shot("size-1");

  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
