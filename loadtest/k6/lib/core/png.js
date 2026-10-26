// Make every uploaded PNG unique without breaking it: insert a tEXt chunk after
// IHDR with a fresh nonce and a correct CRC32. Pure JS (k6 + node --test).

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

/**
 * @param {Uint8Array} bytes
 * @returns {number}
 */
export function crc32(bytes) {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    crc = CRC_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * @param {Uint8Array} png
 * @returns {boolean}
 */
export function isPng(png) {
  return SIGNATURE.every((value, index) => png[index] === value);
}

/**
 * Insert `tEXt` keyword `lt` = nonce directly after the IHDR chunk.
 * @param {Uint8Array} png
 * @param {string} nonce ASCII only
 * @returns {Uint8Array}
 */
export function withTextNonce(png, nonce) {
  if (!isPng(png)) {
    throw new Error("not a PNG");
  }
  if (!/^[\x20-\x7e]{1,64}$/u.test(nonce)) {
    throw new Error("nonce must be printable ASCII");
  }
  const ihdrLength = (png[8] << 24) | (png[9] << 16) | (png[10] << 8) | png[11];
  const insertAt = 8 + 12 + ihdrLength;
  const data = new Uint8Array(3 + nonce.length);
  data.set([0x6c, 0x74, 0x00]); // "lt\0"
  for (let index = 0; index < nonce.length; index += 1) {
    data[3 + index] = nonce.charCodeAt(index);
  }
  const typeAndData = new Uint8Array(4 + data.length);
  typeAndData.set([0x74, 0x45, 0x58, 0x74]); // "tEXt"
  typeAndData.set(data, 4);
  const chunk = new Uint8Array(12 + data.length);
  const length = data.length;
  chunk.set([(length >>> 24) & 0xff, (length >>> 16) & 0xff, (length >>> 8) & 0xff, length & 0xff]);
  chunk.set(typeAndData, 4);
  const crc = crc32(typeAndData);
  chunk.set([(crc >>> 24) & 0xff, (crc >>> 16) & 0xff, (crc >>> 8) & 0xff, crc & 0xff], 8 + data.length);
  const out = new Uint8Array(png.length + chunk.length);
  out.set(png.subarray(0, insertAt));
  out.set(chunk, insertAt);
  out.set(png.subarray(insertAt), insertAt + chunk.length);
  return out;
}
