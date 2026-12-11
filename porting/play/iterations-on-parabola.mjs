// Iterations On Parabola: start far outside the interval (the numbers run away),
// then inside it (they settle into the 2-cycle), moving the starting dot with
// the keyboard and pressing every button in both directions.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs iterations-on-parabola
export default async ({ page, log, shot, idle, text }) => {
  const focusIsHandle = () =>
    page.evaluate(() => document.activeElement?.classList?.contains("geom-handle"));
  const press = async (key, times = 1) => {
    for (let i = 0; i < times; i++) await page.keyboard.press(key);
  };

  // The applet starts its thread at once, so the port starts playing: pause it.
  if ((await text("#playBtn")) === "Pause") await page.click("#playBtn");

  // Keyboard: the dot on the bottom line takes the arrow keys, Shift for a
  // whole unit of x. Two Shift+Right from 0.5 land outside the interval.
  await page.focus("#board .geom-handle");
  const before = await text("#readout");
  await press("Shift+ArrowRight", 2);
  log("after two Shift+ArrowRight:", await text("#readout"), "| focus on the dot:", await focusIsHandle());
  if ((await text("#readout")) === before) log("WARNING: the readout did not change");

  await page.click("#playBtn");
  await idle(() => document.querySelector("#status").classList.contains("done"));
  log("outside the interval:", await text("#status"));
  await shot("escapes");

  // Back inside: Reset keeps x0, four Shift+Left go from the right edge to
  // about -1.5, and the orbit settles into the 2-cycle.
  await page.click("#resetBtn");
  await page.focus("#board .geom-handle");
  await press("Shift+ArrowLeft", 4);
  log("inside again:", await text("#readout"));
  await page.click("#playBtn");
  await idle(() => document.querySelector("#status").classList.contains("done"));
  log("inside the interval:", await text("#status"));
  await shot("two-cycle");

  // Every button both ways.
  await page.click("#playBtn"); // pause
  await page.click("#playBtn"); // play
  await page.click("#playBtn"); // pause
  await page.click("#resetBtn");
  await page.click("#stepBtn");
  log("after one Step:", await text("#readout"));

  // A click in the picture restarts from that x, as the applet's page says.
  await page.click("#board", { position: { x: 20, y: 20 } });
  log("after clicking near the left edge:", await text("#readout"));
  await page.click("#playBtn");
  await idle(() => document.querySelector("#status").classList.contains("done"));
  log("from the click:", await text("#status"));
  await page.click("#playBtn"); // pause

  // Keyboard still reaches the dot after all that.
  await page.focus("#board .geom-handle");
  await press("ArrowLeft", 3);
  log("final:", await text("#readout"), "| focus on the dot:", await focusIsHandle());
};
