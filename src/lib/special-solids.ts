import { colorByName, partsForModel, photoLayerFor, type BootModel, type ColorOpt, type PartId } from "./simulator-config";

// The owner can always select every released enamel; customers see a curated subset.
const STUDIO_SOLIDS = ["GRAY", "IVORY", "NEON YELLOW-LIME"] as const;
export type SpecialSolid = typeof STUDIO_SOLIDS[number];
const CUSTOMER_SOLIDS = ["GRAY", "NEON YELLOW-LIME"] as const satisfies readonly SpecialSolid[];
const colors: Record<SpecialSolid, ColorOpt> = {
  GRAY: colorByName("GRAY")!,
  // Warm cream from the jacket reference; neutral highlights remain white.
  IVORY: { name: "IVORY", color: "#f8edd9", isBright: true },
  "NEON YELLOW-LIME": { name: "NEON YELLOW-LIME", color: "#eaff06", isBright: true },
};
const solidNamesFor = (privateStudio: boolean): readonly SpecialSolid[] => privateStudio ? STUDIO_SOLIDS : CUSTOMER_SOLIDS;
export const isSpecialSolid = (name: string): name is SpecialSolid => Object.hasOwn(colors, name);
export const isSpecialSolidAvailable = (name: string, privateStudio: boolean): boolean =>
  isSpecialSolid(name) && solidNamesFor(privateStudio).includes(name);
export const isPublicSpecialSolid = (name: string): boolean => isSpecialSolidAvailable(name, false);
export const specialSolidColorsFor = (privateStudio: boolean): ColorOpt[] => solidNamesFor(privateStudio).map(name => colors[name]);
export const SPECIAL_SOLID_COLORS = specialSolidColorsFor(true);
export const specialSolidPartsFor = (model: BootModel): PartId[] =>
  partsForModel({ model }).filter(part => part.type === "full" && part.id !== "l").map(part => part.id);
type PartLayers = Partial<Record<PartId, string>>;
export type SpecialSolidLayers = Partial<Record<SpecialSolid, PartLayers>>;
const PATENT_RGB: Record<SpecialSolid, readonly [number, number, number]> = {
  GRAY: [122, 125, 132],
  IVORY: [248, 237, 217],
  // Reference enamel: (R-B)/(G-B) ≈ 0.915 once white reflections are removed.
  "NEON YELLOW-LIME": [234, 255, 6],
};

/** Preserve the source's exact alpha, shading, stitching and specular highlights.
 * In a red material photo, the neutral component is the reflected light; the
 * remaining red chroma is diffuse material color. Recolor only that component.
 * This is deliberately different from the matte mesh renderer.
 */
export function renderSolidPatent(source: ImageData, color: SpecialSolid): ImageData {
  const result = new ImageData(new Uint8ClampedArray(source.data), source.width, source.height);
  const pigment = PATENT_RGB[color];
  for (let i = 0; i < result.data.length; i += 4) {
    if (!source.data[i + 3]) continue;
    const neutral = Math.min(source.data[i], source.data[i + 1], source.data[i + 2]);
    let diffuse = Math.max(0, source.data[i] - neutral);
    if ((color === "IVORY" || color === "NEON YELLOW-LIME") && diffuse > 0) {
      // Light and fluorescent pigments return more diffuse light than the red dye.
      // Lift its midtones without tinting neutral reflections or opening the
      // deepest seam shadows. The GRAY transfer remains byte-for-byte intact.
      const capacity = 255 - neutral;
      const shade = diffuse / capacity;
      const shoulder = Math.max(0, Math.min(1, (shade - 0.15) / 0.35));
      const weight = shoulder * shoulder * (3 - 2 * shoulder);
      diffuse += (capacity * Math.pow(shade, color === "IVORY" ? 0.62 : 0.85) - diffuse) * weight;
    }
    for (let c = 0; c < 3; c++) result.data[i + c] = Math.round(neutral + diffuse * pigment[c] / 255);
  }
  return result;
}

export function renderGrayPatent(source: ImageData): ImageData {
  return renderSolidPatent(source, "GRAY");
}

// Cache encoded layers by dye and source for both studios rather than decoded images.
const layerCache = new Map<string, Promise<string>>();
export function loadSolidPatent(url: string, color: SpecialSolid): Promise<string> {
  const key = `${color}:${url}`;
  const cached = layerCache.get(key);
  if (cached) return cached;
  const pending = (async () => {
    const image = new Image();
    const canvas = document.createElement("canvas");
    try {
      image.src = url;
      await image.decode();
      if (image.naturalWidth !== 1424 || image.naturalHeight !== 1392) throw new Error("SPECIAL_SOLID_SIZE");
      canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("SPECIAL_SOLID_CANVAS");
      ctx.drawImage(image, 0, 0);
      ctx.putImageData(renderSolidPatent(ctx.getImageData(0, 0, canvas.width, canvas.height), color), 0, 0);
      return canvas.toDataURL("image/png");
    } finally { image.src = ""; canvas.width = canvas.height = 0; }
  })().catch(error => { layerCache.delete(key); throw error; });
  layerCache.set(key, pending);
  return pending;
}

export function loadGrayPatent(url: string): Promise<string> {
  return loadSolidPatent(url, "GRAY");
}

export async function loadSpecialSolidLayers(model: BootModel, signal?: AbortSignal, canUsePrivateCatalog = true): Promise<SpecialSolidLayers> {
  const result: SpecialSolidLayers = {};
  for (const color of solidNamesFor(canUsePrivateCatalog)) {
    const layers: PartLayers = {};
    for (const part of [...specialSolidPartsFor(model), "l" as const]) {
      if (signal?.aborted) throw new Error("SPECIAL_SOLID_ABORTED");
      const url = photoLayerFor(part, "RED", { model });
      if (!url) throw new Error("SPECIAL_SOLID_SOURCE");
      layers[part] = await loadSolidPatent(url, color);
    }
    result[color] = layers;
  }
  return result;
}
