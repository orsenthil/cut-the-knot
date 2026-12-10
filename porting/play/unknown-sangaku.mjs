// Unknown Sangaku: a picture, not a game. Drag a corner, then use the snap
// button, the fill option and the keyboard, and read the status line each time.
// Run with: export NODE_PATH=$(npm root -g); node porting/play.mjs unknown-sangaku
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handlePos = (i) => page.evaluate((idx) => {
    const h = document.querySelectorAll("#board .geom-handle")[idx];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);

  const drag = async (i, x, y) => {
    const from = await handlePos(i);
    const a = await client(from.x, from.y);
    const b = await client(x, y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 16 });
    await page.mouse.up();
    await idle();
  };

  await shot("start");
  log("start:", await text("#status"));

  // Drag the top left corner sideways to where b = 2(sqrt 2 - 1) a.
  const target = await page.evaluate(() => {
    const svg = document.getElementById("board");
    const h = svg.querySelectorAll(".geom-handle")[0];
    const x = Number(h.getAttribute("cx"));
    const y = Number(h.getAttribute("cy"));
    const vb = svg.viewBox.baseVal;
    const cx = vb.x + vb.width / 2;
    const cy = vb.y + vb.height / 2;
    const b = cy - y;
    return { x: cx - b / (2 * (Math.SQRT2 - 1)), y };
  });
  await drag(0, target.x, target.y);
  log("after the drag:", await text("#status"));
  await shot("dragged");

  // The snap button is the reliable way to the exact equal position.
  await page.click("#snapBtn");
  log("after Snap:", await text("#status"));
  log("the status is marked done:", await page.evaluate(
    () => document.getElementById("status").classList.contains("done")));
  await shot("equal");

  // Both ways of the fill option.
  await page.check("#fillChk");
  await shot("filled");
  await page.uncheck("#fillChk");
  log("fill off again:", !(await page.isChecked("#fillChk")));

  // A tall rectangle: the middle circle now touches the big arcs from outside.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await drag(1, ...await page.evaluate(() => {
    const svg = document.getElementById("board");
    const vb = svg.viewBox.baseVal;
    const cx = vb.x + vb.width / 2;
    const cy = vb.y + vb.height / 2;
    return [cx + 90, cy - 100];
  }));
  log("tall rectangle:", await text("#status"));
  await shot("tall");

  // The largest rectangle the board allows, at phone width.
  await drag(2, ...await page.evaluate(() => {
    const vb = document.getElementById("board").viewBox.baseVal;
    return [vb.x + vb.width - 30, vb.y + vb.height - 30];
  }));
  log("largest rectangle:", await text("#status"));
  await shot("largest");

  // Two keyboard-only moves, checking that focus stays on the handle.
  const before = await handlePos(0);
  await page.focus("#board .geom-handle");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const after = await handlePos(0);
  await idle();
  log("keyboard moved the corner:", before.x !== after.x || before.y !== after.y);
  log("focus stays on the corner:", await page.evaluate(
    () => !!document.activeElement && document.activeElement.classList.contains("geom-handle")));

  if (!first) return;
  await page.click("#resetBtn");
  log("reset before the dark run ends:", await text("#status"));
};
