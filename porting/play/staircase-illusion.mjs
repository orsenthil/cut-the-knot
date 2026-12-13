// Staircase Illusion: the two shadings and every slider at both ends.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs staircase-illusion
export default async ({ page, first, log, shot, idle, text }) => {
  const set = async (id, value) => {
    await page.evaluate(({ id, value }) => {
      const el = document.getElementById(id);
      el.value = String(value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, { id, value });
  };
  const SLIDERS = ["a1Input", "b1Input", "a2Input", "b2Input", "cInput", "eInput"];

  await idle("#board polygon");
  log("start:", await text("#status"));
  await shot("start");

  await page.click("#shade1");
  log("shade #1:", await text("#status"));
  await shot("shade-1");
  await page.click("#shade2");
  log("shade #2:", await text("#status"));
  await shot("shade-2");

  for (const id of SLIDERS) await set(id, 200);
  await set("nInput", 10);
  log("every slider at its maximum, ten steps:", await text("#status"));
  await shot("all-max");

  for (const id of SLIDERS) await set(id, 0);
  await set("nInput", 1);
  log("every slider at its minimum, one step:", await text("#status"));
  await shot("all-min");

  for (const id of SLIDERS) await set(id, 100);
  await set("nInput", 5);
  log("everything back in the middle:", await text("#status"));

  if (!first) return; // the dark run only needs the screenshots

  // The keyboard alone: a slider, then the shading radio group.
  await page.focus("#a1Input");
  const before = await page.inputValue("#a1Input");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const after = await page.inputValue("#a1Input");
  log("keyboard on a slider: " + before + " -> " + after);
  log("focus after the arrow keys:", await page.evaluate(() => document.activeElement && document.activeElement.id));
  await page.focus("#shade0");
  await page.keyboard.press("ArrowRight");
  log("shading after one arrow key:", await page.evaluate(() => {
    const checked = document.querySelector('input[name="shade"]:checked');
    return checked && checked.id;
  }));

  // A typed step count outside 1..10 is clamped by the page.
  await set("nInput", 99);
  log("N after typing 99:", await page.inputValue("#nInput"));
  await set("nInput", -3);
  log("N after typing -3:", await page.inputValue("#nInput"));

  // At phone width nothing in the controls may overlap.
  const overlaps = await page.evaluate(() => {
    const els = [...document.querySelectorAll(".controls input, .controls button, .controls output")];
    const rects = els.map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
    let n = 0;
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i], b = rects[j];
        if (a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5) n++;
      }
    }
    return n;
  });
  log("overlapping controls at 375px:", overlaps);

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
