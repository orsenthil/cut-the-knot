// Two Equilateral Bumps: a drawing, not a game. Move B along AC with the
// keyboard and by dragging (to both ends), then switch every display
// option on and off.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-equilateral-bumps
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handlePos = () => page.evaluate(() => {
    const h = document.querySelector("#board .geom-handle");
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  });

  const dragB = async (to) => {
    const from = await handlePos();
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 14 });
    await page.mouse.up();
    await idle();
  };

  log("initial:", await text("#status"));

  // Two keyboard moves on B; focus must stay on the handle afterwards.
  await page.locator("#board .geom-handle").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowRight");
  log("after keyboard:", await text("#status"));
  log("focus after keyboard:", await page.evaluate(() => {
    const a = document.activeElement;
    return a && a.getAttribute("class") === "geom-handle"
      ? "still on B handle"
      : `on ${a && a.tagName} ${a && a.getAttribute("aria-label")}`;
  }));
  await shot("keyboard");

  // Drag B almost to A, then almost to C (the two ends of its travel).
  await dragB({ x: 92, y: 255 });
  log("B near A:", await text("#status"), "B at", JSON.stringify(await handlePos()));
  await shot("b-left");

  await dragB({ x: 338, y: 255 });
  log("B near C:", await text("#status"), "B at", JSON.stringify(await handlePos()));
  await shot("b-right");

  // Reset, then every option both ways: premises, hint 2 and hint 3 on;
  // names and hint 1 off and back on.
  await page.click("#resetBtn");
  await page.click("#premises");
  await page.click("#hint2");
  await page.click("#hint3");
  await page.click("#names"); // off
  await page.click("#names"); // on
  await page.click("#hint1"); // off
  await page.click("#hint1"); // on
  log("all hints on:", await text("#status"));
  await shot("hints");

  if (!first) return;

  // And back off again, ending with a plain diagram reset.
  await page.click("#premises");
  await page.click("#hint2");
  await page.click("#hint3");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"), "B at", JSON.stringify(await handlePos()));
  await shot("reset");
};
