// Two Circles In Square: a drawing, not a game. Drag E first inside the
// square with the marked angles at A, then below AB with the hint on, so the
// D' swap and the halving at B are both seen.
// Run with: NODE_PATH=/home/senthil/.local/share/mise/installs/node/26.13.0/lib/node_modules node porting/play.mjs two-circles-in-square
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handlePos = () => page.evaluate(() => {
    const h = document.querySelector("#board .geom-handle");
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  });

  const dragE = async (to) => {
    const from = await handlePos();
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 16 });
    await page.mouse.up();
    await idle();
  };

  // Configuration 1: E high on the right of the small circle, marked angles on.
  await dragE({ x: 160, y: 140 });
  log("configuration 1:", await text("#status"));
  await shot("marked-angles");

  // Configuration 2: reset, hint on, E below AB so D' and the B halving show.
  await page.click("#resetBtn");
  await page.check("#hintBox");
  await dragE({ x: 152, y: 222 });
  log("configuration 2:", await text("#status"));
  await shot("hint-below");

  // Every option both ways.
  await page.click("#namesBox");
  await page.click("#namesBox");
  await page.click("#statementBox");
  await page.click("#statementBox");
  await page.click("#hintBox");
  await page.click("#hintBox");
  await page.click("#resetBtn");
  log("after toggling every option and resetting:", await text("#status"));

  // Move E with the keyboard alone and confirm focus stays on the handle.
  const before = await handlePos();
  await page.focus("#board .geom-handle");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const after = await handlePos();
  await idle();
  log("keyboard moved E:", before.x !== after.x || before.y !== after.y);
  log("focus stays on E:", await page.evaluate(
    () => !!document.activeElement && document.activeElement.classList.contains("geom-handle")));
  log("after keyboard moves:", await text("#status"));

  if (!first) return;
  await page.click("#resetBtn");
  log("final status:", await text("#status"));
};
