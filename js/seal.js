/**
 * Locked letters — pure Web Crypto, no DOM (runs in the browser and in Node 20+).
 *
 * Each recipient name is encrypted with a key derived from that friend's secret
 * code (PBKDF2-SHA256 -> AES-GCM-256). Without the code the letter is just noise.
 */

const ITERATIONS = 600_000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const toBase64 = (bytes) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text) => Uint8Array.from(atob(text), (ch) => ch.charCodeAt(0));

/** "Holly Star 42" / "holly-star-42" / "HOLLYSTAR42" -> "hollystar42" */
export const normalizeCode = (str) => String(str).toLowerCase().replace(/[^a-z0-9]/g, "");

const deriveKey = async (code, salt) => {
  const material = await crypto.subtle.importKey(
    "raw", encoder.encode(normalizeCode(code)), "PBKDF2", false, ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: ITERATIONS },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
};

/** @returns {Promise<{salt: string, iv: string, data: string}>} */
export const sealLetter = async (recipient, code) => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(code, salt);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(recipient));
  return { salt: toBase64(salt), iv: toBase64(iv), data: toBase64(new Uint8Array(data)) };
};

/** @returns {Promise<string|null>} the recipient, or null if the code is wrong */
export const openSealed = async (sealed, code) => {
  if (!sealed || !normalizeCode(code)) return null;
  try {
    const key = await deriveKey(code, fromBase64(sealed.salt));
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64(sealed.iv) }, key, fromBase64(sealed.data),
    );
    return decoder.decode(plain);
  } catch {
    return null; // AES-GCM refuses to decrypt with the wrong key
  }
};
