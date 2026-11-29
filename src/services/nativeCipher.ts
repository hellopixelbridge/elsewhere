import { backupByteLength } from '../domain/backup';
import type { CipherProvider } from './encryptedStorage';

type CryptoModule = typeof import('expo-crypto');

// Hermes does not have to supply TextEncoder/TextDecoder. The encoder matches
// UTF-8 replacement semantics; the decoder rejects malformed authenticated text.
function encodeUtf8(text: string): Uint8Array {
  const bytes = new Uint8Array(backupByteLength(text));
  let offset = 0;
  for (let index = 0; index < text.length; index += 1) {
    let point = text.codePointAt(index)!;
    if (point > 0xffff) index += 1;
    else if (point >= 0xd800 && point <= 0xdfff) point = 0xfffd;
    if (point <= 0x7f) bytes[offset++] = point;
    else if (point <= 0x7ff) {
      bytes[offset++] = 0xc0 | (point >> 6);
      bytes[offset++] = 0x80 | (point & 0x3f);
    } else if (point <= 0xffff) {
      bytes[offset++] = 0xe0 | (point >> 12);
      bytes[offset++] = 0x80 | ((point >> 6) & 0x3f);
      bytes[offset++] = 0x80 | (point & 0x3f);
    } else {
      bytes[offset++] = 0xf0 | (point >> 18);
      bytes[offset++] = 0x80 | ((point >> 12) & 0x3f);
      bytes[offset++] = 0x80 | ((point >> 6) & 0x3f);
      bytes[offset++] = 0x80 | (point & 0x3f);
    }
  }
  return bytes;
}

function decodeUtf8(bytes: Uint8Array): string {
  const chunks: string[] = [];
  let chunk = '';
  const invalid = () => new Error('Encrypted data could not be decoded safely.');
  for (let index = 0; index < bytes.length;) {
    const first = bytes[index++]!;
    let point: number;
    if (first <= 0x7f) point = first;
    else {
      const count = first >= 0xc2 && first <= 0xdf ? 1 : first >= 0xe0 && first <= 0xef ? 2 : first >= 0xf0 && first <= 0xf4 ? 3 : 0;
      if (!count || index + count > bytes.length) throw invalid();
      const second = bytes[index]!;
      if ((first === 0xe0 && second < 0xa0) || (first === 0xed && second > 0x9f) || (first === 0xf0 && second < 0x90) || (first === 0xf4 && second > 0x8f)) throw invalid();
      point = first & (count === 1 ? 0x1f : count === 2 ? 0x0f : 0x07);
      for (let continuation = 0; continuation < count; continuation += 1) {
        const next = bytes[index++]!;
        if ((next & 0xc0) !== 0x80) throw invalid();
        point = (point << 6) | (next & 0x3f);
      }
    }
    chunk += String.fromCodePoint(point);
    if (chunk.length >= 4096) { chunks.push(chunk); chunk = ''; }
  }
  chunks.push(chunk);
  return chunks.join('');
}

// Android's native sealed-data constructor accepts a ByteArray/Uint8Array even
// though this SDK's public TypeScript signature also advertises base64 strings.
// Decode portable, canonical base64 without relying on Buffer or global atob.
function decodeBase64(text: string): Uint8Array {
  const invalid = () => new Error('Encrypted data is not valid base64.');
  if (typeof text !== 'string' || !text.length || text.length % 4 !== 0) throw invalid();
  const padding = text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0;
  const bytes = new Uint8Array(text.length / 4 * 3 - padding);
  const sextet = (code: number): number => {
    if (code >= 65 && code <= 90) return code - 65;
    if (code >= 97 && code <= 122) return code - 71;
    if (code >= 48 && code <= 57) return code + 4;
    return code === 43 ? 62 : code === 47 ? 63 : -1;
  };
  let offset = 0;
  for (let index = 0; index < text.length; index += 4) {
    const a = sextet(text.charCodeAt(index));
    const b = sextet(text.charCodeAt(index + 1));
    const padC = text[index + 2] === '=';
    const padD = text[index + 3] === '=';
    const c = padC ? 0 : sextet(text.charCodeAt(index + 2));
    const d = padD ? 0 : sextet(text.charCodeAt(index + 3));
    const final = index + 4 === text.length;
    if (a < 0 || b < 0 || c < 0 || d < 0) throw invalid();
    if (padC && (!final || !padD || (b & 15) !== 0)) throw invalid();
    if (padD && (!final || (!padC && (c & 3) !== 0))) throw invalid();
    bytes[offset++] = (a << 2) | (b >>> 4);
    if (offset < bytes.length) bytes[offset++] = (b << 4) | (c >>> 2);
    if (offset < bytes.length) bytes[offset++] = (c << 6) | d;
  }
  return bytes;
}

/** Native AES adapter, with its dependency injected for bridge-contract checks. */
export function createNativeCipher(getCrypto: () => Promise<CryptoModule>, authenticatedContext: string): CipherProvider {
  const additionalData = encodeUtf8(authenticatedContext);
  return {
    async generateKey() {
      const encryption = await getCrypto();
      const key = await encryption.AESEncryptionKey.generate(256);
      return key.encoded('hex');
    },
    async encrypt(plaintext, keyHex) {
      const encryption = await getCrypto();
      const key = await encryption.AESEncryptionKey.import(keyHex, 'hex');
      const sealed = await encryption.aesEncryptAsync(encodeUtf8(plaintext), key, {
        nonce: { length: 12 },
        tagLength: 16,
        additionalData,
      });
      return sealed.combined('base64');
    },
    async decrypt(ciphertext, keyHex) {
      const encryption = await getCrypto();
      const key = await encryption.AESEncryptionKey.import(keyHex, 'hex');
      const sealed = encryption.AESSealedData.fromCombined(decodeBase64(ciphertext), { ivLength: 12, tagLength: 16 });
      const plaintext = await encryption.aesDecryptAsync(sealed, key, { output: 'bytes', additionalData });
      return decodeUtf8(plaintext);
    },
  };
}
