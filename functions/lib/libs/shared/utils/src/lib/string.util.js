"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.StringUtil = void 0;
const CHARSETS = {
    alphanumeric: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
    alpha: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
    numeric: '0123456789',
    hex: '0123456789abcdef',
};
class StringUtil {
    static hexToRgba = (hex, alpha) => {
        let clean = hex.replace('#', '');
        if (clean.length === 3) {
            clean = clean
                .split('')
                .map((c) => c + c)
                .join('');
        }
        const num = parseInt(clean, 16);
        if (isNaN(num))
            return `rgba(0, 240, 255, ${alpha})`;
        const r = (num >> 16) & 255;
        const g = (num >> 8) & 255;
        const b = num & 255;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    };
    /**
     * Generates a random string of the specified length using unbiased sampling
     * over `crypto.getRandomValues` (avoiding modulo bias).
     *
     * @param length - Desired length of the returned string (must be a non-negative integer).
     * @param options - Optional character set configuration.
     * @returns A random string of exact length `length`.
     * @throws {RangeError} If `length` is negative, non-integer, or not a safe number.
     * @throws {Error} If the effective character set is empty.
     *
     * @example
     * randomString(8); // e.g. "aK9mP2xQ"
     * randomString(6, { charset: 'numeric' }); // e.g. "482910"
     * randomString(10, { customCharset: 'ABC123' }); // e.g. "C1A3B2A1C3"
     */
    static randomInRange(length, options = {}) {
        if (!Number.isSafeInteger(length) || length < 0) {
            throw new RangeError('`length` must be a non-negative safe integer.');
        }
        if (length === 0) {
            return '';
        }
        const pool = options.customCharset !== undefined
            ? options.customCharset
            : CHARSETS[options.charset ?? 'alphanumeric'];
        if (pool.length === 0) {
            throw new Error('Character set must contain at least one character.');
        }
        const poolLength = pool.length;
        // Largest multiple of poolLength that fits in a 32-bit unsigned integer.
        // Values >= maxUnbiased are rejected to prevent modulo bias.
        const maxUnbiased = Math.floor(0x100000000 / poolLength) * poolLength;
        const randomBuffer = new Uint32Array(length);
        let result = '';
        let generated = 0;
        while (generated < length) {
            crypto.getRandomValues(randomBuffer);
            for (let i = 0; i < randomBuffer.length && generated < length; i++) {
                const value = randomBuffer[i];
                if (value < maxUnbiased) {
                    result += pool[value % poolLength];
                    generated++;
                }
            }
        }
        return result;
    }
}
exports.StringUtil = StringUtil;
//# sourceMappingURL=string.util.js.map