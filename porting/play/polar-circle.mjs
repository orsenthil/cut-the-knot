// Polar Circle: explore an acute and an obtuse triangle, sweep the radius
// scrollbar and the name checkbox both ways, and match the two circle pairs.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs polar-circle
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}."]`);
  const boardPoint = async (p) => {
    const svg = await page.locator("#board").boundingBox();
    return {
      x: svg.x + (p.x / 400) * svg.width,
      y: svg.y + (p.y / 300) * svg.height,
    };
  };
  const dragTo = async (name, target) => {
    const box = await corner(name).boundingBox();
    if (!box) throw new Error(`no handle for corner ${name}`);
    const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const to = await boardPoint(target);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
  };
  const setRadius = async (value) => {
    await page.locator("#radius").evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  await shot("opening");
  if (!opening.includes("Obtuse triangle:")) throw new Error("the opening triangle is not obtuse");

  // A steep, acute triangle: H moves inside, so there is no real polar circle.
  await dragTo("C", { x: 190, y: 35 });
  const acute = await text("#status");
  log("after dragging C up (acute):", acute);
  if (!acute.includes("inside this triangle")) throw new Error("the acute case was not reported");
  await shot("acute");
  if (!first) return; // the dark run only needs the matching screenshot below

  // Drag C back down the other way: obtuse again, with a new suggested radius.
  await dragTo("C", { x: 180, y: 260 });
  const obtuse = await text("#status");
  log("after dragging C down (obtuse):", obtuse);
  if (!obtuse.includes("towards")) throw new Error("the obtuse case gave no radius hint");
  await shot("obtuse");

  // Keyboard-only movement, including Shift, keeps focus on the same handle.
  await corner("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Corner A.")) throw new Error("keyboard focus left corner A");
  log("after keyboard moves:", await text("#status"));

  // Sweep the radius slider to both ends of the applet's 20..200 range.
  await setRadius(20);
  log("radius at the minimum:", await text("#status"), "| output", await text("#radiusOut"));
  if ((await text("#radiusOut")) !== "20") throw new Error("slider did not reach 20");
  await shot("radius-min");
  await setRadius(200);
  log("radius at the maximum:", await text("#status"), "| output", await text("#radiusOut"));
  if ((await text("#radiusOut")) !== "200") throw new Error("slider did not reach 200");
  await shot("radius-max");

  // Reset restores the opening triangle and radius; then find the polar
  // radius from the status hint and let the two pairs swap places.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if ((await text("#radiusOut")) !== "100") throw new Error("Reset did not restore the radius");
  const hint = /towards (\d+)/.exec(reset);
  if (!hint) throw new Error("Reset gave no polar-radius hint");
  await setRadius(Number(hint[1]));
  const matched = await text("#status");
  log("at the suggested radius:", matched);
  if (!matched.includes("Matched:")) throw new Error("the eye markers did not light");
  await shot("matched");

  // Show names on, then off again; both states must still speak in words.
  await page.click("#names");
  log("names on:", await text("#status"));
  const shown = await page.locator("#board .point-label:visible").count();
  if (shown < 7) throw new Error(`only ${shown} point labels appeared`);
  await page.click("#names");
  log("names off:", await text("#status"));
  const hidden = await page.locator("#board .point-label:visible").count();
  if (hidden !== 0) throw new Error(`${hidden} point labels stayed visible`);
  const done = await page.locator("#status.done").count();
  if (!done) throw new Error("the illustration was not recorded as explored");
  log("status class done:", done);
};
