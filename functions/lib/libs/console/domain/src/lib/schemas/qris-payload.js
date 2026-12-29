"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QrisPayloadSummarySchema = void 0;
exports.parseQrisPayload = parseQrisPayload;
const zod_1 = require("zod");
const money_1 = require("./money");
const QRIS_MERCHANT_GUI = 'ID.CO.QRIS.WWW';
const MAX_QRIS_PAYLOAD_LENGTH = 2048;
exports.QrisPayloadSummarySchema = zod_1.z
    .object({
    rawPayload: zod_1.z.string().min(1).max(MAX_QRIS_PAYLOAD_LENGTH),
    initiationMethod: zod_1.z.enum(['STATIC', 'DYNAMIC']),
    merchantName: zod_1.z.string().trim().min(1).max(25).optional(),
    merchantCity: zod_1.z.string().trim().min(1).max(15).optional(),
    amount: money_1.MoneySchema.optional(),
    countryCode: zod_1.z.literal('ID'),
    currencyCode: zod_1.z.literal('360'),
})
    .strict();
class QrisPayloadParseError extends Error {
}
function invalidPayload(message) {
    throw new QrisPayloadParseError(message);
}
function readTlv(payload) {
    const fields = new Map();
    let offset = 0;
    while (offset < payload.length) {
        if (payload.length - offset < 4) {
            invalidPayload('The QR payload contains an incomplete field header.');
        }
        const tag = payload.slice(offset, offset + 2);
        const lengthText = payload.slice(offset + 2, offset + 4);
        if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lengthText)) {
            invalidPayload('The QR payload contains an invalid field header.');
        }
        if (fields.has(tag)) {
            invalidPayload(`The QR payload contains a duplicate field (${tag}).`);
        }
        const length = Number(lengthText);
        const valueStart = offset + 4;
        const valueEnd = valueStart + length;
        if (valueEnd > payload.length) {
            invalidPayload(`The QR payload field ${tag} has an invalid length.`);
        }
        fields.set(tag, payload.slice(valueStart, valueEnd));
        offset = valueEnd;
    }
    return fields;
}
function calculateCrc16(payload) {
    let crc = 0xffff;
    for (const byte of new TextEncoder().encode(payload)) {
        crc ^= byte << 8;
        for (let bit = 0; bit < 8; bit++) {
            crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
        }
    }
    return crc.toString(16).padStart(4, '0').toUpperCase();
}
function parsePayload(rawPayload) {
    if (rawPayload.length < 8) {
        invalidPayload('The QR payload is too short to contain a valid CRC.');
    }
    const crcStart = rawPayload.length - 8;
    if (rawPayload.slice(crcStart, crcStart + 4) !== '6304') {
        invalidPayload('The QR payload is missing its final CRC field.');
    }
    const providedCrc = rawPayload.slice(-4).toUpperCase();
    if (calculateCrc16(rawPayload.slice(0, -4)) !== providedCrc) {
        invalidPayload('The QR payload checksum is invalid.');
    }
    const fields = readTlv(rawPayload);
    if (fields.keys().next().value !== '00' || fields.get('00') !== '01') {
        invalidPayload('The QR payload format is not supported.');
    }
    const initiationValue = fields.get('01');
    if (initiationValue !== '11' && initiationValue !== '12') {
        invalidPayload('The QR payload has an unsupported initiation method.');
    }
    const hasQrisMerchantAccount = [...fields.entries()].some(([tag, value]) => {
        const tagNumber = Number(tag);
        if (tagNumber < 26 || tagNumber > 51)
            return false;
        return readTlv(value).get('00') === QRIS_MERCHANT_GUI;
    });
    if (!hasQrisMerchantAccount) {
        invalidPayload('This image does not contain a QRIS merchant code.');
    }
    if (fields.get('53') !== '360') {
        invalidPayload('The QRIS payload must use Indonesian Rupiah (IDR).');
    }
    if (fields.get('58') !== 'ID') {
        invalidPayload('The QRIS payload must be issued for Indonesia.');
    }
    const amountValue = fields.get('54');
    let amount;
    if (amountValue !== undefined) {
        if (!/^[1-9]\d{0,11}$/.test(amountValue)) {
            invalidPayload('The QRIS amount is invalid.');
        }
        amount = Number(amountValue);
        if (!Number.isSafeInteger(amount)) {
            invalidPayload('The QRIS amount is outside the supported range.');
        }
    }
    else if (initiationValue === '12') {
        invalidPayload('A dynamic QRIS payload must include an amount.');
    }
    const summary = exports.QrisPayloadSummarySchema.safeParse({
        rawPayload,
        initiationMethod: initiationValue === '11' ? 'STATIC' : 'DYNAMIC',
        merchantName: fields.get('59'),
        merchantCity: fields.get('60'),
        amount,
        countryCode: 'ID',
        currencyCode: '360',
    });
    if (!summary.success) {
        return invalidPayload(summary.error.issues[0]?.message ?? 'The QRIS payload is invalid.');
    }
    return summary.data;
}
function parseQrisPayload(input) {
    const payload = zod_1.z
        .string()
        .trim()
        .min(1, 'Choose an image containing a QRIS code.')
        .max(MAX_QRIS_PAYLOAD_LENGTH, 'The QR payload is too long.')
        .safeParse(input);
    if (!payload.success) {
        return { success: false, error: payload.error.issues[0].message };
    }
    try {
        return { success: true, data: parsePayload(payload.data) };
    }
    catch (error) {
        if (error instanceof QrisPayloadParseError) {
            return { success: false, error: error.message };
        }
        throw error;
    }
}
//# sourceMappingURL=qris-payload.js.map