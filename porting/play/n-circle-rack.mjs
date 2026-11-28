// NCircle Rack: an illustration, so there is no win or loss. Show the
// default rack with the statement lines, then use the largest options and
// drag a bottom bottle until the top row splits into three shelves.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs n-circle-rack
export default async ({ page, first, log, shot, idle, text }) => {
  const boardToClient = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handleAt = (i) => page.evaluate((n) => {
    const h = document.querySelectorAll("#board .geom-handle")[n];
    return h ? { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) } : null;
  }, i);

  const dragHandle = async (i, dx) => {
    const from = await handleAt(i);
    const a = await boardToClient(from.x, from.y);
    const b = await boardToClient(from.x + dx, from.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  // Configuration 1: the applet's opening rack, N = 4 and 50 percent.
  await page.check("#statementBox");
  log("configuration 1:", await text("#status"));
  await shot("default-rack");

  // Configuration 2: the largest options, with a tilted top row.
  await page.evaluate(() => {
    const n = document.getElementById("nInput");
    n.value = "10";
    n.dispatchEvent(new Event("change", { bubbles: true }));
    const p = document.getElementById("percentInput");
    p.value = "105";
    p.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await dragHandle(2, 13); // the fourth bottle from the left
  log("configuration 2:", await text("#status"));
  await shot("tilted-top");

  // Keyboard play: two arrow presses must move a bottom bottle and keep the
  // focus on it after the rack is recomputed.
  const before = await handleAt(2);
  await page.evaluate(() => document.querySelectorAll("#board .geom-handle")[2].focus());
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await idle();
  const after = await handleAt(2);
  log("keyboard moved a bottle:", Math.abs(after.x - before.x) > 0.5);
  log("focus kept on the board:", await page.evaluate(
    () => document.activeElement && document.activeElement.classList.contains("geom-handle")));

  // Every button and checkbox in both directions, as a player would.
  await page.uncheck("#statementBox");
  await page.check("#statementBox");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));

  if (!first) return;
  await shot("after-reset");
};
