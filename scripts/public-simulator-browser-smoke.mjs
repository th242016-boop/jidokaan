// Exercise the real routes and controls in a local build using synthetic
// catalog responses. No production URLs, credentials or asset keys are used.
import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import ts from "typescript";

const base = process.env.PATTERN_TEST_URL || "http://127.0.0.1:8098";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(base).hostname));
async function loadPolicy(name) {
  const source = await readFile(new URL(`../src/lib/${name}.ts`, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  new Function("exports", "module", code)(module.exports, module);
  return module.exports;
}
const { PUBLIC_SPECIAL_PATTERNS } = await loadPolicy("simulator-catalog");
const { compactPatternAssets } = await loadPolicy("pattern-asset-wire");
const published = new Set(PUBLIC_SPECIAL_PATTERNS);
// These stay available to the owner even though the customer now sees only
// the black and white lizards and no silver weave. Populate them in the
// synthetic owner catalog independently of the current publication policy.
const promoted = {"GRAY LIZARD": "그레이 도마뱀", "SILVER SNAKE": "실버 스네이크", "MINT GOLD PEARL": "민트골드 펄", "WINE CROCODILE": "와인 크로커다일", "NAVY CRACK": "네이비 크랙", "REAL CROCODILE": "리얼 크로커다일", "WHITE PYTHON": "화이트 뱀피", "IVORY ORNAMENT": "IVORY ORNAMENT"};
const retiredFromCustomer = ["MICRO HOUNDSTOOTH", "SILVER WEAVE", "RED LIZARD", "ORANGE LIZARD", "YELLOW LIZARD",
  "GREEN LIZARD", "BLUE LIZARD", "NAVY LIZARD", "PURPLE LIZARD"];
const privatePatterns = ["GRAY CAMO", "WOODLAND CAMO", "BLUE LEOPARD", "FLOWER D", ...retiredFromCustomer];
const optionLabel = name => ({ ...promoted, "BLUE LEOPARD": "블루레오파드", "BLACK SNAKE": "BLACK LIZARD", "WHITE SNAKE": "WHITE LIZARD" })[name] || name;
const image = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGMIcDD4DwADZAHAHYn3YwAAAABJRU5ErkJggg==";
const fixture = process.env.PATTERN_TEST_ASSETS_JSON
  ? JSON.parse(await readFile(process.env.PATTERN_TEST_ASSETS_JSON, "utf8"))
  : { patterns: {} };
for (const name of [...published, ...privatePatterns]) fixture.patterns[name] ??= { texture: image, swatch: image };
const storeCatalog = JSON.parse(await readFile(new URL("./fixtures/public-catalog-20261115.json", import.meta.url), "utf8"));
// The quote fixture keeps only order inputs. Supply the empty storefront metadata
// that real catalog responses also carry so the homepage renders in this UI test.
const browserCatalog = { ...storeCatalog, hasPin: true, company: [], support: [], seo: {}, notice: { enabled: false, text: "" },
  products: storeCatalog.products.map(product => ({ colors: [], ...product })) };
const output = process.env.PATTERN_TEST_OUTPUT || "/tmp/jidokaan-simulator-qa";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH, headless: true, args: ["--no-sandbox"] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, locale: "en-US" });
  page.setDefaultTimeout(30000);
  const requests = [], errors = [];
  const adminToken = "fixture-only-local-owner", shareToken = "a".repeat(64);
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
  await page.route(base + "/api/catalog", route => route.fulfill({ json: browserCatalog }));
  await page.route(base + "/api/simulator-special", async route => {
    const body = route.request().postDataJSON();
    requests.push(body);
    const admin = body.token === adminToken && !body.shareToken;
    const customer = body.audience === "public" && !body.token && (!body.shareToken || body.shareToken === shareToken);
    if (!admin && !customer) return route.fulfill({ status: 401, json: { error: "AUTH" } });
    const audience = admin ? "admin" : "public";
    if (body.action === "ping") return route.fulfill({ json: { ok: true, audience } });
    if (body.action === "share-link") return route.fulfill({ json: { url: "https://jidokaan.com/special#key=" + shareToken } });
    assert.equal(body.action, "assets");
    assert.equal(body.compact, true);
    const patterns = Object.fromEntries(Object.entries(fixture.patterns).filter(([name]) => admin || published.has(name)));
    await route.fulfill({ json: { audience, ...compactPatternAssets(patterns),
      ...(admin ? { swatch: image, layers: { b: image } } : { layers: {} }) } });
  });
  const option = (part, label) => page.locator(`[data-part="${part}"]`).getByTitle(label, { exact: true });
  const model = name => page.getByRole("button", { name, exact: true });
  const save = model("Save special design");
  const neon = "Neon yellow-lime";
  const ready = async () => {
    await save.waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll("button")].some(b => b.textContent.trim() === "Save special design" && !b.disabled));
  };
  async function checkAquaPalette(privateStudio = false) {
    const mints = page.locator("[data-part]").getByTitle("Mint", { exact: true });
    const aqua = page.locator("[data-part]").getByTitle("Aqua", { exact: true });
    const leatherPanels = await page.locator('[data-part="g"]').count() ? 9 : 8;
    assert.equal(await mints.count(), leatherPanels, "Mint remains on every leather panel");
    assert.equal(await aqua.count(), privateStudio ? leatherPanels : 0, "Aqua belongs only to the private studio");
    if (privateStudio) {
      await option("b", "Aqua").click(); await ready();
      assert.equal(await option("b", "Aqua").getAttribute("aria-pressed"), "true");
    }
  }
  const noFinder = async () => assert.equal(await page.getByText(/find your custom style|나와 어울리는 커스텀 찾기/i).count(), 0);
  const onlyBasic = async () => {
    await option("b", "Red").waitFor();
    await checkAquaPalette();
    assert.equal(await save.count(), 0);
    assert.equal(await page.getByTitle(neon, { exact: true }).count(), 0);
    assert.equal(await option("b", "FLOWER B").count(), 0);
    assert.equal(await option("b", "FLOWER A").count(), 0);
    await noFinder();
  };
  const releasedOnly = async () => {
    await ready(); await noFinder(); await checkAquaPalette();
    for (const name of published) assert.equal(await option("b", optionLabel(name)).count(), 1, `${name} missing from customer palette`);
    for (const name of ["BLACK LIZARD", "WHITE LIZARD", "NATURAL SNAKE", "GREEN SNAKE", ...Object.values(promoted)])
      assert.equal(await option("b", name).count(), 1, `${name} must stay in the customer palette`);
    for (const name of retiredFromCustomer)
      assert.equal(await page.locator("[data-part]").getByTitle(name, { exact: true }).count(), 0, `${name} is still offered to a customer`);
    for (const name of [...privatePatterns, "FLOWER A", "IVORY"])
      assert.equal(await option("b", optionLabel(name)).count(), 0, `${name} appears in the customer palette`);
    assert.equal(await option("a", "Blue leopard").count(), 0);
    assert.equal(await page.getByRole("button", { name: "공유 링크 복사" }).count(), 0);
  };
  async function checkPromoted(partCount) {
    for (const [id, label] of Object.entries(promoted)) {
      assert.equal(await page.locator("[data-part]").getByTitle(label, {exact: true}).count(), partCount, id);
      await option("b", label).click(); await ready();
      assert.equal(await option("b", label).getAttribute("aria-pressed"), "true", id);
    }
  }
  async function checkNeon(modelName, partCount, audience = "customer") {
    assert.equal(await page.getByTitle(neon, { exact: true }).count(), partCount);
    assert.equal(await option("b", neon).evaluate(el => el.style.backgroundColor), "rgb(234, 255, 6)");
    for (const part of ["a", "laces", "beads", "k"])
      assert.equal(await option(part, neon).count(), 0);
    // Combine the toe, heel and cuff leathers around the untouched mesh.
    for (const part of ["b", "c", "f"]) {
      await option(part, neon).click(); await ready();
      assert.equal(await option(part, neon).getAttribute("aria-pressed"), "true");
    }
    const download = page.waitForEvent("download"); await save.click();
    const file = output + "/" + audience + "-neon-" + modelName + ".jpg";
    await (await download).saveAs(file);
    const jpeg = await readFile(file);
    assert.deepEqual(Array.from(jpeg.subarray(0, 2)), [255, 216]);
    const pixels = await page.evaluate(async b64 => {
      const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/jpeg" }));
      const canvas = document.createElement("canvas"); canvas.width = bitmap.width; canvas.height = bitmap.height;
      const context = canvas.getContext("2d"); context.drawImage(bitmap, 0, 0);
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
        if (g > 130 && r > 100 && b < 0.61 * g && r > b * 1.35 && Math.abs(g - r) < 135) count++;
      }
      return count;
    }, jpeg.toString("base64"));
    assert.ok(pixels > 1500, modelName + ": JPEG does not show a neon leather panel");
  }
  const assertDestination = async (link, path) => assert.equal(new URL(await link.getAttribute("href"), base).pathname, path);
  const home = base + "/?lang=en";
  const basic = base + "/customize?lang=en";
  const customer = base + "/special?lang=en";
  const admin = base + "/customize?studio=admin&lang=en";
  const header = page.locator(".header-order"), start = page.locator(".purchase-guide-start");
  await page.goto(home);
  const tiers = page.locator(".purchase-guide-order-type button");
  await tiers.first().waitFor();
  await assertDestination(header, "/customize"); await assertDestination(start, "/customize");
  await tiers.nth(1).click();
  await assertDestination(header, "/customize"); await assertDestination(start, "/special");
  await tiers.first().click(); await assertDestination(start, "/customize");
  await page.goto(basic); await onlyBasic();
  await option("b", "Red").click();
  await model("Mid-cut").click(); await onlyBasic();
  assert.equal(await page.locator('[data-part="g"]').count(), 0);
  await option("e", "Blue").click();
  assert.equal(await option("e", "Blue").getAttribute("aria-pressed"), "true");
  await model("Reset").click();
  assert.equal(await option("e", "White").getAttribute("aria-pressed"), "true");
  await model("High-cut").click();
  assert.equal(await option("b", "Red").getAttribute("aria-pressed"), "true");
  await page.reload(); await onlyBasic();
  assert.equal(await option("b", "Red").getAttribute("aria-pressed"), "true");
  const ordinaryDraft = () => page.evaluate(() => JSON.parse(localStorage.getItem("jidokaan-store-v32")).state.draftPartNames);
  // An old customer can arrive with Aqua in both the active and saved model.
  // The unrelated Red and Mint panels must survive while the hidden L is repaired.
  await page.evaluate(() => {
    const key = "jidokaan-store-v32", item = JSON.parse(localStorage.getItem(key));
    const seed = (names, colors) => {
      Object.assign(names, { c: "MINT", i: "AQUA", l: "AQUA" });
      Object.assign(colors, { c: "#3aa89a", i: "#16a3b4", l: "#16a3b4" });
    };
    seed(item.state.draftPartNames, item.state.draftParts);
    seed(item.state.modelDrafts.mid.names, item.state.modelDrafts.mid.parts);
    localStorage.setItem(key, JSON.stringify(item));
  });
  await page.reload(); await onlyBasic();
  for (const cut of ["Mid-cut", "High-cut"]) {
    await model(cut).click(); await onlyBasic();
    assert.equal(await option("i", "White").getAttribute("aria-pressed"), "true", "Old Aqua panel returns to native White");
    assert.equal(await option("c", "Mint").getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator('img[src*="aqua.png"]').count(), 0, "Neither the old panel nor its linked line renders Aqua");
  }
  assert.equal(await option("b", "Red").getAttribute("aria-pressed"), "true");
  const normal = await ordinaryDraft();
  assert.equal(requests.length, 0, "Basic entry must not fetch a special catalog");
  await page.screenshot({ path: output + "/ordinary.png", fullPage: true });
  console.log("PASS standard/special homepage CTAs, basic high/mid, persisted normal draft and finder removal");

  await page.goto(customer); await releasedOnly();
  await model("High-cut").click(); await ready(); await checkNeon("high", 9); await checkPromoted(9);
  await option("b", "FLOWER B").click(); await ready();
  await model("Mid-cut").click(); await releasedOnly();
  await checkNeon("mid", 8); await checkPromoted(8);
  assert.equal(await page.locator('[data-part="g"]').count(), 0);
  await page.screenshot({ path: output + "/customer-special.png", fullPage: true });
  await page.evaluate(token => sessionStorage.setItem("jidokaan-admin-token", token), adminToken);
  const beforeBasic = requests.length;
  await page.goto(basic); await onlyBasic();
  assert.equal(requests.length, beforeBasic, "Basic must stay ordinary when the owner is signed in");
  await page.goto(customer + "#key=" + shareToken); await releasedOnly();
  assert.equal(await option("b", neon).count(), 1);
  assert.ok(requests.some(r => r.action === "assets" && r.shareToken === shareToken));
  assert.ok(requests.every(r => !r.token), "Customer pages must never send a stored administrator session");
  await page.goto(customer + "#key=" + "c".repeat(64)); await page.getByRole("alert").waitFor();
  assert.equal(await page.locator("[data-part]").count(), 0);
  console.log("PASS anonymous and legacy customer access, released materials only, invalid link denied");

  await page.goto(base + "/admin");
  const entry = page.getByRole("link", { name: "관리자 스페셜 시뮬레이터" });
  await entry.waitFor();
  const url = new URL(await entry.getAttribute("href"), base);
  assert.equal(url.pathname, "/customize"); assert.equal(url.searchParams.get("studio"), "admin");
  await page.goto(admin); await ready(); await noFinder();
  await model("High-cut").click(); await ready();
  await checkAquaPalette(true); await checkNeon("high", 9, "owner");
  for (const name of [...published, ...privatePatterns, "FLOWER A"])
    assert.equal(await option("b", optionLabel(name)).count(), 1, `${name} missing from owner palette`);
  assert.equal(await option("a", "Blue leopard").count(), 1);
  await page.getByRole("button", { name: "공유 링크 복사" }).waitFor();
  await option("b", "WOODLAND CAMO").click(); await ready();
  await option("c", "SILVER WEAVE").click(); await ready();
  const download = page.waitForEvent("download"); await save.click();
  await (await download).saveAs(output + "/owner-special.jpg");
  await model("Mid-cut").click(); await ready();
  await checkAquaPalette(true); await checkNeon("mid", 8, "owner");
  for (const name of retiredFromCustomer) assert.equal(await option("b", name).count(), 1);
  await option("e", "RED LIZARD").click(); await ready();
  assert.equal(await page.locator('[data-part="g"]').count(), 0);
  await model("Reset").click(); await ready();
  assert.equal(await option("e", "White").getAttribute("aria-pressed"), "true");
  await model("High-cut").click(); await ready();
  assert.equal(await option("b", "WOODLAND CAMO").getAttribute("aria-pressed"), "true");
  assert.deepEqual(await ordinaryDraft(), normal);
  await page.evaluate(() => {
    sessionStorage.removeItem("jidokaan-admin-token");
    window.dispatchEvent(new Event("jidokaan-admin-session-ended"));
  });
  await save.waitFor({ state: "hidden" });
  assert.equal(await page.locator("[data-part]").count(), 0);
  await page.evaluate(() => sessionStorage.setItem("jidokaan-admin-token", "invalid"));
  await page.reload(); await page.locator('a[href="/admin"]').waitFor();
  assert.equal(await page.locator("[data-part]").count(), 0);
  await page.goto(basic); await model("High-cut").click(); await onlyBasic();
  assert.equal(await option("b", "Red").getAttribute("aria-pressed"), "true", "Owner/customer designs must not overwrite ordinary high-cut design");
  console.log("PASS verified owner-only palette, JPEG save, immediate logout and forged session denial");

  // Match the reported Korean/Mexico journey through the actual purchase-card
  // link. The figures below are for one pair in the local store fixture.
  const homeAmounts = [".purchase-guide-breakdown dd:first-of-type", ".purchase-guide-total strong"];
  const shopAmounts = ["[data-quote-item]", "[data-quote-shipping]", "[data-quote-total]"];
  async function checkQuote(selectors, currency, expected) {
    await page.waitForFunction(({ selectors, currency, expected }) => {
      const values = selectors.flatMap(selector => [...document.querySelectorAll(selector)]);
      return values.length === 3 && values.every((el, i) => {
        const amount = el.textContent.trim();
        return amount.includes(currency) && Number(amount.replace(/[^0-9.]/g, "")) === expected[i];
      });
    }, { selectors, currency, expected });
  }
  const startKo = page.locator(".purchase-guide-start");
  const chooser = page.getByRole("group", { name: "모델 선택", exact: true });
  const studioLabel = page.getByText("스페셜 시뮬레이터", { exact: true });
  const markets = [
    { code: "MX", currency: "USD", ordinary: [250, 60, 310], special: [280, 60, 340] },
    { code: "KR", currency: "KRW", ordinary: [288000, 0, 288000], special: [318000, 0, 318000] },
    { code: "JP", currency: "JPY", ordinary: [37000, 6000, 43000], special: [41500, 6000, 47500] },
  ];
  async function homeFor(code) {
    await page.goto(base + "/");
    const selects = page.locator(".purchase-guide-selectors select");
    await selects.first().selectOption("ko");
    await selects.nth(1).selectOption(code);
  }
  for (const market of markets) {
    await homeFor(market.code);
    const homeTiers = page.locator(".purchase-guide-order-type button");
    assert.equal(await homeTiers.first().getAttribute("aria-pressed"), "true");
    await checkQuote(homeAmounts, market.currency, market.ordinary);
    await startKo.click();
    await page.waitForURL(base + "/customize?lang=ko");
    await checkQuote(shopAmounts, market.currency, market.ordinary);
    assert.equal(await studioLabel.count(), 0);
    if (market.code === "MX") {
      await model("스페셜오더 (+US$30)").click();
      await checkQuote(shopAmounts, market.currency, market.special);
      await page.reload();
      await checkQuote(shopAmounts, market.currency, market.special);
      assert.equal(await model("스페셜오더 (+US$30)").getAttribute("aria-pressed"), "true");
      await model("기본 커스텀오더").click();
      await checkQuote(shopAmounts, market.currency, market.ordinary);
    }
    await homeFor(market.code);
    await homeTiers.nth(1).click();
    await checkQuote(homeAmounts, market.currency, market.special);
    await assertDestination(page.locator(".header-order"), "/customize");
    await startKo.click();
    await page.waitForURL(base + "/special?lang=ko");
    await checkQuote(shopAmounts, market.currency, market.special);
    await studioLabel.waitFor();
    if (market.code === "MX") {
      // A plain shared address is a special quote even after an ordinary home visit.
      await homeFor("MX"); await page.goto(base + "/special?lang=ko");
      await checkQuote(shopAmounts, market.currency, market.special);
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const label = await studioLabel.boundingBox(), group = await chooser.boundingBox();
        assert.ok(label && group && label.x >= 0 && group.x + group.width <= width + 1);
        assert.ok(label.x + label.width <= group.x + 1 && label.y < group.y + group.height && group.y < label.y + label.height);
        assert.equal(await studioLabel.evaluate(el => !!el.closest('button,a,[role="button"],[tabindex="0"]')), false);
      }
      // The lace group is nested inside A; check the mesh swatch itself.
      await page.locator('[data-part="a"] > .grid button[title="레드"]').waitFor();
      await option("b", "형광 옐로라임").waitFor();
      await page.getByRole("group", { name: "신발끈" }).waitFor();
      const flower = option("b", "FLOWER B");
      await flower.click(); assert.equal(await flower.getAttribute("aria-pressed"), "true");
      assert.equal(await option("b", "FLOWER A").count(), 0);
    }
  }
  console.log("PASS Korean homepage and studio item/shipping/total for Mexico, Korea and Japan, persisted order tier, customer label and released B material");
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
