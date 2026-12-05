// Sine Illusion: a picture, not a game. Take every slider to its largest value,
// flatten the wave, turn it upside down, then use Reset and the keyboard.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs sine-illusion
export default async ({ page, first, log, shot, idle, text }) => {
  const set = async (values) => {
    for (const [name, v] of Object.entries(values)) await page.fill(`#${name}Input`, String(v));
    await idle();
  };
  await shot("start");
  await set({ length: 100, margin: 100, spacing: 38 });
  log("every slider at its largest:", await text("#status"));
  await shot("largest");
  if (!first) {
    await set({ length: 20, margin: 20, spacing: 5 });
    await shot("wave");
    return;
  }
  await set({ spacing: 1 });
  log("solid band, running off:", await text("#status"));
  await shot("solid");
  await set({ length: 20, margin: 80, spacing: 5 });
  log("flat:", await text("#status"));
  await shot("flat");
  await set({ length: 50, margin: 90 });
  log("upside down:", await text("#status"));
  await shot("upside-down");
  await set({ length: 0, margin: 0, spacing: 1 });
  log("every slider at its smallest:", await text("#status"));
  await shot("dots");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));

  // Keyboard alone: focus must stay on the slider.
  await page.focus("#lengthInput");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  log("length after two arrow keys:", await text("#lengthOut"),
    "focus on", await page.evaluate(() => document.activeElement.id));
  await page.keyboard.press("Tab");
  await page.keyboard.press("End");
  log("margin after Tab, End:", await text("#marginOut"), "|", await text("#status"));
  await page.keyboard.press("Home");
  log("margin after Home:", await text("#marginOut"));
};
