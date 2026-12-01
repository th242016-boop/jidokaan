# Released simulator catalog — 2026-10-21

**2026-12-01 — customer color availability.** AQUA is no longer selectable in
either customer studio (basic or Special, high or mid). MINT remains available.
The authenticated administrator studio keeps AQUA. A prior AQUA draft opens
with affected panels white on customer screens; linked trim follows its usual
rule. This does not rewrite the source draft, existing cart lines, or orders.

**2026-11-30 — current 2D Special catalog.** Customers and recipients of the
customer share link can select 44 pattern/finish IDs. GRAY LIZARD, SILVER SNAKE,
MINT GOLD PEARL, WINE CROCODILE, NAVY CRACK, REAL CROCODILE, WHITE PYTHON and
IVORY ORNAMENT now appear on both shoe models. MICRO HOUNDSTOOTH is still
available in the 57-option administrator studio, but is excluded from the
customer and share-link catalogs. WHITE PYTHON is distinct from WHITE LIZARD
(internal ID WHITE SNAKE). SILVER SNAKE is distinct from the still-private
SILVER WEAVE. Ordinary custom, enamel colors and pricing have not changed.


**2026-11-29 — previous 2D customer catalog.** The customer Special studio
(`/special`, including the existing customer share link) has 37 published
pattern/finish IDs. It omits `SILVER WEAVE` and the red, orange, yellow, green,
blue, navy and purple lizard variants. Black and white lizard remain available;
their legacy IDs are `BLACK SNAKE` and `WHITE SNAKE`. The other snake patterns
are a separate family. The customer enamel palette adds one solid:
`NEON YELLOW-LIME` (형광 옐로라임). Like other leather enamels it applies to
B–J on high-cut and B–F/H–J on mid-cut; mesh, laces, sole and beads are separate.
The administrator studio includes the same fluorescent enamel, keeps ivory, and
retains all eight removed patterns. Customer additions must also be available
to the administrator; removing a customer option leaves the administrator
catalog intact. The regular simulator, prices and ordering flow are unchanged.
The earlier release notes follow.

> Superseded on 2026-11-03: Special is administrator-only again. The button is
> hidden until the existing admin session is verified, and every API request
> requires that session, including `audience: "public"`. The subset policy and
> all material assets remain intact; the release notes below are historical.

The owner authorized the current Special materials for customers, with FLOWER A excluded. Customers can open Special on both high- and mid-cut models, choose the released textures, mesh/lace colors and existing high-cut bead options, reset the current design, and save a rendered JPEG. The ordinary cart/checkout is unchanged. Special remains a design-preview/save workflow; it never submits its ordinary backing colors as if they were the chosen Special materials.

## Audience boundary

- `src/lib/simulator-catalog.ts` contains an explicit list of the 45 approved pattern/finish IDs. New entries in `SPECIAL_PATTERNS` are private by default until deliberately added to this list.
- The existing POST `/api/simulator-special` supports an explicit `audience: "public"` operation. It returns only the approved pattern assets, an empty `layers` object, and no FLOWER A `swatch`.
- Public filtering occurs before decoding assets, so public requests never require or decode the FLOWER A key/layers. A public request with an extra `admin` flag or forged token still receives only the public catalog.
- `audience: "admin"` or the legacy request without an audience retains the existing session validation. A fabricated client flag or token does not grant access.
- FLOWER A, GRAY CAMO and WOODLAND CAMO are available only in a successfully authenticated administrator catalog. The two new camouflage materials are not in the release list.
- An audience change or logout clears private decoded assets and Special drafts. Ordinary color drafts and cart state remain separate. Material choices are filtered in the UI and checked again when selected.
- Responses retain `no-store`; this change does not create a shared cache of administrator assets.

## Verification

`node scripts/public-simulator-catalog-smoke.mjs` runs the real handler and catalog policy against fresh in-memory ciphertext and a fake local authentication boundary. It checks the 45-name release set, absent private assets, public operation without the FLOWER A key, forged/malformed requests, and fallback when the optional reference-material key is absent or invalid. It uses no production session, credentials or database.

`scripts/public-simulator-browser-smoke.mjs` exercises a local production build with mocked public/admin responses: public high/mid selection, JPEG save, reset, ordinary draft isolation, private administrator options, logout and invalid-token fallback. Its camouflage stand-ins verify state/access behavior only; visual material acceptance is checked separately against the supplied reference photographs.

## Compact texture transport

The new client requests `compact: true` for assets. The server first filters and decrypts the authorized catalog, then transmits unique `patternSources` plus named numeric `patternRefs`. The 45 released choices use 10 unique source pairs; aliases such as nine lizard colors and twelve matte colors do not repeat large images in the JSON response. The client expands these references back to the renderer's existing `patterns` map while retaining shared object identity. Requests without the explicit boolean opt-in keep the original response shape. The decoder also accepts that legacy shape for backward compatibility.

The API smoke test verifies legacy/compact equality, publication boundaries in both forms, private administrator options, alias identity, and rejection of invalid reference indexes. The browser smoke test returns the actual compact wire format rather than an already-expanded mock.

## Integrated local result

The 2026-10-21 Node-server production build and TypeScript check passed. The browser smoke test ran against that build with the exact packaged 47-material fixture: all public/admin selection, JPEG export, reset, ordinary-draft isolation, logout and forged-token checks passed, with no browser page errors. The local server used a temporary working directory and no production database or administrator session. These checks do not assert that production has been deployed.
