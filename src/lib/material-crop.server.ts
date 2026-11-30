import jpeg from "jpeg-js";
import { crc32, deflateSync } from "node:zlib";

const jpegPrefix = "data:image/jpeg;base64,";

function pngChunk(name: string, data: Buffer): Buffer {
  const result = Buffer.allocUnsafe(data.length + 12);
  result.writeUInt32BE(data.length, 0);
  result.write(name, 4, 4, "ascii");
  data.copy(result, 8);
  result.writeUInt32BE(crc32(result.subarray(4, -4)), result.length - 4);
  return result;
}

/** Return only the pixels of the released leather region. No original JPEG
 * payload, camera metadata, hands or surrounding stockroom leave this helper. */
export function cropMaterialPhoto(dataUrl: string, crop: readonly [number, number, number, number]): string {
  if (!dataUrl.startsWith(jpegPrefix) || dataUrl.length > 12_000_000) throw new Error("Invalid material photo");
  if (!crop.every(v => Number.isFinite(v) && v >= 0 && v <= 1)
    || crop[2] <= 0 || crop[3] <= 0 || crop[0] + crop[2] > 1.000001 || crop[1] + crop[3] > 1.000001)
    throw new Error("Invalid material crop");
  const decoded = jpeg.decode(Buffer.from(dataUrl.slice(jpegPrefix.length), "base64"), {
    formatAsRGBA: false, tolerantDecoding: false, maxResolutionInMP: 8, maxMemoryUsageInMB: 128,
  });
  const x = Math.round(crop[0] * decoded.width), y = Math.round(crop[1] * decoded.height);
  const w = Math.round(crop[2] * decoded.width), h = Math.round(crop[3] * decoded.height);
  if (w <= 0 || h <= 0 || x + w > decoded.width || y + h > decoded.height) throw new Error("Invalid material crop");
  // PNG filter 1 (Sub) makes a compact lossless tile without a second JPEG pass.
  const stride = w * 3 + 1;
  const scan = Buffer.allocUnsafe(stride * h);
  for (let row = 0; row < h; row++) {
    scan[row * stride] = 1;
    const start = ((y + row) * decoded.width + x) * 3;
    for (let k = 0; k < stride - 1; k++)
      scan[row * stride + 1 + k] = decoded.data[start + k] - (k < 3 ? 0 : decoded.data[start + k - 3]);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w); header.writeUInt32BE(h, 4);
  header[8] = 8; header[9] = 2; // RGB, 8-bit
  const png = Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(scan, {level: 4})), pngChunk("IEND", Buffer.alloc(0))]);
  return "data:image/png;base64," + png.toString("base64");
}
