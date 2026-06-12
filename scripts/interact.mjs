// Dev helper: exercises hover tooltip, click side panel, and the time scrubber.
import puppeteer from "puppeteer-core";

const slug = process.argv[2] ?? "sindresorhus/p-limit";

const browser = await puppeteer.launch({
  executablePath:
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: "new",
  args: ["--window-size=1440,900", "--hide-scrollbars"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
page.on("pageerror", (err) => console.log("[pageerror]", err.message));

await page.goto(`http://localhost:3000/${slug}`, {
  waitUntil: "networkidle2",
  timeout: 120_000,
});
await new Promise((r) => setTimeout(r, 14000)); // load + rise animation

// 1. Hover the tall green tower (center-right of frame)
await page.mouse.move(800, 370);
await new Promise((r) => setTimeout(r, 600));
await page.screenshot({ path: "/tmp/gitcity-hover.png" });

// 2. Click it -> side panel with commit history
await page.mouse.click(800, 370);
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: "/tmp/gitcity-panel.png" });

// 3. Drag the time scrubber to ~35% of history
await page.evaluate(() => {
  const input = document.querySelector('input[type="range"]');
  const min = Number(input.min);
  const max = Number(input.max);
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  ).set;
  setter.call(input, String(min + (max - min) * 0.35));
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
});
await new Promise((r) => setTimeout(r, 1500));
await page.screenshot({ path: "/tmp/gitcity-scrub.png" });

console.log("done");
await browser.close();
