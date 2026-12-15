const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

export const MAX_PNG_PIXELS = 16_000_000;

export async function inspectPng(file, { maxPixels = MAX_PNG_PIXELS } = {}) {
  if (!file || typeof file.slice !== 'function' || !Number.isFinite(file.size) || file.size < 24) {
    throw new Error('Plik jest za krótki, aby zawierać nagłówek PNG.');
  }
  const header = new Uint8Array(await file.slice(0, 24).arrayBuffer());
  if (header.length !== 24 || !PNG_SIGNATURE.every((byte, i) => header[i] === byte)) {
    throw new Error('Sygnatura bajtów nie jest PNG.');
  }
  if (header[12] !== 73 || header[13] !== 72 || header[14] !== 68 || header[15] !== 82) {
    throw new Error('PNG nie zawiera prawidłowego nagłówka IHDR.');
  }
  const read32 = offset => ((header[offset] * 0x1000000) + (header[offset + 1] << 16) + (header[offset + 2] << 8) + header[offset + 3]) >>> 0;
  const width = read32(16), height = read32(20);
  if (!width || !height) throw new Error('PNG ma zerowy wymiar.');
  if (!Number.isSafeInteger(maxPixels) || maxPixels < 1 || width * height > maxPixels) {
    throw new Error('PNG przekracza limit ' + Math.floor(maxPixels / 1_000_000) + ' megapikseli na klatkę.');
  }
  return { width, height };
}
