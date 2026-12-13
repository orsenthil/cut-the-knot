// Spline Test: drag a point both ways, move one with the keyboard, tick every
// box on and off, show the tangent on both graphs, and add a point by pressing
// on the curve.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs spline-test
export default async ({ page, first, log, shot, idle, text }) => {
  const client = (x, y) => page.evaluate(([px, py]) => {
    const svg = document.getElementById("board");
    const m = svg.getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);

  const handleAt = (i) => page.evaluate((k) => {
    const h = [...document.querySelectorAll("#board .geom-handle")][k];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);

  const handleCount = () => page.evaluate(() => document.querySelectorAll("#board .geom-handle").length);

  const drag = async (from, to) => {
    const a = await client(from.x, from.y);
    const b = await client(to.x, to.y);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
  };

  // 1. Drag the middle point down, then up, and see the curve follow.
  const before = await handleAt(5);
  await drag(before, { x: before.x, y: before.y + 60 });
  const down = await handleAt(5);
  log("dragged down:", before.y, "->", down.y, "|", await text("#status"));
  await drag(down, { x: down.x, y: down.y - 90 });
  const up = await handleAt(5);
  log("dragged up:", down.y, "->", up.y);
  await idle();

  // 2. The keyboard moves a focused point both ways.
  const keyBefore = await handleAt(3);
  await page.evaluate(() => [...document.querySelectorAll("#board .geom-handle")][3].focus());
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowDown");
  const keyAfter = await handleAt(3);
  log("keyboard:", keyBefore.y, "->", keyAfter.y, "(two up, one down)");

  // 3. Every box on.
  for (const id of ["#derivativeBox", "#integralBox", "#tangentBox", "#shadeBox"]) await page.click(id);
  const middle = await client(320, 200);
  await page.mouse.move(middle.x, middle.y);
  log("everything on:", await text("#status"));
  await shot("everything-on");

  if (!first) return; // the dark run only needs the screenshot above

  // 4. Every box off again, then the integral's tangent alone.
  for (const id of ["#derivativeBox", "#integralBox", "#tangentBox", "#shadeBox"]) await page.click(id);
  log("everything off:", await text("#status"));
  await page.click("#integralBox");
  await page.click("#tangentBox");
  await page.mouse.move(middle.x, middle.y);
  log("integral tangent:", await text("#status"));
  await shot("integral-tangent");
  await page.click("#integralBox");
  await page.click("#tangentBox");

  // 5. Press on the curve midway between two points: a point is added there.
  const beforeCount = await handleCount();
  const target = await page.evaluate(() => {
    const hs = [...document.querySelectorAll("#board .geom-handle")];
    const midX = (Number(hs[2].getAttribute("cx")) + Number(hs[3].getAttribute("cx"))) / 2;
    const d = document.querySelector("#board .spline").getAttribute("d");
    const nums = d.match(/-?\d+(\.\d+)?/g).map(Number);
    let best = null;
    for (let i = 0; i + 1 < nums.length; i += 2) {
      const p = { x: nums[i], y: nums[i + 1] };
      if (!best || Math.abs(p.x - midX) < Math.abs(best.x - midX)) best = p;
    }
    return best;
  });
  const at = await client(target.x, target.y);
  await page.mouse.click(at.x, at.y);
  const afterCount = await handleCount();
  log("points before/after the press:", beforeCount, afterCount);
  log("status after adding:", await text("#status"));
  await shot("after-adding-a-point");
};
