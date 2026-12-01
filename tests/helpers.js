// Pembaca wire-format protobuf sederhana untuk memeriksa struktur pesan mentah.
export function readFields(buffer) {
  const fields = [];
  let offset = 0;

  const readVarint = () => {
    let result = 0;
    let shift = 0;
    let byte;
    do {
      byte = buffer[offset];
      offset += 1;
      result += (byte & 0x7f) * 2 ** shift;
      shift += 7;
    } while (byte & 0x80);
    return result;
  };

  while (offset < buffer.length) {
    const key = readVarint();
    const field = Math.floor(key / 8);
    const wire = key % 8;

    if (wire === 0) {
      fields.push({ field, wire, value: readVarint() });
    } else if (wire === 2) {
      const length = readVarint();
      fields.push({ field, wire, value: buffer.subarray(offset, offset + length) });
      offset += length;
    } else if (wire === 1) {
      offset += 8;
    } else if (wire === 5) {
      offset += 4;
    } else {
      throw new Error(`wire type tidak dikenal: ${wire}`);
    }
  }

  return fields;
}

export const silentLogger = {
  debug() {},
  info() {},
  warn() {},
  error() {},
  tag() {
    return silentLogger;
  }
};
