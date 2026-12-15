const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function hasPngSignature(input) {
  let bytes;
  if (input instanceof Uint8Array) bytes = input;
  else if (input instanceof ArrayBuffer) bytes = new Uint8Array(input);
  else return false;

  if (bytes.byteLength < PNG_SIGNATURE.length) return false;
  return PNG_SIGNATURE.every((value, index) => bytes[index] === value);
}

export async function hasPngFileSignature(file) {
  if (!file || typeof file.slice !== 'function') return false;
  try {
    const prefix = await file.slice(0, PNG_SIGNATURE.length).arrayBuffer();
    return hasPngSignature(new Uint8Array(prefix));
  } catch {
    return false;
  }
}
