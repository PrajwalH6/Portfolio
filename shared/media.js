import { mediaTypes } from "./catalog.js";
export const maxUpload = 3_000_000;
export function validateBytes(bytes, type) {
  const ext = Object.keys(mediaTypes).find((key) => mediaTypes[key] === type);
  const prefix = (offset, value) =>
    bytes.subarray(offset, offset + value.length).equals(Buffer.from(value));
  if (!bytes.length || bytes.length > maxUpload)
    throw new Error("Files must be between 1 byte and 3 MB");
  const valid = {
    jpg: () =>
      prefix(0, [255, 216, 255]) && prefix(bytes.length - 2, [255, 217]),
    png: () =>
      prefix(0, [137, 80, 78, 71, 13, 10, 26, 10]) &&
      prefix(bytes.length - 8, "IEND"),
    webp: () =>
      bytes.length >= 16 &&
      prefix(0, "RIFF") &&
      prefix(8, "WEBP") &&
      bytes.readUInt32LE(4) === bytes.length - 8,
    pdf: () =>
      prefix(0, "%PDF-") &&
      /%%EOF\s*$/.test(bytes.subarray(-1024).toString("latin1")),
  };
  if (!valid[ext]?.())
    throw new Error(
      "File does not match its declared JPEG, PNG, WebP or PDF format",
    );
  return ext;
}
