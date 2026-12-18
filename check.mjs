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
  const viewports = [
    [280, 653],
    [320, 568],
    [360, 800],
    [390, 844],
    [430, 932],
    [540, 720],
    [568, 320],
    [667, 375],
    [760, 1024],
    [761, 920],
    [768, 1024],
    [844, 390],
    [1024, 768],
    [1101, 800],
    [1280, 720],
    [1440, 900],
    [2560, 1080],
    [3440, 1440],
    [1920, 1080],
  ];
  async function checkSize(width, height) {
    await page.setViewportSize({ width, height });
    const overflow = await page.evaluate(() =>
      Array.from(
        document.querySelectorAll(
          "html, .clock, .hero .actions, form, .paper, .steps, .reviewCounts, dialog[open]",
        ),
      )
        .filter((el) => el.clientWidth && el.scrollWidth > el.clientWidth + 1)
        .map((el) => el.className || el.tagName),
    );
    assert.deepEqual(
      overflow,
      [],
      page.url() + " at " + width + "x" + height + " overflow: " + overflow,
    );
  }
  for (const [width, height] of viewports) {
    await checkSize(width, height);
    await page.evaluate(() => document.fonts.ready);
    await page.locator(".hero img").evaluate((img) => img.decode());
    if ([320, 390, 568, 768, 1024, 1440, 1920, 3440].includes(width))
      await sharp(await page.screenshot())
        .resize(Math.min(width, 900))
        .png()
        .toFile("preview" + width + ".png");
    if ([390, 568, 844].includes(width)) {
      await page.locator(".toggle").click();
      const box = await page.locator("nav").boundingBox();
      assert(box && box.height > 0 && box.y + box.height <= height + 1);
      await page.keyboard.press("Escape");
      await page.locator("nav").waitFor({ state: "hidden" });
    }
    if (width === 1024) {
      await page.locator(".toggle").click();
      await page.setViewportSize({ width: 1366, height: 1024 });
      await page
        .locator('.toggle[aria-expanded="false"]')
        .waitFor({ state: "attached" });
      await checkSize(width, height);
      assert(!(await page.locator("nav").isVisible()));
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
  assert.match(
    await page.locator(".hero .clock").innerText(),
    /DAYS|Christmas/i,
  );
  await page.locator(".final button.outline").click();
  await checkSize(320, 568);
  await checkSize(568, 320);
  await checkSize(1280, 800);
  assert.match(
    await page.locator(".final dialog a").first().getAttribute("href"),
    /wa.me/,
  );
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.locator(".final dialog").getByText("Copy link").click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), base);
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
  for (const retired of [
    "/christmas-deals",
    "/gift-guide",
    "/go",
    "/impact",
    "/track",
    "/contact",
    "/affiliate",
    "/commercial",
    "/fundraising",
    "/refunds",
    "/selection",
  ])
    assert.equal(
      (await page.request.get(base + retired)).status(),
      404,
      retired,
    );
  const links = await page
    .locator('a[href^="/"]')
    .evaluateAll((els) =>
      Array.from(new Set(els.map((a) => a.getAttribute("href")))),
    );
  for (const link of links) {
    await go(link);
    if (["/", "/how", "/privacy", "/terms", "/wish"].includes(link)) {
      const text = await page.locator("main").textContent();
      assert.match(text, /parent or legal guardian/i);
      assert.doesNotMatch(
        text,
        /you must be an adult|an adult must send|only adults/i,
      );
    }
    const contactLinks = await page
      .locator("a[href^='mailto:']")
      .evaluateAll((links) => links.map((a) => a.href));
    assert(
      contactLinks.length &&
        contactLinks.every((h) => h === "mailto:naiikhgyl46@gmail.com"),
      link,
    );
    assert.doesNotMatch(
      await page.innerText("body"),
      /college student|designed and developed|affiliate|donation|christmas deals|gift guide/i,
    );
    console.log(link);
  }
  for (const path of [
    "/wish",
    "/results",
    "/how",
    "/about",
    "/wall",
    "/privacy",
    "/terms",
  ]) {
    await go(path);
    if (["/wish", "/results", "/how", "/wall"].includes(path)) await scan();
    for (const [width, height] of viewports) {
      await checkSize(width, height);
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
  await go("/wish");
  await scan();
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const fill = async (obj) => {
    for (const [k, v] of Object.entries(obj))
      await page.locator('[name="' + k + '"]:visible').fill(v);
  };
  assert.equal(
    await page.locator(".letter + p").first().innerText(),
    "Christmas wishes are for everyone! If you're under 18, please ask a parent or guardian to help submit your wish.",
  );
  assert.deepEqual(
    await page
      .locator("form.letter input:not(.trap),form.letter textarea")
      .evaluateAll((fields) => fields.map((field) => field.name)),
    ["name", "email", "letter", "terms"],
  );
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
  await post(
    "submit",
    { ...payload, age: "private", birthdate: "private", identity: "private" },
    400,
  );
  await post("submit", { ...payload, terms: "" }, 400);
  await post("results", { publish: "on", confirm: "on" }, 400);
  await post("review", { status: "Selected" }, 400);
  await go("/admin");
  assert(!(await page.locator("[data-review]").count()));
  await post(
    "login",
    { email: "admin@localhost.test", password: "invalid" },
    400,
  );
  await post("order", {}, 400);
  await post("login", {
    email: "admin@localhost.test",
    password: process.env.LOCAL_PASSWORD,
  });
  await go("/admin");
  await scan();
  const panels = page.locator(".admin details");
  await panels.evaluateAll((items) =>
    items.forEach((item) => (item.open = true)),
  );
  for (const [width, height] of viewports) await checkSize(width, height);
  await panels.evaluateAll((items) =>
    items.forEach((item) => (item.open = false)),
  );
  const id = await page
    .locator("[data-review] form:has(select) [name=id]")
    .inputValue();
  const privateLetter = await page.locator("[data-review]").textContent();
  for (const value of ["QA User", email, letter])
    assert(privateLetter.includes(value));
  await page.fill("[name=search]", "unrelated");
  assert(!(await page.locator("[data-review]").isVisible()));
  await page.fill("[name=search]", "test@example");
  assert(await page.locator("[data-review]").isVisible());
  await post("review", { id, status: "Selected" }, 400);
  await post("review", { id, status: "Under review" });
  await post("review", { id, status: "Shortlisted", notes: "Private marker" });
  await go("/admin");
  assert.match(
    await page.locator('[data-review] a[href^="mailto:"]').getAttribute("href"),
    /^mailto:test@example.org/,
  );
  assert.equal(
    await page.locator("textarea[name=notes]").inputValue(),
    "Private marker",
  );
  await post("review", { id, status: "Contacted" }, 400);
  await post("review", { id, status: "Contacted", contacted: "on" });
  const review = {
    id,
    status: "Selected",
    summary: "Anonymous result",
    checked: "on",
    publish: "on",
  };
  await post("review", { ...review, status: "Submitted" }, 400);
  await post("review", { ...review, summary: "QA User" }, 400);
  await post("review", { ...review, summary: letter }, 400);
  await post("review", { ...review, summary: email }, 400);
  await post("review", review);
  await go("/wall");
  assert.doesNotMatch(
    await page.content(),
    /Anonymous result|QA User|test@example.org/,
  );
  const approve = async () => {
    await go("/wish#manage");
    await page.locator("#manage input[name=token]").fill(token);
    await page.locator("#manage input[name=email]").fill(email);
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
  await go("/results");
  assert.match(await page.innerText("main"), /25 December 2026/);
  assert.doesNotMatch(
    await page.content(),
    /Anonymous result|Private marker|QA User|test@example.org/,
  );
  await post("results", { publish: "on" }, 400);
  await go("/admin");
  await page.getByText("Results · Private").click();
  await page
    .locator("form:has(input[type=hidden][name=publish]) [name=confirm]")
    .check();
  await Promise.all([
    page.waitForEvent("load", { timeout: 12000 }),
    click("Publish results"),
  ]);
  await go("/results");
  assert.match(await page.innerText("main"), /Anonymous result/);
  assert.doesNotMatch(
    await page.content(),
    /Private marker|QA User|test@example.org|Testing application workflow/,
  );
  await post("review", {
    ...review,
    status: "Fulfilled",

    story: "Test completed",
  });
  await go("/wall");
  assert.doesNotMatch(await page.content(), /Anonymous result/);
  await approve();
  await go("/results");
  assert.match(await page.innerText("main"), /Test completed/);
  await post("results", {});
  await go("/results");
  assert.doesNotMatch(await page.content(), /Test completed|Anonymous result/);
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
  await page.getByText("Campaign & policies", { exact: true }).click();
  await page.locator("[name=announcement_date]").fill("2026-12-26");
  await Promise.all([
    page.waitForEvent("load", { timeout: 12000 }),
    page.locator("form:has([name=announcement_date]) button").click(),
  ]);
  await go("/results");
  assert.match(await page.innerText("main"), /26 December 2026/);
  await post("campaign", { year: "2027" });
  await go("/results");
  assert.match(await page.innerText("main"), /25 December 2027/);
  // Independent test applicants in the disposable in-memory campaign.
  await post("campaign", { year: "2026" });
  for (let i = 0; i < 10; i++) {
    const visitor = await b.newContext({
      extraHTTPHeaders: {
        origin: base,
        "cf-connecting-ip": "192.0.2." + (i + 1),
      },
    });
    const email = "letter" + i + "@example.org";
    const write = async (fields) => {
      const res = await visitor.request.post(base + "/api", {
        multipart: fields,
      });
      const r = await res.json();
      assert(res.ok(), r.message);
      return r;
    };
    const { token } = await write({
      op: "submit",
      name: "Private Writer " + i,
      email,
      letter: "Private original letter " + i,
      terms: "on",
    });
    await go("/admin");
    const id = await page
      .locator("[data-review]")
      .filter({ hasText: email })
      .locator("form:has(select) [name=id]")
      .inputValue();
    assert(id);
    await post("review", { id, status: "Shortlisted" });
    await post("review", { id, status: "Contacted", contacted: "on" });
    await post("review", {
      ...review,
      id,
      summary:
        "Test letter " +
        (i + 1) +
        " · A warm coat for the walk to school would make cold mornings easier.",
    });
    const { version } = await write({ op: "track", token, email });
    await write({ op: "track", token, email, approve: version });
    await visitor.close();
  }
  await go("/wall");
  const refs = await page.locator(".letterRef").allTextContents();
  assert.equal(new Set(refs).size, 9);
  assert(refs.every((v) => /Wish #[A-F0-9]{10}/.test(v)));
  assert.doesNotMatch(
    await page.content(),
    /Private Writer|Private original|letter0@example.org/,
  );
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 950 });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    if (width === 390 || width === 1440)
      await sharp(await page.screenshot())
        .resize(Math.min(900, width))
        .png()
        .toFile("previewletters" + width + ".png");
  }
  await scan();
  await page.locator("a[rel=next]").click();
  await page.waitForURL(/page=2/);
  assert.equal(await page.locator(".letterRef").count(), 1);
  assert(!refs.includes(await page.locator(".letterRef").textContent()));
  await page.locator("a[rel=prev]").click();
  await page.waitForURL(/page=1/);
  console.log("10 anonymous letters and pagination passed");
  await post("logout");
  await post("file", {}, 400);
  console.log("QA passed");
} finally {
  await b?.close();
  server.kill();
}
