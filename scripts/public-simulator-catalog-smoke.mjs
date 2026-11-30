// Exercise public and administrator catalogs using isolated ciphertext fixtures.
// No production key, administrator session, network request or database is used.
import assert from "node:assert/strict";
import { createCipheriv, randomBytes } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import ts from "typescript";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const nativeRequire = createRequire(import.meta.url);
const reliefKey = "SIMULATOR_LIZARD_RELIEF_V2_KEY";
const reliefFile = "material-neutral-lizard-relief-v2.enc";
const keyNames = ["SIMULATOR_SPECIAL_ASSET_KEY", "SIMULATOR_SPECIAL_PATTERN_KEY", "SIMULATOR_SPECIAL_METALLIC_KEY", "SIMULATOR_REFERENCE_MATERIALS_20261021_KEY", "SIMULATOR_SILVER_WEAVE_PHOTO_KEY", "SIMULATOR_BLACK_LIZARD_20261023_KEY", "SIMULATOR_BLACK_LIZARD_PLATES_KEY", "SIMULATOR_IVORY_ORNAMENT_KEY", "SIMULATOR_FLOWER_D_KEY", "SIMULATOR_BLUE_LEOPARD_KEY", "SIMULATOR_PHOTO_HIDES_KEY", "SIMULATOR_WHITE_PYTHON_KEY", reliefKey];
const photoHides = { "NAVY CRACK": "navy-crack", "REAL CROCODILE": "real-crocodile", "WHITE PYTHON": "white-python" };
const hideNames = Object.keys(photoHides);
const jpeg = nativeRequire("jpeg-js");
const sourcePhotos = new Map();
const croppedPhotos = ["IVORY ORNAMENT", "GRAY LIZARD", "SILVER SNAKE", "MINT GOLD PEARL"];
for (const [n, name] of croppedPhotos.entries()) {
  const width = 48, height = 64, data = Buffer.alloc(width * height * 4, 255);
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    const i = (y * width + x)*4;
    data[i] = x*5; data[i+1] = y*3; data[i+2] = n*65;
  }
  sourcePhotos.set("material-"+name.toLowerCase().replaceAll(" ","-")+"-photo.enc", Buffer.from(jpeg.encode({data, width, height}, 90).data));
}

for (const name of keyNames) assert.equal(process.env[name], undefined, "Run in isolation without live keys");
assert.equal(process.env.SIMULATOR_SPECIAL_SHARE_TOKEN, undefined, "Run in isolation without a live share token");
const shareToken = randomBytes(32).toString("hex");
const keys = keyNames.map(() => randomBytes(32));
const encrypted = {};
const filenames = new Set(await readdir(resolve(root, "src/lib/special-assets")));
assert.ok(filenames.has(reliefFile), "the neutral relief must be bundled");
for (const suffix of ["", "-swatch"])
  assert.ok(filenames.has(`material-blue-leopard${suffix}.enc`), "private blue leopard texture and swatch must both be bundled");
for (const slug of Object.values(photoHides))
  for (const suffix of ["", "-swatch"])
    assert.ok(filenames.has(`material-${slug}${suffix}.enc`), `missing encrypted ${slug}${suffix}`);
for (const photo of ["ivory-ornament", "gray-lizard", "silver-snake", "mint-gold-pearl", "wine-crocodile", "flower-d"])
  assert.ok(filenames.has(`material-${photo}-photo.enc`), "each private original photograph must be bundled");
assert.ok(filenames.has("material-wine-crocodile-atlas.enc"), "corrected heterogeneous wine atlas must be bundled");
for (const source of ["black-lizard-20261023", "black-lizard-plates"])
  for (const suffix of ["", "-swatch"])
    assert.ok(filenames.has(`material-${source}${suffix}.enc`), "independent black textures and swatches must be bundled");
for (const name of ["reference-lizard", "reference-silver-weave", "gray-camo", "woodland-camo"])
  for (const suffix of ["", "-swatch"]) filenames.add(`material-${name}${suffix}.enc`);
for (const filename of filenames) {
  if (!filename.endsWith(".enc")) continue;
  const keyIndex = filename === reliefFile ? keyNames.indexOf(reliefKey) : /^material-white-python(-swatch)?\.enc$/.test(filename) ? 11
    : /^material-(navy-crack|real-crocodile)(-swatch)?\.enc$/.test(filename) ? 10
    : /^material-blue-leopard(-swatch)?\.enc$/.test(filename) ? 9 : filename === "material-flower-d-photo.enc" ? 8
    : filename === "material-wine-crocodile-atlas.enc" ? 7 : /^material-(ivory-ornament|gray-lizard|silver-snake|mint-gold-pearl|wine-crocodile)-photo\.enc$/.test(filename) ? 7
    : /^material-black-lizard-plates(-swatch)?\.enc$/.test(filename) ? 6
    : /^material-black-lizard-20261023(-swatch)?\.enc$/.test(filename) ? 5
    : filename === "material-silver-weave-photo.enc" ? 4
    : /^material-(reference-lizard|reference-silver-weave|gray-camo|woodland-camo)(-swatch)?\.enc$/.test(filename) ? 3
    : /^material-(bronze|pink-gold)(-swatch)?\.enc$/.test(filename) ? 2 : filename.startsWith("material-") ? 1 : 0;
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", keys[keyIndex], iv);
  const body = Buffer.concat([cipher.update(sourcePhotos.get(filename) ?? Buffer.from(`fixture:${filename}`)), cipher.final()]);
  encrypted[`./special-assets/${filename}`] = Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}
const modules = {};
const load = async name => {
  if (modules[name]) return modules[name].exports;
  const source = await readFile(resolve(root, `src/lib/${name}.ts`), "utf8");
  const prepared = name === "simulator-special.server"
    ? source.replace(/import\.meta\.glob<string>\([\s\S]*?\);/, "__qaEncrypted;") : source;
  if (name === "simulator-special.server") assert.notEqual(prepared, source);
  const code = ts.transpileModule(prepared, { compilerOptions: { esModuleInterop: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  const dependencies = {};
  for (const match of code.matchAll(/require\("(\.[^"]+)"\)/g)) dependencies[match[1]] = match[1] === "./admin-auth.server"
    ? { assertSession: async token => { if (token !== "fixture-admin") throw Error("AUTH"); }, AUTH_HEADERS: { "cache-control": "no-store" } }
    : match[1] === "./request-guard.server" ? {
      // The exhaustive material/key combinations are independent catalog checks.
      // The share suite exercises the real request protections and their limits.
      limitRequests() {}, guardResponse: () => null, readBoundedJson: request => request.json(),
    } : await load(match[1].slice(2));
  const module = { exports: {} }; modules[name] = module;
  new Function("require", "module", "exports", "__qaEncrypted", code)(dependency => dependencies[dependency] ?? nativeRequire(dependency), module, module.exports, encrypted);
  return module.exports;
};
const api = await load("simulator-special.server"), policy = await load("simulator-catalog");
const patterns = await load("special-patterns"), codec = await load("pattern-asset-wire");
const lizardNames = (await load("lizard-materials")).LIZARD_SURFACES.map(material => material.name);
assert.equal(lizardNames.length, 9);
const keptLizards = ["BLACK SNAKE", "WHITE SNAKE"]; // displayed as BLACK/WHITE LIZARD
const promoted = ["GRAY LIZARD", "SILVER SNAKE", "MINT GOLD PEARL", "WINE CROCODILE", "IVORY ORNAMENT", ...hideNames];
const withheld = ["MICRO HOUNDSTOOTH", "SILVER WEAVE", ...["RED", "ORANGE", "YELLOW", "GREEN", "BLUE", "NAVY", "PURPLE"].map(color => color + " LIZARD")];
const finishDyes = ["RED", "ORANGE", "YELLOW", "GREEN", "BLUE", "NAVY", "PURPLE", "KHAKI", "PINK", "WHITE", "GRAY", "BLACK"];
const releasedNames = ["FLOWER B", "FLOWER C", ...keptLizards, "NATURAL SNAKE", "HOT PINK SNAKE", "ORANGE SNAKE", "SKY BLUE SNAKE", "GREEN SNAKE", "YELLOW SNAKE", ...promoted, "BRONZE", "PINK GOLD",
  ...finishDyes.map(color => "MATTE " + color), ...finishDyes.map(color => color + " SUEDE")];
const call = body => api.handleSpecialRequest(new Request("http://fixture/api/simulator-special", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
}));
const payload = async body => { const response = await call({ token: body.audience === "public" ? undefined : "fixture-admin", action: "assets", model: "high", ...body }); assert.equal(response.status, 200); assert.equal(response.headers.get("cache-control"), "no-store"); return response.json(); };
const assertPublic = (result, unavailable = []) => {
  assert.equal(result.audience, "public"); assert.equal(result.swatch, undefined); assert.deepEqual(result.layers, {});
  assert.deepEqual(Object.keys(result.patterns).sort(), releasedNames.filter(name => !unavailable.includes(name)).sort());
  for (const denied of ["FLOWER A", "FLOWER D", "GRAY CAMO", "WOODLAND CAMO", "BLUE LEOPARD", ...withheld, "FUTURE MATERIAL"]) assert.equal(result.patterns[denied], undefined);
};
try {
  keyNames.forEach((name, i) => { process.env[name] = keys[i].toString("base64"); });
  process.env.SIMULATOR_SPECIAL_SHARE_TOKEN = shareToken;
  assert.equal(releasedNames.length, 44);
  assert.deepEqual([...policy.PUBLIC_SPECIAL_PATTERNS].sort(), [...releasedNames].sort());
  for (const denied of ["FLOWER A", "FLOWER D", "GRAY CAMO", "WOODLAND CAMO", "BLUE LEOPARD", ...withheld, "FUTURE MATERIAL"]) assert.equal(policy.isPublicSpecialPattern(denied), false);
  // Exercise the production relief and compare each complete catalog against the prior variant.
  const validReliefKey = process.env[reliefKey];
  const reliefPath = "./special-assets/" + reliefFile, validCipher = encrypted[reliefPath];
  delete process.env[reliefKey];
  for (const model of ["high", "mid"]) {
    for (const audience of ["public", "admin"]) {
      const baseline = (await payload({ model, audience })).patterns;
      process.env[reliefKey] = validReliefKey;
      const desired = { ...baseline };
      for (const name of keptLizards) {
        const texture = "data:image/webp;base64," + Buffer.from("fixture:" + reliefFile).toString("base64");
        desired[name] = { texture, swatch: texture, surface: "neutral-lizard-relief-v2" };
      }
      assert.deepEqual((await payload({ model, audience })).patterns, desired, "only black and white should change");
      const decoded = codec.expandPatternAssets(await payload({ model, audience, compact: true }));
      assert.deepEqual(decoded, desired, "compact and legacy response modes both carry the updated neutral surface");
      assert.equal(decoded["WHITE SNAKE"], decoded["BLACK SNAKE"]);
      if (audience === "public") {
        assert.deepEqual(codec.expandPatternAssets(await payload({ token: undefined, shareToken, model, compact: true })), desired);
      } else {
        assert.notEqual(decoded["RED LIZARD"], decoded["BLACK SNAKE"]);
      }
      const expectPrevious = async () => assert.deepEqual(
        codec.expandPatternAssets(await payload({ model, audience, compact: true })), baseline,
        "missing, incorrect or corrupt neutral relief must retain exactly the prior catalog");
      delete encrypted[reliefPath]; await expectPrevious();
      const badCipher = Buffer.from(validCipher, "base64"); badCipher[badCipher.length-1] ^= 1;
      encrypted[reliefPath] = badCipher.toString("base64"); await expectPrevious();
      encrypted[reliefPath] = validCipher;
      process.env[reliefKey] = randomBytes(32).toString("base64"); await expectPrevious();
      delete process.env[reliefKey];
    }
  }
  console.log("PASS public/share/admin and high/mid get only neutral relief; colored lizards and unrelated materials unchanged; missing/wrong-key/corrupted relief restores exact prior catalog");
  // Leave the new key unset for the original catalog and full fallback-chain tests below.
  for (const model of ["high", "mid"]) {
    const released = await payload({ audience: "public", model }); assertPublic(released);
    const black = released.patterns["BLACK SNAKE"];
    assert.equal(Buffer.from(black.texture.split(",")[1], "base64").toString(), "fixture:material-black-lizard-plates.enc");
    assert.equal(Buffer.from(black.swatch.split(",")[1], "base64").toString(), "fixture:material-black-lizard-plates-swatch.enc");
    assert.equal(black.sourceCrop, undefined);
    assert.deepEqual(released.patterns["WHITE SNAKE"], black, "the released black and white lizards still use the same photographed scales");
    assert.equal(released.patternSources, undefined); assert.equal(released.patternRefs, undefined);
    const compact = await payload({ audience: "public", model, compact: true });
    assert.equal(compact.patterns, undefined);
    assert.equal(compact.patternSources.length, 16);
    assert.equal(Object.keys(compact.patternRefs).length, releasedNames.length);
    assertPublic({ ...compact, patterns: codec.expandPatternAssets(compact) });
    assert.deepEqual(codec.expandPatternAssets(compact), released.patterns);
    assert.ok(JSON.stringify(compact).length < JSON.stringify(released).length);
    assert.deepEqual(codec.expandPatternAssets(released), released.patterns, "new client accepts legacy response");
    assert.deepEqual((await payload({ audience: "public", model, compact: "true" })).patterns, released.patterns, "only a boolean opt-in changes the wire format");
    for (const asset of compact.patternSources) assert.doesNotMatch(Buffer.from(asset.texture.split(",")[1], "base64").toString(), /silver-weave|gray-camo|woodland-camo|micro-houndstooth|flower-d|blue-leopard|fixture:swatch/);
    const admin = await payload({ audience: "admin", token: "fixture-admin", model });
    assert.equal(admin.audience, "admin"); assert.ok(admin.swatch); assert.ok(Object.keys(admin.layers).length);
    assert.equal(Object.keys(admin.patterns).length, 57);
    for (const name of lizardNames) assert.deepEqual(admin.patterns[name], black, name + " remains in the administrator studio with its original scale texture");
    const weave = admin.patterns["SILVER WEAVE"];
    assert.equal(Buffer.from(weave.texture.split(",")[1], "base64").toString(), "fixture:material-silver-weave-photo.enc");
    assert.equal(weave.swatch, weave.texture);
    assert.deepEqual(weave.sourceCrop, [230 / 484, 340 / 860, 140 / 484, 140 / 860]);
    const blueLeopard = admin.patterns["BLUE LEOPARD"];
    assert.ok(blueLeopard, `${model}: BLUE LEOPARD must be available to administrators`);
    assert.match(blueLeopard.texture, /^data:image\/jpeg;base64,/);
    assert.match(blueLeopard.swatch, /^data:image\/jpeg;base64,/);
    assert.equal(Buffer.from(blueLeopard.texture.split(",")[1], "base64").toString(), "fixture:material-blue-leopard.enc");
    assert.equal(Buffer.from(blueLeopard.swatch.split(",")[1], "base64").toString(), "fixture:material-blue-leopard-swatch.enc");
    for (const [name, slug] of Object.entries(photoHides)) {
      const hide = admin.patterns[name];
      assert.ok(hide, `${model}: ${name} absent in private catalog`);
      for (const [field, suffix] of [["texture", ""], ["swatch", "-swatch"]]) {
        assert.match(hide[field], /^data:image\/webp;base64,/);
        assert.equal(Buffer.from(hide[field].split(",")[1], "base64").toString(), `fixture:material-${slug}${suffix}.enc`);
      }
      assertPublic(await payload({ audience: "public", model, material: name }));
    }
    for (const existing of ["WHITE SNAKE", "SILVER SNAKE", "NATURAL SNAKE"])
      assert.notDeepEqual(admin.patterns["WHITE PYTHON"], admin.patterns[existing], "white python uses a separate photograph");
    const flowerD = admin.patterns["FLOWER D"];
    assert.ok(flowerD, `${model}: FLOWER D must be available to administrators`);
    assert.equal(Buffer.from(flowerD.texture.split(",")[1], "base64").toString(), "fixture:material-flower-d-photo.enc");
    assert.equal(flowerD.swatch, flowerD.texture, "FLOWER D swatch and panels sample the same original photograph");
    const flowerDCrop = (await load("flower-d-material")).FLOWER_D_CROP;
    assert.deepEqual(flowerD.sourceCrop, flowerDCrop);
    assert.ok(flowerDCrop.every(value => Number.isFinite(value) && value >= 0 && value <= 1));
    assert.ok(flowerDCrop[2] > 0 && flowerDCrop[3] > 0 && flowerDCrop[0] + flowerDCrop[2] <= 1 && flowerDCrop[1] + flowerDCrop[3] <= 1);
    assert.ok(Math.abs(flowerDCrop[2] * 1153 - flowerDCrop[3] * 2048) < 1e-6, "the original photograph crop remains square without stretching the print");
    for (const name of ["FLOWER B", "FLOWER C"])
      assert.notDeepEqual(flowerD, admin.patterns[name], "the tropical flower must use its own photograph");
    const shared = await payload({ token: undefined, shareToken, model });
    assert.deepEqual(shared, released, "legacy links and customers receive the same released materials on both models");
    assertPublic(await payload({ audience: "public", model, material: "BLUE LEOPARD" }));
    assertPublic(await payload({ audience: "public", model, material: "FLOWER D" }));
    const ornament = admin.patterns["IVORY ORNAMENT"];
    assert.ok(ornament, `${model}: the new material must be available to administrators`);
    assert.deepEqual(Buffer.from(ornament.texture.split(",")[1], "base64"), sourcePhotos.get("material-ivory-ornament-photo.enc"));
    assert.equal(ornament.swatch, ornament.texture, "the button and leather mapping must sample the same unmodified photograph");
    assert.deepEqual(ornament.sourceCrop, [180 / 832, 170 / 870, 360 / 832, 360 / 870]);
    const grayLizard = admin.patterns["GRAY LIZARD"];
    assert.ok(grayLizard, `${model}: the original gray lizard must be available to administrators`);
    assert.deepEqual(Buffer.from(grayLizard.texture.split(",")[1], "base64"), sourcePhotos.get("material-gray-lizard-photo.enc"));
    assert.equal(grayLizard.swatch, grayLizard.texture);
    assert.deepEqual(grayLizard.sourceCrop, [300 / 1153, 260 / 2048, 800 / 1153, 800 / 2048]);
    assert.notDeepEqual(grayLizard, admin.patterns["BLACK SNAKE"], "gray lizard is the supplied material, not a dye of the old black atlas");
    const silverSnake = admin.patterns["SILVER SNAKE"];
    assert.ok(silverSnake, `${model}: the supplied silver snake must be available to administrators`);
    assert.deepEqual(Buffer.from(silverSnake.texture.split(",")[1], "base64"), sourcePhotos.get("material-silver-snake-photo.enc"));
    assert.equal(silverSnake.swatch, silverSnake.texture, "silver snake swatch and panels sample one original photograph");
    assert.deepEqual(silverSnake.sourceCrop, [302 / 590, 177 / 831, 72 / 590, 72 / 831]);
    for (const name of ["NATURAL SNAKE", "BLACK SNAKE", "GRAY LIZARD"])
      assert.notDeepEqual(silverSnake, admin.patterns[name], "silver snake must not alias a different material's topology");
    const mintGoldPearl = admin.patterns["MINT GOLD PEARL"];
    assert.ok(mintGoldPearl, `${model}: mint gold pearl must be available to administrators`);
    assert.deepEqual(Buffer.from(mintGoldPearl.texture.split(",")[1], "base64"), sourcePhotos.get("material-mint-gold-pearl-photo.enc"));
    assert.equal(mintGoldPearl.swatch, mintGoldPearl.texture, "mint gold pearl swatch and panels sample the user's original photograph");
    const mintCrop = (await load("mint-gold-pearl-material")).MINT_GOLD_PEARL_CROP;
    assert.deepEqual(mintGoldPearl.sourceCrop, mintCrop);
    assert.ok(mintCrop.every(value => Number.isFinite(value) && value >= 0 && value <= 1));
    assert.ok(mintCrop[2] > 0 && mintCrop[3] > 0 && mintCrop[0] + mintCrop[2] <= 1 && mintCrop[1] + mintCrop[3] <= 1);
    for (const name of ["NATURAL SNAKE", "BLACK SNAKE", "GRAY LIZARD", "SILVER SNAKE", "PINK GOLD"])
      assert.notDeepEqual(mintGoldPearl, admin.patterns[name], "mint gold pearl must retain its own photographed topology");
    const wineCrocodile = admin.patterns["WINE CROCODILE"];
    assert.ok(wineCrocodile, `${model}: wine crocodile must be available to administrators`);
    assert.equal(Buffer.from(wineCrocodile.texture.split(",")[1], "base64").toString(), "fixture:material-wine-crocodile-atlas.enc");
    assert.equal(wineCrocodile.swatch, wineCrocodile.texture, "wine crocodile swatch and panels sample the corrected heterogeneous atlas");
    const wineCrop = (await load("wine-crocodile-material")).WINE_CROCODILE_CROP;
    assert.deepEqual(wineCrocodile.sourceCrop, wineCrop);
    assert.deepEqual(wineCrop, [0, 0, 1, 1], "all three shape families require the whole atlas, not the rejected small crop");
    assert.ok(wineCrop.every(value => Number.isFinite(value) && value >= 0 && value <= 1));
    assert.ok(wineCrop[2] > 0 && wineCrop[3] > 0 && wineCrop[0] + wineCrop[2] <= 1 && wineCrop[1] + wineCrop[3] <= 1);
    for (const name of ["NATURAL SNAKE", "BLACK SNAKE", "GRAY LIZARD", "SILVER SNAKE", "MINT GOLD PEARL"])
      assert.notDeepEqual(wineCrocodile, admin.patterns[name], "wine crocodile must retain its independent mixed-shape scale topology");
    const compactAdmin = await payload({ audience: "admin", token: "fixture-admin", model, compact: true });
    assert.equal(compactAdmin.patternSources.length, 22, "each private hide uses its own source; existing dye families still share theirs");
    assert.equal(Object.keys(compactAdmin.patternRefs).length, 57);
    assert.deepEqual(codec.expandPatternAssets(compactAdmin), admin.patterns);
    assert.deepEqual(compactAdmin.layers, admin.layers); assert.equal(compactAdmin.swatch, admin.swatch);
    const expanded = codec.expandPatternAssets(compactAdmin);
    assert.deepEqual(expanded["BLUE LEOPARD"], blueLeopard, "compact delivery preserves the private satin texture and swatch");
    assert.deepEqual(expanded["FLOWER D"], flowerD, "compact delivery preserves the tropical photograph and source crop");
    assert.deepEqual(expanded["IVORY ORNAMENT"], ornament, "compact delivery preserves the exact hand-free source crop");
    assert.deepEqual(expanded["GRAY LIZARD"], grayLizard, "compact delivery preserves the mixed-shape gray source and its crop");
    assert.deepEqual(expanded["SILVER SNAKE"], silverSnake, "compact delivery preserves the silver snake photograph and source crop");
    assert.deepEqual(expanded["MINT GOLD PEARL"], mintGoldPearl, "compact delivery preserves mint gold pearl and its source crop");
    assert.deepEqual(expanded["WINE CROCODILE"], wineCrocodile, "compact delivery preserves wine crocodile and its source crop");
    for (const name of lizardNames)
      assert.equal(expanded[name], expanded["BLACK SNAKE"], "all nine lizard colors share one decoded atlas object");
    assert.equal(expanded["MATTE RED"], expanded["MATTE BLACK"]);
    for (const name of policy.PUBLIC_SPECIAL_PATTERNS) {
      const customer = released.patterns[name], owner = admin.patterns[name];
      if (!croppedPhotos.includes(name)) { assert.deepEqual(customer, owner); continue; }
      assert.ok(owner.sourceCrop);
      assert.match(customer.texture, /^data:image\/png;base64,/);
      assert.equal(customer.sourceCrop, undefined);
      assert.equal(customer.swatch, customer.texture);
      assert.notEqual(customer.texture, owner.texture);
      const png = Buffer.from(customer.texture.split(",")[1], "base64");
      assert.equal(png.readUInt32BE(16), Math.max(1, Math.round(owner.sourceCrop[2] * 48)));
      assert.equal(png.readUInt32BE(20), Math.max(1, Math.round(owner.sourceCrop[3] * 64)));
    }
    for (const name of ["FLOWER D", "GRAY CAMO", "WOODLAND CAMO", "BLUE LEOPARD", ...withheld]) {
      if (patterns.SPECIAL_PATTERNS.some(pattern => pattern.name === name)) assert.ok(admin.patterns[name], `${name} should be in the authenticated studio only`);
    }
  }
  const withPrivatePhotos = await payload({ audience: "admin" });
  const priorReleasedPatterns = (await payload({ audience: "public" })).patterns;
  const expectOnlyPhotosUnavailable = async unavailable => {
    const releasedExpected = Object.fromEntries(Object.entries(priorReleasedPatterns).filter(([name]) => !unavailable.includes(name)));
    const expected = Object.fromEntries(Object.entries(withPrivatePhotos.patterns).filter(([name]) => !unavailable.includes(name)));
    for (const model of ["high", "mid"]) {
      const fullCatalog = await payload({ token: "fixture-admin", audience: "admin", model, compact: true });
      assert.deepEqual(codec.expandPatternAssets(fullCatalog), expected, "a failed photo must not affect unrelated administrator materials");
      assert.ok(fullCatalog.swatch); assert.ok(Object.keys(fullCatalog.layers).length, "FLOWER A remains available to the administrator");
      const customerLink = await payload({ token: undefined, shareToken, model, compact: true });
      assert.deepEqual(codec.expandPatternAssets(customerLink), releasedExpected);
      const released = await payload({ audience: "public", model });
      assertPublic(released, unavailable);
      assert.deepEqual(released.patterns, releasedExpected, "asset failures remove only affected materials while preserving customer restrictions");
    }
  };
  // A new private material cannot take an established catalog down if either
  // its independent key or one half of the texture/swatch pair is unavailable.
  for (const value of [undefined, "invalid", randomBytes(32).toString("base64")]) {
    if (value === undefined) delete process.env.SIMULATOR_BLUE_LEOPARD_KEY;
    else process.env.SIMULATOR_BLUE_LEOPARD_KEY = value;
    await expectOnlyPhotosUnavailable(["BLUE LEOPARD"]);
  }
  process.env.SIMULATOR_BLUE_LEOPARD_KEY = keys[9].toString("base64");
  for (const suffix of ["", "-swatch"]) {
    const path = `./special-assets/material-blue-leopard${suffix}.enc`;
    const ciphertext = encrypted[path];
    delete encrypted[path];
    await expectOnlyPhotosUnavailable(["BLUE LEOPARD"]);
    const damaged = Buffer.from(ciphertext, "base64");
    damaged[damaged.length - 1] ^= 1;
    encrypted[path] = damaged.toString("base64");
    await expectOnlyPhotosUnavailable(["BLUE LEOPARD"]);
    encrypted[path] = ciphertext;
  }
  assert.deepEqual((await payload({ audience: "admin" })).patterns, withPrivatePhotos.patterns);
  console.log("PASS BLUE LEOPARD administrator availability, public exclusion and isolated key/pair failures on both models");
  // Damage in one texture/swatch must not substitute or disable the other hide.
  for (const [keyName, unavailable] of [
    ["SIMULATOR_PHOTO_HIDES_KEY", ["NAVY CRACK", "REAL CROCODILE"]],
    ["SIMULATOR_WHITE_PYTHON_KEY", ["WHITE PYTHON"]],
  ]) {
    const valid = process.env[keyName];
    for (const value of [undefined, "invalid", randomBytes(32).toString("base64")]) {
      if (value === undefined) delete process.env[keyName];
      else process.env[keyName] = value;
      await expectOnlyPhotosUnavailable(unavailable);
    }
    process.env[keyName] = valid;
  }
  for (const [name, slug] of Object.entries(photoHides)) {
    for (const suffix of ["", "-swatch"]) {
      const path = `./special-assets/material-${slug}${suffix}.enc`;
      const ciphertext = encrypted[path];
      delete encrypted[path];
      await expectOnlyPhotosUnavailable([name]);
      const damaged = Buffer.from(ciphertext, "base64");
      damaged[damaged.length - 1] ^= 1;
      encrypted[path] = damaged.toString("base64");
      await expectOnlyPhotosUnavailable([name]);
      encrypted[path] = ciphertext;
    }
  }
  assert.deepEqual((await payload({ audience: "admin" })).patterns, withPrivatePhotos.patterns);
  console.log("PASS photo hides: identical released and admin textures; wrong key and independently missing/damaged texture or swatch fail closed for both models");
  const photographicMaterials = ["IVORY ORNAMENT", "GRAY LIZARD", "SILVER SNAKE", "MINT GOLD PEARL", "WINE CROCODILE"];
  delete process.env.SIMULATOR_IVORY_ORNAMENT_KEY;
  await expectOnlyPhotosUnavailable(photographicMaterials);
  process.env.SIMULATOR_IVORY_ORNAMENT_KEY = "invalid";
  await expectOnlyPhotosUnavailable(photographicMaterials);
  process.env.SIMULATOR_IVORY_ORNAMENT_KEY = randomBytes(32).toString("base64");
  await expectOnlyPhotosUnavailable(photographicMaterials);
  process.env.SIMULATOR_IVORY_ORNAMENT_KEY = keys[7].toString("base64");
  delete process.env.SIMULATOR_FLOWER_D_KEY;
  await expectOnlyPhotosUnavailable(["FLOWER D"]);
  process.env.SIMULATOR_FLOWER_D_KEY = "invalid";
  await expectOnlyPhotosUnavailable(["FLOWER D"]);
  process.env.SIMULATOR_FLOWER_D_KEY = randomBytes(32).toString("base64");
  await expectOnlyPhotosUnavailable(["FLOWER D"]);
  process.env.SIMULATOR_FLOWER_D_KEY = keys[8].toString("base64");
  for (const [name, file] of [["IVORY ORNAMENT", "ivory-ornament"], ["GRAY LIZARD", "gray-lizard"], ["SILVER SNAKE", "silver-snake"], ["MINT GOLD PEARL", "mint-gold-pearl"], ["WINE CROCODILE", "wine-crocodile"], ["FLOWER D", "flower-d"]]) {
    const path = file === "wine-crocodile" ? "./special-assets/material-wine-crocodile-atlas.enc"
      : `./special-assets/material-${file}-photo.enc`;
    const ciphertext = encrypted[path];
    delete encrypted[path];
    await expectOnlyPhotosUnavailable([name]);
    const damaged = Buffer.from(ciphertext, "base64");
    damaged[damaged.length - 1] ^= 1;
    encrypted[path] = damaged.toString("base64");
    await expectOnlyPhotosUnavailable([name]);
    encrypted[path] = ciphertext;
  }
  const rejectedPhotoPath = "./special-assets/material-wine-crocodile-photo.enc";
  const retainedReference = encrypted[rejectedPhotoPath];
  delete encrypted[rejectedPhotoPath];
  assert.deepEqual((await payload({ audience: "admin" })).patterns, withPrivatePhotos.patterns, "retained original photo is provenance only; never a fallback to the rejected crop");
  encrypted[rejectedPhotoPath] = retainedReference;
  assert.deepEqual((await payload({ audience: "admin" })).patterns, withPrivatePhotos.patterns);
  console.log("PASS private photos including FLOWER D, compact crops, independent key failures and per-source missing/corrupt isolation for both catalogs and models");
  const malformed = codec.expandPatternAssets({ patternSources: [{ texture: "source", swatch: "swatch" }], patternRefs: { "RED LIZARD": 0, "BLUE LIZARD": -1, "GREEN LIZARD": 10, "NAVY LIZARD": "0" } });
  assert.deepEqual(Object.keys(malformed), ["RED LIZARD"]);
  console.log("PASS legacy/compact round-trip, 44 public references in 16 sources, one shared lizard atlas, admin private catalog and invalid-reference rejection");
  const cropped = { "FLOWER B": { texture: "same", swatch: "same", sourceCrop: [0, 0, 0.5, 0.5] }, "FLOWER C": { texture: "same", swatch: "same", sourceCrop: [0.5, 0.5, 0.5, 0.5] } };
  assert.deepEqual(codec.expandPatternAssets(codec.compactPatternAssets(cropped)), cropped, "distinct source crops must not share an alias");
  delete process.env.SIMULATOR_SILVER_WEAVE_PHOTO_KEY;
  assert.equal((await payload({ audience: "public" })).patterns["SILVER WEAVE"], undefined);
  const fallbackWeave = (await payload({ audience: "admin" })).patterns["SILVER WEAVE"];
  assert.equal(fallbackWeave.sourceCrop, undefined);
  assert.equal(Buffer.from(fallbackWeave.texture.split(",")[1], "base64").toString(), "fixture:material-reference-silver-weave.enc");
  process.env.SIMULATOR_SILVER_WEAVE_PHOTO_KEY = keys[4].toString("base64");
  console.log("PASS original-photo selection/crop, independent aliases and prior-source fallback");
  const preferredCatalog = (await payload({ audience: "public" })).patterns;
  // The preferred atlas must not depend on the retired reference keys. In
  // particular, colored lizards must not silently fall back while black works.
  delete process.env.SIMULATOR_BLACK_LIZARD_20261023_KEY;
  delete process.env.SIMULATOR_REFERENCE_MATERIALS_20261021_KEY;
  for (const model of ["high", "mid"]) {
    const independent = await payload({ audience: "public", model, compact: true });
    const expanded = codec.expandPatternAssets(independent);
    assertPublic({ ...independent, patterns: expanded });
    for (const name of keptLizards) assert.deepEqual(expanded[name], preferredCatalog[name]);
    const admin = await payload({ audience: "admin", model, compact: true });
    const adminPatterns = codec.expandPatternAssets(admin);
    for (const name of lizardNames) assert.deepEqual(adminPatterns[name], preferredCatalog["BLACK SNAKE"]);
  }
  process.env.SIMULATOR_BLACK_LIZARD_20261023_KEY = keys[5].toString("base64");
  process.env.SIMULATOR_REFERENCE_MATERIALS_20261021_KEY = keys[3].toString("base64");
  console.log("PASS preferred lizard family remains available without either older reference key");
  const expectPlatesFallback = async () => {
    const result = await payload({ audience: "public", compact: true });
    assert.equal(result.patternSources.length, 17);
    const expanded = codec.expandPatternAssets(result);
    assertPublic({ ...result, patterns: expanded });
    assert.equal(Buffer.from(expanded["BLACK SNAKE"].texture.split(",")[1], "base64").toString(), "fixture:material-black-lizard-20261023.enc");
    assert.equal(Buffer.from(expanded["BLACK SNAKE"].swatch.split(",")[1], "base64").toString(), "fixture:material-black-lizard-20261023-swatch.enc");
    assert.notEqual(expanded["BLACK SNAKE"], expanded["WHITE SNAKE"]);
    const white = expanded["WHITE SNAKE"];
    assert.equal(Buffer.from(white.texture.split(",")[1], "base64").toString(), "fixture:material-reference-lizard.enc");
    assert.equal(Buffer.from(white.swatch.split(",")[1], "base64").toString(), "fixture:material-reference-lizard-swatch.enc");
    for (const name of policy.PUBLIC_SPECIAL_PATTERNS) {
      if (!lizardNames.includes(name)) assert.deepEqual(expanded[name], preferredCatalog[name], `${name} must not change with the lizard atlas`);
    }
    for (const model of ["high", "mid"]) {
      const admin = await payload({ audience: "admin", token: "fixture-admin", model, compact: true });
      const adminPatterns = codec.expandPatternAssets(admin);
      for (const name of keptLizards) assert.deepEqual(adminPatterns[name], expanded[name], name + " fallback must match for admin and public");
      for (const name of lizardNames.filter(n => n !== "BLACK SNAKE")) assert.equal(adminPatterns[name], adminPatterns["WHITE SNAKE"], name + " retains its original fallback texture in admin");
    }
  };
  delete process.env.SIMULATOR_BLACK_LIZARD_PLATES_KEY;
  await expectPlatesFallback();
  process.env.SIMULATOR_BLACK_LIZARD_PLATES_KEY = "invalid";
  await expectPlatesFallback();
  process.env.SIMULATOR_BLACK_LIZARD_PLATES_KEY = randomBytes(32).toString("base64");
  await expectPlatesFallback();
  process.env.SIMULATOR_BLACK_LIZARD_PLATES_KEY = keys[6].toString("base64");
  for (const suffix of ["", "-swatch"]) {
    const filename = `./special-assets/material-black-lizard-plates${suffix}.enc`;
    const ciphertext = encrypted[filename];
    delete encrypted[filename];
    await expectPlatesFallback();
    const damaged = Buffer.from(ciphertext, "base64");
    damaged[damaged.length - 1] ^= 1;
    encrypted[filename] = damaged.toString("base64");
    await expectPlatesFallback();
    encrypted[filename] = ciphertext;
  }
  assert.deepEqual((await payload({ audience: "public" })).patterns, preferredCatalog);
  console.log("PASS all nine admin lizards and the two customer lizards prefer the elongated atlas; missing/invalid keys and damaged pairs fall back on both models");
  // Exercise the existing fallback chain independently of the new preferred
  // source, so it cannot mask a regression in an older deployment's key setup.
  delete process.env.SIMULATOR_BLACK_LIZARD_PLATES_KEY;
  await expectPlatesFallback();
  const independentCatalog = (await payload({ audience: "public" })).patterns;
  const expectBlackFallback = async () => {
    const result = await payload({ audience: "public", compact: true });
    assert.equal(result.patternSources.length, 16);
    const expanded = codec.expandPatternAssets(result);
    assertPublic({ ...result, patterns: expanded });
    assert.equal(expanded["BLACK SNAKE"], expanded["WHITE SNAKE"]);
    assert.equal(Buffer.from(expanded["BLACK SNAKE"].texture.split(",")[1], "base64").toString(), "fixture:material-reference-lizard.enc");
    for (const name of policy.PUBLIC_SPECIAL_PATTERNS) {
      if (name !== "BLACK SNAKE") assert.deepEqual(expanded[name], independentCatalog[name], `${name} must not change with the independent black source`);
    }
  };
  delete process.env.SIMULATOR_BLACK_LIZARD_20261023_KEY;
  await expectBlackFallback();
  process.env.SIMULATOR_BLACK_LIZARD_20261023_KEY = "invalid";
  await expectBlackFallback();
  process.env.SIMULATOR_BLACK_LIZARD_20261023_KEY = randomBytes(32).toString("base64");
  await expectBlackFallback();
  process.env.SIMULATOR_BLACK_LIZARD_20261023_KEY = keys[5].toString("base64");
  for (const suffix of ["", "-swatch"]) {
    const filename = `./special-assets/material-black-lizard-20261023${suffix}.enc`;
    const ciphertext = encrypted[filename];
    delete encrypted[filename];
    await expectBlackFallback();
    const damaged = Buffer.from(ciphertext, "base64");
    damaged[damaged.length - 1] ^= 1;
    encrypted[filename] = damaged.toString("base64");
    await expectBlackFallback();
    encrypted[filename] = ciphertext;
  }
  assert.deepEqual((await payload({ audience: "public" })).patterns, independentCatalog);
  console.log("PASS independent black source missing/invalid key and missing/damaged pair fall back without changing other materials");
  // Removing FLOWER A's key and cipher must not affect a customer response.
  delete process.env.SIMULATOR_SPECIAL_ASSET_KEY;
  for (const name of Object.keys(encrypted)) if (!name.includes("/material-")) delete encrypted[name];
  assertPublic(await payload({ audience: "public" }));
  assertPublic(await payload({ audience: "public", admin: true, material: "FLOWER A" }));
  console.log("PASS public payload never depends on or exposes FLOWER A ciphertext");
  for (const audience of [undefined, "public", "admin", "ADMIN"]) {
    for (const token of [undefined, "", "forged"]) {
      if (audience === "public" && token === undefined) continue;
      for (const action of ["ping", "assets"]) {
        for (const material of ["FLOWER D", "MINT GOLD PEARL", "WINE CROCODILE", "BLUE LEOPARD", ...hideNames]) {
          const denied = await call({ audience, token, action, model: "high", admin: true, material });
          assert.equal(denied.status, 401, `${audience ?? "default"} ${action}/${material} rejects missing/forged credentials`);
          assert.equal(denied.headers.get("cache-control"), "no-store");
          assert.deepEqual(await denied.json(), { error: "AUTH" });
        }
      }
    }
  }
  assert.equal((await call({ token: "fixture-admin", audience: "public", action: "assets", model: "../secret" })).status, 400);
  assert.equal((await call({ token: "fixture-admin", audience: "public", action: "publish", model: "high" })).status, 400);
  assert.equal((await call({ token: "fixture-admin", audience: "public", action: "ping" })).status, 200);
  console.log("PASS only explicitly public requests receive released assets anonymously; invalid credentials and privileged requests are denied");
  delete process.env.SIMULATOR_REFERENCE_MATERIALS_20261021_KEY;
  const noSharedReference = await payload({ audience: "public" });
  assertPublic(noSharedReference);
  assert.deepEqual(noSharedReference.patterns["BLACK SNAKE"], independentCatalog["BLACK SNAKE"]);
  process.env.SIMULATOR_REFERENCE_MATERIALS_20261021_KEY = randomBytes(32).toString("base64");
  const invalidSharedReference = await payload({ audience: "public" });
  assertPublic(invalidSharedReference);
  assert.deepEqual(invalidSharedReference.patterns["BLACK SNAKE"], independentCatalog["BLACK SNAKE"]);
  delete process.env.SIMULATOR_BLACK_LIZARD_20261023_KEY;
  const legacyBlack = await payload({ audience: "public" });
  assertPublic(legacyBlack);
  assert.equal(Buffer.from(legacyBlack.patterns["BLACK SNAKE"].texture.split(",")[1], "base64").toString(), "fixture:material-black-snake.enc");
  console.log("PASS missing or invalid optional reference key retains the released catalog");
} finally {
  for (const name of keyNames) delete process.env[name];
  delete process.env.SIMULATOR_SPECIAL_SHARE_TOKEN;
}
