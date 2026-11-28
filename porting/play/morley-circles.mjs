// Morley Circles: a drawing, not a game. Show two configurations — the
// equilateral one-third picture after dragging and keyboard moves, then a
// different fraction with circumcircles and other centre lines. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs morley-circles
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

  // Configuration 1: one third, two corners moved by mouse, one by keyboard.
  await drag(0, { x: 240, y: 60 });
  await drag(2, { x: 90, y: 190 });
  await page.locator("#board .geom-handle").nth(1).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  const focus = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("configuration 1:", await text("#status"));
  log("keyboard focus:", focus, "| corner B now at", JSON.stringify(await handlePos(1)));
  log("Morley edges:", await visible("#board .morley-edge"),
    "| centre dots:", await visible("#board .center-dot"));
  await shot("third");

  // Configuration 2: the same corners, circumcentres, fraction 2/3, circles
  // and outer-to-Morley lines. The two number inputs replace the applet's
  // clickable counters.
  await page.click("#circRadio");
  await page.fill("#denInput", "2"); // 2/3
  await page.click("#circlesChk");
  await page.click('input[name="lineMode"][value="3"]');
  await page.click("#extendChk");
  await idle();
  log("configuration 2:", await text("#status"));
  log("fraction:", await text("#fractionText"),
    "| visible circles:", await visible("#board .center-circle"),
    "| long guides:", await visible("#board .guide-far"));
  await shot("other-fraction");

  if (!first) return;

  // Every option in both directions, then both of the buttons a player has.
  await page.click('input[name="centreKind"][value="incenter"]');
  log("back to incenters | Napoleons enabled:",
    await page.evaluate(() => !document.getElementById("napChk").disabled));
  await page.click("#napChk");
  await page.click("#triChk");
  log("triangles + Napoleons:", await visible("#board .nap-base"),
    "base sides,", await visible("#board .nap-apex"), "apex sides");
  await page.click("#thirdBtn");
  log("after Set 1/3:", await text("#fractionText"));
  await page.click("#resetBtn");
  log("after Reset diagram:", JSON.stringify(await handlePos(0)),
    JSON.stringify(await handlePos(1)), JSON.stringify(await handlePos(2)));
};
