import { createDecipheriv } from "node:crypto";
import { assertSession, AUTH_HEADERS } from "./admin-auth.server";
import { guardResponse, limitRequests, readBoundedJson } from "./request-guard.server";
import { isSimulatorShareToken, simulatorShareUrl } from "./simulator-share.server";
import { flowerPartsFor } from "./simulator-special";
import { SPECIAL_PATTERNS, isMetallicPattern, type SpecialPatternAssets } from "./special-patterns";
import { finishFor } from "./special-finishes";
import { snakeMaterialFor } from "./snake-materials";
import { isLizardPattern, isNeutralLizard, NEUTRAL_LIZARD_SURFACE } from "./lizard-materials";
import { camouflageMaterialFor } from "./camouflage-materials";
import { isPublicSpecialPattern, type SimulatorAudience } from "./simulator-catalog";
import { compactPatternAssets } from "./pattern-asset-wire";
import { photoHideFor } from "./photo-hide-materials";
import { SILVER_SNAKE_CROP } from "./silver-snake-material";
import { MINT_GOLD_PEARL_CROP } from "./mint-gold-pearl-material";
import { WINE_CROCODILE_CROP } from "./wine-crocodile-material";
import { FLOWER_D_CROP } from "./flower-d-material";

// Encrypted source assets are safe to keep in the public repository. Only the server
// has the key; nothing here belongs in public/ or in a client-side import.
const encrypted = import.meta.glob<string>("./special-assets/*.enc", {
  query: "?raw", import: "default", eager: true,
});

function image(name: string, keyName = "SIMULATOR_SPECIAL_ASSET_KEY", mime = "image/png") {
  const key = Buffer.from(process.env[keyName] ?? "", "base64");
  if (key.length !== 32) throw new Error("SPECIAL_UNAVAILABLE");
  const value = encrypted[`./special-assets/${name}.enc`];
  if (!value) throw new Error("SPECIAL_UNAVAILABLE");
  const bytes = Buffer.from(value, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  decipher.setAuthTag(bytes.subarray(12, 28));
  const png = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
  return `data:${mime};base64,${png.toString("base64")}`;
}

function patternAssets(audience: SimulatorAudience): SpecialPatternAssets {
  // Filter before reading or decrypting the owner’s unpublished materials.
  const visiblePatterns = SPECIAL_PATTERNS.filter(({ name }) => audience === "admin" || isPublicSpecialPattern(name));
  if (!process.env.SIMULATOR_SPECIAL_PATTERN_KEY) return {};
  const patterns: SpecialPatternAssets = {};
  const decoded = new Map<string, { texture: string; swatch: string }>();
  const referenceKey = "SIMULATOR_REFERENCE_MATERIALS_20261021_KEY";
  const blackLizardKey = "SIMULATOR_BLACK_LIZARD_20261023_KEY";
  const blackLizardPlatesKey = "SIMULATOR_BLACK_LIZARD_PLATES_KEY";
  const pair = (file: string, key: string, mime = "image/jpeg") => {
    const id = `${key}:${file}`;
    if (!decoded.has(id)) decoded.set(id, {
      texture: image(`material-${file}`, key, mime),
      swatch: image(`material-${file}-swatch`, key, mime),
    });
    return decoded.get(id)!;
  };
  let neutralRelief: string | undefined;
  for (const { name } of visiblePatterns) {
    if (isNeutralLizard(name) && process.env.SIMULATOR_LIZARD_RELIEF_V2_KEY) {
      try {
        neutralRelief ??= image("material-neutral-lizard-relief-v2", "SIMULATOR_LIZARD_RELIEF_V2_KEY", "image/webp");
        patterns[name] = {texture: neutralRelief, swatch: neutralRelief, surface: NEUTRAL_LIZARD_SURFACE};
        continue;
      } catch { console.error("Neutral lizard relief unavailable"); }
    }
    const hide = photoHideFor(name);
    if (hide) {
      const key = hide.name === "WHITE PYTHON" ? "SIMULATOR_WHITE_PYTHON_KEY" : "SIMULATOR_PHOTO_HIDES_KEY";
      if (audience === "admin" && process.env[key]) {
        try { patterns[name] = pair(hide.file, key, "image/webp"); }
        catch { console.error(`Private photograph unavailable: ${name}`); }
      }
      continue;
    }
    if (name === "BLUE LEOPARD") {
      if (audience === "admin" && process.env.SIMULATOR_BLUE_LEOPARD_KEY) {
        try { patterns[name] = pair("blue-leopard", "SIMULATOR_BLUE_LEOPARD_KEY"); }
        catch { console.error("BLUE LEOPARD texture unavailable"); }
      }
      continue;
    }
    if (name === "FLOWER D") {
      if (audience === "admin" && process.env.SIMULATOR_FLOWER_D_KEY) {
        try {
          const photo = image("material-flower-d-photo", "SIMULATOR_FLOWER_D_KEY", "image/jpeg");
          patterns[name] = { texture: photo, swatch: photo, sourceCrop: FLOWER_D_CROP };
        } catch { console.error("FLOWER D photograph unavailable"); }
      }
      continue;
    }
    if (name === "WINE CROCODILE") {
      if (audience === "admin" && process.env.SIMULATOR_IVORY_ORNAMENT_KEY) {
        try {
          const photo = image("material-wine-crocodile-atlas", "SIMULATOR_IVORY_ORNAMENT_KEY", "image/jpeg");
          patterns[name] = { texture: photo, swatch: photo, sourceCrop: WINE_CROCODILE_CROP };
        } catch { console.error("WINE CROCODILE atlas unavailable"); }
      }
      continue;
    }
    if (name === "MINT GOLD PEARL") {
      if (audience === "admin" && process.env.SIMULATOR_IVORY_ORNAMENT_KEY) {
        try {
          const photo = image("material-mint-gold-pearl-photo", "SIMULATOR_IVORY_ORNAMENT_KEY", "image/jpeg");
          patterns[name] = { texture: photo, swatch: photo, sourceCrop: MINT_GOLD_PEARL_CROP };
        } catch { console.error("MINT GOLD PEARL photograph unavailable"); }
      }
      continue;
    }
    if (name === "SILVER SNAKE") {
      if (audience === "admin" && process.env.SIMULATOR_IVORY_ORNAMENT_KEY) {
        try {
          const photo = image("material-silver-snake-photo", "SIMULATOR_IVORY_ORNAMENT_KEY", "image/jpeg");
          patterns[name] = { texture: photo, swatch: photo, sourceCrop: SILVER_SNAKE_CROP };
        } catch { console.error("SILVER SNAKE photograph unavailable"); }
      }
      continue;
    }
    if (name === "GRAY LIZARD") {
      // The existing private-photo key also protects this unmodified hide.
      // Do not alias it to the black lizard's dyed atlas or expose it publicly.
      if (audience === "admin" && process.env.SIMULATOR_IVORY_ORNAMENT_KEY) {
        try {
          const photo = image("material-gray-lizard-photo", "SIMULATOR_IVORY_ORNAMENT_KEY", "image/jpeg");
          patterns[name] = {
            texture: photo, swatch: photo,
            sourceCrop: [300 / 1153, 260 / 2048, 800 / 1153, 800 / 2048],
          };
        } catch { console.error("GRAY LIZARD photograph unavailable"); }
      }
      continue;
    }
    if (name === "IVORY ORNAMENT") {
      // Preserve the owner's photograph. Both the swatch and native panel
      // renderer sample the same hand-free material region; studio access only.
      if (audience === "admin" && process.env.SIMULATOR_IVORY_ORNAMENT_KEY) {
        try {
          const photo = image("material-ivory-ornament-photo", "SIMULATOR_IVORY_ORNAMENT_KEY", "image/jpeg");
          patterns[name] = {
            texture: photo, swatch: photo,
            sourceCrop: [180 / 832, 170 / 870, 360 / 832, 360 / 870],
          };
        } catch { console.error("IVORY ORNAMENT photograph unavailable"); }
      }
      continue;
    }
    if (isLizardPattern(name) && process.env[blackLizardPlatesKey]) {
      try {
        // Every lizard color uses the same shallow, elongated scale atlas.
        // Recoloring happens in the renderer; decode this complete pair once
        // and retain the existing per-family fallback paths below.
        patterns[name] = pair("black-lizard-plates", blackLizardPlatesKey);
        continue;
      } catch { console.error(`LIZARD scale reference unavailable: ${name}`); }
    }
    if (name === "BLACK SNAKE" && process.env[blackLizardKey]) {
      try {
        // Older deployments can fall back to the independent black source;
        // the remaining lizard colors fall back to their prior shared source.
        patterns[name] = pair("black-lizard-20261023", blackLizardKey);
        continue;
      } catch { console.error("Black LIZARD reference unavailable"); }
      // A missing or invalid independent source falls through to the prior
      // shared reference, then the established legacy source if necessary.
    }
    if (name === "SILVER WEAVE" && process.env.SIMULATOR_SILVER_WEAVE_PHOTO_KEY) {
      try {
        // Preserve the owner's original JPEG. Both the button and renderer
        // sample the same exposed leather, excluding the finger and plastic.
        const photo = image("material-silver-weave-photo", "SIMULATOR_SILVER_WEAVE_PHOTO_KEY", "image/jpeg");
        patterns[name] = {
          texture: photo, swatch: photo,
          sourceCrop: [230 / 484, 340 / 860, 140 / 484, 140 / 860],
        };
        continue;
      } catch { console.error("Original SILVER WEAVE photograph unavailable"); }
    }
    const camouflage = camouflageMaterialFor(name);
    const revised = isLizardPattern(name) ? "reference-lizard" : name === "SILVER WEAVE" ? "reference-silver-weave" : undefined;
    if (camouflage || revised) {
      if (process.env[referenceKey]) {
        try {
          patterns[name] = pair(camouflage?.assetKey ?? revised!, referenceKey);
          continue;
        } catch { console.error(`Reference material unavailable: ${name}`); }
      }
      // New private previews have no substitute. Established materials retain
      // their prior source if the independent reference key is not available.
      if (camouflage) continue;
    }
    const metallic = isMetallicPattern(name);
    const key = metallic ? "SIMULATOR_SPECIAL_METALLIC_KEY" : "SIMULATOR_SPECIAL_PATTERN_KEY";
    if (!process.env[key]) continue;
    const file = finishFor(name)?.assetKey ?? (snakeMaterialFor(name) ? "natural-snake" : isLizardPattern(name) ? "black-snake" : name.toLowerCase().replaceAll(" ", "-"));
    try { patterns[name] = pair(file, key); }
    catch { console.error(`Special material unavailable: ${name}`); }
  }
  return patterns;
}

// Both shoe models use the same released textures. Keep at most the compact and
// legacy public response bodies per production process; never cache studio data.
const publicResponses = new Map<boolean, Blob>();

export async function handleSpecialRequest(request: Request) {
  const json = (data: unknown, status = 200) => Response.json(data, { status, headers: AUTH_HEADERS });
  if (request.method !== "POST") return json({ error: "AUTH" }, 401);
  let body: { token?: unknown; shareToken?: unknown; action?: unknown; model?: unknown; audience?: unknown; compact?: unknown };
  try {
    limitRequests(request, "simulator");
    body = await readBoundedJson(request, 8192);
  } catch (error) {
    return guardResponse(error) ?? json({ error: "BAD_REQUEST" }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "BAD_REQUEST" }, 400);
  let audience: SimulatorAudience;
  if (Object.hasOwn(body, "shareToken")) {
    if (!isSimulatorShareToken(body.shareToken)) return json({ error: "AUTH" }, 401);
    audience = "public";
  } else if (body.audience === "public" && body.token === undefined) {
    audience = "public";
  } else {
    try { await assertSession(typeof body.token === "string" ? body.token : ""); }
    catch { return json({ error: "AUTH" }, 401); }
    audience = body.audience === "public" ? "public" : "admin";
  }
  if (body.action === "share-link") {
    if (audience !== "admin") return json({ error: "AUTH" }, 401);
    const url = simulatorShareUrl();
    return url ? json({ url }) : json({ error: "SHARE_UNAVAILABLE" }, 503);
  }
  if (body.action === "ping") return json({ ok: true, audience });
  if (body.action !== "assets" || (body.model !== "high" && body.model !== "mid")) {
    return json({ error: "BAD_REQUEST" }, 400);
  }
  try {
    const compact = body.compact === true;
    const cachePublic = audience === "public" && process.env.NODE_ENV === "production";
    const cached = cachePublic ? publicResponses.get(compact) : undefined;
    if (cached) return new Response(cached, { headers: AUTH_HEADERS });

    const patterns = patternAssets(audience);
    const data = {
      audience,
      ...(audience === "admin" ? {
        swatch: image("swatch"),
        layers: Object.fromEntries(flowerPartsFor(body.model).map(part => [part, image(part)])),
      } : { layers: {} }),
      ...(compact ? compactPatternAssets(patterns) : { patterns }),
    };
    if (cachePublic) {
      const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
      publicResponses.set(compact, blob);
      return new Response(blob, { headers: AUTH_HEADERS });
    }
    return json(data);
  } catch { return json({ error: "SPECIAL_UNAVAILABLE" }, 503); }
}
