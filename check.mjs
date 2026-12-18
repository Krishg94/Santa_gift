import { chromium } from "playwright";
import sharp from "sharp";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import AxeBuilder from "@axe-core/playwright";
process.loadEnvFile(".env.local");
assert(!process.env.DATABASE_URL && process.env.LOCAL_DB === "true");
const port = 3187,
  base = "http://127.0.0.1:" + port;
process.env.SANTA_QA = "true";
process.env.SITE_URL = base;
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "-p",
    String(port),
    "-H",
    "127.0.0.1",
  ],
  { stdio: "inherit" },
);
let b;
try {
  b = await chromium.launch({ channel: "chrome" });
  const page = await b
    .newContext({ reducedMotion: "reduce" })
    .then((c) => c.newPage());
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => console.log("error", e.message.slice(0, 130)));
  for (let i = 0; i < 40; i++) {
    try {
      await fetch(base);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  const go = async (path) => {
    const r = await page.goto(base + path);
    assert.equal(r.status(), 200);
    await page.waitForLoadState("load");
    await page.waitForTimeout(170);
    assert(!(await page.getByText("Temporarily unavailable").count()), path);
  };
  await go("/");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  assert(
    await page
      .locator(".snow i")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName === "fall"),
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert(
    await page
      .locator(".snow i")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName === "none"),
  );
  assert(!/donat|fundrais|Razorpay/i.test(await page.innerText("body")));

  console.log((await page.locator("body").innerText()).slice(0, 350));
  for (const width of [1440, 390, 360, 768, 1024, 1920]) {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 960 });
    await page.evaluate(() => document.fonts.ready);
    await page.locator(".hero img").evaluate((img) => img.decode());
    await sharp(await page.screenshot())
      .resize(Math.min(width, 900))
      .png()
      .toFile("preview" + width + ".png");
    assert(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      String(width),
    );
    if (width === 390) {
      await page.locator(".toggle").click();
      assert(await page.locator("nav").isVisible());
      await page.locator(".toggle").click();
    }
  }
  console.log("screens passed");
  const scan = async () => {
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    console.log(
      "axe",
      violations.map((v) => [
        v.id,
        v.nodes[0].target,
        v.nodes[0].failureSummary,
      ]),
    );
  };
  await scan();
  await page.locator(".final button.outline").click();
  assert(await page.locator(".final dialog").isVisible());
  await page.keyboard.press("Escape");
  assert(!(await page.locator(".final dialog").isVisible()));
  assert.equal(
    (
      await page.request.get(
        base + "/api/media?file=00000000-0000-4000-8000-000000000000.webp",
      )
    ).status(),
    404,
  );
  assert.equal(
    (
      await page.request.post(base + "/api/webhook", { data: "unsigned" })
    ).status(),
    404,
  );
  const links = await page
    .locator('a[href^="/"]')
    .evaluateAll((els) =>
      Array.from(new Set(els.map((a) => a.getAttribute("href")))),
    );
  for (const link of links) {
    await go(link);
    console.log(link);
  }
  for (const path of ["/christmas-deals", "/gift-guide", "/wish", "/impact"]) {
    await go(path);
    await scan();
    for (const width of [360, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(async () => {
        for (const img of document.querySelectorAll("main img")) {
          img.loading = "eager";
          await img.decode();
        }
      });
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        path + width,
      );
      if (width === 390 || width === 1440)
        await sharp(await page.screenshot())
          .resize(Math.min(880, width))
          .png()
          .toFile("preview" + path.slice(1) + width + ".png");
    }
  }
  await go("/gift-guide");
  await page.selectOption("[name=recipient]", "Child");
  await page.getByRole("button", { name: "Filter" }).click();
  await page.waitForURL(/recipient=Child/);
  assert.equal(await page.locator(".cards article").count(), 1);
  await go("/wish");
  await scan();
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const fill = async (obj) => {
    for (const [k, v] of Object.entries(obj))
      await page.locator('[name="' + k + '"]').fill(v);
  };
  await click("Send my wish");
  await page.locator(".letter [role=alert]").first().waitFor();
  const email = "test@example.org",
    letter = "Testing application workflow";
  await fill({ name: "QA User", email, letter });
  await page.check("[name=terms]");
  await click("Send my wish");
  await page.locator("main strong").waitFor();
  const token = await page.locator("main strong").innerText();
  const post = async (op, data = {}, status = 200) => {
    const res = await page.request.post(base + "/api", {
      headers: { origin: base },
      multipart: { op, ...data },
    });
    const r = await res.json();
    console.log(op, r.message);
    assert.equal(res.status(), status);
    return r.message;
  };
  await post("track", { token, email: "wrong@example.org" }, 400);
  await post("track", { token, email });
  const payload = { name: "QA User", email, letter, terms: "on" };
  assert.match(await post("submit", payload, 400), /already/);
  await post("submit", { ...payload, email: "1234567890" }, 400);
  await post("submit", { ...payload, city: "private" }, 400);
  await post("submit", { ...payload, terms: "" }, 400);
  await post("brand", { name: "Unauthorized" }, 400);
  await post("order", {}, 400);
  await post("login", {
    email: "admin@localhost.test",
    password: process.env.LOCAL_PASSWORD,
  });
  await go("/admin");
  await scan();
  const id = await page
    .locator("[data-review] form:has(select) [name=id]")
    .inputValue();
  await page.fill("[name=search]", "unrelated");
  assert(!(await page.locator("[data-review]").isVisible()));
  await page.fill("[name=search]", "test@example");
  assert(await page.locator("[data-review]").isVisible());
  await post("review", { id, status: "Shortlisted" });
  await go("/admin");
  assert.match(
    await page.locator('a[href^="mailto:"]').getAttribute("href"),
    /^mailto:test@example.org/,
  );
  await post("review", { id, status: "Contacted" });
  const review = {
    id,
    status: "Selected",
    summary: "Anonymous result",
    checked: "on",
    publish: "on",
  };
  await post("review", { ...review, status: "Submitted" }, 400);
  await post("review", { ...review, summary: "QA User" }, 400);
  await post("review", { ...review, summary: email }, 400);
  await post("review", review);
  await go("/wall");
  assert.doesNotMatch(
    await page.content(),
    /Anonymous result|QA User|test@example.org/,
  );
  const approve = async () => {
    await go("/track");
    await fill({ token, email });
    await click("Check status");
    await click("Approve this public wording");
    await page.getByText(/Sharing approved/).waitFor();
  };
  await approve();
  await go("/wall");
  assert.match(await page.innerText("main"), /Anonymous result/);
  assert.doesNotMatch(
    await page.content(),
    /QA User|test@example.org|Testing application workflow/,
  );
  await post("expense", {
    id,
    reference: "test-2",
    amount: "35",
    description: "Test entry",
  });
  await post("review", {
    ...review,
    status: "Fulfilled",

    story: "Test completed",
  });
  await go("/wall");
  assert.doesNotMatch(await page.content(), /Anonymous result/);
  await approve();
  await go("/impact");
  assert.doesNotMatch(await page.innerText("main"), /₹35/);
  await go("/admin");
  await page.getByText("Campaign & policies", { exact: true }).click();
  await page.locator("[name=publish_spending]").check();
  await Promise.all([
    page.waitForEvent("load", { timeout: 12000 }),
    page.locator("form:has([name=publish_spending]) button").click(),
  ]);
  await go("/impact");
  assert.match(await page.innerText("main"), /₹35/);
  await post("brand", { name: "QA fixture" });
  await go("/admin");
  const brand = await page
    .locator("select[name=brand] option")
    .nth(1)
    .getAttribute("value");
  const item = {
    brand,
    product: "QA product",
    category: "Christmas gifts",
    description: "QA test only",
    url: "https://example.org/product",
    kind: "Affiliate",
    approved: "on",
    published: "on",
    featured: "on",
    guide: "A box of Christmas memories",
  };
  await post("offer", { ...item, url: "javascript:void(0)" }, 400);
  await post("offer", item);
  await post("offer", {
    ...item,
    kind: "Sponsored",
    product: "Hidden placement",
  });
  await post("revenue", {
    brand,
    amount: "200",
    description: "Private test income",
  });
  await go("/christmas-deals");
  assert.equal(await page.locator(".offer").count(), 1);
  const link = page.locator(".offer .btn");
  assert.match(await link.getAttribute("rel"), /sponsored/);
  const href = await link.getAttribute("href");
  assert.equal(
    (await page.request.get(base + href, { maxRedirects: 0 })).status(),
    302,
  );
  await go("/gift-guide");
  assert.equal(await page.locator(".offer").count(), 1);
  await go("/admin");
  assert.match(await page.locator(".admin").textContent(), /1 clicks/);
  const offerId = new URL(base + href).searchParams.get("offer");
  await post("offer", { ...item, id: offerId, expires: "2025-01-01" });
  assert.equal(
    (await page.request.get(base + href, { maxRedirects: 0 })).status(),
    404,
  );
  await go("/christmas-deals");
  assert.equal(await page.locator(".offer").count(), 0);
  await post("deleteBrand", { id: brand, confirm: "on" });
  await post("track", { email, token, revoke: "on" });
  await go("/wall");
  assert.doesNotMatch(await page.innerText("main"), /Anonymous result/);
  await post("submit", { website: "spam" }, 400);
  await post("track", { email, token, erase: "confirm" });
  await post("track", { email, token }, 400);
  await go("/admin");
  assert.doesNotMatch(
    await page.content(),
    /test@example.org|Testing application workflow/,
  );
  await post("campaign", { year: "2027" });
  await go("/impact");
  assert.doesNotMatch(await page.innerText("main"), /₹35/);
  await go("/impact?year=2026");
  assert.match(await page.innerText("main"), /₹35/);
  await post("logout");
  await post("file", {}, 400);
  console.log("QA passed");
} finally {
  await b?.close();
  server.kill();
}
