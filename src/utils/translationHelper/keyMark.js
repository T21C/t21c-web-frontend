// tuf-search: #translationHelper #keyMark

const MARK = '\u2063';
const ONE = '\u200d';
const ZERO = '\u200c';

const encodeBits = (bytes) => {
  let bits = '';
  bytes.forEach((byte) => {
    for (let shift = 7; shift >= 0; shift -= 1) {
      bits += (byte >> shift) & 1 ? ONE : ZERO;
    }
  });
  return bits;
};

const decodeBits = (bits) => {
  if (!bits || bits.length % 8 !== 0) return null;
  const bytes = [];
  for (let index = 0; index < bits.length; index += 8) {
    let byte = 0;
    for (let shift = 0; shift < 8; shift += 1) {
      const bit = bits[index + shift];
      if (bit !== ONE && bit !== ZERO) return null;
      byte = (byte << 1) | (bit === ONE ? 1 : 0);
    }
    bytes.push(byte);
  }
  return new Uint8Array(bytes);
};

export const encodeTranslationMark = (fullKey, missing) => {
  const payload = encodeBits(Array.from(new TextEncoder().encode(fullKey)));
  return `${MARK}${payload}${missing ? ONE : ZERO}${MARK}`;
};

export const splitTranslationMarks = (text) => {
  const parts = [];
  let cursor = 0;

  while (cursor < text.length) {
    const start = text.indexOf(MARK, cursor);
    if (start < 0) {
      parts.push({ kind: 'text', text: text.slice(cursor) });
      break;
    }

    if (start > cursor) parts.push({ kind: 'text', text: text.slice(cursor, start) });

    const end = text.indexOf(MARK, start + 1);
    if (end < 0) {
      parts.push({ kind: 'text', text: text.slice(start) });
      break;
    }

    const encoded = text.slice(start + 1, end);
    const missingBit = encoded.slice(-1);
    const decoded = decodeBits(encoded.slice(0, -1));
    const fullKey = decoded ? new TextDecoder().decode(decoded) : '';
    if (!decoded || (missingBit !== ONE && missingBit !== ZERO) || !fullKey.includes(':')) {
      parts.push({ kind: 'text', text: text.slice(start, end + 1) });
      cursor = end + 1;
      continue;
    }

    const previous = parts[parts.length - 1];
    const visible = previous?.kind === 'text' ? previous.text : '';
    if (previous?.kind === 'text') parts.pop();
    parts.push({
      kind: 'mark',
      text: visible,
      fullKey,
      missing: missingBit === ONE,
    });
    cursor = end + 1;
  }

  return parts;
};
