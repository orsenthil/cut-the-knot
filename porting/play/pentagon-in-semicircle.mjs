// Pentagon in a Semicircle: explore the angle, press every checkbox both
// ways, use the keyboard, break the premise, and start a fresh picture.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs pentagon-in-semicircle
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const box = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !box) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      box.x + ((target.x - 0) / 600) * box.width,
      box.y + ((target.y - 90) / 345) * box.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };
  const anglePair = (s) => {
    const m = /meet at ([\d.]+)°.*Angle XOZ is ([\d.]+)°/.exec(s);
    if (!m) throw new Error(`no angle pair in status: ${s}`);
    return [Number(m[1]), Number(m[2])];
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  const [a0, o0] = anglePair(opening);
  if (Math.abs(o0 - 2 * a0) > 0.02) throw new Error("the opening angles are not in the ratio 1:2");
  if (await page.locator("#status.done").count()) throw new Error("an untouched picture is already done");

  // Three drags along the arc: the two purple lines swing, the ratio stays.
  await drag("X", { x: 90, y: 240 });
  await drag("Y", { x: 160, y: 175 });
  await drag("Z", { x: 425, y: 158 });
  const explored = await text("#status");
  log("after three drags:", explored);
  const [a1, o1] = anglePair(explored);
  if (Math.abs(o1 - 2 * a1) > 0.02) throw new Error("a drag broke the half-angle claim");
  if (!(await page.locator("#status.done").count())) throw new Error("exploration did not mark the picture done");
  await shot("explored");
  if (!first) return; // the dark run has its screenshot

  // Press every option on, then off again, in the order a player would.
  await page.click("#namesChk");
  log("names on:", await text("#status"));
  if (!(await page.isChecked("#namesChk")) || !(await text("#status")).includes("Names shown"))
    throw new Error("the names checkbox did not take");
  await page.click("#premiseChk");
  log("right angles on:", await text("#status"));
  if (!(await page.isChecked("#premiseChk")) || !(await text("#status")).includes("Right-angle marks"))
    throw new Error("the right-angle checkbox did not take");
  await page.click("#hintChk");
  log("hint on:", await text("#status"));
  if (!(await page.isChecked("#hintChk")) || !(await text("#status")).includes("four circles"))
    throw new Error("the hint checkbox did not take");
  await shot("all-options");
  await page.click("#hintChk");
  await page.click("#premiseChk");
  await page.click("#namesChk");
  const flags = await Promise.all([
    page.isChecked("#namesChk"), page.isChecked("#premiseChk"), page.isChecked("#hintChk"),
  ]);
  log("all options off:", flags.join(","));
  if (flags.join(",") !== "false,false,false") throw new Error("the options did not clear");

  // Two keyboard-only moves, including a Shift step; focus must stay on Y.
  await handle("Y").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point Y.")) throw new Error("keyboard focus left the point");
  log("after keyboard moves:", await text("#status"));

  // The applet allows a point below the diameter; the page says when that
  // breaks the convex premise, then drag it back into a valid pentagon.
  await drag("Y", { x: 545, y: 420 });
  const invalid = await text("#status");
  log("premise broken:", invalid);
  if (!invalid.includes("no longer run in order")) throw new Error("no warning for a broken premise");
  await shot("invalid");
  await drag("Y", { x: 155, y: 165 });
  const repaired = await text("#status");
  log("premise repaired:", repaired);
  anglePair(repaired);

  await page.click("#newBtn");
  const fresh = await text("#status");
  log("after New picture:", fresh);
  anglePair(fresh);
  if (await page.locator("#status.done").count()) throw new Error("the reset picture is still marked done");
};
