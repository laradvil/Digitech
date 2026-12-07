const PBKDF2_DEFAULT_ITERATIONS = 100_000;
const ACTIVATION_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function getWebCrypto(): Crypto {
  const webCrypto = globalThis.crypto;
  if (!webCrypto?.subtle || !webCrypto.getRandomValues) {
    throw new Error('WebCrypto API is unavailable in this environment.');
  }
  return webCrypto;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function generateSaltHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  getWebCrypto().getRandomValues(bytes);
  return bytesToHex(bytes);
}

export function generateActivationCode(length = 10): string {
  const bytes = new Uint8Array(length);
  getWebCrypto().getRandomValues(bytes);
  return Array.from(
    bytes,
    (value) => ACTIVATION_ALPHABET[value % ACTIVATION_ALPHABET.length],
  ).join('');
}

export async function hashSecretPbkdf2(
  secret: string,
  salt: string,
  iterations = PBKDF2_DEFAULT_ITERATIONS,
): Promise<string> {
  const webCrypto = getWebCrypto();
  const encoder = new TextEncoder();
  const keyMaterial = await webCrypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await webCrypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt: encoder.encode(salt),
      iterations,
    },
    keyMaterial,
    256,
  );
  return bytesToHex(new Uint8Array(bits));
}

export async function verifySecretPbkdf2(
  secret: string,
  salt: string,
  expectedHex: string,
  iterations = PBKDF2_DEFAULT_ITERATIONS,
): Promise<boolean> {
  const actualHex = await hashSecretPbkdf2(secret, salt, iterations);
  return constantTimeEqual(actualHex, expectedHex.toLowerCase());
}
