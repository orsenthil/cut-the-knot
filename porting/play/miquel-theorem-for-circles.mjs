// Miquel Theorem For Circles: a drawing, not a game. Show two configurations —
// six freely dragged points with no common dots, then a configuration where
// both triples of circles meet. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs miquel-theorem-for-circles
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handlePos = (i) => page.evaluate((idx) => {
    const h = [...document.querySelectorAll("#board .geom-handle")][idx];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);

  const drag = async (i, to) => {
    const from = await handlePos(i);
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  const dots = () => page.evaluate(() =>
    [...document.querySelectorAll("#board .meet-dot")]
      .filter((d) => d.style.display !== "none").length);

  // Configuration 1: move two points by mouse and one by keyboard alone.
  await drag(0, { x: 420, y: 110 });
  await drag(4, { x: 150, y: 330 });
  await page.locator("#board .geom-handle").nth(2).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focusName = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("configuration 1:", await text("#status"));
  log("keyboard focus:", focusName, "| A2 now at", JSON.stringify(await handlePos(2)));
  log("yellow dots:", await dots());
  await shot("general");

  // Configuration 2: the demo button constructs a genuine concurrency.
  await page.click("#meetBtn");
  await idle();
  log("configuration 2:", await text("#status"));
  log("yellow dots:", await dots());
  await shot("concurrent");

  if (!first) return;

  // The names checkbox and the reset button stay usable in both directions.
  await page.click("#namesBtn");
  log("after Hide names:", await page.getAttribute("#namesBtn", "aria-pressed"),
    "| visible labels:", await page.evaluate(() =>
      [...document.querySelectorAll("#board .point-label")]
        .filter((l) => l.style.display !== "none").length));
  await page.click("#namesBtn");
  log("after Show names:", await page.getAttribute("#namesBtn", "aria-pressed"));
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
};
