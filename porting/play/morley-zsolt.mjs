// Morley Zsolt: an illustration with two proof pictures, not a game to win.
// Configuration 1 shows the equal chords after two mouse drags and one
// keyboard move; configuration 2 shows the three circles and outer lines.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs morley-zsolt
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

  const visible = (sel) => page.evaluate((s) =>
    [...document.querySelectorAll(s)].filter((n) => n.style.display !== "none").length, sel);

  // Configuration 1: a scalene triangle, the equal chords of step 2.
  await drag(0, { x: 285, y: 55 });
  await drag(1, { x: 330, y: 205 });
  await page.locator("#board .geom-handle").nth(2).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowRight");
  const focus = await page.evaluate(() =>
    document.activeElement?.getAttribute("aria-label") || "");
  await page.click(".step-btn:nth-child(2)");
  await idle();
  log("configuration 1:", await text("#status"));
  log("keyboard focus after three moves:", focus, "| corner C:", JSON.stringify(await handlePos(2)));
  log("chords:", await visible("#board .chord"), "| inner edges:", await visible("#board .morley-edge"));
  await shot("equal-chords");

  // Configuration 2: the three circles, cut points and long outer lines.
  await page.click(".step-btn:nth-child(5)");
  await drag(1, { x: 210, y: 40 });
  await idle();
  log("configuration 2:", await text("#status"));
  log("circles:", await visible("#board .proof-circle"),
    "| cut points:", await visible("#board .cross-dot"),
    "| outer lines:", await visible("#board .outer-line"));
  await shot("three-circles");

  if (!first) return;

  // Press every step in order, then backwards, then Reset.
  for (let i = 0; i < 6; i++) {
    await page.click(`.step-btn:nth-child(${i + 1})`);
    log(`step ${i + 1}:`, (await text("#status")).split(".")[0]);
  }
  for (let i = 4; i >= 0; i--) await page.click(`.step-btn:nth-child(${i + 1})`);
  const pressed = await page.evaluate(() =>
    [...document.querySelectorAll(".step-btn")].map((b) => b.getAttribute("aria-pressed")).join(","));
  log("after stepping back, aria-pressed:", pressed);
  await page.click("#resetBtn");
  log("after Reset:", (await text("#status")).split(".")[0],
    "| corners:", JSON.stringify(await handlePos(0)), JSON.stringify(await handlePos(1)),
    JSON.stringify(await handlePos(2)));
};
