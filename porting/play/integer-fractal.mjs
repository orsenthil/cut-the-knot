// Integer Fractal is a demo with nothing to win or lose, so the two runs
// explore it instead. The light run drives every control to both ends of its
// range (the biggest and smallest pictures, the first and last operation,
// both shapes, both colour modes, reversed and not), checks that the status
// line reports a change as done, and does a stretch from the keyboard alone
// (the focus must not move); the dark run only needs the screenshots.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs integer-fractal
export default async ({ page, first, log, shot, text }) => {
  const setRange = async (selector, value) => {
    await page.locator(selector).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };
  const value = (selector) => page.locator(selector).inputValue();
  const isDone = () => page.evaluate(() => document.getElementById("status").classList.contains("done"));
  const focusId = () => page.evaluate(() => document.activeElement && (document.activeElement.id || document.activeElement.name || document.activeElement.value));
  const opLabel = () => page.locator("#op").evaluate((el) => el.options[el.selectedIndex].textContent);
  const dots = () => page.locator("#board circle").count();

  log("initial:", await text("#status"), "| dots =", await dots(), "| done =", await isDone());
  await shot("initial");

  // The picture the page calls a koala: 64 rows, 64 colours, x*y AND x+y,
  // colours reversed, the square. That is also the largest row and colour
  // count the applet's spins allow (colours go on to 256 next).
  await page.selectOption("#op", "5");
  await setRange("#rows", 64);
  await setRange("#colors", 64);
  await page.check("#reverse");
  log("koala options:", await text("#status"),
    "| rows, colours =", await value("#rows"), await value("#colors"),
    "| op =", await opLabel(), "| dots =", await dots(), "| done =", await isDone());
  await shot("koala");

  // Every option at its largest: 64 rows, 256 colours, the last operation,
  // the triangle, in Binary mode.
  await page.check('input[name="shape"][value="triangle"]');
  await page.check('input[name="mode"][value="binary"]');
  await page.selectOption("#op", "9");
  await setRange("#colors", 256);
  log("all options at maximum:", await text("#status"),
    "| rows, colours =", await value("#rows"), await value("#colors"),
    "| op =", await opLabel(), "| dots =", await dots());
  await shot("max-options");

  // Every option at its smallest: 2 rows, 2 colours, the first operation.
  await page.selectOption("#op", "0");
  await setRange("#rows", 2);
  await setRange("#colors", 2);
  log("all options at minimum:", await text("#status"),
    "| rows, colours =", await value("#rows"), await value("#colors"), "| dots =", await dots());
  await shot("min-options");

  // The gasket: AND in Binary mode, back in the square.
  await page.check('input[name="shape"][value="square"]');
  await page.uncheck("#reverse");
  await page.selectOption("#op", "1");
  await setRange("#rows", 64);
  log("AND in binary mode:", await text("#status"), "| done =", await isDone());
  await shot("gasket");

  // Both ways of every two-state option.
  await page.check('input[name="shape"][value="triangle"]');
  log("triangle:", await text("#status"));
  await page.check('input[name="shape"][value="square"]');
  await page.check('input[name="mode"][value="mod"]');
  log("modulus:", await text("#status"));
  await page.check('input[name="mode"][value="binary"]');
  await page.check("#reverse");
  log("reversed:", await text("#status"));
  await page.uncheck("#reverse");
  await page.selectOption("#op", "9");
  log("last operation:", await text("#status"), "| op =", await opLabel());
  await shot("last-operation");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard alone: the sliders step, the checkbox toggles and the select
  // moves, and the focus stays where it was put.
  await page.focus("#rows");
  const rowsBefore = Number(await value("#rows"));
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  log("two arrow presses on the rows slider:", rowsBefore, "->", await value("#rows"), "| focus =", await focusId());
  await page.focus("#reverse");
  await page.keyboard.press("Space");
  log("space on the reverse box: checked =", await page.locator("#reverse").isChecked(), "| focus =", await focusId());
  await page.focus("#op");
  await page.keyboard.press("Home");
  log("Home in the operation list: op =", await opLabel(), "| focus =", await focusId());
  await shot("keyboard");

  // Reset puts the opening picture back.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"),
    "| rows, colours =", await value("#rows"), await value("#colors"),
    "| op =", await opLabel(), "| done =", await isDone());
  await shot("reset");
};
