// Circumcircle In Equal Segments: an illustration, not a game. Drag the
// corners and slide E, keep several circles, move E by keyboard, toggle the
// hint both ways, then reset. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs circumcircle-in-equal-segments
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

  // Keep several circles at once (the applet's #circles, here set large),
  // then drag corners A and C and slide E toward B.
  await page.fill("#circlesInput", "100");
  await page.keyboard.press("Tab");
  await idle();
  await drag(0, { x: 60, y: 205 });    // A
  await drag(2, { x: 330, y: 120 });   // C
  await drag(4, { x: 170, y: 215 });   // E slides along BC (F follows)

  // Keyboard alone: focus E and nudge it twice; focus stays on the handle.
  await page.locator("#board .geom-handle").nth(4).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await idle();
  const eAfterKeys = await handlePos(4);
  const focusName = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("after drags and keys:", await text("#status"));
  log("keyboard moved E to:", JSON.stringify(eAfterKeys), "| focus:", focusName);
  await shot("equal-fractions");

  if (!first) return; // the dark run only needs the screenshot above

  // The hint and the names toggle both ways.
  await page.click("#showHint");
  await idle();
  log("hint off:", await text("#status"));
  await page.click("#showHint");
  await page.click("#showNames");
  await page.click("#showNames");
  await idle();

  // Back to one circle, then a fresh diagram.
  await page.fill("#circlesInput", "1");
  await page.keyboard.press("Tab");
  await idle();
  await page.click("#resetBtn");
  await idle();
  log("after reset:", await text("#status"));
  await shot("reset");
};
