// Right Angle in an Equilateral Triangle II: a demo, so no win or loss. Drag P
// across its whole range, use both checkboxes both ways, the arrow keys and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs right-in-equilateral-2
export default async ({ page, first, log, shot, idle, text }) => {
  const status = () => text("#status");
  const cls = async () => (await page.getAttribute("#status", "class")) || "";
  const must = (ok, what) => { if (!ok) throw new Error(what); };
  const dragTo = async (x, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const svg = await page.locator("#board").boundingBox();
    const dot = await page.locator("#board .geom-handle").boundingBox();
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(svg.x + (x / 500) * svg.width, svg.y + (y / 450) * svg.height, { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await status());
  must((await status()).includes("30% of the way"), "wrong opening position");
  must(!(await cls()).includes("done"), "finished before anything happened");
  const size = await page.locator("#board .geom-handle").boundingBox();
  log("handle size:", Math.round(size.width), "px");
  must(size.width >= 32, "handle too small for a fingertip");
  await shot("opening");

  await page.locator("#hintCheck").check();
  log("hint:", await status());
  must((await status()).includes("CQN") && (await cls()).includes("done"), "hint not reported");
  await shot("hint");

  await dragTo(268, 400);
  log("dragged right:", await status());
  must((await status()).includes("of the way from B to A"), "drag not followed");
  await shot("hint-middle");
  await dragTo(900, 100);
  log("far right:", await status());
  must((await status()).includes("past A, by 64%"), "right limit wrong");
  await shot("past-a");
  await dragTo(-300, 100);
  log("far left:", await status());
  must((await status()).includes("past B, by 64%"), "left limit wrong");
  await shot("past-b");

  await page.click("#resetBtn");
  must((await status()).includes("30%") && !(await page.isChecked("#hintCheck")), "reset failed");
  await page.locator("#board .geom-handle").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  log("two keys:", await status());
  must((await status()).includes("26%"), "arrow keys did not move P");
  for (let i = 0; i < 13; i++) await page.keyboard.press("ArrowLeft");
  log("on B:", await status());
  must((await status()).includes("P is on B"), "keys did not reach B");
  await shot("on-b");
  for (let i = 0; i < 10; i++) await page.keyboard.press("Shift+ArrowRight");
  log("on A:", await status());
  must((await status()).includes("P is on A"), "keys did not reach A");
  must(await page.evaluate(() => document.activeElement.classList.contains("geom-handle")), "focus lost");
  await shot("on-a");

  await page.locator("#namesCheck").uncheck();
  must(!(await page.locator("#board .name").first().isVisible()), "names still shown");
  await page.locator("#namesCheck").check();
  must(await page.locator("#board .name").first().isVisible(), "names not restored");
  await page.locator("#hintCheck").check();
  await page.locator("#hintCheck").uncheck();
  await page.click("#resetBtn");
  log("end:", await status(), "|", await cls());
  must((await cls()).includes("done"), "reset lost the finished mark");
};
